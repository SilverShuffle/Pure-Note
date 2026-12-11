import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";
import { OAuthProvider, safeHttpsUrl } from "./types";

const AUTH_URL = "https://github.com/login/oauth/authorize";
const TOKEN_URL = "https://github.com/login/oauth/access_token";
const API = "https://api.github.com";

const apiHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
  Accept: "application/vnd.github+json",
  "User-Agent": "pure-note",
});

/** GitHub is plain OAuth 2.0 (no ID token), so identity comes from the API using the access token. */
export const githubProvider: OAuthProvider = {
  name: "github",
  redirectUri: `${env.apiUrl}/auth/github/callback`,
  isConfigured: () => Boolean(env.github.clientId && env.github.clientSecret),

  authorizeUrl({ state, codeChallenge }) {
    const url = new URL(AUTH_URL);
    url.search = new URLSearchParams({
      client_id: env.github.clientId,
      redirect_uri: this.redirectUri,
      scope: "read:user user:email",
      state,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
    }).toString();
    return url.toString();
  },

  async fetchProfile({ code, codeVerifier }) {
    const tokenRes = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        client_id: env.github.clientId,
        client_secret: env.github.clientSecret,
        code,
        redirect_uri: this.redirectUri,
        code_verifier: codeVerifier,
      }),
    });
    const tokenData = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
    if (!tokenRes.ok || !tokenData.access_token) throw new AppError(401, "GitHub sign-in failed");
    const token = tokenData.access_token;

    const [userRes, emailsRes] = await Promise.all([
      fetch(`${API}/user`, { headers: apiHeaders(token) }),
      fetch(`${API}/user/emails`, { headers: apiHeaders(token) }),
    ]);
    if (!userRes.ok || !emailsRes.ok) throw new AppError(401, "GitHub sign-in failed");

    const user = (await userRes.json()) as {
      id?: number;
      login?: string;
      name?: string | null;
      avatar_url?: string;
    };
    const emails = (await emailsRes.json()) as Array<{
      email: string;
      primary: boolean;
      verified: boolean;
    }>;
    if (typeof user.id !== "number") throw new AppError(401, "GitHub sign-in failed");

    // Never trust the profile email: it can be unverified. Only a verified primary address counts.
    const primary = emails.find((e) => e.primary && e.verified);
    if (!primary) throw new AppError(403, "Your GitHub account has no verified primary email");

    return {
      providerId: String(user.id),
      email: primary.email,
      emailVerified: true,
      nameHint: user.login ?? primary.email.split("@")[0],
      displayName: user.name || user.login || undefined,
      avatarUrl: safeHttpsUrl(user.avatar_url),
    };
  },
};
