// File glue for the build and the gate (Node only): read a source, write or drift-check the outputs, gate stylesheets
// on disk, and register the gate as a test suite with any runner that has describe and it (vitest, node:test).
// `foundry tokens` and an app's verify script call these; the pure work is in the main entry.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { buildTokens, readThemeSource, type BuildOptions, type BuildResult } from "./build";
import { gateCss, type ContrastGateOptions, type ContrastGateResult, type GateManifest } from "./gate";

export interface WriteResult extends BuildResult {
  /** Files written (empty in check mode). */
  readonly written: readonly string[];
  /** Files whose content on disk differs from the build (check mode), including missing ones. */
  readonly drift: readonly string[];
}

/**
 * Build `input` (theme file or DTCG JSON) into `outDir`. With `check`, nothing is written and `drift` lists every
 * output that is missing or differs, so CI fails on a hand edit or a stale build.
 */
export function buildTokenFiles(input: string, outDir: string, opts: BuildOptions & { check?: boolean } = {}): WriteResult {
  const source = readThemeSource(readFileSync(input, "utf8"));
  const result = buildTokens(source, opts);
  const written: string[] = [];
  const drift: string[] = [];
  const dir = resolve(outDir);
  for (const [name, content] of Object.entries(result.files)) {
    const path = join(dir, name);
    if (opts.check === true) {
      if (!existsSync(path) || readFileSync(path, "utf8") !== content) drift.push(name);
      continue;
    }
    mkdirSync(dir, { recursive: true });
    writeFileSync(path, content);
    written.push(name);
  }
  return { ...result, written, drift };
}

export interface CheckFilesOptions extends ContrastGateOptions {
  /** Stylesheets in cascade order: tokens.css first, then overrides.css. */
  readonly css: readonly string[];
  /** Path of tokens.manifest.json, or the manifest itself. */
  readonly manifest: string | GateManifest;
}

/** Gate stylesheets on disk (the final cascade, overrides included) against a manifest. */
export function checkCssFiles(opts: CheckFilesOptions): ContrastGateResult {
  const sources = opts.css.map((p) => ({ name: basename(p), text: readFileSync(p, "utf8") }));
  const manifest = typeof opts.manifest === "string" ? (JSON.parse(readFileSync(opts.manifest, "utf8")) as GateManifest) : opts.manifest;
  return gateCss(sources, manifest, opts);
}

/** The two functions of a test runner the suite needs. */
export interface SuiteApi {
  readonly describe: (name: string, fn: () => void) => unknown;
  readonly it: (name: string, fn: () => void) => unknown;
}

/**
 * Register the gate as tests: one test per scope and pair (title `scope: fg on bg >= min:1 (purpose)`), plus one test
 * for everything else the gate checks (coverage, required tokens, chart and focus rules). A failing test throws an
 * Error naming the ratio; nothing else is printed.
 */
export function defineContrastSuite(opts: CheckFilesOptions & { name?: string }, t: SuiteApi): ContrastGateResult {
  const result = checkCssFiles(opts);
  t.describe(opts.name ?? "token contrast", () => {
    for (const p of result.pairs) {
      t.it(`${p.scope}: ${p.fg} on ${p.bg} >= ${p.min}:1 (${p.purpose})`, () => {
        if (!p.ok) throw new Error(`${p.scope}: ${p.fg} on ${p.bg} is ${Number.isFinite(p.ratio) ? (Math.floor(p.ratio * 100) / 100).toFixed(2) : "unreadable"}:1, needs ${p.min}:1`);
      });
    }
    const pairText = new Set(result.pairs.filter((p) => !p.ok).map((p) => `${p.scope}: ${p.fg} on ${p.bg} `));
    const other = result.problems.filter((x) => ![...pairText].some((s) => x.startsWith(s)));
    t.it("every colour token is gated and every gate rule holds", () => {
      if (other.length > 0) throw new Error(other.join("\n"));
    });
  });
  return result;
}
