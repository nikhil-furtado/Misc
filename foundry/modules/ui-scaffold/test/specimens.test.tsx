// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { configureAxe } from "vitest-axe";
import { afterEach, describe, expect, it } from "vitest";
import { FOUNDRY_PLAIN, MODES } from "../../design-tokens-contract/src";
import * as ui from "../src/index";
import { specimens } from "../specimens";

// Colour contrast is proven by the token pair gate and the real-browser pass, not in jsdom.
const axe = configureAxe({ rules: { "color-contrast": { enabled: false } } });
const THEMES = [FOUNDRY_PLAIN.id];

afterEach(cleanup);

describe("specimens", () => {
  it("[INV-ui-scaffold-11] every specimen state renders in every theme and mode with no serious or critical axe violation", async () => {
    let runs = 0;
    for (const theme of THEMES) {
      for (const mode of MODES) {
        for (const s of specimens) {
          for (const state of s.states) {
            const { container, unmount } = render(
              <div data-theme={theme} data-mode={mode} className={mode === "dark" ? "dark" : "theme-light"}>
                {state.render()}
              </div>,
            );
            const result = await axe(container);
            const bad = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${s.export} / ${state.name} / ${theme} ${mode}: ${v.id}`);
            expect(bad).toEqual([]);
            unmount();
            runs += 1;
          }
        }
      }
    }
    expect(runs).toBe(THEMES.length * MODES.length * specimens.reduce((n, s) => n + s.states.length, 0));
  });

  it("covers every component and hook the barrel exports, each with at least one state", () => {
    const shown = new Set(specimens.map((s) => s.export));
    const needed = Object.entries(ui)
      .filter(([name, value]) => (typeof value === "function" || typeof value === "object") && /^(?:[A-Z][a-z]|use[A-Z])/.test(name) && name !== "CONTRACT_SCALE")
      .map(([name]) => name);
    expect(needed.length).toBeGreaterThanOrEqual(10);
    expect(needed.filter((n) => !shown.has(n))).toEqual([]);
    for (const s of specimens) expect(s.states.length).toBeGreaterThan(0);
  });
});
