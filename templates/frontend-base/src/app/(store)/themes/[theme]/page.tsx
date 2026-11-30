import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { StoreFrame } from "@/components/store/StoreFrame";
import { getCatalog } from "@/lib/catalog";
import { STORE_TEMPLATES } from "@/templates/registry";

export function generateStaticParams() {
  return STORE_TEMPLATES.map((template) => ({ theme: template.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ theme: string }> }): Promise<Metadata> {
  const { theme } = await params;
  const template = STORE_TEMPLATES.find((item) => item.id === theme);
  return { title: template?.name ?? "Store", description: template?.description };
}

/** A complete website for one store theme: its own home page and catalogue. */
export default async function ThemeHomePage({
  params
}: {
  params: Promise<{ theme: string }>;
}) {
  const { theme: themeId } = await params;
  const template = STORE_TEMPLATES.find((t) => t.id === themeId);
  if (!template) notFound();

  const base = `/themes/${template.id}`;
  const catalog = await getCatalog();
  const products = catalog.length > 0 ? catalog : template.samples;

  return (
    <StoreFrame template={template} basePath={base}>
      <template.Home products={products} shopHref={`${base}/products`} />
    </StoreFrame>
  );
}
