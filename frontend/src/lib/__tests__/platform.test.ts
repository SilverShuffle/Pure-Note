import { describe, expect, it } from "vitest";
import { detectContentType } from "../platform";

describe("detectContentType (frontend copy of the backend rules)", () => {
  it.each([
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "Youtube"],
    ["https://youtu.be/dQw4w9WgXcQ", "Youtube"],
    ["https://music.youtube.com/watch?v=abc", "Music"],
    ["https://open.spotify.com/track/1", "Music"],
    ["https://x.com/a/status/1", "Twitter"],
    ["https://twitter.com/a/status/1", "Twitter"],
    ["https://www.instagram.com/reel/ABC/", "Instagram"],
    ["https://www.linkedin.com/posts/x", "LinkedIn"],
  ])("%s -> %s", (url, type) => {
    expect(detectContentType(url)).toBe(type);
  });

  it.each([
    "https://notyoutube.com/watch?v=1",
    "https://youtube.com.evil.com/x",
    "javascript:alert(1)",
    "ftp://youtube.com/x",
    "youtube.com/watch?v=1",
    "",
  ])("rejects %s", (url) => {
    expect(detectContentType(url)).toBeNull();
  });
});
