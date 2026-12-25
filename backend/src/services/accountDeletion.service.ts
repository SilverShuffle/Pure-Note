import {
  AuthTicketModel,
  BrainModel,
  ChatMessageModel,
  CollectionModel,
  ContentChunkModel,
  ContentCommentModel,
  ContentLikeModel,
  ContentModel,
  EmailVerificationModel,
  IdentityModel,
  PasskeyModel,
  UserModel,
} from "../models";
import { deleteBrainWithContent } from "./brain.service";

/**
 * Permanently deletes a user and everything that belongs to them:
 *  - their brains with all content, search chunks, collections, chat, likes and comments inside
 *  - what they wrote or liked in other people's brains
 *  - their place in other people's "shared with" lists
 *  - every way to sign in (linked Google / GitHub accounts, passkeys) and pending login tickets
 *
 * The user row goes last. If something fails half way the account still exists, the person can
 * try again, and every step is safe to repeat.
 */
export async function deleteAccountData(userId: string, email: string): Promise<void> {
  const brains = await BrainModel.find({ userId }).select("_id").lean();
  await Promise.all(brains.map((b) => deleteBrainWithContent(b._id)));
  await BrainModel.deleteMany({ userId });

  // Other people's replies under this user's comments go first, or they would be left orphaned.
  const commentIds = await ContentCommentModel.distinct("_id", { userId });
  await ContentCommentModel.deleteMany({ parentId: { $in: commentIds } });

  await Promise.all([
    // Rows that never got a brain (saved before brains existed) are still theirs.
    ContentModel.deleteMany({ userId }),
    ContentChunkModel.deleteMany({ userId }),
    CollectionModel.deleteMany({ userId }),
    // Activity in other people's brains.
    ChatMessageModel.deleteMany({ userId }),
    ContentCommentModel.deleteMany({ userId }),
    ContentLikeModel.deleteMany({ userId }),
    BrainModel.updateMany({ sharedWith: userId }, { $pull: { sharedWith: userId } }),
    // Sign-in methods and short-lived secrets.
    IdentityModel.deleteMany({ userId }),
    PasskeyModel.deleteMany({ userId }),
    AuthTicketModel.deleteMany({
      $or: [
        { kind: "webauthn-register", key: userId },
        { kind: { $in: ["login-code", "link"] }, value: userId },
      ],
    }),
    EmailVerificationModel.deleteMany({ email }),
  ]);

  await UserModel.deleteOne({ _id: userId });
}
