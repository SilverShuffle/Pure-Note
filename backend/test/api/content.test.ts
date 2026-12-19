import "../helpers/env";
import "../helpers/fakeEmbedding";
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import request from "supertest";
import { app } from "../../src/app";
import {
  ContentChunkModel,
  ContentCommentModel,
  ContentLikeModel,
  ContentModel,
} from "../../src/models";
import { newId, query, tokenFor } from "../helpers/http";

afterEach(() => mock.restoreAll());

const me = newId();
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
    ["unsupported website", { link: "https://example.com/article" }, /Unsupported link/],
    ["non-http link", { link: "javascript:alert(1)" }, /Unsupported link/],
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
});

test("GET /contents only lists the caller's items and never returns embeddings", async () => {
  const q = query([{ title: "mine" }]);
  const find = mock.method(ContentModel, "find", (() => q) as never);
  const res = await as(request(app).get("/api/v1/contents"));
  assert.equal(res.status, 200);
  assert.equal(String((find.mock.calls[0].arguments[0] as any).userId), me.toString());
  assert.equal(q.calls.select[0], "-embedding");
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
