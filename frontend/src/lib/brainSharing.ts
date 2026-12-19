export type BrainVisibility = "private" | "shared" | "public";

/** A user the owner can pick in the "Shared" option. The server never sends emails here. */
export interface ShareableUser {
  _id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
}

/** Response of GET /brain/public_OR_private and POST /brain/share. */
export interface ShareStatus {
  type: BrainVisibility;
  hash: string;
  brainName: string;
  /** Only filled when type is "shared". */
  sharedWith: ShareableUser[];
  /** Whether viewers can chat in this brain. Missing on responses from older servers. */
  chatEnabled?: boolean;
}

/** One row of GET /brain/shared-with-me. */
export interface SharedWithMeBrain {
  hash: string;
  brainName: string;
  owner: Omit<ShareableUser, "_id"> | null;
}

export const PRIVATE_STATUS: ShareStatus = {
  type: "private",
  hash: "",
  brainName: "",
  sharedWith: [],
};

export const userLabel = (u: Pick<ShareableUser, "displayName" | "username">) =>
  u.displayName || u.username;
