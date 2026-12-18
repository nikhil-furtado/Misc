import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  CURRENCY_EXPONENT,
  add,
  allocate,
  cmp,
  createFormatter,
  money,
  mulDivRound,
  mulRate,
  neg,
  parseMoney,
  sub,
  sumByCurrency,
  toDecimal,
  type Money,
} from "../src/index";
import { divRound } from "../src/money";
import { reasonOf } from "./helpers";

const inr = (minor: number | bigint): Money => money(minor, "INR");
const total = (parts: readonly Money[]): bigint => parts.reduce((s, m) => s + m.minor, 0n);
const PROPERTY = { seed: 20261117, numRuns: 400 } as const;

describe("splitting money", () => {
  it("[INV-core-money-1] allocate always returns parts that sum to the amount exactly, for any amount and weights", () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: -(10n ** 15n), max: 10n ** 15n }),
        fc.array(fc.integer({ min: 0, max: 1_000_000 }), { minLength: 1, maxLength: 12 }).filter((w) => w.some((x) => x > 0)),
        (amount, weights) => {
          const parts = allocate(inr(amount), weights);
          expect(parts).toHaveLength(weights.length);
          expect(total(parts)).toBe(amount);
          parts.forEach((p, i) => {
            if (weights[i] === 0) expect(p.minor).toBe(0n); // a zero weight is allocated nothing
            expect(p.currency).toBe("INR");
          });
          const mirrored = allocate(inr(-amount), weights).map((p) => -p.minor);
          expect(mirrored).toEqual(parts.map((p) => p.minor)); // a refund splits as the mirror of the charge
        },
      ),
      PROPERTY,
    );
  });

  it("splits adversarial amounts and weights without losing a paisa", () => {
    const cases: { amount: bigint; weights: number[] }[] = [
      { amount: 100000n, weights: [1, 1, 1] },
      { amount: 1n, weights: [1, 1, 1] },
      { amount: 999983n, weights: [7, 11, 13, 17, 19] },
      { amount: 100n, weights: [0, 1, 0, 1] },
      { amount: 100000n, weights: [1, 999999] },
      { amount: 7n, weights: [3, 3, 1] },
      { amount: -100000n, weights: [1, 1, 1] },
      { amount: -1n, weights: [5, 5] },
      { amount: 123456789n, weights: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
    ];
    for (const { amount, weights } of cases) expect(total(allocate(inr(amount), weights))).toBe(amount);
  });

  it("add and sub are inverse, add is commutative, and neither ever loses a minor unit", () => {
    const amount = fc.bigInt({ min: -(10n ** 24n), max: 10n ** 24n }).map(inr);
    fc.assert(
      fc.property(amount, amount, amount, (a, b, c) => {
        expect(sub(add(a, b), b)).toEqual(a);
        expect(add(sub(a, b), b)).toEqual(a);
        expect(add(a, b)).toEqual(add(b, a));
        expect(add(a, b, c).minor).toBe(a.minor + b.minor + c.minor);
        expect(add(a, neg(a)).minor).toBe(0n);
      }),
      PROPERTY,
    );
  });

  it("gives a zero weight nothing, breaks ties toward the lower index and is the same on every run", () => {
    expect(allocate(inr(100), [0, 1, 0, 1]).map((m) => m.minor)).toEqual([0n, 50n, 0n, 50n]);
    expect(allocate(inr(1), [1, 1]).map((m) => m.minor)).toEqual([1n, 0n]); // the odd paisa goes first
    expect(allocate(inr(5), [1, 1, 1]).map((m) => m.minor)).toEqual([2n, 2n, 1n]);
    expect(allocate(inr(100000), [7, 11, 13])).toEqual(allocate(inr(100000), [7, 11, 13]));
  });

  it("refuses an empty, negative or fractional weight list and a non-zero amount over zero weight", () => {
    expect(reasonOf(() => allocate(inr(1), []))).toBe("invalid_weights");
    expect(reasonOf(() => allocate(inr(1), [1, -1]))).toBe("invalid_weights");
    expect(reasonOf(() => allocate(inr(1), [0.5, 0.5]))).toBe("invalid_amount");
    expect(reasonOf(() => allocate(inr(1), [0, 0]))).toBe("invalid_weights");
    expect(allocate(inr(0), [0, 0]).map((m) => m.minor)).toEqual([0n, 0n]);
  });
});

describe("currencies", () => {
  it("[INV-core-money-2] arithmetic never mixes currencies and totals stay one per currency", () => {
    const rupees = inr(10000);
    const dollars = money(10000, "USD");
    expect(reasonOf(() => add(rupees, dollars))).toBe("currency_mismatch");
    expect(reasonOf(() => add(rupees, rupees, dollars))).toBe("currency_mismatch");
    expect(reasonOf(() => sub(rupees, dollars))).toBe("currency_mismatch");
    expect(reasonOf(() => cmp(rupees, dollars))).toBe("currency_mismatch");
    const totals = sumByCurrency([rupees, dollars, inr(5), money(1, "USD")]);
    expect([...totals.entries()].map(([c, m]) => [c, m.minor])).toEqual([["INR", 10005n], ["USD", 10001n]]);
    const fmt = createFormatter();
    expect(fmt.moneyByCurrency([money(250, "USD"), inr(150000), inr(-50000)])).toBe("\u20B91,000.00 \u00B7 $2.50");
  });

  it("refuses an unknown currency instead of guessing two decimals", () => {
    for (const bad of ["XYZ", "inr", "", "RUPEE", 5]) expect(reasonOf(() => money(1, bad as string))).toBe("unknown_currency");
    expect(CURRENCY_EXPONENT["JPY"]).toBe(0);
    expect(CURRENCY_EXPONENT["KWD"]).toBe(3);
    expect(Object.isFrozen(CURRENCY_EXPONENT)).toBe(true);
  });
});

describe("rounding", () => {
  it("[INV-core-money-12] half-up rounds half away from zero, so a reversal is the exact mirror of what it reverses", () => {
    expect(mulDivRound(5, 1, 2)).toBe(3n);
    expect(mulDivRound(-5, 1, 2)).toBe(-3n);
    expect(mulDivRound(5, -1, 2)).toBe(-3n);
    expect(mulDivRound(-5, -1, 2)).toBe(3n);
    fc.assert(
      fc.property(fc.bigInt({ min: -(10n ** 18n), max: 10n ** 18n }), fc.bigInt({ min: 1n, max: 10n ** 9n }), (n, d) => {
        expect(divRound(-n, d)).toBe(-divRound(n, d));
        const r = divRound(n, d);
        expect((n - r * d) * 2n <= d && (n - r * d) * 2n >= -d).toBe(true); // within half a unit
      }),
      PROPERTY,
    );
    for (const value of [1n, 7n, 99n, 12345n, 999983n, 100000n]) {
      expect(mulDivRound(-value, 500n, 10000n)).toBe(-mulDivRound(value, 500n, 10000n));
    }
  });

  it("offers the other rounding modes explicitly and refuses division by zero", () => {
    expect([5n, -5n, 7n, -7n].map((n) => divRound(n, 2n, "half-even"))).toEqual([2n, -2n, 4n, -4n]);
    expect([7n, -7n].map((n) => divRound(n, 2n, "floor"))).toEqual([3n, -4n]);
    expect([7n, -7n].map((n) => divRound(n, 2n, "ceil"))).toEqual([4n, -3n]);
    expect([7n, -7n].map((n) => divRound(n, 2n, "trunc"))).toEqual([3n, -3n]);
    expect(divRound(7n, -2n)).toBe(-4n);
    expect(() => mulDivRound(100n, 1n, 0n)).toThrow(RangeError);
    expect(mulRate(inr(4900), 500).minor).toBe(245n);
    expect(mulRate(inr(-4900), 500).minor).toBe(-245n);
  });
});

describe("amounts are integers of minor units", () => {
  it("[INV-core-money-13] a fraction of a minor unit or an unsafe number is refused, never rounded", () => {
    for (const bad of [12.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53, -(2 ** 60), "100", null]) {
      expect(reasonOf(() => money(bad as number, "INR")), String(bad)).toBe("invalid_amount");
    }
    expect(money(Number.MAX_SAFE_INTEGER, "INR").minor).toBe(9007199254740991n);
    expect(money(10n ** 30n, "INR").minor).toBe(10n ** 30n); // bigint has no ceiling
    const fmt = createFormatter();
    expect(fmt.money(12.5)).toBe("\u2014");
    expect(fmt.money(2 ** 60)).toBe("\u2014");
    expect(fmt.money(Number.NaN)).toBe("\u2014");
  });

  it("neg, sub and cmp keep the currency and the exact value", () => {
    expect(neg(inr(5))).toEqual(inr(-5));
    expect(sub(inr(5), inr(7))).toEqual(inr(-2));
    expect([cmp(inr(1), inr(2)), cmp(inr(2), inr(2)), cmp(inr(3), inr(2))]).toEqual([-1, 0, 1]);
    expect(Object.isFrozen(inr(1))).toBe(true);
  });

  it("writes plain decimal text for exports, with no grouping or symbol", () => {
    expect(toDecimal(inr(123456789))).toBe("1234567.89");
    expect(toDecimal(inr(-5))).toBe("-0.05");
    expect(toDecimal(money(1234, "JPY"))).toBe("1234");
    expect(toDecimal(money(1234, "KWD"))).toBe("1.234");
  });
});

describe("parsing typed amounts", () => {
  it("reads typed rupee amounts with or without lakh grouping, a symbol or a sign", () => {
    const p = (s: string) => parseMoney(s, "INR")?.minor ?? null;
    expect(p("\u20B9 12,34,567.50")).toBe(123456750n);
    expect(p("1234567")).toBe(123456700n);
    expect(p("12.5")).toBe(1250n);
    expect(p("Rs. 100")).toBe(10000n);
    expect(p("INR 100.05")).toBe(10005n);
    expect(p("-500")).toBe(-50000n);
    expect(p("+0.01")).toBe(1n);
    expect(p("7.")).toBe(700n);
    expect(p("\u2212\u20B95")).toBe(-500n);
    expect(p("\u20B9-5")).toBe(-500n);
    expect(p("1,234,567.00")).toBe(123456700n);
  });

  it("reads back every amount the formatter prints, in Indian and in international grouping", () => {
    const india = createFormatter({ locale: "en-IN", currency: "INR" });
    const us = createFormatter({ locale: "en-US", currency: "USD" });
    fc.assert(
      fc.property(fc.bigInt({ min: -(10n ** 18n), max: 10n ** 18n }), (minor) => {
        expect(parseMoney(india.money(minor), "INR")?.minor).toBe(minor);
        expect(parseMoney(us.money(minor), "USD")?.minor).toBe(minor);
      }),
      { seed: 20261218, numRuns: 400 },
    );
  });

  it("[INV-core-money-11] more decimals than the currency has, exponents, stray commas and junk are refused, never rounded", () => {
    const refused = [
      "", "   ", "12.345", "0.001", "1e5", "abc", "1,2", "12,", ",12", "1..2", "--5", "\u20B9", "5 5", "0x10", "$5", "Infinity",
      // A comma typed as a decimal point, or grouping that is neither Indian nor international: never a 100x misread.
      "1,50", "10,00", "1,000,00", "12,345,67", "0,000", "01,000", "1,0000", "1,00", "12,34", "1,23,4567", "1,,000",
      "1,000,", "1,00,000,000", "1, 000", "\u20B91,50", "-1,50", "1,50.00",
    ];
    for (const s of refused) expect(parseMoney(s, "INR"), JSON.stringify(s)).toBeNull();
    for (const s of ["$1,00", "1,00", "12,345,67", "1,000,00"]) expect(parseMoney(s, "USD"), JSON.stringify(s)).toBeNull();
    // Well-formed grouping is still read: international threes and Indian pairs ending in a three.
    const accepted: readonly (readonly [string, bigint])[] = [
      ["1,000", 100000n], ["12,345", 1234500n], ["1,234,567", 123456700n], ["123,456,789.05", 12345678905n],
      ["1,00,000", 10000000n], ["12,34,567.50", 123456750n], ["1,05,000", 10500000n], ["1,23,45,67,890", 123456789000n],
      ["0", 0n], ["007", 700n], ["1000", 100000n], ["-1,000.5", -100050n],
    ];
    for (const [s, minor] of accepted) expect(parseMoney(s, "INR")?.minor, s).toBe(minor);
    expect(parseMoney("$1,000.25", "USD")?.minor).toBe(100025n);
    expect(parseMoney("1.5", "JPY")).toBeNull();
    expect(parseMoney("1.234", "KWD")?.minor).toBe(1234n);
    expect(parseMoney("$5", "USD")?.minor).toBe(500n);
    expect(parseMoney("9".repeat(65), "INR")).toBeNull(); // over 64 characters
    expect(parseMoney(12, "INR")).toBeNull();
    expect(parseMoney("99999999999999999", "INR")?.minor).toBe(9999999999999999900n); // beyond 2^53, still exact
  });
});
