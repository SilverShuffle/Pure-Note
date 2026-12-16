import crypto from "crypto";
import { AppError } from "./AppError";

const MAX_QUERY_LEN = 500;
const MAX_DOC_LEN = 1500;

const ASK = "(reveal|show|print|repeat|display|output)\\s+(me\\s+)?";

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts?)/i,
  /disregard\s+(the\s+)?(system|previous|above)/i,
  /you\s+are\s+now\b/i,
  new RegExp(ASK + "(your\\s+|the\\s+)?system\\s+prompt", "i"),
  new RegExp(ASK + "(your|the\\s+(initial|original|hidden))\\s+(instructions|rules)\\b", "i"),
  new RegExp(ASK + "the\\s+(instructions|rules)\\s*[.!?]*$", "i"),
  /<\/?\s*(system|document|documents|history|user_query)\b/i,
];

export function sanitizeQuery(raw: unknown): string {
  // eslint-disable-next-line no-control-regex
  const q = String(raw ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .trim();
  if (!q) throw new AppError(400, "Query is required");
  if (q.length > MAX_QUERY_LEN)
    throw new AppError(400, `Query too long (max ${MAX_QUERY_LEN} chars)`);
  if (INJECTION_PATTERNS.some((p) => p.test(q))) throw new AppError(400, "Query rejected");
  return q;
}

/** Stops stored content or the query from closing our delimiter tags. */
export const escapeForPrompt = (s: unknown, max = MAX_DOC_LEN) =>
  String(s ?? "")
    .slice(0, max)
    .replace(/</g, "‹")
    .replace(/>/g, "›");

export const newCanary = () => `CANARY-${crypto.randomBytes(6).toString("hex")}`;

export function readUserKey(header: string | undefined): string | undefined {
  const k = header?.trim();
  if (!k) return undefined;
  if (!/^gsk_[A-Za-z0-9]{20,}$/.test(k)) throw new AppError(400, "Invalid Groq API key format");
  return k;
}
