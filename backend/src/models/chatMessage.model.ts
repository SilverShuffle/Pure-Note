import mongoose, { model, Schema } from "mongoose";

export const CHAT_AUDIENCES = ["public", "shared"] as const;
export type ChatAudience = (typeof CHAT_AUDIENCES)[number];

export const MAX_CHAT_TEXT = 1000;

/**
 * One message in a brain's chat room. The room is the brain (`brainId`).
 *
 * `audience` records who could read the room when the message was posted. Readers only ever see
 * messages whose audience matches the brain's current visibility, so switching a brain from
 * "shared" to "public" never exposes what the invited people said privately (and vice versa).
 */
const chatMessageSchema = new Schema(
  {
    brainId: { type: mongoose.Types.ObjectId, ref: "Brain", required: true },
    audience: { type: String, enum: CHAT_AUDIENCES, required: true },
    userId: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true, maxlength: MAX_CHAT_TEXT },
    /** The message of the same room this one answers. */
    replyTo: { type: mongoose.Types.ObjectId, ref: "ChatMessage" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// "Latest messages of this room" and "messages after this id".
chatMessageSchema.index({ brainId: 1, audience: 1, _id: -1 });

export const ChatMessageModel = model("ChatMessage", chatMessageSchema);
