"use client";

import axios from "axios";
import { ArrowUp, ChevronUp, MessageCircle, Reply, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { getToken } from "@/lib/auth";
import { userLabel } from "@/lib/brainSharing";
import {
  type ChatMessage,
  type ChatPage,
  MAX_CHAT_TEXT,
  mergeMessages,
  messageTime,
  reconcileLatest,
  startsGroup,
} from "@/lib/brainChat";
import { cn } from "@/lib/cn";
import { API_BASE } from "@/lib/config";

/** How often new messages are fetched while the panel is open and the tab is visible. */
const POLL_MS = 4000;

const iconBtn =
  "inline-flex size-9 items-center justify-center rounded-full text-ink-soft hover:bg-tonal hover:text-ink";

const quoteName = (q: NonNullable<ChatMessage["replyTo"]>) =>
  q.displayName || q.username || "Deleted user";

const errorText = (e: unknown, fallback: string) =>
  (axios.isAxiosError(e) ? e.response?.data?.message : undefined) || fallback;

type Room = Pick<ChatPage, "enabled" | "canPost" | "viewerIsOwner">;

/** Chat room of a shared or public brain. Anyone who can open the brain can read; logged-in people can write. */
export default function BrainChat({ hash, brainName }: { hash: string; brainName: string }) {
  const [open, setOpen] = useState(false);
  const [room, setRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [replying, setReplying] = useState<ChatMessage | null>(null);
  const field = useRef<HTMLInputElement>(null);

  const scroller = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  /** Follow new messages only while the reader is at the bottom. */
  const stick = useRef(true);
  /**
   * Counts what the reader did to the list (send, delete, load earlier). A poll that started before
   * such a change is stale and is dropped, so it can't bring back a message that was just deleted
   * or hide one that was just sent.
   */
  const edits = useRef(0);
  /** The list as last rendered, so a poll can reconcile against it without a state updater side effect. */
  const shown = useRef<ChatMessage[]>([]);

  const fetchPage = useCallback(
    async (params: Record<string, string> = {}) => {
      const { data } = await axios.get<ChatPage>(`${API_BASE}/brain/${hash}/chat`, {
        params,
        headers: { Authorization: getToken() || "" },
      });
      return data;
    },
    [hash],
  );

  useEffect(() => {
    shown.current = messages;
  }, [messages]);

  // Load the latest messages whenever the panel opens.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetchPage()
      .then((page) => {
        if (cancelled) return;
        setRoom({
          enabled: page.enabled,
          canPost: page.canPost,
          viewerIsOwner: page.viewerIsOwner,
        });
        setMessages(page.messages);
        setHasMore(page.hasMore);
        setError("");
        stick.current = true;
      })
      .catch((e) => !cancelled && setError(errorText(e, "Couldn't load the chat.")))
      .finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [open, fetchPage]);

  // Poll while open. Each poll reads the latest page and reconciles it with the list, so new messages
  // appear and ones deleted by someone else disappear. It keeps running while chat is off so a
  // re-enabled chat comes back without closing the panel.
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const seen = edits.current;
      try {
        const page = await fetchPage();
        if (edits.current !== seen) return;
        setRoom({
          enabled: page.enabled,
          canPost: page.canPost,
          viewerIsOwner: page.viewerIsOwner,
        });
        const next = reconcileLatest(shown.current, page.messages, page.hasMore);
        setMessages(next.messages);
        if (next.replaced) setHasMore(page.hasMore);
      } catch {
        /* a missed poll is fine; the next one catches up */
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [open, fetchPage]);

  useEffect(() => {
    if (open && stick.current) end.current?.scrollIntoView({ block: "end" });
  }, [open, messages]);

  const onScroll = () => {
    const el = scroller.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const loadEarlier = async () => {
    const first = messages[0];
    const el = scroller.current;
    if (!first || !el) return;
    const before = el.scrollHeight;
    stick.current = false;
    edits.current++;
    try {
      const page = await fetchPage({ before: first._id });
      setMessages((m) => mergeMessages(page.messages, m));
      setHasMore(page.hasMore);
      // Keep what the reader was looking at in place.
      requestAnimationFrame(() => {
        el.scrollTop += el.scrollHeight - before;
      });
    } catch (e) {
      setError(errorText(e, "Couldn't load earlier messages."));
    }
  };

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setError("");
    edits.current++;
    try {
      const { data } = await axios.post<ChatMessage>(
        `${API_BASE}/brain/${hash}/chat`,
        { text, replyTo: replying?._id },
        { headers: { Authorization: getToken() || "" } },
      );
      stick.current = true;
      setMessages((m) => mergeMessages(m, [data]));
      setInput("");
      setReplying(null);
    } catch (e) {
      setError(errorText(e, "Couldn't send your message. Try again."));
    } finally {
      setSending(false);
    }
  };

  const remove = async (id: string) => {
    edits.current++;
    try {
      await axios.delete(`${API_BASE}/brain/${hash}/chat/${id}`, {
        headers: { Authorization: getToken() || "" },
      });
    } catch (e) {
      // Already gone (the owner removed it first): the list should match, so fall through.
      if (!(axios.isAxiosError(e) && e.response?.status === 404)) {
        setError(errorText(e, "Couldn't delete that message."));
        return;
      }
    }
    setReplying((r) => (r?._id === id ? null : r));
    setMessages((m) =>
      m
        .filter((x) => x._id !== id)
        .map((x) => (x.replyTo?._id === id ? { ...x, replyTo: null } : x)),
    );
  };

  const startReply = (m: ChatMessage) => {
    setReplying(m);
    field.current?.focus();
  };

  const showOriginal = (id: string) => {
    const el = document.getElementById(`chat-${id}`);
    if (!el) return;
    stick.current = false;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-[4.75rem] right-5 z-[25] flex items-center gap-2 rounded-full border border-line bg-surface px-5 py-3.5 text-sm font-medium text-ink shadow-g3 hover:bg-tonal"
      >
        <MessageCircle className="size-5" /> Chat
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="Brain chat"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        if (replying) setReplying(null);
        else setOpen(false);
      }}
      className="fixed inset-0 z-40 flex animate-pop flex-col bg-surface sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[min(38rem,calc(100dvh-2.5rem))] sm:w-[25rem] sm:rounded-3xl sm:border sm:border-line sm:shadow-g3 lg:right-[26.5rem]"
    >
      <div className="flex items-center gap-1 border-b border-line py-2 pl-4 pr-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-medium text-ink">Chat</h2>
          <p className="truncate text-xs text-ink-soft">{brainName}</p>
        </div>
        <button
          type="button"
          className={iconBtn}
          aria-label="Close chat"
          onClick={() => setOpen(false)}
        >
          <X className="size-5" />
        </button>
      </div>

      <div
        ref={scroller}
        onScroll={onScroll}
        className="flex-1 space-y-1 overflow-y-auto p-4 text-sm"
        aria-live="polite"
      >
        {!loaded && <p className="animate-pulse text-ink-soft">Loading…</p>}

        {loaded && room && !room.enabled && (
          <p className="py-10 text-center text-ink-soft">
            The owner has turned chat off for this brain.
          </p>
        )}

        {loaded && room?.enabled && messages.length === 0 && !error && (
          <p className="py-10 text-center text-ink-soft">
            No messages yet.{room.canPost ? " Say hello!" : ""}
          </p>
        )}

        {hasMore && (
          <button
            type="button"
            onClick={loadEarlier}
            className="mx-auto mb-2 flex items-center gap-1 rounded-full bg-tonal px-3 py-1 text-xs text-ink-soft hover:text-ink"
          >
            <ChevronUp className="size-3.5" /> Earlier messages
          </button>
        )}

        {messages.map((m, i) => {
          const head = startsGroup(messages[i - 1], m);
          const name = m.user ? userLabel(m.user) : "Deleted user";
          const canDelete = m.mine || room?.viewerIsOwner;
          return (
            <div
              key={m._id}
              id={`chat-${m._id}`}
              className={cn(
                "group flex gap-2",
                head && i > 0 && "pt-2",
                m.mine && "flex-row-reverse",
              )}
            >
              {!m.mine && (
                <div className="w-7 shrink-0">
                  {head && (
                    <UserAvatar name={name} src={m.user?.avatarUrl} className="size-7 text-xs" />
                  )}
                </div>
              )}
              <div
                className={cn(
                  "flex min-w-0 max-w-[80%] flex-col",
                  m.mine ? "items-end" : "items-start",
                )}
              >
                {head && (
                  <span className="mb-0.5 flex items-center gap-1.5 text-xs text-ink-soft">
                    {!m.mine && (
                      <span className="max-w-[10rem] truncate font-medium text-ink">{name}</span>
                    )}
                    {m.fromOwner && (
                      <span className="rounded-full bg-brand-tonal px-1.5 py-px text-[10px] font-medium text-brand-on-tonal">
                        Owner
                      </span>
                    )}
                    <time dateTime={m.createdAt}>{messageTime(m.createdAt)}</time>
                  </span>
                )}
                {m.replyTo !== undefined &&
                  (m.replyTo ? (
                    <button
                      type="button"
                      onClick={() => showOriginal(m.replyTo!._id)}
                      className="mb-0.5 max-w-full rounded-lg border-l-2 border-brand bg-tonal px-2 py-1 text-left text-xs text-ink-soft"
                    >
                      <span className="block truncate font-medium">{quoteName(m.replyTo)}</span>
                      <span className="line-clamp-2 [overflow-wrap:anywhere]">
                        {m.replyTo.text}
                      </span>
                    </button>
                  ) : (
                    <span className="mb-0.5 text-xs italic text-ink-soft">
                      Original message deleted
                    </span>
                  ))}
                <p
                  className={cn(
                    "whitespace-pre-wrap rounded-2xl px-3.5 py-2 [overflow-wrap:anywhere]",
                    m.mine
                      ? "rounded-br-md bg-brand-tonal text-brand-on-tonal"
                      : "rounded-bl-md bg-tonal text-ink",
                  )}
                >
                  {m.text}
                </p>
              </div>
              {room?.canPost && (
                <button
                  type="button"
                  onClick={() => startReply(m)}
                  aria-label="Reply to message"
                  title="Reply"
                  className="self-center rounded-full p-1.5 text-ink-soft opacity-60 hover:bg-tonal hover:text-ink focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <Reply className="size-3.5" />
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={() => remove(m._id)}
                  aria-label="Delete message"
                  title="Delete message"
                  className="self-center rounded-full p-1.5 text-ink-soft opacity-60 hover:bg-tonal hover:text-danger focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          );
        })}
        <div ref={end} />
      </div>

      {error && (
        <p role="alert" className="border-t border-line px-4 py-2 text-xs text-danger">
          {error}
        </p>
      )}

      {room?.enabled && room.canPost && replying && (
        <div className="flex items-center gap-2 border-t border-line px-4 py-2 text-xs text-ink-soft">
          <div className="min-w-0 flex-1 border-l-2 border-brand pl-2">
            <p className="truncate font-medium text-ink">
              Replying to{" "}
              {replying.mine
                ? "yourself"
                : replying.user
                  ? userLabel(replying.user)
                  : "Deleted user"}
            </p>
            <p className="truncate">{replying.text}</p>
          </div>
          <button
            type="button"
            className={iconBtn}
            aria-label="Cancel reply"
            onClick={() => setReplying(null)}
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {room?.enabled &&
        (room.canPost ? (
          <div className="flex items-center gap-2 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <input
              ref={field}
              autoFocus
              value={input}
              maxLength={MAX_CHAT_TEXT}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && send()}
              placeholder="Write a message…"
              aria-label="Write a message"
              className="min-w-0 flex-1 rounded-full bg-tonal px-4 py-2.5 text-base text-ink sm:text-sm"
            />
            <button
              type="button"
              onClick={send}
              disabled={sending || !input.trim()}
              aria-label="Send"
              className="inline-flex size-10 items-center justify-center rounded-full bg-brand text-brand-on disabled:opacity-40"
            >
              <ArrowUp className="size-5" />
            </button>
          </div>
        ) : (
          <p className="border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-sm text-ink-soft">
            <Link href="/login" className="font-medium text-brand underline">
              Log in
            </Link>{" "}
            to join the conversation.
          </p>
        ))}
    </div>
  );
}
