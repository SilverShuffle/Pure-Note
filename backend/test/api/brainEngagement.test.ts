import "../helpers/env";
import "../helpers/fakeEmbedding";
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import request from "supertest";
import { app } from "../../src/app";
import {
  ContentCommentModel,
  ContentLikeModel,
  ContentModel,
  BrainModel,
  UserModel,
} from "../../src/models";
import { newId, query, tokenFor } from "../helpers/http";

afterEach(() => mock.restoreAll());

const [owner, friend, stranger] = [newId(), newId(), newId()];
const as = (id: unknown, r: request.Test) =>
  r.set("Authorization", `Bearer ${tokenFor(id as string)}`);

const brainId = newId();
const itemId = newId();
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
/** `exists` answers whether the item belongs to the brain's owner. */
const stubItem = (found = true) =>
  mock.method(ContentModel, "exists", (async () => (found ? { _id: itemId } : null)) as never);

const base = (hash: string) => `/api/v1/brain/${hash}`;
const item = (hash: string, rest = "") => `${base(hash)}/content/${itemId}${rest}`;
const get = (url: string, who?: unknown) => {
  const r = request(app).get(url);
  return who ? as(who, r) : r;
};

// ---------- GET /engagement ----------

function stubCounts(likes: object[], comments: object[], mine: object[] = []) {
  const aggregate = (rows: object[]) => (() => Promise.resolve(rows)) as never;
  const likeAgg = mock.method(ContentLikeModel, "aggregate", aggregate(likes));
  const commentAgg = mock.method(ContentCommentModel, "aggregate", aggregate(comments));
  const find = mock.method(ContentLikeModel, "find", (() => query(mine)) as never);
  return { likeAgg, commentAgg, find };
}

test("GET engagement follows the brain's access rules", async () => {
  stubLinks();
  stubCounts([], []);
  assert.equal((await get(base("pub") + "/engagement")).status, 200, "public: anyone");
  assert.equal((await get(base("sh") + "/engagement")).status, 401, "shared: anonymous");
  assert.equal(
    (await get(base("sh") + "/engagement", stranger)).status,
    403,
    "shared: not invited",
  );
  assert.equal((await get(base("sh") + "/engagement", friend)).status, 200, "shared: invited");
  assert.equal((await get(base("missing") + "/engagement")).status, 404);
});

test("GET engagement merges likes, comments and the viewer's own likes per item", async () => {
  stubLinks();
  const other = newId();
  const { likeAgg, find } = stubCounts(
    [
      { _id: itemId, n: 3 },
      { _id: other, n: 1 },
    ],
    [{ _id: itemId, n: 2 }],
    [{ contentId: other }],
  );
  const res = await get(base("pub") + "/engagement", friend);
  assert.equal(res.status, 200);
  assert.equal(res.body.enabled, true);
  assert.equal(res.body.canInteract, true);
  assert.deepEqual(res.body.items[itemId.toString()], { likes: 3, liked: false, comments: 2 });
  assert.deepEqual(res.body.items[other.toString()], { likes: 1, liked: true, comments: 0 });

  const [{ $match }] = likeAgg.mock.calls[0].arguments[0] as any[];
  assert.equal($match.brainId, brainId);
  assert.equal($match.audience, "public", "only what was written for the current audience");
  assert.equal((find.mock.calls[0].arguments[0] as any).userId, friend.toString());
});

test("GET engagement for an anonymous viewer reads counts but can't interact", async () => {
  stubLinks();
  const { find } = stubCounts([{ _id: itemId, n: 1 }], []);
  const res = await get(base("pub") + "/engagement");
  assert.equal(res.body.canInteract, false);
  assert.equal(res.body.items[itemId.toString()].liked, false);
  assert.equal(find.mock.callCount(), 0, "no per-user lookup without a login");
});

test("GET engagement uses the shared audience for shared brains and is empty when switched off", async () => {
  stubLinks();
  const { likeAgg } = stubCounts([], []);
  await get(base("sh") + "/engagement", friend);
  assert.equal((likeAgg.mock.calls[0].arguments[0] as any[])[0].$match.audience, "shared");

  likeAgg.mock.resetCalls();
  for (const hash of ["off", "legacy"]) {
    const res = await get(base(hash) + "/engagement");
    assert.equal(res.status, 200);
    assert.equal(res.body.enabled, false);
    assert.deepEqual(res.body.items, {});
  }
  assert.equal(likeAgg.mock.callCount(), 0, "nothing is read when switched off");
});

// ---------- PUT / DELETE like ----------

function stubLike(count = 1) {
  stubLinks();
  stubItem();
  const updateOne = mock.method(ContentLikeModel, "updateOne", (async () => ({})) as never);
  const deleteOne = mock.method(ContentLikeModel, "deleteOne", (async () => ({})) as never);
  const countDocuments = mock.method(
    ContentLikeModel,
    "countDocuments",
    (async () => count) as never,
  );
  return { updateOne, deleteOne, countDocuments };
}
const put = (hash: string, who?: unknown) => {
  const r = request(app).put(item(hash, "/like"));
  return who ? as(who, r) : r;
};
const unlike = (hash: string, who: unknown) => as(who, request(app).delete(item(hash, "/like")));

test("PUT like needs a login and access to the brain", async () => {
  const { updateOne } = stubLike();
  assert.equal((await put("pub")).status, 403, "anonymous");
  assert.equal((await put("sh", stranger)).status, 403, "not invited");
  assert.equal((await put("missing", friend)).status, 404);
  assert.equal(updateOne.mock.callCount(), 0);
});

test("PUT like is idempotent: one upsert keyed by item, person and audience", async () => {
  const { updateOne } = stubLike(4);
  const res = await put("pub", friend);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { liked: true, likes: 4 });
  const [filter, update, options] = updateOne.mock.calls[0].arguments as any[];
  assert.deepEqual(filter, { contentId: itemId, userId: friend.toString(), audience: "public" });
  assert.deepEqual(update, { $setOnInsert: { brainId } });
  assert.equal(options.upsert, true);

  await put("sh", friend);
  assert.equal((updateOne.mock.calls[1].arguments[0] as any).audience, "shared");
});

test("PUT like survives a double tap that races on the unique index", async () => {
  const { updateOne } = stubLike();
  updateOne.mock.mockImplementation((async () => {
    throw Object.assign(new Error("E11000 duplicate key"), { code: 11000 });
  }) as never);
  assert.equal((await put("pub", friend)).status, 200);

  mock.method(console, "error", () => {}); // hide the expected "db down" log
  updateOne.mock.mockImplementation((async () => {
    throw new Error("db down");
  }) as never);
  assert.equal((await put("pub", friend)).status, 500, "other errors are not swallowed");
});

test("PUT like is refused when likes are off, and for items that aren't the owner's", async () => {
  const { updateOne } = stubLike();
  assert.equal((await put("off", friend)).status, 403);
  assert.equal((await put("legacy", friend)).status, 403);
  stubItem(false);
  assert.equal((await put("pub", friend)).status, 404);
  assert.equal(
    (await as(friend, request(app).put(`${base("pub")}/content/nope/like`))).status,
    400,
  );
  assert.equal(updateOne.mock.callCount(), 0);
});

test("DELETE like only removes the caller's own like, even when likes are off", async () => {
  const { deleteOne } = stubLike(0);
  const res = await unlike("off", friend);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { liked: false, likes: 0 });
  assert.deepEqual(deleteOne.mock.calls[0].arguments[0], {
    contentId: itemId,
    userId: friend.toString(),
    audience: "public",
  });
  assert.equal((await as(friend, request(app).delete(item("pub", "/like")))).status, 200);
  assert.equal((await request(app).delete(item("pub", "/like"))).status, 403, "login required");
});

// ---------- GET comments ----------

const row = (text: string, by: unknown, name = "sam") => ({
  _id: newId(),
  text,
  createdAt: new Date("2026-12-01T10:00:00Z"),
  userId: by ? { _id: by, username: name } : null,
});
function stubFind(rows: object[]) {
  stubLinks();
  stubItem();
  const q = query(rows);
  const find = mock.method(ContentCommentModel, "find", ((f: any) =>
    f.parentId ? query([]) : q) as never);
  return { q, find };
}

test("GET comments follows the brain's access rules and never leaks when blocked", async () => {
  stubFind([row("secret comment", friend)]);
  const url = (hash: string) => item(hash, "/comments");
  assert.equal((await get(url("pub"))).status, 200);
  assert.equal((await get(url("sh"))).status, 401);
  assert.equal((await get(url("sh"), stranger)).status, 403);
  assert.equal((await get(url("sh"), friend)).status, 200);
  assert.ok(!JSON.stringify((await get(url("sh"), stranger)).body).includes("secret comment"));
});

test("GET comments is empty (and reads nothing) when switched off", async () => {
  const { find } = stubFind([row("hi", friend)]);
  for (const hash of ["off", "legacy"]) {
    const res = await get(item(hash, "/comments"));
    assert.equal(res.status, 200);
    assert.equal(res.body.enabled, false);
    assert.deepEqual(res.body.comments, []);
  }
  assert.equal(find.mock.callCount(), 0);
});

test("GET comments returns newest first with author info, scoped to brain, item and audience", async () => {
  const newest = row("second", owner, "boss");
  const older = row("first", friend, "sam");
  const { find, q } = stubFind([newest, older]);
  const res = await get(item("sh", "/comments"), friend);

  assert.deepEqual(
    res.body.comments.map((c: any) => c.text),
    ["second", "first"],
  );
  const [second, first] = res.body.comments;
  assert.equal(second.fromOwner, true);
  assert.equal(first.mine, true);
  assert.equal(res.body.canPost, true);
  assert.equal(res.body.viewerIsOwner, false);

  const filter = find.mock.calls[0].arguments[0] as any;
  assert.equal(filter.brainId, brainId);
  assert.equal(filter.contentId.toString(), itemId.toString());
  assert.equal(filter.audience, "shared");
  assert.deepEqual(q.calls.sort[0], { _id: -1 });
});

test("GET comments pages with ?before, reports hasMore and rejects malformed cursors", async () => {
  const { find, q } = stubFind(Array.from({ length: 3 }, (_, i) => row(`c${i}`, friend)));
  const res = await get(item("pub", "/comments?limit=2"));
  assert.equal(res.body.comments.length, 2);
  assert.equal(res.body.hasMore, true);
  assert.equal(q.calls.limit[0], 3);

  const cursor = newId().toString();
  await get(item("pub", `/comments?before=${cursor}`));
  assert.equal((find.mock.calls.at(-2)!.arguments[0] as any)._id.$lt.toString(), cursor);

  for (const bad of ["?before=nope", "?before=a&before=b"])
    assert.equal((await get(item("pub", `/comments${bad}`))).status, 400, bad);

  await get(item("pub", "/comments?limit=9999"));
  assert.equal(q.calls.limit[0], 51, "clamped to the maximum page");
});

// ---------- POST comment ----------

function stubPost() {
  stubLinks();
  stubItem();
  const create = mock.method(ContentCommentModel, "create", (async (doc: any) => ({
    _id: newId(),
    createdAt: new Date(),
    ...doc,
  })) as never);
  mock.method(UserModel, "findById", (() => query({ _id: friend, username: "sam" })) as never);
  return create;
}
const post = (hash: string, who: unknown, body: unknown) =>
  as(who, request(app).post(item(hash, "/comments"))).send(body as object);

test("POST comment needs a login", async () => {
  const create = stubPost();
  const res = await request(app).post(item("pub", "/comments")).send({ text: "hi" });
  assert.equal(res.status, 403);
  assert.equal(create.mock.callCount(), 0);
});

test("POST comment saves a trimmed comment for the viewer, tagged with item and audience", async () => {
  const create = stubPost();
  const res = await post("pub", friend, { text: "  nice find \n" });
  assert.equal(res.status, 201);
  assert.equal(res.body.text, "nice find");
  assert.equal(res.body.mine, true);
  assert.equal(res.body.user.username, "sam");
  assert.deepEqual(create.mock.calls[0].arguments[0], {
    brainId,
    contentId: itemId,
    audience: "public",
    userId: friend.toString(),
    text: "nice find",
  });
  await post("sh", friend, { text: "psst" });
  assert.equal((create.mock.calls[1].arguments[0] as any).audience, "shared");
});

test("POST comment refuses strangers, brains with it switched off and foreign items", async () => {
  const create = stubPost();
  assert.equal((await post("sh", stranger, { text: "hi" })).status, 403);
  assert.equal((await post("off", friend, { text: "hi" })).status, 403);
  assert.equal((await post("legacy", friend, { text: "hi" })).status, 403);
  assert.equal((await post("missing", friend, { text: "hi" })).status, 404);
  stubItem(false);
  assert.equal((await post("pub", friend, { text: "hi" })).status, 404);
  assert.equal(create.mock.callCount(), 0);
});

test("POST comment rejects empty, oversized and non-string text with 400", async () => {
  const create = stubPost();
  const cases: [string, unknown][] = [
    ["no body", {}],
    ["blank", { text: "   " }],
    ["too long", { text: "x".repeat(501) }],
    ["number", { text: 5 }],
    ["NoSQL operator", { text: { $ne: null } }],
  ];
  for (const [name, body] of cases)
    assert.equal((await post("pub", friend, body)).status, 400, name);
  assert.equal(
    (await post("pub", friend, { text: "x".repeat(500) })).status,
    201,
    "exactly the limit",
  );
  assert.equal(create.mock.callCount(), 1);
});

// ---------- DELETE comment ----------

function stubDelete(deletedCount = 1) {
  stubLinks();
  mock.method(ContentCommentModel, "deleteMany", (async () => ({})) as never);
  return mock.method(ContentCommentModel, "deleteOne", (async () => ({ deletedCount })) as never);
}
const commentUrl = (hash: string, id: string) => item(hash, `/comments/${id}`);
const del = (hash: string, who: unknown, id: string) =>
  as(who, request(app).delete(commentUrl(hash, id)));

test("DELETE comment: authors may delete only their own comment", async () => {
  const deleteOne = stubDelete();
  const id = newId().toString();
  assert.equal((await del("pub", friend, id)).status, 200);
  const filter = deleteOne.mock.calls[0].arguments[0] as any;
  assert.equal(filter._id.toString(), id);
  assert.equal(filter.brainId, brainId, "scoped to this brain");
  assert.equal(filter.contentId.toString(), itemId.toString(), "scoped to this item");
  assert.equal(filter.userId, friend.toString(), "scoped to the caller's own comments");
});

test("DELETE comment: the brain owner can remove anyone's comment", async () => {
  const deleteOne = stubDelete();
  assert.equal((await del("pub", owner, newId().toString())).status, 200);
  assert.ok(!("userId" in (deleteOne.mock.calls[0].arguments[0] as object)));
});

test("DELETE comment: 404 when nothing matched, 400 for bad ids, login and access required", async () => {
  const deleteOne = stubDelete(0);
  assert.equal((await del("pub", friend, newId().toString())).status, 404);
  assert.equal((await del("pub", friend, "nope")).status, 400);
  assert.equal(
    (await as(friend, request(app).delete(`${base("pub")}/content/nope/comments/${newId()}`)))
      .status,
    400,
  );
  assert.equal((await request(app).delete(commentUrl("pub", newId().toString()))).status, 403);
  const calls = deleteOne.mock.callCount();
  assert.equal((await del("sh", stranger, newId().toString())).status, 403);
  assert.equal(deleteOne.mock.callCount(), calls, "nothing is deleted without access");
});

// ---------- replies ----------

test("POST reply to a reply joins the top-level thread", async () => {
  const create = stubPost();
  const root = newId();
  mock.method(ContentCommentModel, "findOne", (() =>
    query({ _id: newId(), parentId: root })) as never);
  const res = await post("pub", friend, { text: "agreed", parentId: newId().toString() });
  assert.equal(res.status, 201);
  assert.equal(res.body.parentId, root.toString());
  assert.equal((create.mock.calls[0].arguments[0] as any).parentId, root);
});

test("POST reply to a missing comment is a 404", async () => {
  const create = stubPost();
  mock.method(ContentCommentModel, "findOne", (() => query(null)) as never);
  const res = await post("pub", friend, { text: "hi", parentId: newId().toString() });
  assert.equal(res.status, 404);
  assert.equal(create.mock.callCount(), 0);
});
