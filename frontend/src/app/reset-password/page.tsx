"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { signupSchema } from "@/lib/validation";

import axios from "axios";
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
    <div>
      <Navbar />
      <div className="h-screen pt-40 pb-20 px-6 text-center bg-[linear-gradient(to_right,_#9ca3af,_#f1f2f4,_#9ca3af)]">
        <div className="flex flex-col justify-center items-center max-w-3xl mx-auto backdrop-blur-2xl bg-white/60 p-10 rounded-3xl shadow-xl border">
          <h4 className="text-4xl font-bold mb-6">Reset Your Password</h4>
          <input
            type="password"
            placeholder="New Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-80 pl-4 pr-4 py-4 mb-4 rounded-2xl bg-white/70 border shadow-md focus:ring-2 focus:ring-primary-500"
          />
          <input
            type="password"
            placeholder="Confirm New Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-80 pl-4 pr-4 py-4 mb-6 rounded-2xl bg-white/70 border shadow-md focus:ring-2 focus:ring-primary-500"
          />
          <button
            onClick={handleReset}
            className="w-80 h-[50px] bg-primary-800 text-white font-semibold text-xl hover:bg-primary-900 shadow-lg hover:scale-105 transition-all duration-300 rounded-xl"
          >
            Reset Password
          </button>
        </div>
      </div>
    </div>
  );
}
