import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import type {
  AuthenticationResponseJSON,
  AuthenticatorTransport,
  RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { env } from "../config/env";
import { PasskeyModel, UserModel } from "../models";
import { AppError } from "../utils/AppError";
import { putTicket, randomToken, takeTicket } from "./ticket.service";

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const MAX_PASSKEYS_PER_USER = 10;

const { rpId, rpName, origin } = env.webauthn;

/** Step 1 of adding a passkey (user is already logged in). */
export async function createRegistrationOptions(userId: string) {
  const user = await UserModel.findById(userId);
  if (!user) throw new AppError(404, "User not found");

  const existing = await PasskeyModel.find({ userId });
  if (existing.length >= MAX_PASSKEYS_PER_USER) throw new AppError(400, "Passkey limit reached");

  const options = await generateRegistrationOptions({
    rpName,
    rpID: rpId,
    userName: user.email,
    userDisplayName: user.username,
    userID: new TextEncoder().encode(user.id),
    attestationType: "none",
    excludeCredentials: existing.map((p) => ({
      id: p.credentialId,
      transports: p.transports as AuthenticatorTransport[],
    })),
    // Discoverable credential => "sign in with a passkey" works without typing a username.
    authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
  });

  await putTicket("webauthn-register", userId, options.challenge, CHALLENGE_TTL_MS);
  return options;
}

/** Step 2: verify the authenticator's answer and store the credential. */
export async function verifyRegistration(
  userId: string,
  response: RegistrationResponseJSON,
  name?: string,
) {
  const challenge = await takeTicket("webauthn-register", userId);
  if (!challenge) throw new AppError(400, "Registration expired, try again");

  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: origin,
      expectedRPID: rpId,
      requireUserVerification: false,
    });
  } catch {
    throw new AppError(400, "Passkey registration could not be verified");
  }
  if (!verification.verified) throw new AppError(400, "Passkey registration could not be verified");

  const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
  if (await PasskeyModel.exists({ credentialId: credential.id }))
    throw new AppError(409, "Passkey already registered");

  const passkey = await PasskeyModel.create({
    userId,
    credentialId: credential.id,
    publicKey: Buffer.from(credential.publicKey),
    counter: credential.counter,
    transports: credential.transports ?? [],
    deviceType: credentialDeviceType,
    backedUp: credentialBackedUp,
    name: (name ?? "").trim().slice(0, 60) || "Passkey",
  });
  return passkey;
}

/** Step 1 of passkey login (no user yet). The challengeId ties the answer back to this challenge. */
export async function createAuthenticationOptions() {
  const options = await generateAuthenticationOptions({
    rpID: rpId,
    userVerification: "preferred",
  });
  const challengeId = randomToken(16);
  await putTicket("webauthn-login", challengeId, options.challenge, CHALLENGE_TTL_MS);
  return { options, challengeId };
}

/** Step 2: returns the id of the authenticated user. */
export async function verifyAuthentication(
  challengeId: string,
  response: AuthenticationResponseJSON,
): Promise<string> {
  const challenge = await takeTicket("webauthn-login", challengeId);
  if (!challenge) throw new AppError(400, "Login expired, try again");

  const passkey = await PasskeyModel.findOne({ credentialId: response.id });
  if (!passkey) throw new AppError(401, "Passkey not recognised");

  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: origin,
      expectedRPID: rpId,
      requireUserVerification: false,
      credential: {
        id: passkey.credentialId,
        publicKey: new Uint8Array(passkey.publicKey),
        counter: passkey.counter,
        transports: passkey.transports as AuthenticatorTransport[],
      },
    });
  } catch {
    throw new AppError(401, "Passkey verification failed");
  }
  if (!verification.verified) throw new AppError(401, "Passkey verification failed");

  passkey.counter = verification.authenticationInfo.newCounter;
  passkey.lastUsedAt = new Date();
  await passkey.save();
  return passkey.userId.toString();
}
