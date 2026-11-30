import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StoreFrame } from "@/components/store/StoreFrame";
import { TrackOrderContent } from "@/components/store/pages/TrackOrderContent";
import { buildDemoDataset } from "@/admin/demo/dataset";
import { STORE_TEMPLATES } from "@/templates/registry";

export const metadata: Metadata = { title: "Track your order", robots: { index: false } };

export function generateStaticParams() {
  return STORE_TEMPLATES.map((template) => ({ theme: template.id }));
}

export default async function ThemeTrackSearchPage({ params }: { params: Promise<{ theme: string }> }) {
  const { theme } = await params;
  const template = STORE_TEMPLATES.find((item) => item.id === theme);
  if (!template) notFound();
  const orders = buildDemoDataset(template).orders.map(({ id, orderNumber, status, events, customer, subtotalMinor, currency }) => ({
    id, orderNumber, status, events, customerName: customer, subtotalMinor, currency
  }));
  return (
    <StoreFrame template={template} basePath={`/themes/${theme}`}>
      <TrackOrderContent demoOrders={orders} contactHref={`/themes/${theme}/contact`} />
    </StoreFrame>
  );
}
