import "../helpers/env";
import "../helpers/fakeEmbedding";
import assert from "node:assert/strict";
import { test } from "node:test";
import request from "supertest";
import { app } from "../../src/app";
import { newId, tokenFor } from "../helpers/http";

// Limits are counted per process, so this lives in its own file (each test file runs in its own process).
// Invalid bodies are used on purpose: they are rejected instantly (400) but still count towards the limit.

test("POST /ai/ask is limited to 10 requests per minute per IP", async () => {
  const statuses: number[] = [];
  for (let i = 0; i < 11; i++)
    statuses.push((await request(app).post("/api/v1/ai/ask").send({ query: "" })).status);
  assert.deepEqual(statuses.slice(0, 10), Array(10).fill(400));
  assert.equal(statuses[10], 429);
});

test("POST /content is limited to 30 saves per minute per IP", async () => {
  const token = tokenFor(newId());
  let last = 0;
  for (let i = 0; i < 31; i++) {
    last = (await request(app).post("/api/v1/content").set("Authorization", token).send({})).status;
    if (i < 30) assert.equal(last, 400, `request ${i + 1} should still be allowed`);
  }
  assert.equal(last, 429);
});

test("rate-limited responses carry the standard RateLimit headers", async () => {
  const res = await request(app)
    .post("/api/v1/content")
    .set("Authorization", tokenFor(newId()))
    .send({});
  assert.equal(res.status, 429);
  assert.ok(
    res.headers["ratelimit"] || res.headers["ratelimit-policy"] || res.headers["retry-after"],
  );
});
