import { model, Schema } from "mongoose";

const userSchema = new Schema({
  /**
   * Public handle (`@sam`). New usernames are validated + lowercased in the controllers (see utils/username.ts);
   * older accounts may still contain capitals, so no `lowercase` setter here (it would also rewrite query filters).
   */
  username: { type: String, unique: true, required: true },
  /**
   * False only for usernames we generated for Google / GitHub sign-ups that the person hasn't
   * confirmed yet. Missing (older accounts) or true means the username is final.
   */
  usernameConfirmed: { type: Boolean },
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
