"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import type { TemplateProduct } from "@/templates/types";
import { SafeImage } from "../SafeImage";
import { useDemoCart, useStoreBasePath } from "../StoreProviders";
import { editable, editableProduct, editableSection } from "@/lib/live-edit";

export type OfferCopy = {
  title: string; description: string; total: string; quantity: string;
  buy: string; add: string; added: string; viewCart: string; delivery: string;
  unavailable: string; error: string; busy: string;
  addSingle?: string; remove?: string; removed?: string; emptyCart?: string; inCart?: string; unitPrice?: string;
};

export function ProductOffer({ products, copy, locale = "en" }: { products: TemplateProduct[]; copy: OfferCopy; locale?: "en" | "bn" }) {
  const cart = useDemoCart();
  const basePath = useStoreBasePath();
  const router = useRouter();
  const [quantities, setQuantities] = useState<number[]>(() => products.map((product) => product.stock === 0 ? 0 : 1));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const currency = products[0]?.currency ?? "BDT";
  const money = (value: number) => new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-US", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(value / 100);
  const lineFor = (product: TemplateProduct) => cart.lines.find((line) => line.product.id === product.id);
  const total = products.reduce((sum, product) => {
    const line = lineFor(product);
    return sum + (line ? line.product.priceMinor * line.quantity : 0);
  }, 0);
  const hasItems = products.some((product) => Boolean(lineFor(product)));

  async function adjust(index: number, delta: number) {
    if (busy) return;
    setNotice(""); setError("");
    const product = products[index]!;
    const line = lineFor(product);
    const next = Math.max(1, Math.min(product.stock ?? 99, (line?.quantity ?? quantities[index]!) + delta));
    if (line) {
      setBusy(true);
      try { if (await cart.setQuantity(product.id, next) === false) { setError(copy.error); return; } }
      catch { setError(copy.error); return; }
      finally { setBusy(false); }
    }
    setQuantities((previous) => previous.map((quantity, i) => i === index ? next : quantity));
  }

  async function toggle(index: number) {
    if (busy || !cart.ready) return;
    const product = products[index]!;
    const inCart = Boolean(lineFor(product));
    setBusy(true); setError(""); setNotice("");
    try {
      const success = inCart ? await cart.removeItem(product.id) : await cart.addItem(product, quantities[index]);
      if (success === false) { setError(copy.error); return; }
      setNotice(inCart ? copy.removed ?? "Removed from your cart." : copy.added);
    } catch { setError(copy.error); }
    finally { setBusy(false); }
  }

  return (
    <section id="order" {...editableSection("offer", "Order section")} aria-labelledby="offer-title" className="scroll-mt-36 rounded-3xl border border-border bg-card p-4 sm:p-8">
      <h2 id="offer-title" {...editable("page.offer.title")} className="text-xl font-semibold leading-snug tracking-tight sm:text-2xl">{copy.title}</h2>
      <p {...editable("page.offer.description", { multiline: true })} className="mt-2 text-sm leading-relaxed text-muted-foreground">{copy.description}</p>
      <ul className="my-6 space-y-4">
        {products.map((product, index) => {
          const line = lineFor(product);
          const inCart = Boolean(line);
          const quantity = line?.quantity ?? quantities[index]!;
          return (
            <li key={product.id} {...editableProduct(product.id)} className={`overflow-hidden rounded-2xl border ${inCart ? "border-primary/40 bg-accent/30" : "border-border bg-background"}`}>
              <div className="p-4 sm:p-5">
                <div className="flex items-start gap-4">
                  <div className="h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-muted sm:h-28 sm:w-24">
                    <SafeImage src={product.imageUrl} alt={product.imageAlt ?? product.name} className="h-full w-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    {inCart ? <span className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-primary"><Check className="h-3.5 w-3.5" aria-hidden="true" />{copy.inCart ?? "In your cart"}</span> : product.category && <p className="mb-2 text-[11px] font-medium text-muted-foreground">{product.category}</p>}
                    <h3 className="text-base font-semibold leading-relaxed">{product.name}</h3>
                    <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <p className="text-xl font-semibold tracking-tight text-primary tabular-nums">{money(product.priceMinor)}</p>
                      <span className="text-[11px] text-muted-foreground">{copy.unitPrice ?? "per pack"}</span>
                    </div>
                  </div>
                </div>
                {product.stock === 0 && <p className="mt-4 text-xs text-destructive">{copy.unavailable}</p>}
                {(product.stock !== 0 || inCart) && <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-border/70 pt-4">
                  {product.stock !== 0 && <div>
                    <p className="mb-2 text-[11px] font-medium text-muted-foreground">{copy.quantity}</p>
                    <div role="group" aria-label={`${copy.quantity}: ${product.name}`} className="inline-flex items-center overflow-hidden rounded-xl border border-border bg-card">
                      <button type="button" disabled={busy || quantity <= 1} onClick={() => adjust(index, -1)} aria-label={`− ${product.name}`} className="flex h-11 w-11 items-center justify-center hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-30"><Minus className="h-4 w-4" aria-hidden="true" /></button>
                      <span className="min-w-8 text-center text-sm font-semibold tabular-nums">{quantity.toLocaleString(locale === "bn" ? "bn-BD" : "en-US")}</span>
                      <button type="button" disabled={busy || quantity >= (product.stock ?? 99)} onClick={() => adjust(index, 1)} aria-label={`+ ${product.name}`} className="flex h-11 w-11 items-center justify-center hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-30"><Plus className="h-4 w-4" aria-hidden="true" /></button>
                    </div>
                  </div>}
                  <button type="button" disabled={busy || !cart.ready} onClick={() => toggle(index)} aria-label={`${inCart ? copy.remove ?? "Remove from cart" : copy.addSingle ?? copy.add}: ${product.name}`} className={`flex min-h-11 min-w-[9rem] flex-1 items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 ${inCart ? "border border-primary/25 bg-card text-primary hover:bg-accent" : "bg-primary text-primary-foreground hover:opacity-90"}`}>
                    {inCart ? <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" /> : <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />}
                    {inCart ? copy.remove ?? "Remove from cart" : copy.addSingle ?? copy.add}
                  </button>
                </div>}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex items-center justify-between gap-4 border-t border-border pt-5">
        <span {...editable("page.offer.total")} className="text-sm text-muted-foreground">{copy.total}</span>
        <span className="text-2xl font-semibold tracking-tight tabular-nums">{money(total)}</span>
      </div>
      {!hasItems && <p role="status" className="mt-3 text-sm text-muted-foreground">{copy.emptyCart ?? "Add a product to your cart to continue."}</p>}
      <div className="mt-5 grid gap-3">
        <button type="button" disabled={busy || !cart.ready || !hasItems} onClick={() => router.push(`${basePath}/checkout`)} className="btn-brand w-full justify-center py-3.5 disabled:opacity-50"><span {...editable("page.offer.buy")}>{busy ? copy.busy : copy.buy}</span><ShoppingBag className="h-4 w-4" aria-hidden="true" /></button>
      </div>
      <p {...editable("page.offer.delivery", { multiline: true })} className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">{copy.delivery}</p>
      {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm"><Check className="h-4 w-4 text-primary" aria-hidden="true" />{notice}<Link href={`${basePath}/cart`} className="font-medium text-primary underline underline-offset-4">{copy.viewCart}</Link></p>}
    </section>
  );
}
