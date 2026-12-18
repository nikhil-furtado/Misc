// Money core: an amount is an integer count of minor units (bigint) tagged with its currency. Arithmetic never mixes
// currencies, rounding is explicit, and splitting money always hands back parts that sum to the original exactly.
import { defineAppErrors } from "../../core-errors/src";

/** ISO 4217 code, upper case, listed in CURRENCY_EXPONENT. */
export type CurrencyCode = string;
/** An integer count of minor units: a safe-integer number or a bigint. */
export type MinorUnits = number | bigint;
/** half-up rounds half away from zero (so a refund mirrors its charge); half-even is banker's rounding. */
export type RoundingMode = "half-up" | "half-even" | "floor" | "ceil" | "trunc";

export interface Money {
  readonly minor: bigint;
  readonly currency: CurrencyCode;
}

/** Digits after the decimal point per currency. A currency missing here is refused, never guessed as 2. */
export const CURRENCY_EXPONENT: Readonly<Record<CurrencyCode, number>> = Object.freeze({
  INR: 2, USD: 2, EUR: 2, GBP: 2, AED: 2, SAR: 2, QAR: 2, SGD: 2, AUD: 2, CAD: 2, NZD: 2, CHF: 2, CNY: 2, HKD: 2,
  MYR: 2, THB: 2, ZAR: 2, LKR: 2, NPR: 2, BDT: 2, MUR: 2, PKR: 2,
  JPY: 0, KRW: 0, VND: 0,
  KWD: 3, BHD: 3, OMR: 3, JOD: 3,
});

const errors = defineAppErrors({
  currency_mismatch: { code: "unprocessable" },
  unknown_currency: { code: "validation" },
  invalid_amount: { code: "validation" },
  invalid_weights: { code: "validation" },
});

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

/** The exponent of a known currency; anything else is an AppError (validation, reason unknown_currency). */
export function exponentOf(currency: unknown): number {
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency) || !has(CURRENCY_EXPONENT, currency)) {
    throw errors.unknown_currency("currency is not a known ISO 4217 code", { userMessage: "Unknown currency." });
  }
  return CURRENCY_EXPONENT[currency] ?? 2;
}

/** A safe integer number or a bigint as a bigint; a fraction, NaN or an unsafe number is refused. */
export function toBigInt(value: unknown, label = "amount"): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number" && Number.isSafeInteger(value)) return BigInt(value);
  throw errors.invalid_amount(`${label} must be an integer count of minor units (safe integer or bigint)`);
}

/** money(150000n, "INR") is ₹1,500.00. A number must be a safe integer: 12.5 paise is refused, never rounded. */
export function money(minor: MinorUnits, currency: CurrencyCode): Money {
  exponentOf(currency);
  return Object.freeze({ minor: toBigInt(minor), currency });
}

function same(a: Money, b: Money, op: string): void {
  if (a.currency !== b.currency) {
    throw errors.currency_mismatch(`${op} of ${a.currency} and ${b.currency}: amounts in different currencies never mix`);
  }
}

export function add(a: Money, b: Money, ...rest: readonly Money[]): Money {
  same(a, b, "add");
  let total = a.minor + b.minor;
  for (const m of rest) {
    same(a, m, "add");
    total += m.minor;
  }
  return money(total, a.currency);
}

export function sub(a: Money, b: Money): Money {
  same(a, b, "sub");
  return money(a.minor - b.minor, a.currency);
}

export function neg(a: Money): Money {
  return money(-a.minor, a.currency);
}

/** -1, 0 or 1; comparing two currencies is refused. */
export function cmp(a: Money, b: Money): -1 | 0 | 1 {
  same(a, b, "cmp");
  return a.minor < b.minor ? -1 : a.minor > b.minor ? 1 : 0;
}

/** round(num / den) under a rounding mode, exact for any bigint. den must not be 0. */
export function divRound(num: bigint, den: bigint, mode: RoundingMode = "half-up"): bigint {
  if (den === 0n) throw new RangeError("division by zero in money arithmetic");
  if (den < 0n) {
    num = -num;
    den = -den;
  }
  const q = num / den; // truncates toward zero
  const r = num % den; // carries the sign of num
  if (r === 0n) return q;
  const away = num < 0n ? q - 1n : q + 1n;
  switch (mode) {
    case "trunc":
      return q;
    case "floor":
      return num < 0n ? q - 1n : q;
    case "ceil":
      return num < 0n ? q : q + 1n;
    case "half-even": {
      const twice = (r < 0n ? -r : r) * 2n;
      if (twice === den) return q % 2n === 0n ? q : away;
      return twice > den ? away : q;
    }
    default:
      return (r < 0n ? -r : r) * 2n >= den ? away : q;
  }
}

/** round(a × b ÷ c), exact (no float), half-up by default and symmetric about zero. */
export function mulDivRound(a: MinorUnits, b: MinorUnits, c: MinorUnits, mode: RoundingMode = "half-up"): bigint {
  return divRound(toBigInt(a, "a") * toBigInt(b, "b"), toBigInt(c, "c"), mode);
}

/** Apply a rate in basis points (18% = 1800): mulRate(m, 1800) is the 18% tax on m, rounded once. */
export function mulRate(m: Money, bps: MinorUnits, mode: RoundingMode = "half-up"): Money {
  return money(divRound(m.minor * toBigInt(bps, "rate (basis points)"), 10_000n, mode), m.currency);
}

/**
 * Split m in proportion to weights by largest remainder: every part gets its floor share, the leftover minor units go
 * one each to the largest remainders (ties to the lower index). The parts always sum to m exactly; a negative amount
 * mirrors the positive split. Weights are non-negative integers; all-zero weights only split a zero amount.
 */
export function allocate(m: Money, weights: readonly MinorUnits[]): Money[] {
  if (weights.length === 0) throw errors.invalid_weights("allocate needs at least one weight");
  const w = weights.map((x) => toBigInt(x, "weight"));
  if (w.some((x) => x < 0n)) throw errors.invalid_weights("allocation weights must be non-negative");
  const totalWeight = w.reduce((s, x) => s + x, 0n);
  if (totalWeight === 0n) {
    if (m.minor !== 0n) throw errors.invalid_weights("a non-zero amount cannot be split over zero weight");
    return w.map(() => money(0n, m.currency));
  }
  const negative = m.minor < 0n;
  const magnitude = negative ? -m.minor : m.minor;
  const shares = w.map((x) => (magnitude * x) / totalWeight);
  const order = w.map((x, i) => ({ i, rem: (magnitude * x) % totalWeight }));
  order.sort((a, b) => (a.rem === b.rem ? a.i - b.i : a.rem > b.rem ? -1 : 1));
  let leftover = magnitude - shares.reduce((s, x) => s + x, 0n);
  for (const { i } of order) {
    if (leftover === 0n) break;
    shares[i] = (shares[i] ?? 0n) + 1n;
    leftover -= 1n;
  }
  return shares.map((s) => money(negative ? -s : s, m.currency));
}

/** One total per currency, in order of first appearance. Never a single blended number. */
export function sumByCurrency(list: readonly Money[]): Map<CurrencyCode, Money> {
  const out = new Map<CurrencyCode, Money>();
  for (const m of list) {
    exponentOf(m.currency);
    const prev = out.get(m.currency);
    out.set(m.currency, prev ? add(prev, m) : money(m.minor, m.currency));
  }
  return out;
}

/** Plain decimal text for exports and APIs: "-1234.50", "1234" for JPY. No symbol, no grouping. */
export function toDecimal(m: Money): string {
  const exp = exponentOf(m.currency);
  const negative = m.minor < 0n;
  const digits = (negative ? -m.minor : m.minor).toString().padStart(exp + 1, "0");
  const whole = exp === 0 ? digits : digits.slice(0, -exp);
  const frac = exp === 0 ? "" : `.${digits.slice(-exp)}`;
  return `${negative ? "-" : ""}${whole}${frac}`;
}

/** Symbols a parser accepts in front of an amount, besides the ISO code itself. */
export const CURRENCY_SYMBOL: Readonly<Record<CurrencyCode, string>> = Object.freeze({
  INR: "\u20B9", USD: "$", EUR: "\u20AC", GBP: "\u00A3", JPY: "\u00A5",
});
const EXTRA_MARKERS: Readonly<Record<CurrencyCode, readonly string[]>> = Object.freeze({ INR: ["RS.", "RS"] });

/**
 * The whole part of a typed amount: plain digits, or well-formed grouping and nothing else. International groups
 * are threes ("1,234,567"); Indian groups are pairs ending in a three ("12,34,567"). A comma group that starts with
 * 0 ("0,000", "1,05,000" is fine but "01,000" is not) or a final group of two ("1,50", "10,00", "1,000,00") is
 * refused: it is a comma typed as a decimal point or a typo, and reading it as grouping would be a 100x misread.
 */
const WELL_GROUPED = /^(\d+|[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d?(?:,\d{2})*,\d{3})(?:\.(\d*))?$/;

/**
 * Parse what a person typed ("₹ 12,34,567.50", "Rs. 100", "-500", "7.") into Money, or null. More decimals than the
 * currency has, exponent notation, stray or mixed commas, letters and empty input are refused, never rounded or guessed.
 */
export function parseMoney(text: unknown, currency: CurrencyCode): Money | null {
  const exp = exponentOf(currency);
  if (typeof text !== "string" || text.length > 64) return null;
  const strip = (x: string): string => x.replace(/^[\s\u00A0\u202F]+|[\s\u00A0\u202F]+$/g, "");
  // Spaces may stand around the sign and the symbol, never inside the digits ("5 5" is a typo, not 55).
  let s = strip(text).replace(/\u2212/g, "-").toUpperCase();
  let sign = "";
  if (s.startsWith("-") || s.startsWith("+")) {
    sign = s.charAt(0);
    s = strip(s.slice(1));
  }
  const markers = [currency, CURRENCY_SYMBOL[currency] ?? currency, ...(EXTRA_MARKERS[currency] ?? [])];
  const marker = markers.find((mk) => s.startsWith(mk));
  if (marker !== undefined) s = strip(s.slice(marker.length));
  if (sign === "" && (s.startsWith("-") || s.startsWith("+"))) {
    sign = s.charAt(0);
    s = strip(s.slice(1));
  }
  const match = WELL_GROUPED.exec(s);
  if (!match) return null;
  const whole = (match[1] ?? "").replace(/,/g, "");
  const frac = match[2] ?? "";
  if (frac.length > exp) return null;
  const minor = BigInt(whole) * 10n ** BigInt(exp) + BigInt(frac.padEnd(exp, "0") || "0");
  return money(sign === "-" ? -minor : minor, currency);
}
