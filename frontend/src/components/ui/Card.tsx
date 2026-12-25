"use client";

import { useState } from "react";
import { Heart, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { ContentPreview } from "@/components/content/ContentPreview";
import { ContentViewer } from "@/components/content/ContentViewer";
import type { CardEngagement } from "@/hooks/useBrainEngagement";
import { formatCount } from "@/lib/brainEngagement";
import { cn } from "@/lib/cn";
import { type ContentItem, getContentType } from "@/lib/contentTypes";
import { hostname, isHttpUrl } from "@/lib/embedUrls";

interface CardProps {
  item: ContentItem;
  onEdit?: (item: ContentItem) => void;
  onDelete?: (item: ContentItem) => void;
  /** Like and comment buttons, for items of a shared or public brain that has them switched on. */
  engagement?: CardEngagement;
}

const actionBtn =
  "inline-flex size-8 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-tonal hover:text-ink";

const engageBtn =
  "inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-ink-soft transition-colors hover:bg-tonal hover:text-ink disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent disabled:hover:text-ink-soft";

const shortDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : null;

export function Card({ item, onEdit, onDelete, engagement }: CardProps) {
  const [viewing, setViewing] = useState(false);
  const def = getContentType(item.type);
  const link = isHttpUrl(item.link) ? item.link : undefined;

  // Plain links go straight to the site; everything else opens the in-app viewer.
  const open = () =>
    def.type === "Link" && link
      ? window.open(link, "_blank", "noopener,noreferrer")
      : setViewing(true);

  const meta = [
    def.type === "Link" && link ? hostname(link) : null,
    shortDate(item.createdAt),
  ].filter(Boolean);

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-3xl bg-surface shadow-g1 transition-shadow duration-300 hover:shadow-g2">
      <button
        type="button"
        onClick={open}
        className="block w-full text-left"
        aria-label={`Open ${item.title}`}
      >
        <ContentPreview item={item} def={def} />
      </button>

      <div className="flex items-start gap-2 px-5 pb-4 pt-4">
        <div className="min-w-0 flex-1">
          <h3
            className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink"
            title={item.title}
          >
            {item.title}
          </h3>
          <div className="mt-1.5 flex items-center gap-2 text-xs text-ink-soft">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: def.accent }} />
              {def.label}
            </span>
            {meta.map((m) => (
              <span key={m} className="truncate before:mr-2 before:content-['·']">
                {m}
              </span>
            ))}
          </div>
        </div>

        {/* Actions: revealed on hover/focus with a mouse, always visible on touch screens */}
        {(onEdit || onDelete) && (
          <div className="-mr-2 flex shrink-0 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(item)}
                aria-label="Edit"
                title="Edit"
                className={actionBtn}
              >
                <Pencil className="size-4" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(item)}
                aria-label="Delete"
                title="Delete"
                className={`${actionBtn} hover:bg-danger-tonal hover:text-danger`}
              >
                <Trash2 className="size-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {engagement && (
        <div className="flex items-center gap-1 border-t border-line px-3 py-1.5">
          <button
            type="button"
            onClick={engagement.onLike}
            disabled={!engagement.canLike}
            aria-pressed={engagement.liked}
            aria-label={engagement.liked ? "Unlike" : "Like"}
            title={engagement.canLike ? (engagement.liked ? "Unlike" : "Like") : "Log in to like"}
            className={cn(engageBtn, engagement.liked && "text-danger hover:text-danger")}
          >
            <Heart className={cn("size-4", engagement.liked && "fill-current")} />
            {engagement.likes > 0 && formatCount(engagement.likes)}
          </button>
          <button
            type="button"
            onClick={engagement.onComments}
            aria-label={engagement.comments > 0 ? `Comments (${engagement.comments})` : "Comments"}
            title="Comments"
            className={engageBtn}
          >
            <MessageCircle className="size-4" />
            {engagement.comments > 0 && formatCount(engagement.comments)}
          </button>
        </div>
      )}

      {viewing && <ContentViewer item={item} def={def} onClose={() => setViewing(false)} />}
    </article>
  );
}
