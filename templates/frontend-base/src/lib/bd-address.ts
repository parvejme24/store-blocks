/**
 * Bangladesh address data for checkout: division -> district -> upazila / metropolitan thana.
 *
 * Source: @bangladeshi/bangladesh-address (MIT), pinned to 2.1.0. That release's
 * package "main" points to a file that does not exist, so we read its JSON data
 * directly. If you upgrade the package, check these two paths still exist.
 * Villages are not covered by any lightweight dataset, so the checkout asks for
 * village / area as text.
 */
import upazilaData from "@bangladeshi/bangladesh-address/build/src/json/bd-upazila.json";
import thanaData from "@bangladeshi/bangladesh-address/build/src/json/bd-thana.json";

type UpazilaRow = { upazila: string; district: string; division: string };
type ThanaRow = { thana: string; district: string; division: string };

const byName = (a: string, b: string) => a.localeCompare(b);

/** division -> district -> sorted upazila and city-thana names */
const TREE = new Map<string, Map<string, Set<string>>>();

function add(division: string, district: string, area: string) {
  let districts = TREE.get(division);
  if (!districts) TREE.set(division, (districts = new Map()));
  let areas = districts.get(district);
  if (!areas) districts.set(district, (areas = new Set()));
  areas.add(area);
}

for (const row of upazilaData as UpazilaRow[]) add(row.division, row.district, row.upazila);
// Metropolitan thanas (e.g. Mohammadpur, Gulshan) are where most city customers live.
for (const row of thanaData as ThanaRow[]) add(row.division, row.district, row.thana);

export function bdDivisions(): string[] {
  return [...TREE.keys()].sort(byName);
}

export function bdDistricts(division: string): string[] {
  return [...(TREE.get(division)?.keys() ?? [])].sort(byName);
}

export function bdUpazilas(division: string, district: string): string[] {
  return [...(TREE.get(division)?.get(district) ?? [])].sort(byName);
}

/** True when the three names form a real division / district / upazila path. */
export function isValidBdArea(division: string, district: string, upazila: string): boolean {
  return TREE.get(division)?.get(district)?.has(upazila) ?? false;
}

/**
 * Countries offered at checkout. Bangladesh is the default; other countries use
 * free-text region and city fields. Names are shown in English via Intl.DisplayNames.
 */
export const COUNTRY_CODES = [
  "BD", "IN", "NP", "BT", "LK", "MV", "PK", "MM",
  "MY", "SG", "AE", "SA", "QA", "KW", "OM", "BH",
  "GB", "US", "CA", "AU", "IT", "DE", "FR", "JP"
] as const;

export function countryName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
