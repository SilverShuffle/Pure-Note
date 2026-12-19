import { Request, Response } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { ContentModel, type ContentType } from "../models/content.model";
import { detectContentType, SUPPORTED } from "../utils/platform";
import { fetchLinkMetadata, type LinkMetadata, titleFromUrl } from "../services/metadata.service";
import { combineDescription, indexContent, removeChunks } from "../services/vector.service";
import { resolveCollectionIds } from "../services/collection.service";
import { purgeContentActivity } from "../services/brainActivity.service";
import { AppError } from "../utils/AppError";

const contentSchema = z
  .object({
    title: z.string().trim().max(200).optional().default(""),
    link: z.string().trim().max(2048).optional().default(""),
    description: z.string().trim().max(10_000).optional().default(""),
    /** Optional. Omitted or empty means "General". */
    collectionIds: z.array(z.string()).max(50).optional(),
  })
  .superRefine((v, ctx) => {
    // No link means it is a note.
    if (!v.link && !v.title) {
      ctx.addIssue({
        code: "custom",
        path: ["title"],
        message: "Add a link, or a title for a note",
      });
    } else if (!v.link && !v.description) {
      ctx.addIssue({
        code: "custom",
        path: ["description"],
        message: "Description is required for Notes",
      });
    }
  });

/** The type always comes from the link, never from the client. */
function resolveType(link: string): ContentType {
  if (!link) return "Notes";
  const type = detectContentType(link);
  if (!type) throw new AppError(400, `Unsupported link. Use ${SUPPORTED}.`);
  return type;
}

function parseContent(body: unknown) {
  const result = contentSchema.safeParse(body);
  if (!result.success)
    throw new AppError(400, result.error.issues[0]?.message ?? "Invalid content");
  return result.data;
}

function assertObjectId(id: unknown): string {
  if (typeof id !== "string" || !mongoose.isValidObjectId(id))
    throw new AppError(400, "Invalid id");
  return id;
}

export async function createContent(req: Request, res: Response) {
  const { collectionIds, ...data } = parseContent(req.body);
  const type = resolveType(data.link); // reject before scraping
  const collections = await resolveCollectionIds(req.userId!, collectionIds);
  const metadata = data.link ? await fetchLinkMetadata(data.link) : undefined;
  const title = data.title || metadata?.title?.slice(0, 200) || titleFromUrl(data.link);
  const doc = await ContentModel.create({
    ...data,
    type,
    title,
    titleIsAuto: !data.title,
    userDescription: data.description,
    description: combineDescription(data.description, metadata?.description),
    metadata,
    userId: req.userId,
    collections,
    tags: [],
  });
  await indexContent(doc);
  res.status(201).json({ message: "Content Added", id: doc._id });
}

export async function listContents(req: Request, res: Response) {
  const contents = await ContentModel.find({ userId: req.userId })
    .select("-embedding")
    .sort({ createdAt: -1, _id: -1 });
  res.json(contents);
}

/** PUT /content/:id — full replace of the editable fields. Re-scrapes if the link changed, re-embeds if text changed. */
export async function updateContent(req: Request, res: Response) {
  const id = assertObjectId(req.params.id);
  const { collectionIds, ...data } = parseContent(req.body);

  // Scoped by userId so nobody can edit another user's content.
  const doc = await ContentModel.findOne({ _id: id, userId: req.userId });
  if (!doc) throw new AppError(404, "Content not found");

  const linkChanged = data.link !== (doc.link ?? "");
  // An unchanged link keeps its type, so older items stay editable.
  const type = !linkChanged && doc.type ? doc.type : resolveType(data.link);
  // An untouched auto title belongs to the old link, so it gets regenerated.
  const staleTitle = linkChanged && doc.titleIsAuto && data.title === doc.title;
  const userTitle = staleTitle ? "" : data.title;

  // Also retries items whose earlier extraction failed (or that predate the scraper).
  let metadata: LinkMetadata | undefined = linkChanged
    ? undefined
    : (doc.toObject().metadata as LinkMetadata | undefined);
  if (data.link && !metadata) metadata = (await fetchLinkMetadata(data.link)) ?? metadata;

  const title =
    userTitle || metadata?.title?.slice(0, 200) || (data.link ? titleFromUrl(data.link) : "");
  if (!title) throw new AppError(400, "Add a link or a title");
  const titleIsAuto = !userTitle || (doc.titleIsAuto && userTitle === doc.title);

  // Only touch collections when the client sent them, so older clients don't wipe an item's collections.
  const collections = collectionIds
    ? await resolveCollectionIds(req.userId!, collectionIds)
    : undefined;

  doc.set({
    ...data,
    ...(collections && { collections }),
    type,
    title,
    titleIsAuto,
    metadata,
    userDescription: data.description,
    description: combineDescription(data.description, metadata?.description),
  });
  await doc.save();
  await indexContent(doc);

  const content = doc.toObject();
  delete (content as { embedding?: unknown }).embedding;
  res.json({ message: "Content updated", content });
}

export async function deleteContent(req: Request, res: Response) {
  const id = assertObjectId(req.query.id);
  const { deletedCount } = await ContentModel.deleteOne({ _id: id, userId: req.userId });
  if (deletedCount) await Promise.all([removeChunks(id), purgeContentActivity(id)]);
  res.json({ message: "Content deleted successfully" });
}
