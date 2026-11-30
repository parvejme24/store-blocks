"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { StoreMark } from "./StoreMark";
import { Heart, Menu, ShoppingBag, Truck, User, X } from "lucide-react";
import { useDemoCart, useOptionalWishlist } from "./StoreProviders";
import { CategoryMenu, type CategoryMenuItem } from "./CategoryMenu";
import { ProductSearch } from "./ProductSearch";
import type { TemplateProduct } from "@/templates/types";
import { MobileMenu } from "./MobileMenu";

type SiteHeaderProps = {
  /** Store name shown as the logo. */
  storeName: string;
  /** Square logo mark beside the store name. */
  logoUrl?: string;
  /** Top bar message, e.g. a delivery offer. */
  announcement?: string;
  /** Category names for the category bar. */
  categories?: string[];
  /** Categories with pictures for the "All categories" dropdown. Falls back to the names. */
  categoryItems?: CategoryMenuItem[];
  /** Where "Shop" goes: /products, or /themes/<id>/products inside a theme site. */
  shopHref: string;
  /** Where the logo goes: / or /themes/<id>. */
  homeHref: string;
  /** Admin dashboard for this site: /admin or /themes/<id>/admin. */
  adminHref: string;
  /** Cart page. Only set on theme sites. */
  cartHref?: string;
  /** Sign-in page. Only set on theme sites. */
  loginHref?: string;
  /** Wishlist page. Only set on theme sites. */
  wishlistHref?: string;
  aboutHref: string;
  contactHref: string;
  dealsHref?: string;
  trackHref?: string;
  searchProducts?: TemplateProduct[];
};

/** Storefront header: announcement bar, search bar with account and cart, and a category bar. */
export function SiteHeader({
  storeName,
  logoUrl,
  announcement,
  categories = [],
  categoryItems,
  shopHref,
  homeHref,
  adminHref,
  cartHref,
  loginHref,
  wishlistHref,
  aboutHref,
  contactHref,
  dealsHref = "/deals",
  trackHref = "/track",
  searchProducts
}: SiteHeaderProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const cart = useDemoCart();
  const wishlist = useOptionalWishlist();
  const accountHref = loginHref ?? "/account";

  const searchBox = (id: string) => <ProductSearch id={id} shopHref={shopHref} samples={searchProducts} />;

  const iconLink = "relative inline-flex h-10 w-10 items-center justify-center rounded-full text-foreground/80 transition-colors hover:bg-accent hover:text-foreground";

  return (
    <header className="sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      {/* Announcement bar */}
      <div className="bg-primary text-primary-foreground">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-4 px-4 text-xs sm:px-6 lg:px-8">
          <p className="flex min-w-0 items-center gap-2 truncate">
            <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{announcement ?? "Free delivery on orders over ৳2,000"}</span>
          </p>
          <nav aria-label="Utility" className="hidden shrink-0 items-center gap-5 sm:flex">
            <Link href={trackHref} prefetch={true} aria-current={pathname === trackHref ? "page" : undefined} className="opacity-90 hover:opacity-100">Track order</Link>
            <Link href="/docs" className="opacity-90 hover:opacity-100">Help</Link>
            <Link href={adminHref} className="opacity-90 hover:opacity-100">Seller admin</Link>
          </nav>
        </div>
      </div>

      {/* Main bar */}
      <div className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:h-[4.5rem] sm:px-6 lg:gap-8 lg:px-8">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-haspopup="dialog"
            aria-label="Open menu"
            className={`${iconLink} -ml-2 lg:hidden`}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <Link href={homeHref} aria-label={`${storeName} home`} className="flex shrink-0 items-center gap-2.5 text-lg font-bold tracking-tight">
            <StoreMark logoUrl={logoUrl} />
            <span className="hidden sm:inline">{storeName}</span>
          </Link>

          <div className="hidden flex-1 md:block">{searchBox("site-search")}</div>

          <div className="ml-auto flex items-center gap-0.5 sm:gap-1 md:ml-0">
            <Link href={accountHref} className={iconLink} aria-label="Account">
              <User className="h-5 w-5" aria-hidden="true" />
            </Link>
            <Link
              href={wishlistHref ?? shopHref}
              className={`${iconLink} hidden sm:inline-flex`}
              aria-label={`Wishlist, ${wishlist?.ready ? wishlist.count : 0} items`}
            >
              <Heart className="h-5 w-5" aria-hidden="true" />
<CountBadge count={wishlist?.ready ? wishlist.count : 0} className="bg-rose-500 text-white" />
            </Link>
            <Link
              href={cartHref ?? shopHref}
              className={iconLink}
              aria-label={`Cart, ${cart.ready ? cart.count : 0} items`}
            >
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
<CountBadge count={cart.ready ? cart.count : 0} className="bg-primary text-primary-foreground" />
            </Link>
          </div>
        </div>

        {/* Search on small screens */}
        <div className="px-4 pb-3 md:hidden">{searchBox("site-search-mobile")}</div>
      </div>

      {/* Store navigation */}
      <div className="hidden border-b border-border lg:block">
        <nav aria-label="Store navigation" className="mx-auto flex h-12 max-w-7xl items-center gap-1 px-4 sm:px-6 lg:px-8">
          <CategoryMenu items={categoryItems ?? categories.map((title) => ({ title }))} shopHref={shopHref} />
          <div className="ml-auto flex items-center gap-1">
            {[
              { label: "Home", href: homeHref },
              { label: "Shop", href: shopHref },
              { label: "About", href: aboutHref },
              { label: "Contact", href: contactHref }
            ].map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  prefetch={true}
                  aria-current={active ? "page" : undefined}
                  className={`border-b-2 px-3 py-2 text-sm transition-colors ${
                    active ? "border-primary font-medium text-primary" : "border-transparent text-foreground/75 hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
            <Link href={dealsHref} prefetch={true} aria-current={pathname === dealsHref ? "page" : undefined} className={`border-b-2 px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-accent ${pathname === dealsHref ? "border-primary" : "border-transparent"}`}>
              Today&apos;s deals
            </Link>
          </div>
        </nav>
      </div>

      {/* Mobile menu: slide-in drawer (rendered in document.body) */}
      <MobileMenu
        open={menuOpen}
        onClose={closeMenu}
        storeName={storeName}
        logoUrl={logoUrl}
        categories={categoryItems ?? categories.map((title) => ({ title }))}
        shopHref={shopHref}
        accountHref={accountHref}
        adminHref={adminHref}
        aboutHref={aboutHref}
        contactHref={contactHref}
        returnFocusTo={menuButtonRef}
      />
    </header>
  );
}

/** Header count bubble. Pops in, and bounces whenever the number changes. */
function CountBadge({ count, className }: { count: number; className: string }) {
  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.span
          key={count}
          aria-hidden="true"
          initial={{ scale: 0.3, y: -4 }}
          animate={{ scale: [0.3, 1.35, 1], y: 0 }}
          exit={{ scale: 0, opacity: 0 }}
          transition={{ duration: 0.4, times: [0, 0.6, 1] }}
          className={`absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums ${className}`}
        >
          {count}
        </motion.span>
      )}
    </AnimatePresence>
  );
}
