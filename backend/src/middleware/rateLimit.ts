import { rateLimit } from "express-rate-limit";

const base = { windowMs: 60_000, standardHeaders: true, legacyHeaders: false } as const;

/** Credential / OTP / OAuth / passkey endpoints: brute-force protection per IP. */
export const authLimiter = rateLimit({
  ...base,
  limit: 20,
  message: { message: "Too many attempts, try again shortly" },
});

/** Saving content makes outbound requests and runs the embedding model. */
export const contentLimiter = rateLimit({
  ...base,
  limit: 30,
  message: { message: "Too many saves, try again shortly" },
});

/** Link previews: a board can fire one request per card, so this is generous but still bounded per IP. */
export const previewLimiter = rateLimit({
  ...base,
  limit: 240,
  message: { message: "Too many preview requests, try again shortly" },
});

/** Posting in a brain chat. Runs after `auth`, so it counts per account instead of per IP. */
export const chatLimiter = rateLimit({
  ...base,
  limit: 20,
  keyGenerator: (req) => req.userId ?? "anonymous",
  message: { message: "You're sending messages too fast, try again shortly" },
});

/** Liking / un-liking an item. Cheap, but it still writes, so it is bounded per account. */
export const likeLimiter = rateLimit({
  ...base,
  limit: 60,
  keyGenerator: (req) => req.userId ?? "anonymous",
  message: { message: "You're liking too fast, try again shortly" },
});

/** Username availability + suggestions on the signup form. Hits the DB, so it is bounded per IP. */
export const usernameLimiter = rateLimit({
  ...base,
  limit: 60,
  message: { message: "Too many username checks, try again shortly" },
});
