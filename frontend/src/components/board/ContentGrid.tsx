"use client";

import type { ReactNode } from "react";

/** Cards share one 16:9 preview + fixed footer, so a plain auto-fill grid lines up cleanly. */
export function ContentGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] gap-x-5 gap-y-6">
      {children}
    </div>
  );
}
