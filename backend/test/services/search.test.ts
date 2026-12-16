import "../helpers/env";
import "../helpers/fakeEmbedding"; // before src imports: no ML model in tests
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { Types } from "mongoose";
import { ContentChunkModel, ContentModel, LinkModel } from "../../src/models";
import { resolveTargetUserId, searchContent } from "../../src/services/search.service";
import { fakeReq, newId, query, tokenFor } from "../helpers/http";

afterEach(() => mock.restoreAll());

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

  const out = await searchContent(newId(), "rust", 10);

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
  assert.equal((await searchContent(newId(), "x", 2)).length, 2);
});

test("searchContent: every DB query is scoped to the caller's userId", async () => {
  const user = newId();
  const hit = newId();
  const find = stubDb({
    hits: [{ contentId: hit, text: "t", score: 0.8 }],
    vectorDocs: [doc(hit, "H")],
  });
  await searchContent(user, "anything", 5);
  assert.equal(find.mock.callCount(), 2);
  for (const call of find.mock.calls)
    assert.equal(String((call.arguments[0] as any).userId), String(user));
});

test("searchContent: escapes the search term before using it as a regex", async () => {
  const find = stubDb({});
  await searchContent(newId(), "c++ (draft)", 5);
  const filter = find.mock.calls[1].arguments[0] as any;
  assert.equal(filter.$or[0].title.$regex, "c\\+\\+ \\(draft\\)");
});

test("searchContent: drops vector hits whose document no longer exists", async () => {
  stubDb({ hits: [{ contentId: newId(), text: "orphan", score: 0.99 }], vectorDocs: [] });
  assert.deepEqual(await searchContent(newId(), "x", 5), []);
});

test("resolveTargetUserId: without a hash it needs a login and returns the caller", async () => {
  await assert.rejects(resolveTargetUserId(fakeReq(), undefined), (e: any) => e.statusCode === 401);
  const me = newId();
  assert.equal(await resolveTargetUserId(fakeReq(tokenFor(me)), undefined), me.toString());
});

test("resolveTargetUserId: with a hash it returns the OWNER, and enforces shared-brain rules", async () => {
  const [owner, friend, stranger] = [newId(), newId(), newId()];
  const links: Record<string, any> = {
    pub: { hash: "pub", userId: owner, visibility: "public", sharedWith: [] },
    sh: { hash: "sh", userId: owner, visibility: "shared", sharedWith: [friend] },
  };
  mock.method(LinkModel, "findOne", (async ({ hash }: any) => links[hash] ?? null) as never);

  assert.equal(
    await resolveTargetUserId(fakeReq(), "pub"),
    owner.toString(),
    "anonymous can search a public brain",
  );
  assert.equal(await resolveTargetUserId(fakeReq(tokenFor(friend)), "sh"), owner.toString());
  await assert.rejects(resolveTargetUserId(fakeReq(), "sh"), (e: any) => e.statusCode === 401);
  await assert.rejects(
    resolveTargetUserId(fakeReq(tokenFor(stranger)), "sh"),
    (e: any) => e.statusCode === 403,
  );
  await assert.rejects(resolveTargetUserId(fakeReq(), "missing"), (e: any) => e.statusCode === 404);
});
