"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { AuthShell } from "@/components/layout/AuthShell";
import { Button } from "@/components/ui/Button";
import { API_BASE } from "@/lib/config";
import { getFlow, setFlow, clearFlow } from "@/lib/flowState";

interface OtpPageState {
  username: string;
  email: string;
  password: string;
  purpose: string;
  heading: string;
  description: string;
  successMessage: string;
  redirectTo: string;
}

export default function OtpPage() {
  const router = useRouter();
  // Flow data is handed over via sessionStorage (no router state in Next.js), so it is read after mount.
  const [state, setState] = useState<OtpPageState | null>(null);

  const [otp, setOtp] = useState(new Array(6).fill(""));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const hasSentOtp = useRef(false);

  useEffect(() => {
    const flow = getFlow<OtpPageState>();
    if (!flow?.email) {
      router.push("/signup");
      return;
    }
    setState(flow);
  }, []);

  useEffect(() => {
    if (!state) return;
    inputRefs.current[0]?.focus();
    if (!hasSentOtp.current) {
      hasSentOtp.current = true;
      sendOtp(state);
    }
  }, [state]);

  const sendOtp = async (state: OtpPageState) => {
    try {
      await axios.post(`${API_BASE}/send-otp`, {
        email: state.email,
        purpose: state.purpose,
      });
      alert("OTP sent to your email.");
    } catch (err) {
      console.error("Error sending OTP:", err);
      alert("Failed to send OTP.");
    }
  };

  const submitOtp = async () => {
    if (!state) return;
    const fullOtp = otp.join("");
    if (fullOtp.length !== 6) {
      alert("Please enter all OTP digits.");
      return;
    }

    setIsSubmitting(true);

    try {
      const { data } = await axios.post<{ verificationToken: string }>(`${API_BASE}/verify-otp`, {
        otp: fullOtp,
        email: state.email,
        purpose: state.purpose,
      });

      if (state.purpose === "signup") {
        await axios.post(`${API_BASE}/signup`, {
          username: state.username,
          email: state.email,
          password: state.password,
          verificationToken: data.verificationToken,
        });
        alert(state.successMessage);
        clearFlow();
        router.push(state.redirectTo);
      } else {
        setFlow({ email: state.email, verificationToken: data.verificationToken });
        router.push("/reset-password");
      }
    } catch (err) {
      console.error("OTP verification failed:", err);
      //@ts-ignore
      alert(err?.response?.data?.message || "Invalid or expired OTP.");
      setOtp(new Array(6).fill(""));
      inputRefs.current[0]?.focus();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!state) return null;

  return (
    <AuthShell
      title={state.heading}
      subtitle={
        <>
          {state.description}
          <br />
          Code sent to <span className="font-medium text-ink">{state.email}</span>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitOtp();
        }}
      >
        <div className="flex justify-center gap-2 sm:gap-3">
          {otp.map((digit, index) => (
            <input
              key={index}
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              aria-label={`Digit ${index + 1}`}
              maxLength={1}
              value={digit}
              onChange={(e) => {
                const newOtp = [...otp];
                newOtp[index] = e.target.value;
                setOtp(newOtp);
                if (e.target.value && index < 5) {
                  inputRefs.current[index + 1]?.focus();
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !otp[index] && index > 0) {
                  inputRefs.current[index - 1]?.focus();
                }
              }}
              //@ts-ignore
              ref={(el) => (inputRefs.current[index] = el)}
              className="size-12 rounded-xl border border-line bg-surface text-center text-xl font-medium text-ink outline-none transition-colors hover:border-ink-soft focus:border-brand focus:ring-1 focus:ring-brand disabled:opacity-60 sm:size-14"
              disabled={isSubmitting}
            />
          ))}
        </div>

        <div className="mt-8">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            text={isSubmitting ? "Verifying…" : "Verify code"}
            //@ts-ignore
            disabled={isSubmitting || otp.some((d) => !d)}
          />
        </div>
      </form>
    </AuthShell>
  );
}
