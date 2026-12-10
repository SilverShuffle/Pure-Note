"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Mail } from "lucide-react";
import { AuthShell, authLink } from "@/components/layout/AuthShell";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { setFlow } from "@/lib/flowState";

export default function ForgotPassword() {
  const router = useRouter();
  const [email, setEmail] = useState("");

  const isEmailValid = (mail: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail);

  const handleForgotPassword = () => {
    if (!email.trim() || !isEmailValid(email)) {
      alert("Please enter a valid email address.");
      return;
    }

    setFlow({
      email,
      purpose: "forgot-password",
      heading: "Reset Your Password",
      description:
        "We've sent a verification code to your email. Enter it below to reset your password.",
      successMessage: "Code verified! You can now reset your password.",
      redirectTo: "/reset-password",
    });
    router.push("/otp");
  };

  return (
    <AuthShell
      title="Forgot password?"
      subtitle="Enter your email and we'll send you a reset code"
      footer={
        <p>
          <Link href="/login" className={authLink}>
            Back to log in
          </Link>
        </p>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleForgotPassword();
        }}
      >
        <TextField
          type="email"
          label="Email"
          icon={<Mail />}
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
        <div className="pt-2">
          <Button type="submit" variant="primary" size="lg" fullWidth text="Send reset code" />
        </div>
      </form>
    </AuthShell>
  );
}
