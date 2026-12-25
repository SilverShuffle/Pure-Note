import jwt from "jsonwebtoken";
import { env } from "../config/env";

/** The one place that mints the app's session JWT (password, OAuth and passkey logins all use it). */
export function signSessionToken(userId: string): string {
  return jwt.sign({ id: userId }, env.jwtSecret, {
    algorithm: "HS256",
    expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"],
  });
}
