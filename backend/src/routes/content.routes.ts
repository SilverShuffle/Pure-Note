import { Router } from "express";
import * as ctrl from "../controllers/content.controller";
import { auth } from "../middleware/auth";
import { contentLimiter } from "../middleware/rateLimit";
import { asyncHandler as h } from "../utils/asyncHandler";

export const contentRouter = Router();

contentRouter.post("/content", auth, contentLimiter, h(ctrl.createContent));
contentRouter.get("/contents", auth, h(ctrl.listContents));
contentRouter.put("/content/:id", auth, contentLimiter, h(ctrl.updateContent));
contentRouter.delete("/deleteContent", auth, h(ctrl.deleteContent));
