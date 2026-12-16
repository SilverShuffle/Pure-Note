import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { ask } from "../controllers/ai.controller";
import { asyncHandler as h } from "../utils/asyncHandler";

export const aiRouter = Router();

const aiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

aiRouter.post("/ask", aiLimiter, h(ask));
