import bcrypt from "bcrypt";
import { Request, Response } from "express";
import { OTP_PURPOSES, OtpPurpose, UserModel } from "../models";
import { isUsernameTaken, suggestUsernames } from "../services/account.service";
import { assertProof, issueOtp, verifyOtp } from "../services/otp.service";
import { signSessionToken } from "../services/token.service";
import { AppError } from "../utils/AppError";
import { normalizeEmail } from "../utils/email";
import { normalizeUsername, usernameProblem } from "../utils/username";

const BCRYPT_ROUNDS = 10;

const parsePurpose = (value: unknown): OtpPurpose => {
  if (!OTP_PURPOSES.includes(value as OtpPurpose)) throw new AppError(400, "Invalid purpose");
  return value as OtpPurpose;
};

/** GET /check-username?username=  ->  { available, valid, reason? } */
export async function checkUsername(req: Request, res: Response) {
  const username = normalizeUsername(req.query.username);
  const reason = usernameProblem(username);
  if (reason) return res.json({ available: false, valid: false, reason });
  res.json({ available: !(await isUsernameTaken(username)), valid: true });
}

const queryString = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/**
 * GET /suggest-username?name=&email=&q=&exclude=a,b  ->  { suggestions: string[] }
 * Free usernames based on the person's name / email (or on `q`, the username they typed that was taken).
 * `exclude` is what the form already showed, so "shuffle" returns new ones.
 */
export async function suggestUsername(req: Request, res: Response) {
  const name = queryString(req.query.name, 80) || queryString(req.query.q, 40);
  const email = normalizeEmail(queryString(req.query.email, 254));
  const exclude = queryString(req.query.exclude, 400).split(",").slice(0, 20);
  res.json({ suggestions: await suggestUsernames({ name, email }, { exclude }) });
}

export async function checkEmail(req: Request, res: Response) {
  const user = await UserModel.findOne({ email: normalizeEmail(req.query.email) });
  res.json({ available: !user });
}

export async function sendOtp(req: Request, res: Response) {
  const email = normalizeEmail(req.body.email);
  if (!email) throw new AppError(400, "Email is required");
  await issueOtp(email, parsePurpose(req.body.purpose));
  res.json({ message: "OTP send successfully" });
}

export async function verifyOtpHandler(req: Request, res: Response) {
  const email = normalizeEmail(req.body.email);
  const { otp, purpose } = req.body;
  if (!email || !otp) throw new AppError(400, "Email and OTP are required");
  const verificationToken = await verifyOtp(email, otp, parsePurpose(purpose));
  res.json({ message: "successfully", verificationToken });
}

export async function signup(req: Request, res: Response) {
  const { password, verificationToken } = req.body;
  const username = normalizeUsername(req.body.username);
  const email = normalizeEmail(req.body.email);
  if (!username || !email || !password) throw new AppError(400, "All fields are required");
  const problem = usernameProblem(username);
  if (problem) throw new AppError(400, problem);
  assertProof(verificationToken, email, "signup");

  if (await UserModel.exists({ email })) throw new AppError(409, "Email already exists");
  if (await isUsernameTaken(username)) throw new AppError(409, "Username is already taken");

  try {
    await UserModel.create({
      username,
      email,
      emailVerified: true, // the OTP proof above shows the user controls this mailbox
      password: await bcrypt.hash(password, BCRYPT_ROUNDS),
    });
  } catch (err) {
    // Two people claiming the same username / email at the same moment: the unique index decides.
    if ((err as { code?: number }).code === 11000) {
      throw new AppError(409, "Email or username already exists");
    }
    throw err;
  }
  res.json({ message: "User created successfully" });
}

export async function resetPassword(req: Request, res: Response) {
  const { password, verificationToken } = req.body;
  const email = normalizeEmail(req.body.email);
  if (!email || !password) throw new AppError(400, "Email and new password are required");
  assertProof(verificationToken, email, "forgot-password");

  const user = await UserModel.findOne({ email });
  if (!user) throw new AppError(404, "User not found");

  // Works for OAuth/passkey-only accounts too: it simply adds a password to them.
  user.password = await bcrypt.hash(password, BCRYPT_ROUNDS);
  user.emailVerified = true;
  await user.save();
  res.json({ message: "Password reset successfully" });
}

export async function login(req: Request, res: Response) {
  const { credential, password } = req.body;
  if (!credential || !password) throw new AppError(400, "Credentials are required");

  const id = String(credential).trim();
  // Usernames are lowercase now, but older accounts may have capitals: try the text as typed too.
  const lower = id.toLowerCase();
  const user = await UserModel.findOne({
    $or: [{ username: lower }, { username: id }, { email: lower }],
  });

  // Same error for "no such user", "no password set" (OAuth/passkey-only) and "wrong password".
  const matches = user?.password ? await bcrypt.compare(String(password), user.password) : false;
  if (!user || !matches) throw new AppError(403, "Invalid username/email or password");

  res.json({ token: signSessionToken(user.id) });
}
