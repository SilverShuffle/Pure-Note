import test from "node:test";
import assert from "node:assert/strict";
import { normalizeUrlSync, detectPlatform, findUrl } from "../src/scraper/normalize.js";
import {
  parseHtmlMeta,
  tweetTextFromOembed,
  looksLikeBlockPage,
  extractHashtags,
} from "../src/scraper/parse.js";
import { parseSharePayload } from "../src/scraper/index.js";
import { isPrivateIp } from "../src/scraper/http.js";

test("normalizes YouTube variants to one canonical URL", () => {
  const want = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
  assert.equal(normalizeUrlSync("https://youtu.be/dQw4w9WgXcQ?si=abc"), want);
  assert.equal(
    normalizeUrlSync("https://m.youtube.com/watch?v=dQw4w9WgXcQ&feature=share&utm_source=x"),
    want,
  );
  assert.equal(normalizeUrlSync("https://youtu.be/dQw4w9WgXcQ?t=42"), want + "&t=42");
});

test("normalizes X / Instagram and strips tracking", () => {
  assert.equal(
    normalizeUrlSync("https://twitter.com/user/status/123?s=20&t=zz"),
    "https://x.com/user/status/123",
  );
  assert.equal(
    normalizeUrlSync("https://instagram.com/reel/ABC/?igsh=xyz"),
    "https://www.instagram.com/reel/ABC/",
  );
  assert.equal(
    normalizeUrlSync("https://example.com/a?utm_source=x&id=5"),
    "https://example.com/a?id=5",
  );
});

test("platform detection", () => {
  assert.equal(detectPlatform("https://www.tiktok.com/@a/video/1"), "tiktok");
  assert.equal(detectPlatform("https://old.reddit.com/r/x"), "reddit");
  assert.equal(detectPlatform("https://blog.example.com"), "other");
});

test("share payload parsing", () => {
  const p = parseSharePayload({ text: "Cool video title\nhttps://youtu.be/abc12345678?si=1" });
  assert.equal(p.url, "https://youtu.be/abc12345678?si=1");
  assert.equal(p.sharedText, "Cool video title");
  assert.equal(findUrl("see (https://x.com/a/status/1)."), "https://x.com/a/status/1");
});

test("open graph parsing resolves relative images", () => {
  const html = `<html><head><title>Fallback</title>
    <meta property="og:title" content="Hello &amp; welcome">
    <meta property="og:description" content="A  description">
    <meta property="og:image" content="/img.png">
    <meta name="author" content="Jane"></head></html>`;
  const m = parseHtmlMeta(html, "https://example.com/post");
  assert.deepEqual(
    [m.title, m.description, m.image, m.author],
    ["Hello & welcome", "A description", "https://example.com/img.png", "Jane"],
  );
});

test("tweet text from oEmbed html", () => {
  const html =
    '<blockquote class="twitter-tweet"><p lang="en">First line<br>Second #tag <a href="https://t.co/x">pic.x.com/x</a></p>&mdash; Jane (@jane)</blockquote>';
  assert.equal(tweetTextFromOembed(html), "First line\nSecond #tag pic.x.com/x");
});

test("block page detection and hashtags", () => {
  assert.ok(looksLikeBlockPage({ title: "Login • Instagram" }));
  assert.ok(!looksLikeBlockPage({ title: "My real post", description: "x" }));
  assert.deepEqual(extractHashtags("hi #Rust and #rust #ai_tools"), ["rust", "ai_tools"]);
});

test("SSRF guard recognizes private ranges", () => {
  for (const ip of [
    "127.0.0.1",
    "10.1.2.3",
    "192.168.0.5",
    "169.254.169.254",
    "172.20.0.1",
    "::1",
    "::ffff:10.0.0.1",
    "::ffff:7f00:1",
  ])
    assert.ok(isPrivateIp(ip), ip);
  assert.ok(!isPrivateIp("8.8.8.8"));
});
