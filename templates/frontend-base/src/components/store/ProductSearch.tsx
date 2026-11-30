"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Loader2, Search } from "lucide-react";
import { API_URL } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import type { TemplateProduct } from "@/templates/types";
import { SafeImage } from "./SafeImage";

const EMPTY_PRODUCTS: TemplateProduct[] = [];

type SearchProduct = Pick<TemplateProduct, "id" | "name" | "slug" | "priceMinor" | "currency" | "imageUrl">;
type ApiProduct = SearchProduct & { images?: { key: string }[] };
type Results = { query: string; products: SearchProduct[]; total: number; page: number; more: boolean; error?: string };

export function ProductSearch({ id, shopHref, samples = EMPTY_PRODUCTS }: { id: string; shopHref: string; samples?: TemplateProduct[] }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Results | null>(null);
  const root = useRef<HTMLFormElement>(null);
  const reduceMotion = useReducedMotion();
  const term = query.trim();
  const visible = open && Boolean(term);
  const current = results?.query === term ? results : null;
  const basePath = shopHref.replace(/\/products\/?$/, "");

  useEffect(() => {
    if (!term) { setLoading(false); setResults(null); return; }
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`${API_URL}/api/products?q=${encodeURIComponent(term)}&limit=20&page=${page}`, { signal: controller.signal, headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error("Search unavailable");
        const body = await response.json() as { data: ApiProduct[]; meta?: { total: number; totalPages: number } };
        const products = body.data.map((product) => ({ ...product, imageUrl: product.images?.[0]?.key }));
        if (controller.signal.aborted) return;
        const fallback = samples.filter((product) => product.name.toLowerCase().includes(term.toLowerCase()));
        if (!products.length && fallback.length && page === 1) {
          setResults({ query: term, products: fallback, total: fallback.length, page: 1, more: false });
        } else {
          setResults((previous) => ({ query: term, products: page > 1 && previous?.query === term ? [...previous.products, ...products] : products,
            total: body.meta?.total ?? products.length, page, more: page < (body.meta?.totalPages ?? 1) }));
        }
      } catch {
        if (controller.signal.aborted) return;
        if (samples.length) {
          const products = samples.filter((product) => product.name.toLowerCase().includes(term.toLowerCase()));
          setResults({ query: term, products, total: products.length, page: 1, more: false });
        } else {
          setResults((previous) => ({ query: term, products: previous?.query === term ? previous.products : [], total: previous?.query === term ? previous.total : 0, page: Math.max(1, page - 1), more: page > 1, error: "Search is unavailable. Please try again." }));
        }
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term, page, samples, revision]);

  useEffect(() => {
    const dismiss = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);

  function submit(event: FormEvent) { event.preventDefault(); setPage(1); setRevision((value) => value + 1); setOpen(Boolean(term)); }

  return (
    <form ref={root} role="search" onSubmit={submit} className="relative w-full"
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}
      onKeyDown={(event) => { if (event.key === "Escape") { setOpen(false); root.current?.querySelector("input")?.focus(); } }}>
      <label htmlFor={id} className="sr-only">Search products</label>
      <input id={id} type="search" autoComplete="off" value={query}
        onFocus={() => setOpen(Boolean(term))}
        onChange={(event) => { setQuery(event.target.value); setPage(1); setOpen(true); }}
        onKeyDown={(event) => { if (event.key === "ArrowDown" && visible) { event.preventDefault(); root.current?.querySelector<HTMLAnchorElement>("[data-search-result]")?.focus(); } }}
        aria-controls={visible ? `${id}-results` : undefined}
        placeholder="Search for products, brands and more"
        className="h-11 w-full rounded-full border border-border bg-muted/60 pl-5 pr-12 text-base outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:bg-background focus:ring-2 focus:ring-ring/25 md:text-sm" />
      <button type="submit" aria-label="Search" className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Search className="h-4 w-4" aria-hidden="true" />
      </button>
      <AnimatePresence>
        {visible && (
          <motion.section id={`${id}-results`} aria-label="Product search results" initial={{ opacity: 0, y: reduceMotion ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduceMotion ? 0 : 6 }} transition={{ duration: reduceMotion ? 0 : 0.18 }}
            className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <p role="status" className="text-xs text-muted-foreground">{loading && !current ? "Searching…" : `${current?.total ?? 0} ${(current?.total ?? 0) === 1 ? "product" : "products"} found`}</p>
              {loading && <motion.span animate={{ rotate: reduceMotion ? 0 : 360 }} transition={{ duration: 1, ease: "linear", repeat: Infinity }} aria-hidden="true"><Loader2 className="h-4 w-4 text-primary" /></motion.span>}
            </div>
            <div className="max-h-[min(55dvh,26rem)] overflow-y-auto overscroll-contain">
              {!!current?.products.length && <ul className="divide-y divide-border">
                {current.products.map((product) => (
                  <li key={product.id} className="flex items-center gap-3 px-3 py-3 sm:px-4">
                    <div className="h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-muted"><SafeImage src={product.imageUrl} alt="" className="h-full w-full" /></div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-medium">{product.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground tabular-nums">{formatPrice(product.priceMinor, product.currency)}</p>
                    </div>
                    <Link data-search-result href={`${basePath}/products/${product.slug}`} onClick={() => setOpen(false)} aria-label={`View details for ${product.name}`} className="shrink-0 rounded-lg border border-border px-2.5 py-2 text-xs font-medium hover:border-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">View details</Link>
                  </li>
                ))}
              </ul>}
              {!loading && !current?.products.length && !current?.error && <p className="px-4 py-8 text-center text-sm text-muted-foreground">No products found. Try another name.</p>}
              {current?.error && <p role="alert" className="px-4 py-4 text-sm text-destructive">{current.error}</p>}
              {current?.more && <button type="button" disabled={loading} onClick={() => { setPage(current.page + 1); setRevision((value) => value + 1); }} className="w-full px-4 py-3 text-sm font-medium text-primary hover:bg-accent disabled:opacity-50">{loading ? "Loading…" : "Load more results"}</button>}
            </div>
            <Link href={`${shopHref}?q=${encodeURIComponent(term)}`} onClick={() => setOpen(false)} className="block border-t border-border px-4 py-3 text-center text-sm font-medium text-primary hover:bg-accent">View all results</Link>
          </motion.section>
        )}
      </AnimatePresence>
    </form>
  );
}
