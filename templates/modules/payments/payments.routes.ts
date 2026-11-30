import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { validate } from "../../middlewares/validate.js";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import { AppError, ErrorCodes, PaymentAdapter, PaymentVerification } from "../../shared/index.js";
import { getAllPaymentAdapters, getPaymentAdapter } from "./payments.registry.js";
import { orderRepository } from "../orders/orders.repository.impl.js";
import { OrderService } from "../orders/orders.service.js";
import { productRepository } from "../products/products.repository.impl.js";
import { unitOfWork } from "../../db/unit-of-work.js";

const initiateSchema = z.object({
  orderId: z.string().min(1, "Order ID is required"),
  /** Wallet chosen at checkout (bkash, nagad, rocket, upay). Opens the gateway on that wallet. */
  wallet: z.enum(["bkash", "nagad", "rocket", "upay"]).optional()
});

const gatewayParamSchema = z.object({ gateway: z.string().min(1).max(40) });

type Outcome = "paid" | "review" | "failed" | "cancelled";

export function createPaymentsRouter(): Router {
  const router = Router();
  const orderService = new OrderService(orderRepository, productRepository, unitOfWork);

  const adapterFor = (gateway: string): PaymentAdapter => {
    const adapter = getPaymentAdapter(gateway);
    if (!adapter) {
      throw new AppError(ErrorCodes.PAYMENT_METHOD_NOT_SUPPORTED, `Unknown payment gateway: ${gateway}`, 400);
    }
    return adapter;
  };

  /**
   * Applies a verified gateway result to the order. The rules from docs/contracts.md:
   * the transaction must be the attempt we started, and amount and currency must match
   * the order exactly, before the order is marked paid.
   */
  async function settle(verification: PaymentVerification): Promise<{ outcome: Outcome; orderNumber?: string }> {
    const order = verification.orderId ? await orderRepository.findById(verification.orderId) : null;
    if (!order) {
      logger.warn({ tranId: verification.transactionId }, "Payment callback for an unknown order");
      return { outcome: "failed" };
    }
    const context = { orderId: order.id, tranId: verification.transactionId };

    if (order.paymentStatus === "paid") return { outcome: "paid", orderNumber: order.orderNumber };

    if (!order.transactionId || order.transactionId !== verification.transactionId) {
      logger.warn(context, "Payment callback does not match the order's current payment attempt");
      return { outcome: "failed", orderNumber: order.orderNumber };
    }

    if (verification.status === "paid") {
      const amountMatches = verification.amountMinor === order.totalMinor;
      const currencyMatches = verification.currency.toUpperCase() === order.currency.toUpperCase();
      if (!amountMatches || !currencyMatches) {
        // Do not mark paid. Staff can reconcile from the gateway's merchant panel.
        logger.error(
          { ...context, paidMinor: verification.amountMinor, expectedMinor: order.totalMinor, currency: verification.currency },
          "Paid amount or currency does not match the order"
        );
        return { outcome: "review", orderNumber: order.orderNumber };
      }
      await orderService.markOrderPaid(order.id, verification.transactionId);
      logger.info(context, "Order paid");
      return { outcome: "paid", orderNumber: order.orderNumber };
    }

    if (verification.status === "pending") {
      logger.warn(context, "Payment held for review by the gateway");
      return { outcome: "review", orderNumber: order.orderNumber };
    }

    await orderService.markPaymentFailed(order.id, verification.transactionId);
    return { outcome: verification.status === "cancelled" ? "cancelled" : "failed", orderNumber: order.orderNumber };
  }

  /** Where the customer lands after the gateway. The storefront shows the matching message. */
  const resultUrl = (outcome: Outcome, orderNumber?: string) => {
    const url = new URL("/order/result", env.FRONTEND_URL);
    url.searchParams.set("status", outcome);
    if (orderNumber) url.searchParams.set("order", orderNumber);
    return url.toString();
  };

  router.get("/methods", (_req: Request, res: Response): void => {
    const methods = getAllPaymentAdapters().map((adapter) => ({
      id: adapter.id,
      label: adapter.label,
      testMode: adapter.testMode === true
    }));
    res.status(200).json({ success: true, data: methods });
  });

  /** Starts an online payment for an existing order. The amount always comes from the order. */
  router.post(
    "/initiate",
    validate({ body: initiateSchema }),
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const { orderId, wallet } = req.body as z.infer<typeof initiateSchema>;
        const order = await orderService.getOrderById(orderId);

        if (order.paymentStatus === "paid") {
          throw new AppError(ErrorCodes.CONFLICT, "This order is already paid", 409);
        }
        if (order.status === "cancelled") {
          throw new AppError(ErrorCodes.INVALID_ORDER_STATUS, "This order was cancelled", 409);
        }
        if (order.paymentMethod === "cod") {
          throw new AppError(ErrorCodes.PAYMENT_METHOD_NOT_SUPPORTED, "Cash on delivery orders are paid to the courier", 400);
        }

        const adapter = adapterFor(order.paymentMethod);
        const callback = (kind: "success" | "fail" | "cancel" | "ipn") =>
          new URL(`/api/payments/${adapter.id}/${kind}`, env.API_URL).toString();

        const result = await adapter.initiate({
          id: order.id,
          orderNumber: order.orderNumber,
          amountMinor: order.totalMinor,
          currency: order.currency,
          customer: { name: order.customer.name, email: order.customer.email, phone: order.customer.phone },
          shippingAddress: {
            street: order.shippingAddress.street,
            city: order.shippingAddress.city,
            postalCode: order.shippingAddress.postalCode,
            country: order.shippingAddress.country
          },
          callbackUrls: {
            successUrl: callback("success"),
            failUrl: callback("fail"),
            cancelUrl: callback("cancel"),
            notifyUrl: callback("ipn")
          },
          preferredMethod: wallet
        });

        // Remember this attempt so callbacks for any other transaction are rejected.
        await orderService.recordPaymentAttempt(order.id, result.transactionId);

        res.status(200).json({
          success: true,
          data: result.kind === "redirect" ? { kind: "redirect", url: result.url } : { kind: result.kind }
        });
      } catch (error) {
        next(error);
      }
    }
  );

  /**
   * The gateway sends the customer's browser here with a form POST.
   * We validate with the gateway, update the order, then redirect to the storefront.
   */
  const browserCallback = async (req: Request, res: Response): Promise<void> => {
    let outcome: Outcome = "failed";
    let orderNumber: string | undefined;
    try {
      const adapter = adapterFor(String(req.params.gateway));
      const verification = await adapter.verify({
        params: req.params as Record<string, string>,
        query: req.query as Record<string, string | string[] | undefined>,
        body: req.body,
        headers: req.headers
      });
      ({ outcome, orderNumber } = await settle(verification));
    } catch (error) {
      logger.error({ err: error instanceof Error ? error.message : "unknown" }, "Payment callback failed");
    }
    res.redirect(303, resultUrl(outcome, orderNumber));
  };

  router.post("/:gateway/success", validate({ params: gatewayParamSchema }), browserCallback);
  router.post("/:gateway/fail", validate({ params: gatewayParamSchema }), browserCallback);
  router.post("/:gateway/cancel", validate({ params: gatewayParamSchema }), browserCallback);

  /** Server-to-server notification (SSLCommerz IPN). A non-2xx reply makes the gateway retry. */
  router.post(
    "/:gateway/ipn",
    validate({ params: gatewayParamSchema }),
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const adapter = adapterFor(String(req.params.gateway));
        const verification = await adapter.handleWebhook({
          headers: req.headers,
          rawBody: JSON.stringify(req.body ?? {}),
          body: req.body
        });
        if (verification) await settle(verification);
        res.status(200).type("text/plain").send("OK");
      } catch (error) {
        next(error);
      }
    }
  );

  return router;
}

export const paymentsRouter = createPaymentsRouter();
