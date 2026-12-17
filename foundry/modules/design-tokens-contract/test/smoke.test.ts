import { describe, expect, it } from "vitest";
import {
  BREAKPOINTS,
  CONTRACT_VERSION,
  DENSITY,
  FONT_ROLES,
  MOTION,
  RADIUS,
  SPACE,
  TOKEN_ROLES,
  TYPE_STEPS,
  Z,
  checkPairs,
  resolveTheme,
  FOUNDRY_PLAIN,
  type Mode,
  type PairRow,
  type ThemeTokens,
} from "../src/index";
import { runUsage } from "../examples/usage";

describe("smoke", () => {
  it("the usage example gates the reference theme and reads roles and scales as variables", () => {
    const r = runUsage();
    expect(r.gate.ok).toBe(true);
    expect(r.gate.modes.map((m) => m.mode)).toEqual(["light", "dark"]);
    expect(r.dark.canvas).toBe(FOUNDRY_PLAIN.color.canvas?.dark);
    expect(r.css).toBe("padding: var(--space-s); color: var(--ink-2); border-color: var(--line-1);");
    expect(r.tooltip).toContain("bg-surface-inverse");
    expect(r.cardConflict).toBe(true);
  });

  it("the scales are plain data in the documented shape", () => {
    expect(CONTRACT_VERSION).toBe(1);
    expect(Object.keys(SPACE)).toEqual(["3xs", "2xs", "xs", "s", "m", "l", "xl", "2xl", "3xl"]);
    expect(Object.keys(TYPE_STEPS)).toContain("display-xl");
    expect(Object.keys(FONT_ROLES).sort()).toEqual(["display", "mono", "ui"]);
    expect(RADIUS.card).toBe("var(--radius-md)");
    expect(Object.keys(DENSITY)).toEqual(["compact", "default", "comfortable"]);
    expect(MOTION["duration-base"]).toBe("200ms");
    expect(Object.values(Z)).toEqual([...Object.values(Z)].sort((a, b) => a - b));
    expect(Object.values(BREAKPOINTS).every((v) => /^[0-9]+rem$/.test(v))).toBe(true);
  });

  it("checkPairs takes a custom table for an app's own rows", () => {
    const mode: Mode = "light";
    const tokens: ThemeTokens = resolveTheme(FOUNDRY_PLAIN, mode);
    const rows: PairRow[] = [{ fg: "ink-2", bg: "surface-2", min: 4.5, purpose: "secondary text in a toolbar" }];
    const [res] = checkPairs(tokens, { pairs: rows });
    expect(res!.ok).toBe(true);
    expect(TOKEN_ROLES).toHaveLength(60);
  });
});
