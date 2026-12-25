import { SHORTS, VIDEOS } from "@/lib/contentTypes";
import { cn } from "@/lib/cn";

const TABS = [
  { value: "Youtube", label: "All" },
  { value: VIDEOS, label: "Videos" },
  { value: SHORTS, label: "Shorts" },
];

/** Segmented filter shown only inside the YouTube section. */
export function YouTubeTabs({
  selected,
  onSelect,
}: {
  selected: string;
  onSelect: (value: string) => void;
}) {
  if (!TABS.some((t) => t.value === selected)) return null;
  return (
    <div
      role="group"
      aria-label="YouTube filter"
      className="mb-5 inline-flex gap-1 rounded-full bg-tonal p-1"
    >
      {TABS.map((t) => (
        <button
          key={t.value}
          type="button"
          aria-pressed={selected === t.value}
          onClick={() => onSelect(t.value)}
          className={cn(
            "rounded-full px-4 py-1.5 text-sm transition-colors",
            selected === t.value
              ? "bg-surface font-medium text-ink shadow-g1"
              : "text-ink-soft hover:text-ink",
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
