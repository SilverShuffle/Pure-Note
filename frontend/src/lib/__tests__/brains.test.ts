import { afterEach, describe, expect, it, vi } from "vitest";
import type { ShareStatus } from "../brainSharing";
import {
  ACTIVE_BRAIN_KEY,
  type Brain,
  applyShareStatus,
  pickActiveBrain,
  readActiveBrainId,
  rememberActiveBrainId,
  withoutBrain,
} from "../brains";

const brain = (over: Partial<Brain> = {}): Brain => ({
  _id: "b1",
  brainName: "Main",
  type: "private",
  hash: "",
  chatEnabled: false,
  isDefault: false,
  itemCount: 0,
  ...over,
});

describe("pickActiveBrain", () => {
  const brains = [brain({ _id: "a", isDefault: true }), brain({ _id: "b" }), brain({ _id: "c" })];

  it("opens the remembered brain when it still exists", () => {
    expect(pickActiveBrain(brains, "c")?._id).toBe("c");
  });

  it("falls back to the default brain when the remembered one is gone or unknown", () => {
    expect(pickActiveBrain(brains, "deleted")?._id).toBe("a");
    expect(pickActiveBrain(brains, null)?._id).toBe("a");
    expect(pickActiveBrain(brains)?._id).toBe("a");
  });

  it("falls back to the first brain when none is marked default", () => {
    expect(pickActiveBrain([brain({ _id: "x" }), brain({ _id: "y" })])?._id).toBe("x");
  });

  it("returns nothing for a user without brains", () => {
    expect(pickActiveBrain([], "a")).toBeUndefined();
  });
});

describe("applyShareStatus", () => {
  const status: ShareStatus = {
    _id: "b",
    brainName: "Work",
    type: "shared",
    hash: "h1",
    sharedWith: [],
    chatEnabled: true,
  };

  it("updates only the brain the settings belong to", () => {
    const before = [brain({ _id: "a" }), brain({ _id: "b", itemCount: 3 })];
    const after = applyShareStatus(before, status);
    expect(after[0]).toEqual(before[0]);
    expect(after[1]).toMatchObject({
      type: "shared",
      hash: "h1",
      chatEnabled: true,
      brainName: "Work",
      itemCount: 3,
    });
  });

  it("treats a missing chat flag as off", () => {
    const [updated] = applyShareStatus([brain({ _id: "b" })], {
      ...status,
      chatEnabled: undefined,
    });
    expect(updated.chatEnabled).toBe(false);
  });
});

describe("withoutBrain", () => {
  it("drops the brain with that id", () => {
    expect(withoutBrain([brain({ _id: "a" }), brain({ _id: "b" })], "a").map((b) => b._id)).toEqual(
      ["b"],
    );
  });
});

describe("remembering the open brain", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("stores and reads the id", () => {
    rememberActiveBrainId("b2");
    expect(window.localStorage.getItem(ACTIVE_BRAIN_KEY)).toBe("b2");
    expect(readActiveBrainId()).toBe("b2");
  });

  it("copes with storage being blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readActiveBrainId()).toBeNull();
    expect(() => rememberActiveBrainId("x")).not.toThrow();
  });
});
