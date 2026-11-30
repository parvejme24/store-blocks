import { optionalAuth, requireAuth } from "../auth/auth.middleware.js";
import { Router } from "express";
import { validate } from "../../middlewares/validate.js";
import { productRepository } from "../products/products.repository.impl.js";
import {
  addToCartSchema,
  updateCartItemSchema,
  mergeCartSchema
} from "./cart.validation.js";
import { CartController } from "./cart.controller.js";
import { CartService } from "./cart.service.js";
import { cartRepository } from "./cart.repository.impl.js";

export function createCartRouter(
  cartRepo = cartRepository,
  prodRepo = productRepository
): Router {
  const router = Router();
  const service = new CartService(cartRepo, prodRepo);
  const controller = new CartController(service);

  router.use(optionalAuth);
  router.get("/products", controller.products);
  router.get("/", controller.get);
  router.post("/items", validate({ body: addToCartSchema }), controller.addItem);
  router.patch("/items", validate({ body: updateCartItemSchema }), controller.updateItem);
  router.delete("/", controller.clear);
  router.post("/merge-guest", requireAuth, controller.mergeCookie);
  router.post("/merge", requireAuth, validate({ body: mergeCartSchema }), controller.merge);

  return router;
}

export const cartRouter = createCartRouter();

