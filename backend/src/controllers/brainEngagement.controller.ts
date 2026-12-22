import { Request, Response } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { getUserIdFromToken } from "../middleware/auth";
import { ContentCommentModel, ContentLikeModel, ContentModel, UserModel } from "../models";
import { MAX_COMMENT_TEXT } from "../models/contentComment.model";
import { audienceOf, findViewableBrain } from "../services/brainAccess.service";
import { AppError } from "../utils/AppError";
import { readId } from "../utils/objectId";
import {
  AUTHOR_FIELDS,
  type Author,
  type AuthoredRow,
  presentAuthored,
} from "../utils/presentAuthored";

const DEFAULT_PAGE = 20;
const MAX_PAGE = 50;

const bodySchema = z.object({
  text: z
    .string({ error: "Write a comment" })
    .trim()
    .min(1, "Write a comment")
    .max(MAX_COMMENT_TEXT, `Comments can be up to ${MAX_COMMENT_TEXT} characters`),
  parentId: z.string({ error: "Invalid comment id" }).optional(),
});

type Room = Awaited<ReturnType<typeof findViewableBrain>>["brain"];
type Count = { _id: Types.ObjectId; n: number };

/** Likes and comments are part of the same switch as the chat (`chatEnabled`). */
function assertOn(brain: Room) {
  if (brain.chatEnabled !== true)
    throw new AppError(403, "Chat, likes and comments are turned off for this brain");
}

/** The item must be in this brain, so nobody can attach activity to content of another brain. */
async function requireItem(brain: Room, raw: unknown) {
  const id = readId(raw, "content id");
  if (!id) throw new AppError(400, "Invalid content id");
  if (!(await ContentModel.exists({ _id: id, brainId: brain._id })))
    throw new AppError(404, "Content not found");
  return id;
}

const isDuplicateKey = (e: unknown) => (e as { code?: number } | null)?.code === 11000;

/**
 * GET /brain/:shareLink/engagement
 * Like and comment counts for every item of the brain in one call (plus which items the viewer liked),
 * so a board of any size needs a single request. Items nobody touched are left out.
 */
export async function getEngagement(req: Request, res: Response) {
  const { brain, ownerId } = await findViewableBrain(req, req.params.shareLink);
  const viewerId = getUserIdFromToken(req.headers.authorization);
  const room = {
    enabled: brain.chatEnabled === true,
    canInteract: !!viewerId,
    viewerIsOwner: !!viewerId && viewerId === ownerId,
  };
  if (!room.enabled) {
    res.json({ ...room, items: {} });
    return;
  }

  const match = { brainId: brain._id, audience: audienceOf(brain) };
  const group = [{ $match: match }, { $group: { _id: "$contentId", n: { $sum: 1 } } }];
  const [likeCounts, commentCounts, mine] = await Promise.all([
    ContentLikeModel.aggregate<Count>(group),
    ContentCommentModel.aggregate<Count>(group),
    viewerId
      ? (ContentLikeModel.find({ ...match, userId: viewerId })
          .select("contentId")
          .lean() as unknown as Promise<{ contentId: Types.ObjectId }[]>)
      : Promise.resolve([]),
  ]);

  const items: Record<string, { likes: number; liked: boolean; comments: number }> = {};
  const slot = (id: Types.ObjectId) =>
    (items[id.toString()] ??= { likes: 0, liked: false, comments: 0 });
  for (const c of likeCounts) slot(c._id).likes = c.n;
  for (const c of commentCounts) slot(c._id).comments = c.n;
  for (const l of mine) slot(l.contentId).liked = true;

  res.json({ ...room, items });
}

/** PUT /brain/:shareLink/content/:contentId/like - safe to repeat: the item ends up liked once. */
export async function addLike(req: Request, res: Response) {
  const { brain } = await findViewableBrain(req, req.params.shareLink);
  assertOn(brain);
  const contentId = await requireItem(brain, req.params.contentId);
  const audience = audienceOf(brain);

  try {
    await ContentLikeModel.updateOne(
      { contentId, userId: req.userId, audience },
      { $setOnInsert: { brainId: brain._id } },
      { upsert: true },
    );
  } catch (e) {
    // Two taps at once can both try to insert; the unique index keeps one, which is what we want.
    if (!isDuplicateKey(e)) throw e;
  }
  res.json({ liked: true, likes: await ContentLikeModel.countDocuments({ contentId, audience }) });
}

/** DELETE /brain/:shareLink/content/:contentId/like - allowed even when likes were switched off. */
export async function removeLike(req: Request, res: Response) {
  const { brain } = await findViewableBrain(req, req.params.shareLink);
  const contentId = await requireItem(brain, req.params.contentId);
  const audience = audienceOf(brain);

  await ContentLikeModel.deleteOne({ contentId, userId: req.userId, audience });
  res.json({ liked: false, likes: await ContentLikeModel.countDocuments({ contentId, audience }) });
}

/**
 * GET /brain/:shareLink/content/:contentId/comments
 *   (no cursor)   the newest comments, newest first
 *   ?before=<id>  the page of comments older than <id>, newest first ("load more")
 */
export async function listComments(req: Request, res: Response) {
  const { brain, ownerId } = await findViewableBrain(req, req.params.shareLink);
  const viewerId = getUserIdFromToken(req.headers.authorization);
  const room = {
    enabled: brain.chatEnabled === true,
    canPost: !!viewerId,
    viewerIsOwner: !!viewerId && viewerId === ownerId,
  };
  if (!room.enabled) {
    res.json({ ...room, comments: [], hasMore: false });
    return;
  }

  const contentId = await requireItem(brain, req.params.contentId);
  const before = readId(req.query.before, "before");
  const limit = Math.min(
    Math.max(Math.trunc(Number(req.query.limit)) || DEFAULT_PAGE, 1),
    MAX_PAGE,
  );

  const filter: Record<string, unknown> = {
    brainId: brain._id,
    contentId,
    audience: audienceOf(brain),
  };
  // Pages count top-level comments only; `null` also matches rows saved before replies existed.
  filter.parentId = null;
  if (before) filter._id = { $lt: before };

  const rows = (await ContentCommentModel.find(filter)
    .sort({ _id: -1 })
    .limit(limit + 1)
    .populate("userId", AUTHOR_FIELDS)
    .lean()) as unknown as AuthoredRow[];

  const page = rows.slice(0, limit);
  const replies = page.length
    ? ((await ContentCommentModel.find({
        brainId: brain._id,
        contentId,
        audience: audienceOf(brain),
        parentId: { $in: page.map((r) => r._id) },
      })
        .sort({ _id: 1 })
        .populate("userId", AUTHOR_FIELDS)
        .lean()) as unknown as (AuthoredRow & { parentId: Types.ObjectId })[])
    : [];

  res.json({
    ...room,
    comments: page.map((r) => ({
      ...presentAuthored(r, ownerId, viewerId),
      replies: replies
        .filter((x) => x.parentId.toString() === r._id.toString())
        .map((x) => presentAuthored(x, ownerId, viewerId)),
    })),
    hasMore: rows.length > limit,
  });
}

/** POST /brain/:shareLink/content/:contentId/comments  { text, parentId? } - runs after `auth` and `chatLimiter`. */
export async function postComment(req: Request, res: Response) {
  const { brain, ownerId } = await findViewableBrain(req, req.params.shareLink);
  assertOn(brain);
  const contentId = await requireItem(brain, req.params.contentId);

  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success)
    throw new AppError(400, parsed.error.issues[0]?.message ?? "Invalid comment");

  // A reply to a reply joins the same thread.
  let parentId: Types.ObjectId | undefined;
  const replyTo = readId(parsed.data.parentId, "comment id");
  if (replyTo) {
    const parent = (await ContentCommentModel.findOne({
      _id: replyTo,
      brainId: brain._id,
      contentId,
      audience: audienceOf(brain),
    })
      .select("parentId")
      .lean()) as { _id: Types.ObjectId; parentId?: Types.ObjectId } | null;
    if (!parent) throw new AppError(404, "The comment you're replying to no longer exists");
    parentId = parent.parentId ?? parent._id;
  }

  const created = await ContentCommentModel.create({
    brainId: brain._id,
    contentId,
    audience: audienceOf(brain),
    userId: req.userId,
    text: parsed.data.text,
    ...(parentId ? { parentId } : {}),
  });
  const author = (await UserModel.findById(req.userId)
    .select(AUTHOR_FIELDS)
    .lean()) as Author | null;

  res
    .status(201)
    .json({
      ...presentAuthored(
        { _id: created._id, text: created.text, createdAt: created.createdAt, userId: author },
        ownerId,
        req.userId ?? null,
      ),
      ...(parentId ? { parentId: parentId.toString() } : {}),
    });
}

/** DELETE /brain/:shareLink/content/:contentId/comments/:commentId - authors delete their own, the brain owner any. Replies go with their comment. */
export async function deleteComment(req: Request, res: Response) {
  const { brain, ownerId } = await findViewableBrain(req, req.params.shareLink);
  const contentId = readId(req.params.contentId, "content id");
  const id = readId(req.params.commentId, "comment id");
  if (!contentId || !id) throw new AppError(400, "Invalid id");

  const isOwner = req.userId === ownerId;
  // One atomic query: a non-owner can only match their own comment, so no existence leak.
  const { deletedCount } = await ContentCommentModel.deleteOne({
    _id: id,
    brainId: brain._id,
    contentId,
    ...(isOwner ? {} : { userId: req.userId }),
  });
  if (!deletedCount) throw new AppError(404, "Comment not found");
  await ContentCommentModel.deleteMany({ parentId: id, brainId: brain._id });
  res.json({ message: "Comment deleted" });
}
