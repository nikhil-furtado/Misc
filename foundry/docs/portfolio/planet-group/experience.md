# planet-group (City OS) - EXPERIENCE lens

Repo: `/home/user/planet-group` (read-only). Surveyed by reading brisk.css (1314 lines), Base.astro (913), every page and component in `apps/site/src`, every dashboard component in `apps/dashboard/src`, the tools that emit visual artefacts (`tools/assets.mjs`, `tools/newsletter.mjs`, `tools/validate.mjs`, `tools/audit.mjs`), and by building the Goa portal and running the dashboard in a scratch copy under Playwright. Screenshots (6, under `shots/`): `01-home-desktop.jpg`, `02-search-palette.jpg`, `03-guide-detail.jpg`, `04-registry-hub.jpg`, `05-dashboard-city.jpg`, `06-home-mobile.jpg`.

There is no CLAUDE.md, DESIGN.md, PRODUCT.md or design doc in this repo. The only docs are README.md, `docs/CITY-DATA-SCHEMA.md`, `docs/LAUNCH-PLAYBOOK.md`, `docs/DEPLOYMENT.md`. Design decisions are therefore recovered from code. The scout hint ("six portals, magazine style UI, 74MB mostly assets") is confirmed: six cities (goa, kochi, jaipur, bengaluru, coorg, chikmagalur) all status `preview`, one shared Astro template, one Next.js admin. There is no Tailwind, no component library, no Radix, no charts library, no animation library and no test suite.

## Design language

- Name and lineage: "Brisk Neo-Editorial" (README line 5). `brisk.css` says it was "ported from Planet Mysuru 'Mysuru Pulse'" (line 2) and the magazine block is "Planet Mysuru v10.3.1" (line 347). Planet Mysuru is a separate live WordPress portal listed as `live-external` in `cities/_network/network.json`, so the look has production lineage outside this repo.
- Personality: neo-brutalist sticker-pop magazine. Every surface is a white or tinted card with a 2px near-black (`#101114`) outline and a hard offset shadow with zero blur (`4px 4px 0`, `5px 5px 0`, `6px 6px 0`). Hover "pops" the element up-left by 1-2px and grows the shadow. Labels are tiny uppercase tracked text on rotated (-1.5deg) yellow "stickers". Everything interactive is a pill (`border-radius: 9999px`). Four saturated flat accents (blue, yellow, green, red) are used as tints for tiles and as the four quadrants of the logo emblem. Canvas is warm cream (`#faf7f0`) behind white cards; the page body itself is white and the cream appears in panels and the dashboard.
- Typography personality: Bricolage Grotesque 800 with -0.02em tracking for headings and numerals, Figtree 400-800 for body. Headings use `line-height: 1.15`, body `1.6`.
- Audience: Indian city residents, visitors, remote workers, founders, local brands and sponsors ("Reach high-intent founders, remote operators, cultural travelers, and civic decision-makers"). India-mobile habits are designed for: floating bottom dock, WhatsApp copy buttons for itineraries and shortlists, IST clock in the top bar, INR pricing with Indian digit grouping.
- Editorial positioning: "Independent guide to <City>", "100% Independent Local Journalism" badge, "zero paid fluff", "Verified" used as a trust word on registries, directory and events. Tagline on every masthead: "one city, many stories".
- Brand rules (explicit in code or docs):
  1. Only logo text/eyebrow, logo image, domain, tagline, topbar text and content change per city (`brisk.css` header comment line 3, README line 5). Palette, type, layout are identical across cities.
  2. Zero Unicode emoji anywhere (pictographs fail `tools/validate.mjs` and `tools/audit.mjs`; (c), (R), TM allowed). Icons are inline stroke SVGs (viewBox 24, stroke-width 2.3-2.6, round caps and joins, `currentColor`), hand-pasted on every use.
  3. Brand name format `Planet <City>`; eyebrow `PLANET` above a display wordmark of the city name; strapline "one city, many stories".
  4. Real photography with licence credit ("Photo: <author> (CC BY 3.0) via Wikimedia Commons") rendered under images; generated SVG covers are the fallback.
  5. Preview vs live: `status != "live"` shows a yellow PREVIEW banner, `noindex, nofollow` and `Disallow: /`.
- Admin console uses the same language at higher density (254-line `globals.css`), with a yellow-header table, status chips and a dark terminal log panel.
- Imagery treatment: images sit inside bordered frames, `object-fit: cover`, `object-position: center 20-22%` (faces and horizons), hover zoom 1.03-1.05, gradient scrims `rgba(16,17,20,0 -> .88/.96)` for text over photos.

## Tokens

Source of truth: `apps/site/src/styles/brisk.css` lines 5-26 (`:root`). Dashboard copy: `apps/dashboard/src/app/globals.css` lines 3-19. There is no Tailwind config, no theme file and no token JSON.

### Colour (declared custom properties)

| Token | Value | Semantic role | Where |
| --- | --- | --- | --- |
| `--surface` | `#ffffff` | page / card surface (used once as var; `#fff`/`#ffffff` literal appears 81 times) | brisk.css:9 |
| `--cream` | `#faf7f0` | warm canvas, panels, form wells | brisk.css:10, globals.css:6 |
| `--cream-2` | `#f6f4ee` (dashboard `#f2eee4`) | image placeholders, secondary wells | brisk.css:11, globals.css:7 |
| `--ink` | `#101114` | text, borders, shadows, dark sections and footer | brisk.css:12 |
| `--ink-muted` | `#565a66` (dashboard name `--muted`) | secondary text | brisk.css:13 |
| `--line` | `#101114` | outline colour (same as ink); undefined in dashboard | brisk.css:14 |
| `--line-soft` | `#e2e4e9` | hairline dividers | brisk.css:15 |
| `--blue` | `#0a84d0` | primary action, links on hover, info, hub map pin | brisk.css:17 |
| `--blue-ink` | `#0868a8` | link text, subtitle accent | brisk.css:17 |
| `--blue-tint` | `#dcf0fc` | info background, hover list item | brisk.css:17 |
| `--red` | `#f50a0a` | danger, live dot, sticker.red, events pin | brisk.css:18 |
| `--red-ink` | `#c40a0a` | error text | brisk.css:18 |
| `--red-tint` | `#fde1e1` | error background | brisk.css:18 |
| `--yellow` | `#ffa90f` | accent / highlight, sticker, preview banner, warning, culture pin | brisk.css:19 |
| `--yellow-tint` | `#fff0d0` | hover, table header, modal head | brisk.css:19 |
| `--green` | `#0bc5a5` | success, progress fill, tech pin | brisk.css:20 |
| `--green-ink` | `#087a66` | success text | brisk.css:20 |
| `--green-tint` | `#d3f6ee` | success background, answer callout | brisk.css:20 |

Semantic mapping that Foundry should formalise (nothing in the repo names these roles): background = `--surface`; canvas = `--cream`; text = `--ink`; muted = `--ink-muted`; border = `--line`; primary = `--blue`; accent = `--yellow`; success = `--green`; warning = `--yellow` (+ literal `#92400e` for text); danger = `--red`; info = `--blue`.

### Colour (literal values that bypass tokens)

| Value | Use | Where |
| --- | --- | --- |
| `#92400e` | yellow/amber text ink (`.badge-yellow`, `.badge-tag.gold`, `.b-chip.amber`) | brisk.css:68,760,949 |
| `#f59e0b`, `#d97706`, `#ca8a04` | amber border and story-ring gradient `linear-gradient(135deg,#d97706,#f59e0b,#ca8a04,#92400e)` | brisk.css:631,760 |
| `#ecfdf5/#6ee7b7/#065f46`, `#fffbeb/#fcd34d/#92400e`, `#eff6ff/#93c5fd/#1e40af`, `#f8fafc/#cbd5e1` | `.b-chip` green, amber, blue, default (Tailwind-like palette, off-brand) | brisk.css:66-69 |
| `#f8fafc`, `#e2e8f0`, `#475569` | directory dock links | brisk.css:189 |
| `#f0ede6` | card-foot and fact dividers | brisk.css:103,162 |
| `#d8dae0`, `#9aa0ad`, `#8f95a3`, `#b6bac5`, `#f4f5f7`, `#2a2c33` | footer text and rules | brisk.css:201-207,1264-1296; Base.astro:378-382 |
| `rgba(16,17,20,.56)` / `.58` | modal scrim (site / dashboard) | brisk.css:256, globals.css:244 |
| `rgba(245,10,10,.55)` | live-dot pulse | brisk.css:483-490 |
| `rgba(10,132,208,.22)` | search focus ring | brisk.css:146 |
| Email: `#14532D #F4F1EA #C2410C #FFF7ED #E4DFD3 #18181B` | newsletter palette, unrelated to Brisk | tools/newsletter.mjs |
| Dashboard `#e5e2d8`, `#ece8dc` | table row and card dividers | globals.css:174; DashboardHomeClient.tsx:182 |

### Chart and map series

There are no chart components. The only categorical series is the map pin set (`apps/site/src/pages/map/index.astro:194`): hubs `#0a84d0`, events `#f50a0a`, tech `#0bc5a5`, culture `#ffa90f`, circle radius 8, stroke `#101114` weight 2, fill-opacity .92. Generated OG cover palettes (`tools/assets.mjs:53-58`): `{bg:#dcf0fc, accent:#0a84d0, accentText:#fff, sticker:#ffa90f}`, `{#fff0d0, #ffa90f, #101114, #0bc5a5}`, `{#d3f6ee, #0bc5a5, #101114, #0a84d0}`, `{#fde1e1, #f50a0a, #fff, #ffa90f}`.

### Contrast measured (WCAG, computed)

| Pair | Ratio | Verdict for small text |
| --- | --- | --- |
| white on `#0a84d0` (primary button, `.b-sticker.blue`, active pill) | 4.02 | fails AA (4.5) |
| white on `#f50a0a` (red sticker, red button) | 4.26 | fails AA |
| white on `#0bc5a5` | 2.20 | fail (not used for text, `--ink` is used) |
| `#101114` on `#0a84d0` | 4.70 | pass |
| `#101114` on `#ffa90f` / `#0bc5a5` | 9.83 / 8.58 | pass |
| `#565a66` on white / cream / yellow-tint | 6.89 / 6.44 / 6.11 | pass |
| `#0868a8` on white / blue-tint | 5.91 / 5.04 | pass |
| `#087a66` on `#d3f6ee`, `#c40a0a` on `#fde1e1` | 4.56 / 5.02 | pass |
| footer `#8f95a3` on `#101114` | 6.29 | pass |

### Typography

| Item | Value | Where |
| --- | --- | --- |
| Display family | `'Bricolage Grotesque', 'Arial Black', sans-serif`, Google Fonts `opsz,wght@12..96,600;12..96,700;12..96,800` (dashboard loads `wght@600;700;800` without opsz) | brisk.css:6, Base.astro:132-135, globals.css:1 |
| Body family | `'Figtree', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`, weights 400-800 | brisk.css:7 |
| Mono | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` (kbd, logs) | brisk.css:242, globals.css:182 |
| Loading | `preconnect` to fonts.googleapis.com and fonts.gstatic.com, `display=swap`; no self-hosting, no preload | Base.astro:130-135 |
| Base | `body` 16px default, `line-height: 1.6` (dashboard 1.55), `-webkit-font-smoothing: antialiased` | brisk.css:30-33 |
| Headings | h1-h4: display font, `line-height 1.15`, `letter-spacing -0.02em`, `margin 0 0 .5em` | brisk.css:36 |
| Page H1 `.b-h1` | `clamp(1.9rem, 3.6vw, 2.9rem)` / 800 | brisk.css:138 |
| Section H2 `.b-h2` | `clamp(1.4rem, 2.4vw, 1.9rem)` / 800 | brisk.css:77 |
| Home section heading | `clamp(1.45rem, 2.5vw, 2rem)` / 800 | brisk.css:888-893 |
| Cover title | `clamp(1.55rem, 2.7vw, 2.25rem)` / 800 / lh 1.12 | brisk.css:762 |
| Wordmark | `clamp(1.65rem, 3vw, 2.3rem)` / 800 / `-0.035em` | brisk.css:399-405 |
| Prose | body 1.05rem, h2 1.6rem, h3 1.25rem | brisk.css:178-179 |
| Card title / hub title | 1.2rem / 1.15rem, 800 | brisk.css:98,950 |
| Body small | .86-.94rem | many |
| Micro-labels | .62-.78rem, 800, uppercase, `letter-spacing .04-.22em` | sticker .72/.05em, eyebrow .66/.22em |
| KPI number | 1.4rem site, 1.55rem dashboard, display font | brisk.css:142, globals.css:107 |
| Numerals | no `font-variant-numeric: tabular-nums` anywhere; numbers set in display font | grep |
| Size scale | none; 33 distinct `font-size` values in brisk.css (.6rem to 4.5rem) | grep |

### Spacing, layout, radius

| Item | Value |
| --- | --- |
| Spacing scale | none declared. Observed gaps: 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32px; section margins 44, 48, 56px; panel padding 28px (22-24 dashboard); card body 18/20px |
| Container | `.b-wrap` `max-width: 1240px; padding: 0 20px` (14px at <=640px); article `max-width: 820px`; dashboard `.wrap` 1240px, `padding: 24px 20px 64px` |
| Grids | cards `repeat(auto-fill, minmax(300px,1fr))` gap 22; tiles `auto-fit minmax(240px,1fr)` gap 18; hero `1.6fr 1fr` gap 28; detail `1.55fr .95fr` gap 28 with sticky sidebar `top: 96px`; bento 12 columns gap 20 (`.s6`, `.s4`); hubs 4-up; dashboard grid `auto-fill minmax(340px,1fr)` |
| Radius tokens | `--radius: 16px` (never referenced), `--radius-md: 10px` (1 use), `--radius-pill: 9999px` (9 uses) |
| Radius literals | 5, 6, 7, 8, 10, 12, 14, 16, 18, 20, 22, 26px, 50%; card 18, panel 20, hero 22, sticker 7, chip/pill/button 9999, search pill 9999, form input 10 (site) / 12 (dashboard) |
| Z-index | no scale: nav 60, dock 40, dropdown 80, mobile dock 90, modal 100, read-progress 999; dashboard topbar 40, modal 80 |

### Shadows, elevation, borders

| Token / literal | Value | Use |
| --- | --- | --- |
| `--shadow-sm` | `2px 2px 0 var(--ink)` | pills, stickers, badges, small tiles |
| `--shadow` | `4px 4px 0 var(--ink)` | toolbars, tiles, answer box |
| `--shadow-lg` | `6px 6px 0 var(--ink)` | hero cards, modals, dropdowns |
| literals | `3px 3px 0` (buttons, KPI), `5px 5px 0` (panel, card, hub card), `7px 7px 0` (card hover), hover `4px 4px 0` (button), `6px 6px 0` (tile hover), `5px 5px 0 var(--yellow)` (detail photo), soft `0 4px 12px rgba(217,119,6,.25)` (story ring) | brisk.css |
| Border | `2px solid var(--line)` default; `1.5px` for chips, tiles, inner dividers; `1px solid var(--line-soft)` hairlines |
| Elevation model | flat only: depth is expressed by hard offset shadow size, never blur; one backdrop blur on sticky nav (`rgba(255,255,255,.96)` + `blur(10px)`) and dock |

### Motion

| Item | Value | Where |
| --- | --- | --- |
| Button hover | `transform: translate(-1px,-1px)` + shadow `3->4px`, `.12s` | brisk.css:71-72 |
| Card/tile/hub hover | `translate(-2px,-2px)` + shadow `5->7px` (tile `6px`), `.14s` | brisk.css:87-88,124-125,902-918 |
| Image zoom | `scale(1.03-1.05)` over `.25s`, `.3s` or `.35s ease` | card, tile, cover, pillar, filmstrip |
| Avatar ring | `translateY(-2px)` `.18s var(--ease-pop)` and shadow `.2s ease` (`--ease-pop` is never defined) | brisk.css:634 |
| Live dot | `@keyframes pmPulse` 1.8s infinite, ring grows to 7px | brisk.css:478-491 |
| Progress | width `.25s ease` (bucket), `.08s linear` (read progress) | brisk.css:1210, Base.astro:146 |
| Scroll | `html { scroll-behavior: smooth }` unconditional | brisk.css:29 |
| Prefetch | `<script type="speculationrules">` prerender, `eagerness: moderate` | Base.astro:95-97,142 |
| Reduced motion | not handled anywhere (`prefers-reduced-motion` has 0 matches) | grep |
| Easing | default `ease`, `linear` for the read bar; no easing tokens |

### Breakpoints and density

Desktop-first `max-width` only: 600, 640, 720, 768, 900, 960, 991, 1023, 1024, 1100px (ten values for one layout system; 900 switches nav to dock, 960 collapses 2-column heroes, 600 collapses 4-up grids). Density: one comfortable density. Touch sizes measured on a 390px viewport: dock items 72x44, filter pills 36px tall, nav pills about 34px; the WCAG 2.5.5 44px recommendation is met only by the dock.

## Theming mechanism

- Site: one global stylesheet `apps/site/src/styles/brisk.css` imported by `Base.astro` (line 2) and bundled by Astro into one 36.7KB CSS file (`_astro/_slug_.*.css`). Tokens are plain CSS custom properties in `:root`; components consume them via `var(--x)` (451 `var(--)` references in `apps/site/src`, 100 of them `--line`).
- Per-tenant "theming" is data, not CSS: the `CITY` env var selects `cities/<id>/city.json` at build (`apps/site/astro.config.mjs`), which supplies `brand.name`, `logoEyebrow`, `logoText`, `logoUrl`, `tagline`, `topbarText`, `domain`, `email`, and `status`. All six cities share the identical palette; there is no per-city accent variable, so "Planet Goa" and "Planet Jaipur" look the same except for words and photos.
- Dark mode: none. No `prefers-color-scheme`, no `data-theme`, no `next-themes`, no theme toggle. White and ink are hard-coded in 81+ places, so adding dark mode needs a token migration first.
- Dashboard: separate `:root` in `globals.css` (same hex values, fewer tokens, different names), no sharing with the site, no theme switching.
- Generated artefacts carry their own copies of the palette: SVG favicon/OG/cover generators (`tools/assets.mjs`), the Leaflet marker colours, and the newsletter email (a different green palette).
- Inline style is the escape hatch: 283 `style="..."` attributes in `apps/site/src` and 205 `style={{...}}` objects in `apps/dashboard/src`; much of the card, form and sponsor styling lives there (e.g. five identical input style strings in `LeadCaptureBox.astro`).
- Recommendation for Foundry: keep CSS variables as the contract, add a semantic layer + `[data-theme]`/`prefers-color-scheme` dark set, add `--accent`/`--brand` overrides per tenant, and generate favicon/OG/email/map colours from the same token file.

## Component inventory

Everything is hand-written CSS classes plus Astro/React markup. "Gen" = generality 1-5 for reuse in a different app.

| Component | Path | Props / variants | States | A11y handling | Deps | Gen |
| --- | --- | --- | --- | --- | --- | --- |
| Button | brisk.css:71-75; globals.css:121-144 | `.b-btn` default blue, `.ghost`, `.green`, `.yellow`; dashboard `.btn` + `.red`, `.sm`; size via inline style | hover pop; dashboard `:disabled` opacity .6; no focus-visible, no active, no loading | native button/a; `color:#fff !important` hack | none | 4 |
| Pill / filter tab | brisk.css:147-150 | `.b-pill`, `.active`; used as tab, filter, close ("Esc") and link | hover tint, active blue | no aria-pressed / role=tab | none | 4 |
| Chip / badge / sticker | brisk.css:62-70,747-761,872-887,938-949 | `.b-chip` (+green, amber, blue), `.badge-tag` (+gold, royal), `.b-sticker` (+blue, green, red; `amber` undefined), `.pm-sticker-tag` (+tag-yellow/blue/green), `.pm-hub-badge` (+badge-*), dashboard `.chip` (+live, preview, draft, rejected) | static | text only | none | 4 |
| Panel / section | brisk.css:76-84; globals.css:79-86 | `.b-panel`, `.b-section`, `.b-section-head`, `.pm-section-bar` | static | semantic h2 | none | 5 |
| Content card | brisk.css:85-103 | media (200px / `.tall` 280px), badge-tl, badge-br, body, foot, initials placeholder | hover pop + image zoom | alt from title; link on media and title (duplicate links) | none | 5 |
| Tile | brisk.css:122-134,303-318 | `.b-tile` nth-child(4n) tint cycle, optional media strip | hover pop | whole tile is `<a>` | none | 4 |
| KPI tile | brisk.css:139-143; globals.css:94-119 | `.b-kpi`, `.kpi`; tint by nth-child or inline | static | none | none | 5 |
| Hero card header | brisk.css:137-143 | sticker + H1 + sub + `.b-kpis` | static | one H1 | none | 5 |
| Search input (pill) | brisk.css:145-146 | `.b-search` | focus ring `0 0 0 3px rgba(10,132,208,.22)` | `aria-label` on registry search only; others placeholder only | none | 4 |
| Form fields | LeadCaptureBox.astro (inline), globals.css:161-170 | text, email, tel, url, select, textarea; dashboard `.input`, `.select` | `required`, native validation; honeypot | placeholders instead of labels (site); dashboard labels only on Brand form | none | 3 |
| Modal | brisk.css:252-300; globals.css:240-254 | `.b-modal`, `.b-modal-card`, head with "Esc" pill, list items; dashboard `.modal-backdrop` | `hidden` attr toggle; Esc only for search | `role=dialog aria-modal aria-labelledby` on site, none on dashboard; no focus trap/return | none | 3 |
| Search palette | Base.astro:475-495,764-911 | opened by button, Ctrl/Cmd+K, '/', `[data-search-open]` | empty, results, no-results, keyboard focus class `.is-focused` | no combobox roles | `/search-index.json` | 4 |
| Sticky header + nav | brisk.css:413-476; Base.astro:186-342 | masthead, mini logo, links with `is-active`, 2 dropdowns, search button | active, hover, live dot | `aria-label` on nav, `aria-expanded` static | none | 4 |
| Mega dropdown | brisk.css:492-557 | 440px, tinted head (`pm-head-blue/green`), 2-col grid, dot colours | hover or click open | role=menu without keys | none | 3 |
| Mobile dock | brisk.css:559-600 | 5 items incl. search action | `is-active` | `aria-label`; labels visible | none | 5 |
| Breadcrumb | brisk.css:81-83 | slash separated | last item bold | `nav aria-label="Breadcrumb"` | none | 5 |
| FAQ accordion | brisk.css:166-172 | native `<details>`, first open | open/closed glyph | native semantics | none | 5 |
| Answer callout | brisk.css:173-174 | label + paragraph | static | none | none | 3 |
| Prose | brisk.css:177-184 | h2/h3, tables, images | static | tables lack scope/caption | marked | 4 |
| Directory dock | brisk.css:187-192 | sticky anchor pills, scroll-spy | active | `nav aria-label` | IntersectionObserver | 3 |
| Story avatars | brisk.css:602-673 | ring, badge, label | hover lift | alt duplicates adjacent label | none | 3 |
| Cover story + side stack | brisk.css:675-860 | hero 1.6fr/1fr | hover zoom | one H1 | none | 4 |
| Icon hub cards | brisk.css:862-952 | `hub-yellow/red/blue/green` | hover pop | icons aria-hidden | none | 4 |
| Photo overlay cards | brisk.css:954-1116 | pillar, filmstrip, ranked | hover zoom | text on scrim | none | 4 |
| Pull quote | brisk.css:1118-1169 | quote + author deck | static | blockquote | none | 3 |
| Checklist + progress | brisk.css:1171-1262; index.astro:556-589,647-681 | toggle buttons, counter, progress | done (strike + green) | button, checkbox aria-hidden, no aria-pressed | localStorage | 3 |
| Itinerary tabs | index.astro:312-347,610-645 | pill tabs, panes, copy | active pane via inline display | no tab roles | clipboard | 3 |
| Shortlist | Base.astro:556-572,662-760 | toggle, modal, clear, copy | saved/unsaved label and colour | innerHTML list | localStorage | 4 |
| Lead form | LeadCaptureBox.astro | `kind` newsletter, sponsor, submission; `compact` | idle, sending (button disabled), success (green), error (red) | status p not aria-live | fetch | 4 |
| Sponsor slot card | index.astro:593-604 and 2 copies | slot name -> tinted card | static | no "Sponsored" label | none | 4 |
| Pricing tier card | advertise/index.astro:77-99 | badge chip, price, deliverables | static | list semantics | none | 4 |
| ROI estimator | advertise/index.astro:102-161,173-259 | select, range, duration pills, 4 outputs | live recalculation | labels with for/id | none | 2 |
| Map explorer | map/index.astro | filter pills, search, pin list, popups | filter, flyTo | none for markers | Leaflet 1.9.4 | 3 |
| Event card + ICS | events/index.astro | poster, badges, Add to Calendar, links | filtered | alt = title | Blob download | 4 |
| Network switcher | Base.astro:497-554 | portals grid + waitlist form | success/failure text | modal roles | fetch | 2 |
| Empty / 404 | brisk.css:151; 404.astro | `.b-empty`, hero-card 404 | static | one H1 | none | 4 |
| Reading progress | Base.astro:146,577-582 | 3px bar | scroll | aria-hidden | none | 4 |
| Admin top bar | TopBar.tsx | brand + 4 actions | sign-out | `aria-hidden` emblem only | next/link | 4 |
| Admin tabs | globals.css:190-209; CityDetailClient.tsx:354-379 | pill tabs | active | `role=tablist` only; tabs lack role/aria-selected | none | 4 |
| Admin table | globals.css:172-175; CityDetailClient.tsx:471-523 | yellow header, status chips, action cluster | row actions disabled while busy | no caption/scope | none | 4 |
| Log panel | globals.css:177-188 | dark mono pre | scroll, clear | not aria-live | none | 4 |
| Media card/grid | globals.css:211-238; MediaLibraryTab.tsx | thumb, path, size, credit, actions | busy | alt = path (not descriptive) | none | 3 |
| Editor modal | ItemModal.tsx | guide / registry forms, FAQ builder, media picker, preview | create/edit, busy | placeholders only; no role=dialog | none | 3 |
| Progress meter | ExpansionClient.tsx:64-71; brisk.css:1198-1211 | track + fill | width transition | none | none | 3 |
| Email template | tools/newsletter.mjs | header, sponsor, guides, events, picks, footer | n/a | `role=presentation` tables | none | 4 |

## Layouts and page templates

Site (`apps/site/src/pages`):

- Home `index.astro` (684 lines): stories reel, magazine hero (cover + curator stack), 4 hub cards, trending ranked, 48h itinerary pill tabs, search band, events strip on yellow, pillar photo hubs, bento of 5 registry panels (spans 6,6,4,4,4), dish tiles, dark 35mm filmstrip, curator pull-quote, checklist, sponsor + newsletter. Screenshot 01 and 06.
- Shell `layouts/Base.astro`: utility strip (live clock/temperature, Switch City, Shortlist), preview banner, centred masthead, sticky 3-column nav (mini logo, links with 2 mega dropdowns, search button), main, mobile dock (<900px), 4-column dark footer plus network chip row and machine-feed links, 3 modals.
- List pages: guides (`guides/index.astro`), events, registries (5 routes via `RegistryHub.astro`), directory: crumbs + hero-card header + toolbar + card grid + empty state.
- Detail pages: guide article (`guides/[slug].astro`, max 820px panel), registry profile (`RegistryDetail.astro`, 1.55/.95 grid, sticky sidebar).
- Utility pages: map (Leaflet + synced list), directory with sticky dock and scroll-spy, advertise (media kit: hero panel, 4 stat cards, tier grid, ROI estimator, sponsor form), submit (form + newsletter), 404.
- Machine pages: `robots.txt`, `llms.txt`, `llms-full.txt`, `sitemap.xml`, `registry-sitemap.xml`, `rss.xml`, `search-index.json`.
- Not present: auth screens for end users, onboarding, settings, billing, pricing for a SaaS, testimonials, logo cloud, a standalone FAQ page, error 500, skeletons, a bottom sheet/drawer.

Dashboard (`apps/dashboard/src/app`): `/login` (centred panel), `/` cockpit (hero panel, KPI strip, readiness table, city cards, create form), `/cities/[id]` tabbed CMS (Overview and Queue, Guides, Registries, Events and Scraper, Media Library, Directory, Monetization and Dispatch, Brand and SEO), `/crm` (leads, subscribers, waitlist), `/expansion` (fleet progress, actions, blueprint table). All share `TopBar` and `.wrap`; there is no sidebar and no mobile layout work.

## UX patterns

- Forms and validation: native `required` and `type=email`; honeypot field `website_hp`; on submit the button is disabled and a coloured status paragraph shows "Submitting to Planet Group desk...", then green success or red error with a fallback instruction ("Please email editorial directly"). Placeholders stand in for labels; no per-field error text; no `aria-live`. Prefill via query string (`/submit/?claim=<name>&registry=<key>`).
- Optimistic updates: none. Dashboard actions set a global `busyAction`, disable every action button, then reflect the server response and print a timestamped entry in the Operation Log.
- Loading: plain text ("Loading civic directory...", "Loading monetization workspace..."). No skeletons, no spinners.
- Toasts: none. Feedback is label swap (Copy buttons: "Link Copied", "Copied Brief", "Copy Unsupported" for 1.6-1.8s), the log panel, status paragraphs, and `alert()` (5 uses in dashboard tabs).
- Destructive actions: no confirmation anywhere (`confirm(` has 0 matches). Delete on queue rows, media, events, leads and subscribers fires immediately; "Publish and Deploy" and "Approve All Drafts" also run immediately.
- Keyboard: Ctrl/Cmd+K toggles search, `/` opens it outside inputs, ArrowUp/ArrowDown move a visual focus class, Enter follows, Esc closes (search modal only). Dropdown triggers are real buttons but Escape and arrows are not handled.
- Mobile: floating bottom dock with search; nav hides below 900px; horizontal scroll rails with hidden scrollbars for nav, pills, directory dock and story avatars; 1-column grids at 600/640px; footer gets 96px bottom padding for the dock. No drawers/bottom sheets. Preview banner + utility strip + masthead + sticky bar stack to about 270px before content at 390px (screenshot 06).
- State persistence: localStorage keys `planet_shortlist_<city>` and `planet_bucket_<city>`; city switch via cookie route `/switch/<id>`.
- Sharing: WhatsApp-oriented plain-text copy for itineraries and shortlists, "Copy HTML Trust Badge" for backlinks, `.ics` Add to Calendar.
- Accessibility measures present: `lang="en-IN"`, landmark `nav` with labels, breadcrumbs `nav`, native `<details>` FAQ, `aria-hidden` on decorative SVG and emblem, `role=dialog aria-modal` on site modals, exactly one H1 enforced by audit, labelled search buttons. Absent: focus-visible styling (only 1 `:focus` rule), reduced-motion handling, aria-live regions (0), aria-pressed/aria-selected, tab roles, focus traps, skip link, form labels, image dimensions (0 of 15 `<img>` have width/height), contrast fixes for white on blue/red.
- Performance: Google Fonts with preconnect + swap, speculation-rules prerender, `loading="lazy"` on most images but `eager` on 8 story avatars and the hero, immutable caching for `/_astro/*` via `_headers`, one 36.7KB CSS bundle, inline scripts (`is:inline`, no bundling or minification; the shell alone carries several hundred lines of script), Leaflet from unpkg CDN without SRI. Images are raw files in `public/`: 182 avif, 161 jpg, 4 png (largest 1.9MB PNG), no `srcset`, no Astro `<Image>`.
- Content gates in the build: zero-emoji, one H1, canonical, JSON-LD @graph types, broken-link and image checks; audit score 100 on all six cities (26-40 pages each).

## Content and copy

- Tone: confident, civic-editorial, practical. Short declaratives that promise verification ("Verified public helplines...", "Vetted walking routes... with zero paid fluff"). Mix of magazine vocabulary (Dossier, Dispatch, Field Guide, Radar, Desk, Pulse, Curator's Choice) and utility words (Directory, Registry, Hub, Portal). Calls to action are verb-first title case ("Read Complete Master Guide", "Reset Filters", "Submit Sponsorship Inquiry").
- Microcopy rules that are consistent: ALL-CAPS micro-labels are done in CSS (`text-transform: uppercase`), so source copy stays title case; counts embed in labels ("All (4)", "61 LIVE", "06 DOSSIERS" via `0{n}` padding, which would print "010" at n=10); empty states say what is missing and how to reset; success messages name the next step ("You will receive the next Weekly Dispatch").
- Terminology: Registry (jobs, startups, industries, legends, creators), Hub (neighbourhood), Itinerary (48h), Dispatch (newsletter), Desk (editorial/commercial/community), Radar (events/food), Shortlist, Field Checklist, Portal (a city site), Network (150-city roadmap).
- Banned: Unicode emoji everywhere (code, content, built HTML). Separators use `&bull;`/bullet, em dash and `->` in prose.
- Formats: dates ISO `2026-12-05` in article meta; events via `toLocaleString('en-IN', {timeZone:'Asia/Kolkata', weekday:'short', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'})`; clock `hh:mm IST`; currency written as code prefix `INR 4,500` with `toLocaleString('en-IN')` grouping (never the rupee sign, though prices are INR); percentages as "5%"; read time "7 min read"; temperature `28C` style from Open-Meteo.
- Generated copy quality: scraped events produce thin summaries ("Community & Culture happening at Dynamo: Goa in Goa."), upper-case titles ("WUNJO GATHERING AT DYNAMO"), and `new-city.mjs` seeds placeholder copy ("starter guide awaiting editorial research").
- i18n mechanism: none (see Localisation).

## Localisation

- Language: English only. `<html lang="en-IN">`, `og:locale en_IN`, `inLanguage: 'en-IN'` hard-coded in `Base.astro`; dashboard `<html lang="en">`.
- Region: timezone `Asia/Kolkata` hard-coded in `formatEventDate` (`lib/city.ts`) and the clock; currency INR hard-coded in several places (`city.geo.currency` is read for JSON-LD, but UI strings say "INR"); Indian digit grouping via `en-IN`.
- Scripts/languages: `city.geo.languages` lists local languages (Konkani, Marathi, Kannada, Malayalam, Tamil, Telugu, Hindi, Dhundhari, Marwari, Kodava Takk, Tulu...) as metadata only. No translated routes, no hreflang, no message catalog, no RTL. Non-Latin text appears 59 times in content (Kannada 49, Malayalam 10), only in Wikimedia photo credits, one media title and one inbox summary. Bricolage Grotesque and Figtree have no Devanagari/Kannada/Malayalam/Tamil/Telugu glyphs, so any regional-script copy falls back to system fonts.
- Spelling: British ("neighbourhood", "colour") with US leakage ("Neighborhoods" KPI on the events page next to "Neighbourhood:" label; guide titles mix both).
- Foundry implication: a localisation module needs a message catalog, locale/timezone/currency config, hreflang, script-aware font stacks (Noto Sans Devanagari/Kannada/...), and a rule for number and date formats.

## Inconsistencies

1. Two diverging token sets: dashboard names `--muted` vs site `--ink-muted`, `--cream-2` `#f2eee4` vs `#f6f4ee`, no `--line`, `--line-soft`, `--ink` shadows or `-ink` colours in the dashboard.
2. Undefined variables: `var(--line)` used 3 times in dashboard (`ExpansionClient.tsx:64,69`, `MonetizationTab.tsx:299`) so those borders vanish; `var(--ease-pop)` (brisk.css:634) never defined; `--surface`, `--radius` declared but almost unused while `#fff` appears 81 times.
3. Classes referenced but not defined: `.b-btn.primary` (10 uses), `.b-sticker.amber`, `.b-pill.ghost` (2 uses); the `.b-btn` colour relies on `!important`.
4. Duplicate component families under two naming schemes: `.b-sticker` vs `.pm-sticker-tag`, `.b-chip` vs `.badge-tag` vs `.pm-hub-badge`, `.b-hero` + `.b-cover` + `.b-stack` (legacy) vs `.magazine-hero-grid` + `.cover-story-card` + `.editor-side-stack`, `.b-footer` vs `.site-footer-editorial`, `.b-header` vs `.sticky-nav-header`, `.b-logo` vs `.pm-masthead-brand`. Legacy `mysuru-*` class names (`.mysuru-35mm-section`, `.mysuru-food-radar`) and a stray "Mysuru" in the advertise copy.
5. No scales: 33 font sizes, 12 radii, ten breakpoints, undeclared spacing, ad-hoc z-index values, shadows partly tokenised (`3px`, `5px`, `7px` literals).
6. Inline styles: 283 `style=` attributes on the site and 205 `style={{}}` objects in the dashboard, including five identical input style strings in one component and three copies of the sponsor card.
7. Copy-paste merge bug: `guides/[slug].astro` lines 183-197 duplicate the sponsor + newsletter block inside the related-cards `map`, so a built guide page contains 4 lead forms (verified by building Goa). `audit.mjs` cannot see it.
8. Accessibility gaps: white on `#0a84d0` 4.02:1 and on `#f50a0a` 4.26:1; no focus-visible; no reduced-motion; `aria-expanded` frozen at false; `role="menu"` without key handling; modals without focus trap and "Esc" buttons that do not respond to Esc on two of three; tablist without tabs; no aria-live for form status; placeholders as labels; shortlist built with `innerHTML` from storage; Leaflet popup built from concatenated strings; login input has no label; 15 images without dimensions.
9. Layout bug in dashboard: `<td style={{display:'flex'}}>` in the readiness table breaks row borders (visible in the home screen); KPI strip leaves a lone seventh tile on a new row.
10. Dashboard UX gaps: no confirmation on destructive actions, `alert()` for errors, raw JSON textarea for directory editing, Markdown preview that ignores tables and lists, modal without Escape.
11. Palette drift: newsletter email uses a green palette (`#14532D`, `#C2410C`) unrelated to Brisk; chips use Tailwind-like blues and greens; story-ring amber gradient is off-palette; OG SVGs use `Arial Black` rather than the brand font and SVG is not a valid `og:image` for several crawlers.
12. Mixed denominators: one design language but hover offset differs (`translate(-1,-1)` buttons vs `(-2,-2)` cards), shadow sizes per component are inconsistent, and the header exists in two wrappers (utility strip inline-styled in `Base.astro`).
13. Mobile chrome weight: utility strip + preview banner + masthead + sticky nav consume about 270px of a 844px screen before content (screenshot 06); 36px pills below the 44px target.
14. Spelling and copy: "Neighborhoods" vs "Neighbourhood"; `0{n}` padding breaks at 10; event summaries like "in Goa in Goa"; "Switch City (n/150)" in the utility strip exposes an aspirational roadmap number (`targetCityCount`) as UI.
15. Weak data viz: no chart components at all; KPI and progress bars are the only quantitative visuals; dashboard shows GSC clicks/impressions as text.
16. Assets: PNG files up to 1.9MB, no responsive images, event posters hot-linked from a third-party CDN with local copies kept in avif.

## Module inventory

| id | category | paths | reuse | maturity | coupling | effort |
| --- | --- | --- | --- | --- | --- | --- |
| `brisk-design-tokens` | design-tokens-theme | `apps/site/src/styles/brisk.css`<br>`apps/dashboard/src/app/globals.css` | 5 | 3 | low | S |
| `neo-editorial-primitives` | ui-component | `apps/site/src/styles/brisk.css`<br>`apps/dashboard/src/app/globals.css` | 5 | 3 | low | M |
| `neo-content-card` | ui-component | `apps/site/src/styles/brisk.css`<br>`apps/site/src/components/RegistryHub.astro`<br>`apps/site/src/pages/guides/index.astro` | 5 | 4 | low | S |
| `kpi-stat-tile` | analytics-reporting | `apps/site/src/styles/brisk.css`<br>`apps/dashboard/src/app/globals.css`<br>`apps/dashboard/src/components/DashboardHomeClient.tsx` | 5 | 3 | low | S |
| `hero-card-page-header` | layout-page-template | `apps/site/src/styles/brisk.css`<br>`apps/site/src/components/RegistryHub.astro`<br>`apps/site/src/pages/guides/index.astro`<br>`apps/site/src/pages/events/index.astro`<br>`apps/site/src/pages/directory/index.astro`<br>`apps/site/src/pages/404.astro` | 5 | 4 | low | S |
| `editorial-site-shell` | layout-page-template | `apps/site/src/layouts/Base.astro`<br>`apps/site/src/styles/brisk.css` | 4 | 4 | medium | M |
| `mobile-bottom-dock-nav` | app-shell-desktop-mobile | `apps/site/src/styles/brisk.css`<br>`apps/site/src/layouts/Base.astro` | 5 | 3 | low | S |
| `mega-dropdown-nav` | ui-component | `apps/site/src/styles/brisk.css`<br>`apps/site/src/layouts/Base.astro` | 3 | 2 | low | S |
| `masthead-brand-lockup` | ui-component | `apps/site/src/styles/brisk.css`<br>`apps/site/src/layouts/Base.astro` | 4 | 4 | low | S |
| `command-palette-search` | search-filtering | `apps/site/src/layouts/Base.astro`<br>`apps/site/src/pages/search-index.json.ts`<br>`apps/site/src/styles/brisk.css` | 5 | 3 | low | M |
| `client-filter-toolbar` | search-filtering | `apps/site/src/components/RegistryHub.astro`<br>`apps/site/src/pages/guides/index.astro`<br>`apps/site/src/pages/events/index.astro`<br>`apps/site/src/pages/directory/index.astro`<br>`apps/site/src/styles/brisk.css` | 5 | 3 | low | S |
| `registry-hub-template` | layout-page-template | `apps/site/src/components/RegistryHub.astro`<br>`apps/site/src/lib/registries.ts`<br>`apps/site/src/pages/jobs/index.astro` | 4 | 4 | medium | M |
| `registry-detail-template` | layout-page-template | `apps/site/src/components/RegistryDetail.astro`<br>`apps/site/src/lib/registries.ts`<br>`apps/site/src/lib/city.ts` | 4 | 4 | medium | M |
| `guide-article-template` | layout-page-template | `apps/site/src/pages/guides/[slug].astro`<br>`apps/site/src/pages/guides/index.astro`<br>`apps/site/src/lib/city.ts` | 4 | 3 | medium | M |
| `home-magazine-template` | layout-page-template | `apps/site/src/pages/index.astro`<br>`apps/site/src/styles/brisk.css` | 3 | 3 | high | L |
| `directory-dock-scrollspy` | layout-page-template | `apps/site/src/pages/directory/index.astro`<br>`apps/site/src/styles/brisk.css` | 4 | 3 | medium | S |
| `events-calendar-page` | layout-page-template | `apps/site/src/pages/events/index.astro`<br>`apps/site/src/lib/city.ts` | 4 | 3 | medium | M |
| `empty-and-404-states` | layout-page-template | `apps/site/src/pages/404.astro`<br>`apps/site/src/styles/brisk.css` | 5 | 3 | low | S |
| `faq-accordion` | ui-component | `apps/site/src/styles/brisk.css`<br>`apps/site/src/components/RegistryDetail.astro`<br>`apps/site/src/pages/guides/[slug].astro`<br>`apps/site/src/lib/registries.ts` | 5 | 4 | low | S |
| `answer-callout` | content-seo-marketing | `apps/site/src/styles/brisk.css`<br>`apps/site/src/pages/guides/[slug].astro`<br>`apps/site/src/components/RegistryDetail.astro` | 3 | 3 | low | S |
| `prose-markdown-article-styles` | ui-component | `apps/site/src/styles/brisk.css`<br>`apps/site/src/lib/city.ts` | 4 | 3 | low | S |
| `breadcrumbs-jsonld` | ui-component | `apps/site/src/styles/brisk.css`<br>`apps/site/src/pages/guides/[slug].astro`<br>`apps/site/src/components/RegistryDetail.astro` | 5 | 4 | low | S |
| `seo-head-and-jsonld-graph` | content-seo-marketing | `apps/site/src/layouts/Base.astro`<br>`apps/site/src/lib/registries.ts` | 4 | 4 | medium | M |
| `seo-geo-machine-endpoints` | content-seo-marketing | `apps/site/src/pages/robots.txt.ts`<br>`apps/site/src/pages/llms.txt.ts`<br>`apps/site/src/pages/llms-full.txt.ts`<br>`apps/site/src/pages/sitemap.xml.ts`<br>`apps/site/src/pages/registry-sitemap.xml.ts`<br>`apps/site/src/pages/rss.xml.ts`<br>`apps/site/src/pages/search-index.json.ts` | 4 | 4 | medium | M |
| `svg-brand-asset-generator` | content-seo-marketing | `tools/assets.mjs` | 4 | 4 | low | S |
| `cover-story-with-side-stack` | ui-component | `apps/site/src/styles/brisk.css`<br>`apps/site/src/pages/index.astro` | 4 | 3 | low | S |
| `story-avatars-reel` | ui-component | `apps/site/src/styles/brisk.css`<br>`apps/site/src/pages/index.astro` | 3 | 3 | low | S |
| `icon-hub-card-grid` | ui-component | `apps/site/src/styles/brisk.css`<br>`apps/site/src/pages/index.astro` | 4 | 3 | low | S |
| `photo-overlay-card-grid` | ui-component | `apps/site/src/styles/brisk.css`<br>`apps/site/src/pages/index.astro` | 4 | 3 | low | S |
| `pull-quote-card` | ui-component | `apps/site/src/styles/brisk.css`<br>`apps/site/src/pages/index.astro` | 3 | 3 | low | S |
| `interactive-checklist-progress` | ui-component | `apps/site/src/styles/brisk.css`<br>`apps/site/src/pages/index.astro` | 3 | 3 | low | S |
| `itinerary-pill-tabs-share` | ui-component | `apps/site/src/pages/index.astro`<br>`apps/site/src/styles/brisk.css` | 3 | 3 | medium | S |
| `copy-link-share-actions` | ui-component | `apps/site/src/layouts/Base.astro`<br>`apps/site/src/pages/index.astro`<br>`apps/site/src/components/RegistryDetail.astro` | 5 | 3 | low | S |
| `shortlist-bookmarks` | ui-component | `apps/site/src/layouts/Base.astro`<br>`apps/site/src/components/RegistryDetail.astro` | 4 | 3 | low | S |
| `reading-progress-bar` | ui-component | `apps/site/src/layouts/Base.astro` | 4 | 3 | low | S |
| `live-pulse-topbar-clock-weather` | ui-component | `apps/site/src/layouts/Base.astro` | 3 | 3 | medium | S |
| `modal-dialog-primitive` | ui-component | `apps/site/src/styles/brisk.css`<br>`apps/site/src/layouts/Base.astro`<br>`apps/dashboard/src/app/globals.css`<br>`apps/dashboard/src/components/cms/ItemModal.tsx` | 5 | 2 | low | S |
| `city-map-leaflet-explorer` | ui-component | `apps/site/src/pages/map/index.astro` | 4 | 3 | medium | M |
| `network-switcher-waitlist-modal` | domain-vertical | `apps/site/src/layouts/Base.astro`<br>`cities/_network/network.json` | 2 | 2 | high | M |
| `lead-capture-form-suite` | forms-validation | `apps/site/src/components/LeadCaptureBox.astro` | 5 | 3 | medium | M |
| `native-sponsor-slot-card` | content-seo-marketing | `apps/site/src/pages/index.astro`<br>`apps/site/src/pages/guides/[slug].astro`<br>`apps/site/src/pages/events/index.astro`<br>`cities/goa/monetization.json` | 4 | 3 | medium | S |
| `pricing-tier-cards-media-kit` | content-seo-marketing | `apps/site/src/pages/advertise/index.astro` | 4 | 3 | medium | M |
| `sponsor-roi-estimator` | content-seo-marketing | `apps/site/src/pages/advertise/index.astro` | 3 | 2 | medium | S |
| `claim-listing-and-trust-badge` | content-seo-marketing | `apps/site/src/components/RegistryDetail.astro`<br>`apps/site/src/components/LeadCaptureBox.astro` | 3 | 3 | medium | S |
| `newsletter-html-email-template` | messaging-notifications | `tools/newsletter.mjs` | 4 | 3 | medium | M |
| `editorial-quality-gates` | testing-qa | `tools/audit.mjs`<br>`tools/validate.mjs` | 4 | 4 | medium | M |
| `admin-ui-primitives` | ui-component | `apps/dashboard/src/app/globals.css`<br>`apps/dashboard/src/components/TopBar.tsx` | 5 | 3 | low | S |
| `admin-shell-topbar` | admin-console | `apps/dashboard/src/components/TopBar.tsx`<br>`apps/dashboard/src/app/layout.tsx`<br>`apps/dashboard/src/app/globals.css` | 4 | 3 | low | S |
| `admin-login-screen` | layout-page-template | `apps/dashboard/src/app/login/page.tsx` | 5 | 3 | low | S |
| `admin-kpi-cockpit-home` | admin-console | `apps/dashboard/src/components/DashboardHomeClient.tsx` | 3 | 3 | high | M |
| `tabbed-workspace-with-op-log` | admin-console | `apps/dashboard/src/components/CityDetailClient.tsx` | 4 | 3 | medium | M |
| `review-queue-lifecycle-table` | admin-console | `apps/dashboard/src/components/CityDetailClient.tsx` | 4 | 3 | medium | M |
| `content-editor-modal` | forms-validation | `apps/dashboard/src/components/cms/ItemModal.tsx` | 3 | 2 | high | M |
| `media-library-manager` | storage-media | `apps/dashboard/src/components/cms/MediaLibraryTab.tsx`<br>`apps/dashboard/src/app/globals.css` | 4 | 3 | medium | M |
| `crm-leads-subscribers-console` | admin-console | `apps/dashboard/src/components/CrmClient.tsx` | 4 | 3 | medium | M |
| `json-raw-editor-panel` | admin-console | `apps/dashboard/src/components/cms/DirectoryTab.tsx` | 2 | 2 | low | S |
| `fleet-expansion-console` | admin-console | `apps/dashboard/src/components/ExpansionClient.tsx` | 2 | 2 | high | M |
| `sponsor-tier-editor-with-email-preview` | admin-console | `apps/dashboard/src/components/cms/MonetizationTab.tsx` | 3 | 3 | medium | M |
| `terminal-log-panel` | ui-component | `apps/dashboard/src/app/globals.css`<br>`apps/dashboard/src/components/CityDetailClient.tsx` | 4 | 3 | low | S |
| `progress-meter-bar` | analytics-reporting | `apps/site/src/styles/brisk.css`<br>`apps/dashboard/src/components/ExpansionClient.tsx` | 4 | 2 | low | S |

## Module notes

Extraction order suggested for Foundry (largest leverage first): (1) `brisk-design-tokens` + `neo-editorial-primitives` + `admin-ui-primitives` merged into one themeable token + component package with dark mode and a11y-safe pairs; (2) `editorial-site-shell`, `mobile-bottom-dock-nav`, `masthead-brand-lockup`, `modal-dialog-primitive`, `command-palette-search`; (3) `registry-hub-template`, `registry-detail-template`, `guide-article-template`, `client-filter-toolbar`, `faq-accordion`, `breadcrumbs-jsonld`; (4) SEO/GEO modules (`seo-head-and-jsonld-graph`, `seo-geo-machine-endpoints`, `svg-brand-asset-generator`, `editorial-quality-gates`); (5) forms and monetisation (`lead-capture-form-suite`, `native-sponsor-slot-card`, `pricing-tier-cards-media-kit`); (6) admin console parts (`admin-shell-topbar`, `tabbed-workspace-with-op-log`, `review-queue-lifecycle-table`, `crm-leads-subscribers-console`, `media-library-manager`).

Design system rules Foundry should adopt from this repo (the parts that are genuinely distinctive and proven):

- The "ink outline + hard offset shadow + hover pop" signature, expressed as three shadow tokens and one border token, plus the pill-everywhere rule.
- Tinted-tile cycling (yellow, blue, green, red tints) for KPIs, hubs and tiles, with `-ink` text colours for each accent (add `--yellow-ink`).
- Data-as-theme multi-tenancy (one template, per-tenant JSON) extended with per-tenant accent tokens.
- Content-as-schema: the same `faqs[]` and entity arrays feed both visible UI and JSON-LD; the build audit blocks regressions.
- Preview/live release switch driving banner, robots and `noindex`.
- India-first mobile UX (bottom dock, WhatsApp share text, IST/INR formatting) as a configurable locale preset.

Per-module details (interface, external dependencies, parameterisation, evidence):

### `brisk-design-tokens` - Brisk design tokens (colour, type, shadow, radius)

The :root custom properties that define the whole Brisk Neo-Editorial look: ink/cream/surface neutrals, four saturated accents each with -ink and -tint companions, three hard-offset shadows, radius set and the Bricolage Grotesque + Figtree font stack. Duplicated (and already drifted) between site and dashboard.

- Interface: CSS vars: --font-display --font-sans --surface --cream --cream-2 --ink --ink-muted --line --line-soft --blue/-ink/-tint --red/-ink/-tint --yellow/-tint --green/-ink/-tint --shadow-sm/--shadow/--shadow-lg --radius/--radius-md/--radius-pill
- External: Google Fonts (Bricolage Grotesque, Figtree)
- To make generic: Promote to a semantic layer (--bg --fg --muted --border --primary --accent --success --warning --danger --info), add -ink for yellow, a spacing scale, a type scale, motion tokens (--dur-*, --ease-*), z-index scale, breakpoints; ship a dark theme and a per-brand accent override; self-host fonts.
- Evidence: Used by every one of 6 portals plus the admin dashboard; no tests; two copies drifted (--muted vs --ink-muted, --cream-2 #f2eee4 vs #f6f4ee, --line missing in dashboard).

### `neo-editorial-primitives` - Neo-editorial primitives (button, pill, chip, sticker, badge, panel)

Hand-written CSS primitives sharing one signature: 2px ink border plus hard offset shadow that 'pops' on hover (translate -1px/-1px, shadow +1px). Button (blue default, ghost, green, yellow, red), filter pill with .active, status chip, rotated sticker label, badge-tag, panel, section head.

- Interface: .b-btn(.ghost|.green|.yellow) .b-pill(.active) .b-chip(.green|.amber|.blue) .b-sticker(.blue|.green|.red) .badge-tag(.gold|.royal) .b-panel .b-section-head; dashboard: .btn(.ghost|.yellow|.green|.red|.sm) .chip(.live|.preview|.draft|.rejected) .panel
- To make generic: Merge the site and dashboard copies into one package, add real states (focus-visible, active, disabled, loading), size scale (sm/md/lg with 44px touch target), a11y-safe colour pairs (white on #0a84d0 is 4.02:1), remove the !important colour hack, convert to React and Astro components with variant props.
- Evidence: Core of all pages; hover feedback is the only interaction state; no :focus-visible, :active or :disabled styles on the site (dashboard has :disabled only).

### `neo-content-card` - Content card with media, badges and footer

Card with 200px media area (object-fit cover, hover zoom 1.04), top-left uppercase badge, bottom-right pill badge, body (title, accent subtitle, muted description) and a ruled footer with chips and a full-width ghost button. Falls back to a gradient initials placeholder when no image.

- Interface: .b-card > .b-card-media(.tall) + .b-badge-tl/.b-badge-br + .b-card-body(.b-card-title .b-card-sub .b-card-desc .b-card-foot); .b-placeholder (initials)
- To make generic: Make props explicit (image, badgeTL, badgeBR, title, subtitle, description, chips, cta), add width/height or aspect-ratio to stop CLS, make the whole card a single link target, add srcset.
- Evidence: Rendered for guides, registries, events and related-items across 6 cities with audit 100/100 on every build.

### `kpi-stat-tile` - KPI / stat tile

Small bordered tile with a large display-font number and an uppercase micro-label; background tint cycles by nth-child on the site, set inline on the dashboard. Used in page-header KPI grids and the admin KPI strip.

- Interface: .b-kpi > strong + span; .kpi > strong + span; .kpis grid auto-fit minmax(170px,1fr)
- To make generic: Add trend delta, loading skeleton, tabular-nums, tint prop instead of nth-child and inline background; fix orphan wrap (7th tile on its own row).
- Evidence: Seen on every list page and all dashboard screens.

### `hero-card-page-header` - Hero card page header with KPI grid

Two-column bordered hero (sticker + H1 + muted lead on the left, 2x2 KPI tiles on the right) with a crumb row above. The common head of every index page; collapses to one column at 960px.

- Interface: .b-hero-card > div(.b-sticker .b-h1 .b-sub) + .b-kpis
- To make generic: Slot-based component (eyebrow, title, lead, actions, stats).
- Evidence: Identical structure reused on 5 page types (registry hub, guides, events, directory, 404).

### `editorial-site-shell` - Editorial site shell (topbar, masthead, sticky nav, footer)

Astro base layout: dark utility strip, optional preview banner, centred masthead, sticky 3-column nav with mega dropdowns and search button, main slot, mobile dock, 4-column dark footer with network chips, and three modal mounts. Emits full SEO head, JSON-LD graph, speculation rules and Google Fonts.

- Interface: <Base title description canonicalPath ogType ogImage schemas noindex><slot/><slot name="head"/>
- External: astro ^5, Google Fonts
- To make generic: Drive nav, footer columns, utility-strip buttons and tagline from a config object instead of 913 lines of hard-coded Goa-style links; move the several hundred lines of inline scripts into modules; remove city imports.
- Evidence: Wraps every page of all 6 portals; build gate audit 100/100 (40 pages for Goa).

### `mobile-bottom-dock-nav` - Mobile floating bottom dock (5 items)

Fixed, rounded, bordered 5-slot dock under 900px (Home, Events, Map, Directory, Search-action) with icon over 0.68rem label, is-active tint, footer gets 96px bottom padding. Desktop nav hides at the same breakpoint.

- Interface: .pm-mobile-dock > a.pm-dock-btn(.is-active) | button[data-search-open]
- To make generic: Config-driven items and badges, safe-area-inset-bottom, hide-on-scroll option, aria-current instead of class only, hit area >= 48px.
- Evidence: Verified in Playwright at 390px: dock display grid, 5 buttons each 72x44px, no horizontal overflow.

### `mega-dropdown-nav` - Mega dropdown nav with coloured link dots

Pill nav items with a pulsing red live dot, and two 440px dropdown panels (tinted header strip + 2-column grid of dot/title/subtitle links). Opens on hover and on click; click-away closes.

- Interface: .pm-has-dropdown > button.pm-dropdown-trigger + .pm-dropdown-menu(.pm-dropdown-head .pm-dropdown-grid a.pm-dropdown-link)
- To make generic: Rebuild on a disclosure/popover pattern with correct aria and focus handling; data-driven.
- Evidence: aria-expanded is hard-coded false and never updated, role=menu without arrow-key handling, no Escape.

### `masthead-brand-lockup` - Brand lockup (4-quadrant emblem + eyebrow + wordmark)

Brand mark built from a 2x2 CSS grid in blue/yellow/green/red with ink border and hard shadow, stacked with spaced uppercase eyebrow ('PLANET'), display wordmark and strapline. Replaced by an uploaded logo image when logoUrl is set; mini variant in the sticky nav.

- Interface: brand.logoEyebrow, brand.logoText, brand.logoUrl; .pm-masthead-* , .nav-logo-mini, .b-logo-mark
- To make generic: Brand tokens (accent quadrants as variables), SVG lockup component, size variants.
- Evidence: Used for all 6 cities; same emblem is generated as favicon.svg by tools/assets.mjs.

### `command-palette-search` - Ctrl+K / '/' search palette over a prebuilt index

Modal palette opened by header button, Ctrl/Cmd+K, '/' (outside inputs) or any [data-search-open]; lazy-fetches /search-index.json, AND-matches whitespace terms against a lowercase text field, renders up to 14 results with type badge, ArrowUp/Down/Enter/Esc navigation and body scroll lock.

- Interface: GET /search-index.json -> [{title,type,badge,url,summary,text}]; triggers [data-search-open]; .b-modal#b-search-modal
- To make generic: Add combobox/listbox ARIA with aria-activedescendant, focus trap and focus return, fuzzy ranking and highlight, recent searches, empty-state suggestions; move script to a module.
- Evidence: Works in the built site (screenshot 02); static index generated at build for guides, registries and events.

### `client-filter-toolbar` - Client-side filter toolbar (search + pills + select + empty state)

No-framework filtering: each card carries data-search/data-cat/data-timing/data-hood, a search input and pill groups toggle display, counts shown in pill labels, empty state with reset. Implemented four separate times with near-identical inline scripts.

- Interface: [data-search] [data-cat] [data-group] on items; #xx-search input; .b-pills > button[data-*]; .b-empty with reset button
- To make generic: One generic web component or hook with filter definitions, URL-state sync, aria-pressed on pills, aria-live result count, debounced input.
- Evidence: Live on guides, events, registries and directory pages.

### `registry-hub-template` - Registry hub (directory listing) template

One generic listing page rendering any of five entity registries from a REGISTRIES config (label, path, noun, portrait flag, searchHint, blurb, schema type): breadcrumb, registry switcher pills, hero card with KPIs, filter toolbar, card grid, empty state, CollectionPage + ItemList JSON-LD. Each registry route is a 4-line wrapper.

- Interface: <RegistryHub registryKey="startups"/>; REGISTRIES[key] config
- To make generic: Rename Registry to a neutral Directory/Collection concept; take entity shape and filters from config; remove geo/city copy.
- Evidence: 5 registries x 6 cities build at 100/100; routes jobs/startups/industries/legends/creators are 4-line files.

### `registry-detail-template` - Entity profile (detail) template with sticky sidebar

Profile page: crumbs, detail hero (4:3 or 4:5 photo with yellow offset shadow, sticker group, status chip, tags, Save and Copy-link pills), two-column body (answer box, highlights, FAQ) with sticky sidebar (fact sheet, CTA, claim panel, embeddable badge, back link) and related cards. Emits JobPosting/Person/Organization + FAQPage + BreadcrumbList.

- Interface: <RegistryDetail registryKey entity/>; Entity type in lib/city.ts (slug,name,tag,summary,description,group,tags,facts,highlights,faqs,ctaUrl,image,photoCredit)
- To make generic: Entity shape and sections configurable; remove claim/badge or make optional; related items by tag.
- Evidence: Rendered for 20 Goa registry entries plus other cities; audit checks one h1, canonical, JSON-LD.

### `guide-article-template` - Editorial article template (crumbs, meta row, cover, answer, prose, FAQ, related)

Long-form article page: sticker category + read time, H1, byline/published/updated meta with Save and Copy buttons, cover figure with photo credit, direct-answer callout, rendered Markdown, FAQ, sponsor strip, newsletter box and related cards. Markdown + YAML frontmatter via gray-matter and marked.

- Interface: Frontmatter: title category excerpt readTime published updated status image photoCredit answer faqs[]
- External: gray-matter ^4, marked ^14
- To make generic: Fix the duplicated block, sanitise HTML (set:html on marked output), add table of contents, heading anchors, reading-progress, author model.
- Evidence: 7 guides in Goa render; BUT a merge accident (lines 183-197) duplicates the sponsor + newsletter block inside the related-cards map, so each guide page carries 4 lead forms instead of 1 (verified in a scratch build of the Goa portal).

### `home-magazine-template` - Magazine home page composition (14 sections)

Home assembled from stories reel, cover story + curator stack, four icon hub cards, ranked trending strip, 48h itinerary tabs, on-page search band, events strip, photo pillar hubs, bento registry panels, dish tiles, 35mm filmstrip, pull quote, bucket-list checklist and sponsor + newsletter. All content is derived from city.json, guides and registries so no copy is hard-wired except section chrome.

- Interface: Data: city.hubs, city.dishes, city.itineraries, city.hero.featuredGuideSlug/curatorGuideSlugs, guides(), events(), registries
- To make generic: Split into section components with props; section order/visibility from config; replace inline styles with classes; remove Mysuru naming.
- Evidence: Home page of all 6 portals; heavy inline styles; legacy 'mysuru-*' class names.

### `directory-dock-scrollspy` - Sectioned reference page with sticky anchor dock and scroll-spy

Utility directory (helplines, transit, hospitals, civic, climate): sticky pill dock of section anchors with IntersectionObserver scroll-spy (rootMargin -140px 0 -60% 0), smooth scroll + history.replaceState, in-page filter box, sectioned panels of value/detail/link tiles.

- Interface: directory.json {intro, sections[{id,title,shortTitle,badge,description,items[{name,zone,value,detail,href,linkLabel}]}]}
- To make generic: Generic 'anchored sections' layout (docs, settings, help centre); aria-current on active link; respect reduced motion.
- Evidence: Live on 6 cities; data schema documented in docs/CITY-DATA-SCHEMA.md.

### `events-calendar-page` - Events calendar page with filters and .ics export

Event cards with poster, category and price badges, timing/category pills, neighbourhood select, free count KPI, per-card Add to Calendar (client-built .ics Blob), booking and map links, per-event Event JSON-LD (first 30), sponsor slot and newsletter box.

- Interface: events.json item: title slug summary category timing_group start_date end_date venue{name,address,neighborhood,latitude,longitude,maps_url} pricing{is_free,price_type,amount,booking_url}
- To make generic: Extract ICS builder as a util with proper escaping and stable UID; month/week calendar view; timezone from config.
- Evidence: 61 Goa events render; ICS builder uses Date.now() UID and does not escape commas/newlines (RFC 5545 gap).

### `empty-and-404-states` - Empty, no-results and 404 states

404 reuses the hero-card header with a red sticker, three CTAs (home, open search, guides) and four quick-link KPI tiles; no-results panels share .b-empty (title, hint, reset button). Loading states are plain text only.

- Interface: .b-empty#xx-empty; 404.astro
- To make generic: Add illustrated empty states, error boundary pages (500/offline), skeleton loaders.
- Evidence: audit.mjs requires 404.html in every build.

### `faq-accordion` - FAQ accordion on native <details> with FAQPage JSON-LD

Bordered details/summary rows with +/minus glyph via ::after, first item open; the same faqs[] array feeds faqSchema() so UI and structured data cannot drift.

- Interface: .b-faq > details > summary + p; faqSchema(faqs, pageUrl)
- To make generic: Animate open/close with reduced-motion guard, deep-link by id.
- Evidence: Keyboard and screen-reader behaviour comes free from <details>; schema validated by audit.mjs.

### `answer-callout` - Direct-answer / executive-brief callout

Green-tint boxed summary with tiny uppercase label placed above the prose: a 2-sentence AEO answer from frontmatter 'answer' (guides) or description (registries). A content pattern designed for AI and snippet extraction.

- Interface: .b-answer > b + p
- To make generic: Variants (tip, warning, note) and an icon slot.
- Evidence: Used on every guide and profile.

### `prose-markdown-article-styles` - Prose styles for rendered Markdown

Typography for long-form HTML: 1.05rem base, bordered rounded tables with yellow-tint header, bordered images, h2/h3 scale; pipeline gray-matter + marked in guides().

- Interface: .b-prose; guides(): Guide[] {html,words,...}
- External: marked ^14, gray-matter ^4
- To make generic: Add code block, blockquote, list, callout styles; sanitise; table overflow scroll on mobile.
- Evidence: Guides include comparison tables that rely on these styles.

### `breadcrumbs-jsonld` - Breadcrumb trail with BreadcrumbList JSON-LD

Slash-separated crumb row ('Home / Guides / Title') in bold muted small type with a matching BreadcrumbList schema built per page by hand.

- Interface: .b-crumbs; BreadcrumbList items
- To make generic: Single component that renders both UI and schema from one items array; aria-current on last item.
- Evidence: Present on all inner pages; schema hand-duplicated 6+ times.

### `seo-head-and-jsonld-graph` - SEO head + linked JSON-LD @graph builder

Title/description/canonical/robots (noindex while status != live), OG + Twitter, geo meta, alternate links, and an @graph with NewsMediaOrganization, WebSite, TouristDestination plus per-page schemas linked by @id; schemaFor() maps registries to JobPosting, Person, Organization/LocalBusiness.

- Interface: <Base schemas={[...]}/>; schemaFor(k, entity); faqSchema(faqs, url)
- To make generic: Replace hard-coded en-IN, TouristDestination and geo meta with config; per-page schema registry.
- Evidence: Gate in tools/audit.mjs fails builds on missing h1, title, description, canonical or invalid JSON-LD.

### `seo-geo-machine-endpoints` - Machine-readable endpoints (robots, llms.txt, sitemaps, rss, search index)

Seven build-time endpoints: robots flips between Disallow-all (preview) and explicit allows for GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended (live); llms.txt and llms-full.txt briefs; sitemap + registry sitemap; RSS 2.0; search-index.json.

- Interface: GET /robots.txt /llms.txt /llms-full.txt /sitemap.xml /registry-sitemap.xml /rss.xml /search-index.json
- External: astro
- To make generic: Generic collection registry feeds all endpoints; configurable bot allow-list.
- Evidence: audit.mjs requires 11 endpoint/asset files per build (all present on 6 cities, 11/11).

### `svg-brand-asset-generator` - SVG favicon, OG card and per-article cover generator

Node script that writes a 4-quadrant favicon with city initial, a 1200x630 default OG card (offset ink shadow, sticker, tagline wrapped to 2 lines) and a per-guide cover SVG cycling four colour palettes, plus Cloudflare _headers.

- Interface: node tools/assets.mjs <cityId> [--force]
- External: gray-matter
- To make generic: Take brand tokens and font stack from a config; add PNG rasterisation (SVG OG images are not accepted by several social crawlers).
- Evidence: 37 generated SVG files are tracked across 6 cities; idempotent unless --force; city:build runs it first.

### `cover-story-with-side-stack` - Cover story hero with curator side stack

1.6fr/1fr grid: large cover card (350px image, gradient scrim, yellow flagship badge, meta row, display title, excerpt, CTAs) beside a bordered list of 6 thumbnail + category + title rows with count pill.

- Interface: .cover-story-card + .editor-side-stack
- To make generic: Props-driven; single h1 rule (the cover title is the page h1).
- Evidence: Screenshot 01.

### `story-avatars-reel` - Story avatars reel

Horizontally scrolling row of 74px circular images in an amber gradient ring with a black pill badge and two-line label, Instagram-stories style entry points into hubs, guides, dishes and events.

- Interface: .story-avatar-item > .story-avatar-ring > .story-avatar-img-wrap img + .story-avatar-badge
- To make generic: Seen/unseen ring state, keyboard scroll affordance, off-palette amber gradient (#d97706..#92400e) should become tokens.
- Evidence: Screenshot 01; images use loading=eager (8 at once).

### `icon-hub-card-grid` - Colour-coded icon hub cards

Four-up grid (2 at 1100px, 1 at 600px) of cards with a tinted 44px icon tile, uppercase status badge, title, muted description and bold link; colour class chooses tint.

- Interface: .pm-hub-grid > a.pm-hub-card.hub-(yellow|red|blue|green)
- To make generic: Accept any icon set (inline SVG today), colour as prop.
- Evidence: Screenshot 01.

### `photo-overlay-card-grid` - Photo cards with gradient overlay (pillar, filmstrip, ranked)

Full-bleed image cards with bottom gradient and text overlay: pillar hubs (auto-fit 260px), dark '35mm' filmstrip section with location badge and caption, and ranked trending thumbs with 01-04 numerals.

- Interface: .pm-pillar-card, .filmstrip-card, .trending-ranked-item
- To make generic: Single card with overlay variant; lazy + sized images.
- Evidence: Home page; text-on-image contrast relies on a 0.88-0.96 alpha scrim.

### `pull-quote-card` - Pull-quote card with author deck

Cream card with oversized yellow quote mark (text-shadow ink), display-font quote, initials avatar, name and title; stacks at 640px.

- Interface: .curator-quote-card
- To make generic: Testimonial component with avatar image, rating, source.
- Evidence: Home page; the quote is just the brand tagline.

### `interactive-checklist-progress` - Interactive checklist with progress bar (localStorage)

Grid of toggle buttons with checkbox, number and text; green fill progress track and 'n / total Completed' counter; state persisted per city in localStorage.

- Interface: #bucket-grid[data-total] .bucket-item[data-bucket-id]; localStorage key planet_bucket_<city>
- To make generic: aria-pressed, role=progressbar, multi-list support, server sync.
- Evidence: Home page.

### `itinerary-pill-tabs-share` - Itinerary tabs with WhatsApp copy

Pill tabs switch panes of time-stamped stop cards; a button composes plain text from the visible pane and copies it for WhatsApp, with transient 'Copied' feedback.

- Interface: city.itineraries[{id,label,summary,stops[{time,place,note}]}]
- To make generic: Proper tab semantics; share via Web Share API fallback to clipboard.
- Evidence: Home page of 6 cities; tabs lack role=tab/aria-selected.

### `copy-link-share-actions` - Copy-link / copy-brief buttons with transient feedback

[data-copy-url] buttons copy a URL or HTML badge snippet via navigator.clipboard and swap their label for 1.6-1.8s ('Link Copied', 'Copied Brief', 'Copy Unsupported').

- Interface: button[data-copy-url]
- To make generic: Toast instead of label swap, aria-live announcement, Web Share API.
- Evidence: Used on guides, profiles, itineraries, shortlist.

### `shortlist-bookmarks` - Saved shortlist (bookmark) with modal and brief export

Header pill with live count, toggle buttons on every profile and guide, modal listing saved items with remove, Copy Brief for WhatsApp and Clear; per-city localStorage and a window.PlanetShortlist API.

- Interface: window.PlanetShortlist.toggle({url,title,type}); [data-shortlist-btn]
- To make generic: Escape output (textContent), cross-tab sync via storage event, sync to account.
- Evidence: Works on built site; renders list with innerHTML from stored title/url (XSS-prone if storage is tampered).

### `reading-progress-bar` - Reading progress bar

Fixed 3px blue bar whose width tracks scroll percentage; aria-hidden; passive scroll listener.

- Interface: #b-read-progress
- To make generic: Use scroll-timeline where supported, honour reduced motion, token colour.
- Evidence: Every page.

### `live-pulse-topbar-clock-weather` - Live pulse utility strip (IST clock + Open-Meteo temperature)

Dark strip text updated to 'City Live . HH:MM IST . 28 C' from the browser clock and a no-key Open-Meteo call, with Switch City and Shortlist pills on the right.

- Interface: #b-city-pulse[data-lat][data-lng][data-city]
- External: api.open-meteo.com
- To make generic: Timezone from config, interval tick, cache, locale formatting.
- Evidence: Screenshot 01.

### `modal-dialog-primitive` - Modal / dialog shell

Site .b-modal (fixed scrim rgba(16,17,20,.56), 680px card, yellow-tint head with 'Esc' pill, scroll list) used for search, network switcher and shortlist; dashboard .modal-backdrop/.modal-card (860px) for the editor.

- Interface: .b-modal[hidden] > .b-modal-card > .b-modal-head + body; .modal-backdrop > .panel.modal-card
- To make generic: Rebuild on <dialog> or Radix Dialog: focus trap, aria-labelledby, Esc, scroll lock, return focus, size variants, drawer variant for mobile.
- Evidence: Only the search modal handles Escape; the network and shortlist modals show an 'Esc' button but ignore the key; none trap focus or restore it; dashboard modal has no role=dialog.

### `city-map-leaflet-explorer` - Leaflet map explorer with filter pills and synced list

Map page: Leaflet 1.9.4 with CARTO Voyager tiles, colour-coded circle markers (hubs #0a84d0, events #f50a0a, tech #0bc5a5, culture #ffa90f), filter pills, search box, scrolling pin list that flies to marker and opens popup, deterministic FNV-style offsets when coordinates are missing.

- Interface: pins: {id,group,badge,title,subtitle,href,lat,lng}
- External: leaflet 1.9.4 (unpkg CDN, no SRI), CARTO basemap tiles
- To make generic: Real coordinates only, SRI/self-host Leaflet, escape popup HTML, marker clustering, keyboard access to pins.
- Evidence: Built for 6 cities; markers for registries are synthetic (hash offsets), not real addresses.

### `network-switcher-waitlist-modal` - Network switcher with waitlist vote form

Modal grid of sibling portals (current highlighted) plus a 'vote for next city' form posting to the lead API; footer chips and a /switch/<id> cookie hop on local hosts.

- Interface: form#b-waitlist-form -> POST {cityId,kind:'waitlist',requestedCity,email}
- To make generic: Generic multi-site switcher with config.
- Evidence: Specific to the 150-city network concept.

### `lead-capture-form-suite` - Lead capture forms (newsletter, sponsor, submission)

One card component with three variants: newsletter (name, email, button), sponsor (name, email, company, phone, tier select, URL, notes) and submission (category select, URL, notes). Honeypot field, JSON POST to a lead endpoint, coloured status line, button disabled while sending, query-string prefill for 'claim' flow.

- Interface: <LeadCaptureBox kind title subtitle ctaLabel compact/>; POST {cityId,kind,name,email,company,phone,tierId,category,websiteUrl,notes,estimatedValueInr,sourceUrl}
- To make generic: Use real labels + error text per field, aria-live status, shared Input/Select/Textarea components, schema validation shared with the server, CAPTCHA option.
- Evidence: Used on guides, events, advertise, submit, home; placeholders replace labels, no aria-live, 5 repeated inline input style strings.

### `native-sponsor-slot-card` - Native sponsor slot card

Tinted horizontal card (sticker badge, title, summary, CTA) rendered when monetization.json has an active sponsor for a named slot (home-strip, guide-inline, events-top); inline-styled and copy-pasted on three pages.

- Interface: activeSponsors[{slot,badge,title,summary,ctaLabel,ctaUrl,active}]
- To make generic: Single <SponsorSlot name/> component; labelled 'Sponsored' for ad disclosure; tracking.
- Evidence: Slot editor exists in the dashboard.

### `pricing-tier-cards-media-kit` - Media-kit pricing tier cards

Advertise page: yellow-tint hero panel, four stat cards, grid of tier cards (badge chip, monthly INR price in display font, summary, deliverables list, Book CTA) from monetization.sponsorshipTiers.

- Interface: sponsorshipTiers[{id,name,priceMonthly,billingCycle,badge,summary,deliverables[]}]
- To make generic: Generic pricing section (monthly/annual toggle, highlight tier, feature checklist); remove 'Mysuru' text.
- Evidence: Data-driven for 6 cities.

### `sponsor-roi-estimator` - Sponsorship ROI / price estimator

Calculator: tier select, 1-25 range slider, duration pills (3/6/12 months = 5/10/20 percent off), city-volume discount (15/25/35 percent), outputs monthly, total, reach and newsletter views; 'Apply Estimate' fills the sponsor form.

- Interface: #roi-tier #roi-cities #roi-months -> #roi-*-out; latestEstimate
- To make generic: Pure function with tests, config for discounts and reach, currency formatting from Intl.
- Evidence: Reach multipliers (28000, 4800 per city) are hard-coded guesses.

### `claim-listing-and-trust-badge` - Claim listing panel and embeddable trust badge

Sidebar panels: 'Claim and Upgrade This Profile' linking to /submit/?claim=&registry= (prefills the form) and a copyable HTML 'Featured on <brand>' badge (backlink).

- Interface: /submit/?claim=<name>&registry=<key>
- To make generic: Verification workflow, badge variants and SVG.
- Evidence: Flow works end to end through the lead API.

### `newsletter-html-email-template` - Weekly dispatch HTML + text email template

600px table-based inline-styled email: green header, optional sponsor block, latest guides, upcoming events, registry picks, dark footer; also .txt and .json meta. Compiled per city on demand.

- Interface: node tools/newsletter.mjs <city|--all>
- To make generic: Uses a different palette (#14532D green, #C2410C) from the Brisk site: align tokens; add dark-mode meta, preheader, unsubscribe footer, MJML or react-email.
- Evidence: cities/goa/newsletters/2026-12-11.{html,txt,json} exist; dashboard previews it in an iframe.

### `editorial-quality-gates` - Build gates: zero-emoji rule + HTML/SEO audit score

validate.mjs scans JSON/MD/Astro/TS/CSS for pictographic emoji (allows (c) (R) TM) and checks schemas; audit.mjs crawls dist/ for one h1, title, description, canonical, og:image, valid JSON-LD @graph types, broken internal links and images, emoji; score = 100 - 10*issues - 2*warnings; exit 1 on issues.

- Interface: node tools/validate.mjs <id|--all>; node tools/audit.mjs <id>
- To make generic: Add accessibility checks (axe, alt text, labels, contrast), image dimension and weight budgets, token-usage lint (no raw hex), link checker for externals.
- Evidence: audit-report.json for all 6 cities: score 100, 26-40 pages, 0 issues.

### `admin-ui-primitives` - Admin UI primitives (button, chip, input, table, tabs, log)

Dashboard CSS kit: .btn variants + .sm, status chips (live/preview/draft/rejected), .input/.select (12px radius, 2px ink), yellow-header table, pill tabs, terminal-style .log, media cards, modal. The same visual language as the site in 254 lines.

- Interface: .btn .chip .input .select .panel .kpi .tabs .tab table .log .media-card .modal-*
- To make generic: Merge with site primitives into one package; React components with variants; table dense mode; label/aria-support.
- Evidence: Screenshot 05; 205 inline style objects supplement it.

### `admin-shell-topbar` - Admin shell: top bar + page wrap

Sticky white bar with the emblem and 'City OS Admin' wordmark, ghost pill nav (All Cities, Network CRM, 150-City Expansion, Sign Out) over a 1240px cream page wrap.

- Interface: <TopBar/>; .wrap
- To make generic: Left sidebar variant, nav config and active state, user menu, mobile drawer.
- Evidence: Used by every dashboard route.

### `admin-login-screen` - Admin sign-in screen

Centred 460px panel with emblem, H1, helper text, password input, error chip and busy-state submit button. Posts to /api/auth.

- Interface: POST /api/auth {password}
- To make generic: Label + autocomplete attributes, show-password, error aria-live, SSO buttons slot.
- Evidence: Works in dev; input has only a placeholder (no label).

### `admin-kpi-cockpit-home` - Admin home cockpit (KPI strip + readiness matrix + cards + create form)

Yellow-tint hero, 7 KPI tiles, readiness table (status chip, audit score chip, counts, Manage/Preview), per-city cards with metrics and last-run times, and a scaffold-a-city form with a log panel.

- Interface: Props: initialCities: CitySummary[], analytics: FleetAnalytics
- To make generic: Generic 'entity fleet' dashboard: configurable KPIs, columns and actions.
- Evidence: Observed in a local scratch run (not saved as a shot); the Quick Links cell uses display:flex on a <td>, which breaks row borders.

### `tabbed-workspace-with-op-log` - Tabbed workspace with global busy lock and operation log

Header action cluster, KPI strip, eight pill tabs, shared runAction(action) that locks all buttons while busy and appends a timestamped result to a dismissible Operation Log panel. A cheap, consistent feedback model for long server tasks.

- Interface: runAction(action, extra) -> POST /api/cities/:id/action
- To make generic: Toast + job-status stream, per-action busy state, proper tab semantics.
- Evidence: Screenshot 05; tablist has role=tablist but tabs lack role=tab/aria-selected.

### `review-queue-lifecycle-table` - Draft / published / rejected review queue table

Filterable table with status chip, type, title+slug, summary and row actions (Edit, Approve, Draft, Delete) plus 'Approve All Drafts' and New Guide/Profile buttons; PUBLISH_ONLY semantics explained inline.

- Interface: items: DraftReviewItem[] {kind,slug,title,category,summary,status,registryKey}
- To make generic: Confirmation dialog + undo toast, bulk selection, pagination, diff view.
- Evidence: Screenshot 05; Delete has no confirmation and no undo.

### `content-editor-modal` - Content editor modal (fields, FAQ builder, media picker, markdown preview)

Modal form that switches between guide and registry editors: text fields, tags (comma) and highlights (one per line), dynamic FAQ pair rows, featured photo with library picker and credit, textarea body with a regex-based preview toggle, Save draft vs Approve.

- Interface: <ItemModal cityId mode initial mediaList busy onClose onSave/>
- To make generic: Field components with labels and validation; real Markdown preview (same renderer as site); unsaved-changes guard.
- Evidence: Preview does not render tables or lists although guides rely on them; inputs use placeholders not labels.

### `media-library-manager` - Media library grid with upload and external search import

Upload with folder select, Wikimedia Commons search with author/licence and Import, thumbnail grid with path, size, credit, Copy Path and Delete.

- Interface: GET/POST/DELETE /api/cities/:id/media
- External: Wikimedia Commons API
- To make generic: Generic asset manager: drag-drop, bulk delete, usage tracking, alt-text field (missing today).
- Evidence: Attribution captured to media-manifest.json and shown on site as 'Photo: X (CC BY) via Wikimedia Commons'.

### `crm-leads-subscribers-console` - CRM console (leads pipeline, subscribers, waitlist, CSV)

Pipeline KPIs (total, sponsor count, pipeline INR, won INR, subscribers, waitlist votes), tab set with city/kind filters, lead table with status transitions and delete, subscriber table, waitlist demand roll-up and CSV export links.

- Interface: PATCH /api/network/leads {id,status}; DELETE ...; GET ?format=csv
- To make generic: Kanban view, assignee, notes timeline, confirm-on-delete.
- Evidence: Wired to /api/network/leads and /subscribers.

### `json-raw-editor-panel` - Raw JSON editor panel

Monospace textarea editing directory.json with parse-on-save and alert() on error.

- Interface: PUT /api/cities/:id/directory
- To make generic: Schema-driven form (sections/items repeater) with inline validation.
- Evidence: Used because no structured editor exists.

### `fleet-expansion-console` - Fleet expansion console (progress bar, batch actions, blueprint table)

Progress meter 'n / 150 cities', five fleet-wide action buttons, blueprint table with tier, hubs, status chip and Seed/Launch actions, region filter.

- Interface: POST /api/network/fleet {action,cityId,limit}
- To make generic: Generic batch-operation console.
- Evidence: Uses var(--line), which is undefined in the dashboard stylesheet, so the progress card loses its border.

### `sponsor-tier-editor-with-email-preview` - Sponsor slot + tier editor with email iframe preview

Editors for active sponsor slots (slot select, name, badge, headline, CTA, URL, active) and pricing tiers; newsletter name/cadence; 'Compile Weekly Issue' with srcDoc iframe preview and Copy HTML.

- Interface: GET/PUT /api/cities/:id/monetization; POST /newsletter
- To make generic: Sandbox the iframe, add test-send, A/B subject.
- Evidence: Closes the loop with the site's sponsor slot and the email template.

### `terminal-log-panel` - Terminal-style log panel

Dark mono pre block (max 260px, scroll) used for operation output; timestamp + action header; Clear button.

- Interface: .log
- To make generic: ANSI colour, copy button, streaming via SSE, aria-live=polite.
- Evidence: Used in 3 screens.

### `progress-meter-bar` - Progress meter bar

Bordered 12px track with a green fill and numeric caption: used for the home bucket-list completion (width transition .25s) and the dashboard 'n / 150 cities' network scale meter. The only data-visualisation primitive in the repo (there are no chart components).

- Interface: .bucket-progress-track > .bucket-progress-fill[style=width:%]
- To make generic: role=progressbar with aria-valuenow, colour tokens (success/warning), segmented and circular variants, reduced-motion guard.
- Evidence: Site: .bucket-progress-track/.bucket-progress-fill; dashboard: inline-styled div with var(--line), which is undefined there.

## Coverage

Read in full or in substantial part: `README.md`, `docs/CITY-DATA-SCHEMA.md`, `docs/LAUNCH-PLAYBOOK.md`, `docs/DEPLOYMENT.md`, `package.json`, `apps/site/package.json`, `apps/dashboard/package.json`, `apps/site/astro.config.mjs`, `apps/dashboard/next.config.mjs`, `apps/site/src/styles/brisk.css` (all 1314 lines), `apps/site/src/layouts/Base.astro` (all), `apps/site/src/components/*` (all 3), `apps/site/src/pages/{index,404,guides/*,events,directory,map,advertise,submit}.astro`, the five registry route folders (`jobs`, `startups`, `industries`, `legends`, `creators`; each `index.astro` is 4 lines and `[slug].astro` 11 lines, thin wrappers over `RegistryHub.astro`/`RegistryDetail.astro`), `apps/site/src/pages/{robots.txt,llms.txt,search-index.json}.ts` (head), `apps/site/src/lib/{city,registries}.ts`, `apps/dashboard/src/app/{globals.css,layout.tsx,login/page.tsx}`, `apps/dashboard/src/components/*` (TopBar, DashboardHomeClient, CityDetailClient, ItemModal fully; CrmClient first 200 lines; ExpansionClient lines 60-205; DirectoryTab, MonetizationTab, MediaLibraryTab, EventsScraperTab partly), `apps/dashboard/src/lib/auth.ts` (head), `apps/dashboard/src/middleware.ts`, `tools/assets.mjs`, `tools/newsletter.mjs`, `tools/validate.mjs`, `tools/audit.mjs`, `cities/_network/network.json`, one sample `city.json`, `directory.json`, `events.json`, registry and guide per city; `audit-report.json` of all six cities.

Dynamic evidence: built the Goa portal (`CITY=goa astro build`, 40 pages) and ran the Next dashboard in a scratch copy under `/tmp` (the repo was not touched), captured 6 screenshots, measured computed styles, dock sizes at 390px, and WCAG contrast ratios.

Directory-level coverage from `git ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60`:

| Entry | Files | Status |
| --- | --- | --- |
| `cities/goa/public` (101), `kochi` (77), `jaipur` (75), `bengaluru` (75), `coorg` (31), `chikmagalur` (31) | 390 | Images and generated SVG/_headers: inspected formats, sizes and the SVG generator output; images themselves skipped (binaries) |
| `apps/dashboard/src` | 40 | Covered (components, app routes' pages); `api/**` route handlers and `lib/cities.ts` skipped (platform lens, no visual layer) |
| `apps/site/src` | 33 | Covered |
| `cities/<id>/guides` (goa 7, kochi 4, coorg 4, chikmagalur 4, jaipur 3, bengaluru 3) | 25 | Two guides read for tone and structure; frontmatter schema from docs |
| `cities/<id>/registries` (5 per city) | 30 | One registry (legends) and sample fields read |
| `cities/<id>/newsletters` (4 per city) | 24 | Generated outputs of `tools/newsletter.mjs`; the generator was read instead |
| `tools/*.mjs` (17) | 17 | Read: assets, newsletter, validate, audit. Skipped as platform/ingestion lens: scraper, events, discover, draft, fleet, gsc, deploy, build, build-all, media (header only), new-city (copy templates grepped), serve-site, start-server |
| `cities/<id>/*.json` (sources, scraper-status, monetization, media-manifest, inbox, events, directory, city, audit-report) | about 54 | city, directory, events, monetization (head), audit-report sampled; the rest are data |
| `docs/*.md` (3), `README.md`, `railway.json`, `.github/workflows/city-os-deploy.yml`, `.env.example`, `.nvmrc` | 8 | Read (workflow head only) |
| `package-lock.json` | 1 | Skipped (lockfile) |

Gaps and what is absent by design: no chart components (analytics-reporting is limited to KPI tiles and a progress bar), no Tailwind/shadcn/radix, no tests (the only automated checks are `validate.mjs` and `audit.mjs`), no dark theme, no i18n, no auth screens beyond the admin password login, no billing/settings/onboarding UI. Secrets: none real committed; `apps/dashboard/src/lib/auth.ts` carries default fallback credentials in source and `README.md` documents the default password (paths recorded in the structured answer, values not copied); `.env.example` has populated placeholder values for `DASHBOARD_PASSWORD` and `SESSION_SECRET`.
