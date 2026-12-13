import dotenv from "dotenv";

dotenv.config();

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const port = Number(process.env.PORT) || 3000;
const frontendUrl = (process.env.FRONTEND_URL ?? "http://localhost:5173").replace(/\/$/, "");

/** Single source of truth for configuration. Never read process.env elsewhere. */
export const env = {
  port,
  nodeEnv: process.env.NODE_ENV ?? "development",
  isProd: process.env.NODE_ENV === "production",
  mongodbUrl: required("MONGODB_URL"),
  jwtSecret: required("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
  /** Number of reverse proxies in front of the API (Nginx, Cloudflare...). 0 = none. */
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  smtp: {
    user: required("SMTP_USER"),
    pass: required("SMTP_PASS"),
    fromEmail: required("FROM_EMAIL"),
  },
  groq: {
    apiKey: process.env.GROQ_API_KEY ?? "",
    model: process.env.GROQ_MODEL ?? "llama-3.3-70b-versatile",
  },

  /** Optional YouTube Data API v3 key: full video descriptions when saving links. */
  youtubeApiKey: process.env.YOUTUBE_API_KEY ?? "",

  /** Optional Meta app token ("APP_ID|CLIENT_TOKEN") for Instagram oEmbed thumbnails. Without it we read og:image instead. */
  instagramOembedToken: process.env.INSTAGRAM_OEMBED_TOKEN ?? "",

  /** Where the browser app lives. OAuth callbacks redirect here. */
  frontendUrl,
  /** Public base URL of this API *including* /api/v1. Used to build OAuth redirect URIs. */
  apiUrl: (process.env.API_URL ?? `http://localhost:${port}/api/v1`).replace(/\/$/, ""),

  // Providers are optional: when the keys are missing the provider is simply disabled.
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID ?? "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  },
  github: {
    clientId: process.env.GITHUB_CLIENT_ID ?? "",
    clientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
  },

  /**
   * WebAuthn / passkeys.
   * rpId must be the bare domain (no scheme/port) and must equal or be a parent of the
   * frontend host. origin must equal the browser's origin exactly (scheme + host + port).
   */
  webauthn: {
    rpId: process.env.WEBAUTHN_RP_ID ?? "localhost",
    rpName: process.env.WEBAUTHN_RP_NAME ?? "Pure-Note",
    origin: (process.env.WEBAUTHN_ORIGIN ?? frontendUrl).replace(/\/$/, ""),
  },
} as const;
