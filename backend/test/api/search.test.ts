import "../helpers/env";
import "../helpers/fakeEmbedding";
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import request from "supertest";
import { app } from "../../src/app";
import { ContentChunkModel, ContentModel, BrainModel } from "../../src/models";
import { brainDoc, stubBrains } from "../helpers/fakeBrains";
import { newId, query, tokenFor } from "../helpers/http";

afterEach(() => mock.restoreAll());

test("GET /search needs a login when no brain hash is given", async () => {
  assert.equal((await request(app).get("/api/v1/search?q=rust")).status, 401);
});

test("GET /search on a shared brain: anonymous 401, stranger 403, invited friend 200", async () => {
  const [owner, friend, stranger] = [newId(), newId(), newId()];
  stubBrains([brainDoc({ userId: owner, hash: "sh", visibility: "shared", sharedWith: [friend] })]);
  mock.method(ContentChunkModel, "aggregate", (async () => []) as never);
  mock.method(ContentModel, "find", (() => query([])) as never);

  const get = (who?: unknown) => {
    const r = request(app).get("/api/v1/search?q=rust&hash=sh");
    return who ? r.set("Authorization", `Bearer ${tokenFor(who as string)}`) : r;
  };
  assert.equal((await get()).status, 401);
  assert.equal((await get(stranger)).status, 403);
  assert.equal((await get(friend)).status, 200);
});

test("GET /search searches the BRAIN OWNER's data when viewing a brain, not the viewer's", async () => {
  const [owner, viewer] = [newId(), newId()];
  const shared = brainDoc({ userId: owner, hash: "pub", visibility: "public" });
  stubBrains([shared, brainDoc({ userId: viewer, isDefault: true })]);
  const agg = mock.method(ContentChunkModel, "aggregate", (async () => []) as never);
  mock.method(ContentModel, "find", (() => query([])) as never);

  await request(app)
    .get("/api/v1/search?q=rust&hash=pub")
    .set("Authorization", `Bearer ${tokenFor(viewer)}`);

  const stage = (agg.mock.calls[0].arguments[0] as any[])[0].$vectorSearch;
  assert.equal(String(stage.filter.userId), owner.toString());
  assert.equal(String(stage.filter.brainId), shared._id.toString());
});

test("GET /search only looks inside the brain it was asked about", async () => {
  const me = newId();
  const [first, second] = [
    brainDoc({ userId: me, isDefault: true }),
    brainDoc({ userId: me, brainName: "Work" }),
  ];
  stubBrains([first, second]);
  const agg = mock.method(ContentChunkModel, "aggregate", (async () => []) as never);
  const find = mock.method(ContentModel, "find", (() => query([])) as never);
  const get = (qs: string) =>
    request(app)
      .get(`/api/v1/search?q=rust${qs}`)
      .set("Authorization", `Bearer ${tokenFor(me)}`);
  const searchedBrain = () =>
    String((agg.mock.calls.at(-1)!.arguments[0] as any[])[0].$vectorSearch.filter.brainId);

  assert.equal((await get(`&brainId=${second._id}`)).status, 200);
  assert.equal(searchedBrain(), second._id.toString());
  for (const call of find.mock.calls)
    assert.equal(String((call.arguments[0] as any).brainId), second._id.toString());

  await get(""); // no brainId: the default brain
  assert.equal(searchedBrain(), first._id.toString());
});

test("GET /search refuses another user's brainId and a malformed one", async () => {
  const [me, other] = [newId(), newId()];
  const theirs = brainDoc({ userId: other });
  stubBrains([brainDoc({ userId: me, isDefault: true }), theirs]);
  const agg = mock.method(ContentChunkModel, "aggregate", (async () => []) as never);
  const get = (id: string) =>
    request(app)
      .get(`/api/v1/search?q=rust&brainId=${id}`)
      .set("Authorization", `Bearer ${tokenFor(me)}`);

  assert.equal((await get(theirs._id.toString())).status, 404);
  assert.equal((await get("not-an-id")).status, 400);
  assert.equal(agg.mock.callCount(), 0, "nothing is searched for a brain the caller doesn't own");
});

test("GET /search can't reach a private brain through its (absent) link", async () => {
  const owner = newId();
  stubBrains([brainDoc({ userId: owner, visibility: "private" })]);
  assert.equal((await request(app).get("/api/v1/search?q=rust&hash=anything")).status, 404);
});
