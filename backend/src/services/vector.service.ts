import { Types } from "mongoose";
import { ContentChunkModel } from "../models/contentChunk.model";
import type { BrainScope } from "./brainAccess.service";
import { getEmbedding } from "./embedding.service";

const CHUNK_WORDS = 150;
const OVERLAP_WORDS = 30;

export function chunkText(text: string): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks: string[] = [];
  for (let start = 0; start < words.length; start += CHUNK_WORDS - OVERLAP_WORDS) {
    chunks.push(words.slice(start, start + CHUNK_WORDS).join(" "));
    if (start + CHUNK_WORDS >= words.length) break;
  }
  return chunks;
}

/** User text first, then the scraped text, without repeating it. */
export function combineDescription(user = "", scraped = ""): string {
  const [u, s] = [user.trim(), scraped.trim()];
  if (u.includes(s)) return u;
  return [u, s].filter(Boolean).join("\n\n");
}

interface Indexable {
  _id: Types.ObjectId;
  userId?: unknown;
  brainId?: unknown;
  title?: unknown;
  description?: unknown;
  metadata?: unknown;
}

export async function removeChunks(contentId: Types.ObjectId | string): Promise<void> {
  await ContentChunkModel.deleteMany({ contentId });
}

/** Rebuilds all chunks of one item. Never throws: the item stays saved if embedding fails. */
export async function indexContent(doc: Indexable): Promise<void> {
  try {
    const meta = doc.metadata as { author?: string; hashtags?: string[] } | null | undefined;
    const body = [doc.description, meta?.author, meta?.hashtags?.join(" ")]
      .filter(Boolean)
      .join("\n");
    const pieces = chunkText(body);
    if (!pieces.length) pieces.push(""); // title-only item

    const chunks = [];
    for (const [index, piece] of pieces.entries()) {
      const text = [doc.title, piece].filter(Boolean).join("\n");
      chunks.push({
        contentId: doc._id,
        userId: doc.userId as Types.ObjectId,
        brainId: doc.brainId as Types.ObjectId | undefined,
        index,
        text,
        embedding: await getEmbedding(text),
      });
    }
    await removeChunks(doc._id);
    await ContentChunkModel.insertMany(chunks);
  } catch (err) {
    console.error("Indexing failed:", doc._id.toString(), err);
  }
}

/**
 * Best-matching chunk per item of one brain, highest score first.
 * Needs `userId` and `brainId` declared as filter fields in the Atlas `chunk_vector` index.
 */
export async function searchChunks({ userId, brainId }: BrainScope, query: string, limit: number) {
  const hits = await ContentChunkModel.aggregate<{
    contentId: Types.ObjectId;
    text: string;
    score: number;
  }>([
    {
      $vectorSearch: {
        index: "chunk_vector",
        path: "embedding",
        queryVector: await getEmbedding(query),
        filter: { userId, brainId },
        numCandidates: 200,
        limit: 30, // several chunks can belong to one item
      },
    },
    { $project: { _id: 0, contentId: 1, text: 1, score: { $meta: "vectorSearchScore" } } },
  ]);

  const best = new Map<string, (typeof hits)[number]>();
  for (const hit of hits) {
    const key = hit.contentId.toString();
    if (!best.has(key)) best.set(key, hit);
  }
  return [...best.values()].slice(0, limit);
}
