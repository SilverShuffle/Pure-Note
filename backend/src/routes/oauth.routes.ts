import { Router } from "express";
import * as account from "../controllers/account.controller";
import * as oauth from "../controllers/oauth.controller";
import { auth } from "../middleware/auth";
import { authLimiter } from "../middleware/rateLimit";
import { IDENTITY_PROVIDERS } from "../models";
import { asyncHandler as h } from "../utils/asyncHandler";

/** Mounted at /api/v1/auth */
export const oauthRouter = Router();

oauthRouter.use(authLimiter);

oauthRouter.get("/providers", oauth.listProviders);
oauthRouter.post("/exchange", h(oauth.exchangeCode));

// GET /auth/google, /auth/google/callback, /auth/github, /auth/github/callback
for (const name of IDENTITY_PROVIDERS) {
  oauthRouter.get(`/${name}`, h(oauth.startOAuth(name)));
  oauthRouter.get(`/${name}/callback`, h(oauth.oauthCallback(name)));
}

// Account management (logged in)
oauthRouter.get("/methods", auth, h(account.getMethods));
oauthRouter.post("/link-ticket", auth, h(oauth.createLinkTicket));
oauthRouter.delete("/identities/:provider", auth, h(account.unlinkIdentity));
