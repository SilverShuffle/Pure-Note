import "../helpers/env";
import "../helpers/fakeEmbedding";
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import request from "supertest";
import { app } from "../../src/app";
import { ContentChunkModel, ContentModel, LinkModel } from "../../src/models";
import { newId, query, tokenFor } from "../helpers/http";

afterEach(() => mock.restoreAll());

test("GET /search needs a login when no brain hash is given", async () => {
  assert.equal((await request(app).get("/api/v1/search?q=rust")).status, 401);
});

test("GET /search on a shared brain: anonymous 401, stranger 403, invited friend 200", async () => {
  const [owner, friend, stranger] = [newId(), newId(), newId()];
  mock.method(LinkModel, "findOne", (() =>
    query({ hash: "sh", userId: owner, visibility: "shared", sharedWith: [friend] })) as never);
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
  mock.method(LinkModel, "findOne", (() =>
    query({ hash: "pub", userId: owner, visibility: "public", sharedWith: [] })) as never);
  const agg = mock.method(ContentChunkModel, "aggregate", (async () => []) as never);
  mock.method(ContentModel, "find", (() => query([])) as never);

  await request(app)
    .get("/api/v1/search?q=rust&hash=pub")
    .set("Authorization", `Bearer ${tokenFor(viewer)}`);

  const stage = (agg.mock.calls[0].arguments[0] as any[])[0].$vectorSearch;
  assert.equal(String(stage.filter.userId), owner.toString());
});
