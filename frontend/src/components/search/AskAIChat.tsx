"use client";

import { ArrowUp, RotateCcw, Settings, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ContentViewer } from "@/components/content/ContentViewer";
import { getToken } from "@/lib/auth";
import { API_BASE } from "@/lib/config";
import { getContentType, type ContentItem } from "@/lib/contentTypes";
import { isHttpUrl } from "@/lib/embedUrls";

interface Message {
  role: "user" | "assistant";
  text: string;
  sources?: ContentItem[];
  error?: boolean;
}

const iconBtn =
  "inline-flex size-9 items-center justify-center rounded-full text-ink-soft hover:bg-tonal hover:text-ink";

/** Renders the small markdown subset the prompt allows: bullets and bold. */
function Answer({ text }: { text: string }) {
  return text.split("\n").map((line, i) => {
    const bullet = /^\s*[-*•]\s+/.test(line);
    const parts = line.replace(/^\s*([-*•]|#+)\s+/, "").split("**");
    return (
      <p key={i} className={bullet ? "ml-4 list-item list-disc" : "min-h-2"}>
        {parts.map((part, j) => (j % 2 ? <strong key={j}>{part}</strong> : part))}
      </p>
    );
  });
}

export default function AskAIChat({ hash, brainId }: { hash?: string; brainId?: string }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [viewing, setViewing] = useState<ContentItem | null>(null);
  const end = useRef<HTMLDivElement>(null);

  const OWN = [
    "What did I save recently?",
    "What did I save this week?",
    "Summarize my recent saves",
    "Which videos have I saved?",
  ];
  const SHARED = [
    "What was saved recently?",
    "What was added this week?",
    "Summarize the recent saves in this vault",
    "Which videos are saved here?",
  ];

  useEffect(() => {
    if (open) end.current?.scrollIntoView({ block: "end" });
  }, [open, messages, loading]);

  const send = async (raw: string) => {
    const query = raw.trim();
    if (!query || loading) return;
    const past = messages.filter((m) => !m.error);
    const last = [...past].reverse().find((m) => m.sources?.length);
    setMessages((m) => [...m, { role: "user", text: query }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/ai/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: getToken() || "",
          ...(apiKey.trim() ? { "X-Groq-Api-Key": apiKey.trim() } : {}),
        },
        body: JSON.stringify({
          query,
          hash: hash || undefined,
          brainId: hash ? undefined : brainId || undefined,
          history: past.slice(-6).map(({ role, text }) => ({ role, text })),
          contextIds: last?.sources?.map((s) => (s as { _id?: string })._id),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message ?? "Something went wrong. Please try again.");
      setMessages((m) => [...m, { role: "assistant", text: data.answer, sources: data.results }]);
    } catch (err) {
      const text =
        err instanceof TypeError ? "Network error. Check your connection." : (err as Error).message;
      setMessages((m) => [...m, { role: "assistant", text, error: true }]);
      setInput(query); // one tap to retry
    } finally {
      setLoading(false);
    }
  };

  const openSource = (item: ContentItem) => {
    if (item.type === "Link" && isHttpUrl(item.link))
      window.open(item.link, "_blank", "noopener,noreferrer");
    else setViewing(item);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-[25] flex items-center gap-2 rounded-full bg-brand px-5 py-3.5 text-sm font-medium text-brand-on shadow-g3 hover:bg-brand-hover"
      >
        <Sparkles className="size-5" /> Ask AI
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="Ask AI chat"
      onKeyDown={(e) => e.key === "Escape" && !viewing && setOpen(false)}
      className="fixed inset-0 z-40 flex animate-pop flex-col bg-surface sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[min(38rem,calc(100dvh-2.5rem))] sm:w-[25rem] sm:rounded-3xl sm:border sm:border-line sm:shadow-g3"
    >
      <div className="flex items-center gap-1 border-b border-line py-2 pl-4 pr-2">
        <h2 className="flex-1 text-base font-medium text-ink">Ask AI</h2>
        {messages.length > 0 && (
          <button
            type="button"
            className={iconBtn}
            aria-label="New chat"
            title="New chat"
            disabled={loading}
            onClick={() => setMessages([])}
          >
            <RotateCcw className="size-4" />
          </button>
        )}
        <button
          type="button"
          className={iconBtn}
          aria-label="API key settings"
          aria-expanded={showKey}
          onClick={() => setShowKey((v) => !v)}
        >
          <Settings className="size-4" />
        </button>
        <button
          type="button"
          className={iconBtn}
          aria-label="Close chat"
          onClick={() => setOpen(false)}
        >
          <X className="size-5" />
        </button>
      </div>

      {showKey && (
        <label className="block border-b border-line px-4 py-3 text-xs text-ink-soft">
          Your Groq API key (optional). Leave empty to use the default.
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="gsk_..."
            className="mt-2 w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-ink"
          />
        </label>
      )}

      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm" aria-live="polite">
        {messages.length === 0 && (
          <div>
            <p className="mb-3 text-ink-soft">
              Ask about anything {hash ? "in this vault" : "you’ve saved"}, or start here.
            </p>
            <div className="flex flex-col items-start gap-2">
              {(hash ? SHARED : OWN).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => send(q)}
                  className="rounded-full border border-line px-4 py-2 text-left text-ink hover:bg-tonal"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) =>
          m.role === "user" ? (
            <p
              key={i}
              className="ml-auto w-fit max-w-[85%] break-words rounded-2xl rounded-br-md bg-brand-tonal px-4 py-2 text-brand-on-tonal"
            >
              {m.text}
            </p>
          ) : (
            <div
              key={i}
              className={`space-y-1 break-words leading-relaxed ${m.error ? "text-danger" : "text-ink"}`}
            >
              <Answer text={m.text} />
              {!!m.sources?.length && (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {m.sources.map((s, j) => (
                    <button
                      key={j}
                      type="button"
                      onClick={() => openSource(s)}
                      className="max-w-full truncate rounded-full bg-tonal px-3 py-1 text-xs text-ink-soft hover:text-ink"
                    >
                      {s.title || getContentType(s.type).label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ),
        )}
        {loading && <p className="animate-pulse text-ink-soft">Looking through saved items…</p>}
        <div ref={end} />
      </div>

      <div className="flex items-center gap-2 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <input
          autoFocus
          value={input}
          maxLength={500}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && send(input)}
          placeholder="Ask a question…"
          aria-label="Ask a question"
          className="min-w-0 flex-1 rounded-full bg-tonal px-4 py-2.5 text-base text-ink sm:text-sm"
        />
        <button
          type="button"
          onClick={() => send(input)}
          disabled={loading || !input.trim()}
          aria-label="Send"
          className="inline-flex size-10 items-center justify-center rounded-full bg-brand text-brand-on disabled:opacity-40"
        >
          <ArrowUp className="size-5" />
        </button>
      </div>

      {viewing && (
        <ContentViewer
          item={viewing}
          def={getContentType(viewing.type)}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}
