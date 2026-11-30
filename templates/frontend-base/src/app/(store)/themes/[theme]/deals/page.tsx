import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StoreFrame } from "@/components/store/StoreFrame";
import { DealsContent } from "@/components/store/pages/DealsContent";
import { getCatalog } from "@/lib/catalog";
import { STORE_TEMPLATES } from "@/templates/registry";

export const metadata: Metadata = { title: "Today's deals" };

export function generateStaticParams() {
  return STORE_TEMPLATES.map((template) => ({ theme: template.id }));
}

export default async function ThemeDealsPage({ params }: { params: Promise<{ theme: string }> }) {
  const { theme } = await params;
  const template = STORE_TEMPLATES.find((item) => item.id === theme);
  if (!template) notFound();
  const catalog = await getCatalog(24, true);
  const base = `/themes/${theme}`;
  return (
    <StoreFrame template={template} basePath={base}>
      <DealsContent products={catalog.length ? catalog : template.samples} shopHref={`${base}/products`} />
    </StoreFrame>
  );
}
