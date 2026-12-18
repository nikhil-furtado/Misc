// Colour science and contrast-by-construction palette solving. Pure: no framework, no I/O, no clock, no randomness.
export { oklchToHex, toHex, type Oklch, type Rgb } from "./oklab";
export { hexToOklch, parseColor, safeHex, type ColorInput } from "./parse";
export { bestInk, blendOver, contrast, grade, luminance, mixHex, ratioLabel, type Grade } from "./contrast";
export {
  confusablePairs,
  deltaE2000,
  harmony,
  ramp,
  RAMP_STEPS,
  simulateCvd,
  type ConfusablePair,
  type Harmony,
  type Lab,
  type Vision,
} from "./science";
export {
  contrastMatrix,
  PAIR_RULES,
  ROLES,
  solvePalette,
  toDtcg,
  toneVars,
  type ContrastRow,
  type PairRule,
  type PaletteSeed,
  type Role,
  type RoleSet,
  type SolvedPalette,
  type Tone,
} from "./solver";
export { toward } from "./toward";
