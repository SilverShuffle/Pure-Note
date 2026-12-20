"use client";

import axios from "axios";
import { AtSign } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { UsernameSuggestions } from "@/components/auth/UsernameSuggestions";
import { AuthShell } from "@/components/layout/AuthShell";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { getToken } from "@/lib/auth";
import { API_BASE } from "@/lib/config";
import {
  checkUsernameAvailable,
  fetchUsernameSuggestions,
  USERNAME_RE,
  usernameStatusHint,
  type UsernameStatus,
} from "@/lib/username";

interface Me {
  username: string;
  usernameConfirmed: boolean;
  email: string;
  displayName: string | null;
}

/**
 * Shown once after a Google / GitHub sign-up. The generated username is pre-filled; the person can
 * keep it, pick a suggestion or type their own. This handle is how others find them when sharing a brain.
 */
export default function ChooseUsername() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [username, setUsername] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const auth = () => ({ headers: { Authorization: getToken() || "" } });

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    axios
      .get<Me>(`${API_BASE}/me`, auth())
      .then(async ({ data }) => {
        if (data.usernameConfirmed) return router.replace("/userPage");
        setMe(data);
        setUsername(data.username);
        setSuggestions(
          await fetchUsernameSuggestions({ name: data.displayName ?? "", email: data.email }).catch(
            () => [],
          ),
        );
      })
      .catch(() => router.replace("/login"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live availability. Format problems and the person's own generated name are decided locally;
  // only everything else is checked against the server (debounced).
  const [checked, setChecked] = useState<{ username: string; status: UsernameStatus }>({
    username: "",
    status: "",
  });
  useEffect(() => {
    if (!me || !username || username === me.username || !USERNAME_RE.test(username)) return;
    const timer = setTimeout(
      () => checkUsernameAvailable(username).then((status) => setChecked({ username, status })),
      500,
    );
    return () => clearTimeout(timer);
  }, [username, me]);

  let status: UsernameStatus = "";
  if (me && username) {
    if (username === me.username)
      status = "available"; // always fine to keep your own
    else if (!USERNAME_RE.test(username)) status = "invalid";
    else status = checked.username === username ? checked.status : "checking";
  }

  async function shuffle() {
    if (!me) return;
    setSuggestLoading(true);
    try {
      setSuggestions(
        await fetchUsernameSuggestions({
          name: me.displayName ?? "",
          email: me.email,
          exclude: suggestions,
        }),
      );
    } finally {
      setSuggestLoading(false);
    }
  }

  async function save() {
    setError("");
    setSaving(true);
    try {
      await axios.patch(`${API_BASE}/me/username`, { username }, auth());
      router.replace("/userPage");
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message : undefined;
      setError(msg || "Could not save your username. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (!me) return null;
  const hint = error ? { text: error, tone: "danger" as const } : usernameStatusHint(status);

  return (
    <AuthShell
      title="Choose your username"
      subtitle="This is how people find you when sharing a brain. You can only set it once."
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (status === "available") save();
        }}
      >
        <TextField
          type="text"
          label="Username"
          icon={<AtSign />}
          value={username}
          onChange={(e) => {
            setError("");
            setUsername(e.target.value.toLowerCase().replace(/\s/g, ""));
          }}
          autoComplete="username"
          autoFocus
          hint={hint?.text}
          tone={hint?.tone}
        />
        <UsernameSuggestions
          suggestions={suggestions}
          current={username}
          loading={suggestLoading}
          onPick={(u) => {
            setError("");
            setUsername(u);
          }}
          onShuffle={shuffle}
        />
        <div className="pt-2">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            text={username === me.username ? `Keep @${me.username}` : "Continue"}
            disabled={status !== "available" || saving}
          />
        </div>
      </form>
    </AuthShell>
  );
}
