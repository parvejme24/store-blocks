import crypto from "node:crypto";
import { z } from "zod";
import {
  AppError,
  ErrorCodes,
  PaymentAdapter,
  OrderForPayment,
  PaymentInitiation,
  PaymentVerification,
  PaymentCallbackRequest,
  PaymentWebhookRequest
} from "../../../shared/index.js";

/**
 * SSLCommerz gateway (cards, bKash, Nagad, Rocket, Upay, internet banking).
 * Docs: https://developer.sslcommerz.com/doc/v4/
 *
 * Flow: initiate -> customer pays on the SSLCommerz page -> SSLCommerz POSTs the
 * customer's browser to our success/fail/cancel URL and calls our IPN URL ->
 * we confirm every payment with the Order Validation API before trusting it.
 */

const envSchema = z.object({
  SSLCOMMERZ_STORE_ID: z
    .string({ required_error: "SSLCOMMERZ_STORE_ID is required" })
    .min(1, "SSLCOMMERZ_STORE_ID is required"),
  SSLCOMMERZ_STORE_PASSWORD: z
    .string({ required_error: "SSLCOMMERZ_STORE_PASSWORD is required" })
    .min(1, "SSLCOMMERZ_STORE_PASSWORD is required"),
  // Explicit on purpose: a missing value must not silently switch a live store to sandbox, or the reverse.
  SSLCOMMERZ_IS_SANDBOX: z.enum(["true", "false"], {
    errorMap: () => ({ message: 'SSLCOMMERZ_IS_SANDBOX must be "true" or "false"' })
  })
});

type SslcConfig = { storeId: string; storePassword: string; sandbox: boolean; baseUrl: string };

/** Validates the env at startup. Error messages name the variables, never their values. */
function loadConfig(): SslcConfig {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => issue.message).join("; ");
    throw new Error(`SSLCommerz is not configured: ${problems}`);
  }
  const sandbox = parsed.data.SSLCOMMERZ_IS_SANDBOX === "true";
  return {
    storeId: parsed.data.SSLCOMMERZ_STORE_ID,
    storePassword: parsed.data.SSLCOMMERZ_STORE_PASSWORD,
    sandbox,
    baseUrl: sandbox ? "https://sandbox.sslcommerz.com" : "https://securepay.sslcommerz.com"
  };
}

/**
 * Checkout wallet -> SSLCommerz `multi_card_name`, so the gateway opens on that wallet.
 * Nagad has no dedicated code in the v4 docs, so it uses the "all mobile banking" group.
 */
const WALLET_GATEWAYS: Record<string, string> = {
  bkash: "bkash",
  rocket: "dbblmobilebanking",
  upay: "upay",
  nagad: "mobilebank",
  mfs: "mobilebank"
};

const REQUEST_TIMEOUT_MS = 15_000;

/** SSLCommerz field limits (characters). */
const clip = (value: string | undefined, max: number) => (value ?? "").trim().slice(0, max);

type InitResponse = { status?: string; failedreason?: string; GatewayPageURL?: string };

type ValidationResponse = {
  status?: string; // VALID | VALIDATED | INVALID_TRANSACTION
  tran_id?: string;
  val_id?: string;
  amount?: string;
  currency?: string;
  currency_type?: string;
  currency_amount?: string;
  value_a?: string;
  bank_tran_id?: string;
  card_type?: string;
  risk_level?: string;
  risk_title?: string;
  tran_date?: string;
};

/** Fields SSLCommerz posts to the success/fail/cancel URLs and the IPN URL. */
type CallbackBody = {
  val_id?: string;
  tran_id?: string;
  value_a?: string;
  status?: string;
  amount?: string;
  currency?: string;
};

function readBody(body: unknown): CallbackBody {
  if (!body || typeof body !== "object") return {};
  const pick = (key: keyof CallbackBody) => {
    const value = (body as Record<string, unknown>)[key];
    return typeof value === "string" ? value : undefined;
  };
  return {
    val_id: pick("val_id"),
    tran_id: pick("tran_id"),
    value_a: pick("value_a"),
    status: pick("status"),
    amount: pick("amount"),
    currency: pick("currency")
  };
}

const toMinor = (major: string | undefined) => Math.round(Number(major ?? 0) * 100);

export class SSLCommerzPaymentAdapter implements PaymentAdapter {
  readonly id = "sslcommerz";
  readonly label = "SSLCommerz";
  private readonly config: SslcConfig;

  constructor(config: SslcConfig = loadConfig()) {
    this.config = config;
  }

  get isSandbox(): boolean {
    return this.config.sandbox;
  }

  get testMode(): boolean {
    return this.config.sandbox;
  }

  async initiate(order: OrderForPayment): Promise<PaymentInitiation> {
    // tran_id is limited to 30 characters and must be unique per attempt.
    const transactionId = `SB${Date.now().toString(36)}${crypto.randomBytes(5).toString("hex")}`.toUpperCase();

    const form = new URLSearchParams({
      store_id: this.config.storeId,
      store_passwd: this.config.storePassword,
      total_amount: (order.amountMinor / 100).toFixed(2),
      currency: order.currency,
      tran_id: transactionId,
      success_url: order.callbackUrls.successUrl,
      fail_url: order.callbackUrls.failUrl,
      cancel_url: order.callbackUrls.cancelUrl,
      cus_name: clip(order.customer.name, 50),
      cus_email: clip(order.customer.email, 50),
      cus_phone: clip(order.customer.phone, 20),
      cus_add1: clip(order.shippingAddress.street, 50),
      cus_city: clip(order.shippingAddress.city, 50),
      cus_postcode: clip(order.shippingAddress.postalCode, 30),
      cus_country: clip(order.shippingAddress.country, 50),
      shipping_method: "NO",
      num_of_item: "1",
      product_name: clip(`Order ${order.orderNumber}`, 255),
      product_category: "Ecommerce",
      product_profile: "general",
      // Echoed back on every callback: lets us find the order, then we check tran_id matches it.
      value_a: order.id
    });
    if (order.callbackUrls.notifyUrl) form.set("ipn_url", order.callbackUrls.notifyUrl);
    const gateway = order.preferredMethod ? WALLET_GATEWAYS[order.preferredMethod] : undefined;
    if (gateway) form.set("multi_card_name", gateway);

    const data = await this.request<InitResponse>(`${this.config.baseUrl}/gwprocess/v4/api.php`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString()
    });

    if (data.status === "SUCCESS" && data.GatewayPageURL) {
      return { kind: "redirect", url: data.GatewayPageURL, transactionId };
    }
    // failedreason is a gateway message (e.g. "Store Credential Error"); it never contains our secrets.
    throw new AppError(
      ErrorCodes.PAYMENT_FAILED,
      `Could not start SSLCommerz payment: ${data.failedreason || "unknown error"}`,
      502
    );
  }

  /** Confirms a success/fail/cancel callback with the Order Validation API. Never trusts the posted fields. */
  async verify(req: PaymentCallbackRequest): Promise<PaymentVerification> {
    const body = readBody(req.body);
    const orderId = body.value_a ?? "";

    if (!body.val_id) {
      // Fail and cancel callbacks carry no val_id: nothing was paid.
      const cancelled = (body.status ?? "").toUpperCase() === "CANCELLED";
      return {
        transactionId: body.tran_id ?? "",
        orderId,
        status: cancelled ? "cancelled" : "failed",
        amountMinor: toMinor(body.amount),
        currency: body.currency ?? "BDT",
        raw: { status: body.status, tran_id: body.tran_id }
      };
    }

    const query = new URLSearchParams({
      val_id: body.val_id,
      store_id: this.config.storeId,
      store_passwd: this.config.storePassword,
      v: "1",
      format: "json"
    });
    const data = await this.request<ValidationResponse>(
      `${this.config.baseUrl}/validator/api/validationserverAPI.php?${query.toString()}`,
      { method: "GET" }
    );

    const valid = data.status === "VALID" || data.status === "VALIDATED";
    // risk_level 1: SSLCommerz asks merchants to hold the order and verify the customer first.
    const risky = data.risk_level === "1";

    return {
      transactionId: data.tran_id ?? body.tran_id ?? "",
      orderId: data.value_a ?? orderId,
      status: valid ? (risky ? "pending" : "paid") : "failed",
      // For non-BDT payments, currency_type/currency_amount hold the original currency and amount.
      amountMinor: toMinor(data.currency_amount ?? data.amount),
      currency: data.currency_type ?? data.currency ?? "BDT",
      // Audit record without card details.
      raw: {
        status: data.status,
        tran_id: data.tran_id,
        val_id: data.val_id,
        bank_tran_id: data.bank_tran_id,
        card_type: data.card_type,
        risk_level: data.risk_level,
        risk_title: data.risk_title,
        tran_date: data.tran_date
      }
    };
  }

  /** IPN: SSLCommerz calls this server-to-server. Same validation as the browser callback. */
  async handleWebhook(req: PaymentWebhookRequest): Promise<PaymentVerification | null> {
    const body = readBody(req.body);
    if (!body.val_id) return null;
    return this.verify({ params: {}, query: {}, body: req.body, headers: req.headers });
  }

  private async request<T>(url: string, init: RequestInit): Promise<T> {
    let response: Response;
    try {
      response = await fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch {
      throw new AppError(ErrorCodes.PAYMENT_FAILED, "SSLCommerz did not respond. Please try again.", 504);
    }
    if (!response.ok) {
      throw new AppError(ErrorCodes.PAYMENT_FAILED, `SSLCommerz returned HTTP ${response.status}`, 502);
    }
    return (await response.json()) as T;
  }
}

export const sslcommerzAdapter = new SSLCommerzPaymentAdapter();
