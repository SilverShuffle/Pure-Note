/** Pure URL helpers for embeds. Each returns null when the link isn't embeddable. */

export function youtubeInfo(url: string): { id: string; isShort: boolean } | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^(www\.|m\.|music\.)/, "");
    let id = "";
    let isShort = false;
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      const [, first, second] = u.pathname.split("/");
      if (first === "watch") id = u.searchParams.get("v") ?? "";
      else if (first === "shorts") {
        id = second ?? "";
        isShort = true;
      } else if (first === "embed" || first === "live") id = second ?? "";
    }
    return /^[\w-]{11}$/.test(id) ? { id, isShort } : null;
  } catch {
    return null;
  }
}

export function tweetId(url: string): string | null {
  const m = url.match(
    /^https?:\/\/(?:www\.|mobile\.)?(?:twitter|x)\.com\/[^/]+\/status(?:es)?\/(\d+)/i,
  );
  return m ? m[1] : null;
}

export function tweetHandle(url: string): string | null {
  const m = url.match(/^https?:\/\/(?:www\.|mobile\.)?(?:twitter|x)\.com\/([\w]{1,15})\/status/i);
  return m ? m[1] : null;
}

/** Canonical Instagram permalink (post / reel / tv), or null. */
export function instagramPermalink(url: string): string | null {
  const m = url.match(
    /^https?:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/i,
  );
  if (!m) return null;
  const kind = m[1].toLowerCase() === "reels" ? "reel" : m[1].toLowerCase();
  return `https://www.instagram.com/${kind}/${m[2]}/`;
}

export const isHttpUrl = (value?: string): value is string =>
  !!value && /^https?:\/\//i.test(value);

export const hostname = (value: string) => {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
};
