"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios";
import { useState, useEffect, useRef } from "react";
import { Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { SocialAuth } from "@/components/auth/SocialAuth";
import { UsernameSuggestions } from "@/components/auth/UsernameSuggestions";
import { AuthShell, authLink } from "@/components/layout/AuthShell";
import { Button } from "@/components/ui/Button";
import { TextField, iconButtonClass } from "@/components/ui/Field";
import { signupSchema } from "@/lib/validation";
import { setFlow } from "@/lib/flowState";
import { API_BASE } from "@/lib/config";
import { fetchUsernameSuggestions, USERNAME_RE } from "@/lib/username";

export default function SignUp() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [usernameStatus, setUsernameStatus] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  // Once the person types or picks a username, suggestions never overwrite it.
  const usernameTouched = useRef(false);
  const [emailStatus, setEmailStatus] = useState("");
  const [usernameFocused, setUsernameFocused] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const router = useRouter();

  function clearError(field: string) {
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  }

  const isUsernameValid = (name: string): boolean => USERNAME_RE.test(name);
  const isEmailValid = (mail: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail);

  useEffect(() => {
    if (!username || !isUsernameValid(username)) {
      setUsernameStatus("");
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await axios.get<any>(`${API_BASE}/check-username`, { params: { username } });
        setUsernameStatus(res.data.available ? "available" : "taken");
        if (!res.data.available) loadSuggestions({ q: username });
      } catch {
        setUsernameStatus("error");
      }
    }, 500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  async function loadSuggestions(seed: { email?: string; q?: string }, more = false) {
    setSuggestLoading(true);
    try {
      const list = await fetchUsernameSuggestions({ ...seed, exclude: more ? suggestions : [] });
      setSuggestions(list);
      // Pre-fill only if the person hasn't started on the field themselves.
      if (!usernameTouched.current && !more && list[0]) setUsername(list[0]);
    } catch {
      /* suggestions are optional; the form works without them */
    } finally {
      setSuggestLoading(false);
    }
  }

  // Once a valid email is entered, suggest usernames based on it (e.g. jane.doe@... -> jane_doe).
  useEffect(() => {
    if (!email || !isEmailValid(email) || usernameTouched.current) return;
    const timer = setTimeout(() => loadSuggestions({ email }), 600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email]);

  function pickUsername(value: string) {
    usernameTouched.current = true;
    setUsername(value);
    clearError("username");
  }

  useEffect(() => {
    if (!email || !isEmailValid(email)) {
      setEmailStatus("");
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await axios.get<any>(`${API_BASE}/check-email`, { params: { email } });
        setEmailStatus(res.data.available ? "available" : "taken");
      } catch {
        setEmailStatus("error");
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [email]);

  async function handleClick() {
    const result = signupSchema.safeParse({ username, email, password });
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach(({ path, message }) => {
        fieldErrors[path[0]] = message;
      });
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setFlow({
      username,
      email,
      password,
      purpose: "signup",
      heading: "Verify Your Email",
      description: "Please enter the verification code sent to your email.",
      successMessage: "Email verified successfully! Welcome aboard!",
      redirectTo: "/login",
    });
    router.push("/otp");
  }

  // Validation error wins; otherwise show the live availability check while focused.
  const usernameHint = errors.username
    ? { text: errors.username, tone: "danger" as const }
    : usernameFocused && usernameStatus === "available"
      ? { text: "Username is available", tone: "success" as const }
      : usernameFocused && usernameStatus === "taken"
        ? { text: "Username already taken", tone: "danger" as const }
        : usernameFocused && usernameStatus === "error"
          ? { text: "Error checking username", tone: "danger" as const }
          : null;

  const emailHint = errors.email
    ? { text: errors.email, tone: "danger" as const }
    : emailFocused && emailStatus === "available"
      ? { text: "Email is available", tone: "success" as const }
      : emailFocused && emailStatus === "taken"
        ? { text: "Email already in use", tone: "danger" as const }
        : emailFocused && emailStatus === "error"
          ? { text: "Error checking email", tone: "danger" as const }
          : null;

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start building your second brain"
      footer={
        <p>
          Already have an account?{" "}
          <Link href="/login" className={authLink}>
            Log in
          </Link>
        </p>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleClick();
        }}
      >
        <TextField
          type="text"
          label="Username"
          icon={<User />}
          value={username}
          onChange={(e) => {
            usernameTouched.current = true;
            setUsername(e.target.value.toLowerCase().replace(/\s/g, ""));
            clearError("username");
          }}
          onFocus={() => setUsernameFocused(true)}
          onBlur={() => setUsernameFocused(false)}
          autoComplete="username"
          hint={usernameHint?.text}
          tone={usernameHint?.tone}
        />
        <UsernameSuggestions
          suggestions={suggestions}
          current={username}
          loading={suggestLoading}
          onPick={pickUsername}
          onShuffle={() =>
            loadSuggestions({ email: isEmailValid(email) ? email : undefined, q: username }, true)
          }
        />

        <TextField
          type="text"
          label="Email"
          icon={<Mail />}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            clearError("email");
          }}
          onFocus={() => setEmailFocused(true)}
          onBlur={() => setEmailFocused(false)}
          autoComplete="email"
          hint={emailHint?.text}
          tone={emailHint?.tone}
        />

        <TextField
          type={showPassword ? "text" : "password"}
          label="Password"
          icon={<Lock />}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            clearError("password");
          }}
          autoComplete="new-password"
          hint={errors.password}
          tone={errors.password ? "danger" : undefined}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className={iconButtonClass}
            >
              {showPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
            </button>
          }
        />

        <div className="pt-2">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            text="Sign up"
            disabled={emailStatus === "taken" || usernameStatus === "taken"}
          />
        </div>
      </form>
      {/* Google/GitHub create the account directly (their email is already verified); passkeys need an account first. */}
      <SocialAuth showPasskey={false} />
    </AuthShell>
  );
}
