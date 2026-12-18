// Phone numbers: normalised to E.164 for lookup, masked for display, and matched only to SUGGEST records that share a
// number. A phone number is not an identity (families share one, numbers are recycled): nothing here merges records.

export type PhoneProblem =
  | "empty"
  | "bad_characters"
  | "too_short"
  | "too_long"
  | "needs_country_code"
  | "invalid_for_country";

export interface PhoneResult {
  readonly valid: boolean;
  /** "+919876543210"; null when invalid. */
  readonly e164: string | null;
  /** The national significant number ("9876543210"); null when invalid or the country is unknown. */
  readonly national: string | null;
  /** ISO 3166 alpha-2 when known ("IN"). */
  readonly country: string | null;
  /**
   * For India: true when the national number starts 6-9, as every mobile does; false otherwise; null elsewhere. A
   * first-digit heuristic only: landlines whose area code starts 6-8 (80, 79, 712, 755, 821, 612, ...) are true too,
   * so never gate an SMS or OTP send on it; ask the SMS provider or a line-type lookup.
   */
  readonly mobileLike: boolean | null;
  readonly reason?: PhoneProblem;
}

/** Optional adapter for countries other than India, for example a wrapper around libphonenumber-js. */
export type PhoneParser = (
  input: string,
  defaultCountry: string,
) => { readonly e164: string; readonly national: string; readonly country: string } | null;

export interface PhoneOptions {
  readonly defaultCountry?: string;
  readonly parse?: PhoneParser;
}

const bad = (reason: PhoneProblem): PhoneResult =>
  Object.freeze({ valid: false, e164: null, national: null, country: null, mobileLike: null, reason });

function indian(nsn: string): PhoneResult {
  if (nsn.length < 10) return bad("too_short");
  if (nsn.length > 10) return bad("too_long");
  if (nsn.startsWith("0")) return bad("invalid_for_country");
  return Object.freeze({ valid: true, e164: `+91${nsn}`, national: nsn, country: "IN", mobileLike: /^[6-9]/.test(nsn) });
}

function viaParser(input: string, country: string, parse: PhoneParser | undefined): PhoneResult {
  if (!parse) return bad(input.startsWith("+") ? "invalid_for_country" : "needs_country_code");
  const r = parse(input, country);
  if (!r || !/^\+[1-9]\d{6,14}$/.test(r.e164)) return bad("invalid_for_country");
  return Object.freeze({ valid: true, e164: r.e164, national: r.national, country: r.country, mobileLike: null });
}

/**
 * Normalise what a person typed. Indian numbers ("098765 43210", "+91-98765-43210", "91 98765 43210",
 * "(+91) 98765 43210") are checked here; other countries go through `parse` when given, else any well-formed
 * "+<country><number>" (8 to 15 digits) is accepted with an unknown country. Idempotent: normalising the e164 of a result gives the same result.
 */
export function normalisePhone(raw: unknown, options: PhoneOptions = {}): PhoneResult {
  const country = (options.defaultCountry ?? "IN").toUpperCase();
  if (typeof raw !== "string" || raw.trim() === "") return bad("empty");
  if (raw.length > 40) return bad("too_long");
  // "(+91) 98765 43210": a country code in brackets is written that way often enough to accept.
  const trimmed = raw.trim().replace(/^\(\s*(\+\d{1,4})\s*\)/, "$1 ");
  if (!/^\+?[\d\s().\-/]+$/.test(trimmed)) return bad("bad_characters");
  let compact = trimmed.replace(/[\s().\-/]/g, "");
  if (compact.startsWith("00")) compact = `+${compact.slice(2)}`;
  if (compact.startsWith("+")) {
    const digits = compact.slice(1);
    if (digits.startsWith("91")) return indian(digits.slice(2));
    if (options.parse) return viaParser(compact, country, options.parse);
    if (digits.length < 8) return bad("too_short");
    if (digits.length > 15) return bad("too_long");
    if (digits.startsWith("0")) return bad("invalid_for_country");
    return Object.freeze({ valid: true, e164: `+${digits}`, national: null, country: null, mobileLike: null });
  }
  if (country !== "IN") return viaParser(compact, country, options.parse);
  let nsn = compact.startsWith("0") ? compact.slice(1) : compact;
  if (nsn.length === 12 && nsn.startsWith("91")) nsn = nsn.slice(2);
  return indian(nsn);
}

/** "+91 ••••••3210": country code and the last four digits; anything invalid is "••••". */
export function maskPhone(raw: unknown, options: PhoneOptions = {}): string {
  const p = normalisePhone(raw, options);
  if (!p.valid || p.e164 === null) return "\u2022\u2022\u2022\u2022";
  const last4 = p.e164.slice(-4);
  if (p.country === "IN" && p.national !== null) return `+91 ${"\u2022".repeat(p.national.length - 4)}${last4}`;
  return `+${"\u2022".repeat(p.e164.length - 5)}${last4}`;
}

/**
 * Records whose phone normalises to the same number as `phone`, in the order given, for a person to review ("this
 * number is already on another record: open it"). Never a merge decision: an invalid or empty phone matches nothing,
 * and a record with an invalid phone is never matched.
 */
export function phoneMatches<T>(
  phone: unknown,
  records: readonly T[],
  phoneOf: (record: T) => unknown,
  options: PhoneOptions = {},
): T[] {
  const key = (value: unknown): string | null => {
    const p = normalisePhone(value, options);
    return p.valid ? p.e164 : null;
  };
  const wanted = key(phone);
  if (wanted === null) return [];
  return records.filter((r) => key(phoneOf(r)) === wanted);
}
