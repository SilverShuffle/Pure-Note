import "../helpers/env";
import assert from "node:assert/strict";
import { test } from "node:test";
import { escapeRegex } from "../../src/utils/escapeRegex";

test("escapes every regex metacharacter", () => {
  assert.equal(escapeRegex("a.b*c+d?e"), "a\\.b\\*c\\+d\\?e");
  assert.equal(escapeRegex("(x)|[y]{2}^$\\"), "\\(x\\)\\|\\[y\\]\\{2\\}\\^\\$\\\\");
});

test("the escaped text matches itself literally and nothing else", () => {
  const input = "c++ (draft) [v2]?";
  assert.ok(new RegExp(escapeRegex(input)).test(`notes on ${input} today`));
  assert.ok(!new RegExp(escapeRegex("a.c")).test("abc"), "'.' must not act as a wildcard");
});

test("hostile input cannot throw or hang", () => {
  for (const evil of ["(", "[", "(a+)+$", "*", "\\"]) {
    assert.doesNotThrow(() => new RegExp(escapeRegex(evil)));
  }
  const started = Date.now();
  new RegExp(escapeRegex("(a+)+$")).test("a".repeat(5000) + "!");
  assert.ok(Date.now() - started < 200, "escaped ReDoS pattern must run instantly");
});

test("plain text and empty string are unchanged", () => {
  assert.equal(escapeRegex("hello world"), "hello world");
  assert.equal(escapeRegex(""), "");
});
