"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import axios from "axios";
import { Lock, User } from "lucide-react";
import { SocialAuth } from "@/components/auth/SocialAuth";
import { AuthShell, authLink } from "@/components/layout/AuthShell";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { API_BASE } from "@/lib/config";
import { setToken } from "@/lib/auth";
import { authErrorMessage } from "@/lib/authErrors";

export default function Login() {
  const [credential, setCredential] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const router = useRouter();

  // The backend sends users back here with ?error=<code> when Google/GitHub sign-in fails.
  useEffect(() => {
    setNotice(authErrorMessage(new URLSearchParams(window.location.search).get("error")));
  }, []);

  async function handleClick() {
    try {
      const response = await axios.post<any>(`${API_BASE}/login`, {
        credential,
        password,
      });

      const token = response.data.token;
      setToken(token);
      setCredential("");
      setPassword("");
      router.push("/userPage");
    } catch (error: any) {
      if (error.response) {
        // Backend returned an error response
        const errorMessage = error.response.data.message;
        alert(errorMessage);
      } else {
        // Network or other error
        alert("Login failed");
      }
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to open your brain"
      footer={
        <>
          <p>
            Don&apos;t have an account?{" "}
            <Link href="/signup" className={authLink}>
              Create one
            </Link>
          </p>
          <p>
            <Link href="/forgotPass" className={authLink}>
              Forgot password?
            </Link>
          </p>
        </>
      }
    >
      {notice && (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-line px-4 py-3 text-sm text-danger"
        >
          {notice}
        </p>
      )}
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleClick();
        }}
      >
        <TextField
          type="text"
          label="Username or email"
          icon={<User />}
          value={credential}
          onChange={(e) => setCredential(e.target.value)}
          autoComplete="username"
        />
        <TextField
          type="password"
          label="Password"
          icon={<Lock />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
        <div className="pt-2">
          <Button type="submit" variant="primary" size="lg" fullWidth text="Log in" />
        </div>
      </form>
      <SocialAuth />
    </AuthShell>
  );
}
