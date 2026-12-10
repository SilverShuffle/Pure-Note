"use client";

import { useEffect } from "react";
import { ExternalLink, Trash2 } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";

declare global {
  interface Window {
    instgrm?: any;
  }
}

interface CardProps {
  startIcon: any;
  title: string;
  type: "Youtube" | "Twitter" | "Instagram" | "Notes" | "Link" | "Music";
  link: string;
  description?: string;
  onClickDelete?: () => void;
}

const isHttpUrl = (value: string) => /^https?:\/\//i.test(value);

const hostname = (value: string) => {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
};

export const Card = (props: CardProps) => {
  const { theme } = useTheme();

  const getYoutubeEmbedUrl = (url: string) => {
    try {
      const urlObj = new URL(url);
      let videoId = "";

      if (urlObj.hostname === "youtu.be") {
        videoId = urlObj.pathname.slice(1);
      } else if (urlObj.hostname === "www.youtube.com" || urlObj.hostname === "youtube.com") {
        videoId = urlObj.searchParams.get("v") || "";
      }

      return videoId ? `https://www.youtube.com/embed/${videoId}` : url;
    } catch {
      return url;
    }
  };

  useEffect(() => {
    if (props.type === "Instagram") {
      const scriptId = "instagram-embed";
      if (!document.getElementById(scriptId)) {
        const script = document.createElement("script");
        script.id = scriptId;
        script.src = "https://www.instagram.com/embed.js";
        script.async = true;
        document.body.appendChild(script);
      } else {
        window?.instgrm?.Embeds?.process?.();
      }
    }
  }, [props.type, props.link]);

  const isEmbed = props.type === "Youtube" || props.type === "Twitter" || props.type === "Instagram";
  const canOpen = isHttpUrl(props.link);

  return (
    <article className="flex w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-shadow duration-200 hover:shadow-g1">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-tonal text-brand-on-tonal [&>svg]:size-4">
          {props.startIcon}
        </span>
        <h3 className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink" title={props.title}>
          {props.title}
        </h3>

        <div className="-mr-1 flex shrink-0 items-center">
          {canOpen && (
            <a
              href={props.link}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open original"
              title="Open original"
              className="inline-flex size-8 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-tonal hover:text-ink"
            >
              <ExternalLink className="size-4" />
            </a>
          )}
          {props.onClickDelete && (
            <button
              type="button"
              onClick={props.onClickDelete}
              aria-label="Delete"
              title="Delete"
              className="inline-flex size-8 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-danger-tonal hover:text-danger"
            >
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* Embeds */}
      {props.type === "Youtube" && (
        <div className="aspect-video w-full bg-tonal">
          <iframe
            className="h-full w-full"
            src={getYoutubeEmbedUrl(props.link)}
            allowFullScreen
            title={props.title}
            loading="lazy"
          />
        </div>
      )}

      {props.type === "Twitter" && (
        <div className="px-4 pb-4">
          <blockquote key={theme} className="twitter-tweet" data-width="100%" data-theme={theme}>
            <a href={props.link}></a>
          </blockquote>
        </div>
      )}

      {props.type === "Instagram" && (
        <div className="w-full overflow-hidden px-4 pb-4">
          <blockquote
            className="instagram-media"
            data-instgrm-permalink={props.link.split("?")[0]}
            data-instgrm-version="14"
            style={{
              background: "#FFF",
              border: 0,
              margin: 0,
              width: "100%",
              maxWidth: "100%",
            }}
          />
        </div>
      )}

      {/* Notes, links and music have nothing to embed: show what we know about them */}
      {!isEmbed && (props.description || canOpen) && (
        <div className="space-y-2 px-4 pb-4">
          {props.description && (
            <p className="line-clamp-4 whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">
              {props.description}
            </p>
          )}
          {canOpen && (
            <a
              href={props.link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center rounded-full bg-tonal px-3 py-1 text-xs text-ink-soft transition-colors hover:text-ink"
            >
              <span className="truncate">{hostname(props.link)}</span>
            </a>
          )}
        </div>
      )}
    </article>
  );
};
