import jwt from "jsonwebtoken";
import { Types } from "mongoose";

export const newId = () => new Types.ObjectId();

/** A login token exactly like the one the API issues (HS256, `{ id }` payload). */
export const tokenFor = (id: Types.ObjectId | string, options: jwt.SignOptions = {}) =>
  jwt.sign({ id: id.toString() }, process.env.JWT_SECRET!, { algorithm: "HS256", ...options });

/** Minimal Express request for unit-testing middleware and services. */
export const fakeReq = (token?: string, extra: Record<string, unknown> = {}) =>
  ({ headers: token ? { authorization: token } : {}, ...extra }) as never;

/** Minimal Express response that records what the code under test did. */
export function fakeRes() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(body: unknown) {
      res.body = body;
      return res;
    },
  };
  return res;
}

/**
 * Stand-in for a Mongoose query: every builder method returns itself and awaiting it gives `result`.
 * Records the arguments of each call so tests can assert on filters (e.g. "scoped by userId").
 */
export function query<T>(result: T) {
  const calls: Record<string, unknown[]> = {};
  const q: Record<string, unknown> = {
    then: (resolve: (v: T) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  for (const name of ["select", "sort", "limit", "lean", "populate", "collation"]) {
    q[name] = (...args: unknown[]) => {
      calls[name] = args;
      return q;
    };
  }
  return Object.assign(q, { calls }) as typeof q & { calls: Record<string, unknown[]> };
}

/**
 * Replaces a module with a fake BEFORE anything imports it.
 * Use for modules that would hit the network or load an ML model (embedding.service, email.service).
 */
export function fakeModule(relativeToSrc: string, exports: Record<string, unknown>) {
  const path = require.resolve(`../../src/${relativeToSrc}`);
  require.cache[path] = { id: path, filename: path, loaded: true, exports } as never;
}
