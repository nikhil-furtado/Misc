import { describe, expect, it } from "vitest";
import { hexToOklch, oklchToHex, parseColor, safeHex, toHex } from "../src/index";
import { mulberry32 } from "./rng";

const HEX6 = /^#[0-9A-F]{6}$/;
const hueDiff = (a: number, b: number): number => Math.abs(((((a - b) % 360) + 540) % 360) - 180);

describe("safeHex", () => {
  it("[INV-design-color-science-2] [INV-design-color-science-16] safeHex accepts only #RGB and #RRGGBB, so nothing else reaches an inline style", () => {
    expect(safeHex("#fff")).toBe("#FFFFFF");
    expect(safeHex("#0a1B2c")).toBe("#0A1B2C");
    expect(safeHex("  #abc  ")).toBe("#AABBCC");
    expect(safeHex("\n#abc\n")).toBe("#AABBCC"); // surrounding whitespace is trimmed, never kept
    const refused: unknown[] = [
      "#fff;background:url(x)", "#ffffff;}body{display:none", "#fff\"><script>", "red", "fff", "ffffff", "#ffff",
      "#ffffffff", "#ff", "#fffffff", "rgb(0,0,0)", "#ggg", "#fff ff", "expression(1)", "", "#", "#\u0660\u0661\u0662",
      // an interior line terminator: a multi-line pattern would let the declaration after it into the style
      "#fff\n;}body{x}", "#abc\r\nx", "#ffffff\u2028x", "#ffffff\u2029x", "#fff\n" + "red", "#fff\rred", "#000000\n}",
      "red\n#fff", "x\r\n#abcdef", "#fff\n#fff",
      42, null, undefined, { r: 1, g: 2, b: 3 }, ["#fff"],
    ];
    for (const v of refused) expect(safeHex(v), JSON.stringify(v)).toBeNull();
    // whatever it is handed, the answer is null or exactly '#RRGGBB'
    const rng = mulberry32(16);
    const alphabet = [..."#0123456789abcdefABCDEFgx;:{}()\"'<> \t\n\r\u2028\u2029"];
    let accepted = 0;
    for (let i = 0; i < 3000; i++) {
      const len = 1 + Math.floor(rng() * 10);
      const s = (rng() < 0.5 ? "#" : "") + Array.from({ length: len }, () => alphabet[Math.floor(rng() * alphabet.length)]).join("");
      const out = safeHex(s);
      if (out === null) continue;
      accepted++;
      expect(out, JSON.stringify(s)).toMatch(HEX6);
    }
    expect(accepted).toBeGreaterThan(0);
  });
});

describe("parseColor", () => {
  it("reads every hex length, with and without alpha", () => {
    expect(parseColor("#f00")).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(parseColor("#F008")).toEqual({ r: 255, g: 0, b: 0, a: 0x88 / 255 });
    expect(parseColor("#00ff7f")).toEqual({ r: 0, g: 255, b: 127, a: 1 });
    expect(parseColor("#00ff7f80")).toEqual({ r: 0, g: 255, b: 127, a: 128 / 255 });
  });

  it("reads rgb() and hsl() in legacy and modern syntax, percentages and alpha", () => {
    expect(parseColor("rgb(255, 0, 0)")).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(parseColor("rgba(0,128,255,0.5)")).toEqual({ r: 0, g: 128, b: 255, a: 0.5 });
    expect(parseColor("rgb(0 128 255 / 50%)")).toEqual({ r: 0, g: 128, b: 255, a: 0.5 });
    expect(parseColor("rgb(100% 0% 50%)")).toEqual({ r: 255, g: 0, b: 128, a: 1 });
    expect(parseColor("rgb(300 -5 12.4)")).toEqual({ r: 255, g: 0, b: 12, a: 1 });
    expect(toHex(parseColor("hsl(120, 100%, 25%)")!)).toBe("#008000");
    expect(toHex(parseColor("hsl(0 100% 50%)")!)).toBe("#FF0000");
    expect(toHex(parseColor("hsla(240deg, 100%, 50%, 0.25)")!)).toBe("#0000FF");
    expect(parseColor("hsl(-120 100% 50% / 0.25)")).toEqual({ r: 0, g: 0, b: 255, a: 0.25 });
  });

  it("reads oklch(), gamut-mapping what sRGB cannot show, and a few named colours", () => {
    expect(toHex(parseColor("oklch(62.8% 0.2577 29.23)")!)).toBe("#FF0000");
    expect(toHex(parseColor("oklch(0.45201 0.31321 264.05 / 1)")!)).toBe("#0000FF");
    const wild = parseColor("oklch(70% 0.5 150)");
    expect(wild).not.toBeNull();
    expect(toHex(wild!)).toMatch(HEX6);
    expect(parseColor("White")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor("transparent")).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(parseColor("rebeccapurple")).toBeNull(); // named basics only: an unknown name is not guessed
  });

  it("[INV-design-color-science-8] 1000 malformed strings: parseColor returns null and never throws", () => {
    const rng = mulberry32(31);
    const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)] as T;
    const hexDigits = "0123456789abcdefABCDEF";
    const digits = (n: number): string => Array.from({ length: n }, () => pick([...hexDigits])).join("");
    const nums = (k: number, sep: string): string => Array.from({ length: k }, () => String(Math.floor(rng() * 255))).join(sep);
    const fns = ["rgb", "rgba", "hsl", "hsla", "oklch"] as const;
    const junkAlphabet = [..."0123456789!@$%^&*()_+=[]{};:'\",.<>/?\\|`~-"];
    const makers: (() => string)[] = [
      () => `#${digits(pick([0, 1, 2, 5, 7, 9, 10]))}`,
      () => {
        const d = digits(pick([3, 4, 6, 8]));
        const at = Math.floor(rng() * d.length);
        return `#${d.slice(0, at)}${pick([..."ghijkmnopqrstuvwxyz!$%^&*()_+=.,;"])}${d.slice(at + 1)}`;
      },
      () => `${pick(fns)}(${nums(pick([0, 1, 2, 5, 6]), pick([", ", " "]))})`,
      () => (rng() < 0.5 ? `rgb(${nums(3, ", ")}` : `rgb((${nums(3, ", ")})`),
      () => `${pick(["rgbb", "hsv", "cmyk", "colr", "okl", "rgb ", "rgb-"])}(${nums(3, ", ")})`,
      () => `rgb(${pick(["1..2", "--1", "1e", "abc", "1px", "1deg", ".", "NaN", "Infinity", "1e999", "#1", "1,"])}, 2, 3)`,
      () => Array.from({ length: Math.floor(rng() * 20) }, () => pick(junkAlphabet)).join(""),
      () => pick(["rgb(1, 2 3)", "rgb(1 2 3, 0.5)", "rgb(1, 2, 3 / 0.5)", "oklch(0.5, 0.1, 30)", "rgb(1 2 3 / 0.5 / 1)"]),
      () => `${pick(["#", "rgb("])}${"f".repeat(81 + Math.floor(rng() * 200))}`,
      () => pick(["hsl(10%, 50%, 50%)", "oklch(50% 0.1 30%)", "rgb(1 2 3 / 5deg)", "hsl(10 5deg 50%)", "oklch(5deg 0.1 30)"]),
    ];
    let n = 0;
    for (let i = 0; i < 1000; i++) {
      const s = (makers[i % makers.length] as () => string)();
      expect(() => parseColor(s)).not.toThrow();
      expect(parseColor(s), JSON.stringify(s)).toBeNull();
      n++;
    }
    for (const v of [0, NaN, null, undefined, {}, [], true, Symbol("x"), () => "#fff"]) expect(parseColor(v)).toBeNull();
    expect(n).toBe(1000);
  });
});

describe("OKLab and OKLCH", () => {
  // Published sRGB -> OKLab values for the primaries (CSS Color 4 reference conversions).
  const REFERENCE: [string, number, number, number][] = [
    ["#FF0000", 0.62796, 0.22486, 0.12585],
    ["#00FF00", 0.86644, -0.23389, 0.1795],
    ["#0000FF", 0.45201, -0.03246, -0.31153],
    ["#FFFFFF", 1, 0, 0],
    ["#000000", 0, 0, 0],
  ];

  it("hexToOklch matches the published OKLab reference values", () => {
    for (const [hex, L, a, b] of REFERENCE) {
      const o = hexToOklch(hex)!;
      const rad = (o.h * Math.PI) / 180;
      expect(o.l, hex).toBeCloseTo(L, 4);
      expect(o.c * Math.cos(rad), hex).toBeCloseTo(a, 4);
      expect(o.c * Math.sin(rad), hex).toBeCloseTo(b, 4);
    }
    expect(hexToOklch("not a colour")).toBeNull();
  });

  it("oklchToHex(hexToOklch(h)) round-trips within 1/255 for 3000 random colours", () => {
    const rng = mulberry32(5);
    for (let i = 0; i < 3000; i++) {
      const c = { r: Math.floor(rng() * 256), g: Math.floor(rng() * 256), b: Math.floor(rng() * 256) };
      const hex = toHex(c);
      const o = hexToOklch(hex)!;
      const back = parseColor(oklchToHex(o.l, o.c, o.h))!;
      expect(Math.max(Math.abs(back.r - c.r), Math.abs(back.g - c.g), Math.abs(back.b - c.b)), hex).toBeLessThanOrEqual(1);
    }
  });

  it("[INV-design-color-science-9] oklchToHex never returns an out-of-range hex and keeps the hue while reducing chroma", () => {
    const rng = mulberry32(9);
    let reduced = 0;
    for (let i = 0; i < 5000; i++) {
      const l = rng() * 1.4 - 0.2;
      const c = rng() * 0.6;
      const h = rng() * 360;
      const hex = oklchToHex(l, c, h);
      expect(hex).toMatch(HEX6);
      const o = hexToOklch(hex)!;
      const L = Math.min(1, Math.max(0, l));
      if (L >= 0.1) expect(Math.abs(o.l - L), `${l} ${c} ${h}`).toBeLessThan(0.01);
      if (L >= 0.1 && o.c > 0.03) expect(hueDiff(o.h, h), `${l} ${c} ${h} -> ${hex}`).toBeLessThan(8);
      if (o.c < c - 0.01) {
        reduced++;
        // on the gamut edge, not inside it: asking for a little more chroma gives no more (no collapse, no coarse cut)
        if (L >= 0.1 && L <= 0.97) {
          const more = hexToOklch(oklchToHex(l, o.c + 0.02, h))!;
          expect(more.c, `${l} ${c} ${h} -> ${hex}`).toBeLessThan(o.c + 0.01);
        }
      }
    }
    expect(reduced).toBeGreaterThan(1000); // the mapping really ran, it was not all in gamut
    for (const bad of [NaN, Infinity, -Infinity]) expect(oklchToHex(bad, bad, bad)).toMatch(HEX6);
  });

  it("20,000 gamut-mapped OKLCH conversions finish well under half a second", () => {
    const rng = mulberry32(20);
    const asks = Array.from({ length: 20000 }, () => [rng(), 0.2 + rng() * 0.3, rng() * 360] as const);
    const t0 = performance.now();
    for (const [l, c, h] of asks) oklchToHex(l, c, h);
    expect(performance.now() - t0).toBeLessThan(500);
  });

  it("toHex rounds, clamps and upper-cases, and maps non-finite channels to 0", () => {
    expect(toHex({ r: 254.6, g: -3, b: 300 })).toBe("#FF00FF");
    expect(toHex({ r: NaN, g: Infinity, b: 15 })).toBe("#00000F");
  });
});
