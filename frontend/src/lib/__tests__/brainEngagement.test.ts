import { describe, expect, it } from "vitest";
import type { Comment } from "../brainEngagement";
import {
  engagementOf,
  formatCount,
  mergeCommentsNewestFirst,
  NO_ENGAGEMENT,
  withCommentDelta,
  withLike,
} from "../brainEngagement";

const comment = (id: string): Comment => ({
  _id: id,
  text: `text ${id}`,
  createdAt: "2026-12-01T10:00:00.000Z",
  user: { _id: "u1", username: "sam", displayName: null, avatarUrl: null },
  fromOwner: false,
  mine: false,
});

describe("engagementOf", () => {
  it("falls back to zeros for items nobody touched", () => {
    expect(engagementOf({}, "a")).toBe(NO_ENGAGEMENT);
    expect(engagementOf({ a: { likes: 2, liked: true, comments: 1 } }, "a").likes).toBe(2);
  });
});

describe("withLike", () => {
  it("adds one when liking and removes one when un-liking", () => {
    const start = { likes: 3, liked: false, comments: 2 };
    expect(withLike(start, true)).toEqual({ likes: 4, liked: true, comments: 2 });
    expect(withLike({ likes: 4, liked: true, comments: 2 }, false)).toEqual({
      likes: 3,
      liked: false,
      comments: 2,
    });
  });

  it("is a no-op when the state already matches, so repeats never double count", () => {
    const liked = { likes: 4, liked: true, comments: 0 };
    expect(withLike(liked, true)).toBe(liked);
  });

  it("never goes below zero", () => {
    expect(withLike({ likes: 0, liked: true, comments: 0 }, false).likes).toBe(0);
  });
});

describe("withCommentDelta", () => {
  it("adds and removes, never below zero", () => {
    const e = { likes: 1, liked: false, comments: 1 };
    expect(withCommentDelta(e, 1).comments).toBe(2);
    expect(withCommentDelta(e, -1).comments).toBe(0);
    expect(withCommentDelta(e, -5).comments).toBe(0);
  });
});

describe("formatCount", () => {
  it("keeps small numbers and shortens big ones", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(999)).toBe("999");
    expect(formatCount(1000)).toBe("1k");
    expect(formatCount(1234)).toBe("1.2k");
    expect(formatCount(15_400)).toBe("15k");
    expect(formatCount(2_300_000)).toBe("2.3M");
  });
});

describe("mergeCommentsNewestFirst", () => {
  it("orders by id, newest first, whatever order the lists arrive in", () => {
    const merged = mergeCommentsNewestFirst([comment("0001"), comment("0002")], [comment("0003")]);
    expect(merged.map((c) => c._id)).toEqual(["0003", "0002", "0001"]);
  });

  it("drops duplicates, e.g. a posted comment that also shows up in a reloaded page", () => {
    const merged = mergeCommentsNewestFirst(
      [comment("0003"), comment("0002")],
      [comment("0002"), comment("0001")],
    );
    expect(merged.map((c) => c._id)).toEqual(["0003", "0002", "0001"]);
  });

  it("handles empty lists", () => {
    expect(mergeCommentsNewestFirst([], [])).toEqual([]);
  });
});
