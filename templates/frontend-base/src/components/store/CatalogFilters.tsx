"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUpDown, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { SelectField } from "@/components/ui/Select";
import { PriceFilter, priceBounds, type PriceRange } from "./PriceFilter";
import { SORT_OPTIONS, catalogHref, type CatalogParams } from "@/lib/catalog-params";

/**
 * Price filter (sidebar) for the products page. On small screens it folds into a
 * "Filters" button. Filters live in the URL, so results can be shared and the back button works.
 */
export type CategoryLink = { name: string; count: number; href: string; active: boolean };

export function CatalogFilters({
  prices,
  currency,
  params,
  categories
}: {
  prices: number[];
  currency: string;
  params: CatalogParams;
  /** Category list for the sidebar, with links built on the server. */
  categories: CategoryLink[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [mobileOpen, setMobileOpen] = useState(false);
  // A missing end of the range means "no limit on that side": use the catalogue's own bound.
  const { bounds } = priceBounds(prices);
  const priceValue: PriceRange | null =
    params.min !== undefined || params.max !== undefined ? { min: params.min ?? bounds.min, max: params.max ?? bounds.max } : null;

  const go = (next: Partial<CatalogParams>) =>
    startTransition(() => router.replace(catalogHref(pathname, { ...params, ...next }), { scroll: false }));

  const panel = (
    <div className="space-y-6">
      <nav aria-label="Categories">
        <h3 className="mb-2 text-sm font-semibold">Categories</h3>
        <ul className="space-y-0.5">
          {categories.map((category) => (
            <li key={category.name}>
              <Link
                href={category.href}
                scroll={false}
                aria-current={category.active ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                  category.active
                    ? "bg-primary/10 font-semibold text-primary"
                    : "text-foreground/80 hover:bg-muted hover:text-foreground"
                )}
              >
                <span className="truncate">{category.name}</span>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-[11px] tabular-nums",
                    category.active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  )}
                >
                  {category.count}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="border-t border-border pt-5">
        <PriceFilter
          prices={prices}
          currency={currency}
          value={priceValue}
          onChange={(range) => go({ min: range?.min, max: range?.max })}
        />
      </div>
    </div>
  );

  return (
    <>
      {/* Small screens: a button that opens the filters */}
      <div className="md:hidden">
        {/* Phones: Filters and Sort share one row. */}
        <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-expanded={mobileOpen}
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium transition-colors hover:bg-accent"
        >
          {mobileOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />}
          Filters
          {priceValue && <span className="h-2 w-2 rounded-full bg-primary" aria-label="(price filter on)" />}
        </button>
        <CatalogSort params={params} className="min-w-0 flex-1" fieldClassName="h-9 w-full" />
        </div>
        {mobileOpen && <div className="mt-3 rounded-2xl border border-border bg-card p-4">{panel}</div>}
      </div>

      {/* Large screens: sticky sidebar */}
      <aside
        aria-label="Filters"
        className={cn(
          "hidden h-fit rounded-2xl border border-border bg-card p-5 md:sticky md:top-28 md:block lg:top-40",
          pending && "opacity-70"
        )}
      >
        {panel}
      </aside>
    </>
  );
}

/** Sort dropdown above the product grid. */
export function CatalogSort({
  params,
  className,
  fieldClassName = "h-9 w-56"
}: {
  params: CatalogParams;
  className?: string;
  fieldClassName?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <label className={cn("flex items-center gap-2 text-sm", className)}>
      <span className="hidden items-center gap-1.5 text-muted-foreground sm:inline-flex">
        <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
        Sort by
      </span>
      <SelectField
        value={params.sort}
        options={[...SORT_OPTIONS]}
        onChange={(sort) => router.replace(catalogHref(pathname, { ...params, sort }), { scroll: false })}
        placeholder="Sort"
        ariaLabel="Sort products"
        className={fieldClassName}
      />
    </label>
  );
}
