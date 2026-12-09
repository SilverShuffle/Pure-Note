import { NextFunction, Request, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { env } from "../config/env";

/** Resolves the user id from a JWT. Returns null if missing or invalid. */
export function getUserIdFromToken(token: string | undefined): string | null {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    if (typeof decoded === "string") return null;
    return (decoded as JwtPayload).id ?? null;
  } catch {
    return null;
  }
}

export const auth = (req: Request, res: Response, next: NextFunction): void => {
  const userId = getUserIdFromToken(req.headers.authorization);
  if (!userId) {
    res.status(403).json({ message: "You are not logged in" });
    return;
  }
  req.userId = userId;
  next();
};
