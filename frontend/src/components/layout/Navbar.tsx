"use client";

import Link from "next/link";
import { useEffect, useState, type ReactElement } from "react";
import { AppLogo } from "@/icons/AppLogo";
import { getToken, clearToken } from "@/lib/auth";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { buttonStyles } from "@/components/ui/Button";

interface NavbarProps {
  render?: () => ReactElement;
}

const textLink =
  "inline-flex h-10 items-center rounded-full px-4 text-sm font-medium text-ink-soft transition-colors hover:bg-tonal hover:text-ink";

export function Navbar({ render }: NavbarProps): ReactElement {
  const [token, setTokenState] = useState<string | null>(null);

  // Read the token after mount: localStorage does not exist during server rendering.
  useEffect(() => {
    setTokenState(getToken());
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-line bg-page/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 text-ink">
          <AppLogo size={30} className="text-brand" />
          <span className="text-xl font-medium tracking-tight">Pure Note</span>
        </Link>

        <nav className="flex items-center gap-1">
          <Link href="/public/vault" className={`${textLink} hidden sm:inline-flex`}>
            Public Vault
          </Link>

          {!token && (
            <>
              <Link href="/login" className={textLink}>
                Login
              </Link>
              <Link href="/signup" className={`${buttonStyles("primary", "sm")} ml-1`}>
                Sign up
              </Link>
            </>
          )}

          {token && (
            <button
              type="button"
              onClick={() => {
                clearToken();
                setTokenState(null);
                render?.();
              }}
              className={textLink}
            >
              Log out
            </button>
          )}

          <span className="ml-1">
            <ThemeToggle />
          </span>
        </nav>
      </div>
    </header>
  );
}
