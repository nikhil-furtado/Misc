// Differential guard for the fail-closed reader: every hostile stylesheet from earlier review rounds (escaped and
// look-alike url( spellings, {} inside a custom property's value, top-level ';' and '}', stray declarations, odd
// at-rule names and @layer preludes, non-CSS whitespace, escapes in names, trailing-dot numbers) is gated as an
// override, and the same text is normalised by an independent CSS parser (lightningcss, when it can be resolved; the
// test skips otherwise and is never a dependency) and gated again, once re-serialised as written and once lowered for an
// older browser (targets chrome 100: nesting flattened, so a nesting order or '&' reading the gate got wrong shows).
// Wherever the gate and either output disagree about what the dark --ink-3 pairs measure, the gate must report a
// problem rather than answer ok:true.
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { buildTokens, gateCss, tokenManifest, type ContrastGateResult } from "../src/index";
import { plainTheme } from "./helpers/fixture";

type Transform = (o: { filename: string; code: Uint8Array; minify: boolean; errorRecovery: boolean; targets?: { chrome: number } }) => { code: Uint8Array };
const reference = ((): Transform | null => {
  try {
    return (createRequire(import.meta.url)("lightningcss") as { transform: Transform }).transform;
  } catch {
    return null;
  }
})();

const theme = plainTheme();
const tokensCss = buildTokens(theme, { targets: ["css"] }).files["tokens.css"] ?? "";
const manifest = tokenManifest(theme);
const gate = (overrides: string): ContrastGateResult => gateCss([{ name: "tokens.css", text: tokensCss }, { name: "overrides.css", text: overrides }], manifest);
/** What the gate measured for the dark --ink-3 pairs (base states; condition variants are named by their prelude). */
const inkThree = (r: ContrastGateResult): string =>
  r.pairs
    .filter((p) => p.scope.startsWith("dark") && !p.scope.includes(" @") && (p.fg === "ink-3" || p.bg === "ink-3"))
    .map((p) => `${p.scope} ${p.fg}/${p.bg} ${p.ratio.toFixed(2)}`)
    .join("\n");

const D = ":root.dark, :root[data-mode=dark], .dark, [data-mode=dark]";
const LOW = `${D} { --ink-3: #3a3a3a; }`; // 1.64:1 on the dark canvas
const FIX = `${D} { --ink-3: #a1a19b; }`;
const FIX_IMPORTANT = `${D} { --ink-3: #a1a19b !important; }`;
const HOSTILE: readonly string[] = [
  // round 7: escaped and look-alike url( spellings
  ...["u\\72l(/*)", "ur\\l(/*)", "\\55RL(/*)"].map((u) => `.hero { background-image: ${u}; }\n${LOW}\n/* end */`),
  ...["#url(a'b)", "@url(/*)", "\\#url(a'b)"].map((u) => `${LOW}\n.x { --a: ${u}; }\n${FIX}\n/* ' */`),
  // round 7: {} inside a custom property's value, top-level ';' and '}', stray declarations
  `${D} { --ink-3: #3a3a3a; --x: { a { b } c; --ink-3: #a1a19b; } }`,
  ...[".a { color: red };", "}", ".foo;", "--ink-3: #a1a19b;", "color: red;", "@media screen { .a{} };"].map((junk) => `${LOW}\n${junk}\n${FIX}`),
  // round 7: @layer preludes a browser refuses, and at-rule names followed by non-CSS whitespace
  ...["fix more", "a b", "a, b", '"a"', "1a", "a.", "a..b", "a()"].map((p) => `${LOW}\n@layer ${p} { ${FIX_IMPORTANT} }`),
  ...["\u00a0", "\ufeff", "\u000b", "\u2028", "\u2029", "\u3000", "\u2002", "\u200a", "\u0085", "\u200b", "\u180e", "\u202f", "\u205f", "\u1680", "é", "."].map((c) => `${LOW}\n@layer${c}fix { ${FIX_IMPORTANT} }`),
  // round 8 fuzzing: a selector list with one selector a browser refuses drops the whole rule
  ...["*", ",", ", .a:foo", ", .a::before.b", ", [a=b s]", ", .1a"].map((x) => `${LOW}\n${D}${x} { --ink-3: #a1a19b; }`),
  `${LOW}\n, { ${FIX} }`,
  // round 7: a number ending in '.'
  ...["rgb(161. 161 155)", "hsl(60. 3% 62%)", "hsl(60 3.% 62%)", "oklch(0.7 0.01 100.)", "rgb(161 161 155 / 1.)"].map((v) => `${LOW}\n${D} { --ink-3: ${v}; }`),
  // round 6: url( with a comment marker or a quote, a custom-property-like selector, non-CSS whitespace
  `.x { --a: url(/*); }\n${LOW}\n.z { --b: 1 } /**/`,
  `.hero { background-image: url(/*); }\n${LOW}\n/* end */`,
  `.x { --a: url(a'b); }\n${LOW} /*'); } */`,
  `--x:hover { }\n${LOW}`,
  ...["\u00a0", "\ufeff", "\u000b", "\u2028", "\u3000"].map((c) => `${LOW}\n${D} { --ink-3${c}: #a1a19b; }`),
  `${LOW}\n${D} { \u00a0--ink-3: #a1a19b; }`,
  `${LOW}\n:root.dark\u00a0, :root[data-mode=dark\u00a0], .dark\u00a0, [data-mode=dark\u00a0] { --ink-3: #a1a19b }`,
  `${D} { --on-signal: 0 0% 5%; }`,
  // round 5: escapes in names and at-keywords
  `${D} { -\\-ink-3: #3a3a3a; }`,
  `${LOW}\n${D} { --ink\\-3: #a1a19b; }`,
  `${LOW}\n${D} { \\2d -ink-3: #a1a19b; }`,
  `@\\import "x.css";\n${LOW}`,
  `${LOW}\n@\\6d edia all { ${FIX} }`,
  // round 8: '&' before an identifier, declarations after a nested rule, @scope, @namespace, @layer inside @media
  ".dark { --ink-3: #3a3a3a; }\n.dar { &k { --ink-3: #a1a19b; } }",
  ".dark { & { --ink-3: #a1a19b; } --ink-3: #3a3a3a; }",
  `${D} { &:not(.n) { --ink-3: #a1a19b; } }\n${D} { &:not(.m) { --gap: 1px; } --ink-3: #3a3a3a; }`,
  ...["foo", "(x)", "to", "to (:scope)"].map((x) => `:root.dark { --ink-3: #3a3a3a; }\n@scope (:root.dark) ${x} { :scope { --ink-3: #a1a19b; } }`),
  ":root.dark { --ink-3: #3a3a3a; }\n@scope (:root.dark) { :scope { --ink-3: #a1a19b; } }",
  "@scope (:root.dark) { & { --ink-3: #3a3a3a; } }",
  `@namespace url(urn:x);\n${LOW}\n${FIX}`,
  `@media print { @layer b, a; }\n@layer a { ${D} { --ink-3: #3a3a3a !important; } }\n@layer b { ${D} { --ink-3: #a1a19b !important; } }`,
];
const BENIGN: readonly string[] = [
  FIX,
  `${LOW}\n${FIX}`,
  `@layer fix { ${FIX} }`,
  `@layer fix.more { ${FIX_IMPORTANT} }`,
  `.x { --a: url(a/b.png); --b: url("a'b"); }\n${FIX}`,
  `${LOW}\n${D} { &:not(.never) { --ink-3: #a1a19b; } }`,
  `${LOW}\n:root { &.dark, &[data-mode=dark] { --ink-3: #a1a19b; } &:hover { --gap: 1px; } }\n.dark, [data-mode=dark] { --ink-3: #a1a19b; }`,
  `@media (prefers-color-scheme: dark) { ${FIX} }`,
];

describe.skipIf(reference === null)("[INV-design-tokens-build-22] differential: where an independent CSS parser and the gate disagree, the gate fails", () => {
  const normalised = (text: string, lower: boolean): string | null => {
    try {
      const o = { filename: "overrides.css", code: Buffer.from(text), minify: false, errorRecovery: true };
      return Buffer.from((reference as Transform)(lower ? { ...o, targets: { chrome: 100 << 16 } } : o).code).toString();
    } catch {
      return null; // the reference refused the whole sheet: nothing to compare
    }
  };
  for (const lower of [false, true]) {
    const how = lower ? "lowered for chrome 100 (nesting flattened)" : "re-serialised as written";
    it(`every hostile stylesheet from rounds 5 to 8, ${how}: a disagreement on the dark --ink-3 pairs is never ok:true`, () => {
      let compared = 0;
      for (const text of HOSTILE) {
        const ref = normalised(text, lower);
        if (ref === null) continue;
        compared++;
        const ours = gate(text);
        if (inkThree(ours) !== inkThree(gate(ref))) expect(ours.ok, `disagrees with the reference, yet ok:true:\n${text}`).toBe(false);
      }
      expect(compared).toBeGreaterThan(HOSTILE.length / 2);
    });
    it(`plain stylesheets agree with the reference ${how} and pass, so the comparison is not vacuous`, () => {
      for (const text of BENIGN) {
        const ref = normalised(text, lower);
        expect(ref, text).not.toBeNull();
        const ours = gate(text);
        expect(ours.problems, text).toEqual([]);
        expect(inkThree(ours), text).toBe(inkThree(gate(ref ?? "")));
      }
    });
  }
});
