"use client";

import { useEffect, useState } from "react";
import { bdDistricts, bdDivisions, bdUpazilas } from "./bd-address";

/**
 * Where the store delivers, set by the admin under Shipping -> Shipping areas and
 * applied at checkout (only these areas can be chosen).
 *
 * Demo storage: this browser's localStorage, one entry per theme site, so the admin
 * and the storefront of the same theme share it. A real store keeps this in the
 * shipping module's settings and serves it from the API; the shape stays the same.
 */
export type ShippingCoverage = {
  /** ISO country codes the store ships to. */
  countries: string[];
  /** Bangladesh: every upazila, or only these area keys (see areaKey). */
  bangladesh: "all" | string[];
};

export const DEFAULT_COVERAGE: ShippingCoverage = { countries: ["BD"], bangladesh: "all" };

const CHANGE_EVENT = "storeblocks-shipping-coverage";

/** Stable key for one upazila / thana. */
export function areaKey(division: string, district: string, upazila: string): string {
  return `${division}|${district}|${upazila}`;
}

/** Every upazila / thana key in Bangladesh. */
export function allAreaKeys(): string[] {
  return bdDivisions().flatMap((division) =>
    bdDistricts(division).flatMap((district) => bdUpazilas(division, district).map((upazila) => areaKey(division, district, upazila)))
  );
}

/** "default" for /themes/default/..., "store" for the main storefront. */
export function storeKeyFromPath(pathname: string): string {
  return pathname.match(/^\/themes\/([^/]+)/)?.[1] ?? "store";
}

function storageKey(storeKey: string) {
  return `storeblocks-shipping-areas-${storeKey}`;
}

function parse(raw: string | null): ShippingCoverage {
  if (!raw) return DEFAULT_COVERAGE;
  try {
    const value = JSON.parse(raw) as Partial<ShippingCoverage>;
    const countries = Array.isArray(value.countries) ? value.countries.filter((c): c is string => typeof c === "string") : DEFAULT_COVERAGE.countries;
    const bangladesh =
      value.bangladesh === "all"
        ? "all"
        : Array.isArray(value.bangladesh)
          ? value.bangladesh.filter((k): k is string => typeof k === "string")
          : "all";
    return { countries, bangladesh };
  } catch {
    return DEFAULT_COVERAGE;
  }
}

export function readCoverage(storeKey: string): ShippingCoverage {
  try {
    return parse(window.localStorage.getItem(storageKey(storeKey)));
  } catch {
    return DEFAULT_COVERAGE;
  }
}

export function writeCoverage(storeKey: string, coverage: ShippingCoverage): void {
  try {
    window.localStorage.setItem(storageKey(storeKey), JSON.stringify(coverage));
  } catch {
    // Storage blocked: the change still applies in this tab through the event below.
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { storeKey, coverage } }));
}

/**
 * Current coverage for a store, kept in sync with changes made in this tab and in
 * other tabs (e.g. the admin open beside the storefront). `ready` is false until
 * the saved value has been read, so the first render matches the server.
 */
export function useShippingCoverage(storeKey: string): { coverage: ShippingCoverage; ready: boolean } {
  const [state, setState] = useState<{ coverage: ShippingCoverage; ready: boolean }>({ coverage: DEFAULT_COVERAGE, ready: false });

  useEffect(() => {
    const load = () => setState({ coverage: readCoverage(storeKey), ready: true });
    load();
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey(storeKey)) load();
    };
    const onLocal = (event: Event) => {
      const detail = (event as CustomEvent<{ storeKey: string; coverage: ShippingCoverage }>).detail;
      if (detail?.storeKey === storeKey) setState({ coverage: detail.coverage, ready: true });
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(CHANGE_EVENT, onLocal);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CHANGE_EVENT, onLocal);
    };
  }, [storeKey]);

  return state;
}

/* ------------------------- Filtering for checkout ------------------------- */

/** Builds fast lookups for what the coverage allows in Bangladesh. */
export function coverageIndex(coverage: ShippingCoverage) {
  const all = coverage.bangladesh === "all";
  const keys = new Set(all ? [] : (coverage.bangladesh as string[]));
  const districtsWithAreas = new Set<string>();
  const divisionsWithAreas = new Set<string>();
  for (const key of keys) {
    const [division, district] = key.split("|");
    if (division && district) {
      divisionsWithAreas.add(division);
      districtsWithAreas.add(`${division}|${district}`);
    }
  }

  return {
    allOfBangladesh: all,
    shipsToBangladesh: coverage.countries.includes("BD") && (all || keys.size > 0),
    divisions: (): string[] => bdDivisions().filter((d) => all || divisionsWithAreas.has(d)),
    districts: (division: string): string[] => bdDistricts(division).filter((d) => all || districtsWithAreas.has(`${division}|${d}`)),
    upazilas: (division: string, district: string): string[] =>
      bdUpazilas(division, district).filter((u) => all || keys.has(areaKey(division, district, u))),
    covers: (division: string, district: string, upazila: string): boolean => all || keys.has(areaKey(division, district, upazila))
  };
}
