/**
 * Phone numbers at checkout: country dial codes and validation.
 * Uses libphonenumber-js (Google's libphonenumber data, MIT), "min" metadata.
 */
import {
  getCountries,
  getCountryCallingCode,
  isValidPhoneNumber,
  parsePhoneNumberFromString,
  type CountryCode
} from "libphonenumber-js/min";

/** Flag emoji from an ISO country code, e.g. "BD" -> 🇧🇩. */
export function flagEmoji(code: string): string {
  return code
    .toUpperCase()
    .replace(/./g, (char) => String.fromCodePoint(0x1f1e6 + char.charCodeAt(0) - 65));
}

function countryName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export type DialOption = { value: string; label: string; short: string };

/** Every country with its dial code. Bangladesh first, the rest by name. */
export const DIAL_OPTIONS: DialOption[] = (() => {
  const all = getCountries().map((code) => {
    const dial = `+${getCountryCallingCode(code)}`;
    return { value: code, label: `${flagEmoji(code)}  ${countryName(code)} (${dial})`, short: `${flagEmoji(code)} ${dial}`, name: countryName(code) };
  });
  all.sort((a, b) => (a.value === "BD" ? -1 : b.value === "BD" ? 1 : a.name.localeCompare(b.name)));
  return all.map(({ value, label, short }) => ({ value, label, short }));
})();

const SUPPORTED = new Set<string>(getCountries());

/** Digits of the dial code for a country, e.g. "BD" -> "880". Empty if unknown. */
export function getCountryDialCode(country: string): string {
  return SUPPORTED.has(country) ? getCountryCallingCode(country as CountryCode) : "";
}

export function isSupportedPhoneCountry(code: string): code is CountryCode {
  return SUPPORTED.has(code);
}

export function isValidPhoneFor(number: string, country: string): boolean {
  return isSupportedPhoneCountry(country) && isValidPhoneNumber(number, country);
}

/** "+880 1712 345678", or the raw input if it cannot be parsed yet. */
export function formatInternational(number: string, country: string): string {
  if (!number.trim()) return "";
  const parsed = isSupportedPhoneCountry(country) ? parsePhoneNumberFromString(number, country) : undefined;
  return parsed ? parsed.formatInternational() : number.trim();
}

/** E.164 form for the API, e.g. "+8801712345678". */
export function toE164(number: string, country: string): string | null {
  const parsed = isSupportedPhoneCountry(country) ? parsePhoneNumberFromString(number, country) : undefined;
  return parsed?.isValid() ? parsed.number : null;
}
