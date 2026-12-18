// The base layer: focus ring, focus-ring repair position, coarse-pointer targets and fonts, hover isolation, reset.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Cascade, PHONE, env, lengthPx } from "./helpers/cascade.mjs";
import { flatten } from "./helpers/css-model.mjs";
import { bundle, contractTokensCss, read } from "./helpers/files.mjs";

const html = { tag: "html" };
const body = { tag: "body" };
const page = (...extra) => new Cascade([contractTokensCss(), ...bundle(), ...extra.map((text, i) => ({ name: `app-${i}.css`, text }))]);

// What apps and libraries write to remove an outline: a component reset, Tailwind's outline-none and outline-0 in the
// utilities layer, and an unlayered !important override (the strongest thing an app usually writes).
const ADVERSARY = `
@layer components { .btn:focus-visible { outline: none; outline-offset: 0; } }
@layer utilities { .outline-none { --tw-outline-style: none; outline-style: none; } .outline-0 { outline-width: 0px; } .outline-transparent { outline-color: transparent; } }
.kill:focus-visible { outline-style: none !important; outline-width: 0 !important; outline-color: transparent !important; outline-offset: 0 !important; }
`;

test("[INV-design-base-css-1] the focus ring is solid, opaque, at least 2px and 2px out, and nothing an app writes removes it", () => {
  const css = page(ADVERSARY);
  const ring = css.computed([html], "--ring");
  assert.match(ring ?? "", /^#[0-9a-f]{6}$/i, "the contract's ring is an opaque colour");
  const focused = [html, body, { tag: "button", classes: ["btn", "outline-none", "outline-0", "outline-transparent", "kill"], states: ["focus", "focus-visible"] }];
  assert.equal(css.computed(focused, "outline-style"), "solid");
  assert.equal(css.computed(focused, "outline-color"), ring);
  assert.ok(lengthPx(css.computed(focused, "outline-width")) >= 2);
  assert.equal(lengthPx(css.computed(focused, "outline-offset")), 2);
  for (const prop of ["outline-style", "outline-color", "outline-width", "outline-offset"]) {
    const w = css.winner(focused, prop);
    assert.equal(w.layer, "base", `${prop} comes from the base layer`);
    assert.equal(w.important, true, `${prop} is !important`);
  }
  // A wider design ring is allowed; a thinner one is floored at 2px.
  assert.equal(lengthPx(page(":root { --fd-focus-width: 3px; }").computed(focused.slice(0, 2).concat({ tag: "a", states: ["focus-visible"] }), "outline-width")), 3);
  assert.equal(lengthPx(page(":root { --fd-focus-width: 1px; }").computed([html, { tag: "a", states: ["focus-visible"] }], "outline-width")), 2);
  // In forced colours the ring takes the system highlight; without focus there is no ring from this module.
  assert.equal(css.computed(focused, "outline-color", env({ "forced-colors": "active" })), "Highlight");
  assert.equal(css.computed([html, body, { tag: "a" }], "outline-style"), null);
  // The dark scope's ring is opaque too.
  assert.match(css.computed([{ tag: "html", attrs: { "data-mode": "dark" } }], "--ring") ?? "", /^#[0-9a-f]{6}$/i);
});

test("[INV-design-base-css-2] the --tw-outline-style repair is unlayered and comes after the last @layer block", () => {
  const model = flatten(bundle());
  const repair = model.rules.filter((r) => r.decls.some((d) => d.prop === "--tw-outline-style"));
  assert.equal(repair.length, 1);
  const [rule] = repair;
  assert.deepEqual(rule.selectors, [":focus-visible"]);
  assert.equal(rule.layer, null, "unlayered");
  assert.deepEqual(rule.conds, [], "not inside @media or @supports");
  assert.equal(rule.decls.find((d) => d.prop === "--tw-outline-style").value, "solid");
  const lastLayered = Math.max(...model.rules.filter((r) => r.layer !== null).map((r) => r.order));
  assert.ok(rule.order > lastLayered, "after every layered rule");
  // index.css imports focus.css last, and focus.css holds nothing but the repair.
  const imports = [...read("css/index.css").matchAll(/@import\s+"([^"]+)"/g)].map((m) => m[1]);
  assert.equal(imports.at(-1), "./focus.css");
  assert.doesNotMatch(read("css/focus.css").replace(/\/\*[\s\S]*?\*\//g, ""), /@layer|@media|@supports/);
  // Unlayered normal beats Tailwind's layered outline-none on a focused element.
  const css = page(ADVERSARY);
  assert.equal(css.computed([html, { tag: "button", classes: ["outline-none"], states: ["focus-visible"] }], "--tw-outline-style"), "solid");
  assert.equal(css.computed([html, { tag: "button", classes: ["outline-none"] }], "--tw-outline-style"), "none");
});

test("[INV-design-base-css-3] on a coarse pointer, buttons and fields are at least 44px and fields compute at least 16px text", () => {
  const app = "@layer utilities { .text-sm { font-size: 0.875rem; } .h-8 { min-height: 2rem; } .px-1 { padding: 0.25rem; } }";
  const css = page(app);
  const controls = [
    { tag: "button", classes: ["h-8"] },
    { tag: "input", attrs: { type: "text" }, classes: ["text-sm"] },
    { tag: "input", classes: ["text-sm"] },
    { tag: "input", attrs: { type: "email" }, classes: ["text-sm"] },
    { tag: "select", classes: ["text-sm"] },
    { tag: "textarea", classes: ["text-sm"] },
    { tag: "summary" },
    { tag: "div", attrs: { role: "button" } },
  ];
  for (const el of controls) {
    const path = [html, body, el];
    assert.ok(lengthPx(css.computed(path, "min-height", PHONE)) >= 44, `${el.tag} min-height`);
  }
  for (const el of controls.filter((e) => ["input", "select", "textarea"].includes(e.tag))) {
    assert.ok(lengthPx(css.computed([html, body, el], "font-size", PHONE)) >= 16, `${el.tag} font-size`);
  }
  assert.ok(lengthPx(css.computed([html, body, { tag: "button" }], "min-width", PHONE)) >= 44);
  // A larger design target grows it; a smaller one cannot shrink it below 44px.
  assert.equal(lengthPx(page(":root { --fd-target-min: 48px; }").computed([html, body, { tag: "button" }], "min-height", PHONE)), 48);
  assert.equal(lengthPx(page(":root { --fd-target-min: 24px; }").computed([html, body, { tag: "button" }], "min-height", PHONE)), 44);
  // A textarea's own min-h-* still sets its height (its floor is not !important).
  assert.equal(lengthPx(page("@layer utilities { .min-h-32 { min-height: 8rem; } }").computed([html, body, { tag: "textarea", classes: ["min-h-32"] }], "min-height", PHONE)), 128);
  // Checkboxes and radios are sized by their label; a desktop mouse gets no floor at all.
  assert.equal(css.computed([html, body, { tag: "input", attrs: { type: "checkbox" } }], "min-height", PHONE), null);
  assert.equal(css.computed([html, body, { tag: "button" }], "min-height"), null);
  assert.equal(lengthPx(css.computed([html, body, { tag: "input", classes: ["text-sm"] }], "font-size")), 14);
});

test("[INV-design-base-css-4] every :hover rule sits inside (hover: hover) and (pointer: fine)", () => {
  const model = flatten(bundle());
  const hovers = model.rules.filter((r) => r.selectors.some((s) => s.includes(":hover")));
  assert.ok(hovers.length > 0, "the marquee pause is a hover rule");
  for (const r of hovers) {
    assert.ok(r.conds.some((c) => /\(hover:\s*hover\)/.test(c) && /\(pointer:\s*fine\)/.test(c)), `${r.selectors.join(", ")} in ${r.file}`);
  }
  // So a tap on a phone never leaves a marquee paused.
  const css = page();
  const marquee = [html, body, { tag: "div", classes: ["fd-marquee"], states: ["hover"] }];
  assert.notEqual(css.computed(marquee, "animation-play-state", PHONE), "paused");
  assert.equal(css.computed(marquee, "animation-play-state"), "paused");
});

test("[INV-design-base-css-5] the reset reads contract roles and hides [hidden] but not hidden=until-found", () => {
  const css = page();
  assert.equal(css.computed([html], "box-sizing"), "border-box");
  assert.equal(css.computed([html, body], "margin"), "0");
  assert.equal(css.computed([html, body], "background-color"), css.computed([html], "--canvas"));
  assert.equal(css.computed([html, body], "color"), css.computed([html], "--ink-1"));
  assert.equal(css.computed([html, body], "font-family"), css.computed([html], "--font-ui"));
  assert.equal(css.computed([html, body, { tag: "p" }], "color"), css.computed([html], "--ink-1"), "inherited");
  assert.equal(css.computed([html, body, { tag: "img" }], "max-width"), "100%");
  assert.equal(css.computed([html, body, { tag: "div", attrs: { hidden: "" } }], "display"), "none");
  assert.equal(css.computed([html, body, { tag: "div", attrs: { hidden: "until-found" } }], "display"), null);
  // The body's height: the dvh line comes after the vh fallback in the same rule.
  const bodyRule = flatten(bundle()).rules.find((r) => r.selectors.includes("body") && r.decls.some((d) => d.prop === "min-height"));
  assert.deepEqual(bodyRule.decls.filter((d) => d.prop === "min-height").map((d) => d.value), ["100vh", "100dvh"]);
});
