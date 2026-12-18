// Motion: every keyframe has a reduced and a static override, the OS setting caps a stored "full", the JS constants
// equal the CSS, and reduced motion moves nothing (no transform, at most 150ms, no infinite animation).
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { Cascade, REDUCED, env } from "./helpers/cascade.mjs";
import { flatten } from "./helpers/css-model.mjs";
import { CONTRACT, bundle, contractTokensCss, importTs, source } from "./helpers/files.mjs";
import { DURATION, EASE, easeCss } from "../js/index.js";

const page = (...extra) => new Cascade([contractTokensCss(), ...bundle(), ...extra.map((text, i) => ({ name: `app-${i}.css`, text }))]);
const root = (motion) => ({ tag: "html", attrs: motion ? { "data-motion": motion } : {} });
const ms = (t) => (/ms$/.test(t) ? Number(t.slice(0, -2)) : Number(t.slice(0, -1)) * 1000);

/** The element a simple utility selector describes: `.a`, `.a > *` or `.a[data-x="y"]`. */
function elementsFor(selector) {
  const m = /^\.([\w-]+)(?:\[([\w-]+)="([^"]*)"\])?(\s*>\s*\*)?$/.exec(selector);
  if (!m) throw new Error(`no fixture for ${selector}`);
  const own = { tag: "div", classes: [m[1]], attrs: m[2] ? { [m[2]]: m[3] } : {} };
  return m[4] ? [own, { tag: "div" }] : [own];
}

/** Each fd- utility that runs a keyframe, with the keyframe's name. */
function animatedUtilities() {
  const model = flatten([source("css/motion.css")]);
  const names = [...model.keyframes.keys()];
  const out = [];
  for (const r of model.rules) {
    if (r.conds.length || r.layer !== "components") continue;
    for (const d of r.decls.filter((x) => x.prop === "animation" || x.prop === "animation-name")) {
      const name = names.find((n) => d.value.split(/\s+/).includes(n));
      for (const sel of r.selectors) if (name && !sel.startsWith(":root")) out.push({ sel, name });
    }
  }
  return { names, out, model };
}

const CONTEXTS = [
  ["the OS setting", REDUCED, null],
  ["data-motion=reduced", env(), "reduced"],
  ["the OS setting under a stored full", REDUCED, "full"],
];

test("[INV-design-base-css-6] every @keyframes has a reduced and a static override, and no infinite animation survives either", () => {
  const { names, out, model } = animatedUtilities();
  assert.deepEqual(names.sort(), ["fd-fade-in", "fd-fade-up", "fd-marquee", "fd-pulse", "fd-shimmer"]);
  assert.deepEqual([...new Set(out.map((u) => u.name))].sort(), names, "every keyframe is run by a utility, and each is checked");
  const css = page();
  for (const { sel, name } of out) {
    const els = elementsFor(sel);
    const full = [root(null), { tag: "body" }, ...els];
    const infinite = css.computed(full, "animation-iteration-count") === "infinite";
    assert.equal(css.computed(full, "animation-name"), name, `${sel} runs ${name} at full motion`);
    for (const [label, e, attr] of CONTEXTS) {
      const path = [root(attr), { tag: "body" }, ...els];
      const ran = css.computed(path, "animation-name", e);
      if (infinite) {
        assert.equal(ran, "none", `${sel} (infinite) is animation: none under ${label}, not shortened`);
      } else {
        const frames = model.keyframes.get(ran);
        assert.ok(frames, `${sel} under ${label} runs a known keyframe (${ran})`);
        assert.ok(frames.every((f) => f.decls.every((d) => d.prop !== "transform")), `${sel} under ${label}: no transform`);
        assert.ok(ms(css.computed(path, "animation-duration", e)) <= 150, `${sel} under ${label}: at most 150ms`);
        assert.equal(css.computed(path, "animation-iteration-count", e), "1");
      }
    }
    const still = [root("static"), { tag: "body" }, ...els];
    assert.equal(css.computed(still, "animation-name"), "none", `${sel} is animation: none under data-motion=static`);
    assert.equal(css.computed(still, "animation-name", REDUCED), "none");
  }
});

test("[INV-design-base-css-7] the OS reduced-motion setting caps a stored full preference, in the CSS and in the script", async () => {
  const css = page();
  const pulse = (attr) => [root(attr), { tag: "body" }, { tag: "span", classes: ["fd-pulse"] }];
  assert.equal(css.computed(pulse("full"), "animation-name"), "fd-pulse");
  assert.equal(css.computed(pulse("full"), "animation-name", REDUCED), "none");
  assert.equal(css.computed(pulse(null), "animation-name", REDUCED), "none");
  const { resolveMotion } = await import("../js/index.js");
  assert.equal(resolveMotion("full", true), "reduced");
  assert.equal(resolveMotion(null, true), "reduced");
  assert.equal(resolveMotion("static", true), "static");
  assert.equal(resolveMotion("reduced", false), "reduced");
  assert.equal(resolveMotion("bogus", false), "full");
});

test("[INV-design-base-css-8] DURATION and EASE equal the parsed CSS and the contract's MOTION scale", async () => {
  const model = flatten([contractTokensCss(), source("css/motion.css")]);
  const rootVars = new Map();
  for (const r of model.rules) if (r.selectors.includes(":root") && r.conds.length === 0) for (const d of r.decls) rootVars.set(d.prop, d.value);
  const fromCss = {
    fast: rootVars.get("--duration-fast"), base: rootVars.get("--duration-base"), slow: rootVars.get("--duration-slow"),
    reveal: rootVars.get("--fd-duration-reveal"), reduced: rootVars.get("--fd-duration-reduced"), shimmer: rootVars.get("--fd-duration-shimmer"),
    pulse: rootVars.get("--fd-duration-pulse"), marquee: rootVars.get("--fd-duration-marquee"), staggerStep: rootVars.get("--fd-stagger-step"),
  };
  assert.deepEqual(Object.keys(DURATION).sort(), Object.keys(fromCss).sort());
  for (const [k, v] of Object.entries(fromCss)) assert.equal(DURATION[k], ms(v), `DURATION.${k}`);
  const bezier = (v) => /^cubic-bezier\(([^)]*)\)$/.exec(v)[1].split(",").map(Number);
  assert.deepEqual(EASE.standard, bezier(rootVars.get("--ease-standard")));
  assert.deepEqual(EASE.emphasis, bezier(rootVars.get("--ease-emphasis")));
  assert.deepEqual(EASE.outExpo, bezier(rootVars.get("--fd-ease-out-expo")));
  for (const name of Object.keys(EASE)) assert.match(easeCss(name), /^cubic-bezier\(/);
  // The contract is the source of the shared names.
  const { MOTION } = await importTs(join(CONTRACT, "src", "index.ts"));
  assert.equal(DURATION.fast, ms(MOTION["duration-fast"]));
  assert.equal(DURATION.base, ms(MOTION["duration-base"]));
  assert.equal(DURATION.slow, ms(MOTION["duration-slow"]));
  assert.deepEqual(EASE.standard, bezier(MOTION["ease-standard"]));
  assert.deepEqual(EASE.emphasis, bezier(MOTION["ease-emphasis"]));
  assert.ok(DURATION.reduced <= 150);
});

test("[INV-design-base-css-9] reduced motion reveals without a transform, and static shows every reveal at once", () => {
  const css = page();
  const reveal = (attr) => [root(attr), { tag: "body" }, { tag: "section", classes: ["fd-reveal"], attrs: { "data-reveal": "pending" } }];
  assert.match(css.computed(reveal(null), "transform"), /^translateY/);
  for (const [label, e, attr] of CONTEXTS) {
    assert.equal(css.computed(reveal(attr), "transform", e), "none", label);
    assert.equal(css.computed(reveal(attr), "transition-property", e), "opacity", label);
    assert.ok(ms(css.computed(reveal(attr), "transition-duration", e)) <= 150, label);
  }
  for (const e of [env(), REDUCED]) {
    assert.equal(css.computed(reveal("static"), "opacity", e), "1");
    assert.equal(css.computed(reveal("static"), "transform", e), "none");
    assert.equal(css.computed(reveal("static"), "transition-property", e), "none");
  }
  // Printing shows a pending reveal whole.
  assert.equal(css.computed(reveal(null), "opacity", env({ type: "print" })), "1");
  // Without script nothing is pending, so nothing is hidden.
  assert.equal(css.computed([root(null), { tag: "section", classes: ["fd-reveal"] }], "opacity"), null);
  // The contract's own durations follow the stored preference.
  assert.equal(css.computed([root("reduced")], "--duration-base"), "0ms");
  assert.equal(css.computed([root("static")], "--duration-slow"), "0ms");
  assert.equal(css.computed([root(null)], "--duration-slow"), "320ms");
});

test("[INV-design-base-css-10] the blanket stops third-party infinite animations, keeps end events and honours data-motion-keep", () => {
  const app = ".spinner { animation: spin 1s linear infinite; } .fade { transition: opacity 300ms ease; } @layer utilities { .animate-bounce { animation: bounce 1s infinite; } }";
  const css = page(app);
  for (const [label, e, attr] of [...CONTEXTS, ["data-motion=static", env(), "static"]]) {
    for (const cls of ["spinner", "animate-bounce"]) {
      const path = [root(attr), { tag: "body" }, { tag: "div", classes: [cls] }];
      assert.equal(css.computed(path, "animation-iteration-count", e), "1", `${cls} under ${label}`);
      // 0.01ms, never 0 or none: animationend still fires for code that waits on it.
      const d = css.computed(path, "animation-duration", e);
      assert.ok(ms(d) > 0 && ms(d) <= 1, `${cls} duration ${d} under ${label}`);
    }
    const fade = [root(attr), { tag: "body" }, { tag: "div", classes: ["fade"] }];
    assert.ok(ms(css.computed(fade, "transition-duration", e)) <= 1, label);
    assert.equal(css.computed([root(attr), { tag: "body" }, { tag: "div", classes: ["spinner"] }], "animation-iteration-count", e, "before"), "1");
    assert.equal(css.computed([root(attr), { tag: "body" }], "scroll-behavior", e), "auto");
  }
  const kept = [root(null), { tag: "body" }, { tag: "div", classes: ["spinner"], attrs: { "data-motion-keep": "" } }];
  assert.equal(css.computed(kept, "animation-iteration-count", REDUCED), "infinite");
  assert.equal(css.computed([root(null), { tag: "div", classes: ["spinner"] }], "animation-iteration-count"), "infinite");
});
