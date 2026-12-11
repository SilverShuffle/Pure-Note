import crypto from "crypto";
import { AuthTicketModel, TicketKind } from "../models";

export const sha256 = (value: string): string =>
  crypto.createHash("sha256").update(value).digest("hex");
export const randomToken = (bytes = 32): string => crypto.randomBytes(bytes).toString("base64url");

/** Creates (or replaces) a ticket. Pass a raw `key`; callers hash it first when it is a secret. */
export async function putTicket(
  kind: TicketKind,
  key: string,
  value: string,
  ttlMs: number,
): Promise<void> {
  await AuthTicketModel.findOneAndUpdate(
    { kind, key },
    { value, expiresAt: new Date(Date.now() + ttlMs) },
    { upsert: true },
  );
}

/** Atomically reads and deletes a ticket, so it can only ever be used once. */
export async function takeTicket(kind: TicketKind, key: string): Promise<string | null> {
  const doc = await AuthTicketModel.findOneAndDelete({ kind, key });
  if (!doc || doc.expiresAt < new Date()) return null;
  return doc.value;
}

/** Issues a random secret, stores only its hash, and returns the raw secret. */
export async function issueSecretTicket(
  kind: "login-code" | "link",
  userId: string,
  ttlMs: number,
): Promise<string> {
  const secret = randomToken();
  await putTicket(kind, sha256(secret), userId, ttlMs);
  return secret;
}

export const redeemSecretTicket = (kind: "login-code" | "link", secret: string) =>
  takeTicket(kind, sha256(secret));
