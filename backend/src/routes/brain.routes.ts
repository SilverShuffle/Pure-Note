import { Router } from "express";
import * as ctrl from "../controllers/brain.controller";
import * as chat from "../controllers/brainChat.controller";
import * as engage from "../controllers/brainEngagement.controller";
import { auth } from "../middleware/auth";
import { chatLimiter, likeLimiter } from "../middleware/rateLimit";
import { asyncHandler as h } from "../utils/asyncHandler";

export const brainRouter = Router();

brainRouter.get("/public_OR_private", auth, h(ctrl.getShareStatus));
brainRouter.post("/share", auth, h(ctrl.shareBrain));
brainRouter.delete("/unshare", auth, h(ctrl.unshareBrain));
brainRouter.get("/shareable-users", auth, h(ctrl.listShareableUsers));
brainRouter.get("/public", h(ctrl.listPublicBrains));
// Chat: reading follows the brain's own access rules (public / shared); writing needs a login.
brainRouter.get("/:shareLink/chat", h(chat.listChat));
brainRouter.post("/:shareLink/chat", auth, chatLimiter, h(chat.postChat));
brainRouter.delete("/:shareLink/chat/:messageId", auth, h(chat.deleteChatMessage));
// Likes and comments on the items of a brain. Same access rules and the same on/off switch as the chat.
brainRouter.get("/:shareLink/engagement", h(engage.getEngagement));
brainRouter.put("/:shareLink/content/:contentId/like", auth, likeLimiter, h(engage.addLike));
brainRouter.delete("/:shareLink/content/:contentId/like", auth, likeLimiter, h(engage.removeLike));
brainRouter.get("/:shareLink/content/:contentId/comments", h(engage.listComments));
brainRouter.post(
  "/:shareLink/content/:contentId/comments",
  auth,
  chatLimiter,
  h(engage.postComment),
);
brainRouter.delete(
  "/:shareLink/content/:contentId/comments/:commentId",
  auth,
  h(engage.deleteComment),
);
// Keep dynamic routes last so they don't shadow the static ones above.
brainRouter.get("/:shareLink", h(ctrl.getSharedBrain));
