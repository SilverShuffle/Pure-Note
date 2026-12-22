import mongoose, { model, Schema } from "mongoose";
import { CHAT_AUDIENCES } from "./chatMessage.model";

export const MAX_COMMENT_TEXT = 500;

/**
 * A comment on one item of a brain. `audience` works like it does for chat messages: readers only
 * see comments written for the brain's current visibility.
 */
const contentCommentSchema = new Schema(
  {
    brainId: { type: mongoose.Types.ObjectId, ref: "Brain", required: true },
    contentId: { type: mongoose.Types.ObjectId, ref: "Content", required: true },
    audience: { type: String, enum: CHAT_AUDIENCES, required: true },
    userId: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    // Set on replies only. Threads are one level deep, so this is always a top-level comment.
    parentId: { type: mongoose.Types.ObjectId, ref: "ContentComment" },
    text: { type: String, required: true, maxlength: MAX_COMMENT_TEXT },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// "Latest comments of this item".
contentCommentSchema.index({ contentId: 1, audience: 1, _id: -1 });
// "Comment counts for the whole brain".
contentCommentSchema.index({ brainId: 1, audience: 1 });

// "Replies of these comments".
contentCommentSchema.index({ parentId: 1, _id: 1 });

export const ContentCommentModel = model("ContentComment", contentCommentSchema);
