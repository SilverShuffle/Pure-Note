import { Router } from "express";
import { search } from "../controllers/search.controller";
import { asyncHandler as h } from "../utils/asyncHandler";

export const searchRouter = Router();

searchRouter.get("/search", h(search));
