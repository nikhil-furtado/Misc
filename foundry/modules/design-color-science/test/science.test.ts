import { describe, expect, it } from "vitest";
import { confusablePairs, contrast, deltaE2000, harmony, hexToOklch, ramp, RAMP_STEPS, simulateCvd, toHex } from "../src/index";

// Sharma, Wu and Dalal (2005), "The CIEDE2000 color-difference formula", Table 1: [L1, a1, b1, L2, a2, b2, dE00].
const SHARMA: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [50, 2.6772, -79.7751, 50, 0, -82.7485, 2.0425], [50, 3.1571, -77.2803, 50, 0, -82.7485, 2.8615],
  [50, 2.8361, -74.02, 50, 0, -82.7485, 3.4412], [50, -1.3802, -84.2814, 50, 0, -82.7485, 1],
  [50, -1.1848, -84.8006, 50, 0, -82.7485, 1], [50, -0.9009, -85.5211, 50, 0, -82.7485, 1],
  [50, 0, 0, 50, -1, 2, 2.3669], [50, -1, 2, 50, 0, 0, 2.3669],
  [50, 2.49, -0.001, 50, -2.49, 0.0009, 7.1792], [50, 2.49, -0.001, 50, -2.49, 0.001, 7.1792],
  [50, 2.49, -0.001, 50, -2.49, 0.0011, 7.2195], [50, 2.49, -0.001, 50, -2.49, 0.0012, 7.2195],
  [50, -0.001, 2.49, 50, 0.0009, -2.49, 4.8045], [50, -0.001, 2.49, 50, 0.001, -2.49, 4.8045],
  [50, -0.001, 2.49, 50, 0.0011, -2.49, 4.7461], [50, 2.5, 0, 50, 0, -2.5, 4.3065],
  [50, 2.5, 0, 73, 25, -18, 27.1492], [50, 2.5, 0, 61, -5, 29, 22.8977],
  [50, 2.5, 0, 56, -27, -3, 31.903], [50, 2.5, 0, 58, 24, 15, 19.4535],
  [50, 2.5, 0, 50, 3.1736, 0.5854, 1], [50, 2.5, 0, 50, 3.2972, 0, 1],
  [50, 2.5, 0, 50, 1.8634, 0.5757, 1], [50, 2.5, 0, 50, 3.2592, 0.335, 1],
  [60.2574, -34.0099, 36.2677, 60.4626, -34.1751, 39.4387, 1.2644], [63.0109, -31.0961, -5.8663, 62.8187, -29.7946, -4.0864, 1.263],
  [61.2901, 3.7196, -5.3901, 61.4292, 2.248, -4.962, 1.8731], [35.0831, -44.1164, 3.7933, 35.0232, -40.0716, 1.5901, 1.8645],
  [22.7233, 20.0904, -46.694, 23.0331, 14.973, -42.5619, 2.0373], [36.4612, 47.858, 18.3852, 36.2715, 50.5065, 21.2231, 1.4146],
  [90.8027, -2.0831, 1.441, 91.1528, -1.6435, 0.0447, 1.4441], [90.9257, -0.5406, -0.9208, 88.6381, -0.8985, -0.7239, 1.5381],
  [6.7747, -0.2908, -2.4247, 5.8714, -0.0985, -2.2286, 0.6377], [2.0776, 0.0795, -1.135, 0.9033, -0.0636, -0.5514, 0.9082],
];

describe("CIEDE2000", () => {
  it("matches all 34 Sharma test pairs to 1e-4, in both argument orders", () => {
    expect(SHARMA).toHaveLength(34);
    for (const [L1, a1, b1, L2, a2, b2, want] of SHARMA) {
      const p = { L: L1, a: a1, b: b1 };
      const q = { L: L2, a: a2, b: b2 };
      expect(Math.abs(deltaE2000(p, q) - want), `${L1},${a1},${b1} / ${L2},${a2},${b2}`).toBeLessThan(1e-4);
      expect(Math.abs(deltaE2000(q, p) - want)).toBeLessThan(1e-4);
    }
  });

  it("is zero for identical colours, also on the achromatic axis; large for black and white; NaN for junk", () => {
    expect(deltaE2000({ L: 50, a: 0, b: 0 }, { L: 50, a: 0, b: 0 })).toBe(0);
    expect(deltaE2000({ L: 0, a: 0, b: 0 }, { L: 0, a: 0, b: 0 })).toBe(0);
    expect(deltaE2000("#336699", "rgb(51 102 153)")).toBe(0);
    expect(deltaE2000("#000", "#fff")).toBeCloseTo(100, 0);
    expect(deltaE2000("#000", "#fff", { kL: 2 })).toBeCloseTo(50, 0);
    expect(Number.isNaN(deltaE2000("#000", "junk"))).toBe(true);
    expect(Number.isNaN(deltaE2000({ L: NaN, a: 0, b: 0 }, "#000"))).toBe(true);
  });
});

describe("colour-vision deficiency (Machado 2009)", () => {
  // The published severity-1.0 matrices, applied to linear sRGB; a pure primary picks out one column.
  const M = {
    protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
    deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
    tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
  } as const;
  const encode = (v: number): number => {
    const x = Math.min(1, Math.max(0, v));
    return (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055) * 255;
  };

  it("maps the pure primaries to the matrix columns", () => {
    for (const vision of ["protan", "deutan", "tritan"] as const)
      ["#FF0000", "#00FF00", "#0000FF"].forEach((primary, col) => {
        const m = M[vision];
        const want = toHex({ r: encode(m[0][col] ?? 0), g: encode(m[1][col] ?? 0), b: encode(m[2][col] ?? 0) });
        expect(simulateCvd(primary, vision), `${vision} ${primary}`).toBe(want);
      });
    expect(simulateCvd("#FF0000", "protan")).toBe("#6D5F00");
  });

  it("keeps greys, is the identity at severity 0 and for normal vision, and refuses junk", () => {
    for (const g of ["#000000", "#FFFFFF"]) for (const v of ["protan", "deutan", "tritan"] as const) expect(simulateCvd(g, v)).toBe(g);
    expect(simulateCvd("#E8441A", "deutan", 0)).toBe("#E8441A");
    expect(simulateCvd("#E8441A", "normal")).toBe("#E8441A");
    const half = simulateCvd("#FF0000", "protan", 0.5)!;
    expect(half).not.toBe("#FF0000");
    expect(half).not.toBe(simulateCvd("#FF0000", "protan"));
    expect(simulateCvd("junk", "protan")).toBeNull();
  });

  it("confusablePairs finds the red/green pair a deuteranope cannot tell apart, closest first", () => {
    const palette = ["#D62728", "#2CA02C", "#1F77B4", "not a colour"];
    const pairs = confusablePairs(palette, { minDeltaE: 15, visions: ["deutan", "protan"] })!;
    expect(pairs.length).toBeGreaterThan(0);
    expect(pairs.some((p) => p.vision === "deutan" && [p.a, p.b].sort().join() === "#2CA02C,#D62728")).toBe(true);
    for (let i = 1; i < pairs.length; i++) expect(pairs[i]!.deltaE).toBeGreaterThanOrEqual(pairs[i - 1]!.deltaE);
    expect(confusablePairs(palette, { minDeltaE: 15, visions: ["normal"] })).toEqual([]);
    expect(confusablePairs(["#000000", "#010101"], { minDeltaE: 2 })!.map((p) => p.vision)).toContain("normal");
  });

  it("confusablePairs fails closed: a threshold that is not a finite positive number, or an unknown vision, is null", () => {
    const palette = ["#D62728", "#2CA02C"];
    for (const minDeltaE of [Number.NaN, Infinity, -Infinity, 0, -5, "10", null, undefined])
      expect(confusablePairs(palette, { minDeltaE } as never), String(minDeltaE)).toBeNull();
    for (const opts of [null, undefined, 7, {}]) expect(confusablePairs(palette, opts as never)).toBeNull();
    expect(confusablePairs(palette, { minDeltaE: 15, visions: ["deutan", "__proto__"] as never })).toBeNull();
    expect(confusablePairs(palette, { minDeltaE: 15, visions: "deutan" as never })).toBeNull();
    expect(confusablePairs(null as never, { minDeltaE: 15 })).toBeNull();
    expect(confusablePairs(palette, { minDeltaE: 15, visions: [] })).toEqual([]);
  });

  it("an untyped vision, harmony or weight never throws and never reads the prototype", () => {
    for (const k of ["__proto__", "constructor", "toString", "hasOwnProperty", "xyz"]) {
      expect(() => simulateCvd("#E8441A", k as never)).not.toThrow();
      expect(simulateCvd("#E8441A", k as never), k).toBeNull();
      expect(() => harmony("#E8441A", k as never)).not.toThrow();
      expect(harmony("#E8441A", k as never), k).toBeNull();
    }
    for (const w of [null, 7, "x"]) expect(deltaE2000("#000000", "#FFFFFF", w as never)).toBeCloseTo(100, 0);
  });
});

describe("ramp and harmony", () => {
  it("gives 11 steps from light to dark, keeps the colour at its own step and holds the contrast anchors", () => {
    const r = ramp("#E8441A")!;
    expect(Object.keys(r).map(Number)).toEqual([...RAMP_STEPS]);
    expect(Object.values(r)).toContain("#E8441A");
    const ls = RAMP_STEPS.map((s) => hexToOklch(r[s])!.l);
    for (let i = 1; i < ls.length; i++) expect(ls[i]!).toBeLessThan(ls[i - 1]!);
    expect(contrast(r[950], r[50])).toBeGreaterThan(15);
    expect(contrast(r[700], r[50])).toBeGreaterThanOrEqual(5.9);
    expect(ramp("junk")).toBeNull();
  });

  it("turns the hue for each harmony and keeps lightness; monochrome steps lightness", () => {
    const base = hexToOklch("#2F6FDE")!;
    const comp = harmony("#2F6FDE", "complementary")!;
    expect(comp).toHaveLength(1);
    const c = hexToOklch(comp[0]!)!;
    expect(Math.abs((((c.h - base.h) % 360) + 360) % 360 - 180)).toBeLessThan(8);
    expect(Math.abs(c.l - base.l)).toBeLessThan(0.02);
    expect(harmony("#2F6FDE", "triadic")).toHaveLength(2);
    expect(harmony("#2F6FDE", "tetradic")).toHaveLength(3);
    const mono = harmony("#2F6FDE", "monochrome")!.map((h) => hexToOklch(h)!.l);
    expect(mono).toHaveLength(4);
    for (let i = 1; i < mono.length; i++) expect(mono[i]!).toBeGreaterThan(mono[i - 1]!);
    expect(harmony("junk", "split")).toBeNull();
  });
});
