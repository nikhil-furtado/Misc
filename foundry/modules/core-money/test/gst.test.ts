import { describe, expect, it } from "vitest";
import { gstInvoice, gstRateOn, gstSplit, indiaGst, money, placeOfSupply, type Money, type MoneyTypes, type PlaceOfSupply } from "../src/index";
import { gstinOf, panOf, reasonOf } from "./helpers";

const MAHARASHTRA = "27";
const KARNATAKA = "29";
const inr = (minor: number | bigint): Money => money(minor, "INR");
const intra = placeOfSupply({ supplierState: MAHARASHTRA, kind: "b2c" });
const inter = placeOfSupply({ supplierState: MAHARASHTRA, kind: "b2c", customerState: KARNATAKA });
const fromGross = (gross: number | bigint, supply: PlaceOfSupply, rateBps = 1800) =>
  gstSplit({ amount: inr(gross), rateBps, inclusive: true, supply });
const heads = (s: ReturnType<typeof gstSplit>) => [s.taxable, s.cgst, s.sgst, s.igst, s.tax, s.total].map((m) => m.minor);
const companyGstin = (state: string) => gstinOf(state, panOf("AAA", "C", "X", "1234", "K"));

describe("GST on a line", () => {
  it("backs the taxable value out of a 1,999 rupee tax-inclusive price", () => {
    const s = fromGross(199_900, intra);
    // 199900 / 1.18 = 169406.78, half-up to 169407 paise.
    expect(heads(s)).toEqual([169_407n, 15_247n, 15_246n, 0n, 30_493n, 199_900n]);
    expect(fromGross(29_900, intra).taxable.minor).toBe(25_339n);
  });

  it("charges CGST plus SGST inside a state and one IGST line across states, the same tax either way", () => {
    const a = fromGross(199_900, intra);
    const b = fromGross(199_900, inter);
    expect([a.interState, b.interState]).toEqual([false, true]);
    expect([b.cgst.minor, b.sgst.minor, b.igst.minor]).toEqual([0n, 0n, a.tax.minor]);
  });

  it("gives the odd paisa of a halved tax to CGST so the halves still add up", () => {
    const odd = gstSplit({ amount: inr(4900), rateBps: 500, supply: intra });
    expect([odd.tax.minor, odd.cgst.minor, odd.sgst.minor]).toEqual([245n, 123n, 122n]);
    const even = gstSplit({ amount: inr(490000), rateBps: 500, supply: intra });
    expect([even.tax.minor, even.cgst.minor + even.sgst.minor, even.igst.minor]).toEqual([24_500n, 24_500n, 0n]);
    const igst = gstSplit({ amount: inr(490000), rateBps: 500, supply: inter });
    expect([igst.igst.minor, igst.cgst.minor, igst.sgst.minor]).toEqual([24_500n, 0n, 0n]);
  });

  it("[INV-core-money-9] every head reconciles to the paisa for every price in the range, at every rate, and a credit note mirrors it", () => {
    const grosses: bigint[] = [];
    for (let r = 0n; r <= 20_000n; r += 1n) grosses.push(r * 100n);
    for (let p = 0n; p <= 5_000n; p += 1n) grosses.push(p);
    let checked = 0;
    for (const gross of grosses) {
      for (const supply of [intra, inter]) {
        const s = fromGross(gross, supply);
        expect(s.taxable.minor + s.cgst.minor + s.sgst.minor + s.igst.minor).toBe(gross);
        expect(s.total.minor).toBe(gross);
        expect(s.cgst.minor + s.sgst.minor + s.igst.minor).toBe(s.tax.minor);
        const gap = s.cgst.minor - s.sgst.minor;
        expect(gap === 0n || gap === 1n).toBe(true);
        expect(s.igst.minor === 0n || (s.cgst.minor === 0n && s.sgst.minor === 0n)).toBe(true);
        const expected = (s.taxable.minor * 1800n * 2n + 10_000n) / 20_000n; // half-up 18% of the taxable value
        const diff = s.tax.minor - expected;
        expect(diff >= -1n && diff <= 1n).toBe(true);
        checked += 1;
      }
    }
    expect(checked).toBe(grosses.length * 2);
    for (const rateBps of [0, 500, 1200, 1800, 2800, 4000]) {
      for (let r = 0; r <= 2_500; r += 7) {
        for (const inclusive of [true, false]) {
          const s = gstSplit({ amount: inr(r * 100 + (r % 100)), rateBps, inclusive, supply: intra });
          expect(s.taxable.minor + s.cgst.minor + s.sgst.minor).toBe(s.total.minor);
          const credit = gstSplit({ amount: inr(-(r * 100 + (r % 100))), rateBps, inclusive, supply: intra });
          expect(heads(credit)).toEqual(heads(s).map((x) => -x));
        }
      }
    }
  });

  it("refuses a fractional amount, another currency and an impossible rate", () => {
    expect(reasonOf(() => fromGross(199_900.5, intra))).toBe("invalid_amount");
    expect(reasonOf(() => gstSplit({ amount: money(100, "USD"), rateBps: 1800, supply: intra }))).toBe("currency_mismatch");
    for (const rateBps of [18.5, -1, 99_999, Number.NaN]) {
      expect(reasonOf(() => fromGross(100, intra, rateBps)), String(rateBps)).toBe("invalid_rate");
    }
  });
});

describe("place of supply", () => {
  it("[INV-core-money-14] SEZ is always inter-state, exports are place 96, both zero-rated under a LUT, and a bad declared state is refused", () => {
    const sez = placeOfSupply({ supplierState: MAHARASHTRA, kind: "sez", customerState: MAHARASHTRA });
    expect([sez.code, sez.interState, sez.zeroRated]).toEqual([MAHARASHTRA, true, true]);
    const paid = placeOfSupply({ supplierState: MAHARASHTRA, kind: "sez", customerGstin: companyGstin(MAHARASHTRA), lut: false });
    expect([paid.interState, paid.zeroRated]).toEqual([true, false]);
    const sezLine = gstSplit({ amount: inr(100_000), rateBps: 1800, supply: paid });
    expect([sezLine.igst.minor, sezLine.cgst.minor]).toEqual([18_000n, 0n]);
    const zero = gstSplit({ amount: inr(100_000), rateBps: 1800, supply: sez });
    expect(heads(zero)).toEqual([100_000n, 0n, 0n, 0n, 0n, 100_000n]);
    const exp = placeOfSupply({ supplierState: MAHARASHTRA, kind: "export" });
    expect([exp.code, exp.name, exp.interState, exp.zeroRated]).toEqual(["96", "Other Country", true, true]);
    expect(placeOfSupply({ supplierState: MAHARASHTRA, kind: "export", lut: false }).zeroRated).toBe(false);
    expect(reasonOf(() => placeOfSupply({ supplierState: MAHARASHTRA, kind: "b2c", customerState: "xx" }))).toBe("invalid_state");
    expect(reasonOf(() => placeOfSupply({ supplierState: MAHARASHTRA, kind: "b2c", customerState: "99" }))).toBe("invalid_state");
    expect(reasonOf(() => placeOfSupply({ supplierState: "ZZ", kind: "b2c" }))).toBe("invalid_state");
    expect(reasonOf(() => placeOfSupply({ supplierState: MAHARASHTRA, kind: "sez" }))).toBe("invalid_state");
    // A kind from an untyped body that is not one of the four is refused, never treated as b2c (which skips the GSTIN).
    for (const kind of ["B2B", "foo", "", undefined, null, 1]) {
      const input = { supplierState: MAHARASHTRA, kind, customerState: KARNATAKA } as unknown as MoneyTypes.SupplyInput;
      expect(reasonOf(() => placeOfSupply(input)), String(kind)).toBe("invalid_kind");
    }
    // Legacy codes (25, 28) live only inside older GSTINs: never a declared supplier or customer state.
    for (const legacy of ["25", "28"]) {
      expect(reasonOf(() => placeOfSupply({ supplierState: legacy, kind: "b2c" })), legacy).toBe("invalid_state");
      expect(reasonOf(() => placeOfSupply({ supplierState: MAHARASHTRA, kind: "b2c", customerState: legacy })), legacy).toBe("invalid_state");
      expect(reasonOf(() => placeOfSupply({ supplierState: MAHARASHTRA, kind: "sez", customerState: legacy })), legacy).toBe("invalid_state");
    }
    expect(placeOfSupply({ supplierState: MAHARASHTRA, kind: "b2b", customerGstin: companyGstin("25") }).code).toBe("25");
  });

  it("uses the supplier's state for a walk-in buyer with no address, and a GSTIN's state over a declared one", () => {
    expect(placeOfSupply({ supplierState: MAHARASHTRA, kind: "b2c" }).code).toBe(MAHARASHTRA);
    expect(placeOfSupply({ supplierState: MAHARASHTRA, kind: "b2c", customerState: " 29 " }).code).toBe(KARNATAKA);
    const b2b = placeOfSupply({ supplierState: MAHARASHTRA, kind: "b2b", customerState: KARNATAKA, customerGstin: companyGstin("33") });
    expect([b2b.code, b2b.name, b2b.interState]).toEqual(["33", "Tamil Nadu", true]);
    expect(placeOfSupply({ supplierState: MAHARASHTRA, kind: "b2b", customerGstin: companyGstin(MAHARASHTRA) }).interState).toBe(false);
  });

  it("requires a valid GSTIN for a b2b supply", () => {
    expect(reasonOf(() => placeOfSupply({ supplierState: MAHARASHTRA, kind: "b2b" }))).toBe("invalid_gstin");
    const g = companyGstin(KARNATAKA);
    const broken = `${g.slice(0, 14)}${g.endsWith("A") ? "B" : "A"}`;
    expect(reasonOf(() => placeOfSupply({ supplierState: MAHARASHTRA, kind: "b2b", customerGstin: broken }))).toBe("invalid_gstin");
  });
});

describe("invoices", () => {
  const lines = [
    { amount: inr(4900), rateBps: 500 },
    { amount: inr(199_900), rateBps: 1800, inclusive: true },
    { amount: inr(12_345), rateBps: 1200 },
  ];

  it("totals are the sums of the lines, intra-state", () => {
    const { lines: out, totals } = gstInvoice(intra, lines);
    expect(out.map(heads)).toEqual([
      [4_900n, 123n, 122n, 0n, 245n, 5_145n],
      [169_407n, 15_247n, 15_246n, 0n, 30_493n, 199_900n],
      [12_345n, 741n, 740n, 0n, 1_481n, 13_826n],
    ]);
    expect([totals.taxable, totals.cgst, totals.sgst, totals.igst, totals.tax, totals.total].map((m) => m.minor)).toEqual([
      186_652n, 16_111n, 16_108n, 0n, 32_219n, 218_871n,
    ]);
  });

  it("totals are the sums of the lines, inter-state and export", () => {
    const { totals } = gstInvoice(inter, lines);
    expect([totals.cgst.minor, totals.sgst.minor, totals.igst.minor, totals.total.minor]).toEqual([0n, 0n, 32_219n, 218_871n]);
    const exported = indiaGst.invoice(placeOfSupply({ supplierState: MAHARASHTRA, kind: "export" }), lines);
    expect([exported.totals.tax.minor, exported.totals.total.minor]).toEqual([0n, 4_900n + 199_900n + 12_345n]);
    expect(gstInvoice(intra, []).totals.total.minor).toBe(0n);
    expect(indiaGst.line({ ...lines[0]!, supply: intra })).toEqual(gstSplit({ ...lines[0]!, supply: intra }));
    expect([indiaGst.id, indiaGst.currency]).toEqual(["in-gst", "INR"]);
  });
});

describe("rates over time", () => {
  const schedule = [
    { id: "r-2017", code: "9983", rateBps: 1800, from: "2017-07-01" },
    { id: "r-2025", code: "9983", rateBps: 500, from: "2025-09-22" },
    { id: "s-2017", code: "9954", rateBps: 1200, from: "2017-07-01" },
  ];

  it("[INV-core-money-10] the rate is looked up by an Indian calendar date and a Date or a timestamp is refused", () => {
    expect(gstRateOn(schedule, "9983", "2025-09-21").id).toBe("r-2017");
    expect(gstRateOn(schedule, "9983", "2025-09-22").id).toBe("r-2025");
    expect(gstRateOn(schedule, "9954", "2030-01-01").rateBps).toBe(1200);
    for (const bad of [new Date(Date.UTC(2025, 8, 22)), Date.UTC(2025, 8, 22), "2025-09-22T00:00:00Z", "22/09/2025", "2025-02-30", null]) {
      expect(() => gstRateOn(schedule, "9983", bad), String(bad)).toThrow(TypeError);
    }
  });

  it("refuses an unknown code, a day before the first rate and two versions starting the same day", () => {
    expect(reasonOf(() => gstRateOn(schedule, "0000", "2025-09-22"))).toBe("no_rate");
    expect(reasonOf(() => gstRateOn(schedule, "9983", "2017-06-30"))).toBe("no_rate");
    const twice = [...schedule, { id: "dup", code: "9983", rateBps: 400, from: "2025-09-22" }];
    expect(() => gstRateOn(twice, "9983", "2026-01-01")).toThrow(RangeError);
    expect(() => gstRateOn([{ id: "bad", code: "1", rateBps: 1, from: "soon" }], "1", "2026-01-01")).toThrow(RangeError);
  });
});
