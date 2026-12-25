"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { API_BASE } from "@/lib/config";
import { getToken } from "@/lib/auth";

export interface CurrentUser {
  username: string;
  /** false right after a Google / GitHub sign-up, until the person confirms or changes the generated one. */
  usernameConfirmed: boolean;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
}

/** Fetches GET /me once per mount. Returns null while loading, when logged out, or on error. */
export function useCurrentUser() {
  const [user, setUser] = useState<CurrentUser | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const controller = new AbortController();
    axios
      .get<CurrentUser>(`${API_BASE}/me`, {
        headers: { Authorization: token },
        signal: controller.signal,
      })
      .then(({ data }) => setUser(data))
      .catch(() => setUser(null));
    return () => controller.abort();
  }, []);

  return user;
}
