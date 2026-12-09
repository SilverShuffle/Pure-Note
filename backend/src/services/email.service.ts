import nodemailer from "nodemailer";
import { env } from "../config/env";
import { OtpPurpose } from "../models";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: { user: env.smtp.user, pass: env.smtp.pass },
});

interface Template {
  subject: string;
  heading: string;
  intro: string;
  notice: string;
  accent: string;
  accentBg: string;
}

const TEMPLATES: Record<OtpPurpose, Template> = {
  signup: {
    subject: "Verify Your Account - OTP Code",
    heading: "Welcome! Please Verify Your Account",
    intro:
      "Thank you for signing up! To complete your registration, please use the verification code below:",
    notice:
      "This code expires in 5 minutes. If you didn't request this verification, please ignore this email.",
    accent: "#007bff",
    accentBg: "#f8f9fa",
  },
  "forgot-password": {
    subject: "Password Reset - OTP Code",
    heading: "Password Reset Request",
    intro: "We received a request to reset your password. Use the code below to proceed:",
    notice:
      "This code expires in 5 minutes. If you didn't request a password reset, your password will remain unchanged.",
    accent: "#856404",
    accentBg: "#fff3cd",
  },
};

const renderHtml = (t: Template, otp: string): string => `
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9f9f9;">
    <div style="background-color: white; padding: 30px; border-radius: 10px;">
      <h2 style="color: #333; text-align: center;">${t.heading}</h2>
      <p style="color: #666; font-size: 16px;">${t.intro}</p>
      <div style="background-color: ${t.accentBg}; border: 2px dashed ${t.accent}; border-radius: 8px; padding: 20px; text-align: center; margin: 25px 0;">
        <h1 style="color: ${t.accent}; font-size: 32px; margin: 0; letter-spacing: 5px;">${otp}</h1>
      </div>
      <p style="color: #666; font-size: 14px;"><strong>Important:</strong> ${t.notice}</p>
      <p style="color: #999; font-size: 12px; text-align: center;">This is an automated message, please do not reply.</p>
    </div>
  </div>`;

export async function sendOtpEmail(email: string, otp: string, purpose: OtpPurpose): Promise<void> {
  const template = TEMPLATES[purpose];
  try {
    await transporter.sendMail({
      from: `PureNote <${env.smtp.fromEmail}>`,
      to: email,
      subject: template.subject,
      text: `${template.heading}\n\nYour verification code is: ${otp}\n\n${template.notice}`,
      html: renderHtml(template, otp),
    });
  } catch (error) {
    console.error(`Failed to send OTP email to ${email}:`, error);
    throw new Error("Failed to send verification email");
  }
}
