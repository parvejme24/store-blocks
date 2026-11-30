"use client";

import { StoreMark } from "./StoreMark";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, HelpCircle, Info, LayoutGrid, Mail, Phone, Store, User, X } from "lucide-react";
import { STORE_CONTACT } from "@/config/store-info";
import { SafeImage } from "./SafeImage";
import type { CategoryMenuItem } from "./CategoryMenu";

type MobileMenuProps = {
  open: boolean;
  onClose: () => void;
  storeName: string;
  logoUrl?: string;
  categories: CategoryMenuItem[];
  shopHref: string;
  accountHref: string;
  adminHref: string;
  aboutHref: string;
  contactHref: string;
  /** The ☰ button, so focus can return to it when the menu closes. */
  returnFocusTo: React.RefObject<HTMLButtonElement | null>;
};

/**
 * Slide-in menu for phones and tablets. Rendered in document.body, because the sticky
 * header's backdrop blur would otherwise trap a fixed panel inside the header.
 * Closes with the X, the backdrop, Escape, or after choosing a link. Page scroll is locked
 * while open, and Tab stays inside the menu.
 */
export function MobileMenu({
  open,
  onClose,
  storeName,
  logoUrl,
  categories,
  shopHref,
  accountHref,
  adminHref,
  aboutHref,
  contactHref,
  returnFocusTo
}: MobileMenuProps) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Focus the close button once the panel is in place.
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 50);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      // Keep Tab inside the menu.
      const focusable = panelRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKey);
      returnFocusTo.current?.focus();
    };
  }, [open, onClose, returnFocusTo]);

  if (!mounted) return null;

  const categoryHref = (title: string) => `${shopHref}?category=${encodeURIComponent(title)}`;
  const rowLink =
    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none";

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] lg:hidden">
          {/* Backdrop */}
          <motion.button
            type="button"
            aria-label="Close menu"
            tabIndex={-1}
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 h-full w-full cursor-default bg-foreground/30 backdrop-blur-[2px]"
          />

          {/* Panel */}
          <motion.div
            ref={panelRef}
            id="mobile-nav"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 38 }}
            className="absolute inset-y-0 left-0 flex w-[min(88vw,22rem)] flex-col bg-background shadow-2xl"
          >
            {/* Top bar */}
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5">
              <span className="flex min-w-0 items-center gap-2.5 font-bold tracking-tight">
                <StoreMark logoUrl={logoUrl} />
                <span className="truncate">{storeName}</span>
              </span>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Scrolling content */}
            <nav aria-label="Mobile" className="flex-1 overflow-y-auto overscroll-contain px-3 py-4">
              <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Shop by category</p>
              <ul className="space-y-0.5">
                <li>
                  <Link href={shopHref} onClick={onClose} className={`${rowLink} font-semibold`}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                      <LayoutGrid className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="flex-1">All products</span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
                {categories.map((item) => (
                  <li key={item.title}>
                    <Link href={categoryHref(item.title)} onClick={onClose} className={rowLink}>
                      <span className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                        <SafeImage src={item.image} alt="" className="h-full w-full" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{item.title}</span>
                        {item.subtitle && <span className="block truncate text-xs text-muted-foreground">{item.subtitle}</span>}
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>

              <p className="mt-6 px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">More</p>
              <ul className="space-y-0.5">
                <li>
                  <Link href={aboutHref} prefetch={true} onClick={onClose} aria-current={pathname === aboutHref ? "page" : undefined} className={`${rowLink} border-b-2 ${pathname === aboutHref ? "border-primary font-medium text-primary" : "border-transparent"}`}>
                    <Info className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    About us
                  </Link>
                </li>
                <li>
                  <Link href={contactHref} prefetch={true} onClick={onClose} aria-current={pathname === contactHref ? "page" : undefined} className={`${rowLink} border-b-2 ${pathname === contactHref ? "border-primary font-medium text-primary" : "border-transparent"}`}>
                    <Mail className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    Contact us
                  </Link>
                </li>
                <li>
                  <Link href={accountHref} onClick={onClose} className={rowLink}>
                    <User className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    Track my order
                  </Link>
                </li>
                <li>
                  <Link href="/docs" onClick={onClose} className={rowLink}>
                    <HelpCircle className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    Help &amp; support
                  </Link>
                </li>
                <li>
                  <Link href={adminHref} onClick={onClose} className={rowLink}>
                    <Store className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    Seller admin
                  </Link>
                </li>
              </ul>
            </nav>

            {/* Footer */}
            <div className="border-t border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
              <a href={`tel:${STORE_CONTACT.phoneTel}`} className="flex items-center gap-2 font-medium text-foreground hover:text-primary">
                <Phone className="h-4 w-4 text-primary" aria-hidden="true" />
                {STORE_CONTACT.phoneDisplay}
              </a>
              <p className="mt-1">Need help? We reply 7 days a week.</p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
