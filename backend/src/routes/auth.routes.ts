import { Router } from "express";
import * as ctrl from "../controllers/auth.controller";
import { authLimiter } from "../middleware/rateLimit";
import { asyncHandler as h } from "../utils/asyncHandler";

export const authRouter = Router();

authRouter.get("/check-username", h(ctrl.checkUsername));
authRouter.get("/check-email", h(ctrl.checkEmail));
authRouter.post("/send-otp", authLimiter, h(ctrl.sendOtp));
authRouter.post("/verify-otp", authLimiter, h(ctrl.verifyOtpHandler));
authRouter.post("/signup", authLimiter, h(ctrl.signup));
authRouter.post("/forgot-password", authLimiter, h(ctrl.resetPassword));
authRouter.post("/login", authLimiter, h(ctrl.login));
