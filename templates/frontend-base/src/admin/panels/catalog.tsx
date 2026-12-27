"use client";

import { useRef, useState, useMemo } from "react";
import {
  Boxes,
  FolderTree,
  ImageIcon,
  Package,
  Plus,
  Star,
  Tag,
  MessageSquareText,
  Warehouse,
  Search,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  DollarSign,
  CheckCircle2,
  SlidersHorizontal,
  ExternalLink,
  Layers,
  ArrowUpDown,
  Sparkles,
  Check,
  ChevronDown
} from "lucide-react";
import { formatPrice } from "@/lib/format";
import { Select } from "@/components/ui/Select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import {
  brandSchema,
  categorySchema,
  fromMinor,
  formatKeywords,
  newId,
  parseKeywords,
  parseLines,
  PRODUCT_STATUS_OPTIONS,
  productSchema,
  toInt,
  toMinor,
  useEntityForm,
  VISIBILITY_OPTIONS
} from "../demo/schemas";
import { emptySeo, slugify, type DemoBrand, type DemoCategory, type DemoDataset, type DemoProduct, type DemoUpdate, type MediaImage, type ProductStatus } from "../demo/dataset";
import { BUTTON, ConfirmDialog, EmptyRow, EmptyState, Field, INPUT, Panel, Pill, RowActions, Sheet, SheetFooter, StatCard, Table, Td, TEXTAREA, Thumb, Toggle, Toolbar, Tr, type Tone } from "../ui/primitives";
import { GalleryUploader, ImageUploader } from "../ui/media";
import { SeoFields, seoToValues, valuesToSeo, type SeoValues } from "../ui/seo";

type SheetState = { mode: "new" } | { mode: "edit"; id: string } | null;

/* ============================ Products ============================ */

type ProductValues = SeoValues & {
  name: string;
  slug: string;
  sku: string;
  barcode: string;
  categoryId: string;
  brandId: string;
  shortDescription: string;
  description: string;
  highlights: string;
  price: string;
  compareAt: string;
  cost: string;
  taxRate: string;
  stock: string;
  reorderLevel: string;
  weightGrams: string;
  tags: string;
  status: ProductStatus;
  featured: boolean;
  images: MediaImage[];
};

function productToValues(p: DemoProduct | undefined, categories: DemoCategory[]): ProductValues {
  return {
    name: p?.name ?? "",
    slug: p?.slug ?? "",
    sku: p?.sku ?? "",
    barcode: p?.barcode ?? "",
    categoryId: p?.categoryId ?? categories[0]?.id ?? "",
    brandId: p?.brandId ?? "",
    shortDescription: p?.shortDescription ?? "",
    description: p?.description ?? "",
    highlights: p?.highlights.join("\n") ?? "",
    price: p ? fromMinor(p.priceMinor) : "",
    compareAt: p ? fromMinor(p.compareAtMinor) : "",
    cost: p ? fromMinor(p.costMinor) : "",
    taxRate: p ? String(p.taxRate) : "15",
    stock: p ? String(p.stock) : "0",
    reorderLevel: p ? String(p.reorderLevel) : "5",
    weightGrams: p ? String(p.weightGrams) : "0",
    tags: p ? formatKeywords(p.tags) : "",
    status: p?.status ?? "draft",
    featured: p?.featured ?? false,
    images: p?.images ?? [],
    ...(p ? seoToValues(p.seo) : { metaTitle: "", metaDescription: "", keywords: "", noindex: false })
  };
}

function ProductForm({
  existing,
  data,
  storeName,
  onSave,
  onCancel
}: {
  existing?: DemoProduct;
  data: DemoDataset;
  storeName: string;
  onSave: (product: DemoProduct) => void;
  onCancel: () => void;
}) {
  const form = useEntityForm(productToValues(existing, data.categories), productSchema);
  const { values, errors, set, patch, fail } = form;
  const slugTouched = useRef(Boolean(existing));
  const margin =
    values.price.trim() && Number(values.price) > 0 && values.cost.trim()
      ? Math.round(((Number(values.price) - Number(values.cost)) / Number(values.price)) * 100)
      : null;

  function onName(name: string) {
    patch({ name, ...(slugTouched.current ? {} : { slug: slugify(name) }) });
  }

  const submit = form.submit((v) => {
    const taken = data.products.some((p) => p.slug === v.slug.trim() && p.id !== existing?.id);
    if (taken) return fail("slug", "Another product already uses this URL slug.");
    const now = new Date().toISOString().slice(0, 10);
    onSave({
      id: existing?.id ?? newId("prod"),
      name: v.name.trim(),
      slug: v.slug.trim(),
      sku: v.sku.trim().toUpperCase(),
      barcode: v.barcode.trim(),
      categoryId: v.categoryId || null,
      brandId: v.brandId || null,
      shortDescription: v.shortDescription.trim(),
      description: v.description.trim(),
      highlights: parseLines(v.highlights),
      priceMinor: toMinor(v.price),
      compareAtMinor: v.compareAt.trim() ? toMinor(v.compareAt) : null,
      costMinor: toMinor(v.cost),
      taxRate: Number(v.taxRate) || 0,
      currency: existing?.currency ?? data.settings.currency,
      stock: toInt(v.stock),
      reorderLevel: toInt(v.reorderLevel),
      weightGrams: toInt(v.weightGrams),
      tags: parseKeywords(v.tags),
      images: v.images,
      status: v.status,
      featured: v.featured,
      seo: valuesToSeo(v),
      createdAt: existing?.createdAt ?? now
    });
  });

  const categoryOptions = data.categories.map((c) => ({ value: c.id, label: c.name }));
  const brandOptions = [{ value: "", label: "No brand" }, ...data.brands.map((b) => ({ value: b.id, label: b.name }))];

  return (
    <form onSubmit={submit} noValidate className="flex min-h-full flex-col">
      <div className="space-y-10 px-6 py-6">
        <FormSection title="Basics" description="What shoppers see first. The slug becomes the product URL.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Product name" error={errors.name} className="sm:col-span-2">
              <input value={values.name} onChange={(e) => onName(e.target.value)} className={INPUT} aria-invalid={!!errors.name} />
            </Field>
            <Field label="URL slug" error={errors.slug} hint="/products/…">
              <input
                value={values.slug}
                onChange={(e) => {
                  slugTouched.current = true;
                  set("slug", slugify(e.target.value));
                }}
                className={INPUT}
                aria-invalid={!!errors.slug}
              />
            </Field>
            <Field label="SKU" error={errors.sku} hint="Stock keeping unit">
              <input value={values.sku} onChange={(e) => set("sku", e.target.value)} className={`${INPUT} font-mono uppercase`} aria-invalid={!!errors.sku} />
            </Field>
            <Field control error={errors.categoryId}>
              <Select<string> label="Category" value={values.categoryId} options={categoryOptions} onChange={(v) => set("categoryId", v)} />
            </Field>
            <Field control error={errors.brandId}>
              <Select<string> label="Brand" value={values.brandId} options={brandOptions} onChange={(v) => set("brandId", v)} />
            </Field>
            <Field label="Barcode (EAN / GTIN)" error={errors.barcode} hint="Optional">
              <input value={values.barcode} onChange={(e) => set("barcode", e.target.value)} inputMode="numeric" className={`${INPUT} font-mono`} aria-invalid={!!errors.barcode} />
            </Field>
            <Field label="Tags" hint="Comma separated">
              <input value={values.tags} onChange={(e) => set("tags", e.target.value)} placeholder="gift, bestseller" className={INPUT} />
            </Field>
          </div>
          <Field label="Short description" error={errors.shortDescription} hint={`${values.shortDescription.length}/180`}>
            <textarea value={values.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} rows={2} className={TEXTAREA} />
          </Field>
          <Field label="Full description" error={errors.description}>
            <textarea value={values.description} onChange={(e) => set("description", e.target.value)} rows={5} className={TEXTAREA} />
          </Field>
          <Field label="Highlights" hint="One per line">
            <textarea value={values.highlights} onChange={(e) => set("highlights", e.target.value)} rows={3} className={TEXTAREA} placeholder={"100% cotton\nMachine washable"} />
          </Field>
        </FormSection>

        <FormSection title="Images" description="The first image is the primary photo in listings and search results.">
          <GalleryUploader value={values.images} onChange={(images) => set("images", images)} />
        </FormSection>

        <FormSection title="Pricing and tax" description="Shoppers pay the selling price. Cost and tax are used for margin and reports.">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label={`Price (${data.settings.currency})`} error={errors.price}>
              <input inputMode="decimal" value={values.price} onChange={(e) => set("price", e.target.value)} className={`${INPUT} tabular-nums`} aria-invalid={!!errors.price} />
            </Field>
            <Field label="Compare-at price" error={errors.compareAt} hint="Shown struck through">
              <input inputMode="decimal" value={values.compareAt} onChange={(e) => set("compareAt", e.target.value)} className={`${INPUT} tabular-nums`} aria-invalid={!!errors.compareAt} />
            </Field>
            <Field label="Cost price" error={errors.cost} hint={margin !== null ? `Margin ${margin}%` : "Internal"}>
              <input inputMode="decimal" value={values.cost} onChange={(e) => set("cost", e.target.value)} className={`${INPUT} tabular-nums`} aria-invalid={!!errors.cost} />
            </Field>
            <Field label="Tax rate (%)" error={errors.taxRate}>
              <input inputMode="decimal" value={values.taxRate} onChange={(e) => set("taxRate", e.target.value)} className={`${INPUT} tabular-nums`} aria-invalid={!!errors.taxRate} />
            </Field>
          </div>
        </FormSection>

        <FormSection title="Inventory and shipping">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Stock on hand" error={errors.stock}>
              <input inputMode="numeric" value={values.stock} onChange={(e) => set("stock", e.target.value)} className={`${INPUT} tabular-nums`} aria-invalid={!!errors.stock} />
            </Field>
            <Field label="Reorder at" error={errors.reorderLevel} hint="Low-stock alert">
              <input inputMode="numeric" value={values.reorderLevel} onChange={(e) => set("reorderLevel", e.target.value)} className={`${INPUT} tabular-nums`} aria-invalid={!!errors.reorderLevel} />
            </Field>
            <Field label="Weight (grams)" error={errors.weightGrams}>
              <input inputMode="numeric" value={values.weightGrams} onChange={(e) => set("weightGrams", e.target.value)} className={`${INPUT} tabular-nums`} aria-invalid={!!errors.weightGrams} />
            </Field>
          </div>
        </FormSection>

        <FormSection title="Visibility">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field control>
              <Select<ProductStatus>
                label="Status"
                value={values.status}
                options={PRODUCT_STATUS_OPTIONS.map((o) => ({ value: o.value, label: o.label, description: o.description }))}
                onChange={(v) => set("status", v)}
              />
            </Field>
            <div className="flex items-end">
              <Toggle checked={values.featured} onChange={(v) => set("featured", v)} label="Feature on the homepage" description="Shown in featured collections." />
            </div>
          </div>
        </FormSection>

        <FormSection title="Search engine optimisation" description="Controls how this product appears in Google and social previews.">
          <SeoFields
            values={values}
            onChange={patch}
            name={values.name}
            slug={values.slug}
            path="products"
            storeName={storeName}
            errors={errors}
          />
        </FormSection>
      </div>
      <SheetFooter>
        <button type="button" onClick={onCancel} className={BUTTON.secondary}>Cancel</button>
        <button type="submit" className={BUTTON.primary}>{existing ? "Save changes" : "Create product"}</button>
      </SheetFooter>
    </form>
  );
}

function FormSection({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function ProductsPanel({ data, update }: { data: DemoDataset; update: DemoUpdate }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [category, setCategory] = useState<string>("all");
  const [sheet, setSheet] = useState<SheetState>(null);
  const [pending, setPending] = useState<DemoProduct | null>(null);

  const categoryName = (id: string | null) => data.categories.find((c) => c.id === id)?.name ?? "Uncategorised";
  const brandName = (id: string | null) => data.brands.find((b) => b.id === id)?.name;
  const visible = data.products.filter(
    (p) =>
      (status === "all" || p.status === status) &&
      (category === "all" || p.categoryId === category) &&
      (p.name.toLowerCase().includes(query.toLowerCase()) || p.sku.toLowerCase().includes(query.toLowerCase()))
  );
  const active = data.products.filter((p) => p.status === "active").length;
  const drafts = data.products.filter((p) => p.status === "draft").length;
  const lowStock = data.products.filter((p) => p.stock <= p.reorderLevel).length;
  const editing = sheet?.mode === "edit" ? data.products.find((p) => p.id === sheet.id) : undefined;

  function save(product: DemoProduct) {
    update((d) => ({
      ...d,
      products: d.products.some((p) => p.id === product.id)
        ? d.products.map((p) => (p.id === product.id ? product : p))
        : [product, ...d.products]
    }));
    setSheet(null);
  }

  function remove(product: DemoProduct) {
    update((d) => ({ ...d, products: d.products.filter((p) => p.id !== product.id) }));
    setPending(null);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        <StatCard label="Products" value={String(data.products.length)} hint={`${active} active · ${drafts} draft`} icon={Package} />
        <StatCard label="Low or out of stock" value={String(lowStock)} hint="Needs reordering" icon={Warehouse} />
        <StatCard label="Categories" value={String(data.categories.length)} hint={`${data.categories.filter((c) => c.status === "active").length} visible`} icon={FolderTree} />
        <StatCard label="Brands" value={String(data.brands.length)} hint="Brand pages" icon={Tag} />
      </div>

      <Panel
        title="Products"
        description="Create, edit and remove products. Edits show on the storefront once saved."
        action={
          <button type="button" onClick={() => setSheet({ mode: "new" })} className={BUTTON.primary}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New product
          </button>
        }
      >
        <Toolbar search={query} onSearch={setQuery} placeholder="Search name or SKU">
          <div className="w-40">
            <Select<string>
              label="Status filter"
              value={status}
              options={[{ value: "all", label: "All statuses" }, ...PRODUCT_STATUS_OPTIONS.map((o) => ({ value: o.value, label: o.label }))]}
              onChange={setStatus}
            />
          </div>
          <div className="w-44">
            <Select<string>
              label="Category filter"
              value={category}
              options={[{ value: "all", label: "All categories" }, ...data.categories.map((c) => ({ value: c.id, label: c.name }))]}
              onChange={setCategory}
            />
          </div>
        </Toolbar>

        {data.products.length === 0 ? (
          <EmptyState icon={Package} title="No products yet" body="Add your first product to start selling." action={<button type="button" onClick={() => setSheet({ mode: "new" })} className={BUTTON.primary}>New product</button>} />
        ) : (
          <Table head={["Product", "Category", "Price", "Stock", "Status", ""]}>
            {visible.length === 0 && <EmptyRow colSpan={6}>No products match these filters.</EmptyRow>}
            {visible.map((p) => {
              const stockTone: Tone = p.stock === 0 ? "bad" : p.stock <= p.reorderLevel ? "warn" : "good";
              const statusTone: Tone = p.status === "active" ? "good" : p.status === "draft" ? "neutral" : "bad";
              return (
                <Tr key={p.id}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <Thumb src={p.images[0]?.url} alt={p.name} icon={ImageIcon} size="h-11 w-11" />
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 truncate font-medium">
                          {p.name}
                          {p.featured && <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" aria-label="Featured" />}
                        </p>
                        <p className="truncate font-mono text-xs text-muted-foreground">
                          {p.sku}
                          {brandName(p.brandId) ? ` · ${brandName(p.brandId)}` : ""}
                        </p>
                      </div>
                    </div>
                  </Td>
                  <Td className="text-muted-foreground">{categoryName(p.categoryId)}</Td>
                  <Td className="tabular-nums">
                    <span className="font-medium">{formatPrice(p.priceMinor, p.currency)}</span>
                    {p.compareAtMinor && <span className="block text-xs text-muted-foreground line-through">{formatPrice(p.compareAtMinor, p.currency)}</span>}
                  </Td>
                  <Td>
                    <Pill tone={stockTone}>{p.stock === 0 ? "Out" : `${p.stock} units`}</Pill>
                  </Td>
                  <Td>
                    <Pill tone={statusTone}>{p.status}</Pill>
                  </Td>
                  <Td className="w-20">
                    <RowActions name={p.name} onEdit={() => setSheet({ mode: "edit", id: p.id })} onDelete={() => setPending(p)} />
                  </Td>
                </Tr>
              );
            })}
          </Table>
        )}
      </Panel>

      <Sheet
        open={sheet !== null && (sheet.mode === "new" || !!editing)}
        title={sheet?.mode === "edit" ? `Edit ${editing?.name ?? "product"}` : "New product"}
        description="Fields marked with an error must be fixed before saving."
        onClose={() => setSheet(null)}
        width="max-w-3xl"
      >
        {sheet !== null && (
          <ProductForm
            key={sheet.mode === "edit" ? sheet.id : "new"}
            existing={editing}
            data={data}
            storeName={data.storeName}
            onSave={save}
            onCancel={() => setSheet(null)}
          />
        )}
      </Sheet>

      <ConfirmDialog
        open={pending !== null}
        title={`Delete ${pending?.name ?? "product"}?`}
        body="The product is removed from the catalogue and storefront. Past orders keep their item records."
        confirmLabel="Delete product"
        onConfirm={() => pending && remove(pending)}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}

/* ============================ Categories ============================ */

type CategoryValues = SeoValues & {
  name: string;
  slug: string;
  description: string;
  status: "active" | "hidden";
  sortOrder: string;
  image: MediaImage | null;
};

function CategoryForm({
  existing,
  data,
  storeName,
  onSave,
  onCancel
}: {
  existing?: DemoCategory;
  data: DemoDataset;
  storeName: string;
  onSave: (category: DemoCategory) => void;
  onCancel: () => void;
}) {
  const initial: CategoryValues = {
    name: existing?.name ?? "",
    slug: existing?.slug ?? "",
    description: existing?.description ?? "",
    status: existing?.status ?? "active",
    sortOrder: String(existing?.sortOrder ?? data.categories.length + 1),
    image: existing?.image ?? null,
    ...(existing ? seoToValues(existing.seo) : { metaTitle: "", metaDescription: "", keywords: "", noindex: false })
  };
  const form = useEntityForm(initial, categorySchema);
  const { values, errors, set, patch, fail } = form;
  const slugTouched = useRef(Boolean(existing));

  const submit = form.submit((v) => {
    if (data.categories.some((c) => c.slug === v.slug && c.id !== existing?.id)) return fail("slug", "Another category already uses this slug.");
    onSave({
      id: existing?.id ?? newId("cat"),
      name: v.name.trim(),
      slug: v.slug,
      description: v.description.trim(),
      image: v.image,
      seo: valuesToSeo(v),
      status: v.status,
      sortOrder: toInt(v.sortOrder)
    });
  });

  return (
    <form onSubmit={submit} noValidate className="flex min-h-full flex-col">
      <div className="space-y-10 px-6 py-6">
        <FormSection title="Category details">
          <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
            <Field label="Category name" error={errors.name}>
              <input
                value={values.name}
                onChange={(e) => patch({ name: e.target.value, ...(slugTouched.current ? {} : { slug: slugify(e.target.value) }) })}
                className={INPUT}
                aria-invalid={!!errors.name}
              />
            </Field>
            <Field label="Slug" error={errors.slug}>
              <input
                value={values.slug}
                onChange={(e) => {
                  slugTouched.current = true;
                  set("slug", slugify(e.target.value));
                }}
                className={INPUT}
                aria-invalid={!!errors.slug}
              />
            </Field>
          </div>
          <Field label="Description" error={errors.description}>
            <textarea value={values.description} onChange={(e) => set("description", e.target.value)} rows={3} className={TEXTAREA} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field control>
              <Select<"active" | "hidden"> label="Visibility" value={values.status} options={VISIBILITY_OPTIONS.map((o) => ({ value: o.value, label: o.label, description: o.description }))} onChange={(v) => set("status", v)} />
            </Field>
            <Field label="Sort order" error={errors.sortOrder} hint="Lower shows first">
              <input inputMode="numeric" value={values.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} className={`${INPUT} tabular-nums`} aria-invalid={!!errors.sortOrder} />
            </Field>
          </div>
        </FormSection>

        <FormSection title="Category image" description="Used on the category tile and the category page header.">
          <ImageUploader label="Category image" value={values.image} onChange={(image) => set("image", image)} aspect="aspect-[4/3]" hint="Landscape works best, 1600 × 1000 px" />
        </FormSection>

        <FormSection title="Search engine optimisation">
          <SeoFields values={values} onChange={patch} name={values.name} slug={values.slug} path="category" storeName={storeName} errors={errors} />
        </FormSection>
      </div>
      <SheetFooter>
        <button type="button" onClick={onCancel} className={BUTTON.secondary}>Cancel</button>
        <button type="submit" className={BUTTON.primary}>{existing ? "Save changes" : "Create category"}</button>
      </SheetFooter>
    </form>
  );
}

export function CategoriesPanel({ data, update }: { data: DemoDataset; update: DemoUpdate }) {
  const [sheet, setSheet] = useState<SheetState>(null);
  const [pending, setPending] = useState<DemoCategory | null>(null);
  const editing = sheet?.mode === "edit" ? data.categories.find((c) => c.id === sheet.id) : undefined;
  const countFor = (id: string) => data.products.filter((p) => p.categoryId === id).length;

  function save(category: DemoCategory) {
    update((d) => ({
      ...d,
      categories: d.categories.some((c) => c.id === category.id)
        ? d.categories.map((c) => (c.id === category.id ? category : c))
        : [...d.categories, category]
    }));
    setSheet(null);
  }

  const blocked = pending && countFor(pending.id) > 0 ? `${countFor(pending.id)} products are in this category. Move them to another category first.` : undefined;

  return (
    <Panel
      title="Categories"
      description="Group products for navigation, category pages and filters."
      action={
        <button type="button" onClick={() => setSheet({ mode: "new" })} className={BUTTON.primary}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New category
        </button>
      }
    >
      {data.categories.length === 0 ? (
        <EmptyState icon={FolderTree} title="No categories yet" body="Create categories to help shoppers find products." />
      ) : (
        <Table head={["Category", "Products", "Visibility", ""]}>
          {data.categories.map((c) => (
            <Tr key={c.id}>
              <Td>
                <div className="flex items-center gap-3">
                  <Thumb src={c.image?.url} alt={c.name} icon={FolderTree} size="h-11 w-16" />
                  <div className="min-w-0">
                    <p className="font-medium">{c.name}</p>
                    <p className="truncate font-mono text-xs text-muted-foreground">/{c.slug}</p>
                  </div>
                </div>
              </Td>
              <Td className="tabular-nums">{countFor(c.id)}</Td>
              <Td>
                <Pill tone={c.status === "active" ? "good" : "neutral"}>{c.status === "active" ? "Visible" : "Hidden"}</Pill>
              </Td>
              <Td className="w-20">
                <RowActions name={c.name} onEdit={() => setSheet({ mode: "edit", id: c.id })} onDelete={() => setPending(c)} />
              </Td>
            </Tr>
          ))}
        </Table>
      )}

      <Sheet
        open={sheet !== null && (sheet.mode === "new" || !!editing)}
        title={sheet?.mode === "edit" ? `Edit ${editing?.name ?? "category"}` : "New category"}
        onClose={() => setSheet(null)}
        width="max-w-2xl"
      >
        {sheet !== null && (
          <CategoryForm key={sheet.mode === "edit" ? sheet.id : "new"} existing={editing} data={data} storeName={data.storeName} onSave={save} onCancel={() => setSheet(null)} />
        )}
      </Sheet>

      <ConfirmDialog
        open={pending !== null}
        title={`Delete ${pending?.name ?? "category"}?`}
        body="Shoppers will no longer see this category. Its products are not deleted."
        confirmLabel="Delete category"
        blockedReason={blocked}
        onConfirm={() => {
          if (pending) update((d) => ({ ...d, categories: d.categories.filter((c) => c.id !== pending.id) }));
          setPending(null);
        }}
        onCancel={() => setPending(null)}
      />
    </Panel>
  );
}

/* ============================ Brands ============================ */

type BrandValues = SeoValues & {
  name: string;
  slug: string;
  description: string;
  website: string;
  status: "active" | "hidden";
  logo: MediaImage | null;
};

function BrandForm({
  existing,
  data,
  storeName,
  onSave,
  onCancel
}: {
  existing?: DemoBrand;
  data: DemoDataset;
  storeName: string;
  onSave: (brand: DemoBrand) => void;
  onCancel: () => void;
}) {
  const initial: BrandValues = {
    name: existing?.name ?? "",
    slug: existing?.slug ?? "",
    description: existing?.description ?? "",
    website: existing?.website ?? "",
    status: existing?.status ?? "active",
    logo: existing?.logo ?? null,
    ...(existing ? seoToValues(existing.seo) : { metaTitle: "", metaDescription: "", keywords: "", noindex: false })
  };
  const form = useEntityForm(initial, brandSchema);
  const { values, errors, set, patch, fail } = form;
  const slugTouched = useRef(Boolean(existing));

  const submit = form.submit((v) => {
    if (data.brands.some((b) => b.slug === v.slug && b.id !== existing?.id)) return fail("slug", "Another brand already uses this slug.");
    onSave({
      id: existing?.id ?? newId("brand"),
      name: v.name.trim(),
      slug: v.slug,
      description: v.description.trim(),
      website: v.website.trim(),
      logo: v.logo,
      seo: valuesToSeo(v),
      status: v.status
    });
  });

  return (
    <form onSubmit={submit} noValidate className="flex min-h-full flex-col">
      <div className="space-y-10 px-6 py-6">
        <FormSection title="Brand details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Brand name" error={errors.name}>
              <input
                value={values.name}
                onChange={(e) => patch({ name: e.target.value, ...(slugTouched.current ? {} : { slug: slugify(e.target.value) }) })}
                className={INPUT}
                aria-invalid={!!errors.name}
              />
            </Field>
            <Field label="Slug" error={errors.slug}>
              <input
                value={values.slug}
                onChange={(e) => {
                  slugTouched.current = true;
                  set("slug", slugify(e.target.value));
                }}
                className={INPUT}
                aria-invalid={!!errors.slug}
              />
            </Field>
            <Field label="Website" error={errors.website} hint="Optional">
              <input value={values.website} onChange={(e) => set("website", e.target.value)} placeholder="https://" className={INPUT} aria-invalid={!!errors.website} />
            </Field>
            <Field control>
              <Select<"active" | "hidden"> label="Visibility" value={values.status} options={VISIBILITY_OPTIONS.map((o) => ({ value: o.value, label: o.label, description: o.description }))} onChange={(v) => set("status", v)} />
            </Field>
          </div>
          <Field label="About the brand" error={errors.description}>
            <textarea value={values.description} onChange={(e) => set("description", e.target.value)} rows={3} className={TEXTAREA} />
          </Field>
        </FormSection>

        <FormSection title="Logo" description="Shown on brand pages and product cards.">
          <ImageUploader label="Brand logo" value={values.logo} onChange={(logo) => set("logo", logo)} aspect="aspect-[3/2]" hint="Transparent PNG works best" />
        </FormSection>

        <FormSection title="Search engine optimisation">
          <SeoFields values={values} onChange={patch} name={values.name} slug={values.slug} path="brands" storeName={storeName} errors={errors} />
        </FormSection>
      </div>
      <SheetFooter>
        <button type="button" onClick={onCancel} className={BUTTON.secondary}>Cancel</button>
        <button type="submit" className={BUTTON.primary}>{existing ? "Save changes" : "Create brand"}</button>
      </SheetFooter>
    </form>
  );
}

export function BrandsPanel({ data, update }: { data: DemoDataset; update: DemoUpdate }) {
  const [sheet, setSheet] = useState<SheetState>(null);
  const [pending, setPending] = useState<DemoBrand | null>(null);
  const editing = sheet?.mode === "edit" ? data.brands.find((b) => b.id === sheet.id) : undefined;
  const countFor = (id: string) => data.products.filter((p) => p.brandId === id).length;

  function save(brand: DemoBrand) {
    update((d) => ({
      ...d,
      brands: d.brands.some((b) => b.id === brand.id) ? d.brands.map((b) => (b.id === brand.id ? brand : b)) : [...d.brands, brand]
    }));
    setSheet(null);
  }

  return (
    <Panel
      title="Brands"
      description="Brand pages, logos and brand filters on the storefront."
      action={
        <button type="button" onClick={() => setSheet({ mode: "new" })} className={BUTTON.primary}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New brand
        </button>
      }
    >
      {data.brands.length === 0 ? (
        <EmptyState icon={Tag} title="No brands yet" body="Add brands to create brand pages and filters." />
      ) : (
        <Table head={["Brand", "Products", "Visibility", ""]}>
          {data.brands.map((b) => (
            <Tr key={b.id}>
              <Td>
                <div className="flex items-center gap-3">
                  <Thumb src={b.logo?.url} alt={b.name} icon={Tag} size="h-10 w-10" />
                  <div className="min-w-0">
                    <p className="font-medium">{b.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{b.website || "No website"}</p>
                  </div>
                </div>
              </Td>
              <Td className="tabular-nums">{countFor(b.id)}</Td>
              <Td>
                <Pill tone={b.status === "active" ? "good" : "neutral"}>{b.status === "active" ? "Visible" : "Hidden"}</Pill>
              </Td>
              <Td className="w-20">
                <RowActions name={b.name} onEdit={() => setSheet({ mode: "edit", id: b.id })} onDelete={() => setPending(b)} />
              </Td>
            </Tr>
          ))}
        </Table>
      )}

      <Sheet
        open={sheet !== null && (sheet.mode === "new" || !!editing)}
        title={sheet?.mode === "edit" ? `Edit ${editing?.name ?? "brand"}` : "New brand"}
        onClose={() => setSheet(null)}
        width="max-w-2xl"
      >
        {sheet !== null && (
          <BrandForm key={sheet.mode === "edit" ? sheet.id : "new"} existing={editing} data={data} storeName={data.storeName} onSave={save} onCancel={() => setSheet(null)} />
        )}
      </Sheet>

      <ConfirmDialog
        open={pending !== null}
        title={`Delete ${pending?.name ?? "brand"}?`}
        body={`The brand page is removed. ${pending ? countFor(pending.id) : 0} products keep their other details and lose this brand.`}
        confirmLabel="Delete brand"
        onConfirm={() => {
          if (pending) {
            update((d) => ({
              ...d,
              brands: d.brands.filter((b) => b.id !== pending.id),
              products: d.products.map((p) => (p.brandId === pending.id ? { ...p, brandId: null } : p))
            }));
          }
          setPending(null);
        }}
        onCancel={() => setPending(null)}
      />
    </Panel>
  );
}

/* ============================ Inventory ============================ */

function ProductInventorySheet({
  product,
  data,
  update,
  onClose
}: {
  product: DemoProduct | null;
  data: DemoDataset;
  update: DemoUpdate;
  onClose: () => void;
}) {
  const [stock, setStock] = useState<number>(() => product?.stock ?? 0);
  const [reorderLevel, setReorderLevel] = useState<number>(() => product?.reorderLevel ?? 5);
  const [price, setPrice] = useState<string>(() => (product ? fromMinor(product.priceMinor) : ""));
  const [compareAt, setCompareAt] = useState<string>(() => (product?.compareAtMinor !== null && product?.compareAtMinor !== undefined ? fromMinor(product.compareAtMinor) : ""));
  const [cost, setCost] = useState<string>(() => (product ? fromMinor(product.costMinor) : ""));
  const [note, setNote] = useState<string>("");
  const [saved, setSaved] = useState(false);

  // Sync state if product changes
  const [lastProductId, setLastProductId] = useState<string | null>(product?.id ?? null);
  if (product && product.id !== lastProductId) {
    setLastProductId(product.id);
    setStock(product.stock);
    setReorderLevel(product.reorderLevel);
    setPrice(fromMinor(product.priceMinor));
    setCompareAt(product.compareAtMinor !== null ? fromMinor(product.compareAtMinor) : "");
    setCost(fromMinor(product.costMinor));
    setNote("");
  }

  if (!product) return null;

  const category = data.categories.find((c) => c.id === product.categoryId)?.name ?? "Uncategorised";
  const brand = data.brands.find((b) => b.id === product.brandId)?.name ?? "Store Brand";

  const currentPriceMinor = toMinor(price);
  const compareAtMinor = compareAt.trim() ? toMinor(compareAt) : null;
  const costMinor = toMinor(cost);

  // Profit & Margin calculations
  const unitProfitMinor = Math.max(0, currentPriceMinor - costMinor);
  const marginPercent = currentPriceMinor > 0 ? Math.round((unitProfitMinor / currentPriceMinor) * 100) : 0;

  // Price trend calculation (compare previous price to high/current price)
  const hasPreviousPrice = compareAtMinor !== null && compareAtMinor > 0;
  const priceDiffMinor = hasPreviousPrice ? currentPriceMinor - compareAtMinor : 0;
  const priceDiffPercent = hasPreviousPrice && compareAtMinor ? Math.round((Math.abs(priceDiffMinor) / compareAtMinor) * 100) : 0;
  const isPriceIncreased = priceDiffMinor > 0;
  const isPriceDiscounted = priceDiffMinor < 0;

  function adjustStock(delta: number) {
    setStock((prev) => Math.max(0, prev + delta));
  }

  function handleSave() {
    update((d) => ({
      ...d,
      products: d.products.map((p) =>
        p.id === product?.id
          ? {
              ...p,
              stock: Math.max(0, stock),
              reorderLevel: Math.max(0, reorderLevel),
              priceMinor: currentPriceMinor,
              compareAtMinor: compareAtMinor,
              costMinor: costMinor
            }
          : p
      )
    }));
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 500);
  }

  const tone: Tone = stock === 0 ? "bad" : stock <= reorderLevel ? "warn" : "good";
  const stockStatusLabel = stock === 0 ? "Out of Stock" : stock <= reorderLevel ? "Low Stock Warning" : "In Stock";

  return (
    <Sheet
      open={true}
      title="Product Inventory & Price Details"
      description="Manage live stock on hand, price tiers (previous vs current high price), unit cost, and reorder levels."
      onClose={onClose}
      width="max-w-xl"
    >
      <div className="space-y-6 p-4 sm:p-6">
        {/* Product Quick Header Card */}
        <div className="flex items-start gap-4 rounded-xl border border-border bg-card p-4">
          <Thumb src={product.images[0]?.url} alt={product.name} icon={ImageIcon} size="h-12 w-12" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Pill tone={tone}>{stockStatusLabel}</Pill>
              <span className="font-mono text-xs text-muted-foreground">{product.sku}</span>
            </div>
            <h3 className="mt-1 font-semibold leading-tight text-foreground">{product.name}</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">{category} · {brand}</p>
          </div>
        </div>

        {/* Stock Level Control */}
        <div className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-semibold text-sm text-foreground flex items-center gap-2">
                <Boxes className="h-4 w-4 text-primary" /> Stock on Hand
              </h4>
              <p className="text-xs text-muted-foreground">Adjust current quantity available for shoppers</p>
            </div>
            <div className="text-right">
              <span className="font-mono text-2xl font-bold tabular-nums text-foreground">{stock}</span>
              <span className="ml-1 text-xs text-muted-foreground">units</span>
            </div>
          </div>

          {/* Quick Delta Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs text-muted-foreground font-medium mr-1">Quick adjust:</span>
            {[-10, -5, -1, 1, 5, 10, 50].map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() => adjustStock(delta)}
                disabled={delta < 0 && stock <= 0}
                className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-accent disabled:opacity-30"
              >
                {delta > 0 ? `+${delta}` : delta}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-1.5">Direct Stock Count</label>
              <input
                type="number"
                min="0"
                value={stock}
                onChange={(e) => setStock(Math.max(0, parseInt(e.target.value) || 0))}
                className={INPUT}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-1.5">Reorder Alert Level</label>
              <input
                type="number"
                min="0"
                value={reorderLevel}
                onChange={(e) => setReorderLevel(Math.max(0, parseInt(e.target.value) || 0))}
                className={INPUT}
              />
            </div>
          </div>

          {/* Valuation Mini Card */}
          <div className="grid grid-cols-2 gap-2 rounded-lg bg-accent/40 p-3 text-xs">
            <div>
              <span className="text-muted-foreground">Stock Value (at cost):</span>
              <p className="font-semibold tabular-nums text-foreground">{formatPrice(stock * costMinor, data.settings.currency)}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Retail Potential:</span>
              <p className="font-semibold tabular-nums text-foreground">{formatPrice(stock * currentPriceMinor, data.settings.currency)}</p>
            </div>
          </div>
        </div>

        {/* Pricing & Previous Price Management */}
        <div className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
          <div>
            <h4 className="font-semibold text-sm text-foreground flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-emerald-600" /> Price & Cost Management
            </h4>
            <p className="text-xs text-muted-foreground">
              Manage current selling price, original/previous price, and supplier cost
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1.5">
                Current Selling Price ({data.settings.currency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0.00"
                className={INPUT}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground block mb-1.5 flex items-center justify-between">
                <span>Previous / Compare Price</span>
                <span className="text-[10px] text-muted-foreground">(Optional)</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={compareAt}
                onChange={(e) => setCompareAt(e.target.value)}
                placeholder="e.g. 180.00"
                className={INPUT}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground block mb-1.5">
              Cost Price per Unit ({data.settings.currency})
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder="0.00"
              className={INPUT}
            />
            <p className="mt-1 text-[11px] text-muted-foreground">Used for calculating unit gross margin and stock valuation.</p>
          </div>

          {/* Previous Price vs Current Price Insights */}
          {hasPreviousPrice && (
            <div className={`rounded-lg p-3 text-xs border ${isPriceIncreased ? "border-sky-500/30 bg-sky-500/10 text-sky-950 dark:text-sky-200" : isPriceDiscounted ? "border-amber-500/30 bg-amber-500/10 text-amber-950 dark:text-amber-200" : "border-border bg-accent/40 text-muted-foreground"}`}>
              <div className="flex items-center gap-2 font-medium">
                {isPriceIncreased ? (
                  <>
                    <TrendingUp className="h-4 w-4 text-sky-600 shrink-0" />
                    <span>Price Increased (+{priceDiffPercent}%): Collected from previous price {formatPrice(compareAtMinor, data.settings.currency)} to current higher price {formatPrice(currentPriceMinor, data.settings.currency)}.</span>
                  </>
                ) : isPriceDiscounted ? (
                  <>
                    <TrendingDown className="h-4 w-4 text-amber-600 shrink-0" />
                    <span>Shopper Discount (-{priceDiffPercent}%): Strike-through previous price {formatPrice(compareAtMinor, data.settings.currency)} reduced to {formatPrice(currentPriceMinor, data.settings.currency)}.</span>
                  </>
                ) : (
                  <span>Current selling price matches the previous price reference.</span>
                )}
              </div>
            </div>
          )}

          {/* Unit Profit & Margin Badge */}
          <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 p-3 text-xs">
            <div>
              <span className="text-muted-foreground">Unit Gross Profit:</span>
              <p className="font-semibold text-foreground text-sm tabular-nums">
                {formatPrice(unitProfitMinor, data.settings.currency)}
              </p>
            </div>
            <div className="text-right">
              <span className="text-muted-foreground">Gross Profit Margin:</span>
              <p className="font-semibold text-emerald-600 text-sm tabular-nums">
                {marginPercent}%
              </p>
            </div>
          </div>

          {/* Price Adjustment Reason Note */}
          <div>
            <label className="text-xs font-medium text-muted-foreground block mb-1.5">
              Price Adjustment Note / Sourcing Log
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Sourced new batch, collected previous price to higher retail price."
              className={INPUT}
            />
          </div>
        </div>
      </div>

      <SheetFooter>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-accent"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          {saved ? (
            <>
              <CheckCircle2 className="h-4 w-4" /> Saved!
            </>
          ) : (
            "Save Inventory & Pricing"
          )}
        </button>
      </SheetFooter>
    </Sheet>
  );
}

export function InventoryPanel({ data, update }: { data: DemoDataset; update: DemoUpdate }) {
  const [selectedProduct, setSelectedProduct] = useState<DemoProduct | null>(null);
  const [search, setSearch] = useState("");
  const [filterTab, setFilterTab] = useState<"all" | "low" | "out" | "in">("all");
  const [sortBy, setSortBy] = useState<"stock-asc" | "stock-desc" | "price-desc" | "margin-desc" | "name">("stock-asc");

  const units = data.products.reduce((sum, p) => sum + p.stock, 0);
  const valueCost = data.products.reduce((sum, p) => sum + p.stock * p.costMinor, 0);
  const valueRetail = data.products.reduce((sum, p) => sum + p.stock * p.priceMinor, 0);
  const out = data.products.filter((p) => p.stock === 0).length;
  const low = data.products.filter((p) => p.stock > 0 && p.stock <= p.reorderLevel).length;
  const inStock = data.products.filter((p) => p.stock > p.reorderLevel).length;

  const categoryName = (id: string | null) => data.categories.find((c) => c.id === id)?.name ?? "Uncategorised";

  function adjust(id: string, delta: number, e?: React.MouseEvent) {
    if (e) e.stopPropagation();
    update((d) => ({
      ...d,
      products: d.products.map((p) => (p.id === id ? { ...p, stock: Math.max(0, p.stock + delta) } : p))
    }));
  }

  // Filter & Sort
  const filteredProducts = useMemo(() => {
    return data.products
      .filter((p) => {
        // Tab filter
        if (filterTab === "low") {
          if (!(p.stock > 0 && p.stock <= p.reorderLevel)) return false;
        } else if (filterTab === "out") {
          if (p.stock !== 0) return false;
        } else if (filterTab === "in") {
          if (p.stock <= p.reorderLevel) return false;
        }

        // Search filter
        if (search.trim()) {
          const q = search.toLowerCase();
          const cat = categoryName(p.categoryId).toLowerCase();
          return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || cat.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "stock-asc") return a.stock - b.stock;
        if (sortBy === "stock-desc") return b.stock - a.stock;
        if (sortBy === "price-desc") return b.priceMinor - a.priceMinor;
        if (sortBy === "margin-desc") {
          const marginA = a.priceMinor > 0 ? (a.priceMinor - a.costMinor) / a.priceMinor : 0;
          const marginB = b.priceMinor > 0 ? (b.priceMinor - b.costMinor) / b.priceMinor : 0;
          return marginB - marginA;
        }
        return a.name.localeCompare(b.name);
      });
  }, [data.products, filterTab, search, sortBy]);

  return (
    <div className="space-y-6">
      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        <StatCard label="Units on hand" value={String(units)} icon={Boxes} />
        <StatCard label="Stock at cost" value={formatPrice(valueCost, data.settings.currency)} hint="Total purchase cost" icon={Warehouse} />
        <StatCard label="Retail potential" value={formatPrice(valueRetail, data.settings.currency)} hint="Revenue if all sold" icon={DollarSign} />
        <StatCard label="Low & Out of stock" value={`${low} low · ${out} out`} hint="Need reordering" icon={Warehouse} />
      </div>

      <Panel
        title="Inventory & Price Management"
        description="Click any product row to open the sidebar drawer for stock adjustments, previous vs high price tracking, and margin calculator."
      >
        {/* Search & Filter Toolbar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-2 border-b border-border/60">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilterTab("all")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${filterTab === "all" ? "bg-primary text-primary-foreground" : "bg-card border border-border hover:bg-accent"}`}
            >
              All ({data.products.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab("low")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${filterTab === "low" ? "bg-amber-500 text-white" : "bg-card border border-border text-amber-600 dark:text-amber-400 hover:bg-accent"}`}
            >
              Low Stock ({low})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab("out")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${filterTab === "out" ? "bg-rose-500 text-white" : "bg-card border border-border text-rose-600 dark:text-rose-400 hover:bg-accent"}`}
            >
              Out of Stock ({out})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab("in")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${filterTab === "in" ? "bg-emerald-600 text-white" : "bg-card border border-border text-emerald-600 dark:text-emerald-400 hover:bg-accent"}`}
            >
              In Stock ({inStock})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative min-w-[200px]">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search products or SKU..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`${INPUT} pl-8 py-1.5 text-xs`}
              />
            </div>
            <div className="w-48 shrink-0">
              <Select<"stock-asc" | "stock-desc" | "price-desc" | "margin-desc" | "name">
                label="Sort inventory"
                value={sortBy}
                className="[&>span:first-child]:sr-only"
                options={[
                  { value: "stock-asc", label: "Stock: Low to High" },
                  { value: "stock-desc", label: "Stock: High to Low" },
                  { value: "price-desc", label: "Price: High to Low" },
                  { value: "margin-desc", label: "Margin: High to Low" },
                  { value: "name", label: "Name A–Z" }
                ]}
                onChange={setSortBy}
              />
            </div>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <EmptyState
            icon={Boxes}
            title="No matching products"
            body="No inventory items matched your active filter or search query."
          />
        ) : (
          <Table head={["Product", "Category", "Selling Price", "Previous / Compare", "Cost & Margin", "On Hand", "Status", ""]}>
            {filteredProducts.map((p) => {
              const tone: Tone = p.stock === 0 ? "bad" : p.stock <= p.reorderLevel ? "warn" : "good";
              const label = p.stock === 0 ? "Out" : p.stock <= p.reorderLevel ? "Reorder" : "In stock";
              const unitProfit = Math.max(0, p.priceMinor - p.costMinor);
              const margin = p.priceMinor > 0 ? Math.round((unitProfit / p.priceMinor) * 100) : 0;
              const hasCompare = p.compareAtMinor !== null && p.compareAtMinor > 0;
              const isPriceUp = hasCompare && p.priceMinor > p.compareAtMinor!;

              return (
                <Tr
                  key={p.id}
                  onClick={() => setSelectedProduct(p)}
                  className="cursor-pointer transition-colors hover:bg-accent/50 group"
                >
                  <Td className="min-w-[14rem]">
                    <div className="flex items-center gap-3">
                      <Thumb src={p.images[0]?.url} alt={p.name} icon={ImageIcon} size="h-10 w-10" />
                      <div>
                        <p className="font-medium text-foreground group-hover:text-primary transition-colors flex items-center gap-1.5">
                          {p.name}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">{p.sku}</p>
                      </div>
                    </div>
                  </Td>

                  <Td className="text-muted-foreground text-xs">{categoryName(p.categoryId)}</Td>

                  <Td className="tabular-nums font-semibold text-foreground">
                    {formatPrice(p.priceMinor, data.settings.currency)}
                  </Td>

                  <Td className="tabular-nums text-xs">
                    {hasCompare && p.compareAtMinor !== null ? (
                      <div className="flex items-center gap-1.5">
                        <span className="line-through text-muted-foreground">
                          {formatPrice(p.compareAtMinor, data.settings.currency)}
                        </span>
                        {isPriceUp ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-sky-600 bg-sky-50 dark:bg-sky-950/60 px-1.5 py-0.5 rounded">
                            <TrendingUp className="h-3 w-3" /> Higher
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-600 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded">
                            <TrendingDown className="h-3 w-3" /> Sale
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted-foreground/60">—</span>
                    )}
                  </Td>

                  <Td className="tabular-nums text-xs">
                    <p className="text-muted-foreground">{formatPrice(p.costMinor, data.settings.currency)} cost</p>
                    <p className="font-medium text-emerald-600 text-[11px]">{margin}% margin</p>
                  </Td>

                  <Td className="tabular-nums font-bold text-foreground">
                    <div className="inline-flex items-center gap-2">
                      <span>{p.stock}</span>
                      <span className="text-[11px] font-normal text-muted-foreground">(alert at {p.reorderLevel})</span>
                    </div>
                  </Td>

                  <Td>
                    <Pill tone={tone}>{label}</Pill>
                  </Td>

                  <Td className="w-32 text-right">
                    <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={(e) => adjust(p.id, -1, e)}
                        disabled={p.stock === 0}
                        aria-label={`Remove one ${p.name}`}
                        className="h-7 w-7 rounded-lg border border-border text-xs transition-colors hover:bg-accent disabled:opacity-40"
                      >
                        −
                      </button>
                      <button
                        type="button"
                        onClick={(e) => adjust(p.id, 1, e)}
                        aria-label={`Add one ${p.name}`}
                        className="h-7 w-7 rounded-lg border border-border text-xs transition-colors hover:bg-accent"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(p)}
                        className="inline-flex items-center gap-1 rounded-lg border border-primary/30 bg-primary/10 px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground ml-1"
                      >
                        Manage <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </Table>
        )}
      </Panel>

      {/* Right Slide-over Sidebar Drawer */}
      {selectedProduct && (
        <ProductInventorySheet
          key={selectedProduct.id}
          product={selectedProduct}
          data={data}
          update={update}
          onClose={() => setSelectedProduct(null)}
        />
      )}
    </div>
  );
}

/* ============================ Reviews ============================ */

function ReviewEditForm({
  review,
  productName,
  onSave,
  onCancel
}: {
  review: DemoDataset["reviews"][number];
  productName: string;
  onSave: (next: DemoDataset["reviews"][number]) => void;
  onCancel: () => void;
}) {
  const [author, setAuthor] = useState(review.author);
  const [rating, setRating] = useState(review.rating);
  const [comment, setComment] = useState(review.comment);
  const [approved, setApproved] = useState(review.approved);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    onSave({
      ...review,
      author: author.trim() || review.author,
      rating: Math.min(5, Math.max(1, rating)),
      comment: comment.trim(),
      approved
    });
  }

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col">
      <div className="space-y-4 px-4 py-6 sm:px-6">
        <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5 text-sm">
          <p className="text-xs text-muted-foreground">Product</p>
          <p className="font-semibold text-foreground">{productName}</p>
        </div>
        <Field label="Reviewer name">
          <input value={author} onChange={(e) => setAuthor(e.target.value)} className={INPUT} />
        </Field>
        <Field label="Rating">
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                aria-label={`Set rating to ${star} out of 5`}
                className={`text-2xl leading-none transition-transform hover:scale-110 ${star <= rating ? "text-amber-500" : "text-muted-foreground/30"}`}
              >
                ★
              </button>
            ))}
            <span className="ml-2 text-xs text-muted-foreground">{rating} / 5</span>
          </div>
        </Field>
        <Field label="Review comment">
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={4} className={TEXTAREA} />
        </Field>
        <Toggle
          checked={approved}
          onChange={setApproved}
          label="Approved (visible on storefront)"
          description="Pending reviews stay hidden from shoppers until approved."
        />
      </div>
      <SheetFooter>
        <button type="button" onClick={onCancel} className={BUTTON.secondary}>Cancel</button>
        <button type="submit" className={BUTTON.primary}>Save review</button>
      </SheetFooter>
    </form>
  );
}

export function ReviewsPanel({ data, update }: { data: DemoDataset; update: DemoUpdate }) {
  const [pending, setPending] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const productName = (id: string) => data.products.find((p) => p.id === id)?.name ?? "Deleted product";
  const waiting = data.reviews.filter((r) => !r.approved).length;
  const average = data.reviews.length ? (data.reviews.reduce((s, r) => s + r.rating, 0) / data.reviews.length).toFixed(1) : "–";
  const editing = data.reviews.find((r) => r.id === editingId);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
        <StatCard label="Average rating" value={average} icon={Star} />
        <StatCard label="Awaiting approval" value={String(waiting)} hint="Hidden from shoppers" icon={MessageSquareText} />
        <StatCard label="Total reviews" value={String(data.reviews.length)} icon={MessageSquareText} />
      </div>
      <Panel title="Reviews" description="Approve reviews before they appear on product pages.">
        {data.reviews.length === 0 ? (
          <EmptyState icon={MessageSquareText} title="Nothing to moderate" body="New reviews wait here for approval." />
        ) : (
          <Table head={["Product", "Rating", "Review", "Status", ""]}>
            {data.reviews.map((r) => (
              <Tr key={r.id}>
                <Td className="min-w-[12rem]">
                  <p className="font-medium">{productName(r.productId)}</p>
                  <p className="text-xs text-muted-foreground">{r.author} · {r.createdAt}</p>
                </Td>
                <Td>
                  <span className="text-amber-500" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}</span>
                  <span className="text-muted-foreground/40">{"★".repeat(5 - r.rating)}</span>
                </Td>
                <Td className="min-w-[14rem] text-muted-foreground">{r.comment}</Td>
                <Td label="Status" className="lg:whitespace-nowrap">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label={`Change status for review by ${r.author}`}
                        className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
                          r.approved
                            ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400"
                            : "border-amber-500/30 bg-amber-500/12 text-amber-700 hover:bg-amber-500/20 dark:text-amber-400"
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${r.approved ? "bg-emerald-500" : "bg-amber-500"}`} aria-hidden="true" />
                        <span>{r.approved ? "Approved" : "Pending"}</span>
                        <ChevronDown className="h-3 w-3 opacity-70" aria-hidden="true" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-36">
                      {[
                        { value: true, label: "Approved", dot: "bg-emerald-500" },
                        { value: false, label: "Pending", dot: "bg-amber-500" }
                      ].map((opt) => (
                        <DropdownMenuItem
                          key={opt.label}
                          onSelect={() =>
                            update((d) => ({
                              ...d,
                              reviews: d.reviews.map((x) => (x.id === r.id ? { ...x, approved: opt.value } : x))
                            }))
                          }
                          className="flex cursor-pointer items-center justify-between gap-2 text-xs font-medium"
                        >
                          <span className="flex items-center gap-2">
                            <span className={`h-2 w-2 rounded-full ${opt.dot}`} aria-hidden="true" />
                            {opt.label}
                          </span>
                          {r.approved === opt.value && <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </Td>
                <Td className="w-20">
                  <RowActions name={`review by ${r.author}`} onEdit={() => setEditingId(r.id)} onDelete={() => setPending(r.id)} />
                </Td>
              </Tr>
            ))}
          </Table>
        )}
      </Panel>
      <Sheet
        open={!!editing}
        title={editing ? `Edit review by ${editing.author}` : "Edit review"}
        description={editing ? `${productName(editing.productId)} · ${editing.createdAt}` : undefined}
        onClose={() => setEditingId(null)}
        width="max-w-xl"
      >
        {editing && (
          <ReviewEditForm
            key={editing.id}
            review={editing}
            productName={productName(editing.productId)}
            onSave={(next) => {
              update((d) => ({ ...d, reviews: d.reviews.map((r) => (r.id === next.id ? next : r)) }));
              setEditingId(null);
            }}
            onCancel={() => setEditingId(null)}
          />
        )}
      </Sheet>
      <ConfirmDialog
        open={pending !== null}
        title="Delete this review?"
        body="The review is removed permanently. The product rating is recalculated."
        confirmLabel="Delete review"
        onConfirm={() => {
          if (pending) update((d) => ({ ...d, reviews: d.reviews.filter((r) => r.id !== pending) }));
          setPending(null);
        }}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}

export function CatalogPanel({ feature, data, update }: { feature: "products" | "categories" | "brands" | "inventory" | "reviews"; data: DemoDataset; update: DemoUpdate }) {
  switch (feature) {
    case "products":
      return <ProductsPanel data={data} update={update} />;
    case "categories":
      return <CategoriesPanel data={data} update={update} />;
    case "brands":
      return <BrandsPanel data={data} update={update} />;
    case "inventory":
      return <InventoryPanel data={data} update={update} />;
    case "reviews":
      return <ReviewsPanel data={data} update={update} />;
  }
}

