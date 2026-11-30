import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StoreFrame } from "@/components/store/StoreFrame";
import { PasswordRecoveryForm } from "@/components/store/demo/PasswordRecoveryForm";
import { STORE_TEMPLATES } from "@/templates/registry";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export function generateStaticParams() {
  return STORE_TEMPLATES.map((template) => ({ theme: template.id }));
}

export default async function RecoveryPage({ params }: { params: Promise<{ theme: string }> }) {
  const { theme } = await params;
  const template = STORE_TEMPLATES.find((item) => item.id === theme);
  if (!template) notFound();
  return (
    <StoreFrame template={template} basePath={`/themes/${theme}`}>
      <div className="px-4 py-12 sm:px-6 sm:py-20">
        <PasswordRecoveryForm step="password" />
      </div>
    </StoreFrame>
  );
}
