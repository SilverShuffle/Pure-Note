import "../helpers/env";
import "../helpers/fakeEmbedding";
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import request from "supertest";
import { app } from "../../src/app";
import {
  ChatMessageModel,
  ContentCommentModel,
  ContentLikeModel,
  ContentModel,
  LinkModel,
  UserModel,
} from "../../src/models";
import { newId, query, tokenFor } from "../helpers/http";

afterEach(() => mock.restoreAll());

const [owner, friend, stranger] = [newId(), newId(), newId()];
const as = (id: unknown, r: request.Test) =>
  r.set("Authorization", `Bearer ${tokenFor(id as string)}`);

// ---------- POST /brain/share ----------

function stubShare(existingUsers = Infinity) {
  const updateOne = mock.method(LinkModel, "updateOne", (async () => ({})) as never);
  mock.method(UserModel, "countDocuments", (async ({ _id }: any) =>
    Math.min(_id.$in.length, existingUsers)) as never);
  mock.method(LinkModel, "findOne", (() =>
    query({ visibility: "shared", hash: "h", brainName: "B", sharedWith: [] })) as never);
  return updateOne;
}
const share = (body: object) => as(owner, request(app).post("/api/v1/brain/share")).send(body);
const ids = (n: number) => Array.from({ length: n }, () => newId().toString());

test("POST /brain/share rejects invalid input with 400 and writes nothing", async () => {
  const updateOne = stubShare();
  const cases: [string, object][] = [
    ["no name", { visibility: "public" }],
    ["blank name", { brainName: "   ", visibility: "public" }],
    ["name over 80 chars", { brainName: "n".repeat(81), visibility: "public" }],
    [
      "'private' is not a stored visibility (use DELETE /unshare)",
      { brainName: "B", visibility: "private" },
    ],
    ["missing visibility", { brainName: "B" }],
    ["shared with nobody", { brainName: "B", visibility: "shared", sharedWith: [] }],
    [
      "shared with only yourself",
      { brainName: "B", visibility: "shared", sharedWith: [owner.toString()] },
    ],
    ["malformed user id", { brainName: "B", visibility: "shared", sharedWith: ["nope"] }],
    [
      "NoSQL operator instead of an id",
      { brainName: "B", visibility: "shared", sharedWith: [{ $ne: null }] },
    ],
    ["101 recipients", { brainName: "B", visibility: "shared", sharedWith: ids(101) }],
  ];
  for (const [name, body] of cases) assert.equal((await share(body)).status, 400, name);
  assert.equal(updateOne.mock.callCount(), 0);
});

test("POST /brain/share rejects recipients that don't exist", async () => {
  const updateOne = stubShare(0);
  const res = await share({
    brainName: "B",
    visibility: "shared",
    sharedWith: [friend.toString()],
  });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /no longer exist/);
  assert.equal(updateOne.mock.callCount(), 0);
});

test("POST /brain/share (shared): de-duplicates recipients, removes the owner, keeps the same hash", async () => {
  const updateOne = stubShare();
  const res = await share({
    brainName: "  My Brain ",
    visibility: "shared",
    sharedWith: [friend.toString(), friend.toString(), owner.toString()],
  });
  assert.equal(res.status, 200);
  const [filter, update, options] = updateOne.mock.calls[0].arguments as any[];
  assert.deepEqual(filter, { userId: owner.toString() });
  assert.deepEqual(update.$set, {
    brainName: "My Brain",
    visibility: "shared",
    sharedWith: [friend.toString()],
  });
  assert.ok(
    update.$setOnInsert.hash,
    "hash only generated on first creation, so existing links keep working",
  );
  assert.equal(options.upsert, true);
});

test("POST /brain/share (public) ignores any sharedWith list", async () => {
  const updateOne = stubShare();
  await share({ brainName: "B", visibility: "public", sharedWith: [friend.toString()] });
  assert.deepEqual((updateOne.mock.calls[0].arguments[1] as any).$set.sharedWith, []);
});

/** Stubs the three collections that hold what people did in a brain, and records what gets removed. */
function stubActivityPurge() {
  const stub = (model: { deleteMany: unknown }) =>
    mock.method(model as typeof ChatMessageModel, "deleteMany", (async () => ({})) as never);
  return {
    chat: stub(ChatMessageModel),
    comments: stub(ContentCommentModel),
    likes: stub(ContentLikeModel),
  };
}

test("DELETE /brain/unshare removes only the caller's link and everything said in it", async () => {
  const brainId = newId();
  const find = mock.method(LinkModel, "findOne", (() => query({ _id: brainId })) as never);
  const del = mock.method(LinkModel, "deleteOne", (async () => ({})) as never);
  const purged = stubActivityPurge();

  const res = await as(owner, request(app).delete("/api/v1/brain/unshare"));
  assert.equal(res.status, 200);
  assert.deepEqual(find.mock.calls[0].arguments[0], { userId: owner.toString() });
  assert.deepEqual(del.mock.calls[0].arguments[0], { userId: owner.toString() });
  for (const stub of Object.values(purged))
    assert.deepEqual(stub.mock.calls[0].arguments[0], { brainId }, "whole room, any audience");
});

test("DELETE /brain/unshare with no link leaves nothing to purge", async () => {
  mock.method(LinkModel, "findOne", (() => query(null)) as never);
  mock.method(LinkModel, "deleteOne", (async () => ({})) as never);
  const purged = stubActivityPurge();
  assert.equal((await as(owner, request(app).delete("/api/v1/brain/unshare"))).status, 200);
  assert.equal(purged.chat.mock.callCount(), 0);
});

test("POST /brain/share: going back to 'shared' starts a clean slate for the shared audience only", async () => {
  const brainId = newId();
  const withExisting = (existing: object | null) => {
    mock.restoreAll();
    mock.method(LinkModel, "updateOne", (async () => ({})) as never);
    mock.method(UserModel, "countDocuments", (async ({ _id }: any) => _id.$in.length) as never);
    mock.method(LinkModel, "findOne", (() => query(existing)) as never);
    return stubActivityPurge();
  };
  const toShared = { brainName: "B", visibility: "shared", sharedWith: [friend.toString()] };

  // public -> shared: what an earlier group said privately must not reach the new group.
  let purged = withExisting({ _id: brainId, visibility: "public" });
  assert.equal((await share(toShared)).status, 200);
  for (const stub of Object.values(purged))
    assert.deepEqual(stub.mock.calls[0].arguments[0], { brainId, audience: "shared" });

  // links from before visibility existed count as public
  purged = withExisting({ _id: brainId });
  await share(toShared);
  assert.equal(purged.chat.mock.callCount(), 1);

  // shared -> shared (e.g. adding a person) keeps the conversation
  purged = withExisting({ _id: brainId, visibility: "shared" });
  await share(toShared);
  assert.equal(purged.chat.mock.callCount(), 0);

  // shared -> public and a brand-new link purge nothing
  purged = withExisting({ _id: brainId, visibility: "shared" });
  await share({ brainName: "B", visibility: "public" });
  assert.equal(purged.chat.mock.callCount(), 0);
  purged = withExisting(null);
  await share(toShared);
  assert.equal(purged.chat.mock.callCount(), 0);
});

// ---------- GET /brain/public ----------

test("GET /brain/public never lists shared brains or their recipients", async () => {
  const q = query([{ hash: "p", brainName: "Public one" }]);
  const find = mock.method(LinkModel, "find", (() => q) as never);
  const res = await request(app).get("/api/v1/brain/public");
  assert.equal(res.status, 200);
  assert.deepEqual(find.mock.calls[0].arguments[0], { visibility: { $ne: "shared" } });
  assert.ok(!String(q.calls.select[0]).includes("sharedWith"));
});

// ---------- GET /brain/:hash (who may open which brain) ----------

test("GET /brain/:hash enforces public / shared / owner rules over HTTP", async () => {
  const links: Record<string, any> = {
    pub: { hash: "pub", userId: owner, brainName: "P", visibility: "public", sharedWith: [] },
    legacy: { hash: "legacy", userId: owner, brainName: "L", sharedWith: [] },
    sh: { hash: "sh", userId: owner, brainName: "S", visibility: "shared", sharedWith: [friend] },
  };
  mock.method(LinkModel, "findOne", (({ hash }: any) => query(links[hash] ?? null)) as never);
  mock.method(ContentModel, "find", (() => query([{ title: "secret note" }])) as never);

  const get = (hash: string, who?: unknown) => {
    const r = request(app).get(`/api/v1/brain/${hash}`);
    return who ? as(who, r) : r;
  };

  assert.equal((await get("pub")).status, 200);
  assert.equal(
    (await get("legacy")).status,
    200,
    "links from before visibility existed stay public",
  );
  assert.equal((await get("sh")).status, 401, "anonymous");
  assert.equal((await get("sh", stranger)).status, 403, "logged in but not invited");
  assert.equal((await get("sh", friend)).status, 200, "invited");
  assert.equal((await get("sh", owner)).status, 200, "owner");
  assert.equal((await get("missing")).status, 404);

  const blocked = await get("sh", stranger);
  assert.ok(
    !JSON.stringify(blocked.body).includes("secret note"),
    "no content leaks in the error body",
  );
  const ok = await get("sh", friend);
  assert.equal(ok.body.visibility, "shared");
  assert.equal(ok.body.content[0].title, "secret note");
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
