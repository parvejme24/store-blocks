"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { SafeImage } from "../SafeImage";
import { useShoppingHref, useDemoCart, useOptionalWishlist, useStoreBasePath } from "../StoreProviders";
import { WishlistButton } from "../ProductActions";
import { MOVE_DELAY_MS } from "../ProductCard";
import type { TemplateProduct } from "@/templates/types";
import type { DemoZone } from "@/admin/demo/dataset";

/**
 * Shipping estimate for the cart, using the first delivery zone. The real rate is
 * set at checkout from the chosen zone. Mirrors the free-over threshold rule.
 */
export function shippingFor(zone: DemoZone | undefined, subtotalMinor: number) {
  if (!zone) return 0;
  return zone.freeOverMinor > 0 && subtotalMinor >= zone.freeOverMinor ? 0 : zone.flatRateMinor;
}

/** Cart page body. Quantities and removals are saved in this browser, per theme. */
export function CartView({ zones, currency }: { zones: DemoZone[]; currency: string }) {
  const basePath = useStoreBasePath();
  const shoppingHref = useShoppingHref();
  const cart = useDemoCart();
  const wishlist = useOptionalWishlist();
  const shipping = shippingFor(zones[0], cart.subtotalMinor);
  const total = cart.subtotalMinor + (cart.lines.length > 0 ? shipping : 0);

  /**
   * Moves a cart item to the wishlist: saved right away (the heart fills and bursts),
   * then taken out of the cart once the animation has played.
   */
  const moveToWishlist = (product: TemplateProduct, delayMs: number) => {
    if (!wishlist) return;
    if (!wishlist.has(product.id)) wishlist.toggle(product);
    window.setTimeout(() => cart.removeItem(product.id), delayMs);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Your cart</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Shopping cart</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          {cart.count} {cart.count === 1 ? "item" : "items"}
        </p>
      </header>

      {!cart.ready ? (
        <div className="mt-10 h-64 animate-pulse rounded-2xl bg-muted" aria-busy="true" />
      ) : cart.lines.length === 0 ? (
        <div className="mt-10 flex flex-col items-center rounded-3xl border border-dashed border-border px-6 py-20 text-center">
          <ShoppingBag className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
          <p className="mt-4 text-lg font-semibold">Your cart is empty</p>
          <p className="mt-1 text-sm text-muted-foreground">Add a product to see it here.</p>
          <Link href={shoppingHref} className="btn-brand mt-6">Browse products</Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_22rem]">
          <div className="space-y-4">

            <ul className="space-y-3">
              <AnimatePresence initial={false}>
                {cart.lines.map(({ product, quantity }) => {
                  const href = shoppingHref.includes("#order") ? shoppingHref : `${basePath}/products/${product.slug}`;
                  const maxed = product.stock !== undefined && quantity >= product.stock;
                  const lowStock = product.stock !== undefined && product.stock > 0 && product.stock <= 5;
                  return (
                    <motion.li
                      key={product.id}
                      layout
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 56, scale: 0.97, transition: { duration: 0.25 } }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      className="group flex gap-4 rounded-2xl border border-border bg-card p-3 shadow-sm shadow-foreground/[0.02] transition-shadow hover:shadow-md hover:shadow-foreground/5 sm:gap-5 sm:p-4"
                    >
                      {/* Photo with quantity badge */}
                      <Link
                        href={href}
                        tabIndex={-1}
                        aria-hidden="true"
                        className="relative block aspect-square w-24 shrink-0 self-start overflow-hidden rounded-xl bg-muted ring-1 ring-border sm:w-28"
                      >
                        <SafeImage
                          src={product.imageUrl}
                          alt=""
                          className="h-full w-full transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none"
                        />
                        {quantity > 1 && (
                          <span className="absolute bottom-1.5 right-1.5 rounded-full bg-background/90 px-2 py-0.5 text-[11px] font-bold tabular-nums shadow-sm backdrop-blur">
                            ×{quantity}
                          </span>
                        )}
                      </Link>

                      <div className="flex min-w-0 flex-1 flex-col">
                        {/* Name, details and line total */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            {product.category && (
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">{product.category}</p>
                            )}
                            <Link href={href} className="mt-0.5 line-clamp-2 font-semibold leading-snug transition-colors hover:text-primary">
                              {product.name}
                            </Link>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                              <span className="tabular-nums">{formatPrice(product.priceMinor, product.currency)} each</span>
                              <span className="inline-flex items-center gap-1.5">
                                <span className={`h-1.5 w-1.5 rounded-full ${lowStock ? "bg-amber-500" : "bg-emerald-500"}`} aria-hidden="true" />
                                {lowStock ? `Only ${product.stock} left` : "In stock"}
                              </span>
                            </div>
                          </div>
                          <motion.p
                            key={quantity}
                            initial={{ scale: 0.85, opacity: 0.4 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ type: "spring", stiffness: 500, damping: 28 }}
                            className="shrink-0 text-right text-base font-bold tabular-nums sm:text-lg"
                          >
                            {formatPrice(product.priceMinor * quantity, product.currency)}
                          </motion.p>
                        </div>

                        {/* Quantity and actions */}
                        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                          <div className="inline-flex items-center gap-1 rounded-full bg-muted p-1" role="group" aria-label={`Quantity of ${product.name}`}>
                            <button
                              type="button"
                              onClick={() => cart.setQuantity(product.id, quantity - 1)}
                              disabled={quantity <= 1}
                              aria-label={`Decrease quantity of ${product.name}`}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-background shadow-sm transition-colors hover:bg-accent disabled:opacity-40 disabled:shadow-none"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <span aria-live="polite" className="w-8 text-center text-sm font-semibold tabular-nums">{quantity}</span>
                            <button
                              type="button"
                              onClick={() => cart.setQuantity(product.id, quantity + 1)}
                              disabled={maxed}
                              aria-label={`Increase quantity of ${product.name}`}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-background shadow-sm transition-colors hover:bg-accent disabled:opacity-40 disabled:shadow-none"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            {wishlist && (
                              <WishlistButton
                                saved={wishlist.ready && wishlist.has(product.id)}
                                // In the cart, the heart moves the item to the wishlist.
                                onToggle={() => moveToWishlist(product, MOVE_DELAY_MS)}
                                productName={product.name}
                                label={`Move ${product.name} to wishlist`}
                              />
                            )}
                            <motion.button
                              type="button"
                              onClick={() => cart.removeItem(product.id)}
                              aria-label={`Remove ${product.name} from cart`}
                              title="Remove"
                              whileTap={{ scale: 0.85 }}
                              className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </motion.button>
                          </div>
                        </div>
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          </div>

          <aside aria-label="Order summary" className="h-fit space-y-4 rounded-2xl border border-border bg-card p-6 lg:sticky lg:top-24">
            <h2 className="font-semibold">Order summary</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="tabular-nums">{formatPrice(cart.subtotalMinor, currency)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Shipping (estimate)</dt>
                <dd className="tabular-nums">{shipping === 0 ? "Free" : formatPrice(shipping, currency)}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-border pt-3 text-base font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatPrice(total, currency)}</dd>
              </div>
            </dl>
            <Link href={`${basePath}/checkout`} className="btn-brand w-full justify-center">Proceed to checkout</Link>
            <button
              type="button"
              onClick={() => cart.clear()}
              className="w-full text-center text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Clear cart
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
