"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ShoppingBag, Star } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { useOptionalDemoCart, useOptionalWishlist, useStoreBasePath } from "./StoreProviders";
import { SafeImage } from "./SafeImage";
import { CartButton, WishlistButton, type CartButtonState } from "./ProductActions";

export type ProductCardData = {
  /** Product id. Falls back to the slug for the cart when missing. */
  id?: string;
  name: string;
  slug: string;
  priceMinor: number;
  currency: string;
  category?: string;
  imageUrl?: string;
  imageAlt?: string;
  stock?: number;
  rating?: number;
};

/** How long the "Added" tick shows before a moved item leaves the wishlist. */
export const MOVE_DELAY_MS = 750;

/**
 * True once the page has hydrated. Cards in the first render stay fully visible (so the grid
 * is never blank before JavaScript runs, and search engines see it); cards that appear later,
 * e.g. after changing a filter, fade in.
 */
let pageHydrated = false;

function stockLabel(stock: number | undefined) {
  if (stock === undefined) return null;
  if (stock <= 0) return { text: "Out of stock", className: "text-destructive" };
  if (stock <= 5) return { text: `Only ${stock} left`, className: "text-amber-500" };
  return { text: "In stock", className: "text-emerald-500" };
}

/**
 * Product tile for grids. Colours come from the active template's tokens.
 * Fades in when it scrolls into view and lifts slightly on hover.
 */
export function ProductCard({
  product,
  moveToCart = false
}: {
  product: ProductCardData;
  /** Wishlist page: adding to cart also removes the product from the wishlist. */
  moveToCart?: boolean;
}) {
  const stock = stockLabel(product.stock);
  const [fadeIn] = useState(() => pageHydrated);
  useEffect(() => {
    pageHydrated = true;
  }, []);
  const basePath = useStoreBasePath();
  const cart = useOptionalDemoCart();
  const wishlist = useOptionalWishlist();
  const [added, setAdded] = useState(false);
  const productId = product.id ?? product.slug;
  const soldOut = product.stock !== undefined && product.stock <= 0;
  const inCart = Boolean(cart?.ready && cart.lines.some((line) => line.product.id === productId));
  const saved = Boolean(wishlist?.ready && wishlist.has(productId));
  // Keep cart links inside the current storefront.
  const cartHref = `${basePath}/cart`;

  // Reset the "added" tick after a moment.
  useEffect(() => {
    if (!added) return;
    const id = window.setTimeout(() => setAdded(false), 1400);
    return () => window.clearTimeout(id);
  }, [added]);

  const addToCart = async () => {
    if (!cart || soldOut) return;
    const success = await cart.addItem({ ...product, id: productId });
    if (success === false) return;
    setAdded(true);
    // Let the "Added" tick show before the card leaves the wishlist.
    if (moveToCart) window.setTimeout(() => wishlist?.remove(productId), MOVE_DELAY_MS);
  };

  const toggleWishlist = () => wishlist?.toggle({ ...product, id: productId });
  const cartState: CartButtonState = soldOut ? "soldout" : added ? "added" : inCart ? "view" : "add";

  return (
    <motion.article
      initial={fadeIn ? { opacity: 0, y: 20 } : false}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4 }}
      className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/30 hover:shadow-lg hover:shadow-foreground/5"
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-gradient-to-br from-muted via-card to-accent">
        {product.imageUrl ? (
          <SafeImage
            src={product.imageUrl}
            alt={product.imageAlt ?? product.name}
            className="h-full w-full transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none"
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <ShoppingBag className="h-10 w-10 text-primary/40" aria-hidden="true" />
          </div>
        )}
        {product.category && (
          <span className="absolute left-2.5 top-2.5 max-w-[calc(100%-4rem)] truncate rounded-full border border-border bg-background/70 px-2.5 py-0.5 text-[11px] font-medium text-foreground backdrop-blur sm:left-3 sm:top-3">
            {product.category}
          </span>
        )}
        {wishlist && (
          <WishlistButton
            saved={saved}
            onToggle={toggleWishlist}
            productName={product.name}
            className="!absolute right-2.5 top-2.5 sm:right-3 sm:top-3"
          />
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-3 sm:gap-3 sm:p-4">
        <div className="space-y-1">
          <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-snug text-foreground">
            <Link href={`${basePath}/products/${product.slug}`} className="after:absolute after:inset-0">
              {product.name}
            </Link>
          </h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
            {product.rating !== undefined && (
              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                {product.rating.toFixed(1)}
              </span>
            )}
            {stock && <span className={`font-medium ${stock.className}`}>{stock.text}</span>}
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2">
          <span className="text-sm font-semibold tabular-nums text-foreground sm:text-base">
            {formatPrice(product.priceMinor, product.currency)}
          </span>
          {cart && <CartButton state={cartState} onAdd={addToCart} cartHref={cartHref} productName={product.name} addLabel={moveToCart ? "Move to cart" : "Add"} />}
        </div>
      </div>
    </motion.article>
  );
}
