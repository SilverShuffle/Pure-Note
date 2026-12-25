"use client";

import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/cn";

interface Props {
  suggestions: string[];
  /** The username currently in the field, so the matching chip can look selected. */
  current?: string;
  loading?: boolean;
  onPick: (username: string) => void;
  onShuffle?: () => void;
}

const chip =
  "rounded-full border border-line px-3 py-1 text-xs text-ink-soft transition-colors " +
  "hover:bg-tonal hover:text-ink";

/** Tappable username ideas shown under the username field (Reddit-style). */
export function UsernameSuggestions({ suggestions, current, loading, onPick, onShuffle }: Props) {
  if (!suggestions.length) return null;
  return (
    <div className="-mt-1 text-left" aria-live="polite">
      <p className="mb-1.5 text-xs text-ink-soft">Suggestions</p>
      <div className="flex flex-wrap items-center gap-2">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onPick(s)}
            className={cn(chip, s === current && "border-brand text-ink")}
          >
            @{s}
          </button>
        ))}
        {onShuffle && (
          <button
            type="button"
            onClick={onShuffle}
            disabled={loading}
            aria-label="Show more suggestions"
            className={cn(chip, "inline-flex items-center gap-1 disabled:opacity-60")}
          >
            <RefreshCw className={cn("size-3", loading && "animate-spin")} />
            More
          </button>
        )}
      </div>
    </div>
  );
}
