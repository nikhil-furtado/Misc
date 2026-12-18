import { describe, expect, it } from "vitest";
import { QrCapacityError, encodeQr, qrToSvg } from "../src/index";
import { alignmentPositions, formatBits, penaltyScore, qrSvgPath, versionBits } from "../src/qr";
import { dataCodewords, dataCodewordsFor, modeFor, reedSolomonDivisor, reedSolomonRemainder, type QrEcc } from "../src/qr-codewords";
import { QR_VECTORS, hexRows } from "./qr-vectors";

describe("QR symbols against reference vectors, module for module", () => {
  for (const v of QR_VECTORS) {
    it(`equals the reference symbol for ${v.mode} text at ${v.version}-${v.ecc}, mask ${v.mask}`, () => {
      const code = encodeQr(v.text, { ecc: v.ecc, minVersion: v.version, maxVersion: v.version, mask: v.mask });
      expect(code.mode).toBe(v.mode);
      expect(code.size).toBe(v.version * 4 + 17);
      expect(hexRows(code.modules)).toEqual(v.rows);
    });
  }

  it("picks the smallest version that holds the text when none is forced", () => {
    expect(encodeQr("HELLO WORLD", { ecc: "M" }).version).toBe(1);
    expect(encodeQr("https://sample.example/kiosk/ksk_0001.3f9a1c0b7e2d4a6f8b1c3d5e", { ecc: "M" }).version).toBe(4);
  });

  it("chooses the lowest-penalty mask, and that symbol equals the one forced to the same mask", () => {
    const text = "https://sample.example/g/east-wing-station";
    const auto = encodeQr(text, { ecc: "M" });
    const scores = Array.from({ length: 8 }, (_, mask) => penaltyScore(encodeQr(text, { ecc: "M", mask }).modules));
    expect(scores[auto.mask]).toBe(Math.min(...scores));
    expect(auto.modules).toEqual(encodeQr(text, { ecc: "M", mask: auto.mask }).modules);
  });
});

describe("QR parts against the standard", () => {
  it("HELLO WORLD at 1-M yields the standard's published data and error-correction codewords", () => {
    const data = dataCodewordsFor("HELLO WORLD", 1, "M");
    expect(data).toEqual([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17]);
    expect(reedSolomonRemainder(data, reedSolomonDivisor(10))).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  it("format bits: all 32 level and mask pairs give the standard's fifteen-bit words", () => {
    const table: Record<QrEcc, string[]> = {
      L: ["111011111000100", "111001011110011", "111110110101010", "111100010011101", "110011000101111", "110001100011000", "110110001000001", "110100101110110"],
      M: ["101010000010010", "101000100100101", "101111001111100", "101101101001011", "100010111111001", "100000011001110", "100111110010111", "100101010100000"],
      Q: ["011010101011111", "011000001101000", "011111100110001", "011101000000110", "010010010110100", "010000110000011", "010111011011010", "010101111101101"],
      H: ["001011010001001", "001001110111110", "001110011100111", "001100111010000", "000011101100010", "000001001010101", "000110100001100", "000100000111011"],
    };
    for (const ecc of ["L", "M", "Q", "H"] as const) {
      table[ecc].forEach((expected, mask) => expect(formatBits(ecc, mask).toString(2).padStart(15, "0")).toBe(expected));
    }
  });

  it("version bits: versions 7 and 40 give the standard's eighteen-bit words", () => {
    expect(versionBits(7)).toBe(0x07c94);
    expect(versionBits(40)).toBe(0x28c69);
  });

  it("alignment pattern centres match the standard's table from version 1 to 40", () => {
    expect(alignmentPositions(1)).toEqual([]);
    expect(alignmentPositions(2)).toEqual([6, 18]);
    expect(alignmentPositions(7)).toEqual([6, 22, 38]);
    expect(alignmentPositions(32)).toEqual([6, 34, 60, 86, 112, 138]);
    expect(alignmentPositions(40)).toEqual([6, 30, 58, 86, 114, 142, 170]);
  });

  it("data codeword capacity at versions 1 and 40 matches the standard", () => {
    expect(dataCodewords(1, "L")).toBe(19);
    expect(dataCodewords(1, "H")).toBe(9);
    expect(dataCodewords(40, "L")).toBe(2956);
    expect(dataCodewords(40, "H")).toBe(1276);
  });

  it("uses the narrowest single mode that holds the whole text, UTF-8 in byte mode", () => {
    expect(modeFor("0421")).toBe("numeric");
    expect(modeFor("TKT-0421")).toBe("alphanumeric");
    expect(modeFor("tkt-0421")).toBe("byte");
    expect(modeFor("नमस्ते")).toBe("byte");
    expect(encodeQr("é").version).toBe(1);
    expect(dataCodewordsFor("é", 1, "L").slice(0, 3)).toEqual([0x40, 0x2c, 0x3a]); // byte mode, count 2, bytes C3 A9
  });

  it("refuses text no allowed version can hold, and bad options, rather than truncating", () => {
    expect(() => encodeQr("x".repeat(40), { maxVersion: 1 })).toThrow(QrCapacityError);
    expect(() => encodeQr("x".repeat(3000), { ecc: "H" })).toThrow(QrCapacityError);
    expect(() => encodeQr("x", { mask: 8 })).toThrow(RangeError);
    expect(() => encodeQr("x", { minVersion: 0 })).toThrow(RangeError);
    expect(() => encodeQr("x", { minVersion: 5, maxVersion: 4 })).toThrow(RangeError);
    expect(() => encodeQr("x", { ecc: "X" as QrEcc })).toThrow(RangeError);
  });

  it("raises the level only when the version already chosen has room (all four levels exposed)", () => {
    const plain = encodeQr("TKT-0421", { ecc: "L" });
    const boosted = encodeQr("TKT-0421", { ecc: "L", boostEcc: true });
    expect(boosted.version).toBe(plain.version);
    expect(boosted.ecc).toBe("H");
    expect(["L", "M", "Q", "H"].map((ecc) => encodeQr("TKT-0421", { ecc: ecc as QrEcc }).ecc)).toEqual(["L", "M", "Q", "H"]);
  });

  it("a short signed token stays at a low version while a JSON ticket climbs", () => {
    const token = ["t1", "4F9KQ2ZD8M3X7B1C", "9f3a1c0b7e2d4a6f"].join("."); // shaped like a signed ticket token
    const json = JSON.stringify({ ticket: "0001", event: "sample", holder: "Sample Holder", seat: "C-12", issued: "2026-07-13T03:30:00Z", tier: "standard", sig: ["9f3a1c0b", "7e2d4a6f", "8b1c3d5e", "7f9a1b2c"].join("") });
    expect(encodeQr(token).version).toBeLessThanOrEqual(3);
    expect(encodeQr(json).version).toBeGreaterThan(encodeQr(token).version + 2);
  });
});

describe("QR to SVG", () => {
  it("the SVG path covers each dark module exactly once, offset by the four-module quiet zone", () => {
    const code = encodeQr("TKT-0421", { ecc: "M", mask: 0 });
    const runs = [...qrSvgPath(code).matchAll(/M(\d+) (\d+)h(\d+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]), length: Number(m[3]) }));
    expect(runs.reduce((n, r) => n + r.length, 0)).toBe(code.modules.flat().filter(Boolean).length);
    expect(Math.min(...runs.map((r) => r.x))).toBe(4);
    expect(Math.min(...runs.map((r) => r.y))).toBe(4);
  });

  it("renders a standalone SVG whose viewBox is the side with its quiet zone", () => {
    const code = encodeQr("HELLO WORLD", { ecc: "M" });
    const svg = qrToSvg(code, { size: 232, fg: "currentColor", bg: "transparent", title: "Pass <1>" });
    expect(svg).toContain('viewBox="0 0 29 29"');
    expect(svg).toContain('width="232"');
    expect(svg).toContain("<title>Pass &lt;1&gt;</title>");
    expect(svg).not.toContain("<rect");
    expect(qrToSvg(code)).toContain('fill="#ffffff"');
    expect(qrToSvg(code, { margin: 0 })).toContain('viewBox="0 0 21 21"');
  });

  it("[INV-core-ids-utils-13] [INV-core-ids-utils-19] [INV-core-ids-utils-20] qrToSvg refuses colour, size, margin and symbol values that could break out of an attribute, and escapes the title", () => {
    const code = encodeQr("HELLO WORLD");
    const breakout = '1" onload="alert(1)';
    const hostile = [
      'red" onload="alert(1)',
      "#000000'/><script>",
      "url(javascript:x)",
      "rgb(0,0,0)",
      // End in a valid keyword or hex (an unanchored start would pass them), or start with one (an unanchored end).
      '" onload="alert(1)" x="red',
      '"/><script>alert(1)</script><x a="#fff',
      '"/><script>alert(1)</script><x a="red',
      'red" x="',
      "#fff\" onload=\"alert(1)",
      "red\n",
    ];
    for (const fg of hostile) {
      expect(() => qrToSvg(code, { fg })).toThrow(RangeError);
      expect(() => qrToSvg(code, { bg: fg })).toThrow(RangeError);
    }
    const asNumber = (v: unknown): number => v as number;
    for (const margin of [-1, 1.5, 65, Number.NaN, Number.POSITIVE_INFINITY, asNumber(breakout), asNumber("2")]) {
      expect(() => qrToSvg(code, { size: 100, margin }), String(margin)).toThrow(RangeError);
    }
    for (const size of [0, 1.5, 8193, Number.NaN, Number.POSITIVE_INFINITY, asNumber(breakout), asNumber("100")]) {
      expect(() => qrToSvg(code, { size }), String(size)).toThrow(RangeError);
    }
    expect(qrToSvg(code, { size: 8192, margin: 64 })).toContain('width="8192"');
    expect(qrToSvg(code, { size: 1, margin: 0 })).toContain('viewBox="0 0 21 21"');
    // A symbol that did not come from encodeQr (JSON, a cache, built by hand) is checked before rendering.
    const forged: unknown[] = [
      { ...code, size: breakout },
      { ...code, size: 22 },
      { ...code, version: 1, size: 25, modules: Array.from({ length: 25 }, () => Array.from({ length: 25 }, () => false)) },
      { ...code, version: 41, size: 181 },
      { ...code, modules: code.modules.slice(1) },
      { ...code, modules: code.modules.map((row, y) => (y === 3 ? [...row.slice(1), breakout] : row)) },
      { ...code, modules: code.modules.map((row, y) => (y === 3 ? row.slice(1) : row)) },
    ];
    for (const bad of forged) expect(() => qrToSvg(bad as typeof code, { size: 100 })).toThrow(RangeError);
    const titled = qrToSvg(code, { title: '<script>alert("x")</script> & co' });
    expect(titled).toContain("<title>&lt;script&gt;alert(\"x\")&lt;/script&gt; &amp; co</title>");
    expect(titled).not.toContain("<script>");
    expect(() => qrToSvg(code, { title: 5 as unknown as string })).toThrow(RangeError);
    expect(qrToSvg(code, { fg: "#123", bg: "white" })).toMatch(/fill="#123"/);
  });

  it("refuses oversized or malformed text before building the symbol", () => {
    const started = performance.now();
    expect(() => encodeQr("7".repeat(2_000_000))).toThrow(QrCapacityError);
    expect(performance.now() - started).toBeLessThan(200);
    expect(() => encodeQr("7".repeat(7090), { ecc: "L" })).toThrow(QrCapacityError);
    expect(encodeQr("7".repeat(7089), { ecc: "L" }).version).toBe(40);
    for (const text of ["a\uD800", "\uDC00", "x\uDBFF\uDFFF\uDC00"]) expect(() => encodeQr(text)).toThrow(RangeError);
    expect(encodeQr("pair \uD83D\uDE00").mode).toBe("byte"); // a whole surrogate pair is fine
  });
});
