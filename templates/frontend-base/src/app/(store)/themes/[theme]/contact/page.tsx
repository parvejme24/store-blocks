import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { StoreFrame } from "@/components/store/StoreFrame";
import { ContactContent } from "@/components/store/pages/ContactContent";
import { STORE_TEMPLATES } from "@/templates/registry";

export function generateStaticParams() {
  return STORE_TEMPLATES.map((template) => ({ theme: template.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ theme: string }> }): Promise<Metadata> {
  const { theme } = await params;
  const template = STORE_TEMPLATES.find((t) => t.id === theme);
  return { title: template ? `Contact ${template.name}` : "Contact us" };
}

/** Contact page for one store theme. */
export default async function ThemeContactPage({ params }: { params: Promise<{ theme: string }> }) {
  const { theme } = await params;
  const template = STORE_TEMPLATES.find((t) => t.id === theme);
  if (!template) notFound();
  if (template.kind === "landing") redirect(`/themes/${template.id}#order`);

  return (
    <StoreFrame template={template} basePath={`/themes/${template.id}`}>
      <ContactContent storeName={template.name} />
    </StoreFrame>
  );
}
