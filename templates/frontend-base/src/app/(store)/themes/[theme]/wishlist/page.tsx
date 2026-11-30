import { notFound } from "next/navigation";
import { StoreFrame } from "@/components/store/StoreFrame";
import { WishlistView } from "@/components/store/demo/WishlistView";
import { STORE_TEMPLATES } from "@/templates/registry";

export function generateStaticParams() {
  return STORE_TEMPLATES.map((template) => ({ theme: template.id }));
}

/** Saved products for one store theme. Kept in this browser. */
export default async function ThemeWishlistPage({ params }: { params: Promise<{ theme: string }> }) {
  const { theme: themeId } = await params;
  const template = STORE_TEMPLATES.find((t) => t.id === themeId);
  if (!template) notFound();

  return (
    <StoreFrame template={template} basePath={`/themes/${template.id}`}>
      <WishlistView />
    </StoreFrame>
  );
}
