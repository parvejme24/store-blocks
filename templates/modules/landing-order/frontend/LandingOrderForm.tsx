"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, ShieldCheck, Truck } from "lucide-react";

export interface LandingOrderFormProps {
  productId: string;
  productName: string;
  unitPriceMinor: number;
  currency?: string;
  apiUrl?: string;
  onSuccess?: (orderNumber: string) => void;
}

/**
 * Reusable single-page inline Cash-on-Delivery order form for product landing pages.
 */
export function LandingOrderForm({
  productId,
  productName,
  unitPriceMinor,
  currency = "BDT",
  apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000",
  onSuccess
}: LandingOrderFormProps) {
  const [quantity, setQuantity] = useState(1);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Dhaka");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [orderNumber, setOrderNumber] = useState<string | null>(null);

  const totalFormatted = `${currency} ${((unitPriceMinor * quantity) / 100).toFixed(2)}`;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!name.trim() || !phone.trim() || !address.trim()) {
      setError("Please fill in your name, phone number, and delivery address.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${apiUrl}/api/orders/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMethod: "cod",
          items: [{ productId, quantity }],
          customer: { name: name.trim(), email: `${phone.replace(/\D/g, "")}@cod.local`, phone: phone.trim() },
          shippingAddress: { street: address.trim(), city: city.trim() || "Dhaka", country: "Bangladesh" },
          notes: notes.trim() || undefined
        })
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.error?.message || "Could not place your order. Please try again.");
      }
      const createdNumber = String(json?.data?.orderNumber || json?.data?.id || "Confirmed");
      setOrderNumber(createdNumber);
      onSuccess?.(createdNumber);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not place your order.");
    } finally {
      setSubmitting(false);
    }
  }

  if (orderNumber) {
    return (
      <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden="true" />
        <h3 className="text-lg font-semibold">Order confirmed!</h3>
        <p className="text-sm text-muted-foreground">
          Order reference: <span className="font-mono font-semibold text-foreground">{orderNumber}</span>
        </p>
        <p className="text-xs text-muted-foreground">Our team will call you shortly to confirm delivery.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h3 className="font-semibold">{productName}</h3>
          <p className="text-xs text-muted-foreground">Cash on delivery · Pay after inspection</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold tabular-nums">{totalFormatted}</p>
          <div className="mt-1 inline-flex items-center gap-1.5">
            <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="h-7 w-7 rounded border border-border text-sm hover:bg-accent">−</button>
            <span className="w-6 text-center text-sm font-semibold tabular-nums">{quantity}</span>
            <button type="button" onClick={() => setQuantity((q) => Math.min(99, q + 1))} className="h-7 w-7 rounded border border-border text-sm hover:bg-accent">+</button>
          </div>
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">{error}</p>}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-medium">
          Full name *
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1 text-xs font-medium">
          Phone number *
          <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
        </label>
      </div>

      <label className="block space-y-1 text-xs font-medium">
        Delivery address *
        <textarea required rows={2} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House, road, area" className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-medium">
          City / District
          <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1 text-xs font-medium">
          Notes (optional)
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Delivery instructions" className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
        </label>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Placing order…</> : `Confirm order · ${totalFormatted}`}
      </button>

      <div className="flex flex-wrap items-center justify-center gap-4 pt-1 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1"><Truck className="h-3.5 w-3.5 text-primary" /> Fast nationwide delivery</span>
        <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> 100% genuine guarantee</span>
      </div>
    </form>
  );
}
