import { Request, Response } from "express";
import { isValidObjectId } from "mongoose";
import { PasskeyModel, UserModel } from "../models";
import {
  createAuthenticationOptions,
  createRegistrationOptions,
  verifyAuthentication,
  verifyRegistration,
} from "../services/passkey.service";
import { signSessionToken } from "../services/token.service";
import { AppError } from "../utils/AppError";
import { assertNotLastMethod } from "./account.controller";

/** POST /auth/passkey/register/options (auth) */
export async function registerOptions(req: Request, res: Response) {
  res.json(await createRegistrationOptions(req.userId!));
}

/** POST /auth/passkey/register/verify (auth)  body: { response, name? } */
export async function registerVerify(req: Request, res: Response) {
  if (!req.body?.response) throw new AppError(400, "Missing response");
  const passkey = await verifyRegistration(req.userId!, req.body.response, req.body.name);
  res.json({ id: passkey.id, name: passkey.name });
}

/** POST /auth/passkey/login/options */
export async function loginOptions(_req: Request, res: Response) {
  res.json(await createAuthenticationOptions());
}

/** POST /auth/passkey/login/verify  body: { challengeId, response } -> { token } */
export async function loginVerify(req: Request, res: Response) {
  const { challengeId, response } = req.body ?? {};
  if (typeof challengeId !== "string" || !response?.id) throw new AppError(400, "Missing fields");

  const userId = await verifyAuthentication(challengeId, response);
  if (!(await UserModel.exists({ _id: userId })))
    throw new AppError(401, "Account no longer exists");
  res.json({ token: signSessionToken(userId) });
}

/** PATCH /auth/passkeys/:id (auth)  body: { name } */
export async function renamePasskey(req: Request, res: Response) {
  const id = String(req.params.id);
  const name = String(req.body?.name ?? "")
    .trim()
    .slice(0, 60);
  if (!isValidObjectId(id) || !name) throw new AppError(400, "Invalid request");
  const result = await PasskeyModel.updateOne({ _id: id, userId: req.userId }, { name });
  if (!result.matchedCount) throw new AppError(404, "Passkey not found");
  res.json({ message: "Renamed" });
}

/** DELETE /auth/passkeys/:id (auth) */
export async function deletePasskey(req: Request, res: Response) {
  const id = String(req.params.id);
  if (!isValidObjectId(id)) throw new AppError(400, "Invalid id");
  const passkey = await PasskeyModel.findOne({ _id: id, userId: req.userId });
  if (!passkey) throw new AppError(404, "Passkey not found");

  await assertNotLastMethod(req.userId!, "passkey");
  await passkey.deleteOne();
  res.json({ message: "Passkey removed" });
}
