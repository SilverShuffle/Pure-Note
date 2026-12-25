export type BrainVisibility = "private" | "shared" | "public";

/** A user the owner can pick in the "Shared" option. The server never sends emails here. */
export interface ShareableUser {
  _id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
}

/** Response of GET/POST/DELETE /brains/:id/share: the sharing settings of one brain. */
export interface ShareStatus {
  /** The brain these settings belong to. */
  _id: string;
  type: BrainVisibility;
  hash: string;
  brainName: string;
  /** Only filled when type is "shared". */
  sharedWith: ShareableUser[];
  /** Whether viewers can chat in this brain. */
  chatEnabled?: boolean;
  isDefault?: boolean;
}

/** One row of GET /brain/shared-with-me. */
export interface SharedWithMeBrain {
  hash: string;
  brainName: string;
  owner: Omit<ShareableUser, "_id"> | null;
}

export const userLabel = (u: Pick<ShareableUser, "displayName" | "username">) =>
  u.displayName || u.username;
