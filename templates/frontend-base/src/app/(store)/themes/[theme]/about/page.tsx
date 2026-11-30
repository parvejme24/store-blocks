import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { StoreFrame } from "@/components/store/StoreFrame";
import { AboutContent } from "@/components/store/pages/AboutContent";
import { STORE_TEMPLATES } from "@/templates/registry";

export function generateStaticParams() {
  return STORE_TEMPLATES.map((template) => ({ theme: template.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ theme: string }> }): Promise<Metadata> {
  const { theme } = await params;
  const template = STORE_TEMPLATES.find((t) => t.id === theme);
  return { title: template ? `About ${template.name}` : "About us" };
}

/** About page for one store theme. */
export default async function ThemeAboutPage({ params }: { params: Promise<{ theme: string }> }) {
  const { theme } = await params;
  const template = STORE_TEMPLATES.find((t) => t.id === theme);
  if (!template) notFound();
  if (template.kind === "landing") redirect(`/themes/${template.id}#order`);
  const base = `/themes/${template.id}`;

  return (
    <StoreFrame template={template} basePath={base}>
      <AboutContent
        storeName={template.name}
        heroImage={template.demo.hero.image}
        storyImage={template.demo.promos[0]?.image ?? template.demo.sidePromos[0]?.image}
        shopHref={`${base}/products`}
        contactHref={`${base}/contact`}
      />
    </StoreFrame>
  );
}
