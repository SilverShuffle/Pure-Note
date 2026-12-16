import { IdentityModel, IdentityProvider, UserModel } from "../models";
import { AppError } from "../utils/AppError";
import { ProviderProfile } from "./oauth";

const USERNAME_RE = /^[a-zA-Z0-9_]{3,30}$/;

/** Turns "Jane Doe!" into a valid, unused username such as "jane_doe" or "jane_doe_4821". */
export async function uniqueUsername(hint: string): Promise<string> {
  let base = hint
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24);
  if (base.length < 3) base = `user_${base}`.replace(/_$/, "") || "user";
  if (base.length < 3) base = "user";

  for (let i = 0; i < 8; i++) {
    const candidate = i === 0 ? base : `${base}_${Math.floor(1000 + Math.random() * 9000)}`;
    if (USERNAME_RE.test(candidate) && !(await UserModel.exists({ username: candidate })))
      return candidate;
  }
  return `user_${Date.now().toString(36)}`.slice(0, 30);
}

type UserDoc = InstanceType<typeof UserModel>;

/**
 * Copies display name / avatar from a provider profile onto the user.
 * - Fills them when empty.
 * - Refreshes the avatar on later logins with the SAME provider (provider URLs change over time).
 * - Never lets a second provider overwrite an avatar that came from the first.
 */
export async function syncProfileFromProvider(
  user: UserDoc,
  provider: IdentityProvider,
  profile: ProviderProfile,
) {
  let changed = false;
  if (!user.displayName && profile.displayName) {
    user.displayName = profile.displayName.slice(0, 80);
    changed = true;
  }
  const ownsAvatar = !user.avatarUrl || user.avatarProvider === provider;
  if (profile.avatarUrl && ownsAvatar && user.avatarUrl !== profile.avatarUrl) {
    user.avatarUrl = profile.avatarUrl;
    user.avatarProvider = provider;
    changed = true;
  }
  if (changed) await user.save();
}

/**
 * Resolves the app user for a verified provider profile.
 *  1. Known (provider, providerId)  -> that user.
 *  2. Otherwise the provider must vouch for the email; link to the user with that email or create one.
 * If the existing account's email was never verified (legacy signups), the password is wiped:
 * whoever holds the real mailbox now owns the account, which defeats "pre-hijacking".
 */
export async function resolveUserFromProvider(
  provider: IdentityProvider,
  profile: ProviderProfile,
) {
  const existingIdentity = await IdentityModel.findOne({
    provider,
    providerId: profile.providerId,
  });
  if (existingIdentity) {
    const user = await UserModel.findById(existingIdentity.userId);
    if (!user) throw new AppError(401, "Account no longer exists");
    await syncProfileFromProvider(user, provider, profile);
    return user;
  }

  if (!profile.emailVerified) throw new AppError(403, "The provider has not verified your email");
  const email = profile.email.toLowerCase();

  let user = await UserModel.findOne({ email });
  if (user) {
    if (!user.emailVerified) {
      user.password = undefined;
      user.emailVerified = true;
      await user.save();
    }
  } else {
    user = await UserModel.create({
      email,
      emailVerified: true,
      username: await uniqueUsername(profile.nameHint),
    });
  }

  await IdentityModel.create({ userId: user._id, provider, providerId: profile.providerId, email });
  await syncProfileFromProvider(user, provider, profile);
  return user;
}

/** Attaches a provider account to an already-logged-in user ("Connect Google" in settings). */
export async function linkProviderToUser(
  userId: string,
  provider: IdentityProvider,
  profile: ProviderProfile,
) {
  const owner = await IdentityModel.findOne({ provider, providerId: profile.providerId });
  if (owner) {
    if (owner.userId.toString() === userId) return;
    throw new AppError(409, "That account is already linked to another user");
  }
  if (await IdentityModel.exists({ userId, provider })) {
    throw new AppError(409, `A different ${provider} account is already linked`);
  }
  await IdentityModel.create({
    userId,
    provider,
    providerId: profile.providerId,
    email: profile.email,
  });
  const user = await UserModel.findById(userId);
  if (user) await syncProfileFromProvider(user, provider, profile);
}
