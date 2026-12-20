import crypto from "crypto";
import { detectPlatform, normalizeUrlSync, youtubeId } from "../scraper/normalize";

/**
 * The form of a link that two saves of "the same page" share: no tracking parameters, no #fragment,
 * no "www." / "m." prefix, no trailing slash, and query parameters in a fixed order. A YouTube video
 * is identified by its id alone, so youtu.be/x, watch?v=x&t=30s and a playlist URL are one video.
 */
export function canonicalLink(raw: string): string {
  const trimmed = raw.trim();
  try {
    const url = new URL(normalizeUrlSync(trimmed));
    url.hostname = url.hostname.replace(/^(www|m|mobile)\./, "");
    if (detectPlatform(url) === "youtube") {
      const id = youtubeId(url.toString());
      if (id) return `https://youtube.com/watch?v=${id}`;
    }
    url.searchParams.sort();
    url.pathname = url.pathname.replace(/\/+$/, "") || "/";
    return url.toString();
  } catch {
    return trimmed.toLowerCase();
  }
}

const squash = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * What makes an item "the same" as another one in its brain:
 * - with a link: the canonical link, whatever title or description was typed
 * - a note (no link): its title and text, ignoring case and extra whitespace
 */
export function dedupeKeyFor(item: {
  link?: string;
  title?: string;
  description?: string;
}): string {
  if (item.link?.trim()) return `link:${canonicalLink(item.link)}`;
  const text = `${squash(item.title ?? "")}\n${squash(item.description ?? "")}`;
  return `note:${crypto.createHash("sha256").update(text).digest("hex")}`;
}

export const DUPLICATE_MESSAGE = (isNote: boolean) =>
  isNote
    ? "You already saved this note in this brain"
    : "You already saved this link in this brain";
