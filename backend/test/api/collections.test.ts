import "../helpers/env";
import "../helpers/fakeEmbedding";
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import request from "supertest";
import { app } from "../../src/app";
import { CollectionModel } from "../../src/models";
import { brainDoc, stubBrains } from "../helpers/fakeBrains";
import { newId, query, tokenFor } from "../helpers/http";

afterEach(() => mock.restoreAll());

const me = newId();
const main = brainDoc({ userId: me, isDefault: true });
const work = brainDoc({ userId: me, brainName: "Work" });
const as = (r: request.Test) => r.set("Authorization", `Bearer ${tokenFor(me)}`);

test("GET /collections lists the collections of one brain only", async () => {
  stubBrains([main, work]);
  const find = mock.method(CollectionModel, "find", (() => query([])) as never);
  await as(request(app).get(`/api/v1/collections?brainId=${work._id}`));
  assert.equal(String((find.mock.calls[0].arguments[0] as any).brainId), work._id.toString());
  await as(request(app).get("/api/v1/collections"));
  assert.equal(String((find.mock.calls[1].arguments[0] as any).brainId), main._id.toString());
});

test("POST /collections creates the collection inside the named brain", async () => {
  stubBrains([main, work]);
  mock.method(CollectionModel, "countDocuments", (async () => 0) as never);
  const create = mock.method(CollectionModel, "create", (async (d: any) => ({
    _id: newId(),
    ...d,
  })) as never);
  const res = await as(request(app).post("/api/v1/collections")).send({
    name: "Reading",
    brainId: work._id.toString(),
  });
  assert.equal(res.status, 201);
  const saved = create.mock.calls[0].arguments[0] as any;
  assert.equal(String(saved.brainId), work._id.toString());
  assert.equal(saved.nameKey, "reading");
});

test("POST /collections: a name taken in this brain is a 409, another user's brain a 404", async () => {
  const theirs = brainDoc({ userId: newId() });
  stubBrains([main, theirs]);
  mock.method(CollectionModel, "countDocuments", (async () => 0) as never);
  mock.method(CollectionModel, "create", (async () => {
    throw Object.assign(new Error("dup"), { code: 11000 });
  }) as never);
  const post = (body: object) => as(request(app).post("/api/v1/collections")).send(body);
  assert.equal((await post({ name: "Reading" })).status, 409);
  assert.equal((await post({ name: "Reading", brainId: theirs._id.toString() })).status, 404);
});
