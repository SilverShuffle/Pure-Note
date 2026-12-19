"use client";

import axios from "axios";
import { ArrowUp, ChevronDown, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { Modal } from "@/components/ui/Modal";
import { getToken } from "@/lib/auth";
import { userLabel } from "@/lib/brainSharing";
import {
  type Comment,
  type CommentsPage,
  MAX_COMMENT_TEXT,
  mergeCommentsNewestFirst,
} from "@/lib/brainEngagement";
import { messageTime } from "@/lib/brainChat";
import { API_BASE } from "@/lib/config";

const errorText = (e: unknown, fallback: string) =>
  (axios.isAxiosError(e) ? e.response?.data?.message : undefined) || fallback;

type Room = Pick<CommentsPage, "enabled" | "canPost" | "viewerIsOwner">;

interface ItemCommentsProps {
  hash: string;
  contentId: string;
  /** Shown under the dialog title. */
  itemTitle: string;
  onClose: () => void;
  /** +1 when a comment was added, -1 when one was removed. */
  onCountChange: (delta: number) => void;
}

/** Comments on one item of a shared or public brain. Anyone who can open the brain reads; logged-in people write. */
export function ItemComments({
  hash,
  contentId,
  itemTitle,
  onClose,
  onCountChange,
}: ItemCommentsProps) {
  const [room, setRoom] = useState<Room | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const base = `${API_BASE}/brain/${hash}/content/${contentId}/comments`;
  const headers = () => ({ Authorization: getToken() || "" });

  const fetchPage = useCallback(
    async (params: Record<string, string> = {}) => {
      const { data } = await axios.get<CommentsPage>(base, {
        params,
        headers: { Authorization: getToken() || "" },
      });
      return data;
    },
    [base],
  );

  useEffect(() => {
    let cancelled = false;
    fetchPage()
      .then((page) => {
        if (cancelled) return;
        setRoom({
          enabled: page.enabled,
          canPost: page.canPost,
          viewerIsOwner: page.viewerIsOwner,
        });
        setComments(page.comments);
        setHasMore(page.hasMore);
      })
      .catch((e) => !cancelled && setError(errorText(e, "Couldn't load the comments.")))
      .finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [fetchPage]);

  const loadMore = async () => {
    const last = comments[comments.length - 1];
    if (!last) return;
    try {
      const page = await fetchPage({ before: last._id });
      setComments((c) => mergeCommentsNewestFirst(c, page.comments));
      setHasMore(page.hasMore);
    } catch (e) {
      setError(errorText(e, "Couldn't load more comments."));
    }
  };

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setError("");
    try {
      const { data } = await axios.post<Comment>(base, { text }, { headers: headers() });
      setComments((c) => mergeCommentsNewestFirst(c, [data]));
      onCountChange(1);
      setInput("");
    } catch (e) {
      setError(errorText(e, "Couldn't post your comment. Try again."));
    } finally {
      setSending(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await axios.delete(`${base}/${id}`, { headers: headers() });
    } catch (e) {
      // Already gone (the owner removed it first): the list should match, so fall through.
      if (!(axios.isAxiosError(e) && e.response?.status === 404)) {
        setError(errorText(e, "Couldn't delete that comment."));
        return;
      }
    }
    setComments((c) => c.filter((x) => x._id !== id));
    onCountChange(-1);
  };

  return (
    <Modal open onClose={onClose} title="Comments" widthClass="max-w-lg">
      <p className="-mt-1 mb-4 truncate text-sm text-ink-soft" title={itemTitle}>
        {itemTitle}
      </p>

      {room?.enabled &&
        (room.canPost ? (
          <div className="mb-4 flex items-center gap-2">
            <input
              autoFocus
              value={input}
              maxLength={MAX_COMMENT_TEXT}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && send()}
              placeholder="Add a comment…"
              aria-label="Add a comment"
              className="min-w-0 flex-1 rounded-full bg-tonal px-4 py-2.5 text-base text-ink sm:text-sm"
            />
            <button
              type="button"
              onClick={send}
              disabled={sending || !input.trim()}
              aria-label="Post comment"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-brand-on disabled:opacity-40"
            >
              <ArrowUp className="size-5" />
            </button>
          </div>
        ) : (
          <p className="mb-4 text-sm text-ink-soft">
            <Link href="/login" className="font-medium text-brand underline">
              Log in
            </Link>{" "}
            to leave a comment.
          </p>
        ))}

      {error && (
        <p role="alert" className="mb-3 text-xs text-danger">
          {error}
        </p>
      )}

      <div className="space-y-4 text-sm" aria-live="polite">
        {!loaded && <p className="animate-pulse text-ink-soft">Loading…</p>}

        {loaded && room && !room.enabled && (
          <p className="py-8 text-center text-ink-soft">
            The owner has turned comments off for this brain.
          </p>
        )}

        {loaded && room?.enabled && comments.length === 0 && !error && (
          <p className="py-8 text-center text-ink-soft">
            No comments yet.{room.canPost ? " Be the first!" : ""}
          </p>
        )}

        {comments.map((c) => {
          const name = c.user ? userLabel(c.user) : "Deleted user";
          const canDelete = c.mine || room?.viewerIsOwner;
          return (
            <div key={c._id} className="group flex gap-3">
              <UserAvatar name={name} src={c.user?.avatarUrl} className="size-8 text-xs" />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
                  <span className="max-w-[12rem] truncate font-medium text-ink">{name}</span>
                  {c.fromOwner && (
                    <span className="rounded-full bg-brand-tonal px-1.5 py-px text-[10px] font-medium text-brand-on-tonal">
                      Owner
                    </span>
                  )}
                  <time dateTime={c.createdAt}>{messageTime(c.createdAt)}</time>
                </p>
                <p className="mt-0.5 whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">
                  {c.text}
                </p>
              </div>
              {canDelete && (
                <button
                  type="button"
                  onClick={() => remove(c._id)}
                  aria-label="Delete comment"
                  title="Delete comment"
                  className="self-start rounded-full p-1.5 text-ink-soft opacity-60 hover:bg-tonal hover:text-danger focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          );
        })}

        {hasMore && (
          <button
            type="button"
            onClick={loadMore}
            className="mx-auto flex items-center gap-1 rounded-full bg-tonal px-3 py-1 text-xs text-ink-soft hover:text-ink"
          >
            <ChevronDown className="size-3.5" /> Older comments
          </button>
        )}
      </div>
    </Modal>
  );
}
