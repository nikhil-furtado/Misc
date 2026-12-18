// The contrast gate of design-tokens-build reads the module's stylesheets with the built theme: they must stay inside
// the plain CSS it measures, declare no colour of their own, and keep the unlayered focus-ring rule it asks for.
import assert from "node:assert/strict";
import { test } from "node:test";
import { bundle, builtTheme, read } from "./helpers/files.mjs";

const IGNORE = [{ selector: "@import", reason: "index.css lists its parts; the parts are gated themselves" }];
const gate = async (extra = []) => {
  const { build, css, manifest } = await builtTheme();
  return build.gateCss([{ name: "tokens.css", text: css }, ...bundle(), ...extra], manifest, { focusRing: true, ignore: IGNORE });
};

test("[INV-design-base-css-22] the contrast gate passes over every gated stylesheet and fails when one adds a colour token", async () => {
  const ok = await gate();
  assert.deepEqual(ok.problems, []);
  assert.equal(ok.ok, true);
  assert.ok(ok.pairs.length > 0, "pairs were measured");
  // The gate is not passing by not reading: a colour token added to a part fails it.
  const added = await gate([{ name: "extra.css", text: "@layer components { :root { --fd-accent: #ff6a00; } }" }]);
  assert.equal(added.ok, false);
  // Nor without the focus-ring repair (it asks for the unlayered rule).
  const { build, css, manifest } = await builtTheme();
  const withoutRepair = build.gateCss([{ name: "tokens.css", text: css }, ...bundle().filter((s) => s.name !== "css/focus.css")], manifest, { focusRing: true, ignore: IGNORE });
  assert.equal(withoutRepair.ok, false);
});

test("[INV-design-base-css-23] no stylesheet writes a literal colour, an @apply, a CDN or a non-prefixed class or property", () => {
  const SYSTEM = /^(Canvas|CanvasText|LinkText|VisitedText|ActiveText|ButtonFace|ButtonText|ButtonBorder|Field|FieldText|Highlight|HighlightText|SelectedItem|SelectedItemText|Mark|MarkText|GrayText|AccentColor|AccentColorText)$/;
  const OWN_VARS = new Set(["--tw-outline-style", "--duration-fast", "--duration-base", "--duration-slow"]);
  for (const { name, text } of [...bundle(), { name: "css/tailwind.css", text: read("css/tailwind.css") }]) {
    const code = text.replace(/\/\*[\s\S]*?\*\//g, "");
    assert.doesNotMatch(code, /#[0-9a-f]{3,8}\b/i, `${name}: hex colour`);
    assert.doesNotMatch(code, /\b(rgba?|hsla?|oklch|oklab|lab|lch|hwb|color-mix|light-dark)\(/i, `${name}: colour function`);
    for (const m of code.matchAll(/([\w-]+)\s*:\s*([^;{}]+)/g)) assert.doesNotMatch(m[2], /(^|[\s,(])(white|black|red|blue|green|gray|grey|orange|yellow|purple)(?=$|[\s,)])/i, `${name}: named colour in ${m[1]}`);
    assert.doesNotMatch(code, /@apply|@tailwind\b|cdn\.|https?:\/\//, `${name}: @apply, @tailwind or a remote URL`);
    for (const m of code.matchAll(/(?:^|[\s{;])(--[\w-]+)\s*:/g)) assert.ok(m[1].startsWith("--fd-") || OWN_VARS.has(m[1]), `${name}: ${m[1]} needs the fd- prefix`);
    const selectorsOnly = code.replace(/"[^"]*"|'[^']*'/g, '""').replace(/[\d]\.[\d]/g, "0");
    for (const m of selectorsOnly.matchAll(/\.(-?[a-z_][\w-]*)/gi)) assert.ok(m[1].startsWith("fd-"), `${name}: .${m[1]} needs the fd- prefix`);
    for (const m of code.matchAll(/:\s*([A-Za-z]+)\s*(?:!important)?\s*[;}]/g)) {
      if (/^[A-Z]/.test(m[1])) assert.match(m[1], SYSTEM, `${name}: ${m[1]} is a system colour keyword`);
    }
  }
  // The scripts are vanilla: no import from outside the module, no framework.
  for (const file of ["index", "motion", "reveal", "skip-link", "viewport", "print"]) {
    const code = read(`js/${file}.js`);
    for (const m of code.matchAll(/(?:import|export)[^"';]*from\s*["']([^"']+)["']/g)) assert.match(m[1], /^\.\/[\w-]+\.js$/, `js/${file}.js imports ${m[1]}`);
    assert.doesNotMatch(code, /@(?:type|param|returns|typedef)\s*\{[^}]*\bany\b|\{\s*\*\s*\}/, `js/${file}.js: an any or * type`);
  }
});
