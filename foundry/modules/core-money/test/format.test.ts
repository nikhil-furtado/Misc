import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { DEFAULT_FORMAT_CONFIG, createFormatter, money, type Money } from "../src/index";
import { groupDigits } from "../src/digits";

const fmt = createFormatter(); // en-IN, INR, Asia/Kolkata, fractions always
const auto = createFormatter({ fractions: "auto" });
const us = createFormatter({ locale: "en-US", currency: "USD", timeZone: "America/New_York" });
const inr = (minor: number | bigint): Money => money(minor, "INR");
const rupees = (n: number): bigint => BigInt(n) * 100n;
const compact = (paise: number | bigint): string => fmt.moneyCompact(BigInt(paise));

describe("digit grouping", () => {
  it("groups the last three digits then pairs for India, threes elsewhere", () => {
    expect(["0", "1", "999", "1000", "1840", "100000", "1234567", "123456789"].map((d) => groupDigits(d, "indian"))).toEqual([
      "0", "1", "999", "1,000", "1,840", "1,00,000", "12,34,567", "12,34,56,789",
    ]);
    expect(groupDigits("1234567", "international")).toBe("1,234,567");
    expect(groupDigits("0001234", "international")).toBe("1,234");
  });
});

describe("money", () => {
  it("prints paise as rupees with lakh grouping and both decimal places", () => {
    expect([0, 5, 123456789, 118000000].map((m) => fmt.money(m))).toEqual(["\u20B90.00", "\u20B90.05", "\u20B912,34,567.89", "\u20B911,80,000.00"]);
    expect(fmt.money(Number.MAX_SAFE_INTEGER)).toBe("\u20B99,00,71,99,25,47,409.91"); // exact at the safe-integer limit
    expect(fmt.money(inr(10n ** 20n))).toBe("\u20B910,00,00,00,00,00,00,00,000.00");
  });

  it("puts the minus before the symbol, a plus only on request, and no sign on zero", () => {
    expect(fmt.money(-50000)).toBe("-\u20B9500.00");
    expect(fmt.money(50000, { signed: true })).toBe("+\u20B9500.00");
    expect(fmt.money(0, { signed: true })).toBe("\u20B90.00");
    expect(fmt.money(-1, { signed: true })).toBe("-\u20B90.01");
    expect(fmt.money(-49, { fractions: "never" })).toBe("\u20B90");
  });

  it("rounds half-up to whole rupees when fractions are never shown", () => {
    expect(fmt.money(123456749, { fractions: "never" })).toBe("\u20B912,34,567");
    expect(fmt.money(123456750, { fractions: "never" })).toBe("\u20B912,34,568");
    expect(fmt.money(-150, { fractions: "never" })).toBe("-\u20B92");
    expect(fmt.money(49, { fractions: "never" })).toBe("\u20B90");
  });

  it("drops zero fractions in auto mode and omits the symbol on request", () => {
    expect(auto.money(rupees(1234567))).toBe("\u20B912,34,567");
    expect(auto.money(rupees(100))).toBe("\u20B9100");
    expect(auto.money(450)).toBe("\u20B94.50");
    expect(auto.money(-rupees(1000))).toBe("-\u20B91,000");
    expect(auto.money(rupees(1000), { signed: true })).toBe("+\u20B91,000");
    expect(fmt.money(1234500, { symbol: false })).toBe("12,345.00");
  });

  it("formats other currencies with their own exponent and the locale's grouping", () => {
    expect(us.money(1250)).toBe("$12.50");
    expect(us.money(money(123456700, "USD"), { fractions: "auto" })).toBe("$1,234,567");
    expect(us.money(money(1234, "JPY"))).toBe("\u00A51,234");
    expect(us.money(money(1234, "KWD"))).toBe("KWD 1.234");
    expect(fmt.money(money(100, "AED"))).toBe("AED 1.00");
    expect(fmt.money(1234567, { currency: "USD" })).toBe("$12,345.67");
  });

  it("renders the empty mark for a missing, fractional or unknown-currency value", () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, 1.5, null, undefined, "12"]) {
      expect(fmt.money(bad as number), String(bad)).toBe("\u2014");
    }
    expect(fmt.money({ minor: 5n, currency: "XYZ" })).toBe("\u2014");
    expect(createFormatter({ empty: "" }).money(Number.NaN)).toBe("");
  });

  it("prints Rs. on a PDF, where the base fonts have no rupee glyph", () => {
    const pdf = createFormatter({ pdfSafe: true });
    expect(pdf.money(150000)).toBe("Rs. 1,500.00");
    expect(pdf.money(-150000)).toBe("-Rs. 1,500.00");
    expect(pdf.moneyCompact(rupees(1840000))).toBe("Rs. 18.4 L");
    expect(pdf.money(money(100, "USD"))).toBe("$1.00");
    expect(pdf.money(money(100, "EUR"))).toBe("\u20AC1.00");
    expect(createFormatter({ pdfSafe: true, locale: "en-US" }).money(money(100, "INR"))).toBe("Rs. 1.00");
  });
});

describe("compact money", () => {
  it("[INV-core-money-3] compact amounts round at the current unit before choosing the next, so 99,99,999.50 is 1 Cr and never 100 L", () => {
    const table: [bigint, string][] = [
      [9_999_900n, "\u20B999,999"],
      [10_000_000n, "\u20B91 L"],
      [999_999_900n, "\u20B91 Cr"],
      [999_999_950n, "\u20B91 Cr"],
      [1_000_000_000n, "\u20B91 Cr"],
      [110_904_255n, "\u20B911.1 L"],
      [950_000_000n, "\u20B995 L"],
      [999_400_000n, "\u20B999.9 L"],
      [999_500_000n, "\u20B91 Cr"],
      [9_999_950n, "\u20B91 L"],
      [9_999_949n, "\u20B999,999"],
    ];
    for (const [paise, text] of table) expect(compact(paise), String(paise)).toBe(text);
    fc.assert(
      fc.property(fc.bigInt({ min: 0n, max: 10n ** 13n }), (paise) => {
        const indian = compact(paise);
        expect(indian).not.toMatch(/\b100 L$/);
        expect(indian).not.toMatch(/^\u20B91,00,000$/);
        const intl = us.moneyCompact(paise);
        expect(intl).not.toMatch(/\b1,000(\.0)? [KMB]$/);
        expect(compact(-paise)).toBe(paise === 0n || indian === "\u20B90" ? indian : `-${indian}`);
      }),
      { seed: 20261118, numRuns: 600 },
    );
  });

  it("rounds to whole rupees half-up under a lakh and mirrors a negative amount", () => {
    expect([6_480, 58_320, 50_291, 49, 50, 1_534_900].map(compact)).toEqual([
      "\u20B965", "\u20B9583", "\u20B9503", "\u20B90", "\u20B91", "\u20B915,349",
    ]);
    expect(compact(-6_480)).toBe("-\u20B965");
    expect(compact(-9_999_950)).toBe("-\u20B91 L");
    expect(compact(-49)).toBe("\u20B90");
  });

  it("uses lakh and crore with one decimal, half-up, and groups large crore values", () => {
    expect(compact(12_500_000)).toBe("\u20B91.3 L");
    expect(compact(3_450_000_000)).toBe("\u20B93.5 Cr");
    expect(compact(rupees(50_000))).toBe("\u20B950,000");
    expect(compact(10_768_800)).toBe("\u20B91.1 L");
    expect(compact(11_447_900)).toBe("\u20B91.1 L");
    expect(compact(rupees(1_23_00_000))).toBe("\u20B91.2 Cr");
    expect(compact(rupees(45_60_000))).toBe("\u20B945.6 L");
    expect(compact(rupees(12_300))).toBe("\u20B912,300");
    expect(compact(rupees(1234_56_00_000))).toBe("\u20B91,234.6 Cr");
    expect(compact(-rupees(45_60_000))).toBe("-\u20B945.6 L");
    expect(compact(rupees(18_40_000))).toBe("\u20B918.4 L");
    expect(compact(rupees(3_10_00_000))).toBe("\u20B93.1 Cr");
  });

  it("uses K, M, B and T outside India", () => {
    const usd = (dollars: number) => us.moneyCompact(BigInt(dollars) * 100n);
    expect(usd(2_500_000)).toBe("$2.5 M");
    expect(usd(18_400)).toBe("$18.4 K");
    expect(usd(999)).toBe("$999");
    expect(usd(999_950)).toBe("$1 M");
    expect(usd(3_200_000_000)).toBe("$3.2 B");
    expect(usd(7_000_000_000_000)).toBe("$7 T");
  });
});

describe("numbers and percentages", () => {
  it("[INV-core-money-5] number() never prints more decimals than allowed, and shortId keeps the id's case", () => {
    expect(fmt.number(2 / 3)).toBe("0.67");
    expect(createFormatter({ maxFractionDigits: 3 }).number(2 / 3)).toBe("0.667");
    expect(createFormatter({ maxFractionDigits: 0 }).number(2.5)).toBe("3");
    fc.assert(
      fc.property(fc.double({ min: -1e15, max: 1e15, noNaN: true }), (n) => {
        const text = fmt.number(n);
        expect(text.split(".")[1]?.length ?? 0).toBeLessThanOrEqual(DEFAULT_FORMAT_CONFIG.maxFractionDigits);
        expect(text).not.toMatch(/^-0(\.0+)?$/);
      }),
      { seed: 20261119, numRuns: 500 },
    );
    expect(fmt.shortId("AbCdEfGhIjKl")).toBe("AbCdEfGh");
    expect(fmt.shortId("AbCdEf", 4)).toBe("AbCd");
    expect(fmt.shortId("\u{1F600}\u{1F600}ab", 2)).toBe("\u{1F600}\u{1F600}"); // code points, never half a pair
  });

  it("formats counts and decimals in the locale's grouping, half-up on the shortest decimal text", () => {
    expect(fmt.number(1234567)).toBe("12,34,567");
    expect(us.number(1234567)).toBe("1,234,567");
    expect(fmt.number(-3.456, { decimals: 1 })).toBe("-3.5");
    expect(fmt.number(1.005, { decimals: 2 })).toBe("1.01");
    expect(fmt.number(1.5, { decimals: 2 })).toBe("1.50");
    expect(fmt.number(-0.001)).toBe("0");
    expect(fmt.number(12n)).toBe("12");
    expect(fmt.number(-12n, { decimals: 1 })).toBe("-12.0");
    expect(fmt.number(1840000, { compact: true })).toBe("18.4 L");
    expect(us.number(-2_500_000, { compact: true })).toBe("-2.5 M");
    expect(fmt.number(Number.NaN)).toBe("\u2014");
    expect(fmt.number(1e22)).toBe("\u2014");
    expect(fmt.number(1, { decimals: 9 })).toBe("\u2014");
    // Below 1e-6 a number's shortest text is exponent form: it still rounds half-up like any other value.
    expect(fmt.number(5e-7, { decimals: 6 })).toBe("0.000001");
    expect(fmt.number(4.9e-7, { decimals: 6 })).toBe("0.000000");
    expect(fmt.number(-1.25e-7, { decimals: 6 })).toBe("0.000000");
    expect(fmt.number(-5e-7, { decimals: 6 })).toBe("-0.000001");
    expect(fmt.number(Number.MIN_VALUE, { decimals: 6 })).toBe("0.000000");
  });

  it("formats basis points as a percentage and never prints -0%", () => {
    expect(fmt.percentBp(1800)).toBe("18%");
    expect(fmt.percentBp(1850)).toBe("18.5%");
    expect(fmt.percentBp(1234)).toBe("12.34%");
    expect(fmt.percentBp(1850, { decimals: 1 })).toBe("18.5%");
    expect(fmt.percentBp(1850, { decimals: 0 })).toBe("19%");
    expect(fmt.percentBp(-5, { decimals: 0 })).toBe("0%");
    expect(fmt.percentBp(250, { signed: true })).toBe("+2.5%");
    expect(fmt.percentBp(-250)).toBe("-2.5%");
    expect(fmt.percentBp(12.5)).toBe("\u2014");
  });

  it("writes words and ordinals", () => {
    expect(fmt.words(1234)).toBe("One Thousand Two Hundred Thirty Four");
    expect(fmt.words(1_23_45_678)).toBe("One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight");
    expect(us.words(1_234_567)).toBe("One Million Two Hundred Thirty Four Thousand Five Hundred Sixty Seven");
    expect(fmt.words(0)).toBe("Zero");
    expect(fmt.words(-7)).toBe("Minus Seven");
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 103, 112, -1].map((n) => fmt.ordinal(n))).toEqual([
      "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "103rd", "112th", "-1st",
    ]);
    expect(fmt.ordinal(1.5)).toBe("\u2014");
    // Past the largest international scale word there are no words: the empty mark, never a thrown RangeError.
    expect(us.words(10n ** 21n)).toBe("\u2014");
    expect(us.words(-(10n ** 21n))).toBe("\u2014");
    expect(us.words(10n ** 21n - 1n)).toContain("Quintillion");
  });
});

describe("amounts in words", () => {
  it("spells amounts the way an Indian invoice does, lakh and crore, never million", () => {
    expect(fmt.moneyWords(118000000)).toBe("Rupees Eleven Lakh Eighty Thousand Only");
    expect(fmt.moneyWords(50050)).toBe("Rupees Five Hundred and Fifty Paise Only");
    expect(fmt.moneyWords(0)).toBe("Rupees Zero Only");
    expect(fmt.moneyWords(50)).toBe("Fifty Paise Only");
    expect(fmt.moneyWords(199_900)).toBe("Rupees One Thousand Nine Hundred Ninety Nine Only");
    expect(fmt.moneyWords(29_900)).toBe("Rupees Two Hundred Ninety Nine Only");
    expect(fmt.moneyWords(10_00_000)).toBe("Rupees Ten Thousand Only");
    expect(fmt.moneyWords(1_23_45_678_00)).toBe("Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only");
    expect(fmt.moneyWords(199_950)).toBe("Rupees One Thousand Nine Hundred Ninety Nine and Fifty Paise Only");
    expect(fmt.moneyWords(rupees(1_00_00_000))).toContain("Crore");
    expect(fmt.moneyWords(-199_900)).toBe("Minus Rupees One Thousand Nine Hundred Ninety Nine Only");
    expect(us.moneyWords(money(1_000_000_05, "USD"))).toBe("US Dollars One Million and Five Cents Only");
    expect(fmt.moneyWords(money(5, "JPY"))).toBe("\u2014"); // no names for it: the empty mark, never a wrong currency word
    expect(fmt.moneyWords(1n)).toBe("One Paisa Only");
    expect(fmt.moneyWords(101)).toBe("Rupees One and One Paisa Only");
    expect(us.moneyWords(money(1, "USD"))).toBe("One Cent Only");
    expect(us.moneyWords(money(10n ** 23n, "USD"))).toBe("\u2014"); // too large for words: the empty mark, never a throw
  });
});

describe("several currencies", () => {
  it("lists one total per currency, the configured currency first, zeros and hidden currencies dropped", () => {
    expect(fmt.moneyByCurrency([money(250, "USD"), inr(100), money(100, "EUR")])).toBe("\u20B91.00 \u00B7 \u20AC1.00 \u00B7 $2.50");
    expect(fmt.moneyByCurrency([])).toBe("\u20B90.00");
    expect(fmt.moneyByCurrency([inr(100), inr(-100)])).toBe("\u20B90.00");
    const hide = createFormatter({ hiddenCurrencies: ["USD"] });
    expect(hide.money(money(100, "USD"))).toBe("\u2014");
    expect(hide.moneyByCurrency([money(100, "USD")])).toBe("\u2014");
    expect(hide.moneyByCurrency([money(100, "USD"), inr(5)])).toBe("\u20B90.05");
    expect(fmt.moneyByCurrency([{ minor: 5n, currency: "XYZ" }])).toBe("\u2014");
    expect(fmt.moneyByCurrency([{ minor: 5n, currency: "XYZ" }, inr(5)])).toBe("\u20B90.05");
  });

  it("refuses a bad configuration when the formatter is made, not when it prints", () => {
    expect(() => createFormatter({ timeZone: "Mars/Olympus" })).toThrow(RangeError);
    expect(() => createFormatter({ currency: "XYZ" })).toThrow(/currency/);
    expect(() => createFormatter({ hiddenCurrencies: ["usd"] })).toThrow(/currency/);
    expect(() => createFormatter({ maxFractionDigits: 7 })).toThrow(RangeError);
    expect(() => createFormatter({ locale: "not a locale!" })).toThrow(RangeError);
    expect(Object.isFrozen(fmt.config)).toBe(true);
    expect(fmt.config).toEqual(DEFAULT_FORMAT_CONFIG);
  });
});
