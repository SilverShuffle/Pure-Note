import "../helpers/env";
import assert from "node:assert/strict";
import { test } from "node:test";
import jwt from "jsonwebtoken";
import { auth, getUserIdFromToken } from "../../src/middleware/auth";
import { fakeReq, fakeRes, newId, tokenFor } from "../helpers/http";

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");

test("accepts a raw token and a Bearer token (any casing)", () => {
  const id = newId();
  const t = tokenFor(id);
  assert.equal(getUserIdFromToken(t), id.toString());
  assert.equal(getUserIdFromToken(`Bearer ${t}`), id.toString());
  assert.equal(getUserIdFromToken(`bearer   ${t}`), id.toString());
});

test("returns null for missing or empty headers", () => {
  for (const h of [undefined, "", "   ", "Bearer ", "Bearer    "])
    assert.equal(getUserIdFromToken(h), null, String(h));
});

test("returns null for garbage and tampered tokens", () => {
  const t = tokenFor(newId());
  assert.equal(getUserIdFromToken("garbage"), null);
  assert.equal(getUserIdFromToken(t.slice(0, -2) + "xx"), null, "bad signature");
});

test("rejects a token signed with another secret", () => {
  assert.equal(getUserIdFromToken(jwt.sign({ id: newId().toString() }, "other-secret")), null);
});

test("rejects expired tokens", () => {
  assert.equal(getUserIdFromToken(tokenFor(newId(), { expiresIn: -60 })), null);
});

test('rejects the "alg: none" forgery', () => {
  const forged = `${b64({ alg: "none", typ: "JWT" })}.${b64({ id: newId().toString() })}.`;
  assert.equal(getUserIdFromToken(forged), null);
});

test("rejects tokens signed with a different algorithm than HS256", () => {
  const hs512 = jwt.sign({ id: newId().toString() }, process.env.JWT_SECRET!, {
    algorithm: "HS512",
  });
  assert.equal(getUserIdFromToken(hs512), null);
});

test("rejects payloads whose id is missing or not a string", () => {
  const sign = (payload: object) =>
    jwt.sign(payload, process.env.JWT_SECRET!, { algorithm: "HS256" });
  assert.equal(getUserIdFromToken(sign({})), null);
  assert.equal(getUserIdFromToken(sign({ id: 123 })), null);
  assert.equal(getUserIdFromToken(sign({ id: { $ne: null } })), null, "NoSQL-injection shaped id");
});

test("auth middleware: blocks with 403 and never calls next", () => {
  const res = fakeRes();
  let called = false;
  auth(fakeReq(), res as never, () => (called = true));
  assert.equal(res.statusCode, 403);
  assert.deepEqual(res.body, { message: "You are not logged in" });
  assert.equal(called, false);
});

test("auth middleware: sets req.userId and calls next for a valid token", () => {
  const id = newId();
  const req = fakeReq(tokenFor(id)) as { userId?: string };
  let called = false;
  auth(req as never, fakeRes() as never, () => (called = true));
  assert.equal(req.userId, id.toString());
  assert.ok(called);
});
