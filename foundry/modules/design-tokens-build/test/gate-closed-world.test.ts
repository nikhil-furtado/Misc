// Round 9: where the gate's model is a closed world a browser does not share, the construct is unreadable or modelled
// three-valued. Inside :not() a browser tests the element's real classes, attributes, type and ancestors, which a state
// does not list; an @import's layer(), supports() and media list are not applied to a file passed in its place;
// @container and @starting-style are evaluated per element; var() substitutes tokens, not text; the legacy comma
// colour syntax is all numbers or all percentages; and many distinct conditions cannot make the gate quadratic.
import { describe, expect, it } from "vitest";
import { findVar, readCssColor, resolveVars, type ScopedValue } from "../src/cascade";
import { MAX_CSS_BYTES } from "../src/css-parse";
import { MAX_CONDITIONS } from "../src/gate";
import { buildTokens, gateCss, tokenManifest, type ContrastGateOptions, type GateManifest } from "../src/index";
import { plainTheme } from "./helpers/fixture";

const theme = plainTheme();
const tokensCss = buildTokens(theme, { targets: ["css"] }).files["tokens.css"] ?? "";
const manifest = tokenManifest(theme);
const UNREADABLE = "the gate cannot read this with certainty";
const D = ":root.dark, :root[data-mode=dark], .dark, [data-mode=dark]";
const LOW = `${D} { --ink-3: #3a3a3a; }`; // 1.64:1 on the dark canvas
const gate = (overrides: string, opts: ContrastGateOptions = {}, m: GateManifest = manifest, extra: { name: string; text: string }[] = []) =>
  gateCss([{ name: "tokens.css", text: tokensCss }, ...extra, { name: "overrides.css", text: overrides }], m, opts);
const failsOn = (overrides: string, needle: string, opts: ContrastGateOptions = {}, m: GateManifest = manifest): void => {
  const r = gate(overrides, opts, m);
  expect(r.ok, overrides).toBe(false);
  expect(r.problems.some((p) => p.includes(needle)), `${needle} in\n${r.problems.join("\n")}`).toBe(true);
};
const IMPORT_OK = { ignore: [{ selector: "@import", reason: "the imported file is passed in css" }] };

describe("[INV-design-tokens-build-22] round 9: :not() only reads what a state decides", () => {
  // Selectors 4, 6.6: in HTML a class selector `.x` is equivalent to `[class~=x]`, so [class] / [id] tests read the
  // element's real class and id lists; an island's type is unknown, and it always has :root as an ancestor.
  it("inside :not() a combinator, an attribute on class or id and a type other than html are unreadable", () => {
    failsOn(".dark { --ink-3: #3a3a3a; }\n.dark:not(:root .dark) { --ink-3: #a1a19b; }", `overrides.css:2: ${UNREADABLE} (a selector list`);
    for (const a of ["[class~=dark]", "[class]", "[class*=dar]", "[id]", "[id=x]"]) failsOn(`:root.dark, .dark { --ink-3: #3a3a3a; }\n.dark:not(${a}) { --ink-3: #a1a19b; }`, `overrides.css:2: ${UNREADABLE}`);
    failsOn(".dark { --ink-3: #3a3a3a; }\n:root.dark, .dark:not(body) { --ink-3: #a1a19b; }", `overrides.css:2: ${UNREADABLE}`);
    for (const x of [":not(:is(.a .b))", ":not(:where(div))", ":is(:not(*))", ":not(:is(.a, :where([class])))", ":not(.a > .b)"]) failsOn(`${LOW}\n.dark${x} { --gap: 1px; }`, `overrides.css:2: ${UNREADABLE}`);
  });
  it("a class or attribute no scope state names may be on the element: :not() of it is undecided, so the rule is reported", () => {
    const fix = (x: string) => `${LOW}\n${D.split(", ").map((s) => `${s}${x}`).join(", ")} { --ink-3: #a1a19b; }`;
    for (const x of [":not([lang])", ":not(.never)", ":not(#app)", ":not(:hover)"]) failsOn(fix(x), "no measured scope matches that selector");
  });
  it("plain :not() of a class, attribute or state the scopes name still passes, and so does :not(html) on an island", () => {
    for (const x of [":not(.theme-light)", ':not([data-mode="light"])', ":not(:root)"]) expect(gate(`${LOW}\n.dark${x}, [data-mode=dark]${x} { --ink-3: #a1a19b; }\n:root.dark, :root[data-mode=dark] { --ink-3: #a1a19b; }`).problems, x).toEqual([]);
    expect(gate(`${LOW}\n${D.replace(", .dark, ", ", .dark:not(html), ")} { --ink-3: #a1a19b; }`).problems).toEqual([]);
    expect(gate(":root:not(.dark):not([data-mode=dark]) { --ink-3: #4a4a46; }").problems).toEqual([]);
  });
});

describe("[INV-design-tokens-build-22] round 9: an @import with conditions, @container and @starting-style are unreadable", () => {
  it("an @import with layer(), supports() or a media list fails, whatever ignore says; a bare one is still reported or ignored", () => {
    const flip = `@layer base { ${D} { --ink-3: #a1a19b !important; } }\n@layer fix { ${D} { --ink-3: #3a3a3a !important; } }`;
    failsOn(`@import url("fonts.css") layer(fix);\n${flip}`, `overrides.css:1: ${UNREADABLE} (an @import with layer()`, IMPORT_OK);
    for (const im of ['url("fix.css") supports(display: nonsense-value)', '"x.css" layer', "url(x.css) screen", '"x.css" print, (min-width: 1px)', 'url("x.css") layer(a) supports(color: red) all'])
      failsOn(`@import ${im};\n${LOW}`, `overrides.css:1: ${UNREADABLE} (an @import`, IMPORT_OK);
    failsOn(`${LOW}\n@import url("late.css");`, `overrides.css:2: ${UNREADABLE} (an @import`, IMPORT_OK);
    const fixCss = { name: "fix.css", text: `${D} { --ink-3: #a1a19b !important; }` };
    expect(gate(`@import url("fix.css") supports(display: nonsense-value);\n${LOW}`, IMPORT_OK, manifest, [fixCss]).ok).toBe(false);
    for (const im of ['url("x.css")', "url(x.css)", '"x.css"', "'x.css'", "url( 'x.css' )"]) expect(gate(`@charset "utf-8";\n@layer a;\n@import ${im};\n${D} { --ink-3: #a1a19b; }`, IMPORT_OK).problems, im).toEqual([]);
  });
  it("@container and @starting-style fail: a browser evaluates them per element (html is in no container, an island can be)", () => {
    const knob = { ...manifest, exempt: [...(manifest.exempt ?? []), { token: "k", reason: "a knob read by --ink-3" }] };
    failsOn(":root { --k: #a1a19b; }\n:root.dark, :root[data-mode=dark] { --k: #3a3a3a; }\n@container (min-width: 0px) {\n  :root.dark, :root[data-mode=dark] { --k: #a1a19b; }\n  .dark, [data-mode=dark] { --ink-3: var(--k); }\n}", `overrides.css:3: ${UNREADABLE} (@container`, {}, knob);
    failsOn(`${LOW}\n@starting-style { ${D} { --ink-3: #a1a19b; } }`, `overrides.css:2: ${UNREADABLE} (@starting-style`);
    failsOn(`${D} { --gap: 1px; @container card (width > 1px) { --ink-3: #a1a19b; } }`, `${UNREADABLE} (@container`);
  });
});

describe("[INV-design-tokens-build-9] round 9: var() substitutes tokens, and the legacy colour syntax is checked", () => {
  const at = (value: string): ScopedValue => ({ value, file: "a.css", line: 1 });
  const reg = '@property --ink-3 { syntax: "<color>"; inherits: true; initial-value: #3a3a3a; }';
  it("a hash, a glued substitution and a mixed legacy rgb() are unmeasurable, never read as #a1a19b", () => {
    for (const v of ["--h: a1a19; --ink-3: #var(--h)b", "--d: 16; --ink-3: rgb(var(--d)1 161 155)", "--ink-3: rgb(63%, 161, 155)", "--d: 161; --ink-3: rgb(var(--d) 161 var(--d)5)", "--p: 6; --ink-3: rgb(16var(--p) 161 155)", "--e: 1; --ink-3: rgb(161 161 15.var(--e))"])
      failsOn(`${reg}\n${D} { --ink-3: #3a3a3a; ${v}; }`, "dark: ink-3 on canvas is n/a:1");
    const r = gate(`${reg}\n${D} { --ink-3: #3a3a3a; --d: 161; --ink-3: rgb(var(--d) 161 155); }`);
    expect(r.pairs.find((p) => p.scope === "dark" && p.fg === "ink-3" && p.bg === "canvas")?.ratio).toBeGreaterThan(5); // tokens apart: read
  });
  it("only a var( that starts a function token is a reference: not after #, @, a name or a number, not inside a string", () => {
    for (const s of ["#var(--h)", "@var(--h)", "avar(--h)", "1var(--h)", "-var(--h)", '"var(--h)"', "'a\\'var(--h)'"]) expect(findVar(s), s).toBeNull();
    expect(findVar("VAR(--h)")).toMatchObject({ name: "h", start: 0 });
    expect(findVar('"x" var(--h)')).toMatchObject({ name: "h", start: 4 });
    expect(resolveVars(new Map([["a", at('"var(--b)" var(--b)')], ["b", at("x")]]), "a").value).toBe('"var(--b)" x');
    expect(resolveVars(new Map([["a", at("var(--b)var(--b)")], ["b", at("1")]]), "a").problem).toMatch(/glues a var\(\) result/);
    expect(resolveVars(new Map([["a", at("calc(var(--b)*2)")], ["b", at("1")]]), "a").value).toBe("calc(1*2)");
  });
  it("the legacy comma syntax is all numbers or all percentages (rgb) or a hue then percentages (hsl); anything else is unreadable", () => {
    for (const v of ["rgb(161, 161, 155)", "rgba(0,0,0,.5)", "rgb(63%, 63%, 60%, 50%)", "hsl(60, 3%, 62%)", "hsla(60deg, 3%, 62%, 0.5)", "rgb(161 161 155)", "rgb(63% 161 155)"]) expect(readCssColor(v), v).not.toBeNull();
    for (const v of ["rgb(63%, 161, 155)", "rgb(161, 63%, 155)", "rgb(1 2, 3)", "rgb(1, 2, 3 / 1)", "hsl(60, 3, 62%)", "hsl(60%, 3%, 62%)", "oklch(0.7, 0.01, 100)", "rgb(1, 2)", "rgb(1, 2, 3, 4, 5)", "rgba(1,2,3,none)"]) expect(readCssColor(v), v).toBeNull();
  });
});

describe("[INV-design-tokens-build-20] round 9: many distinct conditions stay linear and fail closed past the cap", () => {
  const conds = (n: number) => Array.from({ length: n }, (_, i) => `@media (min-width:${i}px){.dark{--ink-3:#a1a19b}}`).join("\n");
  it("past MAX_CONDITIONS no variant is measured and the gate fails, saying so", () => {
    failsOn(conds(MAX_CONDITIONS + 1), `more than ${MAX_CONDITIONS} distinct conditions`);
    expect(gate(conds(3), { exclusive: [] }).problems.join("\n")).not.toContain("distinct conditions");
  });
  it("ascending sizes of distinct conditions, up to the input cap", () => {
    for (const n of [2_000, 8_000, 32_000, 64_000]) {
      const t0 = performance.now();
      expect(gate(conds(n)).ok).toBe(false);
      expect(performance.now() - t0, `size ${n}`).toBeLessThan(4_000);
    }
  });
  it("the input cap is for all files together, not per file", () => {
    const half = `/*${"x".repeat(MAX_CSS_BYTES / 2)}*/`;
    expect(() => gate(half, {}, manifest, [{ name: "more.css", text: half }])).toThrow(RangeError);
  });
});
