import { Request, Response } from "express";
import { z } from "zod";
import { getUserIdFromToken } from "../middleware/auth";
import { ChatMessageModel, UserModel } from "../models";
import { MAX_CHAT_TEXT } from "../models/chatMessage.model";
import { audienceOf, findViewableBrain } from "../services/brainAccess.service";
import { AppError } from "../utils/AppError";
import { readId } from "../utils/objectId";
import {
  AUTHOR_FIELDS,
  type Author,
  type AuthoredRow,
  presentAuthored,
} from "../utils/presentAuthored";

const DEFAULT_PAGE = 50;
const MAX_PAGE = 100;

const bodySchema = z.object({
  text: z
    .string({ error: "Write a message" })
    .trim()
    .min(1, "Write a message")
    .max(MAX_CHAT_TEXT, `Messages can be up to ${MAX_CHAT_TEXT} characters`),
  replyTo: z.string({ error: "Invalid reply" }).optional(),
});

const POPULATE = [
  { path: "userId", select: AUTHOR_FIELDS },
  { path: "replyTo", select: "text userId", populate: { path: "userId", select: AUTHOR_FIELDS } },
];

type Room = Awaited<ReturnType<typeof findViewableBrain>>["brain"];

function assertChatOn(brain: Room) {
  if (brain.chatEnabled !== true) throw new AppError(403, "Chat is turned off for this brain");
}

/**
 * GET /brain/:shareLink/chat
 *   (no cursor)   the latest messages, oldest first
 *   ?after=<id>   messages newer than <id>, oldest first (used for polling)
 *   ?before=<id>  the page of messages older than <id>, oldest first ("load earlier")
 *
 * Anyone who may view the brain may read the chat. Only logged-in viewers may post.
 */
export async function listChat(req: Request, res: Response) {
  const { brain, ownerId } = await findViewableBrain(req, req.params.shareLink);
  const viewerId = getUserIdFromToken(req.headers.authorization);
  const room = {
    enabled: brain.chatEnabled === true,
    canPost: !!viewerId,
    viewerIsOwner: !!viewerId && viewerId === ownerId,
  };
  if (!room.enabled) {
    res.json({ ...room, messages: [], hasMore: false });
    return;
  }

  const after = readId(req.query.after, "after");
  const before = readId(req.query.before, "before");
  const limit = Math.min(
    Math.max(Math.trunc(Number(req.query.limit)) || DEFAULT_PAGE, 1),
    MAX_PAGE,
  );

  const filter: Record<string, unknown> = { brainId: brain._id, audience: audienceOf(brain) };
  if (after) filter._id = { $gt: after };
  else if (before) filter._id = { $lt: before };

  // Newest-first for "latest" and "earlier" pages so `limit` keeps the end we want; oldest-first for polling.
  const rows = (await ChatMessageModel.find(filter)
    .sort({ _id: after ? 1 : -1 })
    .limit(limit + 1)
    .populate(POPULATE)
    .lean()) as unknown as AuthoredRow[];

  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  if (!after) page.reverse();
  res.json({ ...room, messages: page.map((r) => presentAuthored(r, ownerId, viewerId)), hasMore });
}

/** POST /brain/:shareLink/chat  { text, replyTo? } - runs after `auth` and `chatLimiter`. */
export async function postChat(req: Request, res: Response) {
  const { brain, ownerId } = await findViewableBrain(req, req.params.shareLink);
  assertChatOn(brain);

  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success)
    throw new AppError(400, parsed.error.issues[0]?.message ?? "Invalid message");

  // Only a message of this same room can be quoted, so a reply never leaks another audience's text.
  const replyId = readId(parsed.data.replyTo, "reply id");
  let quoted: AuthoredRow["replyTo"];
  if (replyId) {
    quoted = (await ChatMessageModel.findOne({
      _id: replyId,
      brainId: brain._id,
      audience: audienceOf(brain),
    })
      .populate("userId", AUTHOR_FIELDS)
      .lean()) as unknown as AuthoredRow["replyTo"];
    if (!quoted) throw new AppError(404, "The message you're replying to was deleted");
  }

  const created = await ChatMessageModel.create({
    brainId: brain._id,
    audience: audienceOf(brain),
    ...(replyId ? { replyTo: replyId } : {}),
    userId: req.userId,
    text: parsed.data.text,
  });
  const author = (await UserModel.findById(req.userId)
    .select(AUTHOR_FIELDS)
    .lean()) as Author | null;

  res.status(201).json(
    presentAuthored(
      {
        _id: created._id,
        text: created.text,
        createdAt: created.createdAt,
        userId: author,
        replyTo: quoted,
      },
      ownerId,
      req.userId ?? null,
    ),
  );
}

/** DELETE /brain/:shareLink/chat/:messageId - authors delete their own messages, the brain owner any. */
export async function deleteChatMessage(req: Request, res: Response) {
  const { brain, ownerId } = await findViewableBrain(req, req.params.shareLink);
  const id = readId(req.params.messageId, "message id");
  if (!id) throw new AppError(400, "Invalid message id");

  const isOwner = req.userId === ownerId;
  // One atomic query: a non-owner can only match their own message, so no existence leak.
  const { deletedCount } = await ChatMessageModel.deleteOne({
    _id: id,
    brainId: brain._id,
    ...(isOwner ? {} : { userId: req.userId }),
  });
  if (!deletedCount) throw new AppError(404, "Message not found");
  res.json({ message: "Message deleted" });
}
