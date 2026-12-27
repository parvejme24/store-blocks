"use client";

import { useState } from "react";
import { Clock } from "lucide-react";

export interface WeightOption {
  label: string;
  priceMinor: number;
}

export function WeightPricingSelector({
  options,
  currency = "BDT",
  onSelect
}: {
  options: WeightOption[];
  currency?: string;
  onSelect?: (option: WeightOption) => void;
}) {
  const [selected, setSelected] = useState(0);
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option, index) => {
        const active = selected === index;
        return (
          <button
            key={option.label}
            type="button"
            onClick={() => {
              setSelected(index);
              onSelect?.(option);
            }}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:bg-accent"
            }`}
          >
            {option.label} · {currency} {(option.priceMinor / 100).toFixed(0)}
          </button>
        );
      })}
    </div>
  );
}

const DEFAULT_SLOTS = [
  "Morning (9 AM – 12 PM)",
  "Afternoon (12 PM – 4 PM)",
  "Evening (4 PM – 8 PM)"
];

export function DeliverySlotPicker({
  slots = DEFAULT_SLOTS,
  onChange
}: {
  slots?: string[];
  onChange?: (slot: string) => void;
}) {
  const [value, setValue] = useState(slots[0] ?? "");
  return (
    <label className="block space-y-1.5 text-xs font-medium text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> Preferred delivery slot
      </span>
      <select
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          onChange?.(e.target.value);
        }}
        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
      >
        {slots.map((slot) => (
          <option key={slot} value={slot}>
            {slot}
          </option>
        ))}
      </select>
    </label>
  );
}
