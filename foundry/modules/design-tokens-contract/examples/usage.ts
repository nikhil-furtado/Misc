// The one usage snippet: gate a theme against the contract, read a role and a scale as CSS, pick an overlay recipe,
// and check a card for the one-edge rule. Pure and offline.
import {
  FOUNDRY_PLAIN,
  OVERLAY_STYLES,
  borderShadowConflict,
  gateTheme,
  resolveTheme,
  scaleVar,
  shadowAlpha,
  tokenVar,
  type GateReport,
  type ThemeTokens,
} from "../src/index";

export function runUsage(): { gate: GateReport; dark: ThemeTokens; css: string; tooltip: string; cardConflict: boolean } {
  // 1. A theme file is complete and measured before it ships: every pairs row, glass text and the chart palette.
  const gate = gateTheme(FOUNDRY_PLAIN);
  if (!gate.ok) throw new Error(gate.problems.join("\n"));

  // 2. Components read roles and scales through variables, never values, so a mode scope flips them all.
  const dark = resolveTheme(FOUNDRY_PLAIN, "dark");
  const css = `padding: var(${scaleVar("space", "s")}); color: ${tokenVar("ink-2")}; border-color: ${tokenVar("line-1")};`;

  // 3. Overlays share one recipe; an in-flow card carries a border OR a visible shadow, never both.
  const tooltip = OVERLAY_STYLES.tooltip;
  const cardConflict = borderShadowConflict(1, shadowAlpha("0 1px 2px rgba(0, 0, 0, 0.06)"));
  return { gate, dark, css, tooltip, cardConflict };
}
