import type { BrainVisibility, ShareStatus } from "./brainSharing";

/** One row of GET /brains: a brain of the signed-in user. */
export interface Brain {
  _id: string;
  brainName: string;
  type: BrainVisibility;
  /** Empty while the brain is private. */
  hash: string;
  chatEnabled: boolean;
  isDefault: boolean;
  itemCount: number;
}

/** Must match MAX_BRAINS_PER_USER on the server. */
export const MAX_BRAINS = 20;

/** Where the dashboard remembers which brain was open. */
export const ACTIVE_BRAIN_KEY = "pure-note:active-brain";

/**
 * The brain to open: the remembered one if it still exists, otherwise the default brain, otherwise
 * the first. `undefined` only when the user has no brains at all.
 */
export function pickActiveBrain(brains: Brain[], rememberedId?: string | null): Brain | undefined {
  return brains.find((b) => b._id === rememberedId) ?? brains.find((b) => b.isDefault) ?? brains[0];
}

/** Folds new sharing settings (after the Share dialog saved) into the brain list. */
export function applyShareStatus(brains: Brain[], status: ShareStatus): Brain[] {
  return brains.map((b) =>
    b._id === status._id
      ? {
          ...b,
          brainName: status.brainName,
          type: status.type,
          hash: status.hash,
          chatEnabled: !!status.chatEnabled,
        }
      : b,
  );
}

/** The list without one brain (after it was deleted). */
export const withoutBrain = (brains: Brain[], id: string) => brains.filter((b) => b._id !== id);

export const VISIBILITY_LABEL: Record<BrainVisibility, string> = {
  private: "Private",
  shared: "Shared",
  public: "Public",
};

/** Reads the remembered brain id. Storage can be blocked (private mode), and then nothing is remembered. */
export function readActiveBrainId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_BRAIN_KEY);
  } catch {
    return null;
  }
}

export function rememberActiveBrainId(id: string) {
  try {
    window.localStorage.setItem(ACTIVE_BRAIN_KEY, id);
  } catch {
    /* nothing to do: the default brain opens next time */
  }
}
