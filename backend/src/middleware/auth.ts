import { NextFunction, Request, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { env } from "../config/env";

/** Resolves the user id from a JWT. Accepts the raw token or `Bearer <token>`. Returns null if missing or invalid. */
export function getUserIdFromToken(header: string | undefined): string | null {
  if (!header) return null;
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
    if (typeof decoded === "string") return null;
    const id = (decoded as JwtPayload).id;
    return typeof id === "string" ? id : null;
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
