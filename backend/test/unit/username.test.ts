import "../helpers/env";
import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeUsername, usernameCandidates, usernameProblem } from "../../src/utils/username";

const fixed = () => 0.5; // -> tail 5500

test("usernameProblem: format and reserved names", () => {
  assert.equal(usernameProblem("sam_99"), undefined);
  assert.ok(usernameProblem("ab"));
  assert.ok(usernameProblem("a".repeat(31)));
  assert.ok(usernameProblem("has space"));
  assert.ok(usernameProblem("Sam"), "must be normalized to lowercase first");
  assert.match(usernameProblem("admin") ?? "", /reserved/);
});

test("normalizeUsername trims and lowercases", () => {
  assert.equal(normalizeUsername("  Sam_Lee "), "sam_lee");
  assert.equal(normalizeUsername(undefined), "");
});

test("candidates from a full name come first, then numbered variants", () => {
  const c = usernameCandidates({ name: "Priyanshu Sharma" }, { rand: fixed });
  assert.deepEqual(c.slice(0, 5), [
    "priyanshu_sharma",
    "priyanshusharma",
    "priyanshu_s",
    "psharma",
    "priyanshu",
  ]);
  assert.ok(c.includes("priyanshu_sharma_5500"));
  assert.ok(c.every((u) => !usernameProblem(u)));
});

test("falls back to the email's local part; ignores +tags and the domain", () => {
  const c = usernameCandidates({ email: "jane.doe+news@example.com" }, { rand: fixed });
  assert.equal(c[0], "jane_doe");
  assert.ok(!c.some((u) => u.includes("example")));
});

test("accents are folded and junk characters dropped", () => {
  assert.equal(usernameCandidates({ name: "José Müller!" })[0], "jose_muller");
});

test("a seed with nothing usable still yields valid usernames", () => {
  const c = usernameCandidates({ name: "李雷" }, { rand: fixed });
  assert.deepEqual(c, ["user_5500"]);
  assert.ok(c.every((u) => !usernameProblem(u)));
});

test("long names are trimmed to a valid length", () => {
  const c = usernameCandidates({ name: "Bartholomew-Maximilian Featherstonehaugh-Cholmondeley" });
  assert.ok(c.every((u) => u.length <= 30 && !usernameProblem(u)));
});

test("too-short tokens are skipped", () => {
  assert.ok(!usernameCandidates({ email: "a@x.com" }).includes("a"));
});
