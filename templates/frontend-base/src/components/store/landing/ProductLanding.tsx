import { Check } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import type { LandingLayout } from "@/lib/landing-content.schema";
import { resolveLayout } from "@/lib/landing-layouts";
import type { TemplateProduct } from "@/templates/types";
import { SafeImage } from "../SafeImage";
import { FaqAccordion } from "../pages/FaqAccordion";
import { LandingHero } from "./LandingHero";
import { LandingReviews, type LandingReviewsCopy } from "./LandingReviews";
import { ProductOffer, type OfferCopy } from "./ProductOffer";
import { editable, editableImage, editableItem, editableSection } from "@/lib/live-edit";

const FEATURES = editableSection("features", "Highlights", { path: "page.features", noun: "highlight" });

export type ProductLandingCopy = {
  locale: "en" | "bn";
  /** Page structure. Falls back to heroLayout for content saved before layouts existed. */
  layout?: LandingLayout;
  heroLayout?: "editorial" | "centered";
  imageCredit?: { name: string; href: string };
  eyebrow: string; title: string; intro: string; image: string; imageAlt: string;
  /** Optional hero video (YouTube or a video file). The image is its poster and fallback. */
  video?: string;
  cta: string; storyEyebrow: string; storyTitle: string; story: string;
  storyImage?: string; storyImageAlt?: string;
  features: { title: string; body: string }[];
  faqTitle: string; faqs: { question: string; answer: string }[];
  offer: OfferCopy;
  reviews?: LandingReviewsCopy;
};

type Sections = { story: boolean; features: boolean; reviews: boolean; faqs: boolean };


/* ---------- Shared sections ---------- */

function StoryText({ copy, center = false }: { copy: ProductLandingCopy; center?: boolean }) {
  return (
    <div {...editableSection("story", "Story")} className={center ? "mx-auto max-w-3xl text-center" : ""}>
      <p {...editable("page.storyEyebrow")} className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{copy.storyEyebrow}</p>
      <h2 {...editable("page.storyTitle")} className={`mt-4 font-semibold leading-snug tracking-tight ${center ? "text-3xl sm:text-4xl" : "text-3xl"}`}>{copy.storyTitle}</h2>
      <p {...editable("page.story", { multiline: true })} className={`mt-5 leading-relaxed text-muted-foreground ${center ? "text-lg" : ""}`}>{copy.story}</p>
    </div>
  );
}

/** Story text beside the story image (or the hero image when none is set). */
function StorySplit({ copy, reverse = false }: { copy: ProductLandingCopy; reverse?: boolean }) {
  const image = copy.storyImage || copy.image;
  return (
    <section {...editableSection("story", "Story")} className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <Reveal className={reverse ? "lg:order-2" : ""}>
        <div {...editableImage("page.storyImage", "page.storyImageAlt")} className="aspect-[4/3] overflow-hidden rounded-[1.75rem] bg-muted shadow-xl shadow-foreground/5 ring-1 ring-foreground/5">
          <SafeImage src={image} alt={copy.storyImageAlt || copy.imageAlt} className="h-full w-full" />
        </div>
      </Reveal>
      <Reveal className={reverse ? "lg:order-1" : ""}><StoryText copy={copy} /></Reveal>
    </section>
  );
}

function FeatureChecklist({ features }: { features: ProductLandingCopy["features"] }) {
  return (
    <ul {...FEATURES} className="space-y-6">
      {features.map((feature, index) => <li key={index} {...editableItem("page.features", index, "Highlight")}><Reveal delay={index * 0.06} className="flex gap-4">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-primary"><Check className="h-4 w-4" aria-hidden="true" /></span>
        <div><h3 {...editable(`page.features.${index}.title`)} className="font-semibold">{feature.title}</h3><p {...editable(`page.features.${index}.body`, { multiline: true })} className="mt-1 text-sm leading-relaxed text-muted-foreground">{feature.body}</p></div>
      </Reveal></li>)}
    </ul>
  );
}

function FeatureCards({ features, numbered = false }: { features: ProductLandingCopy["features"]; numbered?: boolean }) {
  return (
    <ul {...FEATURES} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {features.map((feature, index) => <li key={index} {...editableItem("page.features", index, "Highlight")}><Reveal delay={index * 0.06} className="h-full rounded-3xl border border-border bg-card p-6 shadow-sm transition-shadow hover:shadow-md sm:p-7">
        {numbered
          ? <span className="font-serif text-4xl text-primary/70 tabular-nums">{String(index + 1).padStart(2, "0")}</span>
          : <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><Check className="h-5 w-5" aria-hidden="true" /></span>}
        <h3 {...editable(`page.features.${index}.title`)} className="mt-5 text-lg font-semibold">{feature.title}</h3>
        <p {...editable(`page.features.${index}.body`, { multiline: true })} className="mt-2 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
      </Reveal></li>)}
    </ul>
  );
}

/** Features on a solid brand-colour band. */
function FeatureBand({ features }: { features: ProductLandingCopy["features"] }) {
  return (
    <section className="rounded-[2rem] bg-primary px-6 py-10 text-primary-foreground sm:px-10 sm:py-14">
      <ul {...FEATURES} className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((feature, index) => <li key={index} {...editableItem("page.features", index, "Highlight")}><Reveal delay={index * 0.06} className="flex gap-4">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-foreground/15"><Check className="h-4 w-4" aria-hidden="true" /></span>
          <div><h3 {...editable(`page.features.${index}.title`)} className="font-semibold">{feature.title}</h3><p {...editable(`page.features.${index}.body`, { multiline: true })} className="mt-1 text-sm leading-relaxed opacity-80">{feature.body}</p></div>
        </Reveal></li>)}
      </ul>
    </section>
  );
}

function Offer({ products, copy }: { products: TemplateProduct[]; copy: ProductLandingCopy }) {
  return <ProductOffer key={products.map((product) => product.id).join("-")} products={products} copy={copy.offer} locale={copy.locale} />;
}

/** The order form centred on its own, for layouts that keep it out of the story section. */
function CenteredOffer({ products, copy }: { products: TemplateProduct[]; copy: ProductLandingCopy }) {
  return <Reveal className="mx-auto w-full max-w-2xl"><Offer products={products} copy={copy} /></Reveal>;
}

/** Order form beside the product photo on a tinted band. */
function OfferBand({ products, copy }: { products: TemplateProduct[]; copy: ProductLandingCopy }) {
  return (
    <section className="grid items-center gap-8 rounded-[2rem] bg-accent/60 p-4 sm:p-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12 lg:p-12">
      <Reveal className="hidden lg:block">
        <div {...editableImage("page.image", "page.imageAlt")} className="aspect-square overflow-hidden rounded-[1.5rem] bg-muted shadow-xl">
          <SafeImage src={copy.image} alt={copy.imageAlt} className="h-full w-full" />
        </div>
      </Reveal>
      <Reveal><Offer products={products} copy={copy} /></Reveal>
    </section>
  );
}

function Faqs({ copy }: { copy: ProductLandingCopy }) {
  return (
    <Reveal className="mx-auto max-w-3xl pb-4">
      <h2 {...editable("page.faqTitle")} className="mb-6 text-center text-2xl font-semibold tracking-tight sm:text-3xl">{copy.faqTitle}</h2>
      <div className="border-y border-border"><FaqAccordion items={copy.faqs} editList="page.faqs" /></div>
    </Reveal>
  );
}

/* ---------- Layouts ---------- */

/**
 * One landing page, rendered in the layout the owner picked. All layouts use the same
 * content, so switching layout in the dashboard never loses text or images.
 */
export function ProductLanding({ products, copy, sections }: { products: TemplateProduct[]; copy: ProductLandingCopy; sections?: Sections }) {
  const show = { story: sections?.story !== false, features: sections?.features !== false && copy.features.length > 0, reviews: sections?.reviews !== false && Boolean(copy.reviews), faqs: sections?.faqs !== false && copy.faqs.length > 0 };
  const layout = resolveLayout(copy);
  const reviews = show.reviews && copy.reviews ? <div id="landing-reviews" {...editableSection("reviews", "Reviews", { path: "page.reviews.text", noun: "review" })}><LandingReviews copy={copy.reviews} /></div> : null;
  const faqs = show.faqs ? <div id="landing-faqs" {...editableSection("faqs", "FAQs", { path: "page.faqs", noun: "question" })}><Faqs copy={copy} /></div> : null;

  let body: React.ReactNode;
  if (layout === "spotlight") {
    body = <>
      <LandingHero products={products} copy={copy} variant="centered" />
      <div id="details" className="scroll-mt-24 space-y-16 sm:space-y-24">
        {show.features && <FeatureCards features={copy.features} />}
        {show.story && <StorySplit copy={copy} />}
      </div>
      <CenteredOffer products={products} copy={copy} />
      {reviews}{faqs}
    </>;
  } else if (layout === "immersive") {
    body = <>
      <LandingHero products={products} copy={copy} variant="immersive" />
      <div id="details" className="scroll-mt-24 space-y-16 sm:space-y-24">
        {show.features && <FeatureBand features={copy.features} />}
        {show.story && <StorySplit copy={copy} reverse />}
      </div>
      <CenteredOffer products={products} copy={copy} />
      {reviews}{faqs}
    </>;
  } else if (layout === "showcase") {
    body = <>
      <LandingHero products={products} copy={copy} variant="reversed" />
      <div id="details" className="scroll-mt-24 space-y-16 sm:space-y-24">
        {show.story && <Reveal><StoryText copy={copy} center /></Reveal>}
        {show.story && copy.storyImage && <Reveal><div {...editableImage("page.storyImage", "page.storyImageAlt")} className="aspect-[21/9] overflow-hidden rounded-[2rem] bg-muted"><SafeImage src={copy.storyImage} alt={copy.storyImageAlt || copy.imageAlt} className="h-full w-full" /></div></Reveal>}
        {show.features && <FeatureCards features={copy.features} numbered />}
      </div>
      <OfferBand products={products} copy={copy} />
      {faqs}{reviews}
    </>;
  } else {
    body = <>
      <LandingHero products={products} copy={copy} variant="split" />
      <section id="details" className="grid scroll-mt-24 items-start gap-10 lg:grid-cols-[1fr_1fr] lg:gap-16">
        <div className="space-y-8">
          {show.story && <Reveal><StoryText copy={copy} /></Reveal>}
          {show.story && copy.storyImage && <Reveal><div {...editableImage("page.storyImage", "page.storyImageAlt")} className="aspect-[16/10] overflow-hidden rounded-3xl bg-muted"><SafeImage src={copy.storyImage} alt={copy.storyImageAlt || copy.imageAlt} className="h-full w-full" /></div></Reveal>}
          {show.features && <FeatureChecklist features={copy.features} />}
        </div>
        <Reveal><Offer products={products} copy={copy} /></Reveal>
      </section>
      {reviews}{faqs}
    </>;
  }

  return <div className="mx-auto max-w-7xl space-y-16 px-4 py-8 sm:space-y-24 sm:px-6 sm:py-12 lg:px-8">{body}</div>;
}
