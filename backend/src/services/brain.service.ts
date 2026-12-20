import { Types } from "mongoose";
import { BrainModel, CollectionModel, ContentChunkModel, ContentModel } from "../models";
import { DEFAULT_BRAIN_NAME, visibilityOf } from "../models/brain.model";
import { AppError } from "../utils/AppError";
import { dedupeKeyFor } from "../utils/dedupe";
import { readId } from "../utils/objectId";
import { purgeBrainActivity } from "./brainActivity.service";

const isDuplicateKey = (e: unknown) => (e as { code?: number } | null)?.code === 11000;

/**
 * Gives rows that were saved before brains existed to `brainId`, and the content of a brain its
 * `dedupeKey`. Safe to repeat: it only touches rows that have no brain yet.
 *
 * Existing duplicates are kept, never deleted. The first copy gets the key and later copies stay
 * without one, so the unique index accepts them.
 */
async function adoptLegacyRows(userId: Types.ObjectId | string, brainId: Types.ObjectId) {
  const orphan = { userId, brainId: { $exists: false } };

  const items = await ContentModel.find(orphan)
    .sort({ createdAt: 1, _id: 1 })
    .select("link title description userDescription")
    .lean();
  const seen = new Set<string>();
  const ops = items.map((item) => {
    const key = dedupeKeyFor({
      link: String(item.link ?? ""),
      title: String(item.title ?? ""),
      description: String(item.userDescription ?? item.description ?? ""),
    });
    const set: Record<string, unknown> = { brainId };
    if (!seen.has(key)) {
      seen.add(key);
      set.dedupeKey = key;
    }
    return { updateOne: { filter: { _id: item._id }, update: { $set: set } } };
  });
  if (ops.length) await ContentModel.bulkWrite(ops);

  await Promise.all([
    ContentChunkModel.updateMany(orphan, { $set: { brainId } }),
    CollectionModel.updateMany(orphan, { $set: { brainId } }),
  ]);
}

/**
 * The brain used when a request doesn't name one. Every user has exactly one.
 * The first time it is needed it is made from what the user already has: the share link of the old
 * single brain becomes the default brain (keeping its hash, chat and recipients), and a user with no
 * link gets a new private "My Brain". Either way the user's old content moves into it.
 */
export async function ensureDefaultBrain(userId: Types.ObjectId | string) {
  const existing = await BrainModel.findOne({ userId, isDefault: true });
  if (existing) return existing;

  let brain = await BrainModel.findOneAndUpdate(
    { userId },
    { $set: { isDefault: true } },
    { sort: { _id: 1 }, new: true },
  );
  if (!brain) {
    try {
      brain = await BrainModel.create({
        userId,
        brainName: DEFAULT_BRAIN_NAME,
        visibility: "private",
        isDefault: true,
      });
    } catch (e) {
      // A parallel request created it first (the unique index on default brains refused ours).
      if (!isDuplicateKey(e)) throw e;
      brain = await BrainModel.findOne({ userId, isDefault: true });
      if (!brain) throw e;
    }
  }
  await adoptLegacyRows(userId, brain._id);
  return brain;
}

/**
 * The brain a signed-in user means: the one with the given id (which must be theirs), or their
 * default brain when none is given. A malformed id is a 400 before anything is read; someone
 * else's brain looks exactly like a missing one.
 */
export async function resolveOwnedBrain(userId: string, rawBrainId?: unknown) {
  const id = readId(rawBrainId, "brain id");
  if (!id) return ensureDefaultBrain(userId);
  const brain = await BrainModel.findOne({ _id: id, userId });
  if (!brain) throw new AppError(404, "Brain not found");
  return brain;
}

/** Deletes a brain with everything inside it: content, search chunks, collections, chat, likes, comments. */
export async function deleteBrainWithContent(brainId: Types.ObjectId) {
  await Promise.all([
    ContentModel.deleteMany({ brainId }),
    ContentChunkModel.deleteMany({ brainId }),
    CollectionModel.deleteMany({ brainId }),
    purgeBrainActivity(brainId),
  ]);
}

/** One brain as the owner's brain list shows it. Recipients are not included; see the share status. */
export function presentBrain(
  brain: {
    _id: Types.ObjectId;
    brainName?: unknown;
    hash?: unknown;
    visibility?: unknown;
    chatEnabled?: unknown;
    isDefault?: unknown;
  },
  extra: { itemCount?: number } = {},
) {
  const type = visibilityOf(brain);
  return {
    _id: brain._id.toString(),
    brainName: String(brain.brainName ?? ""),
    type,
    hash: type === "private" ? "" : String(brain.hash ?? ""),
    chatEnabled: type !== "private" && brain.chatEnabled === true,
    isDefault: brain.isDefault === true,
    ...extra,
  };
}
