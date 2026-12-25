import "../helpers/env";
import "../helpers/fakeEmbedding";
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import request from "supertest";
import { app } from "../../src/app";
import { ChatMessageModel, BrainModel, UserModel } from "../../src/models";
import { newId, query, tokenFor } from "../helpers/http";

afterEach(() => mock.restoreAll());

const [owner, friend, stranger] = [newId(), newId(), newId()];
const as = (id: unknown, r: request.Test) =>
  r.set("Authorization", `Bearer ${tokenFor(id as string)}`);

const brainId = newId();
const links: Record<string, any> = {
  pub: {
    _id: brainId,
    hash: "pub",
    userId: owner,
    visibility: "public",
    chatEnabled: true,
    sharedWith: [],
  },
  off: {
    _id: brainId,
    hash: "off",
    userId: owner,
    visibility: "public",
    chatEnabled: false,
    sharedWith: [],
  },
  legacy: { _id: brainId, hash: "legacy", userId: owner, sharedWith: [] },
  sh: {
    _id: brainId,
    hash: "sh",
    userId: owner,
    visibility: "shared",
    chatEnabled: true,
    sharedWith: [friend],
  },
};
const stubLinks = () =>
  mock.method(BrainModel, "findOne", (({ hash }: any) => query(links[hash] ?? null)) as never);

const row = (text: string, by: unknown, name = "sam") => ({
  _id: newId(),
  text,
  createdAt: new Date("2026-12-01T10:00:00Z"),
  userId: by ? { _id: by, username: name } : null,
});
const stubFind = (rows: object[]) => {
  const q = query(rows);
  const find = mock.method(ChatMessageModel, "find", (() => q) as never);
  return { q, find };
};
const url = (hash: string, qs = "") => `/api/v1/brain/${hash}/chat${qs}`;

// ---------- GET ----------

test("GET chat follows the brain's access rules", async () => {
  stubLinks();
  stubFind([row("secret chat line", friend)]);
  const get = (hash: string, who?: unknown) => {
    const r = request(app).get(url(hash));
    return who ? as(who, r) : r;
  };
  assert.equal((await get("pub")).status, 200, "public: anyone can read");
  assert.equal((await get("sh")).status, 401, "shared: anonymous");
  assert.equal((await get("sh", stranger)).status, 403, "shared: not invited");
  assert.equal((await get("sh", friend)).status, 200, "shared: invited");
  assert.equal((await get("sh", owner)).status, 200, "shared: owner");
  assert.equal((await get("missing")).status, 404);
  assert.ok(
    !JSON.stringify((await get("sh", stranger)).body).includes("secret chat line"),
    "no messages leak",
  );
});

test("GET chat is off unless the owner turned it on (including links from before chat existed)", async () => {
  stubLinks();
  const { find } = stubFind([row("hi", friend)]);
  for (const hash of ["off", "legacy"]) {
    const res = await request(app).get(url(hash));
    assert.equal(res.status, 200);
    assert.equal(res.body.enabled, false);
    assert.deepEqual(res.body.messages, []);
  }
  assert.equal(find.mock.callCount(), 0, "nothing is read from the database");
});

test("GET chat returns the latest page oldest-first, with author info and ownership flags", async () => {
  stubLinks();
  const newest = row("second", owner, "boss");
  const older = row("first", friend, "sam");
  const { find, q } = stubFind([newest, older]); // the query is sorted newest-first
  const res = await as(friend, request(app).get(url("sh")));

  assert.deepEqual(
    res.body.messages.map((m: any) => m.text),
    ["first", "second"],
  );
  const [first, second] = res.body.messages;
  assert.equal(first.mine, true);
  assert.equal(first.fromOwner, false);
  assert.equal(second.fromOwner, true);
  assert.equal(res.body.canPost, true);
  assert.equal(res.body.viewerIsOwner, false);
  assert.equal(first.user.displayName, null);

  const filter = find.mock.calls[0].arguments[0] as any;
  assert.equal(filter.brainId, brainId);
  assert.equal(filter.audience, "shared");
  assert.deepEqual(q.calls.sort[0], { _id: -1 });
  assert.equal(q.calls.limit[0], 51, "asks for one extra row to learn if there are more");
});

test("GET chat reports whether older messages exist and never returns the extra row", async () => {
  stubLinks();
  stubFind(Array.from({ length: 3 }, (_, i) => row(`m${i}`, friend)));
  const res = await request(app).get(url("pub", "?limit=2"));
  assert.equal(res.body.messages.length, 2);
  assert.equal(res.body.hasMore, true);
});

test("GET chat only shows messages written for the brain's current audience", async () => {
  stubLinks();
  const { find } = stubFind([]);
  await request(app).get(url("pub"));
  await request(app).get(url("legacy")); // no visibility stored = public
  // legacy is chat-off, so only the public brain reaches the database
  assert.equal((find.mock.calls[0].arguments[0] as any).audience, "public");
});

test("GET chat paginates with after/before cursors and rejects malformed ones", async () => {
  stubLinks();
  const cursor = newId().toString();

  let { find, q } = stubFind([]);
  await request(app).get(url("pub", `?after=${cursor}`));
  assert.equal((find.mock.calls[0].arguments[0] as any)._id.$gt.toString(), cursor);
  assert.deepEqual(q.calls.sort[0], { _id: 1 }, "polling reads oldest-first");

  mock.restoreAll();
  stubLinks();
  ({ find, q } = stubFind([]));
  await request(app).get(url("pub", `?before=${cursor}`));
  assert.equal((find.mock.calls[0].arguments[0] as any)._id.$lt.toString(), cursor);

  // Express parses `after[$ne]=x` as an unrelated key, so no operator can reach the query.
  const ignored = await request(app).get(url("pub", "?after[$ne]=x"));
  assert.equal(ignored.status, 200);
  assert.equal((find.mock.calls.at(-1)!.arguments[0] as any)._id, undefined);

  for (const bad of ["?after=nope", "?before=%7B%22%24ne%22%3Anull%7D", "?after=a&after=b"]) {
    assert.equal((await request(app).get(url("pub", bad))).status, 400, bad);
  }
});

test("GET chat clamps the page size", async () => {
  stubLinks();
  const { q } = stubFind([]);
  await request(app).get(url("pub", "?limit=9999"));
  assert.equal(q.calls.limit[0], 101);
  await request(app).get(url("pub", "?limit=-3"));
  assert.equal(q.calls.limit[0], 2);
  await request(app).get(url("pub", "?limit=abc"));
  assert.equal(q.calls.limit[0], 51);
});

// ---------- POST ----------

function stubPost() {
  stubLinks();
  const create = mock.method(ChatMessageModel, "create", (async (doc: any) => ({
    _id: newId(),
    createdAt: new Date(),
    ...doc,
  })) as never);
  mock.method(UserModel, "findById", (() => query({ _id: friend, username: "sam" })) as never);
  return create;
}
const post = (hash: string, who: unknown, body: unknown) =>
  as(who, request(app).post(url(hash))).send(body as object);

test("POST chat needs a login", async () => {
  const create = stubPost();
  const res = await request(app).post(url("pub")).send({ text: "hi" });
  assert.equal(res.status, 403);
  assert.equal(create.mock.callCount(), 0);
});

test("POST chat saves a trimmed message for the viewer and tags it with the brain's audience", async () => {
  const create = stubPost();
  const res = await post("pub", friend, { text: "  hello there \n" });
  assert.equal(res.status, 201);
  assert.equal(res.body.text, "hello there");
  assert.equal(res.body.mine, true);
  assert.equal(res.body.user.username, "sam");
  assert.deepEqual(create.mock.calls[0].arguments[0], {
    brainId,
    audience: "public",
    userId: friend.toString(),
    text: "hello there",
  });

  const shared = await post("sh", friend, { text: "psst" });
  assert.equal(shared.status, 201);
  assert.equal((create.mock.calls[1].arguments[0] as any).audience, "shared");
});

test("POST chat refuses people who can't open the brain, and brains with chat off", async () => {
  const create = stubPost();
  assert.equal((await post("sh", stranger, { text: "hi" })).status, 403);
  assert.equal((await post("off", friend, { text: "hi" })).status, 403);
  assert.equal((await post("legacy", friend, { text: "hi" })).status, 403);
  assert.equal((await post("missing", friend, { text: "hi" })).status, 404);
  assert.equal(create.mock.callCount(), 0);
});

test("POST chat rejects empty, oversized and non-string messages with 400", async () => {
  const create = stubPost();
  const cases: [string, unknown][] = [
    ["no body", {}],
    ["blank", { text: "   " }],
    ["too long", { text: "x".repeat(1001) }],
    ["number", { text: 5 }],
    ["NoSQL operator", { text: { $ne: null } }],
  ];
  for (const [name, body] of cases)
    assert.equal((await post("pub", friend, body)).status, 400, name);
  assert.equal(
    (await post("pub", friend, { text: "x".repeat(1000) })).status,
    201,
    "exactly the limit is fine",
  );
  assert.equal(create.mock.callCount(), 1);
});

test("POST chat returns raw text for the client to escape (no HTML is interpreted server-side)", async () => {
  stubPost();
  const res = await post("pub", friend, { text: "<img src=x onerror=alert(1)>" });
  assert.equal(res.body.text, "<img src=x onerror=alert(1)>");
});

test("POST chat can reply to a message of the same room only", async () => {
  const create = stubPost();
  const original = row("question?", owner, "boss");
  let found: object | null = original;
  const findOne = mock.method(ChatMessageModel, "findOne", (() => query(found)) as never);
  const replyTo = original._id.toString();

  const res = await post("pub", friend, { text: "answer", replyTo });
  assert.equal(res.status, 201);
  assert.equal(res.body.replyTo.text, "question?");
  assert.equal(res.body.replyTo.username, "boss");
  assert.equal((findOne.mock.calls[0].arguments[0] as any).audience, "public");

  found = null;
  assert.equal((await post("pub", friend, { text: "answer", replyTo })).status, 404);
  assert.equal((await post("pub", friend, { text: "answer", replyTo: "nope" })).status, 400);
  assert.equal(create.mock.callCount(), 1);
});

// ---------- DELETE ----------

function stubDelete(deletedCount = 1) {
  stubLinks();
  return mock.method(ChatMessageModel, "deleteOne", (async () => ({ deletedCount })) as never);
}
const del = (hash: string, who: unknown, id: string) =>
  as(who, request(app).delete(url(hash, `/${id}`)));

test("DELETE chat: authors may delete only their own message", async () => {
  const deleteOne = stubDelete();
  const id = newId().toString();
  assert.equal((await del("pub", friend, id)).status, 200);
  const filter = deleteOne.mock.calls[0].arguments[0] as any;
  assert.equal(filter._id.toString(), id);
  assert.equal(filter.brainId, brainId, "scoped to this brain's room");
  assert.equal(filter.userId, friend.toString(), "scoped to the caller's own messages");
});

test("DELETE chat: the brain owner can remove anyone's message", async () => {
  const deleteOne = stubDelete();
  assert.equal((await del("pub", owner, newId().toString())).status, 200);
  assert.ok(!("userId" in (deleteOne.mock.calls[0].arguments[0] as object)));
});

test("DELETE chat: 404 when nothing matched, 400 for a bad id, login required", async () => {
  stubDelete(0);
  assert.equal((await del("pub", friend, newId().toString())).status, 404);
  assert.equal((await del("pub", friend, "nope")).status, 400);
  const anon = await request(app).delete(url("pub", `/${newId()}`));
  assert.equal(anon.status, 403);
});

test("DELETE chat respects shared-brain access", async () => {
  const deleteOne = stubDelete();
  assert.equal((await del("sh", stranger, newId().toString())).status, 403);
  assert.equal(deleteOne.mock.callCount(), 0);
});
