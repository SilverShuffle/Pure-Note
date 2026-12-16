"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

const initials = (name: string) =>
  name
    .split(/[\s_.-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "?";

/** Provider photo if we have one and it loads; otherwise initials on a tonal circle. */
export function UserAvatar({
  name,
  src,
  className,
}: {
  name: string;
  src?: string | null;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  const base = cn(
    "inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full",
    className,
  );

  if (src && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- remote provider avatars; avoids next/image domain config
      <img
        src={src}
        alt=""
        referrerPolicy="no-referrer" /* Google avatars 403 with a referrer */
        onError={() => setBroken(true)}
        className={cn(base, "object-cover")}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(base, "bg-brand-tonal text-sm font-medium text-brand-on-tonal")}
    >
      {initials(name)}
    </span>
  );
}
