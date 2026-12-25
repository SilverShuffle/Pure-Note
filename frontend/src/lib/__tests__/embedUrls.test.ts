import { describe, expect, it } from "vitest";
import {
  hostname,
  instagramPermalink,
  isHttpUrl,
  tweetHandle,
  tweetId,
  youtubeInfo,
} from "../embedUrls";

describe("youtubeInfo", () => {
  const id = "dQw4w9WgXcQ";

  it.each([
    [`https://www.youtube.com/watch?v=${id}`, false],
    [`https://youtu.be/${id}?t=42`, false],
    [`https://m.youtube.com/watch?v=${id}&feature=share`, false],
    [`https://music.youtube.com/watch?v=${id}`, false],
    [`https://www.youtube.com/embed/${id}`, false],
    [`https://www.youtube.com/live/${id}`, false],
    [`https://www.youtube.com/shorts/${id}`, true],
  ])("extracts the id from %s", (url, isShort) => {
    expect(youtubeInfo(url)).toEqual({ id, isShort });
  });

  it.each([
    "https://www.youtube.com/watch?v=tooShort",
    "https://www.youtube.com/watch",
    "https://www.youtube.com/@somechannel",
    "https://vimeo.com/123456789",
    "https://notyoutube.com/watch?v=dQw4w9WgXcQ",
    "not a url",
    "",
  ])("returns null for %s", (url) => {
    expect(youtubeInfo(url)).toBeNull();
  });
});

describe("tweetId / tweetHandle", () => {
  it.each([
    "https://x.com/jack/status/20",
    "https://twitter.com/jack/status/20",
    "https://mobile.twitter.com/jack/status/20",
    "https://www.x.com/jack/statuses/20",
  ])("reads %s", (url) => {
    expect(tweetId(url)).toBe("20");
  });

  it("reads the handle", () => {
    expect(tweetHandle("https://x.com/jack/status/20")).toBe("jack");
  });

  it.each([
    "https://x.com/jack",
    "https://x.com/jack/likes",
    "https://example.com/jack/status/20",
    "garbage",
  ])("ignores %s", (url) => {
    expect(tweetId(url)).toBeNull();
    expect(tweetHandle(url)).toBeNull();
  });

  it("rejects handles longer than X allows (15 chars)", () => {
    expect(tweetHandle("https://x.com/abcdefghijklmnop/status/20")).toBeNull();
  });
});

describe("instagramPermalink", () => {
  it.each([
    ["https://www.instagram.com/p/ABC123/", "https://www.instagram.com/p/ABC123/"],
    ["https://instagram.com/reel/ABC123/?igsh=xyz", "https://www.instagram.com/reel/ABC123/"],
    ["https://www.instagram.com/reels/ABC123/", "https://www.instagram.com/reel/ABC123/"],
    ["https://www.instagram.com/tv/ABC123", "https://www.instagram.com/tv/ABC123/"],
    ["https://www.instagram.com/some.user/p/ABC123/", "https://www.instagram.com/p/ABC123/"],
  ])("canonicalises %s", (input, want) => {
    expect(instagramPermalink(input)).toBe(want);
  });

  it.each(["https://www.instagram.com/some.user/", "https://example.com/p/ABC123/", "nope"])(
    "ignores %s",
    (url) => {
      expect(instagramPermalink(url)).toBeNull();
    },
  );
});

describe("isHttpUrl / hostname", () => {
  it("only accepts http(s) strings", () => {
    expect(isHttpUrl("https://a.com")).toBe(true);
    expect(isHttpUrl("HTTP://a.com")).toBe(true);
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("")).toBe(false);
    expect(isHttpUrl(undefined)).toBe(false);
  });

  it("strips www and survives garbage", () => {
    expect(hostname("https://www.example.com/a/b")).toBe("example.com");
    expect(hostname("not a url")).toBe("not a url");
  });
});
