import "../helpers/env";
import assert from "node:assert/strict";
import { test } from "node:test";
import { canonicalLink, dedupeKeyFor } from "../../src/utils/dedupe";

test("canonicalLink: tracking, fragments, www/m prefixes and trailing slashes don't matter", () => {
  const same = [
    "https://x.com/jack/status/20",
    "https://twitter.com/jack/status/20?s=20",
    "https://www.x.com/jack/status/20/",
    "https://x.com/jack/status/20#reply",
    "  https://X.com/jack/status/20  ",
  ];
  assert.equal(new Set(same.map(canonicalLink)).size, 1);
});

test("canonicalLink: every form of one YouTube video is the same, different videos are not", () => {
  const forms = [
    "https://www.youtube.com/watch?v=abc123xyz",
    "https://youtu.be/abc123xyz?si=tracking",
    "https://m.youtube.com/watch?v=abc123xyz&t=90s",
    "https://www.youtube.com/watch?v=abc123xyz&list=PL1",
    "https://www.youtube.com/embed/abc123xyz",
  ];
  assert.equal(new Set(forms.map(canonicalLink)).size, 1);
  assert.notEqual(canonicalLink(forms[0]), canonicalLink("https://youtu.be/zzz999yyy"));
});

test("canonicalLink: different pages stay different, query order does not matter", () => {
  assert.notEqual(
    canonicalLink("https://x.com/a/status/1"),
    canonicalLink("https://x.com/a/status/2"),
  );
  assert.equal(
    canonicalLink("https://open.spotify.com/track/1?b=2&a=1"),
    canonicalLink("https://open.spotify.com/track/1?a=1&b=2"),
  );
});

test("canonicalLink: text that isn't a URL doesn't throw", () => {
  assert.equal(canonicalLink("  Not A URL "), "not a url");
});

test("dedupeKeyFor: a link is identified by the link alone", () => {
  const a = dedupeKeyFor({ link: "https://youtu.be/abc123xyz", title: "one", description: "x" });
  const b = dedupeKeyFor({ link: "https://youtube.com/watch?v=abc123xyz", title: "two" });
  assert.equal(a, b);
  assert.ok(a.startsWith("link:"));
});

test("dedupeKeyFor: a note is its title and text, ignoring case and spacing", () => {
  const a = dedupeKeyFor({ title: "Idea", description: "Buy milk" });
  assert.equal(a, dedupeKeyFor({ title: " idea ", description: "BUY\n milk" }));
  assert.notEqual(a, dedupeKeyFor({ title: "Idea", description: "Buy eggs" }));
  assert.notEqual(a, dedupeKeyFor({ title: "Other", description: "Buy milk" }));
  assert.ok(a.startsWith("note:"));
});

test("dedupeKeyFor: a note can never collide with a link", () => {
  assert.notEqual(
    dedupeKeyFor({ title: "https://x.com/a/status/1", description: "" }),
    dedupeKeyFor({ link: "https://x.com/a/status/1" }),
  );
});
