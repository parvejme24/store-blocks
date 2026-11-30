"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { Slider } from "@/components/ui/slider";

/** Price range in whole currency units (taka, dollars), matching what shoppers type. */
export type PriceRange = { min: number; max: number };

/** Rounds to a "nice" number: 1, 2 or 5 times a power of ten (e.g. 480 -> 500, 1730 -> 2000). */
function nice(value: number, mode: "up" | "down" | "near" = "near"): number {
  if (value <= 0) return 0;
  const power = 10 ** Math.floor(Math.log10(value));
  const steps = [1, 2, 5, 10].map((m) => m * power);
  if (mode === "up") return steps.find((s) => s >= value) ?? steps[3]!;
  if (mode === "down") return [...steps].reverse().find((s) => s <= value) ?? power;
  return steps.reduce((best, s) => (Math.abs(s - value) < Math.abs(best - value) ? s : best));
}

function currencySymbol(currency: string): string {
  try {
    return (
      new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "narrowSymbol" })
        .formatToParts(0)
        .find((p) => p.type === "currency")?.value ?? currency
    );
  } catch {
    return currency;
  }
}

const formatWhole = (value: number, symbol: string) => `${symbol}${value.toLocaleString("en-US")}`;

/** Slider bounds and quick ranges from the prices in the catalogue (whole units). */
export function priceBounds(prices: number[]): { bounds: PriceRange; step: number; presets: PriceRange[] } {
  if (prices.length === 0) return { bounds: { min: 0, max: 0 }, step: 1, presets: [] };
  const sorted = [...prices].sort((a, b) => a - b);
  const min = nice(Math.floor(sorted[0]!), "down");
  const max = nice(Math.ceil(sorted[sorted.length - 1]!), "up");
  const step = Math.max(1, nice((max - min) / 100, "near"));

  // Quick ranges split at roughly the 33rd and 66th percentile, rounded to nice numbers.
  const at = (q: number) => nice(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!, "near");
  const cuts = [...new Set([at(0.33), at(0.66)])].filter((c) => c > min && c < max).sort((a, b) => a - b);
  const edges = [min, ...cuts, max];
  const presets = edges.slice(0, -1).map((edge, i) => ({ min: edge, max: edges[i + 1]! }));
  return { bounds: { min, max }, step, presets };
}

/**
 * Price filter: a two-handle slider, Min and Max boxes, and quick ranges.
 * `value` null means "any price". Changes are reported when a handle is released,
 * a box loses focus or Enter is pressed, so the list does not reload on every pixel.
 */
export function PriceFilter({
  prices,
  value,
  currency,
  onChange,
  className
}: {
  /** Product prices in whole units, used for the slider ends and quick ranges. */
  prices: number[];
  value: PriceRange | null;
  currency: string;
  onChange: (range: PriceRange | null) => void;
  className?: string;
}) {
  const { bounds, step, presets } = useMemo(() => priceBounds(prices), [prices]);
  const symbol = currencySymbol(currency);
  const current = value ?? bounds;
  const [draft, setDraft] = useState<[number, number]>([current.min, current.max]);
  const [inputs, setInputs] = useState<[string, string]>([String(current.min), String(current.max)]);

  // Follow outside changes (URL, reset, preset).
  useEffect(() => {
    setDraft([current.min, current.max]);
    setInputs([String(current.min), String(current.max)]);
  }, [current.min, current.max]);

  const commit = (min: number, max: number) => {
    const lo = Math.max(bounds.min, Math.min(min, max));
    const hi = Math.min(bounds.max, Math.max(min, max));
    onChange(lo <= bounds.min && hi >= bounds.max ? null : { min: lo, max: hi });
  };

  const commitInputs = () => {
    const min = Number(inputs[0].replace(/[^0-9]/g, "") || bounds.min);
    const max = Number(inputs[1].replace(/[^0-9]/g, "") || bounds.max);
    commit(min, max);
  };

  if (bounds.max <= bounds.min) return null;

  const isActive = (preset: PriceRange) => value !== null && value.min === preset.min && value.max === preset.max;

  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Price</h3>
        {value && (
          <button type="button" onClick={() => onChange(null)} className="text-xs font-medium text-primary hover:underline">
            Reset
          </button>
        )}
      </div>

      <Slider
        min={bounds.min}
        max={bounds.max}
        step={step}
        minStepsBetweenThumbs={1}
        value={draft}
        onValueChange={(next) => {
          const pair: [number, number] = [next[0] ?? bounds.min, next[1] ?? bounds.max];
          setDraft(pair);
          setInputs([String(pair[0]), String(pair[1])]);
        }}
        onValueCommit={(next) => commit(next[0] ?? bounds.min, next[1] ?? bounds.max)}
        thumbLabels={["Minimum price", "Maximum price"]}
      />

      <p className="text-sm font-medium tabular-nums" aria-live="polite">
        {formatWhole(draft[0], symbol)} – {formatWhole(draft[1], symbol)}
      </p>

      <div className="flex items-center gap-2">
        {(["Min", "Max"] as const).map((label, index) => (
          <label key={label} className="relative min-w-0 flex-1">
            <span className="sr-only">{label === "Min" ? "Minimum price" : "Maximum price"}</span>
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground" aria-hidden="true">
              {symbol}
            </span>
            <input
              inputMode="numeric"
              value={inputs[index]}
              placeholder={label}
              onChange={(event) => {
                const next: [string, string] = [...inputs];
                next[index] = event.target.value.replace(/[^0-9]/g, "");
                setInputs(next);
              }}
              onBlur={commitInputs}
              onKeyDown={(event) => event.key === "Enter" && commitInputs()}
              style={{ paddingLeft: `calc(${symbol.length}ch + 1.1rem)` }}
              className="h-9 w-full rounded-lg border border-input bg-background pr-2 text-sm tabular-nums outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/25"
            />
          </label>
        ))}
      </div>

      {presets.length > 1 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick price ranges">
          {presets.map((preset, i) => {
            const label =
              i === 0
                ? `Under ${formatWhole(preset.max, symbol)}`
                : i === presets.length - 1
                  ? `Over ${formatWhole(preset.min, symbol)}`
                  : `${formatWhole(preset.min, symbol)} – ${formatWhole(preset.max, symbol)}`;
            const active = isActive(preset);
            return (
              <button
                key={`${preset.min}-${preset.max}`}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(active ? null : preset)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  active ? "border-transparent bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
