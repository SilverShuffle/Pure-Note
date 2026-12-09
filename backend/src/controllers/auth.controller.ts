import bcrypt from "bcrypt";
import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { OTP_PURPOSES, OtpPurpose, UserModel } from "../models";
import { assertProof, issueOtp, verifyOtp } from "../services/otp.service";
import { AppError } from "../utils/AppError";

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
  const user = await UserModel.findOne({ email: String(req.query.email ?? "") });
  res.json({ available: !user });
}

export async function sendOtp(req: Request, res: Response) {
  const { email, purpose } = req.body;
  if (!email) throw new AppError(400, "Email is required");
  await issueOtp(email, parsePurpose(purpose));
  res.json({ message: "OTP send successfully" });
}

export async function verifyOtpHandler(req: Request, res: Response) {
  const { email, otp, purpose } = req.body;
  if (!email || !otp) throw new AppError(400, "Email and OTP are required");
  const verificationToken = await verifyOtp(email, otp, parsePurpose(purpose));
  res.json({ message: "successfully", verificationToken });
}

export async function signup(req: Request, res: Response) {
  const { username, email, password, verificationToken } = req.body;
  if (!username || !email || !password) throw new AppError(400, "All fields are required");
  assertProof(verificationToken, email, "signup");

  const existing = await UserModel.findOne({ $or: [{ email }, { username }] });
  if (existing) throw new AppError(409, "Email or username already exists");

  await UserModel.create({
    username,
    email,
    password: await bcrypt.hash(password, BCRYPT_ROUNDS),
  });
  res.json({ message: "User created successfully" });
}

export async function resetPassword(req: Request, res: Response) {
  const { email, password, verificationToken } = req.body;
  if (!email || !password) throw new AppError(400, "Email and new password are required");
  assertProof(verificationToken, email, "forgot-password");

  const user = await UserModel.findOne({ email });
  if (!user) throw new AppError(404, "User not found");

  user.password = await bcrypt.hash(password, BCRYPT_ROUNDS);
  await user.save();
  res.json({ message: "Password reset successfully" });
}

export async function login(req: Request, res: Response) {
  const { credential, password } = req.body;
  if (!credential || !password) throw new AppError(400, "Credentials are required");

  const user = await UserModel.findOne({ $or: [{ username: credential }, { email: credential }] });
  if (!user) throw new AppError(403, "User do not exist");

  const matches = await bcrypt.compare(password, user.password);
  if (!matches) throw new AppError(403, "Wrong Password");

  const token = jwt.sign({ id: user._id }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"],
  });
  res.json({ token });
}
