/**
 * Email checks for checkout: a stricter format than "has an @", and a
 * "did you mean" hint for common typos in popular mail domains.
 */

/**
 * local@domain.tld: no spaces, no consecutive dots, a domain with at least one dot
 * and a 2+ letter top-level part (".com", ".com.bd", ".io").
 */
const EMAIL_PATTERN =
  /^(?!.*\.\.)[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+(?<!\.)@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/;

export const EMAIL_MAX_LENGTH = 254;

export function isValidEmail(value: string): boolean {
  const email = value.trim();
  if (!email || email.length > EMAIL_MAX_LENGTH) return false;
  const local = email.split("@")[0] ?? "";
  return local.length <= 64 && EMAIL_PATTERN.test(email);
}

/** Mail domains customers in Bangladesh use most, checked for near-miss typos. */
const POPULAR_DOMAINS = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com", "live.com", "ymail.com", "proton.me"];

/** Edit distance, allowing adjacent swaps ("gmial" -> "gmail" is 1). */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const row = d[i]!;
      row[j] = Math.min(d[i - 1]![j]! + 1, row[j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j]!, d[i - 2]![j - 2]! + 1);
      }
    }
  }
  return d[a.length]![b.length]!;
}

/**
 * Suggests a corrected address when the domain is one or two typos away from a
 * popular one, e.g. "nusrat@gmial.com" -> "nusrat@gmail.com". Returns null otherwise.
 */
export function suggestEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  const at = email.lastIndexOf("@");
  if (at < 1) return null;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (!domain || POPULAR_DOMAINS.includes(domain)) return null;

  let best: { domain: string; score: number } | null = null;
  for (const candidate of POPULAR_DOMAINS) {
    const score = distance(domain, candidate);
    if (score > 0 && score <= 2 && (!best || score < best.score)) best = { domain: candidate, score };
  }
  return best ? `${local}@${best.domain}` : null;
}
