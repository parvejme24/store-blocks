import { redirect } from "next/navigation";
import { ACTIVE_TEMPLATE_ID } from "@/config/storefront";
import { getTemplate } from "@/templates/registry";
import { StoreHome } from "@/components/store/StoreHome";

/** The shop home for the configured store type. */
export default function ShopPage() {
  if (getTemplate(ACTIVE_TEMPLATE_ID).kind === "landing") redirect("/#order");
  return <StoreHome />;
}
