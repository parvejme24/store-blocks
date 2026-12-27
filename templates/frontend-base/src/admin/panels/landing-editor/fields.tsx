"use client";

import { useId, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Plus, Settings2, Star, Trash2, Undo2, X } from "lucide-react";

export const INPUT = "w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export type Row = Record<string, unknown>;
export type Values = Record<string, string>;

/** One editable text field, described in the owner's words rather than the schema's. */
export type FieldSpec = {
  key: string;
  label: string;
  hint?: string;
  placeholder?: string;
  multiline?: boolean;
  type?: "text" | "number" | "url" | "email" | "tel";
  required?: boolean;
  /** Starting value in an "add item" form. */
  initial?: string;
  /** Span both columns. Multiline fields always do. */
  wide?: boolean;
};

/** Character limits from landing-content.schema.ts, so owners see the limit before validation fails. */
const limitOf = (field: FieldSpec) => (field.type === "url" ? 2048 : field.multiline ? 5000 : 240);

export function TextField({ field, value, onChange, autoFocus }: { field: FieldSpec; value: string; onChange: (value: string) => void; autoFocus?: boolean }) {
  const id = useId();
  const max = limitOf(field);
  const showCount = value.length > max * 0.8;
  const common = {
    id,
    value,
    autoFocus,
    maxLength: max,
    placeholder: field.placeholder,
    "aria-describedby": field.hint ? `${id}-hint` : undefined,
    "aria-required": field.required || undefined,
    className: INPUT
  };
  return <div className={`min-w-0 space-y-1.5 ${field.multiline || field.wide ? "sm:col-span-2" : ""}`}>
    <label htmlFor={id} className="flex items-baseline justify-between gap-2 text-xs font-medium text-foreground">
      <span>{field.label}{field.required && <span className="text-destructive"> *</span>}</span>
      {showCount && <span className="tabular-nums text-muted-foreground">{value.length}/{max}</span>}
    </label>
    {field.multiline
      ? <textarea {...common} rows={3} onChange={(event) => onChange(event.target.value)} />
      : <input {...common} type={field.type ?? "text"} inputMode={field.type === "number" ? "decimal" : undefined} step={field.type === "number" ? "any" : undefined} onChange={(event) => onChange(event.target.value)} />}
    {field.hint && <p id={`${id}-hint`} className="text-[11px] leading-snug text-muted-foreground">{field.hint}</p>}
  </div>;
}

export function Fields({ values, fields, change }: { values: object; fields: FieldSpec[]; change: (key: string, value: string) => void }) {
  const record = values as Record<string, unknown>;
  return <div className="grid gap-4 sm:grid-cols-2">{fields.map((field) => <TextField key={field.key} field={field} value={String(record[field.key] ?? "")} onChange={(value) => change(field.key, value)} />)}</div>;
}

/** Rarely changed settings stay folded away so the main form stays short. */
export function MoreSettings({ label = "More settings", children }: { label?: string; children: React.ReactNode }) {
  return <details className="group rounded-xl border border-border">
    <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
      <Settings2 className="h-4 w-4" />{label}<ChevronDown className="ml-auto h-4 w-4 transition-transform group-open:rotate-180" />
    </summary>
    <div className="space-y-4 border-t border-border p-4">{children}</div>
  </details>;
}

export function StarRating({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <div role="radiogroup" aria-label="Rating" className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((star) => <button key={star} type="button" role="radio" aria-checked={Math.round(value) === star} aria-label={`${star} star${star > 1 ? "s" : ""}`} onClick={() => onChange(star)} className="rounded p-1 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Star className={`h-5 w-5 ${star <= value ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40"}`} />
    </button>)}
  </div>;
}

/** Inline form for adding one item: the owner types the content instead of getting placeholder text. */
export function AddItemForm({ fields, submitLabel, onAdd, onClose }: { fields: FieldSpec[]; submitLabel: string; onAdd: (values: Values) => void; onClose: () => void }) {
  const blank = () => Object.fromEntries(fields.map((field) => [field.key, field.initial ?? ""]));
  const [values, setValues] = useState<Values>(blank);
  const [error, setError] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const missing = fields.find((field) => field.required && !values[field.key]?.trim());
    if (missing) { setError(`${missing.label} is required.`); return; }
    const invalidNumber = fields.find((field) => field.type === "number" && values[field.key] && !Number.isFinite(Number(values[field.key])));
    if (invalidNumber) { setError(`${invalidNumber.label} must be a number.`); return; }
    onAdd(Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()])));
    setValues(blank()); setError("");
  }

  return <form onSubmit={submit} onKeyDown={(event) => { if (event.key === "Escape") onClose(); }} className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-3 sm:p-4">
    <div className="grid gap-3 sm:grid-cols-2">{fields.map((field, index) => <TextField key={field.key} field={field} autoFocus={index === 0} value={values[field.key] ?? ""} onChange={(value) => setValues((previous) => ({ ...previous, [field.key]: value }))} />)}</div>
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    <div className="flex flex-wrap justify-end gap-2">
      <button type="button" onClick={onClose} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent"><X className="h-3.5 w-3.5" />Done</button>
      <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"><Plus className="h-3.5 w-3.5" />{submitLabel}</button>
    </div>
  </form>;
}

export type AddSpec = { label: string; fields: FieldSpec[]; create: (values: Values) => Row };

const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

/** Fields for adding each kind of item, plus how typed values become a stored row. */
export const ADD = {
  feature: { label: "Add highlight", fields: [{ key: "title", label: "Title", required: true, placeholder: "e.g. 100% natural" }, { key: "body", label: "Description", multiline: true, placeholder: "Why this matters to the customer" }], create: (v: Values): Row => ({ title: v.title, body: v.body ?? "" }) },
  faq: { label: "Add question", fields: [{ key: "question", label: "Question", required: true, placeholder: "e.g. How long does delivery take?", wide: true }, { key: "answer", label: "Answer", multiline: true }], create: (v: Values): Row => ({ question: v.question, answer: v.answer ?? "" }) },
  review: { label: "Add review", fields: [{ key: "author", label: "Customer name", required: true }, { key: "rating", label: "Stars (1–5)", type: "number", initial: "5" }, { key: "quote", label: "What they said", required: true, multiline: true }], create: (v: Values): Row => ({ id: crypto.randomUUID(), author: v.author, quote: v.quote, rating: Math.min(5, Math.max(0, Math.round(Number(v.rating || 5)))), sample: false }) },
  video: { label: "Add video review", fields: [{ key: "author", label: "Customer name", required: true }, { key: "title", label: "Title" }, { key: "url", label: "YouTube or video link", type: "url", required: true, wide: true, placeholder: "https://youtube.com/watch?v=…" }, { key: "poster", label: "Thumbnail image link", type: "url", wide: true }], create: (v: Values): Row => ({ id: crypto.randomUUID(), author: v.author, title: v.title ?? "", url: v.url, poster: v.poster ?? "", sample: false }) },
  product: (currency: string): AddSpec => ({ label: "Add product", fields: [{ key: "name", label: "Product name", required: true }, { key: "price", label: `Price (${currency})`, type: "number", required: true }, { key: "stock", label: "Stock", type: "number", initial: "20" }, { key: "imageUrl", label: "Image link", type: "url" }], create: (v: Values): Row => ({ id: crypto.randomUUID(), name: v.name, slug: `${slugify(v.name ?? "") || "product"}-${Date.now().toString(36)}`, priceMinor: Math.max(0, Math.round(Number(v.price) * 100)), currency, stock: Math.max(0, Math.floor(Number(v.stock || 0))), imageUrl: v.imageUrl ?? "", imageAlt: v.name }) })
} satisfies Record<string, AddSpec | ((currency: string) => AddSpec)>;

/**
 * A list of items shown as collapsed rows: the owner sees every item at a glance and opens one to edit it.
 * Removing an item can be undone until the next change to the list.
 */
export function ItemList({ title, noun, rows, fields, summary, change, add, max, details }: {
  title: string;
  /** Singular name used in messages, e.g. "question". */
  noun: string;
  rows: Row[];
  fields: FieldSpec[];
  summary: (row: Row) => string;
  change: (rows: Row[]) => void;
  add: AddSpec;
  max?: number;
  /** Extra controls inside an open item, such as star ratings or prices. */
  details?: (row: Row, update: (key: string, value: unknown) => void) => React.ReactNode;
}) {
  const [adding, setAdding] = useState(rows.length === 0);
  const [open, setOpen] = useState<number | null>(null);
  const [removed, setRemoved] = useState<{ row: Row; index: number } | null>(null);
  const full = max !== undefined && rows.length >= max;

  function commit(next: Row[]) { setRemoved(null); change(next); }
  const update = (index: number) => (key: string, value: unknown) => commit(rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  function move(index: number, direction: number) {
    const next = [...rows];
    [next[index], next[index + direction]] = [next[index + direction]!, next[index]!];
    setOpen((current) => (current === index ? index + direction : current === index + direction ? index : current));
    commit(next);
  }
  function remove(index: number) {
    setOpen((current) => (current === index ? null : current !== null && current > index ? current - 1 : current));
    change(rows.filter((_, i) => i !== index));
    setRemoved({ row: rows[index]!, index });
  }
  function undo() {
    if (!removed) return;
    const next = [...rows]; next.splice(removed.index, 0, removed.row);
    change(next); setRemoved(null);
  }

  return <section className="space-y-3">
    <div className="flex items-center justify-between gap-3">
      <h3 className="text-sm font-semibold">{title} <span className="font-normal text-muted-foreground">({rows.length}{max ? ` of ${max}` : ""})</span></h3>
      {!adding && <button type="button" disabled={full} onClick={() => setAdding(true)} className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-40"><Plus className="h-3.5 w-3.5" />{add.label}</button>}
    </div>
    {adding && <AddItemForm fields={add.fields} submitLabel={add.label} onClose={() => setAdding(false)} onAdd={(values) => { if (!full) commit([...rows, add.create(values)]); }} />}
    {removed && <div role="status" className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs">
      <span className="min-w-0 truncate">Removed “{summary(removed.row) || noun}”.</span>
      <button type="button" onClick={undo} className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary hover:underline"><Undo2 className="h-3.5 w-3.5" />Undo</button>
    </div>}
    {rows.length === 0 && !adding && <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">No {noun}s yet.</p>}
    <ol className="space-y-2">{rows.map((row, index) => {
      const expanded = open === index;
      const label = summary(row) || `Untitled ${noun}`;
      return <li key={typeof row.id === "string" ? row.id : index} className={`rounded-xl border bg-card ${expanded ? "border-primary/40" : "border-border"}`}>
        <div className="flex items-center gap-1 p-1.5 pl-3">
          <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : index)} className="flex min-w-0 flex-1 items-center gap-2 rounded-lg py-1.5 text-left text-sm hover:text-primary">
            <span className="w-5 shrink-0 text-xs tabular-nums text-muted-foreground">{index + 1}.</span>
            <span className="min-w-0 flex-1 truncate font-medium">{label}</span>
            <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
          <button type="button" aria-label={`Move “${label}” up`} disabled={index === 0} onClick={() => move(index, -1)} className="rounded-md p-1.5 hover:bg-accent disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
          <button type="button" aria-label={`Move “${label}” down`} disabled={index === rows.length - 1} onClick={() => move(index, 1)} className="rounded-md p-1.5 hover:bg-accent disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
          <button type="button" aria-label={`Remove “${label}”`} onClick={() => remove(index)} className="rounded-md p-1.5 text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" /></button>
        </div>
        {expanded && <div className="space-y-4 border-t border-border p-4">
          <Fields values={row} fields={fields} change={update(index)} />
          {details?.(row, update(index))}
        </div>}
      </li>;
    })}</ol>
  </section>;
}
