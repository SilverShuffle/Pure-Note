import "../helpers/env";
import "../helpers/fakeEmbedding"; // must stay above the src imports: keeps the ML model from loading

import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { Types } from "mongoose";
import { ContentChunkModel } from "../../src/models/contentChunk.model";
import {
  chunkText,
  combineDescription,
  indexContent,
  searchChunks,
} from "../../src/services/vector.service";

const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(" ");

test("chunkText: empty and whitespace-only text gives no chunks", () => {
  assert.deepEqual(chunkText(""), []);
  assert.deepEqual(chunkText("  \n\t "), []);
});

test("chunkText: up to 150 words stays one chunk", () => {
  assert.equal(chunkText(words(1)).length, 1);
  assert.equal(chunkText(words(150)).length, 1);
});

test("chunkText: 151 words splits into two chunks", () => {
  assert.equal(chunkText(words(151)).length, 2);
});

test("chunkText: chunks overlap by 30 words and cover everything", () => {
  const chunks = chunkText(words(400));
  assert.equal(chunks.length, 4);
  const [a, b] = chunks.map((c) => c.split(" "));
  assert.deepEqual(a.slice(-30), b.slice(0, 30));
  assert.ok(chunks.every((c) => c.split(" ").length <= 150));
  assert.ok(chunks.at(-1)!.endsWith("w399"), "the last word is not dropped");
});

test("chunkText: collapses messy whitespace", () => {
  assert.deepEqual(chunkText("a   b\n\nc\t d"), ["a b c d"]);
});

test("combineDescription: user text first, scraped text after, no duplication", () => {
  assert.equal(combineDescription("mine", "scraped"), "mine\n\nscraped");
  assert.equal(
    combineDescription("mine and scraped text", "scraped text"),
    "mine and scraped text",
  );
  assert.equal(combineDescription("", "scraped"), "scraped");
  assert.equal(combineDescription("mine", ""), "mine");
  assert.equal(combineDescription("  mine ", " scraped "), "mine\n\nscraped");
  assert.equal(combineDescription(), "");
});

test("indexContent never throws: a failed embedding must not lose the saved item", async () => {
  const log = mock.method(console, "error", () => {});
  const del = mock.method(ContentChunkModel, "deleteMany", async () => ({}) as never);
  const ins = mock.method(ContentChunkModel, "insertMany", async () => {
    throw new Error("db down");
  });
  await assert.doesNotReject(
    indexContent({ _id: new Types.ObjectId(), title: "t", description: "d" }),
  );
  assert.equal(log.mock.callCount(), 1);
  [log, del, ins].forEach((m) => m.mock.restore());
});

test("indexContent: every chunk records the brain of its item", async () => {
  const [user, brain] = [new Types.ObjectId(), new Types.ObjectId()];
  const del = mock.method(ContentChunkModel, "deleteMany", async () => ({}) as never);
  const ins = mock.method(ContentChunkModel, "insertMany", async () => [] as never);
  await indexContent({ _id: new Types.ObjectId(), userId: user, brainId: brain, title: "t" });
  const saved = ins.mock.calls[0].arguments[0] as { userId: unknown; brainId: unknown }[];
  assert.equal(String(saved[0].brainId), String(brain));
  assert.equal(String(saved[0].userId), String(user));
  [del, ins].forEach((m) => m.mock.restore());
});

test("indexContent: a title-only item still gets one chunk, and old chunks are replaced", async () => {
  const id = new Types.ObjectId();
  const del = mock.method(ContentChunkModel, "deleteMany", async () => ({}) as never);
  const ins = mock.method(ContentChunkModel, "insertMany", async () => [] as never);
  await indexContent({ _id: id, userId: new Types.ObjectId(), title: "Only a title" });
  const saved = ins.mock.calls[0].arguments[0] as { text: string; index: number }[];
  assert.equal(saved.length, 1);
  assert.equal(saved[0].text, "Only a title");
  assert.equal(del.mock.callCount(), 1);
  [del, ins].forEach((m) => m.mock.restore());
});

test("searchChunks filters by owner AND brain (tenant isolation) and keeps the best chunk per item", async () => {
  const user = new Types.ObjectId();
  const brain = new Types.ObjectId();
  const scope = { userId: user, brainId: brain };
  const [a, b] = [new Types.ObjectId(), new Types.ObjectId()];
  const agg = mock.method(
    ContentChunkModel,
    "aggregate",
    async () =>
      [
        { contentId: a, text: "best A", score: 0.9 },
        { contentId: a, text: "worse A", score: 0.8 },
        { contentId: b, text: "only B", score: 0.7 },
      ] as never,
  );

  const hits = await searchChunks(scope, "query", 5);

  const stage = (agg.mock.calls[0].arguments[0] as any[])[0].$vectorSearch;
  assert.equal(
    String(stage.filter.userId),
    String(user),
    "vector search must be scoped to the caller",
  );
  assert.equal(
    String(stage.filter.brainId),
    String(brain),
    "and to the one brain, not all the owner's brains",
  );
  assert.deepEqual(
    hits.map((h) => h.text),
    ["best A", "only B"],
  );
  assert.equal((await searchChunks(scope, "q", 1)).length, 1, "limit is respected");
  agg.mock.restore();
});
