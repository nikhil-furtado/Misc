# design-tokens-contract

## Use when
An app themes through semantic colour roles and shared scales, has light and dark (and forced-light islands such as a
light card inside a dark page), and wants every theme gated for contrast before it ships. Token contract v1: 60 roles,
the scales, the pairs table, mode-scoped CSS, a Tailwind v4 bridge, surface utilities and the `foundry-plain` theme.

## Not for
- Deriving a new palette from a brand colour: design-color-science. Tailwind v3 presets, Dart or JSON outputs: `foundry tokens`.
- Base element styles and focus rings (design-base-css); chart components (design-dataviz).

## Install
`foundry add design-tokens-contract`. No env variables, tables, routes or runtime packages. Tailwind v4 is the app's
own peer; `postcss` and `vitest` are dev pins for the tests.

## Wire
```css
@import "tailwindcss";
@import "<module>/css/tokens.css";          /* scales, then light, dark, then aliases + shadows on every scope */
@import "<module>/css/tailwind-theme.css";  /* @theme inline reference: bg-canvas -> var(--canvas) */
@import "<module>/css/surfaces.css";        /* .surface .surface-raised .glass .glow-* .grain .chamfer .atmosphere */
```
```ts
const report = gateTheme(theme);                 // GateReport { ok, problems, modes }; run it in CI on every theme
const t = resolveTheme(FOUNDRY_PLAIN, "dark");   // ThemeTokens; throws ThemeContractError (.problems) if incomplete
const css = `color: ${tokenVar("ink-2")}; gap: var(${scaleVar("space", "s")})`;
```
Flip a region with a class or attribute: `.dark` / `[data-mode="dark"]`, `.theme-light` / `[data-mode="light"]`;
density with `[data-density="compact|default|comfortable"]`; glass with `[data-glass="solid"]` or `.glass-solid`.

Roles (`src/roles.ts`): `CONTRACT_VERSION` (1), `MODES`, type `Mode`, `STATE_TONES`, `ROLE_GROUPS` (surface, ink,
line, signal, state, viz), `TOKEN_ROLES` (the 60, equal to the theme schema), type `TokenRole`, type `ThemeTokens`,
`isTokenRole(name)`, `tokenVar(role, fallback?)` ("var(--ink-2)"; throws TypeError on a non-role).
Scales (`src/scales.ts`): `SPACE`, `TYPE_STEPS`, `FONT_ROLES`, `RADIUS`, `SHADOW`, `DENSITY`, `MOTION`, `Z`,
`BREAKPOINTS` (literal rem; media queries cannot read variables), `GLASS` (surface-1 at 82%, 12px blur),
`scaleVar(scale, key)` (the property name, "--step-1", "--radius-card"; throws on an unknown key).
Pairs (`src/pairs.ts`): `PAIRS` (87 rows of type `PairRow { fg, bg, min, purpose, regression? }`), `VIZ_RULES`
(slot order, deltaE floors, hue gap from the signal), `REGRESSIONS` (rows pinned after past failures).
Themes (`src/theme.ts`, `src/reference.ts`): type `ThemeFile`, `themeProblems(theme)` (sentences, never more than 24
characters of a value), `resolveTheme`, `ThemeContractError`, `FOUNDRY_PLAIN` (deep-frozen; also
`themes/foundry-plain.theme.json`). Gate (`src/gate.ts`): type `ColorReader` (value -> `[r, g, b, a]`, sRGB 0-255
gamut-mapped and alpha 0-1, or null), type `GateReport`; `checkPairs(tokens, { pairs?, contrast?, read? })`,
`checkGlass(tokens, { opacity?, read? })`, `gateTheme(theme, { read?, contrast? })`.
Surfaces (`src/surfaces.ts`): `OVERLAY_STYLES` (popover, menu, tooltip, mediaPlate class recipes),
`shadowAlpha(css, resolve?)`, `borderShadowConflict(borderPx, alpha)`.
Manifest (`src/manifest.ts`): `ALIASES` (shadcn names to roles), `contractManifest()`; `contract/tokens.manifest.json`
is its byte-equal JSON for tools that do not run TypeScript.

## Gotchas
- Aliases (`--primary`, `--card` ...) and `--shadow-*` are redeclared on EVERY mode scope. A var() alias declared only
  on `:root` resolves there and a `.theme-light` island inside `.dark` inherits the dark value. Keep the last block.
- Density and reduced motion live on `:root` and `[data-density]` only, never inside a mode scope, or a mode island
  would reset the density of the region around it.
- The bridge is `@theme inline reference`. Without `reference` Tailwind emits `--radius-sm: var(--radius-sm)`, a cycle
  that voids the token. Never write `dark:` in shared components; roles flip by scope. `dark:` follows the nearest mode
  scope: a light `<html>` never blocks a dark section, a light island inside dark is excluded, a dark island inside
  that is dark again. A light island one level deeper (dark > light > dark > light) is NOT supported by `dark:`
  (tokens still resolve there); use roles, not `dark:`, inside nested islands.
- One edge per element: a border OR a shadow. With a border, shadow alpha stays under 0.04 (`borderShadowConflict`);
  an unreadable shadow counts as visible. Do not copy a card with `border` plus a soft shadow.
- Elevation is two layers, ambient then key, tinted with `--shadow-ambient` / `--shadow-key` (ink-1 in light,
  surface-sunken in dark). A single default soft shadow is a tell.
- Glass budget: `backdrop-filter` is expensive on low-end phones. At most one blurred layer on screen; long lists and
  sticky bars use the solid preset. `.glass` is opaque without blur support, under `prefers-reduced-transparency`
  and in the solid preset; never patch glass for light mode with `!important`.
- The built-in reader is hex only. `rgb()`, `hsl()` and `oklch()` are valid theme values: pass `read` (a ColorReader,
  e.g. from design-color-science) to `gateTheme`; it drives pairs, glass and the chart hue gap. An injected `contrast`
  alone reaches pairs only: then signal, viz-1..8, surface-1, ink-1 and ink-2 must be hex, and the gate says so.
- Alias names (`background`, `primary`, `secondary`, `muted`, `accent`, `card`, `chart-1`... every `ALIASES` key) are
  reserved: no role may take one. design-color-science's `secondary` / `secondary-ink` extension must be renamed
  before design-tokens-build reads solver output, or it would overwrite the `--secondary` alias.
- Role values must match the anchored colour pattern; `themeProblems` rejects anything that could leave a declaration.
- A theme defines every role in every mode it declares and nothing for a mode it does not. A forced mode is the only one.
- Dark is selected, not inverted: re-pick washes and inks against the dark surfaces and run the ramp away from the canvas.
- Links rely on `signal-ink` (4.5:1 on the canvas, surfaces 1 to 3 and the signal wash); `signal` itself is a fill colour at 3:1 against the canvas.
- Tailwind v3 apps cannot read `@theme`: take the v3 preset from `foundry tokens`, never a copy of tailwind-theme.css.
- After changing pairs, scales or aliases, regenerate `contract/tokens.manifest.json` (a test compares it byte for byte).

## Verify
`foundry verify design-tokens-contract --strict`. The Tailwind fixture runs when the app has tailwindcss installed
(or `FOUNDRY_TAILWIND_DIR` names a directory holding it) and is skipped otherwise.
