import "../helpers/env";
import "../helpers/fakeEmbedding";
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import request from "supertest";
import { app } from "../../src/app";
import {
  AuthTicketModel,
  BrainModel,
  ChatMessageModel,
  CollectionModel,
  ContentChunkModel,
  ContentCommentModel,
  ContentLikeModel,
  ContentModel,
  EmailVerificationModel,
  IdentityModel,
  PasskeyModel,
  UserModel,
} from "../../src/models";
import { newId, query, tokenFor } from "../helpers/http";

afterEach(() => mock.restoreAll());

const me = newId();
const del = (body?: unknown, id: unknown = me) =>
  request(app)
    .delete("/api/v1/me")
    .set("Authorization", `Bearer ${tokenFor(id as string)}`)
    .send(body as object);

/** Replaces every collection the deletion touches and records the order and arguments of each call. */
function stubEverything(brainIds = [newId(), newId()]) {
  const log: string[] = [];
  const stub = (label: string, model: object, method: string, result: unknown = {}) =>
    mock.method(
      model as never,
      method as never,
      ((...args: unknown[]) => {
        log.push(label);
        return Object.assign(Promise.resolve(result), { args });
      }) as never,
    );

  const calls = {
    userLookup: mock.method(UserModel, "findById", (() =>
      query({ _id: me, email: "me@x.com" })) as never),
    brainsFind: mock.method(BrainModel, "find", (() =>
      query(brainIds.map((_id) => ({ _id })))) as never),
    brainsDelete: stub("brains", BrainModel, "deleteMany"),
    brainsPull: stub("pull", BrainModel, "updateMany"),
    content: stub("content", ContentModel, "deleteMany"),
    chunks: stub("chunks", ContentChunkModel, "deleteMany"),
    collections: stub("collections", CollectionModel, "deleteMany"),
    chat: stub("chat", ChatMessageModel, "deleteMany"),
    comments: stub("comments", ContentCommentModel, "deleteMany"),
    commentIds: stub("commentIds", ContentCommentModel, "distinct", []),
    likes: stub("likes", ContentLikeModel, "deleteMany"),
    identities: stub("identities", IdentityModel, "deleteMany"),
    passkeys: stub("passkeys", PasskeyModel, "deleteMany"),
    tickets: stub("tickets", AuthTicketModel, "deleteMany"),
    otps: stub("otps", EmailVerificationModel, "deleteMany"),
    user: stub("user", UserModel, "deleteOne"),
  };
  return { calls, log, brainIds };
}

test("DELETE /me needs a login", async () => {
  const res = await request(app).delete("/api/v1/me").send({ confirmation: "delete" });
  assert.equal(res.status, 403);
});

test("DELETE /me refuses without the typed confirmation and deletes nothing", async () => {
  const { calls } = stubEverything();
  for (const body of [
    undefined,
    {},
    { confirmation: "" },
    { confirmation: "remove" },
    { confirmation: 1 },
  ]) {
    const res = await del(body);
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  assert.equal(calls.user.mock.callCount(), 0);
  assert.equal(calls.brainsDelete.mock.callCount(), 0);
});

test("DELETE /me accepts the word in any case", async () => {
  const { calls } = stubEverything();
  const res = await del({ confirmation: "  Delete " });
  assert.equal(res.status, 200);
  assert.equal(calls.user.mock.callCount(), 1);
});

test("DELETE /me: 404 when the account is already gone", async () => {
  const { calls } = stubEverything();
  calls.userLookup.mock.mockImplementation((() => query(null)) as never);
  const res = await del({ confirmation: "delete" });
  assert.equal(res.status, 404);
  assert.equal(calls.user.mock.callCount(), 0);
});

test("DELETE /me removes the user's data everywhere, then the user itself", async () => {
  const { calls, log, brainIds } = stubEverything();
  const res = await del({ confirmation: "delete" });
  assert.equal(res.status, 200);

  // Each brain is emptied (content, chunks, collections by brainId), then the brains go.
  for (const stub of [calls.content, calls.chunks, calls.collections]) {
    const filters = stub.mock.calls.map((c) => c.arguments[0] as Record<string, unknown>);
    for (const id of brainIds) {
      assert.ok(
        filters.some((f) => String(f.brainId) === String(id)),
        "brain emptied",
      );
    }
    assert.ok(
      filters.some((f) => String(f.userId) === String(me)),
      "leftovers by userId",
    );
  }
  assert.deepEqual(calls.brainsDelete.mock.calls[0].arguments[0], { userId: me.toString() });

  // Activity in other people's brains + sign-in methods are all scoped to this user.
  for (const stub of [calls.chat, calls.comments, calls.likes, calls.identities, calls.passkeys]) {
    const filters = stub.mock.calls.map((c) => c.arguments[0] as Record<string, unknown>);
    assert.ok(filters.some((f) => String(f.userId) === String(me)));
  }
  assert.deepEqual(calls.brainsPull.mock.calls[0].arguments, [
    { sharedWith: me.toString() },
    { $pull: { sharedWith: me.toString() } },
  ]);
  assert.deepEqual(calls.otps.mock.calls[0].arguments[0], { email: "me@x.com" });
  assert.match(JSON.stringify(calls.tickets.mock.calls[0].arguments[0]), new RegExp(me.toString()));

  // The user row is removed last, so a failure half way leaves an account that can retry.
  assert.deepEqual(calls.user.mock.calls[0].arguments[0], { _id: me.toString() });
  assert.equal(log[log.length - 1], "user");
});

test("DELETE /me keeps the account when cleaning up fails, so it can be retried", async () => {
  const { calls } = stubEverything();
  calls.chat.mock.mockImplementation((async () => {
    throw new Error("db down");
  }) as never);
  const res = await del({ confirmation: "delete" });
  assert.equal(res.status, 500);
  assert.equal(calls.user.mock.callCount(), 0);
});
