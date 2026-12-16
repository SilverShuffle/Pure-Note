import { model, Schema } from "mongoose";

export const TICKET_KINDS = ["login-code", "link", "webauthn-register", "webauthn-login"] as const;
export type TicketKind = (typeof TICKET_KINDS)[number];

/**
 * Short-lived, single-use server-side secrets:
 *  - login-code:        one-time code the OAuth callback hands to the frontend (key = sha256(code), value = userId)
 *  - link:              lets a logged-in user start an OAuth "connect account" flow (key = sha256(ticket), value = userId)
 *  - webauthn-register: pending registration challenge (key = userId, value = challenge)
 *  - webauthn-login:    pending login challenge (key = random challengeId, value = challenge)
 */
const authTicketSchema = new Schema({
  kind: { type: String, enum: TICKET_KINDS, required: true },
  key: { type: String, required: true },
  value: { type: String, required: true },
  expiresAt: { type: Date, required: true },
});

authTicketSchema.index({ kind: 1, key: 1 }, { unique: true });
// MongoDB TTL index: documents are removed automatically once `expiresAt` passes.
authTicketSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AuthTicketModel = model("AuthTicket", authTicketSchema);
