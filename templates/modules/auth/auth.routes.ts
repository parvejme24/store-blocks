import { recoveryRouter } from "./auth-recovery.routes.js";
import { emailVerificationRouter } from "./auth-verification.routes.js";
import { Router } from "express";
import { validate } from "../../middlewares/validate.js";
import { userRepository } from "../users/users.repository.impl.js";
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema
} from "./auth.validation.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { requireAuth } from "./auth.middleware.js";

export function createAuthRouter(userRepo = userRepository): Router {
  const router = Router();
  const service = new AuthService(userRepo);
  const controller = new AuthController(service);

  router.use(recoveryRouter);
  router.use(emailVerificationRouter);

  router.post("/register", validate({ body: registerSchema }), controller.register);
  router.post("/login", validate({ body: loginSchema }), controller.login);
  router.post("/refresh", validate({ body: refreshTokenSchema }), controller.refresh);
  router.post("/logout", controller.logout);
  router.get("/me", requireAuth, controller.me);

  return router;
}

export const authRouter = createAuthRouter();

