import { Request, Response } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { ContentModel } from "../models/content.model";
import { CollectionModel, RESERVED_COLLECTION_NAME } from "../models/collection.model";
import { AppError } from "../utils/AppError";

const MAX_COLLECTIONS_PER_USER = 100;

const nameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give the collection a name")
    .max(50, "Name is too long (max 50 characters)"),
});

function parseName(body: unknown): { name: string; nameKey: string } {
  const result = nameSchema.safeParse(body);
  if (!result.success) throw new AppError(400, result.error.issues[0]?.message ?? "Invalid name");
  const { name } = result.data;
  const nameKey = name.toLowerCase();
  if (nameKey === RESERVED_COLLECTION_NAME)
    throw new AppError(
      400,
      `"General" is where content goes when it has no collection. Pick another name.`,
    );
  return { name, nameKey };
}

function assertObjectId(id: unknown): string {
  if (typeof id !== "string" || !mongoose.isValidObjectId(id))
    throw new AppError(400, "Invalid id");
  return id;
}

const isDuplicateKey = (e: unknown) => (e as { code?: number } | null)?.code === 11000;

export async function listCollections(req: Request, res: Response) {
  const collections = await CollectionModel.find({ userId: req.userId })
    .select("name")
    .sort({ nameKey: 1 })
    .lean();
  res.json(collections);
}

export async function createCollection(req: Request, res: Response) {
  const { name, nameKey } = parseName(req.body);
  if ((await CollectionModel.countDocuments({ userId: req.userId })) >= MAX_COLLECTIONS_PER_USER)
    throw new AppError(400, `You can have up to ${MAX_COLLECTIONS_PER_USER} collections`);
  try {
    const doc = await CollectionModel.create({ name, nameKey, userId: req.userId });
    res.status(201).json({ collection: { _id: doc._id, name: doc.name } });
  } catch (e) {
    if (isDuplicateKey(e)) throw new AppError(409, "You already have a collection with that name");
    throw e;
  }
}

export async function renameCollection(req: Request, res: Response) {
  const id = assertObjectId(req.params.id);
  const { name, nameKey } = parseName(req.body);
  try {
    // Scoped by userId so nobody can rename another user's collection.
    const doc = await CollectionModel.findOneAndUpdate(
      { _id: id, userId: req.userId },
      { name, nameKey },
      { new: true },
    );
    if (!doc) throw new AppError(404, "Collection not found");
    res.json({ collection: { _id: doc._id, name: doc.name } });
  } catch (e) {
    if (isDuplicateKey(e)) throw new AppError(409, "You already have a collection with that name");
    throw e;
  }
}

/** Deleting a collection never deletes content: items just lose the tag, and fall back to General if it was their only one. */
export async function deleteCollection(req: Request, res: Response) {
  const id = assertObjectId(req.params.id);
  const { deletedCount } = await CollectionModel.deleteOne({ _id: id, userId: req.userId });
  if (deletedCount)
    await ContentModel.updateMany(
      { userId: req.userId, collections: id },
      { $pull: { collections: id } },
    );
  res.json({ message: "Collection deleted" });
}
