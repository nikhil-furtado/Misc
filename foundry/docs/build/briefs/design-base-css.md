# Brief: design-base-css

Accessible base layer, motion tokens and safe-area CSS

| field | value |
|---|---|
| layer | design |
| kind | static |
| track | static |
| tier | A |
| wave | 4 |
| cut | core |
| priority | P0 |
| effort | M |
| weight | 2.5 |
| dest | modules/design-base-css |
| size_budget | {"src_lines": 1500} |
| also_writes | [] |

Summary: Reset, unlayered focus ring that Tailwind outline-none cannot remove, coarse-pointer 44px targets, 16px inputs, reduced motion and forced colours, print, safe-area/dvh kit and motion duration/easing tokens.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `design-tokens-contract` -> `modules/design-tokens-contract` (design/lib)
- `design-tokens-build` -> `modules/design-tokens-build` (design/lib)
- `foundry-schemas` -> `tools/schema` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- modules/design-base-css/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)
- modules/design-base-css/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)
- modules/design-base-css/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)
- modules/design-base-css/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)
- modules/design-base-css/css/*.css (token variables only, fd- prefix, no raw colours, no Tailwind CDN)
- modules/design-base-css/js/*.js (vanilla, dependency-free, progressive enhancement)
- modules/design-base-css/specimens.html
- modules/design-base-css/test/*.test.mjs

## Acceptance (every item must be demonstrably true; run the commands)

- foundry verify design-base-css --strict exits 0 once module-verify and module-verify-runtime exist; until then (Tier A bootstrap) accept on strict tsc, the unit's own tests under TZ=Asia/Kolkata and UTC, and guard-scanners over modules/design-base-css. kit-conformance re-runs verify --strict on every Tier A module and sends a failing unit back to its owner
- PROVENANCE.md lists every source test file of this unit as ported or not portable with a reason (check C24); every candidate verification item below maps to a test, a manifest lesson, an AGENT.md gotcha or a recorded not-testable reason
- Playwright with `reducedMotion: 'reduce'`: `document.getAnimations()` returns no running infinite animation on a fixture using every motion utility. [browser leg: integration tier only (FRAMEWORK-SPEC 10.5). Prove the logic here in jsdom/Vitest; the real-browser assertion belongs in the kitchen-sink tour (catalog-site) or the generated-app journeys (e2e-generated-apps) through test-browser and the system Chrome, and is recorded verified-partial until then. Never commit pixel snapshots]
- Tailwind v4 fixture using `outline-none` still shows a solid focus ring on `:focus-visible` (computed `outline-style: solid`).
- Coarse-pointer emulation: buttons and inputs measure at least 44px and inputs compute 16px font.
- Playwright with `reducedMotion: 'reduce'` on a fixture using every utility: no running infinite animation, no transform change on reveal. [browser leg: integration tier only (FRAMEWORK-SPEC 10.5). Prove the logic here in jsdom/Vitest; the real-browser assertion belongs in the kitchen-sink tour (catalog-site) or the generated-app journeys (e2e-generated-apps) through test-browser and the system Chrome, and is recorded verified-partial until then. Never commit pixel snapshots]
- Unit: every `@keyframes` name has a reduced override (parse CSS); TS constants equal parsed CSS values.
- Playwright screenshots at 320x568, 390x844 and 844x390 with simulated safe-area insets show no clipped controls. [browser leg: integration tier only (FRAMEWORK-SPEC 10.5). Prove the logic here in jsdom/Vitest; the real-browser assertion belongs in the kitchen-sink tour (catalog-site) or the generated-app journeys (e2e-generated-apps) through test-browser and the system Chrome, and is recorded verified-partial until then. Never commit pixel snapshots]
- Lint with stylelint; unit test that the Tailwind plugin emits the variants.
- Assert the viewport meta includes viewport-fit=cover in the example app.
- src line count is within the size budget for effort M

## Notes

- Absorbs candidates: base-css, motion-tokens, safe-area-viewport-css.
- Interface sketches: [base-css] Files: `base.css` (`@layer base`), `a11y.css` (`.sr-only`, `.sr-only-focusable`, `.skip-link`, `.tnum`, `.touch-target`), `print.css`, `forced-colors.css`, `skip-link.tsx` (target `#main`, focus management). Contract: focus ring uses `--ring`, 2px solid, 2px offset, `outline-style` enforced by an unlayered rule; reduc… || [motion-tokens] CSS: `--ease-out-expo`, `--ease-standard`, `--dur-fast|base|slow`, `@keyframes` fade-up/fade-in/shimmer/pulse/marquee, utilities `.reveal`, `.stagger`, `.shimmer`, `.marquee`, and `[data-motion=reduced|static]` plus `@media (prefers-reduced-motion)` overrides. TS: `DURATION`, `EASE` constants equal to the CSS values,… || [safe-area-viewport-css] safe-area.css exporting --safe-top/right/bottom/left, .min-h-screen-safe, .pb-safe, .scroll-pad-header, @media (max-height: 480px) and (orientation: landscape) rules; Tailwind plugin variant `short:`; viewport meta helper viewport-fit=cover.
- Lesson L0313 [base-css]: An infinite animation shortened to 0.01ms flickers rather than stopping; each named animation needs its own `animation: none` override (gmblr, vep).
- Lesson L0314 [base-css]: Tailwind v4 `outline-none` kills `outline-2`; add the unlayered `:focus-visible{--tw-outline-style:solid}` and test its position after the last `@layer` (evntx).
- Lesson L0315 [base-css]: Make the focus ring opaque and `!important` so no component can weaken it (content-machine).
- Lesson L0322 [motion-tokens]: Infinite animation at 0.01ms flickers; each named animation needs its own override.
- Lesson L0323 [motion-tokens]: The OS reduced-motion setting must cap a stored 'full' preference (harness).
- Lesson L0324 [motion-tokens]: Motion libraries and presets added after the fact missed reduced-motion entirely (clinicos: 0 occurrences).
- Lesson L0869 [safe-area-viewport-css]: Use dvh, not vh, or the browser toolbar clips bottom bars.
- Lesson L0870 [safe-area-viewport-css]: Set viewport-fit=cover or env(safe-area-*) is always zero.
- Lesson L0871 [safe-area-viewport-css]: Scrollers clip focus rings; add padding equal to the ring width.
- Lesson L0872 [safe-area-viewport-css]: Sticky headers hide anchor targets; set scroll-padding-top.
- Risk [base-css]: Global `animation: none` can break components that wait for `animationend`; document the contract and provide an opt-out data attribute.
- Risk [motion-tokens]: Scroll-linked motion libraries conflict with `static`; provider must short-circuit before mounting observers.
- Externals (pin each in pins.json, never in the unit): motion (optional peer, React part only), tailwindcss (optional)
- Split seam if it overruns: (a) base-css, motion-tokens; (b) safe-area-viewport-css. (b) uses only (a)'s exported types.
- Tier A bootstrap: `foundry verify` does not exist yet when this unit is built. Accept on strict tsc, the unit's own tests (TZ=Asia/Kolkata and UTC) and guard-scanners over the unit directory; the unit is verified for real when kit-conformance re-runs `foundry verify --strict` over every Tier A module.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **evntx** (primary): [base-css] Unlayered `:focus-visible{--tw-outline-style:solid}` fix, forced-colors block, print block, reduced-motion block, sonner toast drain. | [motion-tokens] Motion constants and per-animation reduced override.
  - `/home/user/evntx/apps/web/src/app/globals.css`  [752 lines]
- **gmblr** (primary): [base-css] Touch rules, 16px inputs on coarse pointers, per-animation reduced-motion overrides; the reset the other repos reinvent. | (index.html :6-8) | (styles.css :170-184) | (styles.css :299-308) | [safe-area-viewport-css] safe-area on four sides, dvh units, landscape-phone rules and the phone audit named checks.
  - `/home/user/gmblr/src/styles.css`  [2345 lines]
  - `/home/user/gmblr/src/research.css`  [1354 lines]
  - `/home/user/gmblr/index.html`  [79 lines]
- **nitksaa** (primary): [base-css] Cleanest accessible base layer: focus ring, skip link, tnum, reduced motion, public-surface 44px targets.
  - `/home/user/nitksaa/src/app/globals.css`  [219 lines]
- **vep** (primary): [motion-tokens] Motion tokens and keyframes with an explicit reduced-motion contract.
  - `/home/user/vep/apps/web/src/app/globals.css`  [466 lines]
- **getfit** (secondary): [motion-tokens] `MotionProvider`, `Reveal`, `Stagger` and scroll-progress on the `motion` library; token set.
  - `/home/user/getfit/src/ui/motion.tsx`  [194 lines]
  - `/home/user/getfit/src/app/globals.css`  [955 lines]
- **isw** (secondary): [motion-tokens] Keyframes in a Tailwind preset, all gated by `prefers-reduced-motion`.
  - `/home/user/isw/packages/ui/tailwind-preset.ts`  [103 lines]
  - `/home/user/isw/apps/site/app/globals.css`  [252 lines]
- **content-machine** (reference): [base-css] 3px opaque focus ring written with `!important` so no component can weaken it.
  - `/home/user/content-machine/dashboard/src/styles/base.css`  [113 lines]
- **stridez** (reference): [safe-area-viewport-css] tab bar padding uses env(safe-area-inset-bottom).
  - `/home/user/stridez/src/components/shell/tab-bar.tsx`  [85 lines]

## Absorbed candidates (3)

### base-css: Accessible base layer (focus ring, skip link, reduced motion, touch, print, forced colours)  [P0/M]

The one base stylesheet every app starts from: box-sizing and text-size-adjust, a visible opaque focus ring with the Tailwind v4 outline fix, skip link and screen-reader utilities, tabular numerals, a reduced-motion reset that handles infinite animations, 44px coarse-pointer targets and 16px inputs, hover isolation, safe-area helpers, forced-colours and print blocks.

**best_of_breed_reason**:
Seven repos hand-built this same file; none is complete. nitksaa is the best skeleton, evntx owns the two hard-won fixes (outline layer, forced-colors), gmblr owns touch and iOS-zoom rules, getfit owns print.

**interface**:
Files: `base.css` (`@layer base`), `a11y.css` (`.sr-only`, `.sr-only-focusable`, `.skip-link`, `.tnum`, `.touch-target`), `print.css`, `forced-colors.css`, `skip-link.tsx` (target `#main`, focus management). Contract: focus ring uses `--ring`, 2px solid, 2px offset, `outline-style` enforced by an unlayered rule; reduced-motion block stops infinite animations with `animation: none` and shortens the rest; `@media (pointer: coarse)` sets min 44px targets and 16px input font; hover styles only inside `@media (hover:hover) and (pointer:fine)`.

**generalization**:
- Single file ordered base, a11y, forced-colors, print; apps import all or pick.
- Replace repo-specific token names with tokens-core roles (`--ring`, `--ink-1`, `--canvas`).
- Provide a framework-free variant (no `@apply`, no Tailwind directives) for static sites; Tailwind-only helpers live in a second file.

**verification**:
- Playwright with `reducedMotion: 'reduce'`: `document.getAnimations()` returns no running infinite animation on a fixture using every motion utility.
- Tailwind v4 fixture using `outline-none` still shows a solid focus ring on `:focus-visible` (computed `outline-style: solid`).
- Coarse-pointer emulation: buttons and inputs measure at least 44px and inputs compute 16px font.

**risks**:
- Global `animation: none` can break components that wait for `animationend`; document the contract and provide an opt-out data attribute.

**lessons**:
- An infinite animation shortened to 0.01ms flickers rather than stopping; each named animation needs its own `animation: none` override (gmblr, vep).
- Tailwind v4 `outline-none` kills `outline-2`; add the unlayered `:focus-visible{--tw-outline-style:solid}` and test its position after the last `@layer` (evntx).
- Make the focus ring opaque and `!important` so no component can weaken it (content-machine).

### motion-tokens: Motion tokens and reduced-motion contract (CSS keyframes, JS constants, React reveal)  [P1/M]

One motion vocabulary: easing and duration tokens, a small keyframe library (fade-up, fade-in, shimmer, pulse, marquee), reveal and stagger utilities, a count-up helper, matching TypeScript constants for JS animation, and a three-level motion preference (full/reduced/static) honoured by CSS, a React provider and the OS setting.

**best_of_breed_reason**:
vep's token file is the only one where the reduced-motion contract is part of the token set; getfit adds the React provider; isw proves the keyframe library works as a preset; dd/web-dashboard supply the proven keyframes.

**interface**:
CSS: `--ease-out-expo`, `--ease-standard`, `--dur-fast|base|slow`, `@keyframes` fade-up/fade-in/shimmer/pulse/marquee, utilities `.reveal`, `.stagger`, `.shimmer`, `.marquee`, and `[data-motion=reduced|static]` plus `@media (prefers-reduced-motion)` overrides. TS: `DURATION`, `EASE` constants equal to the CSS values, `prefersReducedMotion()`, `countUp(el, to, opts)`. React: `<MotionProvider>`, `<Reveal>`, `<Stagger>`, `useMotionPreference()` (shared with display-preferences).

**generalization**:
- Keep CSS as the source; generate the TS constants from it so they cannot drift.
- Reduced = no transforms and opacity-only at most 150ms; infinite animations get `animation: none`; static = nothing moves.
- Make the React part optional with `motion` as an optional peer dependency; the CSS works without it.

**verification**:
- Playwright with `reducedMotion: 'reduce'` on a fixture using every utility: no running infinite animation, no transform change on reveal.
- Unit: every `@keyframes` name has a reduced override (parse CSS); TS constants equal parsed CSS values.

**risks**:
- Scroll-linked motion libraries conflict with `static`; provider must short-circuit before mounting observers.

**lessons**:
- Infinite animation at 0.01ms flickers; each named animation needs its own override.
- The OS reduced-motion setting must cap a stored 'full' preference (harness).
- Motion libraries and presets added after the fact missed reduced-motion entirely (clinicos: 0 occurrences).

**external**: ["motion (optional peer, React part only)"]

### safe-area-viewport-css: Safe-area, dvh and short-landscape CSS kit  [P1/S]

Small CSS layer that every shell, sheet and sticky bar uses: safe-area inset variables on all four sides, dvh/svh heights with fallbacks, short-landscape rules, scroll-padding for sticky headers and focus-ring clipping fixes.

**best_of_breed_reason**:
Gmblr's kit is the only one written from a phone audit with named checks (fixed overlays hiding text, sticky bars versus anchors, safe-area on four sides, short landscape, focus ring clipped by scrollers); others sprinkle env() calls ad hoc.

**interface**:
safe-area.css exporting --safe-top/right/bottom/left, .min-h-screen-safe, .pb-safe, .scroll-pad-header, @media (max-height: 480px) and (orientation: landscape) rules; Tailwind plugin variant `short:`; viewport meta helper viewport-fit=cover.

**generalization**:
- Convert to Tailwind v4 theme/utilities plus plain CSS for non-Tailwind tracks.
- Document each rule with the failure it prevents.
- Provide a phone-audit checklist file for shell-conventions-and-lint.

**verification**:
- Playwright screenshots at 320x568, 390x844 and 844x390 with simulated safe-area insets show no clipped controls.
- Lint with stylelint; unit test that the Tailwind plugin emits the variants.
- Assert the viewport meta includes viewport-fit=cover in the example app.

**lessons**:
- Use dvh, not vh, or the browser toolbar clips bottom bars.
- Set viewport-fit=cover or env(safe-area-*) is always zero.
- Scrollers clip focus rings; add padding equal to the ring width.
- Sticky headers hide anchor targets; set scroll-padding-top.

**external**: ["tailwindcss (optional)"]


## Ledger lessons mapped to this unit (10)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L0313 [design] (base-css): An infinite animation shortened to 0.01ms flickers rather than stopping; each named animation needs its own `animation: none` override (gmblr, vep).
- L0314 [design] (base-css): Tailwind v4 `outline-none` kills `outline-2`; add the unlayered `:focus-visible{--tw-outline-style:solid}` and test its position after the last `@layer` (evntx).
- L0315 [design] (base-css): Make the focus ring opaque and `!important` so no component can weaken it (content-machine).
- L0322 [design] (motion-tokens): Infinite animation at 0.01ms flickers; each named animation needs its own override.
- L0323 [design] (motion-tokens): The OS reduced-motion setting must cap a stored 'full' preference (harness).
- L0324 [design] (motion-tokens): Motion libraries and presets added after the fact missed reduced-motion entirely (clinicos: 0 occurrences).
- L0869 [design] (safe-area-viewport-css): Use dvh, not vh, or the browser toolbar clips bottom bars.
- L0870 [design] (safe-area-viewport-css): Set viewport-fit=cover or env(safe-area-*) is always zero.
- L0871 [design] (safe-area-viewport-css): Scrollers clip focus rings; add padding equal to the ring width.
- L0872 [design] (safe-area-viewport-css): Sticky headers hide anchor targets; set scroll-padding-top.

## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
