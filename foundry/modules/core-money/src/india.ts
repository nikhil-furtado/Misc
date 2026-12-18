// India identifiers: GST state codes, GSTIN with its check character, PAN, IFSC and PIN code. Pure validators that
// say why a value failed; no network calls (whether a GSTIN is registered is a question for a payments adapter).

export interface GstState {
  /** Two-digit GST state code: the first two characters of a GSTIN and the place-of-supply code. */
  readonly code: string;
  readonly name: string;
  readonly short: string;
  /** A code that only older registrations carry (merged or reorganised states). */
  readonly legacy?: true;
}

const state = (code: string, name: string, short: string, legacy?: true): GstState =>
  Object.freeze(legacy ? { code, name, short, legacy } : { code, name, short });

/** GST state and union territory codes. */
export const GST_STATES: readonly GstState[] = Object.freeze([
  state("01", "Jammu and Kashmir", "JK"), state("02", "Himachal Pradesh", "HP"), state("03", "Punjab", "PB"),
  state("04", "Chandigarh", "CH"), state("05", "Uttarakhand", "UK"), state("06", "Haryana", "HR"),
  state("07", "Delhi", "DL"), state("08", "Rajasthan", "RJ"), state("09", "Uttar Pradesh", "UP"),
  state("10", "Bihar", "BR"), state("11", "Sikkim", "SK"), state("12", "Arunachal Pradesh", "AR"),
  state("13", "Nagaland", "NL"), state("14", "Manipur", "MN"), state("15", "Mizoram", "MZ"),
  state("16", "Tripura", "TR"), state("17", "Meghalaya", "ML"), state("18", "Assam", "AS"),
  state("19", "West Bengal", "WB"), state("20", "Jharkhand", "JH"), state("21", "Odisha", "OD"),
  state("22", "Chhattisgarh", "CG"), state("23", "Madhya Pradesh", "MP"), state("24", "Gujarat", "GJ"),
  state("25", "Daman and Diu", "DD", true), state("26", "Dadra and Nagar Haveli and Daman and Diu", "DNHDD"),
  state("27", "Maharashtra", "MH"), state("28", "Andhra Pradesh (before 2014)", "AD", true),
  state("29", "Karnataka", "KA"), state("30", "Goa", "GA"), state("31", "Lakshadweep", "LD"),
  state("32", "Kerala", "KL"), state("33", "Tamil Nadu", "TN"), state("34", "Puducherry", "PY"),
  state("35", "Andaman and Nicobar Islands", "AN"), state("36", "Telangana", "TS"), state("37", "Andhra Pradesh", "AP"),
  state("38", "Ladakh", "LA"), state("97", "Other Territory", "OT"),
]);

const BY_CODE = new Map(GST_STATES.map((s) => [s.code, s]));

/** The state for a two-digit code, or null. */
export function gstState(code: unknown): GstState | null {
  return typeof code === "string" ? BY_CODE.get(code) ?? null : null;
}

const CHARSET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** The GSTIN check character: a mod-36 weighted checksum over the first 14 characters. */
export function gstinCheckChar(first14: string): string {
  if (typeof first14 !== "string" || !/^[0-9A-Z]{14}$/.test(first14)) {
    throw new RangeError("gstinCheckChar needs exactly 14 characters from 0-9 and A-Z");
  }
  let sum = 0;
  for (let i = 0; i < 14; i += 1) {
    const product = CHARSET.indexOf(first14.charAt(i)) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return CHARSET.charAt((36 - (sum % 36)) % 36);
}

export type GstinProblem = "empty" | "length" | "format" | "state" | "check_char";
export type GstinCheck =
  | { readonly ok: true; readonly gstin: string; readonly state: GstState; readonly kind: "regular" | "tds"; readonly pan: string | null }
  | { readonly ok: false; readonly reason: GstinProblem };

// Regular taxpayer: state, PAN (5 letters, 4 digits, letter), entity number, Z, check. A tax deductor's GSTIN carries
// a TAN (4 letters, 5 digits, letter) and D in the 14th place.
const REGULAR = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const TDS = /^\d{2}[A-Z]{4}\d{5}[A-Z][1-9A-Z]D[0-9A-Z]$/;

/** Validate a GSTIN: shape, state code and the check character. Spaces are ignored and letters upper-cased. */
export function validateGstin(raw: unknown): GstinCheck {
  if (typeof raw !== "string" || raw.trim() === "") return { ok: false, reason: "empty" };
  const gstin = raw.replace(/\s+/g, "").toUpperCase();
  if (gstin.length !== 15) return { ok: false, reason: "length" };
  const kind = REGULAR.test(gstin) ? "regular" : TDS.test(gstin) ? "tds" : null;
  if (kind === null) return { ok: false, reason: "format" };
  const st = gstState(gstin.slice(0, 2));
  if (!st) return { ok: false, reason: "state" };
  if (gstinCheckChar(gstin.slice(0, 14)) !== gstin.charAt(14)) return { ok: false, reason: "check_char" };
  return { ok: true, gstin, state: st, kind, pan: kind === "regular" ? gstin.slice(2, 12) : null };
}

export function isValidGstin(raw: unknown): boolean {
  return validateGstin(raw).ok;
}

/** The registered state of a valid GSTIN, or null (an invalid GSTIN names no state). */
export function stateFromGstin(raw: unknown): GstState | null {
  const r = validateGstin(raw);
  return r.ok ? r.state : null;
}

const clean = (raw: unknown): string | null => (typeof raw === "string" ? raw.replace(/\s+/g, "").toUpperCase() : null);

/** PAN: 5 letters (the 4th is the holder type: P, C, H, F, A, T, B, L, J or G), 4 digits, 1 letter. */
export function isValidPan(raw: unknown): boolean {
  const pan = clean(raw);
  return pan !== null && /^[A-Z]{3}[ABCFGHJLPT][A-Z]\d{4}[A-Z]$/.test(pan);
}

/** IFSC: 4 letters (the bank), a 0, then 6 letters or digits (the branch). */
export function isValidIfsc(raw: unknown): boolean {
  const ifsc = clean(raw);
  return ifsc !== null && /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc);
}

/** PIN code: six digits, not starting with 0 ("560 001" is accepted). */
export function isValidPincode(raw: unknown): boolean {
  const pin = clean(raw);
  return pin !== null && /^[1-9]\d{5}$/.test(pin);
}
