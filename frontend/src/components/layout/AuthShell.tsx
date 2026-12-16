import type { ReactNode } from "react";
import { AppLogo } from "@/icons/AppLogo";
import { Navbar } from "./Navbar";

interface AuthShellProps {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

/** Shared frame for login / signup / otp / password pages. */
export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="min-h-screen bg-page">
      <Navbar />
      <main className="flex min-h-screen items-center justify-center px-4 pb-10 pt-24">
        <div className="w-full max-w-[440px] rounded-[28px] border border-line bg-surface px-6 py-10 sm:px-10">
          <div className="mb-8 flex flex-col items-center text-center">
            <AppLogo size={44} className="text-brand" />
            <h1 className="mt-4 text-2xl font-medium text-ink">{title}</h1>
            {subtitle && <p className="mt-2 text-sm leading-relaxed text-ink-soft">{subtitle}</p>}
          </div>

          {children}

          {footer && (
            <div className="mt-8 space-y-2 text-center text-sm text-ink-soft">{footer}</div>
          )}
        </div>
      </main>
    </div>
  );
}

export const authLink = "font-medium text-brand hover:underline";
