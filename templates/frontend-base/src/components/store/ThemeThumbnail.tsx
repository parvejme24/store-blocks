"use client";

import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { SafeImage } from "./SafeImage";
import type { DemoBanner, TokenName } from "@/templates/types";

type ThemeThumbnailProps = {
  name: string;
  category: string;
  tokens: Record<TokenName, string>;
  /** A custom cover image overrides the theme's hero photograph. */
  src?: string;
  hero?: DemoBanner;
};

/** Image-led store cover with readable labels at every card size. */
export function ThemeThumbnail({ name, category, tokens, src, hero }: ThemeThumbnailProps) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial="rest"
      whileHover={reduceMotion ? "rest" : "hover"}
      className="relative isolate aspect-[16/10] w-full overflow-hidden rounded-xl"
      style={{ background: `hsl(${tokens.muted})` }}
    >
      <motion.div variants={{ rest: { scale: 1 }, hover: { scale: 1.04 } }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-0 -z-20">
        <SafeImage src={src ?? hero?.image} alt={`${name} store collection`} className="h-full w-full" />
      </motion.div>
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/15 to-black/10" />
      <div className="flex h-full flex-col justify-between p-4 sm:p-5">
        <span className="w-fit rounded-full border border-white/30 bg-black/30 px-3 py-1 text-[10px] font-medium tracking-wide text-white backdrop-blur-sm">{category}</span>
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/75">Explore the collection</p>
            <p className="mt-1 text-xl font-semibold leading-tight tracking-tight text-white">{name}</p>
          </div>
          <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white backdrop-blur-sm"><ArrowUpRight className="h-4 w-4" /></span>
        </div>
      </div>
    </motion.div>
  );
}
