import { Request, Response } from "express";
import mongoose, { type Types } from "mongoose";
import { z } from "zod";
import { ContentModel, type ContentType } from "../models/content.model";
import { fetchLinkMetadata, type LinkMetadata, titleFromUrl } from "../services/metadata.service";
import { combineDescription, indexContent, removeChunks } from "../services/vector.service";
import { parseCollectionIds, resolveCollectionIds } from "../services/collection.service";
import { purgeContentActivity } from "../services/brainActivity.service";
import { resolveOwnedBrain } from "../services/brain.service";
import { HIDDEN_FIELDS } from "../services/search.service";
import { AppError } from "../utils/AppError";
import { DUPLICATE_MESSAGE, dedupeKeyFor } from "../utils/dedupe";
import { resolveLinkType, withProtocol } from "../utils/platform";

const contentSchema = z
  .object({
    title: z.string().trim().max(200).optional().default(""),
    link: z.string().trim().max(2048).optional().default("").transform(withProtocol),
    description: z.string().trim().max(10_000).optional().default(""),
    /** Optional. Omitted or empty means "General". */
    collectionIds: z.array(z.string()).max(50).optional(),
    /** The brain to save into. Omitted means the user's default brain. Ignored when editing: items stay in their brain. */
    brainId: z.string().trim().optional(),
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
  const type = resolveLinkType(link);
  if (!type) throw new AppError(400, "That doesn't look like a valid web link");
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

const isDuplicateKey = (e: unknown) => (e as { code?: number } | null)?.code === 11000;

/** A brain never holds the same link (or the same note) twice. `exceptId` is the item being edited. */
async function assertNotDuplicate(
  brainId: unknown,
  dedupeKey: string,
  isNote: boolean,
  exceptId?: unknown,
) {
  const clash = await ContentModel.exists({
    brainId,
    dedupeKey,
    ...(exceptId ? { _id: { $ne: exceptId } } : {}),
  });
  if (clash) throw new AppError(409, DUPLICATE_MESSAGE(isNote));
}

export async function createContent(req: Request, res: Response) {
  const { collectionIds, brainId: rawBrainId, ...data } = parseContent(req.body);
  const type = resolveType(data.link); // reject before scraping
  const wantedCollections = parseCollectionIds(collectionIds);
  const brain = await resolveOwnedBrain(req.userId!, rawBrainId);

  // Checked before the (slow) scrape, so a repeat is refused straight away. The unique index below
  // still catches two identical saves that arrive at the same moment.
  const dedupeKey = dedupeKeyFor(data);
  await assertNotDuplicate(brain._id, dedupeKey, !data.link);

  const collections = await resolveCollectionIds(req.userId!, brain._id, wantedCollections);
  const metadata = data.link ? await fetchLinkMetadata(data.link) : undefined;
  const title = data.title || metadata?.title?.slice(0, 200) || titleFromUrl(data.link);
  let doc;
  try {
    doc = await ContentModel.create({
      ...data,
      type,
      title,
      titleIsAuto: !data.title,
      userDescription: data.description,
      description: combineDescription(data.description, metadata?.description),
      metadata,
      userId: req.userId,
      brainId: brain._id,
      dedupeKey,
      collections,
      tags: [],
    });
  } catch (e) {
    if (isDuplicateKey(e)) throw new AppError(409, DUPLICATE_MESSAGE(!data.link));
    throw e;
  }
  await indexContent(doc);
  res.status(201).json({
    message: "Content Added",
    id: doc._id,
    metadataFetched: !data.link || Boolean(metadata),
  });
}

/** GET /contents?brainId= — the items of one of the caller's brains (their default brain without `brainId`). */
export async function listContents(req: Request, res: Response) {
  const brain = await resolveOwnedBrain(req.userId!, req.query.brainId);
  const contents = await ContentModel.find({ userId: req.userId, brainId: brain._id })
    .select(HIDDEN_FIELDS)
    .sort({ createdAt: -1, _id: -1 });
  res.json(contents);
}

/** PUT /content/:id — full replace of the editable fields. Re-scrapes if the link changed, re-embeds if text changed. */
export async function updateContent(req: Request, res: Response) {
  const id = assertObjectId(req.params.id);
  // `brainId` is ignored here: an item stays in the brain it was saved in.
  const { collectionIds, ...data } = parseContent(req.body);
  delete (data as { brainId?: unknown }).brainId;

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
  // They must be collections of the item's own brain.
  const wantedCollections = collectionIds ? parseCollectionIds(collectionIds) : undefined;
  const collections =
    wantedCollections && doc.brainId
      ? await resolveCollectionIds(req.userId!, doc.brainId as Types.ObjectId, wantedCollections)
      : undefined;

  // Editing must not turn an item into a copy of another one in the same brain.
  // Rows from before brains existed have no brain yet, so there is nothing to compare with.
  const dedupeKey = doc.brainId
    ? dedupeKeyFor({ link: data.link, title, description: data.description })
    : undefined;
  if (dedupeKey && dedupeKey !== doc.dedupeKey)
    await assertNotDuplicate(doc.brainId, dedupeKey, !data.link, doc._id);

  doc.set({
    ...data,
    ...(collections && { collections }),
    ...(dedupeKey && { dedupeKey }),
    type,
    title,
    titleIsAuto,
    metadata,
    userDescription: data.description,
    description: combineDescription(data.description, metadata?.description),
  });
  try {
    await doc.save();
  } catch (e) {
    if (isDuplicateKey(e)) throw new AppError(409, DUPLICATE_MESSAGE(!data.link));
    throw e;
  }
  await indexContent(doc);

  const content = doc.toObject();
  delete (content as { embedding?: unknown }).embedding;
  delete (content as { dedupeKey?: unknown }).dedupeKey;
  res.json({ message: "Content updated", content });
}

export async function deleteContent(req: Request, res: Response) {
  const id = assertObjectId(req.query.id);
  const { deletedCount } = await ContentModel.deleteOne({ _id: id, userId: req.userId });
  if (deletedCount) await Promise.all([removeChunks(id), purgeContentActivity(id)]);
  res.json({ message: "Content deleted successfully" });
}
