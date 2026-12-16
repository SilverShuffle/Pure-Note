"use client";

import Link from "next/link";
import { Folder, FolderPlus, Inbox, LogOut, Pencil, ShieldCheck, Trash2, X } from "lucide-react";
import { AllContentIcon } from "../../icons/AllContentIcon";
import { AppLogo } from "../../icons/AppLogo";
import { CONTENT_TYPES, sectionOf } from "@/lib/contentTypes";
import { clearToken } from "../../lib/auth";
import { cn } from "../../lib/cn";
import { type Collection, collectionFilter, GENERAL_FILTER } from "@/lib/collections";

/** Private board only. The public vault passes nothing, so it shows no collections. */
export interface CollectionsNav {
  items: Collection[];
  onCreate: () => void;
  onRename: (collection: Collection) => void;
  onDelete: (collection: Collection) => void;
}

interface SidebarProps {
  specificContent: (title: string) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  isMobile: boolean;
  /** Currently selected category, used to highlight the active item. */
  selected?: string;
  collectionsNav?: CollectionsNav;
}

interface OptionProps {
  icon: React.ReactElement;
  title: string;
  label: string;
  active: boolean;
  onClick: (title: string) => void;
  className?: string;
}

export function Sidebar({
  specificContent,
  sidebarOpen,
  setSidebarOpen,
  isMobile,
  selected = "All Content",
  collectionsNav,
}: SidebarProps) {
  const options: Array<{ title: string; label: string; icon: React.ReactElement }> = [
    { title: "All Content", label: "All Content", icon: <AllContentIcon size="md" /> },
    ...CONTENT_TYPES.map((t) => ({ title: t.type, label: t.label, icon: t.icon })),
  ];

  return (
    <aside
      aria-label="Content categories"
      className={cn(
        "overflow-hidden transition-[width,transform] duration-200 ease-out",
        isMobile
          ? cn(
              "fixed inset-y-0 left-0 z-40 w-72 bg-surface shadow-g3",
              sidebarOpen ? "translate-x-0" : "-translate-x-full",
            )
          : cn("sticky top-0 h-screen shrink-0", sidebarOpen ? "w-72" : "w-0"),
      )}
    >
      {/* Fixed-width inner box so content doesn't squash while the width animates */}
      <div className="flex h-full w-72 flex-col px-3 py-4">
        <div className="flex items-center justify-between px-3 pb-4">
          <Link href="/" className="flex items-center gap-2.5 text-ink">
            <AppLogo size={30} className="text-brand" />
            <span className="whitespace-nowrap text-xl font-medium tracking-tight">Pure Note</span>
          </Link>

          {isMobile && (
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="inline-flex size-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-tonal hover:text-ink"
            >
              <X className="size-5" />
            </button>
          )}
        </div>

        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto [scrollbar-width:thin]">
          {options.map((o) => (
            <Option
              key={o.title}
              icon={o.icon}
              title={o.title}
              label={o.label}
              active={sectionOf(selected) === o.title}
              onClick={specificContent}
            />
          ))}

          {collectionsNav && (
            <>
              <div className="mt-3 flex items-center justify-between border-t border-line px-4 pb-1 pt-3">
                <span className="text-xs font-medium uppercase tracking-wide text-ink-soft">
                  Collections
                </span>
                <button
                  type="button"
                  onClick={collectionsNav.onCreate}
                  aria-label="New collection"
                  className="inline-flex size-7 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-tonal hover:text-ink"
                >
                  <FolderPlus className="size-4" />
                </button>
              </div>

              <Option
                icon={<Inbox />}
                title={GENERAL_FILTER}
                label="General"
                active={selected === GENERAL_FILTER}
                onClick={specificContent}
              />
              {collectionsNav.items.map((c) => (
                <div key={c._id} className="group relative shrink-0">
                  <Option
                    icon={<Folder />}
                    title={collectionFilter(c._id)}
                    label={c.name}
                    active={selected === collectionFilter(c._id)}
                    onClick={specificContent}
                    className="pr-16"
                  />
                  {/* Always visible on touch screens, revealed on hover/focus on desktop */}
                  <div className="absolute inset-y-0 right-2 flex items-center gap-0.5 md:opacity-0 md:transition-opacity md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => collectionsNav.onRename(c)}
                      aria-label={`Rename ${c.name}`}
                      className="inline-flex size-7 items-center justify-center rounded-full text-ink-soft hover:bg-surface hover:text-ink"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => collectionsNav.onDelete(c)}
                      aria-label={`Delete ${c.name}`}
                      className="inline-flex size-7 items-center justify-center rounded-full text-ink-soft hover:bg-surface hover:text-danger"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
        </nav>

        <div className="border-t border-line pt-3">
          <Link
            href="/account"
            className="flex h-11 w-full items-center gap-4 rounded-full px-4 text-sm font-medium text-ink-soft transition-colors hover:bg-tonal hover:text-ink"
          >
            <ShieldCheck className="size-5" />
            Account &amp; security
          </Link>
          <button
            type="button"
            onClick={() => {
              clearToken();
              window.location.href = "/";
            }}
            className="flex h-11 w-full items-center gap-4 rounded-full px-4 text-sm font-medium text-ink-soft transition-colors hover:bg-tonal hover:text-ink"
          >
            <LogOut className="size-5" />
            Log out
          </button>
        </div>
      </div>
    </aside>
  );
}

function Option({ icon, title, label, active, onClick, className }: OptionProps) {
  return (
    <button
      type="button"
      onClick={() => onClick(title)}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-10 w-full shrink-0 items-center gap-4 rounded-full px-4 text-sm transition-colors",
        active ? "bg-brand-tonal font-medium text-brand-on-tonal" : "text-ink hover:bg-tonal",
        className,
      )}
    >
      <span className="flex size-5 shrink-0 items-center justify-center [&>svg]:size-5">
        {icon}
      </span>
      <span className="truncate">{label}</span>
    </button>
  );
}
