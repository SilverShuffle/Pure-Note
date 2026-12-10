import { Request } from "express";
import { Types } from "mongoose";
import { getUserIdFromToken } from "../middleware/auth";
import { ContentModel, LinkModel } from "../models";
import { getEmbedding } from "./embedding.service";
import { AppError } from "../utils/AppError";
import { escapeRegex } from "../utils/escapeRegex";

const REGEX_MATCH_SCORE = 0.5;

export async function resolveTargetUserId(req: Request, rawHash?: unknown): Promise<string> {
  const hash = String(rawHash ?? "").trim();
  if (hash) {
    const link = await LinkModel.findOne({ hash });
    if (!link) throw new AppError(404, "Hash not found");
    return link.userId.toString();
  }
  const userId = getUserIdFromToken(req.headers.authorization);
  if (!userId) throw new AppError(401, "Unauthorized");
  return userId;
}

export async function searchContent(userId: Types.ObjectId, term: string, limit: number) {
  const embedding = await getEmbedding(term);

  // 1. Semantic (vector) search - requires an Atlas Search index, see docs/ARCHITECTURE.md
  const vectorResults = await ContentModel.aggregate([
    { $search: { index: "default", knnBeta: { vector: embedding, path: "embedding", k: 3 } } },
    { $match: { userId } },
    {
      $project: {
        _id: 1,
        title: 1,
        description: 1,
        type: 1,
        link: 1,
        userId: 1,
        tags: 1,
        score: { $meta: "searchScore" },
      },
    },
  ]);

  // 2. Keyword fallback
  const pattern = escapeRegex(term);
  const regexResults = await ContentModel.find({
    userId,
    $or: [
      { title: { $regex: pattern, $options: "i" } },
      { description: { $regex: pattern, $options: "i" } },
    ],
  })
    .select("-embedding")
    .limit(20);

  // 3. Merge - vector results win on duplicates
  const merged = new Map<string, Record<string, unknown>>();
  regexResults.forEach((item) =>
    merged.set(item._id.toString(), { ...item.toObject(), score: REGEX_MATCH_SCORE }),
  );
  vectorResults.forEach((item) => merged.set(item._id.toString(), item));

  return [...merged.values()]
    .sort((a, b) => ((b.score as number) || 0) - ((a.score as number) || 0))
    .slice(0, limit);
}