import crypto from "crypto";
import { Request, Response } from "express";
import { ContentModel, LinkModel, UserModel } from "../models";
import { BRAIN_VISIBILITIES } from "../models/link.model";
import { findViewableLink } from "../services/brainAccess.service";
import { purgeBrainActivity } from "../services/brainActivity.service";
import { AppError } from "../utils/AppError";
import { escapeRegex } from "../utils/escapeRegex";

const USER_FIELDS = "username displayName avatarUrl";
const MAX_RECIPIENTS = 100;

/** The saved sharing settings in the shape the Share dialog expects. */
async function shareStatus(userId: string | undefined) {
  const link = await LinkModel.findOne({ userId }).populate("sharedWith", USER_FIELDS);
  if (!link)
    return { type: "private", hash: "", brainName: "", sharedWith: [], chatEnabled: false };
  const type = link.visibility === "shared" ? "shared" : "public";
  return {
    type,
    hash: link.hash,
    brainName: link.brainName,
    sharedWith: type === "shared" ? link.sharedWith : [],
    chatEnabled: link.chatEnabled === true,
  };
}

export async function getShareStatus(req: Request, res: Response) {
  res.json(await shareStatus(req.userId));
}

export async function shareBrain(req: Request, res: Response) {
  const brainName = String(req.body?.brainName ?? "").trim();
  if (!brainName || brainName.length > 80)
    throw new AppError(400, "Brain name must be 1-80 characters");

  const visibility = req.body?.visibility;
  if (!BRAIN_VISIBILITIES.includes(visibility)) throw new AppError(400, "Invalid visibility");

  let sharedWith: string[] = [];
  if (visibility === "shared") {
    const raw: unknown[] = Array.isArray(req.body.sharedWith) ? req.body.sharedWith : [];
    const ids = [...new Set(raw.map(String))].filter((id) => id !== req.userId);
    if (
      !ids.length ||
      ids.length > MAX_RECIPIENTS ||
      !ids.every((id) => /^[a-f\d]{24}$/i.test(id))
    ) {
      throw new AppError(400, `Pick between 1 and ${MAX_RECIPIENTS} people`);
    }
    if ((await UserModel.countDocuments({ _id: { $in: ids } })) !== ids.length) {
      throw new AppError(400, "Some selected users no longer exist");
    }
    sharedWith = ids;
  }

  // Optional: older clients don't send it, and then the saved choice is left as it is.
  const chatEnabled = typeof req.body?.chatEnabled === "boolean" ? req.body.chatEnabled : undefined;

  // Chat, comments and likes written while the brain was "shared" belong to the people it was shared
  // with then. Going back to "shared" (possibly with other people) starts a clean slate, so a new
  // recipient never reads what an earlier group said privately.
  if (visibility === "shared") {
    const before = await LinkModel.findOne({ userId: req.userId }).select("visibility").lean();
    if (before && before.visibility !== "shared") await purgeBrainActivity(before._id, "shared");
  }

  // Creates the link the first time; later changes keep the same hash.
  await LinkModel.updateOne(
    { userId: req.userId },
    {
      $set: {
        brainName,
        visibility,
        sharedWith,
        ...(chatEnabled === undefined ? {} : { chatEnabled }),
      },
      $setOnInsert: { hash: crypto.randomBytes(5).toString("hex") },
    },
    { upsert: true },
  );
  res.json(await shareStatus(req.userId));
}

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

export async function unshareBrain(req: Request, res: Response) {
  const link = await LinkModel.findOne({ userId: req.userId }).select("_id").lean();
  await LinkModel.deleteOne({ userId: req.userId });
  // Sharing again creates a new link, so what was said here would otherwise stay in the database for good.
  if (link) await purgeBrainActivity(link._id);
  res.json({ message: "Brain unshared successfully" });
}

export async function listPublicBrains(_req: Request, res: Response) {
  // $ne keeps old links that have no stored visibility. Recipient lists are never exposed.
  res.json(
    await LinkModel.find({ visibility: { $ne: "shared" } })
      .select("hash brainName userId")
      .lean(),
  );
}

export async function getSharedBrain(req: Request, res: Response) {
  const { link } = await findViewableLink(req, req.params.shareLink);
  const content = await ContentModel.find({ userId: link.userId }).select("-embedding").lean();
  res.json({
    content,
    brainName: link.brainName,
    visibility: link.visibility === "shared" ? "shared" : "public",
    chatEnabled: link.chatEnabled === true,
  });
}
