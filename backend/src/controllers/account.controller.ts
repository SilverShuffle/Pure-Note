import { Request, Response } from "express";
import {
  IDENTITY_PROVIDERS,
  IdentityModel,
  IdentityProvider,
  PasskeyModel,
  UserModel,
} from "../models";
import { AppError } from "../utils/AppError";

/** GET /auth/methods: everything the account page needs. */
export async function getMethods(req: Request, res: Response) {
  const user = await UserModel.findById(req.userId);
  if (!user) throw new AppError(404, "User not found");

  const [identities, passkeys] = await Promise.all([
    IdentityModel.find({ userId: user._id }).lean(),
    PasskeyModel.find({ userId: user._id }).sort({ createdAt: -1 }).lean(),
  ]);

  res.json({
    username: user.username,
    email: user.email,
    hasPassword: Boolean(user.password),
    identities: identities.map((i) => ({ provider: i.provider, email: i.email })),
    passkeys: passkeys.map((p) => ({
      id: p._id.toString(),
      name: p.name,
      deviceType: p.deviceType,
      backedUp: p.backedUp,
      createdAt: p.createdAt,
      lastUsedAt: p.lastUsedAt,
    })),
  });
}

/** Refuses to remove the last way to sign in. `removing` is what the caller is about to delete. */
export async function assertNotLastMethod(userId: string, removing: "identity" | "passkey") {
  const user = await UserModel.findById(userId);
  if (!user) throw new AppError(404, "User not found");
  const [identities, passkeys] = await Promise.all([
    IdentityModel.countDocuments({ userId }),
    PasskeyModel.countDocuments({ userId }),
  ]);
  const remaining = (user.password ? 1 : 0) + identities + passkeys - 1;
  if (remaining < 1) {
    throw new AppError(
      400,
      `You cannot remove your only sign-in method (${removing}). Add another one first.`,
    );
  }
}

/** DELETE /auth/identities/:provider */
export async function unlinkIdentity(req: Request, res: Response) {
  const provider = String(req.params.provider) as IdentityProvider;
  if (!IDENTITY_PROVIDERS.includes(provider)) throw new AppError(400, "Unknown provider");

  const identity = await IdentityModel.findOne({ userId: req.userId, provider });
  if (!identity) throw new AppError(404, "That provider is not linked");

  await assertNotLastMethod(req.userId!, "identity");
  await identity.deleteOne();
  res.json({ message: "Provider unlinked" });
}
