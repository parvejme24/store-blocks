"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Plus, Save, Trash2 } from "lucide-react";
import { apiGet, apiPost, apiSend } from "@/lib/api";
import { landingStorageKey } from "@/lib/landing-defaults";
import { STORE_TEMPLATES } from "@/templates/registry";
import { landingContentSchema, type LandingContent, type LandingRecord } from "@/lib/landing-content.schema";
import { ACTIVE_TEMPLATE_ID } from "@/config/storefront";
import { SafeImage } from "@/components/store/SafeImage";
import { useDemo } from "../AdminShell";
import { resolveLayout } from "@/lib/landing-layouts";
import { BrandColours, ImageField, LayoutPicker } from "./landing-design";

const INPUT = "w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const TABS = ["Design", "Brand & contact", "Hero", "Products", "Order buttons", "Story & sections", "Reviews", "FAQs"];
const labelFor = (key: string) => ({ cta: "Hero button text", image: "Hero image URL", imageAlt: "Image description", eyebrow: "Small heading", url: "YouTube or video URL", poster: "Video thumbnail URL", quote: "Review text", intro: "Introduction", logoUrl: "Logo image URL", phoneTel: "Phone link (international format)", phoneDisplay: "Display phone number" }[key] ?? key.replace(/([A-Z])/g, " $1").replace(/^./, (char) => char.toUpperCase()));

const LANDINGS = STORE_TEMPLATES.filter((template) => template.kind === "landing" && template.landingDefaults);
const LANDING_IDS = LANDINGS.map((template) => template.id);
function landingDefaults(id: string): LandingContent {
  const template = LANDINGS.find((item) => item.id === id) ?? LANDINGS[0];
  if (!template?.landingDefaults) throw new Error("No landing page templates are registered.");
  return template.landingDefaults;
}

function Fields({ values, keys, change }: { values: object; keys: string[]; change: (key: string, value: string) => void }) {
  return <div className="grid gap-4 sm:grid-cols-2">{keys.map((key) => {
    const value = String((values as Record<string, unknown>)[key] ?? "");
    const multiline = ["intro", "description", "story", "body", "quote", "answer", "transcript", "delivery", "footerNote"].includes(key);
    return <label key={key} className={`block space-y-2 ${multiline ? "sm:col-span-2" : ""}`}>
      <span className="text-xs font-medium text-muted-foreground">{labelFor(key)}</span>
      {multiline ? <textarea value={value} onChange={(event) => change(key, event.target.value)} rows={3} className={INPUT} /> : <input value={value} onChange={(event) => change(key, event.target.value)} className={INPUT} />}
    </label>;
  })}</div>;
}

type Row = Record<string, unknown>;
function Collection({ title, rows, keys, change, create, review = false }: { title: string; rows: Row[]; keys: string[]; change: (rows: Row[]) => void; create: () => Row; review?: boolean }) {
  const update = (index: number, key: string, value: unknown) => change(rows.map((row, i) => i === index ? { ...row, [key]: value } : row));
  function move(index: number, direction: number) { const next = [...rows]; [next[index], next[index + direction]] = [next[index + direction]!, next[index]!]; change(next); }
  return <section className="space-y-5">
    <div className="flex items-center justify-between gap-3"><h3 className="font-semibold">{title} <span className="text-muted-foreground">({rows.length})</span></h3><button type="button" onClick={() => change([...rows, create()])} className="btn-ghost text-xs"><Plus className="h-4 w-4" />Add item</button></div>
    {rows.map((row, index) => <div key={typeof row.id === "string" ? row.id : index} className="space-y-4 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">{index + 1}</span><div className="flex gap-1">
        <button type="button" aria-label={`Move item ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)} className="rounded p-2 hover:bg-accent disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
        <button type="button" aria-label={`Move item ${index + 1} down`} disabled={index === rows.length - 1} onClick={() => move(index, 1)} className="rounded p-2 hover:bg-accent disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
        <button type="button" aria-label={`Remove item ${index + 1}`} onClick={() => change(rows.filter((_, i) => i !== index))} className="rounded p-2 text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" /></button>
      </div></div>
      <Fields values={row} keys={keys} change={(key, value) => update(index, key, value)} />
      {typeof row.imageUrl === "string" && row.imageUrl && <SafeImage src={row.imageUrl} alt="Product image preview" className="aspect-square w-32 rounded-lg object-cover" />}
      {typeof row.poster === "string" && row.poster && <SafeImage src={row.poster} alt="Video thumbnail preview" className="aspect-video w-44 rounded-lg object-cover" />}
      {typeof row.rating === "number" && <label className="block space-y-2 text-xs text-muted-foreground">Rating (0–5)<input type="number" min={0} max={5} step={1} value={row.rating} onChange={(event) => update(index, "rating", Number(event.target.value))} className={`${INPUT} mt-2 max-w-24`} /></label>}
      {review && <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={Boolean(row.sample)} onChange={(event) => update(index, "sample", event.target.checked)} />Sample content (not a real customer review)</label>}
    </div>)}
  </section>;
}

export function LandingContentPanel() {
  const demo = useDemo();
  const initialId = [demo?.data.themeId, String(ACTIVE_TEMPLATE_ID)].find((candidate) => candidate && LANDING_IDS.includes(candidate)) ?? LANDING_IDS[0] ?? "";
  const [id, setId] = useState(initialId);
  const [content, setContent] = useState<LandingContent>(() => landingDefaults(initialId));
  const [record, setRecord] = useState<LandingRecord>({ content: null, published: null, revision: 0 });
  const [tab, setTab] = useState(TABS[0]!);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [catalogue, setCatalogue] = useState<Row[]>([]);
  const [productDrafts, setProductDrafts] = useState<Record<string, Row>>({});
  const [productPending, setProductPending] = useState<string | null>(null);
  const productDirty = Object.keys(productDrafts).length > 0;
  const local = Boolean(demo);

  useEffect(() => {
    let active = true;
    setLoading(true); setLoaded(false); setRecord({ content: null, published: null, revision: 0 }); setError(""); setMessage(""); setDirty(false);
    const load = async () => {
      let data: LandingRecord = { content: null, published: null, revision: 0 };
      try {
        if (local) data = JSON.parse(localStorage.getItem(landingStorageKey(id)) ?? "null") ?? data;
        else {
          const result = await apiGet<LandingRecord>(`/api/storefront/landing/${id}/draft`);
          if (!result.ok) throw new Error(result.message);
          data = result.data;
        }
        const parsed = landingContentSchema.safeParse(data.content);
        if (active) { setLoaded(true); setRecord(data); setContent(parsed.success ? parsed.data : landingDefaults(id)); }
      } catch (reason) { if (active) { setError(reason instanceof Error ? reason.message : "Could not load content."); setContent(landingDefaults(id)); } }
      finally { if (active) setLoading(false); }
    };
    void load();
    if (!local) void apiGet<Row[]>("/api/products?limit=100").then((result) => { if (active && result.ok) setCatalogue(result.data); });
    return () => { active = false; };
  }, [id, local]);

  useEffect(() => {
    if (!dirty && !productDirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, productDirty]);

  function edit(path: string[], value: unknown) {
    setContent((previous) => {
      const next = structuredClone(previous);
      let target = next as unknown as Record<string, unknown>;
      path.slice(0, -1).forEach((key) => { target = target[key] as Record<string, unknown>; });
      target[path.at(-1)!] = value; return next;
    });
    setDirty(true); setMessage("");
  }

  async function save(publish: boolean) {
    const parsed = landingContentSchema.safeParse(content);
    if (!parsed.success) { setError(parsed.error.issues.map((issue) => `${issue.path.join(" → ")}: ${issue.message}`).slice(0, 4).join(" · ")); return; }
    setSaving(true); setError(""); setMessage("");
    try {
      let next: LandingRecord;
      if (local) {
        const latest = JSON.parse(localStorage.getItem(landingStorageKey(id)) ?? "null") as LandingRecord | null;
        if ((latest?.revision ?? 0) !== record.revision) throw new Error("This page changed in another tab. Reload before saving.");
        next = { content: parsed.data, published: publish ? parsed.data : record.published, revision: record.revision + (publish ? 2 : 1) };
        localStorage.setItem(landingStorageKey(id), JSON.stringify(next));
      } else {
        const saved = await apiSend<LandingRecord>(`/api/storefront/landing/${id}`, { content: parsed.data, revision: record.revision }, "PATCH");
        if (!saved.ok) throw new Error(saved.message);
        next = saved.data; setRecord(next); setDirty(false);
        if (publish) {
          const result = await apiPost<LandingRecord>(`/api/storefront/landing/${id}/publish`, { revision: next.revision });
          if (!result.ok) throw new Error(result.message);
          next = result.data;
        }
      }
      setRecord(next); setDirty(false);
      window.dispatchEvent(new Event("landing-content-changed"));
      setMessage(publish ? "Published. Visitors now see these changes." : "Draft saved. Preview it before publishing.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to save."); }
    finally { setSaving(false); }
  }

  function editProduct(product: Row, key: string, value: unknown) {
    setProductDrafts((previous) => ({ ...previous, [String(product.id)]: { ...product, ...previous[String(product.id)], [key]: value } }));
    setMessage("");
  }
  async function saveProduct(product: Row) {
    const draft = productDrafts[String(product.id)] ?? product;
    if (!String(draft.name ?? "").trim() || !Number.isInteger(Number(draft.priceMinor)) || Number(draft.priceMinor) < 0 || !Number.isInteger(Number(draft.stock)) || Number(draft.stock) < 0) { setError("Enter a product name, valid price and non-negative whole stock quantity."); return; }
    setProductPending(String(product.id)); setError(""); setMessage("");
    try {
      const previousImages = product.images as { key: string; provider: string; alt?: string }[] | undefined;
      const image = String(draft.imageUrl ?? previousImages?.[0]?.key ?? "");
      if (image && !/^https?:\/\//i.test(image) && !/^\/(?!\/)/.test(image)) throw new Error("Use an HTTP(S) image URL or a local image path.");
      const result = await apiSend<Row>(`/api/products/${encodeURIComponent(String(product.id))}`, {
        name: String(draft.name).trim(), description: String(draft.description ?? ""), priceMinor: Number(draft.priceMinor), stock: Number(draft.stock),
        images: image ? [{ key: image, provider: previousImages?.[0]?.provider ?? "local", alt: String(draft.imageAlt ?? previousImages?.[0]?.alt ?? draft.name) }, ...(previousImages?.slice(1) ?? [])] : []
      }, "PATCH");
      if (!result.ok) throw new Error(result.message);
      setCatalogue((previous) => previous.map((item) => item.id === product.id ? result.data : item));
      setProductDrafts((previous) => { const next = { ...previous }; delete next[String(product.id)]; return next; });
      setMessage("Product saved to the live catalogue. Its price, stock and images are now updated.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save product."); }
    finally { setProductPending(null); }
  }

  const page = content.page;
  const reviews = page.reviews;
  const siteHref = local ? `/themes/${id}` : "/";
  const section = (title: string, children: React.ReactNode) => <section className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-6"><h2 className="text-lg font-semibold">{title}</h2>{children}</section>;

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4">
      <label className="space-y-1 text-xs text-muted-foreground">Landing page<select value={id} disabled={dirty || productDirty || saving} onChange={(event) => setId(event.target.value)} className={`${INPUT} mt-1`}>
        {LANDINGS.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
      </select></label>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={loading || !loaded || saving || productDirty || Boolean(productPending)} onClick={() => save(false)} className="btn-ghost disabled:opacity-50"><Save className="h-4 w-4" />Save draft</button>
        {record.content && !dirty && !productDirty ? <Link href={`${siteHref}?preview=1`} target="_blank" rel="noopener noreferrer" className="btn-ghost">Preview<ExternalLink className="h-4 w-4" /></Link> : <button type="button" disabled className="btn-ghost opacity-40">Save to preview</button>}
        <button type="button" disabled={loading || !loaded || saving || productDirty || Boolean(productPending)} onClick={() => save(true)} className="btn-brand disabled:opacity-50">{saving ? "Saving…" : "Publish changes"}</button>
      </div>
    </div>
    <p className="text-xs text-muted-foreground">{local ? "Theme demo: draft and published content are saved in this browser. Generated live stores save content to the backend." : "Drafts stay private until you publish. Live product prices and stock come from your catalogue."}{dirty ? " You have unsaved page changes." : ""}{productDirty ? " Save your product edits before publishing page changes." : ""}</p>
    {error && <p role="alert" className="rounded-xl border border-destructive/30 p-4 text-sm text-destructive">{error}</p>}
    {message && <p role="status" className="rounded-xl border border-primary/30 bg-accent p-4 text-sm">{message}</p>}
    <nav aria-label="Content sections" className="flex gap-2 overflow-x-auto pb-2">{TABS.map((label) => <button type="button" key={label} aria-pressed={tab === label} onClick={() => setTab(label)} className={`shrink-0 rounded-full border px-4 py-2 text-sm ${tab === label ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-accent"}`}>{label}</button>)}</nav>
    {loading ? <p role="status">Loading landing content…</p> : !loaded ? <div className="space-y-4"><p className="text-sm text-muted-foreground">Sign in as an administrator to load live content, then reload this page.</p><Link href="/login" className="btn-ghost">Sign in</Link><button type="button" onClick={() => window.location.reload()} className="btn-brand">Reload content</button></div> : <>
      {tab === "Design" && <>
        {section("Page layout", <><p className="text-sm text-muted-foreground">Choose how your page is arranged. Your text, images and reviews stay the same when you switch.</p><LayoutPicker value={resolveLayout(page)} onChange={(layout) => edit(["page", "layout"], layout)} /></>)}
        {section("Brand colours", <BrandColours tokens={content.site.tokens} onChange={(tokens) => edit(["site", "tokens"], tokens)} />)}
      </>}
      {tab === "Brand & contact" && <>
        {section("Store identity & contact", <Fields values={content.site} keys={["name", "tagline", "description", "phoneDisplay", "phoneTel", "email", "footerNote", "orderLabel", "cartLabel", "trackLabel"]} change={(key, value) => edit(["site", key], value)} />)}
        {section("Logo", <ImageField label="Logo image" value={content.site.logoUrl} onChange={(value) => edit(["site", "logoUrl"], value)} aspect="aspect-[3/1]" optional />)}
        {section("Social links", <div className="grid gap-4 sm:grid-cols-2">{content.site.socialLinks.map((link, index) => <label key={link.network} className="space-y-2 text-xs font-medium capitalize">{link.network}<input value={link.url} placeholder="Leave empty to hide" onChange={(event) => edit(["site", "socialLinks", String(index), "url"], event.target.value)} className={`${INPUT} mt-2`} /></label>)}</div>)}
      </>}
      {tab === "Hero" && section("Hero section", <>
        <Fields values={page} keys={["eyebrow", "title", "intro", "cta"]} change={(key, value) => edit(["page", key], value)} />
        <ImageField label="Hero image" value={page.image} alt={page.imageAlt} onChange={(value) => edit(["page", "image"], value)} onAltChange={(value) => edit(["page", "imageAlt"], value)} />
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-xs text-muted-foreground">Language<select value={page.locale} onChange={(event) => edit(["page", "locale"], event.target.value)} className={`${INPUT} mt-2`}><option value="en">English</option><option value="bn">বাংলা</option></select></label></div>
        <Fields values={page.imageCredit ?? { name: "", href: "" }} keys={["name", "href"]} change={(key, value) => edit(["page", "imageCredit"], { ...page.imageCredit, name: page.imageCredit?.name ?? "", href: page.imageCredit?.href ?? "", [key]: value })} />
      </>)}
      {tab === "Order buttons" && section("Purchase section labels", <Fields values={page.offer} keys={Object.keys(page.offer)} change={(key, value) => edit(["page", "offer", key], value)} />)}
      {tab === "Story & sections" && <>
        {section("Visible sections", <div className="grid gap-4 sm:grid-cols-2">{Object.entries(content.sections).map(([key, checked]) => <label key={key} className="flex items-center gap-2 text-sm capitalize"><input type="checkbox" checked={checked} onChange={(event) => edit(["sections", key], event.target.checked)} />{key}</label>)}</div>)}
        {section("Product story", <><Fields values={page} keys={["storyEyebrow", "storyTitle", "story"]} change={(key, value) => edit(["page", key], value)} /><ImageField label="Story image" value={page.storyImage ?? ""} alt={page.storyImageAlt} onChange={(value) => edit(["page", "storyImage"], value || undefined)} onAltChange={(value) => edit(["page", "storyImageAlt"], value)} optional /></>)}
        <Collection title="Product highlights" rows={page.features} keys={["title", "body"]} change={(rows) => edit(["page", "features"], rows)} create={() => ({ title: "New highlight", body: "" })} />
      </>}
      {tab === "FAQs" && <>
        {section("FAQ heading", <Fields values={page} keys={["faqTitle"]} change={(key, value) => edit(["page", key], value)} />)}
        <Collection title="Questions & answers" rows={page.faqs} keys={["question", "answer"]} change={(rows) => edit(["page", "faqs"], rows)} create={() => ({ question: "New question", answer: "" })} />
      </>}
      {tab === "Reviews" && !reviews && <button type="button" className="btn-brand" onClick={() => edit(["page", "reviews"], landingDefaults(id).page.reviews)}>Add review section</button>}
      {tab === "Reviews" && reviews && <>
        {section("Review section labels", <Fields values={reviews} keys={["eyebrow", "title", "intro", "textTitle", "videoTitle", "sampleLabel", "videoPlaceholder", "playLabel", "videoError", "previousLabel", "nextLabel"]} change={(key, value) => edit(["page", "reviews", key], value)} />)}
        <Collection title="Customer reviews" rows={reviews.text} keys={["author", "quote"]} change={(rows) => edit(["page", "reviews", "text"], rows)} create={() => ({ id: crypto.randomUUID(), author: "", quote: "", rating: 5, sample: true })} review />
        <Collection title="Video reviews" rows={reviews.videos} keys={["author", "title", "url", "poster", "captionsUrl", "captionsLanguage", "transcript"]} change={(rows) => edit(["page", "reviews", "videos"], rows)} create={() => ({ id: crypto.randomUUID(), author: "", title: "", url: "", poster: "", sample: true })} review />
      </>}
      {tab === "Products" && <>
        {!local && <p className="rounded-xl border border-border bg-accent/30 p-4 text-sm">Page selection is saved as a draft. The separate Save product button updates catalogue prices, stock and images immediately.</p>}
        {local ? <Collection title="Demo products" rows={content.demoProducts} keys={["name", "slug", "category", "imageUrl", "imageAlt"]} change={(rows) => edit(["demoProducts"], rows)} create={() => ({ id: crypto.randomUUID(), name: "New product", slug: `product-${Date.now()}`, priceMinor: 10000, currency: "BDT", stock: 20, imageUrl: "", imageAlt: "" })} /> : section("Choose catalogue products", <><p className="text-sm text-muted-foreground">Choose the products to feature. Leave the selection empty to use the first catalogue products. Edit selected products below.</p><div className="space-y-3">{catalogue.map((product) => <label key={String(product.id)} className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm"><input type="checkbox" checked={content.productIds.includes(String(product.id))} onChange={(event) => edit(["productIds"], event.target.checked ? [...content.productIds, String(product.id)] : content.productIds.filter((key) => key !== product.id))} />{String(product.name)}</label>)}</div>{!catalogue.length && <p className="text-sm text-muted-foreground">Add products to your catalogue first.</p>}</>)}
        {!local && catalogue.filter((product, index) => content.productIds.length ? content.productIds.includes(String(product.id)) : index < content.demoProducts.length).map((product) => {
          const draft: Row = { ...product, imageUrl: (product.images as { key: string }[] | undefined)?.[0]?.key ?? "", ...productDrafts[String(product.id)] };
          return <section key={String(product.id)} className="space-y-4 rounded-xl border border-border bg-card p-5">
            <h3 className="font-semibold">{String(product.name)}</h3>
            <Fields values={draft} keys={["name", "description", "imageUrl", "imageAlt"]} change={(key, value) => editProduct(product, key, value)} />
            <div className="grid gap-4 sm:grid-cols-2"><label className="text-xs text-muted-foreground">Price ({String(product.currency)}, whole units)<input type="number" min={0} step="0.01" value={Number(draft.priceMinor) / 100} onChange={(event) => editProduct(product, "priceMinor", Math.round(Number(event.target.value) * 100))} className={`${INPUT} mt-2`} /></label><label className="text-xs text-muted-foreground">Stock<input type="number" min={0} step={1} value={Number(draft.stock)} onChange={(event) => editProduct(product, "stock", Number(event.target.value))} className={`${INPUT} mt-2`} /></label></div>
            <button type="button" disabled={Boolean(productPending)} onClick={() => saveProduct(product)} className="btn-brand disabled:opacity-50">{productPending === product.id ? "Saving product…" : "Save product"}</button>
          </section>;
        })}
        {local && content.demoProducts.map((product, index) => <div key={product.id} className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-3"><p className="text-sm font-medium sm:col-span-3">{product.name}</p><label className="text-xs text-muted-foreground">Price (whole currency units)<input type="number" min={0} step="0.01" value={product.priceMinor / 100} onChange={(event) => edit(["demoProducts", String(index), "priceMinor"], Math.round(Number(event.target.value) * 100))} className={`${INPUT} mt-2`} /></label><label className="text-xs text-muted-foreground">Stock<input type="number" min={0} value={product.stock ?? 0} onChange={(event) => edit(["demoProducts", String(index), "stock"], Number(event.target.value))} className={`${INPUT} mt-2`} /></label><label className="text-xs text-muted-foreground">Currency<input value={product.currency} onChange={(event) => edit(["demoProducts", String(index), "currency"], event.target.value.toUpperCase())} className={`${INPUT} mt-2`} /></label></div>)}
      </>}
    </>}
  </div>;
}
