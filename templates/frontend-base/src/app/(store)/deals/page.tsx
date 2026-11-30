import type { Metadata } from "next";
import { StoreFrame } from "@/components/store/StoreFrame";
import { DealsContent } from "@/components/store/pages/DealsContent";
import { ACTIVE_TEMPLATE_ID } from "@/config/storefront";
import { getCatalog } from "@/lib/catalog";
import { getTemplate } from "@/templates/registry";

export const metadata: Metadata = { title: "Today's deals" };

export default async function DealsPage() {
  const products = await getCatalog(100, true);
  return (
    <StoreFrame template={getTemplate(ACTIVE_TEMPLATE_ID)}>
      <DealsContent products={products} shopHref="/products" />
    </StoreFrame>
  );
}
