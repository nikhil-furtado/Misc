# design-color-science

## Use when
Any app that reads or converts colours, measures WCAG 2 contrast, compares colours (CIEDE2000), simulates colour-vision deficiency, builds ramps and harmonies, or derives a NEW accessible theme from one or two brand colours. Pure TypeScript, no dependencies, no framework, never throws on bad input (typed or not: null options and prototype keys included).
- If you need "every text and control role readable on every surface, in light and dark", use `solvePalette`.
- If you need "fix this one colour so it passes on these backgrounds", use `toward`.

## Not for
- Re-deriving a theme someone authored: check it with `contrastMatrix`, repair single roles with `toward`.
- APCA or perceptual-contrast gating; colour extraction from images (k-means); CSS or token stylesheets (design-tokens-build); a fixed chart palette (design-dataviz-palette).

## Install
`foundry add design-color-science`. No env variables, no tables, no routes, no packages.

## Wire
```ts
// from a file in src/ (foundry add puts the module in src/foundry/design-color-science/)
import { safeHex, solvePalette, toDtcg, toneVars } from "./foundry/design-color-science/src/index";

const p = solvePalette({ brand: "#E8441A", mode: "both" });     // p.ok, p.roles.light / p.roles.dark, p.warnings
const card = toneVars(p.roles.light!, "surface");                // { bg, fg, fg2, line, pop, poptext, ctl, focus } | null
const tokens = toDtcg(p.roles.light!);                           // { color: { canvas: { $type: "color", $value } } } | null
const style = safeHex(userInput) ?? "#000000";                   // the only thing to splice into an inline style
```
Parse and convert (`src/parse.ts`, `src/oklab.ts`): `parseColor(input): Rgb | null` (hex 3/4/6/8, rgb()/rgba(), hsl()/hsla(), oklch(), named basics); `safeHex(input): string | null` (#RGB or #RRGGBB only, normalised to #RRGGBB); `toHex(rgb)`; `hexToOklch(color): Oklch | null`; `oklchToHex(l, c, h)` (gamut-mapped by chroma). Types `Rgb { r, g, b, a }` (0-255, alpha 0-1), `Oklch { l, c, h }`, `ColorInput` (string or `{ r, g, b, a? }`).

Contrast (`src/contrast.ts`): `luminance(color)`; `contrast(fg, bg)` (a translucent fg is composited first); `ratioLabel(ratio)` (floored, "n/a" for NaN); `grade(ratio, { large? }): Grade` (`"AAA" | "AA" | "AA-large" | "fail"`); `bestInk(bg, candidates = black, white)`; `blendOver(fg, bg, alpha?)`; `mixHex(a, b, t)` (OKLab).

Science (`src/science.ts`): `ramp(color)` -> 11 steps keyed by `RAMP_STEPS` (50-950, the colour kept at its nearest step); `harmony(color, kind: Harmony)` (complementary, analogous, triadic, split, tetradic, monochrome); `deltaE2000(a, b, { kL, kC, kH }?)` on colours or `Lab { L, a, b }`; `simulateCvd(color, vision: Vision, severity = 1)` (`"normal" | "protan" | "deutan" | "tritan"`, Machado 2009); `confusablePairs(palette, { minDeltaE, visions? }): ConfusablePair[] | null` closest first (null for a threshold that is not a finite positive number or an unknown vision).

Solver (`src/solver.ts`): `ROLES` and `type Role`, `type RoleSet`; `PAIR_RULES: readonly PairRule[]` (`{ fg, bg, min, purpose }`); `solvePalette(seed: PaletteSeed, { rules? }): SolvedPalette` (`PaletteSeed { brand, secondary?, paper?, mode? }`, `SolvedPalette { ok, roles, matrix, notes, warnings }`); `contrastMatrix(roles, { mode?, rules? }): ContrastRow[]`; `toward(color, backgrounds, minRatio, { preserveHue?, direction? })`; `toneVars(roles, tone: Tone)` (canvas, surface, inverse, signal; #RRGGBB slots, null when a role is not a hex colour); `toDtcg(roles)`.

## Gotchas
- Ratios are floored for display: `ratioLabel(4.499)` is "4.4". Decide pass or fail on the raw ratio (`ContrastRow.ok`), never on the label.
- An unreadable colour gives `NaN` from `luminance`, `contrast` and `deltaE2000`; NaN fails every `>=` check and grades "fail". Functions that return a colour return null instead.
- Only `safeHex` output (or a solver role or `toneVars` slot, always #RRGGBB) may go into an inline style. `parseColor` accepts CSS syntax and is not a sanitiser. `safeHex` is single-line: a value with a line break before or after the hex is null.
- `PAIR_RULES` checks every text and control role on canvas, surface-1 and surface-2. A custom `rules` list replaces the table; keep a row per surface.
- `toward` solves against the WORST background. Pass every surface the colour will sit on, not only the page. It searches darker AND lighter (the better extreme first), so a colour between a light page and a dark fill is found when one exists on the colour's lightness line (to 0.0025 lightness); `direction` limits it to one side.
- Solved vs only checked: `solvePalette` solves every rule whose fg is a solved role (ink-1, ink-2, line-1, line-3, ring, on-inverse, on-signal, signal-ink, secondary-ink) and whose bg is a background role (canvas, surface-1, surface-2, surface-inverse, signal, secondary), all of a role's rules together, each with its own minimum. Rules whose fg is a background role, or whose bg is another foreground role, are only checked: a failure is a warning, never fixed.
- The focus slot of every tone is that tone's text colour (`ring` is `ink-1`), so focus inherits the section's contrast. Do not give the ring an accent colour.
- The signal (brand) colour is never moved. Its label `on-signal` and text twin `signal-ink` are solved. Black or white always reaches 4.5:1 on a fill, so a label always exists.
- A mid-tone `paper` is tinted (light) or shaded (dark) until body text reaches 7:1, and a note says so. A paper whose lightness belongs to the other mode is not used (warning).
- `ok` is false whenever a rule fails or an input was replaced, a seed is translucent (alpha < 1, used as opaque) or an entry of `rules` is not a pair rule; read `warnings`. `notes` say what moved and why.
- Hue drift: `toward` keeps OKLCH hue and chroma while it moves lightness. The gamut can still cut chroma (the twin keeps at least 90% of what sRGB can show there); a saturated signal's text twin stays within 12 degrees of its hue. Below L 0.1, 8-bit rounding can move the hue of a near-black.
- WCAG 2.x is the gate. It disagrees with perceived contrast for dark mode and thin type. APCA is out of scope: no APCA helper is shipped, so do not gate on one.
- The solver is for NEW themes only. A surveyed or hand-authored theme is never replaced by a solved one: measure it with `contrastMatrix` and repair failing roles with `toward`.
- CVD severity between 0 and 1 interpolates linearly to the severity-1 matrix (an approximation of Machado's per-severity tables).

## Verify
`foundry verify design-color-science --strict`. The tests live in `test/`; run them with `npx vitest run modules/design-color-science`. The smoke is `npx tsx examples/usage.ts`.
