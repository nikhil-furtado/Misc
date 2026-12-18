// Integer-only text building blocks: digit grouping, compact units with rounding before the unit is chosen, numbers
// in words and ordinals. Nothing here calls Intl, so server and browser produce the same bytes.
import { divRound } from "./money";

export type Grouping = "indian" | "international";

/** "1234567" -> "12,34,567" (indian) or "1,234,567" (international). Digits only; leading zeros dropped. */
export function groupDigits(digits: string, grouping: Grouping, separator = ","): string {
  const d = digits.replace(/^0+(?=\d)/, "");
  if (d.length <= 3) return d;
  const last3 = d.slice(-3);
  const size = grouping === "indian" ? 2 : 3;
  const groups: string[] = [];
  let head = d.slice(0, -3);
  while (head.length > size) {
    groups.unshift(head.slice(-size));
    head = head.slice(0, -size);
  }
  if (head.length > 0) groups.unshift(head);
  return `${groups.join(separator)}${separator}${last3}`;
}

interface Unit {
  readonly size: bigint;
  readonly suffix: string;
}
const INDIAN_UNITS: readonly Unit[] = [{ size: 100_000n, suffix: "L" }, { size: 10_000_000n, suffix: "Cr" }];
const INTERNATIONAL_UNITS: readonly Unit[] = [
  { size: 1_000n, suffix: "K" },
  { size: 1_000_000n, suffix: "M" },
  { size: 1_000_000_000n, suffix: "B" },
  { size: 1_000_000_000_000n, suffix: "T" },
];

export interface NumberStyle {
  readonly grouping: Grouping;
  readonly group: string;
  readonly decimal: string;
}

/** Scaled integer (value × 10^places) as grouped text with trailing zeros of the fraction dropped. */
function scaledText(scaled: bigint, places: number, style: NumberStyle, keepZeros: boolean): string {
  const digits = scaled.toString().padStart(places + 1, "0");
  const whole = groupDigits(places === 0 ? digits : digits.slice(0, -places), style.grouping, style.group);
  const fracRaw = places === 0 ? "" : digits.slice(-places);
  const frac = keepZeros ? fracRaw : fracRaw.replace(/0+$/, "");
  return frac === "" ? whole : `${whole}${style.decimal}${frac}`;
}

/**
 * Compact text for a non-negative amount of minor units: whole units under the first unit, then one decimal of lakh
 * and crore (indian) or K/M/B/T. The value is rounded at the current unit BEFORE the next unit is considered, so
 * 99,99,999.50 is "1 Cr" and never "100 L", while 95,00,000 stays "95 L".
 */
export function compactText(absMinor: bigint, minorPerUnit: bigint, style: NumberStyle): string {
  const units = style.grouping === "indian" ? INDIAN_UNITS : INTERNATIONAL_UNITS;
  let scaled = divRound(absMinor, minorPerUnit); // whole units, 0 places
  let places = 0;
  let chosen: Unit | null = null;
  for (const unit of units) {
    // The rounded value at the current level, in whole units (scaled / 10^places × size of the current unit).
    const currentSize = chosen ? chosen.size : 1n;
    if (scaled * currentSize < unit.size * 10n ** BigInt(places)) break;
    chosen = unit;
    places = 1;
    scaled = divRound(absMinor * 10n, unit.size * minorPerUnit);
  }
  const body = scaledText(scaled, places, style, false);
  return chosen ? `${body} ${chosen.suffix}` : body;
}

/** A non-negative scaled integer as plain grouped text with exactly `places` fraction digits. */
export function fixedText(scaled: bigint, places: number, style: NumberStyle, keepZeros = true): string {
  return scaledText(scaled, places, style, keepZeros);
}

const ONES = [
  "Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function below1000(n: number): string {
  const parts: string[] = [];
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (h > 0) parts.push(`${ONES[h] ?? ""} Hundred`);
  if (rest > 0 && rest < 20) parts.push(ONES[rest] ?? "");
  else if (rest >= 20) parts.push(rest % 10 === 0 ? TENS[Math.floor(rest / 10)] ?? "" : `${TENS[Math.floor(rest / 10)] ?? ""} ${ONES[rest % 10] ?? ""}`);
  return parts.join(" ");
}

const SCALE_NAMES = ["", "Thousand", "Million", "Billion", "Trillion", "Quadrillion", "Quintillion"];

/** Words for a non-negative integer: crore, lakh, thousand (indian) or thousand, million, billion (international). */
export function integerWords(n: bigint, grouping: Grouping): string {
  if (n < 0n) throw new RangeError("integerWords takes a non-negative integer");
  if (n === 0n) return "Zero";
  const parts: string[] = [];
  if (grouping === "indian") {
    const crore = n / 10_000_000n;
    let rest = n % 10_000_000n;
    if (crore > 0n) parts.push(`${integerWords(crore, "indian")} Crore`);
    const lakh = rest / 100_000n;
    rest %= 100_000n;
    if (lakh > 0n) parts.push(`${below1000(Number(lakh))} Lakh`);
    const thousand = rest / 1000n;
    rest %= 1000n;
    if (thousand > 0n) parts.push(`${below1000(Number(thousand))} Thousand`);
    if (rest > 0n) parts.push(below1000(Number(rest)));
    return parts.join(" ");
  }
  let rest = n;
  let scale = 0;
  while (rest > 0n) {
    const chunk = Number(rest % 1000n);
    rest /= 1000n;
    if (scale >= SCALE_NAMES.length) throw new RangeError("number too large to write in words");
    if (chunk > 0) parts.unshift(scale === 0 ? below1000(chunk) : `${below1000(chunk)} ${SCALE_NAMES[scale] ?? ""}`);
    scale += 1;
  }
  return parts.join(" ");
}

/** "1st", "2nd", "3rd", "11th", "112th", "-1st". */
export function ordinalText(n: bigint): string {
  const abs = n < 0n ? -n : n;
  const lastTwo = Number(abs % 100n);
  const last = Number(abs % 10n);
  const suffix = lastTwo >= 11 && lastTwo <= 13 ? "th" : last === 1 ? "st" : last === 2 ? "nd" : last === 3 ? "rd" : "th";
  return `${n}${suffix}`;
}

/**
 * A finite JS number as an exact scaled integer: round(|n| × 10^places) half-up, using the shortest decimal text
 * of n (so 1.005 is 1.005, not 1.00499...). Returns null for NaN, Infinity or a value beyond 1e21.
 */
export function scaleNumber(n: number, places: number): bigint | null {
  if (!Number.isFinite(n)) return null;
  const abs = Math.abs(n);
  if (abs >= 1e21) return null;
  let text = abs.toString();
  // Below 1e-6 the shortest text is "5e-7" or "1.25e-7": write it out as "0.0000005" so it rounds like any other.
  const tiny = /^(\d)(?:\.(\d+))?e-(\d+)$/.exec(text);
  if (tiny) text = `0.${"0".repeat(Number(tiny[3]) - 1)}${tiny[1] ?? ""}${tiny[2] ?? ""}`;
  else if (text.includes("e")) return null; // a positive exponent only appears from 1e21, refused above
  const [whole = "0", frac = ""] = text.split(".");
  const digits = BigInt(whole + frac.padEnd(places, "0").slice(0, places));
  const next = frac.charAt(places);
  return next !== "" && Number(next) >= 5 ? digits + 1n : digits;
}
