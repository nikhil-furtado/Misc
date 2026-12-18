# Provenance: design-tokens-build

Never copied into apps (`files.exclude`).

## Sources

- evntx (primary): `apps/web/test/tokens.test.ts` (the pairs table per theme as a text-only CI contract over the CSS file, the chart hue ban, the unlayered `:focus-visible` rule). Ported below.
- harness (primary): `shared/brandExport.ts` (DTCG export, alias depth over 8 refused, slug collisions with reserved names, CSS variables and the Tailwind theme from one source), `tests/pages/theme-css.test.ts` (text tokens on every surface, the 2.98:1 faint-on-panel bug, 3:1 control borders, the veil band over pictures). Ported below.
- isw (secondary): `packages/ui/tailwind-preset.ts`, `packages/ui/src/styles.css` (the shape of a Tailwind v3 preset over CSS variables; keyframes were not taken, see Deviations).
- picasso (secondary): `tests/unit/ui/token-contrast.test.ts` (oklch tokens converted and measured, WCAG anchors, hover fill at AA-large), `tests/unit/ui/color-contrast.test.ts` (anchors, grades, the mid-tone amber; its rounding of 4.4972 to "4.50" is the defect this module floors away). Ported below. `src/app/globals.css` gave the dark ink-3 and warn fixtures.
- edubuddy (reference): `src/app/globals.css` (light ink-3 #7c8085 at 3.97:1 on white; the repaired value #666a70 is the documented fix).
- clinicos (reference): `frontend/tailwind.config.js` (the `hsl(var(--x))` shadcn mapping that the HSL-triplet output serves).
- dd (reference): `styles.css` (unused variables: why an unpaired colour token fails instead of passing silently).
- gmblr (reference): `DESIGN.md` (a contrast pair table kept as prose: why the manifest is data).
- vep (ledger only): the warning badge just under 4:1 (L0303); no file was read.
- rolo: not available in this container; not needed by this unit.

## Absorbed candidates

- tokens-build
- contrast-gate

## Ledger lessons

| Ledger | Class | Where |
|---|---|---|
| L0289 | design | INV-design-tokens-build-15 -> AGENT.md#gotchas |
| L0290 | design | INV-design-tokens-build-16 -> AGENT.md#gotchas; the hex module itself is INV-11 |
| L0291 | design | INV-design-tokens-build-17 -> AGENT.md#gotchas (fonts belong to font-pipeline) |
| L0301 | defect | INV-design-tokens-build-1 (uncovered colour token fails) |
| L0302 | design | INV-design-tokens-build-18 -> AGENT.md#gotchas (axe in a real browser; Chrome is not installed here) |
| L0303 | defect | INV-design-tokens-build-2 (all four fixtures plus an override regression) |

Added by this build: INV-3 (security, anchored colour literals; probe drops the literal check), INV-4 (security, plain scope selectors; probe drops the selector check), INV-5 (reserved extension names, the solver rename), INV-6 (typed alias errors), INV-7 (DTCG round trip), INV-8 (cascade semantics), INV-9 (security, fail closed; probe turns NaN into a pass), INV-10 (Tailwind bridge), INV-11 (opaque hex data), INV-12 (self-gating build and drift check), INV-13 (focus ring rule), INV-14 (ColorReader adapter).

Candidate verification items: golden files per emitter (css, tailwind4, tailwind3, hsl, dart, hex module, json, manifest, dtcg) -> `test/emit.test.ts` "matches its golden file"; round trip and alias errors -> INV-7, INV-6; 3.97:1 fixture and its fix -> INV-2; reference theme in both modes -> "the contract's reference theme passes its own manifest in both modes" (no preset modules exist yet; each preset unit runs the gate on itself); parser self-test (hex, rgb, hsl triplet, oklch, alias chains) -> "reads hex, rgb(), hsl(), oklch() and the shadcn bare triplet", "agrees with postcss ...", INV-8; size budget -> C19.

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| evntx `apps/web/test/tokens.test.ts` "%s on %s >= %d:1 - %s" (per theme, per pair) | changed | "defineContrastSuite registers one test per measurement plus the coverage test; failing ones throw" (the pairs table is now the manifest; `defineContrastSuite` makes one test per pair and scope) |
| evntx `apps/web/test/tokens.test.ts` "keeps the signal hue out of the categorical chart palette" | changed | "a chromatic chart slot in the banned hue band fails; a grey there does not; adjacent slots need distance" (`vizHueBan`, plus `minDeltaE`) |
| evntx `apps/web/test/tokens.test.ts` "gives focused elements a solid outline style back after outline-none (unlayered, last word)" | ported | "[INV-design-tokens-build-13] the focus ring rule must be unlayered and unconditional" |
| harness `tests/pages/theme-css.test.ts` "light-theme gauge overrides never beat the filled / held / estimated states" | not portable | component state selectors of one product's page; the specificity reasoning is kept in "specificity decides between the scope's selectors; source order breaks a tie" |
| harness `tests/pages/theme-css.test.ts` "Blueprint Paper text tokens keep >= 4.5:1 on paper" | changed | "every ink on every surface: a faint ink that fails on one dark panel is named, and line-ui holds 3:1 on every surface" (`expand` ink x surface) |
| harness `tests/pages/theme-css.test.ts` "Night Grid text tokens keep >= 4.5:1 on every dark surface (--faint was 2.98:1 on --panel)" | changed | same test (the faint-on-panel case is its failing cell) |
| harness `tests/pages/theme-css.test.ts` "light --faint and --muted also hold 4.5:1 on every paper surface, raised included" | merged | into the same expansion test |
| harness `tests/pages/theme-css.test.ts` "--line-ui ... is 3:1 on every surface in both themes (WCAG 1.4.11)" | merged | into the same expansion test (`min: PAIR_GROUPS.ui`) |
| harness `tests/pages/theme-css.test.ts` "the stage tokens exist in both themes and text on the veil band reads over any picture" | changed | "a translucent background is painted over the canvas; with no opaque canvas it fails" (worst-backdrop glass is the contract's check) |
| harness `tests/pages/theme-css.test.ts` "the transparency checker comes from the stage tokens, never from hard-coded hex" | not portable | a literal-colour lint over component CSS belongs to design-lint |
| harness `tests/pages/theme-css.test.ts` "a portrait design in the Designs grid is contained, not cropped" | not portable | layout of one product's grid, not tokens |
| picasso `tests/unit/ui/token-contrast.test.ts` "${theme}: ${ink} on ${ground} - ${where}" | changed | "[INV-design-tokens-build-2] regressions the gate exists to catch" (dark oklch ink-3 on surface-2) and `defineContrastSuite` for the table |
| picasso `tests/unit/ui/token-contrast.test.ts` "reproduces the WCAG anchors, so the measurement itself is not the thing that drifted" | ported | "reproduces the WCAG anchors, so the measurement is not what drifted, and converts oklch independently" |
| picasso `tests/unit/ui/token-contrast.test.ts` "converts a token whose value is known independently" | merged | into the anchors test (oklch white and black) |
| picasso `tests/unit/ui/token-contrast.test.ts` "light: --flare-ink on --flare-hi clears AA-large at minimum" | changed | "the hover state of a filled button is a pair too, at the large-text minimum at least" |
| picasso `tests/unit/ui/color-contrast.test.ts` "accepts the forms a designer actually pastes" | not portable | colour parsing is design-color-science's (`parseColor`); this module's reader test is "reads hex, rgb(), hsl(), oklch() and the shadcn bare triplet" |
| picasso `tests/unit/ui/color-contrast.test.ts` "returns null rather than guessing at anything else" | merged | into the same reader test (`4px` and null) |
| picasso `tests/unit/ui/color-contrast.test.ts` "reproduces the WCAG anchors" | merged | into the anchors test |
| picasso `tests/unit/ui/color-contrast.test.ts` "is symmetric" | not portable | a property of `contrast` in design-color-science, tested there |
| picasso `tests/unit/ui/color-contrast.test.ts` "returns null when either side is not a colour" | changed | "[INV-design-tokens-build-9] what cannot be measured fails closed" (the gate fails instead of returning null) |
| picasso `tests/unit/ui/color-contrast.test.ts` "grades on the AA and AAA thresholds" | not portable | grades are design-color-science's `grade`; the gate's named minimums are `PAIR_GROUPS` |
| picasso `tests/unit/ui/color-contrast.test.ts` "reports the better pairing, which is what a designer would use" | not portable | a designer tool's best-ink pick (`bestInk` in design-color-science), not a gate |
| picasso `tests/unit/ui/color-contrast.test.ts` "names the measured value to two decimals" | changed | "a warning badge #c4580a on #fef3c7 is just under 4:1 and fails text; ratios are floored, never rounded up into a pass" (the source rounded 4.4972 up to "4.50") |
| picasso `tests/unit/ui/color-contrast.test.ts` "catches a mid-tone amber that reads fine but fails as body text" | ported | "a mid-tone amber that reads fine fails as body text on white" |

## Deviations

- `foundry tokens build` (verify round 2 finding): the CLI unit's `tokens` command is a passthrough to this module's `bin/tokens.mjs` (tools/apply/src/tokens-cmd.mjs), so the command ships here as `bin/tokens.mjs build [--theme id | --input file] [--target css|tailwind|dart|json] [--out dir] [--check] [--json]` with the CLI's exit codes (0, 1 gate failed or drift, 2 usage, 4 environment) and the manifest script `tokens:build`. It runs on plain Node 22.18+ without a loader flag: Node's own type stripping plus an in-process resolve hook for the extensionless relative imports and a load hook for the contract's JSON theme. Decision recorded here; the CLI unit (foundry-cli-apply) needs no change, and its owner should note in its own PROVENANCE that the passthrough target now exists. `--theme` reads the themes packaged with design-tokens-contract (`themes/<id>.theme.json`); there is no `theme check` command (the library calls are `buildTokenFiles` with `check` and `checkCssFiles`).
- `defineContrastSuite` takes `css` (stylesheets in cascade order) and `manifest` (path or object) instead of `cssFile` and inline pairs, so overrides.css is always part of the gate; `expand`, `vizHueBan` and `minDeltaE` are kept (expand lives in the manifest).
- The CSS reader is this module's own (zero runtime dependencies); a test compares it with postcss on a token stylesheet.
- A scope is a list of element states, not one element (verify round 2: conjoining `:root, .theme-light, [data-mode="light"]` into one element hid the states where only some of them hold). Each selector is a state measured on its own, an island (light or dark) is measured inside every root state of every scope and inherits that element's computed values with var() resolved there (verify round 3: islands had inherited only plain `:root`, only in dark, and as raw declarations; an island no rule matches is its parent and is measured there; verify round 4: an island is also measured inside each island of another scope that sets a property the inner one does not always set, one level deep, so a forced-light card inside a forced-dark section is measured; deeper nesting is not), coverage is kept per (rule, selector), and a pair whose declarations a previous state already measured is not measured twice. Any selector that matches a state (`html`, `:root.dark`, `:is(:root)`, escaped or upper-case spellings, nested `&.dark`) is measured, and every colour declaration no scope measures fails the gate with file:line unless a reasoned `ignore` entry names it (verify round 1 finding; the first build matched exact strings and passed what it could not place). The matcher knows type, class, id, attribute, `:root`, `:is()`, `:where()`, `:not()`; anything else (`:hover`, `:has()`, a combinator) is not placed, so it is reported rather than guessed.
- Conditional rules are measured as variants, not as replacements: every combination of the distinct conditions that set a colour (closure over var() knobs included), up to 32 per state; past that the gate fails (singles and all-true are still measured) unless the app names `exclusive` groups or ignores conditions with a reason (verify round 2). Cascade layers rank as a tree (round 2). @import fails the gate, @property is read (round 2).
- A translucent background is painted over the scope's `canvas` token: an approximation; the contract's glass gate covers the worst backdrop.
- The Tailwind v3 preset carries no keyframes or animations (not contract tokens; the source preset's animations belong to the component layer).
- The solver's `secondary` and `secondary-ink` are renamed to `spot` and `spot-ink` at this boundary (`--secondary` is a contract alias); `spot`, which no solver rule measures, gets a 3:1 mark pair on the canvas. The upstream names are an open issue for design-color-science.
- No axe template ships here (Chrome is not installed in this container; the kitchen-sink app owns the real-browser pass, AGENT.md gotcha).
- "Every shipped preset in both modes" cannot run yet: no preset module exists. The reference theme is gated in both modes.
- Colour custom properties inside at-rules the reader skips (verify round 3): reported with file:line rather than measured. A Tailwind `@theme` name in any colour namespace plus a gated token that is not `var(--<token>)` and a `@keyframes` frame that sets a gated token always fail (checked against tailwindcss 4.3.5: `@theme` puts the value in `--color-<token>` and `@theme inline` writes it into the utility; verify round 4: a utility reads its own namespace first, `--text-color-*`, `--background-color-*`, `--border-color-*`, ring, ring-offset, outline, divide, accent, caret, placeholder, fill, stroke, text-decoration, box-shadow, drop-shadow and text-shadow colours, so all of them are mapped to the token); any other colour there fails unless `ignore` names `@<at-rule>` with a reason. `@plugin` and `@config` (round 4) load code the gate cannot follow and are reported with file:line like `@import`, ignorable by `"@plugin"` / `"@config"` with a reason.
- Token problems (round 4): an unpaired, unmeasurable or island-inherited colour token is reported once per declaration (file:line) with the first states it appears in and a count of the rest, and past 500 declarations the rest are counted, so the list no longer grows with tokens x states x variants. A value that reads a colour through var() (Tailwind's `--alpha(var(--ink-1) / 20%)`) is a colour for that check. The manifest's `hslAliases` (shadcn name to role) lets the emitted shadcn-hsl.css pass the gate where each triplet shows its role's colour (within 2 per channel, translucent roles painted over the canvas); one that shows another colour fails.
- Escapes (round 5): declaration names, at-keywords and `@property` names are decoded as CSS Syntax decodes an ident (`-\-ink-3`, `--ink\2d 3`, `@\import`), with the selector reader's decoder. Values are not decoded: a custom property whose value holds a backslash outside a string is a colour the gate cannot measure (reported, or the pair fails), which is stricter than a browser and never fails open. Any skipped at-rule (`@utility`, `@custom-variant`, `@keyframes`, a `@keyframes` inside `@theme`) that sets a gated token fails unignorably; Tailwind's `--theme()` / `theme()` colour reads are unmeasurable colours; `@property` of a colour needs syntax `<color>` or `*`.
- shadcn aliases (round 5): a triplet passes for its role only when it is opaque (an emitted triplet carries no alpha, since components write `hsl(var(--x) / <alpha>)`) and within 1 per RGB channel of the role painted over the canvas. A translucent role is still emitted painted over the canvas, as before (a triplet cannot carry the role's alpha without breaking `hsl(var(--x) / a)`), so on a surface other than the canvas the alias shows a slightly different colour than the role; the alias's own pairs are the role's pairs.
- Problem ladder (round 5): once 500 colour-token problems are listed, condition variants are no longer measured (the gate has failed; one problem says how many states were left and the rules they hold count as seen), a variant re-checks only tokens whose declaration or var() chain changed, and only root cascades and base island cascades are cached. 16,000 unnamed colour tokens on the five light selectors and under five media queries (1.76 MB) now take about 1.1 s and 320 MB (was 96 s, 4.6 GB). Still linear in tokens x variants when no problem caps it: 4,000 non-colour custom properties redeclared under five media queries in all nine states take about 7 s (open issue).
