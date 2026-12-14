# content-machine: EXPERIENCE lens (visual and interaction layer)

Repo: `/home/user/content-machine` (read-only survey). Dashboard package `content-machine-dashboard` v4.0.0: React 19.2, Vite 8, react-router-dom 7.18, TanStack Query 5, plain JSX (no TypeScript), no Tailwind, no CSS-in-JS, no CSS modules. Backend is FastAPI/SQLite under `tools/` (out of scope except where it renders designs or public pages).

Evidence method: read the token, style, primitive, shell and many page files; built the dashboard in a scratch copy (`npm ci`, `vite build`, both succeeded) and rendered it against a mocked `/api` with fictional brands, saving six screenshots under `shots/` (links below). No file in the repo was modified.

Screenshots: `shots/home-light.png`, `shots/home-dark.png`, `shots/palette-light.png`, `shots/settings-shortcuts.png` (saved, not visually reviewed), `shots/mobile-home-drawer.png`, `shots/first-run-hero.png`.

## Design language

**What it is.** A calm, Apple-flavoured operations console. Neutral near-white and near-black surfaces in tiers (the tokens file names "systemGroupedBackground tiers" and label tiers), exactly one accent hue (blue), semantic green/amber/red used only for state, hairline separators plus whisper shadows instead of heavy borders, Inter in a 14px body, 10px control radius, 36px control height. The chrome is deliberately brand-neutral so the client's own colours, logos and fonts (swatches, palette strips, public pages) are the only saturated things on screen.

**Audience.** One owner or a small agency running several client brands: non-designers, non-engineers, often on a phone. The copy and the structure assume someone who wants to approve work, not operate a pipeline. The README and Settings copy say it is one shared login (not per-user accounts) with an optional "actor name" for the audit trail.

**Personality.** Plain, second-person, sentence case, honest about uncertainty and cost. It prefers undo to confirmation ("Undo beats confirmation; use this only where undo is impossible" is a comment in `ui/overlays.jsx`), says what is kept when something fails ("Nothing you saved is lost"), and refuses to over-claim analytics ("Too few posts to compare", "What these numbers do not prove").

**Brand rules visible in code.**
- Product name "Content Machine" is hardcoded in `dashboard/index.html`, `app/Auth.jsx`, `app/AppShell.jsx`, and the public-page footer "Made with Content Machine". It is not tokenised.
- Vocabulary layer: the API says client/job/`AUTO-`, the UI says Brand/Post/Draft (`lib/format.js` `STATUS`, `PLATFORMS`). Any app built from this should keep that seam (domain words in one map).
- The accent is the only decorative colour. Platform colours (LinkedIn, X, Instagram...) appear only inside `PlatformChip`/`PlatformIcon`/preview frames.

**Craft signals worth keeping (all verified in code).**
- Contrast is measured and commented in `tokens.css`: `--fg-secondary` is 6:1, `--fg-tertiary` is at least 4.7:1 (light) and 4.5:1 measured (dark); `--fg-quaternary` is "incidental" only.
- The focus ring is a solid opaque 3px ring (`--focus-ring: 0 0 0 3px #0A66E3`) so it holds 3:1 against any surface, and `:focus-visible` uses `!important` on purpose so no component can shadow it.
- WCAG 2.5.8 24px minimum targets (`.tap-target`, `.chip__x`), link underline in prose (1.4.1), status shapes (circle/triangle/diamond/hollow) at narrow widths so calendar status is not hue-only, tabular numerals, scroll-edge fades on scrolling tab bars.
- `100dvh` sidebar, `env(safe-area-inset-bottom)` in the layer editor, coarse-pointer 16px handles, `hover: none` handling (tooltips tap-to-open).

**Observed renders** (mocked data): light and dark Home are faithful to the token set (see `shots/home-light.png`, `shots/home-dark.png`). Dark is true neutral near-black with a brown warning callout. The sidebar uses caps section labels with accent-pill counts. A banner ("Live posting is on, but every channel is in Test.") sits above the toolbar on every page. Mobile at 390px becomes an off-canvas drawer with backdrop (`shots/mobile-home-drawer.png`). The first-run hero is "Start with your website" with one URL input and three numbered steps (`shots/first-run-hero.png`).

## Tokens

Source of truth: `dashboard/src/styles/tokens.css` (289 lines). All values below are exact.

### Colour: surfaces and text

| Token | Light | Dark | Role |
|---|---|---|---|
| `--bg-canvas` | `#F5F5F7` | `#0F0F11` | page background (tier 0) |
| `--bg-surface` | `#FFFFFF` | `#18181B` | cards, panels (tier 1) |
| `--bg-surface-2` | `#F9F9FB` | `#1E1E22` | nested surface (tier 2) |
| `--bg-elevated` | `#FFFFFF` | `#232327` | popovers, dialogs, menus |
| `--bg-sidebar` | `#F0F0F3` | `#131316` | sidebar |
| `--bg-inset` | `#EFEFF2` | `#0B0B0D` | wells, readonly fields, code |
| `--bg-overlay` | `rgba(28,28,30,0.42)` | `rgba(0,0,0,0.6)` | modal scrim |
| `--fg-primary` | `#1D1D1F` | `#F5F5F7` | body text |
| `--fg-secondary` | `#5A5A60` (6:1) | `#A6A6AD` | secondary text |
| `--fg-tertiary` | `#6A6A70` (>=4.7:1) | `#93939B` (>=4.5:1 measured) | captions, hints |
| `--fg-quaternary` | `#9C9CA2` | `#55555C` | incidental only (placeholders, disabled) |
| `--fg-on-accent` | `#FFFFFF` | (not redefined in dark block) | text on accent |
| `--fg-on-dark` | `#FFFFFF` | (omitted in dark block) | text on dark fills |
| `--fill-1..4` | `rgba(0,0,0,0.035 / 0.06 / 0.10 / 0.16)` | white alpha `.05 / .09 / .14 / .22` | hover/pressed/track fills |
| `--separator` | `rgba(0,0,0,0.08)` | `rgba(255,255,255,0.09)` | hairlines |
| `--separator-strong` | `rgba(0,0,0,0.14)` | `rgba(255,255,255,0.16)` | stronger dividers |
| `--border` | `#E4E4E9` | `#2A2A2F` | control borders |

### Colour: accent and semantic

| Token | Light | Dark | Role |
|---|---|---|---|
| `--accent` | `#0A66E3` | `#0A6CF0` | primary action |
| `--accent-hover` | `#0958C6` | `#2A7FF5` | hover |
| `--accent-active` | `#084DAE` | `#0759C8` | pressed |
| `--accent-soft` | `rgba(10,102,227,0.10)` | `rgba(76,157,255,0.16)` | tinted background |
| `--accent-soft-2` | `rgba(10,102,227,0.18)` | `rgba(76,157,255,0.28)` | stronger tint |
| `--accent-fg` | `#0A56C0` | `#4C9DFF` | accent as text/icon |
| `--success` | `#146C2E` (soft `rgba(52,199,89,0.14)`) | `#34C759` | state, switch on |
| `--warning` | `#8A5200` (soft `rgba(255,159,10,0.16)`) | `#FFB340` | caution |
| `--danger` | `#A8241D` (soft `rgba(255,59,48,0.12)`) | `#FF5F57` | error, destructive |
| `--info` | `#0A66E3` (soft `rgba(10,102,227,0.10)`) | `#4C9DFF` | neutral notice |

Dark soft tints use `.16` to `.18` alphas of the dark hue.

### Colour: charts

| Token | Light | Dark |
|---|---|---|
| `--chart-1` | `#0A66E3` | `#5A9DFF` |
| `--chart-2` | `#E0862B` | `#F0A048` |
| `--chart-3` | `#1F9D6B` | `#3FC182` |
| `--chart-4` | `#8E5AD1` | `#B084F0` |
| `--chart-5` | `#D64570` | `#F06A93` |
| `--chart-6` | `#2A9CB8` | `#4FC0DC` |
| `--chart-grid` | `rgba(0,0,0,0.07)` | `rgba(255,255,255,0.08)` |

### Typography

| Token | Value |
|---|---|
| `--font-sans` | `"Inter", -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, system-ui, sans-serif` |
| `--font-mono` | `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` (JetBrains Mono is NOT shipped; falls through) |
| Sizes | `--text-caption2 11px`, `caption 12`, `footnote 13`, `body 14`, `callout 15`, `headline 17`, `title3 20`, `title2 22`, `title1 28`, `large 34` |
| Leading | `--leading-tight 1.2`, `normal 1.45`, `relaxed 1.6` |
| Tracking | `--tracking-tight -0.02em`, `--tracking-caps 0.06em` |
| Headings (base.css) | h1 28/700, h2 22/600, h3 17/600, h4 15/600 |
| Body features | `font-feature-settings: "cv11","ss01","tnum" 0`; `-webkit-font-smoothing: antialiased`; `text-rendering: optimizeLegibility` |
| Font files | `dashboard/public/fonts/Inter-Regular.woff2` (400), `Inter-Bold.woff2` (700); `font-display: swap`. Self-hosted because the Google Fonts fetch failed on restricted networks. |

### Spacing, radius, sizes

| Group | Tokens |
|---|---|
| Space | `--space-1 4px`, `2 8`, `3 12`, `4 16`, `5 20`, `6 24`, `8 32`, `10 40`, `12 48`, `16 64` |
| Radius | `--radius-xs 6px`, `sm 8`, `md 10`, `lg 14`, `xl 18`, `2xl 24`, `pill 999px` |
| Control sizes | `--control-h 36px`, `--control-h-sm 30px`, `--control-h-lg 44px`, `--row-h 44px` |
| Layout | `--sidebar-w 248px`, `--sidebar-w-collapsed 68px`, `--toolbar-h 56px`, `--inspector-w 340px`, `--content-max 1280px` |

### Shadows, borders, focus

| Token | Light | Dark |
|---|---|---|
| `--shadow-1` | `0 1px 2px rgba(0,0,0,.05), 0 0 0 1px rgba(0,0,0,.04)` | heavier black (.5-.7) with white-alpha ring |
| `--shadow-2` | `0 2px 6px rgba(0,0,0,.07), 0 0 0 1px rgba(0,0,0,.05)` | same pattern |
| `--shadow-3` | `0 8px 24px rgba(0,0,0,.10), ring .05` | same pattern |
| `--shadow-4` | `0 24px 60px rgba(0,0,0,.18), ring .06` | same pattern |
| `--focus-ring` | `0 0 0 3px #0A66E3` | `0 0 0 3px #5A9DFF` |

Borders are 1px `--border` on controls and `--separator` hairlines elsewhere; each shadow carries a 1px ring so elevation also reads without a border.

### Motion

| Token | Value |
|---|---|
| `--dur-fast / base / slow` | `120ms / 200ms / 320ms` |
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` |
| `--ease-in-out` | `cubic-bezier(0.4, 0, 0.2, 1)` |
| `--ease-spring` | `cubic-bezier(0.34, 1.4, 0.64, 1)` |
| Reduced motion | `@media (prefers-reduced-motion: reduce)` zeroes the three `--dur-*` tokens (`tokens.css:283`); `layers.css:105` and `pages.css:867` handle the layer sweep and one page animation. Keyframes with literal durations (spin 0.8-0.9s, shimmer 1.4s, `.cm-spin`) are not covered by the token zeroing. |
| Keyframes (base.css) | `fade-in`, `rise-in`, `scale-in`, `dialog-in`, `palette-in`, `slide-in-right`, `spin`, `shimmer`; utility classes `.anim-rise`, `.anim-fade`, `.spin` |

### Z-index scale

`sticky 10`, `sidebar 20`, `editor 40`, `sheet 50`, `dialog 60`, `palette 80`, `popover 100`, `tooltip 110`, `toast 120`. A comment explains menus and popovers must outrank sheets because Radix portals them to `body`.

### Breakpoints and density

No breakpoint tokens. Media queries are literal. Counts in the stylesheets: `640px` (12 uses), `900px` (7), `480px` (6), `600px` (5), `1100px` (4), `760px` and `700px` (3 each), plus `1080/1000/720/560/520/420/359`. Input-capability queries: `hover: none` (6), `pointer: coarse` (2+), `hover: hover` (1). JS mirror: `PHONE = '(max-width: 640px)'` in `app/theme.js`. Semantic cut points: 900px = sidebar becomes drawer; 640px = phone toolbar/one-row and table-to-card collapse; 480px = status silhouettes and `segmented--wrap`; 359px = icon-only primary button. Density is single (14px body, 36px control, 44px row); there is no compact/comfortable switch, only touch rows of 44px under 900px.

## Theming mechanism

1. Tokens are CSS custom properties on `:root` (light). Dark values live twice, verbatim: once under `[data-theme="dark"]` and once inside `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { ... } }` (so "System" works with no JS).
2. `dashboard/public/theme-init.js` runs before first paint. It reads `localStorage['cm_theme']` and, if `light` or `dark`, sets `document.documentElement.dataset.theme`. It is a separate file so the CSP needs no `'unsafe-inline'`. `index.html` also declares `<meta name="color-scheme" content="light dark">`.
3. `useTheme()` in `app/theme.js` uses `useSyncExternalStore` over the `data-theme` attribute; "system" means the attribute is absent and the key is removed. UI: `Segmented` System / Light / Dark under Settings > Appearance (`pages/settings/SettingsPage.jsx`).
4. Charts read `var(--chart-*)` so recharts follows the theme; `color-scheme` is set per mode so native controls and scrollbars follow.
5. Hardcoded exceptions (not themed): select chevron stroke `#7A7A80` (inline SVG data-URI), `#fff` on `.btn--danger:hover` and switch thumb, logo-tile backgrounds `#111`/`#fff`, platform brand colours, public pages (brand-supplied inline colours with literal fallbacks `#f5f5f7`/`#111`).

To port: copy `tokens.css`, `base.css`, `theme-init.js`, `theme.js` (`useTheme`), add the `<script src="/theme-init.js">` tag, ship Inter 400/500/600/700, and generate the dark block once (a build step or a single selector list) instead of duplicating.

## Component inventory

Generality is 1 (app-specific) to 5 (drop into any app). "Radix" means a headless primitive from `@radix-ui/*`. A11y column lists what the code actually does.

| Component | Path | Props / variants | States | A11y | Deps | Gen |
|---|---|---|---|---|---|---|
| Button | `dashboard/src/ui/primitives.jsx` | `variant` primary/secondary/ghost/danger/danger-solid; `size` sm/lg; `icon`, `iconRight`, `loading`, `block`, `pill` | hover, active, focus-visible, disabled, loading (forces disabled, `aria-busy`) | label wrapped in `.btn__label` for ellipsis | lucide | 5 |
| IconButton | primitives.jsx | `label` becomes `aria-label` and `title` | as Button | name required via `label` | lucide | 5 |
| Badge, Chip, Kbd | primitives.jsx + components.css | Badge tones, dot, button; Chip `onRemove`/`onClick`, tones, outline, interactive, on, platform; Kbd and `.kbd-chord` | on/off, removable | chip click is keyboard-activatable; remove target 24px | none | 5 |
| Spinner, Skeleton, SkeletonRows, ProgressBar | primitives.jsx | sizes, row counts, value | loading | `role=status` on Spinner | none | 5 |
| EmptyState | primitives.jsx | icon, title, body, action | empty | text content | lucide | 5 |
| StatTile | primitives.jsx | `label`, `value`, `delta`, `deltaLabel`, `deltaNote`, `foot`, `loading` | loading shows a dash not zero; delta up/down triangle glyphs | glyph plus text, not colour alone | none | 5 |
| Card, CardHeader, PanelTitle | primitives.jsx + components.css | `.card--pad/--pad-sm/--hover/--inset` | hover | semantic headings | none | 5 |
| Field | primitives.jsx | label, hint, error, required, render-prop form, group fallback | error, required | auto id (`useId`), `htmlFor`, `aria-describedby`, `role="alert"` on error, `RequiredMark` with sr-only text | none | 5 |
| Input, Textarea, Select | primitives.jsx | Select is a native `<select>` taking strings, `{value,label}` or `{group,options}` | invalid (`aria-invalid` styled), readonly (inset) | native semantics | none | 4 |
| Switch, Slider | primitives.jsx | Radix; Slider has `onChange` and `onCommit` | on = success green | Radix keyboard model | Radix | 5 |
| Segmented | primitives.jsx | Radix ToggleGroup, selects on focus (radio-like arrows), scrolls active into view, `--wrap` grid at 480px | selected | arrow keys select | Radix | 5 |
| Tabs, TabPanel | primitives.jsx | Radix Tabs; scroll-edge fades via `data-scroll-start/-end` | active | Radix | Radix | 5 |
| Callout | primitives.jsx | tones info/warning/danger/success/neutral, `action` | none | `role=alert` for danger, `role=status` for warning | lucide | 5 |
| Stepper | primitives.jsx | steps with done/active/todo/skipped | 4 states | state text, not colour only | none | 5 |
| Dialog, ConfirmDialog | `dashboard/src/ui/overlays.jsx` | `size` (560/880/1100), `footer`, `trigger`, `returnFocus`, `focusOnClose`; Confirm `tone` danger/primary | open/closed | Radix focus trap, restore focus (explicit plus MutationObserver fallback) | Radix | 5 |
| Sheet | overlays.jsx | right slide-over 720/480 | open | as Dialog | Radix | 5 |
| Popover, Menu | overlays.jsx | Menu items array with `'sep'` and headings; non-modal | open | custom Tab handling | Radix | 5 |
| Tooltip, TooltipProvider, Explained | overlays.jsx | delay 400/200ms; tap-to-open on touch for info buttons | hover, focus, tap | focus-triggered, touch fallback | Radix | 5 |
| useDisclosure, useRestoreFocusOnClose | overlays.jsx | hooks | none | focus restore | none | 5 |
| QueryState, QueryError | `dashboard/src/ui/query.jsx` | strict order failed, loading skeleton, empty, children; stale-error compact banner; Retry with spinner and "Tried again at" | failed/loading/empty/stale | Callout roles | TanStack Query | 4 |
| AiOffNote | `dashboard/src/ui/ai.jsx` | "AI is switched off..." plus recheck | off | status | none | 3 |
| CopyText | `dashboard/src/ui/CopyText.jsx` | copy with toast | copied | button label | sonner | 4 |
| PlatformIcon, PlatformChip, StatusBadge, JobPlatformBadge | `dashboard/src/ui/brand.jsx` | platform key, status key | per status | text label | lucide | 2 |
| BrandMark | brand.jsx | logo or initials on hashed-hue tile, text colour from luminance; sm/lg/xl | logo/no-logo | alt/aria | none | 4 |
| ColorSwatch, PaletteStrip, ContrastPill, FontPreview, LogoTile | brand.jsx | `ContrastPill` AA/AAA/Large; `LogoTile` checker/white/black | n/a | contrast labelled in text | none | 4 |
| PostPreview | brand.jsx + `lib/format.js` `PREVIEW_SPEC` | per-platform frames (linkedin, x, threads, instagram, facebook, blog, youtube, generic), fold measurement, thread splitting, DOMPurify-sanitised SVG/HTML | n/a | text | dompurify | 2 |
| AppShell | `dashboard/src/app/AppShell.jsx` | brand switcher menu, collapsible rail (`cm_sidebar_collapsed`), mobile drawer, skip link, `g` chords, `?`, `mod+k`, nav badges, sign out | collapsed, drawer open | skip link, Escape and focus handling in drawer, `aria-current` | router, Radix | 4 |
| Toolbar, ToolbarStrip, PrimaryButton, BrandPageFrame, RouteChange | AppShell.jsx | `title`, `crumb`, `primary`, `filters`, `more`; phone collapses to one row plus overflow menu; sets `document.title`; route change scrolls top and focuses main | scrolled border | focus main on navigation | router | 4 |
| nav.js | `dashboard/src/app/nav.js` | `workspaceNav`, `brandNavGroups` with `keywords` and `chord` | n/a | n/a | lucide | 3 |
| CommandPalette | `dashboard/src/app/CommandPalette.jsx` | cmdk plus Radix Dialog, places-first scoring, server-side debounced post search, two-step Enter for the "Run the content engine now" action | open, empty, searching | dialog semantics | cmdk, Radix | 4 |
| AuthGate, SignIn | `dashboard/src/app/Auth.jsx` | checks `/api/health` and `/api/auth/session`; 401 vs 429 copy | gated | labelled input | none | 3 |
| ErrorBoundary, RouteError, PageError | `dashboard/src/app/ErrorBoundary.jsx` | PageError inside shell; RouteError for frame crash; chunk-load detection ("This page needs a reload") | error | alert | router | 5 |
| ConnectionBanner | `dashboard/src/app/ConnectionBanner.jsx` | global "Can't reach the server", 4s probe, auto query invalidation | offline | status | TanStack Query | 5 |
| PublishingBanner | `dashboard/src/app/PublishingBanner.jsx` | modes paused/off/workers_off/brand_paused/test/live; Resume via ConfirmDialog | per mode | status | none | 3 |
| useShortcuts, shortcutBlocked, useTheme, useMediaQuery, useLocalState | `dashboard/src/app/theme.js` | `mod+shift+x` combos; blocks single keys while typing, in overlays, on key repeat (except j/k/arrows) | n/a | single-key shortcuts are suppressed in text entry | none | 5 |
| CalendarItem, MonthView, WeekView, ListView, QueueView | `dashboard/src/pages/calendar/` | dnd-kit droppable days, idea chips dashed with lightbulb, group by idea, "+N more" popover; status silhouettes at 480px | drag, hover, status | status shapes beyond hue | dnd-kit, date-fns | 3 |
| TrendChart, PlatformTable | `dashboard/src/pages/analytics/charts.jsx` | small multiples with `syncId` hover; bars under 10 points | empty/few data | table fallback | recharts | 4 |
| Heatmap (BestTimesHeatmap) | `dashboard/src/pages/analytics/Heatmap.jsx` | 7x24 grid, `color-mix` shading | n/a | `role=img` plus table-view fallback | none | 4 |
| ReviewPage, ReviewDetail, BulkApproveDialog, InventedDialog | `dashboard/src/pages/review/` | list plus detail, sticky action bar, `j k a r e` | focused, decided | roving focus, aria-live announcements | none | 3 |
| ChipListEditor, CompletenessMeter, Section | `dashboard/src/pages/brands/ProfileEditor.jsx` | tag-list editor, meter with jump badges | complete/incomplete | labels | none | 4 |
| SetupChecklist | `dashboard/src/pages/brands/SetupChecklist.jsx` | 6 steps, next step highlighted, hide persisted `cm_setup_hidden:<id>` | hidden | list semantics | none | 4 |
| NewBrandWizard | `dashboard/src/pages/brands/NewBrandWizard.jsx` | steps Website, Analyzing, Review, Set up; `useBlocker` plus `beforeunload`; polls every 1200ms | per step | stepper | router | 3 |
| useDraftSaver | `dashboard/src/pages/posts/useDraftSaver.js` | localStorage backup `cm_draft_<id>`, flush on `pagehide`/`visibilitychange` with keepalive, serialised saves | saving/saved/failed | n/a | none | 4 |
| CharCounter, PublishCheck | `dashboard/src/pages/posts/PublishCheck.jsx` | per-platform limits from `PLATFORMS` | over limit | `aria-live` | none | 3 |
| GenerationProgress, GenerationError | `dashboard/src/pages/studio/GenerationProgress.jsx` | clock-driven step list with typical durations, "Stop waiting"; errors via `friendlyAiError` | running/stalled/failed | `aria-live` | none | 4 |
| AssetLibrary, AssetCard, AssetPicker | `dashboard/src/pages/brands/AssetLibrary.jsx` | kinds product/person/logo/background/other; alt-text-or-description required nudge; `.assets__grid` | selected, "Needs a description", "Logo looks blank" | `aria-pressed`, alt text, labelled delete | sonner | 3 |
| Layer editor | `dashboard/src/pages/layers/` (`model.js`, `LayerCanvas.jsx`, `LayerList.jsx`, `Inspector.jsx`, `Check.jsx`, `AiJob.jsx`, `fonts.js`) | full-screen canvas, snapping, marquee, pinch/zoom, Alt free-place, history; panels become bottom sheets under 900px | gestures | coarse-pointer handles | none | 2 |
| PublicBioPage, PublicReportPage | `dashboard/src/PublicBioPage.jsx`, `dashboard/src/PublicReportPage.jsx` | unauthenticated, styled from brand inline colours | n/a | text | none | 3 |
| SharedCalendar | `dashboard/src/SharedCalendar.jsx` | client approval calendar via share link; own `useDialogA11y` focus trap, decision flow, aria-live, day sheet; plain `fetch` | pending/decided | focus trap, live region | none | 3 |
| SettingsPage and sections | `dashboard/src/pages/settings/` | 220px nav plus section cards; Appearance, Shortcuts table, actor name card | per section | landmark nav | none | 4 |
| Home | `dashboard/src/pages/Home.jsx` | greeting by hour, "Needs your attention" list with inline Approve/Send back and undo, first-run Hero, brand cards, Recent activity | loading skeleton, first-run | list semantics | none | 3 |

## Layouts and page templates

**Shell** (`components.css` `.shell`, `AppShell.jsx`). Grid with `data-collapsed`: sidebar 248px (68px icon rail), sticky 56px toolbar with `backdrop-filter: saturate(180%) blur(14px)` and a border that appears on scroll (`data-scrolled`), content `.page` capped at 1280px. Sidebar is sticky `100dvh` with a pinned footer (Sign out). Groups: Workspace (Home, Brands, Review, Comments), then per-brand Daily (Overview, Create, Calendar, Analytics), Brand (Brand, Brand brain, Images, Designs), and a collapsible "More tools". At 900px and below the sidebar is an off-canvas drawer (300px or 84vw, backdrop, `slide-in-left`, 44px rows); at 640px and below the toolbar is one row with a strip and overflow menu. Two banners (connection, publishing mode) stack above the toolbar.

**Page templates in use.**
- Dashboard home: greeting, attention inbox, brand cards (`.home-grid`, `.hero`), `HomeSkeleton`.
- Inbox list+detail (Review, Comments): list on the left, detail on the right, sticky action bar at the bottom (`.inbox`, `body:has(.inbox__actions) { --toast-clearance: 72px }`).
- Calendar: month, week (`.wk`), list, queue, plan views behind one toolbar; drag between days; "+N more" popover.
- Post detail (`.post`): 2 columns, `1fr` plus a 400px sticky side panel.
- Studio (`.studio`): 2 columns, `1fr` plus 440px preview column.
- Settings (`.settings`): 220px section nav plus section, nested rows, "Go live" 3-step layout, plan table collapsing to cards at 720px, channels table collapsing to cards at 640px via `grid-template-areas`.
- Analytics: KPI strip (6/3/2 columns), small-multiple trends, bars, pipeline strip, heatmap, learn cards.
- Full-screen editor (`layers.css` `.lx`): fixed inset 0, z 40; 272px layers panel, canvas, 300px inspector; under 900px the panels become bottom sheets with a dock.
- Wizard (`NewBrandWizard`): stepper plus single-focus card, unsaved-work blocker.
- Auth: centred sign-in card (`Auth.jsx`).
- Public pages (no shell): link-in-bio `.bio-page*`, report `.report-page*`, shared calendar. They style themselves from the brand's colours with fallbacks and end with "Made with Content Machine".
- Errors: `PageError` (inside shell, keeps nav) vs `RouteError` (frame-level crash).

Routing: `main.jsx` has 27 `lazy()` route imports, `errorElement` per route, and Vite `manualChunks` via `codeSplitting.groups` (vendor, ui, icons, motion, charts). Built output (scratch build): charts 365 kB, vendor 287 kB, ui 177 kB, brand 132 kB.

## UX patterns

1. **Undo over confirm.** Decisions (approve, send back) fire immediately with a 10s undo toast (`UNDO_MS` in `pages/review/decisions.js`); `ConfirmDialog` only where undo is impossible.
2. **Two approval gates.** Idea (concept) gate, then finished-copy gate; "Sent back" is the term for rejection, reason optional via `RejectDialog`; bulk approve; an "invented details" hold dialog stops claims the model made up.
3. **Failure-state ordering** in `QueryState`: failed, then loading skeleton, then empty, then data; stale data with a refetch error shows a compact banner, not a blank page. Never show `0` before data loads; show a dash.
4. **Honest AI and cost UX.** `GenerationProgress` is clock-driven with typical durations; "Stop waiting" is explicit that generation may still count toward usage; `friendlyAiError` maps provider_busy/quota/budget/not_configured/rejected to titles, bodies and Settings deep links; `AiOffNote` when AI is not configured.
5. **Autosave plus backup.** `useDraftSaver` serialises saves, mirrors to localStorage, and flushes with `keepalive` on `pagehide`/`visibilitychange`; the wizard uses `useBlocker` plus `beforeunload`.
6. **Keyboard model.** `mod+k` palette; Linear-style `g` then `h/b/c/a/r/s` chords (900ms window); `c` create; `?` shortcuts; in review `j k a r e` with roving focus. All single-key shortcuts are suppressed while typing, inside overlays, and on key repeat (except `j/k/arrows`).
7. **Palette ergonomics.** "Places first" ordering, invisible-separator trick to make cmdk row values unique, server-side debounced post search, and a two-step Enter to arm the dangerous "Run the content engine now" action.
8. **One primary action per toolbar** with tooltip showing its shortcut; on phones the rest folds into an overflow menu.
9. **Focus management.** Route change scrolls to top and focuses `main`; dialogs restore focus (explicit plus MutationObserver); skip link; `aria-live` announcements on decisions and in the shared calendar.
10. **Toast discipline.** sonner at bottom-right, `richColors`, `closeButton`, 3.5s, offset by `--toast-clearance` so toasts never cover a decision bar. `useAction` in `api/queries.js` centralises success/failure toast rules, with `inlineErrors` and `silent` opt-outs.
11. **Global status honesty.** A connection banner (4s probe, auto invalidate on recovery), a publishing-mode banner (paused/off/test/live) with Resume behind a confirm, and a "Test"/"Live" per-channel mode switch.
12. **Progressive onboarding.** First-run hero asks for one thing (a website URL) and shows three numbered steps; `SetupChecklist` highlights the next step and can be hidden per brand; `CompletenessMeter` lists what is missing with jump badges.
13. **Responsive tables.** Tables collapse to labelled cards (plan table at 720px, channels at 640px); calendar statuses gain shapes at 480px; wide tab bars use scroll-edge fades.
14. **Charts say what they cannot say.** Bars instead of lines under 10 points, shared `syncId` hover, table-view fallback for the heatmap and charts, wording rules "observational, not causal", "Too few posts to compare".
15. **Time zones.** The server stores naive UTC; the UI shows the brand's zone using a "wall date" (a `Date` whose local fields read as the brand's zone), converting at the edges (`wallDate`/`wallToUtc`, DST-safe).

## Content and copy

**Tone.** Plain English, second person, sentence case, short sentences, specific next step. No exclamation marks or hype seen in the files read. Errors follow what happened, what is kept, what to do ("Nothing you saved is lost"). Cost and limits stated plainly. Ellipsis is the single character "…" and separators use the middle dot "·".

**Terminology (UI word vs API word).**

| UI word | API/internal | Notes |
|---|---|---|
| Brand | client | brand profile is "locked" and versioned (v1, v2) |
| Post | job (`AUTO-` ids) | "Draft" is the unsent state |
| Idea | status `Planned` | "Concept" gate vs "Content" gate |
| Needs review | `Pending Approval` | |
| Approved | `Done` | |
| Sent back | `Rejected` | never "rejected" in the UI |
| Published | `Posted` | |
| Failed | `Error` | |
| Unsent draft | `Draft` | |
| Ready to post, Scheduled, Unconfirmed | same | |
| Brand brain, Content DNA, Go live checklist, Test/Live | UI-only | `MODE`: "Publishes on its own" vs "You review every post" |

**Microcopy samples (from code).** "Start with your website"; "Needs your attention"; "AI is switched off: ..." with "Try again"; "Can't reach the server"; "Tried again at ..."; "This page needs a reload"; "Too few posts to compare"; "What these numbers do not prove"; "Stop waiting"; "Needs a description"; "Logo looks blank"; "Made with Content Machine"; "Live posting is on, but every channel is in Test."

**Banned words / style rules.** None are enforced in the dashboard source (no lint rule, no copy test seen). Backend enforces writing rules for generated content (`tools/lib_humanizer.py` anti-AI-writing pattern strip, `tools/lib_honesty.py`, `tools/test_slop.py`); those belong to other lenses and were not read here.

**Formats** (`dashboard/src/lib/format.js`): dates `fmtDate` = `MMM d`; `fmtDateTime` = "Today, 9:33 PM" or `EEE, MMM d · h:mm a`; relative `fmtAgo`; `fmtDuration`; numbers `fmtNum` via `Intl.NumberFormat('en')` with optional compact notation (one decimal); percentages `fmtPct`; `pluralize`; currency only INR via `fmtInr` (`en-IN`, rupee sign, precision 2 under 1, 1 under 10, else 0); `inboxUtils.js` uses `toLocaleString('en-IN')` for character counts. Public calendar uses the browser locale (`toLocaleString(undefined, ...)`).

## Localisation

English only. No i18n library, no message catalogue, all strings inline in JSX. `<html lang="en">` is fixed in `index.html`; no `dir`/RTL handling. Formatting hardcodes `'en'`, `'en-US'` (zone abbreviations) and `'en-IN'` (rupees, character counts), so the owner's market is evidently India (also: `IST` special case in `zoneAbbr`, `Asia/Kolkata` examples, a name placeholder "Priya"). Spelling is mixed inside user-facing copy: British "Colours" (`BrandPage.jsx` card title, `NewBrandWizard.jsx` `REQUIRED_LABEL`), "colours" in sentences, while the wizard's own step list says "Analyzing" (`NewBrandWizard.jsx:18`) and its progress row says "Analysing voice, audience and positioning" (`NewBrandWizard.jsx:329`); code identifiers use American `color`/`colors`. Time zones are handled well (brand zone vs browser zone, `validZone`, `BROWSER_ZONE`), which is the one real localisation feature. For Foundry: wrap strings in a catalogue from day one, take `locale` and `currency` from config, and keep `zone.js` as is.

## Inconsistencies

1. Dark tokens are duplicated verbatim in `[data-theme="dark"]` and the `prefers-color-scheme` block; they can drift. The dark block omits `--fg-on-dark`.
2. Only Inter 400 and 700 are shipped, but UI CSS uses weights 500 and 600 heavily (`fw-600`), so browsers synthesise or snap. `--font-mono` names JetBrains Mono, which is not shipped. `useGoogleFont` in `ui/brand.jsx` injects a `fonts.googleapis.com` link, contradicting the self-hosting rationale in `tokens.css`.
3. Reduced motion zeroes only `--dur-*`; keyframes with literal durations (spin 0.8-0.9s, shimmer 1.4s infinite, `.cm-spin`) are patched in just three places.
4. Hardcoded colours bypass tokens: `#fff` in `.btn--danger:hover` and switch thumb, `#111`/`#fff` logo tiles, select chevron `#7A7A80`, `#FF0000`, `rgb(0 0 0 / .55)` Instagram-grid badges, JS hexes in `LayerEditor.jsx` (3), `PublicReportPage` (3), `PublicBioPage` (3), `Inspector` (2), `QuestionnaireStep` (2), `ProfileEditor` (2). Public pages put accent text on arbitrary brand backgrounds with no contrast check.
5. 313 `style={{...}}` inline styles; three styling idioms (utility classes, BEM-ish classes, inline). `components.css` (776 lines) mixes core primitives with domain pieces (post frames, kanban, calendar, studio, carousel); `pages.css` (881) is imported both from `main.jsx` and directly by `Home.jsx` and `SettingsPage.jsx`.
6. Unused dependencies in `package.json`: `framer-motion`, `@radix-ui/react-scroll-area`, `@radix-ui/react-select` (zero imports); the `motion` entry in `vite.config.js` `codeSplitting.groups` matches nothing and the declared packages are dead weight.
7. Missing primitives: no custom select/combobox (native `<select>` only), no date picker (native `datetime-local`), no real data table or pagination (CSS `.table` plus hand-written tables), checkboxes and radios styled ad hoc with `accent-color`.
8. Duplication: two brand-card implementations (Home `.brand-cards` with `Card hover` vs Brands page `<button class="card">`); `initials()` duplicated in public pages vs `lib/format.js`; `SharedCalendar` re-implements a dialog focus trap instead of Radix `Dialog` (deliberate, to stay self-contained).
9. Double focus ring on the first-run hero URL input (verified in render): outer ring from `.hero-input:focus-within` plus inner global `input:focus-visible { box-shadow: ... !important }`; the local `.hero-input input:focus { box-shadow: none }` loses to the `!important`.
10. Command palette ranking with a short query ("cal") put other brands' RSS/Designs rows above anything calendar-like on mocked data; cross-brand keyword ranking is weak.
11. Desktop-first, many ad hoc `max-width` breakpoints, none tokenised; `100vh` still used beside `100dvh`; no bottom tab bar on mobile (drawer only).
12. Desktop-only `title` attributes still carry meaning in places (palette hints, table headers); `Explained`/`Tooltip` tap-to-open covers only the explicit info buttons.
13. Settings > Shortcuts is a hardcoded table, not generated from the `useShortcuts`/chord handler registry, so docs can drift from behaviour.
14. Product name is hardcoded in several files (see Design language).
15. Mixed British/American spelling in copy, even within one file (see Localisation); text truncation on 1280px Home cards ("Behind the new…") loses the distinguishing part of titles.
16. No JS unit or component tests in `dashboard/` (scripts are dev/build/lint/preview only). UI is tested through Python Playwright suites in `tools/test_ui_*.py` (8 files) against the built app; fine for this repo, but a Foundry module needs its own tests.
17. `pages/brands/MentionsPage.jsx` is flagged binary by grep (stray non-text bytes), not investigated.

## Module inventory

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| cm-design-tokens | design-tokens-theme | `dashboard/src/styles/tokens.css`, `dashboard/src/styles/base.css`, `dashboard/public/theme-init.js`, `dashboard/public/fonts/`, `dashboard/src/app/theme.js` | 5 | 4 | low | S |
| cm-component-css | ui-component | `dashboard/src/styles/components.css` (core sections) | 5 | 4 | low | M |
| cm-ui-primitives | ui-component | `dashboard/src/ui/primitives.jsx` | 5 | 4 | low | S |
| cm-ui-overlays | ui-component | `dashboard/src/ui/overlays.jsx` | 5 | 4 | low | S |
| cm-query-state-and-errors | ui-component | `dashboard/src/ui/query.jsx`, `dashboard/src/ui/ai.jsx`, `dashboard/src/api/errors.js`, `dashboard/src/app/ErrorBoundary.jsx` | 5 | 4 | medium | S |
| cm-api-client-and-actions | other | `dashboard/src/api/client.js`, `dashboard/src/api/queries.js`, `dashboard/src/api/refreshKeys.js`, `dashboard/src/api/apiBase.js` | 4 | 4 | medium | S |
| cm-app-shell | app-shell-desktop-mobile | `dashboard/src/app/AppShell.jsx`, `dashboard/src/app/nav.js`, `dashboard/src/main.jsx`, `dashboard/src/app/theme.js`, shell sections of `components.css` | 4 | 4 | medium | M |
| cm-command-palette | search-filtering | `dashboard/src/app/CommandPalette.jsx`, `dashboard/src/app/nav.js`, palette sections of `components.css` | 4 | 4 | medium | S |
| cm-shortcuts | ui-component | `dashboard/src/app/theme.js` (`useShortcuts`, `shortcutBlocked`), chord handler in `AppShell.jsx`, shortcuts table in `dashboard/src/pages/settings/SettingsPage.jsx` | 4 | 4 | low | S |
| cm-global-status-banners | observability-security | `dashboard/src/app/ConnectionBanner.jsx`, `dashboard/src/app/PublishingBanner.jsx` | 4 | 4 | low | S |
| cm-auth-signin-gate | auth-identity | `dashboard/src/app/Auth.jsx` | 3 | 3 | medium | S |
| cm-analytics-charts | analytics-reporting | `dashboard/src/pages/analytics/charts.jsx`, `dashboard/src/pages/analytics/Heatmap.jsx`, `StatTile` in `ui/primitives.jsx`, chart tokens | 4 | 4 | low | M |
| cm-calendar-suite | ui-component | `dashboard/src/pages/calendar/` | 3 | 4 | medium | L |
| cm-approval-inbox | layout-page-template | `dashboard/src/pages/review/`, `dashboard/src/lib/review.js`, inbox sections of `pages.css` | 4 | 4 | medium | M |
| cm-post-preview-frames | domain-vertical | `dashboard/src/ui/brand.jsx` (`PostPreview`), `dashboard/src/lib/format.js` (`PLATFORMS`, `PREVIEW_SPEC`), post-frame sections of `components.css` | 3 | 4 | high | M |
| cm-brand-widgets | ui-component | `dashboard/src/ui/brand.jsx` (`BrandMark`, `ColorSwatch`, `PaletteStrip`, `ContrastPill`, `FontPreview`, `LogoTile`), colour utils in `lib/format.js` | 4 | 4 | low | S |
| cm-wizard-and-checklist | forms-validation | `dashboard/src/pages/brands/NewBrandWizard.jsx`, `dashboard/src/pages/brands/SetupChecklist.jsx`, `dashboard/src/pages/brands/ProfileEditor.jsx`, `Stepper` in `ui/primitives.jsx` | 4 | 4 | medium | M |
| cm-draft-autosave | forms-validation | `dashboard/src/pages/posts/useDraftSaver.js` | 4 | 4 | low | S |
| cm-generation-progress | ai-llm | `dashboard/src/pages/studio/GenerationProgress.jsx`, `dashboard/src/ui/ai.jsx`, `dashboard/src/api/errors.js` | 4 | 4 | low | S |
| cm-layer-editor | ui-component | `dashboard/src/pages/layers/`, `dashboard/src/styles/layers.css` | 3 | 3 | high | L |
| cm-public-share-pages | content-seo-marketing | `dashboard/src/PublicBioPage.jsx`, `dashboard/src/PublicReportPage.jsx`, `dashboard/src/SharedCalendar.jsx`, public sections of `pages.css`, `tools/lib_brand_style.py` | 3 | 4 | medium | M |
| cm-format-and-zone-lib | other | `dashboard/src/lib/format.js`, `dashboard/src/lib/zone.js`, `dashboard/src/app/useZone.js` | 4 | 4 | low | S |
| cm-settings-layout | layout-page-template | `dashboard/src/pages/settings/SettingsPage.jsx`, settings sections of `pages.css` | 4 | 4 | low | S |
| cm-responsive-table-cards | ui-component | `.table`, `.table-wrap` in `components.css`; plan-table and channels sections of `pages.css` | 3 | 3 | low | S |
| cm-asset-library-grid | storage-media | `dashboard/src/pages/brands/AssetLibrary.jsx`, `dashboard/src/styles/postiz.css` (`.video-drop`), `.assets__grid` in `pages.css` | 3 | 3 | medium | M |
| cm-design-template-catalogue | domain-vertical | `tools/design_templates.json`, `tools/lib_designs.py`, `tools/api_designs.py`, `tools/fonts/` | 3 | 4 | high | L |

## Module notes

- **cm-design-tokens.** The most portable asset. Extract as a theme package with a generator: one source object (light, dark, accent) emitting `tokens.css`, the `[data-theme]` block and the media-query block together. Parameterise accent, brand name, font stack, and add a `--font-weight-*` plus 500/600 font files. Keep the semantic role names (`bg-canvas/surface/elevated/inset`, `fg-1..4`, `fill-1..4`, `separator`, `accent-soft`). Add breakpoint tokens (as JS constants plus a documented list, since CSS cannot use custom properties in `@media`).
- **cm-component-css.** Split into core (buttons, forms, chips, badges, cards, list, empty, skeleton, spinner, progress, overlays, callouts, tables, switch, slider, segmented, tabs, stat) and domain (post frames, kanban, calendar, studio, carousel, logo tile, heatmap). Only core should ship in Foundry; domain moves to the modules that use it.
- **cm-ui-primitives and cm-ui-overlays.** Near drop-in. Replace the lucide import set if the target app uses another icon library; add a custom `Select`/combobox (Radix Select is already a dependency, unused) and a date picker. `Field` is the best a11y wiring in the repo: keep as is.
- **cm-query-state-and-errors / cm-api-client-and-actions.** `QueryState` plus `retryOf`/`readFailure` copy and `useAction` toast rules are a coherent "data fetch UX contract". Parameterise the error copy catalogue (`api/errors.js` is AI-provider specific; keep the shape, swap the codes) and the API base. `ApiError {status, detail}` with status 0 = unreachable is a good convention.
- **cm-app-shell.** Parameterise `workspaceNav`/`brandNavGroups` (nav entries carry `keywords` and `chord`, feeding the palette and the shortcuts), product name, brand switcher (swap "brand" for "workspace"/"tenant"), and localStorage key prefix `cm_`. Keep the skip link, route focus, drawer behaviour, one-row phone toolbar.
- **cm-command-palette.** Generic cmdk wrapper; remove the "Run the content engine now" two-step action or keep it as the template for dangerous palette actions. Ranking for cross-scope rows needs work (see Inconsistencies 10).
- **cm-shortcuts.** Make `Settings > Shortcuts` generated from a single registry object; the blocking rules (typing, overlays, key repeat) are the valuable part.
- **cm-global-status-banners.** Connection banner is app-agnostic; `PublishingBanner` is a pattern (mode banner with a confirmed Resume) to generalise to "system mode" banners.
- **cm-auth-signin-gate.** Single shared password gate (cookie session at `/api/auth/session`). Foundry's auth module should provide the same visual card but multi-user; here it is mostly a layout reference.
- **cm-analytics-charts.** Recharts wrappers already use theme tokens. Parameterise metric names and the "cautions" copy; keep small-multiple and table-fallback conventions.
- **cm-calendar-suite.** Strong UX (status silhouettes, dashed idea chips, dnd-kit) but tied to the job/idea data model and the brand zone; extract the layout and drag logic, parameterise item renderer and status map.
- **cm-approval-inbox.** The pattern (list+detail, roving focus, j/k/a/r/e, 10s undo, bulk approve, reject with reason, sticky bar) generalises to any approval queue; `decisions.js` holds the logic; domain nouns need parameterising.
- **cm-post-preview-frames.** Valuable only for social products; `PREVIEW_SPEC` fold measurement and thread splitting are reusable for any "preview before publish" feature.
- **cm-brand-widgets.** `BrandMark` (hashed hue plus luminance text) is a good default avatar for any entity; `ContrastPill` and `textOn`/`contrastRatio` are generally useful.
- **cm-wizard-and-checklist.** Combine `Stepper`, `useBlocker` plus `beforeunload` guard, polling-based analysis step, setup checklist with persisted hide, completeness meter with jump badges into one onboarding kit.
- **cm-draft-autosave.** Small and sound; parameterise the storage key and the save endpoint.
- **cm-generation-progress.** UX contract for slow AI jobs (typical durations, honest "stop waiting", friendly provider errors); tie to a job abstraction in the platform lens modules.
- **cm-layer-editor.** Substantial (`model.js` ~780 lines of pure geometry, snap, align and history) but bound to the `cm.layers` document format and server renderer; reuse as a reference or a separate "canvas editor" module.
- **cm-public-share-pages.** Good template for token-less public pages styled by tenant brand; add a contrast guard and a shared `initials()` import. `tools/lib_brand_style.py` is the safe-to-publish slice of the brand kit that these pages consume.
- **cm-format-and-zone-lib.** Drop-in after replacing `fmtInr` with configurable currency and locale. `zone.js` wall-date approach is the reusable idea.
- **cm-settings-layout.** Two-column settings with nested rows, appearance control, shortcuts table, actor name card; generic.
- **cm-responsive-table-cards.** Pattern only (grid-template-areas collapse); build as a Foundry `DataTable` with that collapse built in.
- **cm-asset-library-grid.** Notable rule: alt text/description is a first-class field because it is the only reference an image model receives; reuse that nudge pattern. Upload and storage are backend-coupled.
- **cm-design-template-catalogue.** Server-side data-only TemplateSpec catalogue (version 1; formats, content_type_formats, variants, platform_overlays, 10 templates: quote, stat, listicle, announcement, blog_cover, story, tip_card, photo_overlay, photo_headline, carousel). Its meta states the Python compiler and the React live preview mirror it 1:1, and that boxes are fractions of a safe area, font sizes are px at a 1080px short side, and vertical rhythm is multiples of 0.025. Only the header and key list were read; treat internals as unverified for this lens.

## Coverage

Counts from `git -C /home/user/content-machine ls-files` (602 files): `dashboard/src/pages` 133, `dashboard/src/app` 10, `dashboard/src/ui` 6, `dashboard/src/styles` 6, `dashboard/src/lib` 6, `dashboard/src/api` 5, `dashboard/public/fonts` 2, `tools/testdata/layers_ai` 5, remaining roughly 400 files are single files under `tools/` plus `architecture/`, `docs/`, root files.

**Read in full or in depth:** `dashboard/src/styles/tokens.css`, `base.css`, `components.css`; `dashboard/src/ui/*` (all 6); `dashboard/src/app/*` (AppShell, Auth, CommandPalette, ConnectionBanner, ErrorBoundary, PublishingBanner, nav, theme); `dashboard/src/lib/format.js`, `zone.js`; `dashboard/src/api/client.js` (lines 1-120), `queries.js`, `errors.js`; `dashboard/src/main.jsx`; `dashboard/public/theme-init.js`; `dashboard/index.html`, `package.json`; root docs `README.md`, `gemini.md`, `findings.md`, `progress.md`.

**Read in part (key files for UX evidence):** `pages/Home.jsx`; `pages/review/*` (`decisions.js`, `ReviewPage.jsx`); `pages/calendar/{MonthView,WeekView,CalendarItem}.jsx`; `pages/settings/SettingsPage.jsx`; `pages/brands/{NewBrandWizard,ProfileEditor,SetupChecklist,BrandsPage,AssetLibrary}.jsx`; `pages/posts/{useDraftSaver.js,PublishCheck.jsx}`; `pages/studio/GenerationProgress.jsx`; `pages/analytics/{charts.jsx,Heatmap.jsx}`; `pages/layers/{model.js,LayerCanvas.jsx}` (headers and structure); `pages.css`, `layers.css`, `postiz.css` (structure and selectors); `PublicBioPage.jsx`, `PublicReportPage.jsx`, `SharedCalendar.jsx`.

**Surveyed by grep or listing only:** the remaining ~90 page files under `dashboard/src/pages/{analytics,brands,calendar,inbox,layers,posts,review,settings,studio}` (component names inventoried, bodies not read, notably `StudioPage.jsx` 1189 lines, `PostEditor`, `PostActions`, `ReviewDetail`, `GoLive`, `Usage`, `inbox/*`, `BrandPage`, `PlanView`); `dashboard/src/lib/{actor,alerts,oauthReturn,review}.js`, `dashboard/src/app/{engine,useZone}.js`, `api/{apiBase,refreshKeys}.js`; `dashboard/eslint.config.js`, `vite.config.js` (manualChunks noted from build output).

**Skipped with reason:**
- `tools/*.py` backend (about 80 `test_*.py`, `api_*.py`, `lib_*.py`, `fake_*.py` stand-ins), `tools/knowledge/*.md`, `tools/testdata/layers_ai`: backend/platform lens, not visual. Only `tools/design_templates.json`, `lib_designs.py`, `api_designs.py`, `lib_brand_style.py`, `tools/fonts/Inter-*.ttf` noted as the server-side design renderer (header/keys only).
- `tools/test_ui_*.py` (8 files): named as the UI test suite (Playwright against the built app); first lines of `test_ui_dist.py` and `test_ui_w1_final.py` read, bodies not.
- `architecture/*.md` (10), `docs/DEPLOY.md`, `docs/plans/*` (11), `docs/research/carousels-and-hooks.md`, `task_plan.md`: backend and process docs, not read in this lens.
- `Dockerfile`, `railway.toml`, `requirements.txt`: devops, out of scope. `.env.template` (18.6KB) deliberately not opened (config names only matter to the platform lens; no secret values were seen anywhere).
- `dashboard/package-lock.json`, `dashboard/public/icons.svg`, `favicon.svg`, font binaries: lockfile and binaries.
- No `.github/` directory, no `CLAUDE.md`/`AGENTS.md`/`DESIGN.md`/`PRODUCT.md` exist.

**Secrets:** none found in the files read. No committed credential values were printed.

**Verification note:** Playwright captured six screenshots from the scratch build with a mocked API; `settings-shortcuts.png` was saved but not visually reviewed. The repository itself and all non-portfolio files were left unmodified.
