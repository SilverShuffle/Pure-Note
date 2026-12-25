import { Router } from "express";
import * as ctrl from "../controllers/brains.controller";
import { auth } from "../middleware/auth";
import { contentLimiter } from "../middleware/rateLimit";
import { asyncHandler as h } from "../utils/asyncHandler";

/** The owner's side of brains: list, create, rename, delete and share. Viewers use /brain/:hash. */
export const brainsRouter = Router();

brainsRouter.get("/brains", auth, h(ctrl.listBrains));
brainsRouter.post("/brains", auth, contentLimiter, h(ctrl.createBrain));
// PUT (not PATCH): the app's CORS config only uses the default methods, which don't include PATCH.
brainsRouter.put("/brains/:id", auth, contentLimiter, h(ctrl.renameBrain));
brainsRouter.delete("/brains/:id", auth, h(ctrl.deleteBrain));
brainsRouter.get("/brains/:id/share", auth, h(ctrl.getShareStatus));
brainsRouter.post("/brains/:id/share", auth, contentLimiter, h(ctrl.shareBrain));
brainsRouter.delete("/brains/:id/share", auth, h(ctrl.unshareBrain));
