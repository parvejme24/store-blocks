import type { Metadata } from "next";
import { StoreFrame } from "@/components/store/StoreFrame";
import { TrackOrderContent } from "@/components/store/pages/TrackOrderContent";
import { ACTIVE_TEMPLATE_ID } from "@/config/storefront";
import { getTemplate } from "@/templates/registry";

export const metadata: Metadata = { title: "Track your order", robots: { index: false } };

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  return (
    <StoreFrame template={getTemplate(ACTIVE_TEMPLATE_ID)}>
      <TrackOrderContent initialQuery={typeof order === "string" ? order.slice(0, 100) : ""} />
    </StoreFrame>
  );
}
