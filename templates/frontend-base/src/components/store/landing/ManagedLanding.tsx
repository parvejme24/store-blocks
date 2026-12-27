"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { apiGet } from "@/lib/api";
import { landingStorageKey } from "@/lib/landing-defaults";
import { landingContentSchema, type LandingContent, type LandingRecord } from "@/lib/landing-content.schema";
import { templateStyle } from "@/templates/tokens";
import type { TemplateProduct } from "@/templates/types";
import { StoreProviders } from "../StoreProviders";
import { LandingHeader, LandingFooter } from "./LandingChrome";
import { ProductLanding, type ProductLandingCopy } from "./ProductLanding";

/** Images that shipped with earlier template versions and have since been replaced. */
const LEGACY_IMAGE = /^https:\/\/images\.unsplash\.com\/|^\/themes\/khejur-gur\.svg$/;

/**
 * Content saved before the template images were updated can still point at the old
 * bundled photos. Swap only those for the current defaults; owner-chosen images stay.
 */
function withCurrentImages(content: LandingContent, defaults: LandingContent): LandingContent {
  const fix = (value: string | undefined, fallback: string | undefined) => value && LEGACY_IMAGE.test(value) && fallback ? fallback : value;
  const page = content.page;
  return {
    ...content,
    page: {
      ...page,
      image: fix(page.image, defaults.page.image) ?? page.image,
      storyImage: fix(page.storyImage, defaults.page.storyImage),
      reviews: page.reviews && { ...page.reviews, videos: page.reviews.videos.map((video, index) => ({ ...video, poster: fix(video.poster, defaults.page.reviews?.videos[index]?.poster) ?? video.poster })) }
    },
    demoProducts: content.demoProducts.map((product) => {
      const fallback = defaults.demoProducts.find((item) => item.id === product.id);
      return { ...product, imageUrl: fix(product.imageUrl, fallback?.imageUrl), imageAlt: fallback && product.imageUrl && LEGACY_IMAGE.test(product.imageUrl) ? fallback.imageAlt : product.imageAlt };
    })
  };
}

/** Loaded only inside the dashboard preview, so visitors never download the editor. */
const LiveEditor = dynamic(() => import("./LiveEditor").then((module) => module.LiveEditor), { ssr: false });

const Context = createContext<{ content: LandingContent; demo: boolean } | null>(null);

/** Messages between the dashboard's live preview and this page loaded in its iframe. */
export type LandingPreviewMessage =
  | { type: "landing-preview:ready" }
  | { type: "landing-preview:content"; content: LandingContent }
  | { type: "landing-preview:scroll"; section: string };

/** `?preview=live` inside the dashboard iframe: content comes from the editor, not storage or the API. */
const isLivePreview = () => typeof window !== "undefined" && window.parent !== window && new URLSearchParams(window.location.search).get("preview") === "live";

/** Where each dashboard section sits on the page. Sections without a match scroll to the top. */
const SECTION_TARGETS: Record<string, string> = { footer: "footer", products: "#order", offer: "#order", story: "#details", features: "#details", reviews: "#landing-reviews", faqs: "#landing-faqs" };

function scrollToSection(section: string) {
  const selector = SECTION_TARGETS[section];
  const target = selector ? document.querySelector<HTMLElement>(selector) : null;
  const header = document.querySelector<HTMLElement>("header")?.offsetHeight ?? 0;
  const top = target ? target.getBoundingClientRect().top + window.scrollY - header - 16 : 0;
  window.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

export function ManagedLandingFrame({ id, basePath, initial, demo, children }: { id: string; basePath: string; initial: LandingContent; demo: boolean; children: ReactNode }) {
  const [content, setContent] = useState(initial);
  const [live, setLive] = useState(false);

  // Live preview: render whatever the editor sends, as the owner types.
  useEffect(() => {
    if (!isLivePreview()) return;
    setLive(true);
    const onMessage = (event: MessageEvent<LandingPreviewMessage>) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      const message = event.data;
      // Not schema-validated: half-typed content (an empty required title) must still preview. Same-origin parent only.
      if (message?.type === "landing-preview:content" && message.content && typeof message.content === "object") setContent(message.content);
      if (message?.type === "landing-preview:scroll") scrollToSection(message.section);
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "landing-preview:ready" } satisfies LandingPreviewMessage, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (isLivePreview()) return;
    let active = true;
    const load = async () => {
      const preview = new URLSearchParams(window.location.search).get("preview") === "1";
      let candidate: unknown;
      if (demo) {
        try { const record = JSON.parse(localStorage.getItem(landingStorageKey(id)) ?? "null") as LandingRecord | null; candidate = preview ? record?.content : record?.published; } catch { return; }
      } else {
        const result = await apiGet<{ content: LandingContent | null }>(`/api/storefront/landing/${id}${preview ? "/draft" : ""}`);
        if (!result.ok) return;
        candidate = result.data.content;
      }
      const parsed = landingContentSchema.safeParse(candidate);
      if (active) setContent(parsed.success ? withCurrentImages(parsed.data, initial) : initial);
    };
    void load();
    const refresh = () => { void load(); };
    window.addEventListener("storage", refresh); window.addEventListener("landing-content-changed", refresh);
    return () => { active = false; window.removeEventListener("storage", refresh); window.removeEventListener("landing-content-changed", refresh); };
  }, [id, demo, initial]);
  return (
    <Context.Provider value={{ content, demo }}>
      <div lang={content.page.locale} style={templateStyle({ tokens: content.site.tokens })} className="flex min-h-screen flex-col bg-background text-foreground">
        <StoreProviders basePath={basePath} themeId={id} landing catalog={content.demoProducts}>
          <LandingHeader name={content.site.name} homeHref={basePath || "/"} basePath={basePath} bangla={content.page.locale === "bn"} settings={content.site} />
          <main className="flex-1">{children}</main>
          <LandingFooter name={content.site.name} basePath={basePath} bangla={content.page.locale === "bn"} settings={content.site} />
        </StoreProviders>
        {live && <LiveEditor />}
      </div>
    </Context.Provider>
  );
}

export function ManagedProductLanding({ products, fallback, count }: { products: TemplateProduct[]; fallback: ProductLandingCopy; count: number }) {
  const context = useContext(Context);
  const [catalogue, setCatalogue] = useState(products);
  const ids = context?.content.productIds ?? [];
  const key = ids.join(",");
  useEffect(() => {
    if (context?.demo || !ids.length) { setCatalogue(products); return; }
    let active = true;
    void Promise.all(ids.map(async (id) => {
      const result = await apiGet<TemplateProduct & { images?: { key: string; alt?: string }[] }>(`/api/products/${encodeURIComponent(id)}`);
      return result.ok ? { ...result.data, imageUrl: result.data.images?.[0]?.key, imageAlt: result.data.images?.[0]?.alt } : null;
    })).then((items) => { if (active) setCatalogue(items.filter((item) => item !== null)); });
    return () => { active = false; };
  }, [key, context?.demo, products]);
  const selected = context?.demo ? context.content.demoProducts : ids.length ? ids.flatMap((id) => catalogue.find((product) => product.id === id) ?? []) : catalogue.slice(0, count);
  return <ProductLanding products={selected} copy={context?.content.page ?? fallback} sections={context?.content.sections} />;
}
