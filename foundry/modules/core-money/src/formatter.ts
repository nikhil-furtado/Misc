// One configured formatter replaces every drifting format helper: money in minor units (lakh/crore for an Indian
// locale), numbers, percentages, dates, times, durations, words and ordinals, all from one config object.
import { assertTimeZone } from "../../core-time/src";
import { dateText, durationText, instantOf, rangeText, readCalendar, relativeText, timeText } from "./calendar";
import type { DateInput, DateStyle } from "./calendar";
import { compactText, fixedText, integerWords, ordinalText, scaleNumber } from "./digits";
import type { Grouping } from "./digits";
import { localeProfile } from "./locale";
import { CURRENCY_SYMBOL, divRound, exponentOf, money, sumByCurrency } from "./money";
import type { CurrencyCode, MinorUnits, Money } from "./money";

export interface FormatterConfig {
  readonly locale: string;
  readonly currency: CurrencyCode;
  readonly timeZone: string;
  /** Currencies whose amounts render as the empty mark and drop out of per-currency lists. */
  readonly hiddenCurrencies: readonly CurrencyCode[];
  /** PDF base fonts (Helvetica) have no rupee glyph: print "Rs." instead. */
  readonly pdfSafe: boolean;
  /** What a missing, invalid or hidden value prints as. */
  readonly empty: string;
  /** Money fraction digits by default: always "1,200.00", or auto "1,200" when they are zero. */
  readonly fractions: "always" | "auto";
  /** Most decimals number() shows (an average is never printed to 3 decimals by accident). */
  readonly maxFractionDigits: number;
}

export interface MoneyFormatOptions {
  readonly currency?: CurrencyCode;
  readonly compact?: boolean;
  readonly symbol?: boolean;
  readonly signed?: boolean;
  /** never: round half-up to whole units. */
  readonly fractions?: "always" | "auto" | "never";
}

export interface Formatter {
  readonly config: FormatterConfig;
  money(amount: Money | MinorUnits, options?: MoneyFormatOptions): string;
  moneyCompact(amount: Money | MinorUnits, options?: Omit<MoneyFormatOptions, "compact">): string;
  moneyByCurrency(amounts: readonly Money[], options?: Omit<MoneyFormatOptions, "currency">): string;
  moneyWords(amount: Money | MinorUnits, currency?: CurrencyCode): string;
  number(value: number | bigint, options?: { readonly decimals?: number; readonly compact?: boolean }): string;
  percentBp(bp: number | bigint, options?: { readonly decimals?: 0 | 1 | 2; readonly signed?: boolean }): string;
  date(value: DateInput | null | undefined, style?: DateStyle): string;
  time(value: DateInput | null | undefined): string;
  dateTime(value: DateInput | null | undefined): string;
  dateRange(from: DateInput, to: DateInput): string;
  relative(value: DateInput, now: Date | number): string;
  duration(ms: number): string;
  words(n: number | bigint): string;
  ordinal(n: number | bigint): string;
  shortId(id: string, length?: number): string;
}

const NO_CURRENCIES: readonly CurrencyCode[] = Object.freeze([]);

export const DEFAULT_FORMAT_CONFIG: FormatterConfig = Object.freeze({
  locale: "en-IN",
  currency: "INR",
  timeZone: "Asia/Kolkata",
  hiddenCurrencies: NO_CURRENCIES,
  pdfSafe: false,
  empty: "\u2014",
  fractions: "always",
  maxFractionDigits: 2,
});

/** [major, minor, one minor]: "Rupees Ten and Fifty Paise Only", "One Paisa Only". */
const WORD_NAMES: Readonly<Record<CurrencyCode, readonly [string, string, string]>> = Object.freeze({
  INR: ["Rupees", "Paise", "Paisa"], USD: ["US Dollars", "Cents", "Cent"], EUR: ["Euros", "Cents", "Cent"],
  GBP: ["Pounds", "Pence", "Penny"], AED: ["Dirhams", "Fils", "Fils"],
});

/** Words for an integer, or null when it is too large to write (beyond the quintillions in international words). */
function wordsOrNull(n: bigint, grouping: Grouping): string | null {
  try {
    return integerWords(n, grouping);
  } catch {
    return null;
  }
}
// Characters the PDF base fonts can draw (WinAnsi); any other symbol falls back to the ISO code.
const PDF_SAFE_SYMBOL = /^[$\u20AC\u00A3\u00A5]$/;

/** An integer number or bigint, else null (a fraction of a minor unit is a bug upstream, not something to round). */
const intOrNull = (v: unknown): bigint | null =>
  typeof v === "bigint" ? v : typeof v === "number" && Number.isSafeInteger(v) ? BigInt(v) : null;

/** A stored row with an unknown currency prints the empty mark instead of breaking the page. */
function knownExponent(currency: unknown): number | null {
  try {
    return exponentOf(currency);
  } catch {
    return null;
  }
}

export function createFormatter(overrides: Partial<FormatterConfig> = {}): Formatter {
  const config: FormatterConfig = Object.freeze({ ...DEFAULT_FORMAT_CONFIG, ...overrides });
  assertTimeZone(config.timeZone);
  exponentOf(config.currency);
  config.hiddenCurrencies.forEach((c) => exponentOf(c));
  if (!Number.isInteger(config.maxFractionDigits) || config.maxFractionDigits < 0 || config.maxFractionDigits > 6) {
    throw new RangeError("maxFractionDigits must be an integer from 0 to 6");
  }
  const lp = localeProfile(config.locale);
  const hidden = new Set(config.hiddenCurrencies);
  const empty = config.empty;

  function prefix(currency: CurrencyCode, symbol: boolean): string {
    if (!symbol) return "";
    if (config.pdfSafe && currency === "INR") return "Rs. ";
    const sym = CURRENCY_SYMBOL[currency];
    if (sym === undefined || (config.pdfSafe && !PDF_SAFE_SYMBOL.test(sym))) return `${currency} `;
    return sym;
  }

  function signOf(negative: boolean, zero: boolean, signed: boolean): string {
    if (zero) return "";
    return negative ? "-" : signed ? "+" : "";
  }

  function money_(amount: Money | MinorUnits, options: MoneyFormatOptions = {}): string {
    const isMoney = typeof amount === "object" && amount !== null;
    const currency = isMoney ? amount.currency : options.currency ?? config.currency;
    const minor = intOrNull(isMoney ? amount.minor : amount);
    const exp = knownExponent(currency);
    if (minor === null || exp === null || hidden.has(currency)) return empty;
    const unit = 10n ** BigInt(exp);
    const negative = minor < 0n;
    const abs = negative ? -minor : minor;
    const mode = options.fractions ?? config.fractions;
    let body: string;
    let zero: boolean;
    if (options.compact) {
      body = compactText(abs, unit, lp);
      zero = divRound(abs, unit) === 0n;
    } else if (mode === "never" || exp === 0) {
      const whole = divRound(abs, unit);
      body = fixedText(whole, 0, lp);
      zero = whole === 0n;
    } else {
      const keep = mode === "always" || abs % unit !== 0n;
      body = keep ? fixedText(abs, exp, lp) : fixedText(abs / unit, 0, lp);
      zero = abs === 0n;
    }
    return `${signOf(negative, zero, options.signed ?? false)}${prefix(currency, options.symbol ?? true)}${body}`;
  }

  function moneyByCurrency(amounts: readonly Money[], options: Omit<MoneyFormatOptions, "currency"> = {}): string {
    // A row with an unknown currency or a non-integer amount is left out like a hidden one: it never blends in.
    const known = amounts.filter((m) => typeof m === "object" && m !== null && typeof m.minor === "bigint" && knownExponent(m.currency) !== null);
    const totals = [...sumByCurrency(known).values()].filter((m) => m.minor !== 0n);
    const shown = totals.filter((m) => !hidden.has(m.currency));
    if (shown.length === 0) {
      return totals.length > 0 || known.length < amounts.length ? empty : money_(money(0n, config.currency), options);
    }
    shown.sort((a, b) =>
      a.currency === config.currency ? -1 : b.currency === config.currency ? 1 : a.currency < b.currency ? -1 : 1);
    return shown.map((m) => money_(m, options)).join(" \u00B7 ");
  }

  function moneyWords(amount: Money | MinorUnits, currency?: CurrencyCode): string {
    const isMoney = typeof amount === "object" && amount !== null;
    const cur = isMoney ? amount.currency : currency ?? config.currency;
    const minor = intOrNull(isMoney ? amount.minor : amount);
    const names = WORD_NAMES[cur];
    const exp = knownExponent(cur);
    if (minor === null || names === undefined || exp === null || hidden.has(cur)) return empty;
    const unit = 10n ** BigInt(exp);
    const abs = minor < 0n ? -minor : minor;
    const major = abs / unit;
    const sub = abs % unit;
    const majorWords = wordsOrNull(major, lp.grouping);
    const subWords = `${wordsOrNull(sub, lp.grouping) ?? ""} ${sub === 1n ? names[2] : names[1]}`;
    if (majorWords === null) return empty;
    let text: string;
    if (major === 0n && sub > 0n) text = `${subWords} Only`;
    else if (sub === 0n) text = `${names[0]} ${majorWords} Only`;
    else text = `${names[0]} ${majorWords} and ${subWords} Only`;
    return minor < 0n ? `Minus ${text}` : text;
  }

  function number(value: number | bigint, options: { readonly decimals?: number; readonly compact?: boolean } = {}): string {
    const places = options.decimals ?? config.maxFractionDigits;
    if (!Number.isInteger(places) || places < 0 || places > 6) return empty;
    const negative = typeof value === "bigint" ? value < 0n : value < 0;
    if (options.compact) {
      const whole = typeof value === "bigint" ? (negative ? -value : value) : scaleNumber(value, 0);
      if (whole === null) return empty;
      const body = compactText(whole, 1n, lp);
      return `${negative && whole !== 0n ? "-" : ""}${body}`;
    }
    const scaled = typeof value === "bigint" ? (negative ? -value : value) * 10n ** BigInt(places) : scaleNumber(value, places);
    if (scaled === null) return empty;
    const body = fixedText(scaled, places, lp, options.decimals !== undefined);
    return `${negative && scaled !== 0n ? "-" : ""}${body}`;
  }

  function percentBp(bp: number | bigint, options: { readonly decimals?: 0 | 1 | 2; readonly signed?: boolean } = {}): string {
    const v = intOrNull(bp);
    if (v === null) return empty;
    const negative = v < 0n;
    const abs = negative ? -v : v;
    const places = options.decimals ?? 2;
    const scaled = divRound(abs, 10n ** BigInt(2 - places));
    const body = fixedText(scaled, places, lp, options.decimals !== undefined);
    return `${signOf(negative, scaled === 0n, options.signed ?? false)}${body}%`;
  }

  const read = (value: unknown) => readCalendar(value, config.timeZone);

  function date(value: DateInput | null | undefined, style: DateStyle = "medium"): string {
    const p = read(value);
    return p ? dateText(p, style, lp) : empty;
  }

  function time(value: DateInput | null | undefined): string {
    const p = read(value);
    return p && p.hasTime ? timeText(p, lp) : empty;
  }

  function dateTime(value: DateInput | null | undefined): string {
    const p = read(value);
    if (!p) return empty;
    return p.hasTime ? `${dateText(p, "medium", lp)}, ${timeText(p, lp)}` : dateText(p, "medium", lp);
  }

  function dateRange(from: DateInput, to: DateInput): string {
    const a = read(from);
    const b = read(to);
    return a && b ? rangeText(a, b, lp) : empty;
  }

  function relative(value: DateInput, now: Date | number): string {
    const ms = instantOf(value);
    const nowMs = instantOf(now);
    if (ms === null || nowMs === null) return empty;
    return relativeText(ms, nowMs) ?? date(ms);
  }

  return Object.freeze({
    config,
    money: money_,
    moneyCompact: (amount: Money | MinorUnits, options: Omit<MoneyFormatOptions, "compact"> = {}) =>
      money_(amount, { ...options, compact: true }),
    moneyByCurrency,
    moneyWords,
    number,
    percentBp,
    date,
    time,
    dateTime,
    dateRange,
    relative,
    duration: (ms: number) => durationText(ms) ?? empty,
    words: (n: number | bigint) => {
      const v = intOrNull(n);
      const text = v === null ? null : wordsOrNull(v < 0n ? -v : v, lp.grouping);
      if (v === null || text === null) return empty;
      return v < 0n ? `Minus ${text}` : text;
    },
    ordinal: (n: number | bigint) => {
      const v = intOrNull(n);
      return v === null ? empty : ordinalText(v);
    },
    shortId: (id: string, length = 8) => (typeof id === "string" ? Array.from(id).slice(0, Math.max(0, length)).join("") : empty),
  });
}
