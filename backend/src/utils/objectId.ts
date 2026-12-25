import { Types } from "mongoose";
import { AppError } from "./AppError";

const OBJECT_ID = /^[a-f\d]{24}$/i;

/** Reads an optional ObjectId from a query/param value. Anything else is a 400, never a Mongo cast error. */
export function readId(raw: unknown, label: string): Types.ObjectId | undefined {
  if (raw === undefined || raw === "") return undefined;
  if (typeof raw !== "string" || !OBJECT_ID.test(raw)) throw new AppError(400, `Invalid ${label}`);
  return new Types.ObjectId(raw);
}
