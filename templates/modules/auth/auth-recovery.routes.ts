import { Router } from "express";
import rateLimit from "express-rate-limit";
import { validate } from "../../middlewares/validate.js";
import { AppError } from "../../shared/errors.js";
import { mailConfigured, sendMail } from "../../utils/mail.js";
import { env } from "../../config/env.js";
import { userRepository } from "../users/users.repository.impl.js";
import { recoveryRepository } from "./auth-recovery.repository.impl.js";
import { RecoveryService, OTP_SECONDS } from "./auth-recovery.service.js";
import { forgotPasswordSchema, verifyOtpSchema, resetPasswordSchema } from "./auth.validation.js";

const service = new RecoveryService(userRepository, recoveryRepository, async (email, code) => {
  await sendMail(email, "Your password reset code", `Your verification code is ${code}. It expires in ${OTP_SECONDS} seconds. If you did not request this, ignore this email.`);
}, env.JWT_ACCESS_SECRET);

export function createRecoveryRouter(recoveryService = service, configured = mailConfigured): Router {
  const recoveryRouter = Router();
  const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false,
    message: { success: false, error: { code: "RATE_LIMITED", message: "Too many recovery attempts. Please try again later." } } });
  recoveryRouter.post("/forgot-password", limiter, validate({ body: forgotPasswordSchema }), async (req, res, next) => {
    try {
      if (!configured()) throw new AppError("MAIL_UNAVAILABLE", "Email delivery is currently unavailable. Please try again later.", 503);
      res.json({ success: true, data: await recoveryService.request(req.body.email) });
    } catch (error) { next(error); }
  });
  recoveryRouter.post("/verify-otp", limiter, validate({ body: verifyOtpSchema }), async (req, res, next) => {
    try { res.json({ success: true, data: await recoveryService.verify(req.body.email, req.body.code) }); }
    catch (error) { next(error); }
  });
  recoveryRouter.post("/reset-password", limiter, validate({ body: resetPasswordSchema }), async (req, res, next) => {
    try {
      await recoveryService.reset(req.body.email, req.body.resetToken, req.body.password);
      res.clearCookie("refreshToken"); res.clearCookie("accessToken");
      res.json({ success: true, data: { message: "Your password has been reset. Sign in with your new password." } });
    } catch (error) { next(error); }
  });

  return recoveryRouter;
}

export const recoveryRouter = createRecoveryRouter();
