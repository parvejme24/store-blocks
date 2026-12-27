"use client";

import { ArrowRight, Check, PackageCheck, Star } from "lucide-react";
import { motion } from "motion/react";
import type { TemplateProduct } from "@/templates/types";
import { SafeImage } from "../SafeImage";
import { HeroMedia } from "./HeroMedia";
import type { ProductLandingCopy } from "./ProductLanding";
import { editable, editableImage, editableSection } from "@/lib/live-edit";

const EASE = [0.22, 1, 0.36, 1] as const;

const LABELS = {
  en: { details: "See details", inStock: "In stock", rating: "rating", save: "Save" },
  bn: { details: "বিস্তারিত দেখুন", inStock: "স্টকে আছে", rating: "রেটিং", save: "সাশ্রয়" }
} as const;

/** "split": text left, image right. "reversed": image left. "centered": heading above a wide image. "immersive": text over a full image. */
export type HeroVariant = "split" | "reversed" | "centered" | "immersive";

/**
 * Staggered rise for hero content. Opacity never starts at 0, so text paints before
 * hydration. Transforms are skipped under reduced motion (MotionProvider).
 */
function Rise({ index, className, children }: { index: number; className?: string; children: React.ReactNode }) {
  return (
    <motion.div initial={{ y: 14 }} animate={{ y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.08 * index }} className={className}>
      {children}
    </motion.div>
  );
}

function heroFacts(products: TemplateProduct[], copy: ProductLandingCopy) {
  const bn = copy.locale === "bn";
  const lead = products[0];
  const format = (minor: number) => new Intl.NumberFormat(bn ? "bn-BD" : "en-US", { style: "currency", currency: lead?.currency ?? "BDT", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).format(minor / 100);
  const total = products.reduce((sum, product) => sum + product.priceMinor, 0);
  const compare = products.every((product) => product.compareAtPriceMinor) ? products.reduce((sum, product) => sum + (product.compareAtPriceMinor ?? 0), 0) : 0;
  const ratings = products.flatMap((product) => typeof product.rating === "number" ? [product.rating] : []);
  return {
    bn, lead, format, total, compare,
    t: LABELS[copy.locale],
    savePercent: compare > total ? Math.round((1 - total / compare) * 100) : 0,
    rating: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : undefined,
    inStock: products.length > 0 && products.every((product) => product.stock === undefined || product.stock > 0),
    highlights: copy.features.slice(0, 3).map((feature) => feature.title),
    productName: products.length === 1 ? lead?.name : copy.offer.title
  };
}

type Facts = ReturnType<typeof heroFacts>;

function Eyebrow({ text, onImage }: { text: string; onImage?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium shadow-sm backdrop-blur ${onImage ? "border-white/25 bg-white/10 text-white/90" : "border-border/80 bg-background/70 text-muted-foreground"}`}>
      <span className="relative flex h-2 w-2"><span className={`absolute inline-flex h-full w-full animate-ping rounded-full motion-reduce:animate-none ${onImage ? "bg-white/60" : "bg-primary/60"}`} /><span className={`relative inline-flex h-2 w-2 rounded-full ${onImage ? "bg-white" : "bg-primary"}`} /></span>
      <span {...editable("page.eyebrow")}>{text}</span>
    </span>
  );
}

function Price({ facts, copy, products, onImage, center }: { facts: Facts; copy: ProductLandingCopy; products: TemplateProduct[]; onImage?: boolean; center?: boolean }) {
  if (!facts.lead) return null;
  const muted = onImage ? "text-white/70" : "text-muted-foreground";
  return (
    <div className={`flex flex-wrap items-end gap-x-3 gap-y-2 ${center ? "justify-center" : ""}`}>
      <span className="text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">{facts.format(facts.total)}</span>
      {facts.savePercent > 0 && <>
        <span className={`pb-1 text-base line-through tabular-nums ${muted}`}>{facts.format(facts.compare)}</span>
        <span className={`mb-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${onImage ? "bg-white text-foreground" : "bg-primary/10 text-primary"}`}>{facts.t.save} {facts.savePercent}%</span>
      </>}
      {products.length === 1 && copy.offer.unitPrice && <span className={`pb-1 text-sm ${muted}`}>{copy.offer.unitPrice}</span>}
    </div>
  );
}

function Actions({ facts, copy, onImage, center }: { facts: Facts; copy: ProductLandingCopy; onImage?: boolean; center?: boolean }) {
  return (
    <div className={`flex flex-col gap-3 sm:flex-row sm:items-center ${center ? "sm:justify-center" : ""}`}>
      <a href="#order" className="group btn-brand rounded-full px-7 py-3.5 text-base shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30">
        <span {...editable("page.cta")}>{copy.cta}</span><ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </a>
      <a href="#details" className={onImage
        ? "inline-flex items-center justify-center rounded-full border border-white/30 bg-white/10 px-7 py-3.5 text-base font-semibold text-white backdrop-blur transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        : "btn-ghost rounded-full bg-background/70 px-7 py-3.5 text-base backdrop-blur"}>{facts.t.details}</a>
    </div>
  );
}

function Highlights({ items, onImage, center }: { items: string[]; onImage?: boolean; center?: boolean }) {
  if (!items.length) return null;
  return (
    <ul className={`flex flex-wrap gap-x-6 gap-y-3 border-t pt-6 text-sm ${onImage ? "border-white/20 text-white/90" : "border-border/70 text-foreground/80"} ${center ? "justify-center" : ""}`}>
      {items.map((item, index) => <li key={index} className="flex items-center gap-2">
        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${onImage ? "bg-white text-foreground" : "bg-primary text-primary-foreground"}`}><Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" /></span><span {...editable(`page.features.${index}.title`)}>{item}</span>
      </li>)}
    </ul>
  );
}

function FloatingProduct({ facts, className }: { facts: Facts; className: string }) {
  if (!facts.lead) return null;
  return (
    <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }} className={`absolute max-w-[15rem] rounded-2xl border border-border/70 bg-card/90 p-4 text-foreground shadow-xl backdrop-blur-md ${className}`}>
      <p className="line-clamp-2 text-sm font-semibold leading-snug">{facts.productName}</p>
      <div className="mt-2 flex items-center justify-between gap-4">
        <span className="text-base font-semibold text-primary tabular-nums">{facts.format(facts.total)}</span>
        {facts.inStock && <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground"><PackageCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />{facts.t.inStock}</span>}
      </div>
    </motion.div>
  );
}

function RatingChip({ facts, className }: { facts: Facts; className: string }) {
  if (facts.rating === undefined) return null;
  return (
    <motion.div animate={{ y: [0, 6, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: 0.6 }} className={`absolute inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/90 px-3.5 py-2 text-sm font-semibold text-foreground shadow-lg backdrop-blur-md ${className}`}>
      <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
      <span className="tabular-nums">{facts.rating.toFixed(1)}</span><span className="text-xs font-normal text-muted-foreground">{facts.t.rating}</span>
    </motion.div>
  );
}

function Credit({ copy, className = "" }: { copy: ProductLandingCopy; className?: string }) {
  if (!copy.imageCredit?.href || !copy.imageCredit.name) return null;
  return <figcaption className={`text-[10px] ${className}`}><a href={copy.imageCredit.href} target="_blank" rel="noopener noreferrer" className="hover:underline">{copy.imageCredit.name} / Unsplash</a></figcaption>;
}

const headingClass = (bn: boolean) => `text-balance text-4xl tracking-tight sm:text-5xl lg:text-[3.75rem] ${bn ? "font-semibold leading-snug" : "font-serif leading-[1.05]"}`;

/** Text over a full-width product photo, darkened for contrast. */
function ImmersiveHero({ products, copy }: { products: TemplateProduct[]; copy: ProductLandingCopy }) {
  const facts = heroFacts(products, copy);
  return (
    <section {...editableSection("hero", "Hero")} className="relative isolate flex min-h-[34rem] items-end overflow-hidden rounded-[2rem] bg-foreground text-white sm:min-h-[40rem] lg:items-center">
      <motion.div initial={{ scale: 1.06 }} animate={{ scale: 1 }} transition={{ duration: 1.4, ease: EASE }} {...editableImage("page.image", "page.imageAlt", "page.video")} className="absolute inset-0 -z-10">
        <HeroMedia image={copy.image} alt={copy.imageAlt} video={copy.video} locale={copy.locale} eager control="top-right" />
      </motion.div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/45 to-black/10 lg:bg-gradient-to-r lg:from-black/80 lg:via-black/45 lg:to-transparent" />
      <div className="pointer-events-none grid w-full gap-10 px-5 py-12 sm:px-10 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:px-14">
        <div className="pointer-events-auto max-w-xl space-y-7">
          <Rise index={0}><Eyebrow text={copy.eyebrow} onImage /></Rise>
          <Rise index={1}><h1 {...editable("page.title")} className={`${headingClass(facts.bn)} text-white`}>{copy.title}</h1></Rise>
          <Rise index={2}><p {...editable("page.intro", { multiline: true })} className="max-w-lg text-pretty text-base leading-relaxed text-white/80 sm:text-lg">{copy.intro}</p></Rise>
          <Rise index={3}><Price facts={facts} copy={copy} products={products} onImage /></Rise>
          <Rise index={4}><Actions facts={facts} copy={copy} onImage /></Rise>
          <Rise index={5}><Highlights items={facts.highlights} onImage /></Rise>
        </div>
        <div className="relative hidden lg:block">
          <RatingChip facts={facts} className="right-0 top-0" />
          <FloatingProduct facts={facts} className="bottom-0 right-0" />
        </div>
      </div>
      <Credit copy={copy} className="absolute bottom-3 right-4 text-white/60" />
    </section>
  );
}

export function LandingHero({ products, copy, variant }: { products: TemplateProduct[]; copy: ProductLandingCopy; variant: HeroVariant }) {
  const facts = heroFacts(products, copy);
  if (variant === "immersive") return <ImmersiveHero products={products} copy={copy} />;
  const centered = variant === "centered";
  const reversed = variant === "reversed";

  return (
    <section {...editableSection("hero", "Hero")} className="relative isolate overflow-hidden rounded-[2rem] border border-border/70 bg-gradient-to-br from-accent/70 via-background to-card px-5 py-12 sm:px-10 sm:py-16 lg:px-14 lg:py-20">
      {/* Decorative background: soft colour glows and a faint dot grid. */}
      <div aria-hidden="true" className={`pointer-events-none absolute -top-32 -z-10 h-[28rem] w-[28rem] rounded-full bg-primary/15 blur-3xl ${reversed ? "-left-24" : "-right-24"}`} />
      <div aria-hidden="true" className={`pointer-events-none absolute -bottom-40 -z-10 h-[26rem] w-[26rem] rounded-full bg-accent blur-3xl ${reversed ? "-right-24" : "-left-24"}`} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-[0.35] [background-image:radial-gradient(hsl(var(--border))_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />

      <div className={centered ? "space-y-12 sm:space-y-16" : `grid items-center gap-12 lg:gap-16 ${reversed ? "lg:grid-cols-[0.95fr_1.05fr]" : "lg:grid-cols-[1.05fr_0.95fr]"}`}>
        <div className={centered ? "mx-auto max-w-3xl text-center" : `max-w-xl ${reversed ? "lg:order-2 lg:ml-auto" : ""}`}>
          <Rise index={0}><Eyebrow text={copy.eyebrow} /></Rise>
          <Rise index={1}><h1 {...editable("page.title")} className={`mt-6 text-foreground ${headingClass(facts.bn)}`}>{copy.title}</h1></Rise>
          <Rise index={2}><p {...editable("page.intro", { multiline: true })} className={`mt-6 max-w-lg text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg ${centered ? "mx-auto" : ""}`}>{copy.intro}</p></Rise>
          <Rise index={3} className="mt-8"><Price facts={facts} copy={copy} products={products} center={centered} /></Rise>
          <Rise index={4} className="mt-8"><Actions facts={facts} copy={copy} center={centered} /></Rise>
          <Rise index={5} className="mt-9"><Highlights items={facts.highlights} center={centered} /></Rise>
        </div>

        <motion.figure initial={{ scale: 0.97 }} animate={{ scale: 1 }} transition={{ duration: 0.8, ease: EASE, delay: 0.15 }}
          className={`relative ${centered ? "mx-auto w-full max-w-5xl" : reversed ? "mx-auto w-full max-w-md lg:order-1 lg:ml-4 lg:mr-auto" : "mx-auto w-full max-w-md lg:ml-auto lg:mr-4"}`}>
          {/* Tilted plate behind the photo for depth. */}
          <div aria-hidden="true" className={`absolute inset-0 -z-10 rounded-[1.75rem] bg-primary/15 ${reversed ? "-translate-x-3 translate-y-3 -rotate-2 sm:-translate-x-5 sm:translate-y-5 sm:-rotate-3" : centered ? "translate-y-3 rotate-1" : "translate-x-3 translate-y-3 rotate-2 sm:translate-x-5 sm:translate-y-5 sm:rotate-3"}`} />
          <div {...editableImage("page.image", "page.imageAlt", "page.video")} className={`relative overflow-hidden rounded-[1.75rem] bg-muted shadow-2xl shadow-foreground/10 ring-1 ring-foreground/5 ${centered ? "aspect-[16/9] sm:aspect-[21/9]" : "aspect-[4/5]"}`}>
            <HeroMedia image={copy.image} alt={copy.imageAlt} video={copy.video} locale={copy.locale} eager />
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-foreground/25 to-transparent" />
          </div>
          <FloatingProduct facts={facts} className={reversed ? "-bottom-5 right-3 sm:-right-8 sm:bottom-8" : "-bottom-5 left-3 sm:-left-8 sm:bottom-8"} />
          <RatingChip facts={facts} className={reversed ? "-top-4 left-3 sm:-left-5 sm:top-8" : "-top-4 right-3 sm:-right-5 sm:top-8"} />
          <Credit copy={copy} className="mt-8 text-right text-muted-foreground sm:mt-3" />
        </motion.figure>
      </div>
    </section>
  );
}
