import "../helpers/env";
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { errorHandler, notFound } from "../../src/middleware/errorHandler";
import { AppError } from "../../src/utils/AppError";
import { fakeRes } from "../helpers/http";

test("AppError becomes its own status and message", () => {
  const res = fakeRes();
  errorHandler(new AppError(403, "Nope"), {} as never, res as never, () => {});
  assert.equal(res.statusCode, 403);
  assert.deepEqual(res.body, { message: "Nope" });
});

test("unexpected errors become a generic 500 and never leak details", () => {
  const log = mock.method(console, "error", () => {});
  const res = fakeRes();
  errorHandler(
    new Error("connect ECONNREFUSED mongodb://user:pass@host"),
    {} as never,
    res as never,
    () => {},
  );
  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { message: "Internal Server Error" });
  assert.equal(log.mock.callCount(), 1, "the real error is still logged for you");
  log.mock.restore();
});

test("notFound returns a JSON 404", () => {
  const res = fakeRes();
  notFound({} as never, res as never);
  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, { message: "Route not found" });
});
