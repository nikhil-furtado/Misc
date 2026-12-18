import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { maskPhone, normalisePhone, phoneMatches } from "../src/index";

// Every number here is an obvious placeholder (a run of the digits 9876543210, or a 555-01xx number).
const INDIAN = ["98765 43210", "+91-98765-43210", "091 98765 43210", "0091 98765 43210", "(098765) 43210", "919876543210", "+91 9876543210",
  "(+91) 98765 43210", "( +91 ) 98765-43210", "(+91)9876543210"];
const BOB = "+91 87654 32109";

describe("normalising a number", () => {
  it("reads the ways people type an Indian number as one E.164 number", () => {
    for (const raw of INDIAN) {
      expect(normalisePhone(raw), raw).toEqual({ valid: true, e164: "+919876543210", national: "9876543210", country: "IN", mobileLike: true });
    }
    expect(normalisePhone("+91 43210 98765")).toMatchObject({ valid: true, mobileLike: false }); // a landline
    // mobileLike is the first digit only: a landline whose area code starts 6-8 looks like a mobile (never gate SMS on it).
    expect(normalisePhone("+91 89 0123 4567")).toMatchObject({ valid: true, mobileLike: true }); // a landline-style area code
    expect(normalisePhone("(+1) 212 555 0142")).toMatchObject({ valid: true, e164: "+12125550142" });
    for (const raw of ["(+91 98765 43210", "((+91)) 98765 43210", "98765 (+91) 43210"]) {
      expect(normalisePhone(raw).reason, raw).toBe("bad_characters");
    }
  });

  it("says why a number is refused", () => {
    expect(normalisePhone("").reason).toBe("empty");
    expect(normalisePhone(null).reason).toBe("empty");
    expect(normalisePhone("call me").reason).toBe("bad_characters");
    expect(normalisePhone("12345").reason).toBe("too_short");
    expect(normalisePhone("98765432101").reason).toBe("too_long");
    expect(normalisePhone("9".repeat(41)).reason).toBe("too_long");
    expect(normalisePhone("+91 0123456789").reason).toBe("invalid_for_country");
    expect(normalisePhone("+1234").reason).toBe("too_short");
    expect(normalisePhone("+0 123 456 789").reason).toBe("invalid_for_country");
    expect(normalisePhone("2125550142", { defaultCountry: "US" }).reason).toBe("needs_country_code");
    expect(normalisePhone("+1 (212) 555-0142")).toEqual({ valid: true, e164: "+12125550142", national: null, country: null, mobileLike: null });
  });

  it("hands other countries to an injected parser and checks what it returns", () => {
    const parse = (input: string) => (input.replace(/\D/g, "").endsWith("2125550142") ? { e164: "+12125550142", national: "2125550142", country: "US" } : null);
    expect(normalisePhone("212 555 0142", { defaultCountry: "US", parse })).toMatchObject({ valid: true, e164: "+12125550142", country: "US" });
    expect(normalisePhone("+1 212 555 0142", { parse })).toMatchObject({ valid: true, country: "US" });
    expect(normalisePhone("212 555 0199", { defaultCountry: "US", parse }).reason).toBe("invalid_for_country");
    const liar = () => ({ e164: "not a number", national: "", country: "US" });
    expect(normalisePhone("212 555 0142", { defaultCountry: "US", parse: liar }).reason).toBe("invalid_for_country");
  });

  it("[INV-core-money-8] normalising a normalised number gives the same result", () => {
    const typed = fc.stringMatching(/^(\(\+91\) ?|(\+|00)?(91)?[ -]?)[6-9]\d{4}[ -]?\d{5}$/);
    const anything = fc.string({ unit: fc.constantFrom(..."0123456789+ -()./"), maxLength: 24 });
    fc.assert(
      fc.property(fc.oneof(typed, anything), (raw) => {
        const once = normalisePhone(raw);
        if (!once.valid || once.e164 === null) return;
        expect(normalisePhone(once.e164)).toEqual(once);
        expect(normalisePhone(once.e164, { defaultCountry: "US" })).toEqual(once);
      }),
      { seed: 20261120, numRuns: 800 },
    );
  });
});

describe("masking", () => {
  it("shows the country code and the last four digits only", () => {
    expect(maskPhone("98765 43210")).toBe("+91 \u2022\u2022\u2022\u2022\u2022\u20223210");
    expect(maskPhone("+1 (212) 555-0142")).toBe("+\u2022\u2022\u2022\u2022\u2022\u2022\u20220142");
    expect(maskPhone("nope")).toBe("\u2022\u2022\u2022\u2022");
  });
});

describe("matching records by number", () => {
  it("[INV-core-money-6] a number suggests every record that shares it and is never an identity: an invalid or empty number matches nothing", () => {
    const records = [
      { id: "a", phone: "98765 43210" },
      { id: "b", phone: BOB },
      { id: "c", phone: "+91-98765-43210" }, // a family sharing one number: both are suggested, neither is chosen
      { id: "d", phone: "" },
      { id: "e", phone: "not a number" },
      { id: "f", phone: null },
    ];
    const ids = (phone: unknown) => phoneMatches(phone, records, (r) => r.phone).map((r) => r.id);
    expect(ids("091 98765 43210")).toEqual(["a", "c"]);
    expect(ids(BOB)).toEqual(["b"]);
    expect(ids("")).toEqual([]);
    expect(ids(null)).toEqual([]);
    expect(ids("not a number")).toEqual([]);
    expect(ids("12345")).toEqual([]);
    expect(phoneMatches("98765 43210", [], (r: { phone: string }) => r.phone)).toEqual([]);
  });
});
