import { Request, Response } from "express";
import { UserModel } from "../models";
import { isUsernameTaken } from "../services/account.service";
import { deleteAccountData } from "../services/accountDeletion.service";
import { AppError } from "../utils/AppError";
import { normalizeUsername, usernameProblem } from "../utils/username";

/** GET /me: lightweight profile for the app shell (name + avatar). */
export async function getMe(req: Request, res: Response) {
  const user = await UserModel.findById(req.userId)
    .select("username usernameConfirmed email displayName avatarUrl")
    .lean();
  if (!user) throw new AppError(404, "User not found");

  res.json({
    username: user.username,
    // false = auto-generated at Google/GitHub sign-up and not yet confirmed by the person.
    usernameConfirmed: user.usernameConfirmed !== false,
    email: user.email,
    displayName: user.displayName ?? null,
    avatarUrl: user.avatarUrl ?? null,
  });
}

/**
 * PATCH /me/username { username }
 * One-time claim for accounts whose username was auto-generated (Google / GitHub sign-up).
 * Sending the generated one back simply confirms it. Confirmed usernames are final.
 */
export async function setUsername(req: Request, res: Response) {
  const username = normalizeUsername(req.body?.username);
  const problem = usernameProblem(username);
  if (problem) throw new AppError(400, problem);

  const user = await UserModel.findById(req.userId);
  if (!user) throw new AppError(404, "User not found");
  if (user.usernameConfirmed !== false) throw new AppError(403, "Your username is already set");

  if (username !== user.username && (await isUsernameTaken(username))) {
    throw new AppError(409, "Username is already taken");
  }

  user.username = username;
  user.usernameConfirmed = true;
  try {
    await user.save();
  } catch (err) {
    if ((err as { code?: number }).code === 11000) {
      throw new AppError(409, "Username is already taken");
    }
    throw err;
  }
  res.json({ username });
}

/** The word a person has to type before their account is deleted (like GitHub's repo deletion). */
export const DELETE_CONFIRMATION = "delete";

/**
 * DELETE /me { confirmation: "delete" }
 * Permanently deletes the signed-in account and all of its data. The confirmation is checked here,
 * not only in the UI, so a stray or scripted request can't delete anything by accident.
 */
export async function deleteAccount(req: Request, res: Response) {
  const typed = typeof req.body?.confirmation === "string" ? req.body.confirmation : "";
  if (typed.trim().toLowerCase() !== DELETE_CONFIRMATION) {
    throw new AppError(400, `Type "${DELETE_CONFIRMATION}" to confirm`);
  }

  const user = await UserModel.findById(req.userId).select("email").lean();
  if (!user) throw new AppError(404, "User not found");

  await deleteAccountData(req.userId!, user.email);
  res.json({ message: "Account deleted" });
}
