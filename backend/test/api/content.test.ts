import "../helpers/env";
import "../helpers/fakeEmbedding";
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import request from "supertest";
import { app } from "../../src/app";
import {
  CollectionModel,
  ContentChunkModel,
  ContentCommentModel,
  ContentLikeModel,
  ContentModel,
} from "../../src/models";
import { brainDoc, stubBrains } from "../helpers/fakeBrains";
import { newId, query, tokenFor } from "../helpers/http";

afterEach(() => mock.restoreAll());

const me = newId();
const main = brainDoc({ userId: me, brainName: "Main", isDefault: true });
const work = brainDoc({ userId: me, brainName: "Work" });
const as = (r: request.Test) => r.set("Authorization", `Bearer ${tokenFor(me)}`);
const post = (body: unknown) => as(request(app).post("/api/v1/content")).send(body as object);

/** Fails the test if anything reaches the database: validation must reject first. */
const forbidDb = () => {
  mock.method(
    ContentModel,
    "create",
    async () => assert.fail("DB write on an invalid request") as never,
  );
  mock.method(ContentModel, "findOne", (() =>
    assert.fail("DB read on an invalid request")) as never);
};

test("POST /content validation: every bad request is a 400 and never touches the DB", async () => {
  forbidDb();
  const cases: [string, object, RegExp][] = [
    ["empty body", {}, /Add a link, or a title/],
    ["note without description", { title: "Idea" }, /Description is required for Notes/],
    ["non-http link", { link: "javascript:alert(1)" }, /valid web link/],
    ["not a url", { link: "not a url" }, /valid web link/],
    ["single word", { link: "hello" }, /valid web link/],
    ["title over 200 chars", { title: "t".repeat(201), description: "d" }, /./],
    ["link over 2048 chars", { link: "https://youtube.com/" + "a".repeat(2100) }, /./],
    [
      "too many collections",
      { title: "t", description: "d", collectionIds: Array(51).fill("a") },
      /./,
    ],
    [
      "malformed collection id",
      { title: "t", description: "d", collectionIds: ["nope"] },
      /Invalid collection/,
    ],
  ];
  for (const [name, body, message] of cases) {
    const res = await post(body);
    assert.equal(res.status, 400, name);
    assert.match(res.body.message, message, name);
  }
});

test("POST /content creates a note owned by the caller, ignoring client-supplied type/userId", async () => {
  const other = newId();
  const create = mock.method(ContentModel, "create", (async () => ({ _id: newId() })) as never);
  mock.method(ContentChunkModel, "deleteMany", async () => ({}) as never);
  mock.method(ContentChunkModel, "insertMany", async () => [] as never);
  stubBrains([main, work]);
  mock.method(ContentModel, "exists", (async () => null) as never);

  const res = await post({
    title: "Idea",
    description: "Buy milk",
    type: "Youtube",
    userId: other.toString(),
    titleIsAuto: false,
  });

  assert.equal(res.status, 201);
  const saved = create.mock.calls[0].arguments[0] as any;
  assert.equal(saved.type, "Notes", "type is derived server-side");
  assert.equal(saved.userId, me.toString(), "owner comes from the token, not the body");
  assert.notEqual(saved.userId, other.toString());
  assert.equal(saved.titleIsAuto, false);
  assert.equal(String(saved.brainId), main._id.toString(), "no brainId: the default brain");
  assert.match(saved.dedupeKey, /^note:[a-f0-9]{64}$/);
});

test("POST /content saves into the brain it names, and only into one of the caller's own", async () => {
  stubBrains([main, work, brainDoc({ userId: newId(), brainName: "Theirs" })]);
  const exists = mock.method(ContentModel, "exists", (async () => null) as never);
  const create = mock.method(ContentModel, "create", (async () => ({ _id: newId() })) as never);
  mock.method(ContentChunkModel, "deleteMany", async () => ({}) as never);
  mock.method(ContentChunkModel, "insertMany", async () => [] as never);

  const ok = await post({ title: "Idea", description: "Buy milk", brainId: work._id.toString() });
  assert.equal(ok.status, 201);
  assert.equal(String((create.mock.calls[0].arguments[0] as any).brainId), work._id.toString());
  assert.equal(String((exists.mock.calls[0].arguments[0] as any).brainId), work._id.toString());

  const theirs = brainDoc({ userId: newId() });
  stubBrains([main, theirs]);
  const refused = await post({ title: "Idea", description: "x", brainId: theirs._id.toString() });
  assert.equal(refused.status, 404);
  assert.equal((await post({ title: "I", description: "x", brainId: "nope" })).status, 400);
  assert.equal(create.mock.callCount(), 1, "nothing was saved into a brain the caller doesn't own");
});

test("POST /content refuses a link that is already in the brain (409) before scraping it", async () => {
  stubBrains([main]);
  const exists = mock.method(ContentModel, "exists", (async () => ({ _id: newId() })) as never);
  const create = mock.method(ContentModel, "create", (async () => ({ _id: newId() })) as never);
  const fetchSpy = mock.method(globalThis, "fetch", (async () => {
    throw new Error("the page must not be fetched for a duplicate");
  }) as never);

  // The same video written three ways is one link.
  for (const link of [
    "https://www.youtube.com/watch?v=abc123xyz&utm_source=share",
    "https://youtu.be/abc123xyz?t=30",
    "https://m.youtube.com/watch?v=abc123xyz",
  ]) {
    const res = await post({ link, title: "again" });
    assert.equal(res.status, 409, link);
    assert.match(res.body.message, /already saved this link in this brain/);
  }
  const key = (exists.mock.calls[0].arguments[0] as any).dedupeKey;
  assert.equal(key, "link:https://youtube.com/watch?v=abc123xyz");
  for (const call of exists.mock.calls) assert.equal((call.arguments[0] as any).dedupeKey, key);
  assert.equal(create.mock.callCount(), 0);
  assert.equal(fetchSpy.mock.callCount(), 0);
});

test("POST /content refuses a note that is already in the brain, whatever its case or spacing", async () => {
  stubBrains([main]);
  const exists = mock.method(ContentModel, "exists", (async () => ({ _id: newId() })) as never);
  const create = mock.method(ContentModel, "create", (async () => ({ _id: newId() })) as never);

  const first = await post({ title: "Idea", description: "Buy milk" });
  const second = await post({ title: "  IDEA ", description: "buy   milk\n" });
  assert.equal(first.status, 409);
  assert.equal(second.status, 409);
  assert.match(second.body.message, /already saved this note/);
  assert.equal(
    (exists.mock.calls[0].arguments[0] as any).dedupeKey,
    (exists.mock.calls[1].arguments[0] as any).dedupeKey,
  );
  assert.equal(create.mock.callCount(), 0);
});

test("POST /content: two identical saves racing each other still end in a 409 (unique index)", async () => {
  stubBrains([main]);
  mock.method(ContentModel, "exists", (async () => null) as never); // both passed the check
  mock.method(ContentModel, "create", (async () => {
    throw Object.assign(new Error("E11000 duplicate key"), { code: 11000 });
  }) as never);
  const res = await post({ title: "Idea", description: "Buy milk" });
  assert.equal(res.status, 409);
});

test("POST /content: the same note in a DIFFERENT brain is fine", async () => {
  stubBrains([main, work]);
  const exists = mock.method(ContentModel, "exists", (async () => null) as never);
  mock.method(ContentModel, "create", (async () => ({ _id: newId() })) as never);
  mock.method(ContentChunkModel, "deleteMany", async () => ({}) as never);
  mock.method(ContentChunkModel, "insertMany", async () => [] as never);
  await post({ title: "Idea", description: "Buy milk", brainId: main._id.toString() });
  await post({ title: "Idea", description: "Buy milk", brainId: work._id.toString() });
  const [a, b] = exists.mock.calls.map((c) => c.arguments[0] as any);
  assert.equal(a.dedupeKey, b.dedupeKey, "same content");
  assert.notEqual(String(a.brainId), String(b.brainId), "but the check is per brain");
});

test("POST /content only accepts collections of the brain being saved into", async () => {
  stubBrains([main]);
  mock.method(ContentModel, "exists", (async () => null) as never);
  const count = mock.method(CollectionModel, "countDocuments", (async () => 0) as never);
  const create = mock.method(ContentModel, "create", (async () => ({ _id: newId() })) as never);
  const collection = newId().toString();

  const res = await post({ title: "Idea", description: "x", collectionIds: [collection] });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /Collection not found/);
  assert.deepEqual(count.mock.calls[0].arguments[0], {
    _id: { $in: [collection] },
    userId: me.toString(),
    brainId: main._id,
  });
  assert.equal(create.mock.callCount(), 0);
});

test("GET /contents only lists the caller's items of ONE brain and never returns internal fields", async () => {
  stubBrains([main, work]);
  const q = query([{ title: "mine" }]);
  const find = mock.method(ContentModel, "find", (() => q) as never);

  const res = await as(request(app).get(`/api/v1/contents?brainId=${work._id}`));
  assert.equal(res.status, 200);
  const filter = find.mock.calls[0].arguments[0] as any;
  assert.equal(String(filter.userId), me.toString());
  assert.equal(String(filter.brainId), work._id.toString());
  assert.equal(q.calls.select[0], "-embedding -dedupeKey");

  await as(request(app).get("/api/v1/contents"));
  assert.equal(String((find.mock.calls[1].arguments[0] as any).brainId), main._id.toString());
});

test("GET /contents refuses a brain that isn't the caller's", async () => {
  const theirs = brainDoc({ userId: newId() });
  stubBrains([main, theirs]);
  const find = mock.method(ContentModel, "find", (() => query([])) as never);
  assert.equal((await as(request(app).get(`/api/v1/contents?brainId=${theirs._id}`))).status, 404);
  assert.equal((await as(request(app).get("/api/v1/contents?brainId=zzz"))).status, 400);
  assert.equal(find.mock.callCount(), 0);
});

test("PUT /content/:id rejects a bad id with 400", async () => {
  forbidDb();
  const res = await as(request(app).put("/api/v1/content/not-an-id")).send({
    title: "t",
    description: "d",
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.message, "Invalid id");
});

test("PUT /content/:id on someone else's item is a 404 (lookup is scoped to the caller)", async () => {
  const id = newId().toString();
  const findOne = mock.method(ContentModel, "findOne", (async () => null) as never);
  const res = await as(request(app).put(`/api/v1/content/${id}`)).send({
    title: "hijack",
    description: "d",
  });
  assert.equal(res.status, 404);
  assert.deepEqual(findOne.mock.calls[0].arguments[0], { _id: id, userId: me.toString() });
});

test("PUT /content/:id can't turn an item into a copy of another one in its brain", async () => {
  const id = newId();
  const doc = {
    _id: id,
    brainId: main._id,
    link: "",
    type: "Notes",
    title: "Old",
    titleIsAuto: false,
    dedupeKey: "note:old",
    toObject: () => ({}),
    set: () => {},
    save: async () => {},
  };
  mock.method(ContentModel, "findOne", (async () => doc) as never);
  const exists = mock.method(ContentModel, "exists", (async () => ({ _id: newId() })) as never);
  const res = await as(request(app).put(`/api/v1/content/${id}`)).send({
    title: "Taken",
    description: "already here",
  });
  assert.equal(res.status, 409);
  const filter = exists.mock.calls[0].arguments[0] as any;
  assert.equal(String(filter.brainId), main._id.toString());
  assert.deepEqual(filter._id, { $ne: id }, "the item itself doesn't count as its own duplicate");
});

test("DELETE /deleteContent: bad id is 400, deletion is scoped to the caller", async () => {
  const bad = await as(request(app).delete("/api/v1/deleteContent?id=zzz"));
  assert.equal(bad.status, 400);
  const missing = await as(request(app).delete("/api/v1/deleteContent"));
  assert.equal(missing.status, 400);

  const id = newId().toString();
  const del = mock.method(ContentModel, "deleteOne", (async () => ({ deletedCount: 0 })) as never);
  const chunks = mock.method(ContentChunkModel, "deleteMany", (async () => ({})) as never);
  const res = await as(request(app).delete(`/api/v1/deleteContent?id=${id}`));
  assert.equal(res.status, 200);
  assert.deepEqual(del.mock.calls[0].arguments[0], { _id: id, userId: me.toString() });
  assert.equal(chunks.mock.callCount(), 0, "another user's item must not lose its search chunks");
});

test("DELETE /deleteContent also removes the item's search chunks, comments and likes when it was deleted", async () => {
  const id = newId().toString();
  mock.method(ContentModel, "deleteOne", (async () => ({ deletedCount: 1 })) as never);
  const chunks = mock.method(ContentChunkModel, "deleteMany", (async () => ({})) as never);
  const comments = mock.method(ContentCommentModel, "deleteMany", (async () => ({})) as never);
  const likes = mock.method(ContentLikeModel, "deleteMany", (async () => ({})) as never);
  await as(request(app).delete(`/api/v1/deleteContent?id=${id}`));
  assert.equal(chunks.mock.callCount(), 1);
  assert.deepEqual(comments.mock.calls[0].arguments[0], { contentId: id });
  assert.deepEqual(likes.mock.calls[0].arguments[0], { contentId: id });
});

test("DELETE /deleteContent leaves another user's comments and likes alone when nothing was deleted", async () => {
  mock.method(ContentModel, "deleteOne", (async () => ({ deletedCount: 0 })) as never);
  const comments = mock.method(ContentCommentModel, "deleteMany", (async () => ({})) as never);
  const likes = mock.method(ContentLikeModel, "deleteMany", (async () => ({})) as never);
  await as(request(app).delete(`/api/v1/deleteContent?id=${newId()}`));
  assert.equal(comments.mock.callCount() + likes.mock.callCount(), 0);
});
