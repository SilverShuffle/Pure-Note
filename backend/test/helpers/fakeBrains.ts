import { mock } from "node:test";
import { Types } from "mongoose";
import { BrainModel } from "../../src/models";
import { newId, query } from "./http";

export interface FakeBrain {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  brainName: string;
  hash?: string;
  visibility?: string;
  sharedWith: Types.ObjectId[];
  chatEnabled: boolean;
  isDefault: boolean;
}

/** A brain row as the database would return it. Pass only what the test cares about. */
export const brainDoc = (over: Partial<FakeBrain> & { userId: Types.ObjectId }): FakeBrain => ({
  _id: newId(),
  brainName: "My Brain",
  sharedWith: [],
  chatEnabled: false,
  isDefault: false,
  ...over,
});

const same = (a: unknown, b: unknown) => String(a) === String(b);

/**
 * Makes `BrainModel.findOne` answer from a list of brains, the way Mongo would for the filters the
 * API uses: by share `hash`, by `_id` + `userId`, or `{ userId, isDefault: true }`. Anything else is
 * a plain match on the given fields. Call `mock.restoreAll()` (afterEach) to undo it.
 */
export function stubBrains(brains: FakeBrain[]) {
  return mock.method(BrainModel, "findOne", ((filter: Record<string, unknown>) =>
    query(
      brains.find((b) =>
        Object.entries(filter).every(([key, want]) => same((b as never)[key], want)),
      ) ?? null,
    )) as never);
}
