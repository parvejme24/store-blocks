import type { TemplateProduct } from "@/templates/types";
import { API_URL } from "./api";
import { landingContentSchema } from "./landing-content.schema";

/** Published content is server-rendered; private drafts are fetched only by an authenticated preview. */
export async function getPublishedLanding(id: string) {
  try {
    const response = await fetch(`${API_URL}/api/storefront/landing/${encodeURIComponent(id)}`, { cache: "no-store" });
    if (!response.ok) return undefined;
    const body = await response.json() as { data?: { content?: unknown } };
    const parsed = landingContentSchema.safeParse(body.data?.content);
    return parsed.success ? parsed.data : undefined;
  } catch { return undefined; }
}

export async function getLandingProducts(ids: string[]): Promise<TemplateProduct[]> {
  const products = await Promise.all(ids.map(async (id) => {
    try {
      const response = await fetch(`${API_URL}/api/products/${encodeURIComponent(id)}`, { cache: "no-store" });
      if (!response.ok) return null;
      const { data } = await response.json() as { data: TemplateProduct & { images?: { key: string; alt?: string }[]; categoryIds?: string[] } };
      return { ...data, imageUrl: data.images?.[0]?.key, imageAlt: data.images?.[0]?.alt, category: data.categoryIds?.[0] };
    } catch { return null; }
  }));
  return products.filter((product) => product !== null);
}
