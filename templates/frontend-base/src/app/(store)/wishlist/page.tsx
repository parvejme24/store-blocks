import type { Metadata } from "next";
import { StoreFrame } from "@/components/store/StoreFrame";
import { WishlistView } from "@/components/store/demo/WishlistView";
import { ACTIVE_TEMPLATE_ID } from "@/config/storefront";
import { getTemplate } from "@/templates/registry";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function Page() {
  return (
    <StoreFrame template={getTemplate(ACTIVE_TEMPLATE_ID)}>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-20">
        <WishlistView  />
      </div>
    </StoreFrame>
  );
}
