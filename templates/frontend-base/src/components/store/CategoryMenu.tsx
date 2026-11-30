"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ChevronDown, ChevronRight, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";
import { SafeImage } from "./SafeImage";

export type CategoryMenuItem = { title: string; subtitle?: string; image?: string };

/** Delay before closing, so moving the pointer from the button into the panel does not close it. */
const CLOSE_DELAY_MS = 150;

/**
 * "All categories" button with a left-aligned dropdown of every category.
 * Opens on hover (pointer devices), click or tap, and from the keyboard
 * (Enter, Space or Arrow Down). Escape or clicking outside closes it.
 */
export function CategoryMenu({ items, shopHref }: { items: CategoryMenuItem[]; shopHref: string }) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const pathname = usePathname();

  const cancelClose = () => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const openNow = () => {
    cancelClose();
    setOpen(true);
  };
  const closeSoon = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  };

  // Close after navigating, on Escape, and when clicking or tabbing outside.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);
  useEffect(() => cancelClose, []);

  const focusFirstItem = () =>
    window.requestAnimationFrame(() => rootRef.current?.querySelector<HTMLAnchorElement>("[data-category-link]")?.focus());

  const categoryHref = (title: string) => `${shopHref}?category=${encodeURIComponent(title)}`;

  return (
    <div
      ref={rootRef}
      className="relative mr-3"
      // Hover only for mouse and pen; touch uses tap so the first tap does not open and follow a link at once.
      onPointerEnter={(event) => event.pointerType !== "touch" && openNow()}
      onPointerLeave={(event) => event.pointerType !== "touch" && closeSoon()}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            openNow();
            focusFirstItem();
          }
        }}
        className={cn(
          "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          open ? "bg-primary text-primary-foreground" : "bg-accent text-accent-foreground hover:bg-accent/70"
        )}
      >
        <LayoutGrid className="h-4 w-4" aria-hidden="true" />
        All categories
        <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-180")} aria-hidden="true" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            // pt-2 bridges the gap below the button so the pointer can travel into the panel.
            className="absolute left-0 top-full z-50 pt-2"
          >
            <nav
              aria-label="All categories"
              className="w-80 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl shadow-foreground/10"
            >
              <p className="border-b border-border px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Shop by category
              </p>
              <ul className="max-h-[60vh] overflow-y-auto py-1.5">
                {items.map((item) => (
                  <li key={item.title}>
                    <Link
                      href={categoryHref(item.title)}
                      data-category-link
                      onKeyDown={(event) => {
                        // Arrow keys move between categories.
                        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                        event.preventDefault();
                        const links = [...(rootRef.current?.querySelectorAll<HTMLAnchorElement>("[data-category-link]") ?? [])];
                        const index = links.indexOf(event.currentTarget);
                        const next = event.key === "ArrowDown" ? links[index + 1] : links[index - 1];
                        if (next) next.focus();
                        else if (event.key === "ArrowUp") buttonRef.current?.focus();
                      }}
                      className="group flex items-center gap-3 px-3 py-2 transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                    >
                      <span className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                        <SafeImage src={item.image} alt="" className="h-full w-full transition-transform duration-300 group-hover:scale-110 motion-reduce:transform-none" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{item.title}</span>
                        {item.subtitle && <span className="block truncate text-xs text-muted-foreground">{item.subtitle}</span>}
                      </span>
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground motion-reduce:transform-none"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href={shopHref}
                data-category-link
                className="flex items-center justify-between border-t border-border bg-muted/50 px-4 py-3 text-sm font-semibold text-primary transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
              >
                Browse all products
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
