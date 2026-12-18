// Round 10: a shadcn alias pointed through var() at another token is held to its role; a rule is placed only when every
// :is() / :where() argument (and every member of a nested parent list) matches a state, whatever their order; the
// default states include html carrying both mode markers; a substituted name before "(" or a lone "+" is glued.
import { describe, expect, it } from "vitest";
import { resolveVars, type ScopedValue } from "../src/cascade";
import { alternativeCount, matchSpecificity, MAX_ALTERNATIVES, scopeElement } from "../src/selector";
import { buildTokens, DEFAULT_GATE_SCOPES, gateCss, tokenManifest } from "../src/index";
import { plainTheme } from "./helpers/fixture";

const theme = plainTheme();
const tokensCss = buildTokens(theme, { targets: ["css"] }).files["tokens.css"] ?? "";
const manifest = tokenManifest(theme);
const gate = (overrides: string) => gateCss([{ name: "tokens.css", text: tokensCss }, { name: "overrides.css", text: overrides }], manifest);
const LIGHT = ":root, :root.theme-light, :root[data-mode=light], .theme-light, [data-mode=light]";
const DARK = ":root.dark, :root[data-mode=dark], .dark, [data-mode=dark]";

describe("[INV-design-tokens-build-23] a shadcn alias re-pointed through var() must still show its role", () => {
  for (const [decl, role] of [["--primary-foreground: var(--ink-1)", "on-signal"], ["--destructive-foreground: var(--ink-1)", "on-state"], ["--muted-foreground: var(--ink-4)", "ink-3"], ["--primary-foreground: var(--signal)", "on-signal"]] as const)
    it(`${decl} is reported in light and dark`, () => {
      for (const sel of [LIGHT, DARK]) {
        const r = gate(`${sel} { ${decl}; }`);
        expect(r.ok, `${sel} ${decl}`).toBe(false);
        expect(r.problems.some((p) => p.includes(`--${decl.slice(2, decl.indexOf(":"))} (overrides.css:1) stands for --`)), r.problems.join("\n")).toBe(true);
        expect(manifest.hslAliases[decl.slice(2, decl.indexOf(":"))]).toBe(role);
      }
    });
  it("an alias pointed at its own role (or a token with the same colour) still passes", () => {
    expect(gate(":root.dark, :root[data-mode=dark], .dark, [data-mode=dark] { --muted-foreground: var(--ink-3); }").problems).toEqual([]);
    expect(gate(`${LIGHT} { --primary-foreground: var(--on-signal); }`).problems).toEqual([]);
  });
});

describe("[INV-design-tokens-build-24] every :is() / :where() argument of a colour rule must match a state, in any order", () => {
  const UNPLACED = "no measured scope matches that selector";
  const reported = (css: string, line = 1) => {
    const r = gate(css);
    expect(r.ok, css).toBe(false);
    expect(r.problems.some((p) => p.startsWith(`overrides.css:${line}: `) && p.includes(UNPLACED)), `${css}\n${r.problems.join("\n")}`).toBe(true);
  };
  it("the Tailwind dark-variant idiom, a stray class, a descendant or * among the arguments is reported", () => {
    reported(":where(.dark, .dark *) { --ink-3: #a1a19b; }");
    reported(":is(.dark, [data-mode=dark], .card) { --ink-3: #a1a19b; }");
    reported(":is(:root.dark, :root.dark *) { --ink-3: #a1a19b; }");
    reported(":is(.dark, *) { --ink-3: #a1a19b; }");
    reported(":is(*, .dark) { --ink-3: #a1a19b; }");
    reported(":root:is(.dark, :hover) { --ink-3: #a1a19b; }");
    reported(":is(:is(.dark, .x), [data-mode=dark]) { --ink-3: #a1a19b; }");
  });
  it("a nested rule under a parent list with a member no state is (flattened to :is()) is reported", () => {
    reported(".dark, .card {\n  &:not(.theme-light) { --ink-3: #a1a19b; }\n}", 2);
  });
  it("arguments that are each a state, in any order and nested, still pass", () => {
    for (const s of [":is(.dark, [data-mode=dark])", ":is([data-mode=dark], .dark)", ":where(:root.dark)", ":is(:is(.dark), :where([data-mode=dark]))", ":root:is(.dark, [data-mode=dark])"])
      expect(gate(`${s} { --ink-3: #a1a19b; }`).problems, s).toEqual([]);
    expect(gate(".dark, [data-mode=dark] {\n  &:not(.theme-light) { --ink-3: #a1a19b; }\n}").problems).toEqual([]);
  });
  it("a state written with :is() / :where() is matched by the same text, every alternative counted", () => {
    expect(matchSpecificity(scopeElement(":where(.dark)"), ":where(.dark)")).toEqual({ spec: [0, 0, 0], alts: [0] });
    expect(matchSpecificity(scopeElement(":root.dark"), ":is(.x, :root.dark), :where(:root.dark)")).toEqual({ spec: [0, 2, 0], alts: [1, 2] });
  });
  it("past MAX_ALTERNATIVES a selector matches nothing, so its rule is reported, and the count stays bounded", () => {
    const wide = `:is(.dark, [data-mode=dark])`.repeat(7); // 2^7 = 128 alternatives
    expect(alternativeCount(wide)).toBe(1);
    expect(alternativeCount(":is(.a, .b) :where(.c, .d), .e")).toBe(5);
    expect(2 ** 7).toBeGreaterThan(MAX_ALTERNATIVES);
    reported(`${wide} { --ink-3: #a1a19b; }`);
    expect(gate(`${":is(.dark)".repeat(3)} { --ink-3: #a1a19b; }`).problems).toEqual([]);
    reported(`${":is(.dark)".repeat(MAX_ALTERNATIVES + 1)} { --ink-3: #a1a19b; }`); // more :is() along one selector than distributed
    const t0 = performance.now();
    alternativeCount(`${":is(.a)".repeat(2_500)}`);
    expect(performance.now() - t0).toBeLessThan(2_000);
  });
});

describe("[INV-design-tokens-build-25] html may carry both mode markers at once (class and data-mode)", () => {
  it("the default states include both markers together, so :not() over the other marker cannot hide a value", () => {
    expect(DEFAULT_GATE_SCOPES.dark).toContain(':root.dark[data-mode="dark"]');
    expect(DEFAULT_GATE_SCOPES.light).toContain(':root.theme-light[data-mode="light"]');
    const r = gate(":root.dark, :root[data-mode=dark] { --ink-3: #3a3a3a; }\n:root.dark:not([data-mode]), :root[data-mode=dark]:not(.dark) { --ink-3: #a1a19b; }\n.dark, [data-mode=dark] { --ink-3: #a1a19b; }");
    expect(r.ok).toBe(false);
    expect(r.ok).toBe(false);
    expect(r.problems.some((p) => p.startsWith('dark (:root.dark[data-mode="dark"]): ink-3 on canvas is 1.64:1'))).toBe(true);
  });
});

describe("[INV-design-tokens-build-26] a substituted name before ( or a lone + before a number is glued, as a browser keeps it apart", () => {
  const scope = (o: Record<string, string>): Map<string, ScopedValue> => new Map(Object.entries(o).map(([k, value]) => [k, { value, file: "x.css", line: 1 }]));
  it("var(--f)(...) with --f a function name and a substituted + before a number are unresolved", () => {
    expect(resolveVars(scope({ f: "rgb", x: "var(--f)(161 161 155)" }), "x").problem).toMatch(/glues a var\(\) result/);
    expect(resolveVars(scope({ p: "+", x: "rgb(161 161 var(--p)155)" }), "x").problem).toMatch(/glues a var\(\) result/);
    expect(gate(`${DARK} { --f: rgb; --ink-3: var(--f)(161 161 155); }`).ok).toBe(false);
    expect(gate(`${DARK} { --p: +; --ink-3: rgb(161 161 var(--p)155); }`).ok).toBe(false);
  });
  it("a spaced sign and a whole function from var() still read", () => {
    expect(resolveVars(scope({ c: "rgb(161 161 155)", x: "var(--c)" }), "x").value).toBe("rgb(161 161 155)");
    expect(resolveVars(scope({ p: "+", x: "calc(1 var(--p) 2)" }), "x").value).toBe("calc(1 + 2)");
  });
});
