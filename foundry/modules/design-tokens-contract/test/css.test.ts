import postcss, { type AtRule, type Rule } from "postcss";
import { describe, expect, it } from "vitest";
import { ALIASES, DENSITY, FOUNDRY_PLAIN, GLASS, MOTION, RADIUS, SPACE, TOKEN_ROLES, TYPE_STEPS, Z } from "../src/index";
import { MODE_SCOPE_VARS } from "../src/manifest";
import { BREAKPOINTS, ELEVATION_TINT, SHADOW, scaleVars } from "../src/scales";
import { elevationTint } from "../src/surfaces";
import { specificity } from "./helpers/cascade";
import { moduleText } from "./helpers/files";

const SHEETS = ["css/tokens.css", "css/tailwind-theme.css", "css/surfaces.css"] as const;
const parse = (rel: string) => postcss.parse(moduleText(rel));
const tokens = parse("css/tokens.css");

const LIGHT = [":root", ".theme-light", '[data-mode="light"]'];
const DARK = [".dark", '[data-mode="dark"]'];

/** Declarations of the top-level rules whose selector list is exactly `selectors`. */
function scope(selectors: string[]): Map<string, string> {
  const out = new Map<string, string>();
  tokens.each((n) => {
    if (n.type === "rule" && [...n.selectors].sort().join("|") === [...selectors].sort().join("|")) n.walkDecls((d) => void out.set(d.prop, d.value));
  });
  return out;
}

describe("tokens.css scopes", () => {
  const light = scope(LIGHT);
  const dark = scope(DARK);
  const every = scope([...LIGHT, ...DARK]);
  const root = scope([":root"]);

  it("[INV-design-tokens-contract-3] every contract role is declared in every mode scope, and every alias and elevation shadow on every scope", () => {
    for (const [name, decls] of [["light", light], ["dark", dark]] as const) {
      for (const role of TOKEN_ROLES) expect(decls.has(`--${role}`), `${name} misses --${role}`).toBe(true);
      expect(decls.get("color-scheme")).toBe(name);
    }
    for (const alias of Object.keys(ALIASES)) expect(every.get(`--${alias}`)).toBe(`var(--${ALIASES[alias as keyof typeof ALIASES]})`);
    for (const v of MODE_SCOPE_VARS) expect(light.has(v) || every.has(v), v).toBe(true);
    for (const v of MODE_SCOPE_VARS) expect(dark.has(v) || every.has(v), v).toBe(true);
  });

  it("[INV-design-tokens-contract-3] no var(--x) in the stylesheets lacks a declaration", () => {
    const declared = new Set<string>();
    const used: { name: string; where: string }[] = [];
    for (const rel of SHEETS) {
      parse(rel).walkDecls((d) => {
        if (d.prop.startsWith("--") && !(d.parent?.type === "atrule" && (d.parent as AtRule).name === "theme")) declared.add(d.prop);
        for (const m of d.value.matchAll(/var\((--[\w-]+)/g)) used.push({ name: m[1]!, where: `${rel} ${d.prop}` });
      });
    }
    expect(used.length).toBeGreaterThan(150);
    expect(used.filter((u) => !declared.has(u.name))).toEqual([]);
  });

  it("holds the reference theme's colours, mode by mode", () => {
    for (const role of TOKEN_ROLES) {
      expect(light.get(`--${role}`), role).toBe(FOUNDRY_PLAIN.color[role]?.light);
      expect(dark.get(`--${role}`), role).toBe(FOUNDRY_PLAIN.color[role]?.dark);
    }
  });

  it("holds the contract scales on :root, the per-mode tints and the density switch", () => {
    const want: Record<string, string> = {};
    for (const [k, v] of Object.entries(SPACE)) want[`--space-${k}`] = v;
    for (const [k, v] of Object.entries(TYPE_STEPS)) want[`--step-${k}`] = v;
    for (const [k, v] of Object.entries(RADIUS)) want[`--radius-${k}`] = v;
    for (const [k, v] of Object.entries(MOTION)) want[`--${k}`] = v;
    for (const [k, v] of Object.entries(Z)) want[`--z-${k}`] = String(v);
    for (const [k, v] of Object.entries(DENSITY.default)) want[`--${k}`] = `${v}px`;
    want["--glass-opacity"] = `${Math.round(GLASS.opacity * 100)}%`;
    want["--glass-blur"] = `${GLASS.blurPx}px`;
    for (const [k, v] of Object.entries(want)) expect(root.get(k), k).toBe(v);
    for (const v of scaleVars()) expect(root.has(v) || every.has(v), v).toBe(true);
    for (const [k, v] of Object.entries(SHADOW)) expect(k === "none" ? root.get("--shadow-none") : every.get(`--shadow-${k}`)).toBe(v);
    for (const [k, v] of Object.entries(elevationTint("light"))) expect(light.get(k)).toBe(v);
    for (const [k, v] of Object.entries(elevationTint("dark"))) expect(dark.get(k)).toBe(v);
    expect(ELEVATION_TINT.dark.base).toBe("surface-sunken");
    for (const [name, values] of Object.entries(DENSITY)) {
      const d = scope([`[data-density="${name}"]`]);
      for (const [k, v] of Object.entries(values)) expect(d.get(`--${k}`)).toBe(`${v}px`);
    }
    const theme = FOUNDRY_PLAIN["scale"] as { breakpoint: Record<string, string>; space: Record<string, string> };
    expect(theme.breakpoint).toEqual(BREAKPOINTS);
    expect(theme.space).toEqual(SPACE);
  });

  it("puts dark after light, so <html class=\"dark\"> resolves to the dark scope", () => {
    const order = tokens.nodes.filter((n): n is Rule => n.type === "rule").map((r) => r.selector.replace(/\s+/g, " "));
    const l = order.findIndex((s) => s.startsWith(":root, .theme-light") && !s.includes(".dark"));
    const d = order.findIndex((s) => s.startsWith(".dark"));
    expect(l).toBeGreaterThanOrEqual(0);
    expect(d).toBeGreaterThan(l);
  });
});

describe("tailwind-theme.css bridge", () => {
  const sheet = parse("css/tailwind-theme.css");
  const blocks = sheet.nodes.filter((n): n is AtRule => n.type === "atrule" && n.name === "theme");
  const entries = blocks.flatMap((b) => (b.nodes ?? []).filter((n) => n.type === "decl").map((d) => ({ block: b.params.split(/\s+/), prop: d.prop, value: d.value })));

  it("[INV-design-tokens-contract-1] maps every role and alias through @theme inline to the raw variable, never to a value", () => {
    const colors = new Map(entries.filter((e) => e.prop.startsWith("--color-")).map((e) => [e.prop, e]));
    for (const name of [...TOKEN_ROLES, ...Object.keys(ALIASES)]) {
      const e = colors.get(`--color-${name}`);
      expect(e, name).toBeDefined();
      expect(e!.block).toContain("inline");
      expect(e!.value).toBe(`var(--${name})`);
    }
    expect([...colors.values()].filter((e) => !/^var\(--[\w-]+\)$/.test(e.value))).toEqual([]);
  });

  it("[INV-design-tokens-contract-4] an entry named like the variable it reads is in a reference block, so Tailwind never emits a self-reference", () => {
    const selfNamed = entries.filter((e) => e.value === `var(${e.prop})`);
    expect(selfNamed.length).toBeGreaterThan(10);
    expect(selfNamed.filter((e) => !e.block.includes("reference"))).toEqual([]);
  });

  it("keeps breakpoints literal (a media query cannot read a variable) and equal to the contract", () => {
    const bps = Object.fromEntries(entries.filter((e) => e.prop.startsWith("--breakpoint-")).map((e) => [e.prop.slice(13), e.value]));
    expect(bps).toEqual(BREAKPOINTS);
  });

  it("declares the dark variant once, with zero specificity added to the utility", () => {
    const variants = sheet.nodes.filter((n): n is AtRule => n.type === "atrule" && n.name === "custom-variant");
    expect(variants.map((v) => v.params.split(" ")[0])).toEqual(["dark"]);
    const selector = /^dark \((&:where\(.*\):not\(:where\(.*\)\))\)$/.exec(variants[0]!.params)?.[1];
    expect(selector).toBeDefined();
    expect(specificity(selector!.replace("&", ".u"))).toEqual([0, 1, 0]);
  });
});
