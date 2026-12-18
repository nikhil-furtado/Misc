// The fail-closed gate: the reader stops (and the gate fails) on any construct it does not read with certainty (an
// escape outside a string, url( with more than a plain address, unbalanced or stray structure, odd at-rule names and
// @layer names), a gated token set in any skipped at-rule always fails, Tailwind's theme colour reads are colours, @property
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

const UNREADABLE = "the gate cannot read this with certainty";
describe("[INV-design-tokens-build-22] an escape outside a string stops the reader: the gate fails instead of decoding it", () => {
  it("the reader records the file and line of the first escape and keeps only what it read before it", () => {
    const css = parseCss([{ name: "a.css", text: ':root { --a: red; }\n:root { -\\-b: red; }\n:root { --c: red; }' }]);
    expect(css.unreadable).toEqual([{ file: "a.css", line: 2, reason: 'a CSS escape outside a string, near ":root { -\\\\-b: red; }"' }]);
    expect(css.rules.map((r) => r.decls.map((d) => d.prop).join())).toEqual(["--a", ""]);
  });
  it("an escaped name, at-keyword, @property name, selector or value fails the gate, ignored or not", () => {
    for (const css of [`${DARK} { -\\-ink-3: #3a3a3a; }`, `${NINE} { --ink\\-3: var(--surface-3); }`, `${NINE} { \\2d -ink-3: var(--canvas); }`, '@\\import "evil.css";', `@keyframes k { to { --ink\\-3: ${BAD} } }`, `@\\74 heme { --color-ink-3: ${BAD} }`, "@property -\\-g { syntax: '*'; inherits: true; }", `.\\64 ark { --ink-3: #b0b0aa; }`, `${NINE} { --soft: rg\\62(200 0 0); }`, `${NINE} { --gap: a\\; --ink-3: ${BAD}; }`])
      failsOn(css, `overrides.css:1: ${UNREADABLE} (a CSS escape outside a string`, ig("@keyframes", "@theme", ".\\64 ark"));
    expect(gate(`${NINE} { --quote: "\\201C"; }`).problems).toEqual([]); // inside a string an escape is text
  });
});

describe("[INV-design-tokens-build-22] the reader fails closed on any structure it does not model, so no later rule is hidden from the gate", () => {
  const low = `${DARK.replace(/"/g, "")} { --ink-3: #3a3a3a; }`; // 1.64:1 in dark
  const fix = `${DARK.replace(/"/g, "")} { --ink-3: #a1a19b; }`; // passes on its own
  it("url( reads only a plain or quoted address: a comment marker, quote, '(' or inner space in an unquoted one fails, whatever spells url", () => {
    for (const u of ["url(/*)", "url(a'b)", 'URL( a"b )', "url( x y )", "url(a(b)", "#url(a'b)", "@url(/*)", "-url(/*)", "myurl(/*)"])
      failsOn(`.hero { --a: ${u}; }\n${low}\n/* ' */`, `overrides.css:1: ${UNREADABLE} (url( followed by anything but a plain address`);
    for (const u of ["u\\72l(/*)", "ur\\l(/*)", "\\55RL(/*)", "\\#url(a'b)"]) failsOn(`.hero { --a: ${u}; }\n${low}\n/* end */`, `${UNREADABLE} (a CSS escape outside a string`);
    const css = parseCss([{ name: "a.css", text: '.x { --b: url(data:image/png;base64,AA==); --d: url("q;)"); --e: url( a/b.png ); --g: myurl(1) }' }]);
    expect(css.unreadable).toEqual([]);
    expect(css.rules[0]?.decls.map((d) => `${d.prop}=${d.value}`)).toEqual(["--b=url(data:image/png;base64,AA==)", '--d=url("q;)")', "--e=url( a/b.png )", "--g=myurl(1)"]);
  });
  it("a { inside a custom property's { } value, ( ) or [ ], or after other value text, fails", () => {
    for (const v of ["--x: { a { b } c; --ink-3: #a1a19b; }", "--x: ( { ) }", "--x: [ { ] }", "--x: a { b }"]) failsOn(`${low}\n${DARK} { ${v} }`, `overrides.css:2: ${UNREADABLE} (`);
    failsOn(`${low}\n.a { color: ( { ) ; }\n${fix}`, `overrides.css:2: ${UNREADABLE} (a { inside`);
    expect(parseCss([{ name: "a.css", text: ".y { --b: { c; d } }" }]).rules[0]?.decls.map((d) => `${d.prop}=${d.value}`)).toEqual(["--b={ c; d }"]);
  });
  it("a top-level ';' or '}' that ends no at-rule statement, and stray top-level text, fail (the '};' typo too)", () => {
    for (const junk of [".a { color: red };", "}", ".foo;", "--ink-3: #a1a19b;", "color: red;", "@media screen { .a{} };", ";", "@media x { color: red }", "@media x { ; }"])
      failsOn(`${low}\n${junk}\n${fix}`, `overrides.css:2: ${UNREADABLE} (`);
    failsOn(`${low}\ncolor: red`, `overrides.css:2: ${UNREADABLE} (text outside a declaration list`);
    failsOn(`${DARK} { @apply [--ink-3:#3a3a3a]; }`, `${UNREADABLE} (an at-rule statement inside a style rule`);
    expect(gate('@charset "x";\n@import url(a.css);\n@layer a, b.c;\n@layer a { @layer d, e; }').problems.join("\n")).not.toContain(UNREADABLE);
  });
  it("an at-rule name not followed by whitespace, '(', a quote or its end, and a @layer that is not plain a or a.b names, fail", () => {
    for (const ch of ["\u00a0", "\ufeff", "\u2028", "\u2029", "\u3000", "\u2002", "\u200a", "\u0085", "\u200b", "\u180e", "\u202f", "\u205f", "\u1680", "é", "."])
      failsOn(`${low}\n@layer${ch}fix { ${fix} }`, `overrides.css:2: ${UNREADABLE} (an at-rule name not followed by`);
    for (const p of ["fix more", "a, b", '"a"', "1a", "a.", "a..b", "a()", "initial", "a.revert-layer"]) failsOn(`${low}\n@layer ${p} { ${fix.replace("#a1a19b", "#a1a19b !important")} }`, `overrides.css:2: ${UNREADABLE} (a @layer`);
    for (const p of ["a b", "a,", '"a"', ""]) failsOn(`${low}\n@layer ${p};`, `overrides.css:2: ${UNREADABLE} (a @layer statement`);
    expect(gate(`@layer fix.more { ${fix} }\n@layer { ${fix} }\n@media(min-width:1px) { ${fix} }`).problems.join("\n")).not.toContain(UNREADABLE);
  });
  it("a selector list holding one selector the reader does not read with certainty fails, as a browser drops the whole rule", () => {
    for (const sel of [`${DARK}*`, `${DARK},`, `, ${DARK}`, `${DARK}, .a:foo`, `${DARK}, .a:nth-child(foo)`, `${DARK}, .1a`, `${DARK}, #1a`, `${DARK}, [a=1]`, `${DARK}, [a=b s]`, `${DARK}, .a::before.b`, `${DARK}, .a::before .b`, `${DARK}, :is(::before)`, `${DARK}, .a::-webkit-x`])
      failsOn(`${low}
${sel} { --ink-3: #a1a19b; }`, `overrides.css:2: ${UNREADABLE} (a selector list`);
    failsOn(`${low}
, { ${fix} }`, `overrides.css:2: ${UNREADABLE} (a selector list`);
    failsOn(`${low}
@scope (${DARK}, .a:foo) { :scope { --ink-3: #a1a19b; } }`, `overrides.css:2: ${UNREADABLE} (@scope`);
    expect(gate(`${DARK}, .card:hover > .x::before, :is(.a, .b):not(.c) { --gap: 1px; }`).problems).toEqual([]);
  });
  it("a custom-property-like selector at the top level or in a group rule is a rule, not a declaration with a {} value", () => {
    failsOn(`--x:hover { }\n${low}`, "dark: ink-3 on ");
    failsOn(`@layer a { --x:hover { } }\n${low}`, "dark: ink-3 on ");
    failsOn(`@media (min-width: 1px) { --x:hover { } }\n${low}`, "dark: ink-3 on ");
    expect(parseCss([{ name: "a.css", text: "--x:hover { --a: red } .y { --b: { c } }" }]).rules.map((r) => `${r.selectors.join()} ${r.decls.map((d) => `${d.prop}=${d.value}`).join()}`)).toEqual(["--x:hover --a=red", ".y --b={ c }"]);
  });
  it("only CSS whitespace is whitespace: U+00A0, U+FEFF, U+2028 and U+3000 keep a name or selector apart, and a control character fails", () => {
    for (const ch of ["\u00a0", "\ufeff", "\u2028", "\u3000"]) failsOn(`${low}\n${DARK} { --ink-3${ch}: #a1a19b; }`, "dark: ink-3 on ");
    failsOn(`${low}\n${DARK} { --ink-3\u000b: #a1a19b; }`, `overrides.css:2: ${UNREADABLE} (a control character outside a string`);
    failsOn(`${low}\n${DARK} { \u00a0--ink-3: #a1a19b; }`, "dark: ink-3 on ");
    failsOn(`${low}\n:root.dark\u00a0, :root[data-mode=dark\u00a0], .dark\u00a0, [data-mode=dark\u00a0] { --ink-3: #a1a19b }`, "dark: ink-3 on ");
    failsOn(`${low}\n:root.dark,\u00a0:root[data-mode=dark], .dark, [data-mode=dark] { --ink-3: #a1a19b }`, 'dark (:root[data-mode="dark"]): ink-3 on ');
    expect(parseCss([{ name: "a.css", text: ".a { --x\u00a0: red; --z \t: red\f; \u00a0--w: red }" }]).rules[0]?.decls.map((d) => `${d.prop}=${d.value}`)).toEqual(["--x\u00a0=red", "--z=red", "\u00a0--w=red"]);
    failsOn(`${NINE} { --soft: #a1a19b\u00a0; }`, "colour token --soft (overrides.css:1) cannot be measured");
  });
  it("an unclosed string, comment or block, a closer that matches nothing and an HTML comment marker fail", () => {
    for (const t of [`${fix}\n.a { --q: "open\n}`, `${fix}\n/* open`, `${fix}\n:root.dark { --a: #111;`, `${fix}\n.a { --b: (x; }`, `${fix}\n.a { --b: x) }`, `${fix}\n.a { --b: ( ] ) }`, `${fix}\n<!-- .a { } -->`])
      failsOn(t, `overrides.css:2: ${UNREADABLE} (`);
  });
});

describe("[INV-design-tokens-build-22] round 8: nesting, @scope and at-rule statements outside the plain subset are unreadable", () => {
  const D = DARK.replace(/"/g, "");
  const low = `${D} { --ink-3: #3a3a3a; }`; // 1.64:1 in dark
  it("'&' before an identifier or '*', an '&' not at the start, and a nested selector starting otherwise than '&', '.', '#', '[' or ':' fail", () => {
    failsOn(".dark { --ink-3: #3a3a3a; }\n.dar { &k { --ink-3: #a1a19b; } }", `overrides.css:2: ${UNREADABLE} (a nested selector`);
    failsOn(`.theme-dark { --ink-3: #3a3a3a; }\n.theme { &-dark { --ink-3: #a1a19b; } }`, `overrides.css:2: ${UNREADABLE} (a nested selector`);
    for (const sel of ["&*", "&", ".a &", "&.x&", ":is(&)", "div", "*", "> .x", "~ .x", "&_x", "&\u00e9"]) failsOn(`${low}\n${D} { ${sel} { --ink-3: #a1a19b; } }`, `overrides.css:2: ${UNREADABLE} (a nested selector`);
    for (const top of ["&div", "& .x", ".a &"]) failsOn(`${low}\n${top} { --ink-3: #a1a19b; }`, `overrides.css:2: ${UNREADABLE} (a nested selector`);
  });
  it("a declaration after a nested rule or nested group rule in the same block fails (CSS Nesting moves it later)", () => {
    failsOn(".dark { & { --ink-3: #a1a19b; } --ink-3: #3a3a3a; }", UNREADABLE);
    for (const inner of ["&:hover { --gap: 1px; }", ".x { --gap: 1px; }", "@media all { --ink-3: #a1a19b; }", "@supports (color: red) { &.x { } }"])
      failsOn(`${D} { ${inner} --ink-3: #3a3a3a; }`, `overrides.css:1: ${UNREADABLE} (a declaration after a nested rule`);
    failsOn(`${D} { @media all { &.x { } --ink-3: #3a3a3a; } }`, `${UNREADABLE} (a declaration after a nested rule`);
  });
  it("every @scope fails, whatever its prelude or place", () => {
    for (const css of ["@scope (:root.dark) foo { :scope { --ink-3: #a1a19b; } }", "@scope (:root.dark) (x) { :scope { --ink-3: #a1a19b; } }", "@scope (:root.dark) to { :scope { --ink-3: #a1a19b; } }", "@scope (:root.dark) to (:scope) { :scope { --ink-3: #a1a19b; } }", "@scope (:root.dark) { :scope { --ink-3: #a1a19b; } }", "@scope (:root.dark) { & { --ink-3: #3a3a3a; } }", "@scope { --ink-3: #a1a19b; }", "@media all { @scope (.dark) { } }", ".dark { @scope (.x) { } }"])
      failsOn(`${low}\n${css}`, `overrides.css:2: ${UNREADABLE} (@scope`);
  });
  it("an at-rule statement other than @layer, @import, @plugin, @config or a first @charset fails; so does a @layer inside a conditional rule", () => {
    const r = gateCss([{ name: "tokens.css", text: tokensCss }, { name: "overrides.css", text: low }, { name: "extra.css", text: `@namespace url(urn:x);\n${D} { --ink-3: #a1a19b; }` }], manifest);
    expect(r.ok).toBe(false);
    expect(r.problems.some((p) => p.startsWith(`extra.css:1: ${UNREADABLE} (an at-rule statement other than`))).toBe(true);
    for (const st of ["@namespace svg url(urn:x);", "@foo x;", "@charset 'x';", "@custom-variant dark (&:where(.dark));", "@tailwind base;"]) failsOn(`${low}\n${st}`, `overrides.css:2: ${UNREADABLE} (an at-rule statement other than`);
    failsOn(`${D} { --gap: 1px; }\n@charset "x";`, `overrides.css:2: ${UNREADABLE} (an at-rule statement other than`);
    failsOn(` @charset "x";\n${low}`, `overrides.css:1: ${UNREADABLE} (an at-rule statement other than`);
    const flip = `@layer a { ${D} { --ink-3: #3a3a3a !important; } }\n@layer b { ${D} { --ink-3: #a1a19b !important; } }`;
    failsOn(`@media print { @layer b, a; }\n${flip}`, `overrides.css:1: ${UNREADABLE} (a @layer statement inside a conditional rule`);
    for (const c of ["@media print", "@supports (color: red)", "@container (min-width: 1px)", ".x { @media print"]) failsOn(`${c} { @layer b { } }${c.startsWith(".") ? " }" : ""}\n${flip}`, `overrides.css:1: ${UNREADABLE} (a @layer block inside a conditional rule`);
  });
  it("the plain forms still pass: '&' then '.', ':', '[', '#', a space or a combinator, an implicit descendant, @media (prefers-color-scheme) and a nested @layer", () => {
    for (const css of [`:root { &.dark, &[data-mode=dark] { --gap: 1px; } &:hover { --gap: 2px; } & > .x, & .y, & + .z, &#a { --gap: 3px; } .w, :is(.v), [data-x], #b { --gap: 4px; } }`, `@media (prefers-color-scheme: dark) { ${D} { --ink-3: #a1a19b; } }`, `:root { --gap: 1px; @media (min-width: 1px) { --gap: 2px; } }`, `:root { @layer x { --gap: 1px; } }`])
      expect(gate(css).problems, css).toEqual([]);
    expect(gate(`${low}\n${D} { &:not(.never) { --ink-3: #a1a19b; } }`).problems).toEqual([]); // nested and later: it wins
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

describe("[INV-design-tokens-build-9] a number ending in '.' is a number and a '.' in CSS, so such a colour is unreadable", () => {
  it("rgb(161. 161 155), hsl(60. 3% 62%), hsl(60 3.% 62%), oklch(0.7 0.01 100.) and an alpha of 1. fail; 0.5 and 161 pass", () => {
    for (const v of ["rgb(161. 161 155)", "hsl(60. 3% 62%)", "hsl(60 3.% 62%)", "oklch(0.7 0.01 100.)", "rgb(161 161 155 / 1.)", "rgb(161 161 155 / 1.e0)"])
      failsOn(`${DARK} { --ink-3: ${v}; }`, "dark: ink-3 on ");
    expect(gate(`${DARK} { --ink-3: rgb(161 161 155 / 1.0); }`).problems).toEqual([]);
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
