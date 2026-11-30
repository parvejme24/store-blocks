import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { StoreFrame } from "@/components/store/StoreFrame";
import { ACTIVE_TEMPLATE_ID } from "@/config/storefront";
import { getTemplate } from "@/templates/registry";

export const metadata: Metadata = { title: "Payment result", robots: { index: false } };

const RESULTS = {
  paid: {
    icon: CheckCircle2,
    tone: "text-emerald-600",
    title: "Payment received, thank you",
    body: "Your order is confirmed. We have emailed you the details and will let you know when it ships."
  },
  review: {
    icon: Clock,
    tone: "text-amber-600",
    title: "Payment under review",
    body: "Your payment went through and is being checked. We will confirm your order shortly. No need to pay again."
  },
  failed: {
    icon: XCircle,
    tone: "text-destructive",
    title: "Payment was not completed",
    body: "No money was taken, or it will be refunded automatically by your provider. You can try again from your order."
  },
  cancelled: {
    icon: XCircle,
    tone: "text-muted-foreground",
    title: "Payment cancelled",
    body: "You cancelled the payment. Your order is saved; you can pay later or choose cash on delivery."
  }
} as const;

type Status = keyof typeof RESULTS;

/**
 * Where the payment gateway sends customers back, via the API's callback route.
 * The API has already validated the payment; this page only shows the result.
 */
export default async function OrderResultPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string; order?: string }>;
}) {
  const { status, order } = await searchParams;
  const key: Status = status && status in RESULTS ? (status as Status) : "failed";
  const result = RESULTS[key];
  const Icon = result.icon;
  // Order numbers are short codes; anything else is ignored rather than displayed.
  const orderNumber = order && /^[A-Za-z0-9-]{1,40}$/.test(order) ? order : null;

  return (
    <StoreFrame template={getTemplate(ACTIVE_TEMPLATE_ID)}>
      <div className="mx-auto max-w-xl px-4 py-16 sm:py-24">
        <div className="rounded-3xl border border-border bg-card p-8 text-center sm:p-12">
          <Icon className={`mx-auto h-12 w-12 ${result.tone}`} aria-hidden="true" />
          <h1 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">{result.title}</h1>
          {orderNumber && (
            <p className="mt-3 text-sm text-muted-foreground">
              Order <span className="font-mono font-semibold text-foreground">{orderNumber}</span>
            </p>
          )}
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{result.body}</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/products" className="btn-brand">Continue shopping</Link>
            <Link href="/account" className="btn-ghost">My orders</Link>
          </div>
        </div>
      </div>
    </StoreFrame>
  );
}
