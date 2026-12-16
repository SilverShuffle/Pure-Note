"use client";

import Link from "next/link";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { UserAvatar } from "./UserAvatar";

/** Avatar + name in the top bar. Links to the account page. Renders nothing when logged out. */
export function UserChip() {
  const user = useCurrentUser();
  if (!user) return null;
  const name = user.displayName || user.username;

  return (
    <Link
      href="/account"
      title={`${name} — ${user.email}`}
      className="flex items-center gap-2 rounded-full py-1 pl-1 pr-1 transition-colors hover:bg-tonal md:pr-3"
    >
      <UserAvatar name={name} src={user.avatarUrl} className="size-8" />
      <span className="hidden max-w-[10rem] truncate text-sm font-medium text-ink md:inline">
        {name}
      </span>
    </Link>
  );
}
