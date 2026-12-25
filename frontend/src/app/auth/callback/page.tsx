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
      .then(async (res) => {
        const token = res.data.token;
        setToken(token);
        // New Google / GitHub accounts get a generated username; let the person confirm or change it once.
        const needsUsername = await axios
          .get<{ usernameConfirmed: boolean }>(`${API_BASE}/me`, {
            headers: { Authorization: token },
          })
          .then((me) => me.data.usernameConfirmed === false)
          .catch(() => false);
        router.replace(needsUsername ? "/choose-username" : "/userPage");
      })
      .catch(() => router.replace("/login?error=oauth_failed"));
  }, [router]);

  return (
    <AuthShell title="Signing you in…" subtitle="One moment, finishing up.">
      {null}
    </AuthShell>
  );
}
