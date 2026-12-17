import postcss, { type Rule } from "postcss";
import { describe, expect, it } from "vitest";
import { OVERLAY_STYLES, SHADOW, borderShadowConflict, shadowAlpha } from "../src/index";
import { MAX_SHADOW_ALPHA_WITH_BORDER, elevationTint, shadowLayers } from "../src/surfaces";
import { Cascade, type El } from "./helpers/cascade";
import { moduleText } from "./helpers/files";

const tokens = moduleText("css/tokens.css");
const surfaces = moduleText("css/surfaces.css");
const MODE_ROOTS: Record<string, El> = { light: { tag: "html" }, dark: { tag: "html", classes: ["dark"] } };
const ALL_ON = { supports: () => true };

/** Every class selector that css/surfaces.css styles. */
function surfaceClasses(css: string): string[] {
  const out = new Set<string>();
  postcss.parse(css).walkRules((r: Rule) => {
    for (const s of r.selectors) for (const m of s.matchAll(/\.([a-z][a-z0-9-]*)/g)) out.add(m[1]!);
  });
  return [...out];
}

const borderPx = (value: string | undefined): number => {
  if (value === undefined || /^(?:0|none)\b/.test(value.trim())) return 0;
  const m = /^([0-9.]+)px\b/.exec(value.trim());
  return m ? Number(m[1]) : NaN;
};

/** Classes in a stylesheet that break the one-edge rule in either mode. */
function conflicts(css: string): string[] {
  const c = new Cascade(`${tokens}\n${css}`, ALL_ON);
  const bad: string[] = [];
  for (const [mode, root] of Object.entries(MODE_ROOTS)) {
    for (const cls of surfaceClasses(css)) {
      const path: El[] = [root, { tag: "div", classes: [cls] }];
      const shadow = c.computed(path, "box-shadow");
      if (shadow === undefined) continue;
      const alpha = shadowAlpha(shadow);
      if (borderShadowConflict(borderPx(c.computed(path, "border")), alpha)) bad.push(`${mode} .${cls}`);
    }
  }
  return bad;
}

describe("one edge per element", () => {
  it("[INV-design-tokens-contract-14] no surface utility or overlay recipe carries a border together with a visible shadow, in either mode", () => {
    expect(surfaceClasses(surfaces)).toEqual(expect.arrayContaining(["surface", "surface-raised", "glass", "glow-signal", "grain", "chamfer", "atmosphere"]));
    expect(conflicts(surfaces)).toEqual([]);
    // The copied card from a source app (border plus a 6% shadow) is what the check exists to catch.
    const copied = `${surfaces}\n@layer components { .card-copied { border: 1px solid var(--line-1); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06); } }`;
    expect(conflicts(copied)).toEqual(["light .card-copied", "dark .card-copied"]);
    const raisedWithBorder = surfaces.replace("border: 0;\n    border-radius: var(--radius-card);\n    box-shadow: var(--shadow-2);", "border: 1px solid var(--line-1);\n    border-radius: var(--radius-card);\n    box-shadow: var(--shadow-2);");
    expect(raisedWithBorder).not.toBe(surfaces);
    expect(conflicts(raisedWithBorder)).toEqual(["light .surface-raised", "dark .surface-raised"]);
    for (const [kind, classes] of Object.entries(OVERLAY_STYLES)) {
      const list = classes.split(/\s+/);
      const bordered = list.some((k) => k === "border" || /^border-(?:[0-9]|x|y|t|b|l|r)/.test(k));
      const shadowed = list.some((k) => /^shadow-(?!none$)/.test(k));
      expect(bordered && shadowed, kind).toBe(false);
    }
  });

  it("measures shadow alpha, and an unreadable shadow never passes beside a border", () => {
    expect(shadowAlpha("none")).toBe(0);
    expect(shadowAlpha("0 1px 2px rgba(0, 0, 0, 0.06)")).toBeCloseTo(0.06, 10);
    expect(shadowAlpha("0 1px 2px rgb(0 0 0 / 3%), 0 2px 8px #0000001a")).toBeCloseTo(0x1a / 255, 10);
    expect(shadowAlpha("0 1px 2px color-mix(in srgb, var(--ink-1) 14%, transparent)")).toBeCloseTo(0.14, 10);
    expect(shadowAlpha("0 1px 2px var(--shadow-key)", (n) => (n === "--shadow-key" ? "rgba(1, 2, 3, 0.02)" : undefined))).toBeCloseTo(0.02, 10);
    expect(shadowAlpha("0 1px 2px var(--unknown)")).toBeNaN();
    expect(shadowAlpha("0 1px 2px someColour")).toBeNaN();
    expect(borderShadowConflict(1, NaN)).toBe(true);
    expect(borderShadowConflict(1, MAX_SHADOW_ALPHA_WITH_BORDER)).toBe(true);
    expect(borderShadowConflict(1, 0.03)).toBe(false);
    expect(borderShadowConflict(0, 0.5)).toBe(false);
  });
});

describe("elevation", () => {
  it("[INV-design-tokens-contract-15] every elevated shadow is two layers, a tight ambient one and then a wider key one, tinted per mode", () => {
    for (const [step, value] of Object.entries(SHADOW)) {
      if (step === "none") {
        expect(value).toBe("none");
        continue;
      }
      const layers = shadowLayers(value);
      expect(layers, step).toHaveLength(2);
      expect(layers[0], step).toMatch(/var\(--shadow-ambient\)$/);
      expect(layers[1], step).toMatch(/var\(--shadow-key\)$/);
      const blur = (l: string): number => Number(/^\S+\s+\S+\s+([0-9.]+)px/.exec(l)?.[1]);
      expect(blur(layers[1]!), step).toBeGreaterThan(blur(layers[0]!));
    }
    for (const mode of ["light", "dark"] as const) {
      const t = elevationTint(mode);
      expect(shadowAlpha(`0 0 0 ${t["--shadow-ambient"]}`)).toBeLessThan(shadowAlpha(`0 0 0 ${t["--shadow-key"]}`));
    }
    const c = new Cascade(tokens);
    const base = { light: "#141413", dark: "#0b0b0a" } as const; // ink-1 light, surface-sunken dark (the theme)
    for (const [mode, root] of Object.entries(MODE_ROOTS)) {
      const island: El[] = mode === "light" ? [{ tag: "html", classes: ["dark"] }, { tag: "div", classes: ["theme-light"] }] : [root];
      const vars = c.customs(island);
      for (const step of ["1", "2", "3", "overlay"]) {
        const v = vars.get(`--shadow-${step}`)!;
        expect(shadowLayers(v), `${mode} ${step}`).toHaveLength(2);
        for (const layer of shadowLayers(v)) expect(layer, `${mode} ${step}`).toContain(`color-mix(in srgb, ${base[mode as "light"]} `);
      }
    }
  });
});
