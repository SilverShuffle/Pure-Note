import { Request, Response } from "express";
import { Types } from "mongoose";
import { getUserIdFromToken } from "../middleware/auth";
import { ContentModel, LinkModel } from "../models";
import { getEmbedding } from "../services/embedding.service";
import { AppError } from "../utils/AppError";
import { escapeRegex } from "../utils/escapeRegex";

const REGEX_MATCH_SCORE = 0.5;

/** Public brains are searched via `?hash=`; otherwise the caller must be authenticated. */
async function resolveTargetUserId(req: Request): Promise<string> {
  const hash = String(req.query.hash ?? "").trim();
  if (hash) {
    const link = await LinkModel.findOne({ hash });
    if (!link) throw new AppError(404, "Hash not found");
    return link.userId.toString();
  }
  const userId = getUserIdFromToken(req.headers.authorization);
  if (!userId) throw new AppError(401, "Unauthorized");
  return userId;
}

export async function search(req: Request, res: Response) {
  const term = String(req.query.q ?? "");
  const limit = Math.min(Number(req.query.limit) || 10, 50);
  const userId = new Types.ObjectId(await resolveTargetUserId(req));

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

  res.json(
    [...merged.values()]
      .sort((a, b) => ((b.score as number) || 0) - ((a.score as number) || 0))
      .slice(0, limit),
  );
}
