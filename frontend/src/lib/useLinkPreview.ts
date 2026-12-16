"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { API_BASE } from "@/lib/config";

/**
 * "ok"      content exists (thumbnail may be null, e.g. a text-only tweet)
 * "gone"    deleted on the original site -> show the icon card instead of a thumbnail
 * "unknown" couldn't be checked -> fall back to whatever we can show without it
 */
export type PreviewStatus = "loading" | "ok" | "gone" | "unknown";
export interface LinkPreview {
  status: PreviewStatus;
  thumbnail: string | null;
}

const LOADING: LinkPreview = { status: "loading", thumbnail: null };
const UNKNOWN: LinkPreview = { status: "unknown", thumbnail: null };

const resolved = new Map<string, LinkPreview>();
const inflight = new Map<string, Promise<LinkPreview>>();

// A board can have dozens of cards: cap concurrent requests so the grid doesn't hammer the API.
const MAX_CONCURRENT = 6;
let active = 0;
const queue: Array<() => void> = [];
const acquire = () =>
  new Promise<void>((resolve) => {
    if (active < MAX_CONCURRENT) {
      active++;
      resolve();
    } else queue.push(() => (active++, resolve()));
  });
const release = () => {
  active--;
  queue.shift()?.();
};

function fetchPreview(link: string): Promise<LinkPreview> {
  const cached = resolved.get(link);
  if (cached) return Promise.resolve(cached);
  const pending = inflight.get(link);
  if (pending) return pending;

  const promise = (async () => {
    await acquire();
    try {
      const { data } = await axios.get<LinkPreview>(`${API_BASE}/preview`, {
        params: { url: link },
      });
      // Only remember definite answers; "unknown" is retried next time the card mounts.
      if (data.status !== "unknown") resolved.set(link, data);
      return data;
    } catch {
      return UNKNOWN;
    } finally {
      release();
      inflight.delete(link);
    }
  })();
  inflight.set(link, promise);
  return promise;
}

/** Looks up the thumbnail / deleted state of a YouTube, Twitter or Instagram link. Pass undefined to skip. */
export function useLinkPreview(link: string | undefined): LinkPreview {
  const [state, setState] = useState<{ link?: string; preview: LinkPreview }>({ preview: LOADING });

  useEffect(() => {
    if (!link) return;
    let cancelled = false;
    fetchPreview(link).then((preview) => {
      if (!cancelled) setState({ link, preview });
    });
    return () => {
      cancelled = true;
    };
  }, [link]);

  if (!link) return UNKNOWN;
  return state.link === link ? state.preview : (resolved.get(link) ?? LOADING);
}
