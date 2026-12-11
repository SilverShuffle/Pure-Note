import { Request, Response } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { CONTENT_TYPES, ContentModel } from "../models/content.model";
import { AppError } from "../utils/AppError";

/** Types that work without a link (the card shows the description instead). */
const LINK_OPTIONAL = new Set<string>(["Notes", "Music"]);
const DESCRIPTION_REQUIRED = new Set<string>(["Notes"]);

const contentSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(200),
    type: z.enum(CONTENT_TYPES, { message: "Unknown content type" }),
    link: z.string().trim().max(2048).optional().default(""),
    description: z.string().trim().max(10_000).optional().default(""),
  })
  .superRefine((v, ctx) => {
    if (!LINK_OPTIONAL.has(v.type) && !v.link) {
      ctx.addIssue({ code: "custom", path: ["link"], message: `Link is required for ${v.type}` });
    }
    if (v.link && !/^https?:\/\//i.test(v.link)) {
      ctx.addIssue({ code: "custom", path: ["link"], message: "Link must start with http(s)://" });
    }
    if (DESCRIPTION_REQUIRED.has(v.type) && !v.description) {
      ctx.addIssue({ code: "custom", path: ["description"], message: `Description is required for ${v.type}` });
    }
  });

function parseContent(body: unknown) {
  const result = contentSchema.safeParse(body);
  if (!result.success) throw new AppError(400, result.error.issues[0]?.message ?? "Invalid content");
  return result.data;
}

function assertObjectId(id: unknown): string {
  if (typeof id !== "string" || !mongoose.isValidObjectId(id)) throw new AppError(400, "Invalid id");
  return id;
}

export async function createContent(req: Request, res: Response) {
  const data = parseContent(req.body);
  const doc = await ContentModel.create({ ...data, userId: req.userId, tags: [] });
  res.status(201).json({ message: "Content Added", id: doc._id });
}

export async function listContents(req: Request, res: Response) {
  const contents = await ContentModel.find({ userId: req.userId })
    .select("-embedding")
    .sort({ createdAt: -1, _id: -1 });
  res.json(contents);
}

/** PUT /content/:id — full replace of the editable fields. Re-embeds only if title/description changed. */
export async function updateContent(req: Request, res: Response) {
  const id = assertObjectId(req.params.id);
  const data = parseContent(req.body);

  // Scoped by userId so nobody can edit another user's content.
  const doc = await ContentModel.findOne({ _id: id, userId: req.userId });
  if (!doc) throw new AppError(404, "Content not found");

  doc.set(data);
  await doc.save(); // triggers the pre-save embedding hook when needed

  const content = doc.toObject();
  delete (content as { embedding?: unknown }).embedding;
  res.json({ message: "Content updated", content });
}

export async function deleteContent(req: Request, res: Response) {
  const id = assertObjectId(req.query.id);
  await ContentModel.deleteOne({ _id: id, userId: req.userId });
  res.json({ message: "Content deleted successfully" });
}
