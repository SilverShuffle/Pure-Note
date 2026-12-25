"use client";

import axios from "axios";
import { useCallback, useEffect, useRef, useState } from "react";
import { getToken } from "@/lib/auth";
import {
  type EngagementSummary,
  type ItemEngagement,
  type LikeResult,
  engagementOf,
  withCommentDelta,
  withLike,
} from "@/lib/brainEngagement";
import { API_BASE } from "@/lib/config";

/** How often counts are refreshed while the tab is visible. */
const REFRESH_MS = 30_000;

/** What a Card needs to show and use likes and comments. */
export interface CardEngagement extends ItemEngagement {
  /** Logged-in people can like; everyone else is asked to log in. */
  canLike: boolean;
  onLike: () => void;
  onComments: () => void;
}

export interface CommentTarget {
  id: string;
  title: string;
}

/**
 * Likes and comments of the items of one brain.
 * `active` is whether the brain is shared/public with interaction switched on; when it isn't,
 * nothing is fetched and `forItem` returns undefined (no like/comment buttons).
 */
export function useBrainEngagement(hash: string | undefined, active: boolean) {
  const [summary, setSummary] = useState<EngagementSummary | null>(null);
  const [commenting, setCommenting] = useState<CommentTarget | null>(null);
  const liking = useRef(new Set<string>());

  const headers = () => ({ Authorization: getToken() || "" });

  const refresh = useCallback(async () => {
    if (!hash) return;
    try {
      const { data } = await axios.get<EngagementSummary>(`${API_BASE}/brain/${hash}/engagement`, {
        headers: { Authorization: getToken() || "" },
      });
      setSummary(data);
    } catch {
      /* counts are a nicety: keep what is on screen and try again later */
    }
  }, [hash]);

  const on = !!hash && active;

  useEffect(() => {
    if (!hash || !active) return;
    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [hash, active, refresh]);

  const patch = useCallback((id: string, fn: (e: ItemEngagement) => ItemEngagement) => {
    setSummary((s) =>
      s ? { ...s, items: { ...s.items, [id]: fn(engagementOf(s.items, id)) } } : s,
    );
  }, []);

  const toggleLike = async (id: string) => {
    if (!on || !summary?.canInteract || liking.current.has(id)) return;
    const want = !engagementOf(summary.items, id).liked;
    liking.current.add(id);
    patch(id, (e) => withLike(e, want)); // optimistic
    try {
      const { data } = await axios.request<LikeResult>({
        method: want ? "put" : "delete",
        url: `${API_BASE}/brain/${hash}/content/${id}/like`,
        headers: headers(),
      });
      patch(id, (e) => ({ ...e, liked: data.liked, likes: data.likes }));
    } catch {
      patch(id, (e) => withLike(e, !want));
      refresh(); // e.g. the owner switched likes off meanwhile
    } finally {
      liking.current.delete(id);
    }
  };

  return {
    enabled: on && !!summary?.enabled,
    /** Props for a Card, or undefined when the brain has no likes/comments. */
    forItem: (item: { _id: string; title: string }): CardEngagement | undefined => {
      if (!on || !summary?.enabled) return undefined;
      const id = String(item._id);
      return {
        ...engagementOf(summary.items, id),
        canLike: summary.canInteract,
        onLike: () => toggleLike(id),
        onComments: () => setCommenting({ id, title: item.title }),
      };
    },
    /** The item whose comments are open, if any. */
    commenting: on ? commenting : null,
    closeComments: () => setCommenting(null),
    /** Keeps the count on the card in step with what happens in the comments dialog. */
    commentsChanged: (id: string, delta: number) => patch(id, (e) => withCommentDelta(e, delta)),
  };
}
