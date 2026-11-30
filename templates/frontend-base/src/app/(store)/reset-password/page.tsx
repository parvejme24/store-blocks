import type { Metadata } from "next";
import { StoreFrame } from "@/components/store/StoreFrame";
import { PasswordRecoveryForm } from "@/components/store/demo/PasswordRecoveryForm";
import { ACTIVE_TEMPLATE_ID } from "@/config/storefront";
import { getTemplate } from "@/templates/registry";

export const metadata: Metadata = { title: "Reset Password", robots: { index: false } };

export default function Page() {
  return (
    <StoreFrame template={getTemplate(ACTIVE_TEMPLATE_ID)}>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-20">
        <PasswordRecoveryForm step="password" />
      </div>
    </StoreFrame>
  );
}
