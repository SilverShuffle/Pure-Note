import crypto from "crypto";
import { CookieOptions, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { IdentityProvider, UserModel } from "../models";
import { linkProviderToUser, resolveUserFromProvider } from "../services/account.service";
import { providers } from "../services/oauth";
import { issueSecretTicket, randomToken, redeemSecretTicket } from "../services/ticket.service";
import { signSessionToken } from "../services/token.service";
import { AppError } from "../utils/AppError";
import { parseCookies } from "../utils/cookies";

const COOKIE = "pn_oauth";
const COOKIE_TTL_MS = 10 * 60 * 1000;
const LOGIN_CODE_TTL_MS = 60 * 1000;
const LINK_TICKET_TTL_MS = 5 * 60 * 1000;

const cookiePath = `${new URL(env.apiUrl).pathname.replace(/\/$/, "")}/auth`;
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: "lax", // the callback is a top-level GET navigation, which Lax allows
  path: cookiePath,
};

interface OAuthSession {
  purpose: "oauth";
  provider: IdentityProvider;
  state: string;
  nonce: string;
  codeVerifier: string;
  linkUserId?: string;
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const safeEqual = (a: string, b: string): boolean => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/** Only fixed codes are sent to the frontend, so the login page never reflects arbitrary text. */
const errorCode = (err: unknown): string => {
  if (err instanceof AppError) {
    if (err.statusCode === 403) return "email_unverified";
    if (err.statusCode === 409) return "already_linked";
  }
  return "oauth_failed";
};

const fail = (res: Response, code: string, page = "/login") =>
  res.redirect(`${env.frontendUrl}${page}?error=${code}`);

/** GET /auth/<provider>  (optionally ?link=<ticket> to connect to a logged-in account) */
export const startOAuth = (name: IdentityProvider) => async (req: Request, res: Response) => {
  const provider = providers[name];
  if (!provider.isConfigured()) return fail(res, "provider_unavailable");

  let linkUserId: string | undefined;
  const ticket = str(req.query.link);
  if (ticket) {
    linkUserId = (await redeemSecretTicket("link", ticket)) ?? undefined;
    if (!linkUserId) return fail(res, "link_expired", "/account");
  }

  const state = randomToken(16);
  const nonce = randomToken(16);
  const codeVerifier = randomToken(32);
  const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");

  const session: OAuthSession = {
    purpose: "oauth",
    provider: name,
    state,
    nonce,
    codeVerifier,
    linkUserId,
  };
  const signed = jwt.sign(session, env.jwtSecret, { algorithm: "HS256", expiresIn: "10m" });
  res.cookie(COOKIE, signed, { ...cookieOptions, maxAge: COOKIE_TTL_MS });
  res.redirect(provider.authorizeUrl({ state, nonce, codeChallenge }));
};

function readSession(req: Request): OAuthSession {
  const raw = parseCookies(req.headers.cookie)[COOKIE];
  try {
    const s = jwt.verify(String(raw), env.jwtSecret, { algorithms: ["HS256"] }) as OAuthSession;
    if (s.purpose === "oauth") return s;
  } catch {
    /* fall through */
  }
  throw new AppError(400, "OAuth session expired");
}

/** GET /auth/<provider>/callback */
export const oauthCallback = (name: IdentityProvider) => async (req: Request, res: Response) => {
  let linking = false;
  try {
    const session = readSession(req);
    res.clearCookie(COOKIE, cookieOptions);
    linking = Boolean(session.linkUserId);

    if (req.query.error) return fail(res, "access_denied", linking ? "/account" : "/login");

    const code = str(req.query.code);
    const state = str(req.query.state);
    if (!code || !state || session.provider !== name || !safeEqual(state, session.state)) {
      throw new AppError(400, "Invalid OAuth state");
    }

    const profile = await providers[name].fetchProfile({
      code,
      codeVerifier: session.codeVerifier,
      nonce: session.nonce,
    });

    if (session.linkUserId) {
      await linkProviderToUser(session.linkUserId, name, profile);
      return res.redirect(`${env.frontendUrl}/account?linked=${name}`);
    }

    const user = await resolveUserFromProvider(name, profile);
    const loginCode = await issueSecretTicket("login-code", user.id, LOGIN_CODE_TTL_MS);
    res.redirect(`${env.frontendUrl}/auth/callback?code=${encodeURIComponent(loginCode)}`);
  } catch (err) {
    if (!(err instanceof AppError)) console.error("OAuth callback error:", err);
    fail(res, errorCode(err), linking ? "/account" : "/login");
  }
};

/** POST /auth/exchange { code } -> { token }. The one-time code is consumed on use. */
export async function exchangeCode(req: Request, res: Response) {
  const code = str(req.body?.code);
  const userId = code ? await redeemSecretTicket("login-code", code) : null;
  if (!userId || !(await UserModel.exists({ _id: userId })))
    throw new AppError(401, "Login code is invalid or expired");
  res.json({ token: signSessionToken(userId) });
}

/** POST /auth/link-ticket (auth) -> { ticket }. Lets the browser start "connect account" without an Authorization header. */
export async function createLinkTicket(req: Request, res: Response) {
  const ticket = await issueSecretTicket("link", req.userId!, LINK_TICKET_TTL_MS);
  res.json({ ticket });
}

/** GET /auth/providers: which login methods this deployment has enabled. */
export function listProviders(_req: Request, res: Response) {
  res.json({
    google: providers.google.isConfigured(),
    github: providers.github.isConfigured(),
    passkey: true,
  });
}
