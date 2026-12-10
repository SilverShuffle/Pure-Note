"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "../ui/Button";
import { AppLogo } from "../../icons/AppLogo";
import { useEffect, useState, type ReactElement } from "react";
import { getToken, clearToken } from "../../lib/auth";
// import { nav } from "framer-motion/client";

interface NavbarProps {
  render?: () => ReactElement;
}

export function Navbar({ render }: NavbarProps): ReactElement {
  const [token, setTokenState] = useState<string | null>(null);
  const router = useRouter();

  // Read the token after mount: localStorage does not exist during server rendering.
  useEffect(() => {
    setTokenState(getToken());
  }, []);

  const publicBrain = () => {
    router.push("/public/vault");
  };

  return (
    <nav className="fixed top-0 left-0 w-screen bg-white/30 backdrop-blur-xl shadow-sm border-b border-primary-200 z-50">
      <div className="mx-auto px-10 py-4 flex justify-between items-center">
        <Link href="/">
          <h1 className="flex gap-4 text-3xl font-bold tracking-tight">
            <AppLogo /> Pure Note
          </h1>
        </Link>
        <div className="hidden md:flex space-x-6 items-center">
          {!token && (
            <>
              <Link href="/login" className="text-primary-600 hover:text-primary-900 transition">
                Login
              </Link>
              <Link href="/signup" className="text-primary-600 hover:text-primary-900 transition">
                Sign Up
              </Link>
            </>
          )}
          {token && (
            <div
              onClick={() => {
                clearToken();
                setTokenState(null);
                render?.();
              }}
              className="text-primary-600 hover:text-primary-900 transition hover:cursor-pointer"
            >
              Log Out
            </div>
          )}
          <Button size="sm" variant="primary" text="Public Vault" onClick={publicBrain} />
        </div>
      </div>
    </nav>
  );
}
