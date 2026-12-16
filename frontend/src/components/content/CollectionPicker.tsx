"use client";

import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { Check, ChevronDown, FolderPlus, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Collection } from "@/lib/collections";

type Mode = "single" | "multiple";

interface CollectionPickerProps {
  collections: Collection[];
  /** Selected collection ids. Empty = General (the default). */
  value: string[];
  onChange: (ids: string[]) => void;
  /** Creates a collection and resolves with it. Rejects with an axios error if the name is taken/invalid. */
  onCreate: (name: string) => Promise<Collection>;
}

/**
 * Optional "add to collection" dropdown. Opens inline (not as a floating popover) so it
 * can't be clipped by the modal's scroll area.
 */
export function CollectionPicker({
  collections,
  value,
  onChange,
  onCreate,
}: CollectionPickerProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>(value.length > 1 ? "multiple" : "single");
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const nameInput = useRef<HTMLInputElement>(null);
  const [focusNameInput, setFocusNameInput] = useState(false);

  // The input only exists once the dropdown is open, so focus it after the render that opens it.
  useEffect(() => {
    if (focusNameInput && open) {
      nameInput.current?.focus();
      setFocusNameInput(false);
    }
  }, [focusNameInput, open]);

  const selectedNames = value
    .map((id) => collections.find((c) => c._id === id)?.name)
    .filter((n): n is string => Boolean(n));
  const summary = selectedNames.length ? selectedNames.join(", ") : "General (default)";

  const changeMode = (next: Mode) => {
    setMode(next);
    // Single can only hold one, so keep the first pick.
    if (next === "single" && value.length > 1) onChange(value.slice(0, 1));
  };

  const toggle = (id: string) => {
    if (mode === "single") return onChange(value[0] === id ? [] : [id]);
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  };

  const create = async () => {
    const name = newName.trim();
    if (!name || creating) return;
    setCreating(true);
    setError("");
    try {
      const created = await onCreate(name);
      setNewName("");
      onChange(mode === "single" ? [created._id] : [...value, created._id]);
    } catch (e) {
      const msg = axios.isAxiosError(e) ? e.response?.data?.message : undefined;
      setError(msg || "Collection could not be created");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-sm font-medium text-ink">Collection (optional)</span>
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setFocusNameInput(true);
          }}
          className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-sm font-medium text-brand transition-colors hover:bg-tonal"
        >
          <Plus className="size-4" />
          New collection
        </button>
      </div>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex h-12 w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 text-left text-[15px] transition-colors hover:border-ink-soft focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
      >
        <span className={cn("truncate", selectedNames.length ? "text-ink" : "text-ink-soft")}>
          {summary}
        </span>
        <ChevronDown
          className={cn(
            "size-[18px] shrink-0 text-ink-soft transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div className="mt-2 rounded-xl border border-line bg-surface p-2">
          {/* Single / multiple switch, always at the top */}
          <div
            role="group"
            aria-label="Selection mode"
            className="mb-2 flex gap-1 rounded-full bg-tonal p-1"
          >
            {(["single", "multiple"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => changeMode(m)}
                className={cn(
                  "flex-1 rounded-full px-3 py-1 text-sm transition-colors",
                  mode === m
                    ? "bg-surface font-medium text-ink shadow-g1"
                    : "text-ink-soft hover:text-ink",
                )}
              >
                {m === "single" ? "Single" : "Multiple"}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Collections"
            className="max-h-48 overflow-y-auto [scrollbar-width:thin]"
          >
            {collections.length === 0 ? (
              <p className="px-3 py-3 text-sm text-ink-soft">
                No collections yet. Create one below, or skip this to save to General.
              </p>
            ) : (
              collections.map((c) => {
                const checked = value.includes(c._id);
                return (
                  <button
                    key={c._id}
                    type="button"
                    role={mode === "single" ? "radio" : "checkbox"}
                    aria-checked={checked}
                    onClick={() => toggle(c._id)}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-tonal"
                  >
                    <span
                      className={cn(
                        "flex size-[18px] shrink-0 items-center justify-center border",
                        mode === "single" ? "rounded-full" : "rounded",
                        checked ? "border-brand bg-brand text-white" : "border-ink-soft",
                      )}
                    >
                      {checked && <Check className="size-3" strokeWidth={3} />}
                    </span>
                    <span className="truncate">{c.name}</span>
                  </button>
                );
              })
            )}
          </div>

          {/* Inline create. Enter must not submit the surrounding form. */}
          <div className="mt-2 flex items-center gap-2 border-t border-line pt-2">
            <FolderPlus className="ml-2 size-[18px] shrink-0 text-ink-soft" />
            <input
              ref={nameInput}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                create();
              }}
              maxLength={50}
              placeholder="New collection"
              aria-label="New collection name"
              className="h-9 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-soft/80"
            />
            <button
              type="button"
              onClick={create}
              disabled={!newName.trim() || creating}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-brand transition-colors hover:bg-tonal disabled:opacity-50"
            >
              {creating ? "Adding…" : "Create"}
            </button>
          </div>
          {error && (
            <p role="alert" className="px-2 pt-1 text-xs text-danger">
              {error}
            </p>
          )}
        </div>
      )}

      <p className="mt-1.5 text-xs text-ink-soft">
        {mode === "single" ? "Pick one collection." : "Pick as many collections as you like."} Skip
        it and this goes to General.
      </p>
    </div>
  );
}
