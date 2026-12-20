import { z } from "zod";
import { USERNAME_RE, USERNAME_RULE_MESSAGE } from "./username";

export const signupSchema = z.object({
  username: z.string().min(1, "Username is required").regex(USERNAME_RE, USERNAME_RULE_MESSAGE),
  email: z.string().min(1, "Email is required").email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[a-z]/, "Password must contain a lowercase letter")
    .regex(/[A-Z]/, "Password must contain an uppercase letter")
    .regex(/\d/, "Password must contain a number")
    .regex(/[!@#$%^&*(),.?":{}|<>]/, "Password must contain a special character"),
});
