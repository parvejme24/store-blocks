"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CircleHelp,
  ExternalLink,
  Image as ImageIcon,
  ListChecks,
  MessageSquareQuote,
  Palette,
  PanelBottom,
  PanelTop,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Settings2,
  ShoppingBag,
  ShoppingCart,
  Undo2,
  Video,
  type LucideIcon
} from "lucide-react";
import { apiGet, apiPost, apiSend } from "@/lib/api";
import { landingStorageKey } from "@/lib/landing-defaults";
import { STORE_TEMPLATES } from "@/templates/registry";
import { landingContentSchema, type LandingContent, type LandingRecord } from "@/lib/landing-content.schema";
import { ACTIVE_TEMPLATE_ID, HOME_MODE } from "@/config/storefront";
import { resolveLayout } from "@/lib/landing-layouts";
import type { LiveEditCommand, LiveEditMessage } from "@/lib/live-edit";
import { parseVideo } from "@/lib/video";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/switch";
import { useDemo } from "../AdminShell";
import { ConfirmDialog, Sheet } from "../ui/primitives";
import { BrandColours, ImageField, LayoutPicker } from "./landing-design";
import { ADD, Fields, INPUT, ItemList, MoreSettings, StarRating, type FieldSpec, type Row } from "./landing-editor/fields";
import { LivePagePreview } from "./landing-editor/previews";

const LANDINGS = STORE_TEMPLATES.filter((template) => template.kind === "landing" && template.landingDefaults);
const LANDING_IDS = LANDINGS.map((template) => template.id);
function landingDefaults(id: string): LandingContent {
  const template = LANDINGS.find((item) => item.id === id) ?? LANDINGS[0];
  if (!template?.landingDefaults) throw new Error("No landing page templates are registered.");
  return template.landingDefaults;
}

/* ---------- Field wording for the settings panels ---------- */

const f = (key: string, label: string, extra: Partial<FieldSpec> = {}): FieldSpec => ({ key, label, ...extra });

const HEADER_FIELDS = [
  f("name", "Store name", { required: true }),
  f("tagline", "Tagline", { hint: "A short line shown next to your logo." }),
  f("phoneDisplay", "Phone number", { placeholder: "01700-000000", hint: "Shown on the page." }),
  f("phoneTel", "Phone number for calls", { type: "tel", placeholder: "+8801700000000", hint: "International format, used when customers tap to call." }),
  f("email", "Email", { type: "email", required: true }),
  f("orderLabel", "Order button text", { placeholder: "Order now" })
];
const HEADER_MORE = [f("description", "Store description", { multiline: true, hint: "Used by search engines and in the footer." }), f("footerNote", "Footer note", { multiline: true }), f("cartLabel", "Cart button label", { hint: "Read out by screen readers." }), f("trackLabel", "Track order link text")];
const HERO_FIELDS = [
  f("eyebrow", "Small text above the headline", { wide: true }),
  f("title", "Headline", { required: true, wide: true }),
  f("intro", "Introduction", { multiline: true }),
  f("cta", "Button text", { placeholder: "Order now" })
];
const CREDIT_FIELDS = [f("name", "Photographer or source"), f("href", "Credit link", { type: "url" })];
const STORY_FIELDS = [f("storyEyebrow", "Small text above the title"), f("storyTitle", "Title"), f("story", "Your story", { multiline: true })];
const FEATURE_FIELDS = [f("title", "Title"), f("body", "Description", { multiline: true })];
const FAQ_FIELDS = [f("question", "Question", { wide: true }), f("answer", "Answer", { multiline: true })];
const REVIEW_SECTION_FIELDS = [f("eyebrow", "Small text above the heading"), f("title", "Section heading"), f("intro", "Introduction", { multiline: true })];
const REVIEW_SECTION_MORE = [f("textTitle", "Written reviews heading"), f("videoTitle", "Video reviews heading"), f("sampleLabel", "Label on sample reviews"), f("videoPlaceholder", "Text before a video loads"), f("playLabel", "Play button label"), f("videoError", "Video error message"), f("previousLabel", "Previous button label"), f("nextLabel", "Next button label")];
const REVIEW_FIELDS = [f("author", "Customer name"), f("quote", "What they said", { multiline: true })];
const VIDEO_FIELDS = [f("author", "Customer name"), f("title", "Title"), f("url", "YouTube or video link", { type: "url", wide: true, placeholder: "https://youtube.com/watch?v=…" }), f("poster", "Thumbnail image link", { type: "url", wide: true })];
const VIDEO_MORE = [f("captionsUrl", "Captions file link", { type: "url", wide: true }), f("captionsLanguage", "Captions language", { placeholder: "en" }), f("transcript", "Transcript", { multiline: true })];
const OFFER_FIELDS = [f("title", "Section heading", { wide: true }), f("description", "Description", { multiline: true }), f("buy", "Order button text"), f("add", "Add to cart button text"), f("delivery", "Delivery information", { multiline: true })];
const OFFER_MORE = [f("total", "Total label"), f("quantity", "Quantity label"), f("unitPrice", "Unit price label"), f("added", "Added to cart message"), f("inCart", "Already in cart label"), f("addSingle", "Add one more button"), f("remove", "Remove button"), f("removed", "Removed message"), f("viewCart", "View cart button"), f("unavailable", "Out of stock message"), f("busy", "Processing text"), f("error", "Error message", { multiline: true }), f("emptyCart", "Empty cart message", { multiline: true })];
const DEMO_PRODUCT_FIELDS = [f("name", "Product name", { required: true }), f("category", "Category"), f("imageUrl", "Image link", { type: "url", wide: true }), f("imageAlt", "Image description", { hint: "Describes the photo for people using screen readers." }), f("slug", "Web address name", { hint: "Used in the product link: letters, numbers and dashes." })];
const LIVE_PRODUCT_FIELDS = [f("name", "Product name", { required: true }), f("description", "Description", { multiline: true }), f("imageUrl", "Image link", { type: "url", wide: true }), f("imageAlt", "Image description")];

/** Lists the on-page editor can add to, move and remove from. `focus` is the field typed into after adding. */
const LISTS: Record<string, { label: string; max: number; fields: FieldSpec[]; blank: () => Row; focus?: string }> = {
  "page.features": { label: "Highlight", max: 30, fields: FEATURE_FIELDS, blank: () => ({ title: "", body: "" }), focus: "title" },
  "page.faqs": { label: "Question", max: 100, fields: FAQ_FIELDS, blank: () => ({ question: "", answer: "" }), focus: "question" },
  "page.reviews.text": { label: "Review", max: 100, fields: REVIEW_FIELDS, blank: () => ({ id: crypto.randomUUID(), author: "", quote: "", rating: 5, sample: false }), focus: "quote" },
  // Videos need a link first, so adding one opens its options instead of typing on the page.
  "page.reviews.videos": { label: "Video review", max: 100, fields: VIDEO_FIELDS, blank: () => ({ id: crypto.randomUUID(), author: "", title: "", url: "", poster: "", sample: false }) }
};

/* ---------- Sections, in page order ---------- */

type SectionId = "design" | "header" | "hero" | "products" | "story" | "features" | "reviews" | "faqs" | "offer" | "footer";
type Toggleable = keyof LandingContent["sections"];
const SECTIONS: { id: SectionId; label: string; icon: LucideIcon; toggle?: Toggleable }[] = [
  { id: "header", label: "Header", icon: PanelTop },
  { id: "hero", label: "Hero", icon: ImageIcon },
  { id: "story", label: "Story", icon: BookOpen, toggle: "story" },
  { id: "features", label: "Highlights", icon: ListChecks, toggle: "features" },
  { id: "offer", label: "Order section", icon: ShoppingCart },
  { id: "reviews", label: "Reviews", icon: MessageSquareQuote, toggle: "reviews" },
  { id: "faqs", label: "FAQs", icon: CircleHelp, toggle: "faqs" },
  { id: "footer", label: "Footer", icon: PanelBottom }
];
const SETTINGS_TITLE: Record<SectionId, string> = { design: "Layout & colours", header: "Store details & contact", footer: "Store details & contact", hero: "Hero", products: "Products", story: "Story", features: "Highlights", reviews: "Reviews", faqs: "FAQs", offer: "Order section" };

/** The parts of the content each section edits, used to mark sections with unsaved changes. */
function sectionData(content: LandingContent, id: SectionId): unknown {
  const page = content.page;
  switch (id) {
    case "design": return [page.layout, page.heroLayout, page.locale, content.site.tokens];
    case "header": case "footer": return { ...content.site, tokens: null };
    case "hero": return [page.eyebrow, page.title, page.intro, page.image, page.video, page.imageAlt, page.cta, page.imageCredit];
    case "products": return [content.demoProducts, content.productIds];
    case "story": return [page.storyEyebrow, page.storyTitle, page.story, page.storyImage, page.storyImageAlt, content.sections.story];
    case "features": return [page.features, content.sections.features];
    case "reviews": return [page.reviews, content.sections.reviews];
    case "faqs": return [page.faqTitle, page.faqs, content.sections.faqs];
    case "offer": return page.offer;
  }
}

const getAt = (value: unknown, path: string[]) => path.reduce<unknown>((current, key) => (current as Record<string, unknown> | undefined)?.[key], value);

function Group({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
    <div><h3 className="font-semibold">{title}</h3>{description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}</div>
    {children}
  </section>;
}

function NumberField({ label, value, onChange, min = 0, step = 1, hint }: { label: string; value: number | ""; onChange: (value: number | "") => void; min?: number; step?: number | "any"; hint?: string }) {
  return <label className="block space-y-1.5 text-xs font-medium">
    <span>{label}</span>
    <input type="number" inputMode="decimal" min={min} step={step} value={value} onChange={(event) => onChange(event.target.value === "" ? "" : Number(event.target.value))} className={INPUT} />
    {hint && <span className="block text-[11px] font-normal text-muted-foreground">{hint}</span>}
  </label>;
}

/**
 * Hero media: an image or a video, one at a time. Choosing Image removes the video (Undo brings it
 * back). The image stays saved in Video mode because other sections reuse it, but the hero hides it.
 */
function HeroMediaField({ image, alt, video, onImage, onAlt, onVideo }: { image: string; alt: string; video: string; onImage: (value: string) => void; onAlt: (value: string) => void; onVideo: (value: string | undefined) => void }) {
  const [mode, setMode] = useState<"image" | "video">(video ? "video" : "image");
  // Undo can bring a video back while the panel is open.
  useEffect(() => { if (video) setMode("video"); }, [video]);
  function choose(next: "image" | "video") {
    setMode(next);
    if (next === "image" && video) onVideo(undefined);
  }
  return <div className="space-y-4">
    <div role="radiogroup" aria-label="Hero shows" className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1">
      {([["image", ImageIcon, "Image"], ["video", Video, "Video"]] as const).map(([value, Icon, label]) => <button key={value} type="button" role="radio" aria-checked={mode === value} onClick={() => choose(value)} className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${mode === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}><Icon className="h-4 w-4" />{label}</button>)}
    </div>
    {mode === "image"
      ? <ImageField label="Hero image" value={image} alt={alt} onChange={onImage} onAltChange={onAlt} />
      : <>
        <VideoField value={video} onChange={onVideo} />
        <label className="block space-y-1.5 text-xs font-medium"><span>Video description</span><input value={alt} maxLength={240} onChange={(event) => onAlt(event.target.value)} placeholder="What the video shows" className={INPUT} /><span className="block text-[11px] font-normal text-muted-foreground">Read out by screen readers.</span></label>
        {!video && <p className="text-[11px] text-muted-foreground">Until you add a working link, the hero keeps showing your image.</p>}
      </>}
  </div>;
}

/** Hero video link: YouTube or a video file. Checked as the owner types; empty removes the video. */
function VideoField({ value, onChange }: { value: string; onChange: (value: string | undefined) => void }) {
  const source = parseVideo(value);
  const invalid = Boolean(value.trim()) && !source;
  return <div className="space-y-2">
    <label className="block space-y-1.5 text-xs font-medium">
      <span>Video link</span>
      <input type="url" value={value} maxLength={2048} placeholder="https://youtube.com/watch?v=… or https://…/video.mp4" aria-invalid={invalid || undefined} onChange={(event) => onChange(event.target.value || undefined)} className={`${INPUT} ${invalid ? "border-destructive" : ""}`} />
    </label>
    <p className={`text-[11px] ${invalid ? "text-destructive" : "text-muted-foreground"}`}>
      {invalid ? "Use a YouTube link or a direct link to an .mp4, .webm or .ogv file." : source ? `${source.kind === "youtube" ? "YouTube video" : "Video file"} added. It plays muted on a loop, with a pause button.` : "Paste a YouTube link or a link to an .mp4, .webm or .ogv file. It plays muted on a loop."}
    </p>
  </div>;
}

function SampleSwitch({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="flex items-center gap-3 text-xs text-muted-foreground"><Switch checked={checked} onCheckedChange={onChange} />Sample content, not from a real customer</label>;
}

type Panel =
  | { kind: "settings"; section: SectionId }
  | { kind: "item"; list: string; index: number }
  | { kind: "image"; path: string; alt?: string; video?: string }
  | { kind: "product"; id: string };

type Status = { tone: "amber" | "blue" | "green" | "muted"; label: string };
const TONE = { amber: "bg-amber-500/10 text-amber-600", blue: "bg-sky-500/10 text-sky-600", green: "bg-emerald-500/10 text-emerald-600", muted: "bg-muted text-muted-foreground" };

export function LandingContentPanel() {
  const demo = useDemo();
  const initialId = [demo?.data.themeId, String(ACTIVE_TEMPLATE_ID)].find((candidate) => candidate && LANDING_IDS.includes(candidate)) ?? LANDING_IDS[0] ?? "";
  const [id, setId] = useState(initialId);
  const [content, setContent] = useState<LandingContent>(() => landingDefaults(initialId));
  /** Content as last loaded or saved, as JSON: the baseline for "unsaved changes". */
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(landingDefaults(initialId)));
  const [past, setPast] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);
  const lastEdit = useRef({ key: "", at: 0 });
  const [record, setRecord] = useState<LandingRecord>({ content: null, published: null, revision: 0 });
  const [section, setSection] = useState<SectionId>("hero");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [command, setCommand] = useState<LiveEditCommand | null>(null);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [catalogue, setCatalogue] = useState<Row[]>([]);
  const [productDrafts, setProductDrafts] = useState<Record<string, Row>>({});
  const [productPending, setProductPending] = useState<string | null>(null);
  const productDirty = Object.keys(productDrafts).length > 0;
  const local = Boolean(demo);

  const saved = useMemo(() => JSON.parse(savedJson) as LandingContent, [savedJson]);
  const dirty = loaded && JSON.stringify(content) !== savedJson;
  const dirtySections = new Set<SectionId>(SECTIONS.filter((item) => JSON.stringify(sectionData(content, item.id)) !== JSON.stringify(sectionData(saved, item.id))).map((item) => item.id));
  if (JSON.stringify(sectionData(content, "design")) !== JSON.stringify(sectionData(saved, "design"))) dirtySections.add("design");
  if (productDirty || JSON.stringify(sectionData(content, "products")) !== JSON.stringify(sectionData(saved, "products"))) dirtySections.add("products");

  useEffect(() => {
    let active = true;
    setLoading(true); setLoaded(false); setRecord({ content: null, published: null, revision: 0 }); setError(""); setMessage(""); setPast([]); setFuture([]); setPanel(null);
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
        const next = parsed.success ? parsed.data : landingDefaults(id);
        if (active) { setLoaded(true); setRecord(data); setContent(next); setSavedJson(JSON.stringify(next)); }
      } catch (reason) {
        if (active) { setError(reason instanceof Error ? reason.message : "Could not load content."); setContent(landingDefaults(id)); setSavedJson(JSON.stringify(landingDefaults(id))); }
      } finally { if (active) setLoading(false); }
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

  /* ---------- Editing with undo ---------- */

  /** Replace the content, remembering the previous version for undo. Typing in one field counts as one step. */
  function apply(next: LandingContent, key = "") {
    const now = Date.now();
    const merge = key !== "" && key === lastEdit.current.key && now - lastEdit.current.at < 1200;
    lastEdit.current = { key, at: now };
    if (!merge) setPast((previous) => [...previous.slice(-79), JSON.stringify(content)]);
    setFuture([]);
    setContent(next);
    setMessage("");
  }

  function edit(path: string[], value: unknown) {
    const next = structuredClone(content);
    let target = next as unknown as Record<string, unknown>;
    path.slice(0, -1).forEach((key) => { target = target[key] as Record<string, unknown>; });
    target[path.at(-1)!] = value;
    apply(next, path.join("."));
  }

  function undo() {
    const previous = past.at(-1);
    if (!previous) return;
    setPast(past.slice(0, -1)); setFuture([JSON.stringify(content), ...future]); setContent(JSON.parse(previous) as LandingContent);
    lastEdit.current = { key: "", at: 0 };
  }
  function redo() {
    const next = future[0];
    if (!next) return;
    setFuture(future.slice(1)); setPast([...past, JSON.stringify(content)]); setContent(JSON.parse(next) as LandingContent);
    lastEdit.current = { key: "", at: 0 };
  }

  const startEditing = (path: string) => setCommand({ type: "landing-edit:start", path });

  // A page without a review section starts from the template's labels, with no sample reviews.
  const reviewBase = content.page.reviews ?? (() => { const defaults = landingDefaults(id).page.reviews; return defaults ? { ...defaults, text: [], videos: [] } : undefined; })();

  /** Insert a blank item at `index` in a list, then start typing into it (or open its options). */
  function addItem(list: string, index?: number) {
    const config = LISTS[list];
    if (!config) return;
    const path = list.split(".");
    const rows = [...((getAt(content, path) as Row[] | undefined) ?? [])];
    if (rows.length >= config.max) { setError(`You can add up to ${config.max} ${config.label.toLowerCase()}s.`); return; }
    const at = index ?? rows.length;
    rows.splice(at, 0, config.blank());
    if (list.startsWith("page.reviews.") && !content.page.reviews) {
      if (!reviewBase) return;
      const key = list.split(".").at(-1) as "text" | "videos";
      edit(["page", "reviews"], { ...reviewBase, [key]: rows });
    } else edit(path, rows);
    if (config.focus) startEditing(`${list}.${at}.${config.focus}`);
    else setPanel({ kind: "item", list, index: at });
  }

  function itemAction(list: string, index: number, action: "up" | "down" | "duplicate" | "remove" | "add" | "details") {
    const path = list.split(".");
    const rows = [...((getAt(content, path) as Row[] | undefined) ?? [])];
    if (!rows[index]) return;
    if (action === "add") { addItem(list, index + 1); return; }
    if (action === "details") { setPanel({ kind: "item", list, index }); return; }
    if (action === "up" || action === "down") {
      const other = action === "up" ? index - 1 : index + 1;
      if (other < 0 || other >= rows.length) return;
      [rows[index], rows[other]] = [rows[other]!, rows[index]!];
    } else if (action === "duplicate") {
      if (rows.length >= (LISTS[list]?.max ?? Infinity)) return;
      const copy = structuredClone(rows[index]!);
      if (typeof copy.id === "string") copy.id = crypto.randomUUID();
      rows.splice(index + 1, 0, copy);
    } else {
      rows.splice(index, 1);
    }
    edit(path, rows);
    if (action === "remove") setMessage("Item removed. Press Undo to bring it back.");
  }

  /** Everything the on-page editor asks for. */
  function onPageEdit(event: LiveEditMessage) {
    setError("");
    switch (event.type) {
      case "landing-edit:set": edit(event.path.split("."), event.value); break;
      case "landing-edit:add": addItem(event.list); break;
      case "landing-edit:item": itemAction(event.list, event.index, event.action); break;
      case "landing-edit:image": setPanel({ kind: "image", path: event.path, alt: event.alt, video: event.video }); break;
      case "landing-edit:product": setPanel({ kind: "product", id: event.id }); break;
      case "landing-edit:section": {
        const target = (event.section === "footer" ? "header" : event.section) as SectionId;
        if (event.action === "hide" && SECTIONS.some((item) => item.toggle === event.section)) { edit(["sections", event.section], false); setMessage(`${SETTINGS_TITLE[target]} is hidden. Turn it back on from the section list.`); }
        else setPanel({ kind: "settings", section: target });
        break;
      }
      case "landing-edit:key":
        if (event.key === "undo") undo(); else if (event.key === "redo") redo(); else shortcut.current();
        break;
    }
  }

  // Keyboard: Ctrl/Cmd + S saves a draft; Ctrl/Cmd + Z undoes outside text fields.
  const shortcut = useRef<() => void>(() => undefined);
  const history = useRef({ undo, redo });
  useEffect(() => {
    shortcut.current = () => { if (dirty && !saving && !productDirty && !productPending) void save(false); };
    history.current = { undo, redo };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const key = event.key.toLowerCase();
      const typing = event.target instanceof HTMLElement && (event.target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName));
      if (key === "s") { event.preventDefault(); shortcut.current(); }
      else if (!typing && key === "z") { event.preventDefault(); if (event.shiftKey) history.current.redo(); else history.current.undo(); }
      else if (!typing && key === "y") { event.preventDefault(); history.current.redo(); }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* ---------- Saving ---------- */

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
        const result = await apiSend<LandingRecord>(`/api/storefront/landing/${id}`, { content: parsed.data, revision: record.revision }, "PATCH");
        if (!result.ok) throw new Error(result.message);
        next = result.data; setRecord(next); setContent(parsed.data); setSavedJson(JSON.stringify(parsed.data));
        if (publish) {
          const published = await apiPost<LandingRecord>(`/api/storefront/landing/${id}/publish`, { revision: next.revision });
          if (!published.ok) throw new Error(published.message);
          next = published.data;
          // Refresh the live SSR landing page immediately after publish.
          void fetch("/api/revalidate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path: "/", id })
          }).catch(() => {});
        }
      }
      setRecord(next); setContent(parsed.data); setSavedJson(JSON.stringify(parsed.data));
      window.dispatchEvent(new Event("landing-content-changed"));
      setMessage(publish ? "Published. Visitors now see these changes." : "Draft saved.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to save."); }
    finally { setSaving(false); }
  }

  function discard() {
    apply(saved); setProductDrafts({}); setConfirmDiscard(false); setError("");
    setMessage("Changes discarded. Press Undo to get them back.");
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
      setMessage("Product saved to the live catalogue.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save product."); }
    finally { setProductPending(null); }
  }

  const page = content.page;
  const reviews = page.reviews;
  const siteHref = local ? `/themes/${id}` : "/";
  const currency = content.demoProducts[0]?.currency ?? "BDT";
  const featuredLive = catalogue.filter((product, index) => content.productIds.length ? content.productIds.includes(String(product.id)) : index < content.demoProducts.length);

  const status: Status = dirty || productDirty ? { tone: "amber", label: "Unsaved changes" }
    : record.published && JSON.stringify(record.content) === JSON.stringify(record.published) ? { tone: "green", label: "Published" }
    : record.content ? { tone: "blue", label: "Draft not published" }
    : { tone: "muted", label: "Using template content" };

  /* ---------- Option panels ---------- */

  function demoProductDetails(row: Row, update: (key: string, value: unknown) => void) {
    return <div className="grid gap-4 sm:grid-cols-2">
      <NumberField label={`Price (${String(row.currency ?? currency)})`} step="any" value={Number(row.priceMinor ?? 0) / 100} onChange={(value) => update("priceMinor", Math.max(0, Math.round(Number(value || 0) * 100)))} />
      <NumberField label="Original price" step="any" hint="Optional. Shown crossed out to show a discount." value={typeof row.compareAtPriceMinor === "number" ? row.compareAtPriceMinor / 100 : ""} onChange={(value) => update("compareAtPriceMinor", value === "" ? null : Math.max(0, Math.round(value * 100)))} />
      <NumberField label="Stock" value={Number(row.stock ?? 0)} onChange={(value) => update("stock", Math.max(0, Math.floor(Number(value || 0))))} />
      <label className="block space-y-1.5 text-xs font-medium"><span>Currency</span><input value={String(row.currency ?? "")} maxLength={3} onChange={(event) => update("currency", event.target.value.toUpperCase())} className={INPUT} /></label>
    </div>;
  }

  function liveProductEditor(product: Row) {
    const draft: Row = { ...product, imageUrl: (product.images as { key: string }[] | undefined)?.[0]?.key ?? "", ...productDrafts[String(product.id)] };
    const changed = Boolean(productDrafts[String(product.id)]);
    return <Group key={String(product.id)} title={String(product.name)} description="Changes here update your live catalogue when you press Save product.">
      <Fields values={draft} fields={LIVE_PRODUCT_FIELDS} change={(key, value) => editProduct(product, key, value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <NumberField label={`Price (${String(product.currency)})`} step="any" value={Number(draft.priceMinor) / 100} onChange={(value) => editProduct(product, "priceMinor", Math.round(Number(value || 0) * 100))} />
        <NumberField label="Stock" value={Number(draft.stock)} onChange={(value) => editProduct(product, "stock", Number(value || 0))} />
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {changed && <button type="button" onClick={() => setProductDrafts((previous) => { const rest = { ...previous }; delete rest[String(product.id)]; return rest; })} className="btn-ghost text-xs">Undo edits</button>}
        <button type="button" disabled={!changed || Boolean(productPending)} onClick={() => saveProduct(product)} className="btn-brand disabled:opacity-50">{productPending === product.id ? "Saving product…" : "Save product"}</button>
      </div>
    </Group>;
  }

  function productsSettings() {
    const productAdd = ADD.product(currency);
    if (local) return <ItemList title="Products on this page" noun="product" rows={content.demoProducts as Row[]} fields={DEMO_PRODUCT_FIELDS} max={12}
      summary={(row) => `${String(row.name ?? "")} · ${String(row.currency ?? currency)} ${(Number(row.priceMinor ?? 0) / 100).toFixed(2)}`}
      change={(rows) => edit(["demoProducts"], rows)} add={productAdd} details={demoProductDetails} />;
    return <>
      <Group title="Choose products" description="Pick the catalogue products to feature. With none picked, the page shows your first products.">
        {catalogue.length ? <div className="grid gap-2">{catalogue.map((product) => {
          const checked = content.productIds.includes(String(product.id));
          return <label key={String(product.id)} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition-colors ${checked ? "border-primary/50 bg-primary/5" : "border-border hover:bg-accent"}`}>
            <input type="checkbox" className="h-4 w-4" checked={checked} disabled={!checked && content.productIds.length >= 12} onChange={(event) => edit(["productIds"], event.target.checked ? [...content.productIds, String(product.id)] : content.productIds.filter((key) => key !== product.id))} />
            <span className="min-w-0 flex-1 truncate">{String(product.name)}</span>
          </label>;
        })}</div> : <p className="text-sm text-muted-foreground">Add products to your catalogue first.</p>}
      </Group>
      {featuredLive.map(liveProductEditor)}
    </>;
  }

  function sectionSettings(target: SectionId): React.ReactNode {
    switch (target) {
      case "design": return <>
        <Group title="Page layout" description="Your text, images and reviews stay the same when you switch."><LayoutPicker value={resolveLayout(page)} onChange={(layout) => edit(["page", "layout"], layout)} /></Group>
        <Group title="Brand colours"><BrandColours tokens={content.site.tokens} onChange={(tokens) => edit(["site", "tokens"], tokens)} /></Group>
        <Group title="Page language"><Select label="Language" className="max-w-xs [&>span:first-child]:sr-only" value={page.locale} onChange={(locale) => edit(["page", "locale"], locale)} options={[{ value: "en", label: "English" }, { value: "bn", label: "বাংলা (Bangla)" }]} /></Group>
      </>;
      case "header": case "footer": return <>
        <Group title="Store details"><Fields values={content.site} fields={HEADER_FIELDS} change={(key, value) => edit(["site", key], value)} /></Group>
        <Group title="Logo" description="Without a logo, your store name is shown instead."><ImageField label="Logo image" value={content.site.logoUrl} onChange={(value) => edit(["site", "logoUrl"], value)} aspect="aspect-[3/1]" optional /></Group>
        <Group title="Social links" description="Leave a link empty to hide that icon."><div className="grid gap-4 sm:grid-cols-2">{content.site.socialLinks.map((link, index) => <label key={link.network} className="block space-y-1.5 text-xs font-medium capitalize">{link.network === "x" ? "X (Twitter)" : link.network}<input type="url" value={link.url} placeholder={`https://${link.network}.com/yourpage`} onChange={(event) => edit(["site", "socialLinks", String(index), "url"], event.target.value)} className={`${INPUT} normal-case`} /></label>)}</div></Group>
        <MoreSettings><Fields values={content.site} fields={HEADER_MORE} change={(key, value) => edit(["site", key], value)} /></MoreSettings>
      </>;
      case "hero": return <>
        <Group title="Text"><Fields values={page} fields={HERO_FIELDS} change={(key, value) => edit(["page", key], value)} /></Group>
        <Group title="Image or video" description="The hero shows one at a time."><HeroMediaField image={page.image} alt={page.imageAlt} video={page.video ?? ""} onImage={(value) => edit(["page", "image"], value)} onAlt={(value) => edit(["page", "imageAlt"], value)} onVideo={(value) => edit(["page", "video"], value)} /></Group>
        <MoreSettings label="Image credit"><Fields values={page.imageCredit ?? { name: "", href: "" }} fields={CREDIT_FIELDS} change={(key, value) => edit(["page", "imageCredit"], { name: page.imageCredit?.name ?? "", href: page.imageCredit?.href ?? "", [key]: value })} /></MoreSettings>
      </>;
      case "products": return productsSettings();
      case "story": return <>
        <Group title="Text"><Fields values={page} fields={STORY_FIELDS} change={(key, value) => edit(["page", key], value)} /></Group>
        <Group title="Image"><ImageField label="Story image" value={page.storyImage ?? ""} alt={page.storyImageAlt} onChange={(value) => edit(["page", "storyImage"], value || undefined)} onAltChange={(value) => edit(["page", "storyImageAlt"], value)} optional /></Group>
      </>;
      case "features": return <ItemList title="Highlights" noun="highlight" rows={page.features} fields={FEATURE_FIELDS} max={30} summary={(row) => String(row.title ?? "")} change={(rows) => edit(["page", "features"], rows)} add={ADD.feature} />;
      case "faqs": return <>
        <Group title="Heading"><Fields values={page} fields={[f("faqTitle", "Section heading", { wide: true })]} change={(key, value) => edit(["page", key], value)} /></Group>
        <ItemList title="Questions" noun="question" rows={page.faqs} fields={FAQ_FIELDS} max={100} summary={(row) => String(row.question ?? "")} change={(rows) => edit(["page", "faqs"], rows)} add={ADD.faq} />
      </>;
      case "offer": return <>
        <Group title="Order section"><Fields values={page.offer} fields={OFFER_FIELDS} change={(key, value) => edit(["page", "offer", key], value)} /></Group>
        <MoreSettings label="Cart and message text"><Fields values={page.offer} fields={OFFER_MORE} change={(key, value) => edit(["page", "offer", key], value)} /></MoreSettings>
        <Group title="Products"><button type="button" className="btn-ghost text-xs" onClick={() => setPanel({ kind: "settings", section: "products" })}><ShoppingBag className="h-4 w-4" />Manage products</button></Group>
      </>;
      case "reviews": {
        if (!reviews) return <div className="rounded-2xl border border-dashed border-border p-8 text-center"><p className="text-sm text-muted-foreground">This page has no review section yet.</p>{reviewBase && <button type="button" className="btn-brand mt-4" onClick={() => edit(["page", "reviews"], reviewBase)}><Plus className="h-4 w-4" />Add a review section</button>}</div>;
        return <>
          <Group title="Heading"><Fields values={reviews} fields={REVIEW_SECTION_FIELDS} change={(key, value) => edit(["page", "reviews", key], value)} /></Group>
          <ItemList title="Written reviews" noun="review" rows={reviews.text} fields={REVIEW_FIELDS} max={100} add={ADD.review}
            summary={(row) => `${String(row.author ?? "")}${typeof row.rating === "number" ? ` · ${"★".repeat(Math.round(row.rating))}` : ""}`}
            change={(rows) => edit(["page", "reviews", "text"], rows)}
            details={(row, update) => <div className="flex flex-wrap items-center justify-between gap-3"><StarRating value={Number(row.rating ?? 0)} onChange={(value) => update("rating", value)} /><SampleSwitch checked={Boolean(row.sample)} onChange={(value) => update("sample", value)} /></div>} />
          <ItemList title="Video reviews" noun="video review" rows={reviews.videos} fields={VIDEO_FIELDS} max={100} add={ADD.video}
            summary={(row) => String(row.title || row.author || "")}
            change={(rows) => edit(["page", "reviews", "videos"], rows)}
            details={(row, update) => <><SampleSwitch checked={Boolean(row.sample)} onChange={(value) => update("sample", value)} /><MoreSettings label="Captions and transcript"><Fields values={row} fields={VIDEO_MORE} change={update} /></MoreSettings></>} />
          <MoreSettings label="Button and label text"><Fields values={reviews} fields={REVIEW_SECTION_MORE} change={(key, value) => edit(["page", "reviews", key], value)} /></MoreSettings>
        </>;
      }
    }
  }

  function panelContent(): { title: string; description?: string; body: React.ReactNode } | null {
    if (!panel) return null;
    if (panel.kind === "settings") return { title: SETTINGS_TITLE[panel.section], body: sectionSettings(panel.section) };
    if (panel.kind === "image") {
      const path = panel.path.split(".");
      const alt = panel.alt?.split(".");
      const video = panel.video?.split(".");
      if (video) return { title: "Hero image or video", description: "The hero shows an image or a video, one at a time.", body: <Group title="Image or video">
        <HeroMediaField image={String(getAt(content, path) ?? "")} alt={alt ? String(getAt(content, alt) ?? "") : ""} video={String(getAt(content, video) ?? "")}
          onImage={(value) => edit(path, value)} onAlt={(value) => { if (alt) edit(alt, value); }} onVideo={(value) => edit(video, value)} />
      </Group> };
      return { title: "Replace image", description: "Paste an image link or upload a photo.", body: <>
        <Group title="Image">
          <ImageField label="Image" value={String(getAt(content, path) ?? "")} alt={alt ? String(getAt(content, alt) ?? "") : undefined}
            onChange={(value) => edit(path, value || (panel.path === "page.storyImage" ? undefined : ""))}
            onAltChange={alt ? (value) => edit(alt, value) : undefined} optional={panel.path === "page.storyImage"} />
        </Group>
      </> };
    }
    if (panel.kind === "product") {
      if (local) {
        const index = content.demoProducts.findIndex((product) => product.id === panel.id);
        const row = content.demoProducts[index] as Row | undefined;
        if (!row) return { title: "Product", body: <p className="text-sm text-muted-foreground">This product is no longer on the page.</p> };
        const update = (key: string, value: unknown) => edit(["demoProducts", String(index), key], value);
        return { title: String(row.name), description: "Demo product shown on this page.", body: <Group title="Product details"><Fields values={row} fields={DEMO_PRODUCT_FIELDS} change={update} />{demoProductDetails(row, update)}</Group> };
      }
      const product = catalogue.find((item) => String(item.id) === panel.id);
      return { title: product ? String(product.name) : "Product", body: <>{product ? liveProductEditor(product) : <p className="text-sm text-muted-foreground">Product not found in your catalogue.</p>}<button type="button" className="btn-ghost text-xs" onClick={() => setPanel({ kind: "settings", section: "products" })}><ShoppingBag className="h-4 w-4" />Choose which products appear</button></> };
    }
    const config = LISTS[panel.list];
    const path = panel.list.split(".");
    const row = (getAt(content, path) as Row[] | undefined)?.[panel.index];
    if (!config || !row) return { title: "Item", body: <p className="text-sm text-muted-foreground">This item no longer exists.</p> };
    const update = (key: string, value: unknown) => edit([...path, String(panel.index), key], value);
    return { title: `${config.label} ${panel.index + 1}`, body: <Group title="Details">
      <Fields values={row} fields={config.fields} change={update} />
      {panel.list === "page.reviews.text" && <div className="flex flex-wrap items-center justify-between gap-3"><StarRating value={Number(row.rating ?? 0)} onChange={(value) => update("rating", value)} /><SampleSwitch checked={Boolean(row.sample)} onChange={(value) => update("sample", value)} /></div>}
      {panel.list === "page.reviews.videos" && <><SampleSwitch checked={Boolean(row.sample)} onChange={(value) => update("sample", value)} /><MoreSettings label="Captions and transcript"><Fields values={row} fields={VIDEO_MORE} change={update} /></MoreSettings></>}
    </Group> };
  }

  const openPanel = panelContent();
  // The real page: the store home when it shows this landing page, otherwise the page's theme site.
  const previewSrc = `${!local && id === String(ACTIVE_TEMPLATE_ID) && HOME_MODE === "landing" ? "/" : `/themes/${id}`}?preview=live`;

  return <div className="space-y-4">
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1">
        <Select label="Landing page" value={id} disabled={dirty || productDirty || saving} onChange={setId} className="w-full sm:w-72" options={LANDINGS.map((template) => ({ value: template.id, label: template.name, description: template.category }))} />
        {(dirty || productDirty) && <p className="text-[11px] text-muted-foreground">Save or discard your changes to switch pages.</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[status.tone]}`}>{status.label}</span>
        <div className="flex rounded-lg border border-border">
          <button type="button" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!past.length} onClick={undo} className="rounded-l-lg p-2 hover:bg-accent disabled:opacity-30"><Undo2 className="h-4 w-4" /></button>
          <button type="button" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!future.length} onClick={redo} className="rounded-r-lg border-l border-border p-2 hover:bg-accent disabled:opacity-30"><Redo2 className="h-4 w-4" /></button>
        </div>
        {record.content && !dirty && !productDirty && <Link href={`${siteHref}?preview=1`} target="_blank" rel="noopener noreferrer" className="btn-ghost text-xs">Open page<ExternalLink className="h-4 w-4" /></Link>}
      </div>
    </div>

    {error && <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 p-3 text-sm text-destructive"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
    {message && <p role="status" className="flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-accent p-3 text-sm">{message}{message.includes("Undo") && past.length > 0 && <button type="button" onClick={undo} className="shrink-0 font-semibold text-primary hover:underline">Undo</button>}</p>}

    {loading ? <p role="status" className="p-6 text-sm text-muted-foreground">Loading landing content…</p>
    : !loaded ? <div className="space-y-4 rounded-2xl border border-border bg-card p-6"><p className="text-sm text-muted-foreground">Sign in as an administrator to load live content, then reload this page.</p><div className="flex gap-2"><Link href="/login" className="btn-ghost">Sign in</Link><button type="button" onClick={() => window.location.reload()} className="btn-brand">Reload content</button></div></div>
    : <div className="grid gap-4 lg:grid-cols-[210px_minmax(0,1fr)]">
      <nav aria-label="Page sections" className="space-y-3 lg:sticky lg:top-4 lg:self-start">
        <ol className="flex gap-1 overflow-x-auto rounded-2xl border border-border bg-card p-1.5 lg:block lg:space-y-0.5">{SECTIONS.map((item) => {
          const active = item.id === section;
          const off = item.toggle ? !content.sections[item.toggle] : false;
          return <li key={item.id} className={`flex shrink-0 items-center gap-1 rounded-xl pr-1 ${active ? "bg-primary/10" : "hover:bg-accent"}`}>
            <button type="button" aria-current={active ? "true" : undefined} title={`Go to ${item.label}`} onClick={() => setSection(item.id)} className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm ${active ? "font-semibold text-primary" : off ? "text-muted-foreground" : "text-foreground"}`}>
              <item.icon className="h-4 w-4 shrink-0" />
              <span className={`min-w-0 flex-1 truncate ${off ? "line-through decoration-muted-foreground/50" : ""}`}>{item.label}</span>
              {dirtySections.has(item.id) && <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" aria-label="Unsaved changes" />}
            </button>
            {item.toggle && <Switch className="h-5 w-9 [&>span]:h-4 [&>span]:w-4 [&>span[data-state=checked]]:translate-x-4" checked={!off} onCheckedChange={(value) => edit(["sections", item.toggle!], value)} aria-label={`Show ${item.label} on the page`} />}
          </li>;
        })}</ol>
        <div className="grid gap-1 rounded-2xl border border-border bg-card p-1.5">
          {([["design", Palette, "Layout & colours"], ["products", ShoppingBag, "Products"], ["header", Settings2, "Store details"]] as const).map(([target, Icon, label]) => <button key={target} type="button" onClick={() => setPanel({ kind: "settings", section: target })} className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm hover:bg-accent">
            <Icon className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="flex-1">{label}</span>{dirtySections.has(target) && <span className="h-2 w-2 rounded-full bg-amber-500" aria-label="Unsaved changes" />}
          </button>)}
        </div>
      </nav>

      <LivePagePreview src={previewSrc} content={content} section={section} onEdit={onPageEdit} command={command} />
    </div>}

    {loaded && <div className="sticky bottom-0 z-20 flex flex-col gap-3 rounded-2xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between">
      <p className="min-w-0 text-xs text-muted-foreground" aria-live="polite">
        {dirty || productDirty
          ? <>Unsaved changes{dirtySections.size ? <> in <span className="font-medium text-foreground">{[...dirtySections].map((key) => SETTINGS_TITLE[key]).filter((value, index, all) => all.indexOf(value) === index).join(", ")}</span></> : ""}.{productDirty ? " Save your product edits before saving the page." : " Ctrl+S (⌘S) saves a draft."}</>
          : local ? "Theme demo: drafts and published content are saved in this browser." : "Drafts stay private until you publish."}
      </p>
      <div className="flex shrink-0 flex-wrap gap-2">
        <button type="button" disabled={(!dirty && !productDirty) || saving} onClick={() => setConfirmDiscard(true)} className="btn-ghost text-xs disabled:opacity-40"><RotateCcw className="h-4 w-4" />Discard</button>
        <button type="button" disabled={!dirty || saving || productDirty || Boolean(productPending)} onClick={() => save(false)} className="btn-ghost disabled:opacity-40"><Save className="h-4 w-4" />Save draft</button>
        <button type="button" disabled={saving || productDirty || Boolean(productPending) || (!dirty && status.tone === "green")} onClick={() => save(true)} className="btn-brand disabled:opacity-50">{saving ? "Saving…" : "Publish"}</button>
      </div>
    </div>}

    <Sheet open={Boolean(openPanel)} title={openPanel?.title ?? ""} description={openPanel?.description} onClose={() => setPanel(null)} width="max-w-xl">
      <div className="space-y-5 p-4 sm:p-6">{openPanel?.body}</div>
    </Sheet>
    <ConfirmDialog open={confirmDiscard} title="Discard changes?" body="Your page goes back to the last saved draft. Unsaved product edits are also cleared." confirmLabel="Discard changes" onConfirm={discard} onCancel={() => setConfirmDiscard(false)} />
  </div>;
}
