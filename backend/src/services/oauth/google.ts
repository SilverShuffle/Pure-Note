import { createRemoteJWKSet, jwtVerify } from "jose";
import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";
import { OAuthProvider, safeHttpsUrl } from "./types";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

/** Google via OpenID Connect: authorization code + PKCE + nonce, ID token verified against Google's JWKS. */
export const googleProvider: OAuthProvider = {
  name: "google",
  redirectUri: `${env.apiUrl}/auth/google/callback`,
  isConfigured: () => Boolean(env.google.clientId && env.google.clientSecret),

  authorizeUrl({ state, nonce, codeChallenge }) {
    const url = new URL(AUTH_URL);
    url.search = new URLSearchParams({
      client_id: env.google.clientId,
      redirect_uri: this.redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state,
      nonce,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      prompt: "select_account",
    }).toString();
    return url.toString();
  },

  async fetchProfile({ code, codeVerifier, nonce }) {
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({
        code,
        client_id: env.google.clientId,
        client_secret: env.google.clientSecret,
        redirect_uri: this.redirectUri,
        grant_type: "authorization_code",
        code_verifier: codeVerifier,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { id_token?: string };
    if (!res.ok || !data.id_token) throw new AppError(401, "Google sign-in failed");

    let payload;
    try {
      ({ payload } = await jwtVerify(data.id_token, JWKS, {
        issuer: ["https://accounts.google.com", "accounts.google.com"],
        audience: env.google.clientId,
      }));
    } catch {
      throw new AppError(401, "Invalid Google ID token");
    }

    if (payload.nonce !== nonce) throw new AppError(401, "Invalid Google ID token");
    if (typeof payload.sub !== "string" || typeof payload.email !== "string") {
      throw new AppError(401, "Google account has no email");
    }

    const verified = payload.email_verified;
    return {
      providerId: payload.sub,
      email: payload.email,
      emailVerified: verified === true || verified === "true",
      nameHint: typeof payload.name === "string" ? payload.name : payload.email.split("@")[0],
      displayName: typeof payload.name === "string" ? payload.name : undefined,
      avatarUrl: safeHttpsUrl(payload.picture),
    };
  },
};
