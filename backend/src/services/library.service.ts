import { Types } from "mongoose";
import { ContentModel } from "../models";
import type { BrainScope } from "./brainAccess.service";

const TYPES: [RegExp, string][] = [
  [/\bnotes?\b/i, "Notes"],
  [/\b(videos?|youtube)\b/i, "Youtube"],
  [/\b(tweets?|twitter)\b/i, "Twitter"],
  [/\b(instagram|reels?)\b/i, "Instagram"],
  [/\b(music|songs?)\b/i, "Music"],
  [/\blinks?\b/i, "Link"],
];

/**
 * "What did I save this week?" or "Which videos have I saved?" are about dates and types,
 * which vector search can't answer. Returns null for topic questions.
 */
export async function findByIntent({ userId, brainId }: BrainScope, query: string) {
  if (/\b(about|regarding|related to)\b/i.test(query)) return null;
  if (!/\b(i|my|saved?|added|vault)\b/i.test(query)) return null;
  const type = TYPES.find(([re]) => re.test(query))?.[1];
  const recent = /\b(recent(ly)?|latest|newest|last|new|today|this week)\b/i.test(query);
  if (!type && !recent) return null;

  const days = /\btoday\b/i.test(query) ? 1 : /\bthis week\b/i.test(query) ? 7 : 0;
  const find = (t?: string) =>
    ContentModel.find({
      userId,
      brainId,
      ...(t ? { type: t } : {}),
      ...(days ? { createdAt: { $gte: new Date(Date.now() - days * 86_400_000) } } : {}),
    })
      .sort({ createdAt: -1 })
      .limit(8);

  let docs = await find(type);
  // People often say "notes" to mean anything they saved
  if (!docs.length && type === "Notes") docs = await find();
  return docs.map((d) => d.toObject());
}

/** Items behind the previous answer, so "tell me about the second one" works. */
export async function findByIds({ userId, brainId }: BrainScope, raw: unknown) {
  const ids = (Array.isArray(raw) ? raw : [])
    .map(String)
    .filter((id) => Types.ObjectId.isValid(id))
    .slice(0, 8);
  const docs = await ContentModel.find({ _id: { $in: ids }, userId, brainId });
  return ids.flatMap((id) => docs.filter((d) => d._id.toString() === id).map((d) => d.toObject()));
}
