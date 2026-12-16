import { Request, Response } from "express";
import { UserModel } from "../models";
import { AppError } from "../utils/AppError";

/** GET /me: lightweight profile for the app shell (name + avatar). */
export async function getMe(req: Request, res: Response) {
  const user = await UserModel.findById(req.userId)
    .select("username email displayName avatarUrl")
    .lean();
  if (!user) throw new AppError(404, "User not found");

  res.json({
    username: user.username,
    email: user.email,
    displayName: user.displayName ?? null,
    avatarUrl: user.avatarUrl ?? null,
  });
}
