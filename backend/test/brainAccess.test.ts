import assert from "node:assert/strict";
import { test } from "node:test";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";

process.env.MONGODB_URL = "x";
process.env.JWT_SECRET = "s3cret";
process.env.SMTP_USER = "x";
process.env.SMTP_PASS = "x";
process.env.FROM_EMAIL = "x@x.com";

const owner = new Types.ObjectId(),
  friend = new Types.ObjectId(),
  stranger = new Types.ObjectId();
const tok = (id: Types.ObjectId) =>
  jwt.sign({ id: id.toString() }, "s3cret", { algorithm: "HS256" });
const req = (id?: Types.ObjectId) => ({ headers: id ? { authorization: tok(id) } : {} }) as any;

test("brain access rules", async () => {
  const { BrainModel } = await import("../src/models");
  const { findViewableBrain } = await import("../src/services/brainAccess.service");
  const brains: Record<string, any> = {
    pub: { hash: "pub", userId: owner, visibility: "public", sharedWith: [] },
    legacy: { hash: "legacy", userId: owner, sharedWith: [] }, // pre-feature doc, no visibility
    sh: { hash: "sh", userId: owner, visibility: "shared", sharedWith: [friend] },
    // A private brain has no hash, but never trust that alone: even a stray hash must not open it.
    priv: { hash: "priv", userId: owner, visibility: "private", sharedWith: [] },
  };
  (BrainModel as any).findOne = async ({ hash }: any) => brains[hash] ?? null;

  const code = async (r: any, h: string) => {
    try {
      await findViewableBrain(r, h);
      return 200;
    } catch (e: any) {
      return e.statusCode;
    }
  };

  assert.equal(await code(req(), "pub"), 200); // anonymous can open public
  assert.equal(await code(req(), "legacy"), 200); // old links stay public
  assert.equal(await code(req(), "sh"), 401); // anonymous blocked on shared
  assert.equal(await code(req(stranger), "sh"), 403); // logged-in non-recipient blocked
  assert.equal(await code(req(friend), "sh"), 200); // recipient allowed
  assert.equal(await code(req(owner), "sh"), 200); // owner allowed
  assert.equal(await code(req(), "nope"), 404); // unknown hash
  assert.equal(await code(req(), ""), 404); // no hash at all
  assert.equal(await code({ headers: { authorization: "garbage" } } as any, "sh"), 401); // bad token
  // private brains can't be opened through a link, not even by their owner
  assert.equal(await code(req(), "priv"), 404);
  assert.equal(await code(req(owner), "priv"), 404);
});

test("visibilityOf reads old brains without a stored visibility", async () => {
  const { visibilityOf } = await import("../src/models/brain.model");
  assert.equal(visibilityOf({ hash: "abc" }), "public", "an old share link was public");
  assert.equal(visibilityOf({}), "private", "no link, no visibility: private");
  assert.equal(visibilityOf({ visibility: "shared", hash: "abc" }), "shared");
  assert.equal(visibilityOf({ visibility: "private", hash: "abc" }), "private");
  assert.equal(
    visibilityOf({ visibility: "bogus", hash: "abc" }),
    "public",
    "junk falls back safely",
  );
});
