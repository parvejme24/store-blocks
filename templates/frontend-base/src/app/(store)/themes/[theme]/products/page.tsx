import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SearchX } from "lucide-react";
import { CatalogFilters, CatalogSort } from "@/components/store/CatalogFilters";
import { ProductCard } from "@/components/store/ProductCard";
import { StoreFrame } from "@/components/store/StoreFrame";
import { getCatalog } from "@/lib/catalog";
import { catalogHref, parseCatalogParams } from "@/lib/catalog-params";
import { formatPrice } from "@/lib/format";
import { STORE_TEMPLATES } from "@/templates/registry";

export function generateStaticParams() {
  return STORE_TEMPLATES.map((template) => ({ theme: template.id }));
}

/** Catalogue for one store theme: category chips, price filter, sort and search. */
export default async function ThemeProductsPage({
  params,
  searchParams
}: {
  params: Promise<{ theme: string }>;
  searchParams: Promise<{ category?: string; q?: string; min?: string; max?: string; sort?: string }>;
}) {
  const { theme: themeId } = await params;
  const template = STORE_TEMPLATES.find((t) => t.id === themeId);
  if (!template) notFound();
  if (template.kind === "landing") redirect(`/themes/${template.id}#order`);

  const base = `/themes/${template.id}`;
  const path = `${base}/products`;
  const catalog = await getCatalog(24);
  const all = catalog.length > 0 ? catalog : template.samples;
  const currency = all[0]?.currency ?? "BDT";

  const filters = parseCatalogParams(await searchParams);
  const categories = Array.from(new Set(all.map((p) => p.category).filter((c): c is string => Boolean(c))));
  const category = filters.category && categories.includes(filters.category) ? filters.category : undefined;
  const view = { ...filters, category };

  // Filter on the server; prices are stored in minor units, filters are whole units.
  const q = view.q?.toLowerCase();
  const products = all
    .filter((p) => !category || p.category === category)
    .filter((p) => !q || p.name.toLowerCase().includes(q) || (p.category ?? "").toLowerCase().includes(q))
    .filter((p) => view.min === undefined || p.priceMinor >= view.min * 100)
    .filter((p) => view.max === undefined || p.priceMinor <= view.max * 100)
    .sort((a, b) => {
      if (view.sort === "price-asc") return a.priceMinor - b.priceMinor;
      if (view.sort === "price-desc") return b.priceMinor - a.priceMinor;
      if (view.sort === "rating") return (b.rating ?? 0) - (a.rating ?? 0);
      return 0;
    });

  // Price bounds come from the products in the current category, so the slider fits them.
  const inCategory = category ? all.filter((p) => p.category === category) : all;
  const prices = inCategory.map((p) => p.priceMinor / 100);
  const hasPriceFilter = view.min !== undefined || view.max !== undefined;
  const hasAnyFilter = hasPriceFilter || Boolean(view.q);

  return (
    <StoreFrame template={template} basePath={base}>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <header className="space-y-3">
          <p className="text-sm font-medium text-primary">{template.name}</p>
          <h1 className="break-words text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
            {view.q ? `Results for “${view.q}”` : (category ?? "All products")}
          </h1>
        </header>

        {/* Category chips on phones; from tablet up the categories are in the left sidebar. */}
        <nav aria-label="Categories" className="mt-8 flex flex-wrap gap-2 md:hidden">
          {["All", ...categories].map((cat) => {
            const isSelected = cat === "All" ? !category : cat === category;
            // Changing category keeps search and sort, but resets the price range to fit the new category.
            const href = catalogHref(path, { ...view, category: cat === "All" ? undefined : cat, min: undefined, max: undefined });
            return (
              <Link
                key={cat}
                href={href}
                aria-current={isSelected ? "page" : undefined}
                className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
                  isSelected
                    ? "border-transparent bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
                }`}
              >
                {cat}
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 grid gap-6 md:mt-10 md:grid-cols-[15rem_minmax(0,1fr)] lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
          <CatalogFilters
            prices={prices}
            currency={currency}
            params={view}
            categories={["All", ...categories].map((cat) => ({
              name: cat === "All" ? "All products" : cat,
              count: cat === "All" ? all.length : all.filter((p) => p.category === cat).length,
              // Changing category keeps search and sort, and resets the price range to fit the new category.
              href: catalogHref(path, { ...view, category: cat === "All" ? undefined : cat, min: undefined, max: undefined }),
              active: cat === "All" ? !category : cat === category
            }))}
          />

          <section aria-label="Products" className="min-w-0">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                Showing <span className="font-semibold text-foreground">{products.length}</span> of {inCategory.length}{" "}
                {inCategory.length === 1 ? "product" : "products"}
                {hasPriceFilter && (
                  <>
                    {" "}from{" "}
                    <span className="font-semibold text-foreground tabular-nums">
                      {formatPrice((view.min ?? 0) * 100, currency)}
                      {view.max !== undefined && <> to {formatPrice(view.max * 100, currency)}</>}
                    </span>
                  </>
                )}
              </p>
              {/* On phones the sort sits next to the Filters button instead. */}
              <CatalogSort params={view} className="hidden md:flex" />
            </div>

            {products.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-20 text-center">
                <SearchX className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
                <p className="mt-4 font-semibold">No products match these filters</p>
                <p className="mt-1 text-sm text-muted-foreground">Try a wider price range or another category.</p>
                {hasAnyFilter && (
                  <Link href={catalogHref(path, { sort: view.sort, category })} className="btn-brand mt-6">
                    Clear filters
                  </Link>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </StoreFrame>
  );
}
