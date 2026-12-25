import crypto from "crypto";
import { Request, Response } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { BrainModel, ContentModel, UserModel } from "../models";
import { MAX_BRAINS_PER_USER, SHAREABLE_VISIBILITIES, visibilityOf } from "../models/brain.model";
import {
  deleteBrainWithContent,
  ensureDefaultBrain,
  presentBrain,
  resolveOwnedBrain,
} from "../services/brain.service";
import { purgeBrainActivity } from "../services/brainActivity.service";
import { AppError } from "../utils/AppError";
import { readId } from "../utils/objectId";

const USER_FIELDS = "username displayName avatarUrl";
const MAX_RECIPIENTS = 100;

const nameSchema = z.object({
  brainName: z
    .string({ error: "Give your brain a name" })
    .trim()
    .min(1, "Give your brain a name")
    .max(80, "Brain name must be 1-80 characters"),
});

function parseName(body: unknown): string {
  const result = nameSchema.safeParse(body);
  if (!result.success) throw new AppError(400, result.error.issues[0]?.message ?? "Invalid name");
  return result.data.brainName;
}

/** The id of a brain in the URL. Unlike the optional `brainId` of other routes, it can't be left out. */
function requireBrainId(raw: unknown) {
  const id = readId(raw, "brain id");
  if (!id) throw new AppError(400, "Invalid brain id");
  return id;
}

/** The saved sharing settings of one of the caller's brains, in the shape the Share dialog expects. */
async function shareStatus(userId: string | undefined, id: Types.ObjectId) {
  const brain = await BrainModel.findOne({ _id: id, userId }).populate("sharedWith", USER_FIELDS);
  if (!brain) throw new AppError(404, "Brain not found");
  const type = visibilityOf(brain);
  return {
    ...presentBrain(brain),
    sharedWith: type === "shared" ? brain.sharedWith : [],
  };
}

/** GET /brains — every brain of the caller, default first, with how many items each holds. */
export async function listBrains(req: Request, res: Response) {
  await ensureDefaultBrain(req.userId!); // also moves a user's pre-brains content into it
  const [brains, counts] = await Promise.all([
    BrainModel.find({ userId: req.userId }).sort({ isDefault: -1, _id: 1 }).lean(),
    ContentModel.aggregate<{ _id: Types.ObjectId; n: number }>([
      { $match: { userId: new Types.ObjectId(req.userId) } },
      { $group: { _id: "$brainId", n: { $sum: 1 } } },
    ]),
  ]);
  const itemCounts = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json(
    brains.map((b) => presentBrain(b, { itemCount: itemCounts.get(b._id.toString()) ?? 0 })),
  );
}

/** POST /brains { brainName } — a new, empty, private brain. */
export async function createBrain(req: Request, res: Response) {
  const brainName = parseName(req.body);
  // First, so a user's existing content ends up in their default brain and not in this one.
  await ensureDefaultBrain(req.userId!);
  if ((await BrainModel.countDocuments({ userId: req.userId })) >= MAX_BRAINS_PER_USER)
    throw new AppError(400, `You can have up to ${MAX_BRAINS_PER_USER} brains`);

  const brain = await BrainModel.create({
    userId: req.userId,
    brainName,
    visibility: "private",
    sharedWith: [],
    chatEnabled: false,
    isDefault: false,
  });
  res.status(201).json({ brain: presentBrain(brain, { itemCount: 0 }) });
}

/** PUT /brains/:id { brainName } */
export async function renameBrain(req: Request, res: Response) {
  const id = requireBrainId(req.params.id);
  const brainName = parseName(req.body);
  // Scoped by userId so nobody can rename another user's brain.
  const brain = await BrainModel.findOneAndUpdate(
    { _id: id, userId: req.userId },
    { $set: { brainName } },
    { new: true },
  );
  if (!brain) throw new AppError(404, "Brain not found");
  res.json({ brain: presentBrain(brain) });
}

/**
 * DELETE /brains/:id — removes the brain and everything in it. A user always keeps at least one
 * brain; deleting the default one hands that role to the oldest of the others.
 */
export async function deleteBrain(req: Request, res: Response) {
  const id = requireBrainId(req.params.id);
  const brain = await resolveOwnedBrain(req.userId!, id.toString());
  if ((await BrainModel.countDocuments({ userId: req.userId })) <= 1)
    throw new AppError(400, "You need at least one brain, so this one can't be deleted");

  await deleteBrainWithContent(brain._id);
  await BrainModel.deleteOne({ _id: brain._id, userId: req.userId });
  if (brain.isDefault) {
    await BrainModel.findOneAndUpdate(
      { userId: req.userId },
      { $set: { isDefault: true } },
      { sort: { _id: 1 } },
    );
  }
  res.json({ message: "Brain deleted" });
}

/** GET /brains/:id/share */
export async function getShareStatus(req: Request, res: Response) {
  res.json(await shareStatus(req.userId, requireBrainId(req.params.id)));
}

/** POST /brains/:id/share { visibility: "public" | "shared", sharedWith?, chatEnabled? } */
export async function shareBrain(req: Request, res: Response) {
  const id = requireBrainId(req.params.id);

  const visibility = req.body?.visibility;
  if (!SHAREABLE_VISIBILITIES.includes(visibility))
    throw new AppError(400, "Invalid visibility. To make a brain private, use DELETE.");

  let sharedWith: string[] = [];
  if (visibility === "shared") {
    const raw: unknown[] = Array.isArray(req.body.sharedWith) ? req.body.sharedWith : [];
    const ids = [...new Set(raw.map(String))].filter((other) => other !== req.userId);
    if (
      !ids.length ||
      ids.length > MAX_RECIPIENTS ||
      !ids.every((other) => /^[a-f\d]{24}$/i.test(other))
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

  const brain = await resolveOwnedBrain(req.userId!, id.toString());

  // Chat, comments and likes written while the brain was "shared" belong to the people it was shared
  // with then. Going back to "shared" (possibly with other people) starts a clean slate, so a new
  // recipient never reads what an earlier group said privately.
  if (visibility === "shared" && visibilityOf(brain) !== "shared")
    await purgeBrainActivity(brain._id, "shared");

  // The first time a brain is shared it gets its link; later changes keep the same hash.
  await BrainModel.updateOne(
    { _id: brain._id, userId: req.userId },
    {
      $set: {
        visibility,
        sharedWith,
        hash: brain.hash || crypto.randomBytes(5).toString("hex"),
        ...(chatEnabled === undefined ? {} : { chatEnabled }),
      },
    },
  );
  res.json(await shareStatus(req.userId, brain._id));
}

/** DELETE /brains/:id/share — makes the brain private again. Its link stops working for good. */
export async function unshareBrain(req: Request, res: Response) {
  const brain = await resolveOwnedBrain(req.userId!, requireBrainId(req.params.id).toString());
  await BrainModel.updateOne(
    { _id: brain._id, userId: req.userId },
    {
      $set: { visibility: "private", sharedWith: [], chatEnabled: false },
      $unset: { hash: "" },
    },
  );
  // Sharing again creates a new link, so what was said here would otherwise stay in the database for good.
  await purgeBrainActivity(brain._id);
  res.json(await shareStatus(req.userId, brain._id));
}
