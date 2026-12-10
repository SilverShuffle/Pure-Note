"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "./ThemeProvider";

/** Icon-only light/dark switch. Icons swap with CSS so there is no hydration flicker. */
export function ThemeToggle() {
  const { toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle light and dark theme"
      title="Toggle theme"
      className="inline-flex size-10 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-tonal hover:text-ink"
    >
      <Sun className="hidden size-5 dark:block" />
      <Moon className="block size-5 dark:hidden" />
    </button>
  );
}
