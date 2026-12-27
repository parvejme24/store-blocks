export interface ProductOgInput {
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  priceMinor: number;
  currency?: string;
}

/**
 * Builds rich Open Graph and Twitter Card metadata for a product detail page
 * (usable directly inside Next.js `generateMetadata`).
 */
export function buildProductOpenGraph(
  product: ProductOgInput,
  siteUrl: string,
  siteName: string
) {
  const url = `${siteUrl.replace(/\/$/, "")}/products/${product.slug}`;
  const currency = (product.currency || "BDT").toUpperCase();
  const amount = (product.priceMinor / 100).toFixed(2);
  const description =
    product.description?.trim().slice(0, 160) ||
    `Shop ${product.name} at ${siteName} for ${currency} ${amount}.`;

  return {
    title: `${product.name} | ${siteName}`,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website" as const,
      url,
      siteName,
      title: product.name,
      description,
      images: product.imageUrl ? [{ url: product.imageUrl, alt: product.name }] : []
    },
    twitter: {
      card: "summary_large_image" as const,
      title: product.name,
      description,
      images: product.imageUrl ? [product.imageUrl] : []
    },
    other: {
      "product:price:amount": amount,
      "product:price:currency": currency
    }
  };
}
