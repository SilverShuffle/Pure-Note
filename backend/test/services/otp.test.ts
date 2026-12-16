import "../helpers/env";
import { sentEmails } from "../helpers/fakeEmail"; // before src imports: no real SMTP
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import jwt from "jsonwebtoken";
import { EmailVerificationModel } from "../../src/models";
import { assertProof, generateOtp, issueOtp, verifyOtp } from "../../src/services/otp.service";

type Row = { _id: number; email: string; otp: string; purpose: string; expiresAt: Date };
let rows: Row[] = [];
let nextId = 1;

// In-memory stand-in for the collection: findOne / deleteOne / create behave like the real thing.
const M = EmailVerificationModel as any;
M.create = async (doc: Omit<Row, "_id">) => rows.push({ _id: nextId++, ...doc });
M.findOne = async (q: Partial<Row>) =>
  rows.find((r) => r.email === q.email && r.otp === q.otp && r.purpose === q.purpose) ?? null;
M.deleteOne = async ({ _id }: { _id: number }) => void (rows = rows.filter((r) => r._id !== _id));

afterEach(() => {
  rows = [];
  sentEmails.length = 0;
});

const status = async (p: Promise<unknown>) =>
  p.then(
    () => 200,
    (e) => e.statusCode,
  );

test("generateOtp always gives 6 digits", () => {
  for (let i = 0; i < 2000; i++) assert.match(generateOtp(), /^[1-9]\d{5}$/);
});

test("issueOtp stores a 5-minute code and emails exactly that code", async () => {
  const before = Date.now();
  await issueOtp("a@x.com", "signup");
  assert.equal(rows.length, 1);
  assert.equal(sentEmails.length, 1);
  assert.deepEqual(sentEmails[0], { email: "a@x.com", otp: rows[0].otp, purpose: "signup" });
  const ttl = rows[0].expiresAt.getTime() - before;
  assert.ok(ttl > 4.9 * 60_000 && ttl < 5.1 * 60_000, `ttl was ${ttl}ms`);
});

test("verifyOtp: correct code returns a proof token for that email + purpose", async () => {
  await issueOtp("a@x.com", "signup");
  const proof = await verifyOtp("a@x.com", rows[0].otp, "signup");
  const payload = jwt.verify(proof, process.env.JWT_SECRET!) as jwt.JwtPayload;
  assert.equal(payload.email, "a@x.com");
  assert.equal(payload.purpose, "signup");
});

test("verifyOtp: a code works only once", async () => {
  await issueOtp("a@x.com", "signup");
  const { otp } = rows[0];
  assert.equal(await status(verifyOtp("a@x.com", otp, "signup")), 200);
  assert.equal(await status(verifyOtp("a@x.com", otp, "signup")), 400);
});

test("verifyOtp: wrong code, wrong email and wrong purpose are all rejected", async () => {
  await issueOtp("a@x.com", "signup");
  const { otp } = rows[0];
  assert.equal(
    await status(verifyOtp("a@x.com", otp === "123456" ? "654321" : "123456", "signup")),
    400,
  );
  assert.equal(await status(verifyOtp("b@x.com", otp, "signup")), 400);
  assert.equal(
    await status(verifyOtp("a@x.com", otp, "forgot-password")),
    400,
    "a signup code can't reset a password",
  );
});

test("verifyOtp: an expired code is rejected and consumed", async () => {
  rows.push({
    _id: nextId++,
    email: "a@x.com",
    otp: "111111",
    purpose: "signup",
    expiresAt: new Date(Date.now() - 1000),
  });
  assert.equal(await status(verifyOtp("a@x.com", "111111", "signup")), 400);
  assert.equal(rows.length, 0);
});

test("assertProof: accepts a proof only for the same email and purpose", async () => {
  await issueOtp("a@x.com", "forgot-password");
  const proof = await verifyOtp("a@x.com", rows[0].otp, "forgot-password");
  assert.doesNotThrow(() => assertProof(proof, "a@x.com", "forgot-password"));
  assert.throws(
    () => assertProof(proof, "evil@x.com", "forgot-password"),
    (e: any) => e.statusCode === 403,
  );
  assert.throws(
    () => assertProof(proof, "a@x.com", "signup"),
    (e: any) => e.statusCode === 403,
  );
});

test("assertProof: rejects garbage, missing, expired and wrongly-signed proofs", () => {
  const sign = (secret: string, opts: jwt.SignOptions = {}) =>
    jwt.sign({ email: "a@x.com", purpose: "signup" }, secret, opts);
  for (const bad of [
    undefined,
    null,
    "",
    "garbage",
    sign("other-secret"),
    sign(process.env.JWT_SECRET!, { expiresIn: -10 }),
  ]) {
    assert.throws(
      () => assertProof(bad, "a@x.com", "signup"),
      (e: any) => e.statusCode === 403,
      String(bad),
    );
  }
});

test.after(() => mock.reset());
