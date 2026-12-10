"use client";

import Link from "next/link";
import { LogOut, X } from "lucide-react";
import { AllContentIcon } from "../../icons/AllContentIcon";
import { AppLogo } from "../../icons/AppLogo";
import { InstaIcon } from "../../icons/InstaIcon";
import { LinkIcon } from "../../icons/LinkIcon";
import { MusicIcon } from "../../icons/MusicIcon";
import { NotesIcon } from "../../icons/NotesIcon";
import { TwitterIcon } from "../../icons/TwitterIcon";
import { YoutubeIcon } from "../../icons/YoutubeIcon";
import { clearToken } from "../../lib/auth";
import { cn } from "../../lib/cn";

interface SidebarProps {
  specificContent: (title: string) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  isMobile: boolean;
  /** Currently selected category, used to highlight the active item. */
  selected?: string;
}

interface OptionProps {
  icon: React.ReactElement;
  title: string;
  active: boolean;
  onClick: (title: string) => void;
}

export function Sidebar({
  specificContent,
  sidebarOpen,
  setSidebarOpen,
  isMobile,
  selected = "All Content",
}: SidebarProps) {
  const options: Array<{ title: string; icon: React.ReactElement }> = [
    { title: "All Content", icon: <AllContentIcon size="md" /> },
    { title: "Notes", icon: <NotesIcon size="md" /> },
    { title: "Twitter", icon: <TwitterIcon size="md" /> },
    { title: "Instagram", icon: <InstaIcon size="md" /> },
    { title: "Youtube", icon: <YoutubeIcon size="md" /> },
    { title: "Music", icon: <MusicIcon size="md" /> },
    { title: "Link", icon: <LinkIcon size="md" /> },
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

        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto">
          {options.map((o) => (
            <Option
              key={o.title}
              icon={o.icon}
              title={o.title}
              active={selected === o.title}
              onClick={specificContent}
            />
          ))}
        </nav>

        <div className="border-t border-line pt-3">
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

function Option({ icon, title, active, onClick }: OptionProps) {
  return (
    <button
      type="button"
      onClick={() => onClick(title)}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-11 w-full items-center gap-4 rounded-full px-4 text-sm transition-colors",
        active
          ? "bg-brand-tonal font-medium text-brand-on-tonal"
          : "text-ink hover:bg-tonal",
      )}
    >
      <span className="flex size-5 shrink-0 items-center justify-center [&>svg]:size-5">{icon}</span>
      <span className="truncate">{title}</span>
    </button>
  );
}
