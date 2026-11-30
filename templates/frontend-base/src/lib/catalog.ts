import type { TemplateProduct } from "@/templates/types";

type ApiProduct = {
  id: string;
  name: string;
  description?: string;
  slug: string;
  priceMinor: number;
  compareAtPriceMinor?: number | null;
  currency: string;
  stock?: number;
  rating?: number;
  categoryIds?: string[];
  images?: { key: string; alt?: string }[];
};

/**
 * Products from the API, mapped to the template product shape.
 * Returns [] when the API is unreachable, so pages fall back to template samples.
 */
export async function getCatalog(limit = 8, dealsOnly = false): Promise<TemplateProduct[]> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
  try {
    const res = await fetch(`${apiUrl}/api/products?limit=${limit}${dealsOnly ? "&dealsOnly=true" : ""}`, {
      next: { revalidate: 60 }
    });
    if (!res.ok) return [];
    const body: { data?: ApiProduct[] } = await res.json();
    return (body.data ?? []).map(mapProduct);
  } catch {
    return [];
  }
}

function mapProduct(product: ApiProduct): TemplateProduct & { description?: string } {
  return {
      id: product.id,
      name: product.name,
      description: product.description,
      slug: product.slug,
      priceMinor: product.priceMinor,
      compareAtPriceMinor: product.compareAtPriceMinor,
      currency: product.currency,
      stock: product.stock,
      rating: product.rating,
      category: product.categoryIds?.[0],
      imageUrl: product.images?.[0]?.key,
      imageAlt: product.images?.[0]?.alt ?? product.name
  };
}

export async function getCatalogProduct(slug: string) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
  try {
    const response = await fetch(`${apiUrl}/api/products/slug/${encodeURIComponent(slug)}`, { next: { revalidate: 60 } });
    if (!response.ok) return null;
    const body = await response.json() as { data: ApiProduct };
    return mapProduct(body.data);
  } catch { return null; }
}
