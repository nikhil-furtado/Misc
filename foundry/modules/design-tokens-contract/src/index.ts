// design-tokens-contract: token contract v1. Pure data and pure checks; no framework, no I/O.
// The stylesheets (css/tokens.css, css/tailwind-theme.css, css/surfaces.css), the reference theme file
// (themes/foundry-plain.theme.json) and the JSON contract (contract/tokens.manifest.json) travel with this module.
export { CONTRACT_VERSION, MODES, STATE_TONES, ROLE_GROUPS, TOKEN_ROLES, isTokenRole, tokenVar } from "./roles";
export type { Mode, TokenRole, ThemeTokens } from "./roles";
export { SPACE, TYPE_STEPS, FONT_ROLES, RADIUS, SHADOW, DENSITY, MOTION, Z, BREAKPOINTS, GLASS, scaleVar } from "./scales";
export { PAIRS, VIZ_RULES, REGRESSIONS } from "./pairs";
export type { PairRow } from "./pairs";
export { themeProblems, resolveTheme, ThemeContractError } from "./theme";
export type { ThemeFile } from "./theme";
export { FOUNDRY_PLAIN } from "./reference";
export { contrastHex, checkPairs, checkGlass, gateTheme } from "./gate";
export type { GateReport } from "./gate";
export { OVERLAY_STYLES, shadowAlpha, borderShadowConflict } from "./surfaces";
export { ALIASES, contractManifest } from "./manifest";
