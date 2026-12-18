import { describe, expect, it } from "vitest";
import { FOUNDRY_PLAIN, PAIRS, REGRESSIONS, TOKEN_ROLES, VIZ_RULES, checkGlass, checkPairs, gateTheme, resolveTheme, type ThemeFile } from "../src/index";
import { compositeHex, contrastHex, hueOf, luminanceHex, parseHex, vizSignalClashes } from "../src/gate";
import { TEXT_SURFACES } from "../src/pairs";
import { hexToOklch, readOklch } from "./helpers/oklch";

/** A copy of the reference theme with some role values replaced in one mode. */
function variant(mode: "light" | "dark", changes: Record<string, string>): ThemeFile {
  const color = structuredClone(FOUNDRY_PLAIN.color) as Record<string, Record<string, string>>;
  for (const [role, value] of Object.entries(changes)) color[role]![mode] = value;
  return { ...structuredClone(FOUNDRY_PLAIN), color };
}

describe("WCAG measure", () => {
  it("matches the published vectors and composites translucent colours first", () => {
    expect(contrastHex("#000000", "#ffffff")).toBeCloseTo(21, 10);
    expect(contrastHex("#777777", "#ffffff")).toBeCloseTo(4.478, 3);
    expect(contrastHex("#fff", "#000")).toBeCloseTo(21, 10);
    expect(luminanceHex("#ffffff")).toBeCloseTo(1, 10);
    expect(compositeHex("#00000080", "#ffffff")).toBe("#7f7f7f");
    expect(compositeHex("#ffffff", "#000000", 0.82)).toBe("#d1d1d1");
    expect(contrastHex("#00000080", "#ffffff")).toBeCloseTo(contrastHex("#7f7f7f", "#ffffff"), 10);
    expect(parseHex("#abcd")).toEqual([0xaa, 0xbb, 0xcc, 0xdd / 255]);
  });

  it("[INV-design-tokens-contract-10] an unreadable colour is NaN and fails its row; another syntax needs an injected measure", () => {
    for (const bad of ["", "red", "#12345", "rgb(0 0 0)", "#ff000g", "#00000"]) expect(contrastHex(bad, "#ffffff")).toBeNaN();
    expect(contrastHex("#000000", "#ffffff80")).toBeNaN();
    const tokens = { ...resolveTheme(FOUNDRY_PLAIN, "light"), "ink-1": "rgb(20 20 19)" };
    const row = checkPairs(tokens).find((r) => r.fg === "ink-1" && r.bg === "canvas")!;
    expect(row.ratio).toBeNaN();
    expect(row.ok).toBe(false);
    const injected = checkPairs(tokens, { contrast: (fg, bg) => (fg.startsWith("rgb(") ? contrastHex("#141413", bg) : contrastHex(fg, bg)) });
    expect(injected.every((r) => r.ok)).toBe(true);
    const bad = gateTheme(variant("light", { "ink-1": "oklch(0.2 0 0)" }));
    expect(bad.ok).toBe(false);
    expect(bad.problems.some((p) => p.startsWith("light: ink-1 on canvas is n/a:1"))).toBe(true);
    expect(bad.problems).toContain("light: ink-1 cannot be read for the glass and chart checks; they must be hex unless a colour reader is passed (read)");
  });

  it("[INV-design-tokens-contract-10] an oklch theme passes the whole gate (pairs, glass, chart hue gap) through an injected colour reader", () => {
    const toOklch = (t: ThemeFile): ThemeFile => {
      const color: Record<string, Record<string, string>> = {};
      for (const role of TOKEN_ROLES) {
        const v = t.color[role] ?? {};
        color[role] = Object.fromEntries(Object.entries(v).map(([m, c]) => [m, hexToOklch(c)]));
      }
      return { ...structuredClone(t), color };
    };
    const oklch = toOklch(FOUNDRY_PLAIN);
    expect(oklch.color.signal?.light).toMatch(/^oklch\(/);
    const ok = gateTheme(oklch, { read: readOklch });
    expect(ok.problems).toEqual([]);
    expect(ok.ok).toBe(true);
    const hex = gateTheme(FOUNDRY_PLAIN);
    for (const [i, m] of ok.modes.entries()) {
      m.pairs.forEach((p, k) => expect(p.ratio, `${m.mode} ${p.fg}/${p.bg}`).toBeCloseTo(hex.modes[i]!.pairs[k]!.ratio, 2));
      m.glass.forEach((g, k) => expect(g.ratio).toBeCloseTo(hex.modes[i]!.glass[k]!.ratio, 2));
    }
    // An injected contrast alone does not reach glass and the chart check: the gate says what it needs.
    const contrastOnly = gateTheme(oklch, { contrast: () => 21 });
    expect(contrastOnly.ok).toBe(false);
    expect(contrastOnly.problems).toEqual([
      `light: signal, ${VIZ_RULES.slotOrder.join(", ")}, surface-1, ink-1, ink-2 cannot be read for the glass and chart checks; they must be hex unless a colour reader is passed (read)`,
      `dark: signal, ${VIZ_RULES.slotOrder.join(", ")}, surface-1, ink-1, ink-2 cannot be read for the glass and chart checks; they must be hex unless a colour reader is passed (read)`,
    ]);
    // The reader still catches real failures, and refuses malformed reader output.
    expect(gateTheme(toOklch(variant("light", { "viz-3": "#3553c9" })), { read: readOklch }).problems).toContain("light: viz-3 sits in the signal hue band (viz-signal-hue)");
    expect(gateTheme(toOklch(variant("dark", { "surface-1": "#4a4a46" })), { read: readOklch }).problems.some((p) => p.startsWith("dark: ink-2 on glass"))).toBe(true);
    const wild = gateTheme(FOUNDRY_PLAIN, { read: () => [300, 0, 0, 1] });
    expect(wild.ok).toBe(false);
    expect(wild.problems.some((p) => p.endsWith("the injected reader refused them"))).toBe(true);
  });
});

describe("the contract gate", () => {
  it("[INV-design-tokens-contract-6] the reference theme meets every pairs row in light and in dark", () => {
    const report = gateTheme(FOUNDRY_PLAIN);
    expect(report.problems).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.modes.map((m) => m.mode)).toEqual(["light", "dark"]);
    for (const m of report.modes) {
      expect(m.pairs).toHaveLength(PAIRS.length);
      expect(m.pairs.every((r) => r.ok && r.ratio >= r.min)).toBe(true);
    }
  });

  it("the pairs table covers ink on every text surface and pins the historic regressions by name", () => {
    for (const s of TEXT_SURFACES) for (const ink of ["ink-1", "ink-2", "ink-3"]) expect(PAIRS.some((p) => p.fg === ink && p.bg === s)).toBe(true);
    expect(PAIRS.find((p) => p.regression === "focus-ring-on-raised-surface")).toMatchObject({ fg: "ring", bg: "surface-3", min: 3 });
    expect(PAIRS.filter((p) => p.regression === "viz-mark-on-card").map((p) => p.fg)).toEqual([...VIZ_RULES.slotOrder]);
    for (const p of PAIRS) if (p.regression) expect(Object.keys(REGRESSIONS)).toContain(p.regression);
    expect(new Set(PAIRS.map((p) => `${p.fg}|${p.bg}`)).size).toBe(PAIRS.length);
  });

  it("fails a muted ink that measures 3.97:1 on white, and checks a fix on every surface, not only the page", () => {
    const failing = gateTheme(variant("light", { "ink-3": "#7c8085" }));
    expect(failing.ok).toBe(false);
    expect(failing.problems).toContain("light: ink-3 on surface-1 is 3.97:1, needs 4.5:1 (metadata on surface-1)");
    const pageOnlyFix = gateTheme(variant("light", { "ink-3": "#666a70" }));
    expect(pageOnlyFix.problems).toEqual(["light: ink-3 on surface-3 is 4.34:1, needs 4.5:1 (metadata on surface-3)"]);
    expect(gateTheme(variant("light", { "ink-3": "#5f6369" })).ok).toBe(true);
  });

  it("names the regression when a pinned row fails, and fails a dark-mode regression independently", () => {
    const r = gateTheme(variant("light", { ring: "#9ba7d8" }));
    expect(r.problems.some((p) => p.includes("ring on surface-3") && p.endsWith("(focus-ring-on-raised-surface)"))).toBe(true);
    const d = gateTheme(variant("dark", { "viz-5": "#6b2848" }));
    expect(d.problems.some((p) => p.startsWith("dark: viz-5 on surface-1") && p.endsWith("(viz-mark-on-card)"))).toBe(true);
    expect(d.modes.find((m) => m.mode === "light")!.ok).toBe(true);
  });

  it("refuses to measure an incomplete theme", () => {
    const color = { ...FOUNDRY_PLAIN.color } as Record<string, unknown>;
    delete color["viz-axis"];
    const r = gateTheme({ ...FOUNDRY_PLAIN, color });
    expect(r.ok).toBe(false);
    expect(r.modes).toEqual([]);
    expect(r.problems).toContain("role viz-axis is missing");
  });
});

describe("glass and the chart hue gap", () => {
  it("[INV-design-tokens-contract-7] text on .glass meets 4.5:1 over the worst backdrop in both modes", () => {
    for (const mode of ["light", "dark"] as const) {
      const rows = checkGlass(resolveTheme(FOUNDRY_PLAIN, mode));
      expect(rows.map((r) => r.fg)).toEqual(["ink-1", "ink-2"]);
      for (const r of rows) {
        expect(r.ok, `${mode} ${r.fg} ${r.ratio}`).toBe(true);
        expect(r.ratio).toBeGreaterThanOrEqual(4.5);
        expect(r.worstBackdrop).toBe(mode === "light" ? "#000000" : "#ffffff");
      }
    }
    const lightGlass = checkGlass(resolveTheme(variant("light", { "surface-1": "#c8c8c4" }), "light"));
    expect(lightGlass.find((r) => r.fg === "ink-2")).toMatchObject({ ok: false, worstBackdrop: "#000000" });
    expect(lightGlass.find((r) => r.fg === "ink-1")).toMatchObject({ ok: true, worstBackdrop: "#000000" });
    const thin = checkGlass(resolveTheme(FOUNDRY_PLAIN, "dark"), { opacity: 0.5 });
    expect(thin.some((r) => !r.ok)).toBe(true);
    expect(gateTheme(variant("dark", { "surface-1": "#4a4a46" })).problems.some((p) => p.startsWith("dark: ink-2 on glass"))).toBe(true);
  });

  it("[INV-design-tokens-contract-11] a chart slot inside the signal's hue band fails the gate as viz-signal-hue", () => {
    expect(vizSignalClashes(resolveTheme(FOUNDRY_PLAIN, "light"))).toEqual([]);
    expect(vizSignalClashes(resolveTheme(FOUNDRY_PLAIN, "dark"))).toEqual([]);
    const clash = gateTheme(variant("light", { "viz-3": "#3553c9" }));
    expect(clash.ok).toBe(false);
    expect(clash.problems).toContain("light: viz-3 sits in the signal hue band (viz-signal-hue)");
    const grey = resolveTheme(variant("light", { signal: "#1b1b1a", "viz-3": "#3553c9" }), "light");
    expect(vizSignalClashes(grey)).toEqual([]);
    expect(vizSignalClashes({ ...resolveTheme(FOUNDRY_PLAIN, "light"), signal: "nope" })).toEqual([...VIZ_RULES.slotOrder]);
    expect(hueOf("#ff0000")).toEqual({ hue: 0, saturation: 1 });
  });
});
