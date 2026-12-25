import type { ContentType } from "../models/content.model";

const HOSTS: Array<[string, string[]]> = [
  ["Youtube", ["youtube.com", "youtu.be", "youtube-nocookie.com"]],
  ["Twitter", ["x.com", "twitter.com"]],
  ["Instagram", ["instagram.com", "instagr.am"]],
  ["LinkedIn", ["linkedin.com", "lnkd.in"]],
  ["Threads", ["threads.net", "threads.com"]],
  ["Snapchat", ["snapchat.com"]],
  [
    "Music",
    ["music.youtube.com", "open.spotify.com", "spotify.link", "soundcloud.com", "music.apple.com"],
  ],
];

const HAS_SCHEME = /^[a-z][a-z\d+.-]*:/i;
const HOST_PORT = /^[^\s/?#:]+:\d+(?:[/?#]|$)/; // "example.com:8080/x" is a host, not a scheme

/** "youtube.com/x" → "https://youtube.com/x". Other schemes (javascript:, ftp:) stay as typed and get rejected later. */
export function withProtocol(raw: string): string {
  const link = raw.trim();
  if (!link) return "";
  if (link.startsWith("//")) return `https:${link}`;
  if (HAS_SCHEME.test(link) && !HOST_PORT.test(link)) return link;
  return `https://${link}`;
}

/** The platform of a link, "Link" for any other web address, or null when it isn't a web address at all. */
export function resolveLinkType(link: string): ContentType | null {
  const platform = detectContentType(link);
  if (platform) return platform;
  try {
    const url = new URL(link);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") ? "Link" : null;
  } catch {
    return null;
  }
}

/** Platform of a link, or null when it isn't a supported one. */
export function detectContentType(link: string): ContentType | null {
  try {
    const url = new URL(link);
    if (!/^https?:$/.test(url.protocol)) return null;
    const host = url.hostname.toLowerCase().replace(/^(www|m|mobile)\./, "");
    if (host === "music.youtube.com") return "Music";
    const match = HOSTS.find(([, domains]) =>
      domains.some((d) => host === d || host.endsWith(`.${d}`)),
    );
    return (match?.[0] as ContentType | undefined) ?? null;
  } catch {
    return null;
  }
}

export const SUPPORTED =
  "YouTube, X, Instagram, LinkedIn, Threads, Snapchat, Spotify, SoundCloud or Apple Music";
