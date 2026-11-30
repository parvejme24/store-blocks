"use client";

import { Check, ImageOff, X } from "lucide-react";
import { SafeImage } from "@/components/store/SafeImage";
import type { LandingContent, LandingLayout } from "@/lib/landing-content.schema";
import { templateStyle } from "@/templates/tokens";
import { LANDING_LAYOUT_INFO } from "@/lib/landing-layouts";

type Tokens = LandingContent["site"]["tokens"];
const INPUT = "w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/* ---------- Colour helpers ---------- */

function parseHsl(value: string): [number, number, number] {
  const [h = 0, s = 0, l = 0] = value.split(" ").map(parseFloat);
  return [h, s, l];
}
export function colourHex(value: string) {
  const [h, percentage, lightness] = parseHsl(value);
  const light = lightness / 100; const a = percentage / 100 * Math.min(light, 1 - light);
  return "#" + [0, 8, 4].map((n) => { const k = (n + h / 30) % 12; return Math.round(255 * (light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }).join("");
}
export function colourHsl(hex: string) {
  const [r, g, b] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255) as [number, number, number];
  const high = Math.max(r, g, b), low = Math.min(r, g, b), delta = high - low, light = (high + low) / 2;
  const hue = delta === 0 ? 0 : ((high === r ? (g - b) / delta + (g < b ? 6 : 0) : high === g ? (b - r) / delta + 2 : (r - g) / delta + 4) * 60);
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * light - 1));
  return `${Math.round(hue)} ${Math.round(saturation * 100)}% ${Math.round(light * 100)}%`;
}

/**
 * Builds a full, readable palette from one brand colour. The primary is darkened when
 * needed so white button text keeps enough contrast; surfaces are soft tints of the same hue.
 */
export function paletteFromBrand(hsl: string): Tokens {
  const [h, s, l] = parseHsl(hsl);
  const tint = (sat: number, light: number) => `${Math.round(h)} ${Math.round(Math.min(s, sat))}% ${light}%`;
  return {
    background: tint(35, 97), foreground: tint(25, 14), card: tint(40, 99),
    primary: `${Math.round(h)} ${Math.round(s)}% ${Math.round(Math.min(Math.max(l, 18), 42))}%`, "primary-foreground": "0 0% 100%",
    muted: tint(25, 93), "muted-foreground": tint(12, 38), accent: tint(60, 90), border: tint(20, 85)
  };
}

const PRESETS: { name: string; brand: string }[] = [
  { name: "Honey", brand: "35 68% 32%" },
  { name: "Forest", brand: "152 45% 26%" },
  { name: "Ocean", brand: "211 70% 38%" },
  { name: "Rose", brand: "340 55% 42%" },
  { name: "Terracotta", brand: "14 60% 40%" },
  { name: "Plum", brand: "280 40% 36%" },
  { name: "Teal", brand: "178 60% 26%" },
  { name: "Charcoal", brand: "220 15% 18%" }
];

const TOKEN_LABELS: Record<keyof Tokens, string> = {
  background: "Page background", foreground: "Main text", card: "Cards", primary: "Brand / buttons", "primary-foreground": "Button text",
  muted: "Soft panels", "muted-foreground": "Secondary text", accent: "Highlights", border: "Borders"
};

export function BrandColours({ tokens, onChange }: { tokens: Tokens; onChange: (tokens: Tokens) => void }) {
  const active = PRESETS.find((preset) => paletteFromBrand(preset.brand).primary === tokens.primary && paletteFromBrand(preset.brand).background === tokens.background);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
      <div className="space-y-6">
        <div>
          <p className="text-sm font-medium">Ready-made palettes</p>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PRESETS.map((preset) => {
              const palette = paletteFromBrand(preset.brand);
              const selected = active?.name === preset.name;
              return <button key={preset.name} type="button" aria-pressed={selected} onClick={() => onChange(palette)}
                className={`group relative rounded-xl border p-3 text-left text-sm transition-colors ${selected ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/40"}`}>
                <span className="flex h-8 overflow-hidden rounded-lg ring-1 ring-black/5">
                  {[palette.primary, palette.accent, palette.background, palette.foreground].map((value) => <span key={value} className="flex-1" style={{ background: `hsl(${value})` }} />)}
                </span>
                <span className="mt-2 block font-medium">{preset.name}</span>
                {selected && <Check className="absolute right-2 top-2 h-4 w-4 rounded-full bg-primary p-0.5 text-primary-foreground" aria-hidden="true" />}
              </button>;
            })}
          </div>
        </div>

        <label className="flex flex-wrap items-center gap-4 rounded-xl border border-border p-4">
          <input type="color" value={colourHex(tokens.primary)} onChange={(event) => onChange(paletteFromBrand(colourHsl(event.target.value)))} className="h-12 w-12 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">Your brand colour</span>
            <span className="block text-xs text-muted-foreground">Pick one colour and every other shade is generated to match. Very light colours are darkened so button text stays readable.</span>
          </span>
        </label>

        <details className="rounded-xl border border-border p-4">
          <summary className="cursor-pointer text-sm font-medium">Fine-tune each colour</summary>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {(Object.keys(TOKEN_LABELS) as (keyof Tokens)[]).map((key) => <label key={key} className="flex items-center gap-3 rounded-lg border border-border p-2.5 text-xs font-medium">
              <input type="color" value={colourHex(tokens[key])} onChange={(event) => onChange({ ...tokens, [key]: colourHsl(event.target.value) })} className="h-9 w-9 cursor-pointer border-0 bg-transparent p-0" />
              {TOKEN_LABELS[key]}
            </label>)}
          </div>
        </details>
      </div>

      {/* Live preview drawn with the chosen tokens. */}
      <div aria-label="Colour preview" style={templateStyle({ tokens })} className="h-fit overflow-hidden rounded-2xl border border-border bg-background text-foreground shadow-sm">
        <div className="bg-gradient-to-br from-accent/80 via-background to-card p-5">
          <span className="inline-block rounded-full border border-border bg-background/70 px-2.5 py-1 text-[10px] text-muted-foreground">Preview</span>
          <p className="mt-3 font-serif text-2xl leading-tight">Your product, beautifully presented.</p>
          <p className="mt-2 text-xs text-muted-foreground">Secondary text looks like this.</p>
          <div className="mt-4 flex gap-2">
            <span className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Order now</span>
            <span className="rounded-full border border-border bg-background px-4 py-2 text-xs font-semibold">Details</span>
          </div>
        </div>
        <div className="space-y-2 border-t border-border bg-card p-4 text-xs">
          <div className="flex items-center gap-2"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-primary"><Check className="h-3 w-3" /></span>Highlight item</div>
          <div className="rounded-lg bg-muted p-2 text-muted-foreground">Soft panel</div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Layout picker ---------- */

const LAYOUTS: { id: LandingLayout; preview: React.ReactNode }[] = [
  { id: "classic",
    preview: <><div className="flex gap-1.5"><div className="flex-1 space-y-1 pt-1"><Bar w="80%" /><Bar w="60%" /><Btn /></div><Img className="h-9 w-8" /></div><div className="mt-2 flex gap-1.5"><div className="flex-1 space-y-1"><Bar w="70%" /><Bar w="90%" /><Bar w="50%" /></div><Box className="h-8 flex-1" /></div></> },
  { id: "spotlight",
    preview: <><div className="flex flex-col items-center space-y-1"><Bar w="70%" /><Bar w="45%" /><Btn /></div><Img className="mt-1.5 h-5 w-full" /><div className="mt-1.5 grid grid-cols-3 gap-1"><Box className="h-4" /><Box className="h-4" /><Box className="h-4" /></div></> },
  { id: "immersive",
    preview: <><div className="relative h-11 overflow-hidden rounded bg-foreground/70 p-1.5"><div className="space-y-1"><div className="h-1.5 w-3/5 rounded bg-white/80" /><div className="h-1.5 w-2/5 rounded bg-white/60" /><div className="mt-1 h-2 w-6 rounded-full bg-primary" /></div></div><div className="mt-1.5 h-4 rounded bg-primary" /><Box className="mx-auto mt-1.5 h-3 w-2/3" /></> },
  { id: "showcase",
    preview: <><div className="flex gap-1.5"><Img className="h-9 w-8" /><div className="flex-1 space-y-1 pt-1"><Bar w="80%" /><Bar w="60%" /><Btn /></div></div><div className="mt-2 flex flex-col items-center space-y-1"><Bar w="60%" /><Bar w="80%" /></div><div className="mt-1.5 h-4 rounded bg-accent" /></> }
];

function Bar({ w }: { w: string }) { return <div className="h-1.5 rounded bg-foreground/25" style={{ width: w }} />; }
function Btn() { return <div className="mt-1 h-2 w-7 rounded-full bg-primary" />; }
function Img({ className }: { className: string }) { return <div className={`rounded bg-primary/25 ${className}`} />; }
function Box({ className }: { className: string }) { return <div className={`rounded border border-foreground/15 bg-background ${className}`} />; }

export function LayoutPicker({ value, onChange }: { value: LandingLayout; onChange: (layout: LandingLayout) => void }) {
  return (
    <div role="radiogroup" aria-label="Page layout" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {LAYOUTS.map((layout) => {
        const selected = layout.id === value;
        return <button key={layout.id} type="button" role="radio" aria-checked={selected} onClick={() => onChange(layout.id)}
          className={`relative rounded-2xl border p-3 text-left transition-colors ${selected ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/40"}`}>
          <div aria-hidden="true" className="rounded-xl bg-muted/60 p-3">{layout.preview}</div>
          <p className="mt-3 text-sm font-semibold">{LANDING_LAYOUT_INFO[layout.id].name}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{LANDING_LAYOUT_INFO[layout.id].description}</p>
          {selected && <Check className="absolute right-3 top-3 h-5 w-5 rounded-full bg-primary p-1 text-primary-foreground" aria-hidden="true" />}
        </button>;
      })}
    </div>
  );
}

/* ---------- Image field ---------- */

/** Image URL with a live preview. Paste an HTTP(S) link or a path under /public. */
export function ImageField({ label, value, alt, onChange, onAltChange, aspect = "aspect-video", optional = false }: {
  label: string; value: string; alt?: string; onChange: (value: string) => void; onAltChange?: (value: string) => void; aspect?: string; optional?: boolean;
}) {
  return (
    <div className="grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-[12rem_1fr]">
      <div className={`relative overflow-hidden rounded-lg bg-muted ${aspect}`}>
        {value ? <SafeImage src={value} alt={alt || label} className="h-full w-full" /> : <span className="flex h-full w-full flex-col items-center justify-center gap-1 text-xs text-muted-foreground"><ImageOff className="h-5 w-5" aria-hidden="true" />No image</span>}
      </div>
      <div className="space-y-3">
        <label className="block space-y-2">
          <span className="text-xs font-medium text-muted-foreground">{label}{optional ? " (optional)" : ""}</span>
          <span className="flex gap-2">
            <input value={value} placeholder="https://… or /images/…" onChange={(event) => onChange(event.target.value)} className={INPUT} />
            {optional && value && <button type="button" aria-label={`Clear ${label}`} onClick={() => onChange("")} className="rounded-lg border border-border px-3 hover:bg-accent"><X className="h-4 w-4" /></button>}
          </span>
        </label>
        {onAltChange && <label className="block space-y-2">
          <span className="text-xs font-medium text-muted-foreground">Image description (for screen readers and SEO)</span>
          <input value={alt ?? ""} onChange={(event) => onAltChange(event.target.value)} className={INPUT} />
        </label>}
      </div>
    </div>
  );
}
