import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FOUNDRY_PLAIN, ThemeContractError, TOKEN_ROLES, resolveTheme, themeProblems } from "../src/index";
import { COLOR_VALUE, declaredModes, isColorValue } from "../src/theme";
import { hasSchema, moduleText, schemaPath } from "./helpers/files";

const clone = (): Record<string, unknown> & { color: Record<string, Record<string, string>>; modes: Record<string, object> } =>
  structuredClone(FOUNDRY_PLAIN);

describe("theme completeness", () => {
  it("the reference theme conforms and resolves every role in both modes", () => {
    expect(themeProblems(FOUNDRY_PLAIN)).toEqual([]);
    expect(declaredModes(FOUNDRY_PLAIN)).toEqual(["light", "dark"]);
    for (const mode of ["light", "dark"] as const) {
      const t = resolveTheme(FOUNDRY_PLAIN, mode);
      expect(Object.keys(t)).toEqual([...TOKEN_ROLES]);
      expect(Object.isFrozen(t)).toBe(true);
    }
    expect(JSON.parse(moduleText("themes/foundry-plain.theme.json"))).toEqual(FOUNDRY_PLAIN);
  });

  it("the reference theme is frozen at every depth", () => {
    const signal = FOUNDRY_PLAIN.color.signal as { light?: string };
    expect(Object.isFrozen(FOUNDRY_PLAIN.color)).toBe(true);
    expect(Object.isFrozen(signal)).toBe(true);
    expect(Object.isFrozen(FOUNDRY_PLAIN.modes)).toBe(true);
    const before = signal.light;
    expect(() => {
      "use strict";
      signal.light = "#ff0000";
    }).toThrow(TypeError);
    expect(signal.light).toBe(before);
  });

  it("[INV-design-tokens-contract-9] a theme missing a role in a declared mode, or carrying a mode it does not declare, is rejected", () => {
    const missing = clone();
    delete missing.color["ink-3"]!["dark"];
    expect(themeProblems(missing)).toEqual(["role ink-3 is missing in dark"]);
    expect(() => resolveTheme(missing, "light")).toThrow(ThemeContractError);

    const gone = clone();
    delete gone.color["on-state"];
    expect(themeProblems(gone)).toEqual(["role on-state is missing"]);

    const lightOnly = clone();
    lightOnly.modes = { light: { default: true, forced: true } };
    expect(themeProblems(lightOnly)).toHaveLength(TOKEN_ROLES.length);
    expect(themeProblems(lightOnly)[0]).toBe("role canvas has a dark value but the theme does not declare dark");
    for (const r of TOKEN_ROLES) delete lightOnly.color[r]!["dark"];
    expect(themeProblems(lightOnly)).toEqual([]);
    expect(() => resolveTheme(lightOnly, "dark")).toThrow("the theme does not declare dark");

    const forcedPlusDark = clone();
    forcedPlusDark.modes = { light: { default: true, forced: true }, dark: {} };
    expect(themeProblems(forcedPlusDark)).toEqual(["a forced mode must be the only mode"]);

    const twoDefaults = clone();
    twoDefaults.modes = { light: { default: true }, dark: { default: true } };
    expect(themeProblems(twoDefaults)).toEqual(["exactly one mode must be the default (found 2)"]);

    const extra = clone();
    extra.color["ink-5"] = { light: "#000000", dark: "#ffffff" };
    extra.color["canvas"]!["sepia"] = "#f0e0c0";
    expect(themeProblems(extra)).toEqual(["unknown role \"ink-5\"", "role canvas has an unknown mode \"sepia\""]);
  });

  it("names a problem without echoing more than 24 characters of the value", () => {
    const t = clone();
    t.color["ink-1"]!["light"] = `#${"a".repeat(400)}`;
    const [p] = themeProblems(t);
    expect(p!.length).toBeLessThan(90);
    expect(themeProblems(null)).toEqual(["the theme is not an object"]);
    expect(themeProblems({ id: "Bad Id", contract: 2, modes: {}, color: {} })).toContain("contract must be 1 (got number)");
    const err = new ThemeContractError(Array.from({ length: 7 }, (_, i) => `p${i}`));
    expect(err.message).toMatch(/p4 \(\+2 more\)$/);
    expect(err.problems).toHaveLength(7);
  });

  it("[INV-design-tokens-contract-16] a role value must be a plain colour literal: nothing that could leave the CSS declaration passes", () => {
    for (const ok of ["#fff", "#ffff", "#a1b2c3", "#a1b2c3d4", "rgb(1 2 3)", "rgba(1, 2, 3, 0.5)", "hsl(120 50% 40%)", "oklch(0.62 0.19 260 / 80%)"]) {
      expect(isColorValue(ok), ok).toBe(true);
    }
    const hostile = [
      "#fff; } body { display: none",
      "red",
      "#ffffff;",
      " #ffffff",
      "#ffffff\n",
      "rgb(1 2 3); --x: 1",
      "rgb(1 2 3)}",
      "url(x)",
      "rgb(url(x))",
      "var(--ink-1)",
      "#ffffff /* c */",
      "expression(alert(1))",
      "oklch(0.5 0.1 200) ; color: red",
      // the breakout inside the call, where a widened argument class would let it through
      "rgb(1;}body{color:red)",
      "rgb(1 2\n3)",
      "hsl(1 2% 3%\\;)",
      "oklch(1 0 0/*x*/)",
      "rgb(1 2 3 !important)",
      'rgb(1 2 "3")',
      "rgb(<x>)",
      "rgb(1 2 3\\)",
      "rgb(1:2 3)",
      "rgb(1 2 3)\u2028",
    ];
    for (const bad of hostile) {
      expect(isColorValue(bad), JSON.stringify(bad)).toBe(false);
      const t = clone();
      t.color["signal"]!["dark"] = bad;
      expect(themeProblems(t), JSON.stringify(bad)).toHaveLength(1);
    }
    expect(isColorValue(42)).toBe(false);
  });

  it.skipIf(!hasSchema)("[INV-design-tokens-contract-16] the colour pattern is the theme schema's colorValue pattern, character for character", () => {
    const schema = JSON.parse(readFileSync(schemaPath, "utf8")) as { $defs: { colorValue: { pattern: string } } };
    const fromSchema = new RegExp(schema.$defs.colorValue.pattern);
    expect(fromSchema.source).toBe(COLOR_VALUE.source);
    expect(COLOR_VALUE.flags).toBe("");
  });

  it.skipIf(!hasSchema)("the theme schema accepts the reference theme and rejects the same incomplete theme", async () => {
    const entry: string = "../../../tools/schema/src/index.mjs";
    const { validateDocument } = (await import(entry)) as {
      validateDocument: (kind: string, doc: unknown) => { valid: boolean };
    };
    expect(JSON.parse(readFileSync(schemaPath, "utf8"))).toBeTruthy();
    expect(validateDocument("theme", FOUNDRY_PLAIN).valid).toBe(true);
    const missing = clone();
    delete missing.color["ink-3"]!["dark"];
    expect(validateDocument("theme", missing).valid).toBe(false);
  });
});
