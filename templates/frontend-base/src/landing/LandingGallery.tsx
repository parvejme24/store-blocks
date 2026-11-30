"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Languages, LayoutTemplate } from "lucide-react";
import { SafeImage } from "@/components/store/SafeImage";
import type { LandingLayout } from "@/lib/landing-content.schema";
import { LANDING_LAYOUT_INFO } from "@/lib/landing-layouts";

/** Plain data only, so the server page can pass it to this client component. */
export type LandingCardData = {
  id: string;
  name: string;
  tagline: string;
  category: string;
  cliLayout: string;
  thumbnail?: string;
  image: string;
  logo?: string;
  layout: LandingLayout;
  bangla: boolean;
  colours: { primary: string; primaryForeground: string; accent: string; background: string };
};

const EASE = [0.22, 1, 0.36, 1] as const;
const FILTERS = ["all", ...(Object.keys(LANDING_LAYOUT_INFO) as LandingLayout[])] as const;
type Filter = (typeof FILTERS)[number];

/**
 * Product landing page gallery. Looks different from the full-store grid on purpose:
 * browser-window previews, the brand's logo and colours, and a filter by page layout.
 */
export function LandingGallery({ cards }: { cards: LandingCardData[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const visible = filter === "all" ? cards : cards.filter((card) => card.layout === filter);
  const count = (value: Filter) => value === "all" ? cards.length : cards.filter((card) => card.layout === value).length;

  return (
    <div className="mt-10">
      <div role="group" aria-label="Filter by page layout" className="flex flex-wrap justify-center gap-2">
        {FILTERS.map((value) => {
          const active = filter === value;
          return (
            <button key={value} type="button" aria-pressed={active} onClick={() => setFilter(value)}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? "border-violet-600 bg-violet-600 text-white dark:border-violet-400 dark:bg-violet-500" : "border-border bg-card/60 text-muted-foreground hover:border-violet-400/60 hover:text-foreground"}`}>
              {value === "all" ? "All layouts" : LANDING_LAYOUT_INFO[value].name}
              <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${active ? "bg-white/20" : "bg-muted"}`}>{count(value)}</span>
            </button>
          );
        })}
      </div>
      {filter !== "all" && <p className="mx-auto mt-4 max-w-xl text-center text-sm text-muted-foreground">{LANDING_LAYOUT_INFO[filter].description}</p>}

      <motion.ul layout className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <AnimatePresence mode="popLayout" initial={false}>
          {visible.map((card) => (
            <motion.li key={card.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.35, ease: EASE }}>
              <LandingCard card={card} />
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>
    </div>
  );
}

function LandingCard({ card }: { card: LandingCardData }) {
  const href = `/themes/${card.id}`;
  const brand = `hsl(${card.colours.primary})`;
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-violet-500/5 motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      {/* Browser-window preview tinted with the brand's own colours. */}
      <div className="p-3 pb-0" style={{ background: `linear-gradient(160deg, hsl(${card.colours.accent}) 0%, hsl(${card.colours.background}) 70%)` }}>
        <div className="overflow-hidden rounded-t-xl border border-b-0 border-black/10 bg-white shadow-lg dark:border-white/10">
          <div className="flex items-center gap-1.5 border-b border-black/5 bg-neutral-100 px-3 py-2 dark:bg-neutral-800">
            <span className="h-2 w-2 rounded-full bg-[#ff5f57]" /><span className="h-2 w-2 rounded-full bg-[#febc2e]" /><span className="h-2 w-2 rounded-full bg-[#28c840]" />
            <span className="ml-2 truncate rounded-md bg-white px-2 py-0.5 font-mono text-[10px] text-neutral-500 dark:bg-neutral-700 dark:text-neutral-300">{card.cliLayout}.shop</span>
          </div>
          <Link href={href} target="_blank" rel="noopener noreferrer" aria-label={`Preview ${card.name}, opens in a new tab`} className="relative block aspect-[4/3] overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
            <SafeImage src={card.thumbnail ?? card.image} alt="" className="h-full w-full transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100" />
            <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
              <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />{LANDING_LAYOUT_INFO[card.layout].name} layout
            </span>
            {card.bangla && <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-neutral-800"><Languages className="h-3.5 w-3.5" aria-hidden="true" />বাংলা</span>}
          </Link>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-center gap-3">
          {card.logo
            ? <SafeImage src={card.logo} alt="" className="h-11 w-11 shrink-0 rounded-xl object-contain" />
            : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-semibold" style={{ background: brand, color: `hsl(${card.colours.primaryForeground})` }}>{card.name.charAt(0)}</span>}
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold">{card.name}</h3>
            <p className="truncate text-xs text-muted-foreground">{card.category}</p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">{card.tagline}</p>

        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5" aria-label="Brand colours">
            {[card.colours.primary, card.colours.accent, card.colours.background].map((value) => <span key={value} className="h-4 w-4 rounded-full ring-1 ring-black/10 dark:ring-white/15" style={{ background: `hsl(${value})` }} />)}
          </span>
          <code className="truncate font-mono text-[11px] text-muted-foreground">--layout {card.cliLayout}</code>
        </div>

        <Link href={href} target="_blank" rel="noopener noreferrer" aria-label={`Preview ${card.name}, opens in a new tab`}
          className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition-[filter] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          style={{ background: brand, color: `hsl(${card.colours.primaryForeground})` }}>
          Preview page<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
