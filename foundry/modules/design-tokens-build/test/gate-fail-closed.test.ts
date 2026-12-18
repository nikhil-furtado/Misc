// The gate fails closed: every way of writing an override that a browser applies is measured or reported, the reader
// agrees with CSS Syntax where it matters (end of input, escapes, CDO), a gate that measures nothing fails, and the
// reader, selector matcher and var() resolver stay linear (ascending-size ladders, so a regression fails fast).
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { parseCss, MAX_CSS_DEPTH } from "../src/css-parse";
import { resolveVars, scopeTokens, type ScopedValue } from "../src/cascade";
import { canonicalSelector, specificity } from "../src/selector";
import { buildTokens, gateCss, tokenManifest, type ContrastGateOptions, type GateManifest } from "../src/index";
import { plainTheme } from "./helpers/fixture";

const theme = plainTheme();
const tokensCss = buildTokens(theme, { targets: ["css"] }).files["tokens.css"] ?? "";
const manifest = tokenManifest(theme);
const BAD = "#c8c8c8"; // 1.56:1 on the light canvas
const DARK_BAD = "#3a3a38"; // about 1.6:1 on the dark canvas
const gate = (overrides: string, opts: ContrastGateOptions = {}, m: GateManifest = manifest) =>
  gateCss(
    [
      { name: "tokens.css", text: tokensCss },
      { name: "overrides.css", text: overrides },
    ],
    m,
    opts,
  );

describe("[INV-design-tokens-build-19] every override a browser applies is measured or reported", () => {
  it("the reference tokens.css with an empty overrides.css passes", () => {
    expect(gate("").problems).toEqual([]);
  });
  const attacks: Record<string, string> = {
    "html with !important": `html { --ink-3: ${BAD} !important; }`,
    body: `body { --ink-3: ${BAD}; }`,
    universal: `* { --ink-3: ${BAD}; }`,
    ":root:root": `:root:root { --ink-3: ${BAD}; }`,
    ":is(:root)": `:is(:root) { --ink-3: ${BAD}; }`,
    ":where(:root) !important": `:where(:root) { --ink-3: ${BAD} !important; }`,
    ":ROOT": `:ROOT { --ink-3: ${BAD}; }`,
    "escaped .dark": `.\\64 ark { --ink-3: ${DARK_BAD}; }`,
    ":root.dark": `:root.dark { --ink-3: ${DARK_BAD}; }`,
    "html.dark": `html.dark { --ink-3: ${DARK_BAD}; }`,
    "HTML[DATA-MODE=dark i]": `HTML[DATA-MODE=DARK i] { --ink-3: ${DARK_BAD}; }`,
    "nested &.dark": `:root { &.dark { --ink-3: ${DARK_BAD}; } }`,
    "@media screen": `@media screen { :root { --ink-3: ${BAD}; } }`,
    "@media all": `@media all { .dark { --ink-3: ${DARK_BAD}; } }`,
    "@supports (hex then oklch)": `@supports (color: oklch(0 0 0)) { :root { --ink-3: ${BAD}; } }`,
    "@scope (:root) :scope": `@scope (:root) { :scope { --ink-3: ${BAD}; } }`,
    "@scope bare !important": `@scope (:root) { --ink-3: ${BAD} !important; }`,
    "nested @media with bare declarations": `:root { @media (min-width: 0) { --ink-3: ${BAD}; } }`,
    "nested @supports": `:root { @supports (display: grid) { --ink-3: ${BAD}; } }`,
    "nested @layer !important": `:root { @layer x { --ink-3: ${BAD} !important; } }`,
    "a component selector": `.card { --ink-3: ${BAD}; }`,
    "a descendant": `:root .panel { --ink-3: ${BAD}; }`,
    ":not() alone": `:not(.x) { --ink-3: ${BAD}; }`,
    "block left open at the end": `:root { --ink-3: ${BAD};`,
    "declaration left open at the end": `:root { --ink-3: ${BAD}`,
    "escaped semicolon": `.theme-light { --ink-3: ${BAD}; --zz: a\\; --ink-3: #5a5a55; }`,
    "CDO and CDC": `<!-- :root { --ink-3: ${BAD}; } -->`,
  };
  for (const [name, css] of Object.entries(attacks)) {
    it(`fails: ${name}`, () => {
      const r = gate(css);
      expect(r.ok, r.problems.join("\n")).toBe(false);
      expect(r.problems.some((p) => p.includes("ink-3"))).toBe(true);
    });
  }
  it("a selector no scope describes is reported with file:line and the selector", () => {
    expect(gate(`\n\nbody { --ink-3: ${BAD}; }`).problems).toContain(
      "overrides.css:3: body sets --ink-3, but no measured scope matches that selector; list the selector in a scope, or in ignore with a reason",
    );
  });
  it("the same overrides with a safe value pass where they are placed and measured", () => {
    for (const css of [":root.theme-light { --ink-3: #4a4a46; }", "html.dark { --ink-3: #b0b0aa; }", ".\\64 ark { --ink-3: #b0b0aa; }", "@media (prefers-contrast: more) { :root:not(.dark):not([data-mode=dark]) { --ink-3: #3a3a36; } }", "@scope (:root) { --ink-3: #c8c8c8; }"]) {
      expect(gate(css).problems, css).toEqual([]);
    }
  });
  it("a placed override that loses the cascade is measured as losing, as in a browser", () => {
    expect(gate(`html { --ink-3: ${BAD}; }`).ok).toBe(true); // html (0,0,1) loses to tokens.css :root (0,1,0)
    expect(gate(`:where(:root) { --ink-3: ${BAD}; }`).ok).toBe(true);
    expect(gate(`html { --ink-3: ${BAD} !important; }`).ok).toBe(false);
  });
  it("an ignore entry needs a reason, and covers only the selector or condition it names", () => {
    expect(gate(`body { --ink-3: ${BAD}; }`, { ignore: [{ selector: "BODY", reason: "the print shell, measured by its own gate" }] }).ok).toBe(true);
    expect(gate(`body { --ink-3: ${BAD}; }`, { ignore: [{ selector: "body", reason: " " }] }).problems).toContain("ignore: body has no reason");
    expect(gate(`@media print { :root { --ink-3: ${BAD}; } }`, { ignore: [{ condition: "@media print", reason: "paper is gated by the PDF build" }] }).ok).toBe(true);
    expect(gate(`@media screen { :root { --ink-3: ${BAD}; } }`, { ignore: [{ condition: "media print", reason: "paper" }] }).ok).toBe(false);
  });
  it("a passing conditional value never hides a failing base value; each condition is its own variant", () => {
    const r = gate(`:root { --ink-3: ${BAD}; } @media (prefers-contrast: more) { :root { --ink-3: #000000; } }`);
    expect(r.problems.some((p) => p.startsWith("light: ink-3 on "))).toBe(true);
    expect(r.scopes).toContain("light @media (prefers-contrast: more)");
    const v = gate(`@media (min-width: 40rem) { :root { --ink-3: ${BAD}; } }`);
    expect(v.problems.some((p) => p.startsWith("light @media (min-width: 40rem): ink-3 on "))).toBe(true);
    expect(v.problems.some((p) => p.startsWith("light: "))).toBe(false);
  });
  it("conditions: false measures no variant and reports each conditional colour instead", () => {
    const r = gate(`@media screen { :root { --ink-3: ${BAD}; } }`, { conditions: false });
    expect(r.problems).toEqual(["overrides.css:1: :root under @media screen sets --ink-3, but conditional rules are not measured (conditions: false); list the selector in a scope, or in ignore with a reason"]);
  });
  it("selectors are canonical before matching: case, escapes, attribute quotes and flags", () => {
    expect(canonicalSelector(":ROOT")).toBe(":root");
    expect(canonicalSelector(".\\64 ark")).toBe(".dark");
    expect(canonicalSelector("HTML[DATA-MODE=dark s]")).toBe('html[data-mode="dark"]');
    expect(canonicalSelector("[data-mode='Dark' I]")).toBe('[data-mode="dark" i]');
    expect(canonicalSelector(":IS( :root , .a )")).toBe(":is(:root, .a)");
    expect(canonicalSelector(".a\\.b")).toBe(".a\\2e b");
    expect(specificity(":is(#a, .b) :where(#c) html::before")).toEqual([1, 0, 2]);
    expect(scopeTokens(parseCss([{ name: "a.css", text: `:root:not(.dark) { --x: #111; } .dark { --x: #222; }` }]), ":root.dark").get("x")?.value).toBe("#222");
  });
});

describe("[INV-design-tokens-build-9] unreadable colours and a gate that measures nothing fail closed", () => {
  for (const value of ["color-mix(in srgb, var(--ink-3) 30%, white)", "lab(80 0 0)", "lch(80 0 80)", "hwb(0 0% 80%)", "color(srgb 1 1 1)", "light-dark(#fff, #000)", "rgb(from var(--ink-3) r g b / 50%)", "tomato", "#zzzzzz"]) {
    it(`a new colour token the reader cannot measure fails: ${value}`, () => {
      const r = gate(`:root { --ink-5: ${value}; }`);
      expect(r.problems.some((p) => p.includes("--ink-5"))).toBe(true);
    });
  }
  it("--tw-* is skipped only for Tailwind's own internal names", () => {
    expect(gate(`:root { --tw-muted: ${BAD}; }`).ok).toBe(false);
    expect(gate(`:root { --tw-ring-color: #3b82f6; --tw-shadow-color: rgb(0 0 0 / 10%); }`).ok).toBe(true);
    expect(gate(`.ring { --tw-ring-color: ${BAD}; }`).ok).toBe(true);
  });
  it("a pure alias of a gated token is not a new token; a mix of one is; an island inherits the alias's computed value", () => {
    expect(gate(':root, .theme-light, [data-mode="light"], .dark, [data-mode="dark"] { --muted-text: var(--ink-3); }').problems).toEqual([]);
    const frozen = gate(":root { --muted-text: var(--ink-3); }").problems;
    expect(frozen).toHaveLength(1); // one problem per declaration, naming the states it appears in
    expect(frozen[0]).toMatch(/^light \(\.theme-light in :root\.dark\): --muted-text \(overrides\.css:1\) reads --ink-3 as computed on the parent element.* \(also in .* and \d+ more states\)$/);
    expect(gate(":root { --muted-text: color-mix(in oklch, var(--ink-3), transparent 20%); }").ok).toBe(false);
  });
  it("empty modes, an unknown mode, no scopes or no pair all fail", () => {
    expect(gate("", {}, { ...manifest, modes: [] }).problems).toContain("manifest: modes is empty, so no scope would be measured");
    expect(gate("", {}, { ...manifest, modes: ["sepia"] }).problems.join("\n")).toMatch(/mode "sepia" has no scope/);
    expect(gate("", {}, { ...manifest, modes: ["Light"] }).ok).toBe(false);
    expect(gate("", { scopes: {} }).problems.join("\n")).toMatch(/no scope is measured/);
    expect(gate("", {}, { pairs: [], exempt: manifest.exempt, modes: ["light"] }).problems.join("\n")).toMatch(/no pair was measured/);
    expect(gate("", { scopes: { light: ":root" } }, { ...manifest }).problems.join("\n")).toMatch(/mode "dark" has no scope/);
  });
});

describe("[INV-design-tokens-build-8] the reader agrees with browsers at the edges", () => {
  const require = createRequire(import.meta.url);
  const postcss = require("postcss") as { parse: (css: string) => { walkRules: (fn: (r: { selector: string; nodes: { type: string; prop?: string; value?: string }[] }) => void) => void } };
  const ours = (text: string) => parseCss([{ name: "a.css", text }]).rules.map((r) => [r.selectors.join(", "), r.decls.map((d) => `${d.prop}:${d.value}`)]);
  it("an escaped semicolon stays in the value, as postcss reads it", () => {
    const text = ".theme-light { --ink-3: #c8c8c8; --zz: a\\; --ink-3: #5a5a55; }";
    const theirs: unknown[] = [];
    postcss.parse(text).walkRules((r) => theirs.push([r.selector, r.nodes.filter((n) => n.type === "decl").map((n) => `${n.prop ?? ""}:${n.value ?? ""}`)]));
    expect(ours(text)).toEqual(theirs);
  });
  it("blocks open at the end of input are closed there and CDO/CDC are dropped (postcss refuses both; CSS Syntax reads them)", () => {
    for (const text of [":root { --a: #111;", ":root { --a: #111", "<!-- :root { --a: #111; } -->"]) {
      expect(() => postcss.parse(text)).toThrow();
      expect(ours(text), text).toEqual([[":root", ["--a:#111"]]]);
    }
    expect(ours("@media (x) { :root { .a { --a: #111")).toEqual([[":root", []], [":root .a", ["--a:#111"]]]);
  });
  it("an unterminated comment runs to the end and hides nothing before it", () => {
    expect(ours(":root { --a: #111; } /* :root { --a: #222; }")).toEqual([[":root", ["--a:#111"]]]);
    const css = parseCss([{ name: "a.css", text: ":root {\n--a: #111; /* open\n--a: #222; }" }]);
    expect(css.rules[0]?.decls).toEqual([{ prop: "--a", value: "#111", important: false, line: 2 }]);
  });
  it("bare declarations in nested group rules belong to the parent under that condition or layer", () => {
    const css = parseCss([{ name: "a.css", text: ":root { --a: #111; @media (min-width: 0) { --a: #222; } @layer l { --b: #333; } }" }]);
    expect(css.rules.map((r) => [r.selectors, r.conditions, r.layer, r.decls.map((d) => d.value)])).toEqual([
      [[":root"], [], null, ["#111"]],
      [[":root"], ["media (min-width: 0)"], null, ["#222"]],
      [[":root"], [], "l", ["#333"]],
    ]);
  });
});

/** Run `run(size)` for each size, smallest first; each must finish inside the budget (a quadratic reader would not). */
function ladder(sizes: readonly number[], run: (n: number) => void, budgetMs: number): void {
  for (const n of sizes) {
    const t0 = performance.now();
    run(n);
    expect(performance.now() - t0, `size ${n}`).toBeLessThan(budgetMs);
  }
}
const tryParse = (text: string): void => {
  try {
    parseCss([{ name: "p.css", text }]);
  } catch (e) {
    expect(e).toBeInstanceOf(RangeError);
  }
};

describe("[INV-design-tokens-build-20] the reader and resolver are linear and bounded (performance guard)", () => {
  it("blank lines inside a rule and whitespace in a selector prelude", () => {
    ladder([25_000, 50_000, 100_000, 200_000, 400_000], (n) => gateCss([{ name: "a.css", text: `:root {${"\n".repeat(n)}--ink: #000; --paper: #fff; }` }], { pairs: [["ink", "paper", "text"]], modes: ["light"] }), 1500);
    ladder([25_000, 50_000, 100_000, 200_000, 400_000], (n) => gateCss([{ name: "a.css", text: `:root${" ".repeat(n)}{ --ink: #000; --paper: #fff; }` }], { pairs: [["ink", "paper", "text"]], modes: ["light"] }), 1500);
  });
  it("nested selector lists and deep nesting are refused or read without blowing up", () => {
    ladder([8, 12, 16, 20, 24, 30], (n) => tryParse(`${"a,b{".repeat(n)}--x: #fff;${"}".repeat(n)}`), 1500);
    ladder([100, 1_000, 16_000, 160_000], (n) => tryParse("a{".repeat(n)), 1500);
    expect(() => parseCss([{ name: "d.css", text: "a{".repeat(MAX_CSS_DEPTH + 1) }])).toThrow(RangeError);
  });
  it("many layer names, deep :is() nesting and long selector lists", () => {
    ladder([4_000, 16_000, 64_000], (n) => tryParse(`@layer ${Array.from({ length: n }, (_, i) => `l${i}`).join(", ")}; @layer l${n - 1} { :root { --a: #fff; } }`), 1500);
    ladder([1_000, 5_000, 20_000], (n) => void canonicalSelector(`${":is(".repeat(n)}:root${")".repeat(n)}`), 1500);
    ladder([100, 900], (n) => tryParse(`${Array.from({ length: n }, (_, i) => `.s${i}`).join(", ")} { --a: #fff; }`), 1500);
  });
  it("var() with a pathological fallback or a fan-out chain resolves or gives up quickly", () => {
    const at = (value: string): ScopedValue => ({ value, file: "a.css", line: 1 });
    ladder([10_000, 40_000, 160_000, 640_000], (n) => expect(resolveVars(new Map([["a", at(`var(--b,${"(".repeat(n)}`)]]), "a").value).toBeNull(), 1500);
    const fan = new Map<string, ScopedValue>(Array.from({ length: 9 }, (_, i) => [`v${i}`, at(Array.from({ length: 64 }, () => `var(--v${i + 1})`).join(" "))]));
    fan.set("v9", at("#fff"));
    ladder([1], () => expect(resolveVars(fan, "v0").problem).toMatch(/too many|deeper/), 1500);
  });
});
