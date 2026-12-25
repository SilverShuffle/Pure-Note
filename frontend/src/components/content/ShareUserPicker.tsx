"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { Check, Search, X } from "lucide-react";
import { TextField } from "@/components/ui/Field";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { API_BASE } from "@/lib/config";
import { getToken } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { type ShareableUser, userLabel } from "@/lib/brainSharing";

interface ShareUserPickerProps {
  selected: ShareableUser[];
  onChange: (users: ShareableUser[]) => void;
}

/** Search + multi-select list of the other users of the app. */
export function ShareUserPicker({ selected, onChange }: ShareUserPickerProps) {
  const [query, setQuery] = useState("");
  // The query the latest response belongs to. While it differs from `query`, we are loading.
  const [result, setResult] = useState<{
    query: string;
    users: ShareableUser[];
    failed: boolean;
  } | null>(null);
  const users = result?.users ?? [];
  const state = result?.query !== query ? "loading" : result.failed ? "error" : "ready";

  useEffect(() => {
    const controller = new AbortController();
    // Debounce typing; the first load (empty query) goes out right away.
    const timer = setTimeout(
      () => {
        axios
          .get<ShareableUser[]>(`${API_BASE}/brain/shareable-users`, {
            headers: { Authorization: getToken() },
            params: { q: query.trim() || undefined, limit: 50 },
            signal: controller.signal,
          })
          .then(({ data }) => setResult({ query, users: data, failed: false }))
          .catch((e) => {
            if (!axios.isCancel(e)) setResult({ query, users: [], failed: true });
          });
      },
      query ? 250 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const selectedIds = new Set(selected.map((u) => u._id));
  const toggle = (user: ShareableUser) =>
    onChange(
      selectedIds.has(user._id) ? selected.filter((s) => s._id !== user._id) : [...selected, user],
    );

  return (
    <div className="space-y-3">
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Selected users">
          {selected.map((u) => (
            <li
              key={u._id}
              className="inline-flex items-center gap-1.5 rounded-full bg-brand-tonal py-1 pl-1 pr-2 text-xs font-medium text-brand-on-tonal"
            >
              <UserAvatar name={userLabel(u)} src={u.avatarUrl} className="size-5 text-[10px]" />
              {userLabel(u)}
              <button
                type="button"
                onClick={() => toggle(u)}
                aria-label={`Remove ${userLabel(u)}`}
                className="inline-flex size-4 items-center justify-center rounded-full hover:bg-black/10"
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <TextField
        label="Share with"
        placeholder="Search people by name"
        icon={<Search />}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div
        className="max-h-56 overflow-y-auto rounded-xl border border-line"
        role="group"
        aria-label="People"
      >
        {state === "loading" && (
          <p className="px-4 py-6 text-center text-sm text-ink-soft">Loading people…</p>
        )}
        {state === "error" && (
          <p className="px-4 py-6 text-center text-sm text-danger" role="alert">
            Could not load users. Try again.
          </p>
        )}
        {state === "ready" && users.length === 0 && (
          <p className="px-4 py-6 text-center text-sm text-ink-soft">
            {query ? "No one matches that search." : "No other users have joined yet."}
          </p>
        )}
        {state === "ready" &&
          users.map((u) => {
            const checked = selectedIds.has(u._id);
            return (
              <button
                key={u._id}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => toggle(u)}
                className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-tonal"
              >
                <UserAvatar name={userLabel(u)} src={u.avatarUrl} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">
                    {userLabel(u)}
                  </span>
                  <span className="block truncate text-xs text-ink-soft">@{u.username}</span>
                </span>
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-md border",
                    checked ? "border-brand bg-brand text-brand-on" : "border-line",
                  )}
                >
                  {checked && <Check className="size-3.5" />}
                </span>
              </button>
            );
          })}
      </div>
    </div>
  );
}
