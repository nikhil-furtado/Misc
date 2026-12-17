// Themes and overrides: the app's overrides.css survives every upgrade byte for byte, and the contrast gate judges the
// final cascade (the theme copy overlaid with overrides.css), in upgrade and in doctor.
import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { foundry, newApp, read, readJ, snapshot, write } from "./helpers.mjs";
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
  assert.equal(gateCascade(weak, ":root {\n  --color-ink-2: var(--ink-1);\n  --ink-1: #202020;\n}").ok, true);
  assert.equal(gateCascade(theme, ":root { --ink-2: nonsense; }").ok, false, "an unreadable colour fails closed");
  assert.equal(gateCascade(theme, "[data-mode=dark] { --ink-2: #c8c8c8; }").ok, true, "a dark-only override does not touch light");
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

test("doctor fails on a contrast pair the overrides break", async () => {
  const s = await newApp();
  assert.equal((await foundry(s, ["doctor"])).code, 0);
  write(s.app, OVERRIDES, ":root { --ink-1: #eeeeee; }\n");
  const r = await foundry(s, ["doctor"]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.stdout, /FAIL contrast: theme:calm light: ink-1 on canvas/);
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
});
