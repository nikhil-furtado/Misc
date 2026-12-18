// The module inside a Tailwind v4 build (the pinned compiler, offline): outline-none cannot remove the ring, the
// variants of tailwind.css are emitted, and Tailwind's own infinite animations stop under reduced motion.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Cascade, PHONE, REDUCED, env, lengthPx } from "./helpers/cascade.mjs";
import { flatten } from "./helpers/css-model.mjs";
import { buildTailwind, contractTokensCss, tailwindVersion } from "./helpers/files.mjs";

const version = tailwindVersion();
const skip = version ? false : "tailwindcss v4 is not installed (set FOUNDRY_TAILWIND_DIR)";
const ENTRY = '@import "tailwindcss";\n@import "./index.css";\n@import "./tailwind.css";\n';
const CANDIDATES = ["outline-none", "focus-visible:outline-2", "focus-visible:outline-offset-4", "animate-spin", "animate-pulse", "animate-ping", "short:hidden", "reduced:animate-none", "motion-static:hidden", "text-sm", "min-h-8", "hover:underline"];
const compiled = async (entry = ENTRY) => new Cascade([contractTokensCss(), { name: "app.css", text: await buildTailwind(entry, CANDIDATES) }]);
const html = (attrs = {}) => ({ tag: "html", attrs });
const body = { tag: "body" };

test("[INV-design-base-css-24] with Tailwind, outline-none focus-visible:outline-2 still draws a solid ring, and the repair is outside every layer", { skip }, async () => {
  const css = await compiled();
  const focused = [html(), body, { tag: "button", classes: ["outline-none", "focus-visible:outline-2"], states: ["focus", "focus-visible"] }];
  assert.equal(css.computed(focused, "outline-style"), "solid");
  assert.equal(css.computed(focused, "outline-color"), css.computed([html()], "--ring"));
  assert.ok(lengthPx(css.computed(focused, "outline-width")) >= 2);
  // The repair alone does it, without the base layer's !important longhands.
  const repairOnly = await compiled('@import "tailwindcss";\n@import "./focus.css";\n');
  assert.equal(repairOnly.computed(focused, "outline-style"), "solid");
  const neither = await compiled('@import "tailwindcss";\n');
  assert.equal(neither.computed(focused, "outline-style"), "none", "without the repair Tailwind draws nothing");
  // Position: unlayered, after the utilities layer (the one that holds outline-none).
  const model = flatten([{ name: "app.css", text: await buildTailwind(ENTRY, CANDIDATES) }]);
  const repair = model.rules.filter((r) => r.decls.some((d) => d.prop === "--tw-outline-style" && d.value === "solid") && r.selectors.includes(":focus-visible"));
  assert.equal(repair.length, 1);
  assert.equal(repair[0].layer, null);
  const lastUtility = Math.max(...model.rules.filter((r) => r.layer === "utilities").map((r) => r.order));
  assert.ok(repair[0].order > lastUtility);
});

test("[INV-design-base-css-25] the Tailwind entry emits short:, reduced: and motion-static: with the plain-CSS conditions", { skip }, async () => {
  const css = await compiled();
  const el = (cls, attrs) => [html(attrs), body, { tag: "div", classes: [cls] }];
  assert.equal(css.computed(el("short:hidden"), "display", env({ width: 844, height: 390 })), "none");
  assert.equal(css.computed(el("short:hidden"), "display", env({ width: 390, height: 844 })), null);
  assert.equal(css.computed(el("reduced:animate-none"), "animation-name", REDUCED), "none");
  assert.equal(css.computed(el("reduced:animate-none", { "data-motion": "reduced" }), "animation-name"), "none");
  assert.equal(css.computed(el("reduced:animate-none", { "data-motion": "static" }), "animation-name"), "none");
  assert.equal(css.computed(el("reduced:animate-none"), "animation-name"), null);
  assert.equal(css.computed(el("motion-static:hidden", { "data-motion": "static" }), "display"), "none");
  assert.equal(css.computed(el("motion-static:hidden", { "data-motion": "reduced" }), "display"), null);
  // Hover utilities stay Tailwind's own (v4 already wraps them in (hover: hover)).
  assert.equal(css.computed([html(), body, { tag: "a", classes: ["hover:underline"], states: ["hover"] }], "text-decoration-line", PHONE), null);
});

test("[INV-design-base-css-26] with Tailwind, animate-spin, pulse and ping run once under reduced motion and fields keep 16px", { skip }, async () => {
  const css = await compiled();
  for (const cls of ["animate-spin", "animate-pulse", "animate-ping"]) {
    const path = (attrs) => [html(attrs), body, { tag: "div", classes: [cls] }];
    assert.equal(css.computed(path(), "animation-iteration-count"), "infinite", `${cls} at full motion`);
    assert.equal(css.computed(path(), "animation-iteration-count", REDUCED), "1", `${cls} under the OS setting`);
    assert.equal(css.computed(path({ "data-motion": "reduced" }), "animation-iteration-count"), "1");
    assert.equal(css.computed(path({ "data-motion": "static" }), "animation-iteration-count"), "1");
  }
  const input = [html(), body, { tag: "input", classes: ["text-sm", "min-h-8"] }];
  assert.ok(lengthPx(css.computed(input, "font-size", PHONE)) >= 16);
  assert.ok(lengthPx(css.computed(input, "min-height", PHONE)) >= 44);
  assert.equal(lengthPx(css.computed(input, "font-size")), 14);
  assert.ok(version.startsWith("4."));
});
