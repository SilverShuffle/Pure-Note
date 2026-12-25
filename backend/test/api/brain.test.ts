import "../helpers/env";
import "../helpers/fakeEmbedding";
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import request from "supertest";
import { app } from "../../src/app";
import { BrainModel, ContentModel, UserModel } from "../../src/models";
import { brainDoc, stubBrains } from "../helpers/fakeBrains";
import { newId, query, tokenFor } from "../helpers/http";

afterEach(() => mock.restoreAll());

const [owner, friend, stranger] = [newId(), newId(), newId()];
const as = (id: unknown, r: request.Test) =>
  r.set("Authorization", `Bearer ${tokenFor(id as string)}`);

// ---------- GET /brain/public ----------

test("GET /brain/public lists only public brains: never shared or private ones, never recipients", async () => {
  const q = query([{ hash: "p", brainName: "Public one" }]);
  const find = mock.method(BrainModel, "find", (() => q) as never);
  const res = await request(app).get("/api/v1/brain/public");
  assert.equal(res.status, 200);
  assert.deepEqual(find.mock.calls[0].arguments[0], {
    hash: { $type: "string" },
    visibility: { $nin: ["shared", "private"] },
  });
  assert.ok(!String(q.calls.select[0]).includes("sharedWith"));
});

// ---------- GET /brain/:hash (who may open which brain) ----------

test("GET /brain/:hash enforces public / shared / owner rules over HTTP", async () => {
  const pub = brainDoc({ userId: owner, hash: "pub", brainName: "P", visibility: "public" });
  const legacy = brainDoc({ userId: owner, hash: "legacy", brainName: "L" });
  delete legacy.visibility; // a share link from before visibility existed
  const sh = brainDoc({
    userId: owner,
    hash: "sh",
    brainName: "S",
    visibility: "shared",
    sharedWith: [friend],
  });
  const priv = brainDoc({ userId: owner, hash: "priv", brainName: "X", visibility: "private" });
  stubBrains([pub, legacy, sh, priv]);
  mock.method(ContentModel, "find", (() => query([{ title: "secret note" }])) as never);

  const get = (hash: string, who?: unknown) => {
    const r = request(app).get(`/api/v1/brain/${hash}`);
    return who ? as(who, r) : r;
  };

  assert.equal((await get("pub")).status, 200);
  assert.equal((await get("legacy")).status, 200, "old links stay public");
  assert.equal((await get("sh")).status, 401, "anonymous");
  assert.equal((await get("sh", stranger)).status, 403, "logged in but not invited");
  assert.equal((await get("sh", friend)).status, 200, "invited");
  assert.equal((await get("sh", owner)).status, 200, "owner");
  assert.equal((await get("missing")).status, 404);
  assert.equal((await get("priv", owner)).status, 404, "private brains can't be opened by link");

  const blocked = await get("sh", stranger);
  assert.ok(
    !JSON.stringify(blocked.body).includes("secret note"),
    "no content leaks in the error body",
  );
  const ok = await get("sh", friend);
  assert.equal(ok.body.visibility, "shared");
  assert.equal(ok.body.content[0].title, "secret note");
});

test("GET /brain/:hash returns only the items of THAT brain, without internal fields", async () => {
  const [first, second] = [
    brainDoc({ userId: owner, hash: "one", visibility: "public", isDefault: true }),
    brainDoc({ userId: owner, hash: "two", visibility: "public" }),
  ];
  stubBrains([first, second]);
  const q = query([{ title: "in two" }]);
  const find = mock.method(ContentModel, "find", (() => q) as never);

  const res = await request(app).get("/api/v1/brain/two");
  assert.equal(res.status, 200);
  assert.deepEqual(find.mock.calls[0].arguments[0], { brainId: second._id });
  assert.equal(q.calls.select[0], "-embedding -dedupeKey");
  assert.equal(res.body.brainName, second.brainName);
});

// ---------- GET /brain/shareable-users ----------

function stubUsers(rows: object[] = []) {
  const q = query(rows);
  const find = mock.method(UserModel, "find", (() => q) as never);
  return { q, find };
}

test("GET /brain/shareable-users excludes the caller and never selects emails", async () => {
  const { q, find } = stubUsers();
  await as(owner, request(app).get("/api/v1/brain/shareable-users"));
  assert.deepEqual((find.mock.calls[0].arguments[0] as any)._id, { $ne: owner.toString() });
  assert.equal(q.calls.select[0], "username displayName avatarUrl");
});

test("GET /brain/shareable-users escapes the search text and clamps the limit", async () => {
  const run = async (qs: string) => {
    const { q, find } = stubUsers();
    await as(owner, request(app).get(`/api/v1/brain/shareable-users${qs}`));
    return { filter: find.mock.calls[0].arguments[0] as any, limit: q.calls.limit[0] };
  };
  assert.equal((await run("?q=a.*b")).filter.$or[0].username.$regex, "a\\.\\*b");
  assert.equal((await run("")).limit, 20, "default");
  assert.equal((await run("?limit=999")).limit, 50, "max");
  assert.equal((await run("?limit=-5")).limit, 1, "min");
  assert.equal((await run("?limit=abc")).limit, 20, "garbage falls back to default");
});

test("GET /brain/shareable-users normalises missing displayName / avatarUrl to null", async () => {
  stubUsers([{ _id: friend, username: "sam" }]);
  const res = await as(owner, request(app).get("/api/v1/brain/shareable-users"));
  assert.equal(res.body[0].displayName, null);
  assert.equal(res.body[0].avatarUrl, null);
  assert.ok(!("email" in res.body[0]));
});

test("GET /brain/public?name= matches part of a brain name, case-insensitively", async () => {
  const q = query([
    { hash: "a", brainName: "Recipes" },
    { hash: "b", brainName: "Recipes" },
  ]);
  const find = mock.method(BrainModel, "find", (() => q) as never);
  const res = await request(app).get("/api/v1/brain/public").query({ name: "  a.b  " });
  assert.equal(res.status, 200);
  const filter = find.mock.calls[0].arguments[0] as any;
  assert.deepEqual(filter.brainName, { $regex: "a\\.b", $options: "i" }); // '.' is not a wildcard
  assert.deepEqual(filter.visibility, { $nin: ["shared", "private"] }, "still public only");
});

test("GET /brain/public?id= matches the start of the hash, and ignores non-string values", async () => {
  const find = mock.method(BrainModel, "find", (() => query([])) as never);
  const res = await request(app).get("/api/v1/brain/public").query({ id: "abc123" });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, []);
  assert.deepEqual((find.mock.calls[0].arguments[0] as any).hash, {
    $type: "string",
    $regex: "^abc123",
  });

  await request(app).get("/api/v1/brain/public?id[$ne]=x");
  assert.deepEqual((find.mock.calls[1].arguments[0] as any).hash, { $type: "string" });
});
