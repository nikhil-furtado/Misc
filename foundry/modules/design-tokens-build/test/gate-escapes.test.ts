// Round 5 of the fail-closed gate: CSS escapes in declaration names and at-keywords are decoded as a browser decodes
// them, a gated token set in any skipped at-rule always fails, Tailwind's theme colour reads are colours, @property
// syntax is checked, shadcn triplets must match their role closely and opaquely, islands nest in islands of their own
// mode, and the token-problem ladder stays bounded in time.
import { describe, expect, it } from "vitest";
import { parseCss } from "../src/css-parse";
import { MAX_TOKEN_PROBLEMS } from "../src/gate";
import { buildTokens, gateCss, tokenManifest, type ContrastGateOptions } from "../src/index";
import { plainTheme } from "./helpers/fixture";

const theme = plainTheme();
const tokensCss = buildTokens(theme, { targets: ["css"] }).files["tokens.css"] ?? "";
const manifest = tokenManifest(theme);
const BAD = "#c8c8c8"; // 1.56:1 on the light canvas
const DARK = ':root.dark, :root[data-mode="dark"], .dark, [data-mode="dark"]';
const NINE = `:root, :root.theme-light, :root[data-mode="light"], .theme-light, [data-mode="light"], ${DARK}`;
const gate = (overrides: string, opts: ContrastGateOptions = {}) =>
  gateCss(
    [
      { name: "tokens.css", text: tokensCss },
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
const ig = (...at: string[]) => ({ ignore: at.map((selector) => ({ selector, reason: "the app's own colours" })) });

describe("[INV-design-tokens-build-19] escapes in property names and at-keywords are decoded as a browser decodes them", () => {
  it("the reader decodes -\\-x, --x\\-y, \\2d -x, escaped at-keywords and @property names", () => {
    const css = parseCss([{ name: "a.css", text: '@\\import "x.css";\n@\\6d edia (x) { :root { -\\-a: red; --b\\-c: red; \\2d -d: red; --e\\:f: red; -\\-zz: { a; b } } }\n@property -\\-g { syntax: "*"; inherits: true; }\n@theme { --text-color-ink\\-3: red; }' }]);
    expect(css.imports.map((i) => i.text)).toEqual(['@import "x.css"']);
    expect(css.rules[0]?.conditions).toEqual(["media (x)"]);
    expect(css.rules[0]?.decls.map((d) => `${d.prop}=${d.value}`)).toEqual(["--a=red", "--b-c=red", "--d=red", "--e:f=red", "--zz={ a; b }"]);
    expect(css.properties.map((p) => p.name)).toEqual(["g"]);
    expect(css.skipped.map((d) => `${d.at} ${d.prop}`)).toEqual(["theme --text-color-ink-3"]);
  });
  it("an escaped name that sets a gated token in an override is measured", () => {
    failsOn(`${DARK} { -\\-ink-3: #3a3a3a; }`, "dark: ink-3 on ");
    failsOn(`${NINE} { --ink\\-3: var(--surface-3); }`, "ink-3 on ");
    failsOn(`${NINE} { --ink\\2d 3: var(--canvas); }`, "ink-3 on ");
    failsOn(`${NINE} { \\2d -ink-3: var(--canvas); }`, "ink-3 on ");
  });
  it("an escaped @import, @keyframes or @theme name is not a way past the gate", () => {
    failsOn('@\\import "evil.css";', 'overrides.css:1: @import "evil.css" loads a stylesheet');
    failsOn(`@keyframes k { to { --ink\\-3: ${BAD} } }`, "@keyframes sets --ink-3, which replaces the gated token --ink-3", ig("@keyframes"));
    failsOn(`@theme { --text-color-ink\\-3: ${BAD} }`, "@theme sets --text-color-ink-3, which replaces the gated token --ink-3", ig("@theme"));
    failsOn(`@\\74 heme { --color-ink-3: ${BAD} }`, "@theme sets --color-ink-3", ig("@theme"));
  });
  it("an escape inside a value is never decoded, so a token that holds one is reported, not skipped", () => {
    failsOn(`${NINE} { --soft: var(--ink\\2d 1); }`, "colour token --soft (overrides.css:1) cannot be measured");
    failsOn(`${NINE} { --soft: rg\\62(200 0 0); }`, "colour token --soft (overrides.css:1) cannot be measured");
    failsOn(`${NINE} { --ink-3: var(--ink\\2d 1); }`, "ink-3 on ");
    expect(gate(`${NINE} { --quote: "\\201C"; }`).problems).toEqual([]);
  });
});

describe("[INV-design-tokens-build-19] the reader tokenises as CSS Syntax does, so no later rule is hidden from the gate", () => {
  const low = `${DARK.replace(/"/g, "")} { --ink-3: #3a3a3a; }`; // 1.64:1 in dark
  it("an unquoted url() is one token: a comment marker or a quote inside it opens nothing, and a bad url() drops its declaration", () => {
    failsOn(`.x { --a: url(/*); }\n${low}\n.z { --b: 1 } /**/`, "dark: ink-3 on ");
    failsOn(`.hero { background-image: url(/*); }\n${low}\n/* end */`, "dark: ink-3 on ");
    failsOn(`.x { --a: url(a'b); }\n${low} /*'); } */`, "dark: ink-3 on ");
    const css = parseCss([{ name: "a.css", text: '.x { --a: url(/*); --b: URL( a"b ); --c: url( x y ); --d: url("q;"); --e: uRl(a\\)b); --f: f(url(/*)); --g: myurl(1) }' }]);
    expect(css.rules[0]?.decls.map((d) => `${d.prop}=${d.value}`)).toEqual(["--a=url(/*)", '--d=url("q;")', "--e=uRl(a\\)b)", "--f=f(url(/*))", "--g=myurl(1)"]);
  });
  it("a custom-property-like selector at the top level or in a group rule is a rule, not a declaration with a {} value", () => {
    failsOn(`--x:hover { }\n${low}`, "dark: ink-3 on ");
    failsOn(`@layer a { --x:hover { } }\n${low}`, "dark: ink-3 on ");
    failsOn(`@media (min-width: 1px) { --x:hover { } }\n${low}`, "dark: ink-3 on ");
    expect(parseCss([{ name: "a.css", text: "--x:hover { --a: red } .y { --b: { c } }" }]).rules.map((r) => `${r.selectors.join()} ${r.decls.map((d) => `${d.prop}=${d.value}`).join()}`)).toEqual(["--x:hover --a=red", ".y --b={ c }"]);
  });
  it("only CSS whitespace is whitespace: U+00A0, U+FEFF, U+2028 and U+3000 keep a name or selector apart, and U+000B makes a declaration invalid", () => {
    for (const ch of ["\u00a0", "\ufeff", "\u000b", "\u2028", "\u3000"]) failsOn(`${low}\n${DARK} { --ink-3${ch}: #a1a19b; }`, "dark: ink-3 on ");
    failsOn(`${low}\n${DARK} { \u00a0--ink-3: #a1a19b; }`, "dark: ink-3 on ");
    failsOn(`${low}\n:root.dark\u00a0, :root[data-mode=dark\u00a0], .dark\u00a0, [data-mode=dark\u00a0] { --ink-3: #a1a19b }`, "dark: ink-3 on ");
    failsOn(`${low}\n:root.dark,\u00a0:root[data-mode=dark], .dark, [data-mode=dark] { --ink-3: #a1a19b }`, 'dark (:root[data-mode="dark"]): ink-3 on ');
    expect(parseCss([{ name: "a.css", text: ".a { --x\u00a0: red; --y\u000b: red; --z \t: red\f; \u00a0--w: red }" }]).rules[0]?.decls.map((d) => `${d.prop}=${d.value}`)).toEqual(["--x\u00a0=red", "--z=red", "\u00a0--w=red"]);
    failsOn(`${NINE} { --soft: #a1a19b\u00a0; }`, "colour token --soft (overrides.css:1) cannot be measured");
  });
});

describe("[INV-design-tokens-build-19] a gated token in any skipped at-rule fails, and only var(--<token>) maps a namespace name", () => {
  it("a @theme namespace name that maps a gated token to anything but exactly var(--<token>) fails, ignored or not", () => {
    failsOn("@theme {\n  --text-color-ink-3: var(--ink-1);\n}", "overrides.css:2: @theme sets --text-color-ink-3, which replaces the gated token --ink-3", ig("@theme"));
    failsOn("@theme inline { --color-ink-3: var(--ink-3, #ffffff); }", "@theme sets --color-ink-3", ig("@theme"));
    failsOn(`@theme { --ink-3: ${BAD}; }`, "@theme sets --ink-3, which replaces the gated token --ink-3", ig("@theme"));
  });
  it("@utility, @variant and other skipped at-rules that set a gated token fail even with the at-rule ignored", () => {
    failsOn(`@utility muted { --ink-3: ${BAD}; }`, "overrides.css:1: @utility sets --ink-3, which replaces the gated token --ink-3", ig("@utility"));
    failsOn(`@custom-variant hc { &:where(.hc) { --ink-3: ${BAD}; } }`, "@custom-variant sets --ink-3", ig("@custom-variant"));
    failsOn(`@theme { @keyframes k { to { --ink-3: ${BAD}; } } }`, "@theme sets --ink-3", ig("@theme"));
    expect(gate(`@utility glow { --halo: ${BAD}; }`, ig("@utility")).problems).toEqual([]);
  });
});

describe("[INV-design-tokens-build-1] Tailwind theme colour reads are colours, and @property must accept a colour", () => {
  it("a token written with --theme() or theme() over a colour namespace is reported as unmeasurable", () => {
    for (const v of ["--theme(--color-ink-1 / 20%)", "--theme(--text-color-ink-1)", "theme(colors.ink-1 / 20%)", "theme(--color-ink-1)"])
      failsOn(`${NINE} { --soft: ${v}; }`, "colour token --soft (overrides.css:1) cannot be measured");
    expect(gate(`${NINE} { --gap: --theme(--spacing-4); --w: theme(spacing.4); }`).problems).toEqual([]);
  });
  it("@property of a colour token with a syntax other than <color> or * fails with file:line", () => {
    failsOn('\n@property --signal { syntax: "<length>"; inherits: true; initial-value: 0px; }', 'overrides.css:2: @property --signal has syntax <length>, so a colour value is invalid there');
    failsOn("@property --signal { inherits: true; }", "@property --signal has syntax missing");
    expect(gate('@property --signal { syntax: "*"; inherits: true; }').problems).toEqual([]);
    expect(gate("@property --signal { syntax: '<color>'; inherits: true; initial-value: #000; }").problems).toEqual([]);
    expect(gate('@property --gap { syntax: "<length>"; inherits: false; initial-value: 0px; }').problems).toEqual([]);
  });
});

describe("[INV-design-tokens-build-19] shadcn triplets and same-mode islands", () => {
  const aliased = (alias: string) =>
    gateCss([{ name: "a.css", text: `:root { --canvas: #ffffff; --ink-3: #767676; --muted-foreground: ${alias}; }` }], { pairs: [["ink-3", "canvas", "text"]], exempt: [{ token: "canvas", reason: "page" }], hslAliases: { "muted-foreground": "ink-3" }, aliasForm: "hsl", modes: ["light"] }, { scopes: { light: [":root"] } });
  it("a triplet within 1 per channel of its role passes; 2 off or translucent fails", () => {
    expect(aliased("0 0% 46.3%").problems).toEqual([]);
    expect(aliased("0 0% 47.06%").problems.join("\n")).toContain("--muted-foreground (a.css:1) stands for --ink-3 (shadcn), but shows another colour here");
    expect(aliased("0 0% 46.3% / 0.999").ok).toBe(false);
  });
  it("an island inside an island of its own mode takes a knob from that island", () => {
    failsOn('.theme-light { --ink-3: hsl(0 0% var(--l, 35%)); } [data-mode="light"]:not(:root) { --l: 90%; }', "light (.theme-light in [data-mode=\"light\"] in :root): ink-3 on canvas is 1.");
    failsOn('.dark { --ink-3: hsl(0 0% var(--l, 70%)); } [data-mode="dark"]:not(:root) { --l: 20%; }', 'dark (.dark in [data-mode="dark"] in :root');
  });
});

describe("[INV-design-tokens-build-20] the token-problem ladder stays bounded in time (performance guard)", () => {
  it("many unnamed colour tokens on every light state and under five conditions: once the list is full, variants are not measured", () => {
    const L = ':root, :root.theme-light, :root[data-mode="light"], .theme-light, [data-mode="light"]';
    const css = (n: number) => {
      const block = `${L} { ${Array.from({ length: n }, (_, i) => `--u${i}: #ff0000;`).join(" ")} }`;
      return [block, ...["(min-width: 1px)", "(min-width: 2px)", "(min-width: 3px)", "(hover: hover)", "print"].map((c) => `@media ${c} { ${block} }`)].join("\n");
    };
    let last: readonly string[] = [];
    for (const n of [500, 1_000, 2_000, 4_000]) {
      const t0 = performance.now();
      last = gate(css(n)).problems;
      expect(performance.now() - t0, `size ${n}`).toBeLessThan(2_000);
      expect(last.length, `size ${n}`).toBeLessThanOrEqual(MAX_TOKEN_PROBLEMS + 10);
    }
    expect(last.some((p) => /^\d+ states were not measured under their conditions/.test(p))).toBe(true);
  });
});
