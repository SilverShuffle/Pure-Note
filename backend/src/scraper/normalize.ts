import type { Platform } from "./types.js";
import { safeFetch } from "./http.js";

const SHORTENERS = new Set([
  "t.co",
  "vm.tiktok.com",
  "vt.tiktok.com",
  "redd.it",
  "fb.me",
  "spotify.link",
  "bit.ly",
  "tinyurl.com",
  "lnkd.in",
  "on.soundcloud.com",
]);

const GENERIC_TRACKING =
  /^(utm_.+|fbclid|gclid|dclid|msclkid|igshid|igsh|mc_cid|mc_eid|_hsenc|_hsmi|ref|ref_src|ref_url|cxt|s|si|feature|pp)$/i;

/** Pull the first http(s) URL out of arbitrary shared text. */
export function findUrl(text: string): string | undefined {
  const m = text.match(/https?:\/\/[^\s<>"')\]]+/i);
  return m?.[0]?.replace(/[.,;:!?]+$/, "");
}

export function detectPlatform(input: string | URL): Platform {
  let host: string;
  try {
    host = (typeof input === "string" ? new URL(input) : input).hostname.toLowerCase();
  } catch {
    return "other";
  }
  host = host.replace(/^(www|m|mobile|music)\./, "");
  if (host === "youtube.com" || host === "youtu.be" || host === "youtube-nocookie.com")
    return "youtube";
  if (host === "x.com" || host === "twitter.com") return "x";
  if (host === "instagram.com" || host === "instagr.am") return "instagram";
  if (host.endsWith("tiktok.com")) return "tiktok";
  if (host === "reddit.com" || host.endsWith(".reddit.com") || host === "redd.it") return "reddit";
  if (host === "vimeo.com") return "vimeo";
  if (host === "open.spotify.com" || host === "spotify.link") return "spotify";
  return "other";
}

export function youtubeId(url: string): string | undefined {
  const u = new URL(url);
  if (u.hostname === "youtu.be") return u.pathname.slice(1).split("/")[0] || undefined;
  const v = u.searchParams.get("v");
  if (v) return v;
  const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{6,})/);
  return m?.[1];
}

/** Pure, offline normalization (no network). */
export function normalizeUrlSync(raw: string): string {
  const u = new URL(raw.trim());
  u.hash = "";
  u.hostname = u.hostname.toLowerCase();
  const platform = detectPlatform(u);

  if (platform === "youtube") {
    const id = youtubeId(u.toString());
    const t = u.searchParams.get("t") ?? u.searchParams.get("start");
    const list = u.searchParams.get("list");
    if (id && !/^\/(shorts|live)\//.test(u.pathname)) {
      const out = new URL("https://www.youtube.com/watch");
      out.searchParams.set("v", id);
      if (list) out.searchParams.set("list", list);
      if (t) out.searchParams.set("t", t);
      return out.toString();
    }
    u.hostname = "www.youtube.com";
    u.search = "";
    return u.toString();
  }

  if (platform === "x") {
    u.hostname = "x.com";
    u.search = "";
    return u.toString();
  }

  if (platform === "instagram" || platform === "tiktok") {
    u.hostname = platform === "instagram" ? "www.instagram.com" : u.hostname;
    u.search = "";
    return u.toString();
  }

  for (const k of [...u.searchParams.keys()]) {
    if (GENERIC_TRACKING.test(k)) u.searchParams.delete(k);
  }
  return u.toString();
}

/** Resolves known short links (network), then normalizes. */
export async function normalizeUrl(
  raw: string,
  net: { userAgent: string; timeoutMs: number; allowPrivateHosts?: boolean },
): Promise<string> {
  let url = raw.trim();
  const host = new URL(url).hostname.toLowerCase();
  if (SHORTENERS.has(host) || /^vm\.|^vt\./.test(host)) {
    try {
      const page = await safeFetch(url, { ...net, maxBytes: 20_000 });
      url = page.url;
    } catch {
      /* keep the short URL, still usable */
    }
  }
  return normalizeUrlSync(url);
}
