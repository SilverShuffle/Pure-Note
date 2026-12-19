import { describe, expect, it } from "vitest";
import {
  type ChatMessage,
  mergeMessages,
  messageTime,
  reconcileLatest,
  startsGroup,
} from "../brainChat";

const msg = (id: string, over: Partial<ChatMessage> = {}): ChatMessage => ({
  _id: id,
  text: `text ${id}`,
  createdAt: "2026-12-01T10:00:00.000Z",
  user: { _id: "u1", username: "sam", displayName: null, avatarUrl: null },
  fromOwner: false,
  mine: false,
  ...over,
});

describe("mergeMessages", () => {
  it("keeps chronological (id) order whatever order the lists arrive in", () => {
    const merged = mergeMessages([msg("0003"), msg("0004")], [msg("0001"), msg("0002")]);
    expect(merged.map((m) => m._id)).toEqual(["0001", "0002", "0003", "0004"]);
  });

  it("drops duplicates, e.g. a sent message that also shows up in the next poll", () => {
    const merged = mergeMessages([msg("0001"), msg("0002")], [msg("0002"), msg("0003")]);
    expect(merged.map((m) => m._id)).toEqual(["0001", "0002", "0003"]);
  });

  it("handles empty lists", () => {
    expect(mergeMessages([], [])).toEqual([]);
  });
});

describe("startsGroup", () => {
  it("starts a group for the first message and for a different author", () => {
    expect(startsGroup(undefined, msg("1"))).toBe(true);
    const other = msg("2", {
      user: { _id: "u2", username: "kim", displayName: null, avatarUrl: null },
    });
    expect(startsGroup(msg("1"), other)).toBe(true);
  });

  it("keeps quick messages from the same author together, and splits after a pause", () => {
    const a = msg("1", { createdAt: "2026-12-01T10:00:00.000Z" });
    expect(startsGroup(a, msg("2", { createdAt: "2026-12-01T10:02:00.000Z" }))).toBe(false);
    expect(startsGroup(a, msg("3", { createdAt: "2026-12-01T10:06:00.000Z" }))).toBe(true);
  });

  it("treats messages from deleted accounts as one author", () => {
    expect(startsGroup(msg("1", { user: null }), msg("2", { user: null }))).toBe(false);
  });
});

describe("messageTime", () => {
  it("shows just the time for today and the date for earlier days", () => {
    const now = new Date(2026, 11, 16, 12, 0);
    const today = new Date(2026, 11, 16, 15, 42).toISOString();
    const earlier = new Date(2026, 11, 1, 15, 42).toISOString();
    expect(messageTime(today, now)).not.toMatch(/Dec/);
    expect(messageTime(earlier, now)).toMatch(/Dec/);
  });

  it("returns an empty string for an invalid date instead of 'Invalid Date'", () => {
    expect(messageTime("nope")).toBe("");
  });
});

describe("reconcileLatest", () => {
  const ids = (list: ChatMessage[]) => list.map((m) => m._id);
  const make = (...n: string[]) => n.map((id) => msg(id));

  it("drops messages that someone else deleted when the page holds the whole room", () => {
    const out = reconcileLatest(make("0001", "0002", "0003"), make("0001", "0003"), false);
    expect(ids(out.messages)).toEqual(["0001", "0003"]);
    expect(out.replaced).toBe(true);
  });

  it("adds messages that arrived since the last poll", () => {
    const out = reconcileLatest(make("0001", "0002"), make("0001", "0002", "0003"), false);
    expect(ids(out.messages)).toEqual(["0001", "0002", "0003"]);
  });

  it("empties the list when every message is gone (or chat was switched off)", () => {
    expect(reconcileLatest(make("0001", "0002"), [], false).messages).toEqual([]);
  });

  it("only judges the messages inside the page and keeps older ones the reader loaded", () => {
    const local = make("0001", "0002", "0003", "0004", "0005");
    // The page is the newest two (0005, 0006) and there is more behind it. Everything before the page
    // is outside what this poll can judge, so it stays.
    const out = reconcileLatest(local, make("0005", "0006"), true);
    expect(ids(out.messages)).toEqual(["0001", "0002", "0003", "0004", "0005", "0006"]);
    expect(out.replaced).toBe(false);
  });

  it("removes a deleted message that sits inside the page", () => {
    const local = make("0001", "0002", "0003", "0004");
    const out = reconcileLatest(local, make("0002", "0004"), true);
    expect(ids(out.messages)).toEqual(["0001", "0002", "0004"]);
  });

  it("replaces the list when the reader fell more than a page behind", () => {
    const out = reconcileLatest(make("0001", "0002"), make("0010", "0011"), true);
    expect(ids(out.messages)).toEqual(["0010", "0011"]);
    expect(out.replaced).toBe(true);
  });

  it("starts from the page when nothing is loaded yet", () => {
    expect(ids(reconcileLatest([], make("0005", "0006"), true).messages)).toEqual(["0005", "0006"]);
  });

  it("keeps the freshest data for messages that are still there", () => {
    const fresh = msg("0002", { mine: true });
    const out = reconcileLatest(make("0001", "0002"), [fresh], false);
    expect(out.messages[0]).toBe(fresh);
  });
});
