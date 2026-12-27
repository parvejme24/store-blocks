import type { DemoOrder, MembershipTier } from "./dataset";

export type MembershipRuleMatch = "any" | "all";

export type MembershipRule = {
  tier: MembershipTier;
  label: string;
  /** Minimum non-cancelled lifetime spend in minor units (e.g. 200000 = 2000.00). */
  minSpentMinor: number;
  /** Minimum non-cancelled order count. */
  minOrders: number;
  /** Minimum total item quantity across non-cancelled orders. */
  minItems: number;
  /** "any" = meet at least one active threshold (OR). "all" = meet every active threshold (AND). */
  match: MembershipRuleMatch;
  enabled: boolean;
  perkNote: string;
};

/** Ordered from highest priority tier to lowest. */
export const TIER_PRIORITY: MembershipTier[] = ["elite", "premium", "gold", "silver", "standard"];

export const DEFAULT_MEMBERSHIP_RULES: MembershipRule[] = [
  {
    tier: "elite",
    label: "Elite",
    minSpentMinor: 2500000, // 25,000
    minOrders: 10,
    minItems: 20,
    match: "any",
    enabled: true,
    perkNote: "Top VIP tier — priority dispatch & exclusive gifts"
  },
  {
    tier: "premium",
    label: "Premium",
    minSpentMinor: 1200000, // 12,000
    minOrders: 6,
    minItems: 12,
    match: "any",
    enabled: true,
    perkNote: "Exclusive early access & premium offers"
  },
  {
    tier: "gold",
    label: "Gold",
    minSpentMinor: 500000, // 5,000
    minOrders: 3,
    minItems: 6,
    match: "any",
    enabled: true,
    perkNote: "Loyal buyer with priority support"
  },
  {
    tier: "silver",
    label: "Silver",
    minSpentMinor: 200000, // 2,000
    minOrders: 2,
    minItems: 3,
    match: "any",
    enabled: true,
    perkNote: "Returning buyer tier"
  },
  {
    tier: "standard",
    label: "Standard",
    minSpentMinor: 0,
    minOrders: 0,
    minItems: 0,
    match: "any",
    enabled: true,
    perkNote: "Default tier for all customers"
  }
];

const STORAGE_KEY = "storeblocks.admin.membership-rules.v1";

export function loadMembershipRules(): MembershipRule[] {
  if (typeof window === "undefined") return DEFAULT_MEMBERSHIP_RULES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_MEMBERSHIP_RULES;
    const parsed = JSON.parse(raw) as MembershipRule[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_MEMBERSHIP_RULES;
    const byTier = new Map(parsed.map((r) => [r.tier, r]));
    return DEFAULT_MEMBERSHIP_RULES.map((def) => {
      const saved = byTier.get(def.tier);
      if (!saved) return def;
      return {
        ...def,
        minSpentMinor: Math.max(0, Number(saved.minSpentMinor) || 0),
        minOrders: Math.max(0, Math.trunc(Number(saved.minOrders) || 0)),
        minItems: Math.max(0, Math.trunc(Number(saved.minItems) || 0)),
        match: saved.match === "all" ? "all" : "any",
        enabled: saved.tier === "standard" ? true : Boolean(saved.enabled),
        perkNote: typeof saved.perkNote === "string" ? saved.perkNote : def.perkNote
      };
    });
  } catch {
    return DEFAULT_MEMBERSHIP_RULES;
  }
}

export function saveMembershipRules(rules: MembershipRule[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rules));
  } catch {
    // Ignore quota/storage errors in private mode
  }
}

export function customerMetrics(customerId: string, orders: DemoOrder[]) {
  const valid = orders.filter((o) => o.customerId === customerId && o.status !== "cancelled");
  return {
    orderCount: valid.length,
    spentMinor: valid.reduce((sum, o) => sum + o.totalMinor, 0),
    itemQty: valid.reduce((sum, o) => sum + o.items.reduce((q, i) => q + i.quantity, 0), 0)
  };
}

/**
 * Evaluates a customer's real non-cancelled orders against enabled membership rules
 * and returns the highest qualifying tier.
 */
export function evaluateMembershipTier(
  metrics: { orderCount: number; spentMinor: number; itemQty: number },
  rules: MembershipRule[]
): MembershipTier {
  const byTier = new Map(rules.map((r) => [r.tier, r]));
  for (const tier of TIER_PRIORITY) {
    if (tier === "standard") return "standard";
    const rule = byTier.get(tier);
    if (!rule || !rule.enabled) continue;

    const checks: boolean[] = [];
    if (rule.minSpentMinor > 0) checks.push(metrics.spentMinor >= rule.minSpentMinor);
    if (rule.minOrders > 0) checks.push(metrics.orderCount >= rule.minOrders);
    if (rule.minItems > 0) checks.push(metrics.itemQty >= rule.minItems);

    if (checks.length === 0) continue;
    const matched = rule.match === "all" ? checks.every(Boolean) : checks.some(Boolean);
    if (matched) return tier;
  }
  return "standard";
}
