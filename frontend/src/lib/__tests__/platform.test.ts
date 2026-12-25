import { describe, expect, it } from "vitest";
import { detectContentType, resolveLinkType, withProtocol } from "../platform";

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

describe("withProtocol", () => {
  it("adds https:// only when there is no scheme", () => {
    expect(withProtocol("example.com/a")).toBe("https://example.com/a");
    expect(withProtocol("  youtu.be/x  ")).toBe("https://youtu.be/x");
    expect(withProtocol("//example.com/a")).toBe("https://example.com/a");
    expect(withProtocol("localhost:3000/x")).toBe("https://localhost:3000/x");
    expect(withProtocol("http://a.com")).toBe("http://a.com");
    expect(withProtocol("javascript:alert(1)")).toBe("javascript:alert(1)");
    expect(withProtocol("")).toBe("");
  });
});

describe("resolveLinkType", () => {
  it("returns the platform, Link for any other web address", () => {
    expect(resolveLinkType("https://youtu.be/x")).toBe("Youtube");
    expect(resolveLinkType("https://example.com/article")).toBe("Link");
    expect(resolveLinkType("https://youtube.com.evil.com/x")).toBe("Link");
  });

  it.each(["javascript:alert(1)", "ftp://a.com", "https://hello", "https://not a url", ""])(
    "returns null for %s",
    (url) => {
      expect(resolveLinkType(url)).toBeNull();
    },
  );
});
