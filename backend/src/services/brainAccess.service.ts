import { Request } from "express";
import { getUserIdFromToken } from "../middleware/auth";
import { LinkModel } from "../models";
import { AppError } from "../utils/AppError";

/**
 * Finds a brain by its share hash and checks that the caller may view it.
 * Every route that reads a brain through a hash (content, search, AI chat) must go through this.
 * Returns the link and its owner's id as a string.
 *
 * - public (or a link from before visibility existed): anyone may view it.
 * - shared: the caller must send a valid token and be the owner or on the `sharedWith` list.
 */
export async function findViewableLink(req: Request, rawHash: unknown) {
  const hash = String(rawHash ?? "").trim();
  const link = hash ? await LinkModel.findOne({ hash }) : null;
  if (!link?.userId) throw new AppError(404, "Not found");
  const ownerId = link.userId.toString();

  if (link.visibility !== "shared") return { link, ownerId };

  const viewerId = getUserIdFromToken(req.headers.authorization);
  if (!viewerId) throw new AppError(401, "Log in to view this brain");

  const allowed = ownerId === viewerId || link.sharedWith.some((id) => id.toString() === viewerId);
  if (!allowed) throw new AppError(403, "This brain isn't shared with you");

  return { link, ownerId };
}
