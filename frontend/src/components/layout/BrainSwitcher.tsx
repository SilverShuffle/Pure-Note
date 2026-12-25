"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe, Lock, Pencil, Plus, Trash2, Users } from "lucide-react";
import { cn } from "@/lib/cn";
import { type Brain, MAX_BRAINS } from "@/lib/brains";
import type { BrainVisibility } from "@/lib/brainSharing";

const ICONS: Record<BrainVisibility, typeof Lock> = { private: Lock, shared: Users, public: Globe };

interface BrainSwitcherProps {
  brains: Brain[];
  activeId: string | null;
  onSelect: (brain: Brain) => void;
  onCreate: () => void;
  onRename: (brain: Brain) => void;
  onDelete: (brain: Brain) => void;
}

/** Header dropdown to move between the user's brains, and to add, rename or delete one. */
export function BrainSwitcher({
  brains,
  activeId,
  onSelect,
  onCreate,
  onRename,
  onDelete,
}: BrainSwitcherProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const active = brains.find((b) => b._id === activeId);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!active) return null;
  const ActiveIcon = ICONS[active.type];

  return (
    <div ref={root} className="min-w-0 sm:relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Brain: ${active.brainName}. Switch brain`}
        className="inline-flex h-10 max-w-full sm:max-w-[200px] items-center gap-2 rounded-full bg-tonal px-3 text-sm font-medium text-ink transition-colors hover:bg-line"
      >
        <ActiveIcon className="size-4 shrink-0 text-ink-soft" />
        <span className="truncate">{active.brainName}</span>
        <ChevronDown className="size-4 shrink-0 text-ink-soft" />
      </button>

      {open && (
        <div className="absolute inset-x-3 top-full z-40 mt-2 sm:left-auto sm:right-0 sm:w-72 rounded-2xl border border-line bg-surface p-2 shadow-g1">
          <ul role="listbox" aria-label="Your brains" className="max-h-72 overflow-y-auto">
            {brains.map((b) => {
              const Icon = ICONS[b.type];
              const selected = b._id === activeId;
              return (
                <li key={b._id} role="option" aria-selected={selected}>
                  <div
                    className={cn(
                      "group flex items-center gap-1 rounded-xl pr-1 transition-colors hover:bg-tonal",
                      selected && "bg-tonal",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        if (!selected) onSelect(b);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left text-sm text-ink"
                    >
                      <Icon className="size-4 shrink-0 text-ink-soft" />
                      <span className="min-w-0 flex-1 truncate">{b.brainName}</span>
                      <span className="shrink-0 text-xs text-ink-soft">{b.itemCount}</span>
                      {selected && <Check className="size-4 shrink-0 text-brand" />}
                    </button>
                    {selected && (
                      <>
                        <button
                          type="button"
                          aria-label={`Rename ${b.brainName}`}
                          onClick={() => {
                            setOpen(false);
                            onRename(b);
                          }}
                          className="rounded-full p-2 text-ink-soft hover:text-ink"
                        >
                          <Pencil className="size-4" />
                        </button>
                        {brains.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Delete ${b.brainName}`}
                            onClick={() => {
                              setOpen(false);
                              onDelete(b);
                            }}
                            className="rounded-full p-2 text-ink-soft hover:text-danger"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            disabled={brains.length >= MAX_BRAINS}
            onClick={() => {
              setOpen(false);
              onCreate();
            }}
            className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-brand transition-colors hover:bg-tonal disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="size-4" />
            {brains.length >= MAX_BRAINS ? `Limit of ${MAX_BRAINS} brains reached` : "New brain"}
          </button>
        </div>
      )}
    </div>
  );
}
