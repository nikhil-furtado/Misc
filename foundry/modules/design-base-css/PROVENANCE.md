# Provenance: design-base-css

Builder round 1, December 2026. Written from the seams below, generalised to the token contract's roles and the `fd-` prefix; no file was copied whole.

## Sources
- **evntx** `apps/web/src/app/globals.css` Taken: the unlayered `:focus-visible { --tw-outline-style: solid }` repair for Tailwind v4 `outline-none` (now `css/focus.css`, imported last), the forced-colours block (system-colour edges on buttons and selected states) and the print block. Not taken: the toast drain (belongs to a toast module), app-specific colours.
- **gmblr** `src/styles.css`, `src/research.css`, `index.html` Taken: coarse-pointer 44px targets and 16px field text (iOS focus zoom), per-animation reduced-motion overrides, the four-sided safe-area padding, dvh with a vh fallback, the short-landscape rules and the phone-audit checks (overlays hiding text, sticky bars versus anchors, rings clipped by scrollers); the viewport meta with `viewport-fit=cover`. Not taken: page-specific layout.
- **nitksaa** `src/app/globals.css` Taken: the skeleton of the base layer: focus ring, skip link, tabular numerals, reduced motion, 44px targets on public pages.
- **vep** `apps/web/src/app/globals.css` Taken: motion tokens, keyframes and the reduced-motion contract written beside the tokens, including `animation: none` per infinite animation.
- **getfit** `src/ui/motion.tsx`, `src/app/globals.css` Taken: the three-level preference read before observers mount, reveal and stagger behaviour, count-up, the print rules (light ink on paper, chrome hidden). Not taken: the React provider and components (deferred, see Deviations).
- **isw** `packages/ui/tailwind-preset.ts`, `apps/site/app/globals.css` Taken: the keyframe library gated by `prefers-reduced-motion`, as a Tailwind-side variant (`css/tailwind.css`).
- **content-machine** `dashboard/src/styles/base.css` Taken: an opaque focus ring written with `!important` so no component can weaken it (here inside `@layer base`, the strongest author position).
- **stridez** `src/components/shell/tab-bar.tsx` Taken: the bottom bar padded with `env(safe-area-inset-bottom)` (generalised to `.fd-pb-safe` with `--fd-pad`).

## Absorbed candidates
- base-css
- motion-tokens
- safe-area-viewport-css

Ledger lessons: L0313 and L0322 (infinite animations stopped by name) are INV-6; L0314 (unlayered Tailwind repair, after the last layer) is INV-2 and INV-24; L0315 (opaque `!important` ring) is INV-1; L0323 (the OS caps a stored full) is INV-7 and INV-17; L0324 (motion added later missed reduced motion) is INV-27, an AGENT.md gotcha; L0869 (dvh) is INV-12; L0870 (viewport-fit=cover) is INV-16; L0871 (rings clipped by scrollers) is INV-14; L0872 (scroll padding under sticky headers) is INV-13.

## Ported tests
None of the sources ships a test for these files, so every test is new.

| Source test | Status | New test or reason |
|---|---|---|
| (none in evntx, gmblr, nitksaa, vep, getfit, isw, content-machine, stridez for these seams) | new | test/base.test.mjs: focus ring, Tailwind repair position, coarse pointer, hover isolation, reset (INV-1 to INV-5) |
| (none) | new | test/motion.test.mjs: keyframe overrides, OS cap, constants equal the CSS, reduced reveal, blanket (INV-6 to INV-10) |
| (none) | new | test/safe-area.test.mjs: four insets, dvh, scroll padding, ring room, short landscape, viewport-fit (INV-11 to INV-16) |
| (none) | new | test/js.test.mjs: motion preference, countUp, reveal, stagger, skip link, print, a jsdom leg (INV-17 to INV-21) |
| (none) | new | test/gate.test.mjs: design-tokens-build contrast gate and the stand-in stylelint rules (INV-22, INV-23) |
| (none) | new | test/tailwind.test.mjs: Tailwind v4 outline-none, variants, animate-* under reduced motion (INV-24 to INV-26) |
| (none) | new | test/types.test.mjs: the scripts under strict checkJs |

## Deviations
- The React parts of motion-tokens (`<MotionProvider>`, `<Reveal>`, `<Stagger>`, `useMotionPreference()`) and the brief's `skip-link.tsx` are not here: this unit is kind `static` (vanilla JS and CSS). The same behaviour ships as `initMotion`, `observeReveal`, `staggerIndex`, `initSkipLinks` and `focusTarget`, which ui-motion-kanban and design-theme-runtime wrap for React.
- Names carry the `fd-` prefix (`.fd-sr-only`, `.fd-skip-link`, `--fd-safe-top`, `--fd-ease-out-expo` ...) instead of the sketch's bare `.sr-only`, `--safe-top`, `--ease-out-expo`, so they never collide with Tailwind's own `sr-only` or an app's variables. Durations reuse the contract's `--duration-fast|base|slow` and `--ease-standard` instead of new `--dur-*` names.
- The sketch's TS constants are a JS module with JSDoc types (`js/motion.js`); a test parses the CSS and compares, instead of generating the constants from the CSS.
- stylelint is not pinned. `test/gate.test.mjs` INV-23 enforces the lint rules that matter here (no literal colours, fd- prefixes, no `@apply`, no CDN, no `any`); a pins request for stylelint 18.2.0 is in the builder report.
- The coarse-pointer `min-height` / `min-width` floors are `!important` (the brief's sketch does not say): without it a `min-h-8` utility shrank a phone target below 44px. A textarea keeps a normal floor.
- Print declares no colour token (the contrast gate would have to measure it): `printInLight()` switches a dark page to the light scope for the print, and print.css uses `Canvas` / `CanvasText`.
- The phone-audit checklist file for shell-conventions-and-lint is not written here; the audit's checks are the INV-11 to INV-16 tests and the AGENT.md gotchas.
- The browser legs (`getAnimations()` under `reducedMotion: 'reduce'`, real coarse-pointer measurement, screenshots at 320x568, 390x844 and 844x390 with insets) are proved here on a computed cascade over the shipped CSS (and Tailwind's compiled output) and in jsdom; the real-browser assertions belong to the catalog-site tour, so the unit is verified-partial until then.
