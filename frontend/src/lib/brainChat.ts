/** One message of GET /brain/:hash/chat (and the body of POST). */
export interface ChatMessage {
  _id: string;
  text: string;
  /** ISO date string. */
  createdAt: string;
  /** Null when the author's account no longer exists. */
  user: {
    _id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
  } | null;
  /** Written by the owner of the brain. */
  fromOwner: boolean;
  /** Written by the person looking at it. */
  mine: boolean;
  /** Set on replies; null when the original message was deleted. */
  replyTo?: {
    _id: string;
    text: string;
    username: string | null;
    displayName: string | null;
  } | null;
}

/** Response of GET /brain/:hash/chat. */
export interface ChatPage {
  enabled: boolean;
  /** False for visitors who aren't logged in: they can read but not write. */
  canPost: boolean;
  viewerIsOwner: boolean;
  /** Oldest first. */
  messages: ChatMessage[];
  /** There are older messages than the ones returned. */
  hasMore: boolean;
}

export const MAX_CHAT_TEXT = 1000;

/**
 * Combines message lists without duplicates, oldest first.
 * A sent message can arrive twice (the POST reply and the next poll), and ids are time-ordered
 * ObjectIds, so sorting by id keeps chronological order.
 */
export function mergeMessages(...lists: ChatMessage[][]): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  for (const list of lists) for (const m of list) byId.set(m._id, m);
  return [...byId.values()].sort((a, b) => (a._id < b._id ? -1 : a._id > b._id ? 1 : 0));
}

/** "3:42 PM" for today, "Dec 1, 3:42 PM" for earlier days. */
export function messageTime(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return time;
  return `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${time}`;
}

/** Whether to repeat the avatar + name above a message (new speaker, or a long pause). */
export function startsGroup(prev: ChatMessage | undefined, m: ChatMessage, gapMs = 5 * 60_000) {
  if (!prev) return true;
  if (m.replyTo !== undefined) return true;
  if (prev.user?._id !== m.user?._id) return true;
  return Date.parse(m.createdAt) - Date.parse(prev.createdAt) > gapMs;
}

/**
 * Applies the latest page of the room to what is on screen, so messages deleted by someone else
 * disappear (merging alone only ever adds). `latest` is what GET /chat returns without a cursor.
 *
 * - The page holds the whole room (`hasMore` false): it is the truth.
 * - Otherwise everything from the page's first message onward is the truth, and older messages the
 *   reader already loaded are kept.
 * - If the reader fell further behind than one page, there is a gap we can't fill from here, so the
 *   page replaces the list (older messages stay reachable through "Earlier messages").
 *
 * `replaced` tells the caller that `hasMore` from this page describes the new list.
 */
export function reconcileLatest(
  local: ChatMessage[],
  latest: ChatMessage[],
  hasMore: boolean,
): { messages: ChatMessage[]; replaced: boolean } {
  const first = latest[0];
  if (!hasMore || !first) return { messages: latest, replaced: true };

  const lastLocal = local[local.length - 1];
  if (!lastLocal || lastLocal._id < first._id) return { messages: latest, replaced: true };

  const older = local.filter((m) => m._id < first._id);
  return { messages: [...older, ...latest], replaced: false };
}
