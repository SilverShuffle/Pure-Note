import mongoose, { model, Schema } from "mongoose";
import { CHAT_AUDIENCES } from "./chatMessage.model";

/**
 * One person's like on one item of a brain. The brain is the link (`brainId`).
 *
 * `audience` works like it does for chat messages: it records who could see the brain when the like
 * was given, and readers only count likes whose audience matches the brain's current visibility.
 */
const contentLikeSchema = new Schema(
  {
    brainId: { type: mongoose.Types.ObjectId, ref: "Links", required: true },
    contentId: { type: mongoose.Types.ObjectId, ref: "Content", required: true },
    audience: { type: String, enum: CHAT_AUDIENCES, required: true },
    userId: { type: mongoose.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// One like per person per item (and audience): makes "like" safe to repeat.
contentLikeSchema.index({ contentId: 1, audience: 1, userId: 1 }, { unique: true });
// "Counts for the whole brain" and "what did I like here".
contentLikeSchema.index({ brainId: 1, audience: 1, userId: 1 });

export const ContentLikeModel = model("ContentLike", contentLikeSchema);
