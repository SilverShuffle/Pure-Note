"use client";

import { Inbox, Menu } from "lucide-react";
import type { ReactNode } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { SearchComponent } from "@/components/search/SearchComponent";
import AISearchBar from "@/components/search/AISearchBar";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

interface BoardLayoutProps {
  // sidebar
  selected: string;
  onSelect: (title: string) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  isMobile: boolean;
  // header
  title: string;
  count: number;
  isSearchActive: boolean;
  onSearchResults: (results: any) => void;
  onClearSearch: () => void;
  hash?: string;
  /** Buttons shown next to "Ask AI" (e.g. Add content / Share). */
  actions?: ReactNode;
  /** Extra chips shown beside the title. */
  chips?: ReactNode;
  children: ReactNode;
}

/** Shared dashboard frame for the private board and public vault boards. */
export function BoardLayout({
  selected,
  onSelect,
  sidebarOpen,
  setSidebarOpen,
  isMobile,
  title,
  count,
  isSearchActive,
  onSearchResults,
  onClearSearch,
  hash,
  actions,
  chips,
  children,
}: BoardLayoutProps) {
  return (
    <div className="flex min-h-screen bg-page">
      <Sidebar
        specificContent={onSelect}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        selected={selected}
      />

      {/* Mobile overlay */}
      {isMobile && sidebarOpen && (
        <div
          className="fixed inset-0 z-30 animate-fade bg-black/50 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex flex-wrap items-center gap-2 bg-page/90 px-3 py-3 backdrop-blur sm:gap-3 sm:px-4">
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-tonal hover:text-ink"
          >
            <Menu className="size-5" />
          </button>

          <div className="min-w-[180px] flex-1 sm:max-w-2xl">
            <SearchComponent
              onSearchResults={onSearchResults}
              onClearSearch={onClearSearch}
              hash={hash}
            />
          </div>

          <div className="ml-auto flex items-center gap-2">
            <AISearchBar hash={hash} />
            {actions}
            <ThemeToggle />
          </div>
        </header>

        {/* Content panel */}
        <main className="flex-1 border-t border-line bg-surface p-4 sm:p-6 md:mx-3 md:mb-3 md:rounded-3xl md:border">
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <h1 className="text-[22px] font-medium text-ink">
              {isSearchActive ? "Search Results" : title}
            </h1>
            <span className="rounded-full bg-tonal px-3 py-1 text-xs font-medium text-ink-soft">
              {count} {count === 1 ? "item" : "items"}
            </span>
            {chips}
            {isSearchActive && (
              <button
                type="button"
                onClick={onClearSearch}
                className="rounded-full bg-brand-tonal px-3 py-1 text-xs font-medium text-brand-on-tonal transition-opacity hover:opacity-80"
              >
                Clear search
              </button>
            )}
          </div>

          {children}
        </main>
      </div>
    </div>
  );
}

export function ContentGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
      {children}
    </div>
  );
}

export function EmptyState({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-col items-center px-4 py-20 text-center">
      <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-tonal text-ink-soft">
        <Inbox className="size-7" />
      </div>
      <p className="text-lg font-medium text-ink">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-ink-soft">{subtitle}</p>
    </div>
  );
}
