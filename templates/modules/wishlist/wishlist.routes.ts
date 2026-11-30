import { Router } from "express";
import { validate } from "../../middlewares/validate.js";
import { requireAuth } from "../auth/auth.middleware.js";
import { productRepository } from "../products/products.repository.impl.js";
import { toggleWishlistSchema, mergeWishlistSchema } from "./wishlist.validation.js";
import { WishlistController } from "./wishlist.controller.js";
import { WishlistService } from "./wishlist.service.js";
import { wishlistRepository } from "./wishlist.repository.impl.js";

export function createWishlistRouter(
  wishRepo = wishlistRepository,
  prodRepo = productRepository
): Router {
  const router = Router();
  const service = new WishlistService(wishRepo, prodRepo);
  const controller = new WishlistController(service);

  router.use(requireAuth);

  router.post("/merge", validate({ body: mergeWishlistSchema }), async (req, res, next) => {
    try {
      await service.mergeItems(req.user!.id, req.body.productIds);
      res.json({ success: true, data: { message: "Wishlist updated" } });
    } catch (error) { next(error); }
  });
  router.get("/products", async (req, res, next) => {
    try {
      const wishlist = await service.getWishlist(req.user!.id);
      const products = await Promise.all(wishlist.productIds.map((id) => prodRepo.findById(id)));
      res.json({ success: true, data: products.filter((product) => product?.isActive).map((product) => ({
        id: product!.id, name: product!.name, slug: product!.slug, priceMinor: product!.priceMinor,
        currency: product!.currency, category: product!.categoryIds[0], stock: product!.stock,
        imageUrl: product!.images[0]?.key, addedAt: wishlist.updatedAt
      })) });
    } catch (error) { next(error); }
  });
  router.get("/", controller.get);
  router.post("/toggle", validate({ body: toggleWishlistSchema }), controller.toggle);
  router.delete("/", controller.clear);

  return router;
}

export const wishlistRouter = createWishlistRouter();

