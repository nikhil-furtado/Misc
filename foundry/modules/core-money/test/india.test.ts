import { describe, expect, it } from "vitest";
import {
  GST_STATES,
  gstinCheckChar,
  isValidGstin,
  isValidIfsc,
  isValidPan,
  isValidPincode,
  stateFromGstin,
  validateGstin,
} from "../src/index";
import { checkCharOf, gstinOf, panOf, tdsGstinOf } from "./helpers";

const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const STATES = ["01", "07", "09", "19", "24", "27", "29", "32", "33", "36", "37", "38", "97", "25", "28"];
const PANS = [panOf("AAA", "C", "X", "1234", "K"), panOf("BCD", "P", "Q", "9876", "Z")];

/** 30 synthetic GSTINs in the real format, each built at test time with an independently computed check character. */
const SAMPLES = STATES.flatMap((st, i) => PANS.map((pan, j) => gstinOf(st, pan, CHARS.charAt(1 + ((i + j) % 35)))));

describe("GSTIN", () => {
  it("[INV-core-money-7] a GSTIN is accepted only with the right check character, and any one changed character is caught", () => {
    expect(SAMPLES).toHaveLength(30);
    for (const g of SAMPLES) {
      const r = validateGstin(g);
      expect(r, g.slice(0, 2)).toMatchObject({ ok: true, gstin: g, kind: "regular" });
      if (r.ok) expect([r.state.code, r.pan]).toEqual([g.slice(0, 2), g.slice(2, 12)]);
      expect(gstinCheckChar(g.slice(0, 14))).toBe(g.charAt(14));
      for (const wrong of CHARS) {
        if (wrong === g.charAt(14)) continue;
        expect(validateGstin(`${g.slice(0, 14)}${wrong}`)).toEqual({ ok: false, reason: "check_char" });
      }
      // A single mistyped character in the body is caught too (the checksum detects every one-character error).
      for (const at of [2, 4, 7, 9, 11, 12]) {
        const ch = g.charAt(at);
        const swap = /\d/.test(ch) ? String((Number(ch) + 1) % 10) : ch === "Z" ? "Y" : CHARS.charAt(CHARS.indexOf(ch) + 1);
        expect(isValidGstin(`${g.slice(0, at)}${swap}${g.slice(at + 1)}`), `position ${at}`).toBe(false);
      }
    }
  });

  it("reads the state, ignores spaces and case, and accepts a tax deductor's GSTIN", () => {
    const g = SAMPLES[6] ?? "";
    expect(isValidGstin(` ${g.slice(0, 7).toLowerCase()} ${g.slice(7)} `)).toBe(true);
    expect(stateFromGstin(gstinOf("29", PANS[0] ?? ""))?.name).toBe("Karnataka");
    const tds = tdsGstinOf("27", "ABCD12345E");
    expect(validateGstin(tds)).toMatchObject({ ok: true, kind: "tds", pan: null });
    expect(checkCharOf(tds.slice(0, 14))).toBe(tds.charAt(14));
  });

  it("says why a GSTIN failed", () => {
    const g = SAMPLES[0] ?? "";
    expect(validateGstin("")).toEqual({ ok: false, reason: "empty" });
    expect(validateGstin(null)).toEqual({ ok: false, reason: "empty" });
    expect(validateGstin(g.slice(0, 14))).toEqual({ ok: false, reason: "length" });
    expect(validateGstin(`${g.slice(0, 13)}X${g.charAt(14)}`)).toEqual({ ok: false, reason: "format" }); // the 14th is Z
    expect(validateGstin(`${g.slice(0, 12)}0${g.slice(13)}`)).toEqual({ ok: false, reason: "format" }); // entity 0
    const unknownState = gstinOf("99", PANS[0] ?? "");
    expect(validateGstin(unknownState)).toEqual({ ok: false, reason: "state" });
    expect(stateFromGstin(unknownState)).toBeNull();
    expect(stateFromGstin("")).toBeNull();
    expect(() => gstinCheckChar("short")).toThrow(RangeError);
    expect(() => gstinCheckChar("a".repeat(14))).toThrow(RangeError);
  });

  it("lists the GST state codes once each, legacy codes marked", () => {
    const byCode = new Map(GST_STATES.map((s) => [s.code, s.name]));
    expect(byCode.get("27")).toBe("Maharashtra");
    expect(byCode.get("29")).toBe("Karnataka");
    expect(byCode.get("36")).toBe("Telangana");
    expect(byCode.get("38")).toBe("Ladakh");
    expect(byCode.has("00")).toBe(false);
    expect(GST_STATES.length).toBeGreaterThanOrEqual(37);
    expect(GST_STATES.filter((s) => s.legacy).map((s) => s.code)).toEqual(["25", "28"]);
    expect(new Set(GST_STATES.map((s) => s.code)).size).toBe(GST_STATES.length);
    expect(Object.isFrozen(GST_STATES) && GST_STATES.every((s) => Object.isFrozen(s))).toBe(true);
  });
});

describe("other identifiers", () => {
  it("checks a PAN's shape and holder type", () => {
    expect(isValidPan(PANS[0])).toBe(true);
    expect(isValidPan(` ${(PANS[1] ?? "").toLowerCase()} `)).toBe(true);
    expect(isValidPan(panOf("AAA", "X", "X", "1234", "K"))).toBe(false); // X is not a holder type
    expect(isValidPan(panOf("AAA", "C", "X", "123", "K"))).toBe(false);
    expect(isValidPan(null)).toBe(false);
  });

  it("checks a branch code and a PIN code", () => {
    expect(isValidIfsc(`ABCD${"0"}12AB34`)).toBe(true);
    expect(isValidIfsc(`abcd${"0"}12ab34`)).toBe(true);
    expect(isValidIfsc(`ABCD${"1"}12AB34`)).toBe(false); // the fifth character is always 0
    expect(isValidIfsc(`ABC${"0"}12AB34`)).toBe(false);
    expect(isValidPincode("560001")).toBe(true);
    expect(isValidPincode("560 001")).toBe(true);
    expect(isValidPincode("060001")).toBe(false);
    expect(isValidPincode("56001")).toBe(false);
    expect(isValidPincode(560001)).toBe(false);
  });
});
