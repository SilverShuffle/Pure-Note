import { model, Schema } from "mongoose";

export const OTP_PURPOSES = ["signup", "forgot-password"] as const;
export type OtpPurpose = (typeof OTP_PURPOSES)[number];

const emailVerificationSchema = new Schema(
  {
    email: { type: String, required: true },
    otp: { type: String, required: true },
    purpose: { type: String, enum: OTP_PURPOSES, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

// MongoDB TTL index: documents are removed automatically once `expiresAt` passes.
emailVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const EmailVerificationModel = model("EmailVerification", emailVerificationSchema);
