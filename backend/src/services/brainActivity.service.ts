import type { Types } from "mongoose";
import { ChatMessageModel, ContentCommentModel, ContentLikeModel } from "../models";
import type { ChatAudience } from "../models/chatMessage.model";

/**
 * Removes the chat, comments and likes of a brain. Without `audience` everything goes (the brain was
 * unshared); with it only what was written for that audience goes.
 */
export async function purgeBrainActivity(brainId: Types.ObjectId, audience?: ChatAudience) {
  const filter = audience ? { brainId, audience } : { brainId };
  await Promise.all([
    ChatMessageModel.deleteMany(filter),
    ContentCommentModel.deleteMany(filter),
    ContentLikeModel.deleteMany(filter),
  ]);
}

/** Removes the comments and likes of one item (it was deleted). */
export async function purgeContentActivity(contentId: Types.ObjectId | string) {
  await Promise.all([
    ContentCommentModel.deleteMany({ contentId }),
    ContentLikeModel.deleteMany({ contentId }),
  ]);
}
