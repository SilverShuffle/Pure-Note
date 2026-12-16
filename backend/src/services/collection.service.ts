import mongoose from "mongoose";
import { CollectionModel } from "../models/collection.model";
import { AppError } from "../utils/AppError";

/**
 * Validates collection ids coming from the client: well-formed, de-duplicated, and owned by the user.
 * An empty or missing list is valid and means "General".
 */
export async function resolveCollectionIds(
  userId: string,
  ids: string[] | undefined,
): Promise<string[]> {
  const unique = [...new Set(ids ?? [])];
  if (unique.some((id) => !mongoose.isValidObjectId(id)))
    throw new AppError(400, "Invalid collection");
  if (unique.length === 0) return [];
  const owned = await CollectionModel.countDocuments({ _id: { $in: unique }, userId });
  if (owned !== unique.length) throw new AppError(400, "Collection not found");
  return unique;
}
