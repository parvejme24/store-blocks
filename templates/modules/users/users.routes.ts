import { requireAuth, requireAdmin } from "../auth/auth.middleware.js";
import { Router } from "express";
import { validate } from "../../middlewares/validate.js";
import { idParamSchema } from "../../shared/index.js";
import {
  updateUserProfileSchema,
  adminUpdateUserSchema,
  userQuerySchema
} from "./users.validation.js";
import { UserController } from "./users.controller.js";
import { UserService } from "./users.service.js";
import { userRepository } from "./users.repository.impl.js";

export function createUsersRouter(
  repo = userRepository
): Router {
  const router = Router();
  const service = new UserService(repo);
  const controller = new UserController(service);

  // Profile endpoints (require auth)
  router.get("/profile", requireAuth, controller.getProfile);
  router.patch(
    "/profile",
    requireAuth,
    validate({ body: updateUserProfileSchema }),
    controller.updateProfile
  );

  router.use(requireAdmin);

  // Admin endpoints
  router.get(
    "/",
    validate({ query: userQuerySchema }),
    controller.list
  );

  router.get(
    "/:id",
    validate({ params: idParamSchema }),
    controller.getById
  );

  router.patch(
    "/:id",
    validate({ params: idParamSchema, body: adminUpdateUserSchema }),
    controller.adminUpdate
  );

  router.delete(
    "/:id",
    validate({ params: idParamSchema }),
    controller.delete
  );

  return router;
}

export const usersRouter = createUsersRouter();

