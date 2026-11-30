"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Heart, LayoutGrid, Rows3, Star, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/lib/format";
import type { TemplateProduct } from "@/templates/types";
import { MOVE_DELAY_MS, ProductCard } from "../ProductCard";
import { CartButton, type CartButtonState } from "../ProductActions";
import { SafeImage } from "../SafeImage";
import { useOptionalDemoCart, useOptionalWishlist, useStoreBasePath } from "../StoreProviders";

type View = "list" | "grid";
const VIEW_KEY = "storeblocks-wishlist-view";

function readView(): View {
  try {
    return window.localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
}

/** Wishlist page body: list view (rows, two per line on wide screens) or card grid. */
export function WishlistView() {
  const basePath = useStoreBasePath();
  const wishlist = useOptionalWishlist();
  const count = wishlist?.count ?? 0;
  const [view, setView] = useState<View>("list");

  // Restore the saved layout after mount, so the server and first client render match.
  useEffect(() => setView(readView()), []);

  const chooseView = (next: View) => {
    setView(next);
    try {
      window.localStorage.setItem(VIEW_KEY, next);
    } catch {
      // The choice still applies for this visit.
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Saved for later</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">My wishlist</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {count} {count === 1 ? "item" : "items"}
          </p>
        </div>

        {count > 0 && (
          <div role="group" aria-label="Layout" className="inline-flex w-fit rounded-full border border-border bg-card p-1">
            {(
              [
                { id: "list", label: "List", icon: Rows3 },
                { id: "grid", label: "Grid", icon: LayoutGrid }
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = view === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => chooseView(id)}
                  aria-pressed={active}
                  className={cn(
                    "relative inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="wishlist-view-pill"
                      className="absolute inset-0 rounded-full bg-primary"
                      transition={{ type: "spring", stiffness: 500, damping: 35 }}
                    />
                  )}
                  <Icon className="relative h-4 w-4" aria-hidden="true" />
                  <span className="relative">{label}</span>
                </button>
              );
            })}
          </div>
        )}
      </header>

      {!wishlist?.ready ? (
        <div className="mt-10 h-64 animate-pulse rounded-2xl bg-muted" aria-busy="true" />
      ) : count === 0 ? (
        <div className="mt-10 flex flex-col items-center rounded-3xl border border-dashed border-border px-6 py-20 text-center">
          <Heart className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
          <p className="mt-4 text-lg font-semibold">Your wishlist is empty</p>
          <p className="mt-1 text-sm text-muted-foreground">Tap the heart on any product to save it here.</p>
          <Link href={`${basePath}/products`} className="btn-brand mt-6">Browse products</Link>
        </div>
      ) : view === "grid" ? (
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          <AnimatePresence initial={false}>
            {wishlist.items.map((product) => (
              <motion.div
                key={product.id}
                layout
                exit={{ opacity: 0, scale: 0.85, y: -16, transition: { duration: 0.25 } }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              >
                <ProductCard product={product} moveToCart />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          <AnimatePresence initial={false}>
            {wishlist.items.map((product) => (
              <WishlistRow
                key={product.id}
                product={product}
                onRemove={() => wishlist.remove(product.id)}
                onMoved={() => window.setTimeout(() => wishlist.remove(product.id), MOVE_DELAY_MS)}
              />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

/** One wishlist item as a horizontal row: image, details, price and actions. */
function WishlistRow({
  product,
  onRemove,
  onMoved
}: {
  product: TemplateProduct;
  onRemove: () => void;
  /** Called after the product is added to the cart, to take it off the wishlist. */
  onMoved: () => void;
}) {
  const basePath = useStoreBasePath();
  const cart = useOptionalDemoCart();
  const [added, setAdded] = useState(false);
  const href = `${basePath}/products/${product.slug}`;
  const soldOut = product.stock !== undefined && product.stock <= 0;
  const inCart = Boolean(cart?.ready && cart.lines.some((line) => line.product.id === product.id));
  const lowStock = !soldOut && product.stock !== undefined && product.stock <= 5;

  useEffect(() => {
    if (!added) return;
    const id = window.setTimeout(() => setAdded(false), 1400);
    return () => window.clearTimeout(id);
  }, [added]);

  const state: CartButtonState = soldOut ? "soldout" : added ? "added" : inCart ? "view" : "add";

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 40, scale: 0.96, transition: { duration: 0.25 } }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="flex gap-4 rounded-2xl border border-border bg-card p-3 transition-shadow hover:shadow-md hover:shadow-foreground/5 sm:p-4"
    >
      <Link href={href} tabIndex={-1} aria-hidden="true" className="block h-28 w-24 shrink-0 overflow-hidden rounded-xl bg-muted sm:h-32 sm:w-28">
        <SafeImage src={product.imageUrl} alt="" className="h-full w-full transition-transform duration-500 hover:scale-105 motion-reduce:transform-none" />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {product.category && <p className="text-xs text-muted-foreground">{product.category}</p>}
            <Link href={href} className="mt-0.5 line-clamp-2 font-medium leading-snug hover:text-primary">
              {product.name}
            </Link>
          </div>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${product.name} from wishlist`}
            title="Remove"
            className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
          {product.rating !== undefined && (
            <span className="inline-flex items-center gap-1 font-medium">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
              {product.rating.toFixed(1)}
            </span>
          )}
          <span className={cn("font-medium", soldOut ? "text-destructive" : lowStock ? "text-amber-600" : "text-emerald-600")}>
            {soldOut ? "Out of stock" : lowStock ? `Only ${product.stock} left` : "In stock"}
          </span>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <span className="font-semibold tabular-nums">{formatPrice(product.priceMinor, product.currency)}</span>
          {cart && (
            <CartButton
              state={state}
              onAdd={() => {
                cart.addItem(product);
                setAdded(true);
                onMoved();
              }}
              addLabel="Move to cart"
              cartHref={basePath ? `${basePath}/cart` : null}
              productName={product.name}
            />
          )}
        </div>
      </div>
    </motion.li>
  );
}
