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
