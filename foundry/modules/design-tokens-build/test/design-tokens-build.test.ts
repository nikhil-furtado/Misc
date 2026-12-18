// The build as a whole: sources in, files out, drift checks, the gate as a suite, the solver boundary and the
// colour-reader adapter between the two sibling modules.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { ALIASES, FOUNDRY_PLAIN, TOKEN_ROLES, contractManifest, gateTheme, isTokenRole } from "../../design-tokens-contract/src/index";
import { solvePalette, ROLES } from "../../design-color-science/src/index";
import {
  RESERVED_NAMES,
  SOLVER_RENAMES,
  TARGETS,
  TokenBuildError,
  buildTokens,
  checkResolved,
  colorReader,
  emitCss,
  gateCss,
  parseTargets,
  readThemeSource,
  resolveSource,
  themeScopes,
  toDtcg,
  withSolvedRoles,
} from "../src/index";
import type { BuildOptions, BuildResult, ContrastGateOptions, ContrastGateResult, CssSource, Exemption, ExtensionPair, GateManifest, Scopes, Target, TokenManifest } from "../src/index";
import { buildTokenFiles, checkCssFiles, defineContrastSuite, type CheckFilesOptions, type SuiteApi, type WriteResult } from "../src/server";
import { runExample } from "../examples/usage";
import { fixtureTheme, fixtureThemeFile, plainTheme, variant } from "./helpers/fixture";

const dirs: string[] = [];
const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), "dtb-"));
  dirs.push(d);
  return d;
};
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

const codeOf = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    return e instanceof TokenBuildError ? e.code : `other:${(e as Error).name}`;
  }
  return "no error";
};

describe("buildTokens", () => {
  it("writes the default targets and gates exactly what it emitted", () => {
    const r = buildTokens(fixtureTheme());
    expect(Object.keys(r.files).sort()).toEqual(["contrast-report.md", "tailwind-theme.css", "tokens.css", "tokens.hex.ts", "tokens.json", "tokens.manifest.json"]);
    expect(r.gate.ok).toBe(true);
    expect(r.files["contrast-report.md"]).toContain("# Contrast report: fixture-theme");
    expect(r.files["contrast-report.md"]).toContain("| brand-tint | canvas |");
  });
  it("every target writes the files TARGETS names; unknown targets are refused", () => {
    const all = parseTargets(Object.keys(TARGETS));
    const r = buildTokens(fixtureTheme(), { targets: all });
    expect(Object.keys(r.files).sort()).toEqual(Object.values(TARGETS).flat().sort());
    expect(parseTargets(" css, dart ,css")).toEqual(["css", "dart"]);
    expect(codeOf(() => parseTargets("css,scss"))).toBe("bad-option");
  });
  it("custom scopes are emitted and gated under the same names", () => {
    const scopes = { light: [":root", '[data-brand="a"]'], dark: ['[data-brand="a"].dark'] };
    const r = buildTokens(fixtureTheme(), { scopes, targets: ["css"] });
    expect(r.files["tokens.css"]).toContain('[data-brand="a"].dark {');
    expect(r.gate.ok).toBe(true);
  });
  it("[INV-design-tokens-build-12] a theme whose role misses its pair still builds, and the gate says why", () => {
    const r = buildTokens(resolveSource(variant(FOUNDRY_PLAIN, { "ink-2": { dark: "#3a3a38" } })));
    expect(r.gate.ok).toBe(false);
    expect(r.files["contrast-report.md"]).toContain("Result: FAIL");
  });
  it("readThemeSource takes a theme file or a DTCG document, as an object or JSON text", () => {
    expect(readThemeSource(JSON.stringify(fixtureThemeFile())).id).toBe("fixture-theme");
    expect(readThemeSource(toDtcg(fixtureTheme())).extensions).toHaveProperty("brand-tint");
    expect(() => readThemeSource({ ...fixtureThemeFile(), color: {} })).toThrow();
  });
});

describe("server glue", () => {
  it("[INV-design-tokens-build-12] writes every file, then check mode reports a hand edit and a missing file as drift", () => {
    const dir = tmp();
    const input = join(dir, "theme.json");
    writeFileSync(input, JSON.stringify(fixtureThemeFile()));
    const out = join(dir, "out");
    const w = buildTokenFiles(input, out);
    expect(w.written.length).toBe(6);
    expect(buildTokenFiles(input, out, { check: true }).drift).toEqual([]);
    writeFileSync(join(out, "tokens.css"), readFileSync(join(out, "tokens.css"), "utf8").replace("#1b1b1a", "#000000"));
    rmSync(join(out, "tokens.json"));
    const c = buildTokenFiles(input, out, { check: true });
    expect(c.written).toEqual([]);
    expect([...c.drift].sort()).toEqual(["tokens.css", "tokens.json"]);
  });
  it("checkCssFiles gates files on disk in cascade order with a manifest path or object", () => {
    const dir = tmp();
    buildTokenFiles(writeTheme(dir), dir);
    const css = [join(dir, "tokens.css")];
    expect(checkCssFiles({ css, manifest: join(dir, "tokens.manifest.json") }).ok).toBe(true);
    writeFileSync(join(dir, "overrides.css"), ":root { --ink-2: #b0b0aa; }");
    const r = checkCssFiles({ css: [...css, join(dir, "overrides.css")], manifest: join(dir, "tokens.manifest.json") });
    expect(r.ok).toBe(false);
    expect(r.problems.every((p) => p.startsWith("light: ink-2 on "))).toBe(true);
  });
  it("defineContrastSuite registers one test per measurement plus the coverage test; failing ones throw", () => {
    const dir = tmp();
    buildTokenFiles(writeTheme(dir), dir);
    writeFileSync(join(dir, "overrides.css"), ":root { --ink-2: #b0b0aa; --extra-tint: #e0a030; }");
    const tests: { name: string; fn: () => void }[] = [];
    const groups: string[] = [];
    const r = defineContrastSuite({ name: "theme", css: [join(dir, "tokens.css"), join(dir, "overrides.css")], manifest: join(dir, "tokens.manifest.json") }, { describe: (n, fn) => (groups.push(n), fn()), it: (name, fn) => tests.push({ name, fn }) });
    expect(groups).toEqual(["theme"]);
    expect(tests).toHaveLength(r.pairs.length + 1);
    const failing = tests.filter((t) => {
      try {
        t.fn();
        return false;
      } catch {
        return true;
      }
    });
    expect(failing.some((t) => t.name.startsWith("light: ink-2 on canvas >= 4.5:1"))).toBe(true);
    expect(failing.at(-1)?.name).toBe("every colour token is gated and every gate rule holds");
    expect(() => failing.at(-1)?.fn()).toThrow(/--extra-tint is in no pair/);
  });
  it("the usage example runs clean", () => {
    expect(runExample()).toMatchObject({ ok: true, problems: [] });
    expect(runExample(".dark { --ink-3: #4a4a46; }").ok).toBe(false);
  });
});

function writeTheme(dir: string): string {
  const p = join(dir, "theme.json");
  writeFileSync(p, JSON.stringify(FOUNDRY_PLAIN));
  return p;
}

describe("[INV-design-tokens-build-5] reserved names and the solver boundary", () => {
  it("every contract role, alias key, mode-scope and scale variable is reserved, from the contract's own data", () => {
    const c = contractManifest();
    const scales = Object.values(c.scales).flatMap((x) => Object.values(x as Record<string, string>));
    const all = [...TOKEN_ROLES, ...Object.keys(ALIASES), ...c.modeScopeVars, ...scales].map((v) => v.replace(/^--/, ""));
    for (const n of all) expect(RESERVED_NAMES.has(n), n).toBe(true);
    const sheet = readFileSync(new URL("../../design-tokens-contract/css/tokens.css", import.meta.url), "utf8");
    const declared = new Set([...sheet.matchAll(/(?:^|[\s{;])--([a-z0-9-]+)\s*:/g)].map((m) => m[1] ?? ""));
    expect(declared.size).toBeGreaterThan(100);
    for (const n of declared) expect(RESERVED_NAMES.has(n), `--${n} of the contract's tokens.css`).toBe(true);
    for (const n of ["font-ui", "radius-md", "space-xs", "step-0", "z-modal", "duration-base", "ease-standard", "row-h", "color-scheme", "shadow-key", "grain-opacity"]) {
      expect(codeOf(() => resolveSource(FOUNDRY_PLAIN, { extensions: { [n]: { light: "#123456", dark: "#123456" } } })), n).toBe("reserved-name");
    }
    for (const n of ["secondary", "secondary-foreground", "chart-1"]) expect(codeOf(() => resolveSource(FOUNDRY_PLAIN, { extensions: { [n]: { light: "#123456", dark: "#123456" } } })), n).toBe("reserved-name");
    expect(codeOf(() => resolveSource(FOUNDRY_PLAIN, { extensions: { Bad_Name: { light: "#123456", dark: "#123456" } } }))).toBe("bad-name");
  });
  it("the solver's secondary and secondary-ink become spot and spot-ink, with the solver's own pairs", () => {
    expect(ROLES.filter((r) => !isTokenRole(r))).toEqual(Object.keys(SOLVER_RENAMES));
    for (const name of Object.values(SOLVER_RENAMES)) expect(RESERVED_NAMES.has(name)).toBe(false);
    const solved = solvePalette({ brand: "#2f6fdb", secondary: "#b5469b", mode: "both" });
    const t = withSolvedRoles(plainTheme(), solved.roles);
    expect(Object.keys(t.extensions).sort()).toEqual(["spot", "spot-ink"]);
    expect(t.extensions["spot"]?.light).toBe(solved.roles.light?.secondary);
    expect(t.color.signal.dark).toBe(solved.roles.dark?.signal);
    expect(t.extensionPairs.length).toBeGreaterThan(0);
    for (const p of t.extensionPairs) expect(["spot", "spot-ink"]).toContain(p.fg);
    expect(t.extensionPairs).toContainEqual({ fg: "spot", bg: "canvas", min: 3, purpose: "spot as a mark or fill edge on the page (non-text 3:1)" });
    const css = emitCss(t);
    expect(css).toContain("  --spot-ink: ");
    expect(css).not.toMatch(/^ {2}--secondary: #/m);
    expect(css).toContain("  --secondary: var(--surface-2);");
    expect(buildTokens(t).gate.problems.filter((p) => p.includes("spot"))).toEqual([]);
  });
  it("a rename onto a reserved name, a clash with an existing extension or an unsolved mode is refused", () => {
    const solved = solvePalette({ brand: "#2f6fdb", mode: "both" });
    expect(codeOf(() => withSolvedRoles(plainTheme(), solved.roles, { renames: { secondary: "secondary" } }))).toBe("reserved-name");
    expect(codeOf(() => withSolvedRoles(plainTheme(), solved.roles, { renames: { "secondary-ink": "primary" } }))).toBe("reserved-name");
    expect(codeOf(() => withSolvedRoles(resolveSource(FOUNDRY_PLAIN, { extensions: { spot: { light: "#123456", dark: "#123456" } } }), solved.roles))).toBe("bad-name");
    expect(codeOf(() => withSolvedRoles(plainTheme(), { light: solved.roles.light ?? {} }))).toBe("bad-option");
    const file = structuredClone(FOUNDRY_PLAIN) as unknown as { modes: unknown; color: Record<string, Record<string, string>> };
    file.modes = { light: { default: true } };
    for (const v of Object.values(file.color)) delete v["dark"];
    const lightOnly = resolveSource(file as unknown as typeof FOUNDRY_PLAIN);
    expect(codeOf(() => withSolvedRoles(lightOnly, { dark: solved.roles.dark ?? {} }))).toBe("bad-option");
  });
});

describe("[INV-design-tokens-build-3] only plain colour literals reach an output", () => {
  const ext = (v: string) => () => resolveSource(FOUNDRY_PLAIN, { extensions: { tint: { light: v, dark: "#123456" } } });
  it("a value that could leave its declaration, a named colour or a non-colour is refused", () => {
    for (const v of ["#fff; } body { color: red", "red", "transparent", "var(--x)", "url(x)", "#ggg", "rgb(1 2 3);x", "", " #fff"]) expect(codeOf(ext(v)), v).toBe("bad-value");
    for (const v of ["#fff", "#123456cc", "rgb(1 2 3 / 50%)", "hsl(210 40% 50%)", "oklch(0.6 0.1 250)"]) expect(codeOf(ext(v)), v).toBe("no error");
  });
  it("a hand-built theme is checked too: extension modes, pair targets and minimums", () => {
    const t = fixtureTheme();
    expect(codeOf(() => checkResolved({ ...t, extensions: { tint: { light: "#111111" } } }))).toBe("bad-value");
    expect(codeOf(() => checkResolved({ ...t, extensionPairs: [{ fg: "ink-1", bg: "canvas", min: 4.5, purpose: "x" }] }))).toBe("bad-document");
    expect(codeOf(() => checkResolved({ ...t, extensionPairs: [{ fg: "brand-tint", bg: "nowhere", min: 4.5, purpose: "x" }] }))).toBe("bad-document");
    expect(codeOf(() => checkResolved({ ...t, extensionPairs: [{ fg: "brand-tint", bg: "canvas", min: 40, purpose: "x" }] }))).toBe("bad-document");
    expect(codeOf(() => checkResolved({ ...t, modes: {} }))).toBe("bad-document");
  });
  it("[INV-design-tokens-build-21] the theme id is a lower-case slug before it reaches a CSS, Dart or JS comment or a [data-theme] scope", () => {
    const t = fixtureTheme();
    const hostile = ["x */ :root{--ink-3:#fff} /*\nimport 'dart:io'; // ", 'a"],*,[x="', "Theme", "-x", "a".repeat(65), "x\u2028y"];
    for (const id of hostile) {
      expect(codeOf(() => checkResolved({ ...t, id })), id).toBe("bad-name");
      expect(codeOf(() => buildTokens({ ...t, id }, { targets: ["css", "dart", "tailwind3"] })), id).toBe("bad-name");
      expect(codeOf(() => themeScopes({ ...t, id })), id).toBe("bad-name");
    }
    expect(codeOf(() => checkResolved({ ...t, id: "a".repeat(64) }))).toBe("no error");
    const err = new TokenBuildError("bad-value", "a.b", "msg");
    expect(err).toMatchObject({ name: "TokenBuildError", code: "bad-value", path: "a.b" });
  });
});

describe("[INV-design-tokens-build-14] colorReader adapts design-color-science to the contract's tuple reader", () => {
  it("returns [r, g, b, a] or null, and lets the contract's gate read an oklch theme", () => {
    expect(colorReader("#ff000080")).toEqual([255, 0, 0, 128 / 255]);
    expect(colorReader("not a colour")).toBeNull();
    const oklch = variant(FOUNDRY_PLAIN, { "ink-1": { light: "oklch(0.2 0.01 90)" } });
    const r = gateTheme(oklch, { read: colorReader });
    expect(r.ok).toBe(true);
  });
});

describe("the public types", () => {
  it("describe what the functions take and return", () => {
    const target: Target = "css";
    const scopes: Scopes = { light: [":root"], dark: [".dark"] };
    const opts: BuildOptions = { targets: [target], scopes };
    const built: BuildResult = buildTokens(fixtureTheme(), opts);
    const manifest = JSON.parse(buildTokens(fixtureTheme(), { targets: ["manifest"] }).files["tokens.manifest.json"] ?? "{}") as TokenManifest;
    const exempt: Exemption[] = [...manifest.exempt];
    const pair: ExtensionPair = { fg: "brand-tint", bg: "canvas", min: 4.5, purpose: "text" };
    const sources: CssSource[] = [{ name: "tokens.css", text: built.files["tokens.css"] ?? "" }];
    const gm: GateManifest = { pairs: manifest.pairs, exempt, required: manifest.required };
    const go: ContrastGateOptions = { scopes: { light: [":root"], dark: [".dark"] } };
    const result: ContrastGateResult = gateCss(sources, gm, go);
    const files: CheckFilesOptions = { css: [], manifest: gm };
    const api: SuiteApi = { describe: () => undefined, it: () => undefined };
    const written: Pick<WriteResult, "written" | "drift"> = { written: [], drift: [] };
    expect(result.ok).toBe(true);
    expect(pair.fg).toBe(t0());
    expect(files.css).toEqual(written.written);
    expect(typeof api.it).toBe("function");
  });
});

const t0 = (): string => Object.keys(fixtureTheme().extensions)[0] ?? "";
