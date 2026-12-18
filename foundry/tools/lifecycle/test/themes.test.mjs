// Themes and overrides: the app's overrides.css survives every upgrade byte for byte, and the contrast gate judges the
// final cascade (the theme copy overlaid with overrides.css), in upgrade and in doctor.
import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { foundry, newApp, read, readJ, sha, snapshot, write } from "./helpers.mjs";
import { contrast, gateCascade, parseColor } from "../src/contrast.mjs";

const OVERRIDES = "src/styles/foundry/overrides.css";
const THEME = "modules/themes-lc/themes/calm.theme.json";

function retheme(s, change) {
  const theme = JSON.parse(read(s.home, THEME));
  change(theme.color);
  write(s.home, THEME, `${JSON.stringify(theme, null, 2)}\n`);
}

function retemplate(s, files) {
  const t = JSON.parse(read(s.home, "templates/lc-app/template.json"));
  t.version = "1.1.0";
  write(s.home, "templates/lc-app/template.json", `${JSON.stringify(t, null, 2)}\n`);
  for (const [rel, text] of Object.entries(files)) write(s.home, join("templates/lc-app/files", rel), text);
}

test("contrast reads hex, rgb, hsl and oklch and composites translucent colours", () => {
  assert.equal(Math.round(contrast("#000", "#fff")), 21);
  assert.equal(contrast("rgb(255 255 255)", "#ffffff"), 1);
  assert.ok(Math.abs(contrast("hsl(0 0% 0%)", "oklch(1 0 0)") - 21) < 0.01);
  assert.ok(contrast("rgba(0, 0, 0, 0.5)", "#fff") < 21);
  assert.equal(parseColor("not-a-colour"), null);
  for (const ok of ["rgb(26, 28, 32)", "rgba(10%, 11%, 12%, 50%)", "rgb(26 28% 32 / 0.5)", "hsl(220, 13%, 10%)", "hsl(220deg 13 10 / 1)", "oklch(25% 0.02 260 / 0.9)"]) assert.ok(parseColor(ok), ok);
  for (const bad of ["rgb(26, 28 32)", "rgb(26, 28%, 32)", "hsl(220, 13, 10)", "rgb(26 28 32 0.9)", "rgb(26 28 32 /)", "rgb(/ 26 28 32)", "rgba(26 28 32, 1)", "oklch(0.25, 0.02, 260)", "rgb(0x1a 28 32)", "rgb(1. 2 3)", `o${String.fromCodePoint(0x212a)}lch(0.25 0.02 260)`]) {
    assert.equal(parseColor(bad), null, `${bad} is not CSS Color 4`);
  }
  assert.ok(Number.isNaN(contrast("var(--x)", "#fff")));
});

test("[INV-foundry-cli-lifecycle-12] the gate judges the final cascade: an override can break a pair, or repair one the theme breaks", () => {
  const theme = { modes: { light: { default: true } }, color: { canvas: { light: "#ffffff" }, "ink-2": { light: "#4a4f57" }, signal: { light: "#1f5fbf" }, "on-signal": { light: "#ffffff" } } };
  assert.equal(gateCascade(theme, "").ok, true);
  const broken = gateCascade(theme, ":root { --ink-2: #c8c8c8; }");
  assert.equal(broken.ok, false);
  assert.deepEqual(broken.rows.filter((r) => !r.pass).map((r) => `${r.fg}/${r.bg}`), ["ink-2/canvas"]);
  const weak = { ...theme, color: { ...theme.color, "ink-2": { light: "#bdbdbd" } } };
  assert.equal(gateCascade(weak, "").ok, false);
  assert.equal(gateCascade(weak, ':root[data-mode="light"], :root [data-mode="light"] {\n  --ink-2: var(--ink-1);\n  --ink-1: #202020;\n}').ok, true, "a rule that beats the theme blocks repairs");
  assert.equal(gateCascade(weak, ':root[data-mode="light"] {\n  --color-ink-2: var(--ink-1);\n  --ink-1: #202020;\n}').ok, false, "tailwind-theme.css is @theme inline: --color-ink-2 never repairs ink-2");
  assert.equal(gateCascade(weak, ':root[data-mode="light"] { --ink-2: var(--color-signal); }').ok, false, "nothing on the page defines --color-signal: unreadable");
  assert.equal(gateCascade(theme, ":root { --ink-2: nonsense; }").ok, false, "an unreadable colour fails closed");
  assert.equal(gateCascade(theme, "[data-mode=dark] { --ink-2: #c8c8c8; }").ok, true, "a dark-only override does not touch light");
  // Selectors are parsed, not guessed from substrings: a theme id with "dark" in it, the media query, theme scoping.
  const ops = { ...theme, id: "dark-ops", color: { ...theme.color, "ink-1": { light: "#111111" } } };
  const light = gateCascade(ops, '[data-theme="dark-ops"][data-mode="light"] { --ink-1: #aaaaaa; }');
  assert.deepEqual(light.rows.filter((r) => !r.pass).map((r) => `${r.mode} ${r.fg}/${r.bg}`), ["light ink-1/canvas"]);
  assert.equal(gateCascade(theme, "@media (prefers-color-scheme: dark) {\n  :root { --ink-2: #c8c8c8; }\n}\n").ok, false, "the mode is [data-mode], not the OS preference: a dark-OS visitor of a light page gets this");
  assert.equal(gateCascade(theme, "@media (prefers-color-scheme: light) { :root { --ink-2: #c8c8c8; } }").ok, false);
  assert.equal(gateCascade(theme, "[data-theme='other'] { --ink-2: #c8c8c8; }", "calm").ok, true, "another theme's block does not apply");
  assert.equal(gateCascade(theme, "[data-theme='calm'], .x { --ink-2: #c8c8c8; }", "calm").ok, false);
  assert.equal(gateCascade(theme, ".darkened, .lightbox { --ink-2: #c8c8c8; }").ok, false, "other selectors set both modes");
});

test("[INV-foundry-cli-lifecycle-12] the gate is conservative: every value a role may take in a mode must pass, whatever order, specificity or an @-rule decides", () => {
  const theme = { id: "calm", modes: { light: { default: true } }, color: { canvas: { light: "#ffffff" }, "ink-1": { light: "#111111" } } };
  const fails = (css, why) => assert.deepEqual(gateCascade(theme, css).rows.filter((r) => !r.pass).map((r) => `${r.mode} ${r.fg}/${r.bg}`), ["light ink-1/canvas"], why);
  fails(':root:not([data-mode="dark"]) { --ink-1: #aaaaaa; }', "a mode inside :not() is not a scope");
  fails(":is([data-mode=dark], .x) { --ink-1: #aaaaaa; }", "nor inside :is()");
  fails(':root:not([data-theme="calm"]) { --ink-1: #aaaaaa; }', "nor a theme inside :not()");
  fails('[data-mode^="d"] { --ink-1: #aaaaaa; }', "another attribute operator is not a scope");
  fails("@media not (prefers-color-scheme: dark) { :root { --ink-1: #aaaaaa; } }", "@media not is not a mode");
  fails("@media (min-width: 40em) and (prefers-color-scheme: dark) { :root { --ink-1: #aaaaaa; } }", "a compound query may apply anywhere");
  fails(":root { --ink-1: #aaaaaa; .x { color: red; } }", "declarations before a nested rule stay in the parent");
  fails(":root { .x { color: red; } --ink-1: #aaaaaa; }", "and after it");
  fails(":root { @media print { --ink-1: #aaaaaa; } }", "a nested @-rule's declarations count");
  fails(":root { --ink-1: #aaaaaa !important; }\n:root { --ink-1: #111111; }", "!important wins over a later plain value");
  fails(":root { --ink-1: #aaaaaa !important; --ink-1: #111111; }", "within one rule too");
  assert.equal(gateCascade(theme, ":root:root { --ink-1: #aaaaaa; }\n:root { --ink-1: #111111 !important; }").ok, true, "a root-only plain value surely loses to !important");
  fails(":root { --ink-1: #aaaaaa; }\n@media print { :root { --ink-1: #111111; } }", "a print block does not repair the screen");
  fails(":root { --ink-1: #111111; }\n@media print { :root { --ink-1: #aaaaaa; } }", "a value under another @-rule is gated too");
  fails(":root { --ink-1: #aaaaaa; }\n:root:root { --ink-1: #111111; }", "a later, more specific rule cannot hide a bad value");
  fails(":root { --canvas: #000000 !important; --ink-1: #ffffff; }\n:root { --canvas: #ffffff; --ink-1: #000000; }", "!important picks each role's winner: black on black");
  fails(":root { --ink-1: #aaaaaa", "a block left open at the end is closed, as a browser does");
  fails("/* note */ :root { --ink-1: #aaaaaa; } /* unclosed", "comments are removed, an unclosed one too");
  assert.equal(gateCascade(theme, '[data-theme="other"]:not([data-mode="dark"]) { --ink-1: #aaaaaa; }').ok, true, "a plain other-theme test still excludes the rule");
  assert.equal(gateCascade(theme, '[data-mode="dark"] { :root & { --ink-1: #aaaaaa; } }').ok, true, "a nested rule keeps its parent's mode");
  // A rule that only may apply cannot repair a pair the theme breaks; one that surely applies can, if it also beats the
  // theme's own block in tokens.css: [data-theme="<id>"][data-mode="<m>"], specificity (0,2,0), earlier in the cascade.
  const weak = { ...theme, color: { ...theme.color, "ink-1": { light: "#bdbdbd" } } };
  assert.equal(gateCascade(weak, ":root { --ink-1: #202020; }").ok, false, ":root is (0,1,0): the theme block wins on the page");
  assert.equal(gateCascade(weak, '[data-theme="calm"][data-mode="light"] { --ink-1: #202020; }').ok, false, "the root alone: a forced-mode island keeps its theme value");
  assert.equal(gateCascade(weak, ":root { --ink-1: #202020 !important; }").ok, false, "!important on the root does not reach the island's own declaration");
  assert.equal(gateCascade(weak, '[data-theme="calm"][data-mode="light"], [data-theme="calm"] [data-mode="light"] { --ink-1: #202020; }').ok, true, "(0,2,0) and later on both: the override wins");
  assert.equal(gateCascade(weak, '[data-mode="light"] { --ink-1: #202020 !important; }').ok, true, "!important on every light element beats the theme's plain values");
  assert.equal(gateCascade(weak, ':root { --ink-1: #202020 !important; }\n[data-theme="calm"] > [data-mode="light"] { --ink-1: #202020 !important; }').ok, false, "a child combinator misses a deeper island");
  assert.equal(gateCascade(weak, ':root:not([data-mode="dark"]) { --ink-1: #202020; }').ok, false, "a :not() rule may not apply");
  assert.equal(gateCascade(weak, "@media print { :root { --ink-1: #202020; } }").ok, false, "a print rule does not repair the screen");
  const two = { ...theme, modes: ["light", "dark"], color: { canvas: { light: "#ffffff", dark: "#000000" }, "ink-1": { light: "#111111", dark: "#eeeeee" } } };
  assert.equal(gateCascade(two, ':root { --canvas: #ffffff; --ink-1: #000000; }\n[data-mode="dark"] { --canvas: #000000; --ink-1: #ffffff; }').ok, true, "a rule that sets a pair together is judged together");
});

test("[INV-foundry-cli-lifecycle-12] the gate reads CSS as a browser does: strings, comments, escapes, the i flag, & and every @-rule", () => {
  const theme = { id: "calm", modes: { light: { default: true } }, color: { canvas: { light: "#ffffff" }, "ink-1": { light: "#111111" }, signal: { light: "#1f5fbf" }, "on-signal": { light: "#ffffff" } } };
  const failing = (css) => gateCascade(theme, css).rows.filter((r) => !r.pass).map((r) => `${r.mode} ${r.fg}/${r.bg}`);
  const fails = (css, why) => assert.deepEqual(failing(css), ["light ink-1/canvas"], why);
  fails(':root { --quote-close: "}"; --ink-1: #aaaaaa; }', "a brace inside a string closes nothing");
  fails(":root { --x: \\}; --ink-1: #aaaaaa; }", "nor an escaped brace");
  fails('[data-mode="dark"] .code::before { content: "{"; }\n:root { --ink-1: #aaaaaa; }', "a brace inside a string opens nothing, so later rules keep their own scope");
  fails(':root { --q: "/*"; --ink-1: #aaaaaa; }\n/* a note */', "a comment opener inside a string is text");
  fails(":root { --x: url(x{); --ink-1: #aaaaaa; }", "nor a brace inside url()");
  fails(":root { /* body text */ --ink-1: #aaaaaa; }", "a comment before a declaration hides nothing");
  fails(":root { --x: ); --ink-1: #aaaaaa; }", "a closer that does not match the innermost block closes nothing");
  fails(":root { a:hover { --ink-1: #aaaaaa } }", "a nested rule whose selector reads like a declaration is a rule");
  fails(":root { a: {} --ink-1: #aaaaaa; }", "a {} block with more after it is a nested rule, not a declaration's value");
  fails(":root { --ink-1: {} #aaaaaa; }", "a custom property's value may hold a {} block (here it is no colour)");
  fails(":root { --x: ]; --ink-1: #aaaaaa; }", "nor a stray ]");
  fails(':root { --q: "abc\n; --ink-1: #aaaaaa; }', "a newline ends a string (a bad string), so the next declaration is read");
  fails(":root { --q: 'abc\n; --ink-1: #aaaaaa; }", "with either quote");
  fails('[data-theme="CALM" i] { --ink-1: #aaaaaa; }', "the i flag folds case");
  fails('[data-theme="c\\61lm"] { --ink-1: #aaaaaa; }', "an escaped theme id is unescaped");
  fails('[data-mode="l\\69ght"] { --ink-1: #aaaaaa; }', "an escaped mode is unescaped");
  fails('[DATA-MODE="light"] { --ink-1: #aaaaaa; }', "attribute names fold case");
  fails(":root { --ink\\-1: #aaaaaa; }", "an escaped property name is the same custom property");
  fails('[data-mode="dark"] { :root:not(&) { --ink-1: #aaaaaa; } }', "& inside :not() matches when the mode is NOT dark");
  fails('[data-mode="dark"] .card { --ink-1: #aaaaaa; }', "a mode test on an ancestor excludes nothing: a light subtree can sit inside a dark one");
  fails("@media (prefers-color-scheme: dark) { :root { --ink-1: #eeeeee; } }", "prefers-color-scheme is not the mode");
  fails("@supports (color: red) { :root { --ink-1: #aaaaaa; } }", "nor is @supports a scope");
  fails("@layer base { :root { --ink-1: #aaaaaa; } }", "a layered value may apply");
  fails("@keyframes pulse { from { --ink-1: #aaaaaa; } }", "an animated value may apply");
  fails("@scope (.card) { --ink-1: #aaaaaa; }", "a declaration directly in @scope applies to its root");
  fails('@property --ink-1 { syntax: "<color>"; inherits: false; initial-value: #aaaaaa; }', "a registered initial value shows below the root when it does not inherit");
  assert.deepEqual(failing("@media (min-width: 40rem) { :root { --signal: #2d6fd8; } }\n@media (hover: hover) { :root { --on-signal: #e6e6e6; } }"), ["light on-signal/signal"], "two independent media rules can apply together");
  fails(`${"a { ".repeat(63)}:root { --ink-1: #aaaaaa; }`, "64 nested blocks are still read");
  assert.equal(gateCascade(theme, `${":root, ".repeat(300_000)}:root { --ink-1: #111111; }`).ok, true, "a 300,000-selector list is read (no RangeError)");
  const deep = gateCascade(theme, ":root { ".repeat(100_000));
  assert.equal(deep.ok, false, "deeper nesting fails closed");
  assert.match(deep.problems.join("\n"), /overrides\.css nests blocks deeper than 64 levels/);
  const imported = gateCascade(theme, '@import url("brand.css");\n');
  assert.equal(imported.ok, false, "@import pulls in CSS the gate cannot read: fail closed");
  assert.match(imported.problems.join("\n"), /@import/);
  assert.deepEqual(gateCascade(theme, '@namespace svg "y";\n:root { --ink-1: #111111; }').problems, ["@namespace changes which elements every selector matches; remove it"], "@namespace fails closed");
  // Exclusions stay exact where CSS is exact: case-sensitive values, other themes, other modes.
  assert.equal(gateCascade(theme, '[data-theme="CALM"] { --ink-1: #aaaaaa; }').ok, true, "without the i flag a value is case-sensitive");
  assert.equal(gateCascade(theme, ":root { --INK-1: #aaaaaa; }").ok, true, "custom property names are case-sensitive");
  assert.equal(gateCascade(theme, '[data-mode="dark"] { :root & { --ink-1: #aaaaaa; } }').ok, true);
  assert.equal(gateCascade(theme, ':root { --note: "[data-mode=light] { --ink-1: #aaaaaa }"; }').ok, true, "text in a string is not a rule");
  fails(":root { --ink-1: #aaaaaa; --color-ink-1: #111111; }", "a later alias does not hide the property itself");
  fails(":root { & { --ink-1: #aaaaaa; } --ink-1: #111111; }", "older browsers hoist a parent's declarations above its nested rules");
  fails(":root { --ink-1: var(--brand, #aaaaaa); }\n@media print { :root { --brand: #111111; } }", "a var() whose role only may be set also takes its fallback");
  assert.equal(gateCascade(theme, ":root { --brand: #111111; --ink-1: var(--brand, #aaaaaa); }").ok, true, "a role surely set never falls back");
  // Only a rule that surely sets the page root (and one that surely sets every island, I) repairs a pair the theme breaks.
  const weak = { ...theme, color: { ...theme.color, "ink-1": { light: "#bdbdbd" } } };
  const I = '[data-theme="calm"] [data-mode="light"] { --ink-1: #202020; }', I2 = '\n[data-theme="calm"] [data-mode="dark"] { --ink-1: #eeeeee; }';
  for (const css of ['[data-theme="calm"][data-mode="light"] { --ink-1: #202020; }', ':root[data-mode="light"] { --ink-1: #202020; }', ":root:root { --ink-1: #202020; }",
    '[data-theme="calm"] { &[data-mode="light"] { --ink-1: #202020; } }', ':root, html { &[data-theme="calm"] { --ink-1: #202020; } }']) {
    assert.equal(gateCascade(weak, `${css}\n${I}`).ok, true, `${css} beats the theme's root block`);
    assert.equal(gateCascade(weak, css).ok, false, `${css} leaves the island's theme value`);
  }
  for (const css of ['[data-mode="light"] { --ink-1: #202020; }', '[data-theme="calm"] > [data-mode="light"] { --ink-1: #202020; }', ':root [data-mode="light"].x { --ink-1: #202020 !important; }',
    '[data-theme="calm"] .x [data-mode="light"] { --ink-1: #202020; }', '[data-theme="other"] [data-mode="light"] { --ink-1: #202020; }']) {
    assert.equal(gateCascade(weak, `:root { --ink-1: #202020 !important; }\n${css}`).ok, false, `${css} does not surely beat the theme on every island`);
  }
  // A value a browser drops (a bad string or bad url() at any depth) or cannot compute is no repair: the theme value
  // stays, or the unreadable value fails closed. Each is set at (0,2,0), so only the reading decides.
  const S = '[data-theme="calm"][data-mode="light"], [data-theme="calm"] [data-mode="light"]';
  const failsWeak = (css, why) => assert.deepEqual(gateCascade(weak, css).rows.filter((r) => !r.pass).map((r) => `${r.mode} ${r.fg}/${r.bg}`), ["light ink-1/canvas"], why);
  failsWeak(`${S} { --ink-1: url(#1a1c20 x); }`, "a bad url() makes the declaration invalid");
  failsWeak(`${S} { --ink-1: "#1a1c20\n; }`, "so does a string a newline breaks");
  failsWeak(`${S} { --ink-1: "#1a1c20\n!important; }`, "even with !important after it");
  failsWeak(`${S} { --y: #1a1c20; --ink-1: var(--y, x ]); }`, "an unmatched ] anywhere in the value drops it, so --y is never read");
  failsWeak(`${S} { --y: #1a1c20; --ink-1: var(--y, x }); }`, "so does an unmatched }");
  failsWeak(`${S} { --y: #1a1c20; --ink-1: var(--y, x )); }`, "or )");
  assert.equal(gateCascade(weak, `${S} { --y: #aaaaaa ! x; --ink-1: var(--y, #202020); }`).ok, true, "a top-level ! drops --y, so the fallback applies");
  failsWeak(`[data-theme="calm"][data-mode="light"]html, ${I}`, "a type selector after another simple selector is invalid: the rule is dropped");
  failsWeak(`[data-mode="light"]html { --ink-1: #202020 !important; }\n${I}`, "with !important too");
  assert.equal(gateCascade(weak, `:root { &html { --ink-1: #202020 !important; } }\n${I}`).ok, true, "& then a type selector is valid nesting");
  failsWeak(`${S} { --ink-1: rgb(26 28 url(32 x)); }`, "a bad token inside a function counts too");
  failsWeak(`${S} { --ink-1: #1a1/**/c20; }`, "a comment separates two tokens: #1a1 then c20, not #1a1c20");
  failsWeak(`${S} { --ink-1: r/**/gb(26 28 32); }`, "nor joins a function name");
  for (const v of ["rgb(26, 28 32)", "hsl(220, 13% 10%)", "rgb(26 28 32 0.9)", "rgb(26 28 32 /)", "rgba(26 28 32, 1)", "oklch(0.25, 0.02, 260)"]) failsWeak(`${S} { --ink-1: ${v}; }`, `${v} is not a colour`);
  assert.equal(gateCascade(weak, `${S} { --ink-1: rgb(/**/26 28 32/**/); }`).ok, true, "a comment between whole tokens changes nothing");
  for (const x of ['[x | = "y"]', '[x |/**/= "y"]', "[* | x]", "[ | x]", "[*/**/|x]", "[x|/**/y]"]) failsWeak(`${S}, ${x} { --ink-1: #202020; }`, `${x}: whitespace or a comment inside a matcher or a namespace prefix drops the whole list`);
  assert.equal(gateCascade(weak, `${S}, [ x |= "y" i ], [/**/*|x], [ |x ] { --ink-1: #202020; }`).ok, true, "around the name, the matcher, the value and the flag it is allowed");
  for (const v of ["#202020 <!--", "#202020 -->"]) assert.equal(gateCascade(weak, `${S} { --ink-1: ${v}; }\n:root { --ink-1: #202020 !important; }`).rows.find((r) => r.fg === "ink-1" && r.bg === "canvas").ratio, null, `${v}: CDO and CDC are tokens a browser keeps in a value, so it is no colour`);
  assert.equal(gateCascade(weak, `<!--\n${S} { --ink-1: #202020; }\n-->`).ok, true, "at the top level CDO and CDC are ignored");
  // Each sets the root; the second rule would set the islands only if the gate ignored why it may miss one.
  const R0 = ':root[data-mode="light"] { --ink-1: #202020; }\n';
  failsWeak(`${R0}[data-theme="calm"] .x > [data-mode="light"] { --ink-1: #202020 !important; }`, "three compounds: not every island");
  failsWeak(`${R0}.x { [data-mode="light"] { --ink-1: #202020 !important; } }`, "a nested rule reaches only the islands inside .x");
  failsWeak(`${R0}[data-theme="calm"] [data-mode="light"], a:-x-unknown { --ink-1: #202020; }`, "a browser may drop a list holding a selector it does not know");
  for (const css of [':root { --ink-1: #202020; }', '[data-theme="calm"] { --ink-1: #202020; }', '[data-mode="light"] { --ink-1: #202020; }', 'html[data-mode="light"] { --ink-1: #202020; }',
    '[data-mode="light"] { & { --ink-1: #202020; } }', ":root { --color-ink-1: #202020; }", '[data-theme="calm"][data-mode="light"] { --color-ink-1: #202020; }',
    '@media screen { [data-theme="calm"][data-mode="light"] { --ink-1: #202020; } }']) {
    assert.equal(gateCascade(weak, `${css}\n${I}`).ok, false, `${css} does not beat the theme's [data-theme][data-mode] block`);
  }
  for (const css of ['[data-mode~="light"] { --ink-1: #202020; }', '[data-mode|="light"] { --ink-1: #202020; }', '[data-mode="LIGHT"] { --ink-1: #202020; }', ":root { --INK-1: #202020; }",
    ".theme-light { --ink-1: #202020; }", "body { --ink-1: #202020; }", "* { --ink-1: #202020; }", "; :root { --ink-1: #202020; }", "@layer x { :root { --ink-1: #202020; } }",
    ":root:root, ::-x-unknown { --ink-1: #202020; }", ":root:root, a[ { --ink-1: #202020; }", ":root:root, [x|y] { --ink-1: #202020; }"]) { // [x|y]: no @namespace
    assert.equal(gateCascade(weak, `${css}\n${I}`).ok, false, `${css} does not surely set the root`);
  }
  // The token contract's class forms of a mode scope like [data-mode]; equal specificity is decided by order.
  const two = { ...theme, modes: ["light", "dark"], color: { canvas: { light: "#ffffff", dark: "#000000" }, "ink-1": { light: "#111111", dark: "#eeeeee" } } };
  assert.equal(gateCascade(two, ".dark { --ink-1: #dddddd; }").ok, true, ".dark is the dark mode only");
  assert.deepEqual(gateCascade(two, ".theme-light { --ink-1: #dddddd; }").rows.filter((r) => !r.pass).map((r) => r.mode), ["light"]);
  const dim = { ...two, color: { ...two.color, "ink-1": { light: "#bdbdbd", dark: "#444444" } } };
  assert.equal(gateCascade(dim, ':root:root { --ink-1: #111111; }\n:root[data-mode="dark"] { --ink-1: #eeeeee; }\n' + I + I2).ok, true, "the later rule of equal specificity wins on the root");
  assert.equal(gateCascade(dim, ':root[data-mode="dark"] { --ink-1: #eeeeee; }\n:root:root { --ink-1: #111111; }\n' + I + I2).ok, false, "and the other order is gated");
  assert.equal(gateCascade(dim, ':root { --ink-1: #111111; }\n[data-mode="dark"] { --ink-1: #eeeeee; }\n' + I + I2).ok, false, "(0,1,0) rules leave the theme's own values in play");
});

test("[INV-foundry-cli-lifecycle-13] overrides.css is preserved byte for byte across theme and template upgrades", async () => {
  const s = await newApp();
  const mine = "/* App-owned overrides of the theme roles. */\n:root {\n  --signal: #1a4fa0;\n}\n";
  write(s.app, OVERRIDES, mine);
  retheme(s, (c) => { c.signal.light = "#1d5bb8"; c["signal-ink"].light = "#1a50a6"; });
  retemplate(s, { "src/styles/foundry/overrides.css": "/* New default overrides. */\n:root {\n  --ring: #000000;\n}\n", "src/app/page.tsx": "export default function Home() {\n  return \"home v2\";\n}\n" });
  const r = await foundry(s, ["upgrade", "--all"]);
  assert.equal(r.code, 0, r.out);
  assert.equal(read(s.app, OVERRIDES), mine);
  assert.equal(read(s.app, "design/themes/calm.theme.json"), read(s.home, THEME), "the untouched theme copy is replaced");
  assert.equal(read(s.app, "src/app/page.tsx"), "export default function Home() {\n  return \"home v2\";\n}\n", "an untouched scaffold file is updated");
  assert.match(r.stdout, /proposal \.foundry\/proposals\/template-lc-app\/src\/styles\/foundry\/overrides\.css\.patch/);
  const lock = readJ(s.app, "foundry.lock.json");
  assert.equal(lock.template.version, "1.1.0");
});

test("an untouched overrides.css follows the template; an edited scaffold file gets a proposal patch instead", async () => {
  const s = await newApp();
  write(s.app, "src/app/page.tsx", "export default function Home() {\n  return \"mine\";\n}\n");
  retemplate(s, { "src/styles/foundry/overrides.css": "/* v2 */\n:root {\n}\n", "src/app/page.tsx": "export default function Home() {\n  return \"home v2\";\n}\n" });
  const propose = await foundry(s, ["upgrade", "template:lc-app", "--propose"]);
  assert.equal(propose.code, 0, propose.out);
  assert.match(read(s.app, ".foundry/proposals/template-lc-app/src/app/page.tsx.patch"), /^-  return "mine";$/m);
  assert.equal(read(s.app, OVERRIDES).startsWith("/* App-owned"), true, "--propose changes nothing else");
  const r = await foundry(s, ["upgrade", "template:lc-app"]);
  assert.equal(r.code, 0, r.out);
  assert.equal(read(s.app, OVERRIDES), "/* v2 */\n:root {\n}\n");
  assert.match(read(s.app, "src/app/page.tsx"), /mine/);
});

test("[INV-foundry-cli-lifecycle-14] a theme upgrade whose final cascade fails contrast is refused with FND-E032 and nothing is written", async () => {
  const s = await newApp();
  write(s.app, OVERRIDES, ":root {\n  --ink-2: var(--signal);\n}\n");
  retheme(s, (c) => { c.signal.light = "#9ab8e6"; c["on-signal"].light = "#0b1a33"; });
  const before = snapshot(s.app);
  const r = await foundry(s, ["upgrade", "theme:calm"]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.stderr, /FND-E032[^\n]*contrast over the final cascade/);
  assert.match(r.stderr, /theme:calm light: ink-2 on canvas is [\d.]+:1, needs 4\.5:1/);
  assert.deepEqual(snapshot(s.app), before);
  write(s.app, OVERRIDES, "/* none */\n");
  assert.equal((await foundry(s, ["upgrade", "theme:calm"])).code, 0, "the same theme passes once the override is gone");
});

test("[INV-foundry-cli-lifecycle-14] an override the theme's [data-theme][data-mode] block beats does not rescue a failing theme upgrade", async () => {
  const s = await newApp();
  retheme(s, (c) => { c["ink-1"].light = "#aaaaaa"; });
  const R = '[data-theme="calm"][data-mode="light"], [data-theme="calm"] [data-mode="light"]'; // the AGENT.md repair
  for (const css of [":root { --ink-1: #1a1c20; }", '[data-theme="calm"] { --ink-1: #1a1c20; }', '[data-mode="light"] { --ink-1: #1a1c20; }', ":root { --color-ink-1: #1a1c20; }",
    '[data-theme="calm"][data-mode="light"] { --ink-1: url(#1a1c20 x); }', ':root { --ink-1: "#1a1c20\n!important; }', `${R} { --y: #1a1c20; --ink-1: var(--y, x ]); }`,
    `${R}, [lang | = "en"] { --ink-1: #1a1c20; }`, '[data-theme="calm"][data-mode="light"] { --ink-1: #1a1c20; }', ":root { --ink-1: #1a1c20 !important; }"]) { // the last two set the root only: islands keep #aaaaaa
    write(s.app, OVERRIDES, `${css}\n`);
    const before = snapshot(s.app);
    const r = await foundry(s, ["upgrade", "--all"]);
    assert.equal(r.code, 1, `${css}: ${r.out}`);
    assert.match(r.stderr, /FND-E032[^\n]*contrast over the final cascade/, css);
    assert.match(r.stderr, /theme:calm light: ink-1 on canvas is 2\.\d+:1, needs 4\.5:1/, css);
    assert.deepEqual(snapshot(s.app), before, css);
  }
  write(s.app, OVERRIDES, '[data-theme="calm"][data-mode="light"] { --ink-1: rgb(26, 28 32); }\n');
  const mixed = await foundry(s, ["upgrade", "--all"]);
  assert.equal(mixed.code, 1, mixed.out);
  assert.match(mixed.stderr, /theme:calm light: ink-1 on canvas is unreadable:1/, "a colour CSS cannot compute fails closed");
  write(s.app, OVERRIDES, `${"(".repeat(100_000)}\n`);
  const deep = await foundry(s, ["upgrade", "--all"]);
  assert.equal(deep.code, 1, deep.out);
  assert.match(deep.stderr, /theme:calm: overrides\.css nests blocks deeper than 64 levels/, "a gate problem, not an environment error");
  write(s.app, OVERRIDES, `${R} { --ink-1: #1a1c20; }\n`);
  const r = await foundry(s, ["upgrade", "--all"]);
  assert.equal(r.code, 0, r.out);
  assert.equal(JSON.parse(read(s.app, "design/themes/calm.theme.json")).color["ink-1"].light, "#aaaaaa");
  assert.equal((await foundry(s, ["doctor"])).code, 0, "the override beats the theme blocks on the root and on every island");
  write(s.app, OVERRIDES, '[data-theme="calm"][data-mode="light"] { --ink-1: #1a1c20; }\n');
  assert.match((await foundry(s, ["doctor"])).stdout, /FAIL contrast: theme:calm light: ink-1 on canvas is 2\.\d+:1/, "the root-only repair misses the islands");
  write(s.app, OVERRIDES, ":root { --ink-1: #1a1c20; }\n");
  const d = await foundry(s, ["doctor"]);
  assert.equal(d.code, 1, d.out);
  assert.match(d.stdout, /FAIL contrast: theme:calm light: ink-1 on canvas is 2\.\d+:1/);
});

test("[INV-foundry-cli-lifecycle-14] a template upgrade that replaces a pristine overrides.css with a failing cascade is refused too", async () => {
  const s = await newApp();
  retemplate(s, { "src/styles/foundry/overrides.css": "/* New default overrides. */\n:root {\n  --ink-1: #bbbbbb;\n}\n" });
  const before = snapshot(s.app);
  const r = await foundry(s, ["upgrade", "template:lc-app"]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.stderr, /FND-E032[^\n]*contrast over the final cascade/);
  assert.match(r.stderr, /theme:calm light: ink-1 on canvas is [\d.]+:1, needs 4\.5:1/);
  assert.deepEqual(snapshot(s.app), before);
});

test("doctor fails on a contrast pair the overrides break", async () => {
  const s = await newApp();
  assert.equal((await foundry(s, ["doctor"])).code, 0);
  write(s.app, OVERRIDES, ":root { --ink-1: #eeeeee; }\n");
  const r = await foundry(s, ["doctor"]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.stdout, /FAIL contrast: theme:calm light: ink-1 on canvas/);
  for (const css of [':root:not([data-mode="dark"]) { --ink-1: #aaaaaa; }', "@media not (prefers-color-scheme: dark) { :root { --ink-1: #aaaaaa; } }", ":root { --ink-1: #aaaaaa; .x { color: red; } }",
    ":root { --ink-1: #aaaaaa !important; }\n:root { --ink-1: #111111; }", ":root { --ink-1: #aaaaaa; }\n@media print { :root { --ink-1: #111111; } }",
    ':root { --quote-close: "}"; --ink-1: #aaaaaa; }', '[data-mode="dark"] .code::before { content: "{"; }\n:root { --ink-1: #aaaaaa; }', ':root { --q: "/*"; --ink-1: #aaaaaa; }\n/* note */',
    '[data-theme="CALM" i] { --ink-1: #aaaaaa; }', '[data-theme="c\\61lm"] { --ink-1: #aaaaaa; }', ":root { --ink\\-1: #aaaaaa; }", '[data-mode="dark"] { :root:not(&) { --ink-1: #aaaaaa; } }',
    "@media (prefers-color-scheme: dark) { :root { --ink-1: #aaaaaa; } }"]) {
    write(s.app, OVERRIDES, `${css}\n`);
    const bad = await foundry(s, ["doctor"]);
    assert.equal(bad.code, 1, `${css}: ${bad.out}`);
    assert.match(bad.stdout, /FAIL contrast: theme:calm light: ink-1 on canvas is 2\.\d+:1/, css);
  }
  write(s.app, OVERRIDES, "@media (min-width: 40rem) { :root { --signal: #2d6fd8; } }\n@media (hover: hover) { :root { --on-signal: #e6e6e6; } }\n");
  const media = await foundry(s, ["doctor"]);
  assert.equal(media.code, 1, media.out);
  assert.match(media.stdout, /FAIL contrast: theme:calm light: on-signal on signal is 3\.84:1/, "two media rules that can apply together are judged together");
  write(s.app, OVERRIDES, `${"a{".repeat(100_000)}\n`);
  const deep = await foundry(s, ["doctor", "--ci"]);
  assert.equal(deep.code, 1, deep.out);
  assert.match(deep.stdout, /FAIL contrast: theme:calm: overrides\.css nests blocks deeper than 64 levels/);
  write(s.app, OVERRIDES, '@import "brand.css";\n:root { --signal: #1a4fa0; }\n');
  const imported = await foundry(s, ["doctor"]);
  assert.equal(imported.code, 1, imported.out);
  assert.match(imported.stdout, /FAIL contrast: theme:calm: @import pulls in CSS the contrast gate cannot read/);
});

test("[INV-foundry-cli-lifecycle-23] a release codemod never rewrites the app's overrides.css", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  const mine = ":root {\n  --signal: #1a4fa0;\n}\n";
  write(s.app, OVERRIDES, mine);
  const codemod = "export default function transform(text, { path }) {\n  return path.endsWith(\".css\") ? text.replaceAll(\"#1a4fa0\", \"#000000\") : text;\n}\n";
  const dir = join(s.home, "modules/ui-cards");
  write(dir, "codemods/1.0.0-to-2.0.0.mjs", codemod);
  const m = JSON.parse(read(dir, "module.json"));
  write(dir, "module.json", `${JSON.stringify({ ...m, version: "2.0.0", api: 2 }, null, 2)}\n`);
  write(dir, "CHANGELOG.md", read(dir, "CHANGELOG.md").replace("# Changelog\n\n", "# Changelog\n\n## 2.0.0\n\n- [breaking] new api\n\n"));
  const r = await foundry(s, ["upgrade", "ui-cards", "--major"]);
  assert.equal(r.code, 0, r.out);
  assert.equal(read(s.app, OVERRIDES), mine);

  // The conflict path: a --major upgrade that stops on a conflict stages no overrides.css, and accept never writes it.
  const c = await newApp({ add: ["ui-cards"] });
  write(c.app, OVERRIDES, mine);
  const src = "src/foundry/ui-cards/src/index.ts";
  write(c.app, src, read(c.app, src).replace("`Card ${name}`", "`Tile ${name}`"));
  const kit = join(c.home, "modules/ui-cards");
  write(kit, "codemods/1.0.0-to-2.0.0.mjs", codemod);
  write(kit, "src/index.ts", read(kit, "src/index.ts").replace("`Card ${name}`", "`Card: ${name}`"));
  write(kit, "module.json", `${JSON.stringify({ ...JSON.parse(read(kit, "module.json")), version: "2.0.0", api: 2 }, null, 2)}\n`);
  write(kit, "CHANGELOG.md", read(kit, "CHANGELOG.md").replace("# Changelog\n\n", "# Changelog\n\n## 2.0.0\n\n- [breaking] new api\n\n"));
  const staged = await foundry(c, ["upgrade", "ui-cards", "--major"]);
  assert.equal(staged.code, 3, staged.out);
  assert.equal(read(c.app, OVERRIDES), mine);
  assert.equal(snapshot(join(c.app, ".foundry/upgrade")).some((l) => l.includes("overrides.css")), false, "overrides.css is not staged");
  const file = `.foundry/upgrade/ui-cards/files/${src}`;
  write(c.app, file, read(c.app, file).replace(/^<<<<<<< app\n([\s\S]*?)^=======\n[\s\S]*?^>>>>>>> upstream\n/m, "$1"));
  const accepted = await foundry(c, ["accept", "ui-cards"]);
  assert.equal(accepted.code, 0, accepted.out);
  assert.equal(read(c.app, OVERRIDES), mine, "accept leaves the edited overrides.css alone");
  const pending = JSON.parse(read(c.app, "foundry.lock.json"));
  assert.equal(pending.modules["ui-cards"].version, "2.0.0");
});

test("accept refuses an edited overrides.css in a staged change set and gates a cascade it changes", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  const mine = ":root {\n  --signal: #1a4fa0;\n}\n";
  write(s.app, OVERRIDES, mine);
  const pending = { module: "ui-cards", dest: "src/foundry", from: "1.0.0", to: "1.0.0", entry: readJ(s.app, "foundry.lock.json").modules["ui-cards"], writes: [OVERRIDES], removes: [], conflicts: [], current: { [OVERRIDES]: sha(mine) }, template_files: {}, package: null, notes: [] };
  write(s.app, ".foundry/upgrade/ui-cards/pending.json", JSON.stringify(pending));
  write(s.app, `.foundry/upgrade/ui-cards/files/${OVERRIDES}`, ":root { --ink-1: #eeeeee; }\n");
  const r = await foundry(s, ["accept", "ui-cards"]);
  assert.equal(r.code, 2, r.out);
  assert.match(r.stderr, /overrides\.css is the app's own/);
  assert.equal(read(s.app, OVERRIDES), mine);
  const t = await newApp({ add: ["ui-cards"] });
  const theme = "design/themes/calm.theme.json";
  const weak = JSON.parse(read(t.app, theme));
  weak.color["ink-1"].light = "#eeeeee";
  const original = read(t.app, theme);
  write(t.app, ".foundry/upgrade/ui-cards/pending.json", JSON.stringify({ ...pending, writes: [theme], current: { [theme]: sha(original) } }));
  write(t.app, `.foundry/upgrade/ui-cards/files/${theme}`, JSON.stringify(weak));
  const gated = await foundry(t, ["accept", "ui-cards"]);
  assert.equal(gated.code, 1, gated.out);
  assert.match(gated.stderr, /FND-E032[^\n]*contrast over the final cascade/);
  assert.match(gated.out, /no temporary tree was made/);
  assert.equal(read(t.app, theme), original);
});
