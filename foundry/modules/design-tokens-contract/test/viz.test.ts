import { describe, expect, it } from "vitest";
import { FOUNDRY_PLAIN, MODES, ROLE_GROUPS, VIZ_RULES, resolveTheme } from "../src/index";
import { contrastHex } from "../src/gate";
import type { TokenRole } from "../src/index";
import { VISIONS, deltaE2000, distance, labAs } from "./helpers/viz";

const SEQ = ["viz-seq-1", "viz-seq-2", "viz-seq-3", "viz-seq-4"] as const satisfies readonly TokenRole[];
const WASHES = ROLE_GROUPS.state.filter((r) => r.endsWith("-wash"));

describe("the colour-difference helper", () => {
  it("matches the CIEDE2000 reference vectors", () => {
    expect(deltaE2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 4);
    expect(deltaE2000([50, -1.3802, -84.2814], [50, 0, -82.7485])).toBeCloseTo(1.0, 4);
    expect(deltaE2000([60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387])).toBeCloseTo(1.2644, 4);
    expect(deltaE2000([50, 0, 0], [50, 0, 0])).toBe(0);
  });

  it("puts white at L=100 and simulated deficiencies leave greys alone", () => {
    expect(labAs("#ffffff")[0]).toBeCloseTo(100, 3);
    for (const v of VISIONS) expect(distance("#777777", "#777777", v)).toBeCloseTo(0, 6);
    expect(distance("#c0392b", "#27ae60", "normal")).toBeGreaterThan(distance("#c0392b", "#27ae60", "deutan"));
  });
});

describe("the reference chart palette", () => {
  for (const mode of MODES) {
    const t = resolveTheme(FOUNDRY_PLAIN, mode);
    const slots = VIZ_RULES.slotOrder.map((s) => t[s]);

    it(`${mode}: adjacent slots stay apart for normal vision and every simulated deficiency`, () => {
      for (let i = 1; i < slots.length; i++) {
        expect(distance(slots[i - 1]!, slots[i]!), `${VIZ_RULES.slotOrder[i]}`).toBeGreaterThanOrEqual(VIZ_RULES.minDeltaEAdjacent);
        for (const v of VISIONS.slice(1)) {
          expect(distance(slots[i - 1]!, slots[i]!, v), `${VIZ_RULES.slotOrder[i]} ${v}`).toBeGreaterThanOrEqual(VIZ_RULES.minDeltaECvdAdjacent);
        }
      }
    });

    it(`${mode}: the first ${VIZ_RULES.allPairsMaxSeries} slots are pairwise apart under every vision`, () => {
      const first = slots.slice(0, VIZ_RULES.allPairsMaxSeries);
      for (let i = 0; i < first.length; i++)
        for (let j = i + 1; j < first.length; j++)
          for (const v of VISIONS) expect(distance(first[i]!, first[j]!, v)).toBeGreaterThanOrEqual(VIZ_RULES.minDeltaECvdAdjacent);
    });

    it(`${mode}: no slot repeats and the palette has exactly ${VIZ_RULES.maxSeries} slots`, () => {
      expect(new Set(slots).size).toBe(VIZ_RULES.maxSeries);
    });
  }

  it("[INV-design-tokens-contract-13] dark is selected, not inverted: the sequential ramp runs away from the canvas and washes sit near it, in each mode", () => {
    for (const mode of MODES) {
      const t = resolveTheme(FOUNDRY_PLAIN, mode);
      const fromCanvas = SEQ.map((r) => contrastHex(t[r], t.canvas));
      for (let i = 1; i < fromCanvas.length; i++) expect(fromCanvas[i]!, `${mode} ${SEQ[i]}`).toBeGreaterThan(fromCanvas[i - 1]!);
      for (const w of WASHES) expect(contrastHex(t[w], t.canvas), `${mode} ${w}`).toBeLessThan(1.35);
      const mid = contrastHex(t["viz-div-mid"], t.canvas);
      expect(mid).toBeLessThan(contrastHex(t["viz-div-neg"], t.canvas));
      expect(mid).toBeLessThan(contrastHex(t["viz-div-pos"], t.canvas));
    }
    const light = resolveTheme(FOUNDRY_PLAIN, "light");
    const dark = resolveTheme(FOUNDRY_PLAIN, "dark");
    // A mechanically inverted ramp would keep the same order of lightness; a selected one reverses it.
    expect(labAs(light["viz-seq-1"])[0]).toBeGreaterThan(labAs(light["viz-seq-4"])[0]);
    expect(labAs(dark["viz-seq-1"])[0]).toBeLessThan(labAs(dark["viz-seq-4"])[0]);
    // The dark slots are lighter than their light-mode twins, not the light hexes reused.
    for (const s of VIZ_RULES.slotOrder) expect(labAs(dark[s])[0], s).toBeGreaterThan(labAs(light[s])[0]);
  });
});
