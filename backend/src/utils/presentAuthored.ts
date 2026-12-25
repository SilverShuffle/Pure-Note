import { Types } from "mongoose";

/** Fields to populate when a row shows who wrote it. */
export const AUTHOR_FIELDS = "username displayName avatarUrl";

export interface Author {
  _id: Types.ObjectId;
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
}

/** A chat message or a comment with its author populated. */
export interface AuthoredRow {
  _id: Types.ObjectId;
  text: string;
  createdAt: Date;
  /** Populated author; null when the account no longer exists. */
  userId: Author | null;
  /** Populated quoted message: absent when not a reply, null when the original was deleted. */
  replyTo?: { _id: Types.ObjectId; text: string; userId: Author | null } | null;
}

/** The shape the client gets for a chat message or a comment. */
export function presentAuthored(row: AuthoredRow, ownerId: string, viewerId: string | null) {
  const author = row.userId;
  const authorId = author?._id.toString() ?? null;
  return {
    _id: row._id.toString(),
    text: row.text,
    createdAt: row.createdAt,
    user: author
      ? {
          _id: authorId,
          username: author.username,
          displayName: author.displayName ?? null,
          avatarUrl: author.avatarUrl ?? null,
        }
      : null,
    fromOwner: authorId === ownerId,
    mine: !!viewerId && authorId === viewerId,
    ...(row.replyTo === undefined
      ? {}
      : {
          replyTo: row.replyTo && {
            _id: row.replyTo._id.toString(),
            text: row.replyTo.text,
            username: row.replyTo.userId?.username ?? null,
            displayName: row.replyTo.userId?.displayName ?? null,
          },
        }),
  };
}
