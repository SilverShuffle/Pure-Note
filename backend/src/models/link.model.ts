import mongoose, { model, Schema } from "mongoose";

export const BRAIN_VISIBILITIES = ["public", "shared"] as const;
export type BrainVisibility = (typeof BRAIN_VISIBILITIES)[number];

/**
 * A share link ("brain") for a user. One per user. No link at all means the brain is private.
 * - public: anyone with the link can view it, and it is listed in the Public Vault.
 * - shared: only the users in `sharedWith` (and the owner) can view it. It is never listed publicly.
 *
 * Chat is opt-in per brain (`chatEnabled`). Links saved before chat existed read back as false.
 */
const linkSchema = new Schema({
  hash: { type: String, unique: true },
  userId: { type: mongoose.Types.ObjectId, ref: "User", required: true, unique: true },
  brainName: { type: String, required: true },
  /** Links created before "shared" existed have no stored value, so they read back as public. */
  visibility: { type: String, enum: BRAIN_VISIBILITIES, default: "public" },
  sharedWith: { type: [{ type: mongoose.Types.ObjectId, ref: "User" }], default: [] },
  /** When true, logged-in viewers can chat in this brain. The owner can always switch it off. */
  chatEnabled: { type: Boolean, default: false },
});

// "Which brains are shared with me?"
linkSchema.index({ sharedWith: 1 });

export const LinkModel = model("Links", linkSchema);
