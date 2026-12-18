# gmblr: experience survey (visual and interaction layer)

Repo: `/home/user/gmblr` (read-only). Surveyed 2026-12-14 on the checked-out tree. Lens: EXPERIENCE only (design language, tokens, components, layouts, UX patterns, copy, localisation). Backend, data, deploy and test infrastructure are covered by the platform lens in `platform.json` in this directory.

What the product is: gmblr is a horse-racing information PWA for the Mysuru (Mysore) racecourse. It is explicitly "racing information only, not a betting service". It ships **two UI surfaces in one Vite bundle**, selected in `src/main.tsx` by the `view` query parameter:

- `/?view=demo` renders `src/App.tsx` (1,761 lines, one component, fictional "Sample Plate" data from `src/demo.ts`, CSS in `src/styles.css`, 2,345 lines). This is the design-system-rich surface: 8 screens, rail and bottom nav, Simple and Expert modes, English and Kannada.
- `/` (default) renders `src/ResearchView.tsx` (1,794 lines, real race desk fed by a JSON API, CSS in `src/research.css`, 1,354 lines). This is the production surface and it is single-page, English only.

Stack as installed: React ^19.3, TypeScript ^6.0.2, Vite ^8.3 (8.3.0 installed), lucide-react ^1.45.0, @fontsource/manrope ^5.3.0, @fontsource/noto-sans-kannada ^5.3.0, vitest ^5, @playwright/test ^1.63, @axe-core/playwright ^4.13. Styling is three plain CSS files (`styles.css`, `research.css`, `notice.css` 25 lines). No Tailwind, no CSS-in-JS, no component library, no chart library, no router.

How this was measured: every CSS file and both view components were read in full; `DESIGN.md`, `PRODUCT.md`, `index.html`, `public/*.html`, `docs/product/*`, `docs/research/participant-study.md` were read; counts (colours, sizes, radii, media queries) come from grep over the three CSS files; contrast ratios were computed with a WCAG 2.x relative-luminance script; rendered sizes (px) were measured in Playwright against a built copy served by `vite preview` (desktop 1440, phone 390, and the demo in large-type mode). The race desk could not be rendered with live data in this sandbox (no API), so its real-data look is taken from the 6 screenshots the platform lens already saved. Where a number is computed rather than read from source, the text says "computed" or "measured".

Screenshots already in `shots/` (saved by the platform lens; the 6-file limit was already reached, so none were added): `shots/demo-today-desktop.png`, `shots/demo-today-mobile.png`, `shots/demo-expert-desktop.png`, `shots/racedesk-desktop.png`, `shots/racedesk-mobile.png`, `shots/about.png`.

## Design language

### Direction in one paragraph

DESIGN.md names it "approved sports utility direction, operate mode": a warm off-white canvas (`#f5f4ef`), white paper cards, near-black ink (`#202820`) with a green-grey cast, one strong cobalt (`#1649d8`) for every primary action, and amber (`#80521a` on `#fff2da`) reserved for uncertainty, waiting or incomplete data. It reads as a quiet printed racecard or utility app, not a gambling product. There are no photographs, gradients, casino effects, glossy shadows or invented real-world data. Identity of a horse is carried by a coloured number tile (the saddlecloth number) instead of a photo, because "no unverified horse likenesses" is a brand commitment in PRODUCT.md.

### Audience and what it forces

Racegoers at noisy, bright courses, including Kannada and English speakers with limited literacy (PRODUCT.md "Users"). The design consequences are all visible in code: light-only theme chosen for outdoor glare (`<meta name="color-scheme" content="light">` in `index.html:10` and `:root{color-scheme:light}`), 56px primary controls and 44px minimum targets, a "Simple" density mode with 20px key sentences, a "Larger text" preference that scales the root font to 125%, natural-frequency wording ("28 in 100"), a spoken version of the key facts ("Hear this race"), tabular numerals for every figure, WCAG 2.2 AA as a stated target and an explicit 200% text-scale test.

### Principles (traceable to DESIGN.md, PRODUCT.md and code comments)

1. One dominant answer per screen, one clear next action (a single `.primary` button per card).
2. Uncertainty first: limits and caveats are written before numbers ("A few races say very little. Do not read this as a track record.").
3. Never colour alone: every status chip, banner and meter carries an icon and a sentence.
4. Honest state: stale, offline, delayed, unconfirmed and demo states are always visible (sticky amber bar, DEMO chip, tab-title prefix).
5. Disabled things explain themselves (blocked primary button plus a sentence saying what to do).
6. Stable navigation: same four destinations in the same place on every width; bottom nav sits in normal flow so nothing is hidden behind it.
7. Plain words: sentence headlines ending with a period, practice vocabulary ("example amount", "practice plan"), banned advice vocabulary enforced by a test.
8. Static weight, no motion: the only animation is a 0.15s colour transition on buttons; there are no keyframes.

### What is deliberately absent (do not invent when reusing)

Dark mode; shadows (one soft shadow on the preferences dialog only); gradients (except the scroll-edge fades on the race strip); photography; illustration beyond a decorative 3-ellipse track drawing (`.track-art`, `aria-hidden`); charts (only native `<progress>` and a 5px bar); tooltips; toasts; modals other than one native `<dialog>`; animation; avatars or user accounts (the "GM / Preview workspace" chip in the demo rail is a placeholder).

### Fit for Foundry

The visual system is small, calm and unusually well-justified. It is a strong seed for an "accessible utility" preset (warm canvas, one primary hue, amber for caution, 56/44px targets, large-type preference). It is not a general-purpose design language: it has no semantic success/danger palette, no type scale, no spacing scale, no dark theme, and only one-and-a-half component families (buttons, fields, cards, banners, lists). The tokens and patterns are worth extracting; the CSS files themselves are not reusable as-is (see Inconsistencies).

## Tokens

All values below are literal values from the stylesheets unless marked "computed" (contrast, derived rem to px) or "measured" (Playwright on a built copy). Root font size is `100%` (16px); `html.large-type` sets `125%` (20px), so every rem value scales by 1.25 in "Larger text".

### Design-token baseline (the only CSS custom properties in the repo)

| Token | Value | Defined at | Notes |
|---|---|---|---|
| `--blue` | `#1649d8` | `src/styles.css:7` | Primary action, links, focus ring, active nav. Used 32 times as `var(--blue)`. |
| `--ink` | `#202820` | `src/styles.css:8` | Body text, headings (also literal in `:root{color}`); 9 `var(--ink)` uses. |
| `--muted` | `#5c655f` | `src/styles.css:9` | Secondary text. 64 `var(--muted)` uses. |
| `--line` | `#e2e5df` | `src/styles.css:10` | Hairline divider and card border (decorative only; 1.27:1 on white). 35 `var(--line)` uses. |
| `--paper` | `#fff` | `src/styles.css:11` | Card and control surface. |
| `--canvas` | `#f5f4ef` | `src/styles.css:12` | Page background. |
| `--side` | `232px` | `src/styles.css:13` | Rail width. `195px` at max-width 1200, `176px` at max-width 1000. |
| `--control-border` | `#767f78` | `src/research.css:6` (scoped to `.research-shell`) | Boundary of fields and selects on the race desk; 3:1 non-text contrast floor. |

`src/notice.css` re-declares the same colours as `var(--x, fallback)` so the notice works in any shell. `index.html:42-57` and `public/about.html:21-29`, `public/404.html:16-23` hard-code the same five colours inline.

Reality check: the same CSS also contains **81 distinct 6-digit hex literals** (counted, case-folded) plus `#fff`, so the eight variables cover only the hero colours.

### Colour

| Role | Value | Where (file:line or selector) | Contrast (computed) |
|---|---|---|---|
| Canvas | `#f5f4ef` | `:root` background (styles.css:4), manifest `background_color` | ink on canvas 13.76:1; muted on canvas 5.48:1 |
| Paper (surface) | `#ffffff` | `.panel`, `.race-card`, inputs, desk header | ink on paper 15.15:1 |
| Ink | `#202820` | body, headings | see above |
| Muted | `#5c655f` | ledes, labels, meta | 5.48:1 on canvas (AA) |
| Primary (cobalt) | `#1649d8` | `.primary`, `.research-hear`, links, focus ring, active nav, `<meta theme-color>` | white on cobalt 7.05:1 |
| Primary hover | `#103bad` | `.primary:hover` (styles.css:702) | white on it 9.33:1 |
| Primary pressed | `#0e3399` | `.research-hear:active` etc. (research.css:20) | 10.76:1 |
| Info surface | `#eaf0ff` / `#e9eefc` | `.onboarding`, `.audio-playing`, `.research-notice` | ink on `#eaf0ff` 13.28:1, on `#e9eefc` 13.06:1; cobalt on `#eaf0ff` 6.18:1 |
| Info border | `#d7e1fa` | `.onboarding` (styles.css:944) | decorative |
| Warning surface | `#fff2da` | `.demo-banner`, `.notice`, `.draft-note`, `.race-status.warning`, `.research-connection` (7 uses) | n/a |
| Warning text | `#80521a` (also `#6b4310`, `#7a4c12`, `#704715`, `#793916`, `#6b3410`) | amber text on `#fff2da` | `#80521a` 6.04:1; `#6b4310` 7.79:1 |
| Warning border | `#e6cf9f` | `.demo-chip`, `.demo-banner` border | decorative |
| Sage context surface | `#e9eddf` | `.track-art span`, tiles, status strip | n/a |
| Rail and top bar | `#fafbf7` | `.sidebar`, `.topbar` | n/a |
| Control border (desk) | `#767f78` | fields, selects, `.research-controls` | 4.14:1 on white, 3.76:1 on canvas |
| Control border (demo) | `#cdd5c5` | `.field input/select` 1px (styles.css:1313) | **1.51:1 on white, fails WCAG 1.4.11 (3:1)** |
| Secondary button border (demo) | `#d8ddd2` | `.secondary` (styles.css:709) | 1.38:1, fails 1.4.11 |
| Hairline | `#e2e5df` | `--line` | 1.27:1 (decorative) |
| Success dot | `#297648` | `.research-dot` connected indicator (research.css:287) | 5.56:1 on white |
| Error text | `#8b3a1c` | blocking reason line (styles.css:1355, `!important`) | 7.72:1 on white |
| Footer text | `#67715f` | demo footer (styles.css:930) | 4.65:1 on canvas |
| Track art | `#5e7451` on `#e9eddf` | decorative label | 4.31:1 (decorative) |
| Dialog backdrop | `rgb(32 40 32 / 0.35)` | `dialog.preferences::backdrop` | n/a |

Categorical identity colours (used only as number-tile backgrounds with white text; src/demo.ts:17-78 and `.number-tile`): `#1649d8` (7.05:1), `#5e7260` (5.18:1), `#85549a` (5.63:1), `#af632b` (4.52:1), `#507e88` (4.49:1, just below AA for small text, but the numeral is 40px bold), `#9b5b70` (5.09:1). Colour is never the only identifier; the numeral and the name are always present.

Long tail: about 14 near-identical sage greys (`#f1f3ed`, `#f2f4ee`, `#f3f5ef`, `#f4f5ee`, `#f6f7f2`, `#f7f8f3`, `#fafbf8`, `#edf0e9`, `#e7ebe2`, `#e3e8dd`, ...) and six amber text colours are separate literals; none are tokens.

### Typography

| Aspect | Value |
|---|---|
| Families | `"Manrope", "Noto Sans Kannada", sans-serif` (styles.css:2). Boot paint and static pages: `system-ui` inline. |
| Weights loaded | Manrope 400, 500, 600, 700, 800 (`src/main.tsx:3-7`, latin subset); Noto Sans Kannada 400 static (App.tsx:35) and 700 on demand. Measured loaded at runtime on the demo: Manrope 500/700/800 and Noto Sans Kannada 400. |
| Weights used in CSS | 700 (27x), 800 (12x), 750 (9x), 500 (7x), 650 (3x), 600 (1x). 650 and 750 are not loaded; they resolve to 700 and 800. Base weight 500 on `:root`. |
| `font-synthesis` | `none` (never fake bold/italic, important for Kannada). |
| Numerals | `font-variant-numeric: tabular-nums` on figures; the PRD requires it for races and quantities. |
| Root size | 16px; 20px with `.large-type`. |
| Scale | **None.** About 70 distinct `font-size` values. Most used: 0.8125rem (38x, 13px), 0.875rem (30x, 14px), 1rem (22x), 0.75rem (20x, 12px), 0.9rem (10x), 1.25rem (9x), 1.125rem (8x), 1.5rem (7x), 1.375rem, 0.9375rem, 0.8rem, `max(1rem,16px)` for inputs, 2rem, 1.8rem. |
| Display sizes (measured, demo) | h1 42.4px / weight 700 / letter-spacing -1.48px at 1440; 28px at 390. `.chance` figure 45.6px (2.85rem, weight 750 to 800). `.number-tile` numeral 40px in a 68x76 tile. |
| Body-ish sizes (measured, demo) | `.primary` 13.92px (0.87rem) in Expert mode, 18px in Simple mode; nav buttons 13.92px; bottom-nav labels 12px; Simple mode key sentences 20px; language chooser buttons 12.32px (too small for the audience). |
| Line height | 1.6 (12x), 1.5 (7x), 1.7, 1.4, 1.35, 1.45, 1.65, 1.55, 1.3, 1.25, 1.23, 1.2, 1.1; static pages 1.6 |
| Letter spacing | negative on large headings (-1px 7x, -2px, -1.5px, -0.035em, -0.04em), +1px to +1.5px on uppercase eyebrows (`.research-eyebrow` 0.75rem/800/1.5px); `[lang=kn]` resets to normal. |
| Min input font | `max(1rem, 16px)` so iOS never zooms (3 places). |

### Spacing, sizing and touch targets

There is no spacing scale; paddings are literal px (`15px 19px`, `30/24/20`, `24px` gaps, 8/11/12 gaps). Target sizes are the real system:

| Size | Count (min-height) | Use |
|---|---|---|
| 56px | 13 | `.primary`, `.secondary`, field inputs and selects, bottom-nav buttons, error-boundary Reload; PRD "56px primary controls" |
| 48px | 15 | desk controls, summaries, selects |
| 44px | 18 (+ `line-height:44px` links) | text buttons, icon buttons, jump pills, tabs, site-notice links; WCAG 2.2 target-size floor |
| 54px | 2 | nav buttons |

Layout widths: rail `--side` 232 / 195 / 176px; desk main `max-width: 1220px` (research.css:112); static pages 44rem measure; context rail 270-310px; notice and about 44rem; dialog `max-height` 100dvh.

### Radius

Radii in use: 10px (15x), 12px (12x), 8px (11x), 50% (6x), 6px (5x), 20px (5x), 7px (4x), 9px (3x), 5px (2x), 4px (2x), 22px (2x), 14px (2x), 70px (1x, decorative). Demo cards 14, panels 12, buttons 8; desk cards 20, controls 10. Reconcile to a 3-step scale (8, 12, 20) when reusing.

### Shadow, elevation and z-index

Exactly one box-shadow in the repo: `0 12px 35px #20282020` on `dialog.preferences` (styles.css:989). Everything else is flat with a 1px border. z-index values: 5, 20, 25, 40, 100 (one use each; sticky bars and dialog); ad hoc, not a scale.

### Borders

1px `--line` hairlines around cards and list rows; 1px `#cdd5c5` field border in the demo (1.51:1) versus 1px `--control-border` `#767f78` on the desk; 3px cobalt `:focus-visible` ring with 4px offset; `.button-trailing` 1px divider `#6e8beb` inside primary buttons.

### Motion

`button { transition: background .15s, color .15s, box-shadow .15s }` is the only transition. Pressed feedback is `filter: brightness(.96)` on hover (hover-capable devices only, `@media (hover: hover)`), `.9` on `:active`. `prefers-reduced-motion: reduce` blanket-disables transitions and `scroll-behavior` with `*`. Race strip uses `scrollTo({behavior: smooth})` unless reduced motion. No keyframes, no spinners (loading is text).

### Breakpoints

`min-width 1550`; `max-width 1200` (rail narrows), `1000` (two-column grids collapse, rail narrows again), `760` (demo goes mobile: rail to bottom nav), `700` (desk goes phone; also the `usePhone()` hook), `480`, `380`, `340`, `320` (desk nav); `min-width 701 and max-height 520` (landscape phone), `max-height 520`, `max-width 760 and max-height 480`; `hover: hover`, `hover: none`, `display-mode: standalone`, `prefers-reduced-motion`. All in px, so the 125% root scaling does not change layout breakpoints. Demo (760) and desk (700) disagree.

### Density modes

| Mode | Where | Effect |
|---|---|---|
| Simple (default, `html.simple-mode`) | demo | key sentences 20px (`.probability-copy`, `.decision p`, `.panel > p`, `.confirm-row`, `.form-summary`), `.primary` 18px, 2 runners shown |
| Expert | demo | full runner list and evidence on the same payload |
| Larger text (`html.large-type`) | demo preference, honoured on desk | root 125% |
| Desk "Show evidence" | desk | reveals scorecard, meters, provenance |
| Phone landscape | both | `max-height: 520px` profile drops secondary notes, scrolling rail |

### Icons

lucide-react 1.45.0 only, imported by name. Demo: ArrowLeft, ArrowRight, AudioLines, BookOpen, Check, CheckCircle2, ChevronRight, CircleHelp, Clock3, Flag, Headphones, History, House, Info, Layers3, ListFilter, Pause, Play, Search, Settings2, ShieldCheck, SlidersHorizontal, Volume2, WifiOff, X (25). Desk: ArrowUpRight, Flag, RefreshCw, ShieldCheck, WifiOff. Sizes 21px (nav), 18-24px elsewhere; always paired with text or an aria-label. The PWA icon (`public/icon.svg`, rendered to 192/512/maskable/apple/1200x630 OG by `scripts/render-icons.mjs`) is a "G" glyph, not the in-app Flag mark.

### Dark mode

None, by design. `color-scheme: light` is declared in HTML, CSS and meta. No `prefers-color-scheme`, `forced-colors` or `prefers-contrast` queries exist.

## Theming mechanism

- **Mechanism**: plain CSS custom properties on `:root` (`src/styles.css:1-15`) and `.research-shell` (`src/research.css:1-7`). No theme provider, no Tailwind config, no CSS-in-JS, no build-time token generation.
- **Runtime switches** are class names on `<html>`: `large-type` (Larger text, toggled in an effect at `App.tsx:239-248`) and `simple-mode` / `expert-mode` (density). Language is not a class; it is the `lang` attribute on individual text runs (see Localisation).
- **Persistence**: `localStorage` keys `gmblr-language` ("en" or "kn"), `gmblr-large` (JSON boolean), `gmblr-follow`, `gmblr-onboarded`, `gmblr-demo-plans`. The shared reader `savedPreferences()` in `src/preferences.ts` is deliberately kept outside both views so the loading shell and the desk can honour the Larger-text and Kannada choices without importing the demo.
- **Per-view CSS**: both stylesheets are imported statically (main.tsx), so the desk page also downloads the entire 2,345-line demo stylesheet (roughly 95% unused on that surface). A theme change must touch `styles.css`, `research.css`, `notice.css`, inline boot CSS in `index.html:42-57` and two static pages.
- **What is not themeable**: brand colour, radius or density cannot be changed by overriding one file; 81 hex literals bypass the variables. To re-theme for another brand, first convert literals to the 8 variables plus new semantic tokens (see module `css-custom-property-token-baseline`).
- **Boot and static pages** do not use the stylesheet at all; they carry inline copies of five colours and `system-ui`, and the server allows them through CSP style hashes.

## Component inventory

There is no shared React component library; most components are CSS classes with inline JSX inside the two view files. Generality is a 1-5 judgement of how reusable the component is outside racing (5 = lift as is).

| Component | Path | Props / API | States and a11y | Deps | Generality (1-5) |
|---|---|---|---|---|---|
| App (demo shell and 8 screens) | src/App.tsx:102-1754 | No props. One function component, about 25 useState hooks; screens `today, advice, quote, plan, record, profile, horses, evidence`; scenarios `normal, delayed, stale, withdrawn, offline, started` | role=status live region (1744-1751), focusHeading() after nav, aria-current nav, native dialog | lucide-react, demo.ts, domain.ts, speech.ts, preferences.ts | 1 |
| Back link | src/App.tsx:1755 | `Back({onClick})` | Text button with ArrowLeft, 44px | lucide-react | 4 |
| Brand lockup | src/App.tsx (rail and top bar), src/styles.css:185-207; src/ResearchView.tsx header, src/research.css:50-111 | No props. Demo: 34px ink-coloured (`#202820`) rounded tile holding a 23px Flag, wordmark 1.65rem/800/-1.5px with a blue dot pulled back by `margin-left:-9px`. Desk: bare Flag, wordmark 1.625rem/800/-1px, blue dot span with no pull-back, so the 8px flex gap shows as 'GMBLR .' | Decorative icon aria-hidden; wordmark is text | lucide-react (Flag) | 3 |
| Rail nav | src/App.tsx:429-484; src/styles.css:166-327 | nav items `{id,label,icon}`, `current(id)` | aria-current=page, 54px buttons, dot marker, bottom block with preview note, Preferences button, profile chip | lucide-react | 4 |
| Bottom nav | src/App.tsx:1732-1743; src/styles.css:1597-1755 | same items as rail | aria-label 'Mobile navigation', 56px, in normal flow (sticky), labels wrap; 12px label text | lucide-react | 4 |
| Top bar and DEMO chip | src/styles.css:299-338; src/App.tsx top bar | No props | Chip shows at every width; mobile shows brand and settings icon-button | lucide-react | 3 |
| Demo banner | src/App.tsx:486-501; src/styles.css:349-387 | No props; text from scenario | Sticky amber bar with safe-area padding; sr text mirrors via live region | lucide-react (Info) | 4 |
| Notice (dismissible) | src/App.tsx:599-654; src/styles.css:1032-1062 | message, optional action | Amber, 44px dismiss X; no role (announced via say()) | lucide-react (X) | 4 |
| Draft note (unreviewed Kannada) | src/App.tsx:84 (copy const); src/styles.css:1067-1079 | Shown whenever language=kn | Amber note, English and Kannada text | none | 4 |
| Language chooser card | src/App.tsx:655-689; src/styles.css:942-971 | onChoose(language) | Two buttons, shown until chosen; button text 12.3px (measured) | domain.ts hasChosenLanguage | 3 |
| Preferences dialog | src/App.tsx:539-597; src/styles.css:972-1024 | open state, language select, large-type and follow checkboxes | Native dialog showModal, backdrop click closes, heading focus on open, 100dvh scroll | preferences.ts | 4 |
| Page title block | src/styles.css:393-409; src/App.tsx per screen | h1, lede, optional CTA, mode toggle | Wraps; lede hidden on phones | none | 4 |
| Mode switch (Simple/Expert) | src/App.tsx:706-713; src/styles.css:410-421 | mode state | Button with aria-pressed; label shows current mode | none | 4 |
| Meeting strip and race tabs | src/App.tsx:716-750; src/styles.css:426-488 | meeting meta, race list, selected race | Six-column grid of toggle buttons with aria-pressed | demo.ts | 3 |
| Race card (demo) | src/App.tsx:753-851; src/styles.css:494-558 | race, scenario, mode | Header, status strip (amber when blocked), chance, decision, runner rows, footer help button | demo.ts, lucide-react | 2 |
| Status chip and strip | src/styles.css:543-561, 856-867 | clock icon plus time or state text | Text always present | lucide-react (Clock3) | 4 |
| Number tile | src/App.tsx:355-362; src/styles.css:581-599 | `(horse, small?)`, background from horse.color | Numeral is text; 68x76 / 44x48 / 84x94 | demo.ts colours | 4 |
| Chance and scale | src/App.tsx:782-809; src/styles.css:610-645 | probability value | 45.6px figure, 5px aria-hidden bar, natural-frequency sentence beneath | domain.ts | 4 |
| Decision callout | src/styles.css:651-678; src/App.tsx:810-851 | icon, sentence, primary button | Simple mode raises text to 20px | lucide-react | 4 |
| Button set (.primary .secondary .text-button) | src/styles.css:685-726 | className variants; `.hear-compact`, `.hear-card`, `.button-trailing` | 56px/44px, aria-disabled style, hover only on hover:hover, active darken | none | 5 |
| Icon button | src/styles.css:1025-1031 | 44x44, aria-label required | Used for settings, notice dismiss, footer help | lucide-react | 5 |
| Form field | src/styles.css:1300-1340 | label above, input/select/checkbox, `.field-help` | 56px, 16px min font, aria-invalid/aria-describedby, checkbox 22px accent-color | none | 5 |
| Amount presets | src/styles.css:1359-1376 | auto-fit grid of 54px chips | Selected state with border and weight | none | 3 |
| Facts / payoff lists | src/styles.css:1280-1299, 1377-1397 | dl with dt/dd rows | Tabular numerals, 1.8rem payoff amounts | none | 4 |
| Registry list and row | src/styles.css:1168-1201; src/App.tsx:1080-1116 | rows of tile, name, meta, chips, chevron | Whole-row button, 12px-radius clipped list, inset focus offset hack | demo.ts | 4 |
| Search field (demo) | src/styles.css:1144-1160; src/App.tsx:1065-1134 | text input, results list | 56px, status text | none | 3 |
| Form chips and timeline | src/styles.css:1202-1270 | last-five run tiles | 32x34 chips; winner tint; ordinal suffix | none | 2 |
| Record tabs and rows | src/styles.css:1398-1413, 1460-1493; src/App.tsx:1513-1584 | static span 'tabs' plus list of practice plans | Tabs are NOT role=tab (static label) | localStorage plans | 2 |
| Gate rows | src/styles.css:1509-1544; src/App.tsx:1585-1687 | numbered circle, title, status text | Status in words | none | 3 |
| Empty state | src/styles.css:1414-1459 | icon, h2, paragraph, one action; illustrated variant | Max 440px copy | lucide-react | 5 |
| Day note and track art | src/styles.css:798-849; src/App.tsx:897-940 | decorative 3-ellipse drawing plus next-race note | track-art aria-hidden | none | 2 |
| Scenario simulator | src/styles.css:895-928; src/App.tsx:1688-1722 | select of 6 scenarios | Labelled select, footer-level | demo.ts | 3 |
| SiteNotice | src/SiteNotice.tsx:11; src/notice.css | `{source?: boolean}` | section with tagline, not-a-betting-service, helpline, optional source note; 44px links | copy.ts | 4 |
| LoadBoundary and EnglishOnly | src/main.tsx:29-93 | error boundary; Suspense fallback; English-only note for Kannada visitors on the desk | role=alert, 56px Reload button | preferences.ts | 4 |
| ResearchView (desk shell) | src/ResearchView.tsx:139-655; src/research.css:50-460 | No props; polls `/api` with ETag, URL sync, follow toggle | Header, notice, status bar, controls, jump nav, race strip, card, footer | research.ts, copy.ts, lucide-react | 1 |
| Venue picker | src/ResearchView.tsx:475-502; src/research.css:193-260 | native `<details>` with select and submit | One chevron convention; 44-48px | research.ts | 4 |
| Connection bar | src/ResearchView.tsx:432-461; src/research.css:261-289 | state loading/connected/offline/error + last updated | Always mounted live text; sticky amber when not live | lucide-react (WifiOff) | 4 |
| Jump nav | src/ResearchView.tsx:577-595; src/research.css:344-367 | [id,label][] | 44px pill links, focus on target, no fragment written | none | 4 |
| Race strip | src/ResearchView.tsx:596-627; src/research.css:376-418 | races list, current index | aria-current, edge-fade gradients, centred scroll, 700px swaps rail for strip | research.ts centredInStrip | 4 |
| RaceCard (desk) | src/ResearchView.tsx:1258-1794; src/research.css:420-460, 561-1005 | race, forecast, book, observedAt, connection, expert flags | Hear this race, place terms, runners, quote, evidence, results; 540 lines | research.ts, domain.ts, speech.ts | 1 |
| Runner rows | src/ResearchView.tsx:910-935, 1536-1600; src/research.css:561-695, 786-809 | name, chance columns, 'N in 100', details lines | ol of flex rows; metrics drop under the name on phones | research.ts | 3 |
| Quote check panel | src/ResearchView.tsx:1644-1750; src/research.css:609-656 | runner, market, notation, price inputs | aria-invalid + described-by, 'could not be read' messages | domain.ts | 2 |
| ResultBlock | src/ResearchView.tsx:678-762; src/research.css:839-898 | race with result | Position column, notes for withdrawn/no placing, provisional vs official | research.ts | 2 |
| EvidencePanel and ScorecardPanel | src/ResearchView.tsx:773-908; src/research.css:899-1005 | scorecard, evidence rows | Caution before numbers, `<progress>` meters, auto-fit dl grid | research.ts | 3 |
| HistoryPanel | src/ResearchView.tsx:1148-1254; src/research.css:1006-1053 | horse id | aria-expanded toggle, lazy fetch, own loading/error | research.ts | 3 |
| HorseSearch | src/ResearchView.tsx:1033-1146; src/research.css:696-765 | `{announce}` | role=status text, min 2 chars hint, AbortController | research.ts | 3 |
| SourceText, Facts, RecentRuns, RecordLine | src/ResearchView.tsx:100-127, 945-980 | text strings | Link-ify provenance, wrap-safe separators | none | 3 |
| StopAudio and Hear control | src/ResearchView.tsx:984-998, 1308-1374; src/research.css:459-481 | speak state, language | Focus returns to trigger; 4s watchdog; no-voice fallback | speech.ts | 4 |
| Follow toggle and ended note | src/research.css:320-343; src/ResearchView.tsx:540-575 | checkbox 'Follow the current race' | 44px label, explanatory sentence changes with state | none | 3 |
| Footer | src/research.css:1080-1093; src/ResearchView.tsx:649-653 | SiteNotice source | safe-area padding | SiteNotice | 4 |

## Layouts and page templates

### Page templates that exist

| Template | Files | Structure | Responsive behaviour |
|---|---|---|---|
| Demo app shell | `src/App.tsx:429-484`, `styles.css:166-327` | fixed left rail (232px) with brand, 4 nav buttons, preview note, Preferences, profile chip; top bar with DEMO chip and settings; sticky amber demo banner; main column; footer with scenario selector; bottom nav (mobile) | rail 195px at <=1200, 176px at <=1000; at <=760 rail removed, mobile brand and 4-item bottom nav in flow; at max-height 520 rail scrolls |
| Demo "decision" screens (Today, Assessment) | `App.tsx:690-1050` | page-title (h1 + lede + mode switch) over meeting-strip and race-tabs, then `.race-layout` = race card plus 270-310px context rail (day note, track art, next race) | rail drops below card at <=1000; card full width on phones with CTA promoted full width |
| List-and-detail (Horses, Profile) | `App.tsx:1051-1243` | search field and `.horse-list`; profile hero with number tile, form timeline, facts, `.detail-grid` 1.25fr/1fr | single column <=1000 |
| Calculator (Quote, Plan) | `App.tsx:1244-1512` | `.field` stack, amount presets, `.payoff` result, confirm checkbox, blocked primary with reason | one column; inputs 56px |
| Record and Evidence | `App.tsx:1513-1687` | static tab label plus record rows or empty state; evidence gate rows | single column |
| Race desk page | `src/ResearchView.tsx:389-653`, `research.css:50-1354` | white header (wordmark, tagline, nav with the current 'Race desk' label and a link to the sample-data demo), eyebrow plus sentence h1, notice, connection bar, control row (Refresh, venue picker `<details>`), follow toggle, jump nav, races rail + race card, footer with SiteNotice | `max-width:1220px` main; at <=700 races become a horizontal strip, lede and icon hidden, details collapse, runner metrics drop under name |
| Static public pages | `public/about.html`, `public/404.html` | system-ui 18px/1.6, 44rem column, TOC of 44px links, h2 sections, outlined notice card, 56px button | inline CSS, zero JS |
| Boot and failure screens | `index.html:42-77`, `src/main.tsx:39-93` | inline boot paragraph, `<noscript>` message, Suspense fallback, error boundary with Reload | n/a |

### Not present in this repo (do not expect to find)

Auth/login, signup, onboarding wizard (there is one language card), pricing, billing, admin console, settings pages (one dialog only), dashboards, landing/marketing page, data tables with sort/filter/pagination (the PRD asks for a sortable runner table; it is not implemented), kanban, calendar, chat/inbox, file upload, charts, command palette, toasts, tooltips, breadcrumbs.

### Grid and spacing recipe worth keeping

Desktop content width 1220px (desk) with 32px page padding; 24px gaps; cards `padding 24-30px`; 12-14px (demo) or 20px (desk) card radius; stacked sections separated by 24-32px. Phone: 16-20px page padding, 44-56px controls, sticky bars padded with `env(safe-area-inset-*)`.

## UX patterns

Each pattern lists where it lives so a Foundry module can lift it.

1. **Blocked action explains itself.** Primary buttons that cannot act use `aria-disabled` (so they stay focusable) and are tied with `aria-describedby` to a visible sentence naming the missing step (App.tsx:407-426, 1323-1359, 1451-1498). The reason line turns `#8b3a1c` for blocking states.
2. **One persistent live region.** `<div role="status" aria-live="polite" aria-atomic>` mounted for the life of the demo (App.tsx:1744-1751). `say(msg)` clears then sets the text (the desk appends a no-break space) so an identical message is announced again. Notices, scenario changes, navigation and audio state all go through it.
3. **Focus management.** `focusHeading()` moves focus to the new screen's h1 after navigation; the desk makes headings `tabIndex={-1}` and jump links focus their section; `useRescueFocus` (ResearchView.tsx:1016-1031) restores focus to the trigger when the focused element is unmounted (for example Stop audio replacing Hear this race, or a race card replaced when the next race starts).
4. **Native widgets over custom ones.** `<dialog>.showModal()` for Preferences, `<details>/<summary>` for the venue picker and phone-only "Form and records", `<progress>` for threshold meters, `<select>` for scenario/venue/place terms, `aria-pressed` toggle buttons for Simple/Expert and race tabs.
5. **Honest freshness.** The desk connection bar stays mounted and changes words (loading, connected, offline, error); when not live it becomes sticky and amber; `document.title` mirrors the state (`deskTitle`, research.ts:1545-1557); polling backs off from 5s to 60s once a meeting settles, pauses when the tab is hidden, uses ETag/304 and restarts on `online` and `visibilitychange`.
6. **Reserved space, no jumpiness.** `.research-pending` skeleton keeps `min-height:100svh`; the status bar is a fixed-height element; sticky bars are in flow so `scroll-padding` can account for them.
7. **Horizontal strip with fades.** Race list is a vertical rail on desktop and a horizontally scrolling strip on phones with gradient edge shadows (background-attachment trick) and `centredInStrip()` scrolling the current item to the middle (`scroll-behavior` smooth unless reduced motion).
8. **Jump pills without fragments.** In-page links scroll and focus the section but do not write `#fragment` to the URL, so shared URLs stay clean; anchors carry `scroll-margin-top`.
9. **Shareable view state.** `?meeting=&race=&venue=` is read once, validated (prefix and 150-char cap), written back with `history.replaceState` only when it deviates from the followed default, and a stale link falls back to the current meeting.
10. **Progressive disclosure by mode.** Simple shows the answer and two runners; Expert (or "Show evidence" on the desk) shows full detail from the same payload. A button with `aria-pressed` (demo) or a text swap (desk) toggles.
11. **Speech as a first-class path.** "Hear this race" builds a sentence list, picks a voice per language (never English text to a Kannada voice), waits up to 2s for voices, speaks at rate 0.9, shows a visible status line, has a 4s watchdog that converts silent failure into text, offers "Hear in English" when no Kannada voice exists, and "Stop audio" returns focus to the trigger.
12. **Natural-frequency numbers.** Chances read as percent plus "N in 100", with `<1 in 100` as the floor. Return amounts are exact (BigInt in `domain.ts`) and shown per 100.
13. **Search that never fails silently.** Under 2 characters shows a hint; empty results say so; results list is capped and says "The first 100 matches"; each request aborts the previous; failures offer retry.
14. **Language as a run attribute.** `t(en,kn)` wraps Kannada in `<span lang="kn">`; document language stays `en`; Kannada font loads only on demand.
15. **Press feedback.** `touch-action: manipulation`, `-webkit-tap-highlight-color` cleared, `:active` brightness drop, hover effects only under `(hover: hover)`.
16. **Failure screens that speak plainly.** Error boundary (role=alert) with a Reload button, `<noscript>` text, boot paragraph for slow links, 404 page that links back.
17. **Demo clearly separate from real.** DEMO chip, amber banner, `GMBLR demo` title prefix, fictional names, scenario simulator, separate URL, test that the real venue is not named.
18. **Evidence before confidence.** Panels put limits first, show progress toward release floors (500 races, 30 meeting days) as meters, and keep detailed numbers behind "Show evidence".

## Content and copy

### Voice and tone

Plain, short, declarative, no hype, no second-person pressure. Headlines are full sentences with a period (the desk h1 "Understand the field.", demo "A good day to know more.", "Every horse has a story.", "Check the quote.", "See the whole outcome.", "Your record, without guesswork.", "Evidence comes first."). The exception is "Understand the assessment" (no period). Taglines: "Evidence before confidence.", "Better informed. Never certain.", "Know the chance. Understand the uncertainty." Site tagline constant: "Racing information · not a betting service."

### Single-source copy

`src/copy.ts` exports `SITE_TAGLINE`, `NOT_A_BETTING_SERVICE`, `HELP_NOTICE` (includes the Tele-MANAS helpline 14416), `SOURCE_NOTICE`, `WHAT_WE_KNOW`, `ABOUT_PATH`, rendered by `<SiteNotice source?/>` (`src/SiteNotice.tsx`) on every public screen. `public/about.html` repeats the claims and is checked against source by `scripts/verify-server.mjs`.

### Vocabulary rules (enforced)

- Avoid: bet, stake, advice, tip, good-value, breakeven, "considered decisions", "maximum loss", "actual bets", "wait for verified". Enforced by `ADVICE_WORDS = /hear advice|wait for (a )?verified|good-value|breakeven|considered decisions|maximum loss|actual bets/i` in `scripts/verify-browser.mjs:23-24` and by `src/research.test.ts:322`, which asserts spoken text never matches `/stake/i`.
- Use instead: "example amount", "practice plan", "quote", "recorded form", "what we know".
- Demo screens must not name "Mysuru" (except `WHAT_WE_KNOW`); demo data is fictional ("Sample Plate 1", "Silver Thread").
- Empty states say what is missing and the next step; errors say what happened and what to do ("Race service unavailable.").

### Formats

| Thing | Format | Source |
|---|---|---|
| Money | `Intl.NumberFormat("en-IN", INR)` from paise, e.g. `₹260.00` | `App.tsx:85-90`, `ResearchView.tsx:90-99` (two copies) |
| Percent | max 1 fraction digit, `%` attached | `ResearchView.tsx` percent() |
| Dates | "20 Sept 2024, 2:30 pm IST" always with year, venue time zone, never the phone's | `research.ts:460 timestamp` |
| Relative day | today / yesterday / N days ago, from the service clock | `research.ts:497 dayAge` |
| Ordinals | 1st 2nd 3rd 4th, 11-13 handled | `research.ts:1339 ordinal` (duplicated at `ResearchView.tsx:657`) |
| Odds | fractional a/b, mixed "2 1/2", decimal; parsed exactly | `domain.ts` |
| Chance wording | "N in 100"; "<1 in 100" | `research.ts:509 inHundred` |

### Seed microcopy worth reusing

Blocked action: "Tick the box above to confirm you checked the sample details." Evidence caution: "A few races say very little. Do not read this as a track record." Offline: "Offline, may be out of date" (also in the tab title). Search: "No imported horse matches “x”." Audio fallback: "No Kannada voice found. Hear in English." Not-a-recommendation footnote under the quote.

## Localisation

- **Languages**: English (default) and Kannada (`kn`), chosen by the first-run card and Preferences, stored as `gmblr-language`. Locale for formatting is `en-IN` regardless (INR, Indian digit grouping).
- **Mechanism**: no library. `t(en, kn)` in `App.tsx:157-161` returns English text, or `<span lang="kn">` around Kannada text; the page itself stays `lang="en"` so screen readers switch voice only on Kannada runs. A test fails if Kannada glyphs sit under a non-kn lang or English under a kn lang (`scripts/verify-browser.mjs:93-100`, 731-838).
- **Coverage**: partial. The demo translates navigation, screen headlines, the language chooser, Hear-this-race controls and the Kannada draft note. Most body copy is English only. The race desk is English only; a Kannada visitor sees one sentence in each language ("This page is English only." / `ENGLISH_ONLY_KANNADA` in `src/preferences.ts`).
- **Quality gate**: Kannada is an unreviewed draft; a visible draft note appears on every Kannada screen; human review is listed as open in `docs/product/launch-readiness.md`.
- **Fonts**: Noto Sans Kannada 400 is static, 700 loads only when Kannada is chosen; `letter-spacing` is reset to normal for `[lang=kn]` because Latin negative tracking breaks Kannada ligatures; `font-synthesis: none`.
- **Speech**: `planSpeech` never sends English text to a Kannada voice; offers an English fallback; 2s voice-loading wait. Kannada audio is machine/browser TTS, not reviewed recordings.
- **Layout risk**: Kannada labels are longer; "Model & data" wraps to 2-3 lines in the 320px bottom nav (open item). Tests run every screen at 390 and 320 in both languages.
- **Direction and plurals**: LTR only; no pluralisation or message-format library; strings are inline in components (no catalogue, no extraction).

## Inconsistencies

Ordered roughly by impact for reuse.

1. **Token sprawl.** 8 CSS variables versus 81 hex literals, about 14 near-identical sage greys and six amber text colours (`#80521a, #7a4c12, #6b4310, #704715, #793916, #6b3410`). A rebrand cannot be done by editing the variables.
2. **No type scale.** About 70 distinct font sizes, weights 650 and 750 that are never loaded (fall back to 700/800), letter-spacing declared in px then again in em at the end of `styles.css` (lines 2287-2297), page-title `h1` size set three times.
3. **Two design generations.** Demo and desk differ in radius (demo 8/12/14 vs desk 10/20), button classes (`.primary` vs `.research-hear` and `.research-controls button`), identity tile (coloured vs neutral 40px), control border (demo `#cdd5c5` at 1.51:1 vs desk `#767f78` at 4.14:1; DESIGN.md claims the stronger one), brand lockup and mode-toggle labelling (demo shows the current mode "Simple view" with aria-pressed; desk shows the target action).
4. **Non-text contrast failures the axe scan cannot see.** Demo control border 1.51:1 and `.secondary` border 1.38:1 fail WCAG 1.4.11 (3:1) while "0 accessibility violations" is reported.
5. **"20px Simple body" is only on five selectors** (`.probability-copy`, `.decision p`, `.panel > p`, `.confirm-row`, `.form-summary`); nav, labels, rail and the language chooser stay 12-14px (12.32px measured), contradicting the low-literacy audience.
6. **Desk gaps.** No skip link, no Preferences dialog (it honours saved Larger text but cannot set it), `#main` vs `#main-content` ids, and the "GMBLR ." brand gap (flag icon plus an 8px flex gap) visible in the desk screenshot.
7. **Breakpoints diverge** (demo 760, desk 700, usePhone 700) and are px, so the 125% root scaling does not move layout.
8. **Dead weight and leakage.** The desk page loads the whole demo stylesheet (about 95% unused); global element selectors (`button`, `h1`, `svg`) leak between views; `.sr-only` and `.research-sr` are duplicates; six `!important`; duplicated overrides at the end of `styles.css`.
9. **No reusable component layer.** `App.tsx` is a 1,761-line single component with about 25 useState hooks and inline JSX; there is no shared Button, Field, Card or Dialog React component, only CSS classes. `ordinal()` is implemented twice (`research.ts:1339`, `ResearchView.tsx:657`) and the en-IN INR `money()` twice (`App.tsx:85-90`, `ResearchView.tsx:90-99`).
10. **Format drift.** Demo hard-codes "PM" after race times (`App.tsx:746, 767, 935`) while the desk formats dates with Intl in the venue time zone; demo mode button shows the current mode ("Simple view"/"Expert view", `App.tsx:712`), desk shows the action ("Show evidence").
11. **Missing system states.** No `prefers-color-scheme`, `forced-colors`, `prefers-contrast`; reduced motion is a blanket `*` rule; z-index values 5/20/25/40/100 are ad hoc; no "new version available, reload" bar after a deploy; no install guidance; first-visit bytes up 21-32% from five Manrope weights plus the Kannada font.
12. **A11y open items listed by the project itself** (launch-readiness): focus ring clipped by the race-strip scroller (with a `-3px` offset hack on `.registry-row`), 200% browser zoom on narrowest phones scrolling the demo 1-22px sideways, Kannada nav label wrapping at <=320px, stacked banners (notice, onboarding, draft note) pushing content down, `.notice` without a role.
13. **Placeholders that mislead.** "GM / Preview workspace" avatar although there are no accounts; record "tabs" are a static span, not `role=tab`; PRODUCT.md says "six screens" but the app has eight screen ids; PWA icon is a "G" glyph while the app uses the Flag mark.
14. **Docs vs reality.** PRD sortable runner table not implemented; DESIGN.md says Simple body is 20px (see 5); `docs/product/*` says "44 screens, 0 violations" but the 44px target assertion is skipped on desktop and axe does not test non-text contrast.

## Module inventory

47 modules. Full detail (summary, evidence, external, interface, parameterize) is in `experience.json`.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| `css-custom-property-token-baseline` | design-tokens-theme | `src/styles.css:1-15`<br>`src/research.css:1-7`<br>`index.html:42-57`<br>+2 more (see experience.json) | 5 | 3 | low | S |
| `warm-utility-palette-and-contrast-pairs` | design-tokens-theme | `DESIGN.md`<br>`PRODUCT.md`<br>`src/styles.css`<br>+3 more (see experience.json) | 3 | 4 | medium | S |
| `rem-scaled-large-type-preference` | design-tokens-theme | `src/styles.css:14-18`<br>`src/styles.css:1564-1566`<br>`src/preferences.ts`<br>+5 more (see experience.json) | 5 | 4 | low | S |
| `self-hosted-font-loading-kn-lazy` | design-tokens-theme | `src/main.tsx:3-7`<br>`src/App.tsx:35`<br>`src/App.tsx:98-100`<br>+5 more (see experience.json) | 4 | 4 | low | S |
| `a11y-base-reset-css` | design-tokens-theme | `src/styles.css:22-165`<br>`src/styles.css:1553-1563`<br>`src/styles.css:2266-2271`<br>+1 more (see experience.json) | 5 | 4 | low | S |
| `safe-area-short-viewport-css` | app-shell-desktop-mobile | `index.html:6-8`<br>`src/styles.css:170-184`<br>`src/styles.css:299-308`<br>+8 more (see experience.json) | 5 | 4 | low | S |
| `buttons-primary-secondary-text-icon` | ui-component | `src/styles.css:66-77`<br>`src/styles.css:147-160`<br>`src/styles.css:685-726`<br>+6 more (see experience.json) | 5 | 4 | low | S |
| `large-target-form-field` | forms-validation | `src/styles.css:1300-1340`<br>`src/styles.css:1359-1376`<br>`src/styles.css:1144-1160`<br>+5 more (see experience.json) | 5 | 4 | low | S |
| `blocked-action-with-stated-reason` | forms-validation | `src/App.tsx:407-426`<br>`src/App.tsx:1323-1359`<br>`src/App.tsx:1451-1498`<br>+3 more (see experience.json) | 5 | 4 | low | S |
| `native-dialog-preferences-panel` | ui-component | `src/App.tsx:229-235`<br>`src/App.tsx:539-597`<br>`src/styles.css:972-1024`<br>+1 more (see experience.json) | 4 | 4 | low | S |
| `live-region-and-focus-management-kit` | ui-component | `src/App.tsx:162-182`<br>`src/App.tsx:394-406`<br>`src/App.tsx:1744-1751`<br>+7 more (see experience.json) | 5 | 5 | low | S |
| `status-banner-notice-family` | ui-component | `src/styles.css:328-387`<br>`src/styles.css:1032-1086`<br>`src/styles.css:651-678`<br>+5 more (see experience.json) | 5 | 4 | low | S |
| `connection-state-bar-and-tab-title` | ui-component | `src/ResearchView.tsx:89`<br>`src/ResearchView.tsx:203-297`<br>`src/ResearchView.tsx:328-330`<br>+3 more (see experience.json) | 5 | 4 | medium | M |
| `empty-state-and-loading-placeholder` | ui-component | `src/styles.css:1414-1459`<br>`src/research.css:305-319`<br>`src/research.css:1060-1079`<br>+2 more (see experience.json) | 5 | 4 | low | S |
| `scroll-strip-tabs-with-edge-shadows` | ui-component | `src/research.css:376-418`<br>`src/research.css:1200-1245`<br>`src/ResearchView.tsx:344-360`<br>+3 more (see experience.json) | 4 | 4 | low | S |
| `jump-link-pill-nav` | ui-component | `src/research.css:344-367`<br>`src/research.css:118-126`<br>`src/ResearchView.tsx:381-388`<br>+1 more (see experience.json) | 4 | 4 | low | S |
| `disclosure-chevron-and-expand-toggle` | ui-component | `src/research.css:200-230`<br>`src/research.css:810-819`<br>`src/research.css:1006-1019`<br>+2 more (see experience.json) | 4 | 4 | low | S |
| `identity-number-tile` | ui-component | `src/styles.css:581-599`<br>`src/styles.css:1226-1230`<br>`src/research.css:670-680`<br>+2 more (see experience.json) | 3 | 3 | medium | S |
| `tappable-list-row-and-card-list` | ui-component | `src/styles.css:755-791`<br>`src/styles.css:1168-1201`<br>`src/styles.css:1460-1493`<br>+4 more (see experience.json) | 3 | 4 | low | S |
| `definition-list-facts-and-metric-grid` | analytics-reporting | `src/styles.css:1280-1299`<br>`src/styles.css:1377-1397`<br>`src/research.css:631-646`<br>+3 more (see experience.json) | 4 | 4 | low | S |
| `probability-meter-and-natural-frequency` | analytics-reporting | `src/styles.css:610-650`<br>`src/App.tsx:782-809`<br>`src/research.ts:509-512`<br>+1 more (see experience.json) | 3 | 4 | medium | S |
| `threshold-progress-meters` | analytics-reporting | `src/research.css:965-1001`<br>`src/ResearchView.tsx:773-833`<br>`src/research.ts:1250-1296` | 3 | 3 | medium | S |
| `app-shell-rail-and-bottom-nav` | app-shell-desktop-mobile | `src/styles.css:166-327`<br>`src/styles.css:1548-1552`<br>`src/styles.css:1597-1755`<br>+5 more (see experience.json) | 5 | 4 | low | M |
| `two-column-detail-and-context-rail-layout` | layout-page-template | `src/styles.css:393-409`<br>`src/styles.css:489-493`<br>`src/styles.css:1090-1126`<br>+4 more (see experience.json) | 5 | 4 | low | M |
| `card-with-status-strip-and-footer` | layout-page-template | `src/styles.css:494-558`<br>`src/styles.css:727-743`<br>`src/research.css:420-458`<br>+2 more (see experience.json) | 4 | 4 | low | S |
| `desk-page-template-header-title-controls` | layout-page-template | `src/research.css:50-125`<br>`src/research.css:140-200`<br>`src/research.css:368-373`<br>+4 more (see experience.json) | 4 | 4 | medium | M |
| `public-static-page-kit-inline-css` | content-seo-marketing | `public/about.html`<br>`public/404.html`<br>`index.html:41-77`<br>+5 more (see experience.json) | 5 | 5 | low | S |
| `site-meta-icons-and-share-card-generator` | content-seo-marketing | `index.html:1-40`<br>`public/manifest.webmanifest`<br>`public/icon.svg`<br>+6 more (see experience.json) | 4 | 5 | low | S |
| `site-notice-and-copy-registry` | content-seo-marketing | `src/copy.ts`<br>`src/SiteNotice.tsx`<br>`src/notice.css` | 4 | 5 | medium | S |
| `plain-language-voice-and-banned-vocabulary-rules` | content-seo-marketing | `PRODUCT.md`<br>`DESIGN.md`<br>`docs/product/proposed-design.md`<br>+3 more (see experience.json) | 4 | 4 | low | S |
| `bilingual-lang-scoped-i18n` | content-seo-marketing | `src/App.tsx:84`<br>`src/App.tsx:157-161`<br>`src/App.tsx:183-198`<br>+5 more (see experience.json) | 4 | 3 | low | M |
| `language-chooser-onboarding-card` | ui-component | `src/App.tsx:655-689`<br>`src/styles.css:942-971`<br>`src/domain.ts:79-83`<br>+1 more (see experience.json) | 4 | 3 | low | S |
| `simple-expert-density-mode` | ui-component | `src/App.tsx:104`<br>`src/App.tsx:428`<br>`src/App.tsx:706-713`<br>+5 more (see experience.json) | 4 | 4 | low | S |
| `hear-this-audio-control` | ui-component | `src/speech.ts`<br>`src/App.tsx:252-287`<br>`src/App.tsx:626-654`<br>+4 more (see experience.json) | 4 | 4 | medium | M |
| `demo-mode-labelling-system` | ui-component | `src/App.tsx:486-516`<br>`src/App.tsx:1688-1722`<br>`src/demo.ts:81-104`<br>+3 more (see experience.json) | 4 | 3 | medium | S |
| `shareable-url-view-state` | app-shell-desktop-mobile | `src/ResearchView.tsx:128-157`<br>`src/ResearchView.tsx:299-311`<br>`src/main.tsx:17-18` | 4 | 4 | medium | S |
| `search-form-with-live-status-and-expandable-results` | search-filtering | `src/ResearchView.tsx:1033-1146`<br>`src/ResearchView.tsx:1148-1254`<br>`src/research.css:696-765`<br>+1 more (see experience.json) | 4 | 4 | medium | S |
| `intl-formatters-and-natural-language-numbers` | other | `src/research.ts:447-526`<br>`src/research.ts:1339-1355`<br>`src/research.ts:1493-1534`<br>+3 more (see experience.json) | 4 | 4 | low | S |
| `provenance-text-and-inline-facts` | ui-component | `src/ResearchView.tsx:100-127`<br>`src/ResearchView.tsx:967-980`<br>`src/ResearchView.tsx:910-965` | 4 | 3 | low | S |
| `race-result-and-form-displays` | domain-vertical | `src/ResearchView.tsx:678-762`<br>`src/research.css:839-898`<br>`src/styles.css:1202-1279` | 2 | 3 | high | M |
| `race-card-composite-runner-list` | domain-vertical | `src/ResearchView.tsx:1258-1794`<br>`src/research.css:561-608`<br>`src/research.css:786-809`<br>+1 more (see experience.json) | 2 | 4 | high | L |
| `quote-check-calculator-ui` | domain-vertical | `src/ResearchView.tsx:1644-1750`<br>`src/App.tsx:1244-1391`<br>`src/research.css:609-656`<br>+1 more (see experience.json) | 2 | 3 | high | M |
| `evidence-first-claims-panels` | analytics-reporting | `src/ResearchView.tsx:773-908`<br>`src/research.css:899-1005`<br>`src/copy.ts:16-19`<br>+1 more (see experience.json) | 4 | 3 | high | M |
| `a11y-measurement-and-axe-test-harness` | testing-qa | `scripts/verify-browser.mjs:1-250`<br>`scripts/verify-browser.mjs:253-342`<br>`scripts/verify-browser.mjs:918-992`<br>+2 more (see experience.json) | 4 | 5 | medium | M |
| `low-literacy-usability-study-protocol` | testing-qa | `docs/research/participant-study.md`<br>`docs/product/source-prd.md:123-267` | 3 | 2 | low | S |
| `product-design-brief-docs` | dev-process-agents | `PRODUCT.md`<br>`DESIGN.md`<br>`docs/product/proposed-design.md` | 3 | 4 | low | S |
| `chip-badge-and-pill-set` | ui-component | `src/styles.css:329-347`<br>`src/styles.css:532-542`<br>`src/styles.css:856-867`<br>+2 more (see experience.json) | 3 | 4 | low | S |

## Module notes

### Suggested extraction order

1. **Foundations (do first)**: `a11y-base-reset-css`, `css-custom-property-token-baseline`, `warm-utility-palette-and-contrast-pairs`, `rem-scaled-large-type-preference`, `self-hosted-font-loading-kn-lazy`, `safe-area-short-viewport-css`.
2. **Primitives**: `buttons-primary-secondary-text-icon`, `large-target-form-field`, `blocked-action-with-stated-reason`, `native-dialog-preferences-panel`, `live-region-and-focus-management-kit`, `status-banner-notice-family`, `empty-state-and-loading-placeholder`, `chip-badge-and-pill-set`, `disclosure-chevron-and-expand-toggle`.
3. **Patterns**: `app-shell-rail-and-bottom-nav`, `two-column-detail-and-context-rail-layout`, `scroll-strip-tabs-with-edge-shadows`, `jump-link-pill-nav`, `connection-state-bar-and-tab-title`, `simple-expert-density-mode`, `hear-this-audio-control`, `search-form-with-live-status-and-expandable-results`, `shareable-url-view-state`, `definition-list-facts-and-metric-grid`.
4. **Content and docs**: `site-notice-and-copy-registry`, `plain-language-voice-and-banned-vocabulary-rules`, `bilingual-lang-scoped-i18n`, `public-static-page-kit-inline-css`, `site-meta-icons-and-share-card-generator`, `product-design-brief-docs`.
5. **Verification**: `a11y-measurement-and-axe-test-harness` (highest leverage; every generated app should inherit it), `low-literacy-usability-study-protocol`.
6. **Harvest-only (domain-specific)**: `race-card-composite-runner-list`, `race-result-and-form-displays`, `quote-check-calculator-ui`, `evidence-first-claims-panels`.

Overlap with the platform lens (same code, different half): `site-notice-and-copy-registry` with `compliance-copy-registry-with-claim-tests`; `hear-this-audio-control` and `rem-scaled-large-type-preference` with `speech-and-preferences-kit`; `public-static-page-kit-inline-css` with `operator-settings-templated-public-pages`; `site-meta-icons-and-share-card-generator` with `pwa-service-worker-app-shell`; `connection-state-bar-and-tab-title` with `etag-conditional-polling`; `a11y-measurement-and-axe-test-harness` with `playwright-disposable-stack-e2e`. Merge, do not duplicate.


### Per-module notes

#### `css-custom-property-token-baseline`: CSS custom-property token baseline
- Extract: The 8-variable token layer (--blue, --ink, --muted, --line, --paper, --canvas, --side, --control-border) plus the same five colour variables repeated in the inline boot CSS and static pages. Good seed for a Foundry token file; it must be extended with semantic roles it lacks (success, warning, danger, info, surface-2, focus, overlay).
- Paths: `src/styles.css:1-15`, `src/research.css:1-7`, `index.html:42-57`, `public/about.html:21-29`, `public/404.html:16-23`
- Interface: :root { --blue --ink --muted --line --paper --canvas --side }, .research-shell { --control-border }
- Parameterize: Rename to semantic roles (--color-primary, --color-text, --color-text-muted, --color-border, --color-surface, --color-bg, --color-border-control); add warning/success/danger/info + their on-colours; generate from one JSON token source into CSS, inline boot CSS and static HTML.
- Evidence: Used across 2,345 + 1,354 + 25 lines of CSS (var(--muted) 64x, var(--line) 35x, var(--blue) 32x). No tokens for amber, sage or status colours, so 81 hex literals still bypass it.
- Watch-outs: 81 hex literals still bypass the 8 variables; `--control-border` is scoped to `.research-shell` only; inline boot CSS and two static pages carry their own copies and must be regenerated from the same source.

#### `warm-utility-palette-and-contrast-pairs`: Warm sports-utility palette with audited contrast pairs
- Extract: A complete light palette: warm canvas #f5f4ef, paper #fff, ink #202820, muted #5c655f, cobalt #1649d8 with hover #103bad and active #0e3399, amber family (#fff2da surface, #80521a text) for uncertainty, pale-blue info (#eaf0ff / #e9eefc), sage context surface #e9eddf, success #297648. Contrast pairs are comment-documented (control border #767f78 is 4.1:1 on white). Reuse the pairings, not the 81 literals.
- Paths: `DESIGN.md`, `PRODUCT.md`, `src/styles.css`, `src/research.css:1-7`, `src/demo.ts:12-80`, `src/notice.css`
- Interface: Palette table in experience.md Tokens; categorical tile colours in src/demo.ts
- Parameterize: Collapse the 14 sage greys and 6 amber text colours into 3 neutrals + 1 warning pair; keep ink/muted/canvas/paper/primary as a swappable brand preset.
- Evidence: Computed contrast (this survey): ink on canvas 13.8:1, muted on canvas 5.5:1, white on cobalt 7.05:1, amber 80521a on fff2da 6.0:1; 0 axe violations on 44 demo screens (launch-readiness.md).
- Watch-outs: Demo control border `#cdd5c5` (1.51:1) and `.secondary` border `#d8ddd2` (1.38:1) fail 1.4.11; tile colour `#507e88` is 4.49:1 with white (just under AA for small text); six amber text values.

#### `rem-scaled-large-type-preference`: Root-scaled Larger text preference with 200% verification
- Extract: Accessibility preference: html.large-type sets font-size 125% (20px), everything is rem so the whole UI scales; preference persisted to localStorage (gmblr-large) and read by a tiny shared reader so the loading shell and a different view honour it. A test multiplies every computed font-size (TEXT_SCALE) to simulate Android 200% and asserts no sideways scroll at 280-390px.
- Paths: `src/styles.css:14-18`, `src/styles.css:1564-1566`, `src/preferences.ts`, `src/App.tsx:108-110`, `src/App.tsx:239-248`, `src/ResearchView.tsx:175-193`, `scripts/verify-browser.mjs:172-189`, `scripts/verify-browser.mjs:918-992`
- Interface: html.large-type; savedPreferences(read?) => { kannada, large }; TEXT_SCALE(factor)
- Parameterize: Make the scale steps a token (100/125/150%); store under an app-prefixed key; expose a hook usePreference(key); keep rem-only sizing as a lint rule.
- Evidence: Browser suite section 7 'Reflow: default, Larger text, 200% text'; launch-readiness: 'At 200% text size nothing scrolls sideways from 280 to 390 px'. Open item: browser page zoom 200% on narrowest phones still scrolls demo 1-22px.
- Watch-outs: Breakpoints are px so layout does not respond to 125%; browser page zoom 200% on the narrowest phones still scrolls the demo 1-22px (open item); preference is stored as a JSON boolean. Overlaps platform id `speech-and-preferences-kit` (the preference reader).

#### `self-hosted-font-loading-kn-lazy`: Self-hosted font pipeline with lazy script fonts and system boot paint
- Extract: Fonts are npm-installed @fontsource packages (no third-party requests; CSP font-src 'self'): Manrope latin 400/500/600/700/800 imported statically, Noto Sans Kannada 400 static and 700 via dynamic import only when Kannada is chosen. First paint uses an inline system-ui style so no web font blocks. font-display swap, font-synthesis none, woff2 first. Service worker caches fonts after first view.
- Paths: `src/main.tsx:3-7`, `src/App.tsx:35`, `src/App.tsx:98-100`, `src/App.tsx:249-251`, `src/ResearchView.tsx:186-188`, `index.html:41-57`, `server.mjs:84-96`, `public/sw.js:61-71`
- Interface: import '@fontsource/<family>/<subset>-<weight>.css'; dynamic import for script-specific faces
- Parameterize: Parameterise family list and per-script lazy imports; prefer a variable font; keep the inline boot-paint snippet and CSP style-hash generation.
- Evidence: Launch-readiness measured the cost: 21-32% more first-visit bytes from five Manrope weights plus the Kannada font fetched in the background (56KB); a variable font would save ~30KB.
- External: @fontsource/manrope@^5.3.0, @fontsource/noto-sans-kannada@^5.3.0
- Watch-outs: Five Manrope weights cost 21-32% more first-visit bytes; CSS asks for weights 650 and 750 that are not loaded; a variable font would be smaller. Latin subset only for Manrope.

#### `a11y-base-reset-css`: Accessibility-first base reset (focus ring, touch, reduced motion, sr-only)
- Extract: The reusable global layer: box-sizing, font-synthesis none, inherit form fonts, touch-action manipulation and no tap highlight, a 3px cobalt :focus-visible ring with 4px offset, themed ::selection, scrollbar-color, .sr-only, hover effects gated behind (hover: hover) with a hover:none reset, brightness-filter pressed feedback, overflow-wrap rules so long words never push the page sideways, skip link, scroll-padding for sticky bars, prefers-reduced-motion kill-switch.
- Paths: `src/styles.css:22-165`, `src/styles.css:1553-1563`, `src/styles.css:2266-2271`, `src/research.css:8-49`
- Interface: global element selectors, .sr-only, .skip, :root.demo-page scroll-padding-block
- Parameterize: Scope the global button/h1/svg rules; merge the duplicated .sr-only/.research-sr; move magic numbers (6.5rem scroll padding, 3px/4px focus) to tokens.
- Evidence: Every rule has a comment explaining the field problem it solves; behaviour verified by the browser suite on 5 viewport/language combinations.
- Watch-outs: Global element selectors (`button`, `h1`, `svg`) leak into any other view; `.sr-only` and `.research-sr` duplicate; hover-capable gating relies on `@media (hover: hover)` support.

#### `safe-area-short-viewport-css`: Safe-area, dvh and landscape-phone CSS kit
- Extract: viewport-fit=cover plus env(safe-area-inset-*) on every fixed or edge-hugging bar (rail, top bar, banner, bottom nav, footers), 100dvh/100svh, a max-height:520px landscape-phone profile that drops secondary notes and makes the rail scrollable, a slim bottom-nav row at max-height 480px, and overscroll-behavior containment in standalone mode.
- Paths: `index.html:6-8`, `src/styles.css:170-184`, `src/styles.css:299-308`, `src/styles.css:349-365`, `src/styles.css:1762-1775`, `src/styles.css:2056-2065`, `src/styles.css:2310-2345`, `src/research.css:50-61`, `src/research.css:112-117`, `src/research.css:1080-1088`, `src/research.css:28-34`
- Interface: padding: max(Npx, env(safe-area-inset-*)); @media (max-height: 520px)
- Parameterize: Expose as utility classes or a mixin; make 520/480 height thresholds tokens.
- Evidence: Audit round: 'No sideways scrolling from 280 to 430 px wide, in portrait and landscape'; browser suite section 6 'Safe areas on all four sides, and landscape'.
- Watch-outs: Thresholds (520px, 480px) are magic numbers; rules are spread over many selectors rather than a utility; standalone-only rules need an installed PWA to test.

#### `buttons-primary-secondary-text-icon`: Button set: primary, secondary, text, icon (56px / 44px targets)
- Extract: Four button roles as CSS classes: .primary (cobalt, white text, min-height 56, radius 8), .secondary (white, 1px border), .text-button (44px min, bold small), .icon-button (44x44). Disabled state via opacity .52 plus aria-disabled; pressed state darkens by filter; hover only on hover-capable devices. The desk re-implements the same roles with different classes and radius 10.
- Paths: `src/styles.css:66-77`, `src/styles.css:147-160`, `src/styles.css:685-726`, `src/styles.css:1025-1031`, `src/styles.css:2284-2286`, `src/research.css:176-192`, `src/research.css:450-458`, `src/research.css:482-489`, `src/research.css:725-734`
- Interface: className primary | secondary | text-button | icon-button; modifiers hear-compact, hear-card; .button-trailing divider
- Parameterize: Build as <Button variant size icon loading/> with cva; token the 56/48/44 heights; unify radius; replace filter-darken with explicit hover/active tokens (#103bad / #0e3399 already exist).
- Evidence: Used on every screen; target size asserted at >=44px (56px primary) by the browser suite on 5 viewports.
- External: lucide-react@^1.45.0 (icons)
- Watch-outs: Two parallel class families (demo `.primary`, desk `.research-hear` and `.research-controls button`); disabled uses opacity .52 (text contrast drops); pressed feedback is a brightness filter not a token.

#### `large-target-form-field`: Large-target form field (label, 56px input/select, 16px minimum font)
- Extract: Label-above-control pattern: 56px-tall inputs and selects, font-size max(1rem,16px) so iOS never zooms, 22px checkbox with accent-color, preset amount chips (auto-fit grid, 54px, selected state), aria-invalid plus aria-describedby to a help/reason line, type=number with onWheel blur, inputMode and autocapitalize/autocorrect/spellcheck switched per field.
- Paths: `src/styles.css:1300-1340`, `src/styles.css:1359-1376`, `src/styles.css:1144-1160`, `src/App.tsx:1263-1359`, `src/App.tsx:1416-1446`, `src/research.css:532-560`, `src/research.css:622-630`, `src/research.css:716-724`
- Interface: .field > input|select; .field-help; .amount-presets button.selected; .confirm-row
- Parameterize: Wrap in <Field label help error/>; token the border colour (demo uses #cdd5c5 at 1.5:1; use --control-border #767f78); add error icon + text.
- Evidence: scripts/verify-browser.mjs MEASURE flags text under 12px, inputs under 16px, overflow, wrong lang and advice vocabulary on every viewport; the 44px target assertion (lines 301-305) runs only for non-desktop viewports (390 and 320).
- Watch-outs: Demo field border fails non-text contrast; 44px target assertion in the browser suite is skipped on desktop; `type=number` wheel handling is manual.

#### `blocked-action-with-stated-reason`: Disabled-with-reason action pattern
- Extract: A primary button that cannot act stays focusable (aria-disabled, never the disabled attribute), is tied by aria-describedby to a visible sentence that says exactly why and what to do next (e.g. 'Tick the box above to confirm you checked the sample details.'), and the click handler no-ops. The same sentence is the error colour when the state is blocking (#8b3a1c).
- Paths: `src/App.tsx:407-426`, `src/App.tsx:1323-1359`, `src/App.tsx:1451-1498`, `src/styles.css:74-78`, `src/styles.css:1319-1322`, `src/styles.css:1354-1358`
- Interface: reason string -> <p id> + aria-describedby + aria-disabled
- Parameterize: Extract <ReasonButton reason={string|null}/>; supply a ruleset hook that returns the first failing reason in priority order (as quoteReason does).
- Evidence: Pattern appears on quote and plan screens; PRD requires 'Unsupported planning is disabled with a reason'; exercised by browser suite section 2.
- Watch-outs: aria-disabled buttons still fire click, so every handler must no-op; reason strings are inline English (and Kannada via t()); needs a single priority-ordered reason function per form.

#### `native-dialog-preferences-panel`: Native <dialog> preferences panel
- Extract: Settings as a real modal <dialog>: showModal() makes the page inert and restores focus on close, click on the backdrop closes, heading receives focus on open, panel scrolls on short screens (100dvh max-height), one soft shadow (0 12px 35px #20282020) and rgb(32 40 32 / .35) backdrop. Holds language select, larger-text checkbox and auto-follow checkbox.
- Paths: `src/App.tsx:229-235`, `src/App.tsx:539-597`, `src/styles.css:972-1024`, `scripts/verify-browser.mjs:662-730`
- Interface: dialog.preferences with aria-label; onClose; onClick target===currentTarget
- Parameterize: Generalise to <Dialog title onClose size/>; support bottom-sheet presentation under 760px; add a form variant.
- Evidence: Browser suite section 4 'Preferences is a real dialog'; 0 axe violations.
- Watch-outs: Only one dialog exists, so stacked/nested dialogs and bottom-sheet presentation are untested; backdrop click-to-close depends on the target check; focus restore relies on native `showModal`.

#### `live-region-and-focus-management-kit`: Live-region announcer and focus-management kit
- Extract: One always-mounted role=status aria-live=polite aria-atomic region; say()/announce() clear then re-set (or append a nbsp) so an identical message is read twice; focusHeading() moves focus to main h1 after navigation; useRescueFocus(ref, rescue) layout-effect hook returns focus to the trigger when the focused node is unmounted (Stop audio, replaced race card); usePhone() useSyncExternalStore media-query hook.
- Paths: `src/App.tsx:162-182`, `src/App.tsx:394-406`, `src/App.tsx:1744-1751`, `src/App.tsx:272-282`, `src/ResearchView.tsx:162-172`, `src/ResearchView.tsx:328-343`, `src/ResearchView.tsx:407-410`, `src/ResearchView.tsx:1000-1031`, `src/ResearchView.tsx:1429-1443`, `src/research.css:38-49`
- Interface: say(message), announce(message), focusHeading(), useRescueFocus(ref, rescue), usePhone()
- Parameterize: Package as @foundry/a11y: <LiveRegion/>, useAnnounce(), useFocusOnRouteChange(), useRescueFocus(), useMediaQuery().
- Evidence: Backed by browser-suite checks on focus after navigation, Stop audio and race advance; launch audit lessons.
- Watch-outs: A single global region means rapid messages can supersede each other; the clear-then-set trick depends on timing; useRescueFocus is a layout effect tied to ref identity.

#### `status-banner-notice-family`: Status banner and notice family (sticky demo banner, dismissible notice, draft note, info strip)
- Extract: Seven banner variants on two colour families: amber (#fff2da) for waiting/incomplete/unreviewed (.demo-banner sticky top, .notice dismissible with 44px X, .draft-note, .race-status.warning, .research-connection offline/error sticky) and blue (#eaf0ff/#e9eefc) for neutral information (.audio-playing, .research-notice, .onboarding). Icon + text, never colour alone; messages are also routed through the live region.
- Paths: `src/styles.css:328-387`, `src/styles.css:1032-1086`, `src/styles.css:651-678`, `src/styles.css:1271-1279`, `src/research.css:127-139`, `src/research.css:261-303`, `src/App.tsx:486-501`, `src/App.tsx:599-654`
- Interface: <Banner tone='warning|info' sticky dismissible icon actions/>
- Parameterize: Unify onto one <Alert> with tone tokens (warning/info/success/danger) and sticky option; fix the missing role on .notice (announced only through say()).
- Evidence: Used across all 8 demo screens and the desk; PRD: 'Reserve amber for waiting or incomplete information'.
- External: lucide-react (Info, WifiOff, Volume2, X)
- Watch-outs: Seven variants share no component; `.notice` has no role (only announced through say()); stacked banners (notice, onboarding, draft note) push content down on phones.

#### `connection-state-bar-and-tab-title`: Connection/freshness bar with state-mirroring document title
- Extract: A single status element that stays mounted and changes its words (loading / connected / offline / error) so each change is announced; it becomes sticky and amber when data is not live so a frozen list is never read as current; 'last updated' time sits outside the live region; document.title mirrors the state ('Offline, may be out of date'); polling pauses when the tab is hidden and restarts on visibilitychange/online.
- Paths: `src/ResearchView.tsx:89`, `src/ResearchView.tsx:203-297`, `src/ResearchView.tsx:328-330`, `src/ResearchView.tsx:432-461`, `src/research.ts:1545-1557`, `src/research.css:261-289`
- Interface: type Connection = loading|connected|error|offline; deskTitle(connection, race, observedAt)
- Parameterize: Extract <FreshnessBar status lastUpdated onRetry/> and a usePolling(url,{etag,interval}) hook; remove race wording.
- Evidence: Browser suite offline/reconnect checks; launch audit 'explicit stale/offline states'.
- Watch-outs: Coupled to the race-board payload, ETag polling and the 5s/60s cadence; deskTitle wording is race-specific; platform lens covers the server half (`etag-conditional-polling`).

#### `empty-state-and-loading-placeholder`: Empty states, reserved-space skeleton and boot/error fallbacks
- Extract: Empty state (icon, h2, <=440px paragraph, one action; illustrated variant with 96x100 rounded tile and badge), skeleton that reserves min-height 100svh so content does not jump on arrival, inline boot paragraph in index.html, <noscript> message, Suspense fallback and an error boundary (role=alert, 56px Reload button) that speak plainly on slow links.
- Paths: `src/styles.css:1414-1459`, `src/research.css:305-319`, `src/research.css:1060-1079`, `src/main.tsx:39-93`, `index.html:58-77`
- Interface: .empty, .record-empty, .empty-illustration, .research-empty, .research-pending, LoadBoundary
- Parameterize: Make <EmptyState icon title body action/>, <Skeleton variant/>, <ErrorBoundaryScreen/>; token the illustration palette.
- Evidence: Every list/empty case in the audit; copy states what is missing and the next step.
- Watch-outs: Illustration colours are literals; skeleton is a bare reserved-height block, not a shaped skeleton; error boundary copy is product-specific.

#### `scroll-strip-tabs-with-edge-shadows`: Horizontally scrolling tab strip with edge fades and auto-centering
- Extract: Race list that is a vertical rail at >=701px and a horizontal strip on phones: background-attachment layered gradients create fade-out ends and scroll-shadow hints, the current item (aria-current) is centred with scrollTo (smooth unless reduced-motion), padding leaves room for focus rings. The demo's variant is a six-column grid of toggle buttons with aria-pressed.
- Paths: `src/research.css:376-418`, `src/research.css:1200-1245`, `src/ResearchView.tsx:344-360`, `src/ResearchView.tsx:596-627`, `src/research.ts:1536-1542`, `src/styles.css:454-488`
- Interface: nav[aria-label] > button[aria-current]; centredInStrip(left,width,stripWidth)
- Parameterize: Generic <ScrollTabs items current onSelect/>; fix clipped focus ring with inset outline; use role=tablist only when it truly is tabs.
- Evidence: Used for the race list on every meeting; open item in launch-readiness: the focus ring can be clipped by the scroller.
- Watch-outs: Focus ring can be clipped by the scroller (open item); the fade trick needs `background-attachment: local` on a scrolling element; not a true `role=tablist`.

#### `jump-link-pill-nav`: In-page jump links (pill row)
- Extract: A row of 44px pill links (Runners, Check a price, Scorecard, Evidence, Find a horse) that wraps on desktop and slides on phones; click scrolls and focuses the target without writing a fragment into the URL (keeps share links clean); anchors carry scroll-margin-top for sticky bars; conditionally includes only sections present.
- Paths: `src/research.css:344-367`, `src/research.css:118-126`, `src/ResearchView.tsx:381-388`, `src/ResearchView.tsx:577-595`
- Interface: jumps: [id,label][] ; nav.research-jumps a
- Parameterize: Generalise as <JumpNav sections/> with IntersectionObserver current highlight.
- Evidence: scripts/verify-research.mjs:1085-1095 clicks each jump link on a phone and asserts the target section receives focus and is brought into view.
- Watch-outs: Needs `scroll-margin-top` to match sticky bar heights; no current-section highlight; links are anchors with JS focus handling, so they need the JS to move focus.

#### `disclosure-chevron-and-expand-toggle`: Disclosure patterns (details/summary chevron, aria-expanded toggle)
- Extract: One pure-CSS chevron for every opener (border-rotated pseudo-element, rotates when [open]), 44-48px summaries; native <details> for 'Change racecourse' and phone-only 'Form and records'; a button with aria-expanded and a dynamic aria-label for 'History' panels; on phones secondary lines collapse behind one button so a 12-runner field is not 12 screens long.
- Paths: `src/research.css:200-230`, `src/research.css:810-819`, `src/research.css:1006-1019`, `src/ResearchView.tsx:475-502`, `src/ResearchView.tsx:1601-1630`
- Interface: details.research-venue, details.research-more, button[aria-expanded]
- Parameterize: Make <Disclosure/> and <Accordion/> components; keep native elements.
- Evidence: Used in 3 places; rule 'One chevron for every control that opens a section' is documented in the CSS.
- Watch-outs: Chevron is CSS-drawn; not verified under forced-colors; phone-only `<details>` needs JS-free fallback decisions.

#### `identity-number-tile`: Saddlecloth/identity number tile
- Extract: Number-in-a-coloured-square used instead of photos when no verified image exists (68x76 hero, 44x48 small, 84x94 profile; desk variant is neutral 40x40 with a hairline). Colour is supplied per entity (six categorical colours, all >=4.49:1 against white).
- Paths: `src/styles.css:581-599`, `src/styles.css:1226-1230`, `src/research.css:670-680`, `src/demo.ts:12-80`, `src/App.tsx:355-362`
- Interface: .number-tile[.small], style background
- Parameterize: Generalise as <IdentityTile label color size/> (jersey number, seat, avatar-initial); compute readable text colour; add colour-vision-safe palette.
- Evidence: PRD: 'If a photo is unavailable, use a clear number tile and spoken identity'.
- Watch-outs: Colour is supplied per entity; no colour-vision-safe palette check; hero variant 68x76 is demo-only; desk variant neutral.

#### `tappable-list-row-and-card-list`: Tappable list rows in bordered card lists
- Extract: Whole-row buttons (.registry-row, .runner-row) with tile, name, meta line, optional chips and chevron inside a 12px-radius bordered list that clips its children; record rows and numbered 'gate' rows with a status line; desk runner rows are an <ol> of flex rows that wrap and indent at 50-56px.
- Paths: `src/styles.css:755-791`, `src/styles.css:1168-1201`, `src/styles.css:1460-1493`, `src/styles.css:1509-1544`, `src/research.css:657-695`, `src/App.tsx:866-889`, `src/App.tsx:1080-1116`
- Interface: .horse-list > .registry-row; .record-row; .gate-row
- Parameterize: Unify as <ListRow leading title meta trailing onClick/>; keep 44px+ hit area and inset focus ring (-3px offset hack in .registry-row:focus-visible).
- Evidence: Used for horses, runners, records, gates.
- Watch-outs: Inset focus ring uses a -3px offset hack on `.registry-row:focus-visible`; whole-row buttons must not contain nested interactive elements.

#### `definition-list-facts-and-metric-grid`: Definition-list facts and metric grid
- Extract: dl-based key/value presentation in four densities: .facts (rows with hairlines, bold right-aligned dd), .payoff (large 1.8rem amounts, tabular), .research-quote-result (two-column label/value), .research-scorecard dl (auto-fit minmax(150px,1fr) grid; uppercase 0.75rem letter-spaced dt, 1.375rem 800 dd with small caption). Evidence dl collapses to one column at <=700px.
- Paths: `src/styles.css:1280-1299`, `src/styles.css:1377-1397`, `src/research.css:631-646`, `src/research.css:820-838`, `src/research.css:899-944`, `src/ResearchView.tsx:837-908`
- Interface: dl.facts, dl.payoff, dl.research-scorecard, dl.research-evidence
- Parameterize: Create <StatGrid items/> and <KeyValueList/>; add trend/delta slot and a Skeleton state.
- Evidence: Semantic dl/dt/dd throughout; numbers use tabular-nums.
- Watch-outs: Four densities with separate CSS; uppercase letter-spaced `dt` is not suited to Kannada; no skeleton or trend slot.

#### `probability-meter-and-natural-frequency`: Big-number chance display with meter and natural-frequency copy
- Extract: Hero stat: 2.85rem/750 percentage with a smaller % glyph, a 5px aria-hidden bar underneath, and a sentence in natural frequency ('Even at 28 in 100, this horse would lose more often than it wins.'). On the desk each chance is a percent plus 'N in 100 to win' (inHundred(), '<1 in 100' floor) so low-numeracy readers have a second cue.
- Paths: `src/styles.css:610-650`, `src/App.tsx:782-809`, `src/research.ts:509-512`, `src/ResearchView.tsx:1562-1598`
- Interface: inHundred(p) -> string; .chance, .chance-scale
- Parameterize: Generalise as <Stat value unit caption bar/>; centralise the percent/natural-frequency formatter.
- Evidence: PRD: 'Explain probability through natural frequencies when the user requests it'; participant-study task T2 (loss and no guarantee) tests the resulting understanding, but no session has been run.
- Watch-outs: Bar is aria-hidden so meaning must live in text; comprehension of 'N in 100' has not been tested (study not run); formatter is also needed in the demo, which has its own copy.

#### `threshold-progress-meters`: Progress-toward-threshold meters
- Extract: Native <progress value max> with an aria-label ('Races: 12 of 500'), 8px high, accent-color cobalt, followed by tabular figures and 'of 500, met' text; used to show how far an evidence record is toward its release floors (500 races, 30 meeting days). No JS chart library anywhere in the repo.
- Paths: `src/research.css:965-1001`, `src/ResearchView.tsx:773-833`, `src/research.ts:1250-1296`
- Interface: <progress> + <dl.research-record-meters>
- Parameterize: Generalise to <Meter label value max/>; add danger/ok colour tokens and compact variant.
- Evidence: Rendered in Show-evidence mode; verified by desk browser suite.
- Watch-outs: Native `<progress>` styling varies by browser; labels must be provided per instance; thresholds (500 races, 30 meeting days) are product constants.

#### `app-shell-rail-and-bottom-nav`: Responsive app shell: left rail to sticky bottom navigation
- Extract: Fixed 232px rail (195 at <=1200, 176 at <=1000) with brand lockup, tagline, 54px nav buttons (aria-current, dot marker), bottom block with research-preview note, Preferences button and profile chip; at <=760px the rail disappears, a mobile brand + settings icon appear in the top bar and a 4-item bottom nav (56px buttons, labels wrap, icons aligned) sits IN the flow (sticky, not overlaid) so no text is ever hidden behind it. Stable positions are a PRD rule.
- Paths: `src/styles.css:166-327`, `src/styles.css:1548-1552`, `src/styles.css:1597-1755`, `src/styles.css:1756-1812`, `src/styles.css:2056-2086`, `src/App.tsx:363-380`, `src/App.tsx:429-484`, `src/App.tsx:1732-1743`
- Interface: nav items [{id,label,icon}], aria-current, onNavigate(id)
- Parameterize: Config-driven <AppShell nav brand actions/>; add collapsed rail and top-nav variants; drop the fake 'GM / Preview workspace' avatar.
- Evidence: Audit lesson: bottom nav in flow; 'Model & data' Kannada label wraps to 3 lines at 280px (open item).
- External: lucide-react
- Watch-outs: Four fixed destinations; the 'GM / Preview workspace' avatar is a placeholder; 'Model & data' wraps to 2-3 lines in Kannada at 320px; bottom nav in flow adds to page height.

#### `two-column-detail-and-context-rail-layout`: Page-title block, two-column detail grid, panels and context rail
- Extract: The page recipe used by 7 screens: .page-title (h1 + lede + optional primary CTA and mode toggle, wraps; lede hidden and CTA promoted full-width on phones), .detail-grid (1.25fr/1fr, one column at <=1000), .panel (white, 1px line, radius 12, padding 30/24/20), and a 270-310px context rail (.race-layout) that moves under the main column and becomes two columns then one.
- Paths: `src/styles.css:393-409`, `src/styles.css:489-493`, `src/styles.css:1090-1126`, `src/styles.css:1597-1755`, `src/App.tsx:690-957`, `src/App.tsx:959-1050`, `src/App.tsx:1137-1243`
- Interface: .page-title, .detail-grid, .panel, .race-layout, .context-rail
- Parameterize: Express as <PageHeader/>, <TwoColumn/>, <Panel/>, <Rail/> with container queries; token the breakpoints.
- Evidence: All 8 demo screens verified at 1440/390/320 with 0 axe violations.
- Watch-outs: `.page-title h1` size is declared three times in styles.css; global h1 rules; breakpoints 1000/760 are px.

#### `card-with-status-strip-and-footer`: Card with heading, status strip and footer
- Extract: Primary content card: radius 14 (demo) / 20 (desk), header row (number badge or eyebrow + h2 + meta + status chip), a full-width status strip beneath it (neutral, or amber when blocked/offline) with a 'follow' toggle label on the right, body, and a footer with a 44px help icon button.
- Paths: `src/styles.css:494-558`, `src/styles.css:727-743`, `src/research.css:420-458`, `src/research.css:1054-1059`, `src/App.tsx:753-851`
- Interface: .race-card, .race-heading, .race-status[.warning], .race-card-footer
- Parameterize: Generic <Card header status footer/>; reconcile the two radii.
- Evidence: The main composite on both surfaces.
- Watch-outs: Demo radius 14 versus desk radius 20; status strip content is race-specific.

#### `desk-page-template-header-title-controls`: Public page template: header, eyebrow title, notice, controls, jump nav, footer
- Extract: Single-column responsive page: white header with wordmark + tagline + a nav (current 'Race desk' label and one link to the demo), max-width 1220px main, uppercase eyebrow above a bold sentence h1 and a muted lede, info notice, status bar, control row (Refresh button + native details), sidebar-or-strip list plus card, footer with the site notice. On phones the title shrinks, the lede and decorative icon are hidden so the content is on the first screen.
- Paths: `src/research.css:50-125`, `src/research.css:140-200`, `src/research.css:368-373`, `src/research.css:1080-1093`, `src/research.css:1094-1200`, `src/ResearchView.tsx:389-495`, `src/ResearchView.tsx:649-653`
- Interface: .research-header, .research-main, .research-title, .research-eyebrow, .research-controls, .research-footer
- Parameterize: Template with slots (eyebrow, title, lede, notice, controls, content, footer); unify with the demo shell.
- Evidence: Launch audit: 'the race on or near the first screen; a desk about 21% shorter'.
- Watch-outs: Brand lockup renders 'GMBLR .' with an 8px gap; no skip link; main id is `#main` while demo uses `#main-content`; no Preferences dialog.

#### `public-static-page-kit-inline-css`: Static public pages with inline CSS (about/privacy, 404, boot, noscript)
- Extract: Zero-JS pages whose CSS is inline so they work when everything else has failed: system-ui 18px/1.6, 44rem measure, TOC of 44px links, h2 sections with aria-labelledby, an outlined notice card, 56px button, comment-marker blocks (<!--origin-->, <!--contact-->) the server removes or fills from env vars, canonical link, CSP allowing the inline blocks by sha256. About page states exactly what is stored/sent and is checked against source by a test.
- Paths: `public/about.html`, `public/404.html`, `index.html:41-77`, `server.mjs:84-100`, `server.mjs:228-240`, `public/robots.txt`, `public/sitemap.xml`, `public/.well-known/security.txt`
- Interface: {{origin}}, {{contact}}, {{expires}} placeholders; data-page='about' marker
- Parameterize: Parameterise brand name, sections and legal copy; keep the test that compares claims to code; add Privacy/Terms variants.
- Evidence: verify-server.mjs asserts the about page claims still match src/copy.ts and the code; launch-readiness 'Public pages' section.
- Watch-outs: Inline CSS requires regenerated CSP style hashes whenever it changes; `{{origin}}`/`{{contact}}` placeholders are filled by `server.mjs`; overlaps platform id `operator-settings-templated-public-pages`.

#### `site-meta-icons-and-share-card-generator`: Site metadata, PWA manifest and icon/share-card generator
- Extract: Head metadata (theme-color, color-scheme light, description, canonical, og:*, twitter:card, og:image alt text, og:locale en_IN), a manifest with scope, standalone display, shortcuts (race desk, demo) and any/maskable icons, and a Playwright script that renders 192/512/maskable/apple icons from one SVG plus a 1200x630 share card using the embedded Manrope woff2 so output does not depend on installed fonts.
- Paths: `index.html:1-40`, `public/manifest.webmanifest`, `public/icon.svg`, `scripts/render-icons.mjs`, `public/og-image.png`, `public/apple-touch-icon.png`, `public/icon-192.png`, `public/icon-512.png`, `public/icon-maskable-512.png`
- Interface: npm run icons; manifest shortcuts[]
- Parameterize: Accept brand config (name, colours, tagline) and a glyph SVG; add favicon.ico and splash images.
- Evidence: Installability reported clean in Chrome (README); script is deterministic.
- External: @playwright/test (chromium)
- Watch-outs: App icon is a 'G' glyph while the UI uses the Flag mark; og:image needs PUBLIC_ORIGIN; script requires Playwright chromium; overlaps platform id `pwa-service-worker-app-shell`.

#### `site-notice-and-copy-registry`: Shared site notice component and single-source copy constants
- Extract: Five exported constants (tagline, 'not a betting service' statement, help-line notice, source notice, evidence summary) rendered by one <SiteNotice source/> section on every public screen and re-used by about.html; the CSS uses var() with fallbacks so it works in any shell. Overlaps the platform lens id compliance-copy-registry-with-claim-tests.
- Paths: `src/copy.ts`, `src/SiteNotice.tsx`, `src/notice.css`
- Interface: <SiteNotice source?/>; constants SITE_TAGLINE, NOT_A_BETTING_SERVICE, HELP_NOTICE, SOURCE_NOTICE, WHAT_WE_KNOW
- Parameterize: Turn into a typed copy registry per app with required-statements checklist (legal footer, helpline, data source).
- Evidence: Tests assert the about page and screens match copy.ts; browser suite scans for advice vocabulary.
- Watch-outs: Copy includes an India-specific helpline (Tele-MANAS 14416) and racing wording; overlaps platform id `compliance-copy-registry-with-claim-tests` (this entry is the UI half).

#### `plain-language-voice-and-banned-vocabulary-rules`: Plain-language voice rules and banned-vocabulary gate
- Extract: Voice rules extracted from the copy and enforced in tests: short declarative sentences, uncertainty before numbers, no hype, no 'tip'/'advice'/'stake'/'best bet' vocabulary, practice words ('example amount', 'practice plan'), reasons next to disabled controls. A regex gate fails the build if advice vocabulary or the real venue name appears on a demo screen.
- Paths: `PRODUCT.md`, `DESIGN.md`, `docs/product/proposed-design.md`, `scripts/verify-browser.mjs:23-24`, `scripts/verify-browser.mjs:297-316`, `src/copy.ts`
- Interface: regex lint + style guide
- Parameterize: Ship a configurable banned-term list and a copy-lint script for every Foundry app; supply a generic tone guide template.
- Evidence: ADVICE_WORDS = /hear advice|wait for (a )?verified|good-value|breakeven|considered decisions|maximum loss|actual bets/i; src/research.test.ts asserts spoken text never matches /stake/i.
- Watch-outs: The regex lists this product's words; every Foundry app needs its own list and tests; DESIGN.md drifts from code in two places (20px body, strong control borders).

#### `bilingual-lang-scoped-i18n`: Lightweight bilingual i18n with run-level lang attributes
- Extract: No i18n library: t(en, kn) returns plain English or <span lang='kn'>…</span>, the page stays lang='en', so screen readers switch voice only for Kannada runs; Kannada font loads lazily; letter-spacing reset for [lang=kn]; draft-review note on every Kannada screen; the test fails if Kannada text sits under a non-kn lang or English under a kn lang. Kannada coverage is partial (nav, headlines, Hear this race) and unreviewed.
- Paths: `src/App.tsx:84`, `src/App.tsx:157-161`, `src/App.tsx:183-198`, `src/styles.css:63-65`, `src/preferences.ts`, `src/main.tsx:26-37`, `scripts/verify-browser.mjs:93-100`, `scripts/verify-browser.mjs:731-838`
- Interface: t(en, kn): ReactNode; savedPreferences().kannada
- Parameterize: Replace with a typed message catalogue (ICU/i18next-lite) keeping the per-run lang wrapper, script-font lazy loading and the lang-mismatch test.
- Evidence: Browser suite matrix runs every screen at 390 and 320 in en and kn; Kannada human review still pending (launch-readiness).
- Watch-outs: Only Kannada, partial and unreviewed; no catalogue, pluralisation or extraction; `t()` returns a React node so attribute strings need a separate plain-text variant.

#### `language-chooser-onboarding-card`: First-run language chooser card
- Extract: Blue info card with a bilingual heading, two large language buttons (English / ಕನ್ನಡ), shown until a choice is made (saving the default is not a choice); replaces mandatory text-heavy onboarding. Weakness: button text computes to 12.3px, contradicting the audience.
- Paths: `src/App.tsx:655-689`, `src/styles.css:942-971`, `src/domain.ts:79-83`, `src/App.tsx:116-121`
- Interface: .onboarding; hasChosenLanguage(language, chosen)
- Parameterize: Generalise as <FirstRunChooser options/> with 56px/1.25rem buttons and spoken sample.
- Evidence: PRD: 'two large language choices'; hasChosenLanguage is imported and tested in src/domain.test.ts (lines 7, 134-136).
- Watch-outs: Chooser buttons compute to 12.32px, contradicting the audience; shown only until a choice is made.

#### `simple-expert-density-mode`: Simple / Expert progressive-disclosure mode
- Extract: A toggle button (aria-pressed) flips a root class (simple-mode/expert-mode) and the data shown: Simple raises key sentences to 1.25rem and shows 2 runners; Expert shows the full field and evidence on the SAME payload (PRD: cannot show a different selection). On the desk the same idea is 'Show evidence' revealing scorecard, meters and provenance.
- Paths: `src/App.tsx:104`, `src/App.tsx:428`, `src/App.tsx:706-713`, `src/App.tsx:855-889`, `src/styles.css:410-421`, `src/styles.css:2273-2286`, `src/ResearchView.tsx:1419-1426`, `src/ResearchView.tsx:1751-1786`
- Interface: aria-pressed toggle; .simple-mode / .expert-mode
- Parameterize: <ModeSwitch/> + data-density attribute; define labels consistently (show the action, not the state).
- Evidence: PRD rule: shared payload; both modes tested.
- Watch-outs: Simple mode only enlarges five selectors; nav and labels stay small; toggle label semantics differ between demo (shows current mode) and desk (shows target).

#### `hear-this-audio-control`: 'Hear this' speech control with failure fallbacks
- Extract: Primary audio action: planSpeech picks language/voice (never English text to a Kannada voice), loadVoices waits up to 2s, rate 0.9, a 4s watchdog turns a silent failure into visible text, Stop audio returns focus to the trigger, 'No Kannada voice found. Hear in English' offers a fallback, and a status line is always in the DOM. Overlaps platform lens speech-and-preferences-kit; the UI states are the experience part.
- Paths: `src/speech.ts`, `src/App.tsx:252-287`, `src/App.tsx:626-654`, `src/ResearchView.tsx:984-998`, `src/ResearchView.tsx:1308-1374`, `src/ResearchView.tsx:1429-1443`, `src/research.css:459-481`
- Interface: planSpeech(language, english, kannada?), speakText(text, lang, onSpeaking, onError), stopSpeech()
- Parameterize: Package <SpeakButton text lang/> + useSpeech(); template builders per app; offline-cached audio is a gap.
- Evidence: speech.test.ts (108 lines) plus browser-suite section 5 with a speechSynthesis stub.
- External: Web Speech API
- Watch-outs: Browser TTS voices vary; Kannada voices are often not installed; no offline audio; speech text builders are race-specific. Overlaps platform id `speech-and-preferences-kit`.

#### `demo-mode-labelling-system`: Always-visible demonstration labelling system
- Extract: How a sandbox lives next to the real product: sticky amber banner, DEMO chip in the top bar at every width, 'GMBLR demo (sample data)' document.title prefix, 'Sample Plate 1' fictional names, a 'Try a race-day situation' scenario selector (normal, delayed, stale quote, withdrawal, offline, confirmed start), separate URL (?view=demo), and tests that fail if the real venue name appears.
- Paths: `src/App.tsx:486-516`, `src/App.tsx:1688-1722`, `src/demo.ts:81-104`, `src/styles.css:328-387`, `src/styles.css:895-928`, `scripts/verify-browser.mjs:297-316`
- Interface: <DemoBanner/>, demoTitle(screen, name), scenario <select>
- Parameterize: Reusable <SandboxBanner/> + scenario simulator pattern for any app with a demo tenant.
- Evidence: Docs: 'Demonstration status always visible'; 44 demo screens checked.
- Watch-outs: The demo ships in the same bundle as production (whole demo CSS loaded on the desk); tests assume a single-origin demo URL.

#### `shareable-url-view-state`: Shareable URL view state with safe fallback
- Extract: Query-string view state (?view=demo, &meeting=, &race=, venue) read once, validated against the venue prefix and a 150-char limit, written back with history.replaceState only when it deviates from the followed default (so following stays clean), and a stale/mistyped link silently falls back to the current meeting.
- Paths: `src/ResearchView.tsx:128-157`, `src/ResearchView.tsx:299-311`, `src/main.tsx:17-18`
- Interface: linked(venue) => {meeting, race}; replaceState sync effect
- Parameterize: Generic useUrlState(schema) hook.
- Evidence: scripts/verify-research.mjs:634-650 checks that a stale link falls back to the current meeting instead of an error; lines 687-691 check a washed-out (cancelled) meeting is worded as cancelled.
- Watch-outs: Validation is specific to race and meeting identifiers; stale-link fallback is silent.

#### `search-form-with-live-status-and-expandable-results`: Search form with live status and expandable results
- Extract: Labelled input + submit button (56px), minimum 2 characters with an explicit hint instead of a silent no-op, status paragraph with role=status ('Searching…', 'No imported horse matches “x”.', 'The first 100 … match'), AbortController per request, retry via an attempt counter, results as expandable buttons that lazy-load a detail panel with its own loading/error states and announcements.
- Paths: `src/ResearchView.tsx:1033-1146`, `src/ResearchView.tsx:1148-1254`, `src/research.css:696-765`, `src/App.tsx:1065-1134`
- Interface: <HorseSearch announce/>
- Parameterize: Generic <SearchBox onSearch renderResult/> with debounce option.
- Evidence: Covered by desk browser suite (search, empty meetings, offline).
- Watch-outs: Depends on a server API contract and a 100-result cap; no debounce; results are expandable buttons rather than a combobox.

#### `intl-formatters-and-natural-language-numbers`: Intl-based formatters (en-IN currency, venue-timezone dates, ordinals, relative days)
- Extract: Formatter set: money(paise) via Intl en-IN INR, percent (max 1 fraction digit), timestamp 'D Mon YYYY, h:mm am IST' always with the year, dayText with weekday, dayAge (today / yesterday / N days ago) using the service's clock not the phone's, ordinal(n) with 11-13 handled, inHundred(p), ofRaces(rate, n), timeText, localStart, plus exact fractional/decimal price parsing in BigInt.
- Paths: `src/research.ts:447-526`, `src/research.ts:1339-1355`, `src/research.ts:1493-1534`, `src/ResearchView.tsx:90-99`, `src/App.tsx:85-90`, `src/domain.ts:49-78`
- Interface: pure functions with (value, timezone) signatures
- Parameterize: Collect in @foundry/format with locale/currency/timezone config; de-duplicate ordinal/money.
- Evidence: research.test.ts (1,722 lines) covers these helpers; ordinal is implemented twice (ResearchView.tsx:657 and research.ts:1339).
- Watch-outs: en-IN, INR and venue time zone are hard-coded in places; `ordinal` and `money` are each implemented twice; category 'other' because it is a utility library rather than UI.

#### `provenance-text-and-inline-facts`: Provenance text linkifier and wrap-safe inline facts
- Extract: SourceText turns http(s) addresses into links named by hostname (rel=noopener) and trims ISO timestamps to 'YYYY-MM-DD hh:mm UTC'; Facts joins items with a non-breaking ' ·' glued to the previous item so lines never start with a separator and each fact wraps whole.
- Paths: `src/ResearchView.tsx:100-127`, `src/ResearchView.tsx:967-980`, `src/ResearchView.tsx:910-965`
- Interface: <SourceText text/>, <Facts items/>
- Parameterize: Add configurable allowed protocols and a visually-hidden full URL.
- Evidence: Used for evidence provenance on every forecast and result.
- Watch-outs: Link-ifier only handles http(s) addresses and a UTC timestamp shape; Facts relies on a no-break-space trick.

#### `race-result-and-form-displays`: Result list, form-run timeline and form chips
- Extract: Ordered result block (position column + horse column, notes for withdrawn/no placing/start not recorded, provisional vs official label), last-five-runs timeline tiles with ordinal suffix and winner tint, and 32x34 form chips. Domain-specific but the pattern (rank list with exceptions and a status badge) generalises to leaderboards.
- Paths: `src/ResearchView.tsx:678-762`, `src/research.css:839-898`, `src/styles.css:1202-1279`
- Interface: <ResultBlock race/>, .form-timeline, .form-chips
- Parameterize: Generalise to <RankedResultList rows status note/>.
- Evidence: src/research.test.ts asserts winner wording including the dead-heat case (winnerText, ~line 1071); layout verified by the desk browser suite.
- Watch-outs: Racing-specific wording and exceptions (withdrawn, dead heat, start not recorded); coloured winner tint.

#### `race-card-composite-runner-list`: Race card composite with responsive runner rows
- Extract: 540-line composite: heading + actions, speech status, overdue/no-result notes, forecast note, place-terms select, runner labels row, runner list with chance columns (win/place, 'N in 100', market restatement), per-runner details and history, quote check, evidence dl, footer. Layout trick: on phones/landscape the numeric columns drop under the name so long names keep the row width.
- Paths: `src/ResearchView.tsx:1258-1794`, `src/research.css:561-608`, `src/research.css:786-809`, `src/research.css:1282-1305`
- Interface: <RaceCard race forecast book observedAt connection expert .../>
- Parameterize: Not for reuse as-is; harvest the responsive 'name + metric columns' row and the evidence/footer slots.
- Evidence: Core desk component; most tested surface in verify-research.mjs (1,490 lines).
- Watch-outs: 540-line component mixing fetching, speech, quote, evidence and layout; harvest patterns, do not copy the file.

#### `quote-check-calculator-ui`: Price-to-chance quote calculator form
- Extract: Form of runner/market/notation/price inputs that derives decimal price, implied chance and exact return per 100 with graceful 'could not be read' messages (aria-invalid + described-by) and a standing 'this is not a recommendation' footnote. A template for any unit-converter or what-if calculator panel.
- Paths: `src/ResearchView.tsx:1644-1750`, `src/App.tsx:1244-1391`, `src/research.css:609-656`, `src/domain.ts:49-78`
- Interface: .research-quote, .research-quote-form, .research-quote-result
- Parameterize: Generic <CalculatorPanel inputs outputs disclaimer/>.
- Evidence: domain.test.ts and research.test.ts assert parsing and edge cases.
- Watch-outs: Domain math (fractional/decimal odds) lives in `domain.ts` with BigInt exactness; the UI template is only useful with a similar parser.

#### `evidence-first-claims-panels`: Evidence-first claims panels (caution before numbers)
- Extract: Panel pattern where plain-language limits come first ('A few races say very little. Do not read this as a track record.'), the headline finding is bold, and detailed numbers/meters/provenance appear only under 'Show evidence'. Gate rows (numbered circles + status text) list what is ready, simulated and unproven.
- Paths: `src/ResearchView.tsx:773-908`, `src/research.css:899-1005`, `src/copy.ts:16-19`, `src/App.tsx:1585-1687`
- Interface: <EvidencePanel/>, <ScorecardPanel/>, .gate-row
- Parameterize: Generic <ClaimPanel caution finding details provenance/> for any app that reports model or metric performance.
- Evidence: Strings asserted in verify-research.mjs and tests; also shown on the demo 'Model & data' screen.
- Watch-outs: Wording is bound to this product's evidence gates and asserted by tests; thresholds are constants.

#### `a11y-measurement-and-axe-test-harness`: Accessibility measurement and axe test harness
- Extract: Playwright harness: viewport matrix (1440 desktop; 390 and 320 phones in en and kn; landscape), axe-core wcag2a/2aa/21aa/22aa scan with sticky bars flattened, in-page MEASURE that flags text under 12px, targets under 44px, inputs under 16px, horizontal overflow, split words, wrong lang on Kannada/English text, a TEXT_SCALE multiplier for 200% text, a speech stub, advice-vocabulary and real-venue gates, per-screen screenshots and a JSON report.
- Paths: `scripts/verify-browser.mjs:1-250`, `scripts/verify-browser.mjs:253-342`, `scripts/verify-browser.mjs:918-992`, `scripts/verify-research.mjs`, `package.json`
- Interface: npm run test:browser (GMBLR_URL), npm run test:research
- Parameterize: Config file of routes, nav steps, viewports, banned patterns; publish as a Foundry CLI (foundry a11y).
- Evidence: '44 screens, 0 accessibility violations'; 104 app tests + 47 server checks + desk suite (launch-readiness.md).
- External: @playwright/test@^1.63.0, @axe-core/playwright@^4.13.0
- Watch-outs: The 44px target assertion is skipped on desktop; axe cannot see non-text contrast, so border contrast failures passed; hard-wired to `GMBLR_URL` and this app's markup; platform lens covers the disposable-stack side (`playwright-disposable-stack-e2e`).

#### `low-literacy-usability-study-protocol`: Low-literacy, multilingual usability study protocol
- Extract: Study kit: recruit at least 12 adults who cannot read the interface languages plus 6 novice readers (21 or over, recruited at or near the course), consent script, glare/crowd-noise/low-bandwidth/large-text/screen-reader conditions, six tasks T1-T6 with pass thresholds (11 of 12 on T1-T4; median under 60 s on the paper-plan task T5; no threshold yet for the price check T6), critical-error definition, no real money. Protocol only: no session has been run.
- Paths: `docs/research/participant-study.md`, `docs/product/source-prd.md:123-267`
- Interface: protocol document and task table
- Parameterize: Template with placeholders for tasks, languages and thresholds.
- Evidence: Self-declared: 'No session has been run and no result exists'.
- Watch-outs: Protocol only; no sessions run and no results exist; tasks refer to this product's screens.

#### `product-design-brief-docs`: PRODUCT.md / DESIGN.md design brief pair
- Extract: Two-page brief format that an agent can load first: product schema (platform, stack, users, purpose, constraints, brand commitments, evidence on hand, accessibility) and a one-paragraph visual system (hex values, type, density, mode rules). PRODUCT.md carries an 'impeccable:product-schema 1' marker.
- Paths: `PRODUCT.md`, `DESIGN.md`, `docs/product/proposed-design.md`
- Interface: markdown templates
- Parameterize: Foundry scaffold generates both files from a brand config.
- Evidence: Brief values match the shipped CSS (palette, 56px controls, 20px simple text), with the exceptions listed under Inconsistencies.
- Watch-outs: DESIGN.md claims values the code does not meet everywhere (20px body, strong control border).

#### `chip-badge-and-pill-set`: Chip, badge and pill set
- Extract: Small status elements: DEMO chip (amber, 1px border, radius 6), preview pill (green-grey outline), status chip (clock + time), next-race number badge, form chips, jump pills. Always carry text; colour is secondary.
- Paths: `src/styles.css:329-347`, `src/styles.css:532-542`, `src/styles.css:856-867`, `src/styles.css:1202-1219`, `src/research.css:354-367`
- Interface: .demo-chip, .preview-pill, .status-chip, .next-number
- Parameterize: Unify as <Badge tone size/> with the same warning/info/neutral tones as banners.
- Evidence: Used on shell, race card and lists.
- Watch-outs: Chips are separate CSS blocks per context (demo chip, preview pill, status chip, next-number); no shared Badge.

## Coverage

Command run (as mandated): `git -C /home/user/gmblr ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60`. Tracked files by top-level directory: api 29, docs 21, src 17, scripts 17, engine 14, public 13, migrations 7, integrations 4, infrastructure 2, plus 21 root entries (config, docs and the `.github` folder).

### Read in full

- Root: `DESIGN.md`, `PRODUCT.md`, `README.md`, `index.html`, `package.json`, `tsconfig.json`, `vite.config.js`, `eslint.config.js`.
- `src/` (all 17 files): `styles.css`, `research.css`, `notice.css`, `main.tsx`, `App.tsx`, `ResearchView.tsx`, `SiteNotice.tsx`, `copy.ts`, `preferences.ts`, `speech.ts`, `domain.ts`, `demo.ts`; read in part: `research.ts` (export list and lines 385-674, 1339-1557); test files `research.test.ts`, `domain.test.ts`, `speech.test.ts` grepped for UI-relevant assertions.
- `public/`: `about.html`, `404.html`, `manifest.webmanifest`, `icon.svg`, `sw.js` (cache and font section only), `robots.txt`, `sitemap.xml`, `.well-known/security.txt`. PNG assets only listed.
- `scripts/`: `render-icons.mjs` and `verify-browser.mjs` (read, with lines 1-342 and 918-992 in detail); `verify-research.mjs` and `verify-server.mjs` grepped for UI assertions.
- `server.mjs`: CSP, cache-control and brotli sections only.
- `docs/`: `product/proposed-design.md`, `launch-readiness.md`, `acceptance-evidence.md`, `implementation-status.md`, `source-prd.md` (lines 105-290), `plans/2026-09-14-gmblr.md`, `research/participant-study.md`.

### Rendered and measured

Built copy served with `vite preview` in a scratch directory (not the repo): demo at 1440 (default and Larger text) and 390 (onboarding, Kannada, quote, plan, record, evidence screens) plus the desk at 1280 without an API (shows "Race service unavailable"). Sizes in this report marked "measured" come from there. Screenshots were kept in the scratchpad, not added to `shots/`.

### Skipped, with reason

| Path | Files | Reason |
|---|---|---|
| `api/`, `engine/`, `migrations/`, `integrations/` | 29, 14, 7, 4 | Python backend, forecasting engine, schema and data adapters: platform lens, no UI |
| `infrastructure/`, `Dockerfile`, `railway.toml`, `.railwayignore`, `.dockerignore`, `requirements*.txt`, `pyproject.toml`, `.env.example`, `.github/` | 2 + 9 root | Deploy and CI configuration: platform lens (only grepped for secrets) |
| `scripts/*.py` (12), `scripts/verify-hosted.mjs` | 13 | Operator and data tooling with no visual output |
| `server.mjs` (beyond CSP/caching), `public/sw.js` (beyond cache list) | 2 | Server and service worker internals: platform lens |
| `package-lock.json`, `.gitignore`, `.prettierignore` | 3 | Generated or tooling-only |
| `docs/product/{deployment,pricing-evidence,source-permission-request,source-register}.md`, `docs/research/{model-candidates-backtest,no-api-data-sources,walk-forward-evaluation}.md`, `docs/runbooks/*` (7) | 14 | Operations and model research, no UI content |
| `public/*.png` | 5 | Binary assets; generated by `render-icons.mjs` |

### Limitations

- No `CLAUDE.md`, `AGENTS.md`, `gemini.md` or `findings.md` exists in this repo.
- Real-data race desk visuals come from the platform lens' screenshots; I could not render it with live data here.
- Contrast and counts are computed from the files at the time of survey; they will change as the CSS changes.
- Kannada text was not reviewed for language quality.
- Screenshots: `shots/` already held 6 PNGs from the platform lens, so none were added by this lens.
