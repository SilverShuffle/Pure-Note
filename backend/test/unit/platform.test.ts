import "../helpers/env";
import assert from "node:assert/strict";
import { test } from "node:test";
import { detectContentType, resolveLinkType, withProtocol } from "../../src/utils/platform";

test("recognises each supported platform and its common URL forms", () => {
  const cases: [string, string][] = [
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "Youtube"],
    ["https://youtu.be/dQw4w9WgXcQ", "Youtube"],
    ["https://m.youtube.com/shorts/abcdefghijk", "Youtube"],
    ["https://music.youtube.com/watch?v=abc", "Music"],
    ["https://open.spotify.com/track/1", "Music"],
    ["https://x.com/user/status/1", "Twitter"],
    ["https://mobile.twitter.com/user/status/1", "Twitter"],
    ["https://www.instagram.com/reel/ABC/", "Instagram"],
    ["https://instagr.am/p/ABC/", "Instagram"],
    ["https://www.linkedin.com/posts/x", "LinkedIn"],
    ["https://www.threads.net/@a/post/1", "Threads"],
    ["https://story.snapchat.com/s/abc", "Snapchat"],
  ];
  for (const [url, want] of cases) assert.equal(detectContentType(url), want, url);
});

test("rejects look-alike hosts (suffix and subdomain tricks)", () => {
  for (const url of [
    "https://notyoutube.com/watch?v=1",
    "https://youtube.com.evil.com/watch?v=1",
    "https://evil.com/youtube.com",
    "https://evil.com/?u=https://x.com/a/status/1",
    "https://x.com.attacker.io/a/status/1",
  ]) {
    assert.equal(detectContentType(url), null, url);
  }
});

test("rejects non-http schemes and garbage", () => {
  for (const url of [
    "javascript:alert(1)",
    "ftp://youtube.com/x",
    "file:///etc/passwd",
    "youtube.com/watch?v=1",
    "",
    "not a url",
  ]) {
    assert.equal(detectContentType(url), null, url);
  }
});

test("withProtocol adds https:// only when there is no scheme", () => {
  assert.equal(withProtocol("example.com/a"), "https://example.com/a");
  assert.equal(withProtocol("  youtu.be/x  "), "https://youtu.be/x");
  assert.equal(withProtocol("//example.com/a"), "https://example.com/a");
  assert.equal(withProtocol("localhost:3000/x"), "https://localhost:3000/x");
  assert.equal(withProtocol("http://a.com"), "http://a.com");
  assert.equal(withProtocol("javascript:alert(1)"), "javascript:alert(1)");
  assert.equal(withProtocol(""), "");
});

test("resolveLinkType: platform, Link for any other web address, or null", () => {
  assert.equal(resolveLinkType("https://youtu.be/x"), "Youtube");
  assert.equal(resolveLinkType("https://example.com/article"), "Link");
  assert.equal(resolveLinkType("https://youtube.com.evil.com/x"), "Link"); // look-alike: plain link, no embed
  for (const bad of [
    "javascript:alert(1)",
    "ftp://a.com",
    "https://hello",
    "https://not a url",
    "",
  ])
    assert.equal(resolveLinkType(bad), null, bad);
});
