import { apiGet, apiPost } from "./api";

/**
 * Online checkout through the store API. Prices and totals are calculated on the
 * server from the product catalogue; the browser only sends product ids and quantities.
 */
export type OnlineCheckoutInput = {
  couponCode?: string;
  items: { productId: string; quantity: number }[];
  customer: { name: string; email: string; phone: string };
  shippingAddress: { street: string; city: string; postalCode?: string; country: string };
};

type CreatedOrder = { id: string; orderNumber: string };
type Initiation = { kind: "redirect"; url: string } | { kind: string; url?: string };

/**
 * 1. Creates the order (payment method SSLCommerz).
 * 2. Starts the payment; the API returns the SSLCommerz payment page.
 * Returns that page's URL, or a message to show the shopper.
 */
export async function startSslcommerzCheckout(
  input: OnlineCheckoutInput
): Promise<{ ok: true; url: string; orderNumber: string } | { ok: false; message: string }> {
  const order = await apiPost<CreatedOrder>("/api/orders/checkout", { ...input, paymentMethod: "sslcommerz" });
  if (!order.ok) return { ok: false, message: order.message };

  const payment = await apiPost<Initiation>("/api/payments/initiate", { orderId: order.data.id });
  if (!payment.ok) return { ok: false, message: payment.message };
  if (payment.data.kind !== "redirect" || !payment.data.url) {
    return { ok: false, message: "The payment page could not be opened. Please try again." };
  }
  // Only ever send the shopper to SSLCommerz itself.
  const host = new URL(payment.data.url).hostname;
  if (!/(^|\.)sslcommerz\.com$/.test(host)) {
    return { ok: false, message: "Unexpected payment address. Please contact the store." };
  }
  return { ok: true, url: payment.data.url, orderNumber: order.data.orderNumber };
}

export type PaymentMethodInfo = { id: string; label: string; testMode?: boolean };

/** Payment gateways the API has enabled, including whether each is in sandbox (test) mode. */
export function fetchPaymentMethods() {
  return apiGet<PaymentMethodInfo[]>("/api/payments/methods");
}

/** Cash-on-delivery checkout: totals and stock are validated by the backend. */
export function placeCodOrder(input: OnlineCheckoutInput) {
  return apiPost<CreatedOrder & { totalMinor: number; currency: string }>("/api/orders/checkout", { ...input, paymentMethod: "cod" });
}
