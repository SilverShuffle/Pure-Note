/** `import "../helpers/fakeEmail"` before src/ code: captures OTP emails instead of sending them. */
import { fakeModule } from "./http";

export const sentEmails: { email: string; otp: string; purpose: string }[] = [];

fakeModule("services/email.service", {
  sendOtpEmail: async (email: string, otp: string, purpose: string) => {
    sentEmails.push({ email, otp, purpose });
  },
});
