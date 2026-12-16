import { Request, Response } from "express";
import { Types } from "mongoose";
import { resolveTargetUserId, searchContent } from "../services/search.service";

export async function search(req: Request, res: Response) {
  const term = String(req.query.q ?? "");
  const limit = Math.min(Number(req.query.limit) || 10, 50);
  const userId = new Types.ObjectId(await resolveTargetUserId(req, req.query.hash));
  res.json(await searchContent(userId, term, limit));
}
