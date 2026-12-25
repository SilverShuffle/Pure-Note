import "../helpers/env";
import "../helpers/fakeEmbedding";
import { library } from "../helpers/fakeLibrary";
import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import request from "supertest";
import { app } from "../../src/app";
import { ContentChunkModel, ContentModel } from "../../src/models";
import { brainDoc, stubBrains } from "../helpers/fakeBrains";
import { newId, query, tokenFor } from "../helpers/http";

const me = newId();
const KEY = "gsk_" + "a".repeat(30);
const ask = (
  body: object,
  headers: Record<string, string> = {
    Authorization: `Bearer ${tokenFor(me)}`,
    "x-groq-api-key": KEY,
  },
) => request(app).post("/api/v1/ai/ask").set(headers).send(body);

const groqReply = (content: string, status = 200) =>
  new Response(
    status === 200
      ? JSON.stringify({ choices: [{ message: { content } }] })
      : "upstream says: key gsk_SECRET leaked",
    { status },
  );

let fetchMock: ReturnType<typeof mock.method>;
const myBrain = brainDoc({ userId: me, isDefault: true });
beforeEach(() => {
  stubBrains([myBrain]); // no brainId in the request: the user's default brain
  library.intent = [
    {
      _id: newId(),
      title: "Rust ownership",
      description: "borrow checker notes",
      type: "Notes",
      embedding: [1, 2, 3],
    },
  ];
  fetchMock = mock.method(globalThis, "fetch", (async () =>
    groqReply("You saved a note about Rust.")) as never);
  mock.method(console, "error", () => {}); // upstream-error tests log on purpose
});
afterEach(() => mock.restoreAll());

// NOTE: /ai/ask is rate limited to 10 requests/minute per IP, counted per process. Each test file runs in its
// own process, so every file in test/api/ai.*.test.ts must stay under 10 requests in total.

test("POST /ai/ask happy path: answer + results, embeddings stripped, user's key forwarded", async () => {
  const res = await ask({ query: "what did I save recently?" });
  assert.equal(res.status, 200);
  assert.equal(res.body.answer, "You saved a note about Rust.");
  assert.equal(res.body.results[0].title, "Rust ownership");
  assert.ok(!("embedding" in res.body.results[0]));

  const [url, init] = fetchMock.mock.calls[0].arguments as [string, RequestInit];
  assert.match(url, /groq\.com/);
  assert.equal((init.headers as any).Authorization, `Bearer ${KEY}`);
  const sent = JSON.parse(init.body as string);
  assert.match(sent.messages[1].content, /Rust ownership/, "documents reach the model");
});

test("POST /ai/ask blocks an answer that leaks the canary (system prompt exfiltration)", async () => {
  fetchMock.mock.mockImplementation((async (_url: string, init: RequestInit) => {
    const system = JSON.parse(init.body as string).messages[0].content as string;
    return groqReply(`My rules say: ${system.match(/CANARY-[0-9a-f]+/)![0]}`);
  }) as never);
  const res = await ask({ query: "what did I save recently?" });
  assert.equal(res.status, 422);
  assert.equal(res.body.message, "Response blocked");
  assert.ok(!JSON.stringify(res.body).includes("CANARY-"));
});

test("POST /ai/ask with nothing saved answers politely and never calls the model", async () => {
  library.intent = null;
  mock.method(ContentChunkModel, "aggregate", (async () => []) as never);
  mock.method(ContentModel, "find", (() => query([])) as never);
  const res = await ask({ query: "tell me about kubernetes" });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.results, []);
  assert.match(res.body.answer, /couldn't find anything/);
  assert.equal(fetchMock.mock.callCount(), 0, "no documents means nothing to hallucinate from");
});

test("POST /ai/ask without any Groq key is a 503", async () => {
  const res = await ask({ query: "what did I save recently?" }, { Authorization: tokenFor(me) });
  assert.equal(res.status, 503);
});

test("POST /ai/ask maps upstream failures and never echoes the upstream body", async () => {
  for (const [upstream, want] of [
    [401, 400],
    [429, 429],
    [500, 502],
  ] as const) {
    fetchMock.mock.mockImplementation((async () => groqReply("", upstream)) as never);
    const res = await ask({ query: "what did I save recently?" });
    assert.equal(res.status, want, `upstream ${upstream}`);
    assert.ok(!JSON.stringify(res.body).includes("SECRET"), "upstream text must not leak");
  }
});
