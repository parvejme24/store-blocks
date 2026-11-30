import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { StoreFrame } from "@/components/store/StoreFrame";
import { ContactContent } from "@/components/store/pages/ContactContent";
import { ACTIVE_TEMPLATE_ID, STORE_NAME } from "@/config/storefront";
import { getTemplate } from "@/templates/registry";

export const metadata: Metadata = { title: `Contact ${STORE_NAME}` };

/** Contact page for the store. */
export default function ContactPage() {
  if (getTemplate(ACTIVE_TEMPLATE_ID).kind === "landing") redirect("/#order");
  return (
    <StoreFrame template={getTemplate(ACTIVE_TEMPLATE_ID)}>
      <ContactContent storeName={STORE_NAME} />
    </StoreFrame>
  );
}
