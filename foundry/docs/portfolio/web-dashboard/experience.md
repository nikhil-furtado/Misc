# web-dashboard (merako-site-monitor) - EXPERIENCE lens survey

Repo: `/home/user/web-dashboard` (package `merako-site-monitor` 2.0.0, Node >= 22.12). Surveyed read-only. The UI was also rendered locally from a throwaway copy with the repo's own demo seed (24 fleet sites), in dark, light, desktop 1440x900 and mobile 390x844, with zero console or page errors. Six compressed captures are in `shots/` next to this file.

- `shots/login-desktop.jpg` - sign-in with the heartbeat-trace motif.
- `shots/issues-desktop.jpg` - Action Center (default view), dark.
- `shots/issues-light.jpg` - same view, light theme.
- `shots/sites-desktop.jpg` - Sites table (shows the clipped SEO header and SSL chips behind the sticky actions column).
- `shots/drawer-desktop.jpg` - per-site slide-over with its twelve-plus tab strip.
- `shots/sites-mobile.jpg` - Sites at 390px (topbar wraps to two rows, filter bar fills the first screen).

## Design language

**What it is.** An operator's console for a one-person web agency in Mysore, India, that watches a fleet of client websites (uptime, TLS, DNS, domains, vitals, SEO, AEO, accessibility, WordPress) and bills and reports on them. The same codebase also emits client-facing documents: a public portfolio page, a private per-client status portal, A4 invoices (India GST, UPI QR), A4 proposals, A4 monthly SEO reports, and generated prospect site previews.

**Stack of the visual layer.** No framework, no build step, no Tailwind, no component library. One 25,622-line `dashboard/app.js` (482 top-level functions, 1.1 MB), one 9,216-line `dashboard/styles.css` (224 KB, 528 unique top-level classes), one `dashboard/index.html` (1,984 lines, mostly inline Phosphor SVG). Server-rendered HTML strings for every document and public page under `src/`. Fonts and icons are self-hosted or inlined because the Content-Security-Policy is `script-src 'self'` with no nonce and no third-party hosts.

**Personality.** Calm, dense, instrument-like. Near-black blue-tinted canvas, one blue accent, a blue-to-violet brand gradient used only on brand marks, primary buttons and pressed filter chips. Status colour is reserved for status and never used as a chart series. A fixed film-grain overlay (opacity 0.045) and a slow ambient glow on the login page are the only decorative touches. The page says "something is wrong, here is the evidence, here is the fix", not "look at our brand".

**Principles that are visible in the code (and repeated in comments).**

1. Honest data only. The old dashboard (see `progress.md`, 2026-08-13 rebuild) reported fabricated metrics from a random generator; the rebuild treats that as the founding sin. Consequences: "Not connected" and "not collected yet" states, `unconfirmed` tags on stale values, partial-month chart tails drawn dashed with a hollow end dot, a scope note under figures, no invented numbers in proposals or portfolios.
2. Rank by consequence. Issues are grouped and sorted by what is at stake (`CONSEQUENCE` tiers in `app.js`), not by check type. The headline tile is "Site offline" or "All sites up" (the exception, not a ratio).
3. Quiet when healthy. `.state-ok` (a 5px dot and a word) replaced green pills on every row because they drowned real faults.
4. Never colour alone. Every status chip carries an icon and a word. The "good" hue was chosen as a teal-green for deuteranopia (the CSS records a deltaE of 32.7 against the red).
5. Measured contrast. Ink steps carry contrast ratios in comments: 14.2, 8.4, 6.4, 4.9 (4.55 on the raised surface).
6. Actions are always visible and touch-sized. No hover-only controls; `@media (pointer: coarse)` raises targets to 44px (48px for nav and palette rows).
7. Stylesheets explain why. Most non-obvious rules have a "why" comment that records the bug that produced them (the CSP-blocked inline theme script, `visibility` for closed drawers, `min-width: 0` on a grid track that a pasted URL blew out).

**Audience.** One owner-operator (role `admin`) plus a restricted `seo` role (reduced nav, only `r` and `?` shortcuts), and, for the document renderers, the agency's clients (non-technical, read on phone or print) and prospects.

**Brand rules actually enforced in code.** Brand is data: `paintBrand()` swaps the agency logo and name from settings (`brand-mark--bare` and `brand-mark--plate` variants, `detectLogoOnDark`) so the chrome is white-label. Client-facing pages never show faults, scores or hosting details on the public portfolio (stated rule in `src/portfolioPage.js`: a portfolio is marketing, not a status page). Prospect previews are labelled "Sample" wherever content is not from the listing.

**Reference material in the repo that is NOT implemented.** `gemini.md` and `architecture/tech_stack_and_design_standards.md` describe a different aesthetic for client marketing sites ("AI Wealth Theme": Outfit, Plus Jakarta Sans, GSAP, Lenis, glassmorphism, spotlight cards, magnetic CTAs, 4/8px grid, lime `#D2FF00` or violet `#635BFF` or gold `#C9A96E` accents). None of that is in the dashboard. Treat those documents as workspace-level doctrine for a separate product (agency-built marketing sites), not as the dashboard's design system.

## Tokens

All dashboard tokens are CSS custom properties on `:root` in `dashboard/styles.css` lines 44-244, with one light-theme override block at lines 7006-7033. Values below are verbatim.

### Surfaces, lines and ink

| Token | Dark (default `:root`) | Light (`:root[data-theme='light']`) | Role |
|---|---|---|---|
| `--canvas` | `#0b0b10` | `#f0f2f8` | page background, sidebar |
| `--surface-1` | `#14141c` | `rgba(255,255,255,.72)` | panels, cards |
| `--surface-2` | `#1b1b24` | `rgba(255,255,255,.52)` | table header, inset blocks |
| `--surface-3` | `#23232d` | `rgba(255,255,255,.86)` | buttons, hover |
| `--surface-raised` | `#2a2a36` | `#fff` | menus, modals |
| `--line` | `rgba(255,255,255,0.07)` | `rgba(0,0,0,.09)` | hairlines |
| `--line-strong` | `rgba(255,255,255,0.13)` | `rgba(0,0,0,.16)` | emphasised borders |
| `--ink` | `#f3f4f6` (14.2:1) | `#1c1c1e` | primary text |
| `--ink-secondary` | `#bcbec8` (8.4) | `#3f3f43` | secondary text |
| `--ink-muted` | `#a3a5b3` (6.4) | `#5c5c62` | labels, table heads |
| `--ink-faint` | `#8f919e` (4.9; 4.55 on raised) | `#6e6e73` | placeholder, meta |

The dark surface ramp steps evenly (+3.4 L* per step, per the CSS comment). Borders are translucent white so the contrast against any surface stays constant.

### Status, series, accent, gradient

| Token | Dark | Light | Notes |
|---|---|---|---|
| `--good` / `--good-ink` | `#2a9e88` / `#45d6be` | `#34c759` / `#1a7f4b` | teal-green, colour-blind check recorded |
| `--warning` / `--warning-ink` | `#c99a1e` / `#f0c44f` | `#ff9f0a` / `#8a5300` | |
| `--serious` / `--serious-ink` | `#c96a35` / `#f79b64` | `#ff6b22` / `#a53d00` | the middle severity rung |
| `--critical` / `--critical-ink` | `#cf4a4a` / `#ff8b84` | `#ff3b30` / `#c1121f` | |
| `--series-1` | `#5b8def` | `#0099ff` | chart line 1 (status colours are never series) |
| `--series-2` | `#e0743c` | `#cc00ff` | chart line 2 (light value is the "retired" magenta) |
| `--accent` | `#4a86f7` | `#0099ff` | |
| `--accent-hover` | `#6d9ffa` | `#33aaff` | |
| `--accent-ink` | `#fff` | `#fff` | text on accent |
| `--accent-soft` | `color-mix(accent 14%, transparent)` | (not overridden) | focus ring and active fill |
| `--accent-deep` | `#0072c6` | (not overridden) | accent as text on light (4.97:1 on white) |
| `--grad` | `linear-gradient(135deg,#2f80ed 0%,#6a5cf2 100%)` | (not overridden) | brand mark, primary button, pressed chips |
| `--grad-hover` | `linear-gradient(135deg,#4a93f2 0%,#7f73f5 100%)` | (not overridden) | |

Chip tones in use: `good`, `warning`, `serious`, `critical`, `neutral` (and an unstyled `pending`, see Inconsistencies). Row-rail and issue-card severities use the same four hues.

### Typography

| Item | Value |
|---|---|
| `--font` | `'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif` |
| `--font-mono` | `'Geist Mono', ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace` |
| Webfonts | `dashboard/fonts/manrope-5.3.0-latin-wght.woff2` (wght 200-800) and `geist-mono-5.3.0-latin-wght.woff2` (wght 100-900), latin subset, `font-display: swap`, about 25 KB each, served from `/fonts` with immutable cache. Licence: SIL OFL 1.1 (fontsource 5.3.0), recorded in `dashboard/fonts/NOTICE.txt` |
| Scale tokens | `--fs-micro 11px`, `--fs-sm 12px`, `--fs-body 13px`, `--fs-base 14px`, `--fs-md 15px`, `--fs-lg 18px`, `--fs-xl 22px`, `--fs-display 30px` |
| Body | 14px / 1.5, `-webkit-font-smoothing: antialiased` |
| Headings | weight 600, letter-spacing -0.02em |
| Table head | 11px / 600 / uppercase / 0.06em tracking, `--ink-muted` |
| Numerals | tabular and lining by default on `.num`, `td`, `.tile-value`, `.chip`, `.score`, `.nav-count`, `.count` |
| Weights in use | 600 (81 uses), 500 (23), 700 (14), 400 (8) |
| Login statement | `clamp(30px, 3.8vw, 46px)`, weight 700, `text-wrap: balance` |
| Reading width | prose max `72ch` |

Measured reality: font-size literals outnumber token uses roughly 300 to 8 (12px x114, 13px x63, 11px x55, 12.5px x18, 14px x9, 22px x5, 15px x5, 11.5px x4, plus 10px, 10.5px, 14.5px, 15.5px, 27px, 30px). The scale tokens are the intended eight steps; the code does not obey them.

### Spacing, layout constants and density

There are no spacing tokens. `gap`, `padding` and `margin` are raw px with many odd values (5, 7, 9, 11, 13). Recurring constants (not tokens):

| Constant | Value |
|---|---|
| Sidebar width | `232px` (grid `232px 1fr`), off-canvas under 900px |
| Content padding | `24px 28px 64px`, max-width `1560px` |
| Topbar padding | `16px 28px`, sticky, z 20, blur 8px |
| Tile grid | `repeat(auto-fit, minmax(170px, 1fr))`, gap 12 |
| Table | `min-width: 760px`, cell padding `12px 13px`, 13px type |
| Drawer | `min(720px, 100%)` |
| Modal | `min(520px, 100%)`, max-height 88vh |
| Command palette | `min(560px, 100%)`, 12vh from the top |
| Toast stack | fixed bottom-right, max 400px |
| Touch targets | 44px under `@media (pointer: coarse)`, 48px for nav and palette rows |
| Density | `table[data-density]` compact vs comfortable, persisted per user |
| Document spacing (proposal only) | `--s1..--s6` = 2, 4, 6, 9, 13, 18 mm |

### Radius, borders, shadows

| Token | Value |
|---|---|
| `--radius-pill` | `999px` |
| `--radius-xs` / `--radius-sm` / `--radius` / `--radius-lg` | `4px` / `6px` / `9px` / `14px` |
| Usage | `var(--radius)` x38, `var(--radius-sm)` x20, pill x9, plus literals 2, 3, 4, 5, 6 px and `50%` |
| Borders | 1px `--line`; strong `--line-strong`; focus ring 3px `--accent-soft` on inputs |
| `--shadow` (dark) | `0 2px 4px rgba(6,7,20,.45), 0 14px 36px rgba(6,7,20,.5)` |
| `--shadow-sm` (dark) | `0 1px 2px rgba(6,7,20,.4), 0 6px 16px rgba(6,7,20,.35)` |
| `--shadow` (light) | `0 1px 3px rgba(16,22,34,.08), 0 12px 32px rgba(16,22,34,.10)` |
| `--blur` | `blur(32px) saturate(180%)` (defined, barely used) |

### Motion

| Token or rule | Value |
|---|---|
| `--transition` | `140ms cubic-bezier(0.4,0,0.2,1)` |
| `--ease-out` | `cubic-bezier(0.16,1,0.3,1)` |
| `--transition-slow` | `220ms var(--ease-out)` |
| Drawer, toast, login card | `cubic-bezier(0.32,0.72,0,1)` at 200ms (drawer, toast) and 420ms (login card) |
| List reveal | `[data-reveal-list]`, IntersectionObserver in `revealLists()`, 300ms, 24ms stagger, cap of 8 |
| View enter | `enterView()` with the `view-enter` keyframe |
| Count-up | `countTo()` 480ms ease-out cubic |
| Stat pulse | `tile-pulse` ring when a tile value changes (`.tile[data-changed]`) |
| Skeleton | shimmer, 56px high |
| Login | `login-sweep` heartbeat trace (7s, `stroke-dasharray 260 740`), ambient glows drifting 26s and 32s, `login-shake` on error |
| Grain | `body::after` SVG feTurbulence, opacity 0.045 dark (0.03 and inverted in light), z 999 (`--z-grain`), hidden in print |
| Reduced motion | `prefers-reduced-motion: reduce` zeroes animations and transitions but keeps spinners alive (slowed to 1.4s) so a busy state is never frozen |

### Breakpoints and z-index

Breakpoints are desktop-first `max-width` values, ad hoc: 420, 560, 640, 900, 1000, 1024, 1100, 1180, 1400 (plus one `min-width: 1025px`). Meaningful ones: 1024 (tables collapse to stacked cards), 900 (sidebar becomes an off-canvas drawer, bulk bar becomes a sticky bottom bar with safe-area inset), 640 (effort dialog table to cards). `@media (pointer: coarse)` is the second axis.

z-index ladder (literals): 0, 1, 3, 5, 20 (topbar), 40, 45, 50, 60 and 61 (drawer backdrop and panel), 70 (modal), 80 (toasts), 200, 999 (grain). Only the grain has a token.

### Other document and page palettes (each hard-codes its own copy)

| File | Brand / accent | Gradient or secondary | Ink | Font | Notes |
|---|---|---|---|---|---|
| `dashboard/styles.css` dark | `#4a86f7` | `#2f80ed` to `#6a5cf2` | `#f3f4f6` | Manrope | app |
| `src/portfolioPage.js` | `--brand #2f80ed`, `--brand-deep #1f5fc4` | same `--grad` | `--t1 #17171c`, `--t2 #5a5c68`, bg `#f3f4f9` | Manrope via `/fonts` | radius 16, WhatsApp `#1fab54` |
| `src/clientPortal.js` | `#2f80ed` / `#1f5fc4` | same `--grad` | `--t1 #17171c`, `--t2 #50525e`, `--t3 #6b6e7b`, bg `#f3f4f9` | Manrope via `/fonts` | status marks `--good #0ca30c`/`#0b6e0b`/wash `#e7f6e7`, `--warn #fab219`/`#8a5a00`/`#fff4dc`, `--bad #d03b3b`/`#a82828`/`#fcebeb`, `--none #d9dce4`; radius 18; WhatsApp `#15803d` |
| `src/proposalHtml.js` | `--accent #2681ff`, `--accent-deep #1a5fd0` | `--violet #ab15ff`, band `#5c76ff` to `#ab15ff` | `--ink #1b2028`, soft `#5a626e`, faint `#737b86` (4.6:1) | Inter (not embedded) | mm spacing; `--slide-w 210mm`, `--slide-h 297mm`, `--pad-x 17mm`, `--band-h 12mm`, `--measure 74ch` |
| `src/seoReportHtml.js` and `src/invoiceHtml.js` | `--accent #2681ff`, `--accent-deep #1a5fd0` | none | `--ink #333940`, soft `#5a6068`, faint `#737b86`, line `#e6e9ee` | Inter (not embedded) | `--good #1a7f4b`, `--bad #c0392b`; identical `:root` in both files |
| `src/sitePreview.js` | 11 category palettes (below) | per family | per family | Manrope or serif stack | CSP `default-src 'none'`, no script |
| `dashboard/favicon.svg` | `#4a86f7` to `#7b5ce5` | | | | rx 8 rounded square with white pulse path |

Site-preview families (`primary / deep / tint / accent`, `dark` where present): health `#0e7490 / #155e75 / #ecf8fb / #67c7d9`; beauty `#be185d / #9d174d / #fdf0f5 / #f5a8c7`; food `#b45309 / #92400e / #fdf4ea / #f4b266`, dark `#7a3410`; drinks `#7c4a2d / #5e3620 / #f8f1ea / #e8b77f`, dark `#2b1d15`; fitness `#3f6212 / #365314 / #f1f7e6 / #a3d95b`, dark `#141a0c`; education `#4338ca / #3730a3 / #eef0fd / #f2b84b`; retail `#7e22ce / #6b21a8 / #f6effd / #d8b4fe`; home `#334155 / #1e293b / #f1f5f9 / #f59e0b`; lodging `#1e3a5f / #172e4c / #f5f2ec / #c8a165`, dark `#152a45`; studio `#18181b / #18181b / #f4f4f5 / #e11d48`; default `#2567d6 / #1f5fc4 / #eef4fd / #8b7df5`. Each family also has a `look` of hero, type (sans, serif, caps, light), shape (round 22/14/999 or square 6/4/6), ground and pattern (dots, arch, stripes, rings, slash, grid, awning, hazard, none). White text on `primary` is held at 5:1 or better and on `deep` at 6:1 or better.

## Theming mechanism

- Default theme is dark. Light is opt-in only. There is no `prefers-color-scheme` handling anywhere (verified by grep), no `<meta name="theme-color">` in the dashboard, and `color-scheme: dark` is set on `:root` (not switched in light).
- The light theme is a single `:root[data-theme='light']` block (styles.css 7006-7033) that moves colour tokens only: surfaces, lines, ink, the four status pairs, series, accent, shadows. Gradient, `--accent-deep`, `--accent-soft` are not overridden. Two extra light rules: `body::after` grain at 0.03 and inverted, and `.effort-modal` solid background.
- Pre-paint application: `dashboard/theme.js` (21 lines) reads `localStorage.theme` and sets `data-theme="light"` on `<html>`. It must be an external file because `script-src 'self'` has no nonce; the file header records that an inline version was silently blocked, the page painted dark, and `app.js` then wrote "dark" over the saved choice.
- Toggle: `app.js` `currentTheme()` and `applyTheme(theme)` (lines 25566-25594). The button `#themeToggle` flips the attribute, swaps a sun or moon glyph (`toggleAttribute('hidden')`, since SVG has no `.hidden`), updates the visible label "Light mode" or "Dark mode" and sets `aria-pressed`. Persistence goes through `preferences.set('theme', ...)` and is written only when the user chooses (the boot-time `syncThemeButton()` is label-only, deliberately, after the overwrite bug).
- Persistence layer: `dashboard/preferences.js` (77 lines) is a UMD-style `createPreferences(storageProvider)` with `enum`, `array`, `boolean`, `string`, `set`, `setArray`, `remove`. Every access is try/catch guarded and typed readers delete values they cannot use, so a malformed saved value self-heals to the default. It is also `require`-able from Node, which is how `scripts/smoke-test.js` exercises it.
- Documents and public pages do not theme. Each renders light on its own tokens, and print styles drop shadows and buttons.
- To add a third theme you would add another `:root[data-theme='...']` block; the whole app resolves colour through tokens so nothing re-renders, with the caveat that about 18 hard-coded `rgba(16,22,34,...)` literals and one `rgba(255,255,255,.5)` button highlight bypass the tokens (see Inconsistencies).

## Component inventory

Generality is 1 (domain-locked) to 5 (drop into any app). Paths are in `/home/user/web-dashboard`. "css" = `dashboard/styles.css`, "js" = `dashboard/app.js`.

| Component | Path (approx. lines) | Props / variants | States | A11y | Dependencies | Generality |
|---|---|---|---|---|---|---|
| Button | css ~600; js `busy()` ~1184 | `.btn`, `.btn-primary`, `.btn-ghost`, `.btn-sm`, `.btn-danger` | hover, `:active` translateY(1px), `[data-busy=true]` spinner (not `:disabled`), disabled | native button, focus-visible ring | tokens | 5 |
| Stat tile | css ~731; js `renderIssueTiles` ~1817, `countTo` ~164 | `data-tone`, `[data-filter]` clickable, `aria-pressed` | changed pulse, pressed, tone | pressed state exposed | tokens | 4 |
| Status chip | css `.chip`; js `chip(tone,label,title)` ~1161 | tones good/warning/serious/critical/neutral; icon + label | (pending tone has no rule) | icon plus word, never colour alone | icon system | 5 |
| Quiet OK state | css `.state-ok` | 5px dot + word | | | tokens | 4 |
| Tag, pill-muted, host-chip, platform-chip | css | neutral meta labels | | | tokens | 4 |
| Score | css `.score`; js `scoreTone` ~1149 | thresholds >=85 good, >=60 warning, else critical | | | tokens | 3 |
| Panel | css `.panel/.panel-head/.panel-body` | | | | tokens | 5 |
| Data table | css `table`, `.cell-primary`, `.cell-sub`, `.site-cell`, `.table-scroll`; js sites view | sortable headers, pinned columns (checkbox, domain, actions) with edge scrims, density, column chooser, bulk bar, group-by | sorted, selected, hover | `aria-sort`, header scope | tokens | 4 |
| Responsive table to cards | css `td::before{content:attr(data-label)}` under 1024px | sites, domains, leads, googleLink tables | | labels via `data-label` | | 4 |
| Uptime strip | css `.uptime-strip`; js `uptimeStrip` ~1756 | `data-state` up/partial/down/none, 22px high | | label text alternative | | 3 |
| Sparkline | js `sparkline` ~3135 | width/height args | | | | 4 |
| Band rail / legend | js `bandRail` ~3230 | position bands | | | | 3 |
| Line chart | css `.chart*`; js `lineChart` ~1376, `bindCharts` ~1637, `niceScale` ~1250 | formats ms/position/count/plain; granularity day/month; `invert`, `gaps`, `partialLast`, `references`, point `note` and `mark` | hover crosshair, keyboard point, partial tail | `tabindex=0 role=img`, arrows/Home/End/Esc, sr-only data table per chart | none | 5 |
| Issue card | css `.issue`; js `issueCard` ~2130 | severity rail (3px), compact, actions Acknowledge/Snooze 7d/Mute/Reopen | grouped, collapsed | buttons labelled | icon system | 3 |
| Collapsible group | css `.group` | by severity/site/problem | collapsed set persisted | | | 4 |
| Filter bar, filter group | css `.filter-bar/.filter-group/.filter-legend` | labelled groups | | | | 4 |
| Segmented control | css `.seg` | | `aria-pressed` | | | 5 |
| Sub-tabs | css `.subtabs/.subtab`; js tab handler ~16437 | underline style | selected | `role=tablist`, arrow/Home/End | | 5 |
| Slide-over drawer | css `.drawer`, `.drawer-nav`; js `buildDrawerNav` ~10184 | `min(720px,100%)`, sections as tabs | open/closed (`visibility` trick) | `role=dialog aria-modal`, focus trap, returns focus | focus-trap | 4 |
| Modal / dialog | css `.modal*`; js `dialog` ~804, `promptDialog` ~972, `confirmDestructive` ~1013 | title, body, confirmLabel, tone, choices, initial; Promise-resolving | stacked | focus trap (`trapFocus` ~708), Escape closes one layer, focus return | | 5 |
| Static modal manager | js `setModalOpen` ~766 | id-based | | | | 4 |
| Toast | css `.toasts/.toast`; js `toast` ~570, `actionToast` ~604 | tone error/success/info; 4s (7s error); action toast 12s (undo) | | container is `role=status aria-live=polite` | | 5 |
| Command palette | css `.palette*` ~3160; js `openPalette` ~12705, `paletteScore` ~12456 | fuzzy score, severity-ranked sites, footer key hints | active row `data-active` | arrows/Home/End/Enter, wraps, Esc | | 4 |
| Keyboard shortcut layer | js `wireEvents` ~12736 | Ctrl/Cmd+K, `g` chords (1.2s), `/`, `r`, `n`, `?`, `1/2/3`, Esc | role-gated | shortcut list modal | | 3 |
| Form field | css `.field/.input/.hint/.field-row`; select with data-URI caret; textarea mono | text, select, textarea, password with toggle | `aria-invalid`, focus ring, disabled | label, hint, `.form-errors` | | 4 |
| Password wrap | css `.password-wrap/.password-toggle` | show/hide | `aria-pressed` | | | 4 |
| Toggle row, choice list | css `.toggle-row/.choice-list/.choice` | native checkbox/radio with `accent-color` | | | | 4 |
| Menu / dropdown | css `.menu/.menu-seg`; js menu keyboard ~24581 | | | keyboard nav | | 4 |
| Bulk bar | css `.bulk-bar` | sticky bottom under 900px with safe-area inset | | | | 4 |
| Banner | css `.banner`; `#connectionBanner` | connection or freshness | | | | 4 |
| Skeleton | css `.skeleton` | shimmer rows | | | | 5 |
| Empty state | css `.empty`, `.note` | icon + h3 + p; dashed inline note | | | | 5 |
| Checklist | css `.checks` | pass/warn/fail/skip icons | | | | 3 |
| Metric grid | css `.metric-grid/.metric` | | | | | 4 |
| Sidebar nav | css `.sidebar/.nav-item/.nav-count` | `aria-current=page` fill + inset 2px accent bar; count badge `data-tone=critical` | | | | 4 |
| Account menu | index.html sidebar foot | avatar, name, role chip; Change password, Users, Sign out | | | | 3 |
| Theme toggle | index.html `#themeToggle`; js `applyTheme` | | `aria-pressed` + label text | | | 5 |
| Brand mark | css `.brand-mark` 26px | gradient square with pulse glyph; `--bare`/`--plate` logo variants | | | | 4 |
| Icon | js `icon(name,size,attrs,weight)` ~244, `ICON` presets | Phosphor regular and bold (bold at 16px and below); throws on unknown name | | decorative by default | Phosphor MIT | 5 |
| Login card | `dashboard/login.html`, `login.js`; css 2429-2795 | | error shake, caps-lock hint, session-ended note | `novalidate`, autofocus, labelled | | 4 |
| Portfolio card/grid | css `.portfolio-grid/.portfolio-card`; `src/portfolioPage.js` | 16:10 screenshot | | filter chips `aria-pressed` | | 3 |
| Document kit (A4) | `src/invoiceHtml.js`, `src/seoReportHtml.js`, `src/proposalHtml.js` | sheet, eyebrow, figures grid, table, banner, footer band | | | puppeteer-core | 3 |
| Status portal sections | `src/clientPortal.js` | now-card, uptime strip, speed, security, search, work list, invoices, contact | up/down/stale | | | 3 |

Missing primitives (see Inconsistencies): tooltip (native `title` only, 6 in index.html), switch/toggle control, date picker (native `datetime-local` and `month`), avatar component (inline), popover, pagination, tree, accordion beyond `.group` and `details.daily`.

## Layouts and page templates

- **App shell** (`.app` grid `232px 1fr`): sticky 100vh sidebar (brand mark, ten nav items with Phosphor icons and a critical-count badge on Action Center, a foot with Alerts and Last sweep stats, the theme toggle and an account menu), a sticky blurred topbar (title, search trigger, action buttons), and `.content` (max 1560px). Under 900px the sidebar becomes an off-canvas left drawer opened by a hamburger. There is no bottom navigation.
- **Views** (hash-routed, `view-*` sections in `index.html`): `issues` (Action Center, default), `sites`, `servers`, `portfolio`, `analytics`, `seo`, `leads`, `billing`, `domains`, `settings`. Roles hide elements with `data-owner-only` and `data-seo-only`.
- **Action Center**: four stat tiles ("Broken now", "Needs fixing", "Waiting on you", "Site offline" or "All sites up"), a labelled filter bar, then severity-grouped collapsible issue cards.
- **List / detail**: Sites table (dense, sticky pinned columns, column chooser, bulk bar) opening a 720px slide-over drawer with a tab strip (Availability, Homepage, Response, TLS, Security, Vitals, SEO, AEO, Accessibility, Traffic, Search, Issues, Work, Portal, Setup, WordPress). The CSS comment concedes that twelve-plus tabs wrap and the real fix is fewer sections.
- **Settings and Analytics**: `role=tablist` sub-tabs inside a view.
- **Billing**: invoice list, an invoice modal, India GST fields, UPI QR; invoices also render as an A4 document and a client-facing portal row.
- **Admin**: Users (add user, reset password, user secret one-time reveal), Account (change password), Servers (add server), Domains (DNS TXT modal), Leads (lead modal, outreach copy), Effort modal (dialog table that collapses to cards at 640px).
- **Auth**: `login.html` two-column at about 1040px (statement plus support line, frosted card), stacked under 900px. Ambient glows, graph-paper grid, a heartbeat SVG trace that sweeps every 7s. Role-neutral static copy because it is served before auth.
- **Public page**: `src/portfolioPage.js` - light, centred h1 `clamp(32px,4.4vw,44px)` weight 800, filter chips, `repeat(auto-fill,minmax(280px,1fr))` card grid with 168px top-anchored screenshots, IntersectionObserver reveal, WhatsApp contact block.
- **Client portal**: `src/clientPortal.js` - single column max 760px, one coloured-edge "Right now" card, then uptime strip, speed (an average-response hero figure, a response chart and vitals), security, search, work list, "Invoices due" (each row has a "View and pay" button and an overdue badge such as "Overdue by 3 days"), contact footer ("WhatsApp us", a call link and an email link, each shown only where the agency settings can make it work; a WhatsApp link is only built from a phone number that carries its country code). Noindex, no-referrer, "private to you" notice.
- **Printed documents**: A4 invoice (GST, UPI QR, `@page` A4 portrait, Chromium footer template "Page x of y"), A4 proposal "deck" (`packSheets` mm-measured pagination, gradient footer band), A4 monthly SEO report (4-up figures, static SVG position chart with a dashed running month).
- **Generated prospect page**: `src/sitePreview.js` - a mock site per business category from a Google listing.
- **State templates**: empty (`.empty`: icon, h3, p), inline note (`.note`, dashed), loading skeleton (`.skeleton`), error ("Could not load the fleet" plus reason plus "Try again"), connection banner, "signed-out veil" after a 401.

## UX patterns

- **Forms.** Hand-built. `novalidate` plus own checks; `aria-invalid` turns the border red; a `.form-errors` summary. Password fields get a show/hide toggle with `aria-pressed`, Caps Lock hint on login, one-time secret reveal (`.cred-revealed`). Money inputs convert rupees to paise (`paiseInput`, `rupees`). The login username is optional by design (the owner leaves it blank, hint copy says so).
- **Confirmation and destructive actions.** Never `window.confirm`. `confirmDestructive({title, lead, items, confirmLabel, note})` lists exactly what will be affected (first 12, then "...and N more"); `promptDialog` for text input; `dialog` with `choices` for radio-style decisions. Dialogs are Promise-based so call sites read linearly.
- **Undo over confirm.** Reversible actions use `actionToast` (12s with an action button) instead of a prior dialog.
- **Loading and optimism.** `busy(button, label)` sets `data-busy` and a spinner (distinct from `:disabled` so a busy button is not styled as unavailable); `.skeleton` for first loads; list refresh every `REFRESH_MS = 30000`; the page stays usable with a connection banner when the network drops; tiles pulse when a value changes; `countTo` animates numbers 480ms.
- **Toasts.** 4s default, 7s for error, 12s for undo, `role=status aria-live=polite` container, bottom-right.
- **Keyboard.** Ctrl/Cmd+K palette (fuzzy score, severity-ranked sites, arrows, Home/End, Enter, wraps); `g` then `a`/`s`/`d`/`,` to jump (1.2s window); `/` search sites; `r` refresh; `n` add site; `?` shortcut sheet; `1`/`2`/`3` severity filter; Esc closes exactly one layer (layer list in `setModalOpen` plus `openDialogs`). Tabs and menus have their own arrow/Home/End handlers. The `seo` role only gets `r` and `?`.
- **Routing and state.** URL-hash (`stateToHash`, `parseHash`, `syncUrl`, `goTo`), so every view and filter is linkable and Back works. Persisted preferences (theme, density, hidden columns, grouping, collapsed groups) via `persist()` and `DashboardPreferences`.
- **Focus management.** `trapFocus` is a stack; the top trap handles Tab; release restores focus to the opener or a fallback; drawers use `visibility` so closed panels leave the tab order; the focus ring is `2px solid var(--accent)` with 2px offset; inputs use a 3px soft ring.
- **Mobile.** Table to stacked cards under 1024px; off-canvas nav under 900px; bulk bar sticks to the bottom with a safe-area inset; 44px targets on coarse pointers; `.touch-only` Search button because there is no `/` key on a phone; `tile` grid goes 2-up.
- **Accessibility details.** Charts expose an sr-only data table plus keyboard stepping; `aria-sort`, `aria-pressed`, `aria-current=page`, `aria-live` on toasts; counts of labels (`aria-label` x52 in app.js, x55 in index.html); `.sr-only` utility including a `table.sr-only` fix; reduced motion honoured.
- **Performance.** No bundle; fonts latin-subset at about 25 KB, `font-display: swap`, immutable cache; reveal animations are IntersectionObserver-gated and capped at 8; icons inlined so no request; CSS is a single 224 KB file and JS a single 1.1 MB file with no code splitting (a weakness).
- **Security in the UI.** Tagged template `html\`\`` escapes every interpolation, `raw()` opts into trusted markup, `setHtml(el, tpl)` also arms reveals, `safeLink()` allows only http(s). The 401 handler `leaveForSignIn()` shows a veil and redirects with `?reason=ended` and a plain sentence.
- **Honest-data patterns.** `unconfirmed` stale tag, "Not connected", "not collected yet", partial-period dashed tails, per-chart scope notes.

## Content and copy

- **Tone.** Plain operator-to-operator, evidence plus fix, no marketing voice, no exclamation marks, no emoji. Sentence case labels; micro-labels in uppercase with 0.04 to 0.06em tracking. Uses an em dash and a middle dot as separators.
- **Status vocabulary.** "Broken now" ("Costing traffic or trust while it stays open."), "Needs fixing" ("Degrading results or heading for a failure."), "Waiting on you" ("Setup steps that unlock more monitoring."), "Site offline" and "All sites up".
- **Buttons are verbs.** Acknowledge, Snooze 7d, Mute, Reopen, Re-check, Dev brief, Run all checks, Add site, Bulk WP logins, Export CSV, Report; bulk forms "Acknowledge all", "Snooze all 7d", "Mute all".
- **Empty and error states** say what is missing and why: "Could not load the fleet" plus the reason and "Try again"; "Not enough history yet. This chart fills in as checks accumulate."; session end: "Your session ended. Taking you to the sign-in page."
- **Login copy.** Statement "The agency's workspace for client sites." Support "Sign in to see the work your account covers." Username hint "Use the username you were given. The owner leaves this blank."
- **Shortcut sheet copy.** "Command palette - anything, by name", "Action Center", "Sites", "Domains", "Settings", "Search sites", "Refresh data", "Add sites", "Filter by severity", "Close panel or dialog", "This list".
- **Invoices.** "Draft. This is not a tax invoice yet: it has no number and may still change.", "Paid in full. Thank you.", "This is a computer-generated invoice and needs no signature." Document titles by type: Tax invoice, Bill of supply, Invoice.
- **Client portal.** Section titles "Right now" (or "Latest check" when the last check is old), "Uptime", "Speed", "Security and certificates", "Search", a work-list heading and "Invoices due"; lede "How your site is doing and what we have done for it. Every figure says when it was measured."; invoice note "Each invoice opens with a UPI code for exactly what is left to pay, and a PDF copy."; contact heading "Questions about any of this?" with "Talk to <name> directly."; source line builds from what is present ("Every figure here comes from our monitoring and Google. The work list is our own record of what we did."); "This page is private to you. Anyone with the link can open it, so please share it only with people you would show these figures to."
- **Rules visible in code.** Facts only, never invent services or prices (proposal and portfolio); typeset printed prose with curly quotes (`prose()`); a destructive dialog names what is affected; confidence is stated, not implied. No explicit banned-word list exists in the repo.
- **Terminology.** site (not "property"), sweep (a monitoring pass), Action Center, issue, acknowledge, snooze, mute, brief, drawer, lead, portal, work log.

## Localisation

English only, `lang="en"`. No i18n mechanism, no string catalogue; all copy is hard-coded in JS, HTML and the server renderers. Formats:

- Dates are pinned to en-GB in `formatDate` ("22 Aug 2026"), `shortDate`, `dueCopy`; `timeAgo` gives "just now", "Nm ago", "Nh ago", "Nd ago", then an absolute date after 30 days.
- Durations: `formatMs` prints ms or 2-decimal seconds.
- Numbers: `formatNumber` uses `toLocaleString()` with the browser locale (so digit grouping differs by viewer); `formatPct(value, digits=1)`.
- Currency: Indian rupee helpers `inr` (paise to formatted), `inrWhole`, `paiseInput`, `rupees`; invoices are India GST (CGST/SGST/IGST fields) with UPI QR payment; phone numbers via `formatPhone`; WhatsApp and AiSensy outreach.
- Inconsistency: chart day labels use the browser locale (`undefined`) while month-short labels are pinned to en-GB and `formatMonthLong` uses the browser locale; the portal shows a zone name from `zoneName(model.timeZone, model.now)`.
- Direction: LTR only; no logical properties.

## Inconsistencies

Ordered by how much a shared design system should care.

1. **Six unrelated token sets.** Dashboard dark (`#4a86f7`), dashboard light (`#0099ff`), portfolio and client portal (`#2f80ed`), proposal/report/invoice (`#2681ff`, violet `#ab15ff` vs the dashboard's `#6a5cf2`), per-family site previews, and a favicon gradient (`#4a86f7` to `#7b5ce5`) that does not match the in-app gradient (`#2f80ed` to `#6a5cf2`). Ink greys differ everywhere (`#333940`, `#1b2028`, `#17171c`). Good greens differ (`#2a9e88`/`#45d6be` dashboard, `#0ca30c` portal, `#1a7f4b` report and invoice). WhatsApp green differs (`#1fab54` portfolio vs `#15803d` portal). Fonts: Manrope in dashboard, portfolio, portal and preview; Inter (not embedded, system-installed) in proposal, report and invoice.
2. **Documented rules contradicted by code.** The type scale claims eight steps, yet 10.5, 11.5, 12.5, 14.5, 15.5 and 27px exist and the `--fs-*` tokens are used about 8 times against 300 or more literals. Radius tokens are bypassed by literals. There are no spacing tokens. The CSS header says "single committed dark theme" yet a light theme exists. Stale comments: "app chrome is light and the proposal cover is dark" (app.js ~25545), and a header in `proposalHtml.js` saying 16:9 landscape deck while the code is A4 portrait.
3. **Light-theme leftovers on a dark canvas.** About 18 `rgba(16,22,34,...)` literals (shadows, scrims, login grid lines, password-toggle hover, table-scroll edge gradients) are near-invisible on dark. The drawer and modal scrims (`.28` and `.32`) barely dim the page on dark. `.btn` has `inset 0 1px 0 rgba(255,255,255,.5)` in both themes.
4. **Missing style for a used tone.** `chip('pending', ...)` is called (and the `ICON.pending` glyph exists) but `.chip[data-tone='pending']` has no rule, so "Waiting on you" counts render unstyled (visible in `shots/issues-desktop.jpg`).
5. **Theme control gaps.** The toggle exposes both `aria-pressed` and a changing label (a double signal that screen readers may announce confusingly). No system-preference option, no `theme-color` meta, `color-scheme` does not switch.
6. **Locale inconsistency.** Mixed pinned en-GB and browser-locale formatting (see Localisation).
7. **Breakpoint and layering soup.** Nine desktop-first breakpoints with no scale, 14 magic z-index values, 12 `!important`, id-selector overrides like `#sitesTable ...` hard-coding one table in the global stylesheet, inline `style=` attributes in `index.html` (for example fixed widths and `justify-content`).
8. **Monoliths.** 1.1 MB single JS file with 482 top-level functions and no module boundaries, 224 KB single stylesheet, a 9.7k-line server. No code splitting, no way to reuse a component without copying.
9. **Mobile weaknesses.** Navigation is a hamburger drawer, not a bottom bar. The topbar's five actions wrap onto two rows at 390px and push content down. The Sites filter bar (four groups with ragged widths) fills the first phone screen before any data. The drawer tab strip has twelve-plus tabs wrapping in rows. The committed `mobile-drawer.png` shows the drawer title clipped under the Dev brief and Re-check buttons at 375px.
10. **Desktop clipping bug still reproducing.** At 1440px the Sites table clips the SEO column header (shows "S") and the right-most red SSL chips behind the sticky actions column (`shots/sites-desktop.jpg`).
11. **Duplicated document CSS.** `.sheet`, `table`, `th`, `td`, `.n`, `.eyebrow` and the footer are copied near-verbatim between `invoiceHtml.js` and `seoReportHtml.js`; `escape()` and `prose()` live in `proposalHtml.js` and other renderers import them from there. `clientPortal.js` and `portfolioPage.js` each carry their own full `:root`.
12. **Icon duplication.** Phosphor path data is copied inline across `index.html`, `login.html`, `app.js` and `src/portfolioPage.js` rather than from one sprite; `PH_BOLD` and `PH_REGULAR` maps in app.js are the closest thing to a registry.
13. **No tooltip, switch, date-picker or form library.** Native `title`, native checkboxes with `accent-color`, native pickers, hand-built validation. Fine for one app, a gap for a system.
14. **Repo clutter.** Four screenshots (`domains-375.png`, `mobile-drawer.png`, `mobile-sites.png`, `sites-375.png`) committed at the repo root; stale `requirements.txt` (`requests==2.31.0`, `urllib3==2.0.7`) from a dropped Python implementation.
15. **Unimplemented doctrine.** Aspirational architecture docs (4/8px grid, GSAP, Lenis, glassmorphism, WebGL) describe a different product and are not reflected here.

## Module inventory

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| tokens-dark-ramp-and-status | design-tokens-theme | dashboard/styles.css (1-244) | 5 | 4 | low | S |
| theme-switch-light-dark | design-tokens-theme | dashboard/theme.js, dashboard/styles.css (7006-7033), dashboard/app.js (25566-25622) | 5 | 4 | low | S |
| motion-kit-and-grain | design-tokens-theme | dashboard/styles.css (motion, reveal, grain, reduced motion), dashboard/app.js (119-175) | 4 | 4 | low | S |
| preferences-store | other | dashboard/preferences.js | 4 | 4 | low | S |
| safe-html-templating | observability-security | dashboard/app.js (20-80, 677) | 5 | 4 | low | S |
| icon-system-phosphor | ui-component | dashboard/app.js (PH_BOLD, PH_REGULAR, icon, ICON), dashboard/index.html, dashboard/fonts/NOTICE.txt | 4 | 4 | low | S |
| button-system | ui-component | dashboard/styles.css (~600), dashboard/app.js (busy ~1184) | 5 | 4 | low | S |
| status-chip-and-quiet-ok | ui-component | dashboard/styles.css (.chip, .state-ok, .tag), dashboard/app.js (chip ~1161, scoreTone ~1149) | 5 | 4 | low | S |
| stat-tile-countup | ui-component | dashboard/styles.css (~731), dashboard/app.js (renderIssueTiles ~1817, countTo ~164) | 4 | 4 | low | S |
| form-controls-and-validation-ux | forms-validation | dashboard/styles.css (.field, .input, .form-errors, .password-*), dashboard/login.js, dashboard/login.html | 4 | 3 | low | M |
| responsive-data-table | ui-component | dashboard/styles.css (table, pinned columns, cards under 1024), dashboard/app.js (sites view) | 4 | 3 | medium | M |
| segmented-filter-and-subtabs | ui-component | dashboard/styles.css (.seg, .filter-*, .subtabs), dashboard/app.js (tab handler ~16437) | 5 | 4 | low | S |
| modal-dialog-focus-trap | ui-component | dashboard/app.js (trapFocus ~708, setModalOpen ~766, dialog ~804, promptDialog ~972, confirmDestructive ~1013), dashboard/styles.css (.modal*) | 5 | 4 | low | M |
| toast-and-undo | ui-component | dashboard/app.js (toast ~570, actionToast ~604), dashboard/styles.css (.toasts) | 5 | 4 | low | S |
| slide-over-drawer-tabs | layout-page-template | dashboard/styles.css (.drawer*), dashboard/app.js (buildDrawerNav ~10184) | 4 | 3 | medium | M |
| command-palette | ui-component | dashboard/styles.css (~3160), dashboard/app.js (paletteScore ~12456, openPalette ~12705) | 4 | 4 | medium | M |
| keyboard-shortcuts-and-hash-routing | app-shell-desktop-mobile | dashboard/app.js (wireEvents ~12736, stateToHash ~11624, parseHash ~11712, syncUrl, goTo) | 4 | 4 | medium | M |
| app-shell-sidebar-topbar | app-shell-desktop-mobile | dashboard/styles.css (.app, .sidebar, .nav-item, .topbar, .content), dashboard/index.html | 5 | 4 | medium | M |
| login-screen | layout-page-template | dashboard/login.html, dashboard/login.js, dashboard/styles.css (2429-2795) | 4 | 4 | low | S |
| svg-line-chart-a11y | analytics-reporting | dashboard/app.js (niceScale ~1250, lineChart ~1376, bindCharts ~1637), dashboard/styles.css (.chart*) | 5 | 4 | low | M |
| micro-charts-sparkline-strip-rail | analytics-reporting | dashboard/app.js (sparkline ~3135, uptimeStrip ~1756, bandRail ~3230), dashboard/styles.css (.uptime-strip, .band-*, .histo, .mini-bar) | 4 | 4 | low | S |
| issue-triage-card-list | ui-component | dashboard/styles.css (.issue, .group), dashboard/app.js (issueCard ~2130, CONSEQUENCE, SEVERITY_META) | 3 | 4 | medium | M |
| empty-skeleton-banner-states | ui-component | dashboard/styles.css (.empty, .note, .skeleton, .banner), dashboard/index.html (#connectionBanner), dashboard/app.js (api ~537, leaveForSignIn ~524) | 5 | 4 | low | S |
| format-helpers-en-gb-inr | other | dashboard/app.js (timeAgo ~1052, formatDate ~1073, shortDate, dueCopy, formatMs, formatNumber, formatPct, inr ~21927, formatPhone ~19002) | 3 | 3 | medium | S |
| a4-invoice-document-gst-upi | documents-pdf-export | src/invoiceHtml.js, scripts/smoke-test.js | 3 | 4 | high | M |
| a4-proposal-deck-packer-and-typesetter | documents-pdf-export | src/proposalHtml.js, scripts/proposal-fixtures.js | 3 | 4 | high | L |
| seo-monthly-report-html | documents-pdf-export | src/seoReportHtml.js | 3 | 4 | high | M |
| pdf-render-service | documents-pdf-export | src/pdf.js | 4 | 4 | low | S |
| public-portfolio-page | content-seo-marketing | src/portfolioPage.js | 3 | 3 | medium | M |
| client-status-portal-page | layout-page-template | src/clientPortal.js | 3 | 4 | high | L |
| prospect-site-preview-families | content-seo-marketing | src/sitePreview.js | 3 | 3 | medium | L |
| ui-e2e-and-demo-seed | testing-qa | scripts/ui-test.js, scripts/seed-demo.js, scripts/test-clock.js, .github/workflows/ci.yml | 4 | 4 | medium | M |
| design-plugins-and-reference-blueprints | dev-process-agents | .claude/settings.json, architecture/reusable_design_blueprints.md, architecture/tech_stack_and_design_standards.md, architecture/setup_design_systems_sop.md | 2 | 2 | low | S |

## Module notes

- **tokens-dark-ramp-and-status.** The strongest asset. A dark ramp with measured contrast steps, translucent borders, colour-blind-checked status pairs (fill plus a lighter "ink" for text on dark), series colours deliberately separate from status colours. Extract as tokens with the type scale and radii, add the missing spacing, z-index and breakpoint tokens, and fix the literal bypasses before reuse. Parameterize accent and gradient.
- **theme-switch-light-dark.** Tiny, but encodes a real lesson (external pre-paint script under strict CSP; write the preference only on user action). Generalise by adding `prefers-color-scheme` as the default when nothing is saved, a `theme-color` meta, and a tri-state (system, light, dark). Light block must also override gradient and `--accent-deep`, and replace the `rgba(16,22,34,...)` literals with scrim tokens.
- **motion-kit-and-grain.** `revealLists` (IntersectionObserver, 24ms stagger, cap 8), `enterView`, `countTo`, shimmer, tile pulse, and a reduced-motion policy that keeps spinners alive. Grain overlay is optional flavour.
- **preferences-store.** Drop-in guarded localStorage. Already Node-requirable and under test. Parameterize key names.
- **safe-html-templating.** `html`, `raw`, `escapeHtml`, `setHtml`, `safeLink` give XSS-safe string templating with zero dependencies. A good default for any vanilla-JS admin UI; pair with the strict CSP rule.
- **icon-system-phosphor.** Inline path maps with a throwing lookup and a bold-at-small-sizes rule. In a system, build a sprite or generator and remove the four copies. Keep MIT notice.
- **button-system.** Includes the `data-busy` spinner that is separate from disabled, and the primary button that loses its fill when disabled. Replace the white inset highlight with a token.
- **status-chip-and-quiet-ok.** Tone-plus-icon-plus-label chips and the "healthy is quiet" rule. Add the missing `pending` tone. Reuse is high for any monitoring, CI or ops UI.
- **stat-tile-countup.** Clickable filter tiles with `aria-pressed`, tone-coloured values and a changed-value pulse.
- **form-controls-and-validation-ux.** Field, input, select, textarea, password toggle, Caps Lock hint, `aria-invalid`, error summary, one-time secret reveal. There is no schema-driven validation; a system should add one.
- **responsive-data-table.** Pinned columns with edge scrims, density attribute, column chooser, bulk bar, sortable headers, and the `data-label` card collapse. Specific table CSS leaks in by id selectors; the SEO header and SSL chip clipping is an open defect. Needs generalisation into a column-config driven component.
- **segmented-filter-and-subtabs.** Small, accessible, general. Tabs have arrow/Home/End handling.
- **modal-dialog-focus-trap.** The most reusable behaviour: stacking focus traps with fallbacks, one-Escape-one-layer, Promise dialogs, destructive confirm that lists what will be affected. Isolate from global `app.js` state (`focusTraps`, `modalReleases`, `openDialogs`) into one module.
- **toast-and-undo.** Tone-aware toasts and an action toast for undo. Aria-live container.
- **slide-over-drawer-tabs.** `visibility` trick keeps closed panels out of the tab order. Tab strip needs a scroll or overflow strategy (current: wraps).
- **command-palette.** Fuzzy scoring, severity-ranked entries, key hints in the footer. Items come from app state; abstract to a provider interface.
- **keyboard-shortcuts-and-hash-routing.** Chords with a time window, role-gated, shortcut sheet, and a small hash router with parse and sync. Coupled to this app's state shape.
- **app-shell-sidebar-topbar.** Sidebar, sticky blurred topbar, off-canvas under 900px, count badges, role-gated nav items, white-label brand mark. Add a bottom-nav option for phones.
- **login-screen.** Self-contained pre-auth page with role-neutral copy, show/hide password, Caps Lock hint, session-ended notice, and the heartbeat motif. Easy to rebrand.
- **svg-line-chart-a11y.** Dependency-free chart: nice scale snapping to 1/2/2.5/5 x 10^n, HTML axis labels so type does not scale with the viewBox, invert, gaps, partial-last dashed tail, reference lines, notes, keyboard stepping, sr-only table, unique gradient ids per chart (`chartSeq`). Tied to `CHART_FORMATS` and `CHART_GRANULARITIES` for ms, position, count; extend the formats.
- **micro-charts-sparkline-strip-rail.** Sparkline, 30-day uptime strip, band rail, histogram and mini-bar. All SVG or CSS.
- **issue-triage-card-list.** Severity rail card with grouped collapsible sets and ack/snooze/mute lifecycle plus consequence ranking. The pattern generalises (alerts, tickets, audit findings) but the data model is monitoring-specific.
- **empty-skeleton-banner-states.** Honest empty, loading, error and connection states, plus the signed-out veil. Copy rules can be a content module.
- **format-helpers-en-gb-inr.** `timeAgo`, `formatDate`, `dueCopy` and rupee helpers. Parameterize locale and currency; fix the browser-locale inconsistency.
- **a4-invoice-document-gst-upi.** A4 invoice HTML with status banners, document titles by type, UPI QR block, `@page` rules and the Chromium footer template "Page x of y". High coupling to Indian GST fields; the structure is reusable, the fields are not.
- **a4-proposal-deck-packer-and-typesetter.** Real value is `prose()` (curly-quote typesetter), `escape`, `safeHttpUrl`, and `packSheets` (mm-measured pagination with `SHEET_CAPACITY_MM = 253`, `SECTION_GAP_MM = 27`). Content blocks are agency-specific. Extract the packer and typesetter as a "print layout" kit.
- **seo-monthly-report-html.** A4 monthly report with 4-up figures, a static SVG position chart (dashed running month), keyword table, authority, work list, commentary. Shares CSS with the invoice; fold both into one document kit.
- **pdf-render-service.** `createPdfService` over puppeteer-core with a concurrency gate (`PDF_MAX_CONCURRENT`), bounded queue (`PDF_MAX_QUEUE`) and a TTL cache. Likely also owned by the platform lens; listed here because every document depends on it.
- **public-portfolio-page.** Light, filterable portfolio with a marketing-only rule. The grid, chips and WhatsApp CTA block are reusable.
- **client-status-portal-page.** Client-readable status page: coloured-edge "Right now" card, plain-language vitals, uptime strip, work list, invoices, contact footer, noindex and no-referrer. Strong copy rules ("Every figure says when it was measured"). Heavily coupled to the monitoring model.
- **prospect-site-preview-families.** 11 category families, each a palette plus a look (hero, type, shape, ground, pattern); no script; facts only from the listing with labelled "Sample" slots; contrast checks. A reusable "themed mock site generator" idea, coupled to the Google Places listing shape.
- **ui-e2e-and-demo-seed.** Playwright run at 1440x900 and 390x844 that fails on any console or page error; a deterministic 24-site demo seed (PRNG) which also makes the UI renderable offline; CI jobs check, lint, ui and gitleaks.
- **design-plugins-and-reference-blueprints.** `.claude/settings.json` enables plugins `impeccable@impeccable`, `taste-skill@taste-skill`, `frontend-design@claude-code-plugins`. Reference snippets (canvas cursor, magnetic CTA, spotlight cards, film grain, ScrollSmoother) are not used in the dashboard; low reuse, noted for completeness.

## Coverage

**Read in depth.** `dashboard/styles.css` (about lines 1-4770, 6259-7860 plus targeted greps over the rest, for token, font-size, radius, colour, z-index, breakpoint and `!important` statistics); `dashboard/app.js` (lines 1-1800, 1817-2236, 3135-3265, 14340-14600, 25540-25623, plus a function inventory by grep and targeted reads of the dialog, focus-trap, theme and chart sections); `dashboard/theme.js`, `dashboard/preferences.js`, `dashboard/index.html` (structure, views, modals, nav), `dashboard/login.html`, `dashboard/favicon.svg`, `dashboard/fonts/NOTICE.txt`; `src/clientPortal.js` styles, render function and footer; `src/portfolioPage.js`; `src/proposalHtml.js` (tokens, typesetter, pagination constants); `src/invoiceHtml.js` and `src/seoReportHtml.js` (tokens, structure, exports); `src/sitePreview.js` (families and looks); `src/pdf.js` (service shape); CSP and `/fonts` handling in `server.js` (about lines 418-544); docs `gemini.md`, `findings.md`, `progress.md`, `task_plan.md`, `architecture/tech_stack_and_design_standards.md`, `architecture/reusable_design_blueprints.md`, `architecture/setup_design_systems_sop.md`; `.claude/settings.json`, `package.json`, `.github/workflows/ci.yml`, `.env.example` (variable names and empty-or-not only).

**Rendered.** Local copy of the repo in a scratch directory with `npm ci --omit=dev --ignore-scripts`, seeded by `scripts/seed-demo.js` (24 sites, 8 critical, 39 warnings, 2 pending), served on a throwaway port with a throwaway demo credential, driven by Playwright and Chromium: login, Action Center, Sites, command palette, drawer in dark; Action Center and Sites in light; Action Center, nav drawer and Sites at 390px. No console or page errors. The server was stopped afterwards. Nothing in `/home/user/web-dashboard` was modified.

**Skimmed only (named so downstream knows).** `dashboard/login.js` (255 lines, copy and behaviour taken from the HTML and CSS and a partial read), the Settings, Leads, Billing, Users, Account, Servers and Domains screens in `app.js` (read through class names and the function inventory, not line by line; so their exact form copy is not catalogued), `.users`, `.account`, `.server-*`, `.route-*`, `.usage-*`, `.funnel-*`, `.sweep-*`, `.offpage-*` CSS groups (named, not read), `src/pitch.js`, `src/outreach.js`, `src/notify.js`, `src/notifyRules.js` and `src/telegramBot.js` (not read; outbound messaging tone, such as the Telegram alerts and WhatsApp outreach text, is absent from this report), `scripts/ui-test.js` (10,997 lines, read in fragments to confirm viewports and the zero-console-error rule), `scripts/smoke-test.js` (53,213 lines, grep-level only).

**Not UX-relevant, skipped on purpose.** `src/collectors/*` (28 files: uptime, ssl, dns, domains, vitals, seo, aeo, accessibility, integrity, wordpress, places, google, hostinger, whm and others - data collection, platform lens), the remaining `src/*.js` logic modules (store, scheduler, runner, notify, users, secrets, openbao, seoAdvice, prospect, pipeline, profitability and so on; 81 files under `src/` in total, platform lens), `server.js` outside the CSP and fonts routes (9.7k lines), `tools/*.py` (29 tracked scripts: one-off WordPress, Elementor and theme build or site-fix scripts such as `build_theme.py`, `zip_theme.py`, `rebuild_gallery.py`, `optimize_html.py`, `package_standalone_html.py`, `setup_design_systems.py`; deployment tooling for client sites, not a UI surface), `architecture/*` (17 docs, only the three design docs above read; the rest, for example `award_winning_site_analysis.md`, `motion_and_webgl_choreography.md`, `core_web_vitals_mobile_spec.md`, `webgl_performance_optimization_sop.md`, `wordpress_*_sop.md`, `monitoring_sop.md`, `analytics_seo_sop.md`, two JSON schemas, concern the separate client-site build workflow), `API.md` (297 KB) and `MONITORING.md` (252 KB) not read, `Dockerfile`, `docker-compose.monitor.yml`, `docker-entrypoint.sh`, `railway.json`, `eslint.config.js`, `.dockerignore`, `.gitignore`, `package-lock.json`, `requirements.txt`, the four root PNGs (two viewed), the two woff2 files (binary).

**Tracked file counts.** 170 files: `src` 81, `tools` 29, `architecture` 17, `dashboard` 11, `scripts` 8, plus 24 root files (`server.js`, docs, config, four PNGs, `.github`, `.claude`).

**Secrets.** No secret values were copied. Findings are recorded by path and kind only in the structured output: `gemini.md` and a former `inventory.json` held plaintext credentials in earlier commits (per `progress.md` and `task_plan.md`, since redacted but not rotated, so still recoverable from git history). `.env.example` contains variable names with empty values for every secret-like entry.
