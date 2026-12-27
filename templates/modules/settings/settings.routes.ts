import { Router } from "express";
import { requireAdmin } from "../auth/auth.middleware.js";
import { validate } from "../../middlewares/validate.js";
import { updateSettingsSchema } from "./settings.validation.js";
import { SettingsController } from "./settings.controller.js";
import { SettingsService } from "./settings.service.js";
import { settingsRepository } from "./settings.repository.impl.js";

export function createSettingsRouter(
  repo = settingsRepository
): Router {
  const router = Router();
  const service = new SettingsService(repo);
  const controller = new SettingsController(service);

  router.get("/", controller.get);
  router.patch(
    "/",
    requireAdmin,
    validate({ body: updateSettingsSchema }),
    controller.update
  );

  return router;
}

export const settingsRouter = createSettingsRouter();

