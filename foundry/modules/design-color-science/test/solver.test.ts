import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  contrast, contrastMatrix, hexToOklch, oklchToHex, PAIR_RULES, ROLES, solvePalette, toDtcg, toneVars, toward,
  type PairRule, type RoleSet, type Tone,
} from "../src/index";
import { GOLDEN_SEEDS } from "./golden-seeds";
import { mulberry32, seedHex } from "./rng";

const HEX = /^#[0-9A-F]{6}$/;
const hueGap = (a: number, b: number): number => Math.abs(((((a - b) % 360) + 540) % 360) - 180);
const both = (brand: string, extra: object = {}): RoleSet[] => {
  const p = solvePalette({ brand, ...extra });
  return [p.roles.light!, p.roles.dark!];
};
const TONES: Tone[] = ["canvas", "surface", "inverse", "signal"];

describe("pair table", () => {
  it("[INV-design-color-science-3] every text and control role is checked on every surface, not only the page colour", () => {
    for (const fg of ["ink-1", "ink-2", "signal-ink", "secondary-ink", "line-3", "ring"] as const) {
      const bgs = PAIR_RULES.filter((r) => r.fg === fg).map((r) => r.bg).sort();
      expect(bgs, fg).toEqual(["canvas", "surface-1", "surface-2"]);
    }
    expect(PAIR_RULES).toHaveLength(20);
    expect(PAIR_RULES.find((r) => r.fg === "ink-1")!.min).toBe(7);
    expect(PAIR_RULES.find((r) => r.fg === "line-3")!.min).toBe(3);
    expect(Object.isFrozen(PAIR_RULES)).toBe(true);
  });

  it("the QA matrix and the solver's constraints are the same list, per mode", () => {
    const p = solvePalette({ brand: "#E8441A" });
    expect(p.matrix).toHaveLength(PAIR_RULES.length * 2);
    for (const mode of ["light", "dark"] as const) {
      const rows = p.matrix.filter((r) => r.mode === mode);
      expect(rows.map((r) => `${r.fg}/${r.bg}/${r.min}`)).toEqual(PAIR_RULES.map((r) => `${r.fg}/${r.bg}/${r.min}`));
    }
  });

  it("a row's label is floored and the raw ratio decides: #777777 secondary text on white reads 4.4 and fails", () => {
    const roles = { ...solvePalette({ brand: "#E8441A", mode: "light" }).roles.light!, canvas: "#FFFFFF", "ink-2": "#777777" };
    const row = contrastMatrix(roles).find((r) => r.fg === "ink-2" && r.bg === "canvas")!;
    expect(row.ok).toBe(false);
    expect(row.ratio).toBeLessThan(4.5);
    expect(row.label).toBe("4.4");
    const pass = contrastMatrix({ ...roles, "ink-2": "#767676" }).find((r) => r.fg === "ink-2" && r.bg === "canvas")!;
    expect(pass.ok).toBe(true);
  });
});

describe("toward", () => {
  it("[INV-design-color-science-4] satisfies the WORST of several backgrounds and keeps the hue", () => {
    const out = toward("#F2A007", ["#EEF5F2", "#DFE8E5"], 4.5);
    expect(contrast(out, "#EEF5F2")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(out, "#DFE8E5")).toBeGreaterThanOrEqual(4.5);
    expect(hueGap(hexToOklch(out)!.h, hexToOklch("#F2A007")!.h)).toBeLessThan(8);
    const rng = mulberry32(4);
    for (let i = 0; i < 150; i++) {
      const bgs = [seedHex(rng, 4), seedHex(rng, 0), seedHex(rng, 4)];
      const min = 1 + rng() * 5;
      const got = toward(seedHex(rng, 4), bgs, min);
      const worst = Math.min(...bgs.map((b) => contrast(got, b)));
      const best = Math.max(...["#000000", "#FFFFFF"].map((e) => Math.min(...bgs.map((b) => contrast(e, b)))));
      if (best >= min) expect(worst, `${got} on ${bgs.join(",")}`).toBeGreaterThanOrEqual(min);
    }
  });

  it("returns a passing colour unchanged, normalised to #RRGGBB", () => {
    expect(toward("#10302f", ["#EEF5F2"], 7)).toBe("#10302F");
  });

  it("goes the way that can reach the target on a mid-tone background", () => {
    expect(contrast(toward("#777777", ["#7F7F7F"], 3), "#7F7F7F")).toBeGreaterThanOrEqual(3);
  });

  it("falls back to the better extreme when nothing reaches the target, and clamps a junk minimum", () => {
    expect(["#000000", "#FFFFFF"]).toContain(toward("#808080", ["#808080"], 21));
    expect(["#000000", "#FFFFFF"]).toContain(toward("junk", ["#FFFFFF"], 4.5));
    expect(toward("#000000", ["#FFFFFF"], Number.NaN)).toBe("#000000");
  });

  it("without hue preservation it mixes toward black or white, the smallest exact fix for one pair", () => {
    const out = toward("#F2A007", ["#FFFFFF"], 3, { preserveHue: false });
    expect(contrast(out, "#FFFFFF")).toBeGreaterThanOrEqual(3);
    expect(contrast(out, "#FFFFFF")).toBeLessThan(3.1);
  });
});

describe("tones", () => {
  it("[INV-design-color-science-5] the focus ring is the tone's text colour, so it meets 3:1 on every tone", () => {
    for (const brand of ["#E8441A", "#F2A007", "#1B2A55", "#777777"])
      for (const roles of both(brand))
        for (const tone of TONES) {
          const v = toneVars(roles, tone);
          expect(v.focus, `${brand} ${tone}`).toBe(v.fg);
          expect(contrast(v.focus, v.bg)).toBeGreaterThanOrEqual(3);
          expect(contrast(v.fg, v.bg)).toBeGreaterThanOrEqual(4.5);
          expect(contrast(v.fg2, v.bg)).toBeGreaterThanOrEqual(4.5);
          expect(contrast(v.poptext, v.bg)).toBeGreaterThanOrEqual(4.5);
          expect(contrast(v.ctl, v.bg)).toBeGreaterThanOrEqual(3);
        }
  });
});

describe("the signal is kept", () => {
  it("[INV-design-color-science-10] a yellow signal stays yellow and its label is the ink; the text twin is darker", () => {
    const p = solvePalette({ brand: "#F2A007", mode: "light" });
    const r = p.roles.light!;
    expect(r.signal).toBe("#F2A007");
    expect(r["on-signal"]).toBe(r["ink-1"]);
    expect(contrast(r["on-signal"], r.signal)).toBeGreaterThanOrEqual(4.5);
    expect(r["signal-ink"]).not.toBe(r.signal);
    expect(hexToOklch(r["signal-ink"])!.l).toBeLessThan(hexToOklch(r.signal)!.l);
    expect(p.notes.some((n) => n.startsWith("light signal-ink"))).toBe(true);
  });

  it("when neither ink nor page reaches 4.5:1 on a mid-tone signal, the label is solved and the signal does not move", () => {
    const p = solvePalette({ brand: "#777777" });
    for (const r of [p.roles.light!, p.roles.dark!]) {
      expect(r.signal).toBe("#777777");
      expect(contrast(r["on-signal"], "#777777")).toBeGreaterThanOrEqual(4.5);
    }
    expect(p.notes.some((n) => n.includes("on-signal"))).toBe(true);
    expect(p.ok).toBe(true);
  });

  it("black or white reaches 4.5:1 on every signal colour, which is why the signal never has to move", () => {
    let samples = 0;
    for (let h = 0; h < 360; h += 15)
      for (let l = 0.2; l <= 0.9; l += 0.05)
        for (const c of [0.04, 0.14, 0.3]) {
          const brand = oklchToHex(l, c, h);
          const r = solvePalette({ brand, mode: "light" }).roles.light!;
          expect(r.signal).toBe(brand);
          expect(contrast(r["on-signal"], r.signal), brand).toBeGreaterThanOrEqual(4.5);
          samples++;
        }
    expect(samples).toBeGreaterThan(1000);
  });

  it("[INV-design-color-science-13] the signal's text twin keeps the signal's hue within the documented tolerance", () => {
    const rng = mulberry32(13);
    for (let i = 0; i < 150; i++) {
      const brand = seedHex(rng, 4);
      const b = hexToOklch(brand)!;
      if (b.c < 0.06) continue;
      for (const r of both(brand)) {
        const t = hexToOklch(r["signal-ink"])!;
        if (t.c >= 0.04) expect(hueGap(t.h, b.h), `${brand} -> ${r["signal-ink"]}`).toBeLessThanOrEqual(12);
      }
    }
  });
});

describe("polarity and pages", () => {
  it("dark mode gets a dark page, a light ink, surfaces lighter than the page and a band deeper than it", () => {
    const [light, dark] = both("#E8441A");
    const L = (h: string): number => hexToOklch(h)!.l;
    expect(L(dark!.canvas)).toBeLessThan(0.3);
    expect(L(dark!["ink-1"])).toBeGreaterThan(0.8);
    expect(L(dark!["surface-inverse"])).toBeLessThan(L(dark!.canvas));
    expect(L(dark!["surface-1"])).toBeGreaterThan(L(dark!.canvas));
    expect(L(light!["surface-inverse"])).toBeLessThan(0.25);
    expect(L(light!["surface-1"])).toBeLessThan(L(light!.canvas));
  });

  it("a paper is used for the mode its lightness belongs to, and a mismatch is a warning", () => {
    const p = solvePalette({ brand: "#E8441A", paper: "#101214" });
    expect(p.roles.dark!.canvas).toBe("#101214");
    expect(p.ok).toBe(true);
    const q = solvePalette({ brand: "#E8441A", paper: "#101214", mode: "light" });
    expect(q.ok).toBe(false);
    expect(q.warnings.some((w) => w.includes("dark page"))).toBe(true);
  });

  it("[INV-design-color-science-6] a mid-tone paper becomes a tint of itself so 7:1 text is possible, and says so", () => {
    for (const paper of ["#888888", "#2E8B57"]) {
      const p = solvePalette({ brand: "#1B2A9E", paper, mode: "light" });
      const r = p.roles.light!;
      expect(p.ok, p.warnings.join(";")).toBe(true);
      expect(r.canvas).not.toBe(paper);
      expect(p.notes.some((n) => n.startsWith("light canvas") && n.includes("tint"))).toBe(true);
      expect(contrast(r["ink-1"], r.canvas)).toBeGreaterThanOrEqual(7);
      expect(contrast(r["ink-1"], r["surface-2"])).toBeGreaterThanOrEqual(7);
    }
  });

  it("the hairline is visible on the page", () => {
    for (const roles of both("#FAFAFA")) expect(contrast(roles["line-1"], roles.canvas)).toBeGreaterThanOrEqual(1.2);
  });
});

describe("by construction", () => {
  it("[INV-design-color-science-7] 200 random seeds in both modes: every rule, recomputed, meets its minimum", () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 200; i++) {
      const brand = seedHex(rng, i);
      const seed = i % 3 === 0 ? { brand, secondary: seedHex(rng, 4) } : { brand };
      const p = solvePalette(seed);
      expect(p.ok, `${brand}: ${p.warnings.join(";")}`).toBe(true);
      for (const mode of ["light", "dark"] as const) {
        const r = p.roles[mode]!;
        expect(r.signal).toBe(brand);
        for (const rule of PAIR_RULES) expect(contrast(r[rule.fg], r[rule.bg]), `${brand} ${mode} ${rule.fg}/${rule.bg}`).toBeGreaterThanOrEqual(rule.min);
      }
    }
  });

  it("[INV-design-color-science-11] a rule that cannot be met is a warning and ok is false, never a silent pass", () => {
    const strict: PairRule[] = [...PAIR_RULES, { fg: "on-signal", bg: "signal", min: 7, purpose: "a strict label" }];
    const p = solvePalette({ brand: "#777777", mode: "light" }, { rules: strict });
    expect(p.ok).toBe(false);
    expect(p.warnings.some((w) => w.includes("on-signal on signal") && w.includes("7:1"))).toBe(true);
    const q = solvePalette({ brand: "#E8441A", mode: "light" }, { rules: [{ fg: "on-signal", bg: "signal", min: 21, purpose: "x" }] });
    expect(q.ok).toBe(false);
  });

  it("injected rules tighten the solve: secondary text at 7:1 on every surface", () => {
    const tight = PAIR_RULES.map((r) => (r.fg === "ink-2" ? { ...r, min: 7 } : r));
    const r = solvePalette({ brand: "#E8441A", mode: "light" }, { rules: tight }).roles.light!;
    for (const bg of ["canvas", "surface-1", "surface-2"] as const) expect(contrast(r["ink-2"], r[bg])).toBeGreaterThanOrEqual(7);
  });

  it("[INV-design-color-science-2] 400 hostile seeds never throw, give only #RRGGBB roles and warn", () => {
    const rng = mulberry32(2);
    const junk: unknown[] = ["", "red;}", "#12", "url(x)", "</style>", "#GGGGGG", 7, null, {}, [], "javascript:x", "#ffffff;x"];
    for (let i = 0; i < 400; i++) {
      const pick = (): unknown => (rng() < 0.5 ? junk[Math.floor(rng() * junk.length)] : seedHex(rng, 4));
      const seed = { brand: pick(), secondary: pick(), paper: rng() < 0.3 ? pick() : undefined, mode: rng() < 0.2 ? pick() : undefined };
      const p = solvePalette(seed as never);
      for (const set of [p.roles.light, p.roles.dark]) if (set) for (const role of ROLES) expect(set[role]).toMatch(HEX);
      if (typeof seed.brand !== "string" || !HEX.test(seed.brand.toUpperCase())) expect(p.warnings.length).toBeGreaterThan(0);
    }
    expect(() => solvePalette(null as never)).not.toThrow();
  });

  it("a damaged foreground repaired with toward passes, and the page, surfaces and signal are untouched", () => {
    const good = solvePalette({ brand: "#F2A007", mode: "light" }).roles.light!;
    const broken: RoleSet = { ...good, "ink-1": "#9AA8A6", "ink-2": "#C0CCCA", "on-signal": "#F2A007" };
    const failing = contrastMatrix(broken).filter((r) => !r.ok);
    expect(failing.length).toBeGreaterThanOrEqual(3);
    const fixed: RoleSet = { ...broken };
    for (const fg of new Set(failing.map((r) => r.fg))) {
      const own = PAIR_RULES.filter((r) => r.fg === fg);
      fixed[fg] = toward(broken[fg], own.map((r) => broken[r.bg]), Math.max(...own.map((r) => r.min)));
    }
    expect(contrastMatrix(fixed).every((r) => r.ok)).toBe(true);
    for (const role of ["canvas", "surface-1", "surface-2", "signal"] as const) expect(fixed[role]).toBe(good[role]);
  });
});

describe("output", () => {
  it("toDtcg gives one colour token per role, and null when a role is not a colour", () => {
    const r = solvePalette({ brand: "#E8441A", mode: "light" }).roles.light!;
    const t = toDtcg(r)!;
    expect(Object.keys(t.color)).toEqual([...ROLES]);
    expect(t.color.signal).toEqual({ $type: "color", $value: "#E8441A" });
    expect(toDtcg({ ...r, ring: "red;}" })).toBeNull();
  });

  it("is deterministic in any order of seeds", () => {
    const a = GOLDEN_SEEDS.map((s) => JSON.stringify(solvePalette(s)));
    const b = [...GOLDEN_SEEDS].reverse().map((s) => JSON.stringify(solvePalette(s))).reverse();
    expect(b).toEqual(a);
  });

  it("matches the golden role sets for 12 fixed seeds", () => {
    const golden = JSON.parse(readFileSync(new URL("./fixtures/solver-golden.json", import.meta.url), "utf8")) as unknown[];
    const now = GOLDEN_SEEDS.map((seed) => {
      const p = solvePalette(seed);
      return { seed, ok: p.ok, roles: p.roles };
    });
    expect(now).toEqual(golden);
  });
});
