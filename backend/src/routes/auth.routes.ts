import { Router } from "express";
import * as ctrl from "../controllers/auth.controller";
import { authLimiter, usernameLimiter } from "../middleware/rateLimit";
import { asyncHandler as h } from "../utils/asyncHandler";

export const authRouter = Router();

authRouter.get("/check-username", usernameLimiter, h(ctrl.checkUsername));
authRouter.get("/suggest-username", usernameLimiter, h(ctrl.suggestUsername));
authRouter.get("/check-email", h(ctrl.checkEmail));
authRouter.post("/send-otp", authLimiter, h(ctrl.sendOtp));
authRouter.post("/verify-otp", authLimiter, h(ctrl.verifyOtpHandler));
authRouter.post("/signup", authLimiter, h(ctrl.signup));
authRouter.post("/forgot-password", authLimiter, h(ctrl.resetPassword));
authRouter.post("/login", authLimiter, h(ctrl.login));
