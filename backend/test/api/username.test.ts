import "../helpers/env";
import "../helpers/fakeEmbedding";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { afterEach, mock, test } from "node:test";
import request from "supertest";
import { app } from "../../src/app";
import { UserModel } from "../../src/models";
import { newId, query, tokenFor } from "../helpers/http";

afterEach(() => mock.restoreAll());

const API = "/api/v1";
const proofFor = (email: string) =>
  jwt.sign({ email, purpose: "signup" }, process.env.JWT_SECRET!, { expiresIn: 60 });

/** UserModel.exists(...) -> "taken" when `taken` is true. Records the filters it was asked about. */
const stubExists = (taken: boolean) =>
  mock.method(UserModel, "exists", (() => query(taken ? { _id: newId() } : null)) as never);

/** UserModel.find(...) -> these usernames are already used. */
const stubTaken = (...usernames: string[]) =>
  mock.method(UserModel, "find", (() =>
    query(usernames.map((username) => ({ username })))) as never);

test("GET /check-username: bad format is reported without touching the database", async () => {
  const exists = stubExists(false);
  const res = await request(app).get(`${API}/check-username?username=a!`);
  assert.equal(res.status, 200);
  assert.equal(res.body.available, false);
  assert.equal(res.body.valid, false);
  assert.equal(exists.mock.callCount(), 0);
});

test("GET /check-username: reserved names are not available", async () => {
  const exists = stubExists(false);
  const res = await request(app).get(`${API}/check-username?username=admin`);
  assert.equal(res.body.available, false);
  assert.match(res.body.reason, /reserved/);
  assert.equal(exists.mock.callCount(), 0);
});

test("GET /check-username: looks the name up lowercased", async () => {
  const exists = stubExists(true);
  const res = await request(app).get(`${API}/check-username?username=Sam_Lee`);
  assert.equal(res.body.available, false);
  assert.deepEqual(exists.mock.calls[0].arguments[0], { username: "sam_lee" });
  stubExists(false);
});

test("GET /suggest-username: name-based ideas, skipping usernames that are taken", async () => {
  stubTaken("priyanshu_sharma");
  const res = await request(app).get(`${API}/suggest-username?name=Priyanshu%20Sharma`);
  assert.equal(res.status, 200);
  const list: string[] = res.body.suggestions;
  assert.equal(list.length, 5);
  assert.ok(!list.includes("priyanshu_sharma"));
  assert.equal(list[0], "priyanshusharma");
  assert.equal(new Set(list).size, list.length);
});

test("GET /suggest-username: falls back to the email's local part", async () => {
  stubTaken();
  const res = await request(app).get(`${API}/suggest-username?email=Jane.Doe%2Bnews@example.com`);
  assert.equal(res.body.suggestions[0], "jane_doe");
});

test("GET /suggest-username: `exclude` hides what the form already showed", async () => {
  stubTaken();
  const res = await request(app).get(
    `${API}/suggest-username?name=Jane%20Doe&exclude=jane_doe,janedoe,jane_d`,
  );
  for (const seen of ["jane_doe", "janedoe", "jane_d"]) {
    assert.ok(!res.body.suggestions.includes(seen), seen);
  }
  assert.ok(res.body.suggestions.length > 0);
});

test("POST /signup: rejects an invalid username before anything else", async () => {
  const res = await request(app)
    .post(`${API}/signup`)
    .send({
      username: "no spaces",
      email: "a@x.com",
      password: "pw",
      verificationToken: proofFor("a@x.com"),
    });
  assert.equal(res.status, 400);
});

test("POST /signup: 409 when the username is taken, even with different capitalization", async () => {
  mock.method(UserModel, "exists", ((f: { email?: string }) =>
    query(f.email ? null : { _id: newId() })) as never);
  const create = mock.method(UserModel, "create", (async () => ({})) as never);
  const res = await request(app)
    .post(`${API}/signup`)
    .send({
      username: "Sam",
      email: "a@x.com",
      password: "pw",
      verificationToken: proofFor("a@x.com"),
    });
  assert.equal(res.status, 409);
  assert.match(res.body.message, /taken/);
  assert.equal(create.mock.callCount(), 0);
});

test("POST /signup: stores the username lowercased", async () => {
  stubExists(false);
  const create = mock.method(UserModel, "create", (async () => ({})) as never);
  const res = await request(app)
    .post(`${API}/signup`)
    .send({
      username: " Sam_Lee ",
      email: "a@x.com",
      password: "pw",
      verificationToken: proofFor("a@x.com"),
    });
  assert.equal(res.status, 200);
  assert.equal((create.mock.calls[0].arguments[0] as { username: string }).username, "sam_lee");
});

test("POST /signup: a unique-index race becomes a clean 409", async () => {
  stubExists(false);
  mock.method(UserModel, "create", (async () => {
    throw Object.assign(new Error("E11000"), { code: 11000 });
  }) as never);
  const res = await request(app)
    .post(`${API}/signup`)
    .send({
      username: "sam",
      email: "a@x.com",
      password: "pw",
      verificationToken: proofFor("a@x.com"),
    });
  assert.equal(res.status, 409);
});

/** A user document with just enough for PATCH /me/username. */
const userDoc = (over: Record<string, unknown>) => {
  const doc: Record<string, unknown> = { username: "jane_doe", usernameConfirmed: false, ...over };
  doc.save = mock.fn(async () => doc);
  return doc;
};

test("PATCH /me/username: needs a login", async () => {
  const res = await request(app).patch(`${API}/me/username`).send({ username: "jane" });
  assert.equal(res.status, 403);
});

test("PATCH /me/username: an auto-generated username can be claimed once", async () => {
  const me = newId();
  const doc = userDoc({});
  mock.method(UserModel, "findById", (async () => doc) as never);
  stubExists(false);
  const res = await request(app)
    .patch(`${API}/me/username`)
    .set("Authorization", `Bearer ${tokenFor(me)}`)
    .send({ username: "Jane_Codes" });
  assert.equal(res.status, 200);
  assert.equal(res.body.username, "jane_codes");
  assert.equal(doc.username, "jane_codes");
  assert.equal(doc.usernameConfirmed, true);
  assert.equal((doc.save as ReturnType<typeof mock.fn>).mock.callCount(), 1);
});

test("PATCH /me/username: keeping the generated username just confirms it", async () => {
  const doc = userDoc({});
  mock.method(UserModel, "findById", (async () => doc) as never);
  const exists = stubExists(true); // would say "taken" if it were asked about the person's own name
  const res = await request(app)
    .patch(`${API}/me/username`)
    .set("Authorization", `Bearer ${tokenFor(newId())}`)
    .send({ username: "jane_doe" });
  assert.equal(res.status, 200);
  assert.equal(doc.usernameConfirmed, true);
  assert.equal(exists.mock.callCount(), 0);
});

test("PATCH /me/username: a taken name is a 409 and nothing is saved", async () => {
  const doc = userDoc({});
  mock.method(UserModel, "findById", (async () => doc) as never);
  stubExists(true);
  const res = await request(app)
    .patch(`${API}/me/username`)
    .set("Authorization", `Bearer ${tokenFor(newId())}`)
    .send({ username: "sam" });
  assert.equal(res.status, 409);
  assert.equal((doc.save as ReturnType<typeof mock.fn>).mock.callCount(), 0);
});

test("PATCH /me/username: confirmed usernames are final (older accounts included)", async () => {
  for (const usernameConfirmed of [true, undefined]) {
    const doc = userDoc({ usernameConfirmed });
    mock.method(UserModel, "findById", (async () => doc) as never);
    stubExists(false);
    const res = await request(app)
      .patch(`${API}/me/username`)
      .set("Authorization", `Bearer ${tokenFor(newId())}`)
      .send({ username: "brand_new" });
    assert.equal(res.status, 403);
    assert.equal(doc.username, "jane_doe");
    mock.restoreAll();
  }
});

test("PATCH /me/username: invalid names are rejected", async () => {
  const res = await request(app)
    .patch(`${API}/me/username`)
    .set("Authorization", `Bearer ${tokenFor(newId())}`)
    .send({ username: "x" });
  assert.equal(res.status, 400);
});

test("GET /me reports whether the username still needs confirming", async () => {
  const lean = (u: object) => mock.method(UserModel, "findById", (() => query(u)) as never);
  const get = () =>
    request(app)
      .get(`${API}/me`)
      .set("Authorization", `Bearer ${tokenFor(newId())}`);

  lean({ username: "a_b", email: "a@x.com", usernameConfirmed: false });
  assert.equal((await get()).body.usernameConfirmed, false);
  mock.restoreAll();

  lean({ username: "a_b", email: "a@x.com" }); // older account: field missing
  assert.equal((await get()).body.usernameConfirmed, true);
});

test("Google/GitHub sign-up: a username based on the profile name is generated and flagged unconfirmed", async () => {
  const { resolveUserFromProvider } = await import("../../src/services/account.service");
  const { IdentityModel } = await import("../../src/models");
  mock.method(IdentityModel, "findOne", (async () => null) as never);
  mock.method(IdentityModel, "create", (async () => ({})) as never);
  mock.method(UserModel, "findOne", (async () => null) as never);
  stubTaken("priyanshu_sharma");
  const created: Record<string, unknown>[] = [];
  mock.method(UserModel, "create", (async (doc: Record<string, unknown>) => {
    created.push(doc);
    return { ...doc, save: async () => undefined };
  }) as never);

  await resolveUserFromProvider("google", {
    providerId: "g1",
    email: "Priyanshu@example.com",
    emailVerified: true,
    nameHint: "Priyanshu Sharma",
    displayName: "Priyanshu Sharma",
  });

  assert.equal(created[0].username, "priyanshusharma");
  assert.equal(created[0].usernameConfirmed, false);
  assert.equal(created[0].email, "priyanshu@example.com");
});
