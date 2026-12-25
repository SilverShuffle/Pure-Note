import mongoose, { Types } from "mongoose";
import { CollectionModel } from "../models/collection.model";
import { AppError } from "../utils/AppError";

/** Checks the shape of collection ids from the client and removes repeats. No database access. */
export function parseCollectionIds(ids: string[] | undefined): string[] {
  const unique = [...new Set(ids ?? [])];
  if (unique.some((id) => !mongoose.isValidObjectId(id)))
    throw new AppError(400, "Invalid collection");
  return unique;
}

/**
 * Checks that every collection exists in the given brain and belongs to the user. Collections of
 * another brain don't count, so an item can't be filed under something that isn't in its brain.
 * An empty list is valid and means "General".
 */
export async function resolveCollectionIds(
  userId: string,
  brainId: Types.ObjectId,
  ids: string[],
): Promise<string[]> {
  if (ids.length === 0) return [];
  const found = await CollectionModel.countDocuments({ _id: { $in: ids }, userId, brainId });
  if (found !== ids.length) throw new AppError(400, "Collection not found");
  return ids;
}
