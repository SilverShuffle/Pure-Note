"use client";

import { useState } from "react";
import { AlertCircle, Play } from "lucide-react";
import type { ContentItem, ContentTypeDef } from "@/lib/contentTypes";
import { hostname, isHttpUrl, tweetHandle, youtubeInfo } from "@/lib/embedUrls";
import { useLinkPreview } from "@/lib/useLinkPreview";

/** Soft tinted background from the type's accent; works in light and dark mode. */
export const accentBg = (accent: string) => ({
  background: `linear-gradient(135deg, color-mix(in srgb, ${accent} 26%, transparent), color-mix(in srgb, ${accent} 6%, transparent))`,
});

/**
 * Static 16:9 preview. No iframes on the board: the grid stays fast, uniform and scrollbar-free.
 * The live embed only loads in the viewer when the card is opened.
 *
 * Platform links (YouTube / Twitter / Instagram) show the post's thumbnail. It disappears only when
 * the content has been deleted on the original site (or the image itself can't be loaded); then the
 * icon card below is shown instead.
 */
export function ContentPreview({ item, def }: { item: ContentItem; def: ContentTypeDef }) {
  const link = isHttpUrl(item.link) ? item.link : undefined;
  const yt = link && def.embed === "youtube" ? youtubeInfo(link) : null;
  const [thumbFailed, setThumbFailed] = useState(false);
  const preview = useLinkPreview(def.embed ? link : undefined);

  // YouTube thumbnails are predictable, so show one straight away instead of waiting for the lookup.
  const thumbnail =
    preview.status === "gone"
      ? null
      : (preview.thumbnail ?? (yt ? `https://i.ytimg.com/vi/${yt.id}/hqdefault.jpg` : null));

  if (thumbnail && !thumbFailed) {
    return (
      <div className="relative aspect-video overflow-hidden bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={thumbnail}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setThumbFailed(true)}
          className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {yt ? <PlayBadge /> : <TypeBadge def={def} />}
      </div>
    );
  }

  // Tweets, reels, notes, music, links: typographic preview on the type's tint
  const handle = link && def.embed === "twitter" ? tweetHandle(link) : null;
  const kicker = handle
    ? `@${handle}`
    : def.embed === "instagram"
      ? "Instagram"
      : link
        ? hostname(link)
        : def.label;
  const body = item.description || (def.embed ? item.title : "");
  // A plain link whose page could not be read: still saved, but say so.
  const fetchFailed = def.type === "Link" && Boolean(link) && !item.metadata;

  return (
    <div
      className="relative flex aspect-video flex-col overflow-hidden p-4"
      style={accentBg(def.accent)}
    >
      {/* Big faint type icon as texture */}
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-6 -right-4 opacity-[0.12] [&>svg]:size-32"
        style={{ color: def.accent }}
      >
        {def.icon}
      </span>

      <span className="relative truncate text-xs font-medium" style={{ color: def.accent }}>
        {kicker}
      </span>
      {fetchFailed && (
        <span className="relative mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-surface/80 px-2 py-0.5 text-xs text-ink-soft">
          <AlertCircle className="size-3" /> Couldn&apos;t fetch details
        </span>
      )}
      {body ? (
        <p className="relative mt-2 line-clamp-4 whitespace-pre-wrap text-[15px] leading-snug text-ink">
          {body}
        </p>
      ) : (
        <p className="relative mt-auto truncate text-lg font-medium text-ink">
          {link ? hostname(link) : item.title}
        </p>
      )}
      {def.embed && def.embed !== "youtube" && <PlayBadge subtle />}
    </div>
  );
}

function PlayBadge({ subtle = false }: { subtle?: boolean }) {
  return (
    <span
      aria-hidden
      className={
        subtle
          ? "absolute bottom-3 right-3 inline-flex size-9 items-center justify-center rounded-full bg-surface/80 text-ink shadow-g1 backdrop-blur"
          : "absolute inset-0 m-auto inline-flex size-12 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition-transform group-hover:scale-110"
      }
    >
      <Play className={subtle ? "size-4 fill-current" : "size-5 fill-current"} />
    </span>
  );
}

/** Small platform chip on a thumbnail so a tweet and a reel are still recognisable at a glance. */
function TypeBadge({ def }: { def: ContentTypeDef }) {
  return (
    <span
      aria-hidden
      className="absolute bottom-3 left-3 inline-flex size-8 items-center justify-center rounded-full bg-surface/85 shadow-g1 backdrop-blur [&>svg]:size-4"
      style={{ color: def.accent }}
    >
      {def.icon}
    </span>
  );
}
