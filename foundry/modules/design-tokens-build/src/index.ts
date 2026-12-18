// design-tokens-build: token build and contrast gate. Pure: a theme file or DTCG document in, strings out; the gate
// reads stylesheet text. File IO lives in ./server. No framework, no runtime dependency.
export { TokenBuildError, RESERVED_NAMES, resolveSource, checkResolved } from "./model";
export type { ResolvedTheme, ExtensionPair } from "./model";
export { colorReader } from "./color";
export { toDtcg, readDtcg } from "./dtcg";
export { themeScopes, emitCss, emitShadcnHsl, emitTailwind4 } from "./emit-css";
export type { Scopes } from "./emit-css";
export { emitTailwind3Preset, emitDart } from "./emit-platforms";
export { emitHexModule, emitTokensJson, emitThemeColors, tokenManifest } from "./emit-data";
export type { TokenManifest, Exemption } from "./emit-data";
export { SOLVER_RENAMES, withSolvedRoles } from "./solver-bridge";
export type { CssSource } from "./css-parse";
export { PAIR_GROUPS, DEFAULT_GATE_SCOPES, MAX_VARIANTS, gateCss, formatContrastReport } from "./gate";
export type { GateManifest, ContrastGateOptions, ContrastGateResult } from "./gate";
export { TARGETS, parseTargets, readThemeSource, buildTokens } from "./build";
export type { Target, BuildOptions, BuildResult } from "./build";
