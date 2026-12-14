# Design tokens, themes and design doctrine: cross-repo synthesis

Cluster: `design-tokens-themes` (category `design-tokens-theme`). Source survey: 111 modules in 21 repos. Output: 26 canonical candidates, 5 deferred, 13 gaps.

## Narrative

The portfolio holds 111 surveyed modules in 21 repos and at least fourteen distinct design languages (Datum, Akhara, Night Grid with Blueprint Paper, Turf and Paper, warm OKLCH, calm blue, violet night, warm stone, brisk neo-brutalist, dark ops, utility warm, brand-not-beige, glass night, and seven web-design marketing families). Almost every app re-solved the same six problems by hand: a semantic token file, a flash-free theme switch, an accessible base layer, a type and font pipeline, a motion reset and a contrast check. The strongest single source is evntx Datum, a complete semantic token file with a redeclared shadcn alias block, a forceable light/dark subtree, a CI-enforced WCAG pair table and a living specimen page. harness is strongest on colour science (OKLCH maths, a contrast-by-construction palette solver with 85 golden files, a Utopia fluid scale, a DTCG exporter), tcktng on the theme runtime (SSR cookie and a 1.2 KB pre-paint script tested in a vm sandbox), and stridez on provider semantics and the font pipeline. The cluster resolves into 26 candidates: the token contract and its build and gate (tokens-core, tokens-build, color-science, contrast-gate), the theme runtime and switcher, a base layer plus type, font, motion, surface and dataviz kits, a doctrine pack with a lint, a specimen route, four preset families, and Flutter and brand-asset extras. The written doctrine (web-design's Anti-AI-Aesthetic, evntx's anti-slop table and checklist) is mostly prose and only harness encodes it as executable rules (tells ST01 to ST17 and a banned colour-pair check), so design-doctrine publishes a rule registry that design-lint enforces and records the contradictions (Fraunces banned yet used by stridez, cream plus terracotta banned by harness yet shipped as Mysore khadi). The biggest gaps are one token source feeding web, email, PDF and Flutter, a token usage lint (clinicos shipped 0 semantic uses against 7537 raw classes), a real dataviz palette validator, and dark modes that are selected rather than inverted.

## Candidates

| id | layer | primary source | priority | effort | why this source |
|---|---|---|---|---|---|
| tokens-core | design | evntx: apps/web/src/app/globals.css | P0 | L | evntx Datum is the only token file that is complete (surfaces, ink, lines, signal, four states with mark and wash steps, 8 viz slots, density, shadcn alias) and is CI-enforced by a pure-text WCAG test of about 40 pairs per theme |
| tokens-build | tooling | harness: shared/brandExport.ts | P1 | M | harness/brandExport.ts is the only DTCG implementation in the portfolio, has alias resolution with a depth guard and slug-collision protection, and is covered by tests |
| color-science | foundation | harness: shared/color.ts | P0 | M | harness has the broadest and best-tested implementation (OKLCH gamut mapping, CVD simulation, matrices, floor-based ratio labels, 85 golden files downstream) |
| palette-solver | design | harness: server/site/tokens.ts | P1 | M | harness/site/tokens.ts is the only solver that guarantees all pairs of a whole role set rather than one accent against one background, and it is driven by a table (`PAIR_RULES`) that can be tested and extended |
| tenant-accent | platform | cohost: lib/public-site/color.ts | P1 | M | cohost has the most precise solver (bisection to an exact threshold), zero imports and a wiring test; isw has the cleanest output shape (named role set plus a style object) and the default-drift fix |
| contrast-gate | tooling | evntx: apps/web/test/tokens.test.ts | P0 | M | evntx's PAIRS table is the cleanest contract (data, with a purpose string), and it already checks the two regressions that bit repeatedly (orange in viz, focus ring layer order) |
| theme-runtime | platform | tcktng: src/lib/theme.ts | P0 | M | tcktng is the only implementation where the server knows the preference (cookie), so a stored choice has no flash and the theme-color meta is correct in the first byte, and it is the only one whose boot script has a real test (61 ... |
| theme-switcher | ui | stridez: src/components/providers/theme-provider.tsx | P0 | M | stridez has the correct provider semantics (adopt, never decide on first frame; system removes key; cross-tab); tcktng has the best accessible control |
| display-preferences | platform | web-dashboard: dashboard/preferences.js | P1 | M | web-dashboard's store is the only one that heals corrupt values and takes an injectable storage provider; evntx's density system is the most complete and tested; nitksaa shows how the same variables serve a public large mode |
| base-css | design | nitksaa: src/app/globals.css | P0 | M | Seven repos hand-built this same file; none is complete |
| type-system | design | harness: server/site/type.ts | P1 | M | harness's generator is the only tested one and encodes the failure modes (floor, no shrinking, zoom risk); evntx has the most disciplined semantic voices (identifier mono only for IDs, figures tabular) |
| font-pipeline | design | stridez: src/fonts/index.ts | P1 | M | stridez is the only repo that measured and fixed the cost (254 KB to 104.5 KB on a price page) and added a build check; its subset-plus-check pipeline is the template |
| motion-tokens | design | vep: apps/web/src/app/globals.css | P1 | M | vep's token file is the only one where the reduced-motion contract is part of the token set; getfit adds the React provider; isw proves the keyframe library works as a preset; dd/web-dashboard supply the proven keyframes |
| surface-elevation | design | nitksaa: src/app/globals.css | P2 | M | nitksaa defines shape and elevation as tokens beside colour; vep has the most careful tinted elevation and atmosphere; picasso is the only repo that centralised overlay styles with a test |
| dataviz-palette | design | edubuddy: src/components/charts/palette.ts | P1 | M | edubuddy's palette module is correct at the framework boundary (RSC-safe, clamp not cycle, format tokens instead of functions across the RSC line) and evntx's values and rules are the better-validated set |
| class-merge-cn | foundation | getfit: src/lib/cn.ts | P0 | S | getfit documents the incident and the exact failure; evntx's `extend` approach is safer than `override` because it keeps Tailwind's defaults |
| tone-variants | ui | picasso: src/components/ui/tones.ts | P1 | M | picasso has the cleanest tone invariant and a cva layer; evntx supplies the non-colour cue rule; vep supplies the product-accent idea |
| design-doctrine | process | web-design: KNOWLEDGE_BASE.md | P0 | M | evntx DESIGN.md is the most usable (tables and a checklist) and web-design KNOWLEDGE_BASE is the broadest doctrine; harness is the only repo that made the rules executable with ids and weights |
| design-lint | tooling | tcktng: scripts/lib/theme-css.ts | P1 | M | tcktng's scanner already enumerates colour literals with an allowlist and a test; harness proves the id-weight-forbidden-list architecture at scale |
| design-specimen | ui | evntx: apps/web/src/app/design/page.tsx | P1 | M | evntx has the route security (env gate, noindex) and side-by-side theming; stridez has the data-driven structure that keeps the page in step with tokens and was used as a test target |
| theme-presets-app | design | evntx: apps/web/src/app/globals.css | P1 | L | These are the languages that are complete enough to become themes: each has dark and light values, status pairs and documented ratios |
| theme-presets-expressive | design | tcktng: src/app/globals.css | P2 | M | These languages are distinctive and in use, but each is less complete or less audited than the app set: tcktng and vep are the best structured; isw and cohost are Tailwind v3; planet-group drifted; mrko's light mode needs !importa... |
| theme-presets-marketing | design | web-design: websites/prettyumakeovers/assets/css/style.css | P2 | M | web-design is the only source of marketing-site languages and has one family per client with no shared token file; this candidate creates that shared source |
| design-language-personalities | design | harness: server/site/personalities/index.ts | P2 | M | harness is the only repo with design languages as validated data (registry, fit scores, forbidden tells, test that hero variants equal the section definition) |
| flutter-theme | design | rolo: lib/app/theme/app_colors.dart | P2 | M | rolo is the only Flutter app in the portfolio, so it is the only source; its structure (consts plus a theme factory) is sound but its light mode is weak and its written design rules are not met in code |
| brand-assets-kit | tooling | harness: scripts/genicons.cjs | P2 | M | harness has generator scripts rather than static files; picasso adds seed extraction |

Dependency order for building: color-science, tokens-core, class-merge-cn, base-css, design-doctrine, then tokens-build, contrast-gate, theme-runtime, then theme-switcher, display-preferences, type-system, font-pipeline, motion-tokens, surface-elevation, dataviz-palette, palette-solver, tenant-accent, tone-variants, design-lint, design-specimen, then the presets, personalities, Flutter and brand kit.

## Distinct design languages and their exact token values

Each can become a theme of the single tokens-core contract (see `theme-presets-app`, `theme-presets-expressive`, `theme-presets-marketing`).

- **Datum (evntx)**: Swiss precision futurism. Light: canvas #f7f7f4, surface-1 #fff, ink-1 #0e0e0d, ink-2 #45443f, ink-3 #64635c, line-1 #e4e3dd, signal #ff4f00 with ink text on it (white is 3.3:1), positive #1f7a3a, caution #8a5a00, critical #c4182f, info #2b54c8. Dark: canvas #111110, ink #edede8, signal #ff5a1f. viz-1..8 #2f5bd9 #b27d00 #d54c8c #7d8a00 #9b3d8a #2f8a2f #6a4bd0 #12a086. Radius 2px (4px overlays), no in-flow shadows, density 40/32/28, Archivo plus Plex Mono.
- **Akhara (getfit)**: Paper #f7f8fa / #0b1220, surface #fff / #111a2e, accent #2463eb / #2f6bea, ok #067647, warn #b54708, risk #b42318, info #5925dc, radii 6/10/12/pill, Inter plus Anek Devanagari, `[data-board]` landing scope.
- **Night Grid and Blueprint Paper (harness)**: Dark bg #070b16 with action #ff8a3d; light bg #efe9dd with action #e2621b; `data-theme` plus `data-motion`; chamfered clip-path surfaces; Silkscreen pixel face.
- **Turf and Paper (stridez)**: Paper #faf7f0, turf #0b3d2e, gold #c8a24b (Grade 1 only), dark pine #071c16; Fraunces plus Inter plus Noto Devanagari; going and grade ramps in OKLCH monotonic lightness.
- **Warm OKLCH (picasso)**: Warm paper and darkroom, flare saffron #C05200 / #FC9C39, teal signal for data and links only, tones as wash plus hairline plus dot, rounded-lg = 12px, default dark.
- **Calm blue (nitksaa, edubuddy, content-machine)**: nitksaa oklch neutrals hue 250 with brand hue 258 (#29528D); edubuddy canvas #f4f4f2 / #0e0f11 with brand #1c5cab / #4d95ea; content-machine accent #0A66E3 with 3px opaque focus ring.
- **Dark ops (web-dashboard, dd directory, web-design Linear ops)**: web-dashboard ramp #0b0b10 to #2a2a36 with four status pairs; Linear-style #010102 with #5e6ad2; dd directory #121212 canvas with about 14 greys (contrast failures documented).
- **Utility warm (gmblr)**: Canvas #f5f4ef, ink #202820, cobalt #1649d8, amber for uncertainty; light only by design (glare).
- **Violet night (tcktng)**: Brand #7c3aed, accent #f68712 (never a button), violet-tinted neutral 950 #070711; dark-first.
- **Warm stone (vep)**: Canvas #f9f8f7, brand #ab1f24, product accents teach/proof/office, 52px graph-paper grid, light only, no pink or purple.
- **Brisk neo-editorial (planet-group)**: 2px ink outlines, hard offset shadows, four accents; site and dashboard copies drifted.
- **Brand not beige (isw)**: Navy #101820, orange #F47B20, green #176B3A, paper #F8F7F2, tricolor rule; Tailwind v3 preset.
- **Glass night (mrko), Ember (cohost), Rust and gold (dd)**: Cyan to violet to magenta gradient on dark; orange-red #E8441A ramp 50 to 900 (use 600 for CTAs); rust #A6362C, gold #F6B401, charcoal #1E1E1E.
- **web-design marketing families**: Alabaster/gold #FAF8F5 / #C5A880; Mysore khadi terracotta #b04e2a on parchment #fbf7ef; dark premium Brev #05020a / #f5a623, Restaurant #0d0e12 / #cfa278, Demo #0d0d0d / #D2FF00; Investoday #1457d9 and cyber #07090e; event navy #00374e with teal #028398; quiet luxury HOR #101010 with brass #9b7e4d.
- **Cautionary (not promoted)**: expenseflow crimson #c0392b dark-first (two divergent token sets, light failures), rolo dark navy #0B0F19 with violet #7C74FF (weak light mode, kept as Flutter reference), clinicos slate (HSL vars unused).

## Written doctrine

- web-design `KNOWLEDGE_BASE.md` and `gemini.md`: the Anti-AI-Aesthetic (warm tinted neutrals, one sharp accent, serif plus geometric sans, 8px grid with 12/24px proximity, layered two-shadow elevation, border or shadow, uppercase needs tracking, 45 to 75ch measure, hover isolation, 44 to 48px targets, `min-h-[100dvh]`, dials 8/6/4, zero-tolerance tells such as em dash, the Lila rule, one eyebrow per three sections, zero emoji). Prose only; no linter.
- evntx `docs/DESIGN.md`: 14-row anti-slop table, 8 principles, 7-point review checklist, status glyph grammar, dataviz method. getfit `docs/DESIGN.md` and stridez `docs/BUILD_CONTRACT.md` (tokens-only) complement it.
- harness `server/site/qa/tells.ts`: the only executable form (tells ST01 to ST17, weights, forbidden lists per personality, banned colour pairs).
- Contradictions recorded in `design-doctrine`: web-design bans Fraunces while stridez uses it; harness bans cream plus terracotta while web-design ships Mysore khadi; gradients and the Lila rule versus vep and mrko.

## Deferred

- `edubuddy/tokens-message-tier-classes`: Reuse 2, domain-specific message priority tiers (emergency, transactional, action) for a messaging product; the generic idea is covered by the tone vocabulary in tone-variants.
- `expenseflow/brand-assets-red-network-pattern`: Reuse 2: two client PNG assets (logo, login pattern); not reusable, and the generator in brand-assets-kit replaces the need.
- `isw/brand-motifs-and-textures`: Reuse 2: ISW-specific motifs (tricolor rule, dot grids, hatch, halftone, rings). Generic textures can be lifted into surface-elevation later if a preset asks for them.
- `mrko/brand-logo-kit`: Reuse 1: client logo files (mark, full, white); only the naming convention is kept, as a reference in brand-assets-kit.
- `rolo/brand-channel-palette`: Reuse 3 but maturity 1: colours of third-party social and messaging channels (marks with usage rules) used by the contacts feature. Belongs in the communication/integrations cluster as data, not in the theme contract; flutter-theme only exposes a ThemeExtension slot for it.

## Gaps (needed by every new app, implemented well nowhere)

- A single token source that feeds every surface: web CSS (multi-theme), Tailwind v3 and v4, email, PDF, OG images, PWA manifest and Flutter. No repo has it; harness has only the DTCG brand-ramp seed (tokens-build is new work).
- A token usage lint that fails on raw colour literals, palette classes and arbitrary font sizes from day one; no repo ships one (tcktng has a scanner, harness has a site-only tells linter) and clinicos shows the cost (0 semantic uses against 7537 raw classes).
- Dark and light themes generated and validated as selected palettes (not inverted) with a tool that solves each role against the actual surfaces; harness solves sites only.
- A real chart palette validator script (contrast against surfaces plus CVD separation); evntx documents `validate_palette.js` but it is not in the repos, and no repo checks CVD in CI.
- Spacing, z-index, breakpoint and blur token scales; only harness (space steps) and the Dart constants define spacing, everything else is ad hoc.
- Runtime per-tenant theming that touches more than the accent (density, radius, font choice) safely; cohost, isw and evntx only swap one accent colour and each hard-codes a default in several places.
- Meta theme-color, PWA manifest and browser chrome colours generated from tokens and followed per route (getfit chromeColor is the single partial example).
- Reduced-transparency, forced-colors and high-contrast themes as first-class token modes; only evntx has a forced-colors block and none handle `prefers-contrast`.
- i18n-aware type tokens: script-specific line-height and fallback stacks (Devanagari, Kannada, Arabic/RTL); stridez and gmblr handle subsets but not tokens, and no repo has RTL tokens or logical properties.
- A shared preference store contract (theme, density, text size, motion) with cross-tab sync and SSR cookie mirroring; today it is rebuilt per app (web-dashboard and stridez are the best partial pieces).
- A storybook-free specimen export (static HTML or MDX) of tokens and primitives for design review and client sign-off, plus visual regression of both themes.
- A documented decision procedure for choosing a design language per product (visitor mode to preset to dials); web-design has the idea in prose and harness has fit scores for generated sites only.
- Tokenised icon conventions for web (size, stroke, optical alignment); only rolo documents icon rules and only for Flutter.
