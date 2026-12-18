// The contrast gate's reading time: ascending sizes, so a quadratic regression fails fast on the small size's budget.
import test from "node:test";
import assert from "node:assert/strict";
import { gateCascade } from "../src/contrast.mjs";

test("the gate's time grows linearly with the declarations in overrides.css (ascending sizes, so a regression fails fast)", () => {
  const theme = { id: "calm", modes: { light: { default: true } }, color: { canvas: { light: "#ffffff" }, "ink-1": { light: "#111111" } } };
  const css = (n) => Array.from({ length: n }, (_, i) => `:root:root { --x${i}: #111111; --ink-1: #10101${i % 10}; }`).join("\n");
  const time = (n) => { const t = performance.now(); assert.equal(gateCascade(theme, css(n)).ok, true); return performance.now() - t; };
  const small = time(2000);
  assert.ok(small < 2000, `2,000 rules took ${Math.round(small)} ms`);
  const big = time(16_000); // 8x the rules: about 8x the time when linear, 64x when quadratic
  assert.ok(big < Math.max(30 * small, 1500), `16,000 rules took ${Math.round(big)} ms against ${Math.round(small)} ms for 2,000`);
});

test("nested rules are read in linear time too: a declaration is tried only where one can start (ascending sizes)", () => {
  const theme = { id: "calm", modes: { light: { default: true } }, color: { canvas: { light: "#ffffff" }, "ink-1": { light: "#111111" } } };
  const css = (n) => `:root:root { ${"a:b{} ".repeat(n)}--ink-1: #101010; }\n@media all { ${"a{} ".repeat(n)}}\nb { ${"a{} ".repeat(n)}}\n`;
  const time = (n) => { const t = performance.now(); assert.equal(gateCascade(theme, css(n)).ok, true); return performance.now() - t; };
  const small = time(1000);
  assert.ok(small < 2000, `1,000 nested rules took ${Math.round(small)} ms`);
  const big = time(8000); // 8x the rules: about 8x the time when linear, 64x when quadratic
  assert.ok(big < Math.max(30 * small, 1500), `8,000 nested rules took ${Math.round(big)} ms against ${Math.round(small)} ms for 1,000`);
});
