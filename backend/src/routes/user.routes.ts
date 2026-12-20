import { Router } from "express";
import * as ctrl from "../controllers/user.controller";
import { auth } from "../middleware/auth";
import { asyncHandler as h } from "../utils/asyncHandler";

export const userRouter = Router();

userRouter.get("/me", auth, h(ctrl.getMe));
userRouter.patch("/me/username", auth, h(ctrl.setUsername));
