import { Banknote } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Payment methods offered at checkout: cash on delivery and Bangladeshi
 * mobile financial services (MFS).
 *
 * The wallet marks below are simple brand-coloured wordmarks drawn in SVG so the
 * demo works offline. Before going live, replace them with the official logo
 * files from each provider's merchant kit (bKash, Nagad, Rocket, Upay), following
 * their brand guidelines. Put the files in public/payments/ and render <img> here.
 */
/** Top-level choices at checkout. */
export const PAYMENT_OPTIONS = [
  { value: "cod", label: "Cash on delivery", description: "Pay in cash when your order arrives." },
  {
    value: "sslcommerz",
    label: "Pay online with SSLCommerz",
    description: "bKash, Nagad, Rocket, Upay, cards and internet banking, on SSLCommerz's secure page."
  }
] as const;

export type PaymentOption = (typeof PAYMENT_OPTIONS)[number]["value"];
export const PAYMENT_OPTION_VALUES = PAYMENT_OPTIONS.map((o) => o.value) as [PaymentOption, ...PaymentOption[]];

/** Methods shown on the SSLCommerz option (the shopper picks one on SSLCommerz's page). */
export const MFS_WALLETS = [
  { value: "bkash", label: "bKash" },
  { value: "nagad", label: "Nagad" },
  { value: "rocket", label: "Rocket" },
  { value: "upay", label: "Upay" }
] as const;

export type MfsWallet = (typeof MFS_WALLETS)[number]["value"];
export const MFS_WALLET_VALUES = MFS_WALLETS.map((w) => w.value) as [MfsWallet, ...MfsWallet[]];

export function walletLabel(value: string): string {
  return MFS_WALLETS.find((w) => w.value === value)?.label ?? value;
}

/** Every mark we can draw: cash on delivery, each wallet and the main card networks. */
export type PaymentLogoName = "cod" | MfsWallet | "visa" | "mastercard";

/** Logos on the SSLCommerz option, in the order shoppers in Bangladesh look for them. */
export const SSLCOMMERZ_LOGOS: { value: PaymentLogoName; label: string }[] = [
  ...MFS_WALLETS,
  { value: "visa", label: "Visa" },
  { value: "mastercard", label: "Mastercard" }
];

/** Logos shown in the footer's "We accept" row. */
export const ACCEPTED_LOGOS: { value: PaymentLogoName; label: string }[] = [
  { value: "cod", label: "Cash on delivery" },
  ...MFS_WALLETS,
  { value: "visa", label: "Visa" },
  { value: "mastercard", label: "Mastercard" }
];

/** Brand-coloured mark for a payment method. Decorative: pair it with a text label. */
export function PaymentLogo({ method, className }: { method: PaymentLogoName; className?: string }) {
  const box = cn("inline-flex h-8 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md", className);

  switch (method) {
    case "cod":
      return (
        <span className={cn(box, "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200")} aria-hidden="true">
          <Banknote className="h-5 w-5" />
        </span>
      );
    case "bkash":
      return (
        <svg viewBox="0 0 56 32" className={box} aria-hidden="true">
          <rect width="56" height="32" rx="6" fill="#E2136E" />
          {/* folded-paper bird motif */}
          <path d="M8 10l7 3-3 8z" fill="#fff" opacity=".9" />
          <path d="M15 13l3 9-6-1z" fill="#fff" opacity=".65" />
          <text x="36" y="20.5" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize="11" fontWeight="700" fontStyle="italic" fill="#fff">
            bKash
          </text>
        </svg>
      );
    case "nagad":
      return (
        <svg viewBox="0 0 56 32" className={box} aria-hidden="true">
          <rect width="56" height="32" rx="6" fill="#F15A22" />
          <circle cx="11" cy="16" r="5" fill="none" stroke="#fff" strokeWidth="2" />
          <text x="34" y="20.5" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize="11" fontWeight="700" fill="#fff">
            Nagad
          </text>
        </svg>
      );
    case "rocket":
      return (
        <svg viewBox="0 0 56 32" className={box} aria-hidden="true">
          <rect width="56" height="32" rx="6" fill="#8C3494" />
          <path d="M8 21c2-6 5-9 9-11-1 4-3 8-8 11z" fill="#fff" />
          <text x="35" y="20.5" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize="10.5" fontWeight="700" fill="#fff">
            Rocket
          </text>
        </svg>
      );
    case "visa":
      return (
        <svg viewBox="0 0 56 32" className={box} aria-hidden="true">
          <rect width="56" height="32" rx="6" fill="#fff" stroke="#E5E7EB" />
          <text x="28" y="21" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize="13" fontWeight="800" fontStyle="italic" fill="#1A1F71">
            VISA
          </text>
        </svg>
      );
    case "mastercard":
      return (
        <svg viewBox="0 0 56 32" className={box} aria-hidden="true">
          <rect width="56" height="32" rx="6" fill="#fff" stroke="#E5E7EB" />
          <circle cx="23" cy="16" r="8" fill="#EB001B" />
          <circle cx="33" cy="16" r="8" fill="#F79E1B" />
          <path d="M28 9.8a8 8 0 0 1 0 12.4a8 8 0 0 1 0-12.4z" fill="#FF5F00" />
        </svg>
      );
    case "upay":
      return (
        <svg viewBox="0 0 56 32" className={box} aria-hidden="true">
          <rect width="56" height="32" rx="6" fill="#0C3B8A" />
          <text x="28" y="21" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize="13" fontWeight="800" fill="#FFD400">
            upay
          </text>
        </svg>
      );
  }
}
