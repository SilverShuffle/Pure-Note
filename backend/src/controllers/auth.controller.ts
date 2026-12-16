import bcrypt from "bcrypt";
import { Request, Response } from "express";
import { OTP_PURPOSES, OtpPurpose, UserModel } from "../models";
import { assertProof, issueOtp, verifyOtp } from "../services/otp.service";
import { signSessionToken } from "../services/token.service";
import { AppError } from "../utils/AppError";
import { normalizeEmail } from "../utils/email";

const BCRYPT_ROUNDS = 10;

const parsePurpose = (value: unknown): OtpPurpose => {
  if (!OTP_PURPOSES.includes(value as OtpPurpose)) throw new AppError(400, "Invalid purpose");
  return value as OtpPurpose;
};

export async function checkUsername(req: Request, res: Response) {
  const user = await UserModel.findOne({ username: String(req.query.username ?? "") });
  res.json({ available: !user });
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
  const { username, password, verificationToken } = req.body;
  const email = normalizeEmail(req.body.email);
  if (!username || !email || !password) throw new AppError(400, "All fields are required");
  assertProof(verificationToken, email, "signup");

  const existing = await UserModel.findOne({ $or: [{ email }, { username }] });
  if (existing) throw new AppError(409, "Email or username already exists");

  await UserModel.create({
    username,
    email,
    emailVerified: true, // the OTP proof above shows the user controls this mailbox
    password: await bcrypt.hash(password, BCRYPT_ROUNDS),
  });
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
  const user = await UserModel.findOne({ $or: [{ username: id }, { email: id.toLowerCase() }] });

  // Same error for "no such user", "no password set" (OAuth/passkey-only) and "wrong password".
  const matches = user?.password ? await bcrypt.compare(String(password), user.password) : false;
  if (!user || !matches) throw new AppError(403, "Invalid username/email or password");

  res.json({ token: signSessionToken(user.id) });
}
