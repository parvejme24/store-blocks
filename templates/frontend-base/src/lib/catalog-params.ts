/** Products page filters, kept in the URL. Shared by the server page and the client controls. */
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Award, Star } from "lucide-react";

export const SORT_OPTIONS = [
  { value: "featured", label: "Featured", icon: Award },
  { value: "price-asc", label: "Price: low to high", icon: ArrowUpNarrowWide },
  { value: "price-desc", label: "Price: high to low", icon: ArrowDownWideNarrow },
  { value: "rating", label: "Top rated", icon: Star }
] as const;
export type SortKey = (typeof SORT_OPTIONS)[number]["value"];

export type CatalogParams = { category?: string; q?: string; min?: number; max?: number; sort: SortKey };

/** Builds the products URL for a set of filters, leaving out defaults. */
export function catalogHref(path: string, params: CatalogParams): string {
  const search = new URLSearchParams();
  if (params.category) search.set("category", params.category);
  if (params.q) search.set("q", params.q);
  if (params.min !== undefined) search.set("min", String(params.min));
  if (params.max !== undefined) search.set("max", String(params.max));
  if (params.sort !== "featured") search.set("sort", params.sort);
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

/** Reads filters from the page's search params; invalid values are ignored. */
export function parseCatalogParams(raw: { category?: string; q?: string; min?: string; max?: string; sort?: string }): CatalogParams {
  const num = (value?: string) => {
    if (!value || !/^\d{1,9}$/.test(value)) return undefined;
    return Number(value);
  };
  const sort = SORT_OPTIONS.some((option) => option.value === raw.sort) ? (raw.sort as SortKey) : "featured";
  const q = raw.q?.trim().slice(0, 80) || undefined;
  return { category: raw.category || undefined, q, min: num(raw.min), max: num(raw.max), sort };
}
