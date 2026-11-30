import Link from "next/link";
import { ArrowRight, Headphones, Quote, RotateCcw, ShieldCheck, Star, Truck, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { ProductCard } from "@/components/store/ProductCard";
import { SafeImage } from "@/components/store/SafeImage";
import type { DemoBanner, HomeStyle, TemplateProduct, ThemeDemo } from "@/templates/types";
import { DealCountdown } from "./DealCountdown";

const RADIUS: Record<HomeStyle["corners"], string> = {
  rounded: "rounded-2xl",
  soft: "rounded-lg",
  square: "rounded-none"
};

const SERVICES = [
  { icon: Truck, title: "Fast delivery", body: "Free over the minimum order" },
  { icon: RotateCcw, title: "Easy returns", body: "7-day hassle-free returns" },
  { icon: ShieldCheck, title: "Secure payment", body: "bKash, Nagad, Rocket or COD" },
  { icon: Headphones, title: "Friendly support", body: "Real people, 7 days a week" }
];

type Props = {
  demo: ThemeDemo;
  products: TemplateProduct[];
  shopHref: string;
  look: HomeStyle;
};

/**
 * The storefront home page shared by every theme: hero, service strip, categories,
 * flash deals, promo banners, trending products, brands and reviews.
 * Content comes from the theme's demo.json; `look` sets fonts, corners and layout.
 */
export function PremiumHome({ demo, products, shopHref, look }: Props) {
  const bn = demo.locale === "bn";
  const text = (english: string, bangla: string) => bn ? bangla : english;
  const services = bn ? [
    { icon: Truck, title: "দ্রুত ডেলিভারি", body: "যত্নে পৌঁছে যাবে আপনার ঘরে" },
    { icon: RotateCcw, title: "সহজ সমাধান", body: "অর্ডারের সমস্যায় পাশে আছি" },
    { icon: ShieldCheck, title: "নিরাপদ পেমেন্ট", body: "অনলাইন অথবা ক্যাশ অন ডেলিভারি" },
    { icon: Headphones, title: "সহায়তা", body: "যেকোনো প্রশ্নে যোগাযোগ করুন" }
  ] : SERVICES;
  const radius = RADIUS[look.corners];
  const heading = bn ? "font-bold !leading-snug" : look.font === "serif" ? "font-serif font-medium" : "font-bold";
  const deals = products.slice(0, 4);
  const trending = products.slice(0, 8);

  return (
    <div className="space-y-16 pb-16 sm:space-y-20">
      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {look.hero === "split" ? (
          <div className="grid gap-4 lg:grid-cols-3">
            <HeroBanner banner={demo.hero} browseLabel={bn ? "\u09ac\u09bf\u09ad\u09be\u0997 \u09a6\u09c7\u0996\u09c1\u09a8" : "Browse categories"} shopHref={shopHref} radius={radius} heading={heading} className="lg:col-span-2" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              {demo.sidePromos.slice(0, 2).map((promo) => (
                <PromoTile key={promo.title} banner={promo} shopHref={shopHref} radius={radius} heading={heading} />
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <HeroBanner banner={demo.hero} browseLabel={bn ? "\u09ac\u09bf\u09ad\u09be\u0997 \u09a6\u09c7\u0996\u09c1\u09a8" : "Browse categories"} shopHref={shopHref} radius={radius} heading={heading} tall />
            <div className="grid gap-4 sm:grid-cols-2">
              {demo.sidePromos.slice(0, 2).map((promo) => (
                <PromoTile key={promo.title} banner={promo} shopHref={shopHref} radius={radius} heading={heading} />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Service strip */}
      <section aria-label="Why shop with us" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <ul className={cn("grid grid-cols-2 gap-px overflow-hidden border border-border bg-border lg:grid-cols-4", radius)}>
          {services.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex items-center gap-3 bg-card px-4 py-5 sm:px-6">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold">{title}</span>
                <span className="block text-xs text-muted-foreground">{body}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Categories */}
      <section id="categories" className="mx-auto max-w-7xl scroll-mt-32 px-4 sm:px-6 lg:px-8">
        <SectionHeader title={text("Shop by category", "বিভাগ অনুযায়ী কেনাকাটা")} linkLabel={text("View all", "সব দেখুন")} href={shopHref} heading={heading} />
        {look.categories === "circles" ? (
          <ul className="grid grid-cols-3 gap-6 sm:grid-cols-6">
            {demo.categories.map((category) => (
              <li key={category.title}>
                <Link href={`${shopHref}?category=${encodeURIComponent(category.title)}`} className="group flex flex-col items-center gap-3 text-center">
                  <span className="block aspect-square w-full overflow-hidden rounded-full border border-border bg-muted ring-offset-2 ring-offset-background transition group-hover:ring-2 group-hover:ring-primary/40">
                    <SafeImage src={category.image} alt="" className="h-full w-full transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none" />
                  </span>
                  <span className="text-sm font-medium">{category.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {demo.categories.map((category) => (
              <li key={category.title}>
                <Link
                  href={`${shopHref}?category=${encodeURIComponent(category.title)}`}
                  className={cn("group relative block aspect-[4/5] overflow-hidden border border-border bg-muted", radius)}
                >
                  <SafeImage src={category.image} alt="" className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent p-3 pt-10">
                    <span className="block text-sm font-semibold text-white">{category.title}</span>
                    {category.subtitle && <span className="block text-xs text-white/80">{category.subtitle}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Flash deals */}
      {deals.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className={cn("border border-border bg-accent/50 p-4 sm:p-6", radius)}>
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-bold uppercase tracking-wide text-primary-foreground">
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  {text("Flash deals", "বিশেষ সংগ্রহ")}
                </span>
                <h2 className={cn("text-xl sm:text-2xl", heading)}>{text("Today only", "আজকের পছন্দ")}</h2>
              </div>
              <div className="flex items-center gap-4">
                <DealCountdown locale={demo.locale} />
                <Link href={shopHref} className="hidden text-sm font-medium text-primary hover:underline sm:inline">
                  {text("See all", "সব দেখুন")}
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {deals.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Promo banners */}
      {demo.promos.length > 0 && (
        <section className="mx-auto grid max-w-7xl gap-4 px-4 sm:px-6 md:grid-cols-2 lg:px-8">
          {demo.promos.slice(0, 2).map((promo) => (
            <PromoTile key={promo.title} banner={promo} shopHref={shopHref} radius={radius} heading={heading} wide />
          ))}
        </section>
      )}

      {/* Trending */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader title={text("Trending now", "জনপ্রিয় পণ্য")} eyebrow={text("Best sellers this week", "এই সপ্তাহের পছন্দ")} linkLabel={text("View all", "সব দেখুন")} href={shopHref} heading={heading} />
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {trending.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Brands */}
      {demo.brands.length > 0 && (
        <section aria-label="Popular brands" className="border-y border-border bg-card/60">
          <ul className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-10 gap-y-4 px-4 py-8 sm:justify-between sm:px-6 lg:px-8">
            {demo.brands.map((brand) => (
              <li key={brand} className={cn("text-lg tracking-tight text-muted-foreground/80 transition-colors hover:text-foreground", heading)}>
                {brand}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Reviews */}
      {demo.testimonials.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader title={text("Loved by our customers", "ক্রেতাদের অভিজ্ঞতা")} heading={heading} />
          <ul className="grid gap-4 md:grid-cols-3">
            {demo.testimonials.map((review) => (
              <li key={review.name} className={cn("flex flex-col gap-4 border border-border bg-card p-6", radius)}>
                <div className="flex items-center justify-between">
                  <span className="flex gap-0.5" aria-label="5 out of 5 stars">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                    ))}
                  </span>
                  <Quote className="h-5 w-5 text-primary/30" aria-hidden="true" />
                </div>
                <blockquote className="text-sm leading-relaxed text-foreground/85">{review.quote}</blockquote>
                <p className="mt-auto text-sm">
                  <span className="font-semibold">{review.name}</span>
                  <span className="text-muted-foreground"> · {review.location}</span>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function SectionHeader({ title, eyebrow, href, heading, linkLabel = "View all" }: { title: string; eyebrow?: string; href?: string; heading: string; linkLabel?: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4 sm:mb-8">
      <div>
        {eyebrow && <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-primary">{eyebrow}</p>}
        <h2 className={cn("text-2xl tracking-tight sm:text-3xl", heading)}>{title}</h2>
      </div>
      {href && (
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
          {linkLabel}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

function HeroBanner({
  banner,
  shopHref,
  radius,
  heading,
  className,
  tall = false,
  browseLabel = "Browse categories"
}: {
  banner: DemoBanner;
  shopHref: string;
  radius: string;
  heading: string;
  className?: string;
  tall?: boolean;
  browseLabel?: string;
}) {
  return (
    <div className={cn("relative isolate overflow-hidden border border-border bg-muted", radius, tall ? "min-h-[440px] sm:min-h-[520px]" : "min-h-[420px] sm:min-h-[480px]", className)}>
      <SafeImage src={banner.image} alt="" eager className="absolute inset-0 -z-10 h-full w-full" />
      {/* Light wash keeps text readable on any photo without darkening the page. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-background/95 via-background/75 to-background/0" />
      <div className="flex h-full max-w-xl flex-col justify-center gap-5 p-6 sm:p-10 lg:p-12">
        {banner.eyebrow && (
          <span className="w-fit rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
            {banner.eyebrow}
          </span>
        )}
        <h1 className={cn("text-4xl leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl", heading)}>{banner.title}</h1>
        {banner.subtitle && <p className="max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">{banner.subtitle}</p>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            href={shopHref}
            className={cn("inline-flex items-center justify-center gap-2 bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90", radius === "rounded-none" ? "" : "rounded-lg")}
          >
            {banner.cta ?? "Shop now"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <a
            href="#categories"
            className={cn("inline-flex items-center justify-center border border-foreground/15 bg-background/70 px-6 py-3 text-sm font-semibold backdrop-blur transition-colors hover:bg-background", radius === "rounded-none" ? "" : "rounded-lg")}
          >
            {browseLabel}
          </a>
        </div>
      </div>
    </div>
  );
}

function PromoTile({
  banner,
  shopHref,
  radius,
  heading,
  wide = false
}: {
  banner: DemoBanner;
  shopHref: string;
  radius: string;
  heading: string;
  wide?: boolean;
}) {
  return (
    <Link
      href={shopHref}
      className={cn("group relative isolate flex overflow-hidden border border-border bg-muted", radius, wide ? "min-h-[220px] sm:min-h-[260px]" : "min-h-[200px]")}
    >
      <SafeImage src={banner.image} alt="" className="absolute inset-0 -z-10 h-full w-full transition-transform duration-700 group-hover:scale-105 motion-reduce:transform-none" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-background/90 via-background/60 to-transparent" />
      <div className="flex max-w-[70%] flex-col justify-center gap-2 p-6">
        {banner.eyebrow && <span className="text-xs font-semibold uppercase tracking-wider text-primary">{banner.eyebrow}</span>}
        <h3 className={cn("text-xl leading-snug sm:text-2xl", heading)}>{banner.title}</h3>
        {banner.subtitle && <p className="text-sm text-muted-foreground">{banner.subtitle}</p>}
        <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-foreground">
          {banner.cta ?? "Shop now"}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 motion-reduce:transform-none" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
