import { Router } from "express";
import * as ctrl from "../controllers/auth.controller";
import { asyncHandler as h } from "../utils/asyncHandler";

export const authRouter = Router();

authRouter.get("/check-username", h(ctrl.checkUsername));
authRouter.get("/check-email", h(ctrl.checkEmail));
authRouter.post("/send-otp", h(ctrl.sendOtp));
authRouter.post("/verify-otp", h(ctrl.verifyOtpHandler));
authRouter.post("/signup", h(ctrl.signup));
authRouter.post("/forgot-password", h(ctrl.resetPassword));
authRouter.post("/login", h(ctrl.login));
