import { ShippingService } from "../shipping/shipping.service.js";
import { shippingRepository } from "../shipping/shipping.repository.impl.js";
import { CouponService } from "../coupons/coupons.service.js";
import { couponRepository } from "../coupons/coupons.repository.impl.js";
import { AppError, ErrorCodes, Paginated, TxContext, UnitOfWork } from "../../shared/index.js";
import { ProductRepository } from "../products/products.repository.js";
import {
  Order,
  OrderStatus,
  CheckoutInput,
  OrderQuery,
  OrderItem
} from "./orders.validation.js";
import { OrderRepository } from "./orders.repository.js";

export class OrderService {
  constructor(
    private readonly orderRepo: OrderRepository,
    private readonly productRepo: ProductRepository,
    private readonly uow: UnitOfWork,
    private readonly shipping = new ShippingService(shippingRepository),
    private readonly coupons = new CouponService(couponRepository)
  ) {}

  async getOrders(query: OrderQuery): Promise<Paginated<Order>> {
    return this.orderRepo.findMany(query);
  }

  /** Guest tracking summary excludes contact details, addresses and internal notes. */
  async trackOrder(reference: string): Promise<Pick<Order, "id" | "orderNumber" | "status" | "subtotalMinor" | "currency"> & { customerName: string }> {
    let order = await this.orderRepo.findByOrderNumber(reference);
    // Both supported databases use UUIDs or MongoDB ObjectIds for order IDs.
    const isId = /^[0-9a-f]{24}$/i.test(reference) || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reference);
    if (!order && isId) order = await this.orderRepo.findById(reference);
    if (!order) throw new AppError(ErrorCodes.ORDER_NOT_FOUND, "Order not found", 404);
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      customerName: order.customer.name,
      subtotalMinor: order.subtotalMinor,
      currency: order.currency
    };
  }

  async getOrderById(id: string, tx?: TxContext): Promise<Order> {
    const order = await this.orderRepo.findById(id, tx);
    if (!order) {
      throw new AppError(ErrorCodes.ORDER_NOT_FOUND, `Order not found with id: ${id}`, 404);
    }
    return order;
  }

  async getOrderByOrderNumber(orderNumber: string, tx?: TxContext): Promise<Order> {
    const order = await this.orderRepo.findByOrderNumber(orderNumber, tx);
    if (!order) {
      throw new AppError(ErrorCodes.ORDER_NOT_FOUND, `Order not found with orderNumber: ${orderNumber}`, 404);
    }
    return order;
  }

  async checkout(input: CheckoutInput): Promise<Order> {
    if (!input.items || input.items.length === 0) {
      throw new AppError(ErrorCodes.CART_EMPTY, "Cannot checkout with empty items", 400);
    }

    return this.uow.run(async (tx) => {
      const orderItems: OrderItem[] = [];
      let subtotalMinor = 0;
      let currency = "BDT";

      for (const item of input.items) {
        const product = await this.productRepo.findById(item.productId, tx);
        if (!product || !product.isActive) {
          throw new AppError(
            ErrorCodes.PRODUCT_NOT_FOUND,
            `Product not available: ${item.productId}`,
            404
          );
        }

        if (orderItems.length && product.currency !== currency) throw new AppError(ErrorCodes.VALIDATION_ERROR, "All items must use the same currency", 400);
        currency = product.currency;
        let itemPrice = product.priceMinor;
        let itemSku = product.sku;
        let itemName = product.name;

        if (item.variantId) {
          const variant = product.variants.find((v) => v.id === item.variantId);
          if (!variant) {
            throw new AppError(
              ErrorCodes.PRODUCT_NOT_FOUND,
              `Variant not found on product ${product.name}`,
              404
            );
          }
          if (variant.priceMinor !== undefined) {
            itemPrice = variant.priceMinor;
          }
          itemSku = variant.sku;
          itemName = `${product.name} (${variant.name})`;
        }

        // Atomically decrement stock
        const stockAvailable = await this.productRepo.decrementStock(product.id, item.quantity, tx);
        if (!stockAvailable) {
          throw new AppError(
            ErrorCodes.OUT_OF_STOCK,
            `Not enough stock for product: ${product.name}`,
            422
          );
        }

        const lineSubtotal = itemPrice * item.quantity;
        subtotalMinor += lineSubtotal;

        orderItems.push({
          productId: product.id,
          variantId: item.variantId,
          name: itemName,
          sku: itemSku,
          priceMinor: itemPrice,
          quantity: item.quantity,
          subtotalMinor: lineSubtotal
        });
      }

      const { rateMinor: shippingMinor } = await this.shipping.calculateRate({ city: input.shippingAddress.city, subtotalMinor }, tx);
      let discountMinor = 0;
      if (input.couponCode) {
        const applied = await this.coupons.applyCoupon({ code: input.couponCode, subtotalMinor }, tx);
        if (!await couponRepository.incrementUsage(applied.coupon.id, tx)) {
          throw new AppError("COUPON_LIMIT_REACHED", "This coupon is no longer available", 422);
        }
        discountMinor = applied.discountMinor;
      }
      const totalMinor = subtotalMinor + shippingMinor - discountMinor;

      const orderNumber = `SB-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;

      return this.orderRepo.create(
        {
          orderNumber,
          status: "pending",
          paymentStatus: "unpaid",
          paymentMethod: input.paymentMethod,
          customer: input.customer,
          shippingAddress: input.shippingAddress,
          items: orderItems,
          subtotalMinor,
          shippingMinor,
          discountMinor,
          totalMinor,
          currency,
          notes: input.notes
        },
        tx
      );
    });
  }

  async updateOrderStatus(id: string, status: OrderStatus, tx?: TxContext): Promise<Order> {
    await this.getOrderById(id, tx);
    const updated = await this.orderRepo.updateStatus(id, status, tx);
    if (!updated) {
      throw new AppError(ErrorCodes.ORDER_NOT_FOUND, `Order not found with id: ${id}`, 404);
    }
    return updated;
  }

  /**
   * Stores the gateway transaction id for a new payment attempt, so callbacks can be
   * matched to the attempt the store started. A paid order is never changed.
   */
  async recordPaymentAttempt(orderId: string, transactionId: string, tx?: TxContext): Promise<Order> {
    const existing = await this.getOrderById(orderId, tx);
    if (existing.paymentStatus === "paid") {
      throw new AppError(ErrorCodes.CONFLICT, "This order is already paid", 409);
    }
    const updated = await this.orderRepo.updatePaymentStatus(orderId, "unpaid", transactionId, tx);
    return updated ?? existing;
  }

  /**
   * Records a failed or cancelled payment attempt and releases reserved stock once.
   * Guarded idempotently so repeated webhooks never double-restock or downgrade a paid order.
   */
  async markPaymentFailed(orderId: string, transactionId: string, tx?: TxContext): Promise<void> {
    const release = async (session?: TxContext) => {
      const existing = await this.orderRepo.findById(orderId, session);
      if (!existing || existing.paymentStatus === "paid" || existing.paymentStatus === "failed") return;
      await this.orderRepo.updatePaymentStatus(orderId, "failed", transactionId, session);
      if (existing.status === "pending") {
        await this.orderRepo.updateStatus(orderId, "cancelled", session);
      }
      for (const item of existing.items) {
        await this.productRepo.incrementStock(item.productId, item.quantity, session);
      }
    };

    if (tx) {
      await release(tx);
    } else {
      await this.uow.run((session) => release(session));
    }
  }

  async markOrderPaid(
    orderId: string,
    transactionId: string,
    tx?: TxContext
  ): Promise<Order> {
    const existing = await this.getOrderById(orderId, tx);
    if (existing.paymentStatus === "paid") {
      return existing; // idempotent
    }

    const updated = await this.orderRepo.updatePaymentStatus(orderId, "paid", transactionId, tx);
    if (updated && updated.status === "pending") {
      await this.orderRepo.updateStatus(orderId, "confirmed", tx);
    }
    return updated!;
  }
}

