import { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError";

export function notFound(_req: Request, res: Response): void {
  res.status(404).json({ message: "Route not found" });
}

// Express identifies error middleware by its 4-argument signature.
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ message: err.message });
    return;
  }
  console.error("Unhandled error:", err);
  const status = (err as { status?: number })?.status;
  if (status && status >= 400 && status < 500) {
    res.status(status).json({ message: "Bad request" });
    return;
  }
  res.status(500).json({ message: "Internal Server Error" });
}
