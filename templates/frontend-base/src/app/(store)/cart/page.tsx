import { StoreFrame } from "@/components/store/StoreFrame";
import { CartView } from "@/components/store/demo/CartView";
import { ACTIVE_TEMPLATE_ID } from "@/config/storefront";
import { getTemplate } from "@/templates/registry";
import { getCheckoutSettings } from "@/lib/storefront-api";

export default async function Page() {
  const template = getTemplate(ACTIVE_TEMPLATE_ID);
  const { zones, coupons } = await getCheckoutSettings();
  return (
    <StoreFrame template={template}>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <CartView zones={zones}  currency="BDT" />
      </div>
    </StoreFrame>
  );
}
