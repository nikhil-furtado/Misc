# stridez - EXPERIENCE lens survey

Repo: `/home/user/stridez` (read-only). Lens: the visual and interaction layer. Surveyed for the Foundry library (pre-built, documented, tested modules plus a design system).

How this was gathered: read the product docs (`README.md`, `docs/prd.md` section 7, `docs/decisions.md` D1-D25, `docs/BUILD_CONTRACT.md`, `docs/pwa.md`, `.claude/README.md`); read the token sheet, global CSS, every file in `src/components/ui`, `src/components/shell`, `src/components/icons`, `src/components/dataviz`, `src/components/media`, and the surface kits under `account`, `premium`, `search`, `ledger`, `content`, `racing`, `src/app/ops`, `src/app/methodology`, `src/app/design`; built the app from a scratch copy (`npm ci`, `npm run bootstrap`, `npm run build`, `next start`), probed computed styles with Playwright, and captured six screenshots in `shots/`. No file in the stridez repo was modified.

Screenshots (all in `/home/user/Misc/foundry/docs/portfolio/stridez/shots/`):

| File | What it shows |
|---|---|
| `01-today-desktop-light.jpg` | Front page "Today": broadsheet nameplate with large serif date, going-tinted dark board plate with silks, two-column lead with drop cap, next-to-post rail with 24-hour times and going chips |
| `02-today-mobile-dark.jpg` | Same page at 390 wide in dark theme with the bottom tab bar |
| `03-racecard-desktop-light.jpg` | Race card: breadcrumb, photo hero with credit chip, numbered gold-bordered race badge, premium gate teaser, field table with sparkline/weight/rating columns, first runner dossier expanded, draw fan |
| `04-horse-profile-dark.jpg` | Horse profile in dark: graded photo hero, silk tile, bento grid (connections, record stats, form block) |
| `05-design-gallery-light.jpg` | The in-app design gallery at `/design` |
| `06-premium-light.jpg` | Premium page: gold rule, oversized serif title, price lead, live rating-curve exhibit |

## Design language

Stridez is India's consumer horse-racing form and statistics app (brand placeholder "Furlong" resolved to Stridez in `src/lib/brand.ts`). It is an information product, deliberately not a betting product, and that constraint shapes the whole visual voice. The product brief (`docs/prd.md` section 7) names the language "modern sporting editorial": the credibility of a broadsheet form book combined with the pace of a matchday app. Named reference points are Racing Post density, Airbnb craft, and Sofascore live energy. The explicit anti-pattern is the default shadcn look.

Principles that are encoded in code and checked, not just written down:

- Warm paper, turf green, restrained gold. Page ground is warm paper `#FAF7F0`; brand is deep turf `#0B3D2E`; gold (`#C8A24B`) is reserved for Grade 1 and premium. Where gold appears elsewhere (masthead rule, link underline, eyebrow dash) the exceptions are listed in comments.
- One moment of theatre per screen, restraint elsewhere. Theatre is a single considered reveal (`--dur-theatre: 520ms`), one dark "board" object, or one oversized serif headline. `tests/components/colours-board.test.tsx` enforces "exactly one board per screen".
- Hairlines over boxes. Rules and a single top border (`BentoBlock tone="ruled"`) separate content; boxes and shadows are for the one block that leads. The code comments argue that nine boxed panels is a dashboard where nothing leads.
- Serif for voice, grotesk for data. Fraunces (display serif, variable, optical-size axis driven by role) for headings, standfirsts, and big figures; Inter for UI and every tabular number. Fraunces has no tabular figures, so numerics are routed to Inter by the `[data-numeric]` attribute, tables, `th/td`, `time`, and `.tnum` (`scripts/check-font-features.mjs` guards this).
- Mobile is the primary canvas. Bottom tab bar (60px plus safe area), 44px minimum tap targets (`sz-tap`), a bottom sheet that becomes a side drawer at `sm`, a sticky masthead that condenses 64px to 56px on scroll.
- Dark theme at full parity, not an inversion: deep pine ground `#071C16`, tokens measured for contrast, a separate going ramp and class-band ramp for dark.
- Figures never lie (an explicit public promise, `BRAND.figuresPromise`). Absent data renders as an em dash and is never hidden or zeroed; losses and wins use the same neutral chip; AI output is always labelled; provisional values are hollow or dashed; the demo-data banner is server-rendered.
- Accessibility is a first-class constraint: WCAG 2.2 AA target, real table semantics with required captions, `aria-expanded`/`aria-controls` disclosure contract, `inert` on closing layers, skip link, designed global focus ring, colour never the only carrier of meaning (the going is printed next to its chip, the grade next to its badge).
- Custom line icon set (24px grid, 1.5px stroke) and no emoji in the product UI. Silks (owner jacket colours) are generated procedurally as SVG and act as the signature brand asset.
- Hand-built everything: no Radix, no shadcn, no framer-motion, no chart library, no theme library. Every primitive is a small file in `src/components/ui` driven by `class-variance-authority` and CSS variables. This makes the kit extractable but also means no collision-aware popover positioning and no custom listbox.

Visual character, as seen live: large high-contrast serif display type, small caps eyebrows used sparingly (rationed to at most one per three sections), warm hairlines, going-coloured chips with the going written out, a dark enamel plate for the featured race, photo heroes with a mandatory credit chip and a colour-graded scrim.

## Tokens

All values below are read from `src/styles/tokens.css` (566 lines) and confirmed by a live computed-style probe. Tokens are three layers: raw ramps (`--turf-*`, `--paper-*`, `--gold-*`), semantic aliases (`--paper`, `--surface`, `--ink`, `--brand`, `--accent`, `--line`, ...), and a Tailwind v4 bridge in `src/styles/globals.css` (`@theme inline`). Raw `--sz-*` values and un-prefixed aliases are declared twice on purpose to avoid a Tailwind self-reference cycle.

### Colour ramps (raw)

| Step | Turf (brand green) | Paper (warm neutral) | Gold |
|---|---|---|---|
| 0 | - | `#ffffff` | - |
| 50 | `#f0f8f4` | `#faf7f0` | `#fbf5e6` |
| 100 | `#e0f2e9` | `#f4efe4` | - |
| 200 | `#bfe9d7` | `#e9e1d1` | `#f0e0b8` |
| 300 | `#8ad7b8` | `#d9cfb9` | - |
| 400 | `#57c298` | `#b8ac93` | `#dcbc6e` |
| 500 | `#34a87d` | `#8f8571` | `#c8a24b` |
| 600 | `#248a65` | `#6b6353` | `#a07f2f` |
| 700 | `#1a6a4e` | `#4a453a` | - |
| 800 | `#12513c` | `#2b2822` | - |
| 900 | `#0b3d2e` | `#16150f` | - |
| 950 | `#06231a` | - | - |

### Semantic colour tokens (light vs dark)

| Token | Light | Dark |
|---|---|---|
| `--paper` (page) | `#faf7f0` | `#071c16` |
| `--surface` | `#fdfbf6` | `#0e2f25` |
| `--surface-sunken` | `#f4efe4` | `#04120e` |
| `--surface-raised` | `#ffffff` | `#163d31` |
| `--surface-inverse` | turf-900 `#0b3d2e` | paper-50 `#faf7f0` |
| `--scrim` | `rgb(11 61 46 / .45)` | `rgb(3 12 9 / .6)` |
| `--ink` | `#14211c` | `#edf3ef` |
| `--ink-muted` | `#55635c` | `#a2b7ae` |
| `--ink-subtle` | `#5f6d63` | `#93a99f` |
| `--ink-inverse` | paper-50 `#faf7f0` | `#0b3d2e` |
| `--ink-on-brand` | paper-50 `#faf7f0` | `#051510` |
| `--line` | `#e6ddcc` | `#376c5b` |
| `--line-strong` | `#d3c8b2` | `#4a836f` |
| `--line-inverse` | `rgb(250 247 240 / 0.18)` | `rgb(11 61 46 / 0.2)` |
| `--brand` | turf-900 `#0b3d2e` | turf-400 `#57c298` |
| `--brand-hover` | turf-800 `#12513c` | turf-300 `#8ad7b8` |
| `--brand-soft` | turf-50 `#f0f8f4` | `#0f3227` |
| `--accent` | gold-500 `#c8a24b` | `#e2c274` |
| `--accent-ink` | `#7d6120` | `#eed69c` |
| `--accent-soft` | gold-50 `#fbf5e6` | `#2a2413` |
| `--ink-on-accent` | `#14211c` | `#051510` |
| `--accent-mark` | gold-600 `#a07f2f` | gold-400 `#dcbc6e` |
| `--focus-ring` | turf-600 | turf-300 |
| `--skeleton` / shine | `#ece5d8` / `#f7f2e8` | `#123128` / `#1a4034` |

### Status colours

| Token | Light (fg / soft bg) | Dark (fg / soft bg) |
|---|---|---|
| positive | `#1a6b42` / `#e3f2ea` | `#4fc48b` / `#0f3227` |
| negative | `#b0362d` / `#fbeae8` | `#f0796b` / `#33191a` |
| warning | `#8a5f0c` / `#fbf1da` | `#e0b055` / `#2f2712` |
| info | `#065d6d` / `#e6f7f8` | `#72cedc` / `#0b343a` |

### Domain ramps (racing, but the pattern is reusable for any ordered status scale)

Going ramp, rebuilt in OKLCH so lightness (L*) is strictly monotonic from warm to cool; contrast ratios are written beside each value in `tokens.css`.

| Going | Light | Dark |
|---|---|---|
| firm | `#c56940` (L* 54.4, 3.84:1 on white) | `#ffc1a7` |
| good-to-firm | `#aa6c01` | `#f8b86a` |
| good | `#478230` | `#94cd80` |
| good-to-soft | `#047576` | `#2ec7c8` |
| soft | `#026488` | `#46b1e3` |
| yielding | `#274d98` | `#7099e4` |
| heavy | `#473788` (9.68:1) | `#8c82d4` |
| standard (all-weather, off-ramp on purpose) | `#6b6560` | `#a49d95` |
| unknown | `#8a948f` | `#728a80` |

| Grade | Light | Dark |
|---|---|---|
| g1 | `#c8a24b` | `#e2c274` |
| g2 | `#9aa3ab` | `#b9c2ca` |
| g3 | `#a97142` | `#c99164` |
| listed | `#0b3d2e` | `#8ad7b8` |

Class bands 1 to 6: light `#0b3d2e, #248a65, #57c298, #b8ac93, #d3c8b2, #e9e1d1`; dark `#8ad7b8, #57c298, #248a65, #1a6a4e, #17493a, #14372c`.

Data-viz series (`--viz-1..6`, wraps after 6): light `#0b3d2e, #c8a24b, #2b6a95, #b0362d, #6f9350, #7a5ea3`, grid `#ece4d5`, axis `#a99e88`; dark `#57c298, #e2c274, #6fb1de, #f0796b, #a8cf7d, #b39ada`, grid `#143a2e`, axis `#4d6d61`.

The dark "enamel board" plate: `--grad-board` mixes the going colour (`--board-going`) into the turf ramp at 5/9/12 percent, capped at 12 because at 26 percent the warm end painted `#546840` and dropped muted ink to 4.03:1. `--grad-board-g1`: `linear-gradient(104deg, #06231a 0%, #0b3d2e 44%, #1a5a3f 74%, #5c4d24 100%)`. Ink on board: `#faf7f0`, muted `#c3d6cc`, g1 `#f0e0b8`. Other gradients: `--grad-page`, `--grad-turf`, `--grad-halo`, `--grad-gold`, `--grad-going`.

### Typography

| Role | Variable | Stack |
|---|---|---|
| Display | `--sz-font-display` | `--font-fraunces`, `--font-fraunces-ext`, 'Fraunces', 'Iowan Old Style', Georgia, 'Times New Roman', serif |
| UI sans | `--sz-font-sans` | `--font-inter`, `--font-inter-ext`, 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif |
| Data (tabular) | `--sz-font-data` | `--font-inter`, `--font-inter-ext`, 'Inter', ui-sans-serif, system-ui, sans-serif |
| Mono | `--sz-font-mono` | ui-monospace, 'SF Mono', 'Cascadia Mono', Menlo, monospace |
| Devanagari | `--sz-font-deva` | `--font-noto-deva`, 'Noto Sans Devanagari', `--font-inter`, sans-serif |

| Scale step | Value | px |
|---|---|---|
| 2xs | 0.6875rem | 11 |
| xs | 0.75rem | 12 |
| sm | 0.8125rem | 13 |
| base | 0.9375rem | 15 (body; dense data UI base) |
| md | 1rem | 16 |
| lg | 1.125rem | 18 |
| xl | 1.375rem | 22 |
| 2xl | 1.75rem | 28 |
| 3xl | 2.25rem | 36 |
| 4xl | 3rem | 48 |
| 5xl | 4rem | 64 |
| 6xl | `clamp(3.5rem, 7vw, 5.5rem)` | 56 to 88 |
| 7xl | `clamp(4rem, 10vw, 7.5rem)` | 64 to 120 |

Leading: tight 1.15, snug 1.3, normal 1.5, relaxed 1.65, deva 1.75, display 0.94. Tracking: display -0.035em (56px and up), tight -0.022em (28-48px), snug -0.012em (18-24px), normal 0, wide 0.02em, caps 0.08em. Body font-feature-settings `"cv05", "ss03"`; numerics `tabular-nums lining-nums slashed-zero`. Fraunces optical-size axis driven by role: display 144, title 72, text 24. Live probe: body is 15px / 22.5px line-height; `/premium` h1 is 56px, letter-spacing -1.96px, line-height 51.52px, weight 600.

### Spacing, radius, shadow, layout, layers, motion

| Group | Tokens and values |
|---|---|
| Spacing (`--space-N`) | 0 = 0; 1 = 4px; 2 = 8px; 3 = 12px; 4 = 16px; 5 = 24px; 6 = 32px; 7 = 40px; 8 = 48px; 9 = 64px; 10 = 96px. Tailwind `--spacing: 0.25rem` |
| Radius | xs 3px, sm 6px, md 10px, lg 14px, xl 20px, full 999px |
| Shadow (light, warm-tinted `rgb(43 40 34)`) | xs `0 1px 2px / .06`; sm `0 1px 3px / .09, 0 1px 2px / .06`; md `0 6px 16px / .11, 0 2px 4px / .07`; lg `0 18px 42px / .16, 0 4px 12px / .09`; glow-accent `0 0 0 1px rgb(160 127 47 / .4), 0 4px 16px rgb(200 162 75 / .22)`; board `0 24px 56px rgb(6 35 26 / .22), 0 4px 12px rgb(6 35 26 / .14)` |
| Shadow (dark, black-based) | xs `0 1px 2px / .4`; sm `0 1px 3px / .45, 0 1px 2px / .3`; md `0 6px 18px / .5, 0 2px 4px / .35`; lg `0 18px 44px / .6, 0 4px 12px / .4`; glow-accent `0 0 0 1px rgb(226 194 116 / .4), 0 4px 18px rgb(226 194 116 / .15)`; board `0 24px 56px / .55, 0 4px 12px / .4` |
| Layout widths | `--content-max` 720px (prose measure), `--content-feature` 1200px (structural surfaces), `--content-wide` 1120px (ops console and compare only; narrower than feature, see Inconsistencies), `--header-h` 56px, `--tabbar-h` 60px |
| Breakpoints | Tailwind defaults; `md` 768 and `lg` 1024 do the real work, `sm` 640 for sheet to drawer |
| Z-index | base 0, sticky 10, header 20, overlay 40, modal 50, toast 60 |
| Motion | `--dur-fast` 150ms, `--dur-base` 200ms, `--dur-slow` 250ms, `--dur-theatre` 520ms, `--dur-exit` 140ms; `--sz-ease-out` `cubic-bezier(0.22, 1, 0.36, 1)`; `--sz-ease-in-out` `cubic-bezier(0.65, 0, 0.35, 1)`; skeleton shimmer 1.6s; layer enter 200ms / exit 140ms (`LAYER_ENTER_MS`, `LAYER_EXIT_MS`) |

### Helper classes (src/styles/globals.css)

`sz-display`, `sz-display-lg`, `sz-display-sm`, `sz-eyebrow`, `sz-hairline`, `sz-tap` (44px target), `sz-skeleton`, `sz-scroll-x`, `sz-no-scrollbar`, `sz-grain`, `sz-anim-rise`, `sz-anim-fade`, `sz-board`, `sz-press` (1px press), `sz-spine` (scroll-driven fill), `sz-fade-edge`, `sz-focus-ring`. Details: `details.sz-disclosure` animates via `interpolate-size`; a global `prefers-reduced-motion` block sets durations to 0.01ms and `animation-timeline: auto`; `html[data-notice='dismissed'] [data-synthetic-notice] { display: none }`.

## Theming mechanism

1. Tokens in `src/styles/tokens.css`: `:root` holds the light theme; `[data-theme='dark']` (line 421) overrides every semantic token. `html[data-theme='dark']` also sets `color-scheme: dark`.
2. Tailwind bridge in `src/styles/globals.css`: `@import 'tailwindcss'; @import './tokens.css'; @custom-variant dark (&:where([data-theme='dark'], [data-theme='dark'] *));` followed by `@theme inline { ... }` mapping semantic vars to utilities (`bg-paper`, `text-ink`, `border-line`, ...). Components almost never need `dark:` variants because the variables flip.
3. Pre-paint stamp: an inline script in the document head of `src/app/layout.tsx` reads localStorage key `stridez-theme`; if absent or "system" it uses `prefers-color-scheme`; it writes `data-theme` on `<html>` before first paint (no flash). The same script is duplicated in `src/app/global-error.tsx`.
4. `ThemeProvider` (`src/components/providers/theme-provider.tsx`) adopts the stamped value, follows OS changes mid-session when the preference is "system", and syncs across tabs through the `storage` event. Preference is three-state (system, light, dark); choosing "system" removes the key.
5. UI: `ThemeToggle` in `src/components/shell/theme-toggle.tsx` (cycle Auto, Light, Dark, or segmented in the footer) built on `useTheme`; a second standalone implementation and the storage helpers live in `src/components/ui/theme-toggle.tsx`.
6. Browser chrome: Next viewport `themeColor` is `#FAF7F0` (light) and `#071C16` (dark) in `layout.tsx`; the PWA manifest (`src/app/manifest.ts`) uses `theme_color` `#0B3D2E` and `background_color` `#FAF7F0`.
7. Media exception: hero imagery uses non-flipping "cinema" values (`src/components/media/hero-scrim.module.css`) so text on photos is the same in both themes; contrast is measured by compositing pixels (`scripts/hero-contrast.mjs`).

Tokens-only discipline (`docs/BUILD_CONTRACT.md` section 4): no hex or arbitrary px in components. An audit grep found raw colour literals only in documented hero overlays (`src/components/racing/profile/profile-masthead.tsx:175`, `src/app/(main)/_home/day-band.tsx:68,78`, `src/app/(main)/horses/[horseSlug]/page.tsx:250`, `src/app/(main)/owners/[slug]/page.tsx:126`, `src/app/(main)/premium/page.tsx:123-125` as mask `#000`), the `themeColor` pair in `layout.tsx`, and a single arbitrary `text-[0.625rem]`.

## Component inventory

Everything is hand-built, token-driven, and (where variants exist) uses `class-variance-authority`. Barrel: `src/components/ui/index.ts`. Test coverage: `tests/components/primitives.test.tsx` (429 lines), `sheet`, `tabs`, `toast`, `theme-toggle`, `icons` tests in `tests/components/`; `tests/shell/` for shell pieces.

| Component | Path | Notes |
|---|---|---|
| Button / buttonVariants | `src/components/ui/button.tsx` | variants primary, secondary, ghost, danger, link; sizes sm 36px (with 44px hit area), md 44, lg 52; iconOnly, block, loading (keeps label, adds spinner, `aria-busy`) |
| Chip | `src/components/ui/chip.tsx` | variants soft, solid, outline, rule; tones neutral, brand, accent, positive, negative, warning, info; sizes xs, sm, md; caps, numeric, swatch (token dot or rule) |
| Badge | `src/components/ui/badge.tsx` | small status label |
| Card (+Header, Title, Meta, Body, Footer) | `src/components/ui/card.tsx` | variants default, flat, sunken, feature, inverse; `interactive` |
| SectionHeading | `src/components/ui/section-heading.tsx` | eyebrow, title, standfirst, action |
| Tabs | `src/components/ui/tabs.tsx` | roving tabindex, arrows/Home/End, underline rail |
| SegmentedControl | `src/components/ui/segmented-control.tsx` | radiogroup semantics |
| Sheet | `src/components/ui/sheet.tsx` | bottom sheet on mobile, side drawer at `sm`+, sizes md, lg, wide |
| Dialog | `src/components/ui/dialog.tsx` | tone neutral or negative; hard-coded `max-w-108` |
| Tooltip | `src/components/ui/tooltip.tsx` | absolute top/bottom only, no collision handling |
| Popover | `src/components/ui/popover.tsx` | non-modal |
| Switch | `src/components/ui/switch.tsx` | `role="switch"` |
| Checkbox | `src/components/ui/checkbox.tsx` | native with `appearance-none` restyle |
| RadioGroup | `src/components/ui/radio-group.tsx` | fieldset and legend |
| Select | `src/components/ui/select.tsx` | native element restyled (deliberate) |
| Input / Textarea | `src/components/ui/input.tsx` | sizes sm 36, md 44, lg 52; `numeric` |
| Field | `src/components/ui/field.tsx` | `useId` wiring for label, hint, error, required |
| SearchInput | `src/components/ui/search-input.tsx` | |
| Skeleton, SkeletonText, SkeletonSilk, Shimmer | `src/components/ui/skeleton.tsx` | shimmer 1.6s |
| Spinner | `src/components/ui/spinner.tsx` | |
| Banner | `src/components/ui/banner.tsx` | tones info, warning, negative, positive; live region; sr-only tone word |
| EmptyState | `src/components/ui/empty-state.tsx` | printed band with optional live specimen |
| ErrorState | `src/components/ui/error-state.tsx` | `role="alert"`, `lastGoodAt`, error code |
| Toast / toast store | `src/components/ui/toast.tsx`, `toast-store.ts` | zustand; limit 4, default 5000ms, errors persistent; `toast.success/error/warn/info` |
| Table (THead, TBody, TFoot, TR, TH, TD) | `src/components/ui/table.tsx` | required caption, focusable scroll container, numeric columns, density prop |
| Avatar | `src/components/ui/avatar.tsx` | deterministic monogram tints via `hashString` |
| Disclosure / Accordion | `src/components/ui/disclosure.tsx` | native `<details>`, `name` for single-open |
| Pagination | `src/components/ui/pagination.tsx` | links, `pageWindow` ellipsis |
| Breadcrumbs | `src/components/ui/breadcrumbs.tsx` | |
| ThemeToggle + storage helpers | `src/components/ui/theme-toggle.tsx` | `THEME_STORAGE_KEY` |
| useModalLayer | `src/components/ui/use-modal-layer.ts` | focus trap, Escape, restore focus, scroll lock |
| useLayerTransition | `src/components/ui/use-layer-transition.ts` | enter/open/closing; reduced motion leaves no lingering state |
| VisuallyHidden, GoArrow, Prose | `src/components/ui/visually-hidden.tsx`, `go-arrow.tsx`, `prose.tsx` | typographic prose styles |
| Icon + paths | `src/components/icons/Icon.tsx`, `paths.tsx` | 24 grid, 1.5 stroke, round caps, ~72 names, `ICON_GROUPS`; `title` prop makes `role="img"` |
| Masthead | `src/components/shell/masthead.tsx` | sticky, condenses on scroll (>8px), backdrop blur |
| TabBar | `src/components/shell/tab-bar.tsx` | 5 destinations, active = top gold rule + filled pill |
| Footer | `src/components/shell/footer.tsx` | brand lockup, theme toggle, 3 link groups, non-transactional statement, DPDP grievance mailto |
| PageHeader | `src/components/shell/page-header.tsx` | eyebrow, display title, standfirst, meta `<dl>`, actions |
| Section | `src/components/shell/section.tsx` | width content/feature/wide/full; space none/tight/default/loose |
| SkipLink, SearchEntry | `src/components/shell/skip-link.tsx`, `search-entry.tsx` | search is a GET form that works without JS |
| StalenessBanner | `src/components/shell/staleness-banner.tsx` | names the source plus an IST last-good time |
| SyntheticDataNotice | `src/components/shell/synthetic-data-notice.tsx` | SSR always, hidden pre-paint via `html[data-notice]` |
| InstallPrompt | `src/components/shell/install-prompt.tsx` | after 6000ms, native `beforeinstallprompt` or iOS instructions |
| ServiceWorkerRegistrar | `src/components/shell/service-worker-registrar.tsx` | prod only, idle registration, update-ready toast |
| LostPage | `src/components/not-found/lost-page.tsx` | search-first 404 with destination index |
| Photo / PhotoHero | `src/components/media/photo.tsx`, `photo-hero.tsx` | hand-rolled `<picture>` AVIF/WebP with blur, mandatory credit |
| AmbientVideo | `src/components/media/ambient-video.tsx` | 4 gates (reduced motion, saveData, 4g+, in view) |
| Reveal / ArmOnView / Parallax / Pattern | `src/components/media/reveal.tsx`, `parallax.tsx`, `pattern.tsx` | never hide content before reveal |
| FormSpark | `src/components/dataviz/form-spark.tsx` | last-6 micro-bars; xs 44x16, sm 58x20, md 78x26 |
| RatingCurve | `src/components/dataviz/rating-curve.tsx` | 720x240 line plus sparkline; breaks at absent values; CSS-only hover readout |
| SplitsMatrix | `src/components/dataviz/splits-matrix.tsx` | distance x going heat table, 4 printed heat levels |
| DrawFan | `src/components/dataviz/draw-fan.tsx` | barrier fan around a mini track; shading only after 30 runs |
| CompareSheet | `src/components/dataviz/compare-sheet.tsx` | 2 to 4 runners side by side (746 lines) |
| LedgerBadge | `src/components/dataviz/ledger-badge.tsx` | donut sm 34, md 52, lg 76 |
| VizFigure, VizEmpty, VizLegend, VizNote, VizScroller, TrendMark | `src/components/dataviz/primitives.tsx` | chart frame, text alternative, legend |
| Silk | `src/components/silks/Silk.tsx` | procedural jacket/cap SVG from a colour string; monogram fallback |
| Bento (Grid, Block, Movement) | `src/components/racing/profile/bento.tsx` | spans 2/3/4/6, tones plain, boxed, sunken, feature, ruled |
| ColoursBoard | `src/components/racing/board/colours-board.tsx` | dark enamel plate with silks, one per screen |
| Racing atoms | `src/components/racing/atoms.tsx` | GoingChip, GradeBadge, DrawChip, RunnerSilk, HorseLink, PersonLink, FigureValue, RaceStatusChip, ScratchedChip, GearChips, FormString, FinishToken, WeightValue, ProvenanceNote, StatCell |
| RunnerRow, Dossier, RunnerDisclosure, PremiumGate, RaceHero, DrawPanel, ResultPanel, FormLineRow | `src/components/racing/card/` | race card parts; disclosure grid animates 0fr to 1fr |
| Today parts | `src/components/racing/today/` | meeting-card, next-to-post-rail, off-countdown (coarsening tick 20s/5s/1s), date-strip, fixture-list, no-racing, stable-prompt |
| Results parts | `src/components/racing/results/` | podium, winner-band, dividends, finishing-order, results-date-nav, `reveal.ts` (`REVEAL_WINDOW_MS` 10 min, stagger cap 8) |
| Auth form, ErrorSummary, AccountPanel, FactList | `src/components/account/` | server-rendered no-JS form; errors carried as codes in URL |
| PlanCard, CapabilityTable, proof exhibits | `src/components/premium/` | metallic gold header for featured plan; table generated from `CAPABILITIES` |
| Search form/results/groups/states/highlight/skeleton | `src/components/search/` | |
| Ledger chips and record strip; SelectionLedger, AuthorRecordBoard, LedgerControlBar | `src/components/ledger/`, `src/components/content/` | neutral chip for losses |
| OpsPanel, StatusPill, StatTile, SlaMeter, Fact/FactList, Stamp, OpsEmpty, Mono, RawPayload, OpsNav | `src/app/ops/_components/ops-ui.tsx`, `ops-nav.tsx` | StatusPill glyphs are Unicode shapes |
| Editorial kit (Deck, ChapterMark, PullQuote, Body, ChapterNav, ScaleRule, WorkedExample, parameter tables, BacktestPanel) | `src/app/methodology/_components/` | long-form reading layout |
| Broadsheet front page (Nameplate, DayBand, Folio, LeadFrame/LeadPackage, MeetingPackage, RaceTable, ResultsPackage, WeekGrid, TheOff, GoingLadder, SectionRule) | `src/app/(main)/_home/` | `broadsheet.module.css` keeps all motion in `prefers-reduced-motion: no-preference` |
| Design gallery | `src/app/design/page.tsx`, `_components/`, `_data.ts` | 12 sections: foundations, silks wall, icons, buttons, chips, cards, data, dataviz, media, forms, feedback, overlays |

Providers and utilities: `src/components/providers/` (theme-provider, query-provider with `QUERY_STALE_MS` mirroring server TTLs and a `shouldRetry` that never retries 4xx, `AppProviders`); `src/lib/utils.ts` exports `cn`, `rng` (mulberry32), `hashString` (FNV), `slugify`, `clamp`, `unique`, `groupBy`, `sortBy`.

Not present (gaps a future app will need): date picker or calendar, command palette or keyboard shortcuts, custom listbox or combobox, collision-aware popover positioning, sortable or filterable data-table primitive, wizard or stepper, kanban, rich-text editor, file upload UI, charts beyond the hand-built SVG set, marketing blocks other than the Premium page, JSON-LD structured data, optimistic updates (no `useOptimistic`; `useTransition` is used in plan-card, form-line-row, and account controls).

## Layouts and page templates

Root layout `src/app/layout.tsx`: sets `<html lang>` (live value `en-IN`), loads fonts, stamps the theme, exports viewport `themeColor` pair, and renders children. Route groups and templates:

| Template | Where | Structure |
|---|---|---|
| Consumer shell | `src/components/shell/consumer-shell.tsx`, used by `src/app/(main)/layout.tsx` and the root `not-found.tsx` | AppProviders, skip link, Masthead, `<main id="main" tabIndex={-1}>`, SyntheticDataNotice, InstallPrompt, Footer with tab-bar-aware bottom padding, TabBar, Toaster, ServiceWorkerRegistrar. Async server component |
| Front page | `src/app/(main)/page.tsx` with `_home/` | broadsheet: Nameplate, DayBand, lead package with drop-cap two-column standfirst at `lg`, meeting packages, going ladder, week grid |
| Index/list | `racing`, `results`, `meetings`, `courses`, `horses`, `jockeys`, `trainers`, `owners` under `src/app/(main)/` | PageHeader plus Section plus lists/tables, date strip and pagination |
| Race card | `src/app/(main)/races/[raceSlug]` | breadcrumb, photo hero, field table with expandable dossier rows, draw panel, premium gate, compare mode |
| Entity profile | `src/app/(main)/horses/[horseSlug]` and person routes | photo masthead hero plus bento grid with ruled blocks and "movements" |
| Form/account | `sign-in`, `account` | single-column, server-rendered form, ErrorSummary on top, AccountPanel rule-and-rail layout |
| Marketing/pricing | `src/app/(main)/premium` | gold rule, huge serif title, plan cards, capability table, live exhibits |
| Search | `src/app/(main)/search` | GET form, grouped results, three non-list states (no query, too short, no match) that show live example rows |
| Long-form | `src/app/methodology` (own `layout.tsx`) | reading column, chapter nav, scale rule, worked examples. Duplicates shell chrome |
| Ops console | `src/app/ops` | fails closed in layout, left rail with badge counts, density-first, `--content-wide` |
| Design gallery | `src/app/design` | sectioned specimen page, own header |
| Offline | `src/app/offline/page.tsx` | designed offline state with retry |
| Error states | `src/app/error.tsx`, `global-error.tsx`, `src/app/(main)/error.tsx`, `src/app/ops/error.tsx`, `not-found.tsx` | ErrorState and LostPage |

Width system: `Section width` content (720) / feature (1200) / wide (1120) / full. Loading states: per-route `skeleton.tsx` files and `loading.tsx` only where a route cannot 404 (D12). Page title format "Today's racing — 15 Dec 2026 · Stridez" (unique per page). Live probe confirmed exactly one `<main>` and one `<h1>` per page and no horizontal overflow at 1280, 412 and 390 widths.

## UX patterns

- Theme: system default, 3-state toggle, no flash, cross-tab sync, `color-scheme` set.
- Navigation: one `NAV_ITEMS` list feeds masthead, tab bar and footer (`src/components/shell/nav.tsx`, with `SHELL_ROUTES`, `isNavActive` with `owns` prefixes, `resolveNav`, `footerGroups`). Active state is weight plus gold underline (masthead) or top gold rule plus pill (tab bar), never colour alone. Masthead condenses on scroll.
- Overlays: one transition hook and one modal-layer hook underpin Dialog, Sheet and Popover: focus trap, Escape, focus restore, scroll lock, `inert` while closing.
- Progressive disclosure: runner dossier uses native `<details>`/grid-rows animation with `aria-expanded` and `aria-controls`; accordion with single-open via `name`.
- Forms: no-JS first. Auth form is server-rendered, errors travel as codes in the URL (not messages), and a client `ErrorSummary` moves focus to the summary. Field wiring through `useId`.
- Feedback: skeletons that match final layout (`SkeletonSilk`, per-surface skeletons); Banner with live region; ErrorState names the problem, gives recovery, shows last-good time; EmptyState shows a printed band or a live specimen rather than a dashed box.
- Data honesty: staleness banner names the source and IST time (FR-32); demo-data notice (SSR, dismissible, key `stridez-synthetic-notice`); provisional values hollow or dashed; absent values `—` (em dash) kept in layout; premium data absent-not-hidden; the draw fan refuses to shade under 30 runs; losses use the same neutral chip as wins.
- Live behaviour: off countdown with coarsening tick (20s, 5s, then 1s); results reveal stagger for 10 minutes after the off (`REVEAL_WINDOW_MS`), capped at 8 steps of 0.12s.
- Compare mode: React context with `COMPARE_MIN` 2 and `COMPARE_MAX` 4; compare sheet opens from the race card.
- Media: hero video loads only if reduced-motion is off, saveData is off, connection is 4g or better, and it is in view (D16). `Reveal` and `ArmOnView` never hide content before they reveal it.
- Install and offline: install prompt after 6s with permanent dismissal (`stridez-install-prompt`), service worker with per-surface caching strategy and an offline shell that precaches its own hashed assets (D14), update-ready toast.
- Search: a GET form that works without JS, highlight of matches, grouped results.
- Gates: premium gate says plainly what is behind it and what stays free (no urgency, no scarcity).
- Missing by design or by omission: no keyboard shortcuts or command palette, no optimistic updates, TanStack Query is mounted but unused, zustand is used only for toasts.

## Content and copy

Voice, from `docs/prd.md` section 7 and visible in strings: plain, specific, honest, non-promotional; "figures that never lie"; no urgency, no scarcity; errors name the problem then the recovery and never apologise ("It is on us, not you"); gates state what is behind them and what stays free; eyebrows are rationed; the brand name only comes through `BRAND`. The product is an information product and must never read as betting: `ci/content-guard.ts` and `ci/denylist.ts` fail the build on denylisted operator domains and phrases, even inside code comments (FR-29), and the footer carries a fixed non-transactional statement (`NON_TRANSACTIONAL_STATEMENT`). AI-generated output is always labelled (`ai-label` icon, AutomatedChip). Copy lives in two places: the flat catalogue `src/lib/i18n/messages/en.ts` (248 lines) and per-surface `copy.ts` files (account, premium, ledger, content, search, racing card and results) that hold strings not yet moved into the catalogue. Domain formatting rules (`src/lib/format.ts`, `src/lib/time.ts`):

- Time: IST only, 24-hour (`14:30`, D10), `formatDateLong/Medium/Short`, `relativeToNow` ("in 12 min"), `seasonLabel` ("2025-26").
- Distance in metres (`1600m`); race time `1:35.34`; margins in form-book vocabulary (`shd`, `nk`, `½`, `¾`, `dht`).
- Money: integer paise, Indian digit grouping (`en-IN`), `formatPrizeShort` gives `₹9.73 L`, `cr`, `k` style; ordinals via `formatOrdinal`; `formatGoing` and `formatGoingShort` ("G/F"); `formatGrade`; absent value is an em dash (`—`).
- Numerals are Western Arabic even for Hindi (explicit decision).

## Localisation

- Mechanism: cookie `stridez-locale`, no URL prefix, so shared URLs stay canonical. Consequence recorded as D11: the `(main)` route group is fully dynamic, and speed comes from data caching with TTLs in `src/lib/cache.ts` rather than static pages.
- Locales: `LOCALES = ['en', 'hi']` in `src/lib/i18n/config.ts`. English ships (`<html lang="en-IN">`). Hindi (`src/lib/i18n/messages/hi.ts`, 166 lines, about 130 entries) is behind the `locale_hi` flag and a `hiReviewed` set: unreviewed strings fall back to English, and the catalogue reports `ready: false`.
- Translator: `src/lib/i18n/index.ts` exports `translatorFor(locale)`, `getTranslator()`, `localeAttributes`, `localeNumber`, `localeDate`, `coverage()`; flat dot-namespaced keys, `{name}` interpolation, CLDR plural suffix convention (`_one` etc.) through `Intl.PluralRules`. Test: `tests/i18n/i18n.test.ts`.
- Script support: Noto Sans Devanagari as a separate family, `--leading-deva: 1.75`, `:lang(hi), [data-script='deva']` selectors; the Devanagari and extended-latin subsets are never fetched on English pages (live probe: only Fraunces about 40KB and Inter about 64KB loaded).
- Planned and not built: Kannada, Telugu, Tamil, Marathi (P2).
- Gaps: FR-28 says every string goes through `en.ts`, but hard-coded English remains in Footer ("Privacy", "Terms", "Methodology", "Grievance officer"), ThemeToggle ("Colour theme", Auto/Light/Dark), InstallPrompt, SyntheticDataNotice, ErrorState ("Last confirmed"), and the sr-only words in Dialog, Toast and Banner ("Note", "Done", "Warning", "Problem"); `nav.tsx` flags footer group titles as untranslated; the offline page is English-only by design; there is no RTL support or hreflang.

## Inconsistencies

1. Duplicate components: two ThemeToggles (`src/components/ui/theme-toggle.tsx` standalone state vs `src/components/shell/theme-toggle.tsx` using `useTheme`); two Prose (`ui/prose.tsx` typographic vs `shell/prose.tsx` measure only); two FactList (`src/components/account/panel.tsx` vs `src/app/ops/_components/ops-ui.tsx`); two RecordStrip (`src/components/ledger/record-strip.tsx` vs `src/components/racing/profile/records.tsx`); legacy `src/components/ledger/` alongside newer `src/components/content/`; `Field` (client, `useId`) vs hand-wired `AuthField` (server, fixed ids).
2. i18n bypass: per-surface `copy.ts` files and hard-coded English literals contradict the FR-28 rule (see Localisation).
3. Brand coupling: `stridez-*` storage and cookie keys (`stridez-theme`, `stridez-locale`, `stridez-synthetic-notice`, `stridez-install-prompt`) are hard-coded in several files (theme key appears in `layout.tsx`, `global-error.tsx`, `ui/theme-toggle.tsx`) instead of derived from `BRAND`; `themeColor` and manifest hexes are duplicated outside tokens.
4. Shell duplicated: `src/app/methodology/layout.tsx` re-implements the consumer shell chrome with a comment that it must be kept in sync by hand.
5. Token naming and scale: `--content-wide` (1120) is narrower than `--content-feature` (1200); raw `--sz-*` and un-prefixed aliases are double-declared; the type-scale comment says "1.200 minor third" but the steps (11, 12, 13, 15, 16, 18, 22, 28, 36, 48, 64) are irregular; the gallery `TYPE_SCALE` stops at 64px and omits the fluid 6xl and 7xl.
6. Interim hacks: Button, Card and Tabs still use `transition-[...]!` important overrides while `.sz-press` exists (marked "interim"); Dialog hard-codes `max-w-108`; non-standard Tailwind v4 numeric spacing such as `size-4.5`, `h-13`, `translate-x-5.5`.
7. Gold rule "only Grade 1 and premium" is bent by masthead rules, link underlines and eyebrow dashes (listed exceptions).
8. Mixed numeral faces: serif display numerals (non-tabular) can sit beside Inter tabular numerals in the same block (profile "Wins" vs "Runs" in `shots/04-horse-profile-dark.jpg`); intended via `data-numeric="display"` but visually uneven.
9. Unused infrastructure: `@tanstack/react-query` provider is mounted app-wide but no `useQuery` or `useMutation` exists; zustand serves only the toast store; the compare mode uses React context.
10. Unicode glyph reliance: ops `StatusPill` uses shapes in the Unicode block (circle, triangle, square, diamond) and form-book margins use fraction glyphs and arrows; the decisions log records a missing-glyph incident with an arrow in a font subset, so these are a latent risk.
11. Below-the-fold reveal: in the 1500px desktop capture the "The Meetings" section appeared blank below the fold (probably reveal arming timing; not verified).
12. Static assets: OG and Twitter images are static PNGs, not generated per page; no JSON-LD.
13. Table `density="compact"` only changes text size; Tooltip and Popover have no collision handling.

## Module inventory

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| `design-tokens-turf-paper` | design-tokens-theme | `src/styles/tokens.css`<br>`src/styles/globals.css`<br>`docs/BUILD_CONTRACT.md` | 5 | 4 | medium | M |
| `theme-switcher-prepaint` | design-tokens-theme | `src/app/layout.tsx`<br>`src/components/providers/theme-provider.tsx`<br>`src/components/ui/theme-toggle.tsx`<br>`src/components/shell/theme-toggle.tsx`<br>`src/app/global-error.tsx`<br>`tests/shell/theme-toggle.test.tsx`<br>(+1 more, see experience.json) | 5 | 4 | low | S |
| `font-pipeline-selfhost` | design-tokens-theme | `src/fonts/index.ts`<br>`src/fonts/OFL.txt`<br>`scripts/build-fonts.mjs`<br>`scripts/check-font-features.mjs` | 4 | 4 | low | S |
| `ui-core-primitives` | ui-component | `src/components/ui/button.tsx`<br>`src/components/ui/chip.tsx`<br>`src/components/ui/badge.tsx`<br>`src/components/ui/card.tsx`<br>`src/components/ui/section-heading.tsx`<br>`src/components/ui/avatar.tsx`<br>(+6 more, see experience.json) | 5 | 4 | low | S |
| `ui-form-field-kit` | forms-validation | `src/components/ui/field.tsx`<br>`src/components/ui/input.tsx`<br>`src/components/ui/select.tsx`<br>`src/components/ui/checkbox.tsx`<br>`src/components/ui/radio-group.tsx`<br>`src/components/ui/switch.tsx`<br>(+1 more, see experience.json) | 5 | 4 | low | S |
| `ui-overlay-system` | ui-component | `src/components/ui/dialog.tsx`<br>`src/components/ui/sheet.tsx`<br>`src/components/ui/popover.tsx`<br>`src/components/ui/tooltip.tsx`<br>`src/components/ui/use-modal-layer.ts`<br>`src/components/ui/use-layer-transition.ts`<br>(+1 more, see experience.json) | 5 | 4 | low | M |
| `ui-toast-system` | ui-component | `src/components/ui/toast.tsx`<br>`src/components/ui/toast-store.ts`<br>`tests/components/toast.test.tsx` | 4 | 4 | low | S |
| `ui-navigation-primitives` | ui-component | `src/components/ui/tabs.tsx`<br>`src/components/ui/segmented-control.tsx`<br>`src/components/ui/pagination.tsx`<br>`src/components/ui/breadcrumbs.tsx`<br>`src/components/ui/disclosure.tsx`<br>`tests/components/tabs.test.tsx` | 5 | 4 | low | S |
| `ui-table-primitive` | ui-component | `src/components/ui/table.tsx` | 4 | 3 | low | S |
| `ui-feedback-states` | ui-component | `src/components/ui/banner.tsx`<br>`src/components/ui/empty-state.tsx`<br>`src/components/ui/error-state.tsx`<br>`src/components/ui/skeleton.tsx`<br>`src/components/ui/spinner.tsx`<br>`src/components/shell/staleness-banner.tsx`<br>(+4 more, see experience.json) | 5 | 4 | low | S |
| `icon-system-line-24` | ui-component | `src/components/icons/Icon.tsx`<br>`src/components/icons/paths.tsx`<br>`tests/components/icons.test.tsx` | 4 | 4 | low | S |
| `app-shell-consumer` | app-shell-desktop-mobile | `src/components/shell/consumer-shell.tsx`<br>`src/components/shell/masthead.tsx`<br>`src/components/shell/nav.tsx`<br>`src/components/shell/tab-bar.tsx`<br>`src/components/shell/footer.tsx`<br>`src/components/shell/skip-link.tsx`<br>(+6 more, see experience.json) | 5 | 4 | medium | M |
| `page-scaffold-header-section` | layout-page-template | `src/components/shell/page-header.tsx`<br>`src/components/shell/section.tsx`<br>`src/components/shell/prose.tsx`<br>`src/components/ui/prose.tsx`<br>`src/components/ui/section-heading.tsx` | 5 | 4 | low | S |
| `pwa-offline-install` | app-shell-desktop-mobile | `public/sw.js`<br>`src/app/manifest.ts`<br>`src/app/offline/page.tsx`<br>`src/app/offline/retry.tsx`<br>`src/components/shell/install-prompt.tsx`<br>`src/components/shell/service-worker-registrar.tsx`<br>(+4 more, see experience.json) | 4 | 4 | medium | M |
| `error-and-lost-pages` | layout-page-template | `src/components/not-found/lost-page.tsx`<br>`src/app/not-found.tsx`<br>`src/app/error.tsx`<br>`src/app/global-error.tsx`<br>`src/app/(main)/error.tsx`<br>`src/app/(main)/not-found.tsx`<br>(+1 more, see experience.json) | 4 | 4 | low | S |
| `media-photo-hero-pipeline` | storage-media | `src/components/media/photo.tsx`<br>`src/components/media/photo-hero.tsx`<br>`src/components/media/hero-scrim.module.css`<br>`src/lib/media/index.ts`<br>`src/lib/media/manifest.json`<br>`src/lib/media/clips.json`<br>(+6 more, see experience.json) | 4 | 4 | medium | M |
| `motion-reveal-ambient` | ui-component | `src/components/media/reveal.tsx`<br>`src/components/media/parallax.tsx`<br>`src/components/media/ambient-video.tsx`<br>`src/components/media/pattern.tsx`<br>`src/styles/globals.css`<br>`tests/components/reveal.test.tsx`<br>(+2 more, see experience.json) | 4 | 4 | low | S |
| `dataviz-svg-foundation` | analytics-reporting | `src/components/dataviz/primitives.tsx`<br>`src/components/dataviz/index.ts`<br>`src/lib/dataviz/`<br>`tests/dataviz/primitives.test.tsx`<br>`tests/dataviz/scales.test.ts`<br>`tests/dataviz/path.test.ts`<br>(+3 more, see experience.json) | 5 | 4 | low | M |
| `dataviz-series-charts` | analytics-reporting | `src/components/dataviz/rating-curve.tsx`<br>`src/components/dataviz/form-spark.tsx`<br>`src/components/dataviz/ledger-badge.tsx`<br>`tests/dataviz/rating-curve.test.tsx`<br>`tests/dataviz/form-spark.test.tsx`<br>`tests/dataviz/ledger-badge.test.tsx` | 4 | 4 | medium | M |
| `dataviz-racing-exhibits` | domain-vertical | `src/components/dataviz/splits-matrix.tsx`<br>`src/components/dataviz/draw-fan.tsx`<br>`src/components/dataviz/compare-sheet.tsx`<br>`src/components/racing/card/compare-mode.tsx`<br>`src/components/racing/card/compare-surface.tsx`<br>`tests/dataviz/splits-matrix.test.tsx`<br>(+2 more, see experience.json) | 2 | 4 | high | L |
| `i18n-locale-catalogue` | content-seo-marketing | `src/lib/i18n/config.ts`<br>`src/lib/i18n/index.ts`<br>`src/lib/i18n/messages/en.ts`<br>`src/lib/i18n/messages/hi.ts`<br>`tests/i18n/i18n.test.ts` | 4 | 3 | low | M |
| `formatting-time-money-helpers` | other | `src/lib/format.ts`<br>`src/lib/time.ts` | 4 | 4 | medium | S |
| `auth-form-ui` | forms-validation | `src/components/account/auth-form.tsx`<br>`src/components/account/error-summary.tsx`<br>`src/components/account/panel.tsx`<br>`src/components/account/gate.tsx`<br>`src/components/account/signed-out-panel.tsx`<br>`src/components/account/copy.ts`<br>(+2 more, see experience.json) | 4 | 3 | medium | M |
| `premium-pricing-surface` | content-seo-marketing | `src/components/premium/plan-card.tsx`<br>`src/components/premium/capability-table.tsx`<br>`src/components/premium/proof.tsx`<br>`src/components/premium/copy.ts`<br>`src/app/(main)/premium/page.tsx`<br>`src/components/racing/card/premium-gate.tsx`<br>(+1 more, see experience.json) | 4 | 3 | medium | M |
| `search-ui-surface` | search-filtering | `src/components/search/search-form.tsx`<br>`src/components/search/search-results.tsx`<br>`src/components/search/result-group.tsx`<br>`src/components/search/result-row.tsx`<br>`src/components/search/highlight.tsx`<br>`src/components/search/search-states.tsx`<br>(+4 more, see experience.json) | 4 | 3 | medium | M |
| `ops-console-kit` | admin-console | `src/app/ops/_components/ops-ui.tsx`<br>`src/app/ops/_components/ops-nav.tsx`<br>`src/app/ops/_components/format.ts`<br>`src/app/ops/layout.tsx`<br>`src/app/ops/loading.tsx`<br>`src/app/ops/error.tsx` | 4 | 3 | medium | M |
| `editorial-longform-kit` | content-seo-marketing | `src/app/methodology/layout.tsx`<br>`src/app/methodology/page.tsx`<br>`src/app/methodology/_components/editorial.tsx`<br>`src/app/methodology/_components/chapter-nav.tsx`<br>`src/app/methodology/_components/scale-rule.tsx`<br>`src/app/methodology/_components/worked-example.tsx`<br>(+3 more, see experience.json) | 3 | 3 | medium | M |
| `design-gallery-styleguide` | design-tokens-theme | `src/app/design/page.tsx`<br>`src/app/design/_components/specimen.tsx`<br>`src/app/design/_components/interactive.tsx`<br>`src/app/design/_components/dataviz-gallery.tsx`<br>`src/app/design/_components/media-gallery.tsx`<br>`src/app/design/_data.ts`<br>(+2 more, see experience.json) | 5 | 4 | medium | M |
| `a11y-perf-gate-tooling` | testing-qa | `e2e/a11y.spec.ts`<br>`e2e/helpers/a11y.ts`<br>`e2e/perf.spec.ts`<br>`scripts/a11y-check.mjs`<br>`scripts/hero-contrast.mjs`<br>`scripts/check-bundle-budget.mjs`<br>(+1 more, see experience.json) | 5 | 4 | low | M |
| `copy-voice-and-content-guard` | content-seo-marketing | `ci/content-guard.ts`<br>`ci/denylist.ts`<br>`tests/content-guard.test.ts`<br>`docs/prd.md`<br>`src/components/account/copy.ts`<br>`src/components/premium/copy.ts`<br>(+3 more, see experience.json) | 4 | 3 | medium | S |
| `broadsheet-front-page-template` | layout-page-template | `src/app/(main)/_home/nameplate.tsx`<br>`src/app/(main)/_home/day-band.tsx`<br>`src/app/(main)/_home/folio.tsx`<br>`src/app/(main)/_home/lead-frame.tsx`<br>`src/app/(main)/_home/lead-package.tsx`<br>`src/app/(main)/_home/meeting-package.tsx`<br>(+7 more, see experience.json) | 3 | 3 | high | L |
| `bento-profile-grid` | layout-page-template | `src/components/racing/profile/bento.tsx`<br>`src/components/racing/profile/profile-masthead.tsx`<br>`src/components/racing/profile/profile-hero.tsx`<br>`src/components/racing/profile/blocks.tsx`<br>`src/components/racing/profile/expandable-row.tsx`<br>`src/components/racing/profile/profile-skeleton.tsx`<br>(+2 more, see experience.json) | 4 | 4 | medium | M |
| `ledger-honest-record-ui` | domain-vertical | `src/components/ledger/chips.tsx`<br>`src/components/ledger/record-strip.tsx`<br>`src/components/ledger/method-note.tsx`<br>`src/components/ledger/ledger-skeleton.tsx`<br>`src/components/content/selection-ledger.tsx`<br>`src/components/content/author-record-board.tsx`<br>(+3 more, see experience.json) | 2 | 3 | high | M |
| `silks-engine` | domain-vertical | `src/lib/silks/`<br>`src/components/silks/Silk.tsx`<br>`tests/silks/`<br>`tests/components/silk.test.tsx` | 2 | 4 | high | L |
| `racing-domain-atoms-and-cards` | domain-vertical | `src/components/racing/atoms.tsx`<br>`src/components/racing/card/`<br>`src/components/racing/results/`<br>`src/components/racing/today/`<br>`src/components/racing/board/colours-board.tsx`<br>`tests/components/racing-atoms.test.tsx`<br>(+1 more, see experience.json) | 2 | 4 | high | L |
| `vendored-design-skills` | dev-process-agents | `.claude/README.md`<br>`.claude/skills/impeccable`<br>`.claude/skills/frontend-design`<br>`.claude/skills/taste-skill`<br>`.claude/skills/redesign-skill`<br>`.claude/skills/brandkit`<br>(+4 more, see experience.json) | 4 | 4 | low | S |

## Module notes

Scoring rubric: reuse is 1-5 for usefulness in a different future app; maturity is 1-5 from tests, production evidence and documented lessons; coupling is entanglement with the racing domain; effort is the work to lift the module into Foundry (S under a day, M a few days, L a week or more). No module scores 5 for maturity: the app runs on a synthetic seeded dataset and there is no evidence of real-user production traffic, though the primitives are covered by unit tests, an axe e2e gate in light and dark at mobile and desktop widths, and a budgeted performance spec.

Extraction priorities (highest value first):

1. `design-tokens-turf-paper` plus `theme-switcher-prepaint` plus `font-pipeline-selfhost`. The token sheet is the strongest asset: layered, measured, dark at parity, and documented. Lift as a template with the semantic alias names frozen (`--paper`, `--surface`, `--ink`, `--brand`, `--accent`, `--line`, `--focus-ring`, status pairs) and the racing ramps moved into an optional "domain ramps" file. Replace the `stridez-*` keys and the `--sz-` prefix with a generator placeholder. Merge the two ThemeToggle implementations while lifting.
2. `ui-core-primitives`, `ui-form-field-kit`, `ui-overlay-system`, `ui-navigation-primitives`, `ui-table-primitive`, `ui-toast-system`, `ui-feedback-states`. These are low-coupling and consistently built. Needed upgrades during extraction: collision-aware popover and tooltip positioning, optional custom listbox, date picker, sortable table, and a validation adapter for Field (zod is already a dependency). Translate the few hard-coded sr-only words through the i18n catalogue.
3. `app-shell-consumer`, `page-scaffold-header-section`, `pwa-offline-install`, `error-and-lost-pages`. Single-source navigation, safe-area aware tab bar, and the offline plus install flow are directly reusable. Parameterise `BRAND`, `NAV_ITEMS`, the non-transactional statement, the DPDP grievance contact, and storage keys.
4. `dataviz-svg-foundation` plus `dataviz-series-charts`. A no-dependency SVG chart kit with screen-reader description generators is rare; generalise `RatingCurve` into a line chart with absent-value breaks and provisional styling, `FormSpark` into micro-bars, `LedgerBadge` into a donut. `SplitsMatrix` is a generic heat matrix hiding behind racing names.
5. `a11y-perf-gate-tooling`. The axe helper that demands a written reason for every allowance and reports dead allowances, the animation-settling wait (D13), pixel-composited hero contrast (D17), the bundle budget and the web-vitals spec are process assets that transfer to any Next app.
6. `i18n-locale-catalogue` and `formatting-time-money-helpers`. Lift the catalogue mechanism (flat keys, plurals, review gating, fallback) and the Indian number and IST helpers; fix the copy-file bypass.
7. `auth-form-ui`, `search-ui-surface`, `ops-console-kit`, `editorial-longform-kit`, `premium-pricing-surface`: medium coupling surface kits; useful as starting templates for sign-in, search, admin, long-form docs, and pricing.
8. Racing-specific modules (`silks-engine`, `racing-domain-atoms-and-cards`, `dataviz-racing-exhibits`, `ledger-honest-record-ui`, `broadsheet-front-page-template`, `bento-profile-grid`) are best used as worked examples and as patterns: procedural identity glyphs, one-dark-object-per-screen, ruled blocks over boxes, honest-record chips.
9. `vendored-design-skills` are upstream third-party agent skills copied into `.claude/` (impeccable v4.1.2 with an anti-pattern detector and four agents, plus taste, redesign, brandkit, minimalist, soft, output and frontend-design skills). They are not authored by the repo owner; carry only as dev tooling with upstream attribution.

Dependencies to carry for the UI layer: `tailwindcss ^4.1`, `@tailwindcss/postcss ^4.1`, `class-variance-authority ^0.7.1`, `clsx ^2.1.1`, `tailwind-merge ^3.0.0`, `next 15.5.23` (font loader, `<Link>`), `react ^19.2.0`; `zustand ^5.0.2` only if the toast store is lifted as is; testing: `vitest ^4.1.11`, `@testing-library/react ^16.3.2`, `@playwright/test ^1.50.0`, `@axe-core/playwright ^4.13.0`.

Risks when lifting: Server/Client boundary is real (57 files carry `'use client'`, 33 under `src/components`); Tailwind v4 specifics (`@theme inline`, `@custom-variant`, `interpolate-size`, scroll-driven animations) need a modern browser baseline; the design gallery is a bespoke page (not Storybook) and should be paired with the extracted modules as their living docs.

## Coverage

Examined directly (read and, where noted, run):

- Styles and tokens: `src/styles/tokens.css`, `src/styles/globals.css`; fonts `src/fonts/` and `scripts/build-fonts.mjs`, `scripts/check-font-features.mjs`.
- UI kit: all 37 files in `src/components/ui/`; icons `src/components/icons/`; shell `src/components/shell/` (17 files); providers `src/components/providers/`; `src/components/not-found/`.
- Media and motion: `src/components/media/`, `src/lib/media/`, `scripts/build-media.mjs`, `scripts/generate-icons.mjs`.
- Data viz: `src/components/dataviz/` (8 files), `src/lib/dataviz/`.
- Silks: `src/components/silks/`, `src/lib/silks/` (1645 lines).
- Racing domain UI: `src/components/racing/` (atoms, card, board, profile, results, today), front page `src/app/(main)/_home/`.
- Surface kits: `src/components/account/`, `premium/`, `search/`, `ledger/`, `content/`; `src/app/ops/` UI, `src/app/methodology/`, `src/app/design/`, `src/app/offline/`, error and not-found files, `src/app/manifest.ts`, `public/sw.js`, `public/icons`.
- Copy, i18n, formatting: `src/lib/i18n/`, `src/lib/format.ts`, `src/lib/time.ts`, `src/lib/brand.ts`, `src/lib/utils.ts`, `src/lib/cache.ts` (TTL context only), `ci/content-guard.ts`, `ci/denylist.ts` (voice rule only).
- Tests relevant to experience: `tests/components/` (16 files), `tests/dataviz/` (16), `tests/shell/` (8), `tests/i18n/`, `tests/silks/`, `tests/media/`; e2e `a11y.spec.ts`, `perf.spec.ts`, `pwa.spec.ts`, `helpers/a11y.ts`; scripts `a11y-check.mjs`, `hero-contrast.mjs`, `check-bundle-budget.mjs`.
- Docs: `README.md`, `docs/prd.md` (sections 1 to 8), `docs/decisions.md` (D1-D25, open questions Q1-Q8), `docs/BUILD_CONTRACT.md`, `docs/pwa.md`, `.claude/README.md`.
- Run live: scratch copy of the tracked files in the session scratchpad (stridez repo untouched), `npm ci --ignore-scripts` (548 packages), `npm run bootstrap`, `npm run build` (shared first-load JS 103 kB; `/premium` 128 kB; `/races/[slug]` 126 kB; `/methodology` 117 kB), `next start` on a private port, Playwright probe and six screenshots.

Skipped on purpose (not part of the experience lens; a platform or domain-logic survey covers them): `src/lib/{seed,ingestion,ai,db,billing,canon,accounts,racing,content,notify,entitlements,ratings,search}` logic, `src/app/api/`, `drizzle/`, `fixtures/clubs`, backend test directories (`tests/seed`, `tests/ingestion`, `tests/billing`, `tests/db`, `tests/ai`, ...), `deployment` and `evals` scripts. `.claude/skills/*` (164 files under `impeccable`) were inventoried through `.claude/README.md` and directory listings, not read file by file, because they are vendored upstream content.

Not verified: the exact grep for emoji did not run to completion (locale limit), so "no emoji in UI" rests on the product rule, the icon set, and the six screenshots; the below-fold blank section noted in Inconsistencies; the Hindi UI was not rendered because the `locale_hi` flag is off by default.
