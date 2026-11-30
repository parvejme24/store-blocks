import { requireAuth, requireAdmin } from "../auth/auth.middleware.js";
import { Router } from "express";
import { validate } from "../../middlewares/validate.js";
import { idParamSchema } from "../../shared/index.js";
import { productRepository } from "../products/products.repository.impl.js";
import { unitOfWork } from "../../db/unit-of-work.js";
import {
  checkoutInputSchema,
  updateOrderStatusSchema,
  orderQuerySchema,
  trackingQuerySchema
} from "./orders.validation.js";
import { OrderController } from "./orders.controller.js";
import { OrderService } from "./orders.service.js";
import { orderRepository } from "./orders.repository.impl.js";

export function createOrdersRouter(
  orderRepo = orderRepository,
  prodRepo = productRepository,
  uow = unitOfWork
): Router {
  const router = Router();
  const service = new OrderService(orderRepo, prodRepo, uow);
  const controller = new OrderController(service);

  // Public guest tracking must precede /:id; it does not require a session.
  router.get("/track", validate({ query: trackingQuerySchema }), controller.track);

  router.get("/mine", requireAuth, validate({ query: orderQuerySchema }), async (req, res, next) => {
    try {
      const result = await service.getOrders({ ...req.query, customerEmail: req.user!.email } as any);
      res.json({ success: true, data: result.items });
    } catch (error) { next(error); }
  });

  router.get(
    "/",
    requireAdmin,
    validate({ query: orderQuerySchema }),
    controller.list
  );

  router.get(
    "/:id",
    requireAdmin,
    validate({ params: idParamSchema }),
    controller.getById
  );

  router.post(
    "/checkout",
    validate({ body: checkoutInputSchema }),
    controller.checkout
  );

  router.patch(
    "/:id/status",
    requireAdmin,
    validate({ params: idParamSchema, body: updateOrderStatusSchema }),
    controller.updateStatus
  );

  return router;
}

export const ordersRouter = createOrdersRouter();

