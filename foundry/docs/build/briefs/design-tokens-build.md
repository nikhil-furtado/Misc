# Brief: design-tokens-build

Token build and contrast gate

| field | value |
|---|---|
| layer | design |
| kind | lib |
| track | node |
| tier | A |
| wave | 3 |
| cut | core |
| priority | P0 |
| effort | L |
| weight | 2.0 |
| dest | modules/design-tokens-build |
| size_budget | {"src_lines": 2500} |
| also_writes | [] |

Summary: Dependency-free build from theme.json to CSS variables, Tailwind v4 @theme inline, shadcn alias block, hex module for email/PDF/OG, DTCG JSON, Flutter tokens.g.dart and a v3 migration preset; contrast gate over the final cascade including overrides.css.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `design-tokens-contract` -> `modules/design-tokens-contract` (design/lib)
- `design-color-science` -> `modules/design-color-science` (design/lib)
- `foundry-schemas` -> `tools/schema` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- modules/design-tokens-build/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)
- modules/design-tokens-build/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)
- modules/design-tokens-build/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)
- modules/design-tokens-build/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)
- modules/design-tokens-build/src/index.ts (pure public surface: no react or next imports)
- modules/design-tokens-build/src/{server,next}.ts (framework glue only where framework APIs are needed)
- modules/design-tokens-build/test/*.test.ts (vitest; test titles cite invariant ids)

## Acceptance (every item must be demonstrably true; run the commands)

- foundry verify design-tokens-build --strict exits 0 once module-verify and module-verify-runtime exist; until then (Tier A bootstrap) accept on strict tsc, the unit's own tests under TZ=Asia/Kolkata and UTC, and guard-scanners over modules/design-tokens-build. kit-conformance re-runs verify --strict on every Tier A module and sends a failing unit back to its owner
- PROVENANCE.md lists every source test file of this unit as ported or not portable with a reason (check C24); every candidate verification item below maps to a test, a manifest lesson, an AGENT.md gotcha or a recorded not-testable reason
- Golden-file snapshot tests per emitter against a fixture theme (CSS, tailwind4, tailwind3, hsl, dart, hex module).
- Round-trip: `toDtcg` then `readDtcg` returns the original; alias cycle and depth over 8 throw a typed error.
- Gate fails on a fixture with ink-3 at 3.97:1 (edubuddy light #7c8085) and passes after the documented fix (#666a70).
- Gate passes the tokens-core reference theme and every shipped preset in both modes (run in the presets candidates).
- Parser self-test across hex, rgb, hsl triplet and oklch fixtures and alias chains.
- src line count is within the size budget for effort L

## Notes

- jsdom axe cannot check colour contrast. Contrast is proven by this token pair gate plus one real-browser axe pass per theme and mode in the kitchen-sink app (tpl-kitchen-sink).
- Absorbs candidates: tokens-build, contrast-gate.
- Interface sketches: [tokens-build] CLI: `foundry tokens build <tokens.json> --out <dir> [--targets css,tailwind4,tailwind3,hsl,dart,hex-module,manifest] [--themes light,dark,<preset>] [--check]`. Library: `toDtcg(theme)`, `readDtcg(json) -> ResolvedTheme` (alias-resolving), `emitCss(resolved, {scopes})`, `emitTailwind4(resolved)`, `emitTailwind3Preset(… || [contrast-gate] Vitest: `defineContrastSuite({cssFile, scopes: {light: ':root,.theme-light', dark: '.dark'}, pairs, expand: {ink: [...], surface: [...]}, vizHueBan: [10,40], minDeltaE})`. CLI: `foundry theme check --css tokens.css --manifest tokens.manifest.json [--scope name=selector]... [--json]`. Pair entry: `[fg, bg, min, purpose]`…
- Lesson L0289 [tokens-build]: Tokens were not tokenised in cohost: one Tailwind ramp plus #E8441A hard-coded in about 48 files, globals.css, email, embed script and manifest.
- Lesson L0290 [tokens-build]: Print, email and PDF layers drifted into another visual language (Inter, slate, indigo, gradients) in evntx; a shared hex module prevents it.
- Lesson L0291 [tokens-build]: Helvetica has no rupee sign and Devanagari does not render in PDFs without an embedded font: PDF targets need the font list from font-pipeline, not just colours (getfit).
- Lesson L0301 [contrast-gate]: A pure-text contrast test over the CSS file turns tokens into a CI contract; every new token pair must be added (evntx), so make the manifest the source and fail on uncovered tokens.
- Lesson L0302 [contrast-gate]: A palette redesign produced 632 axe contrast failures on 18 routes that looked fine in screenshots; run axe on rendered pages in both themes (getfit).
- Lesson L0303 [contrast-gate]: Regression fixtures from the portfolio: edubuddy light ink-3 3.97:1; picasso dark ink-3 on surface-2 4.19:1 and solid warn 3.08:1; vep warn badge 3.99:1.
- Risk [tokens-build]: DTCG 2025.10 is young; keep the reader tolerant of the older `$type` inheritance forms.
- Risk [contrast-gate]: WCAG ratios on semi-transparent tokens depend on the surface underneath; compositing over canvas is an approximation.
- Externals (pin each in pins.json, never in the unit): @axe-core/playwright and @playwright/test (optional dev), none at runtime (pure Node 20+), postcss (dev), vitest (dev)
- Tier A bootstrap: `foundry verify` does not exist yet when this unit is built. Accept on strict tsc, the unit's own tests (TZ=Asia/Kolkata and UTC) and guard-scanners over the unit directory; the unit is verified for real when kit-conformance re-runs `foundry verify --strict` over every Tier A module.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **evntx** (primary): [contrast-gate] 129-line pure-text test: parses hex blocks per scope and asserts ~40 `[fg, bg, min, purpose]` pairs per theme.
  - `/home/user/evntx/apps/web/test/tokens.test.ts`  [129 lines]
- **harness** (primary): [tokens-build] `toDtcg` (DTCG 2025.10 with alias references like `{color.slug.step}`), `dtcgColors` alias-resolving reader (depth limit 8), `toCssVars`, `toTailwindTheme` (@theme with oklch ramps), `tokenColors` slug collision guards (reserved names and… | [contrast-gate] CSS specificity guard for light gauge overrides, every text token at least 4.5:1 on all surfaces (found the `--faint` 2.98:1 bug), `--line-ui` 3:1, stage tokens in both themes.
  - `/home/user/harness/shared/brandExport.ts`  [289 lines]
  - `/home/user/harness/tests/pages/theme-css.test.ts`  [214 lines]
- **isw** (secondary): [tokens-build] Shape of a Tailwind v3 preset that carries brand tokens plus keyframes, to emit for v3 consumers.
  - `/home/user/isw/packages/ui/tailwind-preset.ts`  [103 lines]
  - `/home/user/isw/packages/ui/src/styles.css`  [33 lines]
- **picasso** (secondary): [contrast-gate] Parses `oklch()` tokens from globals.css, converts to hex, checks NORMAL_TEXT pairs in both themes; grades and null-safe helpers.
  - `/home/user/picasso/tests/unit/ui/token-contrast.test.ts`  [127 lines]
  - `/home/user/picasso/tests/unit/ui/color-contrast.test.ts`  [75 lines]
- **clinicos** (reference): [tokens-build] shadcn HSL-triplet var form (`--primary: 222 47% 11%`) mapped via `hsl(var(--x))`.
  - `/home/user/clinicos/frontend/tailwind.config.js`  [67 lines]
- **dd** (reference): [tokens-build] Second sample of unused shadcn HSL vars with a `.dark` block.
  - `/home/user/dd/styles.css`  [148 lines]
- **gmblr** (reference): [contrast-gate] Audited contrast-pair table as the human-readable pair manifest.
  - `/home/user/gmblr/DESIGN.md`  [7 lines]

## Absorbed candidates (2)

### tokens-build: Token build: DTCG source to CSS, Tailwind, shadcn HSL, Dart and email/PDF  [P1/M]

A dependency-free Node CLI that treats a DTCG 2025.10 JSON file as the source of truth and emits every consumer form from it: multi-theme CSS, Tailwind v4 `@theme`, the legacy Tailwind v3 preset, shadcn HSL triplets, a Dart constants file, plain hex modules for email and PDF, and theme-color values for manifests, with a `--check` mode that fails on drift.

**best_of_breed_reason**:
harness/brandExport.ts is the only DTCG implementation in the portfolio, has alias resolution with a depth guard and slug-collision protection, and is covered by tests.

**interface**:
CLI: `foundry-tokens build <tokens.json> --out <dir> [--targets css,tailwind4,tailwind3,hsl,dart,hex-module,manifest] [--themes light,dark,<preset>] [--check]`. Library: `toDtcg(theme)`, `readDtcg(json) -> ResolvedTheme` (alias-resolving), `emitCss(resolved, {scopes})`, `emitTailwind4(resolved)`, `emitTailwind3Preset(resolved)`, `emitShadcnHsl(resolved)`, `emitDart(resolved, {className})`, `emitHexModule(resolved)` (for email/PDF/OG), `emitThemeColors(resolved) -> {light, dark}`. DTCG `$extensions.foundry` carries per-token contrast pairs and the `required` flag shared with the manifest.

**generalization**:
- Lift `brandExport.ts` out of the harness Settings/brand store types; accept a plain `ThemeSource` object.
- Add semantic-layer support: `{color.ink.1}`-style aliases across modes, with one value per mode (`$extensions.mode.dark`).
- Keep emitters pure functions returning strings so snapshot tests are trivial; the CLI only does file IO.

**verification**:
- Golden-file snapshot tests per emitter against a fixture theme (CSS, tailwind4, tailwind3, hsl, dart, hex module).
- Round-trip: `toDtcg` then `readDtcg` returns the original; alias cycle and depth over 8 throw a typed error.

**risks**:
- DTCG 2025.10 is young; keep the reader tolerant of the older `$type` inheritance forms.

**lessons**:
- Tokens were not tokenised in cohost: one Tailwind ramp plus #E8441A hard-coded in about 48 files, globals.css, email, embed script and manifest.
- Print, email and PDF layers drifted into another visual language (Inter, slate, indigo, gradients) in evntx; a shared hex module prevents it.
- Helvetica has no rupee sign and Devanagari does not render in PDFs without an embedded font: PDF targets need the font list from font-pipeline, not just colours (getfit).

**external**: ["none at runtime (pure Node 20+)", "vitest (dev)"]

### contrast-gate: Contrast and token CI gate (WCAG pairs, non-text, viz hue ban, focus-ring order, axe)  [P0/M]

A vitest helper plus CLI that parses a token CSS file in every theme scope and asserts a declared list of foreground/background pairs against WCAG minimums, auto-expanded across all ink and surface tokens, with extra rules for 3:1 non-text lines, viz slot hue bans and colour-vision separation, the unlayered focus-ring rule that Tailwind v4 needs, and a Playwright axe run in both themes.

**best_of_breed_reason**:
evntx's PAIRS table is the cleanest contract (data, with a purpose string), and it already checks the two regressions that bit repeatedly (orange in viz, focus ring layer order). picasso adds oklch parsing.

**interface**:
Vitest: `defineContrastSuite({cssFile, scopes: {light: ':root,.theme-light', dark: '.dark'}, pairs, expand: {ink: [...], surface: [...]}, vizHueBan: [10,40], minDeltaE})`. CLI: `foundry-contrast --css tokens.css --manifest tokens.manifest.json [--scope name=selector]... [--json]`. Pair entry: `[fg, bg, min, purpose]` with groups text 4.5, large 3, ui 3 (non-text lines, focus ring, input borders), on-accent 4.5. Parses hex, rgb(), hsl() including shadcn `H S% L%` triplets, oklch(); resolves `var(--x)` aliases; composites alpha over canvas. Template: `axe-both-themes.spec.ts` for @axe-core/playwright over a route list.

**generalization**:
- Replace regex block extraction with postcss so nested `@layer` and multi-selector scopes parse reliably.
- Read pairs from the manifest (tokens-core) and auto-expand every ink token against every surface token, then allow explicit exceptions with a reason string.
- Support any authored format by resolving through color-science.parseColor.

**verification**:
- Gate fails on a fixture with ink-3 at 3.97:1 (edubuddy light #7c8085) and passes after the documented fix (#666a70).
- Gate passes the tokens-core reference theme and every shipped preset in both modes (run in the presets candidates).
- Parser self-test across hex, rgb, hsl triplet and oklch fixtures and alias chains.

**risks**:
- WCAG ratios on semi-transparent tokens depend on the surface underneath; compositing over canvas is an approximation.

**lessons**:
- A pure-text contrast test over the CSS file turns tokens into a CI contract; every new token pair must be added (evntx), so make the manifest the source and fail on uncovered tokens.
- A palette redesign produced 632 axe contrast failures on 18 routes that looked fine in screenshots; run axe on rendered pages in both themes (getfit).
- Regression fixtures from the portfolio: edubuddy light ink-3 3.97:1; picasso dark ink-3 on surface-2 4.19:1 and solid warn 3.08:1; vep warn badge 3.99:1.

**external**: ["vitest (dev)", "postcss (dev)", "@axe-core/playwright and @playwright/test (optional dev)"]


## Ledger lessons mapped to this unit (6)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L0289 [design] (tokens-build): Tokens were not tokenised in cohost: one Tailwind ramp plus #E8441A hard-coded in about 48 files, globals.css, email, embed script and manifest.
- L0290 [design] (tokens-build): Print, email and PDF layers drifted into another visual language (Inter, slate, indigo, gradients) in evntx; a shared hex module prevents it.
- L0291 [design] (tokens-build): Helvetica has no rupee sign and Devanagari does not render in PDFs without an embedded font: PDF targets need the font list from font-pipeline, not just colours (getfit).
- L0301 [defect] (contrast-gate): A pure-text contrast test over the CSS file turns tokens into a CI contract; every new token pair must be added (evntx), so make the manifest the source and fail on uncovered tokens.
- L0302 [design] (contrast-gate): A palette redesign produced 632 axe contrast failures on 18 routes that looked fine in screenshots; run axe on rendered pages in both themes (getfit).
- L0303 [defect] (contrast-gate): Regression fixtures from the portfolio: edubuddy light ink-3 3.97:1; picasso dark ink-3 on surface-2 4.19:1 and solid warn 3.08:1; vep warn badge 3.99:1.

## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
