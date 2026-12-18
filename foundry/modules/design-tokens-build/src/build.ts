// The build: one source (a theme file or a DTCG document) to every requested output, as file name -> content. Pure;
// the server entry writes the files or checks them for drift. The build also gates its own CSS with its own
// manifest, so `contrast-report.md` is always the measurement of exactly what was emitted.
import type { ThemeFile } from "../../design-tokens-contract/src/index";
import { readDtcg, toDtcg } from "./dtcg";
import { emitCss, emitShadcnHsl, emitTailwind4, type Scopes } from "./emit-css";
import { emitHexModule, emitManifest, emitTokensJson, tokenManifest } from "./emit-data";
import { emitDart, emitTailwind3Preset } from "./emit-platforms";
import { DEFAULT_GATE_SCOPES, formatContrastReport, gateCss, type ContrastGateResult } from "./gate";
import { TokenBuildError, resolveSource, short, type ResolvedTheme } from "./model";

/** Every output the build knows, and the files each writes. */
export const TARGETS = Object.freeze({
  css: ["tokens.css"],
  tailwind4: ["tailwind-theme.css"],
  tailwind3: ["tailwind.preset.mjs"],
  hsl: ["shadcn-hsl.css"],
  dart: ["tokens.g.dart"],
  "hex-module": ["tokens.hex.ts", "tokens.json"],
  manifest: ["tokens.manifest.json"],
  dtcg: ["tokens.dtcg.json"],
  report: ["contrast-report.md"],
} as const);
export type Target = keyof typeof TARGETS;
/** What `build` writes when no target is named (the Tailwind v3 preset and Dart are opt-in). */
export const DEFAULT_TARGETS: readonly Target[] = Object.freeze(["css", "tailwind4", "hex-module", "manifest", "report"]);
/** Parse `css,tailwind4,dart` into targets; throws on an unknown name. */
export function parseTargets(list: string | readonly string[]): Target[] {
  const names = (typeof list === "string" ? list.split(",") : [...list]).map((s) => s.trim()).filter((s) => s !== "");
  for (const n of names) if (!Object.hasOwn(TARGETS, n)) throw new TokenBuildError("bad-option", "targets", `unknown target ${short(n)} (known: ${Object.keys(TARGETS).join(", ")})`);
  return [...new Set(names)] as Target[];
}

/** A theme file (contract v1 shape) or a DTCG document, read into a ResolvedTheme. */
export function readThemeSource(json: unknown): ResolvedTheme {
  const v = typeof json === "string" ? (JSON.parse(json) as unknown) : json;
  if (typeof v === "object" && v !== null && "contract" in v && "modes" in v && "color" in v) return resolveSource(v as ThemeFile);
  return readDtcg(v);
}

export interface BuildOptions {
  readonly targets?: readonly Target[];
  /** Selectors per mode for tokens.css and shadcn-hsl.css. */
  readonly scopes?: Scopes;
  /** Dart class name (default AppTokens). */
  readonly className?: string;
}

export interface BuildResult {
  readonly files: Readonly<Record<string, string>>;
  /** The gate over the emitted tokens.css with the emitted manifest. */
  readonly gate: ContrastGateResult;
}

/** Build every requested output. The gate always runs; `report` only decides whether its markdown is written. */
export function buildTokens(source: ResolvedTheme, opts: BuildOptions = {}): BuildResult {
  const t = source;
  const targets = opts.targets ?? DEFAULT_TARGETS;
  const hsl = targets.includes("hsl"); // shadcn-hsl.css replaces tokens.css's alias block, and the gate reads both
  const css = emitCss(t, { ...(opts.scopes ? { scopes: opts.scopes } : {}), aliases: !hsl });
  const shadcn = hsl ? emitShadcnHsl(t, opts.scopes ? { scopes: opts.scopes } : {}) : "";
  const manifest = tokenManifest(t, { aliasForm: hsl ? "hsl" : "color" });
  const scopeEntries = opts.scopes ? Object.fromEntries(manifest.modes.map((m) => [m, opts.scopes?.[m] ?? DEFAULT_GATE_SCOPES[m]])) : undefined;
  const gate = gateCss([{ name: "tokens.css", text: css }, ...(hsl ? [{ name: "shadcn-hsl.css", text: shadcn }] : [])], manifest, scopeEntries ? { scopes: scopeEntries } : {});
  const files: Record<string, string> = {};
  for (const target of targets) {
    if (target === "css") files["tokens.css"] = css;
    else if (target === "tailwind4") files["tailwind-theme.css"] = emitTailwind4(t);
    else if (target === "tailwind3") files["tailwind.preset.mjs"] = emitTailwind3Preset(t);
    else if (target === "hsl") files["shadcn-hsl.css"] = shadcn;
    else if (target === "dart") files["tokens.g.dart"] = emitDart(t, opts.className ? { className: opts.className } : {});
    else if (target === "hex-module") {
      files["tokens.hex.ts"] = emitHexModule(t);
      files["tokens.json"] = emitTokensJson(t);
    } else if (target === "manifest") files["tokens.manifest.json"] = emitManifest(t, { aliasForm: hsl ? "hsl" : "color" });
    else if (target === "dtcg") files["tokens.dtcg.json"] = `${JSON.stringify(toDtcg(t), null, 2)}\n`;
    else files["contrast-report.md"] = formatContrastReport(gate, `Contrast report: ${t.id}`);
  }
  return Object.freeze({ files: Object.freeze(files), gate });
}
