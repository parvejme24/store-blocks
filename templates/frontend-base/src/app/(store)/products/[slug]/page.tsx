import { notFound, redirect } from "next/navigation";
import { StoreFrame } from "@/components/store/StoreFrame";
import { ProductDetail } from "@/components/store/demo/ProductDetail";
import { ACTIVE_TEMPLATE_ID, STORE_NAME } from "@/config/storefront";
import { getCatalog, getCatalogProduct } from "@/lib/catalog";
import { getTemplate } from "@/templates/registry";

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  if (getTemplate(ACTIVE_TEMPLATE_ID).kind === "landing") redirect("/#order");
  const { slug } = await params;
  const product = await getCatalogProduct(slug);
  if (!product) notFound();
  const catalog = await getCatalog(12);
  return (
    <StoreFrame template={getTemplate(ACTIVE_TEMPLATE_ID)}>
      <ProductDetail product={product} details={{ brand: STORE_NAME, description: product.description ?? "", highlights: [] }} related={catalog.filter((item) => item.id !== product.id).slice(0, 4)} />
    </StoreFrame>
  );
}
