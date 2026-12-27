import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { validate } from "../../middlewares/validate.js";
import { AppError } from "../../shared/errors.js";
import { mailConfigured, sendMail } from "../../utils/mail.js";
import { env } from "../../config/env.js";
import type { UserRepository } from "../users/users.repository.js";
import { userRepository } from "../users/users.repository.impl.js";
import { requestEmailVerificationSchema, verifyEmailSchema } from "./auth.validation.js";

const VERIFICATION_TTL_MS = 10 * 60 * 1000;

function signVerification(email: string, code: string, expiresAt: number, secret: string): string {
  return createHmac("sha256", secret)
    .update(`verify:${email}:${code}:${expiresAt}`)
    .digest("hex");
}

function encodeToken(expiresAt: number, signature: string): string {
  return `${expiresAt}.${signature}`;
}

function verifyToken(
  token: string,
  email: string,
  code: string,
  secret: string,
  now = Date.now()
): boolean {
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const expiresAt = Number(parts[0]);
  const providedSig = parts[1];
  if (!Number.isFinite(expiresAt) || expiresAt < now || !providedSig) return false;

  const expectedSig = signVerification(email, code, expiresAt, secret);
  const a = Buffer.from(providedSig, "hex");
  const b = Buffer.from(expectedSig, "hex");
  if (a.length !== b.length || a.length === 0) return false;
  return timingSafeEqual(a, b);
}

export function createEmailVerificationRouter(
  userRepo: UserRepository = userRepository,
  deliver: (email: string, code: string) => Promise<void> = async (email, code) => {
    await sendMail(
      email,
      "Verify your email address",
      `Your email verification code is ${code}. It expires in 10 minutes.`
    );
  },
  configured = mailConfigured,
  secret = env.JWT_ACCESS_SECRET
): Router {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: { code: "RATE_LIMITED", message: "Too many verification attempts. Please try again later." }
    }
  });

  const handleRequest = async (email: string) => {
    if (!configured()) {
      throw new AppError(
        "MAIL_UNAVAILABLE",
        "Email delivery is currently unavailable. Please try again later.",
        503
      );
    }
    const user = await userRepo.findByEmail(email);
    const code = String(randomInt(100000, 1000000));
    const expiresAt = Date.now() + VERIFICATION_TTL_MS;
    const verificationToken = encodeToken(expiresAt, signVerification(email, code, expiresAt, secret));

    if (user?.isActive && !user.emailVerified) {
      await deliver(email, code);
    }

    return {
      verificationToken,
      expiresIn: VERIFICATION_TTL_MS / 1000,
      message: "If an unverified account exists for this email, a verification code has been sent."
    };
  };

  router.post(
    "/request-email-verification",
    limiter,
    validate({ body: requestEmailVerificationSchema }),
    async (req, res, next) => {
      try {
        res.json({ success: true, data: await handleRequest(req.body.email) });
      } catch (error) {
        next(error);
      }
    }
  );

  router.post(
    "/resend-verification",
    limiter,
    validate({ body: requestEmailVerificationSchema }),
    async (req, res, next) => {
      try {
        res.json({ success: true, data: await handleRequest(req.body.email) });
      } catch (error) {
        next(error);
      }
    }
  );

  router.post(
    "/verify-email",
    limiter,
    validate({ body: verifyEmailSchema }),
    async (req, res, next) => {
      try {
        const { email, code, verificationToken } = req.body;
        if (!verifyToken(verificationToken, email, code, secret)) {
          throw new AppError(
            "INVALID_VERIFICATION_CODE",
            "The verification code is invalid or expired. Request a new code.",
            400
          );
        }
        const user = await userRepo.findByEmail(email);
        if (!user || !user.isActive) {
          throw new AppError(
            "INVALID_VERIFICATION_CODE",
            "The verification code is invalid or expired. Request a new code.",
            400
          );
        }
        await userRepo.update(user.id, { emailVerified: true });
        res.json({
          success: true,
          data: { emailVerified: true, message: "Your email address has been verified." }
        });
      } catch (error) {
        next(error);
      }
    }
  );

  return router;
}

export const emailVerificationRouter = createEmailVerificationRouter();
