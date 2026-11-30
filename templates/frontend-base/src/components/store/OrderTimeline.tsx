import { Check, ClipboardCheck, Package, PackageCheck, ShoppingBag, Truck, XCircle, type LucideIcon } from "lucide-react";
import type { TimelineStep } from "@/lib/order-timeline";

const STAGE_ICONS: Record<string, LucideIcon> = {
  pending: ShoppingBag,
  confirmed: ClipboardCheck,
  processing: Package,
  shipped: Truck,
  delivered: PackageCheck
};

/**
 * Vertical order-status timeline. Server-renderable (no state), so the storefront
 * tracking page and the admin dashboard both use it. Done steps are filled, the
 * current step is outlined in the primary colour, and upcoming steps are muted.
 */
export function OrderTimeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol aria-label="Order status" className="relative space-y-0">
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        const done = step.state === "done";
        const current = step.state === "current";
        const reached = done || current;
        const cancelled = step.state === "cancelled";
        const StageIcon = STAGE_ICONS[step.key] ?? Package;
        return (
          <li key={step.key} className="relative flex gap-4 pb-6 last:pb-0" aria-current={step.state === "current" ? "step" : undefined}>
            {!last && (
              <span
                aria-hidden="true"
                className={`absolute left-[1.2rem] top-10 h-[calc(100%-2.5rem)] w-0.5 rounded-full ${done ? "bg-emerald-500/60" : "bg-border"}`}
              />
            )}
            <span
              className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ring-4 ring-card ${
                reached
                  ? `bg-emerald-600 text-white ${current ? "ring-emerald-500/20" : ""}`
                  : cancelled
                    ? "bg-destructive/15 text-destructive"
                    : "border border-border bg-muted text-muted-foreground"
              }`}
            >
              {reached ? <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" /> : cancelled ? <XCircle className="h-5 w-5" aria-hidden="true" /> : <StageIcon className="h-5 w-5" aria-hidden="true" />}
            </span>
            <div className="min-w-0 pt-1">
              <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold ${step.state === "upcoming" ? "text-muted-foreground" : "text-foreground"}`}>
                <span>{step.label}</span>
                {done && <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">Completed</span>}
                {current && <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">Current status</span>}
              </p>
              {step.at && <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{step.at}{step.note && step.note !== step.label ? ` · ${step.note}` : ""}</p>}
              {!step.at && step.state === "upcoming" && <p className="mt-0.5 text-xs text-muted-foreground">Waiting</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
