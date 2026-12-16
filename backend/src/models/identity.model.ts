import { model, Schema } from "mongoose";

export const IDENTITY_PROVIDERS = ["google", "github"] as const;
export type IdentityProvider = (typeof IDENTITY_PROVIDERS)[number];

/** One row per external account linked to a user. Matched by (provider, providerId), never by email. */
const identitySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    provider: { type: String, enum: IDENTITY_PROVIDERS, required: true },
    /** Google `sub` / GitHub numeric id. Stable, unlike email. */
    providerId: { type: String, required: true },
    email: { type: String, lowercase: true, trim: true },
  },
  { timestamps: true },
);

identitySchema.index({ provider: 1, providerId: 1 }, { unique: true });
// A user can link at most one account per provider.
identitySchema.index({ userId: 1, provider: 1 }, { unique: true });

export const IdentityModel = model("Identity", identitySchema);
