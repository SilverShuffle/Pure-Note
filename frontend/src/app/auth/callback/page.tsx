"use client";

import axios from "axios";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { AuthShell } from "@/components/layout/AuthShell";
import { setToken } from "@/lib/auth";
import { API_BASE } from "@/lib/config";

/** Landing page for Google / GitHub logins: swaps the one-time code for a session token. */
export default function AuthCallback() {
  const router = useRouter();
  const ran = useRef(false); // the code is single-use, so never exchange it twice (React strict mode)

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const code = new URLSearchParams(window.location.search).get("code");
    if (!code) {
      router.replace("/login?error=oauth_failed");
      return;
    }

    axios
      .post<{ token: string }>(`${API_BASE}/auth/exchange`, { code })
      .then((res) => {
        setToken(res.data.token);
        router.replace("/userPage");
      })
      .catch(() => router.replace("/login?error=oauth_failed"));
  }, [router]);

  return (
    <AuthShell title="Signing you in…" subtitle="One moment, finishing up.">
      {null}
    </AuthShell>
  );
}
