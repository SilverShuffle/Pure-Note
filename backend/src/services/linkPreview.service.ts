import { env } from "../config/env";

/**
 * Resolves a thumbnail for a YouTube / Twitter(X) / Instagram link.
 *
 *  ok      -> the content exists (thumbnail may still be null, e.g. a text-only tweet)
 *  gone    -> the platform says it no longer exists (deleted / removed)
 *  unknown -> we couldn't tell (network error, rate limited, blocked); the client shows the icon card
 *
 * SSRF-safe by construction: we never fetch the user's URL. We only extract an id from it and
 * call fixed platform hosts, and we only ever hand back thumbnails on known image CDNs.
 */
export type PreviewStatus = "ok" | "gone" | "unknown";
export interface LinkPreview {
  status: PreviewStatus;
  thumbnail: string | null;
}

const UNKNOWN: LinkPreview = { status: "unknown", thumbnail: null };
const TIMEOUT_MS = 5000;
const IMAGE_HOSTS = ["ytimg.com", "twimg.com", "cdninstagram.com", "fbcdn.net"];

// ---------- id extraction (mirrors frontend/src/lib/embedUrls.ts) ----------

function youtubeId(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^(www\.|m\.|music\.)/, "");
    let id = "";
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0] ?? "";
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      const [, first, second] = u.pathname.split("/");
      if (first === "watch") id = u.searchParams.get("v") ?? "";
      else if (first === "shorts" || first === "embed" || first === "live") id = second ?? "";
    }
    return /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

const tweetId = (url: string) =>
  url.match(
    /^https?:\/\/(?:www\.|mobile\.)?(?:twitter|x)\.com\/[^/]+\/status(?:es)?\/(\d+)/i,
  )?.[1] ?? null;

function instagramPermalink(url: string): string | null {
  const m = url.match(
    /^https?:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/i,
  );
  if (!m) return null;
  const kind = m[1].toLowerCase() === "reels" ? "reel" : m[1].toLowerCase();
  return `https://www.instagram.com/${kind}/${m[2]}/`;
}

// ---------- helpers ----------

const safeImage = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  try {
    const u = new URL(value);
    const ok =
      u.protocol === "https:" &&
      IMAGE_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
    return ok ? u.toString() : null;
  } catch {
    return null;
  }
};

const get = (url: string, headers?: Record<string, string>) =>
  fetch(url, { headers, redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) });

// ---------- per-platform resolvers ----------

async function youtube(id: string): Promise<LinkPreview> {
  const thumbnail = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  try {
    const res = await get(
      `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`,
    );
    if (res.status === 404) return { status: "gone", thumbnail: null };
    // 401 = embedding disabled (the video still exists), anything else = can't tell: keep the thumbnail.
    return { status: "ok", thumbnail };
  } catch {
    return { status: "unknown", thumbnail };
  }
}

interface FxMedia {
  url?: string;
  thumbnail_url?: string;
}
interface FxResponse {
  code?: number;
  tweet?: { media?: { photos?: FxMedia[]; videos?: FxMedia[] } };
}

async function twitter(id: string): Promise<LinkPreview> {
  try {
    // Community-run mirror of the public tweet data; X's own oEmbed returns no media.
    const res = await get(`https://api.fxtwitter.com/status/${id}`);
    if (res.status === 404) return { status: "gone", thumbnail: null };
    if (res.ok) {
      const data = (await res.json()) as FxResponse;
      if (data.code === 404) return { status: "gone", thumbnail: null };
      const media = data.tweet?.media;
      const thumbnail =
        safeImage(media?.photos?.[0]?.url) ?? safeImage(media?.videos?.[0]?.thumbnail_url);
      return { status: "ok", thumbnail };
    }
  } catch {
    /* fall through to X's own oEmbed, which at least tells us whether the tweet still exists */
  }
  try {
    const res = await get(
      `https://publish.twitter.com/oembed?url=${encodeURIComponent(`https://twitter.com/i/status/${id}`)}`,
    );
    if (res.status === 404) return { status: "gone", thumbnail: null };
    if (res.ok) return { status: "ok", thumbnail: null };
  } catch {
    /* ignore */
  }
  return UNKNOWN;
}

async function instagram(permalink: string): Promise<LinkPreview> {
  try {
    // Official route: Meta oEmbed needs an app token ("APP_ID|CLIENT_TOKEN").
    if (env.instagramOembedToken) {
      const res = await get(
        `https://graph.facebook.com/v21.0/instagram_oembed?omitscript=true&url=${encodeURIComponent(permalink)}&access_token=${encodeURIComponent(env.instagramOembedToken)}`,
      );
      if (res.ok) {
        const data = (await res.json()) as { thumbnail_url?: string };
        return { status: "ok", thumbnail: safeImage(data.thumbnail_url) };
      }
      if (res.status === 404) return { status: "gone", thumbnail: null };
      // Other errors (bad token, rate limit, private/deleted share the same 400): fall back to the page.
    }

    // No token / token failed: read the og:image that Instagram serves to link-preview bots.
    const res = await get(permalink, {
      "User-Agent": "facebookexternalhit/1.1",
      Accept: "text/html",
    });
    if (res.status === 404) return { status: "gone", thumbnail: null };
    if (!res.ok) return UNKNOWN;
    const html = (await res.text()).slice(0, 200_000);
    const tag = html.match(/<meta[^>]+property=["']og:image["'][^>]*>/i)?.[0] ?? "";
    const content = tag.match(/content=["']([^"']+)["']/i)?.[1]?.replace(/&amp;/g, "&");
    const thumbnail = safeImage(content);
    return thumbnail ? { status: "ok", thumbnail } : UNKNOWN; // a login wall has no og:image: don't claim "gone"
  } catch {
    return UNKNOWN;
  }
}

// ---------- cache ----------

const TTL: Record<PreviewStatus, number> = {
  ok: 3 * 60 * 60_000, // CDN thumbnail URLs (esp. Instagram's) are signed and expire, so keep this modest
  gone: 60 * 60_000,
  unknown: 2 * 60_000, // retry soon
};
const MAX_ENTRIES = 2000;
const cache = new Map<string, { value: LinkPreview; expires: number }>();

export async function resolvePreview(link: string): Promise<LinkPreview> {
  const yt = youtubeId(link);
  const tw = yt ? null : tweetId(link);
  const ig = yt || tw ? null : instagramPermalink(link);
  const key = yt ? `yt:${yt}` : tw ? `tw:${tw}` : ig ? `ig:${ig}` : null;
  if (!key) return UNKNOWN;

  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;

  const value = yt ? await youtube(yt) : tw ? await twitter(tw) : await instagram(ig!);

  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!); // oldest first
  cache.set(key, { value, expires: Date.now() + TTL[value.status] });
  return value;
}
