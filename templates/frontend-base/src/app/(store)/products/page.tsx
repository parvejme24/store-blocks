import { redirect } from "next/navigation";
import { ACTIVE_TEMPLATE_ID } from "@/config/storefront";
import { getTemplate } from "@/templates/registry";
import { getCatalog } from "@/lib/catalog";
import { ProductsView } from "@/components/store/ProductsView";

/** Catalogue page. Shows only products from the API. */
export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  if (getTemplate(ACTIVE_TEMPLATE_ID).kind === "landing") redirect("/#order");
  const { q } = await searchParams;
  const catalog = await getCatalog(100);
  const products = catalog.map((product) => ({
    id: product.id,
    name: product.name,
    slug: product.slug,
    priceMinor: product.priceMinor,
    currency: product.currency,
    category: product.category ?? "Uncategorised",
    stock: product.stock ?? 0,
    imageUrl: product.imageUrl, imageAlt: product.imageAlt, rating: product.rating
  }));

  return <ProductsView key={q ?? ""} products={products} initialSearch={typeof q === "string" ? q : ""} />;
}
