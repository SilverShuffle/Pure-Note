import { Router } from "express";
import * as ctrl from "../controllers/user.controller";
import { auth } from "../middleware/auth";
import { authLimiter } from "../middleware/rateLimit";
import { asyncHandler as h } from "../utils/asyncHandler";

export const userRouter = Router();

userRouter.get("/me", auth, h(ctrl.getMe));
userRouter.patch("/me/username", auth, h(ctrl.setUsername));
userRouter.delete("/me", auth, authLimiter, h(ctrl.deleteAccount));
