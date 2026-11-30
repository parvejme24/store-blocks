import crypto from "node:crypto";
import { AppError, ErrorCodes, TxContext } from "../../shared/index.js";
import { ProductRepository } from "../products/products.repository.js";
import { Wishlist } from "./wishlist.validation.js";
import { WishlistRepository } from "./wishlist.repository.js";

export class WishlistService {
  constructor(
    private readonly wishlistRepo: WishlistRepository,
    private readonly productRepo: ProductRepository
  ) {}

  async getWishlist(userId: string, tx?: TxContext): Promise<Wishlist> {
    let wishlist = await this.wishlistRepo.findByUserId(userId, tx);
    if (!wishlist) {
      wishlist = {
        id: crypto.randomUUID(),
        userId,
        productIds: [],
        updatedAt: new Date()
      };
      await this.wishlistRepo.save(wishlist, tx);
    }
    return wishlist;
  }

  async toggleItem(userId: string, productId: string, tx?: TxContext): Promise<Wishlist> {
    const product = await this.productRepo.findById(productId, tx);
    if (!product) {
      throw new AppError(ErrorCodes.PRODUCT_NOT_FOUND, "Product not found", 404);
    }

    const wishlist = await this.getWishlist(userId, tx);
    const index = wishlist.productIds.indexOf(productId);

    if (index > -1) {
      wishlist.productIds.splice(index, 1);
    } else {
      wishlist.productIds.push(productId);
    }

    wishlist.updatedAt = new Date();
    return this.wishlistRepo.save(wishlist, tx);
  }

  async mergeItems(userId: string, productIds: string[]): Promise<void> {
    const wishlist = await this.getWishlist(userId);
    const products = await Promise.all([...new Set(productIds)].map((id) => this.productRepo.findById(id)));
    wishlist.productIds = [...new Set([...wishlist.productIds, ...products.filter((product) => product?.isActive).map((product) => product!.id)])];
    wishlist.updatedAt = new Date();
    await this.wishlistRepo.save(wishlist);
  }

  async clearWishlist(userId: string, tx?: TxContext): Promise<Wishlist> {
    const wishlist = await this.getWishlist(userId, tx);
    wishlist.productIds = [];
    wishlist.updatedAt = new Date();
    return this.wishlistRepo.save(wishlist, tx);
  }
}

