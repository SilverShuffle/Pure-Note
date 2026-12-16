import { describe, expect, it } from "vitest";
import { PRIVATE_STATUS, userLabel } from "../brainSharing";

describe("userLabel", () => {
  it("prefers the display name", () => {
    expect(userLabel({ displayName: "Sam Lee", username: "sam" })).toBe("Sam Lee");
  });

  it("falls back to the username when the display name is missing or empty", () => {
    expect(userLabel({ displayName: null, username: "sam" })).toBe("sam");
    expect(userLabel({ displayName: "", username: "sam" })).toBe("sam");
  });
});

describe("PRIVATE_STATUS", () => {
  it("is the empty 'nothing shared' state", () => {
    expect(PRIVATE_STATUS).toEqual({ type: "private", hash: "", brainName: "", sharedWith: [] });
  });
});
