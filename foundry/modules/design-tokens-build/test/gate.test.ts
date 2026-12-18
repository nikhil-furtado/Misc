// The contrast gate: the CSS reader, the final cascade, and the gate's rules, with the regressions it exists to catch.
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { FOUNDRY_PLAIN } from "../../design-tokens-contract/src/index";
import { parseCss, splitTopLevel, MAX_CSS_BYTES } from "../src/css-parse";
import { canonicalSelector, readCssColor, resolveVars, scopeTokens, specificity, compareSpecificity, MAX_VAR_DEPTH } from "../src/cascade";
import { DEFAULT_GATE_SCOPES, expandPairs, fmtRatio, gateParsedCss } from "../src/gate";
import { PAIR_GROUPS, buildTokens, emitCss, emitShadcnHsl, emitTailwind4, formatContrastReport, gateCss, resolveSource, tokenManifest, type GateManifest } from "../src/index";
import { plainTheme, variant } from "./helpers/fixture";

const one = (text: string, name = "tokens.css") => [{ name, text }];
const tokensOf = (text: string, scope = ":root", conditions = false) => scopeTokens(parseCss(one(text)), scope, { conditions });
const valueIn = (text: string, name: string, scope = ":root") => resolveVars(tokensOf(text, scope), name).value;

describe("the CSS reader", () => {
  it("keeps braces and semicolons inside comments, strings and url() out of the structure", () => {
    const css = parseCss(one(`/* :root { --x: #000; } */\n:root { --a: "x;}y"; --b: url(data:image/png;base64,AA==); --c: #112233 !important; }\n.y{--d:1}`));
    expect(css.rules).toHaveLength(2);
    const decls = css.rules[0]?.decls ?? [];
    expect(decls.map((d) => [d.prop, d.value, d.important])).toEqual([
      ["--a", '"x;}y"', false],
      ["--b", "url(data:image/png;base64,AA==)", false],
      ["--c", "#112233", true],
    ]);
    expect(decls[0]?.line).toBe(2);
  });
  it("records layers (blocks, dotted, anonymous, order statements) and conditions, and skips other at-rules", () => {
    const css = parseCss(one(`@layer reset, theme;\n@layer theme { @layer inner { :root { --a: #111; } } }\n@layer { :root { --b: #222; } }\n@media (min-width: 40rem) { @supports (color: oklch(0 0 0)) { :root { --c: #333; } } }\n@keyframes k { from { --d: #444; } }\n@font-face { font-family: x; }\n@theme { --e: #555; }\n:root { --f: #666; }`));
    expect(css.layers.slice(0, 3)).toEqual(["reset", "theme", "theme.inner"]);
    const byProp = (p: string) => css.rules.find((r) => r.decls.some((d) => d.prop === p));
    expect(byProp("--a")?.layer).toBe("theme.inner");
    expect(byProp("--b")?.layer).toMatch(/anon/);
    expect(byProp("--c")?.conditions).toEqual(["media (min-width: 40rem)", "supports (color: oklch(0 0 0))"]);
    expect(byProp("--d")).toBeUndefined();
    expect(byProp("--e")).toBeUndefined();
    expect(byProp("--f")?.layer).toBeNull();
  });
  it("flattens nested rules: & is replaced, a bare nested selector is a descendant", () => {
    const css = parseCss(one(`.card { --a: #111; &.dark { --b: #222; } .x, .y { --c: #333; } }`));
    expect(css.rules.map((r) => r.selectors)).toEqual([[".card"], [".card.dark"], [".card .x", ".card .y"]]);
  });
  it("splits selector lists only at top-level commas and refuses an oversized input", () => {
    expect(splitTopLevel(":is(.a, .b), [data-x='1,2'], .c")).toEqual([":is(.a, .b)", "[data-x='1,2']", ".c"]);
    expect(() => parseCss(one("a".repeat(MAX_CSS_BYTES + 1)))).toThrow();
  });
  it("agrees with postcss on selectors, properties, values and !important of a flat token stylesheet", () => {
    const require = createRequire(import.meta.url);
    const postcss = require("postcss") as { parse: (css: string) => { walkRules: (fn: (r: { selectors: string[]; nodes: { type: string; prop?: string; value?: string; important?: boolean }[] }) => void) => void } };
    const text = `${emitCss(plainTheme())}\n@layer overrides { [data-mode='dark'] { --ink-1: #fafafa !important; } }\n.x /* c */ { --y: var(--a, rgb(1 2 3)); }`;
    const ours = parseCss(one(text)).rules.map((r) => ({ s: r.selectors.map((x) => x.replace(/\s+/g, " ")), d: r.decls.map((d) => `${d.prop}:${d.value}${d.important ? "!" : ""}`) }));
    const theirs: typeof ours = [];
    postcss.parse(text).walkRules((r) => {
      theirs.push({ s: r.selectors.map((x) => x.replace(/\/\*.*?\*\//g, "").replace(/\s+/g, " ").trim()), d: r.nodes.filter((n) => n.type === "decl").map((n) => `${n.prop ?? ""}:${n.value ?? ""}${n.important ? "!" : ""}`) });
    });
    expect(ours).toEqual(theirs);
  });
});

describe("[INV-design-tokens-build-8] the final cascade decides the value the gate measures", () => {
  it("a later stylesheet (overrides.css) wins over tokens.css at equal specificity", () => {
    const css = parseCss([{ name: "tokens.css", text: ":root { --ink: #777777; }" }, { name: "overrides.css", text: ":root { --ink: #333333; }" }]);
    expect(scopeTokens(css, ":root").get("ink")).toMatchObject({ value: "#333333", file: "overrides.css" });
  });
  it("unlayered beats layered whatever the order; a later layer beats an earlier one by layer order, not position", () => {
    expect(valueIn(":root { --a: #111111; } @layer base { :root { --a: #222222; } }", "a")).toBe("#111111");
    expect(valueIn("@layer one, two; @layer two { :root { --a: #222222; } } @layer one { :root { --a: #111111; } }", "a")).toBe("#222222");
  });
  it("!important reverses layer order and beats unlayered normal declarations", () => {
    expect(valueIn("@layer base { :root { --a: #222222 !important; } } :root { --a: #111111; }", "a")).toBe("#222222");
    expect(valueIn("@layer one, two; @layer one { :root { --a: #111111 !important; } } @layer two { :root { --a: #222222 !important; } }", "a")).toBe("#111111");
    expect(valueIn("@layer one { :root { --a: #111111 !important; } } :root { --a: #222222 !important; }", "a")).toBe("#111111");
  });
  it("specificity decides between the scope's selectors; source order breaks a tie", () => {
    expect(valueIn(":root { --a: #111111; } html { --a: #222222; }", "a", "html")).toBe("#111111");
    expect(valueIn(".dark { --a: #111111; } [data-mode='dark'] { --a: #222222; }", "a", ':root.dark[data-mode="dark"]')).toBe("#222222");
    for (const state of DEFAULT_GATE_SCOPES.dark) expect(valueIn(".dark, [data-mode='dark'] { --a: #222222; }", "a", state), state).toBe("#222222");
    expect(specificity("#a .b c")).toEqual([1, 1, 1]);
    expect(specificity(":where(.x) .y")).toEqual([0, 1, 0]);
    expect(compareSpecificity([0, 1, 0], [0, 0, 5])).toBeGreaterThan(0);
    expect(canonicalSelector("[data-mode='dark']  >  p")).toBe('[data-mode="dark"] > p');
  });
  it("scopeTokens leaves conditional rules out unless they are asked for (the gate measures them as variants)", () => {
    const text = ":root { --a: #111111; } @media (prefers-contrast: more) { :root { --a: #000000; } }";
    expect(valueIn(text, "a")).toBe("#111111");
    expect(resolveVars(tokensOf(text, ":root", true), "a").value).toBe("#000000");
  });
  it("var() chains resolve with fallbacks; cycles and chains deeper than 8 are unresolved with a reason", () => {
    expect(valueIn(":root { --a: var(--b); --b: var(--missing, #abcdef); }", "a")).toBe("#abcdef");
    const cyc = resolveVars(tokensOf(":root { --a: var(--b); --b: var(--a); }"), "a");
    expect(cyc.value).toBeNull();
    expect(cyc.problem).toMatch(/cycle/);
    const chain = (hops: number) => `:root { ${Array.from({ length: hops }, (_, i) => `--v${i}: var(--v${i + 1});`).join(" ")} --v${hops}: #fff; }`;
    expect(MAX_VAR_DEPTH).toBe(8);
    expect(resolveVars(tokensOf(chain(8)), "v0")).toMatchObject({ value: "#fff" });
    expect(resolveVars(tokensOf(chain(9)), "v0").problem).toMatch(/deeper than 8/);
    expect(resolveVars(tokensOf(chain(9)), "v1")).toMatchObject({ value: "#fff" });
    expect(resolveVars(tokensOf(":root { --a: var(--b, var(--c, rgb(1 2 3))); }"), "a").value).toBe("rgb(1 2 3)");
  });
  it("[INV-design-tokens-build-9] a long var() chain is cut at the depth limit without deep recursion (performance guard)", () => {
    const chain = (hops: number) => `:root { ${Array.from({ length: hops }, (_, i) => `--v${i}: var(--v${i + 1});`).join(" ")} --v${hops}: #fff; }`;
    for (const n of [1_000, 3_000, 6_000, 12_000]) {
      const t0 = performance.now();
      const tokens = tokensOf(chain(n));
      expect(resolveVars(tokens, "v0").problem, `size ${n}`).toMatch(/deeper than 8/);
      expect(resolveVars(tokens, `v${n - 8}`), `size ${n}`).toMatchObject({ value: "#fff" });
      expect(resolveVars(tokens, `v${n - 9}`).problem, `size ${n}`).toMatch(/deeper than 8/);
      expect(performance.now() - t0, `size ${n}`).toBeLessThan(1_000);
    }
  });
  it("[INV-design-tokens-build-9] a problem found with less than the full depth is not memoised: v5 of a 12-link chain resolves after v0 was cut", () => {
    const twelve = tokensOf(`:root { ${Array.from({ length: 11 }, (_, i) => `--v${i}: var(--v${i + 1});`).join(" ")} --v11: #fff; }`);
    expect(resolveVars(twelve, "v0").problem).toMatch(/deeper than 8/); // 11 hops
    expect(resolveVars(twelve, "v5")).toMatchObject({ value: "#fff" }); // 6 hops, inside the region the first call cut
  });
  it("reads hex, rgb(), hsl(), oklch() and the shadcn bare triplet; anything else is null", () => {
    expect(readCssColor("#fff")).toMatchObject({ r: 255, g: 255, b: 255 });
    expect(readCssColor("rgb(0 0 0 / 50%)")?.a).toBeCloseTo(0.5);
    expect(readCssColor("222 47% 11%")).toBeNull();
    expect(readCssColor("222 47% 11%", true)).not.toBeNull();
    expect(readCssColor("222\u00a047%\u00a011%", true)).toBeNull();
    expect(readCssColor("oklch(0.6 0.012 70)")).not.toBeNull();
    expect(readCssColor("4px")).toBeNull();
    expect(readCssColor(null)).toBeNull();
  });
});

/** A two-token stylesheet in light and dark, gated as text. */
const pairCss = (light: [string, string], dark: [string, string]) =>
  `:root { --ink-3: ${light[0]}; --surface-1: ${light[1]}; } .dark, [data-mode="dark"] { --ink-3: ${dark[0]}; --surface-1: ${dark[1]}; }`;
const textPair: GateManifest = { pairs: [["ink-3", "surface-1", "text", "secondary text on cards"]] };

describe("[INV-design-tokens-build-2] regressions the gate exists to catch", () => {
  it("light muted text #7c8085 on white is 3.97:1 and fails; the repaired #666a70 passes", () => {
    const bad = gateCss(one(pairCss(["#7c8085", "#ffffff"], ["#d0d0d0", "#111111"])), textPair);
    expect(bad.ok).toBe(false);
    expect(bad.problems[0]).toMatch(/^light: ink-3 on surface-1 is 3\.97:1, needs 4\.5:1/);
    expect(gateCss(one(pairCss(["#666a70", "#ffffff"], ["#d0d0d0", "#111111"])), textPair).ok).toBe(true);
  });
  it("dark muted text oklch(0.6 0.012 70) on oklch(0.238 0.009 62) is about 4.18:1 and fails in the dark scope only", () => {
    const r = gateCss(one(pairCss(["#555555", "#ffffff"], ["oklch(0.6 0.012 70)", "oklch(0.238 0.009 62)"])), textPair);
    expect(r.problems).toHaveLength(1);
    expect(r.problems[0]).toMatch(/^dark: ink-3 on surface-1 is 4\.1\d:1/);
  });
  it("a white label on a mid-tone amber fill (oklch(0.667 0.145 78)) is about 3.08:1 and fails on-accent", () => {
    const css = ":root { --on-caution: #ffffff; --caution-fill: oklch(0.667 0.145 78); }";
    const r = gateCss(one(css), { pairs: [["on-caution", "caution-fill", "on-accent", "label on a solid caution button"]], modes: ["light"] });
    expect(r.ok).toBe(false);
    expect(r.pairs[0]?.ratio).toBeGreaterThan(3.0);
    expect(r.pairs[0]?.ratio).toBeLessThan(3.1);
  });
  it("a warning badge #c4580a on #fef3c7 is just under 4:1 and fails text; ratios are floored, never rounded up into a pass", () => {
    const css = ":root { --warn-ink: #c4580a; --warn-wash: #fef3c7; }";
    const r = gateCss(one(css), { pairs: [["warn-ink", "warn-wash", "text"]], modes: ["light"] });
    expect(r.ok).toBe(false);
    expect(fmtRatio(r.pairs[0]?.ratio ?? 0)).toBe("3.97");
    expect(fmtRatio(4.4972)).toBe("4.49");
    expect(fmtRatio(NaN)).toBe("n/a");
  });
  it("an override in overrides.css that lowers contrast fails the gate even though tokens.css passes", () => {
    const sources = [{ name: "tokens.css", text: pairCss(["#555555", "#ffffff"], ["#d0d0d0", "#111111"]) }, { name: "overrides.css", text: ".dark { --ink-3: #6b6b6b; }" }];
    const r = gateCss(sources, textPair);
    expect(r.problems.join("\n")).toMatch(/^dark: ink-3 on surface-1/);
  });
});

describe("[INV-design-tokens-build-1] a colour token that no pair names fails the gate", () => {
  const base = ":root { --ink: #111111; --paper: #ffffff; --text: var(--ink); --gap: 4px; --tw-ring-color: #3b82f6; }";
  const m: GateManifest = { pairs: [["ink", "paper", "text"]], modes: ["light"] };
  it("passes when every colour token is paired, an alias of one, a Tailwind internal or not a colour", () => {
    expect(gateCss(one(base), m)).toMatchObject({ ok: true, problems: [] });
  });
  it("a new colour token fails until a pair or an exemption with a reason names it", () => {
    const text = base.replace("}", " --highlight: #e0a030; }");
    const r = gateCss(one(text), m);
    expect(r.ok).toBe(false);
    expect(r.problems).toEqual(["light: colour token --highlight is in no pair and has no exemption (tokens.css:1); add a pair to the manifest (or an exemption with a reason)"]);
    expect(gateCss(one(text), { ...m, exempt: [{ token: "highlight", reason: "decorative underline only" }] }).ok).toBe(true);
    expect(gateCss(one(text), { ...m, exempt: [{ token: "highlight", reason: " " }] }).ok).toBe(false);
  });
  it("a required token that is not declared fails, and an empty scope fails", () => {
    expect(gateCss(one(base), { ...m, required: ["ink", "ring"] }).problems).toContain("light: required token --ring is not declared");
    expect(gateCss(one(".other { --ink: #000; }"), m).problems[0]).toMatch(/no custom property is declared/);
  });
});

describe("[INV-design-tokens-build-9] what cannot be measured fails closed", () => {
  it("an unreadable token, a missing token and a bad minimum all fail", () => {
    const m: GateManifest = { pairs: [["ink", "paper", "text"]], modes: ["light"] };
    expect(gateCss(one(":root { --ink: var(--nope); --paper: #fff; }"), m).ok).toBe(false);
    expect(gateCss(one(":root { --ink: banana; --paper: #fff; }"), m).ok).toBe(false);
    expect(gateCss(one(":root { --paper: #fff; }"), m).ok).toBe(false);
    expect(gateCss(one(":root { --ink: #000; --paper: #fff; }"), { pairs: [["ink", "paper", 0.5]], modes: ["light"] }).ok).toBe(false);
    expect(gateCss(one(":root { --ink: #000; --paper: #fff; }"), { pairs: [["ink", "paper", "huge" as "text"]], modes: ["light"] }).ok).toBe(false);
  });
  it("a translucent background is painted over the canvas; with no opaque canvas it fails", () => {
    const m: GateManifest = { pairs: [["ink", "veil", "text"]], exempt: [{ token: "canvas", reason: "page" }], modes: ["light"] };
    const over = (canvas: string) => gateCss(one(`:root { --canvas: ${canvas}; --ink: #ffffff; --veil: rgb(0 0 0 / 30%); }`), m);
    expect(over("#000000").ok).toBe(true);
    expect(over("#ffffff").ok).toBe(false);
    expect(over("rgb(0 0 0 / 10%)").problems.join()).toMatch(/translucent/);
  });
});

describe("[INV-design-tokens-build-9] a bare HSL triplet is a colour only where the manifest says it is read as hsl(var(--x))", () => {
  const t = plainTheme();
  const D = ":root.dark, :root[data-mode=dark], .dark, [data-mode=dark]";
  const colourForm = (over: string) => gateCss([...one(emitCss(t)), { name: "overrides.css", text: over }], tokenManifest(t));
  const hslFiles = (over: string) => [{ name: "tokens.css", text: emitCss(t, { aliases: false }) }, { name: "shadcn-hsl.css", text: emitShadcnHsl(t) }, { name: "tailwind-theme.css", text: emitTailwind4(t) }, { name: "overrides.css", text: over }];
  it("a triplet on a contract role or on a colour-form alias is reported, never measured as hsl()", () => {
    expect(tokenManifest(t).aliasForm).toBe("color");
    expect(colourForm("").problems).toEqual([]);
    for (const [name, v] of [["on-signal", "0 0% 5%"], ["ink-3", "60 3% 62%"]]) {
      const r = colourForm(`${D} { --${name}: ${v}; }`);
      expect(r.ok).toBe(false);
      expect(r.problems.join("\n")).toContain(`--${name} holds an HSL triplet, but it is used as var(--${name}); write hsl(${v})`);
    }
    expect(colourForm(`${D} { --primary-foreground: 0 0% 5%; }`).problems.join("\n")).toMatch(/--primary-foreground \(overrides\.css:1\) holds an HSL triplet/);
  });
  it("with shadcn-hsl.css as the alias form, an alias must hold a triplet; a full colour there fails", () => {
    const m = tokenManifest(t, { aliasForm: "hsl" });
    expect(m.aliasForm).toBe("hsl");
    expect(gateCss(hslFiles(""), m).problems).toEqual([]);
    const r = gateCss(hslFiles(`${D} { --primary: #7a93ff; }`), m);
    expect(r.ok).toBe(false);
    expect(r.problems.join("\n")).toContain("--primary (overrides.css:1) is read as hsl(var(--primary)) (shadcn), so it must hold a bare H S% L% triplet");
    expect(gateCss(hslFiles(""), tokenManifest(t)).ok).toBe(false);
    expect(buildTokens(t, { targets: ["hsl", "manifest"] }).files["tokens.manifest.json"]).toContain('"aliasForm": "hsl"');
  });
  it("[INV-design-tokens-build-9] an alias name that no gated stylesheet declares fails, in either form, and the hsl build leaves the alias block to shadcn-hsl.css", () => {
    const m = tokenManifest(t, { aliasForm: "hsl" });
    const noFg = hslFiles("").map((f) => ({ ...f, text: f.text.replace(/ *--primary-foreground: [^;]+;\n/g, "") }));
    expect(gateCss(noFg, m).problems.join("\n")).toContain("light: --primary-foreground is read as hsl(var(--primary-foreground)) but no gated stylesheet declares it; add shadcn-hsl.css");
    expect(gateCss(one(emitCss(t, { aliases: false })), m).ok).toBe(false); // tokens.css alone, as the Wire example once read
    expect(gateCss(one(emitCss(t, { aliases: false })), tokenManifest(t)).problems.join("\n")).toContain("--primary is read as var(--primary) but no gated stylesheet declares it");
    const built = buildTokens(t, { targets: ["css", "hsl", "manifest"] });
    expect(built.files["tokens.css"]).not.toContain("library aliases");
    expect(built.gate.problems).toEqual([]);
  });
});

describe("measurement anchors and expansions", () => {
  it("reproduces the WCAG anchors, so the measurement is not what drifted, and converts oklch independently", () => {
    const r = gateCss(one(":root { --a: #000000; --b: #ffffff; --c: #777777; --w: oklch(1 0 0); --k: oklch(0 0 0); }"), { pairs: [["a", "b", 1], ["c", "b", 1], ["k", "w", 1]], modes: ["light"] });
    expect(r.pairs.map((p) => fmtRatio(p.ratio))).toEqual(["21.00", "4.47", "21.00"]);
  });
  it("a mid-tone amber that reads fine fails as body text on white", () => {
    expect(gateCss(one(":root { --amber: #e0a030; --paper: #ffffff; }"), { pairs: [["amber", "paper", "text"]], modes: ["light"] }).ok).toBe(false);
  });
  it("every ink on every surface: a faint ink that fails on one dark panel is named, and line-ui holds 3:1 on every surface", () => {
    const css = '.dark, [data-mode="dark"] { --muted: #a0a0a0; --faint: #5c5c5c; --line-ui: #7a7a7a; --bg: #101010; --panel: #1e1e1e; --raised: #262626; }';
    const m: GateManifest = { pairs: [], expand: { ink: ["muted", "faint"], surface: ["bg", "panel", "raised"] }, modes: ["dark"], exempt: [{ token: "line-ui", reason: "measured below" }] };
    const r = gateCss(one(css), m);
    expect(r.problems.filter((p) => p.includes("faint on panel"))).toHaveLength(1);
    expect(r.problems.some((p) => p.includes("muted on"))).toBe(false);
    const ui = gateCss(one(css), { pairs: [], expand: { ink: ["line-ui"], surface: ["bg", "panel", "raised"], min: PAIR_GROUPS.ui }, modes: ["dark"], exempt: [{ token: "muted", reason: "x" }, { token: "faint", reason: "x" }] });
    expect(ui.ok).toBe(true);
  });
  it("the hover state of a filled button is a pair too, at the large-text minimum at least", () => {
    const css = ":root { --on-fill: #ffffff; --fill-hover: #8fa2f5; }";
    expect(gateCss(one(css), { pairs: [["on-fill", "fill-hover", "large", "button label on hover"]], modes: ["light"] }).problems[0]).toMatch(/on-fill on fill-hover is 2\.\d\d:1, needs 3:1/);
  });
});

describe("manifest pairs", () => {
  it("named groups, object pairs and the ink x surface expansion with reasoned exceptions", () => {
    expect(PAIR_GROUPS).toEqual({ text: 4.5, large: 3, ui: 3, "on-accent": 4.5 });
    const problems: string[] = [];
    const pairs = expandPairs({ pairs: [{ fg: "a", bg: "x", min: "ui" }], expand: { ink: ["a", "b"], surface: ["x", "y"] }, exceptions: [{ fg: "b", bg: "y", reason: "never shown together" }] }, problems);
    expect(pairs.map((p) => `${p.fg}/${p.bg}/${p.min}`)).toEqual(["a/x/3", "a/y/4.5", "b/x/4.5"]);
    expect(problems).toEqual([]);
    expandPairs({ pairs: [], exceptions: [{ fg: "a", bg: "b", reason: "" }] }, problems);
    expect(problems[0]).toMatch(/has no reason/);
  });
});

describe("chart and focus rules", () => {
  it("a chromatic chart slot in the banned hue band fails; a grey there does not; adjacent slots need distance", () => {
    const css = (v1: string, v2: string) => one(`:root { --ink: #000; --paper: #fff; --viz-1: ${v1}; --viz-2: ${v2}; }`);
    const m: GateManifest = { pairs: [["ink", "paper", "text"]], exempt: [{ token: "viz-1", reason: "chart" }, { token: "viz-2", reason: "chart" }], modes: ["light"] };
    expect(gateCss(css("#d9622b", "#2f6fdb"), m, { vizHueBan: [10, 40] }).problems[0]).toMatch(/--viz-1 hue 19 sits in the banned band 10 to 40/);
    expect(gateCss(css("#8a7f7a", "#2f6fdb"), m, { vizHueBan: [10, 40] }).ok).toBe(true);
    expect(gateCss(css("#2f6fdb", "#3070dc"), m, { minDeltaE: 10 }).problems[0]).toMatch(/--viz-1 and --viz-2 are [0-9.]+ apart/);
    expect(gateCss(css("#2f6fdb", "#d9622b"), m, { minDeltaE: 10 }).ok).toBe(true);
  });
  it("[INV-design-tokens-build-13] the focus ring rule must be unlayered and unconditional", () => {
    const m: GateManifest = { pairs: [["ink", "paper", "text"]], modes: ["light"] };
    const base = ":root { --ink: #000; --paper: #fff; }";
    const run = (extra: string) => gateCss(one(`${base} ${extra}`), m, { focusRing: true });
    expect(run(":focus-visible { --tw-outline-style: solid; }").ok).toBe(true);
    expect(run(":focus-visible { outline-style: solid; }").ok).toBe(true);
    expect(run("@layer base { :focus-visible { --tw-outline-style: solid; } }").problems[0]).toMatch(/^focus ring:/);
    expect(run("@media (hover: hover) { :focus-visible { --tw-outline-style: solid; } }").ok).toBe(false);
    expect(run(":focus-visible { --tw-outline-style: dashed; }").ok).toBe(false);
  });
});

describe("the reference theme and the report", () => {
  it("the contract's reference theme passes its own manifest in both modes", () => {
    const t = plainTheme();
    const r = gateCss(one(emitCss(t)), tokenManifest(t));
    expect(r.problems).toEqual([]);
    expect(r.scopes).toEqual(["light", "dark"]);
    expect(r.pairs.length).toBeGreaterThan(100);
  });
  it("lowering one role below its pair fails exactly that pair in that mode", () => {
    const t = resolveSource(variant(FOUNDRY_PLAIN, { "ink-3": { light: "#9a9a9a" } }));
    const r = buildTokens(t).gate;
    expect(r.ok).toBe(false);
    expect(r.problems.every((p) => p.startsWith("light: ink-3 on "))).toBe(true);
  });
  it("the report lists every measurement per scope with its verdict, then the problems", () => {
    const r = gateCss(one(pairCss(["#7c8085", "#ffffff"], ["#d0d0d0", "#111111"])), textPair);
    const md = formatContrastReport(r, "Report");
    expect(md).toContain("# Report");
    expect(md).toContain("Result: FAIL (2 measurements, 1 problems)");
    expect(md).toContain("| ink-3 | surface-1 | 3.97 | 4.5 | FAIL | secondary text on cards |");
    expect(md).toContain("## Problems");
    expect(gateParsedCss(parseCss(one(pairCss(["#000", "#fff"], ["#fff", "#000"]))), textPair).ok).toBe(true);
  });
});
