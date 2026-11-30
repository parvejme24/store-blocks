"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Loader2, PackageSearch, Search } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { OrderTimeline } from "@/components/store/OrderTimeline";
import { apiGet } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { ORDER_STAGES, orderTimelineSteps, type OrderEvent, type OrderStatus } from "@/lib/order-timeline";

export type TrackingOrder = {
  id: string;
  orderNumber: string;
  status: OrderStatus | "returned";
  customerName: string;
  subtotalMinor: number;
  currency: string;
  events?: OrderEvent[];
};

export function TrackOrderContent({ demoOrders, contactHref = "/contact", initialQuery = "" }: { demoOrders?: TrackingOrder[]; contactHref?: string; initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [order, setOrder] = useState<TrackingOrder | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    const id = query.trim();
    setOrder(null);
    setError("");
    if (!id) {
      setError("Enter your order ID to search.");
      return;
    }
    setLoading(true);
    try {
      let found: TrackingOrder | undefined;
      if (demoOrders) {
        const normalized = id.replace(/^#/, "").toLowerCase();
        found = demoOrders.find((item) => item.id.toLowerCase() === normalized || item.orderNumber.replace(/^#/, "").toLowerCase() === normalized);
      } else {
        const result = await apiGet<TrackingOrder>(`/api/orders/track?reference=${encodeURIComponent(id)}`);
        if (!result.ok) {
          setError(result.status === 404 || result.status === 400
            ? "No order found. Check your order ID and try again."
            : "We couldn’t load your order. Please try again in a moment.");
          return;
        }
        found = result.data;
      }
      if (!found) {
        setError("No order found. Check your order ID and try again.");
      } else if (found.status !== "cancelled" && found.status !== "returned" && !ORDER_STAGES.some((stage) => stage.key === found.status)) {
        setError("Order status is currently unavailable. Please contact us for an update.");
      } else {
        setOrder(found);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-20">
      <Reveal immediate distance={12}>
        <header className="text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-accent text-primary">
            <PackageSearch className="h-8 w-8" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">Track your order</h1>
          <p className="mt-3 text-muted-foreground">Enter your order ID to see its latest status below. No login needed.</p>
        </header>
        <form onSubmit={search} className="mt-8 rounded-2xl border border-border bg-card p-5 sm:p-7">
          <label htmlFor="tracking-order-id" className="mb-2 block text-sm font-semibold">Order ID</label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="tracking-order-id"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={demoOrders ? "e.g. #1040 or o1" : "Enter your order ID"}
              maxLength={100}
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby={error ? "tracking-error" : "tracking-hint"}
              aria-invalid={!!error}
              className="h-12 w-full min-w-0 rounded-lg border border-input bg-background px-4 text-base outline-none focus:border-primary focus:ring-2 focus:ring-ring/30 sm:flex-1"
            />
            <button type="submit" disabled={loading} className="btn-brand h-12 shrink-0 justify-center disabled:opacity-60">
              {loading ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
              {loading ? "Searching…" : "Track order"}
            </button>
          </div>
          <p id="tracking-hint" className="mt-3 text-xs text-muted-foreground">
            {demoOrders ? "Theme preview: try demo order #1040 or o1." : "You can find your order ID in your confirmation email."}
          </p>
          {error && <p id="tracking-error" role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
        </form>
      </Reveal>
      <div aria-live="polite" aria-busy={loading}>
        {order && (
          <Reveal immediate distance={12} key={order.id} className="mt-6 rounded-2xl border border-border bg-card p-5 sm:p-7">
            <h2 className="break-words text-xl font-bold">Order {order.orderNumber}</h2>
            <dl className="my-5 space-y-2 border-b border-border pb-5 text-sm">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="shrink-0 text-muted-foreground">Customer</dt>
                <dd className="min-w-0 break-words text-right font-medium">{order.customerName}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-muted-foreground">Product total</dt>
                <dd className="text-right font-medium tabular-nums">{formatPrice(order.subtotalMinor, order.currency)}</dd>
              </div>
            </dl>
            <p className="mb-6 text-sm font-medium text-muted-foreground">Order status</p>
            <OrderTimeline steps={order.status === "returned" ? [{ key: "returned", label: "Returned", state: "current" }] : orderTimelineSteps(order.status, order.events ?? [])} />
          </Reveal>
        )}
      </div>
      <p className="mt-6 text-center text-sm text-muted-foreground">Need help finding your order? <Link href={contactHref} className="font-medium text-primary underline underline-offset-4">Contact us</Link></p>
    </div>
  );
}
