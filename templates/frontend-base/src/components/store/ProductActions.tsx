"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, Heart, ShoppingCart } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * Animated cart and wishlist buttons for product cards.
 * Motion respects the OS "reduce motion" setting through MotionConfig in MotionProvider:
 * movement and scaling are switched off there, and only the colour and opacity changes remain.
 */

const SPRING = { type: "spring", stiffness: 520, damping: 26 } as const;

/* ---------------------------------- Wishlist ---------------------------------- */

const BURST_DOTS = Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * Math.PI * 2;
  return { x: Math.cos(angle) * 20, y: Math.sin(angle) * 20, delay: (i % 2) * 0.03 };
});

/** Heart toggle. Saving pops the heart, sends out a ring and a burst of dots. */
export function WishlistButton({
  saved,
  onToggle,
  productName,
  label,
  className
}: {
  saved: boolean;
  onToggle: () => void;
  productName: string;
  /** Overrides the accessible name, e.g. "Move X to wishlist" in the cart. */
  label?: string;
  className?: string;
}) {
  // Increments on each save, so the burst replays every time.
  const [burst, setBurst] = useState(0);

  return (
    <motion.button
      type="button"
      onClick={() => {
        if (!saved) setBurst((n) => n + 1);
        onToggle();
      }}
      aria-pressed={label ? undefined : saved}
      aria-label={label ?? (saved ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`)}
      title={label ? "Move to wishlist" : saved ? "Remove from wishlist" : "Save to wishlist"}
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.82 }}
      transition={SPRING}
      // z-10 keeps it above the card's full-size link, so the click saves instead of opening the product.
      className={cn(
        "relative z-10 flex h-9 w-9 items-center justify-center rounded-full border shadow-sm backdrop-blur transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        saved ? "border-rose-200 bg-rose-50/95" : "border-border bg-background/85 hover:bg-background",
        className
      )}
    >
      {/* Ring and dots on save */}
      <AnimatePresence>
        {burst > 0 && saved && (
          <motion.span key={`ring-${burst}`} aria-hidden="true" className="pointer-events-none absolute inset-0">
            <motion.span
              className="absolute inset-0 rounded-full border-2 border-rose-400"
              initial={{ scale: 0.6, opacity: 0.9 }}
              animate={{ scale: 1.9, opacity: 0 }}
              transition={{ duration: 0.55, ease: "easeOut" }}
            />
            {BURST_DOTS.map((dot, i) => (
              <motion.span
                key={i}
                className={cn("absolute left-1/2 top-1/2 -ml-[3px] -mt-[3px] h-1.5 w-1.5 rounded-full", i % 2 ? "bg-amber-400" : "bg-rose-400")}
                initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
                animate={{ x: dot.x, y: dot.y, scale: 1, opacity: 0 }}
                transition={{ duration: 0.6, delay: dot.delay, ease: "easeOut" }}
              />
            ))}
          </motion.span>
        )}
      </AnimatePresence>

      {/* Heart swaps between outline and filled with a spring pop */}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={saved ? "saved" : "empty"}
          aria-hidden="true"
          initial={saved ? { scale: 0, rotate: -25 } : { scale: 0.6, opacity: 0 }}
          animate={saved ? { scale: [0, 1.35, 0.92, 1], rotate: 0, opacity: 1 } : { scale: 1, opacity: 1 }}
          exit={{ scale: 0.4, opacity: 0, transition: { duration: 0.12 } }}
          transition={saved ? { duration: 0.5, times: [0, 0.45, 0.75, 1] } : SPRING}
          className="flex"
        >
          <Heart className={cn("h-4 w-4", saved ? "fill-rose-500 text-rose-500" : "text-foreground/70")} />
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

/* ------------------------------------ Cart ------------------------------------ */

export type CartButtonState = "add" | "added" | "view" | "soldout";

/** Cart states update immediately without icon or layout animations. */
export function CartButton({
  state,
  onAdd,
  cartHref,
  productName,
  addLabel = "Add"
}: {
  state: CartButtonState;
  onAdd: () => void;
  /** Label for the add state, e.g. "Move to cart" on the wishlist page. */
  addLabel?: string;
  /** Cart page. Without it, "view" falls back to the add button. */
  cartHref: string | null;
  productName: string;
}) {
  const shown: CartButtonState = state === "view" && !cartHref ? "add" : state;

  const base =
    "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card";

  const content = (() => {
    switch (shown) {
      case "soldout":
        return (
          <button type="button" disabled aria-label={`${productName} is out of stock`} className={cn(base, "cursor-not-allowed bg-muted text-muted-foreground")}>
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Sold out</span>
          </button>
        );
      case "added":
        return (
          <span role="status" aria-label={`${productName} added to cart`} className={cn(base, "bg-emerald-600 text-white")}>
            <Check className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Added</span>
          </span>
        );
      case "view":
        return (
          <Link
            href={cartHref ?? "#"}
            aria-label={`${productName} is in your cart. View cart`}
            className={cn(base, "group/view border border-primary/40 bg-accent text-accent-foreground transition-colors hover:bg-primary hover:text-primary-foreground")}
          >
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">View cart</span>
            <ArrowRight className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
          </Link>
        );
      default:
        return (
          <button
            type="button"
            onClick={() => {
              onAdd();
            }}
            aria-label={addLabel === "Add" ? `Add ${productName} to cart` : `${addLabel}: ${productName}`}
            title={addLabel === "Add" ? "Add to cart" : addLabel}
            className={cn(base, "group/add bg-primary text-primary-foreground shadow-sm transition-[filter] hover:brightness-110")}
          >
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{addLabel}</span>
          </button>
        );
    }
  })();

  return <span className="relative z-10 inline-flex shrink-0">{content}</span>;
}
