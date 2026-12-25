import { Request } from "express";
import { Types } from "mongoose";
import { getUserIdFromToken } from "../middleware/auth";
import { BrainModel } from "../models";
import { visibilityOf } from "../models/brain.model";
import type { ChatAudience } from "../models/chatMessage.model";
import { AppError } from "../utils/AppError";
import { resolveOwnedBrain } from "./brain.service";

/**
 * Finds a brain by its share hash and checks that the caller may view it.
 * Every route that reads a brain through a hash (content, search, AI chat) must go through this.
 * Returns the brain and its owner's id as a string.
 *
 * - private: nobody but the owner has a hash, so a hash that points at one is simply not found.
 * - public (or a brain from before visibility existed that has a hash): anyone may view it.
 * - shared: the caller must send a valid token and be the owner or on the `sharedWith` list.
 */
export async function findViewableBrain(req: Request, rawHash: unknown) {
  const hash = String(rawHash ?? "").trim();
  const brain = hash ? await BrainModel.findOne({ hash }) : null;
  if (!brain?.userId) throw new AppError(404, "Not found");
  const ownerId = brain.userId.toString();
  const visibility = visibilityOf(brain);

  if (visibility === "private") throw new AppError(404, "Not found");
  if (visibility === "public") return { brain, ownerId };

  const viewerId = getUserIdFromToken(req.headers.authorization);
  if (!viewerId) throw new AppError(401, "Log in to view this brain");

  const allowed = ownerId === viewerId || brain.sharedWith.some((id) => id.toString() === viewerId);
  if (!allowed) throw new AppError(403, "This brain isn't shared with you");

  return { brain, ownerId };
}

/**
 * Who could read the brain's chat, likes and comments when something is written.
 * Only called for brains the caller may view, so anything that isn't shared is public.
 */
export const audienceOf = (brain: { visibility?: unknown; hash?: unknown }): ChatAudience =>
  visibilityOf(brain) === "shared" ? "shared" : "public";

/** The brain a search or an AI question runs over, and whose items it may read. */
export interface BrainScope {
  userId: Types.ObjectId;
  brainId: Types.ObjectId;
}

/**
 * Decides which brain a search / Ask AI request is about, enforcing who may read it:
 *  - `hash`: a brain somebody shared (public, or shared with the caller).
 *  - `brainId`: one of the caller's own brains.
 *  - neither: the caller's default brain.
 */
export async function resolveBrainScope(
  req: Request,
  params: { hash?: unknown; brainId?: unknown },
): Promise<BrainScope> {
  const hash = String(params.hash ?? "").trim();
  if (hash) {
    const { brain } = await findViewableBrain(req, hash);
    return { userId: brain.userId as Types.ObjectId, brainId: brain._id };
  }
  const userId = getUserIdFromToken(req.headers.authorization);
  if (!userId) throw new AppError(401, "Unauthorized");
  const brain = await resolveOwnedBrain(userId, params.brainId);
  return { userId: brain.userId as Types.ObjectId, brainId: brain._id };
}
