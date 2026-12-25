import { Router } from "express";
import { getPreview } from "../controllers/preview.controller";
import { previewLimiter } from "../middleware/rateLimit";
import { asyncHandler as h } from "../utils/asyncHandler";

export const previewRouter = Router();

previewRouter.get("/preview", previewLimiter, h(getPreview));
