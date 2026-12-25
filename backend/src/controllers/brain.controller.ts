import { Request, Response } from "express";
import { ContentModel, BrainModel, UserModel } from "../models";
import { visibilityOf } from "../models/brain.model";
import { findViewableBrain } from "../services/brainAccess.service";
import { HIDDEN_FIELDS } from "../services/search.service";
import { escapeRegex } from "../utils/escapeRegex";

const USER_FIELDS = "username displayName avatarUrl";

/**
 * What viewers of a shared or public brain use. The owner manages their brains through
 * /brains (see brains.controller.ts).
 */

/** Users the owner can pick in the "Shared" option. Never returns emails. */
export async function listShareableUsers(req: Request, res: Response) {
  const q = escapeRegex(
    String(req.query.q ?? "")
      .trim()
      .slice(0, 50),
  );
  const limit = Math.min(Math.max(Math.trunc(Number(req.query.limit)) || 20, 1), 50);
  const match = q
    ? {
        $or: [
          { username: { $regex: q, $options: "i" } },
          { displayName: { $regex: q, $options: "i" } },
        ],
      }
    : {};
  const users = await UserModel.find({ _id: { $ne: req.userId }, ...match })
    .select(USER_FIELDS)
    .sort({ username: 1 })
    .limit(limit)
    .lean();
  res.json(
    users.map((u) => ({
      ...u,
      displayName: u.displayName ?? null,
      avatarUrl: u.avatarUrl ?? null,
    })),
  );
}

export async function listPublicBrains(req: Request, res: Response) {
  // Private brains have no hash and shared ones are never listed. `$nin` also keeps old brains that
  // never stored a visibility (they were public). Recipient lists are never exposed.
  const filter: Record<string, unknown> = {
    hash: { $type: "string" },
    visibility: { $nin: ["shared", "private"] },
  };

  // Cast with String(): a query param can be an array or object (?id[$ne]=x).
  const id = typeof req.query.id === "string" ? req.query.id.trim().slice(0, 64) : "";
  const name = typeof req.query.name === "string" ? req.query.name.trim().slice(0, 80) : "";

  if (id) {
    filter.hash = { $type: "string", $regex: `^${escapeRegex(id)}` }; // prefix, case-sensitive
  } else if (name) {
    filter.brainName = { $regex: escapeRegex(name), $options: "i" };
  }

  res.json(await BrainModel.find(filter).select("hash brainName userId").lean());
}

export async function getSharedBrain(req: Request, res: Response) {
  const { brain } = await findViewableBrain(req, req.params.shareLink);
  const content = await ContentModel.find({ brainId: brain._id }).select(HIDDEN_FIELDS).lean();
  res.json({
    content,
    brainName: brain.brainName,
    visibility: visibilityOf(brain),
    chatEnabled: brain.chatEnabled === true,
  });
}
