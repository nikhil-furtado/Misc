# getfit (Akhara) - EXPERIENCE lens

Repo: `/home/user/getfit` (read-only survey). Product: Akhara, a gym ERP and CRM for India (mandate health, UPI autopay, consent-safe biometric door, revenue leakage ledger, GST invoices, member portal at a signed link). Stack: Next.js 15 App Router, React 19, TypeScript strict, Tailwind v4, hand-rolled UI primitives (no Radix, no shadcn, no cva, no chart library, no next-themes, no next/font).

Evidence base: I read the design docs (`docs/DESIGN.md`, `PRODUCT.md`, `.impeccable/surfaces/*.md`, `gemini.md`, `progress.md`), the whole token file, nearly every file in `src/ui`, the shell, the console layout and dashboard, the sign-in, landing, portal and public gym pages, and the head of about 30 domain composites. I also ran the app in a scratch copy and took six screenshots (under `shots/`), and probed computed styles with Playwright. I did not run the Playwright e2e or vitest suites.

Screenshots (all in `/home/user/Misc/foundry/docs/portfolio/getfit/shots/`):

- `console-dashboard-light-1440.jpg`, `console-dashboard-dark-1440.jpg`, `console-dashboard-phone-390.jpg`
- `console-members-light-1440.jpg`, `signin-light-1440.jpg`, `landing-hero-1440.jpg`

A red "1 Issue" badge in the screenshots is the Next dev overlay (see Inconsistencies item 14), not part of the design.

## Design language

Source of truth: the owner pinned the direction with a screenshot of a competitor dashboard ("something like this or better", 2026-09-24), then wrote `docs/DESIGN.md` "from what shipped". The result is a calm, light-first, border-first ERP look.

Principles (each is enforced by an e2e assertion or a lint-style grep, not only by prose):

- Light-first. White cards on a 1px grey rule at a 12px corner; a white sidebar with a branch card; near-black ink; ONE blue accent; small uppercase section labels; stat cards; bucket rows. Dark theme is a hand-selected slate palette, not an inversion.
- Border-first depth. No glows, glass, gradient text, side-stripes, eyebrows, or em dashes in interface copy. Shadows exist (card, raised, pop) but are barely visible; popovers and drawers use `pop`.
- Exactly one primary action per page.
- Status is a word first and a colour second. A `Badge` pill is spent only on exceptions; the ordinary state is a plain grey word (`StateCell`). In the members table: plain "Active", amber pill "Expiring soon".
- Every figure carries its unit or denominator. `Percent` always prints "n/d" and prints "no data" on a zero denominator. Figure labels are dotted-underlined and open a short definition (`MetricLabel`).
- Navigation shows only what the person may use; nothing is greyed out.
- WCAG 2.2 AA is a build requirement: 44px coarse-pointer targets, 16px inputs on touch, 2px focus ring, single h1, skip link, axe on every route in both themes.
- Landing `/welcome` is the sanctioned exception: dark, photographed passages, a condensed display face (Anek Latin), and a `[data-board]` token scope. The console never uses the display face.

Brand rules (from `PRODUCT.md`):

- Wordmark "Akhara" is Inter bold with no logo mark; the app icon is the first letter on the accent blue (`scripts/make-app-icons.mjs`).
- A member's installed app is named for their own gym, never Akhara.
- No fabricated commercial claims (no testimonials, logos, pricing, benchmarks).
- Requirement ids (`FR-xx`) must never render (asserted in e2e).
- Retired directions, kept in the doc as warnings: marigold accent, the floodlit board, the condensed Anek cut in the console, a serif for figures.

What the screenshots show:

- Dashboard (1440): white sidebar, an "IY" tile branch card, nav rows with count pills, blue "Quick add", "Welcome back, Rohit" with the name in accent blue, five stat cards plus two wide cards, three columns of 56px bucket rows with chevrons, money as "₹6.6L".
- Dark: slate grounds, same layout, blue stays the only chroma.
- Phone (390): top bar with menu, wordmark, search tile, blue plus, theme and avatar; two-up stat cards; 64px bottom tab bar (Dashboard, Members, Enquiries, Finance, More) with count badges.
- Members: section tabs, five stat cards, a chip-filter row with counts, search plus five selects, table with uppercase header.
- Sign-in: a centred 28rem card, "+91" field, a primary "Send code", an "or" rule, a secondary "Use fingerprint or face", and a quieter demo-mode note.
- Landing: dark looping gym video, condensed headline "Nobody cancels. The money just stops.", blue pill CTA, a PAUSE motion toggle and a Night toggle.

## Tokens

All values are from `src/app/globals.css` (955 lines). I verified the light-mode ones in the browser (`--paper`, `--surface`, `--line`, `--ink`, `--accent`, `--radius`, `--radius-lg`, `--shadow-card`, `--dur-2`, `--page-max`, `--sidebar-w`) and the computed body and h1 styles; they match.

### Grounds, lines, ink

| Token | Light | Dark | Use |
|---|---|---|---|
| `--paper` | `#f7f8fa` | `#0b1220` | page ground |
| `--surface` | `#ffffff` | `#111a2e` | cards, sidebar, inputs |
| `--surface-2` | `#f2f4f7` | `#172238` | hover rows, wells |
| `--surface-3` | `#e9ecf1` | `#1e2a43` | pressed, skeleton |
| `--rail` | `#0b1220` | (same) | dark rail scope |
| `--line` | `#e4e7ec` | `#1f2a44` | 1px card and row rules |
| `--line-strong` | `#cfd4dc` | `#2c3a57` | input borders, scrollbar |
| `--ink` | `#0f172a` | `#e6ebf5` | headings, values |
| `--ink-2` | `#344054` | `#c5cddc` | body |
| `--ink-3` | `#475467` | `#a7b1c5` | secondary |
| `--ink-4` | `#5b6475` | `#8e99b0` | meta, lowest text step (4.95:1) |

### Accent

| Token | Light | Dark |
|---|---|---|
| `--accent` | `#2463eb` | `#2f6bea` |
| `--accent-hover` | `#1d4fd7` | `#2560e0` |
| `--accent-ink` (text/links) | `#1f5ad6` | `#6ea1ff` |
| `--accent-soft` | `#eef4ff` | `#172a4f` |
| `--accent-line` | `#c7d7fe` | `#2a4478` |
| `--accent-on` | `#ffffff` | `#ffffff` |
| `--focus` | `#2463eb` | `#6ea1ff` |

### State colours (ink / soft / line)

| State | Light ink | Light soft | Light line | Dark ink | Dark soft | Dark line |
|---|---|---|---|---|---|---|
| ok | `#067647` | `#ecfdf3` | `#abefc6` | `#4ad295` | `#0e2b21` | `#1a4a37` |
| warn | `#b54708` | `#fffaeb` | `#fedf89` | `#fbb04a` | `#2e2210` | `#5a3f14` |
| risk | `#b42318` | `#fef3f2` | `#fecdca` | `#ff8a80` | `#3b1716` | `#6a2622` |
| info | `#5925dc` | `#f4f3ff` | `#d9d6fe` | `#bda8ff` | `#241c47` | `#3f3478` |

Danger button fill: `#d92d20`, hover `#b42318` (light).

### Chart colours (five series maximum)

| Token | Light | Dark |
|---|---|---|
| `--chart-1` | `#2463eb` | `#4f86f0` |
| `--chart-2` | `#eb6834` | `#d95926` |
| `--chart-3` | `#1baf7a` | `#199e70` |
| `--chart-4` | `#eda100` | `#c98500` |
| `--chart-5` | `#e87ba4` | `#d55181` |
| `--chart-grid` | `#eaecf0` | `#1f2a44` |

### Landing scope `[data-board]` overrides

`--line #22304d`, `--line-strong #3a4a6b`, `--ink #eef2f9`, `--accent-ink #7aa9ff`, `--focus #7aa9ff` on a `#0b1220` board (also the `BOARD` meta theme-color).

### Radii, shadows, motion, layout

| Token | Value | Note |
|---|---|---|
| `--radius-sm` | `0.375rem` (6px) | chips, small |
| `--radius` | `0.625rem` (10px) | controls (`rounded`) |
| `--radius-lg` | `0.75rem` (12px) | cards, panels |
| `--radius-pill` | `999px` | pills, avatars |
| `--shadow-card` | `0 1px 2px 0 rgb(16 24 40 / 0.04)` | light |
| `--shadow-raised` | `0 6px 12px -4px rgb(16 24 40 / 0.10), 0 2px 4px -2px rgb(16 24 40 / 0.05)` | light |
| `--shadow-pop` | `0 16px 32px -8px rgb(16 24 40 / 0.16), 0 4px 8px -4px rgb(16 24 40 / 0.06)` | light; dark has heavier black equivalents under the same names |
| `--dur-1/2/3/4` | `120ms / 180ms / 240ms / 480ms` | |
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | |
| `--ease-in` | `cubic-bezier(0.5, 0, 0.75, 0)` | |
| `--page-max` | `100rem` | content cap |
| `--sidebar-w` | `16.5rem` (264px) | |
| `--sidebar-rail-w` | `4.5rem` (72px) | folded sidebar |
| Top bar / bottom tab bar | 64px / 64px (`h-16`) | |
| Nav row / table row / bucket row | 44px / 48px / 56px | |
| Shell breakpoint | `lg` = 1024px (single switch) | |
| Gutters / grid gap / section gap | `px-4 sm:px-6 lg:px-8` / `gap-3 sm:gap-4` / `space-y-8` | |
| Card padding | `p-4 sm:p-5`; Panel `px-5 py-4` | |
| Measures | `.form-measure` 58rem, `.measure` 68ch | |
| Custom variants | `hoverable` = `(hover:hover) and (pointer:fine)`; `rail` = folded sidebar | |

### Type scale (`--text-*`, px / weight / tracking)

| Name | Size | Weight | Tracking | Note |
|---|---|---|---|---|
| score / display | 36 | 700 | -0.022em | big numbers |
| title (h1) | 30 | 600 | -0.02em | line-height 1.2 (36px computed) |
| value | 28 | 700 | | tabular |
| figure | 24 | 700 | | |
| wordmark | 21 | 700 | | |
| subtitle | 18 | 600 | | |
| heading | 16 | 600 | | |
| body | 14 | 400 | | line-height 1.5 |
| meta | 13 | 400 | | line-height 1.45 |
| label | 12 | 600 | +0.06em | UPPERCASE |
| micro | 12 | | | |
| hero | `clamp(2.25rem, 4.6vw, 3.5rem)` | | | landing only |
| mega | `clamp(3rem, 8.4vw, 6.5rem)` | | | landing only |

### Fonts

| Family | Files in `public/fonts/` | Range | Use |
|---|---|---|---|
| Inter variable | `inter-latin.woff2` (48KB), `inter-latin-ext.woff2` (85KB) | 100-900 | all UI; latin-ext carries the rupee sign U+20B9 |
| Anek Devanagari | `anek-devanagari-devanagari.woff2` (258KB) | 100-800 | Hindi and Marathi content |
| Anek Latin | `anek-latin-latin.woff2` (104KB), `-latin-ext` (82KB) | 100-800, stretch 75-125% | landing display only (stretch 87.5%), keyed by `:root:has(.hero-scrim)` |
| Spline Sans Mono | `spline-sans-mono-latin.woff2` (36KB), `-latin-ext` (21KB) | 300-700 | identifiers, member codes |

Stack: `'Inter','Anek Devanagari',ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif` (computed body font confirmed in browser). `font-display: swap`, unicode-range split. Tabular numerals on `table, input, output, time, [data-num]`.

### Base rules

- `:focus-visible` is a 2px `--focus` outline with 2px offset. Selection is accent on white. Scrollbars are thin, `--line-strong`.
- `@media (pointer: coarse)`: inputs 16px, `min-h 2.75rem` (44px).
- `@media (prefers-reduced-motion: reduce)`: global 0.01ms animation and transition clamp, plus a per-keyframe override (an infinite 0.01ms animation flickers, so each named utility is also zeroed explicitly).
- Keyframes: `scrim-in`, `drawer-in` (and `-left`), `dialog-in`, `menu-in`, `sheet-in`, `skeleton-sweep`, `bar-in` (clip-path), `plate-in`, `marquee`, `floodpan`.
- `@media print`: white grounds, black ink, hides `[data-chrome]` and `.no-print`.

## Theming mechanism

- Class strategy: `.dark` on `<html>`; Tailwind `@custom-variant dark (&:where(.dark, .dark *))`.
- Tokens are CSS variables in `:root`, `.dark`, and `[data-board]`; `@theme inline` maps them to utilities so components never reference hex.
- Boot: `THEME_BOOTSTRAP` is an inline script in `src/app/layout.tsx` that runs before first paint. It reads `localStorage['akhara-theme']`, falls back to `prefers-color-scheme`, toggles `.dark`, sets `data-sidebar="collapsed"` from `akhara-sidebar`, and rewrites `<meta name="theme-color">`. `suppressHydrationWarning` on `<html>`.
- `src/lib/chrome.ts` holds the meta colours: `PAPER_LIGHT #ffffff`, `PAPER_DARK #111a2e`, `BOARD #0b1220`. Lesson recorded: the meta must follow the class, not the media query.
- `ThemeToggle` (variants `word` and `icon`) flips the class, writes storage and updates the meta. `ReapplyTheme` re-applies the class on pages that remount the root (404-type pages, portal).
- Landing uses a scoped `[data-board]` attribute so the dark passages do not depend on the user theme.
- Per-tenant brand colour is NOT supported: one accent token set for everyone. The portal differs only in name and icon.
- A root `INSTALL_CAPTURE` script stashes `beforeinstallprompt`; PWA manifests come from `appIdentity.ts` (no service worker).

## Component inventory

Generality: 1 = domain-bound, 5 = drop-in. All paths are under `src/`. All primitives are hand-rolled; `@/ui` barrel is `src/ui/index.ts`.

| Component | Path | Variants / props | States | A11y | Deps | Generality |
|---|---|---|---|---|---|---|
| Button, LinkButton, ButtonGroup, SegmentButton | `ui/Button.tsx` | primary, secondary, ghost, danger, link; sm 32 / md 36 / lg 40px (44 coarse) | loading, disabled, INERT guard | focus ring; coarse targets | cn | 5 |
| Field, Input, SearchField, Textarea, Select, MoneyInput, Switch, Checkbox | `ui/Field.tsx` | label, hint, error, required | invalid, disabled | FieldStatus context sets aria-invalid, required, describedby; 16px on touch | cn | 5 (MoneyInput is INR) |
| Drawer, Dialog, CloseButton, useFocusTrap | `ui/Overlay.tsx` | right/left/bottom; md/lg/xl; Dialog ends in danger fill when destructive | open, closing | focus trap and restore, Escape, aria-modal (no inert) | motion keyframes | 5 |
| Menu (`useMenu`, MenuPanel/Item/RadioItem/Link/Separator/Label) | `ui/Menu.tsx`, `components/shell/useMenu.ts` | | open | roving tabindex, arrows, Home/End, Escape | | 5 |
| Toast provider, Note, Meter | `ui/Feedback.tsx` | tone | auto-dismiss 5s (pause on hover/focus), risk never dismisses | two live regions status and alert | | 5 |
| Badge, StateCell, STATE_TONE, healthTone | `ui/Badge.tsx` | neutral, ok, warn, risk, info, accent | | word, not colour alone | `@/modules` health band, enums | 4 |
| Panel (+Header/Body/Footer), SectionLabel, DescriptionList, StatRow, KeyValue, SectionHeader | `ui/Panel.tsx`, `KeyValue.tsx`, `SectionHeader.tsx` | | | headings via SectionHeader | | 5 |
| TableWrap, THead, TH, TBody, TR, TD, PrimaryCell | `ui/Table.tsx` | sortable, sticky head opt-in | selected, hover | aria-sort; ScrollRegion names scroll area | | 5 |
| ScrollRail, useEdgeRail, EdgeRail, ScrollRegion | `ui/ScrollRail.tsx`, `ScrollRegion.tsx` | edge fades | | focusable named region | literal Tailwind masks | 5 |
| LinkTabs, Tabs, TabPanel | `ui/Tabs.tsx` | count pill | active | aria-current or tab roles; name with count | `lib/a11y` | 5 |
| StatCard | `ui/StatCard.tsx` | label, value, delta, href | link, hover | stretched link, popover above link | Metric | 5 |
| BucketList, BucketRow | `ui/Bucket.tsx` | label, value, chevron | | row is a link | | 5 |
| Figure, Stat, Delta, MetricLabel | `ui/Metric.tsx` | sizes 36/28/24 | popover open | disclosure, Escape | | 5 |
| Money, Count, Percent | `ui/Money.tsx` | compact | zero-denominator | | `lib/money` | 4 |
| EmptyState | `ui/EmptyState.tsx` | no-data vs filtered | | server component | | 5 |
| SkeletonBar, SkeletonCard, PageSkeleton | `ui/Skeleton.tsx` | | sweep | | | 5 |
| Avatar, Icon, Caret | `ui/Avatar.tsx`, `Icon.tsx`, `Caret.tsx` | icon sizes 14/16/20/28 | | aria-hidden icons | Phosphor | 5 |
| Toolbar, FilterBar | `ui/Toolbar.tsx` | chips with counts | | name with count | | 5 |
| DateRangeSelect (+ `dateRange.ts`) | `ui/DateRangeSelect.tsx` | Today, week, month... | | native select | IST bounds | 4 |
| Pagination | `ui/Pagination.tsx` | link-based | | | | 5 |
| PageGreeting | `ui/PageGreeting.tsx` | ordinal date | | | `lib/dates` | 4 |
| motion helpers | `ui/motion.tsx` | Reveal, Stagger, useScrollProgress | reduced motion | `reducedMotion="user"` | motion | 4 |
| BarChart, LineChart, HeatGrid | `ui/charts/*` | up to 5 series | | role=img, sr-only data table, tooltips | tokens | 4 |
| Sidebar, MobileNav, NavTree | `components/shell/Sidebar.tsx` | expanded, rail, sheet | collapsed groups, counts | landmark nav, 44px rows | NAV, ShellContext | 3 |
| TopBar (QuickAdd, DoorTile, FullscreenToggle) | `components/shell/TopBar.tsx` | | | tile buttons 40px | | 3 |
| BranchCard, RoleSwitcher | `components/shell/` | | | | ShellContext | 3 |
| CommandPalette | `components/shell/CommandPalette.tsx` | Ctrl/Cmd+K | loading, empty | dialog, roving results | NAV, /api/search | 3 |
| ThemeToggle | `components/shell/ThemeToggle.tsx` | word, icon | | | chrome.ts | 5 |
| PageHeader, PageBody | `components/shell/PageHeader.tsx` | one h1 + action | | | | 5 |
| DestinationRefused | `components/shell/DestinationRefused.tsx` | | | keeps page title | | 4 |
| LoopVideo, MotionToggle | `app/welcome/` | priority | paused | poster always rendered | | 4 |
| QrCode, QrScanner | `components/door/QrCode.tsx`, `components/kiosk/QrScanner.tsx` | | | | BarcodeDetector | 3 |
| EnrolmentWizard | `components/members/EnrolmentWizard.tsx` | 4 steps | step saved | aria-current=step | actions | 2 |
| RosterTable | `components/members/RosterTable.tsx` | selection, CSV | | | | 3 |
| MembershipCard | `components/members/MembershipCard.tsx` | canvas | | | | 2 |
| Thread, ConversationList | `components/inbox/` | | | | | 3 |
| PtCalendar, ClassBoard | `components/schedule/` | | | | | 2 |
| PosTerminal | `components/inventory/PosTerminal.tsx` | | | | | 2 |
| ChecklistBoard | `components/checklist/ChecklistBoard.tsx` | | | | | 3 |
| InvoiceSheet | `components/finance/InvoiceSheet.tsx` | print-first | | | | 3 |
| EnquiryForm | `components/website/EnquiryForm.tsx` | honeypot | error, success | | | 4 |
| KioskScreen, PosterCheckin | `components/kiosk/` | | | big targets | | 2 |

Counts for scale: 180 `'use client'` files, 25 component files that use `Dialog`, 47 `aria-live` uses, 123 `useTransition` uses, 0 `useOptimistic`, no `next/image` (plain `<img>` with eslint-disable for user photos).

## Layouts and page templates

- Root layout (`src/app/layout.tsx`): html lang en, theme boot script, install capture, skip link to `#main`, `MotionProvider`, `ToastProvider`. `main` has `tabIndex={-1}`.
- Console layout (`src/app/(console)/layout.tsx`): `Sidebar` (desktop, 264px or 72px rail) + `TopBar` (64px) + `PageBody`; below `lg` the sidebar becomes a sheet and a 64px bottom tab bar appears with a "More" sheet. Content max width `--page-max` 100rem with `px-4 sm:px-6 lg:px-8`.
- Page template: `PageHeader` (h1 title 30px, optional description, at most one primary action) then `PageBody` with `space-y-8` sections each opened by `SectionHeader` or `SectionLabel`.
- Dashboard: `PageGreeting` ("Welcome back, <name>", ordinal date), stat-card grid (2-up phone, 5 plus 2 wide on desktop), three columns of `BucketList`, `TodayList`.
- List page (members): section tabs (`LinkTabs`), stat cards, `FilterBar` chips with counts, search plus selects, `RosterTable`, link `Pagination`. State is in the URL.
- Detail page: `MemberProfileHeader` plus tab bar (links) plus `Panel`s; drawers open via `?new=1` or `?record=1`.
- Report page: `ReportTabs`, `ReportRangePicker`, `MetricGrid`, charts with data tables.
- Auth page: centred 28rem card (`signin`), wordmark above.
- Boundary pages: `error.tsx`, `loading.tsx` (PageSkeleton), `not-found.tsx` (ReapplyTheme).
- Member portal `/m/<token>`: mobile-first `PortalFrame` with its own bottom nav, member card, streak calendar; manifest named for the gym.
- Public gym page `/g/[slug]`: server-rendered, JSON-LD `ExerciseGym`, OG and Twitter metadata, plan cards, hours with open-now, photos, map and WhatsApp CTA, `EnquiryForm`.
- Landing `/welcome`: hero with looping video, scoreboard of live figures, mandate-health meter, consent switch, offline-door decision card, full-bleed leakage band, pinned walkthrough of screenshots, close and footer. No pricing, FAQ or testimonials (brand rule).
- Kiosk `/kiosk`: full-screen keypad; printable poster page sized with container-query units.
- Print: invoices and poster print as documents; chrome hidden.

## UX patterns

- URL as state: `?branch=`, `?range=`, `?q=`, `?page=`; `?new=1` and `?record=1` open drawers; tabs are links. Every state is shareable and server-rendered.
- Server Components read; Server Actions write through `action()` returning `ActionResult<T>` (`ok:true,data,message?` or `ok:false,error,code`). Client uses `useTransition` + toast; optimistic hide with rollback in `TodayList`.
- Destructive action: a Dialog whose confirm uses the `danger` fill; reject requires a typed reason.
- Toasts: two live regions; risk toasts persist, others 5s with pause on hover and focus.
- Focus management: trap and restore in Drawer, Dialog, CommandPalette; roving tabindex in menus.
- Keyboard: `Ctrl/Cmd+K` is the only global shortcut.
- Forms: submit is disabled until hydration, so an early click cannot post natively; sign-in never reveals whether a number is registered; honeypot plus rate limit on public forms; 16px inputs on touch.
- Self-explaining figures: dotted-underlined label opens a definition popover.
- Refusal cards keep the page title (`DestinationRefused`); nav is filtered, not greyed.
- Responsive: one switch at `lg`; phone gets bottom tabs and bottom sheets; coarse pointers get 44px targets; `hoverable:` variant stops hover styles sticking on touch.
- Motion: subtle entrance only; everything respects reduced motion; landing video has a visible Pause control.
- Print-first documents (invoice, poster, ID card).
- Tables: sticky head is opt-in; horizontal scroll regions are focusable and named; selection with batch bar; CSV export with UTF-8 BOM so Excel reads rupee and Devanagari.
- Chips and tabs expose "Label, N" as the accessible name.

## Content and copy

- Tone: plain, specific, unhurried. Controls name their action ("Send code", "Quick add", "Use fingerprint or face"). Errors name the problem and the recovery ("Nothing was changed. Try again...").
- No figure without its unit or denominator; zero denominator prints "no data".
- Empty states say which kind of empty it is and give the action ("Add the first one" versus "Clear the filters").
- No em dashes, eyebrows or hype in rendered copy (I grep-checked rendered strings; em dashes appear only in code comments).
- Domain vocabulary: mandate, headroom, grace, lapsed, won back, leakage, handoff, exception, holdout, branch, plan, preset, passkey, opening checklist, cash close.
- Formats: money from bigint paise with Indian grouping (`₹12,34,567.89`), compact "₹6.6L" and "Cr", real minus sign U+2212 (`formatINR`); dates in IST (`Asia/Kolkata`, en-IN), greeting "Tue, 15th Dec" with ordinal; counts via `toLocaleString('en-IN')`; mobile `+91` with a 10-digit hint.
- Landing headline example: "Nobody cancels. The money just stops." Sentences are short, declarative, and name a money consequence.
- Member portal is named for the member's gym; the product name stays off it.

## Localisation

- No i18n framework. All UI strings are hard-coded English in components. `html lang="en"`.
- `src/lib/languages.ts` is a map of ten languages (en, hi, mr, ta, te, kn, bn, gu, ml, pa) with endonyms; members carry `language_pref`; consent notices are versioned per language and message templates carry a language.
- Hindi and Marathi content is set with Anek Devanagari and marked with `lang="hi"` on inline spans (kiosk poster, consent switch, poster check-in). Other scripts (Tamil, Telugu, Kannada, Bengali, Gujarati, Malayalam, Punjabi) have no webfont and fall back to system fonts.
- Number, currency and date formatting are India-specific (en-IN, INR, IST) and hard-wired, not parameterised.
- No RTL handling (not needed for the target languages).

## Inconsistencies

1. Two chart implementations: `src/ui/charts/*` uses the chart-1..5 tokens, while `src/components/reports/TrendChart.tsx` has its own measured-width SVG with monochrome ink series.
2. Stale comments from retired directions: `Money.tsx` and `Metric.tsx` mention a serif; `welcome/page.tsx` and `welcome.css` mention marigold; `cn.ts` says badge text is 11px while Badge and DESIGN say 12px; `nav.ts` says some routes "land with the feature work that follows"; the Toast comment mentions a fixed MobileNav of about 41px (actual 64px).
3. `Overlay.tsx` claims the page behind is "marked inert", but the code only sets `aria-modal`; no `inert` is applied.
4. Off-scale radii: `components/members/[id]/plans/page.tsx` uses `rounded-md`; `AttendanceStrip` uses `rounded-[2px]`.
5. `finance/CashCloseDrawer.tsx` hand-rolls uppercase headings with `text-meta font-semibold uppercase tracking-wide` instead of `.label` or `SectionHeader`. DESIGN.md itself admits Cash close and the Opening checklist are missing from the route lists in `design-system.spec.ts` and `accessibility.spec.ts`.
6. Duplication: `QuickAdd` in TopBar re-inlines Button primary classes; the 40px `TILE` constant is duplicated in `ThemeToggle`; `PrintButton` exists in finance, inventory, portal and staff; an `Empty` component is re-declared in door, finance, portal, staff, training and inventory; skeletons are re-declared per section; `Toggles.tsx` `CheckRow` re-implements Switch and Checkbox for 44px rows; `Tabs` and `LinkTabs` duplicate the count-pill markup.
7. Dialog and Drawer each set `document.body.style.overflow = 'hidden'` instead of sharing a scroll-lock.
8. No i18n framework: strings are hard-coded English; only `languages.ts` and per-language consent notices exist.
9. The icon comment says Phosphor "regular" weight only, but `weight` is a free prop.
10. `MetricLabel` popover (non-modal disclosure) closes only on Escape and click-outside, not on focus leave.
11. A `@deprecated SidebarCounts` alias is still exported.
12. Hex literals outside tokens: `appIdentity.ts` (`APP_BACKGROUND #f7f8fa`) and the canvas `MembershipCard` (`#ffffff`, `#000000`). Everything else uses tokens.
13. No `next/font`, no preload hints for fonts, and the 258KB Devanagari file loads on demand by unicode-range; first paint relies on swap.
14. Dev-mode only: a React warning "Each child in a list should have a unique key prop. Check the render method of `TopBar`. It was passed a child from ConsoleLayout" appears on every console page (the "1 Issue" badge in the screenshots). I did not isolate the root cause. Also `src/instrumentation.ts` fails to compile under `next dev` in this environment (`node:crypto` UnhandledSchemeError via `server/kiosk.ts` into the broadcasts scheduler); I stubbed it in a scratch copy only, so this is an environment finding, not a repo change.
15. Per-tenant branding is not tokenised: the portal differs only by name and icon, so a white-label deployment would need a theming layer that does not exist.

## Module inventory

Scores: reuse = how directly another app can lift it (5 = drop-in); maturity = tests, docs and production use; coupling = ties to this repo's domain or other modules; effort = work to extract and generalise (S under a day, M a few days, L a week or more). Paths are relative to the repo root. Full interface, parameterisation and evidence are in `experience.json`.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| akhara-design-tokens | design-tokens-theme | `src/app/globals.css` | 5 | 5 | low | M |
| theme-boot-and-toggle | design-tokens-theme | `src/app/layout.tsx`<br>`src/components/shell/ThemeToggle.tsx`<br>`src/lib/chrome.ts`<br>`src/components/portal/ReapplyTheme.tsx` | 5 | 5 | low | S |
| cn-class-merge | design-tokens-theme | `src/lib/cn.ts` | 5 | 4 | low | S |
| motion-system | design-tokens-theme | `src/ui/motion.tsx`<br>`src/app/globals.css` | 4 | 4 | low | S |
| font-pipeline-latin-devanagari | design-tokens-theme | `public/fonts`<br>`src/app/globals.css`<br>`public/welcome/CREDITS.md` | 4 | 4 | low | S |
| print-stylesheet | design-tokens-theme | `src/app/globals.css` | 4 | 4 | low | S |
| a11y-naming-and-focus-helpers | ui-component | `src/lib/a11y.ts`<br>`src/ui/ScrollRegion.tsx` | 5 | 4 | low | S |
| button-family | ui-component | `src/ui/Button.tsx` | 5 | 5 | low | S |
| form-controls | forms-validation | `src/ui/Field.tsx` | 5 | 5 | low | M |
| overlay-drawer-dialog | ui-component | `src/ui/Overlay.tsx` | 5 | 4 | low | M |
| menu-system | ui-component | `src/ui/Menu.tsx`<br>`src/components/shell/useMenu.ts` | 5 | 4 | low | S |
| toast-note-meter | ui-component | `src/ui/Feedback.tsx` | 5 | 4 | low | S |
| badge-state-cell | ui-component | `src/ui/Badge.tsx` | 4 | 5 | medium | S |
| panel-description-list | ui-component | `src/ui/Panel.tsx`<br>`src/ui/KeyValue.tsx`<br>`src/ui/SectionHeader.tsx` | 5 | 5 | low | S |
| data-table-kit | ui-component | `src/ui/Table.tsx`<br>`src/ui/ScrollRail.tsx`<br>`src/ui/ScrollRegion.tsx` | 5 | 4 | low | M |
| tabs-link-and-state | ui-component | `src/ui/Tabs.tsx`<br>`src/components/shell/AccessTabs.tsx`<br>`src/components/settings/SettingsTabs.tsx`<br>`src/components/reports/ReportTabs.tsx` | 5 | 4 | low | S |
| stat-card-bucket-row | ui-component | `src/ui/StatCard.tsx`<br>`src/ui/Bucket.tsx`<br>`src/components/dashboard/BandBar.tsx`<br>`src/components/dashboard/BucketFigure.tsx` | 5 | 5 | low | S |
| figure-metric-explainer | ui-component | `src/ui/Metric.tsx` | 5 | 4 | low | S |
| india-money-date-formatters | ui-component | `src/ui/Money.tsx`<br>`src/lib/money.ts`<br>`src/lib/dates.ts`<br>`src/ui/PageGreeting.tsx` | 4 | 4 | medium | M |
| empty-skeleton-states | ui-component | `src/ui/EmptyState.tsx`<br>`src/ui/Skeleton.tsx` | 5 | 4 | low | S |
| avatar-icon-caret | ui-component | `src/ui/Avatar.tsx`<br>`src/ui/Icon.tsx`<br>`src/ui/Caret.tsx` | 5 | 4 | low | S |
| url-driven-filter-bar | search-filtering | `src/ui/Toolbar.tsx`<br>`src/ui/DateRangeSelect.tsx`<br>`src/ui/dateRange.ts`<br>`src/ui/Pagination.tsx` | 4 | 4 | low | M |
| command-palette | search-filtering | `src/components/shell/CommandPalette.tsx`<br>`src/components/shell/paletteWords.ts`<br>`src/app/api/search/route.ts` | 4 | 4 | medium | M |
| qr-code-and-scanner | ui-component | `src/components/door/QrCode.tsx`<br>`src/components/kiosk/QrScanner.tsx` | 4 | 3 | low | S |
| loop-video-and-motion-toggle | ui-component | `src/app/welcome/LoopVideo.tsx`<br>`src/app/welcome/MotionToggle.tsx`<br>`src/app/welcome/Slot.tsx` | 4 | 4 | low | S |
| membership-card-canvas | ui-component | `src/components/members/MembershipCard.tsx` | 2 | 3 | high | M |
| action-result-ux-pattern | forms-validation | `src/server/action.ts`<br>`src/ui/Feedback.tsx`<br>`src/components/dashboard/TodayList.tsx` | 4 | 4 | medium | M |
| stepper-wizard | forms-validation | `src/components/members/EnrolmentWizard.tsx` | 3 | 3 | high | M |
| enquiry-form-honeypot | forms-validation | `src/components/website/EnquiryForm.tsx` | 4 | 4 | medium | S |
| svg-chart-kit | analytics-reporting | `src/ui/charts/shared.tsx`<br>`src/ui/charts/BarChart.tsx`<br>`src/ui/charts/LineChart.tsx`<br>`src/ui/charts/HeatGrid.tsx`<br>`src/ui/charts/index.ts` | 4 | 4 | low | M |
| report-metric-grid-trend | analytics-reporting | `src/components/reports/MetricGrid.tsx`<br>`src/components/reports/MetricRow.tsx`<br>`src/components/reports/TrendChart.tsx`<br>`src/components/reports/ReportRangePicker.tsx`<br>`src/components/reports/ReportParts.tsx` | 3 | 3 | medium | M |
| console-shell | app-shell-desktop-mobile | `src/components/shell/Sidebar.tsx`<br>`src/components/shell/TopBar.tsx`<br>`src/components/shell/BranchCard.tsx`<br>`src/components/shell/ShellContext.tsx`<br>`src/components/shell/sidebarKey.ts`<br>`src/app/(console)/layout.tsx` | 4 | 5 | medium | L |
| nav-tree-and-role-access | app-shell-desktop-mobile | `src/components/shell/nav.ts`<br>`src/components/shell/navAccess.ts`<br>`src/components/shell/DestinationRefused.tsx`<br>`src/components/shell/RoleSwitcher.tsx`<br>`src/middleware.ts` | 4 | 4 | medium | M |
| pwa-manifest-and-install | app-shell-desktop-mobile | `src/components/shell/appIdentity.ts`<br>`src/app/manifest.ts`<br>`src/app/m/[token]/manifest.webmanifest/route.ts`<br>`src/app/layout.tsx` | 4 | 4 | low | S |
| member-portal-frame | app-shell-desktop-mobile | `src/components/portal/PortalFrame.tsx`<br>`src/components/portal/MemberCard.tsx`<br>`src/components/portal/StreakCalendar.tsx`<br>`src/app/m/[token]/layout.tsx`<br>`src/app/m/[token]/(home)/page.tsx` | 3 | 4 | high | L |
| page-header-body-greeting | layout-page-template | `src/components/shell/PageHeader.tsx`<br>`src/ui/PageGreeting.tsx`<br>`src/ui/SectionHeader.tsx` | 5 | 5 | low | S |
| auth-card-signin-page | layout-page-template | `src/app/signin/page.tsx`<br>`src/app/signin/SignInForm.tsx`<br>`src/app/signin/error.tsx`<br>`src/app/signin/loading.tsx` | 4 | 4 | medium | M |
| error-loading-notfound-templates | layout-page-template | `src/app/(console)/error.tsx`<br>`src/app/(console)/loading.tsx`<br>`src/app/(console)/not-found.tsx` | 5 | 4 | low | S |
| dashboard-page-template | layout-page-template | `src/app/(console)/page.tsx`<br>`src/components/dashboard/TodayList.tsx`<br>`src/components/dashboard/OpeningChecklistCard.tsx`<br>`src/components/dashboard/touch.ts` | 3 | 4 | high | M |
| list-page-template | layout-page-template | `src/app/(console)/members`<br>`src/components/members/RosterTable.tsx`<br>`src/components/members/MemberProfileHeader.tsx` | 3 | 4 | high | M |
| landing-page-scrollytelling | content-seo-marketing | `src/app/welcome/page.tsx`<br>`src/app/welcome/welcome.css`<br>`src/app/welcome/Scoreboard.tsx`<br>`src/app/welcome/HealthMeter.tsx`<br>`src/app/welcome/ConsentSwitch.tsx`<br>`src/app/welcome/DoorDecision.tsx`<br>`src/app/welcome/Walkthrough.tsx` | 3 | 4 | medium | L |
| public-gym-page-seo | content-seo-marketing | `src/app/g/[slug]/page.tsx`<br>`src/app/g/[slug]/layout.tsx` | 3 | 4 | medium | M |
| invoice-sheet-print | documents-pdf-export | `src/components/finance/InvoiceSheet.tsx`<br>`src/components/portal/PrintButton.tsx` | 3 | 4 | medium | M |
| pos-terminal | domain-vertical | `src/components/inventory/PosTerminal.tsx` | 2 | 3 | high | L |
| calendar-and-class-board | domain-vertical | `src/components/schedule/PtCalendar.tsx`<br>`src/components/schedule/ClassBoard.tsx` | 2 | 3 | high | L |
| checklist-board | domain-vertical | `src/components/checklist/ChecklistBoard.tsx`<br>`src/components/dashboard/OpeningChecklistCard.tsx` | 3 | 3 | medium | M |
| inbox-thread-list | domain-vertical | `src/components/inbox/ConversationList.tsx`<br>`src/components/inbox/Thread.tsx` | 3 | 3 | high | M |
| kiosk-keypad-screen | domain-vertical | `src/components/kiosk/KioskScreen.tsx`<br>`src/components/kiosk/PosterCheckin.tsx`<br>`src/app/kiosk`<br>`src/app/(console)/door/kiosk/poster/page.tsx` | 2 | 3 | high | M |
| domain-composites-money-retention | domain-vertical | `src/components/money/HeadroomSimulator.tsx`<br>`src/components/money/MandateRegister.tsx`<br>`src/components/retention/RiskTable.tsx`<br>`src/components/finance/CashCloseDrawer.tsx`<br>`src/components/finance/DiscountDecision.tsx`<br>`src/components/settings/Toggles.tsx` | 1 | 3 | high | L |
| design-doc-and-brand-rules | dev-process-agents | `docs/DESIGN.md`<br>`PRODUCT.md`<br>`.impeccable/surfaces/console.md`<br>`.impeccable/surfaces/landing.md`<br>`gemini.md` | 5 | 5 | low | S |
| design-e2e-assertion-suite | testing-qa | `e2e/design-system.spec.ts`<br>`e2e/accessibility.spec.ts`<br>`playwright.config.ts` | 5 | 5 | medium | M |
| impeccable-skill-pack | dev-process-agents | `.claude/skills/impeccable`<br>`.claude/agents`<br>`.claude/skills`<br>`skills-lock.json` | 3 | 3 | low | S |

## Module notes

Extraction order (each tier depends only on the tiers above it):

1. Tokens and theme: `akhara-design-tokens`, `font-pipeline-latin-devanagari`, `theme-boot-and-toggle`, `cn-class-merge`, `motion-system`, `print-stylesheet`. These are low-coupling and already generic; the only app-specific parts are the `akhara-*` storage keys, the blue accent family and the landing-only `[data-board]` and `text-hero/mega`.
2. Primitives: `button-family`, `form-controls`, `overlay-drawer-dialog`, `menu-system`, `toast-note-meter`, `panel-description-list`, `data-table-kit`, `tabs-link-and-state`, `empty-skeleton-states`, `avatar-icon-caret`, `a11y-naming-and-focus-helpers`. Import graph is `cn`, tokens, `lib/a11y`, motion; there is no cross-dependency on `src/modules`.
3. Domain-aware primitives needing one adapter: `badge-state-cell` (imports `@/modules` health band and `@/lib/enums`), `india-money-date-formatters` (INR, paise bigint, IST), `figure-metric-explainer`, `stat-card-bucket-row`, `url-driven-filter-bar` (IST date bounds).
4. Charts: `svg-chart-kit` first; fold `report-metric-grid-trend`'s `TrendChart` into it so one implementation remains.
5. Shell: `console-shell`, `nav-tree-and-role-access`, `command-palette`, `pwa-manifest-and-install`, `page-header-body-greeting`. These rely on `ShellContext` (branch, role, counts) and the single `NAV` tree. Expect to define a small `ShellContext` contract and a `NavItem` type in the framework and let each app supply data.
6. Templates and public surfaces: `auth-card-signin-page`, `error-loading-notfound-templates`, `dashboard-page-template`, `list-page-template`, `landing-page-scrollytelling`, `public-gym-page-seo`, `member-portal-frame`.
7. Process assets: `design-doc-and-brand-rules` and `design-e2e-assertion-suite` should be copied with the tokens, because the doc and the tests are what keep the system honest.
8. Reference only: the `domain-vertical` modules (POS, calendars, checklist, inbox, kiosk, money and retention composites). Mine them for patterns; do not lift them.

Notes by module (things to know before reuse):

- `akhara-design-tokens`: the tokens are authored once as CSS variables and mapped in `@theme inline`; components never contain hex (the two exceptions are listed in Inconsistencies). To rebrand, change only the `--accent*` family, the state ink/soft/line triples if desired, and the chart colours. Keep the rule that ink steps (not opacity) carry hierarchy, because opacity-based greys fail contrast; the doc records the ratio for every pair and the lowest text pair is 4.95:1.
- `theme-boot-and-toggle`: the boot script must stay inline and synchronous in `<head>`. The meta theme-color has to follow the class, not the media query, or a user who picks light on a dark OS gets a dark status bar.
- `cn-class-merge`: without the custom `extendTailwindMerge` config, `cn('text-body', 'text-ink')` can drop one of them, because tailwind-merge cannot tell a custom size from a colour. `rounded` is keyed on `--radius`, not `--radius-DEFAULT`.
- `motion-system`: keep the CSS keyframe overrides per animation; the global 0.01ms clamp alone makes infinite animations flicker.
- `button-family`: `loading` renders an inert, labelled state; destructive confirmation uses `danger` only inside a Dialog.
- `form-controls`: wrap in `Field` so aria wiring is automatic. Submit buttons in forms posting to server actions should be disabled until hydration (the sign-in form does this).
- `overlay-drawer-dialog`: keep `onClose` in a ref inside the trap hook so a re-render does not reset focus. Add real `inert` on siblings and a shared scroll lock when extracting (see Inconsistencies 3 and 7).
- `data-table-kit`: sticky header only when the wrapper has a `max-height`; scroll regions must be named and focusable; edge-fade masks use literal Tailwind class names so the JIT sees them.
- `stat-card-bucket-row`: the stat card is one stretched link with `pointer-events` layering so the metric-label popover inside still receives clicks.
- `tabs-link-and-state`: tabs are links (URL is state); counts are part of the accessible name through `nameWithCount`.
- `empty-skeleton-states`: `EmptyState` is deliberately not a client component; do not add hooks to it.
- `india-money-date-formatters`: money is stored as bigint paise and never as float; formatters assume `en-IN` grouping and IST. For other markets make currency, exponent, grouping and time zone inputs.
- `svg-chart-kit`: no dependency; five series maximum by token; always emit the sr-only data table, which also makes the chart testable.
- `console-shell`: one breakpoint (`lg`) drives sidebar versus bottom bar; sidebar state (`akhara-sidebar`) and group state (`akhara-nav-groups-v2`) persist in localStorage and the boot script applies `data-sidebar` before paint to avoid layout shift. Fix the TopBar missing-key warning when extracting.
- `nav-tree-and-role-access`: one `NAV` data structure feeds four consumers (sidebar, sheet, bottom bar, palette). Filtering by permission is done once in `navAccess`.
- `pwa-manifest-and-install`: no service worker by design; the app is installable but not offline-capable (the offline behaviour in this product is at the door device, not the UI).
- `landing-page-scrollytelling`: dark scope is `[data-board]`; the video always has a poster and a Pause control; media provenance and licences are in `public/welcome/CREDITS.md`.
- `public-gym-page-seo`: `ExerciseGym` JSON-LD plus OG/Twitter metadata and a rate-limited enquiry form; the pattern generalises to any local-business vertical.
- `design-e2e-assertion-suite`: it asserts computed styles and roles instead of images, which is why it stays stable across themes. Needs a seeded login fixture and a route list; add every new route to both lists (two routes are currently missing).
- `design-doc-and-brand-rules`: `docs/DESIGN.md` plus `PRODUCT.md` are the model for a Foundry design-system spec (principles, tokens with contrast ratios, components, rules, lessons, retired directions).
- `impeccable-skill-pack`: vendored third-party; take the idea (agent skills that critique UI) but check licences before copying.

Lessons that cost this repo time (useful as generic framework rules):

- Tell tailwind-merge about custom `text-*` size and colour groups and the `rounded` key.
- Tailwind needs literal class names, so edge-fade masks and tone maps must be spelled out.
- Reduced motion needs a per-animation override, not only a global clamp.
- Opacity-based hierarchy fails contrast; use ink steps.
- Chips and tabs need written accessible names that include the count.
- A submit button must be disabled until hydration or an early tap posts natively.
- Keep `onClose` in a ref in focus traps.
- Theme-color meta follows the class, not the media query.
- `EmptyState` and other presentational blocks should stay server components.
- Asserting computed styles in e2e keeps a design system honest more than screenshots do.
- Duplicate helpers (PrintButton, Empty, skeletons) accumulate when primitives are not discoverable; export small shared pieces from the barrel early.

## Coverage

Experience-layer paths read in full or in part (all under `/home/user/getfit`):

- `src/app/globals.css` (all 955 lines), `src/app/layout.tsx`, `src/ui/*` (nearly every file) and `src/ui/charts/*`, `src/lib/{chrome,a11y,languages,cn,money,dates}.ts`.
- `src/components/shell/*` (Sidebar, TopBar, BranchCard, CommandPalette, PageHeader, nav, navAccess, ShellContext, ThemeToggle, RoleSwitcher, DestinationRefused, paletteWords, appIdentity, sidebarKey, AccessTabs, useMenu).
- `src/app/(console)/{layout,page,error,loading,not-found}.tsx`, `src/app/signin/*`, `src/app/welcome/*` (page, css, headers of the widgets), `src/app/m/[token]/{layout,(home)/page}.tsx`, `src/app/g/[slug]/{page,layout}.tsx`, `src/app/manifest.ts`, `src/middleware.ts`, `src/instrumentation.ts`, `next.config.ts`, `playwright.config.ts`.
- Composites sampled by their head only (structure and imports, not every branch): `components/members/{EnrolmentWizard,RosterTable,MemberProfileHeader,EntryCredentialsPanel,MembershipCard}`, `inbox/{Thread,ConversationList}`, `schedule/{PtCalendar,ClassBoard}`, `finance/{DiscountDecision,CashCloseDrawer,InvoiceSheet}`, `checklist/ChecklistBoard`, `dashboard/{BandBar,OpeningChecklistCard,TodayList,touch.ts}`, `kiosk/{KioskScreen,QrScanner}`, `door/QrCode`, `inventory/PosTerminal`, `money/{HeadroomSimulator,MandateRegister}`, `reports/{MetricGrid,TrendChart,ReportRangePicker}`, `retention/RiskTable`, `settings/{Toggles,SettingsTabs}`, `portal/{PortalFrame,MemberCard,StreakCalendar,ReapplyTheme}`, `website/EnquiryForm`.
- Docs: `docs/DESIGN.md`, `PRODUCT.md`, `gemini.md`, `progress.md`, `.impeccable/surfaces/console.md`, README head, `public/welcome/CREDITS.md` head. Test suites: `e2e/design-system.spec.ts` describe list only.
- Runtime evidence: ran the app from a scratch copy in `next dev`, took 6 screenshots, probed computed styles and the browser console. The scratch copy had `src/instrumentation.ts` stubbed (dev compile of the scheduler fails on `node:crypto`); the repo itself was not modified. The dev server I started has been stopped.
- Not run: the Playwright e2e suite, vitest, `next build`.

`git ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60`, mapped to this report (1314 tracked files):

| Directory (files) | Disposition |
|---|---|
| `.claude` (182: `skills/impeccable` 163, 14 other design-taste skills with 15 files, 4 `agents/impeccable-*.md`) | In inventory as `impeccable-skill-pack`; names and counts only, contents not read in depth (third-party) |
| `src/app/(console)` (127) | Shell, dashboard, error/loading, list/detail templates read; page files per domain sampled, rest skipped (domain screens) |
| `src/app/actions` (63) | Skipped: server actions, covered by the platform lens; only the `ActionResult` contract is used here |
| `src/modules/*` (membership 54, billing 37, access 37, finance 30, broadcasts 26, reporting 20, training 18, enquiries 18, scheduling 16, retention 15, mandate 15, inventory 13, consent 13, tenancy 12, portability 12, payroll 11, payments 11, conversations 11, leakage 10, dashboard 9, summary 4, referrals 4, commission 3, checklist 3, ai 2) | Skipped: domain logic, covered by other lenses; only UI-facing types touched by `Badge` (`healthBand`) and `lib/enums` were noted |
| `src/server/auth` (29), `src/server/views` (24), `src/server/db` (5) | Skipped: backend; `server/action.ts` noted |
| `src/components/members` (24), `portal` (22), `finance` (20), `training` (18), `inbox` (18), `settings` (16), `staff` (15), `reports` (15), `door` (11), `schedule` (10), `enquiries` (10), `inventory` (9), `money` (7), `dashboard` (7), `retention` (5), `kiosk` (3), `website` (2), `today` (2), `commission` (2), `checklist` (2) | Sampled; the generic parts are in the inventory, the rest are domain composites listed under `domain-vertical` or skipped (training, staff, enquiries, today, commission composites not read) |
| `src/components/shell` (22) | In inventory (`console-shell`, `nav-tree-and-role-access`, `command-palette`, `theme-boot-and-toggle`, `page-header-body-greeting`) |
| `src/ui/charts` (5), `src/ui` (37 files) | In inventory (`svg-chart-kit` and the primitive modules) |
| `src/app/m` (20), `src/app/g` (15), `src/app/welcome` (10), `src/app/signin` (4), `src/app/kiosk` (6), `src/app/api` (3) | In inventory (`member-portal-frame`, `public-gym-page-seo`, `landing-page-scrollytelling`, `auth-card-signin-page`, `kiosk-keypad-screen`, `command-palette`) |
| `src/lib` (26) | Experience helpers read (chrome, a11y, languages, cn, money, dates); the rest skipped |
| `e2e` (21 specs) | `design-system.spec.ts` and `accessibility.spec.ts` in inventory; others skipped (flows, platform lens) |
| `public` (34: fonts 7, icons 4, welcome 23) | Fonts and credits in inventory; icons and welcome media (images, video) skipped as binaries |
| `drizzle` (4), `edge` (2), `scripts` (11), `test` (1), config files, `package-lock.json` | Skipped: database, edge agent, tooling (platform lens); `scripts/make-app-icons.mjs` noted only by name |
| `docs` (6) | `DESIGN.md` in inventory; `ARCHITECTURE.md`, `COMPETITIVE_COVERAGE.md` (holds the IA table), `TRACEABILITY.md`, `EXPORT_SCHEMA.md`, `requirements.json` skimmed or skipped |

Secrets: none committed. `.env.example` has no assigned values (comments and empty keys only). One short literal with a Razorpay test-key prefix sits in `src/modules/payments/razorpay.test.ts` (a test fixture, not a live credential); recorded in `secrets_found` by path and kind only. No tracked `.env`, key or certificate files.
