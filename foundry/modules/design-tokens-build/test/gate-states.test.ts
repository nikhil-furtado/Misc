// Round 3 of the fail-closed gate: a scope is a set of element states, coverage is per selector, var() knobs of a colour
// are colour declarations, conditions are measured in combination, nested layers rank as a tree, the reader keeps []
// and value {} blocks whole, @import and @property are not dropped, and the work stays bounded on nested selectors
// and var() fan-out.
import { describe, expect, it } from "vitest";
import { parseCss, MAX_RULE_SELECTORS } from "../src/css-parse";
import { scopeTokens } from "../src/cascade";
import { MAX_TOKEN_PROBLEMS, MAX_VARIANTS, fmtRatio } from "../src/gate";
import { buildTokens, gateCss, tokenManifest, type ContrastGateOptions } from "../src/index";
import { plainTheme } from "./helpers/fixture";

const theme = plainTheme();
const tokensCss = buildTokens(theme, { targets: ["css"] }).files["tokens.css"] ?? "";
const manifest = tokenManifest(theme);
const BAD = "#c8c8c8"; // 1.56:1 on the light canvas
const OK = "#5a5a55"; // passes every light ink-3 pair
const L = ':root:not(.dark):not([data-mode="dark"])'; // html in light, however light is set
const gate = (overrides: string, opts: ContrastGateOptions = {}, base = tokensCss) =>
  gateCss(
    [
      { name: "tokens.css", text: base },
      { name: "overrides.css", text: overrides },
    ],
    manifest,
    opts,
  );
const failsOn = (overrides: string, needle: string, opts: ContrastGateOptions = {}): void => {
  const r = gate(overrides, opts);
  expect(r.ok, overrides).toBe(false);
  expect(r.problems.some((p) => p.includes(needle)), `${needle} in\n${r.problems.join("\n")}`).toBe(true);
};

describe("[INV-design-tokens-build-19] every element state of a scope and every selector of a rule is measured or reported", () => {
  it("each selector of a scope is its own element state, so a value that applies in one state is not hidden by another", () => {
    failsOn(`:root { --ink-3: ${BAD}; } .theme-light { --ink-3: ${OK}; }`, "light: ink-3 on ");
    failsOn(`.dark { --ink-3: #3a3a38; } [data-mode="dark"] { --ink-3: #a1a19b; }`, "dark: ink-3 on ");
    failsOn("@media (prefers-color-scheme: dark) { :root:not(.theme-light) { --canvas: #141413; } }", "light @media (prefers-color-scheme: dark): ");
    expect(gate(`.dark, [data-mode="dark"] { --ink-3: #b0b0aa; }`).problems).toEqual([]);
  });
  it("coverage is per selector: the other selectors of a rule that matched a state are still reported", () => {
    failsOn(`html, * { --ink-3: ${BAD}; }`, "overrides.css:1: * sets --ink-3");
    failsOn(`:where(:root), * { --ink-3: ${BAD}; }`, "overrides.css:1: * sets --ink-3");
    failsOn(`.theme-light, body { --ink-3: ${OK}; }`, "overrides.css:1: body sets --ink-3");
  });
  it("an ignore entry excuses only the selector it names; another selector of the rule is still measured", () => {
    failsOn(`@media screen { :root:not(.dark), .print-only { --ink-3: ${BAD}; } }`, "light @media screen: ink-3 on ", { ignore: [{ selector: ".print-only", reason: "print sheet" }] });
  });
  it("a custom property a colour reads through var() (a lightness knob) is a colour declaration", () => {
    const knob = `${L} { --ink-3: hsl(0 0% var(--ink-l, 35%)); }`;
    expect(gate(knob).problems).toEqual([]);
    failsOn(`${knob} @media screen { ${L} { --ink-l: 80%; } }`, "light @media screen: ink-3 on ");
    failsOn(`${knob} :root[data-contrast="soft"] { --ink-l: 80%; }`, ':root[data-contrast="soft"] sets --ink-l');
  });
  it("conditions are measured in combination, and an exclusive group is never measured together", () => {
    const both = `@media screen { ${L} { --signal: #3554d4; } } @supports (color: red) { ${L} { --on-signal: #d8d8d8; } }`;
    expect(gate(`@media screen { ${L} { --signal: #3554d4; } }`).ok).toBe(true);
    expect(gate(`@supports (color: red) { ${L} { --on-signal: #d8d8d8; } }`).ok).toBe(true);
    failsOn(both, "light @media screen @supports (color: red): on-signal on signal is 4.3");
    expect(gate(both, { exclusive: [["@media screen", "supports (color: red)"]] }).problems).toEqual([]);
  });
  it(`past ${MAX_VARIANTS} combinations the gate fails (33 fail, 32 pass); exclusive groups count one per member`, () => {
    const conds = (n: number) => Array.from({ length: n }, (_, i) => `@media (min-width: ${i + 1}px) { ${L} { --ink-3: ${OK}; } }`).join("\n");
    const group = (n: number) => [Array.from({ length: n }, (_, i) => `media (min-width: ${i + 1}px)`)];
    expect(gate(conds(32), { exclusive: group(32) }).problems).toEqual([]);
    failsOn(conds(33), `33 combinations of 33 conditions, more than the ${MAX_VARIANTS} measured`, { exclusive: group(33) });
    expect(gate(conds(5)).problems).toEqual([]); // 31 combinations
    failsOn(conds(6), `63 combinations of 6 conditions, more than the ${MAX_VARIANTS} measured`);
  });
  const masks: Record<string, string> = {
    ":hover": `:root:hover:not(.dark):not([data-mode="dark"])`,
    ":focus-within": `:root:focus-within:not(.dark):not([data-mode="dark"])`,
    ":not(:hover)": `:root:not(:hover):not(.dark):not([data-mode="dark"])`,
    ":has()": `:root:has(.panel):not(.dark):not([data-mode="dark"])`,
    "a combinator": `body > ${L}`,
    "a pseudo-element": `${L}::before`,
  };
  for (const [name, sel] of Object.entries(masks)) {
    it(`a passing value under ${name} never masks the failing base value`, () => {
      failsOn(`${L} { --ink-3: ${BAD}; } ${sel} { --ink-3: ${OK}; }`, "light: ink-3 on ");
    });
  }
});

describe("[INV-design-tokens-build-19] islands of either mode inherit the computed values of every root state", () => {
  const knob = (css: string, needle: string) => failsOn(css, needle);
  it("a forced-light island inside html.dark takes a knob from the dark html", () => {
    knob(`:root, .theme-light, [data-mode="light"] { --ink-3: hsl(0 0% var(--l)); } ${L} { --l: 35%; } :root.dark, :root[data-mode="dark"] { --l: 90%; }`, "light (.theme-light in :root.dark): ink-3 on canvas is 1.1");
  });
  it("a forced-dark island inside html.theme-light or html[data-mode=light] takes a knob from that html", () => {
    const css = (light: string) => `.dark, [data-mode="dark"] { --ink-3: hsl(0 0% var(--l)); } :root { --l: 70%; } ${light} { --l: 20%; } :root.dark, :root[data-mode="dark"] { --l: 70%; }`;
    knob(css(":root.theme-light"), "dark (.dark in :root.theme-light): ink-3 on canvas is 1.4");
    knob(css(':root[data-mode="light"]'), 'dark (.dark in :root[data-mode="light"]): ink-3 on canvas is 1.4');
  });
  it("an island inside an island of the other mode takes a knob from that island", () => {
    knob('.theme-light { --ink-3: hsl(0 0% var(--l, 35%)); } .dark, [data-mode="dark"] { --l: 90%; } :root.dark, :root[data-mode="dark"] { --l: 35%; }', "light (.theme-light in .dark in :root): ink-3 on canvas is 1.");
    knob('.dark { --ink-3: hsl(0 0% var(--l, 70%)); } .theme-light, [data-mode="light"] { --l: 20%; } :root:not(.dark) { --l: 70%; }', "dark (.dark in .theme-light in :root): ink-3 on canvas is 1.4");
    expect(gate('.dark, [data-mode="dark"] { --l: 90%; } .theme-light { --ink-3: hsl(0 0% var(--l, 35%)); } .theme-light { --l: 35%; }').problems).toEqual([]);
    // the inner island sets the knob only under a condition, so outside it the knob still comes from the outer island
    knob('.dark, [data-mode="dark"] { --l: 90%; } .theme-light { --ink-3: hsl(0 0% var(--l, 35%)); } @media print { .theme-light { --l: 35%; } }', "light (.theme-light in .dark in :root): ink-3 on canvas is 1.");
  });
  it("an island inherits the value computed on html, not the raw var() resolved against its own properties", () => {
    knob(":root { --l: var(--base); --base: 20%; } .dark { --base: 70%; --ink-3: hsl(0 0% var(--l)); }", "dark (.dark in :root): ink-3 on canvas is 1.4");
    expect(gate(":root:not(.dark) { --l: var(--base); --base: 70%; } .dark { --base: 20%; --ink-3: hsl(0 0% var(--l, 70%)); }").problems).toEqual([]);
  });
  it("an island value fails only through a knob html sets, plainly or under a condition", () => {
    const island = ".dark { --ink-3: hsl(0 0% var(--l, 70%)); }";
    expect(gate(island).problems).toEqual([]);
    knob(`${island} :root:not(.dark) { --l: 20%; }`, "dark (.dark in :root): ink-3 on canvas is 1.4");
    knob(`${island} @media screen { :root:not(.dark) { --l: 20%; } }`, "dark (.dark in :root) @media screen: ink-3 on canvas is 1.4");
  });
});

describe("[INV-design-tokens-build-19] colours inside skipped at-rules and ignore precision", () => {
  it("a @keyframes frame that sets a gated token fails with file:line, ignore or not", () => {
    const ig = { ignore: [{ selector: "@keyframes", reason: "x" }] };
    failsOn(`@keyframes k {\n to { --ink-3: ${BAD}; } }\n:root { animation: k 1ms forwards; }`, "overrides.css:2: @keyframes sets --ink-3, which replaces the gated token --ink-3", ig);
    failsOn(`@-webkit-keyframes k { 50% { --ink-3: ${BAD}; } }`, "overrides.css:1: @-webkit-keyframes sets --ink-3");
    failsOn(`@keyframes k { to { --glow: ${BAD}; } }`, "overrides.css:1: --glow inside @keyframes is a colour the gate does not measure");
    expect(gate(`@keyframes k { to { --glow: ${BAD}; } }`, ig).problems).toEqual([]);
  });
  it("a @theme colour that shadows a mapped token fails; the bridge's own var() mapping does not", () => {
    failsOn(`@theme inline { --color-ink-3: ${BAD}; }`, "overrides.css:1: @theme sets --color-ink-3, which replaces the gated token --ink-3");
    expect(gate("@theme inline reference { --color-ink-3: var(--ink-3); --font-x: serif; }").problems).toEqual([]);
  });
  it("a @theme value in any Tailwind colour namespace that shadows a gated token fails, even with @theme ignored", () => {
    const ig = { ignore: [{ selector: "@theme", reason: "brand colours" }] };
    failsOn(`@theme {\n  --text-color-ink-3: ${BAD};\n}`, "overrides.css:2: @theme sets --text-color-ink-3, which replaces the gated token --ink-3", ig);
    for (const ns of ["background-color", "border-color", "divide-color", "ring-color", "ring-offset-color", "outline-color", "accent-color", "caret-color", "placeholder-color", "fill", "stroke", "text-decoration-color", "box-shadow-color", "drop-shadow-color", "text-shadow-color"])
      failsOn(`@theme inline { --${ns}-canvas: #000; }`, `@theme sets --${ns}-canvas, which replaces the gated token --canvas`, ig);
    expect(gate("@theme { --text-color-ink-3: var(--ink-3); --text-color-brand: #123456; --fill-x: red; }", ig).problems).toEqual([]);
  });
  it("@plugin and @config load code the gate cannot follow: reported with file:line, ignorable with a reason", () => {
    failsOn('@plugin "./p.js";', 'overrides.css:1: @plugin "./p.js" loads code the gate cannot follow');
    failsOn('@config "./tw.config.js";', 'overrides.css:1: @config "./tw.config.js" loads code');
    failsOn('@plugin "x" {\n  opt: 1;\n}', 'overrides.css:1: @plugin "x" loads code');
    expect(gate('@plugin "./p.js";', { ignore: [{ selector: "@plugin", reason: "typography only, sets no colour" }] }).problems).toEqual([]);
    expect(gate('@plugin "./p.js";', { ignore: [{ selector: "@import", reason: "x" }] }).ok).toBe(false);
  });
  it("an ignore entry names one selector; the other selectors of the rule are still reported", () => {
    failsOn(`.print-only, .card { --ink-3: ${BAD}; }`, "overrides.css:1: .card sets --ink-3", { ignore: [{ selector: ".print-only", reason: "print sheet" }] });
  });
  it("a translucent background is measured again where the canvas under it differs", () => {
    const css = ":root { --ink: #666666; --wash: rgb(255 255 255 / 0.5); --canvas: #ffffff; } :root.alt { --canvas: #000000; }";
    const r = gateCss([{ name: "a.css", text: css }], { pairs: [["ink", "wash", "text"]], exempt: [{ token: "canvas", reason: "page" }], modes: ["light"] }, { scopes: { light: [":root", ":root.alt"] } });
    expect(r.problems).toEqual(["light (:root.alt): ink on wash is 1.6:1, needs 4.5:1 (ink on wash)".replace("1.6", fmtRatio(r.pairs[1]?.ratio ?? 0))]);
  });
});

describe("[INV-design-tokens-build-8] nested layers, [] and {} blocks, @import and @property", () => {
  const value = (text: string, state = ":root") => scopeTokens(parseCss([{ name: "a.css", text }]), state).get("x")?.value;
  it("sublayers rank inside their parent, a parent's own styles beat its sublayers, reversed for !important", () => {
    expect(value("@layer theme, app; @layer app { :root { --x: #111; } } @layer theme { @layer fix { :root { --x: #222; } } }")).toBe("#111");
    expect(value("@layer a { @layer b { :root { --x: #111; } } :root { --x: #222; } }")).toBe("#222");
    expect(value("@layer a { @layer b { :root { --x: #111 !important; } } :root { --x: #222 !important; } }")).toBe("#111");
    expect(value("@layer a.b { :root { --x: #111; } } @layer c { :root { --x: #222; } } @layer a { :root { --x: #333; } }")).toBe("#222");
    const layered = `@layer theme, app;\n@layer theme {\n${tokensCss}\n}`;
    const r = gate(`@layer app { ${L} { --ink-3: ${BAD}; } } @layer theme { @layer fix { ${L} { --ink-3: ${OK}; } } }`, {}, layered);
    expect(r.problems.some((p) => p.startsWith("light: ink-3 on "))).toBe(true);
  });
  it("';' and braces inside a [] block or a custom property's {} block never end the declaration", () => {
    const decls = (text: string) => parseCss([{ name: "a.css", text }]).rules.flatMap((r) => r.decls.map((d) => `${d.prop}:${d.value}`));
    expect(decls(`:root { --ink-3: ${BAD}; --zz: [; --ink-3: ${OK}; ]; }`)).toEqual([`--ink-3:${BAD}`, `--zz:[; --ink-3: ${OK}; ]`]);
    expect(decls(":root { --zz: { a; b: c }; --a: #111; }")).toEqual(["--zz:{ a; b: c }", "--a:#111"]);
    failsOn(`${L} { --ink-3: ${BAD}; --zz: [; --ink-3: ${OK}; ]; }`, "light: ink-3 on ");
  });
  it("@import is reported (the gate cannot follow it) unless ignored with a reason", () => {
    failsOn('\n@import url("more.css");', 'overrides.css:2: @import url("more.css") loads a stylesheet the gate cannot follow');
    expect(gate('@import url("more.css");', { ignore: [{ selector: "@import", reason: "more.css is passed to its own gate" }] }).problems).toEqual([]);
  });
  it("@property: a colour token that does not inherit fails, and an initial value is a declaration", () => {
    failsOn(`@property --ink-3 { syntax: "<color>"; inherits: false; initial-value: ${BAD}; }`, "@property --ink-3 does not inherit");
    expect(gate(`@property --ink-3 { syntax: "<color>"; inherits: true; initial-value: ${BAD}; }`).problems).toEqual([]);
    failsOn(`@property --halo { syntax: "<color>"; inherits: true; initial-value: ${BAD}; }`, "colour token --halo is in no pair");
  });
});

/** Run `run(size)` for each size, smallest first; each must finish inside the budget or refuse with a RangeError. */
function ladder(sizes: readonly number[], run: (n: number) => void, budgetMs: number): void {
  for (const n of sizes) {
    const t0 = performance.now();
    try {
      run(n);
    } catch (e) {
      expect(e).toBeInstanceOf(RangeError);
    }
    expect(performance.now() - t0, `size ${n}`).toBeLessThan(budgetMs);
  }
}

describe("[INV-design-tokens-build-20] nested selectors and var() fan-out stay bounded (performance guard)", () => {
  const m = { pairs: [["ink", "paper", "text"]] as const, modes: ["light"] };
  it("a long parent selector times many nested children is refused, not copied N times", () => {
    const parent = Array.from({ length: 1_900 }, (_, i) => `.p${i}`).join(""); // one 11 KB compound selector
    ladder([500, 1_000, 2_000, 4_000], (n) => gateCss([{ name: "a.css", text: `:root { --ink: #000; --paper: #fff; } ${parent} { ${Array.from({ length: n }, (_, i) => `.c${i}{--k:1}`).join("")} }` }], m), 1500);
    expect(() => parseCss([{ name: "a.css", text: `${parent} { ${".c{--k:1}".repeat(1_000)} }` }])).toThrow(RangeError);
  });
  it("var() fan-out across many tokens is resolved once per cascade", () => {
    const fan = (n: number) => `:root { --ink: #000; --paper: #fff; --a: ${"x".repeat(250)}; --big: ${"var(--a) ".repeat(250)}; ${Array.from({ length: n }, (_, i) => `--t${i}: var(--big);`).join(" ")} }`;
    ladder([250, 500, 1_000, 2_000], (n) => void gateCss([{ name: "a.css", text: fan(n) }], m), 1500);
  });
  it("many names that each expand to a large value hit the per-cascade expansion budget: unmeasurable, never silently passed", () => {
    const many = (n: number, k = 250) => `:root { --ink: #000; --paper: #fff; --a: ${"x".repeat(250)}; ${Array.from({ length: n }, (_, i) => `--t${i}: ${"var(--a) ".repeat(k)};`).join(" ")} }`;
    const results: string[] = [];
    ladder([200, 400, 800, 1_500], (n) => void results.push(gateCss([{ name: "a.css", text: many(n) }], m).problems.join("\n")), 1500);
    for (const r of results) expect(r).toMatch(/^light: colour token --t0 \(a\.css:1\) cannot be measured/);
    const p = gateCss([{ name: "a.css", text: many(200, 40) }], m).problems.join("\n"); // each value fits; their sum does not
    expect(p).not.toContain("--t0 ");
    expect(p).toContain("light: colour token --t199 (a.css:1) cannot be measured");
  });
  it(`a rule may hold ${MAX_RULE_SELECTORS} selectors; one more is a RangeError`, () => {
    const rule = (n: number) => `${Array.from({ length: n }, (_, i) => `.s${i}`).join(", ")} { --a: #fff; }`;
    expect(parseCss([{ name: "a.css", text: rule(MAX_RULE_SELECTORS) }]).rules[0]?.selectors).toHaveLength(MAX_RULE_SELECTORS);
    expect(() => parseCss([{ name: "a.css", text: rule(MAX_RULE_SELECTORS + 1) }])).toThrow(RangeError);
  });
});

describe("[INV-design-tokens-build-1] unnamed colour tokens: --alpha() is a colour, and the problem list stays bounded", () => {
  const every = ':root, .theme-light, [data-mode="light"], .dark, [data-mode="dark"]';
  it("a token written with Tailwind's --alpha() over a colour token is reported, a knob that reads a number is not", () => {
    failsOn(`${every} { --soft: --alpha(var(--ink-1) / 20%); }`, "colour token --soft (overrides.css:1) cannot be measured");
    expect(gate(`${every} { --pad-l: var(--pad); --pad: 20%; }`).problems).toEqual([]);
  });
  it("one undeclared token under many conditions is one problem naming its states; past the cap the rest are counted", () => {
    const conds = ["(min-width: 1px)", "(min-width: 2px)", "(min-width: 3px)", "(hover: hover)", "print"].map((c) => `@media ${c} { ${every} { --glow: #ff0000; } }`).join("\n");
    const one = gate(`${every} { --glow: #ff0000; }\n${conds}`).problems.filter((p) => p.includes("--glow"));
    expect(one).toHaveLength(6); // once per declaration (file:line), not once per state and variant
    expect(one[0]).toMatch(/^light: colour token --glow is in no pair and has no exemption \(overrides\.css:1\);.* \(also in dark\)$/);
    expect(one.find((p) => p.includes("(overrides.css:6)"))).toMatch(/^light @media print: .* \(also in .* and \d{3,} more states\)$/);
    const many = gate(`${every} { ${Array.from({ length: MAX_TOKEN_PROBLEMS + 50 }, (_, i) => `--u${i}: #ff0000;`).join(" ")} }`).problems;
    expect(many.filter((p) => p.includes(" is in no pair "))).toHaveLength(MAX_TOKEN_PROBLEMS);
    expect(many).toContain(`50 more colour token problems are not listed (the first ${MAX_TOKEN_PROBLEMS} are)`);
  });
});
