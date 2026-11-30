"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { AlertTriangle, Check, ChevronRight, MapPin, RotateCcw, Save, Search } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { COUNTRY_CODES, bdDistricts, bdDivisions, bdUpazilas, countryName } from "@/lib/bd-address";
import { flagEmoji } from "@/lib/phone";
import {
  allAreaKeys,
  areaKey,
  storeKeyFromPath,
  useShippingCoverage,
  writeCoverage,
  type ShippingCoverage
} from "@/lib/shipping-coverage";
import { BUTTON, INPUT, Panel } from "../ui/primitives";

type Mode = "all" | "selected";

/** Bangladesh as a tree, built once. */
const TREE = bdDivisions().map((division) => ({
  division,
  districts: bdDistricts(division).map((district) => ({
    district,
    upazilas: bdUpazilas(division, district).map((upazila) => ({ upazila, key: areaKey(division, district, upazila) }))
  }))
}));

const ALL_KEYS = allAreaKeys();

/** Checked state for a group of area keys: all, some (indeterminate) or none. */
function groupState(keys: string[], selected: Set<string>): { checked: boolean; indeterminate: boolean; count: number } {
  const count = keys.filter((key) => selected.has(key)).length;
  return { checked: count > 0 && count === keys.length, indeterminate: count > 0 && count < keys.length, count };
}

/**
 * Admin: where the store delivers. Checkout only offers the countries and the
 * Bangladesh divisions, districts and upazilas chosen here.
 */
export function ShippingAreasPanel() {
  const storeKey = storeKeyFromPath(usePathname());
  const { coverage, ready } = useShippingCoverage(storeKey);

  // Draft that the admin edits; saved with the Save button.
  const [countries, setCountries] = useState<string[]>(coverage.countries);
  const [mode, setMode] = useState<Mode>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const loadDraft = (from: ShippingCoverage) => {
    setCountries(from.countries);
    setMode(from.bangladesh === "all" ? "all" : "selected");
    setSelected(new Set(from.bangladesh === "all" ? ALL_KEYS : from.bangladesh));
  };

  useEffect(() => {
    if (ready) loadDraft(coverage);
  }, [ready, coverage]);

  const draft: ShippingCoverage = { countries, bangladesh: mode === "all" ? "all" : [...selected].sort() };
  const dirty = ready && JSON.stringify(draft) !== JSON.stringify(coverage);
  const shipsToBd = countries.includes("BD");
  const noBdAreas = shipsToBd && mode === "selected" && selected.size === 0;

  const save = () => {
    writeCoverage(storeKey, draft);
    setSavedAt(Date.now());
  };

  useEffect(() => {
    if (savedAt === null) return;
    const id = window.setTimeout(() => setSavedAt(null), 2500);
    return () => window.clearTimeout(id);
  }, [savedAt]);

  const toggleCountry = (code: string) =>
    setCountries((current) => (current.includes(code) ? current.filter((c) => c !== code) : [...current, code]));

  const setKeys = (keys: string[], on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      for (const key of keys) {
        if (on) next.add(key);
        else next.delete(key);
      }
      return next;
    });

  const toggleOpen = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Search narrows the tree and opens the matching branches.
  const q = query.trim().toLowerCase();
  const visibleTree = useMemo(() => {
    if (!q) return TREE;
    return TREE.map((d) => {
      const divisionHit = d.division.toLowerCase().includes(q);
      const districts = d.districts
        .map((dist) => {
          const districtHit = divisionHit || dist.district.toLowerCase().includes(q);
          const upazilas = districtHit ? dist.upazilas : dist.upazilas.filter((u) => u.upazila.toLowerCase().includes(q));
          return { ...dist, upazilas };
        })
        .filter((dist) => dist.upazilas.length > 0);
      return { ...d, districts };
    }).filter((d) => d.districts.length > 0);
  }, [q]);
  const isOpen = (id: string) => (q ? true : open.has(id));

  const summary = useMemo(() => {
    let divisions = 0;
    let districts = 0;
    for (const d of TREE) {
      let anyInDivision = false;
      for (const dist of d.districts) {
        if (dist.upazilas.some((u) => selected.has(u.key))) {
          districts++;
          anyInDivision = true;
        }
      }
      if (anyInDivision) divisions++;
    }
    return { divisions, districts, upazilas: selected.size };
  }, [selected]);

  return (
    <Panel
      title="Shipping areas"
      description="Customers can only choose these places at checkout. Changes apply as soon as you save."
      action={
        <div className="flex items-center gap-2">
          {dirty && (
            <button type="button" onClick={() => loadDraft(coverage)} className={BUTTON.secondary}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Discard
            </button>
          )}
          <button type="button" onClick={save} disabled={!dirty} className={`${BUTTON.primary} disabled:opacity-50`}>
            {savedAt ? <Check className="h-4 w-4" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
            {savedAt ? "Saved" : "Save areas"}
          </button>
        </div>
      }
    >
      {!ready ? (
        <div className="h-48 animate-pulse rounded-xl bg-muted" aria-busy="true" />
      ) : (
        <div className="space-y-6">
          {/* Countries */}
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Countries you ship to</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {COUNTRY_CODES.map((code) => (
                <label
                  key={code}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm transition-colors hover:bg-muted has-[button[data-state=checked]]:border-primary/50 has-[button[data-state=checked]]:bg-accent/60"
                >
                  <Checkbox checked={countries.includes(code)} onCheckedChange={() => toggleCountry(code)} />
                  <span aria-hidden="true">{flagEmoji(code)}</span>
                  <span className="truncate">{countryName(code)}</span>
                </label>
              ))}
            </div>
            {countries.length === 0 && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-destructive" role="alert">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Choose at least one country, or customers cannot check out.
              </p>
            )}
          </fieldset>

          {/* Bangladesh coverage */}
          {shipsToBd && (
            <fieldset className="space-y-3">
              <legend className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                Areas in Bangladesh
              </legend>

              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Bangladesh coverage">
                {(
                  [
                    { id: "all", title: "All of Bangladesh", body: "Every division, district and upazila." },
                    { id: "selected", title: "Selected areas", body: "Only the divisions, districts or upazilas you tick." }
                  ] as const
                ).map((option) => (
                  <label
                    key={option.id}
                    className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3.5 transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5"
                  >
                    <input
                      type="radio"
                      name="bd-coverage"
                      checked={mode === option.id}
                      onChange={() => setMode(option.id)}
                      className="mt-1 accent-[hsl(var(--primary))]"
                    />
                    <span>
                      <span className="block text-sm font-medium">{option.title}</span>
                      <span className="block text-xs text-muted-foreground">{option.body}</span>
                    </span>
                  </label>
                ))}
              </div>

              {mode === "selected" && (
                <div className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative sm:w-72">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                      <input
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search division, district or upazila"
                        aria-label="Search areas"
                        className={`${INPUT} pl-9`}
                      />
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <button type="button" onClick={() => setSelected(new Set(ALL_KEYS))} className="font-medium text-primary hover:underline">
                        Select all
                      </button>
                      <span className="text-border" aria-hidden="true">|</span>
                      <button type="button" onClick={() => setSelected(new Set())} className="font-medium text-muted-foreground hover:text-foreground hover:underline">
                        Clear
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground" aria-live="polite">
                    <span className="font-semibold text-foreground">{summary.divisions}</span> divisions ·{" "}
                    <span className="font-semibold text-foreground">{summary.districts}</span> districts ·{" "}
                    <span className="font-semibold text-foreground">{summary.upazilas}</span> upazilas / thanas selected
                  </p>

                  {noBdAreas && (
                    <p className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800" role="alert">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      No areas selected: customers cannot enter a Bangladesh address until you tick at least one.
                    </p>
                  )}

                  <ul className="max-h-[28rem] divide-y divide-border overflow-y-auto rounded-lg border border-border">
                    {visibleTree.length === 0 && <li className="p-4 text-center text-sm text-muted-foreground">No places match “{query}”.</li>}
                    {visibleTree.map((d) => {
                      const divisionKeys = d.districts.flatMap((dist) => dist.upazilas.map((u) => u.key));
                      const divState = groupState(divisionKeys, selected);
                      const divId = `div:${d.division}`;
                      return (
                        <li key={d.division}>
                          <div className="flex items-center gap-2 bg-muted/40 px-3 py-2.5">
                            <button
                              type="button"
                              onClick={() => toggleOpen(divId)}
                              aria-expanded={isOpen(divId)}
                              aria-label={`${isOpen(divId) ? "Collapse" : "Expand"} ${d.division}`}
                              className="flex h-6 w-6 items-center justify-center rounded hover:bg-muted"
                            >
                              <ChevronRight className={`h-4 w-4 transition-transform ${isOpen(divId) ? "rotate-90" : ""}`} aria-hidden="true" />
                            </button>
                            <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-sm font-semibold">
                              <Checkbox
                                checked={divState.checked}
                                indeterminate={divState.indeterminate}
                                onCheckedChange={() => setKeys(divisionKeys, !divState.checked)}
                                aria-label={`All of ${d.division} division`}
                              />
                              {d.division}
                            </label>
                            <span className="text-xs tabular-nums text-muted-foreground">
                              {divState.count}/{divisionKeys.length}
                            </span>
                          </div>

                          {isOpen(divId) && (
                            <ul className="divide-y divide-border/60">
                              {d.districts.map((dist) => {
                                const districtKeys = dist.upazilas.map((u) => u.key);
                                const distState = groupState(districtKeys, selected);
                                const distId = `dist:${d.division}|${dist.district}`;
                                return (
                                  <li key={dist.district} className="pl-6">
                                    <div className="flex items-center gap-2 px-3 py-2">
                                      <button
                                        type="button"
                                        onClick={() => toggleOpen(distId)}
                                        aria-expanded={isOpen(distId)}
                                        aria-label={`${isOpen(distId) ? "Collapse" : "Expand"} ${dist.district}`}
                                        className="flex h-6 w-6 items-center justify-center rounded hover:bg-muted"
                                      >
                                        <ChevronRight className={`h-3.5 w-3.5 transition-transform ${isOpen(distId) ? "rotate-90" : ""}`} aria-hidden="true" />
                                      </button>
                                      <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-sm font-medium">
                                        <Checkbox
                                          checked={distState.checked}
                                          indeterminate={distState.indeterminate}
                                          onCheckedChange={() => setKeys(districtKeys, !distState.checked)}
                                          aria-label={`All of ${dist.district} district`}
                                        />
                                        {dist.district}
                                      </label>
                                      <span className="text-xs tabular-nums text-muted-foreground">
                                        {distState.count}/{districtKeys.length}
                                      </span>
                                    </div>
                                    {isOpen(distId) && (
                                      <div className="grid grid-cols-1 gap-x-4 gap-y-1 px-3 pb-3 pl-14 sm:grid-cols-2 lg:grid-cols-3">
                                        {dist.upazilas.map((u) => (
                                          <label key={u.key} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-muted">
                                            <Checkbox checked={selected.has(u.key)} onCheckedChange={(on) => setKeys([u.key], on === true)} />
                                            <span className="truncate">{u.upazila}</span>
                                          </label>
                                        ))}
                                      </div>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </fieldset>
          )}
        </div>
      )}
    </Panel>
  );
}
