import { model, Schema } from "mongoose";

const userSchema = new Schema({
  username: { type: String, unique: true, required: true },
  email: { type: String, unique: true, required: true, lowercase: true, trim: true },
  /** Absent for accounts that only use Google / GitHub / passkeys. */
  password: { type: String },
  /** True once the email was proven (OTP, or a verified email from an identity provider). */
  emailVerified: { type: Boolean, default: false },
  /** Display name from the identity provider (e.g. "Jane Doe"). Optional. */
  displayName: { type: String, trim: true, maxlength: 80 },
  /** Profile picture URL from the identity provider. Optional. */
  avatarUrl: { type: String },
  /** Which provider the avatar came from, so a later login with another provider doesn't overwrite it. */
  avatarProvider: { type: String },
});

export const UserModel = model("User", userSchema);
