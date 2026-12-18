// Emitters: golden files pin every output byte for byte; the structural tests say why each line is there.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { ALIASES, TOKEN_ROLES, FOUNDRY_PLAIN } from "../../design-tokens-contract/src/index";
import { parseColor, contrast } from "../../design-color-science/src/index";
import { emitCss, emitDart, emitHexModule, emitShadcnHsl, emitTailwind3Preset, emitTailwind4, emitThemeColors, emitTokensJson, gateCss, themeScopes, tokenManifest, TokenBuildError, toDtcg, resolveSource } from "../src/index";
import { opaqueHex } from "../src/color";
import { fixtureTheme, golden, plainTheme } from "./helpers/fixture";

describe("golden outputs of the fixture theme", () => {
  const t = fixtureTheme();
  const cases: [string, string][] = [
    ["tokens.css", emitCss(t)],
    ["tailwind-theme.css", emitTailwind4(t)],
    ["tailwind.preset.mjs", emitTailwind3Preset(t)],
    ["shadcn-hsl.css", emitShadcnHsl(t)],
    ["tokens.g.dart", emitDart(t)],
    ["tokens.hex.ts", emitHexModule(t)],
    ["tokens.json", emitTokensJson(t)],
    ["tokens.manifest.json", `${JSON.stringify(tokenManifest(t), null, 2)}\n`],
    ["tokens.dtcg.json", `${JSON.stringify(toDtcg(t), null, 2)}\n`],
  ];
  for (const [name, text] of cases) {
    it(`${name} matches its golden file`, () => {
      const g = golden(name, text);
      expect(g.actual).toBe(g.expected);
    });
  }
});

describe("emitCss", () => {
  const t = fixtureTheme();
  const css = emitCss(t);
  it("writes every role and the extension in each mode scope, default mode on :root, with color-scheme", () => {
    const [light, dark] = css.split("\n\n").slice(1);
    expect(light).toMatch(/^:root,\n\.theme-light,\n\[data-mode="light"\] \{\n {2}color-scheme: light;/);
    expect(dark).toMatch(/^\.dark,\n\[data-mode="dark"\] \{\n {2}color-scheme: dark;/);
    for (const role of TOKEN_ROLES) {
      expect(light).toContain(`  --${role}: `);
      expect(dark).toContain(`  --${role}: `);
    }
    expect(light).toContain("  --brand-tint: #1f4fbf;");
    expect(dark).toContain("  --brand-tint: #9db4ff;");
    expect(light).toContain("  --canvas: rgb(247 247 246);");
  });
  it("redeclares the alias block on every scope so a forced-mode island resolves its own aliases", () => {
    const block = css.split("\n\n").at(-1) ?? "";
    expect(block.startsWith(':root,\n.theme-light,\n[data-mode="light"],\n.dark,\n[data-mode="dark"] {')).toBe(true);
    for (const [alias, role] of Object.entries(ALIASES)) expect(block).toContain(`  --${alias}: var(--${role});`);
    expect(emitCss(t, { aliases: false })).not.toContain("library aliases");
  });
  it("[INV-design-tokens-build-4] refuses a selector that could close the block or open a comment", () => {
    for (const bad of [".x { } body", ".x;", ".a/* */", "*/ .x", ".x\n.y", "", ".x}"]) {
      expect(() => emitCss(t, { scopes: { light: [bad] } })).toThrow(TokenBuildError);
    }
    expect(() => emitCss(t, { scopes: { light: ['[data-brand="a"] .card > p'] } })).not.toThrow();
  });
  it("themeScopes puts several themes side by side under their own id", () => {
    const s = themeScopes(t);
    expect(s.light).toEqual(['[data-theme="fixture-theme"]', '[data-theme="fixture-theme"][data-mode="light"]', '[data-theme="fixture-theme"] [data-mode="light"]']);
    expect(s.dark).toEqual(['[data-theme="fixture-theme"][data-mode="dark"]', '[data-theme="fixture-theme"] [data-mode="dark"]']);
    expect(themeScopes(t, true).light[0]).toBe(":root");
    expect(emitCss(t, { scopes: s })).toContain('[data-theme="fixture-theme"] [data-mode="dark"] {');
  });
});

describe("emitTailwind4", () => {
  const t = fixtureTheme();
  const text = emitTailwind4(t);
  it("[INV-design-tokens-build-10] maps every role, alias and extension to its raw variable and never to a value or itself", () => {
    expect(text).toContain("@theme inline reference {");
    const lines = text.split("\n").filter((l) => l.startsWith("  --color-"));
    expect(lines).toHaveLength(TOKEN_ROLES.length + Object.keys(ALIASES).length + 1);
    for (const l of lines) {
      const m = /^ {2}--color-([a-z0-9-]+): var\(--([a-z0-9-]+)\);$/.exec(l);
      expect(m, l).not.toBeNull();
      expect(m?.[1]).toBe(m?.[2]);
    }
    expect(text).not.toMatch(/#[0-9a-f]{3,8}|rgb\(|oklch\(/i);
  });

  const twDir = process.env["FOUNDRY_TAILWIND_DIR"];
  const lib = twDir ? join(twDir, "node_modules", "tailwindcss", "dist", "lib.mjs") : "";
  const compile = async (extra = "") => {
    const tw = (await import(pathToFileURL(lib).href)) as { compile: (css: string, o: unknown) => Promise<{ build: (c: string[]) => string }> };
    const base = join(twDir ?? "", "node_modules", "tailwindcss");
    const input = `@import "tailwindcss/theme.css" layer(theme);\n@import "tailwindcss/utilities.css" layer(utilities);\n${text}\n${extra}`;
    const { readFile } = await import("node:fs/promises");
    return tw.compile(input, {
      base,
      loadStylesheet: async (id: string) => {
        const path = join(base, id.replace(/^tailwindcss\//, ""));
        return { path, base, content: await readFile(path, "utf8") };
      },
    });
  };
  it.skipIf(!twDir || !existsSync(lib))("compiles with real Tailwind v4: utilities read the variable, so a scope flips them", async () => {
    const compiler = await compile();
    const out = compiler.build(["bg-canvas", "text-ink-1", "bg-primary", "text-brand-tint", "border-border"]);
    expect(out).toMatch(/\.bg-canvas\s*\{\s*background-color: var\(--canvas\);/);
    expect(out).toMatch(/\.text-ink-1\s*\{\s*color: var\(--ink-1\);/);
    expect(out).toMatch(/\.bg-primary\s*\{\s*background-color: var\(--primary\);/);
    expect(out).toMatch(/\.text-brand-tint\s*\{\s*color: var\(--brand-tint\);/);
    expect(out).not.toContain("--color-canvas:");
  });
  it.skipIf(!twDir || !existsSync(lib))("[INV-design-tokens-build-19] a @theme colour that shadows a mapped token reaches the utility in real Tailwind v4, and the gate fails it", async () => {
    const override = "@theme {\n  --color-ink-3: #c8c8c8;\n}";
    expect((await compile(override)).build(["text-ink-3"])).toMatch(/--color-ink-3: #c8c8c8;[\s\S]*\.text-ink-3\s*\{\s*color: var\(--color-ink-3\);/);
    expect((await compile(override.replace("@theme", "@theme inline"))).build(["text-ink-3"])).toMatch(/\.text-ink-3\s*\{\s*color: #c8c8c8;/);
    const r = gateCss([{ name: "tokens.css", text: emitCss(t) }, { name: "tailwind-theme.css", text }, { name: "overrides.css", text: override }], tokenManifest(t));
    expect(r.problems).toEqual(["overrides.css:2: @theme sets --color-ink-3, which replaces the gated token --ink-3 where it applies, unmeasured; set the token in a scope's rule instead"]);
  });
  it.skipIf(!twDir || !existsSync(lib))("[INV-design-tokens-build-19] a utility's own namespace (--text-color-*, --background-color-*) shadows the bridge in real Tailwind v4, and the gate fails it with @theme ignored", async () => {
    const override = "@theme {\n  --text-color-ink-3: #c8c8c8;\n  --background-color-canvas: #000;\n}";
    const out = (await compile(override)).build(["text-ink-3", "bg-canvas"]);
    expect(out).toMatch(/\.text-ink-3\s*\{\s*color: var\(--text-color-ink-3\);/);
    expect(out).toMatch(/\.bg-canvas\s*\{\s*background-color: var\(--background-color-canvas\);/);
    expect((await compile(override.replace("@theme", "@theme inline"))).build(["text-ink-3"])).toMatch(/\.text-ink-3\s*\{\s*color: #c8c8c8;/);
    const r = gateCss([{ name: "tokens.css", text: emitCss(t) }, { name: "tailwind-theme.css", text }, { name: "overrides.css", text: override }], tokenManifest(t), { ignore: [{ selector: "@theme", reason: "brand colours" }] });
    expect(r.problems).toEqual([
      "overrides.css:2: @theme sets --text-color-ink-3, which replaces the gated token --ink-3 where it applies, unmeasured; set the token in a scope's rule instead",
      "overrides.css:3: @theme sets --background-color-canvas, which replaces the gated token --canvas where it applies, unmeasured; set the token in a scope's rule instead",
    ]);
  });
});

describe("emitShadcnHsl", () => {
  it("writes each alias as an H S% L% triplet that reads back to the role's opaque colour", () => {
    const t = plainTheme();
    const text = emitShadcnHsl(t);
    const light = text.split("\n\n")[1] ?? "";
    for (const [alias, role] of Object.entries(ALIASES)) {
      const m = new RegExp(`  --${alias}: ([0-9.]+ [0-9.]+% [0-9.]+%);`).exec(light);
      expect(m, alias).not.toBeNull();
      const back = parseColor(`hsl(${m?.[1] ?? ""})`);
      const want = parseColor(FOUNDRY_PLAIN.color[role]?.light ?? "");
      if (back && want && want.a === 1) {
        expect(Math.abs(back.r - want.r)).toBeLessThanOrEqual(2);
        expect(Math.abs(back.g - want.g)).toBeLessThanOrEqual(2);
        expect(Math.abs(back.b - want.b)).toBeLessThanOrEqual(2);
      }
    }
    expect(text.split("\n").slice(1).join("\n")).not.toContain("var(");
  });
});

describe("[INV-design-tokens-build-1] the emitted shadcn-hsl.css passes the gate against the emitted manifest", () => {
  it("each triplet passes where it shows its role's colour, and fails once it shows another", () => {
    for (const th of [plainTheme(), fixtureTheme()]) {
      const files = (hsl: string) => [{ name: "tokens.css", text: emitCss(th, { aliases: false }) }, { name: "shadcn-hsl.css", text: hsl }, { name: "tailwind-theme.css", text: emitTailwind4(th) }];
      expect(gateCss(files(emitShadcnHsl(th)), tokenManifest(th, { aliasForm: "hsl" })).problems).toEqual([]);
      const bad = gateCss(files(emitShadcnHsl(th).replace(/--muted-foreground: [^;]+;/, "--muted-foreground: 0 0% 80%;")), tokenManifest(th, { aliasForm: "hsl" })).problems;
      expect(bad).toHaveLength(1);
      expect(bad[0]).toMatch(/^light: --muted-foreground \(shadcn-hsl\.css:\d+\) stands for --ink-3 \(shadcn\), but shows another colour here/);
    }
  });
});

describe("emitTailwind3Preset", () => {
  it("is an importable module whose colours are variables and whose dark variant covers .dark and data-mode", async () => {
    const text = emitTailwind3Preset(fixtureTheme());
    const mod = (await import(`data:text/javascript;base64,${Buffer.from(text).toString("base64")}`)) as { default: { darkMode: unknown; theme: { extend: { colors: Record<string, unknown> } } } };
    const p = mod.default;
    expect(p.darkMode).toEqual(["variant", '&:where(.dark, .dark *, [data-mode="dark"], [data-mode="dark"] *)']);
    const colors = p.theme.extend.colors;
    expect(colors["canvas"]).toBe("var(--canvas)");
    expect(colors["brand-tint"]).toBe("var(--brand-tint)");
    expect(colors["primary"]).toEqual({ DEFAULT: "var(--primary)", foreground: "var(--primary-foreground)" });
    expect(JSON.stringify(colors)).not.toMatch(/#[0-9a-f]{3,8}/i);
  });
});

describe("emitDart", () => {
  const text = emitDart(fixtureTheme(), { className: "FixtureTokens" });
  it("writes a ThemeExtension with one const per mode, copyWith, lerp and ThemeData factories", () => {
    expect(text).toContain("class FixtureTokens extends ThemeExtension<FixtureTokens> {");
    expect(text).toContain("static const FixtureTokens light = FixtureTokens(");
    expect(text).toContain("static const FixtureTokens dark = FixtureTokens(");
    expect(text).toContain("FixtureTokens copyWith({");
    expect(text).toContain("FixtureTokens lerp(ThemeExtension<FixtureTokens>? other, double t) {");
    expect(text).toMatch(/ThemeData \w+LightTheme\(\)/);
    expect(text).toContain("brandTint: Color(0xFF1F4FBF)");
  });
  it("every colour literal is Color(0xAARRGGBB) and keeps the alpha of a translucent role", () => {
    for (const m of text.matchAll(/Color\((0x[0-9A-Fa-f]+)\)/g)) expect(m[1]).toMatch(/^0x[0-9A-F]{8}$/);
    expect(text).toMatch(/Color\(0x73/); // the scrim is 45 % (0x73)
  });
});

describe("hex data for email, PDF and the manifest", () => {
  it("[INV-design-tokens-build-11] every value is opaque lower-case #rrggbb, translucent roles painted over the canvas", () => {
    const json = JSON.parse(emitTokensJson(fixtureTheme())) as { tokens: Record<string, Record<string, string>> };
    for (const mode of ["light", "dark"]) {
      const row = json.tokens[mode] ?? {};
      expect(Object.keys(row)).toHaveLength(TOKEN_ROLES.length + 1);
      for (const [k, v] of Object.entries(row)) expect(v, `${mode}.${k}`).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(json.tokens["light"]?.["surface-1"]).toBe("#ffffff");
    expect(json.tokens["light"]?.["canvas"]).toBe("#f7f7f6");
    // the 45 % scrim over the light canvas is a mid grey, not the scrim's own near-black
    const scrim = json.tokens["light"]?.["scrim"] ?? "";
    expect(contrast(scrim, "#1b1b1a")).toBeGreaterThan(1.5);
    // a blend whose hex has letters is still lower-case
    expect(opaqueHex("rgb(255 0 170 / 50%)", "#ffffff", "x")).toBe("#ff80d5");
    const tinted = resolveSource(FOUNDRY_PLAIN, { extensions: { veil: { light: "rgb(255 0 170 / 50%)", dark: "rgb(170 0 255 / 50%)" } }, extensionPairs: [{ fg: "veil", bg: "canvas", min: 1, purpose: "x" }] });
    const veil = (JSON.parse(emitTokensJson(tinted)) as { tokens: Record<string, Record<string, string>> }).tokens["light"]?.["veil"] ?? "";
    expect(veil).toMatch(/^#[0-9a-f]{6}$/);
    expect(veil).toMatch(/[a-f]/);
  });
  it("the hex module carries the theme id, default mode and fonts; theme colours are the opaque canvases", () => {
    const text = emitHexModule(fixtureTheme());
    expect(text).toContain('export const themeId = "fixture-theme";');
    expect(text).toContain('export const defaultMode = "light" as const;');
    expect(text).toContain("system-ui");
    expect(emitThemeColors(fixtureTheme())).toEqual({ light: "#f7f7f6", dark: "#121211" });
  });
  it("a dark-default theme writes dark first and on :root", () => {
    const darkFirst = resolveSource({ ...structuredClone(FOUNDRY_PLAIN), id: "dark-first", modes: { light: {}, dark: { default: true } } });
    const css = emitCss(darkFirst);
    expect(css.split("\n\n")[1]).toMatch(/^:root,\n\.dark,/);
    expect(emitHexModule(darkFirst)).toContain('export const defaultMode = "dark" as const;');
  });
});

describe("tokenManifest", () => {
  const m = tokenManifest(fixtureTheme());
  it("lists every role as required, every contract pair plus the extension's pairs, and exempts only with a reason", () => {
    expect(m.required).toEqual([...TOKEN_ROLES]);
    expect(m.pairs.some(([fg, bg]) => fg === "brand-tint" && bg === "canvas")).toBe(true);
    for (const e of m.exempt) expect(e.reason.trim()).not.toBe("");
    const named = new Set([...m.pairs.flatMap(([fg, bg]) => [fg, bg]), ...m.exempt.map((e) => e.token)]);
    for (const role of TOKEN_ROLES) expect(named.has(role), role).toBe(true);
  });
  it("[INV-design-tokens-build-1] an extension without a pair is neither paired nor exempt, so the gate fails it", () => {
    const t = resolveSource(FOUNDRY_PLAIN, { extensions: { "loose-tint": { light: "#888888", dark: "#888888" } } });
    const lm = tokenManifest(t);
    expect(lm.exempt.map((e) => e.token)).not.toContain("loose-tint");
    expect(lm.pairs.flatMap(([fg, bg]) => [fg, bg])).not.toContain("loose-tint");
  });
});
