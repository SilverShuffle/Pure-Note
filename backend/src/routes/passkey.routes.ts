import { Router } from "express";
import * as ctrl from "../controllers/passkey.controller";
import { auth } from "../middleware/auth";
import { authLimiter } from "../middleware/rateLimit";
import { asyncHandler as h } from "../utils/asyncHandler";

/** Mounted at /api/v1/auth */
export const passkeyRouter = Router();

passkeyRouter.use(authLimiter);

// Registration needs a logged-in user; login does not.
passkeyRouter.post("/passkey/register/options", auth, h(ctrl.registerOptions));
passkeyRouter.post("/passkey/register/verify", auth, h(ctrl.registerVerify));
passkeyRouter.post("/passkey/login/options", h(ctrl.loginOptions));
passkeyRouter.post("/passkey/login/verify", h(ctrl.loginVerify));

passkeyRouter.patch("/passkeys/:id", auth, h(ctrl.renamePasskey));
passkeyRouter.delete("/passkeys/:id", auth, h(ctrl.deletePasskey));
