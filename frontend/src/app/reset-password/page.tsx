"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import axios from "axios";
import { Lock } from "lucide-react";
import { AuthShell } from "@/components/layout/AuthShell";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { signupSchema } from "@/lib/validation";
import { API_BASE } from "@/lib/config";
import { getFlow, clearFlow } from "@/lib/flowState";

export default function ResetPassword() {
  const router = useRouter();
  const [flow, setFlowState] = useState<{ email: string; verificationToken: string } | null>(null);

  useEffect(() => {
    const f = getFlow<{ email?: string; verificationToken?: string }>();
    if (!f?.email || !f?.verificationToken) {
      router.push("/forgotPass");
      return;
    }
    setFlowState({ email: f.email, verificationToken: f.verificationToken });
  }, []);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleReset = async () => {
    if (!password || !confirmPassword) {
      alert("Please fill both fields.");
      return;
    }

    if (password !== confirmPassword) {
      alert("Passwords do not match.");
      return;
    }

    const result = signupSchema.shape.password.safeParse(password);
    if (!result.success) {
      alert(result.error.errors[0].message);
      return;
    }

    try {
      if (!flow) return;
      await axios.post(`${API_BASE}/forgot-password`, {
        email: flow.email,
        password,
        verificationToken: flow.verificationToken,
      });
      alert("Password reset successful!");
      clearFlow();
      router.push("/login");
    } catch (err) {
      alert("Failed to reset password.");
      console.error(err);
    }
  };

  if (!flow) return null;

  return (
    <AuthShell title="Reset your password" subtitle="Choose a strong new password for your account">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleReset();
        }}
      >
        <TextField
          type="password"
          label="New password"
          icon={<Lock />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
        />
        <TextField
          type="password"
          label="Confirm new password"
          icon={<Lock />}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          autoComplete="new-password"
        />
        <div className="pt-2">
          <Button type="submit" variant="primary" size="lg" fullWidth text="Reset password" />
        </div>
      </form>
    </AuthShell>
  );
}
