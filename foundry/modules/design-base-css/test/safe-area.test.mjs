// Safe-area and viewport kit: four insets, dvh after every vh, scroll padding for sticky bars, room for focus rings
// inside scrollers, short landscape phones, and viewport-fit=cover (without it every inset is zero).
import assert from "node:assert/strict";
import { test } from "node:test";
import { Cascade, env, lengthPx } from "./helpers/cascade.mjs";
import { flatten } from "./helpers/css-model.mjs";
import { bundle, contractTokensCss, read } from "./helpers/files.mjs";
import { VIEWPORT_CONTENT, withViewportFit } from "../js/index.js";

const page = (...extra) => new Cascade([contractTokensCss(), ...bundle(), ...extra.map((text, i) => ({ name: `app-${i}.css`, text }))]);
const html = { tag: "html" };
// A landscape phone with the notch on the left and the home indicator at the bottom (simulated insets).
const INSETS = { top: 0, right: 0, bottom: 21, left: 47 };
const measure = (value, insets = INSETS) => lengthPx(value.replace(/env\(safe-area-inset-(top|right|bottom|left),\s*0px\)/g, (_, side) => `${insets[side]}px`));

test("[INV-design-base-css-11] safe-area padding covers all four sides and never undercuts a design minimum", () => {
  const css = page();
  for (const side of ["top", "right", "bottom", "left"]) {
    assert.equal(css.computed([html], `--fd-safe-${side}`), `env(safe-area-inset-${side}, 0px)`);
    const path = [html, { tag: "div", classes: [`fd-p${side[0]}-safe`] }];
    assert.equal(measure(css.computed(path, `padding-${side}`)), INSETS[side], side);
  }
  const both = [html, { tag: "div", classes: ["fd-px-safe"] }];
  assert.equal(measure(css.computed(both, "padding-left")), 47);
  assert.equal(measure(css.computed(both, "padding-right")), 0);
  const padded = page(".bar { --fd-pad: 16px; }");
  const bar = [html, { tag: "nav", classes: ["bar", "fd-pb-safe", "fd-px-safe"] }];
  assert.equal(measure(padded.computed(bar, "padding-bottom")), 21, "the inset wins when larger");
  assert.equal(measure(padded.computed(bar, "padding-right")), 16, "the design minimum wins when larger");
  assert.equal(measure(padded.computed(bar, "padding-bottom"), { top: 0, right: 0, bottom: 0, left: 0 }), 16);
  // The skip link clears the notch too.
  const skip = [html, { tag: "a", classes: ["fd-skip-link"], states: ["focus", "focus-visible"] }];
  assert.equal(measure(css.computed(skip, "left")), 47 + 8);
});

test("[INV-design-base-css-12] every vh height is followed by its dvh line in the same rule", () => {
  const model = flatten(bundle());
  let seen = 0;
  for (const r of model.rules) {
    r.decls.forEach((d, i) => {
      if (!/(^|[^a-z])vh\b/.test(d.value)) return;
      seen += 1;
      const later = r.decls.slice(i + 1).find((x) => x.prop === d.prop);
      assert.ok(later && later.value === d.value.replace(/(\d)vh\b/g, "$1dvh"), `${r.selectors.join(", ")} { ${d.prop}: ${d.value} } has no dvh line after it`);
    });
  }
  assert.ok(seen >= 3, "body, .fd-min-h-screen-safe and .fd-h-screen-safe");
  const css = page();
  assert.equal(css.computed([html, { tag: "main", classes: ["fd-min-h-screen-safe"] }], "min-height"), "100dvh");
  assert.equal(css.computed([html, { tag: "main", classes: ["fd-h-screen-safe"] }], "height"), "100dvh");
});

test("[INV-design-base-css-13] scroll padding keeps anchors below a sticky header and above a bottom bar", () => {
  const css = page(":root { --fd-header-h: 64px; --fd-footer-h: 56px; }");
  assert.equal(measure(css.computed([html], "scroll-padding-top"), { top: 44, right: 0, bottom: 34, left: 0 }), 108);
  assert.equal(measure(css.computed([html], "scroll-padding-bottom"), { top: 44, right: 0, bottom: 34, left: 0 }), 90);
  assert.equal(measure(page().computed([html], "scroll-padding-top")), 0, "nothing without a header");
  const pane = [html, { tag: "div", classes: ["fd-scroll-pad-header"] }];
  assert.equal(measure(css.computed(pane, "scroll-padding-top"), { top: 44, right: 0, bottom: 0, left: 0 }), 108);
});

test("[INV-design-base-css-14] a scroller with fd-ring-room has room for the whole focus ring of its children", () => {
  for (const app of ["", ":root { --fd-focus-width: 4px; --fd-focus-offset: 3px; }", ":root { --fd-focus-width: 1px; }"]) {
    const css = page(app);
    const strip = { tag: "div", classes: ["fd-ring-room"] };
    const child = { tag: "a", states: ["focus-visible"] };
    const room = lengthPx(css.computed([html, strip], "padding"));
    const ring = lengthPx(css.computed([html, strip, child], "outline-width")) + lengthPx(css.computed([html, strip, child], "outline-offset"));
    assert.ok(room >= ring, `room ${room}px for a ${ring}px ring (${app || "defaults"})`);
  }
});

test("[INV-design-base-css-15] short landscape phones hide and unstick bars; portrait and desktop do not", () => {
  const css = page();
  const hide = [html, { tag: "div", classes: ["fd-short-hide"] }];
  const unstick = [html, { tag: "header", classes: ["fd-short-static"] }];
  assert.equal(css.computed(hide, "display", env({ width: 844, height: 390, pointer: "coarse", hover: "none" })), "none");
  assert.equal(css.computed(unstick, "position", env({ width: 568, height: 320, pointer: "coarse", hover: "none" })), "static");
  for (const e of [env({ width: 390, height: 844 }), env({ width: 320, height: 568 }), env(), env({ width: 1024, height: 600 })]) {
    assert.equal(css.computed(hide, "display", e), null, `${e.width}x${e.height}`);
  }
});

test("[INV-design-base-css-16] the viewport is cover-fit everywhere, without zoom limits", () => {
  assert.match(VIEWPORT_CONTENT, /(^|,)\s*viewport-fit=cover\s*(,|$)/);
  assert.equal(withViewportFit(""), "width=device-width, initial-scale=1, viewport-fit=cover");
  assert.equal(withViewportFit("width=device-width, viewport-fit=contain"), "width=device-width, viewport-fit=cover, initial-scale=1");
  assert.equal(withViewportFit("width=device-width,initial-scale=1,interactive-widget=resizes-content"), "width=device-width, initial-scale=1, interactive-widget=resizes-content, viewport-fit=cover");
  for (const v of ["", "width=600", "initial-scale=2", VIEWPORT_CONTENT]) assert.doesNotMatch(withViewportFit(v), /user-scalable|maximum-scale/);
  // The example page carries it (the brief's example-app check).
  const metas = [...read("specimens.html").matchAll(/<meta\s+name="viewport"\s+content="([^"]*)"/g)];
  assert.equal(metas.length, 1);
  assert.match(metas[0][1], /viewport-fit=cover/);
  assert.doesNotMatch(metas[0][1], /user-scalable|maximum-scale/);
});
