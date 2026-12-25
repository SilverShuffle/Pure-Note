import { IdentityModel, IdentityProvider, UserModel } from "../models";
import { AppError } from "../utils/AppError";
import { normalizeUsername, usernameCandidates, UsernameSeed } from "../utils/username";
import { ProviderProfile } from "./oauth";

/** Case-insensitive, so "Sam" and "sam" count as the same handle (older accounts may have capitals). */
export const isUsernameTaken = async (username: string): Promise<boolean> =>
  Boolean(await UserModel.exists({ username }).collation({ locale: "en", strength: 2 }));

/**
 * Up to `count` free usernames derived from a name / email, best first.
 * `exclude` lets a "shuffle" button skip what the person has already seen.
 */
export async function suggestUsernames(
  seed: UsernameSeed,
  { count = 5, exclude = [] }: { count?: number; exclude?: string[] } = {},
): Promise<string[]> {
  const skip = new Set(exclude.map(normalizeUsername));
  const picked: string[] = [];

  for (let round = 0; round < 4 && picked.length < count; round++) {
    const candidates = usernameCandidates(seed, { randomTails: 4 + round * 2 }).filter(
      (c) => !skip.has(c) && !picked.includes(c),
    );
    if (!candidates.length) continue;
    const taken = new Set(
      (
        await UserModel.find({ username: { $in: candidates } })
          .collation({ locale: "en", strength: 2 })
          .select("username")
          .lean()
      ).map((u) => u.username.toLowerCase()),
    );
    for (const c of candidates) {
      if (!taken.has(c) && picked.length < count) picked.push(c);
    }
  }

  if (!picked.length) picked.push(`user_${Date.now().toString(36)}`.slice(0, 30));
  return picked;
}

/** First free username for a brand-new account (Google / GitHub sign-up). Kept for callers that need exactly one. */
export async function uniqueUsername(hint: string, email?: string): Promise<string> {
  return (await suggestUsernames({ name: hint, email }, { count: 1 }))[0];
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
      username: await uniqueUsername(profile.nameHint, email),
      // Auto-picked: the person is asked to confirm or change it once, right after first sign-in.
      usernameConfirmed: false,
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
