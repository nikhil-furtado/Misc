# Brief: design-tokens-contract

Token contract v1: roles, scales, contrast pairs table, reference theme

| field | value |
|---|---|
| layer | design |
| kind | lib |
| track | ts-next |
| tier | A |
| wave | 2 |
| cut | core |
| priority | P0 |
| effort | L |
| weight | 2.5 |
| dest | modules/design-tokens-contract |
| size_budget | {"src_lines": 2500} |
| also_writes | [] |

Summary: The single contract: about 60 required colour roles (canvas, surface-1..3, ink-1..4, line-1..3, signal family, four state tones, viz slots) plus space/type/radius/shadow/density/motion/z/breakpoint scales, the data-driven contrast pairs table (including the two historic contrast regressions as rows), vizRules, and the neutral foundry-plain reference theme.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `foundry-schemas` -> `tools/schema` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- modules/design-tokens-contract/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)
- modules/design-tokens-contract/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)
- modules/design-tokens-contract/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)
- modules/design-tokens-contract/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)
- modules/design-tokens-contract/src/index.ts (pure public surface: no react or next imports)
- modules/design-tokens-contract/src/{server,next}.ts (framework glue only where framework APIs are needed)
- modules/design-tokens-contract/test/*.test.ts (vitest; test titles cite invariant ids)

## Acceptance (every item must be demonstrably true; run the commands)

- foundry verify design-tokens-contract --strict exits 0 once module-verify and module-verify-runtime exist; until then (Tier A bootstrap) accept on strict tsc, the unit's own tests under TZ=Asia/Kolkata and UTC, and guard-scanners over modules/design-tokens-contract. kit-conformance re-runs verify --strict on every Tier A module and sends a failing unit back to its owner
- PROVENANCE.md lists every source test file of this unit as ported or not portable with a reason (check C24); every candidate verification item below maps to a test, a manifest lesson, an AGENT.md gotcha or a recorded not-testable reason
- `tsc --noEmit` on `tokens/index.ts`; vitest: every role in the manifest is declared in every scope; no `var(--x)` without a declaration (parse test).
- contrast-gate passes for the reference theme in both modes (acceptance criterion, run in CI).
- Tailwind v4 build of a fixture using bg-canvas, text-ink-1, border-line-1 and a `.theme-light` island inside `.dark`: computed colours match the light scope.
- Gate check: text on `.glass` over worst-case backgrounds meets 4.5:1 in both themes.
- `@supports not (backdrop-filter)` fixture falls back to an opaque surface.
- src line count is within the size budget for effort L

## Notes

- Contract roles follow the cluster vocabulary (signal, not action). A theme must define every role in every mode it declares; the schema rejects an incomplete theme.
- Freeze v1 at kit-conformance; afterwards additive only.
- Absorbs candidates: tokens-core, surface-elevation.
- Interface sketches: [tokens-core] Files: `tokens/tokens.css` (scopes `:root,.theme-light`, `.dark`, optional `[data-theme=<language>]`, `@theme inline`, `@custom-variant dark (&:where(.dark, .dark *))` that excludes `.theme-light`), `tokens/tokens.manifest.json`, `tokens/index.ts` (`TOKEN_ROLES`, `type ThemeTokens`, `tokenVar(role)`). Semantic roles (… || [surface-elevation] Tokens `--radius-sm|md|lg|pill`, `--shadow-1|2|3` (two-layer, tinted with an ink token), `--shadow-overlay`; utilities `.surface`, `.surface-raised`, `.glass` (backdrop-filter with `@supports not` opaque fallback), `.glow-<role>`, `.grain` (svg noise data URI), `.chamfer`, `.atmosphere`; TS `OVERLAY_STYLES.{popover, m…
- Lesson L0286 [tokens-core]: Declare tokens twice: raw CSS variables per scope plus a Tailwind v4 `@theme inline` alias block; components never need `dark:` variants and one attribute flips the theme.
- Lesson L0287 [tokens-core]: Redeclare the shadcn alias block on every scope, otherwise a forced `.theme-light` subtree inside `.dark` inherits dark aliases (evntx).
- Lesson L0288 [tokens-core]: Dark mode is selected, not inverted: reverse the sequential ramp and re-derive soft/ink status pairs against the dark surface (edubuddy, nitksaa, picasso).
- Lesson L0325 [surface-elevation]: Border and shadow are mutually exclusive on one element (web-design doctrine): if border is present, shadow alpha stays under 0.04.
- Lesson L0326 [surface-elevation]: Layered two-shadow elevation (ambient plus key) reads better than a single default soft shadow; the default soft shadow is a tell (ST13).
- Risk [tokens-core]: Tailwind v3 consumers (isw, cohost, clinicos) cannot use `@theme inline`; tokens-build must emit the v3 preset form.
- Risk [surface-elevation]: backdrop-filter is expensive on low-end phones; document a budget and provide a no-blur preset.
- Externals (pin each in pins.json, never in the unit): postcss (dev, parse tests), tailwindcss@4 (peer), vitest (dev)
- Split seam if it overruns: (a) tokens-core; (b) surface-elevation. (b) uses only (a)'s exported types.
- Tier A bootstrap: `foundry verify` does not exist yet when this unit is built. Accept on strict tsc, the unit's own tests (TZ=Asia/Kolkata and UTC) and guard-scanners over the unit directory; the unit is verified for real when kit-conformance re-runs `foundry verify --strict` over every Tier A module.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **evntx** (primary): [tokens-core] Structure of the file: tokens on `:root,.theme-light` and `.dark`, shadcn alias block redeclared on every scope, `@theme inline` map, canvas/surface-1..3/ink-1..3/line-1/line-ink/signal(+ink,+wash)/state (mark+wash) roles, viz-1..8, radius…
  - `/home/user/evntx/apps/web/src/app/globals.css`  [752 lines]
  - `/home/user/evntx/docs/DESIGN.md`  [576 lines]
- **nitksaa** (primary): [tokens-core] OKLCH authoring with hue-locked neutrals, and every state carrying soft + border + ink variants so badges never invent colours. | [surface-elevation] Radius, tinted shadow and motion token trio defined next to the palette.
  - `/home/user/nitksaa/src/app/globals.css`  [219 lines]
- **getfit** (secondary): [tokens-core] Layering discipline (raw hex vars, then `@theme inline`), scoped landing token set (`[data-board]`) living beside light and dark, `chart` series and state pairs with documented ratios.
  - `/home/user/getfit/src/app/globals.css`  [955 lines]
- **stridez** (secondary): [tokens-core] Layered ramps (paper, turf, gold) with going/grade ramps rebuilt in OKLCH monotonic lightness.
  - `/home/user/stridez/src/styles/tokens.css`  [566 lines]
  - `/home/user/stridez/src/styles/globals.css`  [544 lines]
- **tcktng** (secondary): [surface-elevation] Shadows, glass, gradients, grain and ticket-date edge utilities.
  - `/home/user/tcktng/src/app/globals.css`  [481 lines]
  - `/home/user/tcktng/src/app/theme.css`  [158 lines]
- **vep** (secondary): [surface-elevation] Ink-tinted elevation scale, card surface, coloured glows, ambient page atmosphere with glass layer and selection style.
  - `/home/user/vep/apps/web/src/app/globals.css`  [466 lines]
- **edubuddy** (reference): [tokens-core] `data-theme` single-attribute resolution, status pairs good/warning/serious/critical, `color-scheme` per theme.
  - `/home/user/edubuddy/src/app/globals.css`  [334 lines]
- **mrko** (reference): [surface-elevation] Glass CSS system whose light mode needs `!important` remaps (inferior).
  - `/home/user/mrko/agency-os/src/styles/globals.css`  [319 lines]

## Absorbed candidates (2)

### tokens-core: Semantic design token contract (CSS variables + Tailwind v4 bridge)  [P0/L]

The single contract every Foundry app themes against: a three-layer token file (raw ramps, semantic roles, shadcn alias block) declared once per theme scope, bridged to utilities with Tailwind v4 `@theme inline`, plus a machine-readable role manifest that the contrast gate, the build emitters, the specimen page and the lint all read.

**best_of_breed_reason**:
evntx Datum is the only token file that is complete (surfaces, ink, lines, signal, four states with mark and wash steps, 8 viz slots, density, shadcn alias) and is CI-enforced by a pure-text WCAG test of about 40 pairs per theme.

**interface**:
Files: `tokens/tokens.css` (scopes `:root,.theme-light`, `.dark`, optional `[data-theme=<language>]`, `@theme inline`, `@custom-variant dark (&:where(.dark, .dark *))` that excludes `.theme-light`), `tokens/tokens.manifest.json`, `tokens/index.ts` (`TOKEN_ROLES`, `type ThemeTokens`, `tokenVar(role)`). Semantic roles (CSS custom properties): canvas, surface-1/2/3, overlay; ink-1/2/3/inverse; line-1, line-2, line-ui (3:1 non-text), line-ink; signal, signal-ink (text drawn on signal), signal-wash, signal-text; state roles positive/caution/critical/info each with `-mark`, `-wash`, `-line`, `-ink`; ring; viz-1..8 and seq/div ramps (owned by dataviz-palette); radius-sm/md/lg/pill; shadow-overlay; row-h/ctl-h/cell-x (owned by display-preferences).

**generalization**:
- Drop product prefixes (manch, ef, eb, sz): keep short unprefixed semantic names and prefix only where an alias collides with a library variable.
- Replace Datum literal values with a neutral reference theme (two modes) authored once; presets override it.
- Author dark as a separate selected palette, never an inverted copy: re-pick state wash/ink pairs and validate against the dark surfaces (edubuddy/nitksaa lesson).

**verification**:
- `tsc --noEmit` on `tokens/index.ts`; vitest: every role in the manifest is declared in every scope; no `var(--x)` without a declaration (parse test).
- contrast-gate passes for the reference theme in both modes (acceptance criterion, run in CI).
- Tailwind v4 build of a fixture using bg-canvas, text-ink-1, border-line-1 and a `.theme-light` island inside `.dark`: computed colours match the light scope.

**risks**:
- Tailwind v3 consumers (isw, cohost, clinicos) cannot use `@theme inline`; tokens-build must emit the v3 preset form.

**lessons**:
- Declare tokens twice: raw CSS variables per scope plus a Tailwind v4 `@theme inline` alias block; components never need `dark:` variants and one attribute flips the theme.
- Redeclare the shadcn alias block on every scope, otherwise a forced `.theme-light` subtree inside `.dark` inherits dark aliases (evntx).
- Dark mode is selected, not inverted: reverse the sequential ramp and re-derive soft/ink status pairs against the dark surface (edubuddy, nitksaa, picasso).

**external**: ["tailwindcss@4 (peer)", "postcss (dev, parse tests)", "vitest (dev)"]

### surface-elevation: Surface and elevation recipes (radius, tinted shadows, glass, glow, grain, chamfer, overlays)  [P2/M]

The shape and depth vocabulary: a radius scale, ink-tinted layered elevation, a border-or-shadow rule, glass and glow utilities with solid fallbacks, grain and atmosphere backgrounds, chamfered housings, and shared overlay, menu and media-plate style constants so popovers, menus and tooltips look the same.

**best_of_breed_reason**:
nitksaa defines shape and elevation as tokens beside colour; vep has the most careful tinted elevation and atmosphere; picasso is the only repo that centralised overlay styles with a test. mrko's glass is the weakest (light mode needs !important).

**interface**:
Tokens `--radius-sm|md|lg|pill`, `--shadow-1|2|3` (two-layer, tinted with an ink token), `--shadow-overlay`; utilities `.surface`, `.surface-raised`, `.glass` (backdrop-filter with `@supports not` opaque fallback), `.glow-<role>`, `.grain` (svg noise data URI), `.chamfer`, `.atmosphere`; TS `OVERLAY_STYLES.{popover, menu, tooltip, mediaPlate}`; doctrine helper: border greater than 0 means shadow alpha below 0.04.

**generalization**:
- Express shadows as ink-tinted via `color-mix` against `--ink-1` so they follow the theme.
- Add `prefers-reduced-transparency` fallback for glass (gap in all repos).

**verification**:
- Gate check: text on `.glass` over worst-case backgrounds meets 4.5:1 in both themes.
- `@supports not (backdrop-filter)` fixture falls back to an opaque surface.

**risks**:
- backdrop-filter is expensive on low-end phones; document a budget and provide a no-blur preset.

**lessons**:
- Border and shadow are mutually exclusive on one element (web-design doctrine): if border is present, shadow alpha stays under 0.04.
- Layered two-shadow elevation (ambient plus key) reads better than a single default soft shadow; the default soft shadow is a tell (ST13).


## Ledger lessons mapped to this unit (5)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L0286 [defect] (tokens-core): Declare tokens twice: raw CSS variables per scope plus a Tailwind v4 `@theme inline` alias block; components never need `dark:` variants and one attribute flips the theme.
- L0287 [design] (tokens-core): Redeclare the shadcn alias block on every scope, otherwise a forced `.theme-light` subtree inside `.dark` inherits dark aliases (evntx).
- L0288 [design] (tokens-core): Dark mode is selected, not inverted: reverse the sequential ramp and re-derive soft/ink status pairs against the dark surface (edubuddy, nitksaa, picasso).
- L0325 [design] (surface-elevation): Border and shadow are mutually exclusive on one element (web-design doctrine): if border is present, shadow alpha stays under 0.04.
- L0326 [design] (surface-elevation): Layered two-shadow elevation (ambient plus key) reads better than a single default soft shadow; the default soft shadow is a tell (ST13).

## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
