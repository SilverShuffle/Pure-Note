import "../helpers/env";
import "../helpers/fakeEmbedding"; // before src imports: no ML model in tests
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { Types } from "mongoose";
import { ContentChunkModel, ContentModel } from "../../src/models";
import { resolveBrainScope } from "../../src/services/brainAccess.service";
import { searchContent } from "../../src/services/search.service";
import { brainDoc, stubBrains } from "../helpers/fakeBrains";
import { fakeReq, newId, query, tokenFor } from "../helpers/http";

afterEach(() => mock.restoreAll());

/** Who is searching which brain. */
const scopeOf = (userId = newId(), brainId = newId()) => ({ userId, brainId });

const doc = (id: Types.ObjectId, title: string) => ({
  _id: id,
  toObject: () => ({ _id: id, title }),
});

/** Wires up the three DB calls searchContent makes: vector hits, docs for those hits, keyword matches. */
function stubDb(opts: {
  hits?: { contentId: Types.ObjectId; text: string; score: number }[];
  vectorDocs?: any[];
  regexDocs?: any[];
}) {
  mock.method(ContentChunkModel, "aggregate", async () => (opts.hits ?? []) as never);
  const find = mock.method(ContentModel, "find", ((filter: any) =>
    query(filter._id ? (opts.vectorDocs ?? []) : (opts.regexDocs ?? []))) as never);
  return find;
}

test("searchContent: merges vector + keyword results, vector wins on duplicates, sorted by score", async () => {
  const [a, b, c] = [newId(), newId(), newId()];
  stubDb({
    hits: [
      { contentId: a, text: "chunk of A", score: 0.91 },
      { contentId: b, text: "chunk of B", score: 0.4 },
    ],
    vectorDocs: [doc(a, "A"), doc(b, "B")],
    regexDocs: [doc(a, "A"), doc(c, "C")], // A appears in both lists
  });

  const out = await searchContent(scopeOf(), "rust", 10);

  assert.deepEqual(
    out.map((r: any) => r.title),
    ["A", "C", "B"],
  );
  assert.equal(
    (out[0] as any).score,
    0.91,
    "duplicate keeps the vector score, not the 0.5 keyword score",
  );
  assert.equal((out[0] as any).matchedChunk, "chunk of A");
  assert.equal((out[1] as any).score, 0.5, "keyword-only matches get the fixed keyword score");
});

test("searchContent: respects the limit", async () => {
  stubDb({ regexDocs: [doc(newId(), "1"), doc(newId(), "2"), doc(newId(), "3")] });
  assert.equal((await searchContent(scopeOf(), "x", 2)).length, 2);
});

test("searchContent: every DB query is scoped to the owner AND to the one brain", async () => {
  const scope = scopeOf();
  const hit = newId();
  const find = stubDb({
    hits: [{ contentId: hit, text: "t", score: 0.8 }],
    vectorDocs: [doc(hit, "H")],
  });
  await searchContent(scope, "anything", 5);
  assert.equal(find.mock.callCount(), 2);
  for (const call of find.mock.calls) {
    const filter = call.arguments[0] as any;
    assert.equal(String(filter.userId), String(scope.userId));
    assert.equal(
      String(filter.brainId),
      String(scope.brainId),
      "items of the owner's other brains",
    );
  }
});

test("searchContent: escapes the search term before using it as a regex", async () => {
  const find = stubDb({});
  await searchContent(scopeOf(), "c++ (draft)", 5);
  const filter = find.mock.calls[1].arguments[0] as any;
  assert.equal(filter.$or[0].title.$regex, "c\\+\\+ \\(draft\\)");
});

test("searchContent: drops vector hits whose document no longer exists", async () => {
  stubDb({ hits: [{ contentId: newId(), text: "orphan", score: 0.99 }], vectorDocs: [] });
  assert.deepEqual(await searchContent(scopeOf(), "x", 5), []);
});

test("resolveBrainScope: without a hash it needs a login and uses the caller's default brain", async () => {
  await assert.rejects(resolveBrainScope(fakeReq(), {}), (e: any) => e.statusCode === 401);
  const me = newId();
  const mine = brainDoc({ userId: me, isDefault: true });
  stubBrains([mine]);
  const scope = await resolveBrainScope(fakeReq(tokenFor(me)), {});
  assert.equal(String(scope.userId), me.toString());
  assert.equal(String(scope.brainId), mine._id.toString());
});

test("resolveBrainScope: a brainId must be one of the caller's own brains", async () => {
  const [me, other] = [newId(), newId()];
  const second = brainDoc({ userId: me });
  const theirs = brainDoc({ userId: other });
  stubBrains([brainDoc({ userId: me, isDefault: true }), second, theirs]);
  const req = fakeReq(tokenFor(me));

  const scope = await resolveBrainScope(req, { brainId: second._id.toString() });
  assert.equal(String(scope.brainId), second._id.toString());
  await assert.rejects(
    resolveBrainScope(req, { brainId: theirs._id.toString() }),
    (e: any) => e.statusCode === 404,
    "another user's brain looks like a missing one",
  );
  await assert.rejects(
    resolveBrainScope(req, { brainId: "nope" }),
    (e: any) => e.statusCode === 400,
  );
});

test("resolveBrainScope: with a hash it returns the shared brain and OWNER, and enforces its rules", async () => {
  const [owner, friend, stranger] = [newId(), newId(), newId()];
  const pub = brainDoc({ userId: owner, hash: "pub", visibility: "public" });
  const sh = brainDoc({ userId: owner, hash: "sh", visibility: "shared", sharedWith: [friend] });
  const priv = brainDoc({ userId: owner, visibility: "private" });
  stubBrains([pub, sh, priv]);

  const anon = await resolveBrainScope(fakeReq(), { hash: "pub" });
  assert.equal(String(anon.userId), owner.toString(), "anonymous can search a public brain");
  assert.equal(String(anon.brainId), pub._id.toString());
  const invited = await resolveBrainScope(fakeReq(tokenFor(friend)), { hash: "sh" });
  assert.equal(String(invited.brainId), sh._id.toString());
  await assert.rejects(
    resolveBrainScope(fakeReq(), { hash: "sh" }),
    (e: any) => e.statusCode === 401,
  );
  await assert.rejects(
    resolveBrainScope(fakeReq(tokenFor(stranger)), { hash: "sh" }),
    (e: any) => e.statusCode === 403,
  );
  await assert.rejects(
    resolveBrainScope(fakeReq(), { hash: "missing" }),
    (e: any) => e.statusCode === 404,
  );
});
