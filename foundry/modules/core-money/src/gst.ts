// India GST: place of supply (CGST + SGST inside a state, IGST across states, SEZ and exports zero-rated under a
// LUT), the tax on a line (exclusive or backed out of an inclusive price, reconciling to the paisa), invoice totals,
// and date-aware rates. The supplier's state and GSTIN come from the app's config, never from constants here.
import { defineAppErrors } from "../../core-errors/src";
import { tryParseDateOnly } from "../../core-time/src";
import { gstState, validateGstin } from "./india";
import { add, allocate, divRound, money } from "./money";
import type { CurrencyCode, Money } from "./money";

const errors = defineAppErrors({
  invalid_state: { code: "validation" },
  invalid_gstin: { code: "validation" },
  invalid_rate: { code: "validation" },
  invalid_kind: { code: "validation" },
  currency_mismatch: { code: "unprocessable" },
  no_rate: { code: "unprocessable" },
});

export type SupplyKind = "b2b" | "b2c" | "sez" | "export";

export interface PlaceOfSupply {
  readonly kind: SupplyKind;
  /** Place-of-supply code: a state code, or 96 (Other Country) for an export. */
  readonly code: string;
  readonly name: string;
  readonly supplierState: string;
  /** IGST when true, CGST + SGST when false. */
  readonly interState: boolean;
  /** SEZ supplies and exports under a letter of undertaking carry no tax. */
  readonly zeroRated: boolean;
}

export interface SupplyInput {
  readonly supplierState: string;
  readonly kind: SupplyKind;
  readonly customerGstin?: string | null;
  readonly customerState?: string | null;
  /** SEZ and export only: supplied under a letter of undertaking (default true); false means IGST is paid. */
  readonly lut?: boolean;
}

const OTHER_COUNTRY = { code: "96", name: "Other Country" } as const;

const KINDS: ReadonlySet<unknown> = new Set<SupplyKind>(["b2b", "b2c", "sez", "export"]);

/**
 * A declared state (the supplier's, or a customer's address) must be a current GST state code: the legacy codes 25
 * and 28 only appear inside older GSTINs, which validateGstin still accepts, and are refused here.
 */
function knownState(code: unknown, what: string): { code: string; name: string } {
  const st = gstState(typeof code === "string" ? code.trim() : code);
  if (!st || st.legacy) throw errors.invalid_state(`${what} is not a current GST state code`, { userMessage: `Unknown ${what}.` });
  return st;
}

/**
 * Where a supply is made. b2b: the customer's GSTIN state (a valid GSTIN is required). b2c: the customer's declared
 * state, or the supplier's when none is on record (an invalid declared state is refused, not silently replaced).
 * sez: always inter-state. export: place 96, inter-state. SEZ and export are zero-rated unless `lut` is false.
 * A kind outside b2b | b2c | sez | export (say "B2B" from a JSON body) is refused, never treated as b2c.
 */
export function placeOfSupply(input: SupplyInput): PlaceOfSupply {
  if (!KINDS.has(input.kind)) {
    throw errors.invalid_kind("supply kind must be b2b, b2c, sez or export", { userMessage: "Unknown kind of supply." });
  }
  const supplier = knownState(input.supplierState, "supplier state");
  const lut = input.lut ?? true;
  const make = (place: { code: string; name: string }, interState: boolean, zeroRated: boolean): PlaceOfSupply =>
    Object.freeze({ kind: input.kind, code: place.code, name: place.name, supplierState: supplier.code, interState, zeroRated });
  if (input.kind === "export") return make(OTHER_COUNTRY, true, lut);
  let place: { code: string; name: string };
  const gstin = input.customerGstin;
  if (gstin !== undefined && gstin !== null && gstin.trim() !== "") {
    const r = validateGstin(gstin);
    if (!r.ok) throw errors.invalid_gstin(`customer GSTIN failed: ${r.reason}`, { userMessage: "The customer GSTIN is not valid." });
    place = r.state;
  } else if (input.kind === "b2b") {
    throw errors.invalid_gstin("a b2b supply needs the customer's GSTIN", { userMessage: "The customer GSTIN is required." });
  } else if (input.customerState !== undefined && input.customerState !== null && input.customerState.trim() !== "") {
    place = knownState(input.customerState, "customer state");
  } else if (input.kind === "sez") {
    throw errors.invalid_state("an SEZ supply needs the unit's GSTIN or state", { userMessage: "The SEZ unit's state is required." });
  } else {
    place = supplier; // unregistered buyer, no address on record: the supplier's location
  }
  if (input.kind === "sez") return make(place, true, lut);
  return make(place, place.code !== supplier.code, false);
}

export interface GstSplit {
  readonly taxable: Money;
  readonly cgst: Money;
  readonly sgst: Money;
  readonly igst: Money;
  readonly tax: Money;
  readonly total: Money;
  readonly rateBps: number;
  readonly interState: boolean;
  readonly zeroRated: boolean;
}

export interface GstLineInput {
  /** INR. Exclusive of tax unless `inclusive`. A negative amount is a credit note and mirrors the invoice. */
  readonly amount: Money;
  /** Basis points: 18% is 1800. */
  readonly rateBps: number;
  readonly inclusive?: boolean;
}

function checkLine(line: GstLineInput): void {
  if (line.amount.currency !== "INR") throw errors.currency_mismatch("GST amounts are in INR");
  if (!Number.isSafeInteger(line.rateBps) || line.rateBps < 0 || line.rateBps > 10_000) {
    throw errors.invalid_rate("a GST rate is an integer number of basis points from 0 to 10000");
  }
}

/**
 * The tax on one line. Exclusive: tax = round(amount × rate). Inclusive: taxable = round(gross × 10000 ÷ (10000 +
 * rate)) and the tax is the remainder, so taxable + tax is the gross exactly. Inside a state the tax is split into
 * CGST and SGST by allocation (the odd paisa goes to CGST); across states it is one IGST line. Half-up throughout.
 */
export function gstSplit(input: GstLineInput & { readonly supply: PlaceOfSupply }): GstSplit {
  checkLine(input);
  const { amount, rateBps, supply } = input;
  const zero = money(0n, "INR");
  let taxable: Money;
  let tax: Money;
  if (supply.zeroRated) {
    taxable = amount;
    tax = zero;
  } else if (input.inclusive) {
    taxable = money(divRound(amount.minor * 10_000n, BigInt(10_000 + rateBps)), "INR");
    tax = money(amount.minor - taxable.minor, "INR");
  } else {
    taxable = amount;
    tax = money(divRound(amount.minor * BigInt(rateBps), 10_000n), "INR");
  }
  const [cgst = zero, sgst = zero] = supply.interState ? [zero, zero] : allocate(tax, [1, 1]);
  return Object.freeze({
    taxable, cgst, sgst, igst: supply.interState ? tax : zero, tax, total: add(taxable, tax),
    rateBps, interState: supply.interState, zeroRated: supply.zeroRated,
  });
}

export interface GstTotals {
  readonly taxable: Money;
  readonly cgst: Money;
  readonly sgst: Money;
  readonly igst: Money;
  readonly tax: Money;
  readonly total: Money;
}

/** Every line split under one place of supply, and the invoice totals (sums of the lines, so they reconcile). */
export function gstInvoice(supply: PlaceOfSupply, lines: readonly GstLineInput[]): { lines: GstSplit[]; totals: GstTotals } {
  const splits = lines.map((line) => gstSplit({ ...line, supply }));
  const zero = money(0n, "INR");
  const sum = (pick: (s: GstSplit) => Money): Money => splits.reduce((acc, s) => add(acc, pick(s)), zero);
  const totals = Object.freeze({
    taxable: sum((s) => s.taxable), cgst: sum((s) => s.cgst), sgst: sum((s) => s.sgst), igst: sum((s) => s.igst),
    tax: sum((s) => s.tax), total: sum((s) => s.total),
  });
  return { lines: splits, totals };
}

export interface GstRateVersion {
  /** Stored on the invoice, so a later rate change never moves an issued document. */
  readonly id: string;
  /** HSN or SAC code the rate applies to. */
  readonly code: string;
  readonly rateBps: number;
  /** First day it applies, as a calendar date (YYYY-MM-DD in India). */
  readonly from: string;
}

/**
 * The rate in force for an HSN/SAC code on a calendar day. `on` must be a DateOnly ("2025-09-22"): a Date or a
 * timestamp is refused, because the slab changes at midnight in India, not in the server's zone. Two versions of one
 * code starting the same day are refused as ambiguous.
 */
export function gstRateOn(schedule: readonly GstRateVersion[], code: string, on: unknown): GstRateVersion {
  const day = typeof on === "string" ? tryParseDateOnly(on) : null;
  if (day === null) throw new TypeError("gstRateOn takes a calendar date (YYYY-MM-DD in India), not a Date or a timestamp");
  const candidates = schedule.filter((v) => v.code === code);
  const starts = new Set<string>();
  for (const v of candidates) {
    if (tryParseDateOnly(v.from) === null) throw new RangeError(`rate version ${v.id} has a bad start date`);
    if (starts.has(v.from)) throw new RangeError(`two rate versions for ${code} start on ${v.from}`);
    starts.add(v.from);
  }
  const found = candidates.filter((v) => v.from <= day).sort((a, b) => (a.from < b.from ? 1 : -1))[0];
  if (!found) throw errors.no_rate(`no GST rate for ${code} on ${day}`);
  return found;
}

/** A tax regime behind one interface, so VAT or sales tax can be added beside India GST. */
export interface TaxRegime<Supply, Line> {
  readonly id: string;
  readonly currency: CurrencyCode;
  line(input: GstLineInput & { readonly supply: Supply }): Line;
  invoice(supply: Supply, lines: readonly GstLineInput[]): { lines: Line[]; totals: GstTotals };
}

export const indiaGst: TaxRegime<PlaceOfSupply, GstSplit> = Object.freeze({
  id: "in-gst",
  currency: "INR",
  line: gstSplit,
  invoice: gstInvoice,
});
