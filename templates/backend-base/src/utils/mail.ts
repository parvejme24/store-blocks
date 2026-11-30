import nodemailer from "nodemailer";
import { AppError } from "../shared/errors.js";

export function mailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
}

export async function sendMail(to: string, subject: string, text: string, replyTo?: string): Promise<void> {
  if (!mailConfigured()) throw new AppError("MAIL_UNAVAILABLE", "Email delivery is currently unavailable. Please try again later.", 503);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    ...(process.env.SMTP_USER ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } } : {})
  });
  try {
    await transporter.sendMail({ from: process.env.SMTP_FROM, to, subject, text, replyTo });
  } catch {
    throw new AppError("MAIL_UNAVAILABLE", "Email delivery is currently unavailable. Please try again later.", 503);
  } finally {
    transporter.close();
  }
}
