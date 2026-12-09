import crypto from "crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { EmailVerificationModel, OtpPurpose } from "../models";
import { AppError } from "../utils/AppError";
import { sendOtpEmail } from "./email.service";

const OTP_TTL_MS = 5 * 60 * 1000;
const PROOF_TTL = "15m";

/** Cryptographically secure 6-digit code. */
export const generateOtp = (): string => crypto.randomInt(100000, 1000000).toString();

export async function issueOtp(email: string, purpose: OtpPurpose): Promise<void> {
  const otp = generateOtp();
  await EmailVerificationModel.create({
    email,
    otp,
    purpose,
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  });
  await sendOtpEmail(email, otp, purpose);
}

/** Consumes the OTP and returns a short-lived proof token for the follow-up request. */
export async function verifyOtp(email: string, otp: string, purpose: OtpPurpose): Promise<string> {
  const record = await EmailVerificationModel.findOne({ email, otp, purpose });
  if (!record) throw new AppError(400, "Invalid or expired OTP");

  await EmailVerificationModel.deleteOne({ _id: record._id });
  if (record.expiresAt < new Date()) throw new AppError(400, "OTP has expired");

  return jwt.sign({ email, purpose }, env.jwtSecret, { expiresIn: PROOF_TTL });
}

/** Validates a proof token produced by `verifyOtp`. */
export function assertProof(token: unknown, email: string, purpose: OtpPurpose): void {
  try {
    const payload = jwt.verify(String(token), env.jwtSecret) as jwt.JwtPayload;
    if (payload.email === email && payload.purpose === purpose) return;
  } catch {
    /* fall through */
  }
  throw new AppError(403, "Email verification required");
}
