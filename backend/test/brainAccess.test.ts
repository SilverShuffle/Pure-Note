import assert from "node:assert/strict";
import { test } from "node:test";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";

process.env.MONGODB_URL = "x"; process.env.JWT_SECRET = "s3cret"; process.env.SMTP_USER = "x";
process.env.SMTP_PASS = "x"; process.env.FROM_EMAIL = "x@x.com";

const owner = new Types.ObjectId(), friend = new Types.ObjectId(), stranger = new Types.ObjectId();
const tok = (id: Types.ObjectId) => jwt.sign({ id: id.toString() }, "s3cret", { algorithm: "HS256" });
const req = (id?: Types.ObjectId) => ({ headers: id ? { authorization: tok(id) } : {} }) as any;

test("brain access rules", async () => {
  const { LinkModel } = await import("../src/models");
  const { findViewableLink } = await import("../src/services/brainAccess.service");
  const links: Record<string, any> = {
    pub:    { hash: "pub", userId: owner, visibility: "public", sharedWith: [] },
    legacy: { hash: "legacy", userId: owner, sharedWith: [] },                       // pre-feature doc, no visibility
    sh:     { hash: "sh", userId: owner, visibility: "shared", sharedWith: [friend] },
  };
  (LinkModel as any).findOne = async ({ hash }: any) => links[hash] ?? null;

  const code = async (r: any, h: string) => { try { await findViewableLink(r, h); return 200; } catch (e: any) { return e.statusCode; } };

  assert.equal(await code(req(), "pub"), 200);        // anonymous can open public
  assert.equal(await code(req(), "legacy"), 200);     // legacy links stay public
  assert.equal(await code(req(), "sh"), 401);         // anonymous blocked on shared
  assert.equal(await code(req(stranger), "sh"), 403); // logged-in non-recipient blocked
  assert.equal(await code(req(friend), "sh"), 200);   // recipient allowed
  assert.equal(await code(req(owner), "sh"), 200);    // owner allowed
  assert.equal(await code(req(), "nope"), 404);       // unknown hash
  assert.equal(await code({ headers: { authorization: "garbage" } } as any, "sh"), 401); // bad token
});
