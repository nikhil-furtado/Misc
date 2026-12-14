# design-tokens-theme  (111 modules in 21 repos)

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

## gmblr / rem-scaled-large-type-preference  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Root-scaled Larger text preference with 200% verification
- paths: src/styles.css:14-18, src/styles.css:1564-1566, src/preferences.ts, src/App.tsx:108-110, src/App.tsx:239-248, src/ResearchView.tsx:175-193, scripts/verify-browser.mjs:172-189, scripts/verify-browser.mjs:918-992
- summary: Accessibility preference: html.large-type sets font-size 125% (20px), everything is rem so the whole UI scales; preference persisted to localStorage (gmblr-large) and read by a tiny shared reader so the loading shell and a different view honour it. A test multiplies every computed font-size (TEXT_SCALE) to simulate Android 200% and asserts no sideways scroll at 280-390px.
- interface: html.large-type; savedPreferences(read?) => { kannada, large }; TEXT_SCALE(factor)
- external: 
- parameterise: Make the scale steps a token (100/125/150%); store under an app-prefixed key; expose a hook usePreference(key); keep rem-only sizing as a lint rule.
- evidence: Browser suite section 7 'Reflow: default, Larger text, 200% text'; launch-readiness: 'At 200% text size nothing scrolls sideways from 280 to 390 px'. Open item: browser page zoom 200% on narrowest phones still scrolls demo 1-22px.

## gmblr / a11y-base-reset-css  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Accessibility-first base reset (focus ring, touch, reduced motion, sr-only)
- paths: src/styles.css:22-165, src/styles.css:1553-1563, src/styles.css:2266-2271, src/research.css:8-49
- summary: The reusable global layer: box-sizing, font-synthesis none, inherit form fonts, touch-action manipulation and no tap highlight, a 3px cobalt :focus-visible ring with 4px offset, themed ::selection, scrollbar-color, .sr-only, hover effects gated behind (hover: hover) with a hover:none reset, brightness-filter pressed feedback, overflow-wrap rules so long words never push the page sideways, skip link, scroll-padding for sticky bars, prefers-reduced-motion kill-switch.
- interface: global element selectors, .sr-only, .skip, :root.demo-page scroll-padding-block
- external: 
- parameterise: Scope the global button/h1/svg rules; merge the duplicated .sr-only/.research-sr; move magic numbers (6.5rem scroll padding, 3px/4px focus) to tokens.
- evidence: Every rule has a comment explaining the field problem it solves; behaviour verified by the browser suite on 5 viewport/language combinations.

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

## vep / design-tokens-css-v4  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Semantic colour tokens (CSS variables bridged to Tailwind v4 @theme)
- paths: apps/web/src/app/globals.css, apps/web/postcss.config.mjs
- summary: Colour roles as CSS custom properties on :root (canvas, surface, raised, sunken, line, line-strong, ink, muted, faint, brand, brand-soft, maroon plus teach/proof/office accents with -soft/-fill) bridged into Tailwind v4 through @theme (--color-x: var(--x)), so bg-surface / text-muted / border-line resolve at runtime. Every foreground is contrast-measured (ink 17.84, muted 7.31, faint 5.79 on surface; I re-computed them and they match).
- interface: @theme --color-canvas/surface/raised/sunken/line/line-strong/ink/muted/faint/brand/brand-soft/brand-50..900/maroon/teach(-soft/-fill)/on-teach/proof(-soft)/office(-soft); :root --canvas ... --viz-series; --radius-card; utilities bg-surface text-ink border-line
- external: tailwindcss ^4.1.5 (lock 4.3.2), @tailwindcss/postcss ^4.1.5 (lock 4.3.2)
- parameterise: Swap the hex values; rename teach/proof/office to generic accent-1..3; add real success/warning/danger/info tokens (today these are raw Tailwind emerald/amber/red classes); add a :root[data-theme=dark] block; indirect the brand 50-900 ramp through variables like the rest.
- evidence: Long header comment records contrast measurements and a prior dark scheme that drifted; scripts/check-a11y.mjs gate exists; demo deployed on Railway; my axe run found 0 violations on 8 of 9 routes at 1280px.

## vep / motion-css-tokens  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Motion tokens and keyframes with reduced-motion contract
- paths: apps/web/src/app/globals.css
- summary: One easing cubic-bezier(0.22,1,0.36,1), durations 0.14-0.18s feedback, 0.32-0.42s entrance, 0.62s grow, 0.9s flash, 1.4s shimmer. Keyframes rise, fade-in, shimmer, flash-ok, grow-x; classes .animate-rise, .stagger>* (nth-child delays to 6), .motion-reveal, .motion-shimmer, .motion-flash, .motion-grow, .motion-fade; @utility pressable (translateY(1px) scale(.985)) and row-hover. One @media (prefers-reduced-motion) block restores the final state.
- interface: classes: animate-rise motion-rise stagger motion-reveal[data-shown] motion-shimmer motion-flash motion-grow motion-fade; utilities pressable row-hover card-lift
- external: 
- parameterise: Hoist durations and easing into --ease-out / --dur-* variables; add animate-bounce/animate-spin and scroll-behavior to the reduced-motion block (gaps found).
- evidence: Rules documented in globals.css and motion.tsx; transform/opacity only; reduced-motion block present (gaps: Pilot typing dots use Tailwind animate-bounce, spinner uses animate-spin).

## web-dashboard / tokens-dark-ramp-and-status  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Dark-first design token set with measured contrast and colour-blind-safe status colours
- paths: dashboard/styles.css
- summary: CSS custom properties on :root (lines 44-244): five-step dark surface ramp (#0b0b10 to #2a2a36), translucent white hairlines, four ink steps with recorded contrast ratios (14.2/8.4/6.4/4.9), four status fill/ink pairs (good #2a9e88/#45d6be, warning #c99a1e/#f0c44f, serious #c96a35/#f79b64, critical #cf4a4a/#ff8b84) kept separate from chart series (#5b8def, #e0743c), accent #4a86f7, blue-violet brand gradient, eight-step type scale tokens, four radii, two shadows, motion tokens and a self-hosted font pair.
- interface: CSS variables: --canvas, --surface-1/2/3, --surface-raised, --line, --line-strong, --ink*, --good/--warning/--serious/--critical (+ -ink), --series-1/2, --accent*, --grad, --fs-*, --radius*, --shadow*, --transition*, --font, --font-mono
- external: Manrope 5.3.0 woff2, Geist Mono 5.3.0 woff2
- parameterise: Rename to the Foundry token namespace, expose accent and gradient as the brand inputs, add spacing, z-index and breakpoint tokens, replace the rgba(16,22,34,...) and rgba(255,255,255,.5) literals with scrim and highlight tokens, enforce the type scale.
- evidence: In production use across a 9k-line stylesheet; rationale comments carry contrast numbers and a deuteranopia deltaE; rendered in dark and light with zero console errors in the survey run. Weakness: scale tokens are bypassed by hundreds of literals and there are no spacing or z-index tokens.

## web-dashboard / theme-switch-light-dark  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Light/dark theme switch with CSP-safe pre-paint script
- paths: dashboard/theme.js, dashboard/styles.css, dashboard/app.js, dashboard/preferences.js
- summary: A :root[data-theme='light'] override block (styles.css 7006-7033) moves colour tokens only; a 21-line external theme.js sets the attribute before first paint; applyTheme/currentTheme in app.js (25566-25622) flip the attribute, swap sun/moon glyphs, update the label and aria-pressed, and persist only on explicit user choice.
- interface: localStorage key 'theme' ('light' or absent); <html data-theme>; #themeToggle with .theme-icon-sun/.theme-icon-moon and #themeToggleLabel
- external: 
- parameterise: Add prefers-color-scheme as the unsaved default and a system/light/dark tri-state, add a theme-color meta, make the light block override gradient and --accent-deep, switch color-scheme per theme.
- evidence: The file headers record two real bugs fixed: an inline pre-paint script blocked by script-src 'self', and a boot-time call that overwrote the saved choice. Light theme rendered and screenshotted in the survey.

## web-design / design-language-anti-ai-ruleset  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Anti-AI-Aesthetic design language ruleset
- paths: KNOWLEDGE_BASE.md, gemini.md, architecture/tech_stack_and_design_standards.md, architecture/award_winning_site_analysis.md, architecture/core_web_vitals_mobile_spec.md
- summary: Written, checkable design doctrine: warm tinted neutrals, one accent, serif plus geometric sans, 8px grid with 12/24px proximity pair, layered two-shadow elevation, tracked uppercase, 44-48px touch targets, hover isolation, clamp() headings, 100dvh heroes, anti-slop dials (DESIGN_VARIANCE 8, MOTION_INTENSITY 6, VISUAL_DENSITY 4).
- interface: Markdown rule set; no code surface today.
- external: 
- parameterise: Convert prose to lint rules (stylelint, ESLint, CI grep) and drop client-specific invariants.
- evidence: Applied in Prettyu, Mysore and HOR; 851-line KB plus 4103-line gemini.md; no linter enforces it and several violations exist in code.

## edubuddy / tokens-dataviz-palette  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Validated dataviz palette (categorical, sequential, diverging) with light/dark variants
- paths: src/app/globals.css, src/components/charts/palette.ts
- summary: Eight categorical series slots, a 7-step sequential ramp (seq-100..700), diverging poles (neg/mid/pos) and chart chrome (grid, axis), each re-stepped for the dark surface. Status hues are reserved and never reused as series colours. palette.ts exposes seriesColor(i) (clamps at slot 8, never cycles), seqColor(t, ordinal), SEQ_STEPS, STATUS_COLORS, SERIES_SLOTS and the ValueFormat/ChartDatum types, deliberately outside any 'use client' file so Server Components can call it.
- interface: seriesColor(index): string; seqColor(t: 0..1, ordinal?): string; SEQ_STEPS; STATUS_COLORS; SERIES_SLOTS=8; type ChartDatum {label,value,color?,meta?}; type ValueFormat = 'number'/'inr'/'inrCompact'/'percent'/'decimal'.
- external: 
- parameterise: Make slot count and hex values config; re-run the validator per brand; widen ValueFormat to a registry so apps add currency/locale formats; keep the palette module free of 'use client'.
- evidence: Header comments state the palette was validated with the dataviz colour checker against #ffffff and #17181b. I recomputed contrast: light series 3/4/5 are 2.82/2.17/2.69:1 on white (the three the docs say need relief), all eight dark slots are >= 3.59:1. Rendered in charts on /fees and /dashboard.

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

## gmblr / self-hosted-font-loading-kn-lazy  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Self-hosted font pipeline with lazy script fonts and system boot paint
- paths: src/main.tsx:3-7, src/App.tsx:35, src/App.tsx:98-100, src/App.tsx:249-251, src/ResearchView.tsx:186-188, index.html:41-57, server.mjs:84-96, public/sw.js:61-71
- summary: Fonts are npm-installed @fontsource packages (no third-party requests; CSP font-src 'self'): Manrope latin 400/500/600/700/800 imported statically, Noto Sans Kannada 400 static and 700 via dynamic import only when Kannada is chosen. First paint uses an inline system-ui style so no web font blocks. font-display swap, font-synthesis none, woff2 first. Service worker caches fonts after first view.
- interface: import '@fontsource/<family>/<subset>-<weight>.css'; dynamic import for script-specific faces
- external: @fontsource/manrope@^5.3.0, @fontsource/noto-sans-kannada@^5.3.0
- parameterise: Parameterise family list and per-script lazy imports; prefer a variable font; keep the inline boot-paint snippet and CSP style-hash generation.
- evidence: Launch-readiness measured the cost: 21-32% more first-visit bytes from five Manrope weights plus the Kannada font fetched in the background (56KB); a variable font would save ~30KB.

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

## vep / elevation-ink-shadows-glow  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Ink-tinted elevation scale, card surface and coloured glows
- paths: apps/web/src/app/globals.css
- summary: Shadows tinted with the ink colour (rgb(26 23 21 / a)) in four steps (xs-lg), a .card utility (20px radius, 1px --line border, shadow-sm plus an inset 0 1px 0 white highlight), .card-lift hover (translateY(-3px) + shadow-lg), per-accent glow shadows via color-mix and a halo ring.
- interface: @utility card / card-lift / glass / halo / glow-brand/teach/proof/office; vars --shadow-xs/sm/md/lg
- external: tailwindcss v4 @utility
- parameterise: Derive the shadow rgb from the ink token (color-mix) instead of the literal 26 23 21; expose radius and shadow step as tokens.
- evidence: Used by about 35 card surfaces; rationale documented in comments; reduced-motion removes the lift.

## web-dashboard / theme-preference-bootstrap  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Theme and preference bootstrap
- paths: dashboard/theme.js, dashboard/preferences.js, dashboard/fonts
- summary: A 21-line script that sets data-theme before paint for light or dark, a 77-line preferences store, and self-hosted Manrope and Geist Mono variable fonts with a NOTICE file.
- interface: data-theme attribute on the root element; preferences helpers in preferences.js
- external: 
- parameterise: Storage key names and token values.
- evidence: Read in full.

## web-dashboard / motion-kit-and-grain  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Motion kit: reveal, view-enter, count-up, shimmer, pulse and reduced-motion policy
- paths: dashboard/styles.css, dashboard/app.js
- summary: revealLists() IntersectionObserver reveal (300ms, 24ms stagger, cap 8), enterView() keyframe, countTo() 480ms ease-out cubic count-up, skeleton shimmer, tile-pulse ring on changed values, an optional fixed SVG film-grain overlay, and a reduced-motion rule that zeroes animation but keeps spinners alive at 1.4s.
- interface: [data-reveal-list], [data-reveal], .view-enter, .tile[data-changed], .skeleton, setHtml(el, tpl) arming reveals; --transition, --ease-out, --transition-slow, --z-grain
- external: 
- parameterise: Move durations and stagger into tokens, make the grain opt-in, unify the three easing curves (140ms standard, 220ms ease-out, cubic-bezier(0.32,0.72,0,1) for panels).
- evidence: Used across every view; reduced-motion branch is explicit and commented.

## web-design / token-preset-luxury-light-alabaster-gold  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Luxury light alabaster and gold token preset (Prettyu)
- paths: websites/prettyumakeovers/assets/css/style.css, websites/prettyumakeovers/wordpress-theme/style.css, websites/prettyumakeovers/index.html
- summary: Alabaster #FAF8F5, sand #F4EFEA, noir #181514, gold #C5A880 / #B29367, silk borders #EAE2D8; Cormorant Garamond plus Plus Jakarta Sans plus DM Mono; radii 4/8/16/full; shadows at 4/6/8 percent noir; 0.3s cubic-bezier(0.16,1,0.3,1) transition.
- interface: CSS variables --bg-*, --surface-*, --accent-gold*, --text-*, --border-silk*, --shadow-sm/md/lg/glow, --font-serif/sans/mono, --radius-*, --transition; Tailwind colors alabaster, sand, noir, gold, gold-hover, border-silk.
- external: Google Fonts, Tailwind CDN or build
- parameterise: Rename gold to accent, expose as a preset with swappable hue; add dark variant.
- evidence: Cleanly variable-driven (lines 9-45 of style.css); mirrored as Tailwind extend in each page head and in the WordPress theme; docs describe a slightly different palette.

## edubuddy / tokens-semantic-light-dark  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Semantic colour, shadow and radius tokens (light + dark)
- paths: src/app/globals.css
- summary: Two-layer token set. Raw CSS custom properties on :root and :root[data-theme='dark'] (canvas + 4 surface steps, 4 ink steps, 2 line steps, brand ramp + focus, four status families each with solid/soft/ink, chart chrome, shadow sm/md/lg) are aliased into Tailwind v4 through `@theme inline`, so utilities such as bg-surface, text-ink-2, border-line, bg-brand-soft, text-critical-ink exist and flip with the theme at runtime without any dark: variants. Radius tokens card 0.75rem and control 0.5rem. Dark values are hand-selected for the dark surface, not inverted.
- interface: CSS vars: --canvas --surface --surface-raised --surface-sunken --surface-inset --ink --ink-2 --ink-3 --ink-inverse --line --line-strong --brand --brand-hover --brand-soft --brand-ink --focus --good/warning/serious/critical (+ -soft, -ink) --grid --axis --shadow-sm/md/lg --radius-card --radius-control. Tailwind: color-* utilities, @custom-variant dark.
- external: tailwindcss ^4.3.3, @tailwindcss/postcss ^4.3.3, postcss.config.mjs
- parameterise: Generate the brand ramp from one seed hue per app; replace light --ink-3 with about #666a70 (>= 4.68:1 on all four light surfaces); add font-size/line-height, spacing, motion and z-index tokens to @theme; expose radius as rounded-card/rounded-control utilities instead of arbitrary values; drop the self-named shadow alias; add data-density.
- evidence: Rendered in light and dark with Playwright (screenshots exp-01, exp-02). Every implemented page uses only these utilities (only raw colours: text-white on Button danger, bg-black/40 drawer scrim). Documented as a rule in CLAUDE.md. No token or contrast test exists; measured light --ink-3 #7c8085 = …

## edubuddy / theme-switcher-no-flash  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Theme resolution script, toggle and data-theme mechanism
- paths: src/app/layout.tsx, src/components/layout/shell.tsx, src/app/globals.css
- summary: A synchronous inline script in <head> reads localStorage 'sahayak-theme' (falls back to prefers-color-scheme, falls back to light on any exception) and stamps data-theme on <html> before first paint; html has suppressHydrationWarning. All CSS keys off [data-theme] only (no class + media-query fight). ThemeToggle flips the attribute, persists to localStorage inside try/catch (private browsing), and swaps Sun/Moon icons. viewport.themeColor is set per colour scheme (#f4f4f2 / #0e0f11) and color-scheme is declared per theme.
- interface: THEME_SCRIPT string constant; <html data-theme>; localStorage key (hard-coded 'sahayak-theme'); <ThemeToggle/>.
- external: lucide-react ^1.31.0
- parameterise: Take the storage key from config; add a tri-state (system/light/dark) with a `storage` event listener; read the initial state from the attribute during render via useSyncExternalStore to remove the icon flash; keep the head-script pattern.
- evidence: Verified with Playwright: emulated dark scheme yields data-theme='dark' with no manual toggle, light yields 'light'. Weaknesses found: toggle starts as 'light' until an effect runs (icon flash for dark users), only two states so a user can never return to follow-OS, no cross-tab storage sync.

## edubuddy / css-base-a11y-utilities  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Base layer: focus ring, reduced motion, tabular numerals, scroll-x, sr-only-focusable
- paths: src/app/globals.css
- summary: @layer base: border-color default to --line, scrollbar-gutter: stable, text-size-adjust, font-synthesis-weight none, optimizeLegibility, antialiasing, a global :focus-visible ring (2px solid var(--focus), 2px offset, 4px radius), tabular-nums on th/td/.tabular only (standalone hero numbers stay proportional), and a prefers-reduced-motion block that forces 0.01ms animation/transition and scroll-behavior auto. Utilities: .scroll-x (overflow-x auto, overscroll-behavior-x contain, 8px thin scrollbar) and .sr-only-focusable.
- interface: .scroll-x, .sr-only-focusable, .tabular, .rule; base rules for :focus-visible and prefers-reduced-motion.
- external: 
- parameterise: Ship as a drop-in `base.css` in Foundry; add a skip-link style; replace the unused .rule/.sr-only-focusable or demonstrate them; add `min-width:0` helper for grid children.
- evidence: Focus ring and reduced-motion are global so every control gets them. .scroll-x is what keeps /fees/reconciliation from scrolling sideways at 390px (verified scrollWidth 375), but the same rule failed on /fees because a grid child lacked min-w-0 (scrollWidth 652). .sr-only-focusable, .rule are defin…

## expenseflow / theme-toggle-persist  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Light/dark toggle with data-theme attribute and localStorage
- paths: dashboard/index.html:167-174, dashboard/index.html:706, dashboard/index.html:1402-1421
- summary: Pill button that sets or removes data-theme on <html>, stores 'dark' or 'light' in localStorage['theme'], swaps its own label (sun/moon glyph), restores at end of script. Default is dark regardless of OS preference.
- interface: toggleTheme(); localStorage key 'theme'; html[data-theme]
- external: 
- parameterise: Storage key; add prefers-color-scheme default, color-scheme property, inline head script against flash, aria-pressed, and a Telegram themeChanged adapter for Mini Apps.
- evidence: Works in the rendered dashboard (screenshots exp-02 and exp-04). No prefers-color-scheme, no color-scheme property, no theme-color meta, possible first-paint flash.

## gmblr / css-custom-property-token-baseline  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: CSS custom-property token baseline
- paths: src/styles.css:1-15, src/research.css:1-7, index.html:42-57, public/about.html:21-29, public/404.html:16-23
- summary: The 8-variable token layer (--blue, --ink, --muted, --line, --paper, --canvas, --side, --control-border) plus the same five colour variables repeated in the inline boot CSS and static pages. Good seed for a Foundry token file; it must be extended with semantic roles it lacks (success, warning, danger, info, surface-2, focus, overlay).
- interface: :root { --blue --ink --muted --line --paper --canvas --side }, .research-shell { --control-border }
- external: 
- parameterise: Rename to semantic roles (--color-primary, --color-text, --color-text-muted, --color-border, --color-surface, --color-bg, --color-border-control); add warning/success/danger/info + their on-colours; generate from one JSON token source into CSS, inline boot CSS and static HTML.
- evidence: Used across 2,345 + 1,354 + 25 lines of CSS (var(--muted) 64x, var(--line) 35x, var(--blue) 32x). No tokens for amber, sage or status colours, so 81 hex literals still bypass it.

## planet-group / brisk-design-tokens  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Brisk design tokens (colour, type, shadow, radius)
- paths: apps/site/src/styles/brisk.css, apps/dashboard/src/app/globals.css
- summary: The :root custom properties that define the whole Brisk Neo-Editorial look: ink/cream/surface neutrals, four saturated accents each with -ink and -tint companions, three hard-offset shadows, radius set and the Bricolage Grotesque + Figtree font stack. Duplicated (and already drifted) between site and dashboard.
- interface: CSS vars: --font-display --font-sans --surface --cream --cream-2 --ink --ink-muted --line --line-soft --blue/-ink/-tint --red/-ink/-tint --yellow/-tint --green/-ink/-tint --shadow-sm/--shadow/--shadow-lg --radius/--radius-md/--radius-pill
- external: Google Fonts (Bricolage Grotesque, Figtree)
- parameterise: Promote to a semantic layer (--bg --fg --muted --border --primary --accent --success --warning --danger --info), add -ink for yellow, a spacing scale, a type scale, motion tokens (--dur-*, --ease-*), z-index scale, breakpoints; ship a dark theme and a per-brand accent override; self-host fonts.
- evidence: Used by every one of 6 portals plus the admin dashboard; no tests; two copies drifted (--muted vs --ink-muted, --cream-2 #f2eee4 vs #f6f4ee, --line missing in dashboard).

## rolo / design-tokens-dart  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Dark-first design tokens (colour, type, spacing, radius, sizes)
- paths: lib/app/theme/app_colors.dart, lib/app/theme/app_typography.dart, lib/app/theme/app_dimensions.dart, lib/app/theme/theme.dart
- summary: Complete, consistently used token set: 4-step navy surface ladder, 1 violet accent + teal/pink secondaries, semantic success/warning/error, 3-step text ramp, 19-style type scale (Space Grotesk headings/stats, Inter UI), 15-step spacing scale, 7 radii, avatar/icon/control sizes. Tokens are Dart constants only; the values are directly portable to a W3C-style JSON token source that can emit Flutter, CSS variables and Tailwind.
- interface: AppColors.* (const Color), AppColors.healthColor(int)/tierColor(int)/tierLabel(int); AppTypography.* (static TextStyle), AppTypography.textTheme; AppDimensions.s2..s80, radius*, avatar*, icon*, buttonHeight, blurSigma
- external: google_fonts ^6.2.1 (runtime font fetch), Flutter Material
- parameterise: Move to one JSON token file and generate Dart/CSS/Tailwind; split domain tokens (health, tier, social) out of the core palette; drop baked text colours from body/label styles; add light-mode values as first-class pairs; bundle Inter and Space Grotesk instead of google_fonts runtime fetch; add tabular-numeral variant for stats; add motion and elevation tokens.
- evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03). No tests (repo has no test/ dir). 8 colour and 14 dimension tokens are never referenced outside the theme files.

## rolo / material3-theme-factory  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Material 3 ThemeData factory with injected accent
- paths: lib/app/theme/app_theme.dart
- summary: AppTheme.dark(accent) / AppTheme.light(accent) build a full ColorScheme plus Card, AppBar, Elevated/Text/Outlined button, InputDecoration, BottomSheet, Dialog, Chip, Divider, Switch, SnackBar and Scrollbar themes from the tokens and one accent colour. Light mode is derived from inline literals and is visibly weaker than dark.
- interface: AppTheme.dark(Color primary), AppTheme.light(Color primary) -> ThemeData; consumed by MaterialApp.router(theme, darkTheme, themeMode) in lib/main.dart
- external: Flutter Material 3
- parameterise: Replace inline light literals with token pairs; add TabBarTheme, NavigationBarTheme, ListTileTheme, TooltipTheme, page transitions, FilledButton; remove the infinite-width minimumSize default on Elevated/OutlinedButton; surface semantic colours (success/warning/info, brand) through a ThemeExtension so widgets stop reading AppColors directly.
- evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03). No tests (repo has no test/ dir).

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

## dd / dd-type-scale-uncut-roboto  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Two-family type scale (uppercase grotesk display + Roboto body) with mobile to desktop ramps
- paths: index.html:84-99 (h1.home-intro-heading, h2, h3, kicker divs), styles.css:6-20,37-39,148, exhibitors.html:33-50
- summary: Display headings: Uncut Sans 700 uppercase. H1 3.25rem/60px, md 6.25rem/100px (+0.03em tracking, word-spacing .4em), lg 9.6875rem/150px (155px/150px measured at 1440). Section H2 XL: 2.1875rem/35px tracking -0.03em then md 5rem/5rem tracking 0. Section H2 L: 1.5625rem/25px then md 3.125rem/3.125rem. Card title: Roboto 700 0.9375rem/1.1875rem then md 1.0625rem/1.3125rem. Body same sizes at 400. Kicker: Uncut Sans 600 uppercase 0.625rem/1 then md 0.75rem. Button: Roboto 700 uppercase 14px/1 then md 16px, tracking 0.02em. Footer link 0.875rem/20.8px tracking -0.16px. Directory page uses Tailwind…
- interface: Tailwind arbitrary classes text-[..] leading-[..] tracking-[..]; inline style font-family on every text node
- external: Uncut Sans Variable (woff2, licence not verified in repo), Roboto
- parameterise: Move sizes to named tokens (display-xl, display-l, title, body, kicker, button, caption) in rem only, set family per token instead of inline style=font-family on about 500 nodes.
- evidence: Measured in headless Chromium: h1 155px/150px weight 700; kicker 12px/12px weight 600 uppercase; button 16px/16px tracking 0.32px; partner tier button 22px/30px weight 700 uppercase. Class tally: md:text-[1.0625rem] x186, text-[0.9375rem] x183, text-[0.625rem] x54.

## dd / dd-dark-directory-theme  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Dark data-UI surface ramp and accent usage (directory page)
- paths: exhibitors.html:12-30,50-65,67-111, exhibitors.html:441-499
- summary: A near-black ramp used as arbitrary Tailwind hex: canvas #121212, footer/scrollbar track #141414, header and controls #171717, table #181818, card #191919, hero gradient #1A1A1A to #121212, chips #262626, hover #1E1E1E/#252525/#2A2A2A, borders #242424/#262626/#2B2B2B/#2E2E2E/#333/#3A3A3A/#444. Text #E0E0E0 body, white headings, gray-400 (#9CA3AF) secondary, gray-500 meta. Rust #A6362C = primary action and active state; gold #F6B401 = emphasis numerals, icons and links; custom 8px scrollbar (thumb #333, hover rust). Semantic badge hues use Tailwind 900/30 background + 300 text + 800/50 border.
- interface: Tailwind tokens ddRed ddRedHover ddGold ddDark ddSurface ddCharcoal ddStone ddBorder (the last five are defined but never used)
- external: Tailwind Play CDN (cdn.tailwindcss.com, unpinned)
- parameterise: Collapse the about 14 greys into 6 surface and 4 border tokens; make this the dark theme of the same token set as the light page rather than a separate palette.
- evidence: Rendered and screenshotted at 1440 and 390 widths. Contrast: #E0E0E0 on #121212 14.19:1, #9CA3AF on #121212 7.38:1, gray-500 on #121212 3.88:1 (fails AA), rust text #A6362C on #121212 2.84:1 (fails AA: used for the 204 Showing counter and the Verified pill).

## edubuddy / design-tokens-light-dark  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: CSS custom-property design tokens with light and dark themes
- paths: src/app/globals.css, src/app/layout.tsx, postcss.config.mjs
- summary: Tokens on :root and :root[data-theme='dark'] (surfaces, ink, lines, brand, status good/warning/serious/critical, series 1-8, 7-step sequential ramp, diverging, shadows, radii) aliased into Tailwind @theme as --color-*; a pre-paint script stamps data-theme from localStorage (sahayak-theme) or prefers-color-scheme; Indic-script-aware system font stack.
- interface: CSS variables, @theme aliases, @custom-variant dark, .scroll-x utility.
- external: tailwindcss 4.3.3, @tailwindcss/postcss
- parameterise: Brand colours, storage key and app name.
- evidence: Used by the whole UI; visual lens owns the detail.

## evntx / white-label-brand-theming  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Tenant white-label accent across portal, email and PDF
- paths: apps/web/src/app/portal/[token]/_components/portal-view.tsx, packages/integrations/src/messaging/templates/layout.ts, packages/pdf/src/styles.ts, apps/web/src/lib/schemas.ts
- summary: Three parallel implementations of per-tenant brand colour: a --portal-brand CSS variable in the portal, accent with tint/shade/contrastText helpers in the email and PDF layers, and a hex regex validator in schemas. Default accent is indigo #4F46E5, which does not match the app identity.
- interface: --portal-brand, documentCss(accent), contrastText(), tint(), brand colour zod regex
- external: 
- parameterise: Unify into one brandTokens(accent) helper emitting CSS variables, email-safe inline colours and a validated input type; replace the indigo default.
- evidence: Used in shipped portal, 7 PDF documents and the email layout; no dedicated tests seen.

## expenseflow / ef-color-tokens-dark-light  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: CSS variable palette with dark default and light override
- paths: dashboard/index.html:11-47, webapp/index.html:11-23
- summary: Dashboard :root variables (bg #0a0a0a, surface #111111, surface2 #1a1a1a, surface3 #222222, border #2a2a2a, border2 #333333, red #c0392b, red-light #e74c3c, red-dim rgba(192,57,43,0.12), red-glow rgba(192,57,43,0.25), text #f0f0f0, text-muted #888888, text-dim #aaaaaa, white #ffffff, radius 10px, sidebar-w 150px, sidebar-collapsed 52px) overridden under html[data-theme='light'] (bg #f4f4f5, surface #ffffff, text #111111, text-muted #777777, text-dim #444444, white #111111). Mini App has a second divergent set (accent #e74c3c, success #2ecc71, error #e74c3c, radius 12px) with light overrides a…
- interface: CSS custom properties --bg --surface --surface2 --surface3 --border --border2 --red --red-light --red-dim --red-glow --text --text-muted --text-dim --white --radius --radius-lg --shadow --sidebar-w --sidebar-collapsed; attribute html[data-theme='light']
- external: 
- parameterise: Rename --red* to --primary*, --white to --text-strong; add semantic success/warning/danger/info with dim and border variants per theme, chart series 1-8, spacing, type, radius, shadow, motion and z-index scales; unify the Mini App onto the same token file; fix contrast failures; make brand hue a parameter.
- evidence: In production use by about 30 users per gemini.md; no tests. Measured defects: dead tokens --shadow and --radius-lg, misnamed --white, badge and status colours hard-coded outside tokens, light-theme contrast failures (badges 1.67-2.54, login title 1.09).

## gmblr / warm-utility-palette-and-contrast-pairs  [experience]  reuse=3 maturity=4 coupling=medium effort=S
- name: Warm sports-utility palette with audited contrast pairs
- paths: DESIGN.md, PRODUCT.md, src/styles.css, src/research.css:1-7, src/demo.ts:12-80, src/notice.css
- summary: A complete light palette: warm canvas #f5f4ef, paper #fff, ink #202820, muted #5c655f, cobalt #1649d8 with hover #103bad and active #0e3399, amber family (#fff2da surface, #80521a text) for uncertainty, pale-blue info (#eaf0ff / #e9eefc), sage context surface #e9eddf, success #297648. Contrast pairs are comment-documented (control border #767f78 is 4.1:1 on white). Reuse the pairings, not the 81 literals.
- interface: Palette table in experience.md Tokens; categorical tile colours in src/demo.ts
- external: 
- parameterise: Collapse the 14 sage greys and 6 amber text colours into 3 neutrals + 1 warning pair; keep ink/muted/canvas/paper/primary as a swappable brand preset.
- evidence: Computed contrast (this survey): ink on canvas 13.8:1, muted on canvas 5.5:1, white on cobalt 7.05:1, amber 80521a on fff2da 6.0:1; 0 axe violations on 44 demo screens (launch-readiness.md).

## harness / chamfer-surface-kit  [experience]  reuse=3 maturity=4 coupling=medium effort=S
- name: Chamfered housing surfaces (clip-path + ring + lift)
- paths: src/styles/base.css
- summary: CSS-only octagonal housings: clip-path cut with an even-odd ::after hairline that follows the cut, size and diagonal variants, per-corner knobs, and a drop-shadow lift wrapper because clip-path forbids box-shadow.
- interface: .chamfer .chamfer-sm .chamfer-lg .chamfer-diag .chamfer-tab .chamfer-none-edge .lift .lift-sm; vars --ch --ch-tl --ch-tr --ch-br --ch-bl --ch-edge --ch-w
- external: 
- parameterise: Brand-distinctive: ship as an optional skin; the element cannot scroll itself and shadows need a wrapper.
- evidence: used on every panel, modal and button; documented rules in DESIGN.md and ui README

## mrko / theme-toggle-hook  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Dark-mode and brand-colour theme hook
- paths: agency-os/src/hooks/useTheme.ts, agency-os/src/styles/globals.css, agency-os/tailwind.config.ts
- summary: useTheme toggles the dark class on html and persists agencyos-theme; CSS variables for glass and surface colours; brand colour override key agencyos-brand-color.
- interface: useTheme().
- external: 
- parameterise: Storage key, system-preference default, inline no-flash script.
- evidence: Works with Tailwind darkMode class; no no-flash script (inferred).

## mrko / brand-tokens-tailwind  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Tailwind brand and glass token set
- paths: agency-os/tailwind.config.ts
- summary: Tailwind theme extension: brand 50-900 scale (cyan #0094F0 at 400, violet #6749F6 at 600, magenta #CE00FC at 800), glass and surface colours, gradient-brand backgrounds, glass blur/radius/shadow tokens, Montserrat stack, four keyframe animations, darkMode class.
- interface: colors.brand.{50..900}; colors.glass.{light,dark,border-light,border-dark}; colors.surface.{light,dark}; backgroundImage.gradient-brand/gradient-brand-hover/gradient-glass-light/gradient-glass-dark; backdropBlur.glass(20px)/glass-heavy(40px); borderRadius.glass(16px)/glass-lg(24px); boxShadow.glass/glass-dark/glass-hover/glass-elevated/brand; fontFamily.sans; animation.fade-in/slide-up/slide-in-r…
- external: 
- parameterise: Replace the non-monotone brand scale with a monotone 50-950 ramp generated from one seed colour and keep the gradient as a separate 3-stop token; bind colours to CSS variables via rgb(var(--brand-500) / <alpha-value>) so runtime brand switching works; delete tokens with zero usage (shadow-glass*, backdrop-blur-glass*, rounded-glass*, bg-surface, bg-glass, animate-* all have 0 tsx uses).
- evidence: Used app-wide: text-brand-400 x304, bg-brand-500/N x192, bg-gradient-brand x18, shadow-brand x12. brand-50/100/200/700/900 are unused. No tests.

## picasso / type-voices-and-scale  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Three-voice type stack and 11px density scale
- paths: src/app/layout.tsx, src/app/globals.css
- summary: UI sans (Schibsted Grotesk), display (Bricolage Grotesque with opsz and wdth), mono (JetBrains Mono) loaded via next/font with -face variables; adds text-2xs (0.6875rem) to the scale; .num switches to tabular mono; rule of one display voice per page and no fourth family.
- interface: --font-sans, --font-display, --font-mono, --text-2xs, .num / [data-numeric]
- external: next/font/google
- parameterise: Swap font families; add a Devanagari-capable UI face if Hindi UI is needed; consider a density control since 11px is the dominant body size (x1087).
- evidence: Documented in ARCHITECTURE.md; rendered in all screenshots; no font tests.

## rolo / icon-conventions-phosphor  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Icon system conventions (Phosphor Bold)
- paths: pubspec.yaml, lib/app/theme/app_dimensions.dart
- summary: One icon family everywhere (phosphor_flutter, Bold weight: 147 uses; 1 Fill) on a 16/20/24/32 size ladder; semantic icon choices (sparkle = AI, arrowsClockwise = sync, usersThree = contacts, crown = tier 1, heartbeat = health).
- interface: PhosphorIconsBold.*; AppDimensions.iconSm/iconMd/iconLg/iconXl
- external: phosphor_flutter ^2.1.0
- parameterise: Publish an icon map (semantic name to glyph) and weight rules (Bold for nav, Regular for inline, Fill for active); web equivalent via @phosphor-icons.
- evidence: Consistent across all screens. No tests (repo has no test/ dir).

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

## vep / display-typography-kit  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Display face + body stack + eyebrow/gradient-text utilities
- paths: apps/web/src/app/layout.tsx, apps/web/src/app/globals.css
- summary: Space Grotesk (500/600/700, latin, display swap, CSS variable --font-display) for headings and numerals; body is the system UI stack with Noto Sans Kannada named as a fallback; utilities eyebrow (11px/600/0.09em uppercase muted) and text-gradient (ink to brand to maroon, reserved for one phrase per page); tabular-nums on figures; font-mono for IDs.
- interface: next/font/google Space_Grotesk({variable:'--font-display'}); @theme --font-display; .font-display; @utility eyebrow / text-gradient
- external: next/font/google, tailwindcss
- parameterise: Make the display family a parameter; self-host or add a real Kannada/Indic webfont (none is loaded); fix the --font-display name collision between next/font and @theme.
- evidence: Computed styles verified in Chromium: h1 57.6px/59.3px weight 700 tracking -2.3px; h2 24px/32px weight 600; Space Grotesk loaded.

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

## mrko / theme-switcher-hook  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Theme switcher hook (light/dark/system)
- paths: agency-os/src/hooks/useTheme.ts
- summary: useTheme() returns { theme: 'light'/'dark', setTheme, toggleTheme }; on mount reads localStorage agencyos-theme (light/dark/system/null), resolves system/null through prefers-color-scheme with a change listener, and toggles the dark class on document.documentElement. setTheme persists only light or dark. Consumed by the Header sun/moon button, the Settings Appearance tiles and the client portal header.
- interface: const { theme, setTheme(t: 'light'/'dark'), toggleTheme() } = useTheme(); storage key agencyos-theme; 'system' is stored only by the Settings page, not by the hook
- external: 
- parameterise: Add a blocking inline script in <head> that applies the class before paint (current code flashes: initial state is dark, applied after hydration); expose a real 'system' option and detach the media-query listener once the user picks a theme (it stays attached after a manual toggle); mount once in the root layout so login, public and viewer route groups are themed; make the storage key a config va…
- evidence: Works in dashboard; login and public pages never receive .dark; FOUC; listener not removed after manual toggle. No tests.

## rolo / theme-mode-accent-switcher  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Theme mode and accent colour switcher
- paths: lib/core/providers/providers.dart, lib/features/settings/presentation/settings_screen.dart, lib/main.dart
- summary: Riverpod StateProviders for ThemeMode (default dark) and a 6-colour accent palette feed MaterialApp; Settings exposes a dark switch and six 32 px colour dots with an active ring. Not persisted and has no system-theme option; dot order maps to non-sequential indices.
- interface: themeModeProvider (StateProvider<ThemeMode>), accentColorIndexProvider (int), accentColorProvider (Provider<Color>); UI: _ColorDot, _ToggleRow
- external: flutter_riverpod ^2.6.1
- parameterise: Persist to storage; add ThemeMode.system as a 3-way control; define the accent palette as data (list of named colours) shared by provider and picker; extract the picker as a reusable settings tile; verify every accent keeps 4.5:1 for text.
- evidence: Works on device per findings.md ('Theming [Fixed]'). No tests (repo has no test/ dir). Resets on every cold start.

## dd / fluid-root-font-scaling  [experience]  reuse=3 maturity=3 coupling=low effort=S
- name: Fluid root font-size via --fluid-font-size (rem scales with viewport)
- paths: styles.css:148 (html{font-size:var(--fluid-font-size)} and 4 media blocks)
- summary: html font-size = var(--fluid-font-size): 16px below 768px; clamp(13.714px, .34vw + 11.1px, 16px) from 768 to 1440; 16px at 1440-1680; clamp(16px, .317vw + 10.67px, 18.286px) at 1680-2400; 18.286px from 2400. Every rem value in the UI scales with it; px values do not.
- interface: CSS custom property --fluid-font-size
- external: 
- parameterise: Pick one unit (rem) for all sizes so the fluid root is coherent; expose min/max/viewport anchors as tokens.
- evidence: Present in the compiled stylesheet; computed html font-size verified 16px at 1440. Mixed rem and px arbitrary values mean only part of the layout scales.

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

## vep / product-accent-roles  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Four-accent product colour identity (brand/teach/proof/office)
- paths: apps/web/src/components/ui.tsx, apps/web/src/app/globals.css, apps/web/src/app/page.tsx
- summary: Accent = 'brand'/'teach'/'proof'/'office' drives text colour, soft chip, white-safe gradient fill and a same-hue glow shadow for each product (Pilot red, Maestro teal, Compass amber-brown, Registrar navy). Dynamic top bars use style var(--${accent}). Rule: every fill must carry white text at 4.5:1 (amber-600 and teal-600 deliberately excluded).
- interface: type Accent; ACCENT_TEXT, ACCENT_CHIP maps; LinkButton accent prop; utilities glow-brand/glow-teach/glow-proof/glow-office
- external: tailwindcss
- parameterise: Rename to semantic slots (primary/secondary/tertiary/neutral) and generate the maps from a token list so a new app can register N accents; keep the white-text 4.5:1 check.
- evidence: Contrast ratios documented in comments and re-verified by me (teach 5.47, proof 5.50, office 11.55).

## vep / page-atmosphere-glass  [experience]  reuse=3 maturity=3 coupling=low effort=S
- name: Ambient page background, glass layer and selection style
- paths: apps/web/src/app/globals.css
- summary: Body background = three fixed radial colour washes (brand 13%, teach 10%, maroon 10% via color-mix) over a 52px graph-paper grid (ink 3%); @utility glass = canvas 72% + blur(16px) saturate(1.6); ::selection tinted brand 22%; headings tighter tracking (-0.024em, h1 -0.04em).
- interface: body background-image stack; @utility glass; ::selection; h1,h2,h3 letter-spacing
- external: 
- parameterise: Make wash colours and grid size tokens; provide a plain-background opt-out for data-dense apps.
- evidence: Visible in all screenshots; fixed attachment avoids scroll cost issues but is not performance-tested.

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

## dd / font-face-variable-fallback-kit  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: Self-hosted variable font + metric-matched fallback + immutable caching
- paths: styles.css:6-20,146-147, assets/fonts/UncutSans_Variable.woff2, assets/fonts/Roboto_Fallback.woff2, vercel.json:20-28, base.css (dead copy)
- summary: Uncut Sans Variable declared font-weight 100 900 font-display swap from a 78KB woff2; Roboto Latin subset from a 37KB woff2; Roboto Fallback / uncutSans Fallback faces built on local(Arial) with ascent-override, descent-override, line-gap-override 0% and size-adjust 99.78% / 101.97% to avoid layout shift; /assets/fonts/* served Cache-Control public, max-age=31536000, immutable.
- interface: @font-face, CSS var --font-uncut, class .uncut-sans
- external: Uncut Sans (verify licence), Roboto (Apache-2.0)
- parameterise: Generate @font-face + fallback metrics from a font manifest, add rel=preload for the display face, drop the duplicate declarations.
- evidence: CDP platform-font probe: h1 renders in 'Uncut Sans Variable' (UncutSans-Variable). Defects: of 46 Roboto @font-face rules (51 @font-face rules in total), 40 (every Cyrillic, Greek, Vietnamese and Latin-ext range) point at the Uncut Sans file and only 6 at Roboto_Fallback.woff2; a second 'Uncut Sans…

## mrko / glass-css-system  [experience]  reuse=4 maturity=2 coupling=low effort=M
- name: Glass component CSS and theme variables
- paths: agency-os/src/styles/globals.css
- summary: Global stylesheet: light/dark CSS variables (--glass-bg, --glass-border, --glass-shadow, --surface-bg, --text-primary, --text-secondary, --gradient-start/mid/end, --bg), component classes (.glass-card, .glass-sidebar, .btn-brand, .glass-input, .stage-badge, .mesh-bg, .text-gradient, .scrollbar-thin, .table-scroll-container), custom scrollbar, print rules, and light-mode !important remaps of bg-white/N and border-white/N.
- interface: Classes: glass-card, glass-card-interactive, glass-sidebar, stat-card-glow(+blue/violet/emerald/amber), btn-brand, glass-input, stage-badge, mesh-bg, text-gradient, scrollbar-thin, table-scroll-container, focus-ring. Variables: --glass-bg, --glass-border, --glass-shadow, --surface-bg, --bg, --text-primary, --text-secondary, --gradient-start, --gradient-mid, --gradient-end.
- external: Google Fonts Montserrat (CSS @import)
- parameterise: Split into tokens.css (variables only) and components.css; replace the :root:not(.dark) remap block with semantic tokens; move the font to next/font (the @import is placed after the @tailwind rules, so it is ignored by browsers); add :focus-visible and prefers-reduced-motion rules; drop dead classes (glass-card-interactive, stat-card-glow, focus-ring all have 0 uses).
- evidence: Every page depends on it. Known defects: misplaced @import, opacity-remap hack, dead classes. No tests.

## rolo / design-rules-brief  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: Written design rules brief
- paths: gemini.md
- summary: The 'Color System', 'Glassmorphism Rules' and 'Consistency Rules' sections of gemini.md: palette table, glass recipe (blur 12, 85-90% fill, 8-10% border), single nav/card/type-scale/spacing/radius rules and when glow/gradients/primary may be used. Useful as the human-readable seed of a design-system doc, but several rules are unmet in code.
- interface: Markdown sections: Color System, Glassmorphism Rules, Consistency Rules
- external: 
- parameterise: Convert into a DESIGN.md template with token tables generated from the JSON token source and lint rules that enforce each rule.
- evidence: Authoritative in project memory; drifted from code (see Inconsistencies 4). No tests (repo has no test/ dir).

## dd / dd-brand-colour-tokens  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: Brand colour token set (rust / charcoal / gold / grey + category kickers)
- paths: styles.css:22-27, exhibitors.html:12-30, index.html (arbitrary Tailwind hex classes), assets/images/sticky-logo.svg
- summary: Five named CSS custom properties (--color-rust #A6362C, --color-charcoal #1E1E1E, --color-neutral-dark #2C2C2C, --color-gold #F6B401, --color-subtle-gray #9F9E9E) plus a Tailwind Play CDN colour extension (ddRed, ddRedHover #8c2c23, ddGold, ddDark, ddSurface, ddCharcoal, ddStone, ddBorder). The five CSS props are declared but never referenced by var(); the real UI uses about 20 hard-coded hex values (#3A3A3B, #E76181 kicker pink, #027980 teal, #E90F13 YouTube red, #FFFEFA warm white, #666E7A). Foundry value is the role structure: one brand primary, one ink, one muted, one accent, per-category…
- interface: CSS custom properties --color-*; Tailwind theme.extend.colors on the directory page
- external: Tailwind CSS
- parameterise: Replace brand hexes with a semantic token map (background, surface, text, muted, border, primary, accent, success, warning, danger, info) and generate both CSS vars and Tailwind theme from one source; fix muted and kicker colours to pass AA.
- evidence: Counted from index.html class tallies: text-[#1E1E1E] x219, text-[#E76181] x32, text-[#3A3A3B] x24, text-[#9F9E9E] x21, text-[#A6362C] x18. Contrast measured: #9F9E9E on white 2.67:1 (fails AA), #E76181 on white 3.27:1 (fails AA for 10-12px kickers), #F6B401 on white 1.83:1 (only usable on dark or …

## dd / motion-easing-tokens  [experience]  reuse=3 maturity=2 coupling=low effort=S
- name: Motion tokens: expo-out easing, durations, marquee speeds
- paths: styles.css:42-70,83-114, app.js:175, exhibitors.html:58-65
- summary: Signature easing cubic-bezier(0.16, 1, 0.3, 1) (expo-out) for nav 280ms, drawer 380ms, carousel step 450ms and directory card lift 200ms; Material standard cubic-bezier(0.4, 0, 0.2, 1) for crossfades (hero 800ms in dead CSS, Tailwind duration-1000 in markup); duration scale 200/300/500/1000ms; marquee 25s and 35s linear infinite; hero auto-advance 6000ms; image hover scale 1.05 over 500ms. Reduced-motion only handled for the spinner.
- interface: CSS custom properties recommended: --ease-out-expo, --dur-fast/base/slow
- external: 
- parameterise: Define --ease-* and --dur-* tokens, apply once via classes (never inline), and add a global prefers-reduced-motion block that disables marquee, auto-advance and pulse.
- evidence: Inline style attributes override the stylesheet: measured #dd-sticky-nav transition is 'opacity 0.25s ease-in-out' (the 280ms expo rule in styles.css:84 is dead) and #dd-menu-drawer is 'transform .4s ease-in-out, opacity .4s ease-in-out, visibility .4s steps(1)'.

## isw / brand-motifs-and-textures  [experience]  reuse=2 maturity=3 coupling=high effort=S
- name: Brand motifs (tricolor rule, dot grids, hatch, halftone, rings, logo fallback)
- paths: packages/ui/src/styles.css, apps/web/app/globals.css, apps/club/app/globals.css, apps/site/app/globals.css, apps/site/public/img/ht, apps/club/src/components/home/art.tsx, packages/ui/src/components/logo.tsx
- summary: The decorative layer that makes the product recognisable: tricolor gradient rule, dot-grid and hatch patterns, halftone section textures chosen by attribute selector on navy/accent/orange sections, Rings/Emblem/TricolorSeam SVGs, and a Logo that falls back to an inline SVG if the CDN image fails.
- interface: CSS classes .tricolor-rule, .dot-grid, .dot-grid-light, .pattern-dots, .pattern-hatch; <Logo/>; Rings, Emblem, TricolorSeam.
- external: ImageKit CDN URL for the logo (hardcoded)
- parameterise: Brand-specific. Keep the mechanism (a tri-segment rule, one pattern per surface tone) and regenerate the artwork and logo URL per project.
- evidence: Used on every surface; halftone selectors section[class*='bg-navy']::before are fragile string matches.

## mrko / status-colour-maps  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: Semantic status/stage colour maps
- paths: agency-os/src/types/index.ts
- summary: Single-file constants mapping domain statuses to hex colours (CLIENT_STAGES, DELIVERABLE_STATUS_COLORS, INVOICE_STATUSES, PLATFORM_COLORS, ACTIVITY_TYPES) consumed by Badge, bars, calendar chips and charts. Uses Apple-system hues (#34c759, #ff9f0a, #ff3b30, #aeaeb2) that differ from the Tailwind hues used elsewhere.
- interface: CLIENT_STAGES[{id,label,color}], DELIVERABLE_STATUS_COLORS{pending,in_progress,review,approved,delivered,overdue}, INVOICE_STATUSES, PLATFORM_COLORS{instagram,facebook,linkedin,youtube,twitter}, ACTIVITY_TYPES
- external: 
- parameterise: Turn into a semantic token layer (status.success/warning/danger/info/neutral + categorical series) that Badge, charts and calendar all import; the calendar page re-declares its own deliverable colours (in_progress #3b82f6 vs #ff9f0a here) and PLATFORM_COLORS is duplicated.
- evidence: Widely consumed; duplicated in calendar/page.tsx; contrast of several hues on white is 2.0-2.3:1.

## rolo / score-band-scale  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: Score band scale (health/tier/stage)
- paths: lib/app/theme/app_colors.dart, lib/features/contacts/domain/health_score_calculator.dart
- summary: Five-band green-to-red score scale (80/60/40/20 cut-points), four-step tier medals (gold, silver, bronze, grey) with T1-T4 labels, and text labels (Thriving, Healthy, Needs Attention, At Risk, Cold) that are defined but never displayed. Doubles as the donut series palette.
- interface: AppColors.healthColor(int), tierColor(int), tierLabel(int); HealthScoreCalculator.getHealthLabel(int)
- external: 
- parameterise: Generic ScoreScale(bands[{min,color,label}]) token; colour-blind-safe variant with icons/patterns; contrast-checked on both themes.
- evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03). No tests (repo has no test/ dir).

## expenseflow / brand-assets-red-network-pattern  [experience]  reuse=2 maturity=2 coupling=high effort=S
- name: ExpenseFlow logo and red-on-charcoal network login pattern
- paths: dashboard/Logo.png, dashboard/login_pattern.png
- summary: 1000x1000 transparent PNG logo (grey rolled receipt, red panel with three dots and check mark, red gradient #eb0000 to #b32e2e); 1024x1024 JPEG (named .png, 618KB) of thin red geometric network lines on charcoal used as a login backdrop at 60% opacity.
- interface: Static files referenced by relative URL
- external: 
- parameterise: Brand-specific; keep only as an example login backdrop; re-encode as compressed WebP or SVG with correct extension; do not ship as the Foundry default.
- evidence: Used on the login card (64px) and sidebar (30px). 75KB logo for a 30px slot; pattern wrongly named and uncompressed; no wordmark lockup or favicon.

## dd / shadcn-hsl-theme-vars-unused  [experience]  reuse=3 maturity=1 coupling=low effort=S
- name: shadcn-style HSL variable theme with .dark variant (present, not wired)
- paths: styles.css:148 (:root and .dark blocks)
- summary: Default shadcn slate tokens as HSL triplets: --background 0 0% 100%, --foreground 222.2 84% 4.9%, --primary 222.2 47.4% 11.2%, --secondary/--muted/--accent 210 40% 96.1%, --muted-foreground 215.4 16.3% 46.9%, --destructive 0 84.2% 60.2%, --border/--input 214.3 31.8% 91.4%, --ring 222.2 84% 4.9%, --radius .5rem; .dark overrides background/foreground to 222.2 84% 4.9% / 210 40% 98%. body{background:hsl(var(--background));color:hsl(var(--foreground))} is emitted but overridden by body.bg-white.text-[#1E1E1E]. Nothing toggles .dark.
- interface: CSS vars --background --foreground --card --popover --primary --secondary --muted --accent --destructive --border --input --ring --radius
- external: Tailwind CSS, shadcn/ui token convention
- parameterise: Reuse only as the structural convention (HSL triplets consumed as hsl(var(--x))); wire a data-theme or class switch plus prefers-color-scheme.
- evidence: Leftover from the scraped Next.js/shadcn build. No script or markup adds class dark; no prefers-color-scheme query exists.

## rolo / brand-channel-palette  [experience]  reuse=3 maturity=1 coupling=medium effort=S
- name: Social/channel brand palette
- paths: lib/app/theme/app_colors.dart, lib/features/communication/domain/communication_service.dart, lib/features/contacts/presentation/contacts_screen.dart, lib/features/contacts/presentation/contact_detail_screen.dart
- summary: Brand colours for LinkedIn, X, Instagram, WhatsApp, Facebook, Telegram, SMS, phone, email, defined three times with conflicting values (LinkedIn #0A66C2 vs #0077B5; Instagram #E4405F vs #E1306C) and X rendered in Colors.black.
- interface: AppColors.linkedin/twitter/instagram/whatsapp/facebook/email; CommunicationService.allChannels[].color
- external: phosphor_flutter (brand glyphs)
- parameterise: One BrandPalette keyed by provider id with light/dark foreground variants (X must invert); include icon and display name; used by badges, dots and pickers.
- evidence: No tests (repo has no test/ dir). Duplicated and inconsistent.

## rolo / motion-presets  [experience]  reuse=3 maturity=1 coupling=low effort=S
- name: Motion presets (entrance, stagger, shimmer)
- paths: lib/features/onboarding/presentation/onboarding_screen.dart, lib/features/onboarding/presentation/splash_screen.dart, lib/features/contacts/presentation/contact_detail_screen.dart, lib/features/lists/presentation/list_detail_screen.dart, lib/features/search/presentation/search_screen.dart, lib/features/analytics/presentation/analytics_screen.dart, lib/core/widgets/app_bottom_nav.dart
- summary: Implicit motion language scattered inline: fade + slide (Y 0.2/0.5, X 0.02-0.1), scale 400-800 ms easeOutBack, 200 ms stagger step, 200 ms nav dot and opacity, looping shimmer. Never centralised and never gated by reduced-motion.
- interface: (none; inline .animate().fade().slideY(...) chains)
- external: flutter_animate ^4.5.2
- parameterise: Define duration tokens (fast 150-200, base 300, slow 600-800), easing tokens, and extension methods (fadeInUp, staggered(index)); honour MediaQuery.disableAnimations.
- evidence: Used in 6 files. No tests (repo has no test/ dir).

## edubuddy / tokens-message-tier-classes  [experience]  reuse=2 maturity=1 coupling=medium effort=S
- name: Message priority tier classes (emergency/transactional/actionable/informational)
- paths: src/app/globals.css
- summary: Four classes that set --tier-color and --tier-soft from existing tokens (critical, series-1/brand-soft, warning, ink-3/surface-sunken) so a message's priority has one reserved visual treatment across composer, dashboard and parent settings.
- interface: .tier-emergency / .tier-transactional / .tier-actionable / .tier-informational setting --tier-color/--tier-soft.
- external: 
- parameterise: Generalise to a severity/priority tier utility (critical/high/normal/low) usable for tickets, alerts and notifications.
- evidence: Declared in @layer components but referenced nowhere in src (the Attention Ledger screens are unbuilt). Concept is documented in PRD 10.2 and MESSAGE_TIERS in src/db/schema/comms.ts.

## mrko / brand-logo-kit  [experience]  reuse=1 maturity=2 coupling=high effort=S
- name: Logo and icon kit
- paths: agency-os/public/logo-mark.svg, agency-os/public/logo-full.svg, agency-os/public/logo-white.svg, agency-os/public/logo-all-white.svg, agency-os/public/logo-symbol.png, agency-os/public/Merako SVG.svg, agency-os/public/Merako SVG- W.svg, agency-os/public/Merako SVG -FW.svg, agency-os/public/icons/icon-192.png, agency-os/public/icons/icon-512.png
- summary: Brand artwork: gradient mark (#0094F0 to #CE00FC), full lockup (text #454545 / #0292F0), white and all-white variants, PNG symbol 330x273, and PWA icons that are flat #6366f1 squares (placeholders).
- interface: 
- external: 
- parameterise: Brand-specific artwork: replace wholesale. Keep the role naming (mark, full, white, all-white, symbol) and a LogoSwap component that picks light/dark variant (Sidebar always uses logo-white.svg so the wordmark disappears in light mode).
- evidence: Used in Sidebar, login pages, manifest. PWA icons are not real brand icons.
