// Shared test fixtures: a neutral fixture theme (the reference theme with values authored in every syntax the build
// reads, plus one extension token), golden-file comparison and small file helpers.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FOUNDRY_PLAIN, type ThemeFile } from "../../../design-tokens-contract/src/index";
import { resolveSource } from "../../src/model";
import type { ResolvedTheme } from "../../src/index";

/** Absolute path of a file of this module. */
export const modulePath = (rel: string): string => fileURLToPath(new URL(`../../${rel}`, import.meta.url));

/** A copy of a theme file with some role values replaced (`{ "ink-3": { light: "#..." } }`). */
export function variant(base: ThemeFile, changes: Record<string, Partial<Record<"light" | "dark", string>>>, id = base.id): ThemeFile {
  const color = structuredClone(base.color) as Record<string, Record<string, string>>;
  for (const [role, modes] of Object.entries(changes)) for (const [m, v] of Object.entries(modes)) color[role]![m] = v!;
  return { ...structuredClone(base), id, color };
}

/** The fixture theme file: same colours as the reference theme, written as rgb(), hsl(), oklch() and 3-digit hex. */
export function fixtureThemeFile(): ThemeFile {
  return variant(
    FOUNDRY_PLAIN,
    {
      canvas: { light: "rgb(247 247 246)" },
      "surface-1": { light: "#fff", dark: "rgb(25, 25, 24)" },
      "ink-2": { light: "hsl(60 2% 25%)" },
      "signal-wash": { dark: "oklch(0.3 0.06 270)" },
    },
    "fixture-theme",
  );
}

/** The fixture as a resolved theme with one extension (`brand-tint`) and its pair. */
export function fixtureTheme(): ResolvedTheme {
  return resolveSource(fixtureThemeFile(), {
    extensions: { "brand-tint": { light: "#1f4fbf", dark: "#9db4ff" } },
    extensionPairs: [{ fg: "brand-tint", bg: "canvas", min: 4.5, purpose: "brand tint as text on the page" }],
  });
}

/** The reference theme, resolved. */
export const plainTheme = (): ResolvedTheme => resolveSource(FOUNDRY_PLAIN);

/**
 * Compare `actual` with test/fixtures/golden/<name>.golden. With FOUNDRY_UPDATE_GOLDEN=1 the file is (re)written
 * instead; review the diff before committing it.
 */
export function golden(name: string, actual: string): { expected: string; actual: string } {
  const path = modulePath(`test/fixtures/golden/${name}.golden`);
  if (process.env["FOUNDRY_UPDATE_GOLDEN"] === "1" || !existsSync(path)) {
    if (process.env["FOUNDRY_UPDATE_GOLDEN"] !== "1") throw new Error(`golden file ${name}.golden is missing; run once with FOUNDRY_UPDATE_GOLDEN=1`);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, actual);
  }
  return { expected: readFileSync(path, "utf8"), actual };
}

/** Text of a fixture stylesheet of this module. */
export const fixtureCss = (name: string): string => readFileSync(modulePath(`test/fixtures/css/${name}`), "utf8");
