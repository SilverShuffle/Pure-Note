import "../helpers/env";
import "../helpers/fakeEmbedding";
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import request from "supertest";
import { app } from "../../src/app";
import {
  BrainModel,
  ChatMessageModel,
  CollectionModel,
  ContentChunkModel,
  ContentCommentModel,
  ContentLikeModel,
  ContentModel,
  UserModel,
} from "../../src/models";
import { MAX_BRAINS_PER_USER } from "../../src/models/brain.model";
import { brainDoc, stubBrains } from "../helpers/fakeBrains";
import { newId, query, tokenFor } from "../helpers/http";

afterEach(() => mock.restoreAll());

const [owner, friend, stranger] = [newId(), newId(), newId()];
const as = (id: unknown, r: request.Test) =>
  r.set("Authorization", `Bearer ${tokenFor(id as string)}`);
const ids = (n: number) => Array.from({ length: n }, () => newId().toString());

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

// ---------- GET /brains ----------

test("GET /brains lists the caller's brains with item counts, and never recipients", async () => {
  const mine = brainDoc({ userId: owner, brainName: "Main", isDefault: true });
  const work = brainDoc({
    userId: owner,
    brainName: "Work",
    hash: "abc",
    visibility: "shared",
    sharedWith: [friend],
    chatEnabled: true,
  });
  stubBrains([mine]); // the default brain exists, so nothing needs creating
  const find = mock.method(BrainModel, "find", (() => query([mine, work])) as never);
  mock.method(ContentModel, "aggregate", (async () => [{ _id: work._id, n: 4 }]) as never);

  const res = await as(owner, request(app).get("/api/v1/brains"));

  assert.equal(res.status, 200);
  assert.deepEqual(find.mock.calls[0].arguments[0], { userId: owner.toString() });
  assert.deepEqual(
    res.body.map((b: any) => [b.brainName, b.type, b.itemCount, b.isDefault]),
    [
      ["Main", "private", 0, true],
      ["Work", "shared", 4, false],
    ],
  );
  assert.equal(res.body[0].hash, "", "a private brain has no link");
  assert.equal(res.body[1].hash, "abc");
  assert.equal(res.body[1].chatEnabled, true);
  assert.ok(!JSON.stringify(res.body).includes("sharedWith"));
});

test("GET /brains counts only the caller's content", async () => {
  stubBrains([brainDoc({ userId: owner, isDefault: true })]);
  mock.method(BrainModel, "find", (() => query([])) as never);
  const agg = mock.method(ContentModel, "aggregate", (async () => []) as never);
  await as(owner, request(app).get("/api/v1/brains"));
  const match = (agg.mock.calls[0].arguments[0] as any[])[0].$match;
  assert.equal(String(match.userId), owner.toString());
});

test("GET /brains gives a user with no brain a private default one, and moves old content into it", async () => {
  // Nothing exists yet: no default brain, no old share link.
  mock.method(BrainModel, "findOne", (() => query(null)) as never);
  mock.method(BrainModel, "findOneAndUpdate", (async () => null) as never);
  const created = brainDoc({ userId: owner, isDefault: true });
  const create = mock.method(BrainModel, "create", (async () => created) as never);
  const oldItem = { _id: newId(), link: "https://youtu.be/abc123", title: "old" };
  mock.method(ContentModel, "find", (() => query([oldItem])) as never);
  const bulk = mock.method(ContentModel, "bulkWrite", (async () => ({})) as never);
  const chunks = mock.method(ContentChunkModel, "updateMany", (async () => ({})) as never);
  const collections = mock.method(CollectionModel, "updateMany", (async () => ({})) as never);
  mock.method(BrainModel, "find", (() => query([created])) as never);
  mock.method(ContentModel, "aggregate", (async () => []) as never);

  const res = await as(owner, request(app).get("/api/v1/brains"));

  assert.equal(res.status, 200);
  const made = create.mock.calls[0].arguments[0] as any;
  assert.equal(made.visibility, "private");
  assert.equal(made.isDefault, true);
  assert.equal(String(made.userId), owner.toString());
  assert.equal(made.hash, undefined, "private brains have no link");

  const ops = bulk.mock.calls[0].arguments[0] as any[];
  assert.equal(String(ops[0].updateOne.update.$set.brainId), created._id.toString());
  assert.match(
    ops[0].updateOne.update.$set.dedupeKey,
    /^link:https:\/\/youtube\.com\/watch\?v=abc123$/,
  );
  for (const stub of [chunks, collections])
    assert.deepEqual(stub.mock.calls[0].arguments[1], { $set: { brainId: created._id } });
});

test("an old share link becomes the default brain and keeps its hash", async () => {
  const oldLink = brainDoc({
    userId: owner,
    hash: "legacy",
    brainName: "Old name",
    chatEnabled: true,
  });
  delete oldLink.visibility;
  mock.method(BrainModel, "findOne", (() => query(null)) as never); // no default yet
  const promote = mock.method(BrainModel, "findOneAndUpdate", (async () => ({
    ...oldLink,
    isDefault: true,
  })) as never);
  const create = mock.method(BrainModel, "create", (async () => ({})) as never);
  mock.method(ContentModel, "find", (() => query([])) as never);
  mock.method(ContentChunkModel, "updateMany", (async () => ({})) as never);
  mock.method(CollectionModel, "updateMany", (async () => ({})) as never);
  mock.method(BrainModel, "find", (() => query([{ ...oldLink, isDefault: true }])) as never);
  mock.method(ContentModel, "aggregate", (async () => []) as never);

  const res = await as(owner, request(app).get("/api/v1/brains"));

  assert.equal(create.mock.callCount(), 0, "no second brain is made");
  assert.deepEqual(promote.mock.calls[0].arguments[0], { userId: owner.toString() });
  assert.deepEqual((promote.mock.calls[0].arguments[1] as any).$set, { isDefault: true });
  assert.equal(res.body[0].hash, "legacy");
  assert.equal(res.body[0].type, "public", "it was a public link before brains existed");
});

// ---------- POST /brains ----------

const createBrain = (body: object, who: unknown = owner) =>
  as(who, request(app).post("/api/v1/brains")).send(body);

test("POST /brains rejects a bad name with 400 and creates nothing", async () => {
  const create = mock.method(BrainModel, "create", (async () => ({})) as never);
  stubBrains([brainDoc({ userId: owner, isDefault: true })]);
  for (const [name, body] of [
    ["no name", {}],
    ["blank name", { brainName: "   " }],
    ["name over 80 chars", { brainName: "n".repeat(81) }],
    ["not a string", { brainName: { $ne: null } }],
  ] as [string, object][])
    assert.equal((await createBrain(body)).status, 400, name);
  assert.equal(create.mock.callCount(), 0);
});

test("POST /brains makes a new PRIVATE, non-default brain owned by the caller", async () => {
  stubBrains([brainDoc({ userId: owner, isDefault: true })]);
  mock.method(BrainModel, "countDocuments", (async () => 1) as never);
  const create = mock.method(BrainModel, "create", (async (doc: any) => ({
    _id: newId(),
    ...doc,
  })) as never);

  const res = await createBrain({
    brainName: "  Recipes ",
    // none of this may be accepted from the client
    visibility: "public",
    userId: stranger.toString(),
    isDefault: true,
    hash: "mine",
  });

  assert.equal(res.status, 201);
  const saved = create.mock.calls[0].arguments[0] as any;
  assert.equal(saved.brainName, "Recipes");
  assert.equal(saved.visibility, "private");
  assert.equal(saved.userId, owner.toString());
  assert.equal(saved.isDefault, false);
  assert.equal(saved.hash, undefined);
  assert.deepEqual(saved.sharedWith, []);
  assert.equal(res.body.brain.type, "private");
  assert.equal(res.body.brain.itemCount, 0);
});

test("POST /brains stops at the per-user limit", async () => {
  stubBrains([brainDoc({ userId: owner, isDefault: true })]);
  mock.method(BrainModel, "countDocuments", (async () => MAX_BRAINS_PER_USER) as never);
  const create = mock.method(BrainModel, "create", (async () => ({})) as never);
  const res = await createBrain({ brainName: "One too many" });
  assert.equal(res.status, 400);
  assert.match(res.body.message, new RegExp(`up to ${MAX_BRAINS_PER_USER}`));
  assert.equal(create.mock.callCount(), 0);
});

// ---------- PUT /brains/:id ----------

test("PUT /brains/:id renames only the caller's own brain", async () => {
  const id = newId();
  const update = mock.method(BrainModel, "findOneAndUpdate", (async () =>
    brainDoc({ _id: id, userId: owner, brainName: "New" })) as never);
  const res = await as(owner, request(app).put(`/api/v1/brains/${id}`)).send({
    brainName: " New ",
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.brain.brainName, "New");
  const [filter, change] = update.mock.calls[0].arguments as any[];
  assert.deepEqual(filter, { _id: id, userId: owner.toString() });
  assert.deepEqual(change, { $set: { brainName: "New" } });
});

test("PUT /brains/:id: someone else's brain is a 404, a bad id or name is a 400", async () => {
  mock.method(BrainModel, "findOneAndUpdate", (async () => null) as never);
  const put = (id: string, body: object) =>
    as(owner, request(app).put(`/api/v1/brains/${id}`)).send(body);
  assert.equal((await put(newId().toString(), { brainName: "x" })).status, 404);
  assert.equal((await put("nope", { brainName: "x" })).status, 400);
  assert.equal((await put(newId().toString(), { brainName: "" })).status, 400);
});

// ---------- DELETE /brains/:id ----------

function stubBrainDeletion() {
  return {
    brain: mock.method(BrainModel, "deleteOne", (async () => ({})) as never),
    content: mock.method(ContentModel, "deleteMany", (async () => ({})) as never),
    chunks: mock.method(ContentChunkModel, "deleteMany", (async () => ({})) as never),
    collections: mock.method(CollectionModel, "deleteMany", (async () => ({})) as never),
    promote: mock.method(BrainModel, "findOneAndUpdate", (async () => ({})) as never),
    ...stubActivityPurge(),
  };
}

test("DELETE /brains/:id removes the brain and everything in it, and nothing else", async () => {
  const [keep, doomed] = [
    brainDoc({ userId: owner, isDefault: true }),
    brainDoc({ userId: owner, brainName: "Old" }),
  ];
  stubBrains([keep, doomed]);
  mock.method(BrainModel, "countDocuments", (async () => 2) as never);
  const gone = stubBrainDeletion();

  const res = await as(owner, request(app).delete(`/api/v1/brains/${doomed._id}`));

  assert.equal(res.status, 200);
  const brainId = doomed._id;
  for (const stub of [
    gone.content,
    gone.chunks,
    gone.collections,
    gone.chat,
    gone.comments,
    gone.likes,
  ])
    assert.deepEqual(stub.mock.calls[0].arguments[0], { brainId });
  assert.deepEqual(gone.brain.mock.calls[0].arguments[0], {
    _id: brainId,
    userId: owner.toString(),
  });
  assert.equal(gone.promote.mock.callCount(), 0, "the default brain stays the default");
});

test("DELETE /brains/:id on the default brain hands the role to the oldest remaining brain", async () => {
  const [def, other] = [brainDoc({ userId: owner, isDefault: true }), brainDoc({ userId: owner })];
  stubBrains([def, other]);
  mock.method(BrainModel, "countDocuments", (async () => 2) as never);
  const gone = stubBrainDeletion();

  assert.equal((await as(owner, request(app).delete(`/api/v1/brains/${def._id}`))).status, 200);
  const [filter, change, options] = gone.promote.mock.calls[0].arguments as any[];
  assert.deepEqual(filter, { userId: owner.toString() });
  assert.deepEqual(change, { $set: { isDefault: true } });
  assert.deepEqual(options.sort, { _id: 1 });
});

test("DELETE /brains/:id refuses to delete the last brain", async () => {
  const only = brainDoc({ userId: owner, isDefault: true });
  stubBrains([only]);
  mock.method(BrainModel, "countDocuments", (async () => 1) as never);
  const gone = stubBrainDeletion();

  const res = await as(owner, request(app).delete(`/api/v1/brains/${only._id}`));
  assert.equal(res.status, 400);
  assert.match(res.body.message, /at least one brain/);
  assert.equal(gone.content.mock.callCount() + gone.brain.mock.callCount(), 0);
});

test("DELETE /brains/:id on someone else's brain is a 404 and deletes nothing", async () => {
  const theirs = brainDoc({ userId: stranger });
  stubBrains([theirs, brainDoc({ userId: owner, isDefault: true })]);
  const gone = stubBrainDeletion();

  assert.equal((await as(owner, request(app).delete(`/api/v1/brains/${theirs._id}`))).status, 404);
  assert.equal((await as(owner, request(app).delete("/api/v1/brains/nope"))).status, 400);
  assert.equal(gone.content.mock.callCount(), 0);
  assert.equal(gone.chat.mock.callCount(), 0, "their chat is untouched too");
  assert.equal(gone.brain.mock.callCount(), 0);
});

// ---------- POST /brains/:id/share ----------

function stubShare(brain = brainDoc({ userId: owner, isDefault: true }), existingUsers = Infinity) {
  stubBrains([brain]);
  const updateOne = mock.method(BrainModel, "updateOne", (async () => ({})) as never);
  mock.method(UserModel, "countDocuments", (async ({ _id }: any) =>
    Math.min(_id.$in.length, existingUsers)) as never);
  stubActivityPurge(); // going private -> shared clears the shared audience's chat
  return { brain, updateOne };
}
const share = (brainId: unknown, body: object, who: unknown = owner) =>
  as(who, request(app).post(`/api/v1/brains/${brainId}/share`)).send(body);

test("POST /brains/:id/share rejects invalid input with 400 and writes nothing", async () => {
  const { brain, updateOne } = stubShare();
  const cases: [string, object][] = [
    ["'private' is not a way to share (use DELETE)", { visibility: "private" }],
    ["missing visibility", {}],
    ["unknown visibility", { visibility: "friends" }],
    ["shared with nobody", { visibility: "shared", sharedWith: [] }],
    ["shared with only yourself", { visibility: "shared", sharedWith: [owner.toString()] }],
    ["malformed user id", { visibility: "shared", sharedWith: ["nope"] }],
    ["NoSQL operator instead of an id", { visibility: "shared", sharedWith: [{ $ne: null }] }],
    ["101 recipients", { visibility: "shared", sharedWith: ids(101) }],
  ];
  for (const [name, body] of cases) assert.equal((await share(brain._id, body)).status, 400, name);
  assert.equal((await share("nope", { visibility: "public" })).status, 400, "malformed brain id");
  assert.equal(updateOne.mock.callCount(), 0);
});

test("POST /brains/:id/share rejects recipients that don't exist", async () => {
  const { brain, updateOne } = stubShare(undefined, 0);
  const res = await share(brain._id, { visibility: "shared", sharedWith: [friend.toString()] });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /no longer exist/);
  assert.equal(updateOne.mock.callCount(), 0);
});

test("POST /brains/:id/share (shared): de-duplicates recipients, removes the owner, makes a link", async () => {
  const { brain, updateOne } = stubShare();
  const res = await share(brain._id, {
    visibility: "shared",
    sharedWith: [friend.toString(), friend.toString(), owner.toString()],
  });
  assert.equal(res.status, 200);
  const [filter, update] = updateOne.mock.calls[0].arguments as any[];
  assert.deepEqual(filter, { _id: brain._id, userId: owner.toString() });
  assert.equal(update.$set.visibility, "shared");
  assert.deepEqual(update.$set.sharedWith, [friend.toString()]);
  assert.match(update.$set.hash, /^[a-f0-9]{10}$/, "the first share creates the link");
  assert.ok(!("chatEnabled" in update.$set), "chat stays as it was when the client says nothing");
});

test("POST /brains/:id/share keeps the existing link and applies the chat switch", async () => {
  const { brain, updateOne } = stubShare(
    brainDoc({ userId: owner, isDefault: true, hash: "keepme", visibility: "public" }),
  );
  await share(brain._id, { visibility: "public", chatEnabled: true });
  const update = (updateOne.mock.calls[0].arguments[1] as any).$set;
  assert.equal(update.hash, "keepme", "links shared before keep working");
  assert.equal(update.chatEnabled, true);
});

test("POST /brains/:id/share (public) ignores any sharedWith list", async () => {
  const { brain, updateOne } = stubShare();
  await share(brain._id, { visibility: "public", sharedWith: [friend.toString()] });
  assert.deepEqual((updateOne.mock.calls[0].arguments[1] as any).$set.sharedWith, []);
});

test("POST /brains/:id/share can't share another user's brain, or one that doesn't exist", async () => {
  const theirs = brainDoc({ userId: stranger });
  const { updateOne } = stubShare();
  stubBrains([theirs, brainDoc({ userId: owner, isDefault: true })]);
  assert.equal((await share(theirs._id, { visibility: "public" })).status, 404);
  assert.equal((await share(newId(), { visibility: "public" })).status, 404);
  assert.equal(updateOne.mock.callCount(), 0);
});

test("POST /brains/:id/share: going to 'shared' starts a clean slate for the shared audience only", async () => {
  const toShared = { visibility: "shared", sharedWith: [friend.toString()] };
  const run = async (existing: Partial<ReturnType<typeof brainDoc>>, body: object) => {
    mock.restoreAll();
    const brain = brainDoc({ userId: owner, ...existing });
    stubBrains([brain]);
    mock.method(BrainModel, "updateOne", (async () => ({})) as never);
    mock.method(UserModel, "countDocuments", (async ({ _id }: any) => _id.$in.length) as never);
    const purged = stubActivityPurge();
    assert.equal((await share(brain._id, body)).status, 200);
    return { purged, brainId: brain._id };
  };

  // public -> shared: what an earlier group said must not reach the new group.
  let { purged, brainId } = await run({ hash: "h", visibility: "public" }, toShared);
  for (const stub of Object.values(purged))
    assert.deepEqual(stub.mock.calls[0].arguments[0], { brainId, audience: "shared" });

  // private -> shared
  ({ purged } = await run({ visibility: "private" }, toShared));
  assert.equal(purged.chat.mock.callCount(), 1);

  // shared -> shared (e.g. adding a person) keeps the conversation
  ({ purged } = await run({ hash: "h", visibility: "shared" }, toShared));
  assert.equal(purged.chat.mock.callCount(), 0);

  // shared -> public purges nothing
  ({ purged } = await run({ hash: "h", visibility: "shared" }, { visibility: "public" }));
  assert.equal(purged.chat.mock.callCount(), 0);
});

// ---------- DELETE /brains/:id/share ----------

test("DELETE /brains/:id/share makes the brain private, drops its link and everything said in it", async () => {
  const brain = brainDoc({
    userId: owner,
    hash: "gone",
    visibility: "shared",
    sharedWith: [friend],
    chatEnabled: true,
  });
  stubBrains([brain]);
  const updateOne = mock.method(BrainModel, "updateOne", (async () => ({})) as never);
  const purged = stubActivityPurge();

  const res = await as(owner, request(app).delete(`/api/v1/brains/${brain._id}/share`));

  assert.equal(res.status, 200);
  const [filter, update] = updateOne.mock.calls[0].arguments as any[];
  assert.deepEqual(filter, { _id: brain._id, userId: owner.toString() });
  assert.deepEqual(update.$set, { visibility: "private", sharedWith: [], chatEnabled: false });
  assert.deepEqual(update.$unset, { hash: "" });
  for (const stub of Object.values(purged))
    assert.deepEqual(stub.mock.calls[0].arguments[0], { brainId: brain._id }, "whole room");
});

test("DELETE /brains/:id/share on someone else's brain changes and purges nothing", async () => {
  const theirs = brainDoc({ userId: stranger, hash: "h", visibility: "public" });
  stubBrains([theirs]);
  const updateOne = mock.method(BrainModel, "updateOne", (async () => ({})) as never);
  const purged = stubActivityPurge();

  assert.equal(
    (await as(owner, request(app).delete(`/api/v1/brains/${theirs._id}/share`))).status,
    404,
  );
  assert.equal(updateOne.mock.callCount(), 0);
  assert.equal(purged.chat.mock.callCount(), 0);
});

// ---------- GET /brains/:id/share ----------

test("GET /brains/:id/share returns that brain's settings with its recipients (shared only)", async () => {
  const shared = brainDoc({
    userId: owner,
    hash: "h",
    visibility: "shared",
    sharedWith: [friend],
    chatEnabled: true,
  });
  const priv = brainDoc({ userId: owner, visibility: "private", sharedWith: [friend] });
  stubBrains([shared, priv]);

  const a = await as(owner, request(app).get(`/api/v1/brains/${shared._id}/share`));
  assert.equal(a.status, 200);
  assert.equal(a.body.type, "shared");
  assert.equal(a.body.hash, "h");
  assert.equal(a.body.chatEnabled, true);
  assert.equal(a.body.sharedWith.length, 1);

  const b = await as(owner, request(app).get(`/api/v1/brains/${priv._id}/share`));
  assert.equal(b.body.type, "private");
  assert.equal(b.body.hash, "");
  assert.deepEqual(b.body.sharedWith, [], "a private brain shows nobody");
  assert.equal(b.body.chatEnabled, false);

  const theirs = brainDoc({ userId: stranger });
  stubBrains([theirs]);
  assert.equal(
    (await as(owner, request(app).get(`/api/v1/brains/${theirs._id}/share`))).status,
    404,
  );
});
