# ExpenseFlow: Experience lens (visual and interaction layer)

Repo: `/home/user/expenseflow` (32 tracked files, about 4.6k lines). Read-only survey, lens = EXPERIENCE.

Front end is three hand-written surfaces with no framework, no build step and no component library:

| Surface | File | Lines | Stack |
|---|---|---|---|
| Admin dashboard (boss, accounts, employee) | `dashboard/index.html` | 1558 (CSS 10-618, HTML 620-919, JS 921-1556) | Vanilla HTML/CSS/JS, Lucide icons (UMD from unpkg, `@latest`), Inter via Google Fonts |
| Telegram Mini App expense form | `webapp/index.html` | 241 (CSS 10-128, HTML 131-183, JS 185-239) | Vanilla, `telegram.org/js/telegram-web-app.js`, Inter |
| Telegram chat UI (messages, inline keyboards) | `tools/notify.py`, `bot/handlers/*.py`, `app.py` `_notify` | n/a | python-telegram-bot 21.x, Markdown (legacy) and HTML parse modes |

Docs in the repo: `gemini.md` (constitution), `findings.md`, `progress.md`, `task_plan.md`. There is no PRD, DESIGN.md, PRODUCT.md, `architecture/` or `docs/` directory (gemini.md references `architecture/` SOPs that are not committed). No UI tests of any kind exist; `tools/test_sheets.py` and `tools/test_webhook.py` are connectivity scripts.

Evidence method: read all CSS and markup, then rendered `dashboard/index.html` and `webapp/index.html` from a scratch copy with Playwright (Chromium, API calls mocked with fake data, Lucide and Inter loaded) and measured overflow, contrast and touch targets. Screenshots (all under 70KB) are in `shots/`:

| File | What it shows |
|---|---|
| `shots/exp-01-login-overlay.jpg` | Login overlay, 1280px, dark |
| `shots/exp-02-dashboard-dark.jpg` | Overview, 1280px, dark; the 4th KPI card, "Open Sheet" button and theme toggle are clipped at the right edge (page is 1326px wide) |
| `shots/exp-03-reports-dark.jpg` | Reports view, dark; note "Avg per Expense" printing three decimals |
| `shots/exp-04-dashboard-light.jpg` | Overview, light theme; note the black "CLEARED" tag |
| `shots/exp-05-dashboard-mobile-390.jpg` | 390px phone, table collapsed to cards; the "NARRATION" label overlaps its value |
| `shots/exp-06-miniapp-form.jpg` | Telegram Mini App form, 390px, dark; the Category select has no chevron |

## Design language

**Personality.** Sober, "premium fintech admin" look: near-black canvas, hairline 1px borders, one crimson accent, uppercase micro-labels with wide tracking, very large bold numerals with tight negative tracking, compact density (most text 11.5-14px). progress.md calls it a "premium dark/light dashboard design system". Cards, tables and tags are mostly square or near-square (cards have no radius, badges 2px) while controls are rounded (10px), the login card is 20px and Mini App cards 12px, so the shape language is not consistent.

**Audience.** About 30 employees of a company in India (INR, en-IN), a single "boss" approver and an accounts team (gemini.md North Star). Employees live in Telegram (Mini App plus bot chat); boss and accounts use the web dashboard on desktop and phone. Non-technical users, so copy is plain and emoji-forward.

**Brand rules (inferred, nothing is written down).**
- Logo `dashboard/Logo.png` (1000x1000 RGBA with a transparent background, 75KB): a grey (`#808080`) rolled receipt with a red panel carrying three dots and a white check mark; red is a vertical gradient from `#eb0000` (top) to `#b32e2e` (bottom), sampled from pixels. Used at 30px in the sidebar and 64px on login. No wordmark lockup; the wordmark "ExpenseFlow" is Inter 800, `-0.02em`.
- Brand colour is crimson: `#c0392b` (primary fill) with `#e74c3c` (hover, text, focus). Everything else is neutral grey.
- Brand tile in sidebar is an image, but `.brand-icon` CSS (30px red square with letter) exists as dead code.
- Login background `dashboard/login_pattern.png` (it is a 1024x1024 JPEG with a .png extension, 618KB): dark charcoal with thin red geometric network lines, shown at 60% opacity, `background-size: cover`.
- Tone: friendly, plain, confident, emoji as functional labels in Telegram, restrained uppercase labels in the dashboard.
- Icon language: Lucide 15px stroke 1.8 in nav; emoji and Unicode glyphs (arrow, cross, check, eye, sun, moon) mixed in buttons.

**Interaction personality.** Fast and utilitarian: 0.15s hover transitions, a 1px hover lift on KPI cards, a 2s pulsing "Live" dot, polling instead of push, native browser dialogs for confirmation and input.

## Tokens

Dashboard tokens live in `dashboard/index.html` `:root` (lines 11-31) and `html[data-theme='light']` (32-47). Mini App tokens live separately in `webapp/index.html` `:root` (11-23). There is no shared tokens file.

### Colour: dashboard (CSS variables)

| Token | Dark (default) | Light | Semantic role |
|---|---|---|---|
| `--bg` | `#0a0a0a` | `#f4f4f5` | App background |
| `--surface` | `#111111` | `#ffffff` | Cards, sidebar, topbar, table wrapper |
| `--surface2` | `#1a1a1a` | `#f1f1f2` | Controls, table header, hover row, chips |
| `--surface3` | `#222222` | `#e8e8ea` | Bar track, toggle off, tooltip, pressed hover |
| `--border` | `#2a2a2a` | `#e0e0e2` | Hairline dividers and card borders |
| `--border2` | `#333333` | `#ccccce` | Control borders, hover borders |
| `--red` | `#c0392b` | `#c0392b` | Primary fill, brand, active nav, bar fill, focus border |
| `--red-light` | `#e74c3c` | `#e74c3c` | Primary hover, danger text, rejected, outstanding amount |
| `--red-dim` | `rgba(192,57,43,0.12)` | `rgba(192,57,43,0.08)` | Tinted fill for active nav and rejected badge |
| `--red-glow` | `rgba(192,57,43,0.25)` | `rgba(192,57,43,0.18)` | Glow shadow under logo mark and close button |
| `--text` | `#f0f0f0` | `#111111` | Body text |
| `--text-muted` | `#888888` | `#777777` | Labels, captions, placeholders |
| `--text-dim` | `#aaaaaa` | `#444444` | Secondary text, table cells, control text |
| `--white` | `#ffffff` | `#111111` | Misnamed: "strong text" (titles, numerals); flips to near-black in light |
| `--radius` | `10px` | same | Controls, nav links, buttons |
| `--radius-lg` | `16px` | same | Declared, never used |
| `--shadow` | `0 2px 12px rgba(0,0,0,0.35)` | same | Declared, never used |
| `--sidebar-w` | `150px` | same | Expanded sidebar width |
| `--sidebar-collapsed` | `52px` | same | Collapsed sidebar width |

### Colour: hard-coded outside tokens (dashboard)

| Value | Where | Semantic role |
|---|---|---|
| `#6fcf97` (5 uses) with `rgba(74,222,128,0.08/0.2/0.3/0.05)` | `.badge.paid`, `.amount-tag.paid`, `.rcpt.yes`, approve hover, save-OK message | Success (green) |
| `#1a2a1a` bg, `#2a4a2a` border | `.amount-tag.paid` | Success tag fill; stays dark green in light theme |
| `#fbbf24` with `rgba(245,158,11,0.12/0.25)` | `.badge.submitted` | Warning (amber), used for "pending" |
| `#9ca3af` with `rgba(107,114,128,0.15/0.3)` | `.badge.approved` | Neutral grey, used for "approved" |
| `#3b82f6` with `rgba(59,130,246,0.3)` | `.btn-action.pay:hover` | Info (blue), the only use |
| `#22c55e` | `.live-dot::before` | Live/online green |
| `#555`, `#888`, `#444` | `.kpi-accent.grey/.silver/.dark`, `.bar-fill.grey` | KPI top bars and the second chart series |
| `#08080a` | `#loginOverlay` | Login backdrop |
| `rgba(26,26,32,0.75)` bg, `rgba(255,255,255,0.08)` border | `.login-box` | Glass card (same in light theme) |
| `rgba(0,0,0,0.5)` / `rgba(0,0,0,0.85)` | sidebar backdrop / receipt modal | Scrims |
| `rgba(255,255,255,0.05)` | mobile card row dividers | Hairline on dark only |
| `#ffffff` / `#fff` (5 uses) | Text on red buttons | On-primary |

### Status colour mapping (dashboard `.badge`)

| Status (DB value) | UI label | Text | Fill | Border |
|---|---|---|---|---|
| `submitted` | PENDING | `#fbbf24` | `rgba(245,158,11,0.12)` | `rgba(245,158,11,0.25)` |
| `approved` | APPROVED | `#9ca3af` | `rgba(107,114,128,0.15)` | `rgba(107,114,128,0.3)` |
| `paid` | PAID | `#6fcf97` | `rgba(74,222,128,0.08)` | `rgba(74,222,128,0.2)` |
| `rejected` | REJECTED | `var(--red-light)` | `var(--red-dim)` | `rgba(192,57,43,0.3)` |

KPI top accent bars (2px): Pending `#555`, Approved `#888`, Paid `#444`, Rejected `var(--red)`.

### Chart series colours

Only two: `var(--red)` (`#c0392b`) for "by category" and "top spenders", and `#555` (class `.bar-fill.grey`) for "monthly" and "status". Track `var(--surface3)`. No palette for more than two series, no legend, no axis.

### Colour: Telegram Mini App (`webapp/index.html`, a second, divergent set)

| Token | Dark | Light (applied by JS when `Telegram.WebApp.colorScheme === 'light'`) | Role |
|---|---|---|---|
| `--bg` | `#0a0a0a` | `#f5f5f5` | Page |
| `--surface` | `#111111` | `#ffffff` | Cards |
| `--surface2` | `#1a1a1a` | `#f0f0f0` | Inputs |
| `--border` | `#2a2a2a` | `#e0e0e0` | Borders |
| `--accent` | `#e74c3c` | unchanged | Primary, section titles, focus |
| `--accent-glow` | `rgba(231,76,60,0.2)` | unchanged | Focus ring |
| `--text` | `#f0f0f0` | `#1a1a2e` | Text |
| `--text-muted` | `#888888` | `#666` | Labels |
| `--success` | `#2ecc71` | unchanged | Success toast |
| `--error` | `#e74c3c` | unchanged | Required marker, error toast |
| `--radius` | `12px` | same | Cards |

Other literals: CTA and title gradient `linear-gradient(135deg, #e74c3c, #c0392b)`; CTA shadow `0 4px 20px rgba(192,57,43,0.3)`.

### Colour: other channels

| Channel | Values |
|---|---|
| Telegram status circles (`bot/handlers/status_handler.py:11-16`) | submitted = blue circle, approved = green circle, rejected = red circle, paid = purple circle, unknown = white circle |
| Receipt fallback SVG (`app.py:450-456`) | bg `#111214`, circle `#1c1d21`, icon stroke `#ef4444`, title `#9ca3af`, subtitle `#6b7280` |
| Google Sheet (`tools/sheets_sync.py`) | No formatting at all: plain header row, status as uppercase text, receipt as `HYPERLINK` formula |

### Contrast (measured, WCAG ratios)

| Pair | Ratio | Verdict |
|---|---|---|
| Dark: `#f0f0f0` on `#0a0a0a` | 17.37 | Pass |
| Dark: `--text-muted` `#888` on `#111` | 5.33 | Pass AA |
| Dark: `--red-light` `#e74c3c` on `#111` | 4.94 | Pass AA |
| Dark: active nav `--red` `#c0392b` text on `#111` | 3.47 | Fails AA for 12.8px text |
| White on `#c0392b` button | 5.44 | Pass |
| White on `#e74c3c` (hover, Mini App error toast, Mini App CTA start) | 3.82 | Fails AA normal text |
| White on Mini App success `#2ecc71` | 2.10 | Fails |
| Light: `--text-muted` `#777` on `#fff` / on `#f4f4f5` | 4.48 / 4.07 | Marginal / fails |
| Light: `--red-light` `#e74c3c` on `#fff` | 3.82 | Fails |
| Light: badge text `#fbbf24` / `#6fcf97` / `#9ca3af` on `#fff` | 1.67 / 1.90 / 2.54 | Fails badly (badge colours are not themed) |
| Light theme login title `#111` on dark glass `#1a1a20` | 1.09 | Effectively invisible (measured: computed colour `rgb(17,17,17)` on `rgba(26,26,32,0.75)`) |

### Typography

| Aspect | Value |
|---|---|
| Family | `'Inter', sans-serif` on `body` (both surfaces); Google Fonts `css2?family=Inter:wght@300;400;500;600;700;800&display=swap` (dashboard), `wght@400;500;600;700` (Mini App); `preconnect` to `fonts.googleapis.com` only |
| Mono | `'Courier New', monospace` for the ref ID column (`td.mono`, 0.72rem) |
| Weights used | 500 (2), 600 (14), 700 (15), 800 (7). Weights 300 and 400 are loaded but not used on the dashboard |
| Base size | Not set on `html` or `body` (browser 16px); everything is in rem |
| Numerals | `font-variant-numeric: tabular-nums` only on `td.amt`; KPI and report numerals are not tabular; `letter-spacing: -0.03em` on large numerals |
| Line height | Not set globally; `1` on `.kpi-value`; `1.5` on login copy and Mini App textarea |

Dashboard size scale in use (rem, with px at 16px base). There is no defined scale: 19 distinct values.

| rem | px | Uses |
|---|---|---|
| 0.58 | 9.3 | Sidebar section labels (below legibility floor) |
| 0.65 | 10.4 | Table headers, badges, tags |
| 0.68 | 10.9 | KPI label, report titles |
| 0.7 | 11.2 | Small chips, action buttons, setting labels |
| 0.72 | 11.5 | Most frequent (11 uses): meta text, mono IDs, mobile controls |
| 0.73 | 11.7 | KPI sub |
| 0.75 | 12 | Date chip, page sub |
| 0.78 | 12.5 | Controls, buttons (9 uses) |
| 0.8 / 0.82 | 12.8 / 13.1 | Nav links, table cells, inputs |
| 0.85 / 0.88 | 13.6 / 14.1 | Table amounts, login copy |
| 1.0 / 1.15 / 1.2 | 16 / 18.4 / 19.2 | Mobile page title, page title, login input |
| 1.4 / 1.5 / 1.6 | 22.4 / 24 / 25.6 | Report stat value, amount value, login title |
| 2.2 | 35.2 | KPI value |

Mini App scale: 0.72 (section title, uppercase, 0.08em), 0.8 (label), 0.85 (subtitle, toast), 0.95 (inputs), 1.0 (CTA, amount prefix), 1.4 (h1).

Letter-spacing in use: `0.1em` (KPI label, nav section, report title), `0.09em`, `0.08em`, `0.07em`, `0.05em` for uppercase micro-labels; `-0.02em` and `-0.03em` for titles and numerals.

### Spacing, layout, density

No spacing tokens. Observed values:
- `gap`: 2, 5, 6, 8, 9, 10, 12, 14 px.
- Padding: 4, 6, 7, 8, 9, 10, 12, 13, 14, 16, 18, 20, 22, 28, 32 px.
- Layout constants: sidebar 150px expanded, 52px collapsed, 240px mobile drawer; topbar padding `20px 32px` (mobile `12px 14px`); content padding `28px 32px` (mobile 16px); KPI grid 4 columns, gap 14px (2 columns under 1100px, 1 under 480px); amount row 2 columns; report grid 2 columns then 1 under 1100px; card padding 20-22px; table cell `13px 16px`, header `10px 16px`.
- Mini App: body `16px 16px 100px` (bottom space for the fixed CTA), card padding 20, card margin-bottom 16, field margin-bottom 16, input padding `12px 14px`.
- Density: compact desktop admin; the Mini App is comfortable.

### Radius

Values in use (9 distinct): 2px (badges, tags, chips, bar fill), 4px (`.btn-action`), 6px (login input and button, collapse button), 8px (brand icon, inputs in Mini App, mobile toggle), 10px = `--radius` (controls, nav), 12px (mobile card rows, image modal, Mini App cards), 20px (pills, login card), 24px (toggle), 50% (dots, spinner, toggle knob). Cards (`.kpi`, `.table-wrap`, `.report-card`, `.amount-card`) have no radius.

### Shadows and elevation

Effectively flat. Used: logo tile `0 2px 8px var(--red-glow)`, login card `0 30px 60px rgba(0,0,0,0.6)` (with `backdrop-filter: blur(12px) saturate(180%)`), receipt modal image `0 10px 40px rgba(0,0,0,0.6)`, modal close button `0 4px 12px var(--red-glow)`, mobile card row `0 4px 12px rgba(0,0,0,0.15)`, Mini App CTA `0 4px 20px rgba(192,57,43,0.3)`, Mini App input focus ring `0 0 0 3px var(--accent-glow)`.

### Borders

`1px solid var(--border)` hairlines on every card, table row and header; `var(--border2)` on controls; 2px top accent bar on KPI cards; active nav gets `1px solid rgba(192,57,43,0.3)`; badges and tags 1px tinted.

### Motion

| Token (observed) | Value | Where |
|---|---|---|
| Fast | `0.15s` (`all`, background, border-color, color, opacity) | Buttons, links, hover states (most frequent) |
| Base | `0.2s` | Toggle switch, login button, Mini App input focus and CTA |
| Layout | `0.22s cubic-bezier(0.4,0,0.2,1)` | Sidebar width, main margin, label fade (`max-width` + `opacity`) |
| Drawer | `0.3s cubic-bezier(0.4,0,0.2,1)` | Mobile sidebar `left` |
| Data | `0.4s ease` | Bar fill width |
| Pulse | `2s infinite`, opacity 1 to 0.4 | Live dot |
| Spin | `1s linear infinite` | Login polling spinner (inline-styled) |
| Hover lift | `translateY(-1px)` | `.kpi:hover` |
| Press | `scale(0.98)` and `opacity 0.9` | Mini App CTA `:active` |

Easing: one curve `cubic-bezier(0.4,0,0.2,1)` plus `ease`. **Reduced motion: not handled anywhere** (no `prefers-reduced-motion`).

### z-index

50 topbar, 90 sidebar backdrop, 100 sidebar, 300 collapsed-nav tooltip, 1000 receipt modal, 9999 login overlay; Mini App toast 999. Seven values, unmanaged.

### Breakpoints

| Max width | Effect |
|---|---|
| 1100px | KPI grid 4 to 2 columns; report grid 2 to 1 |
| 768px | Sidebar becomes off-canvas 240px drawer with backdrop and hamburger; topbar condensed (date chip and live dot hidden); content padding 16px; toolbar stacks; table gets horizontal scroll; KPI and amount grids 2 columns; report stats 1 column |
| 600px | Table collapses to stacked cards using `td::before { content: attr(data-label) }` |
| 480px | KPI and amount grids 1 column; page title 1rem |

No tablet-specific or large-screen breakpoint. Measured with Playwright: from 769px through 1279px the document is a constant 1326px wide (horizontal page scroll, 46px at 1280px and more on narrower screens); at 1440px, 1600px and 1920px it fits. Below 769px the table gets its own scroll container, so the page itself does not overflow.

## Theming mechanism

- **Dashboard:** CSS custom properties on `:root` (dark default) overridden by `html[data-theme='light']`. `toggleTheme()` (`dashboard/index.html:1403-1416`) sets or removes the `data-theme` attribute on `<html>` and stores `'dark'|'light'` in `localStorage['theme']`. Restored at the end of the script (1418-1421), so first paint can flash dark for light-theme users. The toggle button text is swapped (sun glyph + "Light" or moon glyph + "Dark").
- **No** `prefers-color-scheme` detection, no `color-scheme` property or meta, no `theme-color` meta, no theme-aware chart or badge colours (status badges, KPI accents, paid tag and login card are hard-coded and ignore the theme).
- **Sidebar state** persists in `localStorage['sb']` (`'1'` collapsed). **Session** in `sessionStorage['user']` (JSON with `session_token`).
- **Mini App:** reads `Telegram.WebApp.colorScheme` once at load and, if `'light'`, writes six variables via `document.documentElement.style.setProperty` (`webapp/index.html:191-198`). It does not use Telegram `themeParams` (`--tg-theme-*`), does not listen for `themeChanged`, does not call `setHeaderColor` or `setBackgroundColor`, and does not read `safeAreaInset`.
- **Telegram chat and Sheets:** not themeable (client controlled).
- Tailwind, next-themes, shadcn and CSS-in-JS are not used anywhere.

## Component inventory

Nothing is componentised: every "component" is a CSS class block plus a JS template string or inline-styled markup in a single HTML file. Generality is scored 1-5 for reuse in a different app after extraction. Lines refer to `dashboard/index.html` unless prefixed `webapp:`.

| Component | Path and lines | Variants / props | States | Accessibility | Dependencies | Gen. |
|---|---|---|---|---|---|---|
| Sidebar shell | 52-138, 651-688, 1446-1478 | Expanded 150px, collapsed 52px (`.collapsed` on sidebar and `.main`), mobile drawer 240px (`.mobile-open`), brand row, sections, footer action | Collapse persisted (`localStorage.sb`); tooltip via `data-tip` pseudo-element when collapsed | `<aside>`, `title` on toggles; no `aria-expanded`, `aria-current` or landmarks; tooltip not available to AT | Lucide | 5 |
| Nav link and section | 91-122, 665-679 | `.active`, `data-tip`, `.nav-section`, `.sidebar-divider` | hover, active (red-dim fill and border), label fade | `<a href="#" onclick>`, no `aria-current` | Lucide | 5 |
| Topbar | 145-174, 691-708 | Title and live date, user chip, Logout, live dot, clock chip, theme toggle | Sticky z-50; chips hidden on mobile | None | none | 4 |
| Theme toggle pill | 167-174, 1403-1421 | dark/light | hover turns border and text red | Text label present; glyph not hidden from AT | none | 5 |
| KPI card | 181-194, 712-737 | Accent bar colour classes `red/grey/silver/dark`; label, value, sub | hover: border `--border2` and 1px lift | Plain divs, no heading semantics | none | 5 |
| Amount card with tag | 198-211, 740-755 | `.paid` / `.pending` value colour and tag | none | None | none | 4 |
| Report stat | 312-318, 807-823 | label, value, sub | none | None | none | 4 |
| Data table with toolbar | 214-254, 757-777, 1148-1204 | Search input, status select, link-button; mono ref column; tabular amount; role-gated row actions | Row hover; empty message; mobile card mode | Semantic table; no `scope`, caption or sortable headers; search input has placeholder only | none | 4 |
| Table-to-card collapse | 562-617 | CSS only, relies on `data-label` per cell | Under 600px | Header row moved off-screen with `top:-9999px` | none | 4 |
| Status badge | 256-264 | `.submitted .approved .paid .rejected` | static | Text plus colour (not colour-only) | none | 5 |
| Receipt chip | 266-267, 1161-1166 | `.rcpt`, `.rcpt.yes` | static | Link is `href="javascript:void(0)"` with `onclick` | none | 3 |
| Buttons | 125-137, 167-174, 231-237, 297-311, 378-389 | `.btn-sheet` (primary link), `.btn-export` (primary), `.btn-export-outline`, `.btn-action` with `.approve/.reject/.pay` hover tints, `.sync-btn`, `.login-btn`, `.ctrl` used as a button | hover, `:disabled` (opacity 0.5); text swap for async (Sync: "Syncing...", "Synced", "Failed", resets after 2.5s) | Native buttons; no `:focus-visible` style; no `aria-busy`; touch height 22-33px | none | 5 |
| Control (search, select, date) | 224-230 | `.ctrl` | focus: border `--red`, `outline:none` | No visible label on search; weak focus indication | none | 4 |
| Settings field | 322-330, 861-894 | `.sfield` + `.slabel` + `.sinput` (text, number, textarea) | focus border red | Label not bound (no `for`) | none | 4 |
| Toggle switch | 331-344, 880-887 | on/off | knob slide 0.2s | Hidden native checkbox (keyboard works) but no visible focus ring and no `role=switch` | none | 4 |
| Bar-list chart | 288-296, 1357-1368 | Red or grey fill, label (150px, ellipsis), value, count | width transition 0.4s | Values are text; no role/alt summary | none | 4 |
| Report filter bar | 391-394, 796-804 | From/to date, category select | none | Native inputs, no labels | none | 3 |
| Report card and grid | 276-283 | `.report-card`, `.report-card-full`, `.report-grid` | responsive 2 to 1 columns | None | none | 4 |
| Image modal (lightbox) | 781-786, 1185-1195 | Backdrop `rgba(0,0,0,0.85)`, image max 85vh, close pill | Click backdrop or button to close | No Esc, no focus trap, no `role=dialog`, inline-styled | none | 4 |
| Login overlay and glass card | 347-380, 622-646 | Idle, request form, polling state, error line | Spinner during poll; error text in red | Logo has `alt="EF"`; username field has no label; Enter does not submit | none | 3 |
| Spinner | 539-542, 641 | 24px, 3px border | rotating | No `role=status` | none | 5 |
| Live dot | 158-166 | 7px green pulse | 2s loop | Decorative | none | 3 |
| State message | 269, 776 | loading, empty, error text (centered, padding 56px) | text only | No `aria-live` | none | 5 |
| Mobile drawer controls | 455-470, 545-560, 649 | Hamburger 36px, close button, backdrop | open/close | No `aria-controls`; backdrop click closes | Lucide | 5 |
| Users table | 899-918, 1217-1246 | Inline role `<select>` per row, delete icon button | Delete uses `confirm()` | Uses undefined classes (see Inconsistencies) | Lucide | 3 |
| Mini App card and section title | webapp: 45-59 | `.card`, `.section-title` (uppercase, accent) | none | None | none | 4 |
| Mini App input, select, textarea | webapp: 70-88 | Date, select, textarea, text, number | focus: accent border plus 3px glow | Labels not bound; `appearance:none` removes the select chevron; no `inputmode="decimal"` | none | 4 |
| Amount input with prefix | webapp: 89-96, 164-168 | Currency glyph prefix, left padding 30px | none | Glyph is decorative | none | 4 |
| Fixed bottom submit bar | webapp: 97-119 | Gradient CTA, top border | `:active` scale; `:disabled`; label swaps to "Submitting..." | No safe-area inset | Telegram WebApp | 4 |
| Toast pill | webapp: 120-127, 204-209 | success (green), error (red) | fade 0.3s, auto-hide 2.5s | No `aria-live`; overlapping timers not cleared | none | 5 |
| Telegram message card | `tools/notify.py:23-112` | Bold headline, then emoji-prefixed `*Label:* value` lines, closing next-step sentence | photo caption variant with text fallback | Telegram controlled | python-telegram-bot | 4 |
| Telegram inline keyboards | `tools/notify.py:36-41, 66-68`, `bot/handlers/callback_handler.py:9-15`, `start_handler.py:24-29` | Approve and Reject; Mark as Paid; Open Dashboard and Request Login Link; role approval stack | message edited in place after action | n/a | python-telegram-bot | 4 |
| Receipt-missing SVG | `app.py:450-456` | Inline SVG 400x300 | n/a | Text inside SVG, no `<title>` | none | 3 |

## Layouts and page templates

Dashboard views are four `.content` blocks toggled by `display` (`showView` and `setNav`, 1481-1512); there is no router and no URL per view.

| Template | Path and lines | Structure | Notes |
|---|---|---|---|
| Admin app shell | 51-177, 649-708 | Fixed sidebar (brand, collapse, grouped nav, sync action footer) + sticky topbar + scrolling content | Collapsible, mobile off-canvas drawer. Nav sections: Views, Analytics, Admin, hidden per role (`applyRoleUI`, 1060-1088) |
| Overview (list page) | 710-778 | KPI grid (4) then amount row (2) then table card with toolbar | Status nav links set the status filter; no detail page (API `/api/expenses/{id}` exists, no UI) |
| Reports | 789-849 | Action row (Export CSV, Print), filter bar, 3 stat tiles, 2-up cards (category, top spenders), 2 full-width bar lists (monthly, status) | Print button calls `window.print()` with no print stylesheet |
| Settings | 852-896 | Save row, two cards (Telegram config, Google Sheets), approval-rules card with two toggles, categories textarea | Saves a flat key/value map; inline status text |
| Users admin | 899-918 | Single table card (name, username, id, role select, delete) | Boss only |
| Login | 622-646 | Full-screen pattern + centred glass card: logo, title, `/login` instruction, status line, username request form, polling state | Two paths: `?login_token=` URL exchange, or username request followed by Approve in Telegram and 2s polling |
| Receipt viewer | 781-786 | Full-screen scrim with image and close pill | Image served by `/api/receipt/{file_id}` (bot token never reaches the browser) |
| Mini App form | webapp: 131-183 | Centred title and subtitle, three cards (Basic Details, Amount, Attendees), fixed bottom CTA, toast | Date defaults to today; submits through `Telegram.WebApp.sendData` which closes the app |
| Telegram role welcome | `bot/handlers/start_handler.py:15-78` | Per-role greeting, role statement, command list, inline Open Dashboard and Request Login Link buttons; employee also gets a reply keyboard "Submit New Expense" Web App button | Employee gets a second message "Dashboard Portal" with the inline keyboard |
| Telegram access gate | `bot/handlers/auth_check.py:22-138` | "Access Restricted" message with a Request Access button; boss receives an approval card with three stacked buttons (employee, accounts, reject and block) | See module notes |
| Telegram lists | `bot/handlers/status_handler.py`, `submit_handler.py:50-87` | Bold header with count, then one line per expense (circle, short ID, date, category, amount, status) | History truncated at 4000 characters with a pointer to the dashboard |

Not present anywhere: landing or marketing pages (hero, pricing, FAQ, testimonials, footer), onboarding, billing, 404 or error pages, detail pages, skeleton screens, bottom navigation.

## UX patterns

**Forms and validation.**
- Mini App validation is a sequence of early returns that show a toast: "Please select a date", "...a category", "...a narration", "...a valid amount" (`webapp:218-221`). Required fields marked with a red asterisk. No inline field errors, no `aria-invalid`.
- Server-side validation echoes into chat ("Missing field: x", "Invalid amount").
- Date defaults to today; amount is `type=number step=0.01 min=0`.
- Settings use a manual Save, with inline status "Saved successfully" or "Save failed" for 3s.

**Feedback.**
- Dashboard uses native `alert()` for failures, `prompt()` for the rejection reason and payment reference, `confirm()` for deleting a user. No toast system on the dashboard; the toast exists only in the Mini App.
- Async button pattern: label swaps to "Syncing...", then "Synced" or "Failed", resets after 2.5s.
- Telegram confirmations: the pressed message is edited in place and a confirmation is echoed to the actor with an "Open Dashboard" link.

**Optimistic updates and loading.** None. After an action the page refetches expenses and summary. Loading is the text "Loading records..." and the em-dash placeholder in KPIs; no skeletons. Polling: `loadSummary` every 30s and `loadExpenses` plus `loadSummary` every 60s (500-row limit), clock every 1s.

**Destructive and sensitive actions.** Delete user: native `confirm()`. Reject: required reason via `prompt()` (cancel aborts silently). Role changes apply on select `change` with no confirmation. Role-escalation is blocked server-side, not in the UI.

**Role-adaptive UI.** Nav entries and actions are hidden per role in `applyRoleUI` (employee: no Reports, Settings, Sync, Sheet link; accounts: no Settings; boss: plus Admin/Users). Row actions appear only for the right role and status (boss on `submitted`: Approve and Reject; accounts on `approved`: Mark Paid). Enforcement is server-side bearer-token RBAC (`app.py`).

**Conversational UX (Telegram).**
- State captured with `context.user_data` flags (`awaiting_rejection_for`, `awaiting_payment_ref_for`, `awaiting_photo_for`): after pressing Reject the bot edits the card to "Please reply with the reason for rejection:"; the next text message is consumed as the reason.
- Photo step is optional ("/skip").
- Photo messages are edited with `edit_message_caption`, text messages with `edit_message_text` (`_edit_message_or_caption`).
- Unknown text and commands fall back to the role welcome menu.

**Passwordless login.** Two flows: bot `/login` or the "Request Login Link" button yields a single-use link valid 5 minutes (copy states this); or enter a Telegram username on the web, tap "Approve and Log In" in the bot, and the page polls `/api/auth/poll` every 2s showing a spinner and "Awaiting your approval in Telegram Bot...". Token is stripped from the URL with `history.replaceState`.

**Mobile.** Off-canvas drawer with backdrop, table-to-card collapse at 600px, full-width stacked toolbar, Mini App fixed bottom CTA with 100px bottom padding. No bottom nav. Touch targets are small: hamburger 36x36, Logout 56x26, theme toggle 62x26, row action buttons 63x22 (measured), under the 44px guideline. Inputs are 12.5px (dashboard) and 15.2px (Mini App), below 16px, which triggers iOS focus zoom.

**Keyboard.** No shortcuts, no command palette, no Esc handling, no Enter submit on the login field, no skip link. Collapsed-sidebar tooltips are hover-only.

**Accessibility measures present.** `lang="en"`, `alt` on logo, native form controls, semantic `<table>`, `<aside>`, `<nav>`, `title` attributes on icon buttons, status badge carries text, tabular-nums on amounts. Absent: aria-* (zero in both files), label association, focus-visible styles (`outline:none` on all inputs; default `auto 3px` outline only on links), reduced motion, focus trap, live regions.

**Performance.**
- `display=swap` and `preconnect` for fonts (no `gstatic` preconnect).
- Lucide is loaded render-blocking from `unpkg.com/lucide@latest` with no `defer`, no version pin, no SRI.
- Logo is 75KB for a 30px icon; login pattern is 618KB.
- Whole table re-rendered with `innerHTML` on every keystroke (no debounce); 500-row cap, no virtualisation.
- Findings say the dashboard HTML is read into memory at startup; the committed `app.py` actually mounts `StaticFiles` (not verified further, platform lens).

## Content and copy

Legend for emoji used in copy (named, not drawn): [wave] U+1F44B, [bag] U+1F4B0, [check] U+2705, [cross] U+274C, [warn] U+26A0, [hourglass] U+23F3, [party] U+1F389, [pray] U+1F64F, [lock-key] U+1F510, [key] U+1F511, [bell] U+1F514, [receipt] U+1F9FE, [camera] U+1F4F8, [memo] U+1F4DD, [cal] U+1F4C5, [tag] U+1F3F7, [cash] U+1F4B5, [people] U+1F465, [person] U+1F464, [id] U+1F194, [clip] U+1F4CB, [books] U+1F4DA, [card] U+1F4B3, [briefcase] U+1F4BC, [folder] U+1F4C2.

**Tone of voice.** Friendly-professional, second person, short sentences, exclamation marks on success ("Your expense has been approved!", "Access Granted!"), reassurance on the next step ("The accounts team has been notified and will process your payment shortly."), closing thanks on the final state. The dashboard is terser and label-driven; chat is warmer.

**Telegram message pattern.** `[emoji] *Headline*` + blank line + one `[emoji] *Label:* value` line per field + optional next-step sentence; money is `₹` + `,.2f`; short ID in backticks.

Representative strings:

| Context | Copy (emoji named) |
|---|---|
| New request to boss | "[bag] *New Expense Request*" then From, Date, Category, Narration, Amount, People Present, ID lines |
| Approved to employee | "[check] *Your expense has been approved!*" |
| Rejected to employee | "[cross] *Your expense was rejected*" ... "You can resubmit using /submit after making corrections." |
| Paid to employee | "[party] *Your expense has been paid!*" ... "Thank you! [pray]" |
| Empty (boss) | "[check] No pending expenses!" |
| Permission | "[warn] Only the approver can do this." |
| Access gate | "[cross] *Access Restricted*"; pending "[hourglass] *Access Pending*"; declined "[cross] *Access Declined*"; granted "[party] *Access Granted!*" |
| Login | "[lock-key] *Dashboard Secure Login*" ... "This link is valid for 5 minutes and can only be used once." |
| Local-only notice | "[warn] *Local Testing Notice*" (leaks developer instructions into user chat) |

**Dashboard copy.** Page title "Expense Management"; KPI labels "Pending Approval / Approved / Paid / Rejected" with subs "Awaiting boss review / Awaiting payment / Reimbursed / Declined expenses"; money cards "Total Reimbursed" (tag CLEARED) and "Total Outstanding" (tag PENDING); table "Expense Records — N records"; empty "No records match the current filter."; login "Secure Telegram Login: please send /login to your Expense Bot on Telegram to receive your secure login link."; buttons in Title Case ("Save Settings", "Mark Paid", "Request Link", "Sync to Sheets", "Export CSV", "Print Report", "Open Sheet").

**Terminology (as used, with the inconsistencies).**

| Concept | Terms found |
|---|---|
| Approver | "Boss" (role value, UI role chip, KPI sub "Awaiting boss review", setting "Boss Approval Required"), "Approver" (bot welcome and warnings), "administrator" and "system Boss" (access gate) |
| Finance role | "accounts" (value), "Accounts Team" (welcome copy) |
| Expense description | "Narration" (everywhere, Indian-English accounting term) |
| Attendees | "People Present" (form, schema, Sheet, boss message) vs "Attendees" (dashboard column and Mini App section) |
| Submitted state | `submitted` (DB, Sheet, Telegram status line), "PENDING" (dashboard badge, nav, filter), "Pending Approval" (KPI) |
| Mark paid | "Mark Paid" (dashboard) vs "Mark as Paid" (Telegram button) |
| Payment ID | "Payment Reference" (Telegram), "Payment Ref" (Sheet, CSV), "payment reference number" (prompt) |
| Short ID | Last 8 characters of the UUID: uppercase in dashboard (`.slice(-8).toUpperCase()`), lowercase in Telegram (`expense_id[-8:]`) |

**Banned words.** None documented. No copy guide exists.

**Number, date, currency formats.**

| Item | Format |
|---|---|
| Currency | `₹` prefix, no space, always 2 decimals; INR fixed (gemini.md "Currency: INR (fixed)") but a Settings "Currency" field exists and is ignored by the formatters |
| Dashboard money | `'₹' + parseFloat(n).toLocaleString('en-IN', {minimumFractionDigits: 2})`, which gives lakh grouping (12,50,000.00) and no max-fraction cap, so an average prints `₹4,868.641` |
| Python money | `f"₹{amount:,.2f}"`, which gives western grouping (1,250,000.00) |
| Dates in tables and chat | ISO `YYYY-MM-DD` |
| Dashboard header | `toLocaleDateString('en-IN', {weekday:'long', day:'numeric', month:'long', year:'numeric'})`, e.g. "Monday, 14 December 2026"; clock `toLocaleTimeString('en-IN', hh:mm:ss)`, 12-hour with am/pm, ticking each second |
| Sheet | Submitted `YYYY-MM-DD HH:MM`; approved and paid date-only |
| Amount alignment | Left-aligned in tables (should be right-aligned) |

**i18n mechanism.** None. Strings are inline in HTML, JS template literals and Python f-strings. The only locale handling is hard-coded `en-IN` passed to `toLocale*String`.

## Localisation

- Languages: English only. Script: Latin only. `<html lang="en">`.
- Locale: `en-IN` for number and date formatting in the dashboard; Python side is locale-agnostic; currency INR with the rupee sign hard-coded in at least 8 places (dashboard `fmt`, Mini App label and prefix, `notify.py`, `callback_handler.py`, `status_handler.py`, `submit_handler.py`, `webapp_handler.py`, `app.py` notifications) and the sheet header "Amount (₹)".
- Fonts: Inter has no Devanagari or other Indic coverage, so a future Hindi or regional UI would fall back to the generic `sans-serif`. Recommendation, not observed.
- No RTL support, no translation files, no pluralisation helper (only a manual "record" or "records" ternary), no time zone handling (naive ISO strings, `datetime.now()` in places).
- Date input uses the browser locale (the screenshot shows `mm/dd/yyyy` placeholder), while stored and displayed values are ISO.

## Inconsistencies

Ordered by impact; each is a thing a shared design system should fix.

1. **Two diverging token sets.** Dashboard uses `--red` `#c0392b` as primary; Mini App uses `--accent` `#e74c3c`. Mini App lacks `surface3`, `border2`, `text-dim`, `red-dim`; adds `success`/`error`; radius 10px vs 12px; light mode set by JS in the Mini App but by CSS attribute in the dashboard (different variable subset).
2. **Light theme is partly broken.** Login title is `#111` on a dark glass card (contrast 1.09, measured); the CLEARED tag is hard-coded dark green; status badge colours are not themed (contrast 1.67 to 2.54 on white); `--red-light` as text is 3.82; `--text-muted` is 4.07 on the page background. The `--white` variable flips to near-black, which is why the title breaks.
3. **Primary colour equals danger colour.** Crimson is simultaneously brand, primary button, active nav, "Rejected", "Outstanding" amount, error text and the Mini App required marker and error toast. There is no separate success, warning, info or danger scale.
4. **Status semantics differ per channel.** Dashboard: pending amber, approved grey, paid green, rejected red. Telegram list: submitted blue, approved green, rejected red, paid purple. Sheet: uppercase text only. Approved is grey on the web and green in chat; paid is green on the web and purple in chat.
5. **Page-level horizontal overflow on every laptop and tablet width (769 to 1279px).** Measured document width is a constant 1326px. The table has no scroll container above 768px and its min-content width (about 1110px, plus 64px content padding) forces `.main` (a flex item with `min-width:auto`) wider than the space beside the sidebar, so the 4th KPI card, the "Open Sheet" button and the theme toggle are clipped (shot 02 at 1280px). It only fits at 1440px and above.
6. **Mobile card layout bug.** The Narration cell has inline `max-width:180px; white-space:nowrap`, which defeats the card-mode padding, so the "NARRATION" label overlaps the value (shot 05).
7. **Undefined CSS classes in the Users view:** `.fw-bold`, `.font-mono`, `.text-xs`, `.action-btn`, `.danger-btn` are referenced (lines 1227-1238) but never defined, and `.data-table` has no rules; the delete button renders unstyled.
8. **Number formatting bugs.** No `maximumFractionDigits`, so the report average shows three decimals (`₹4,868.641`, shot 03). JS uses lakh grouping, Python uses million grouping, so the same amount reads differently in the dashboard and in Telegram. Ref ID case differs (upper vs lower).
9. **No scales.** 19 font sizes, 9 radii, 8 gap values, 15 padding values, 51 inline `style=` attributes in the dashboard, 7 z-index values, two unused tokens (`--shadow`, `--radius-lg`), one dead component (`.brand-icon`), inline-styled modal, login and spinner.
10. **Terminology drift:** Boss, Approver, administrator, system Boss; Attendees vs People Present; Pending vs Submitted; Mark Paid vs Mark as Paid; Payment Reference vs Payment Ref.
11. **Settings do not drive the UI.** The categories editable in Settings (`CATEGORIES` key) are not used by the Mini App, which hard-codes six options with emoji; the Currency setting is ignored by every formatter.
12. **Native dialogs and no shared feedback system.** `alert`, `prompt`, `confirm` on the dashboard, a custom toast only in the Mini App, inline text on Settings and Sync.
13. **Accessibility gaps.** Zero `aria-*`; labels not associated with controls (no `for`, no wrapping) on both surfaces; `outline:none` on all text inputs with only a border-colour change on the dashboard; toggle switch has no visible focus; modal has no Esc, focus trap or dialog role; nav items are `<a href="#">` with inline handlers; emoji used as icon with no hiding; tooltips hover-only; the 9.3px section label is below any legibility floor; touch targets 22-36px.
14. **Mini App specifics.** `appearance:none` removes the select chevron (shot 06); no `inputmode="decimal"` on the amount; no `viewport-fit=cover` or safe-area padding for the fixed CTA; no `themeParams`, `themeChanged`, `MainButton` or `BackButton`; the submit button stays disabled and says "Submitting..." if `sendData` fails; first paint ignores a light Telegram scheme until JS runs.
15. **Charts.** "Monthly Spend Trend" is a horizontal bar list, not a time series (a single month fills the full width, shot 03); two colours only; no legend, axis, tooltip or text alternative; red used for both "primary data" and "danger".
16. **Injection risk in the view layer.** `employee_name`, `narration`, `category`, `people_present` and user names are interpolated into `innerHTML` and attributes (`title="${e.narration}"`) without escaping (lines 1152-1173, 1226-1242); Telegram Markdown messages interpolate user text unescaped (a `_` or `*` in a narration breaks formatting; two parse modes, Markdown and HTML, are mixed).
17. **Delivery weight and supply chain.** `lucide@latest` unpinned and unintegrity-checked in a render-blocking script; 75KB logo for a 30px slot; 618KB background JPEG misnamed `.png`; fonts 300 and 400 loaded but unused; no favicon, `theme-color`, manifest or print stylesheet (Print Report prints the live UI).
18. **Two icon systems.** Lucide icons next to emoji and Unicode glyphs in buttons (arrows, cross, eye, sun, moon, print), which render differently per OS.
19. **Info-architecture gaps.** No URL per view (back button and deep links do not work), no expense detail view, no pagination or sort, status filter duplicated between sidebar and toolbar select, "Live" label is cosmetic (polling).
20. **Login form.** The username field is not inside a `<form>` so Enter does nothing; login copy tells the user to send `/login` and, below, offers a second path, which is two competing instructions.

## Module inventory

Maturity note: there are no automated UI tests anywhere in the repo, so maturity 4-5 is not awarded; the surfaces are in production use by roughly 30 users per gemini.md and progress.md ("PRODUCTION READY"), which supports 3, and measured defects lower some to 2.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| `ef-color-tokens-dark-light` | design-tokens-theme | `dashboard/index.html:11-47`; `webapp/index.html:11-23` | 4 | 3 | low | S |
| `theme-toggle-persist` | design-tokens-theme | `dashboard/index.html:167-174,706,1402-1421` | 5 | 3 | low | S |
| `collapsible-sidebar-shell` | app-shell-desktop-mobile | `dashboard/index.html:51-177,396-560,649-708,1446-1478` | 5 | 3 | low | M |
| `role-gated-navigation-ui` | rbac-tenancy | `dashboard/index.html:665-679,1060-1088,1090-1110` | 4 | 2 | medium | S |
| `kpi-stat-card-grid` | ui-component | `dashboard/index.html:179-211,312-318,712-755` | 5 | 3 | low | S |
| `status-badge-chip` | ui-component | `dashboard/index.html:256-267`; `bot/handlers/status_handler.py:11-24` | 5 | 3 | low | S |
| `button-variants-css` | ui-component | `dashboard/index.html:125-137,231-237,297-311,378-389,1386-1400` | 5 | 3 | low | S |
| `form-controls-field` | ui-component | `dashboard/index.html:224-230,322-330`; `webapp/index.html:60-96` | 5 | 3 | low | S |
| `toggle-switch` | ui-component | `dashboard/index.html:331-344,880-887` | 4 | 3 | low | S |
| `responsive-filter-table` | ui-component | `dashboard/index.html:213-254,757-777,1148-1204` | 5 | 3 | medium | M |
| `table-to-card-collapse-mobile` | ui-component | `dashboard/index.html:562-617` | 4 | 3 | low | S |
| `css-bar-list-chart` | analytics-reporting | `dashboard/index.html:288-296,1310-1368` | 4 | 3 | low | S |
| `reports-page-template` | layout-page-template | `dashboard/index.html:274-318,391-394,789-849,1276-1308` | 3 | 3 | medium | M |
| `client-csv-export-print` | analytics-reporting | `dashboard/index.html:297-311,790-793,1370-1384` | 4 | 2 | low | S |
| `settings-form-page` | layout-page-template | `dashboard/index.html:320-344,852-896,1514-1552` | 4 | 3 | medium | M |
| `users-role-admin-table` | admin-console | `dashboard/index.html:898-918,1206-1273` | 4 | 2 | medium | S |
| `glass-login-telegram-approval` | layout-page-template | `dashboard/index.html:347-380,622-646,945-1058`; `dashboard/login_pattern.png` | 3 | 3 | medium | M |
| `image-lightbox-modal` | ui-component | `dashboard/index.html:780-786,1185-1195` | 4 | 2 | low | S |
| `state-message-spinner-pulse` | ui-component | `dashboard/index.html:158-166,269,539-542,641,776` | 5 | 2 | low | S |
| `image-fallback-placeholder-svg` | ui-component | `app.py:450-475` | 3 | 3 | low | S |
| `toast-pill-notification` | ui-component | `webapp/index.html:120-127,204-209` | 5 | 2 | low | S |
| `telegram-miniapp-expense-form` | forms-validation | `webapp/index.html` | 4 | 3 | medium | M |
| `telegram-notification-templates` | messaging-notifications | `tools/notify.py`; `bot/handlers/status_handler.py`; `bot/handlers/start_handler.py`; `bot/handlers/callback_handler.py`; `app.py:346-447` | 4 | 3 | medium | M |
| `telegram-access-request-gate-ux` | auth-identity | `bot/handlers/auth_check.py:22-138,141-291` | 4 | 3 | medium | M |
| `inr-money-date-formatters` | other | `dashboard/index.html:1115-1124`; `tools/notify.py:15-20` | 4 | 2 | low | S |
| `brand-assets-red-network-pattern` | design-tokens-theme | `dashboard/Logo.png`; `dashboard/login_pattern.png` | 2 | 2 | high | S |

## Module notes

Scores below say what to generalise. All are plain-HTML or CSS or Python today; the Foundry port target is the design system (tokens plus components) so these notes describe the contract to build, not code to copy blindly.

- **ef-color-tokens-dark-light.** Keep the variable structure (bg, surface 1-3, border 1-2, text, muted, dim, primary, primary-hover, primary-dim, primary-glow). Rename `--red*` to `--primary*`, rename `--white` to `--text-strong`, add semantic `success/warning/danger/info` (with dim and border variants per theme) and chart series 1-8, add spacing, type, radius, shadow, motion, z-index scales, unify the Mini App onto the same file. Fix contrast: active-nav text, light-theme badge colours, `--red-light` text, on-primary white on `#e74c3c`. Parameterize: brand hue; the red palette is ExpenseFlow-specific.
- **theme-toggle-persist.** Works as is (attribute plus `localStorage`). Add `prefers-color-scheme` default, `color-scheme` property, a tiny inline head script to avoid first-paint flash, `aria-pressed`, and a Telegram `themeChanged` adapter for Mini Apps. Parameterize storage key.
- **collapsible-sidebar-shell.** The best asset: 150px / 52px collapsed / 240px drawer, persisted, fade labels via `max-width`, hover tooltip, sticky topbar. Needs `aria-expanded`, `aria-current`, real tooltip component, wider default (150px truncates names), Esc and focus management for the drawer, and slot-based brand, nav groups, footer action and topbar-right region. Inline `onclick` handlers must become component events.
- **role-gated-navigation-ui.** Pattern: map role to visible nav items and actions. Must stay a UX hint only; server RBAC remains authoritative (as in `app.py`). Replace imperative `style.display` code with a declarative `roles: []` on nav items and actions.
- **kpi-stat-card-grid.** Label (10.9px, uppercase, 0.1em), value (35px, 800, -0.03em), sub, optional 2px accent bar and hover lift; add trend delta, loading skeleton and a semantic accent prop (neutral, success, warning, danger) instead of four greys. Grid collapses 4 to 2 to 1.
- **status-badge-chip.** Four tinted pills (2px radius, uppercase 10.4px). Generalise to a `Badge` with tone prop (neutral, success, warning, danger, info) and theme-aware colours; keep one status-to-tone-label-emoji map shared with Telegram messages so channels agree.
- **button-variants-css.** Primary, outline, row-action, icon, pill and loading-label pattern. Add size scale with 44px touch size on mobile, `:focus-visible`, `:active`, `aria-busy`, and a destructive variant (currently conveyed only by hover colour).
- **form-controls-field.** Field with uppercase 11px label, 10px radius controls, red focus border (dashboard) or glow ring (Mini App); choose the Mini App's 3px glow ring as the standard because it is the only visible focus treatment; fix label association, 16px input font on mobile, error and helper text slots.
- **toggle-switch.** 42x24 pill with 18px knob. Add visible focus, `role="switch"`, disabled state.
- **responsive-filter-table.** Toolbar (search, filter, primary action), hover row, mono ID column, tabular amount, empty state; fix: overflow container at all widths, right-align numerics, sticky header, sortable columns, column definitions instead of a hard-coded template string, HTML escaping, debounced search, row selection and pagination.
- **table-to-card-collapse-mobile.** CSS-only technique via `data-label` and `::before`; keep, but drop inline cell styles (they break it) and expose the breakpoint as a token.
- **css-bar-list-chart.** Dependency-free horizontal bars with count and value; includes `groupBy` aggregators (category, employee top 8, month last 12, status ordered). Needs more series colours, a real time-series option for months, text alternative, and an Intl formatter. Candidate to wrap a chart library for richer charts while keeping this as the zero-JS fallback.
- **reports-page-template.** Action row, filter bar (date range, category), stat row, 2-up and full-width cards. Template only; data is client-side over the 500 rows already fetched, which will not scale (move aggregation to the API).
- **client-csv-export-print.** Blob download with timestamped filename. Bug: only the narration is quoted, so names or attendees containing commas corrupt rows; also no BOM for Excel and no print stylesheet behind the Print button. Add RFC 4180 quoting and a shared export helper.
- **settings-form-page.** Grouped cards, toggles, key/value save with inline status. Generalise into a schema-driven settings form (field type, label, help, validation) and a toast.
- **users-role-admin-table.** Role select plus delete icon. Needs real styles (classes are undefined today), a confirm dialog component, and optimistic update with undo instead of `confirm()` and `alert()`.
- **glass-login-telegram-approval.** Full-screen pattern with blurred glass card, logo, two-path passwordless Telegram login with a spinner polling state. Fix: light-theme text colours (uses `--white`), form semantics (Enter), a11y status role, and remove the competing instructions. The flow is reusable for any Telegram-linked app; the pattern image and copy are brand-specific.
- **image-lightbox-modal.** Scrim plus image plus close pill. Needs `role="dialog"`, Esc, focus trap and return focus, and an image-load error state (the API already returns an SVG fallback with HTTP 200).
- **state-message-spinner-pulse.** Centered muted message for loading, empty and error plus spinner and pulse. Extend into skeletons, empty-state with icon and action, and error-with-retry; add `role="status"` and `prefers-reduced-motion`.
- **image-fallback-placeholder-svg.** 400x300 inline SVG used as the response for a missing receipt. Token-ise colours and add a `<title>`; reusable as a generic "image unavailable" placeholder.
- **toast-pill-notification.** Top-centre pill, success and error, 2.5s auto-hide, 0.3s fade. Needs queue, `aria-live`, action button, timer cleanup, and use on the dashboard to replace `alert()`.
- **telegram-miniapp-expense-form.** Card-sectioned single-column form with fixed bottom CTA and `Telegram.WebApp.sendData`. Generalise to a Mini App form kit: `themeParams`, safe-area inset, `MainButton`, `themeChanged`, field components with inline errors, schema-driven fields (categories from settings). Strong reuse where other Nikhil projects use Telegram.
- **telegram-notification-templates.** Message builders with consistent headline, emoji-labelled fields, next-step sentence, photo-or-text fallback and inline keyboards (Approve and Reject, Mark as Paid, Open Dashboard). Generalise into a template registry keyed by event with typed fields, one parse mode (HTML with escaping), shared status map and locale-aware formatters; keep the "echo confirmation to actor with dashboard link" pattern. Domain wording (expense, narration) must be parameterised.
- **telegram-access-request-gate-ux.** Cross-lens with platform: unregistered user gets "Access Restricted" plus a Request Access button; admin gets an approval card with role buttons (employee, accounts, reject and block); user is notified of the outcome; states pending, declined and granted each have copy. Strong generic pattern for any invite-only bot or app.
- **inr-money-date-formatters.** Replace with one `Intl` based currency and date formatter (locale and currency from config, max fraction digits fixed, shared by web and bot, lakh or western grouping chosen explicitly), plus a short-ID helper.
- **brand-assets-red-network-pattern.** Logo and the red-on-charcoal network pattern; ExpenseFlow-specific. Keep only as an example of a login backdrop; re-encode as properly named, compressed WebP or SVG; never ship as the Foundry default.

## Coverage

Inventory root (`git ls-files | cut -d/ -f1-3` shows 32 files, one per row):

| Path | Treatment |
|---|---|
| `dashboard/index.html` | Fully read (CSS, HTML, JS); rendered at 390, 769, 900, 1024, 1100, 1200, 1280, 1440, 1600 and 1920px; light and dark; measured overflow, contrast and touch targets |
| `dashboard/Logo.png`, `dashboard/login_pattern.png` | Viewed; dimensions and file format checked (pattern is a JPEG named .png) |
| `webapp/index.html` | Fully read; rendered at 390px |
| `tools/notify.py` | Fully read (message templates and keyboards) |
| `bot/handlers/start_handler.py`, `callback_handler.py`, `status_handler.py`, `submit_handler.py`, `webapp_handler.py`, `auth_check.py`, `bot/main.py` | Fully read for copy, conversational UX and keyboards; routing logic not analysed beyond text-state flags |
| `app.py` | Read fully; used for notification copy, fallback SVG, static mount, receipt proxy and auth flow shape; API and RBAC internals belong to the platform lens |
| `tools/sheets_sync.py` | Read lines 1-110: sheet headers and the `HYPERLINK` receipt column; sheet has no styling |
| `gemini.md`, `findings.md`, `progress.md`, `task_plan.md` | Read first and in full; source of the product intent, the "premium dark/light design system" claim and the audit decisions |
| `.env.example`, `.gitignore`, `requirements.txt` | Read only for names; `.env.example` holds real-looking numeric Telegram IDs (see secrets) |
| `tools/db_init.py`, `tools/expense_crud.py`, `tools/user_crud.py`, `tools/delete_webhook.py`, `tools/set_webhook.py`, `tools/test_sheets.py`, `tools/test_webhook.py`, `tools/__init__.py`, `run_bot.py`, `bot/__init__.py`, `bot/handlers/__init__.py` | Skipped for this lens: data access, webhook plumbing and test scripts with no visual or copy content (only the default categories and currency seeds were grepped) |

Not in the repo, so not covered: PRD, DESIGN.md, PRODUCT.md, README, CLAUDE.md, AGENTS.md, WORK_LOG.md, TODO.md, `architecture/`, `docs/`, any Tailwind or theme config, any component library, any test.

Method limits: renders used mocked API data and a copy of the static files in a scratch directory (the repo was not modified); the Mini App was rendered without the Telegram SDK (blocked) so Telegram theme behaviour is from code reading only; Telegram chat visuals are from the source strings, not from a live bot.

Secrets and identifiers: no credentials found. `.env.example` lines 3-4 contain real-looking Telegram numeric IDs (boss user ID and a negative accounts chat ID) and `dashboard/index.html` lines 861-862 reuse a numeric ID as placeholder text; values deliberately not reproduced here. The token, sheet ID and service-account entries in `.env.example` are placeholders.
