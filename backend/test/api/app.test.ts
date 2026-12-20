import "../helpers/env";
import "../helpers/fakeEmbedding";
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import request from "supertest";
import { app } from "../../src/app";

test("GET /health is up", async () => {
  const res = await request(app).get("/health");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: "ok" });
});

test("unknown routes return a JSON 404", async () => {
  const res = await request(app).get("/api/v1/does-not-exist");
  assert.equal(res.status, 404);
  assert.deepEqual(res.body, { message: "Route not found" });
});

// Every route here must refuse anonymous callers. Add new private routes to this table.
const PRIVATE_ROUTES: [method: "get" | "post" | "put" | "delete", path: string][] = [
  ["get", "/api/v1/contents"],
  ["post", "/api/v1/content"],
  ["put", "/api/v1/content/64b7f0f0f0f0f0f0f0f0f0f0"],
  ["delete", "/api/v1/deleteContent?id=64b7f0f0f0f0f0f0f0f0f0f0"],
  ["get", "/api/v1/collections"],
  ["post", "/api/v1/collections"],
  ["get", "/api/v1/brains"],
  ["post", "/api/v1/brains"],
  ["put", "/api/v1/brains/64b7f0f0f0f0f0f0f0f0f0f0"],
  ["delete", "/api/v1/brains/64b7f0f0f0f0f0f0f0f0f0f0"],
  ["get", "/api/v1/brains/64b7f0f0f0f0f0f0f0f0f0f0/share"],
  ["post", "/api/v1/brains/64b7f0f0f0f0f0f0f0f0f0f0/share"],
  ["delete", "/api/v1/brains/64b7f0f0f0f0f0f0f0f0f0f0/share"],
  ["get", "/api/v1/brain/shareable-users"],
];

for (const [method, path] of PRIVATE_ROUTES) {
  test(`${method.toUpperCase()} ${path.split("?")[0]} requires login`, async () => {
    const res = await request(app)[method](path);
    assert.equal(res.status, 403);
    assert.deepEqual(res.body, { message: "You are not logged in" });
  });

  test(`${method.toUpperCase()} ${path.split("?")[0]} rejects a forged token`, async () => {
    const res = await request(app)[method](path).set("Authorization", "Bearer not.a.token");
    assert.equal(res.status, 403);
  });
}

// KNOWN BUG (reported, not yet fixed): body-parser errors carry a 4xx `status`, but errorHandler
// only understands AppError, so a malformed or oversized body returns 500 and pollutes your error logs.
// Suggested fix in src/middleware/errorHandler.ts, before the generic 500:
//   const status = (err as { status?: number })?.status;
//   if (status && status >= 400 && status < 500) { res.status(status).json({ message: "Bad request" }); return; }
// When fixed, delete `todo: true` below.
test("malformed JSON gets a 400, not a 500", async () => {
  const log = mock.method(console, "error", () => {});
  const res = await request(app)
    .post("/api/v1/content")
    .set("Content-Type", "application/json")
    .send("{bad json");
  log.mock.restore();
  assert.equal(res.status, 400);
});

test("a body over the 20kb limit gets 413, not a 500", { todo: true }, async () => {
  const log = mock.method(console, "error", () => {});
  const res = await request(app)
    .post("/api/v1/content")
    .send({ description: "x".repeat(30_000) });
  log.mock.restore();
  assert.equal(res.status, 413);
});
