"use client";

import { useEffect, useRef, useState } from "react";
import { loadScript } from "@/lib/loadScript";
import { hostname, instagramPermalink, tweetId, youtubeInfo } from "@/lib/embedUrls";

declare global {
  interface Window {
    twttr?: {
      ready: (cb: (t: NonNullable<Window["twttr"]>) => void) => void;
      widgets: {
        createTweet: (
          id: string,
          el: HTMLElement,
          opts?: Record<string, unknown>,
        ) => Promise<HTMLElement | undefined>;
      };
    };
    instgrm?: { Embeds: { process: () => void } };
  }
}

const TWITTER_SRC = "https://platform.twitter.com/widgets.js";
const INSTAGRAM_SRC = "https://www.instagram.com/embed.js";

type Status = "loading" | "ready" | "error";

/** Shown when a link can't be embedded (wrong URL shape, blocked script, deleted post…). */
export function LinkFallback({ link, label }: { link: string; label: string }) {
  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      className="mx-4 mb-4 flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5 text-sm text-ink-soft transition-colors hover:bg-tonal hover:text-ink"
    >
      <span className="truncate">{hostname(link)}</span>
      <span className="shrink-0 text-xs">{label}</span>
    </a>
  );
}

function Skeleton({ className = "h-full min-h-48" }: { className?: string }) {
  return <div className={`${className} animate-pulse rounded-xl bg-tonal`} aria-hidden />;
}

export function YoutubeEmbed({
  link,
  title,
  autoplay = false,
}: {
  link: string;
  title: string;
  autoplay?: boolean;
}) {
  const info = youtubeInfo(link);
  if (!info) return <LinkFallback link={link} label="Open on YouTube" />;
  // Fills the card's fixed media area; letterboxed on black like the YouTube player.
  return (
    <div className="flex h-full w-full items-center justify-center bg-black">
      <iframe
        className={info.isShort ? "aspect-[9/16] h-full" : "aspect-video w-full"}
        src={`https://www.youtube-nocookie.com/embed/${info.id}${autoplay ? "?autoplay=1" : ""}`}
        title={title}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    </div>
  );
}

/**
 * Tweets are rendered imperatively into a ref'd div (twttr.widgets.createTweet) instead of a
 * <blockquote> React owns. widgets.js replaces DOM nodes, which fights React's reconciler.
 */
export function TwitterEmbed({ link, theme }: { link: string; theme: "light" | "dark" }) {
  const id = tweetId(link);
  const ref = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    const el = ref.current;
    if (!id || !el) return;
    let cancelled = false;
    setStatus("loading");
    el.replaceChildren();

    loadScript(TWITTER_SRC)
      .then(
        () =>
          new Promise<HTMLElement | undefined>((resolve) =>
            window.twttr!.ready((t) =>
              t.widgets
                .createTweet(id, el, { theme, dnt: true, align: "center", conversation: "none" })
                .then(resolve),
            ),
          ),
      )
      .then((node) => {
        if (cancelled) return node?.remove();
        setStatus(node ? "ready" : "error");
      })
      .catch(() => !cancelled && setStatus("error"));

    return () => {
      cancelled = true;
      el.replaceChildren();
    };
  }, [id, theme]);

  if (!id || status === "error") return <LinkFallback link={link} label="Open on X" />;
  return (
    <div className="pn-embed px-3 pb-3">
      {status === "loading" && <Skeleton />}
      <div ref={ref} />
    </div>
  );
}

export function InstagramEmbed({ link }: { link: string }) {
  const permalink = instagramPermalink(link);
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!permalink || !el) return;
    let cancelled = false;
    setFailed(false);

    // Build the blockquote by hand (no innerHTML) so the URL can't inject markup.
    const quote = document.createElement("blockquote");
    quote.className = "instagram-media";
    quote.setAttribute("data-instgrm-permalink", permalink);
    quote.setAttribute("data-instgrm-version", "14");
    const a = document.createElement("a");
    a.href = permalink;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = "View on Instagram";
    quote.appendChild(a);
    el.replaceChildren(quote);

    loadScript(INSTAGRAM_SRC)
      .then(() => !cancelled && window.instgrm?.Embeds.process())
      .catch(() => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
      el.replaceChildren();
    };
  }, [permalink]);

  if (!permalink || failed) return <LinkFallback link={link} label="Open on Instagram" />;
  return <div ref={ref} className="pn-embed pb-3" />;
}
