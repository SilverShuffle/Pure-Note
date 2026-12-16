import { Request } from "express";
import { Types } from "mongoose";
import { getUserIdFromToken } from "../middleware/auth";
import { ContentModel } from "../models";
import { findViewableLink } from "./brainAccess.service";
import { searchChunks } from "./vector.service";
import { AppError } from "../utils/AppError";
import { escapeRegex } from "../utils/escapeRegex";

const REGEX_MATCH_SCORE = 0.5;

export async function resolveTargetUserId(req: Request, rawHash?: unknown): Promise<string> {
  const hash = String(rawHash ?? "").trim();
  // Enforces "shared" brain permissions for both search and Ask AI.
  if (hash) return (await findViewableLink(req, hash)).ownerId;
  const userId = getUserIdFromToken(req.headers.authorization);
  if (!userId) throw new AppError(401, "Unauthorized");
  return userId;
}

export async function searchContent(userId: Types.ObjectId, term: string, limit: number) {
  // 1. Semantic search over chunks - needs the "chunk_vector" index on contentchunks
  const hits = await searchChunks(userId, term, 3);
  const docs = await ContentModel.find({
    _id: { $in: hits.map((h) => h.contentId) },
    userId,
  }).select("-embedding");
  const byId = new Map(docs.map((d) => [d._id.toString(), d]));
  const vectorResults = hits.flatMap((hit) => {
    const doc = byId.get(hit.contentId.toString());
    return doc ? [{ ...doc.toObject(), score: hit.score, matchedChunk: hit.text }] : [];
  });

  // 2. Keyword fallback
  const pattern = escapeRegex(term);
  const regexResults = await ContentModel.find({
    userId,
    $or: [
      { title: { $regex: pattern, $options: "i" } },
      { description: { $regex: pattern, $options: "i" } },
      { "metadata.description": { $regex: pattern, $options: "i" } },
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
