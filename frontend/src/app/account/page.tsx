"use client";

import axios from "axios";
import { KeyRound, Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { DeleteAccount } from "@/components/account/DeleteAccount";
import { GithubIcon, GoogleIcon } from "@/components/auth/icons";
import { AuthShell, authLink } from "@/components/layout/AuthShell";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { getToken } from "@/lib/auth";
import { authErrorMessage } from "@/lib/authErrors";
import { API_BASE } from "@/lib/config";
import { addPasskey, passkeyErrorMessage } from "@/lib/passkey";

type Provider = "google" | "github";

interface Methods {
  username: string;
  email: string;
  hasPassword: boolean;
  identities: Array<{ provider: Provider; email?: string }>;
  passkeys: Array<{
    id: string;
    name: string;
    backedUp: boolean;
    createdAt: string;
    lastUsedAt?: string;
  }>;
}

const PROVIDERS: Array<{ id: Provider; label: string; icon: React.ReactElement }> = [
  { id: "google", label: "Google", icon: <GoogleIcon /> },
  { id: "github", label: "GitHub", icon: <GithubIcon /> },
];

const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleDateString() : "never");

function Row({
  icon,
  title,
  detail,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  detail?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line px-4 py-3">
      <span className="inline-flex size-5 shrink-0 items-center justify-center text-ink-soft [&>svg]:size-5">
        {icon}
      </span>
      <div className="min-w-0 flex-1 text-left">
        <p className="truncate text-sm font-medium text-ink">{title}</p>
        {detail && <p className="truncate text-xs text-ink-soft">{detail}</p>}
      </div>
      {action}
    </div>
  );
}

export default function Account() {
  const router = useRouter();
  const [token, setTokenState] = useState<string | null>(null);
  const [methods, setMethods] = useState<Methods | null>(null);
  const [enabled, setEnabled] = useState<Record<Provider, boolean>>({
    google: false,
    github: false,
  });
  const [passkeyName, setPasskeyName] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const headers = useCallback(() => ({ Authorization: token ?? "" }), [token]);

  const load = useCallback(
    async (t: string) => {
      try {
        const res = await axios.get<Methods>(`${API_BASE}/auth/methods`, {
          headers: { Authorization: t },
        });
        setMethods(res.data);
      } catch {
        router.replace("/login");
      }
    },
    [router],
  );

  useEffect(() => {
    const t = getToken();
    if (!t) {
      router.replace("/login");
      return;
    }
    setTokenState(t);
    load(t);
    axios.get(`${API_BASE}/auth/providers`).then((res) => setEnabled(res.data));

    const params = new URLSearchParams(window.location.search);
    const linked = params.get("linked");
    if (linked) setMessage(`${linked === "github" ? "GitHub" : "Google"} connected.`);
    setError(authErrorMessage(params.get("error")));
  }, [load, router]);

  async function run(action: () => Promise<void>, success: string) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await action();
      setMessage(success);
      if (token) await load(token);
    } catch (err) {
      setError(passkeyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function connect(provider: Provider) {
    setError("");
    try {
      const { data } = await axios.post<{ ticket: string }>(
        `${API_BASE}/auth/link-ticket`,
        {},
        { headers: headers() },
      );
      window.location.assign(
        `${API_BASE}/auth/${provider}?link=${encodeURIComponent(data.ticket)}`,
      );
    } catch (err) {
      setError(passkeyErrorMessage(err));
    }
  }

  if (!methods) {
    return (
      <AuthShell title="Account & security" subtitle="Loading…">
        {null}
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Account & security"
      subtitle={`${methods.username} · ${methods.email}`}
      footer={
        <p>
          <Link href="/userPage" className={authLink}>
            Back to your brain
          </Link>
        </p>
      }
    >
      {message && (
        <p
          role="status"
          className="mb-4 rounded-xl border border-line px-4 py-3 text-sm text-success"
        >
          {message}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-line px-4 py-3 text-sm text-danger"
        >
          {error}
        </p>
      )}

      <section className="space-y-3">
        <h2 className="text-left text-sm font-medium text-ink">Password</h2>
        <Row
          icon={<Lock />}
          title={methods.hasPassword ? "Password set" : "No password"}
          detail={
            methods.hasPassword ? undefined : "You sign in with a connected account or a passkey."
          }
          action={
            <Link href="/forgotPass" className={`${authLink} text-sm`}>
              {methods.hasPassword ? "Change" : "Set one"}
            </Link>
          }
        />
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-left text-sm font-medium text-ink">Connected accounts</h2>
        {PROVIDERS.filter(
          (p) => enabled[p.id] || methods.identities.some((i) => i.provider === p.id),
        ).map((p) => {
          const identity = methods.identities.find((i) => i.provider === p.id);
          return (
            <Row
              key={p.id}
              icon={p.icon}
              title={p.label}
              detail={identity ? (identity.email ?? "Connected") : "Not connected"}
              action={
                identity ? (
                  <Button
                    variant="danger"
                    size="sm"
                    text="Disconnect"
                    disabled={busy}
                    onClick={() =>
                      run(
                        async () =>
                          void (await axios.delete(`${API_BASE}/auth/identities/${p.id}`, {
                            headers: headers(),
                          })),
                        `${p.label} disconnected.`,
                      )
                    }
                  />
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    text="Connect"
                    disabled={busy}
                    onClick={() => connect(p.id)}
                  />
                )
              }
            />
          );
        })}
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-left text-sm font-medium text-ink">Passkeys</h2>
        {methods.passkeys.map((k) => (
          <Row
            key={k.id}
            icon={<KeyRound />}
            title={k.name}
            detail={`Added ${fmt(k.createdAt)} · last used ${fmt(k.lastUsedAt)}${k.backedUp ? " · synced" : ""}`}
            action={
              <Button
                variant="danger"
                size="sm"
                text="Remove"
                disabled={busy}
                onClick={() =>
                  run(
                    async () =>
                      void (await axios.delete(`${API_BASE}/auth/passkeys/${k.id}`, {
                        headers: headers(),
                      })),
                    "Passkey removed.",
                  )
                }
              />
            }
          />
        ))}
        <TextField
          label="Name for the new passkey (optional)"
          value={passkeyName}
          onChange={(e) => setPasskeyName(e.target.value)}
          placeholder="e.g. MacBook, iPhone"
          maxLength={60}
        />
        <Button
          variant="primary"
          size="lg"
          fullWidth
          startIcon={<KeyRound />}
          text="Add a passkey"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await addPasskey(token ?? "", passkeyName.trim());
              setPasskeyName("");
            }, "Passkey added.")
          }
        />
      </section>

      {token && <DeleteAccount token={token} />}
    </AuthShell>
  );
}
