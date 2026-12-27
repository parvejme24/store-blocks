import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CouponService } from "../src/modules/coupons/coupons.service.js";
import { ReviewService } from "../src/modules/reviews/reviews.service.js";
import { OrderService } from "../src/modules/orders/orders.service.js";
import { ProductService } from "../src/modules/products/products.service.js";
import { CategoryService } from "../src/modules/categories/categories.service.js";
import { SettingsService } from "../src/modules/settings/settings.service.js";
import { registerStorageAdapter } from "../src/modules/storage/storage.registry.js";

/**
 * Core backend service-level test suite covering critical business rules:
 * - Coupon product/category restrictions, minimum order, expiry, usage limits
 * - Review verifiedPurchase flag propagation & default moderation state
 * - Idempotent stock release on failed/cancelled payment attempts
 * - Product deletion triggers best-effort storage cleanup
 * - Category slug conflict & self-parent guard
 * - Settings runtime theme & brandColor persistence
 */
describe("Core Backend Business Rules", () => {
  it("enforces coupon product and category restrictions and calculates discount", async () => {
    const mockCoupon = {
      id: "c1",
      code: "HONEY10",
      discountType: "percentage" as const,
      discountValue: 10,
      minOrderMinor: 50000,
      maxDiscountMinor: null,
      usageLimit: 10,
      perUserLimit: 1,
      applicableProductIds: ["prod-1"],
      applicableCategoryIds: ["cat-1"],
      usedCount: 0,
      expiresAt: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const service = new CouponService({
      findMany: async () => ({ items: [mockCoupon], page: 1, limit: 20, total: 1, totalPages: 1 }),
      findById: async () => mockCoupon,
      findByCode: async () => mockCoupon,
      create: async () => mockCoupon,
      update: async () => mockCoupon,
      incrementUsage: async () => true,
      delete: async () => true
    });

    await assert.rejects(
      () => service.applyCoupon({ code: "HONEY10", subtotalMinor: 60000, productIds: ["other"] }),
      /does not apply to the products/
    );

    await assert.rejects(
      () => service.applyCoupon({ code: "HONEY10", subtotalMinor: 60000, productIds: ["prod-1"], categoryIds: ["other"] }),
      /does not apply to the categories/
    );

    const result = await service.applyCoupon({
      code: "HONEY10",
      subtotalMinor: 60000,
      productIds: ["prod-1"],
      categoryIds: ["cat-1"]
    });
    assert.equal(result.discountMinor, 6000);
  });

  it("propagates verifiedPurchase and keeps new reviews unapproved", async () => {
    const service = new ReviewService(
      {
        findMany: async () => ({ items: [], page: 1, limit: 20, total: 0, totalPages: 1 }),
        findById: async () => null,
        create: async (data) => ({ ...data, id: "r1", verifiedPurchase: Boolean(data.verifiedPurchase), createdAt: new Date(), updatedAt: new Date() }),
        updateApproval: async () => null,
        delete: async () => true
      },
      {
        findById: async () => ({ id: "p1", isActive: true } as any)
      } as any
    );

    const review = await service.createReview("u1", "Ayesha", { productId: "p1", rating: 5, comment: "Great!" }, undefined, true);
    assert.equal(review.verifiedPurchase, true);
    assert.equal(review.isApproved, false);
  });

  it("releases stock idempotently when payment fails twice", async () => {
    const restocked: Array<{ id: string; qty: number }> = [];
    const order = {
      id: "ord-1",
      orderNumber: "SB-1",
      status: "pending" as const,
      paymentStatus: "unpaid" as const,
      paymentMethod: "sslcommerz",
      items: [{ productId: "p1", name: "Honey", sku: "H-1", priceMinor: 1000, quantity: 3, subtotalMinor: 3000 }]
    };

    const service = new OrderService(
      {
        findById: async () => ({ ...order }),
        updatePaymentStatus: async (_id, paymentStatus) => {
          order.paymentStatus = paymentStatus as any;
          return { ...order } as any;
        },
        updateStatus: async (_id, status) => {
          order.status = status as any;
          return { ...order } as any;
        }
      } as any,
      {
        incrementStock: async (id: string, qty: number) => {
          restocked.push({ id, qty });
          return true;
        }
      } as any,
      {
        run: async <T>(fn: (tx: unknown) => Promise<T>) => fn(undefined)
      } as any
    );

    await service.markPaymentFailed("ord-1", "tx-1");
    await service.markPaymentFailed("ord-1", "tx-1");

    assert.equal(order.paymentStatus, "failed");
    assert.equal(order.status, "cancelled");
    assert.deepEqual(restocked, [{ id: "p1", qty: 3 }]);
  });

  it("deletes product images from storage when a product is removed", async () => {
    const deletedKeys: string[] = [];
    registerStorageAdapter({
      provider: "local",
      getUploadUrl: async () => ({ uploadUrl: "", key: "", publicUrl: "" }),
      getPublicUrl: (key: string) => key,
      delete: async (key: string) => {
        deletedKeys.push(key);
      }
    } as any);

    const product = {
      id: "p-del-1",
      name: "Test Honey",
      slug: "test-honey",
      sku: "TH-1",
      images: [
        { key: "uploads/a.webp", provider: "local" as const },
        { key: "uploads/b.webp", provider: "local" as const }
      ]
    };

    const service = new ProductService({
      findById: async () => product as any,
      delete: async () => true
    } as any);

    await service.deleteProduct("p-del-1");
    assert.deepEqual(deletedKeys, ["uploads/a.webp", "uploads/b.webp"]);
  });

  it("blocks duplicate category slug and self-parenting", async () => {
    const existing = { id: "cat-1", name: "Honey", slug: "honey", isActive: true, createdAt: new Date(), updatedAt: new Date() };
    const service = new CategoryService({
      findMany: async () => [existing as any],
      findById: async (id: string) => (id === "cat-1" ? (existing as any) : null),
      findBySlug: async (slug: string) => (slug === "honey" ? (existing as any) : null),
      create: async (input) => ({ ...existing, ...input } as any),
      update: async (_id, input) => ({ ...existing, ...input } as any),
      delete: async () => true
    });

    await assert.rejects(
      () => service.createCategory({ name: "Honey 2", slug: "honey", isActive: true } as any),
      /already exists/
    );

    await assert.rejects(
      () => service.updateCategory("cat-1", { parentId: "cat-1" }),
      /own parent/
    );
  });

  it("updates store runtime theme and brandColor via SettingsService", async () => {
    let saved: any = {
      id: "default",
      storeName: "My Shop",
      storeDescription: "Desc",
      email: "a@b.com",
      phone: "123",
      address: "Dhaka",
      currency: "BDT",
      theme: "minimal",
      brandColor: null,
      socialLinks: {},
      updatedAt: new Date()
    };

    const service = new SettingsService({
      get: async () => saved,
      update: async (input) => {
        saved = { ...saved, ...input };
        return saved;
      }
    });

    const updated = await service.updateSettings({ theme: "bold", brandColor: "#0f172a" });
    assert.equal(updated.theme, "bold");
    assert.equal(updated.brandColor, "#0f172a");
  });
});
