import { requireAdmin } from "../auth/auth.middleware.js";
import { Router } from "express";
import { validate } from "../../middlewares/validate.js";
import { idParamSchema } from "../../shared/index.js";
import {
  createCouponSchema,
  updateCouponSchema,
  applyCouponSchema,
  couponQuerySchema
} from "./coupons.validation.js";
import { CouponController } from "./coupons.controller.js";
import { CouponService } from "./coupons.service.js";
import { couponRepository } from "./coupons.repository.impl.js";

export function createCouponsRouter(repo = couponRepository): Router {
  const router = Router();
  const service = new CouponService(repo);
  const controller = new CouponController(service);

  router.post("/apply", validate({ body: applyCouponSchema }), controller.apply);
  router.use(requireAdmin);
  router.get("/", validate({ query: couponQuerySchema }), controller.list);
  router.get("/:id", validate({ params: idParamSchema }), controller.getById);
  router.post("/", validate({ body: createCouponSchema }), controller.create);
  router.patch("/:id", validate({ params: idParamSchema, body: updateCouponSchema }), controller.update);
  router.delete("/:id", validate({ params: idParamSchema }), controller.delete);

  return router;
}

export const couponsRouter = createCouponsRouter();

