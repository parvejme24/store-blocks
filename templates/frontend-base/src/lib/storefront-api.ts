import { API_URL } from "./api";
import type { DemoCoupon, DemoZone } from "@/admin/demo/dataset";

/** Server-side delivery settings for the live checkout. */
export async function getCheckoutSettings(): Promise<{ zones: DemoZone[]; coupons: DemoCoupon[] }> {
  try {
    const response = await fetch(`${API_URL}/api/shipping/zones`, { next: { revalidate: 60 } });
    if (!response.ok) return { zones: [], coupons: [] };
    const body = await response.json() as { data: { id: string; name: string; rateMinor: number; freeShippingThresholdMinor?: number; isActive: boolean }[] };
    return {
      zones: body.data.filter((zone) => zone.isActive).map((zone) => ({
        id: zone.id, name: zone.name, flatRateMinor: zone.rateMinor,
        freeOverMinor: zone.freeShippingThresholdMinor ?? 0, currency: "BDT"
      })).sort((a, b) => Number(!a.name.toLowerCase().includes("inside")) - Number(!b.name.toLowerCase().includes("inside"))),
      coupons: []
    };
  } catch { return { zones: [], coupons: [] }; }
}
