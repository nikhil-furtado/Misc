# design-tokens-theme  (66 modules in 13 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## evntx / datum-design-tokens  [experience]  reuse=5 maturity=5 coupling=low effort=M
- name: Datum design tokens (light and dark)
- paths: apps/web/src/app/globals.css, docs/DESIGN.md
- summary: One 752-line CSS file holding surface/ink/line/signal/state/viz tokens as hex custom properties for light and dark, the shadcn alias contract, the Tailwind v4 @theme inline map, radius and shadow maps, type utilities, easings and keyframes, plus forced-colors, print and reduced-motion blocks.
- interface: CSS custom properties (--canvas, --surface-1..3, --ink-1..4, --line-1..3, --signal*, --positive/caution/critical/info, --viz-1..8, --viz-seq-1..4), Tailwind utilities (bg-surface-1, text-ink-3, border-line-2, bg-signal), utilities lbl, lbl-th, lbl-field, fig, ledger, display, num, font-id, h-row, h-ctl, datum, field-edge, paper, scrollbar-thin
- external: tailwindcss 4, @tailwindcss/postcss, tw-animate-css
- parameterise: Signal hue family (--signal, hover, press, edge, ink, wash, on-signal), font stack, the 2px/4px radius pair, viz palette slots; keep stepped dark palette and washes fixed.
- evidence: DESIGN.md (577 lines) matches the code; tokens.test.ts asserts about 40 WCAG pairs per theme; axe e2e on 8 routes; used across about 70 pages.

## getfit / akhara-design-tokens  [experience]  reuse=5 maturity=5 coupling=low effort=M
- name: Token layer: CSS variables, @theme inline map, keyframes, base rules
- paths: src/app/globals.css
- summary: 955-line Tailwind v4 stylesheet. Three token scopes (:root light, .dark, [data-board] landing) of grounds, ink steps, accent, four state triples, five chart colours, radii, shadows, motion durations and easings, layout widths; an @theme inline block maps them to utilities (bg-surface, text-ink-3, border-line, fill-chart-1); a type scale as --text-* with weight and tracking; custom variants hoverable and rail; base focus, selection, scrollbar and coarse-pointer rules.
- interface: CSS custom properties; Tailwind utilities bg-paper/surface/surface-2/surface-3, text-ink..ink-4, border-line/line-strong, bg-accent/accent-soft, text-ok/warn/risk/info, text-title/heading/body/meta/label, rounded-sm/DEFAULT/lg/pill, shadow-card/raised/pop, duration-*, ease-out; variants dark:, hoverable:, rail:
- external: tailwindcss ^4, @tailwindcss/postcss
- parameterise: Replace the --accent* family and the akhara-specific [data-board] scope; keep the structure (ground/ink/state/chart/radius/motion) and the @theme inline mapping; drop landing-only text-hero/text-mega if the app has no marketing page.
- evidence: Every ink/ground pair has a documented WCAG ratio in docs/DESIGN.md (lowest text pair 4.95:1); e2e/design-system.spec.ts asserts computed type scale, radii, row pitch, two themes and accent; my Playwright probe confirmed computed values match the doc.

## getfit / theme-boot-and-toggle  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: Flash-free light/dark theme boot, toggle and meta theme-color sync
- paths: src/app/layout.tsx, src/components/shell/ThemeToggle.tsx, src/lib/chrome.ts, src/components/portal/ReapplyTheme.tsx
- summary: Inline boot script reads localStorage akhara-theme (falls back to prefers-color-scheme), toggles the .dark class on <html> and rewrites meta theme-color before first paint; also sets data-sidebar from akhara-sidebar. ThemeToggle has word and icon variants and keeps the meta tag in sync; ReapplyTheme restores the class on pages that remount the root.
- interface: THEME_BOOTSTRAP string, <ThemeToggle variant='word'/'icon' />, chrome.ts PAPER_LIGHT/PAPER_DARK/BOARD constants, <ReapplyTheme />
- external: localStorage keys akhara-theme, akhara-sidebar
- parameterise: Rename the storage keys; update the three theme-color hexes to the new paper tokens.
- evidence: Covered by the two-theme and axe-in-both-themes e2e checks; no next-themes dependency, so there is no hydration flash.

## harness / contrast-solving-palette  [experience]  reuse=5 maturity=5 coupling=low effort=M
- name: Contrast-by-construction palette solver
- paths: server/site/tokens.ts, server/report/studio/palette.ts, shared/color.ts, server/brain/creative/color.ts
- summary: OKLab/OKLCH solver that derives 17 colour roles with enforced pair ratios (ink 7:1, mute and accentText 4.5:1, control 3:1), four switchable tones, ensureContrast, colour-blind-safe series colours via protan/deutan/tritan simulation, ramps and harmonies.
- interface: solvePalette, PAIR_RULES, contrastMatrix, buildTokens, brandLook, paletteFixes, undefinedVars; ensureContrast, buildPalette, brandRoles, seriesColors; ramp, oklchCss, inferRoles
- external: 
- parameterise: Lift out of server/site into a package; rename roles from paper/ink vocabulary to neutral semantic names.
- evidence: tests/site/tokens.test.ts, tokens-out.test.ts and 85 golden files under tests/site/golden; used by site compiler and deck studio in production paths

## harness / fluid-type-space-scale  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: Fluid type and space scale (Utopia clamp)
- paths: server/site/type.ts, tests/site/type.test.ts
- summary: Utopia-style fluid clamp scale from 360 to 1440px (steps -2..5 plus display-l/xl), space steps 3xs..3xl (2,4,8,12,20,32,52,84,136px at ratio 1.55), gutter 16 to 48px, with typeSpecProblems guards and a zoom-risk check.
- interface: type scale builder, SPACE_STEPS, typeSpecProblems, zoomRisk
- external: 
- parameterise: Expose min/max viewport, base size and ratio as config; emit CSS vars for any app.
- evidence: tests/site/type.test.ts; consumed by golden-tested site output

## tcktng / theme-switcher-ssr-cookie  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: Light/dark/system theme switcher with SSR cookie and pre-paint script
- paths: src/lib/theme.ts, src/components/ThemeSwitcher.tsx, src/app/layout.tsx
- summary: Cookie eb_theme (1 year, SameSite=Lax) drives html[data-theme] and data-theme-pref on the server; an inline ES5 head script resolves 'system' via matchMedia before first paint, exposes window.__ebTheme(pref) and updates meta theme-color. ThemeSwitcher ships a segmented radiogroup (arrow/Home/End keys, roving tabindex, 44px buttons) and a menu variant (menuitemradio, Escape, outside click), backed by useSyncExternalStore + MutationObserver.
- interface: THEME_COOKIE, THEME_MAX_AGE, THEME_PREFERENCES, THEME_COLORS, parseTheme, themePreference, serverTheme, resolveTheme, themeAttributes(pref), themeCookieString, themeInitScript(); <ThemeSwitcher variant='segmented'/'menu' />.
- external: next/headers cookies()
- parameterise: Rename cookie and window global, set the two theme-color values, point the init script at the new palette.
- evidence: scripts/test-theme.ts (61 checks) covers the generated layer; mechanism is in production in root layout; no flash of wrong theme by design.

## cohost / a11y-base-css  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Global accessibility base CSS and skip link
- paths: app/globals.css, lib/public-site/skip-link.ts, app/layout.tsx
- summary: 133-line globals.css: smooth scroll, antialiased gray-50 body, 16px inputs below 768px (stops iOS zoom), global :focus-visible 2px brand ring (lighter on gray-950/gray-900 surfaces), sr-only and skip-link utilities, and a prefers-reduced-motion backstop. skip-link.ts exports SKIP_TARGET_ID and a hide-when-no-target CSS rule using :has().
- interface: Classes .sr-only .not-sr-only .skip-link; exports SKIP_TARGET_ID='main-content', SKIP_LINK_HIDE_CSS
- external: 
- parameterise: Read ring colours from CSS variables instead of #e8441a / #f79f82; define or delete the dead utility classes.
- evidence: Skip-link constants are asserted in public-seo-wiring.test.ts and signup-dashboard-shell.test.ts; five audit rounds fixed focus contrast on dark surfaces. Two classes used in code (no-scrollbar, prose-custom) are not defined here.

## cohost / accent-contrast-engine  [experience]  reuse=4 maturity=5 coupling=low effort=S
- name: WCAG-safe tenant accent colour engine
- paths: lib/public-site/color.ts, tests/unit/public-color.test.ts, tests/unit/public-accent-wiring.test.ts
- summary: Pure functions that turn any user-chosen hex into legible UI: contrastRatio, blendOver, legibleOn (darkens until AA 4.5), accentForText, accentOnTint, heroGradient, with FALLBACK_ACCENT '#C93A15' and AA_NORMAL 4.5. Lets a host pick any property colour (default #6ab5e0) without breaking readability on the public booking page.
- interface: accentForText(hex), accentOnTint(hex, alpha), heroGradient(hex), legibleOn(fg, bg?, min?), contrastRatio(a,b), blendOver(fg,bg,alpha)
- external: 
- parameterise: Make FALLBACK_ACCENT a parameter; add a sanitizer that rejects non-hex strings before they reach inline styles.
- evidence: Zero-import leaf with unit tests (public-color.test.ts) plus a wiring test (public-accent-wiring.test.ts); consumed by DirectBookingPage and HostPortfolioPage, while DateRangePicker receives the host colour as a prop. Admin user-detail still splices raw property colour into inline styles (audit REV…

## content-machine / cm-design-tokens  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Design tokens, base styles and theme bootstrap
- paths: dashboard/src/styles/tokens.css, dashboard/src/styles/base.css, dashboard/public/theme-init.js, dashboard/public/fonts/, dashboard/src/app/theme.js
- summary: Full semantic token set (surface tiers, label tiers, fills, separators, accent, semantic states, six chart colours, shadows, radius, space, type scale, motion, z-index) in light and dark, plus reset, utilities, keyframes, a pre-paint theme stamp and a tri-state useTheme hook.
- interface: CSS vars (--bg-*, --fg-*, --fill-*, --separator*, --accent*, --success/warning/danger/info, --chart-1..6, --shadow-1..4, --space-*, --radius-*, --text-*, --dur-*, --ease-*, --z-*); [data-theme=dark/light]; useTheme() returning theme and setter
- external: Inter woff2 files, localStorage key cm_theme
- parameterise: Generate light, dark and prefers-color-scheme blocks from one source object; parameterise accent and font stack; ship Inter 500/600; add breakpoint constants; add --fg-on-dark to dark.
- evidence: Contrast ratios measured and commented in tokens.css; opaque 3px focus ring for 3:1; renders verified in light and dark with a mocked API; used by every page in a 600-file app.

## evntx / theme-switching-light-dark  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Theme switching with forceable light/dark subtrees
- paths: packages/ui/src/components/theme-provider.tsx, apps/web/src/components/providers.tsx, apps/web/src/components/shell/theme-toggle.tsx, apps/web/src/app/layout.tsx
- summary: next-themes class strategy (system default, no transition flash, CSP nonce) combined with a custom dark variant that lets .theme-light or .dark force a theme on any subtree, per-scheme themeColor meta, and html lang en-IN.
- interface: ThemeProvider props, @custom-variant dark, viewport.themeColor, ThemeToggle
- external: next-themes
- parameterise: Two canvas colours for themeColor, storage key, default theme.
- evidence: Specimen page renders both themes side by side using the force classes; screenshots in light and dark.

## evntx / density-system  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Per-user density modes
- paths: packages/ui/src/components/density.tsx, apps/web/src/app/globals.css, apps/web/src/app/layout.tsx
- summary: data-density on html (or any subtree) drives --row-h 40/32/28, --ctl-h 36/32/28, --cell-x 16/12/10; applied before paint by a nonce-protected inline script; useDensity hook and DensitySwitch.
- interface: DensitySwitch, useDensity(), DENSITY_SCRIPT, h-row, h-ctl, data-density attribute
- external: 
- parameterise: localStorage key (manch-density), the three value sets, per-region defaults.
- evidence: Used by DataTable, estimate grid (virtualised rows sized from density), portal (comfortable default).

## evntx / design-specimen-page  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Living design specimen page
- paths: apps/web/src/app/design
- summary: Dev-gated /design route with a 12-section registry (Foundations, Instruments, Buttons, Inputs, Badges and status, Money and metrics, Data display, Tables, Feedback, Overlays, Navigation, Charts), each section rendered in a light and a dark block; doubles as the screenshot target.
- interface: Route /design behind MANCH_DESIGN_ROUTE env flag; sections.ts manifest
- external: MANCH_DESIGN_ROUTE (env var name)
- parameterise: Section manifest and specimen content; keep the light/dark pair renderer and the env gate.
- evidence: Rendered successfully in a scratch dev server; 4 screenshots captured; specimens.tsx is 1410 lines.

## getfit / cn-class-merge  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: cn() with a tailwind-merge config that knows the custom type and colour scale
- paths: src/lib/cn.ts
- summary: clsx + extendTailwindMerge teaching tailwind-merge the custom text-* size groups, the ink/surface colour names and the rounded scale, so that later classes override earlier ones correctly.
- interface: cn(...inputs): string
- external: clsx, tailwind-merge ^2.6
- parameterise: Mirror whatever custom --text-* and --color-* names the new token file defines.
- evidence: Used by every src/ui primitive. Comment says badge is 11px while Badge and DESIGN say 12px (stale).

## harness / night-grid-tokens  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Night Grid / Blueprint Paper token system
- paths: src/styles/tokens.css, src/styles/base.css, src/styles/stage.css
- summary: Complete dark default plus light override token set: neutrals, action/focus/link, state, confidence, district, provider, priority, field colours, type scale, spacing, radius, control heights, layout sizes, motion durations and easings, z-index ladder, elevation, hatch, stage tokens. Contrast ratios guarded by tests.
- interface: CSS custom properties on :root and :root[data-theme="light"]; classes .grid-bg .mono .num .h1 .h2 .h3
- external: @fontsource-variable/inter, @fontsource-variable/space-grotesk, @fontsource-variable/jetbrains-mono, @fontsource/silkscreen
- parameterise: Add generic semantic roles (success, warning, danger, info) over the st-* set; move d-*, p-*, f-* families to an app layer; rename harness-* keyframes; make the pixel font optional.
- evidence: tests/pages/theme-css.test.ts (4.5:1 text, 3:1 control border, light gauge specificity, stage tokens in both themes); --faint contrast bug found and fixed; styleguide renders both themes

## harness / theme-motion-switcher  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Theme and motion switcher (data attributes, no-flash init)
- paths: src/lib/theme.ts, index.html
- summary: html data-theme dark/light and data-motion full/reduced/static, meta theme-color sync, initTheme before first paint, OS reduced-motion cap, cssVar() reader and MutationObserver hooks, inline html background to avoid flash.
- interface: initTheme(), applyTheme(), useThemeSync(), effectiveMotion(), cssVar(), useAppliedTheme(), useAppliedMotion(); localStorage keys harness.theme and harness.motion
- external: 
- parameterise: Rename storage-key prefix; replace Settings coupling in useThemeSync with an injected getter; theme-color values from tokens.
- evidence: used app-wide; motion tokens go to 0ms under reduced and static; tests/foundation and tests/pages theme tests

## isw / design-tokens-tailwind-preset  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Tailwind preset and CSS variables carrying the brand tokens
- paths: packages/ui/tailwind-preset.ts, packages/ui/src/styles.css, apps/web/tailwind.config.ts
- summary: Brand palette and radius scale exposed as a Tailwind preset consumed by web, club and site. Details are left to the design lens.
- interface: preset import in each tailwind.config.ts.
- external: tailwindcss ^3.4.17, tailwindcss-animate
- parameterise: Swap token values.
- evidence: Shared by three apps.

## isw / isw-tailwind-preset  [experience]  reuse=5 maturity=4 coupling=medium effort=S
- name: Brand token preset (Tailwind) + base CSS
- paths: packages/ui/tailwind-preset.ts, packages/ui/src/styles.css, apps/web/tailwind.config.ts, apps/club/tailwind.config.ts, apps/site/tailwind.config.ts
- summary: One Tailwind preset (iswTailwindPreset) holding every colour, font stack, radius, shadow, keyframe and animation as literal values, plus base CSS (tabular-nums, paper background, selection colour, thin scrollbar, .tricolor-rule). Three apps consume it with presets:[iswTailwindPreset].
- interface: import { iswTailwindPreset } from '@isw/ui/tailwind-preset'; import '@isw/ui/styles.css' (apps/web and apps/club currently duplicate styles.css instead).
- external: tailwindcss ^3.4.17, tailwindcss-animate ^1.0.7
- parameterise: Swap the colour block (navy/orange/green/gold/paper/ink/line/red) and font variable names; add a semantic alias layer (success/warning/danger/info/surface/border) and CSS variables if dark mode or multi-brand is wanted.
- evidence: Consumed by apps/web, apps/club, apps/site; contrast of key pairs computed in this survey (ink on orange 6.66:1); PRD section 3.2 documents the same values.

## nitksaa / tokens-semantic-palette-oklch  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Semantic oklch colour tokens (Tailwind v4 @theme)
- paths: src/app/globals.css
- summary: 27 semantic colour tokens in one CSS-first @theme block: cool neutral ramp (hue 250-255), one sober brand blue (hue 258) with hover/soft/border/ink, an unused accent, and success/warning/danger/info each with -soft and -border. Every text/background pair that ships was measured and the two failing ones (ink-subtle, warning) were fixed by lowering lightness.
- interface: Utilities bg-canvas/surface/surface-muted/surface-sunken, border-line/line-strong, text-ink/ink-muted/ink-subtle/ink-inverse, brand/brand-hover/brand-soft/brand-border/brand-ink, accent/accent-soft, success/warning/danger/info with -soft and -border
- external: tailwindcss ^4, @tailwindcss/postcss
- parameterise: Change the three hue numbers (neutral 250-255, brand 258, accent 42) and re-run the contrast table; add chart-series tokens and a dark set (neither exists); keep the paired soft/border/ink convention.
- evidence: docs/ACCESSIBILITY.md measured pairs; tests/a11y/measure.ts paints a pixel to resolve oklch; my own recompute matches the documented 5.07 / 4.68 / 5.73 / 4.60 ratios; D21 contrast defect fixed in docs/AUDIT-2.md

## nitksaa / base-layer-a11y-css  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Accessible base layer (focus ring, skip link, tnum, reduced motion)
- paths: src/app/globals.css
- summary: The base CSS every app should start with: body 0.875rem/1.5 antialiased on canvas, a 2px brand :focus-visible ring with 2px offset, ::selection in brand-soft/brand-ink, .tnum tabular numbers, .skip-link, .scroll-slim, an sr-only-focusable utility, text-size-adjust 100% and a reduced-motion block that neutralises every animation and transition.
- interface: classes .tnum, .skip-link, .scroll-slim; @utility sr-only-focusable; global :focus-visible
- external: 
- parameterise: Copy as-is; swap the ring colour token.
- evidence: focus ring measured on 22/22 controls and keyboard-only journey of 198 keystrokes in docs/ACCESSIBILITY.md

## nitksaa / density-modes-internal-vs-public  [experience]  reuse=4 maturity=5 coupling=low effort=M
- name: Two density modes: dense internal (14px) and large public (18px, 44px targets)
- paths: src/app/globals.css, src/components/ui/button.tsx, src/components/public/styles.ts, src/components/public/field.tsx, src/app/(public)/layout.tsx
- summary: A first-class density switch: the .public-surface wrapper lifts type to 1.125rem/1.6 and forces inputs, selects, textareas and buttons to min-height 2.75rem; the Button has a public size (min-h-12, 18px) and PUBLIC_BUTTON adds whitespace-normal. One codebase serves ops staff (dense, keyboard-first) and alumni aged 45 to 80 (WCAG 2.2 AA as a hard bar).
- interface: class .public-surface on a wrapper; <Button size="public">; PUBLIC_BUTTON constant; PublicField/PublicInput set
- external: 
- parameterise: Rename to a generic data-density attribute with compact / comfortable / large presets so one component set serves staff and customer surfaces.
- evidence: public pages: 12/12 surfaces 0 axe violations, smallest target 249x51 px, min body 18px (docs/ACCESSIBILITY.md); live probe: /submit on Pixel 5 min target height 44px

## picasso / oklch-token-system  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: OKLCH dual-theme token system (Tailwind v4)
- paths: src/app/globals.css
- summary: Single 478-line CSS file defining warm-neutral surfaces, ink, lines, seven status tones with wash/line variants, ring, four shadows, radius, easing, keyframes, reduced-motion clamp and utility classes (.num, .panel, .skeleton, .bg-grid, .overflow-guard), in light and dark, mapped to Tailwind utilities with @theme inline.
- interface: CSS variables --canvas/--surface/--ink/--line/--flare/--signal/--pass/--warn/--fail/--info/--muted (+ -wash, -line), --shadow-1..4 exposed as shadow-e1..e4, --radius-xs..3xl, --ease-out-quint, --animate-*; utilities .num .panel .panel-inset .hairline .bg-grid .skeleton .divide-hairline .stack-gap .no-scrollbar .overflow-guard; @custom-variant dark
- external: tailwindcss ^4.0.9, @tailwindcss/postcss ^4.0.9
- parameterise: Rename flare/signal to neutral names (accent/data); change hue and chroma in both blocks; align --shadow-N with shadow-eN naming; keep neutral hue family consistent; rerun token-contrast test.
- evidence: Verified in a real browser with getComputedStyle for both themes; tests/unit/ui/token-contrast.test.ts (6 tests) parses the file and asserts AA pairs; ARCHITECTURE.md documents the rules; in-file comments record the --ink-3 contrast fix.

## picasso / theme-switching  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Theme provider, toggle and toaster
- paths: src/components/ui/theme-provider.tsx, src/components/ui/theme-toggle.tsx, src/components/ui/toaster.tsx, src/app/layout.tsx
- summary: next-themes wrapper using the data-theme attribute (default dark, system following, no transition on change), a light/dark/system cycle toggle with a mount-safe placeholder, and a sonner Toaster restyled with tokens that follows resolvedTheme.
- interface: ThemeProvider, ThemeToggle, Toaster, toast (exported from ui barrel)
- external: next-themes ^0.4.4, sonner ^2.0.1
- parameterise: Default theme and storage key; themeColor meta should be generated from tokens (currently hard-coded and drifted).
- evidence: Used on every page; both themes screenshotted (shots/system-light.png, shots/system-dark.png).

## picasso / tone-and-variant-system  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Tone map and cva variant layer
- paths: src/components/ui/tones.ts, src/components/ui/badge-variants.ts, src/components/ui/button-variants.ts, src/components/ui/field-variants.ts, src/components/ui/spacing.ts, tests/unit/ui/variants.test.ts
- summary: Single mapping from a tone name (neutral, flare, signal, pass, warn, fail, info) to solid/wash/line/accent/dot classes; badge, chip, button and field variants are cva definitions generated from it; named gap/align/justify ladders for Stack and Row.
- interface: TONES, isTone, toneSolidClass/toneWashClass/toneLineClass/toneAccentClass/toneDotClass, buttonVariants, badgeVariants, chipVariants, fieldVariants, GAP_CLASS, ALIGN_CLASS, JUSTIFY_CLASS
- external: class-variance-authority ^0.7.1
- parameterise: Tone names; fix solid warn so label contrast reaches 4.5:1 or restrict solid to tones that pass.
- evidence: 14 variant tests; used by almost every component; documented tone invariant (wash + hairline + dot, label stays ink).

## stridez / design-tokens-turf-paper  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Design tokens: layered CSS variables, light and dark, Tailwind v4 bridge
- paths: src/styles/tokens.css, src/styles/globals.css, docs/BUILD_CONTRACT.md
- summary: 566-line token sheet with raw ramps (turf, paper, gold), semantic aliases, a measured dark theme at full parity, status pairs, domain ramps (going, grade, class band, viz series), gradients, shadows, motion, type scale, radius, z-index; globals.css bridges it to Tailwind v4 via @theme inline and @custom-variant dark and ships about 17 sz-* helper classes.
- interface: CSS vars --paper, --surface, --surface-sunken, --surface-raised, --ink, --ink-muted, --ink-subtle, --line, --brand, --accent, --focus-ring, --positive/--negative/--warning/--info (+ -soft); Tailwind utilities bg-paper, text-ink, border-line; helpers sz-display, sz-eyebrow, sz-hairline, sz-tap, sz-skeleton, sz-press, sz-spine, sz-focus-ring, sz-grain, sz-anim-rise/fade.
- external: tailwindcss ^4.1, @tailwindcss/postcss ^4.1
- parameterise: Swap the turf, paper and gold ramps for the new brand while freezing the semantic alias names; move going/grade/class-band/board tokens into an optional domain file; rename the --sz- prefix; regenerate dark values by measuring contrast, not by inverting; keep font variable names in sync with the font module.
- evidence: Axe e2e in light and dark at 390 and 1280 wide (e2e/a11y.spec.ts); contrast ratios written next to values and re-measured (D13, D17); live computed-style probe matched the file; tokens-only rule with an audit that found about 8 documented literals; design gallery test.

## stridez / theme-switcher-prepaint  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Theme switcher with pre-paint stamp, system default, cross-tab sync
- paths: src/app/layout.tsx, src/components/providers/theme-provider.tsx, src/components/ui/theme-toggle.tsx, src/components/shell/theme-toggle.tsx, src/app/global-error.tsx, tests/shell/theme-toggle.test.tsx, tests/components/theme-toggle.test.tsx
- summary: Inline head script stamps data-theme on <html> from localStorage or prefers-color-scheme before first paint; ThemeProvider adopts it, follows OS changes, syncs tabs via the storage event; three-state preference (system, light, dark) where system clears the key; cycle and segmented toggles; sets color-scheme and viewport themeColor pair.
- interface: THEME_STORAGE_KEY, readStoredPreference/applyTheme/resolveTheme helpers, ThemeProvider, useTheme(), ThemeToggle (cycle or segmented).
- external: 
- parameterise: Replace the stridez-theme key and the themeColor hex pair; merge the two ThemeToggle implementations (ui/ and shell/) into one; generate the inline script from a single constant so layout.tsx and global-error.tsx cannot drift.
- evidence: Two test files; script duplicated in global-error.tsx so the error page also themes; live probe confirmed both themes resolve.

## stridez / design-gallery-styleguide  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: In-app design gallery as living styleguide and test target
- paths: src/app/design/page.tsx, src/app/design/_components/specimen.tsx, src/app/design/_components/interactive.tsx, src/app/design/_components/dataviz-gallery.tsx, src/app/design/_components/media-gallery.tsx, src/app/design/_data.ts, src/app/design/_dataviz-data.ts, tests/components/design-gallery.test.tsx
- summary: A 941-line page that renders foundations, silks wall, icons, buttons, chips, cards, data, dataviz, media, forms, feedback and overlays from fixtures, used as documentation, a regression test target (tests/components/design-gallery.test.tsx) and an axe e2e route in light and dark.
- interface: Route /design; Specimen wrapper; fixture modules.
- external: 
- parameterise: Replace fixtures; add the missing fluid type steps; consider a Storybook-free export for downstream apps.
- evidence: Unit test plus a11y e2e; screenshot 05.

## tcktng / tokens-brand-accent-neutral  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Tailwind v4 colour and font token set (brand violet, accent orange, violet-tinted neutral)
- paths: src/app/globals.css, src/app/layout.tsx
- summary: CSS-first Tailwind 4 @theme block with three 10-11 step scales (brand 50-900, accent 50-900, neutral 50-950) plus --font-display (Syne) and --font-sans (DM Sans) wired through next/font/google variables. Body defaults to bg #070711 / text #f0eeff.
- interface: @theme { --color-brand-*, --color-accent-*, --color-neutral-*, --font-display, --font-sans }; next/font variables --font-syne, --font-dm-sans on <html>.
- external: tailwindcss@4.2.2, @tailwindcss/postcss, next/font/google
- parameterise: Replace the three hex ramps and the two font families. Add the missing pieces before reuse: brand-950, semantic tokens (success/warning/danger/info, surface, border, text-muted), and radius, spacing, shadow, z-index and motion scales.
- evidence: Used by every one of 377 tsx files; the only token layer in the app; no tailwind.config exists.

## tcktng / a11y-baseline-css  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Accessibility baseline CSS (focus ring, touch targets, reduced motion, iOS zoom guard, safe areas)
- paths: src/app/globals.css, src/app/layout.tsx
- summary: Global rules that carry the WCAG 2.1 AA posture: :focus-visible outline 2px #7c3aed offset 2px, touch-action manipulation, form controls forced to 16px on (pointer: coarse), prefers-reduced-motion durations to 0.01ms, safe-area inset usage, viewport without maximumScale, 44px target convention (min-h-11).
- interface: Plain CSS in globals.css; Viewport export in layout.tsx; Tailwind utilities min-h-11 / min-h-12 / focus-visible:*.
- external: 
- parameterise: None beyond swapping the focus colour for the new brand primary.
- evidence: axe-core sweep of 19 pages found 321 violations, all fixed (CHANGELOG); accessibility statement page exists and says no independent audit yet.

## web-design / design-language-anti-ai-ruleset  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Anti-AI-Aesthetic design language ruleset
- paths: KNOWLEDGE_BASE.md, gemini.md, architecture/tech_stack_and_design_standards.md, architecture/award_winning_site_analysis.md, architecture/core_web_vitals_mobile_spec.md
- summary: Written, checkable design doctrine: warm tinted neutrals, one accent, serif plus geometric sans, 8px grid with 12/24px proximity pair, layered two-shadow elevation, tracked uppercase, 44-48px touch targets, hover isolation, clamp() headings, 100dvh heroes, anti-slop dials (DESIGN_VARIANCE 8, MOTION_INTENSITY 6, VISUAL_DENSITY 4).
- interface: Markdown rule set; no code surface today.
- external: 
- parameterise: Convert prose to lint rules (stylelint, ESLint, CI grep) and drop client-specific invariants.
- evidence: Applied in Prettyu, Mysore and HOR; 851-line KB plus 4103-line gemini.md; no linter enforces it and several violations exist in code.

## evntx / type-system-archivo-plex  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Archivo width-axis type system plus Plex Mono identifiers
- paths: apps/web/src/app/fonts.ts, apps/web/src/app/globals.css
- summary: Self-hosted variable Archivo (latin and latin-ext carrying the rupee sign, wdth 62-125) split into five voices (text, display, ledger, figure, label) via utilities, a 10-step size scale, tabular lining numerals and an Plex Mono identifier style.
- interface: fontVariables export; utilities lbl, lbl-th, lbl-field, fig, ledger, display, num, font-id, unit; sizes text-fig-hero/fig-l/readout/title/title-sm/section/body/dense/meta/2xs/label
- external: next/font/local, @fontsource-variable/archivo, @fontsource/ibm-plex-mono
- parameterise: Family names and file paths, unicode-range for the target currency glyph, voice stretch values, scale.
- evidence: Used by every page; scale documented in DESIGN.md 5.

## evntx / motion-focus-a11y-css  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Motion constants, focus ring and accessibility CSS
- paths: apps/web/src/app/globals.css
- summary: Mechanical motion table (90/160/240ms, ease-snap, no overshoot), 2px focus ring with the unlayered focus-visible outline fix for Tailwind v4, blink/flash/drain keyframes, reduced-motion zeroing, forced-colors and print rules, disabled shimmer.
- interface: --ease-out, --ease-in-out, --ease-snap, animate-blink, animate-fade-up, animate-drain, animate-flash-positive, animate-caret-blink
- external: 
- parameterise: Durations and easings; otherwise ship unchanged inside the token file.
- evidence: Documented in DESIGN.md 7 and 13; axe e2e passes on key routes.

## getfit / motion-system  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Motion tokens, MotionProvider, Reveal/Stagger and scroll-progress hook
- paths: src/ui/motion.tsx, src/app/globals.css
- summary: motion/react wrapped in MotionProvider reducedMotion=user, with EASE_OUT and DURATION constants matching the CSS variables, Reveal and Stagger wrappers and useScrollProgress. The CSS side defines named keyframes (scrim-in, drawer-in, dialog-in, menu-in, sheet-in, skeleton-sweep, bar-in) each with its own reduced-motion override plus a global 0.01ms clamp.
- interface: <MotionProvider>, <Reveal>, <Stagger>, useScrollProgress(ref), EASE_OUT, DURATION
- external: motion ^13
- parameterise: None beyond duration values.
- evidence: Reduced-motion override per animation is a documented lesson (an infinite 0.01ms animation flickers).

## getfit / font-pipeline-latin-devanagari  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Self-hosted variable font set with unicode-range split (Latin + Devanagari)
- paths: public/fonts, src/app/globals.css, public/welcome/CREDITS.md
- summary: Seven woff2 files declared with @font-face and font-display swap: Inter variable 100-900 (latin and latin-ext, the latter carries the rupee sign), Anek Devanagari 100-800, Anek Latin 100-800 with stretch 75-125 (landing display only), Spline Sans Mono. No next/font; stack is Inter, Anek Devanagari, system. Tabular numerals are applied to table, input, output, time and [data-num].
- interface: --font-sans / --font-mono / --font-display; .devanagari class
- external: woff2 binaries (about 640KB total, Devanagari alone 258KB)
- parameterise: Swap Anek Devanagari for the target script's companion face; add another @font-face per script with unicode-range.
- evidence: e2e design-system.spec asserts the typefaces. No preload hints, so first paint relies on swap.

## getfit / print-stylesheet  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Print block: white grounds, black ink, chrome hidden
- paths: src/app/globals.css
- summary: @media print forces white surfaces and black ink, hides [data-chrome] and .no-print, removes shadows, and lets invoices and cards print as documents.
- interface: data-chrome attribute on shell chrome, .no-print utility
- external: 
- parameterise: 
- evidence: Asserted by the print case in e2e/design-system.spec.ts.

## harness / font-bank  [experience]  reuse=4 maturity=4 coupling=low effort=M
- name: Open-licence font bank (45 families)
- paths: shared/fontBank.ts, shared/brandFonts.ts, scripts/list-font-bank.mjs, tests/pages/bank-fonts.test.ts, tests/pages/brand-fonts-style.test.ts
- summary: 45 @fontsource families by category with weights, italics, licence and feel; FLAGGED_FONTS list of overused defaults; CSS stack builder with fallbacks; electron-builder file exclusions to trim packaged fonts (latin .woff only); script prints package.json lines and licence table.
- interface: FONT_BANK, FLAGGED_FONTS, findBankFont, bankCss, facesOf, fontFileExclusions
- external: @fontsource/* (97 package.json matches)
- parameterise: Latin-only today; add subset (Devanagari, etc.) option; decouple from electron-builder.
- evidence: tests/runtime/creative-packaging.test.ts checks package.json matches the bank; bank-fonts tests

## harness / brand-kit-token-export  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Brand kit export (DTCG JSON, CSS vars, Tailwind v4)
- paths: shared/brandExport.ts
- summary: Pure builders that turn a brand kit into Design Tokens Community Group JSON (2025.10), CSS custom properties and a Tailwind v4 theme with an 11-step ramp (50-950) per colour, safe slugging and font stacks from the bank.
- interface: tokenColors(kit), fontStack(), DTCG/CSS/Tailwind builders
- external: 
- parameterise: Replace BrandKit domain type with a minimal colour+font input.
- evidence: tests/pages/brand-model.test.ts and brand tests; used by BrandBook export menu

## harness / design-language-presets  [experience]  reuse=4 maturity=4 coupling=low effort=M
- name: Design-language presets (12 site personalities, 10 deck languages)
- paths: server/site/personalities/, server/report/studio/languages/
- summary: Data-only coherent looks: palette, font pair, radius, motifs, grid, forbidden tells. Sites: swiss, editorial, soft-local, brutal, monolith, blueprint, gallery, zine, civic, market, menucard, playbill. Decks: blueprint, fieldnotes, gallery, ledger, monument, newsprint, riso, specimen, swiss, terminal.
- interface: Personality and DesignLanguage typed objects
- external: 
- parameterise: Unify the two schemas into one theme preset format that also targets the app CSS tokens.
- evidence: golden-tested site output (tests/site/golden); deck QA rules

## isw / edition-accent-derivation  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Per-edition accent colour derivation (AA-safe)
- paths: apps/site/src/lib/accent.ts, apps/site/app/globals.css, apps/site/tailwind.config.ts
- summary: Turns one hex accent chosen in the CMS into five CSS variables (--accent, --on-accent, --accent-text, --accent-on-dark, --accent-soft) with contrast-checked text and on-dark variants, applied as an inline style on a wrapper so a whole microsite re-skins without a rebuild.
- interface: parseAccent(hex), accentTokens(hex), accentStyle(hex), contrast(a,b), BRAND_ORANGE; Tailwind colors.accent maps to var(--accent) etc.
- external: 
- parameterise: Replace INK/paper/navy constants with the new brand's surfaces; fix the :root default --accent-text (#b44c0c) so it equals the computed value (#a45820 for #F47B20).
- evidence: README documents the AA derivation; a11y.spec.ts axes the microsite; survey run: #F47B20 gives on-accent #101820, #176B3A gives white, invalid input falls back to brand orange.

## isw / motion-keyframes-and-reduced-motion-css  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Motion library gated by prefers-reduced-motion
- paths: packages/ui/tailwind-preset.ts, apps/site/app/globals.css, apps/club/app/globals.css, apps/web/app/globals.css
- summary: Named keyframes in the preset (fade-in, slide-up, slide-in-right, shimmer, pulse-dot, count-flash, fade-up, ping-soft) plus a large CSS motion set on the site (marquee, drift, kenburns, floaty, shine-text, pulse-ring, tilt-card, draw-line, [data-reveal]) with every decorative animation wrapped in prefers-reduced-motion: no-preference.
- interface: animate-fade-in, animate-slide-up, animate-shimmer, .stagger with --stagger, [data-reveal], .home-rise/.home-float
- external: tailwindcss-animate
- parameterise: Lift the no-preference gate pattern and the single easing curve; drop the site-specific effects you do not use.
- evidence: a11y.spec.ts runs with reducedMotion 'reduce'; one house easing cubic-bezier(0.16,1,0.3,1) across repo.

## nitksaa / tokens-shape-elevation-motion  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Radius, tinted shadow and motion tokens
- paths: src/app/globals.css
- summary: Five radius steps (xs .25rem to xl 1rem), four shadows tinted with the ink hue (255) instead of pure black, two named animations (fade-in 140ms, slide-up 180ms) and a global prefers-reduced-motion block. Small, complete, and actually used (rounded-lg 111 times, shadow-xs 21).
- interface: --radius-xs..xl, --shadow-xs..lg, --animate-fade-in, --animate-slide-up (utilities rounded-*, shadow-*, animate-*)
- external: 
- parameterise: Values only; add a duration/easing scale and an explicit spacing and z-index scale (currently ad-hoc z-10/20/30/50).
- evidence: usage counts by grep: rounded-lg 111, rounded-md 43, rounded-full 35; shadow-xs 21, shadow-lg 6, shadow-md 2

## picasso / overlay-and-media-surface-styles  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Overlay, menu and media-plate style constants
- paths: src/components/ui/overlay-styles.ts, tests/unit/ui/overlay-styles.test.ts
- summary: Pure class-string constants for scrim, modal surface (rounded-2xl shadow-e4), floating surface (rounded-xl shadow-e3), menu item and label, cmdk group heading, plus media overlays (plate, chip, pill, ground) and tile aspect helpers (4:5 default ratio, clamped 0.5-2).
- interface: OVERLAY_SCRIM, MODAL_SURFACE, FLOATING_SURFACE, MENU_ITEM, MENU_LABEL, CMDK_GROUP_HEADING, MEDIA_PLATE, MEDIA_CHIP, MEDIA_PLATE_PILL, MEDIA_GROUND, TILE_FRAME_RATIO, TILE_ASPECT_MIN, TILE_ASPECT_MAX, tileAspectRatio, tileFrameStyle
- external: 
- parameterise: Split the media/tile helpers into a separate module if the next app has no imagery.
- evidence: 24 unit tests.

## picasso / contrast-guardrails  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: WCAG contrast maths and token contrast test
- paths: src/components/ui/color-contrast.ts, tests/unit/ui/token-contrast.test.ts, tests/unit/ui/color-contrast.test.ts
- summary: Pure WCAG helpers (hex normalise, luminance, contrast ratio, grade, reading) and a test that parses globals.css, converts OKLCH to sRGB and asserts 4.5:1 for listed ink and ground pairs in both themes. Extend ground list to surface-2/3 and add 3:1 non-text checks to close the known gaps.
- interface: normaliseHex, hexToRgb, relativeLuminance, contrastRatio, contrastGrade, readContrast, formatRatio
- external: 
- parameterise: 
- evidence: 9 + 6 tests; caught the original --ink-3 failure (comment in globals.css). My own run found dark ink-3 on surface-2 at 4.19:1 and solid warn at 3.08:1, which the test does not cover.

## picasso / colour-science-lib  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Colour science library (CIEDE2000, contrast, extraction)
- paths: src/lib/colour/index.ts, src/lib/colour/ciede2000.ts, src/lib/colour/contrast.ts, src/lib/colour/convert.ts, src/lib/colour/extract.ts, src/lib/colour/kmeans.ts, tests/unit/gates/ciede2000.test.ts, tests/unit/gates/colour.test.ts
- summary: Exact sRGB/linear/XYZ/Lab conversions, CIEDE2000 (header says validated against published reference data), WCAG 2.2 contrast and k-means palette extraction with sharp. Knows nothing about brands. Owned by the platform lens; headers read only.
- interface: hexToLab, rgbToLab, ciede2000, deltaE2000Hex, nearestByDeltaE, contrastRatio, meetsAA, dominantColours, inkAndGround (see src/lib/colour/index.ts)
- external: sharp ^0.33.5
- parameterise: 
- evidence: Dedicated test files ciede2000.test.ts and colour.test.ts; used by palette gate and palette board.

## stridez / font-pipeline-selfhost  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Self-hosted variable fonts with subset fallback chain and tabular-figure guard
- paths: src/fonts/index.ts, src/fonts/OFL.txt, scripts/build-fonts.mjs, scripts/check-font-features.mjs
- summary: Five next/font/local declarations (Fraunces and Inter latin preloaded; extended-latin and Noto Sans Devanagari as separate families chained for per-glyph fallback and never fetched on English pages); build script subsets woff2; a check script fails CI if the display serif lacks tabular or lining figures, which is why numerics route to the data face.
- interface: exports fraunces, inter, notoDevanagari (and ext families) plus fontVariables; CSS variables --font-fraunces, --font-inter, --font-noto-deva, --font-*-ext.
- external: next/font/local, woff2 files
- parameterise: Swap family files and the optical-size axis settings; keep the latin-preload plus ext-no-preload split; keep the feature check against the new display face.
- evidence: npm run fonts and fonts:check scripts; live probe showed only two families (Fraunces about 40KB, Inter about 64KB) loaded on English pages.

## tcktng / theme-preference-mechanism  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Light/dark/system theme preference by cookie with pre-paint init script
- paths: src/lib/theme.ts, src/components/ThemeSwitcher.tsx, scripts/gen-theme-css.ts, scripts/lib/theme-css.ts, scripts/theme-allowlist.ts, scripts/test-theme.ts
- summary: Non-visual mechanism only: first-party eb_theme cookie (system/light/dark), server-rendered data-theme attributes, a tiny head script that sets the real value from matchMedia before first paint, and a generated CSS file guarded by an allowlist test.
- interface: theme.ts: THEME_COOKIE 'eb_theme', THEME_MAX_AGE, THEME_PREFERENCES, ThemePreference, ResolvedTheme, THEME_COLORS {light:'#faf8f4', dark:'#070711'}, parseTheme, themePreference, themeInitScript. Visual tokens belong to the design lens.
- external: 
- parameterise: Cookie name and theme-color values.
- evidence: Suite test-theme.

## web-design / token-preset-luxury-light-alabaster-gold  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Luxury light alabaster and gold token preset (Prettyu)
- paths: websites/prettyumakeovers/assets/css/style.css, websites/prettyumakeovers/wordpress-theme/style.css, websites/prettyumakeovers/index.html
- summary: Alabaster #FAF8F5, sand #F4EFEA, noir #181514, gold #C5A880 / #B29367, silk borders #EAE2D8; Cormorant Garamond plus Plus Jakarta Sans plus DM Mono; radii 4/8/16/full; shadows at 4/6/8 percent noir; 0.3s cubic-bezier(0.16,1,0.3,1) transition.
- interface: CSS variables --bg-*, --surface-*, --accent-gold*, --text-*, --border-silk*, --shadow-sm/md/lg/glow, --font-serif/sans/mono, --radius-*, --transition; Tailwind colors alabaster, sand, noir, gold, gold-hover, border-silk.
- external: Google Fonts, Tailwind CDN or build
- parameterise: Rename gold to accent, expose as a preset with swappable hue; add dark variant.
- evidence: Cleanly variable-driven (lines 9-45 of style.css); mirrored as Tailwind extend in each page head and in the WordPress theme; docs describe a slightly different palette.

## planet-group / brisk-design-tokens  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Brisk design tokens (colour, type, shadow, radius)
- paths: apps/site/src/styles/brisk.css, apps/dashboard/src/app/globals.css
- summary: The :root custom properties that define the whole Brisk Neo-Editorial look: ink/cream/surface neutrals, four saturated accents each with -ink and -tint companions, three hard-offset shadows, radius set and the Bricolage Grotesque + Figtree font stack. Duplicated (and already drifted) between site and dashboard.
- interface: CSS vars: --font-display --font-sans --surface --cream --cream-2 --ink --ink-muted --line --line-soft --blue/-ink/-tint --red/-ink/-tint --yellow/-tint --green/-ink/-tint --shadow-sm/--shadow/--shadow-lg --radius/--radius-md/--radius-pill
- external: Google Fonts (Bricolage Grotesque, Figtree)
- parameterise: Promote to a semantic layer (--bg --fg --muted --border --primary --accent --success --warning --danger --info), add -ink for yellow, a spacing scale, a type scale, motion tokens (--dur-*, --ease-*), z-index scale, breakpoints; ship a dark theme and a per-brand accent override; self-host fonts.
- evidence: Used by every one of 6 portals plus the admin dashboard; no tests; two copies drifted (--muted vs --ink-muted, --cream-2 #f2eee4 vs #f6f4ee, --line missing in dashboard).

## clinicos / typography-surface-recipes  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Typography and surface recipes (Inter + Outfit, uppercase micro-labels, dotted canvas, radius/shadow ladder)
- paths: frontend/index.html, frontend/src/index.css, frontend/tailwind.config.js
- summary: Inter body and Outfit display (font-display used 290 times) loaded via Google Fonts, tracking-tight semibold headings, 10-11px uppercase tracking-wider micro-labels (uppercase 934, tracking-wider 689), fixed dotted body background (radial-gradient #e5e7eb 1px at 24px), rounded-xl/2xl cards with shadow-sm and slate-200 borders.
- interface: font-sans, font-display, font-mono Tailwind families; body classes bg-background text-foreground font-sans antialiased; heading base rule in index.css.
- external: Google Fonts (Inter 400-700, Outfit 500-800)
- parameterise: Self-host fonts, expose font pair and scale as tokens, replace arbitrary text-[10px]/[9px] with named micro sizes, add tabular-nums to numeric utilities.
- evidence: Measured utility counts across frontend/src; screenshots in shots/ show the look. No tabular-nums anywhere (0 uses) despite many numeric tables.

## cohost / brand-palette-tailwind  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Brand colour ramp in Tailwind theme
- paths: tailwind.config.ts, postcss.config.js
- summary: The only custom token in the repo: theme.extend.colors.brand with 50-900 plus DEFAULT (500 = #E8441A). Everything else is Tailwind's default palette. Content globs scan app/, components/ and pages/.
- interface: Utilities brand-50..900 and brand (DEFAULT); content globs ./app/**, ./components/**, ./pages/**
- external: tailwindcss 3.4.19, postcss, autoprefixer
- parameterise: Swap the ten hex values; add semantic roles (success/warning/danger/info/surface/ink) and CSS-variable indirection so one token source feeds Tailwind, globals.css, email and the embed script.
- evidence: Six brand shades alone account for 584 class uses (text-brand-600 156, bg-brand-500 116, text-brand-700 86, bg-brand-600 86, bg-brand-50 80, ring-brand-500 60). No dedicated test. #E8441A is still hard-coded in about 48 TSX places.

## evntx / white-label-brand-theming  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Tenant white-label accent across portal, email and PDF
- paths: apps/web/src/app/portal/[token]/_components/portal-view.tsx, packages/integrations/src/messaging/templates/layout.ts, packages/pdf/src/styles.ts, apps/web/src/lib/schemas.ts
- summary: Three parallel implementations of per-tenant brand colour: a --portal-brand CSS variable in the portal, accent with tint/shade/contrastText helpers in the email and PDF layers, and a hex regex validator in schemas. Default accent is indigo #4F46E5, which does not match the app identity.
- interface: --portal-brand, documentCss(accent), contrastText(), tint(), brand colour zod regex
- external: 
- parameterise: Unify into one brandTokens(accent) helper emitting CSS variables, email-safe inline colours and a validated input type; replace the indigo default.
- evidence: Used in shipped portal, 7 PDF documents and the email layout; no dedicated tests seen.

## harness / chamfer-surface-kit  [experience]  reuse=3 maturity=4 coupling=medium effort=S
- name: Chamfered housing surfaces (clip-path + ring + lift)
- paths: src/styles/base.css
- summary: CSS-only octagonal housings: clip-path cut with an even-odd ::after hairline that follows the cut, size and diagonal variants, per-corner knobs, and a drop-shadow lift wrapper because clip-path forbids box-shadow.
- interface: .chamfer .chamfer-sm .chamfer-lg .chamfer-diag .chamfer-tab .chamfer-none-edge .lift .lift-sm; vars --ch --ch-tl --ch-tr --ch-br --ch-bl --ch-edge --ch-w
- external: 
- parameterise: Brand-distinctive: ship as an optional skin; the element cannot scroll itself and shadows need a wrapper.
- evidence: used on every panel, modal and button; documented rules in DESIGN.md and ui README

## picasso / type-voices-and-scale  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Three-voice type stack and 11px density scale
- paths: src/app/layout.tsx, src/app/globals.css
- summary: UI sans (Schibsted Grotesk), display (Bricolage Grotesque with opsz and wdth), mono (JetBrains Mono) loaded via next/font with -face variables; adds text-2xs (0.6875rem) to the scale; .num switches to tabular mono; rule of one display voice per page and no fourth family.
- interface: --font-sans, --font-display, --font-mono, --text-2xs, .num / [data-numeric]
- external: next/font/google
- parameterise: Swap font families; add a Devanagari-capable UI face if Hindi UI is needed; consider a density control since 11px is the dominant body size (x1087).
- evidence: Documented in ARCHITECTURE.md; rendered in all screenshots; no font tests.

## tcktng / light-theme-generator-layer  [experience]  reuse=3 maturity=4 coupling=medium effort=M
- name: Generated light-theme layer (colour-literal scanner and CSS generator)
- paths: scripts/gen-theme-css.ts, scripts/lib/theme-css.ts, scripts/test-theme.ts, scripts/theme-allowlist.ts, src/app/theme.css, src/app/theme.generated.css
- summary: Retrofit tool that scans src/** for colour literals and emits theme.generated.css (2176 lines: 98 palette variables, 160 class rules, 174 inline-style rules, 20 svg rules) so a dark-first codebase gets a light theme without touching components. Remaps white to ink rgb(26 21 48), neutral-950 to #faf8f4, and so on; dark islands restore originals. A test fails if the file is stale or a colour cannot be remapped.
- interface: npm script runs gen-theme-css.ts; theme.css holds hand-written --eb-* tokens; data-theme='dark' marks dark islands.
- external: tsx
- parameterise: Use only as a migration aid for an existing dark-first app. A new Foundry app should skip it and define semantic CSS-variable tokens (surface, text, border, accent) per theme from day one.
- evidence: Production light theme for the whole app; 61-check test; CLAUDE.md documents the rules (never edit generated file, never filter: invert()).

## tcktng / surface-effects-utilities  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Surface effects: shadows, glass, gradients, grain, ticket-dash, scrollbar, keyframes
- paths: src/app/globals.css, src/app/theme.css
- summary: Class utilities for .shadow-card/.shadow-card-hover/.shadow-float/.shadow-glow/.shadow-glow-sm/.shadow-glow-gold, .glass/.glass-purple/.glass-card, .text-gradient/.text-gradient-fire/.text-gradient-cool, .accent-rule, .accent-glow, .ticket-dash, film-grain overlay (opacity 0.028), 6px scrollbar, and keyframes float-slow/med/fast, blob, shimmer-x, spin-slow, pulse-glow, ticker, accent-ping, seat-shake. Light overrides live in theme.css.
- interface: CSS class names and @keyframes; values in the Tokens section of this report.
- external: 
- parameterise: Turn the literal rgba values into tokens (--shadow-card, --glass-bg, --glass-blur) so both themes share one definition.
- evidence: Used across hero, cards, headers and consoles.

## tcktng / categorical-series-palettes  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Categorical colour palettes (seat tiers, lineup stages, category tints)
- paths: src/components/seating/tierPalette.ts, src/app/events/[slug]/LineupSchedule.tsx, src/components/hero/CategoryRail.tsx, src/components/HomeEventSections.tsx
- summary: Contrast-checked categorical sets: six seat-tier colours (all >=3:1 on #070711, violet deliberately excluded because it means selected), eight lineup-stage hues, ten category tints (Music #c084fc ... Theatre #f87171). Currently defined in four places.
- interface: TIER_COLORS, SELECTED_COLOR, per-file CATEGORY_COLORS and stage colour arrays.
- external: 
- parameterise: Consolidate into one categorical-palette module with a contrast test; key by semantic role not by domain noun.
- evidence: tierPalette.ts documents its contrast rule; used in live seat maps and lineup grids.

## web-design / token-preset-mysore-khadi-terracotta  [experience]  reuse=3 maturity=4 coupling=medium effort=M
- name: Khadi daylight and terracotta token preset (Mysore)
- paths: websites/mysore-yoga/styles.css, projects/mysore-yoga/styles.css
- summary: Terracotta #b04e2a, sandalwood, turmeric, marigold, forest #1b352a, khadi #fbf7ef, granite ink; five font roles; radii 10/16/24/32/arch/pill; two-layer ambient and elevated shadows; --container-max 1320px; body line-height 1.68 with noise grain and dotted pattern.
- interface: CSS custom properties on :root (--color-*, --font-display/heading/editorial/crest/body, --shadow-ambient/elevated/terracotta/forest, --radius-*, --ease-out-expo, --container-max).
- external: Google Fonts: Marcellus, Rozha One, Cormorant Garamond, Cinzel Decorative, Outfit
- parameterise: Extract :root into a tokens file, load fonts via link or self-host, remove patch-layer overrides.
- evidence: Token block at lines 155-175 of a 3420-line stylesheet used by 101 pages in production; 332 !important, and the only Google Fonts @import is at line 114 so it is ignored.

## web-design / token-preset-dark-premium-family  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Dark premium token presets (aubergine and gold, slate and gold, canvas and lime)
- paths: websites/brev-theme/tailwind.config.js, websites/brev-theme/src/input.css, websites/restaurant-theme/tailwind.config.js, websites/restaurant-theme/src/input.css, websites/demo-site/src/styles/global.css
- summary: Three dark systems with the same shape: near-black canvas, 2 to 3 stepped surfaces, 8 percent white hairline, one warm or acid accent with a glow token. Brev #05020a / #f5a623, Restaurant #0d0e12 / #cfa278, Demo #0d0d0d / #D2FF00.
- interface: Tailwind theme.extend.colors and fontFamily; CSS variables --brev-*, --bg-canvas, --bg-surface-1..3, --ink-*, --accent, --spotlight-glow, --hairline.
- external: tailwindcss ^3.4.1
- parameterise: Collapse to one dark preset with accent slot and glow token.
- evidence: Compiled Tailwind configs in two WordPress themes and CSS variables in the Astro demo; brev ships a banned display font (Fraunces).

## web-design / token-preset-linear-ops-dark-admin  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Linear-style dark admin token preset
- paths: dashboard.html
- summary: Canvas #010102, four stepped surfaces #0f1011 to #191a1b, three hairline strengths, primary #5e6ad2 / #828fff, ink scale, success/error/warning triplet; Outfit, Inter, JetBrains Mono; 6/8/12/16px radii.
- interface: CSS variables --canvas, --surface-1..4, --hairline*, --primary*, --success/--error/--warning, --transition.
- external: Google Fonts: Outfit, Inter, JetBrains Mono
- parameterise: 
- evidence: Variables in the page head; rendered and screenshotted at 1280x800 (shots/linear-ops-dashboard-desktop.jpg).

## clinicos / token-layer-hsl-vars  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Design token layer (HSL CSS variables mapped into Tailwind)
- paths: frontend/src/index.css, frontend/tailwind.config.js
- summary: shadcn-style :root HSL variables (background, foreground, muted, card, border, primary, secondary, accent, destructive, ring, radius 0.75rem) mapped to Tailwind colors, a radius ladder derived from --radius, soft/float shadows and a container preset. Well-formed but not adopted: zero uses of semantic classes in JSX, no .dark block, so it does not yet deliver theming.
- interface: CSS variables --background, --foreground, --muted, --muted-foreground, --popover(-foreground), --card(-foreground), --border, --input, --primary(-foreground), --secondary(-foreground), --accent(-foreground), --destructive(-foreground), --ring, --radius; Tailwind colors/borderRadius/boxShadow(soft, float)/container extensions.
- external: tailwindcss ^3.4.19
- parameterise: Make the variable set the only color source, add a .dark block and brand-hue variables (primary, success, warning, danger, info), add semantic status tones, then lint against raw palette classes.
- evidence: Values read from index.css and tailwind.config.js; grep shows 0 uses of bg-primary/text-foreground/bg-card across frontend/src while slate classes appear 7537 times.

## harness / brand-wordmark-icon-kit  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Wordmark, app icon and brand asset generation
- paths: public/taskmith.svg, src/app/TopBar.tsx, src/styles/app.css, scripts/genicons.cjs, scripts/make-brand.mjs, docs/brand/
- summary: Chamfered orange plate mark with city glyph, pixel-font wordmark styled in CSS, icon generation script and light/dark lockups.
- interface: svg mark, .app-wordmark classes, genicons script
- external: 
- parameterise: Template the glyph and wordmark text.
- evidence: docs/brand taskmith-icon sizes and lockups

## picasso / brand-accent-theming  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Per-tenant accent (rule, mark, ink pick)
- paths: src/components/shell/brand-mark.tsx, src/components/shell/workspace-shell.tsx, src/components/ui/avatar-hue.ts, tests/unit/ui/avatar-hue.test.ts
- summary: Runtime tenant colour kept out of the token set: a 2px accent rule across the top of the shell, a brand mark whose text colour (black or white) is chosen by luminance threshold 0.42, a safe fallback grey, and FNV-1a seeded OKLCH avatar hues for names.
- interface: BrandMark (accentInk, safeAccent), avatarHue, avatarTint, hashSeed
- external: 
- parameterise: Requires a per-tenant accent field; rename brand to tenant.
- evidence: avatar-hue has 6 tests; brand-mark has none.

## web-design / token-preset-workshop-blue-and-cyber-glass  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Workshop light-blue and cyber glass token presets (Investoday)
- paths: index.html, websites/aiui-forex-landing/index.html, styles.css, websites/aiui-forex-landing/styles.css
- summary: Light preset: ink #0f172a, accent #1457d9, cyan #00f2fe, success #10b981, gold #f59e0b, radii 16/24, three blue-tinted shadows, Outfit plus Inter plus Noto Sans Kannada. Legacy cyber preset: #07090e canvas, #00f2fe / #4facfe, glass border rgba(255,255,255,.15), container 1240px.
- interface: CSS variables --ink, --muted, --accent*, --soft, --line, --success, --gold, --shadow-sm/md/lg, --gradient-text, --gradient-hero; legacy --bg-dark, --cyan-*, --border-glass.
- external: Google Fonts: Outfit, Inter, Noto Sans Kannada
- parameterise: 
- evidence: Inline styles of a live landing page; the 2188-line styles.css and app.js are orphaned (not linked).

## web-design / token-preset-event-navy-teal-amber  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Event navy, teal and amber token preset (NITKSAA)
- paths: global-alumni-convention-2026.html
- summary: Navy #00374e / #002333, teal #028398 / #015c6b, accent #d4a017, amber #ffc402, charcoal #1e1e1e, light grays; Poppins plus Nunito per an official brand guide; wrap 1180px.
- interface: CSS variables --navy*, --teal*, --charcoal*, --accent*, --amber, --sandy, --light-gray, --gray-bg, --line.
- external: Google Fonts: Poppins, Nunito
- parameterise: 
- evidence: Inline :root in a 2956-line single-file page; screenshotted.

## web-design / token-preset-quiet-luxury-hor  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Quiet luxury black, paper and brass token preset (HOR)
- paths: websites/HOR/assets/theme.css, websites/HOR/config/settings_schema.json, websites/HOR/layout/theme.liquid
- summary: Black #101010, paper #fbf9f6, stone #f2eee8, brass #9b7e4d, three border tints; Cormorant Garamond, Jost 300, Playfair Display; tracking .22em and .32em; editorial easing cubic-bezier(0.22,1,0.36,1); mobile-first breakpoints 480/640/768/1024/1100/1280.
- interface: CSS variables --color-*, --tracking-wide/ultra, --ease-editorial, --transition-slow/fast; Shopify settings color_primary, color_accent_gold, color_wine, color_bg_main, color_bg_secondary, color_text_main.
- external: Shopify OS 2.0
- parameterise: Wire settings_schema colours into :root via a {% style %} block.
- evidence: 4064-line theme.css; settings_schema.json defines a different emerald/gold/wine palette that theme.css never reads.

## clinicos / motion-presets  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: Motion presets (animate-in, fadeUp/stagger variants, spring and duration conventions)
- paths: frontend/src/index.css, frontend/src/pages/marketing/FeaturesPage.jsx, frontend/src/components/OfflineBanner.jsx, frontend/src/pages/Home.jsx, frontend/src/pages/marketing/LandingPage.jsx
- summary: Custom .animate-in (0.4s ease-out, 10px rise) and .animate-fade (0.3s) CSS utilities; framer-motion fadeUp/stagger variants with ease [0.16,1,0.3,1] on marketing pages; list stagger delay idx*0.07 on KPI cards; spring presets (stiffness 350/damping 25 banner, 500/30 toggle); AnimatePresence for modals and accordions (66 uses), whileInView reveals (16).
- interface: CSS classes animate-in, animate-fade; inline variants fadeUp, stagger; transition objects copy-pasted per file.
- external: framer-motion ^12.40
- parameterise: Extract to a motion tokens file (durations 150/200/300/500, easings, spring presets) and a Reveal/Stagger wrapper that respects prefers-reduced-motion.
- evidence: Counts from grep: framer-motion in 49 of 69 JSX files, AnimatePresence 66, whileInView 16, layoutId 0; zero prefers-reduced-motion handling.

## isw / brand-motifs-and-textures  [experience]  reuse=2 maturity=3 coupling=high effort=S
- name: Brand motifs (tricolor rule, dot grids, hatch, halftone, rings, logo fallback)
- paths: packages/ui/src/styles.css, apps/web/app/globals.css, apps/club/app/globals.css, apps/site/app/globals.css, apps/site/public/img/ht, apps/club/src/components/home/art.tsx, packages/ui/src/components/logo.tsx
- summary: The decorative layer that makes the product recognisable: tricolor gradient rule, dot-grid and hatch patterns, halftone section textures chosen by attribute selector on navy/accent/orange sections, Rings/Emblem/TricolorSeam SVGs, and a Logo that falls back to an inline SVG if the CDN image fails.
- interface: CSS classes .tricolor-rule, .dot-grid, .dot-grid-light, .pattern-dots, .pattern-hatch; <Logo/>; Rings, Emblem, TricolorSeam.
- external: ImageKit CDN URL for the logo (hardcoded)
- parameterise: Brand-specific. Keep the mechanism (a tri-segment rule, one pattern per surface tone) and regenerate the artwork and logo URL per project.
- evidence: Used on every surface; halftone selectors section[class*='bg-navy']::before are fragile string matches.
