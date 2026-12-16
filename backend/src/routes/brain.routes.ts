import { Router } from "express";
import * as ctrl from "../controllers/brain.controller";
import { auth } from "../middleware/auth";
import { asyncHandler as h } from "../utils/asyncHandler";

export const brainRouter = Router();

brainRouter.get("/public_OR_private", auth, h(ctrl.getShareStatus));
brainRouter.post("/share", auth, h(ctrl.shareBrain));
brainRouter.delete("/unshare", auth, h(ctrl.unshareBrain));
brainRouter.get("/shareable-users", auth, h(ctrl.listShareableUsers));
brainRouter.get("/public", h(ctrl.listPublicBrains));
// Keep dynamic routes last so they don't shadow the static ones above.
brainRouter.get("/:shareLink", h(ctrl.getSharedBrain));
