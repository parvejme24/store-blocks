import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { StoreFrame } from "@/components/store/StoreFrame";
import { AboutContent } from "@/components/store/pages/AboutContent";
import { ACTIVE_TEMPLATE_ID, STORE_NAME } from "@/config/storefront";
import { getTemplate } from "@/templates/registry";

export const metadata: Metadata = { title: `About ${STORE_NAME}` };

/** About page for the store. */
export default function AboutPage() {
  if (getTemplate(ACTIVE_TEMPLATE_ID).kind === "landing") redirect("/#order");
  const template = getTemplate(ACTIVE_TEMPLATE_ID);
  return (
    <StoreFrame template={template}>
      <AboutContent
        storeName={STORE_NAME}
        heroImage={template.demo.hero.image}
        storyImage={template.demo.promos[0]?.image ?? template.demo.sidePromos[0]?.image}
        shopHref="/products"
        contactHref="/contact"
      />
    </StoreFrame>
  );
}
