"use client";

import axios from "axios";
import { KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, buttonStyles } from "@/components/ui/Button";
import { setToken } from "@/lib/auth";
import { API_BASE } from "@/lib/config";
import { passkeyErrorMessage, signInWithPasskey } from "@/lib/passkey";
import { GithubIcon, GoogleIcon } from "./icons";

interface Providers {
  google: boolean;
  github: boolean;
  passkey: boolean;
}

/** "Continue with Google / GitHub / passkey" block shown under the login and signup forms. */
export function SocialAuth({ showPasskey = true }: { showPasskey?: boolean }) {
  const router = useRouter();
  const [providers, setProviders] = useState<Providers | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    axios
      .get<Providers>(`${API_BASE}/auth/providers`)
      .then((res) => setProviders(res.data))
      .catch(() => setProviders({ google: false, github: false, passkey: false }));
  }, []);

  async function handlePasskey() {
    setError("");
    setBusy(true);
    try {
      setToken(await signInWithPasskey());
      router.push("/userPage");
    } catch (err) {
      setError(passkeyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!providers) return null;
  const passkeyEnabled = showPasskey && providers.passkey;
  if (!providers.google && !providers.github && !passkeyEnabled) return null;

  return (
    <div className="mt-6">
      <div className="mb-5 flex items-center gap-3 text-xs uppercase tracking-wide text-ink-soft">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>

      <div className="space-y-3">
        {providers.google && (
          <a
            href={`${API_BASE}/auth/google`}
            className={buttonStyles("secondary", "lg", true, "text-ink")}
          >
            <span className="inline-flex size-[18px] shrink-0">
              <GoogleIcon />
            </span>
            Continue with Google
          </a>
        )}
        {providers.github && (
          <a
            href={`${API_BASE}/auth/github`}
            className={buttonStyles("secondary", "lg", true, "text-ink")}
          >
            <span className="inline-flex size-[18px] shrink-0">
              <GithubIcon />
            </span>
            Continue with GitHub
          </a>
        )}
        {passkeyEnabled && (
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            startIcon={<KeyRound />}
            text="Sign in with a passkey"
            onClick={handlePasskey}
            disabled={busy}
          />
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-center text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
