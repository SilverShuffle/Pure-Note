import mongoose, { model, Schema } from "mongoose";

export const BRAIN_VISIBILITIES = ["private", "public", "shared"] as const;
export type BrainVisibility = (typeof BRAIN_VISIBILITIES)[number];

/** What a brain can be switched to with POST /brains/:id/share. Going back to private is DELETE. */
export const SHAREABLE_VISIBILITIES = ["public", "shared"] as const;

export const MAX_BRAINS_PER_USER = 20;
export const DEFAULT_BRAIN_NAME = "My Brain";

/**
 * A brain is one self-contained library of a user: its own content, collections, search index,
 * chat, likes and comments. A user can have many (up to MAX_BRAINS_PER_USER) and each one is shared
 * on its own.
 *
 * - private: only the owner can open it. It has no share `hash`.
 * - public: anyone with the `hash` can view it, and it is listed in the Public Vault.
 * - shared: only the users in `sharedWith` (and the owner) can view it. It is never listed publicly.
 *
 * Every user has exactly one `isDefault` brain. It is where content goes when a client does not say
 * which brain it means, and it can't be deleted until another brain takes over.
 *
 * Chat is opt-in per brain (`chatEnabled`).
 *
 * This is the old "Links" collection: one document per user used to be the share link of their only
 * brain. Those documents are still valid brains. They have no stored `visibility`, so
 * `visibilityOf` reads them as public (they have a hash); that is what they were.
 */
const brainSchema = new Schema({
  /** Only brains that are public or shared have one. Making a brain private removes it. */
  hash: { type: String },
  userId: { type: mongoose.Types.ObjectId, ref: "User", required: true, index: true },
  brainName: { type: String, required: true },
  /** Absent on brains created before visibility existed. Always read it through `visibilityOf`. */
  visibility: { type: String, enum: BRAIN_VISIBILITIES },
  sharedWith: { type: [{ type: mongoose.Types.ObjectId, ref: "User" }], default: [] },
  /** When true, logged-in viewers can chat in this brain. The owner can always switch it off. */
  chatEnabled: { type: Boolean, default: false },
  isDefault: { type: Boolean, default: false },
});

// Share links are unique, but private brains have none, so only index the ones that do.
brainSchema.index(
  { hash: 1 },
  { unique: true, partialFilterExpression: { hash: { $type: "string" } } },
);
// At most one default brain per user. Two first requests racing to create it can't both win.
brainSchema.index(
  { userId: 1 },
  {
    name: "one_default_brain_per_user",
    unique: true,
    partialFilterExpression: { isDefault: true },
  },
);
// "Which brains are shared with me?"
brainSchema.index({ sharedWith: 1 });

// The collection keeps its old name (`links`) so existing share links and their chat keep working.
export const BrainModel = model("Brain", brainSchema, "links");

/** The real visibility of a brain, including old ones that never stored it. */
export function visibilityOf(brain: { visibility?: unknown; hash?: unknown }): BrainVisibility {
  const v = brain.visibility;
  if (v === "private" || v === "public" || v === "shared") return v;
  return brain.hash ? "public" : "private";
}
