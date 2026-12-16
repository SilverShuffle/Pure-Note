import { Router } from "express";
import * as ctrl from "../controllers/collection.controller";
import { auth } from "../middleware/auth";
import { contentLimiter } from "../middleware/rateLimit";
import { asyncHandler as h } from "../utils/asyncHandler";

export const collectionRouter = Router();

collectionRouter.get("/collections", auth, h(ctrl.listCollections));
collectionRouter.post("/collections", auth, contentLimiter, h(ctrl.createCollection));
// PUT (not PATCH): the app's CORS config only uses the default methods, which don't include PATCH.
collectionRouter.put("/collections/:id", auth, contentLimiter, h(ctrl.renameCollection));
collectionRouter.delete("/collections/:id", auth, h(ctrl.deleteCollection));
