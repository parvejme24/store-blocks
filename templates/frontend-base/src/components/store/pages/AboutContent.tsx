import { Reveal } from "@/components/motion/Reveal";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Headphones, Tags, Truck, type LucideIcon } from "lucide-react";
import { ABOUT_CONTENT } from "@/config/about";
import { SafeImage } from "../SafeImage";

const VALUE_ICONS: Record<(typeof ABOUT_CONTENT.values)[number]["icon"], LucideIcon> = {
  quality: BadgeCheck,
  price: Tags,
  delivery: Truck,
  support: Headphones
};

/** About page body. Text comes from src/config/about.ts; pictures from the theme's demo.json. */
export function AboutContent({
  storeName,
  heroImage,
  storyImage,
  shopHref,
  contactHref
}: {
  storeName: string;
  heroImage?: string;
  storyImage?: string;
  shopHref: string;
  contactHref: string;
}) {
  const fill = (text: string) => text.replaceAll("{store}", storeName);
  const c = ABOUT_CONTENT;

  return (
    <div className="space-y-16 pb-16 sm:space-y-24">
      {/* Hero */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pt-10 sm:px-6 sm:pt-16 lg:grid-cols-2 lg:gap-16 lg:px-8">
        <Reveal immediate distance={12}><div className="space-y-5">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">{c.eyebrow}</p>
          <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">{c.title}</h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">{fill(c.intro)}</p>
          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <Link href={shopHref} className="btn-brand">
              Start shopping
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href={contactHref} className="btn-ghost">
              Contact us
            </Link>
          </div>
        </div></Reveal>
        <Reveal immediate distance={12}><div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-border bg-muted">
          <SafeImage src={heroImage} alt={`Inside ${storeName}`} eager className="h-full w-full" />
        </div></Reveal>
      </section>

      {/* Numbers */}
      <Reveal><section aria-label="Our numbers" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border lg:grid-cols-4">
          {c.stats.map((stat) => (
            <div key={stat.label} className="flex flex-col-reverse bg-card px-4 py-6 text-center sm:py-8">
              <dt className="mt-1 text-xs font-medium text-muted-foreground sm:text-sm">{stat.label}</dt>
              <dd className="text-2xl font-bold tracking-tight text-primary tabular-nums sm:text-3xl">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </section></Reveal>

      {/* Story */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
        <Reveal><div className="relative order-last aspect-[4/3] overflow-hidden rounded-3xl border border-border bg-muted lg:order-first">
          <SafeImage src={storyImage} alt="" className="h-full w-full" />
        </div></Reveal>
        <Reveal delay={0.1}><div className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Our story</h2>
          {c.story.map((paragraph) => (
            <p key={paragraph.slice(0, 24)} className="leading-relaxed text-muted-foreground">
              {fill(paragraph)}
            </p>
          ))}
        </div></Reveal>
      </section>

      {/* Values */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal><div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">What you can expect from us</h2>
          <p className="mt-3 text-muted-foreground">The promises behind every order.</p>
        </div></Reveal>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {c.values.map((value, index) => {
            const Icon = VALUE_ICONS[value.icon];
            return (
              <li key={value.title}>
                <Reveal delay={index * 0.08} className="rounded-2xl border border-border bg-card p-6 h-full transition-shadow hover:shadow-md hover:shadow-foreground/5">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-semibold">{value.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{value.body}</p>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Call to action */}
      <Reveal><section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-border bg-accent/60 px-6 py-10 sm:flex-row sm:items-center sm:px-10">
          <div>
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Have a question before you order?</h2>
            <p className="mt-2 text-muted-foreground">Our team is happy to help with sizes, delivery or anything else.</p>
          </div>
          <Link href={contactHref} className="btn-brand shrink-0">
            Get in touch
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section></Reveal>
    </div>
  );
}
