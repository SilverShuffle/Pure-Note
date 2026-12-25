import type { ReactElement } from "react";
import { InstaIcon } from "@/icons/InstaIcon";
import { LinkIcon } from "@/icons/LinkIcon";
import { MusicIcon } from "@/icons/MusicIcon";
import { LinkedInIcon, SnapchatIcon, ThreadsIcon } from "@/icons/PlatformIcons";
import { NotesIcon } from "@/icons/NotesIcon";
import { TwitterIcon } from "@/icons/TwitterIcon";
import { YoutubeIcon } from "@/icons/YoutubeIcon";

/**
 * Content-type registry. Adding a new type = one entry here (+ the backend CONTENT_TYPES list).
 * Sidebar, Add/Edit modal, card header icon and card body all read from this.
 */
export type EmbedKind = "youtube" | "twitter" | "instagram" | null;

export interface ContentTypeDef {
  type: string;
  label: string;
  icon: ReactElement;
  titleRequired: boolean;
  linkRequired: boolean;
  descriptionRequired: boolean;
  /** Which embed renderer the card uses; null = text card (description + link chip). */
  embed: EmbedKind;
  linkPlaceholder?: string;
  /** Brand-ish colour used for the preview gradient and type chip. */
  accent: string;
}

export const CONTENT_TYPES = [
  {
    type: "Notes",
    label: "Notes",
    icon: <NotesIcon size="md" />,
    titleRequired: true,
    linkRequired: false,
    descriptionRequired: true,
    embed: null,
    accent: "#f9ab00",
  },
  {
    type: "Twitter",
    label: "X",
    icon: <TwitterIcon size="md" />,
    titleRequired: false,
    linkRequired: true,
    descriptionRequired: false,
    embed: "twitter",
    linkPlaceholder: "https://x.com/user/status/…",
    accent: "#1d9bf0",
  },
  {
    type: "Instagram",
    label: "Instagram",
    icon: <InstaIcon size="md" />,
    titleRequired: false,
    linkRequired: true,
    descriptionRequired: false,
    embed: "instagram",
    linkPlaceholder: "https://www.instagram.com/reel/…",
    accent: "#e1306c",
  },
  {
    type: "Youtube",
    label: "YouTube",
    icon: <YoutubeIcon size="md" />,
    titleRequired: false,
    linkRequired: true,
    descriptionRequired: false,
    embed: "youtube",
    linkPlaceholder: "https://youtu.be/…",
    accent: "#ff0033",
  },
  {
    type: "Music",
    label: "Music",
    icon: <MusicIcon size="md" />,
    titleRequired: false,
    linkRequired: false,
    descriptionRequired: false,
    embed: null,
    accent: "#a142f4",
  },
  {
    type: "LinkedIn",
    label: "LinkedIn",
    icon: <LinkedInIcon size="md" />,
    titleRequired: false,
    linkRequired: true,
    descriptionRequired: false,
    embed: null,
    accent: "#0a66c2",
  },
  {
    type: "Threads",
    label: "Threads",
    icon: <ThreadsIcon size="md" />,
    titleRequired: false,
    linkRequired: true,
    descriptionRequired: false,
    embed: null,
    accent: "#737373",
  },
  {
    type: "Snapchat",
    label: "Snapchat",
    icon: <SnapchatIcon size="md" />,
    titleRequired: false,
    linkRequired: true,
    descriptionRequired: false,
    embed: null,
    accent: "#c9a800",
  },
  {
    type: "Link",
    label: "Links",
    icon: <LinkIcon size="md" />,
    titleRequired: false,
    linkRequired: true,
    descriptionRequired: false,
    embed: null,
    accent: "#12b5cb",
  },
] as const satisfies readonly ContentTypeDef[];

export type ContentType = (typeof CONTENT_TYPES)[number]["type"];

export interface ContentItem {
  _id: string;
  title: string;
  type: ContentType;
  link?: string;
  description?: string;
  userDescription?: string;
  /** What the scraper found at the link. Absent when the page could not be fetched. */
  metadata?: { title?: string; description?: string; image?: string };
  /** Ids of the collections this item is in. Empty/absent = General. */
  collections?: string[];
  createdAt?: string;
}

const BY_TYPE = new Map<string, ContentTypeDef>(CONTENT_TYPES.map((t) => [t.type, t]));
const FALLBACK = BY_TYPE.get("Link")!;

/** Unknown/legacy types fall back to a plain link card instead of crashing. */
export const getContentType = (type: string): ContentTypeDef => BY_TYPE.get(type) ?? FALLBACK;

/** YouTube tabs: view filters, not stored types. */
export const VIDEOS = "Videos";
export const SHORTS = "Shorts";

/** The sidebar section a filter belongs to. */
export const sectionOf = (filter: string) =>
  filter === VIDEOS || filter === SHORTS ? "Youtube" : filter;

export const filterLabel = (filter: string) => BY_TYPE.get(sectionOf(filter))?.label ?? filter;

export const matchesFilter = (item: { type: string; link?: string }, filter: string) => {
  if (filter === "All Content") return true;
  if (item.type !== sectionOf(filter)) return false;
  if (filter !== VIDEOS && filter !== SHORTS) return true;
  return /\/shorts\//i.test(item.link ?? "") === (filter === SHORTS);
};
