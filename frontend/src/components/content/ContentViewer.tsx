"use client";

import { createPortal } from "react-dom";
import { ExternalLink } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import { InstagramEmbed, TwitterEmbed, YoutubeEmbed } from "@/components/embeds/Embeds";
import { Modal } from "@/components/ui/Modal";
import type { ContentItem, ContentTypeDef } from "@/lib/contentTypes";
import { isHttpUrl, youtubeInfo } from "@/lib/embedUrls";

/**
 * Full view of one item: the live embed (loaded only now) or the full note text.
 * Portaled to <body>: the card's hover transform would otherwise trap the fixed-position modal.
 */
export function ContentViewer({
  item,
  def,
  onClose,
}: {
  item: ContentItem;
  def: ContentTypeDef;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  const link = isHttpUrl(item.link) ? item.link : undefined;
  const yt = link && def.embed === "youtube" ? youtubeInfo(link) : null;

  return createPortal(
    <Modal
      open
      onClose={onClose}
      title={<span className="line-clamp-1">{item.title}</span>}
      widthClass={yt && !yt.isShort ? "max-w-4xl" : "max-w-xl"}
      headerActions={
        link && (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open original"
            title="Open original"
            className="inline-flex size-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-tonal hover:text-ink"
          >
            <ExternalLink className="size-5" />
          </a>
        )
      }
    >
      {link && yt && (
        <div
          className={
            yt.isShort
              ? "mx-auto aspect-[9/16] h-[70vh] overflow-hidden rounded-2xl"
              : "aspect-video overflow-hidden rounded-2xl"
          }
        >
          <YoutubeEmbed link={link} title={item.title} autoplay />
        </div>
      )}
      {link && def.embed === "twitter" && <TwitterEmbed link={link} theme={theme} />}
      {link && def.embed === "instagram" && <InstagramEmbed link={link} />}

      {item.description && (
        <p
          className={`whitespace-pre-wrap leading-relaxed text-ink ${def.embed ? "mt-4 text-sm text-ink-soft" : "text-[15px]"}`}
        >
          {item.description}
        </p>
      )}
    </Modal>,
    document.body,
  );
}
