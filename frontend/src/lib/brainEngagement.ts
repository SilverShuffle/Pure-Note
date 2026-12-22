import type { ChatMessage } from "./brainChat";

export const MAX_COMMENT_TEXT = 500;

/** A comment looks like a chat message: text, author, and whether it is yours / the owner's. */
export type Comment = ChatMessage & {
  /** Set on replies: the top-level comment of the thread. */
  parentId?: string;
  /** Set on top-level comments, oldest first. */
  replies?: Comment[];
};

/** Likes and comments of one item. */
export interface ItemEngagement {
  likes: number;
  /** The person looking at it has liked it. */
  liked: boolean;
  comments: number;
}

/** Response of GET /brain/:hash/engagement. Items nobody touched are missing. */
export interface EngagementSummary {
  enabled: boolean;
  /** False for visitors who aren't logged in: they can read but not like or comment. */
  canInteract: boolean;
  viewerIsOwner: boolean;
  items: Record<string, ItemEngagement>;
}

/** Response of GET /brain/:hash/content/:id/comments. Newest first. */
export interface CommentsPage {
  enabled: boolean;
  canPost: boolean;
  viewerIsOwner: boolean;
  comments: Comment[];
  /** There are older comments than the ones returned. */
  hasMore: boolean;
}

/** Response of PUT / DELETE .../like. */
export interface LikeResult {
  liked: boolean;
  likes: number;
}

export const NO_ENGAGEMENT: ItemEngagement = { likes: 0, liked: false, comments: 0 };

export const engagementOf = (items: Record<string, ItemEngagement>, id: string): ItemEngagement =>
  items[id] ?? NO_ENGAGEMENT;

/** The item as it looks once the viewer has (un)liked it; used before the server has answered. */
export function withLike(e: ItemEngagement, liked: boolean): ItemEngagement {
  if (e.liked === liked) return e;
  return { ...e, liked, likes: Math.max(0, e.likes + (liked ? 1 : -1)) };
}

/** The item after a comment was added (+1) or removed (-1). */
export const withCommentDelta = (e: ItemEngagement, delta: number): ItemEngagement => ({
  ...e,
  comments: Math.max(0, e.comments + delta),
});

/** 999 -> "999", 1200 -> "1.2k", 15000 -> "15k", 2_300_000 -> "2.3M". */
export function formatCount(n: number): string {
  if (n < 1000) return String(n);
  const compact = (value: number, unit: string) =>
    `${(value >= 10 ? Math.round(value) : Math.round(value * 10) / 10).toString()}${unit}`;
  return n < 1_000_000 ? compact(n / 1000, "k") : compact(n / 1_000_000, "M");
}

/** Combines comment lists without duplicates, newest first (ids are time-ordered ObjectIds). */
export function mergeCommentsNewestFirst(...lists: Comment[][]): Comment[] {
  const byId = new Map<string, Comment>();
  for (const list of lists) for (const c of list) byId.set(c._id, c);
  return [...byId.values()].sort((a, b) => (a._id < b._id ? 1 : a._id > b._id ? -1 : 0));
}
