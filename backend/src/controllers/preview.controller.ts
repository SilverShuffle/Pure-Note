import { Request, Response } from "express";
import { z } from "zod";
import { AppError } from "../utils/AppError";
import { resolvePreview } from "../services/linkPreview.service";

const querySchema = z.object({ url: z.string().trim().min(1).max(2048) });

/** GET /preview?url=<link> -> { status: "ok" | "gone" | "unknown", thumbnail: string | null }. Public: shared boards use it too. */
export async function getPreview(req: Request, res: Response) {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) throw new AppError(400, "url is required");
  const preview = await resolvePreview(parsed.data.url);
  res.set("Cache-Control", "public, max-age=300");
  res.json(preview);
}
