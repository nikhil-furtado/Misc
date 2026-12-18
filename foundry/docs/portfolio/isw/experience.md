# ISW (isw-os) - Experience lens survey

Repo: `/home/user/isw` (pnpm monorepo `isw-os` 0.1.0, pnpm 10.33.0, node >= 20; read-only). Lens: visual and interaction layer. Surveyed from source; `node_modules` is absent so the apps could not be run. The five images under `shots/` are specimens rendered from the repo's real preset and real class strings (see Coverage), not screenshots of a running app.

Stack seen: Next.js ^15.5.27, React ^19, Tailwind ^3.4.17 + tailwindcss-animate ^1.0.7, Radix primitives, class-variance-authority ^0.7.1, clsx, tailwind-merge ^2.6.0, lucide-react ^0.469.0, cmdk ^1.0.4, sonner ^1.7.1, @tanstack/react-table ^8.20.6, react-hook-form ^7.54.2 + @hookform/resolvers + zod ^3.24.1, recharts ^2.15.0, framer-motion ^13.4.0 (club only), next-auth 5.0.0-beta.32, qrcode, next/og ImageResponse, Playwright + @axe-core/playwright.

Four apps and four packages: `apps/web` (staff console plus public token portals), `apps/club` (member app, port 3001), `apps/site` (public marketing site, port 3002), `apps/worker`; `packages/ui` (`@isw/ui`, source-only, `main: ./src/index.ts`), `packages/db`, `packages/ai`, `packages/metrics`.

## Design language

Name for the look, taken from PRD section 3.1 (`docs/ISW-OS-PRD.md`): "Brand, not beige". A warm paper canvas (#F8F7F2) with ink text, a deep navy (#101820) for chrome and heroes, and a saffron orange (#F47B20) as the single action colour, with Indian-flag green (#176B3A) as the success and "go" colour. The three together form a tricolor motif that recurs as a literal rule (`.tricolor-rule`: orange 0-33.33%, paper 33.33-66.66%, green 66.66-100%) under the sidebar, in footers, in the email header, on the OG card and on the badge page.

One brand, three volumes:

| Surface | App | Character | Evidence |
| --- | --- | --- | --- |
| Console | `apps/web` | Dense and calm. 13px body text, 8px cards, hairline `line` borders, `h-9` controls, one orange primary button per screen, navy sidebar. Optimised for staff who sit in it all day. | `packages/ui/src/components/*`, `apps/web/components/shell/*` |
| Member app | `apps/club` | Bold editorial. Photography under a navy wash, oversized Bricolage Grotesque display type, rings motif, saturated orange band, drawn UI illustrations. 44px tap targets, mobile first. | `apps/club/src/components/home/*` |
| Marketing site | `apps/site` | Pill buttons, min-h-11/12 targets, 16px inputs, halftone textures on dark sections, scroll reveals and a large motion library, per-edition accent colour. | `apps/site/src/components/ui/bits.tsx`, `apps/site/app/globals.css` |

Design principles written down in PRD section 3.1 (and visible in code):

1. One primary action per screen (`PageHeader.primaryAction` is a single slot).
2. Progressive disclosure: 6 table columns by default, 30 on request (`DataTable defaultVisibleCount` plus a Columns menu).
3. Density with air: dense tables inside generous page padding (`px-6 py-6`, `pb-16`).
4. A Today view per role (`apps/web/app/(dashboard)/today/page.tsx`).
5. Keyboard-first on desktop (Cmd/Ctrl+K palette), tap-first on the ground (scanner, badge, club).
6. Never a blank screen: `EmptyState`, `PageSkeleton`, "Not captured" instead of zero.
7. Optimistic UI with honest failure (pipeline board rolls back and toasts; scanner says "Saved on this device").
8. No modal stacking: detail opens in a right-hand `Sheet`, confirmations in a single `Dialog`.
9. Numbers carry provenance: `MetricTile` tooltips show definition, formula, source and as-of.

Shape and texture vocabulary: 8px card radius and 6px control radius (console), `rounded-full` pills and `rounded-xl` inputs (site), soft layered shadows from the navy (`rgba(16,24,32,...)`) rather than black, an orange glow shadow for emphasis, dot-grid and hatch patterns on dark panels, blurred orange/green orbs on auth panels, halftone SVG textures on site sections whose class contains `bg-navy`.

Specimens of the language (rendered from real classes): `shots/tokens.png`, `shots/console-shell.png`, `shots/club-hero.png`, `shots/scanner-states.png`, `shots/microsite-accent.jpg`.

## Tokens (tables with exact values)

Source of truth: `packages/ui/tailwind-preset.ts` (`iswTailwindPreset`). All values below are literals in that file unless marked "off-token".

### Colour

| Token | Hex | Used for |
| --- | --- | --- |
| `navy` (DEFAULT) | #101820 | sidebar, heroes, footers, tooltips, email header, `themeColor`, "ink" on orange buttons |
| `navy-2` | #1C2733 | secondary dark surface |
| `orange` DEFAULT / 500 | #F47B20 | primary action, active indicators, focus accents, selection tint base |
| `orange-50` | #FFF4EA | soft backgrounds |
| `orange-100` | #FFE4CB | |
| `orange-200` | #FFC894 | `::selection` background |
| `orange-300` | #FFA85C | text/focus on dark (9.38:1 on navy) |
| `orange-400` | #FB8F38 | |
| `orange-600` | #DB6210 | |
| `orange-700` | #B44C0C | orange text on light (4.92:1 on paper, 5.28:1 on white) |
| `orange-800` | #8C3B0C | 7.13:1 on paper |
| `orange-900` | #6E300E | |
| `green` DEFAULT | #176B3A | success, "SUCCESS" scan, ACTIVE standing, badge CTAs |
| `green-50` | #EAF6EE | |
| `green-100` | #CDEBD8 | |
| `forest` | #0D5130 | deep green |
| `gold` DEFAULT | #F5B544 | warning/duplicate, gold pill |
| `gold-50` | #FEF7E9 | |
| `paper` | #F8F7F2 | page background (`body{bg-paper}`) |
| `ink` DEFAULT | #191510 | body text, text on orange |
| `ink-2` | #46505C | secondary text (7.64:1 on paper) |
| `ink-3` | #7C8794 | tertiary text, chart ticks (3.40:1 on paper, 3.65:1 on white: below 4.5:1) |
| `line` | #E2DED2 | borders, dividers, chart grid |
| `red` DEFAULT | #B23A2E | error, destructive, NOT_FOUND |
| `red-50` | #FBEBE9 | |

Off-token hex found in components (should become tokens): `#8A640F` gold text (finance ageing summary), `#6B4E0F`, `#EE6F12`, `#0C1319` (sidebar gradient end), `#2A3A4C`, `#D8D3C5` (scrollbar), `#EDEAE0`/`#F6F4EE` (skeleton shimmer), `#FF9448`/`#EA6B17` (club season band gradient), recharts bar `#F47B20`, tick `#7C8794`, grid `#E2DED2`, plus the same brand hex repeated inline in the email template, QR code and OG cards.

Because the preset uses `extend`, Tailwind's default `green-600`, `red-700`, `blue-*` etc. still resolve. The `blue` tone used by `StatusPill`, `MetricTile` and `Avatar` is not a brand token.

### Contrast (WCAG 2.x, computed in this survey)

| Pair | Ratio | Result |
| --- | --- | --- |
| ink on orange | 6.66 | pass (why primary buttons use ink text) |
| white on orange | 2.73 | fail |
| navy on orange | 6.56 | pass |
| white on orange-600 | 3.64 | large text only |
| orange-700 on paper / white | 4.92 / 5.28 | pass |
| orange on paper | 2.54 | fail for text |
| ink-2 on paper / white | 7.64 / 8.20 | pass |
| ink-3 on white / paper / navy | 3.65 / 3.40 / 4.90 | fail on light, pass on navy |
| white on navy | 17.89 | pass |
| orange-300 on navy | 9.38 | pass |
| green on white | 6.56 | pass |
| red on white / on red-50 | 5.94 / 5.13 | pass |
| #8A640F on gold-50 / white | 5.04 / 5.37 | pass |
| gold on paper | 1.69 | fail for text |
| line on white / paper | 1.35 / 1.25 | fail 3:1 non-text contrast for control borders |
| ink on paper | 16.93 | pass |

### Typography

| Role | Family | Weights | Notes |
| --- | --- | --- | --- |
| UI and body (all apps) | IBM Plex Sans via `next/font/google`, CSS variable `--font-plex-sans`, `display: swap` | 400, 500, 600, 700 | Tailwind `sans` = `[var(--font-plex-sans), "IBM Plex Sans", system-ui, sans-serif]` |
| Display (club, site) | Bricolage Grotesque, variable `--font-display` (weight axis, no static list) | variable | Tailwind `display` family. `.display` on the site: letter-spacing -0.035em, line-height .95. `.outline-text` for outlined headings |
| Numerals | tabular | n/a | preset `fontFeatureSettings` tabular = `"tnum" 1, "lnum" 1`; `html{font-variant-numeric: tabular-nums}` in web and club, `lining-nums` in site |

Console size scale is arbitrary pixel values rather than a named scale: 11, 11.5, 12, 12.5, 13, 14, 15, 16 and 24 (page `h1` = 24px / 32px line, semibold). Site inputs are 16px (`inputCls`) to avoid iOS zoom. No fluid type scale.

### Radius, spacing and layout constants

| Token | Value | Where |
| --- | --- | --- |
| `rounded-card` | 8px | cards, panels |
| `rounded-control` | 6px | inputs, buttons (console) |
| site buttons / inputs | `rounded-full` / `rounded-xl` | `btn()` and `inputCls` in apps/site |
| Sidebar width | 240px (`lg` and up); drawer below 1024px | `shell-chrome.tsx` |
| Topbar height | `h-14` (56px) | `topbar.tsx` |
| Page padding | `px-6 py-6`, wrapper `pb-16` | dashboard pages |
| Console control heights | sm `h-7`, md `h-9`, lg `h-11`, icon `h-9`, icon-sm `h-7`; Input `h-9` | `button-variants.ts`, `form.tsx` |
| Site tap targets | md `min-h-11` (44px), lg `min-h-14`, inputs `min-h-12` | `bits.tsx`, `form-bits.tsx` |
| Site container | `max-w-7xl px-5 sm:px-8` | `Container` |
| Site header / club header | `h-[92px]` / `h-20` (80px) | headers |
| Scroll offset (site) | `scroll-padding-top: 10.5rem`, `scroll-behavior: smooth` | `apps/site/app/globals.css` |
| Breakpoints | Tailwind defaults; no custom `screens` in the preset | |

### Shadows

| Token | Value |
| --- | --- |
| `card` | `0 1px 2px rgba(16,24,32,.05), 0 6px 16px -8px rgba(16,24,32,.08)` |
| `card-hover` | `0 2px 4px rgba(16,24,32,.06), 0 16px 32px -12px rgba(16,24,32,.18)` |
| `hero` | `0 24px 48px -24px rgba(16,24,32,.6)` |
| `glow-orange` | `0 0 0 1px rgba(244,123,32,.28), 0 8px 24px -8px rgba(244,123,32,.4)` |
| `raised` | `0 4px 16px rgba(16,24,32,.10), 0 2px 4px rgba(16,24,32,.06)` |
| `popover` | `0 12px 32px rgba(16,24,32,.18)` |
| `inset-line` | `inset 0 0 0 1px #E2DED2` |

### Motion

| Name | Definition |
| --- | --- |
| `fade-in` | .18s ease-out |
| `slide-up` | .22s cubic-bezier(.16,1,.3,1) |
| `slide-in-right` | .22s cubic-bezier(.16,1,.3,1) (Sheet) |
| `shimmer` | 1.6s linear infinite, background-position -400px to 400px (Skeleton) |
| `pulse-dot` | 1.6s (StatusPill dot) |
| `count-flash` | .6s, colour #F47B20 to inherit (Kanban count change) |
| `fade-up` | .55s cubic-bezier(.16,1,.3,1) both (`.stagger` uses `animation-delay: calc(var(--stagger) * 55ms)`) |
| `ping-soft` | 2s cubic-bezier(0,0,.2,1) infinite |
| House easing | cubic-bezier(0.16, 1, 0.3, 1); transitions 150 / 200 / 300ms |
| framer Reveal (club) | 0.55s, 22px rise, viewport margin -80px, once |
| Site `[data-reveal]` | 0.7s, translateY 24px |

Every decorative animation on club and site is wrapped in `@media (prefers-reduced-motion: no-preference)`; the club root also sets framer `MotionConfig reducedMotion="user"` (`apps/club/app/providers.tsx`).

### CSS variables (the only runtime-themable tokens)

| Variable | Scope | Default |
| --- | --- | --- |
| `--accent` | site `:root`, overridden inline per edition | #f47b20 |
| `--on-accent` | same | #101820 |
| `--accent-text` | same | #b44c0c |
| `--accent-on-dark` | same | #ffa85c |
| `--accent-soft` | same | rgba(244,123,32,.14) |
| `--focus` | club sections: home-dark #ffa85c, home-orange #101820, home-paper #b44c0c | used by `.home-focus` (3px outline) |
| `--stagger` | web `.stagger` children | index set inline |
| `--font-plex-sans`, `--font-display` | root layouts | next/font |

## Theming mechanism

- Tokens are build-time Tailwind values, not CSS custom properties. Each app's `tailwind.config.ts` does `presets: [iswTailwindPreset]`, adds `content` globs (including `../../packages/ui/src/**`) and `tailwindcss-animate`. The site additionally maps `colors.accent` to the five CSS variables.
- Base CSS is `packages/ui/src/styles.css` (tabular numerals, `body{bg-paper text-ink antialiased}`, `::selection` orange-200, thin #d8d3c5 scrollbar, `.tricolor-rule`). `apps/web/app/globals.css` and `apps/club/app/globals.css` duplicate it instead of importing `@isw/ui/styles.css`.
- Per-edition accent (the only live theming): `apps/site/src/lib/accent.ts` `accentTokens(hex)` computes `--on-accent` (ink #101820 or white, whichever has more contrast), `--accent-text` (darkened until at least 4.5:1 on paper), `--accent-on-dark` (lightened until at least 4.5:1 on navy) and `--accent-soft` (rgba .14), and `accentStyle` is applied as an inline `style` on the microsite wrapper. An invalid string falls back to `BRAND_ORANGE`. Results from running it in this survey:

| Input | accentText | onAccent | accentOnDark |
| --- | --- | --- | --- |
| #F47B20 | #a45820 | #101820 | #f47b20 |
| #176B3A | n/a | #FFFFFF | #51906b |
| #1E88E5 | #1b72be | n/a | n/a |
| #FFD400 | #7c6d12 | n/a | n/a |
| #000000 | n/a | #FFFFFF | #8c8c8c |

- Dark mode: none. The preset declares `darkMode: ["class"]` but there are zero `dark:` utilities, no `next-themes`, no `prefers-color-scheme` and no `color-scheme` anywhere. Dark surfaces (sidebar, heroes) are fixed navy sections, not a theme.
- Re-skinning path today: edit the colour block in the preset (all apps follow), and set a hex in the CMS for per-edition accents. A second brand or dark mode would need a semantic alias layer (see Module notes).

## Component inventory (a table)

`@isw/ui` (`packages/ui/src/components/*.tsx`, 24 components; exports via `src/index.ts`, plus `./errors`, `./styles.css`, `./tailwind-preset`):

| Component | File | Variants / props | States and a11y |
| --- | --- | --- | --- |
| Button, buttonVariants | `button.tsx`, `button-variants.ts` | variant primary (orange gradient, ink text), secondary, dark, ghost, destructive, outlineDestructive, link; size sm/md/lg/icon/icon-sm; `loading`; `asChild` | spinner via Loader2; `buttonVariants` is server-safe (no "use client") |
| Card | `card.tsx` | `interactive` hover lift; Header, Title (`as` h2/h3/h4), Description, Content, Footer | `motion-reduce` aware |
| StatusPill, GateHealthDot | `status-pill.tsx` | tone neutral/orange/green/red/gold/navy/blue; `dot`; `pulse`; `health` RED/AMBER/GREEN | pulse is a still dot under reduced motion |
| Dialog | `dialog.tsx` | size sm/md/lg; Header/Title/Description/Body/Footer | returns focus (`useReturnFocus`) |
| Sheet | `sheet.tsx` | right panel width sm/md/lg/xl | the "no modal stacking" surface |
| Tabs | `tabs.tsx` | 2px orange underline on active | Radix keyboard model |
| Tooltip, SimpleTooltip | `tooltip.tsx` | navy tooltip | |
| Toaster | `toast.tsx` | sonner, bottom-right, `!` class overrides, orange action button | |
| Popover, DropdownMenu | `popover.tsx`, `dropdown-menu.tsx` | destructive item, checkbox item | |
| Select | `select.tsx` | Radix select | |
| Input, Textarea, Label, FieldError, FieldHint, Checkbox, Switch | `form.tsx` | Input `h-9`; Label shows required asterisk | `border-line` borders (1.35:1) |
| Avatar | `avatar.tsx` | hash-picked palette, initials fallback | decorative `aria-hidden` |
| Skeleton | `skeleton.tsx` | shimmer #EDEAE0 / #F6F4EE | |
| ScrollArea | `scroll-area.tsx` | | |
| EmptyState | `empty-state.tsx` | icon, title, description, action; dashed border | |
| PageHeader | `page-header.tsx` | eyebrow, title, description, breadcrumb, primaryAction, secondary, tabs | h1 24px/32 semibold |
| MetricTile | `metric-tile.tsx` | variant plain/card; size sm/md/lg; accent orange/green/navy/gold/red/blue; delta + deltaTone; provenance; notCaptured; progress | tooltip with definition/formula/source/as-of; `role=progressbar` |
| DataTable | `data-table.tsx` | columns, data, onRowClick, isLoading, emptyTitle/Description/Action, defaultVisibleCount, getRowId, stickyHeader | Columns menu, keyboard row activation, skeleton rows, card list below `sm` |
| Pagination | `pagination.tsx` | page, pageSize, total, hrefForPage, linkAs, itemLabel | server-friendly links, `aria-live` status |
| KanbanBoard, KanbanColumn, KanbanCard | `kanban.tsx` | | edge fades, drop highlight, count flash, `role=group`; cards open on Enter/Space; drag is mouse only |
| CommandPaletteShell, CommandGroup, CommandItem, CommandEmpty | `command-palette.tsx` | open, onOpenChange, placeholder, value | Cmd/Ctrl+K, 150ms exit animation, aria-modal, Tab trap, focus return, `shouldFilter=false` |
| Logo | `logo.tsx` | size | ImageKit URL at 2x with inline SVG tricolor fallback on error |
| cn, format helpers, errors, useReturnFocus | `lib/*.ts` | | see Module inventory |

Console app components (`apps/web/components`):

| Component | File | Notes |
| --- | --- | --- |
| ShellChrome, Sidebar, Topbar | `shell/shell-chrome.tsx`, `sidebar.tsx`, `topbar.tsx` | drawer below 1024px with `inert` behind; closes on Cmd+K and when viewport grows past 1024px; sidebar gradient `linear-gradient(180deg,#101820,#0c1319)`, dot grid, orange blur glow, tricolor rule, active bar with glow, "Press K" hint |
| CommandPaletteProvider | `shell/command-palette-provider.tsx` | role-filtered Actions plus entity search |
| PageSkeleton, EditionNotFound | `shell/page-skeleton.tsx`, `edition-not-found.tsx` | `role=status aria-busy` |
| TodaySection | `today/today-section.tsx` | tone bar red/gold/neutral, urgent tint, count pill, stagger, green-check empty state |
| LoginForm | `auth/login-form.tsx` | magic link, Google, demo passcode in sessionStorage |
| ScannerClient, LiveCounterClient, DelegateList | `delegates/*` | see UX patterns |
| PipelineBoard, DealQuickViewSheet | `sponsorship/*` | optimistic kanban |
| EditionTabStrip, FinanceTabStrip, VendorsTabStrip, ClubCardTabStrip | `editions/`, `finance/`, `vendors/`, `club/` | four copies of one idea |
| ImpactMetricGrid, PublishBanner | `impact/*` | grouped MetricTiles |
| AgeingSummary | `finance/ageing-summary.tsx` | per-currency buckets, off-token #8a640f |
| StarPicker | `fund-connect/star-picker.tsx` | rating input |
| CommsModeBanner | `comms/comms-mode-banner.tsx` | Live / Simulated / Not set up pills |
| CohortRetentionChart | `club/cohort-chart.tsx` | only recharts use |
| GuideSearch | `guide/guide-search.tsx` | searchable guide |
| PortalLinkExpired | `shared/portal-link-expired.tsx` | expired token state |

Member app components (`apps/club/src/components`): SiteHeader/SiteFooter, AuthSplitShell, LoginForm, Hero, Benefits, HowItWorks, Tiers, SeasonBand, FinalCta, JoinBar, MemberCard, Art (Rings, Emblem, TricolorSeam), Photo, CardFace, JoinForm, JoinSuccess, PaymentPending, LegalDocument, Markdown, Reveal/Stagger/StaggerItem, ConsentToggles, DeleteMyData, AutoRenewToggle, DirectoryToggle, RenewButton, Desk lookup (partner desk), Push toggle, Wallet buttons.

Marketing site components (`apps/site/src/components`): `ui/bits.tsx` (btn, Eyebrow, SectionHeading, Container, EmptyBlock, StatusBadge), PageHero + Steps, form-bits (inputCls, Field), forms/form-parts (Honeypot, SubmitButton, FormAlert, SentPanel, OfflinePanel, AgreeBox, useIdempotencyKey), Reveal, CountUp, Countdown, Marquee, Photo, VideoEmbed, JsonLd, SiteHeader, MobileNav, SiteFooter, microsite (MicrositeHero, MiniNav, Section, Agenda, SpeakerGrid, Tickets, HeroTicketCard, StickyTicketBar, SponsorsBlock, VenueBlock, Gallery, RecapBlock, Faq, EditionActions), home (sections, extras, words), city (Skyline, SkyDrift, CitySection), toolkit (tools, DpiitChecker, SchemeFinder), contact/pitch/sponsor/nomination forms, LegalPage, press-views.

## Layouts and page templates

Console (`apps/web`):

- Dashboard layout (`app/(dashboard)/layout.tsx`): server-checks the session, redirects to `/login`, passes role label to `ShellChrome`. Metadata title "ISW OS" appears only inside staff sessions; the root layout's default title is the public name so portal pages do not expose "ISW OS".
- Page recipe: `requireRole(STAFF_ROLES)`, then `<div className="pb-16"><PageHeader .../><div className="px-6 py-6">...</div></div>`; for example `leadership/page.tsx` (PageHeader + Tabs with `?tab=`, `?week=`, `?month=` search params).
- List page (`leads/(list)/page.tsx`): filters (`status`, `source`, `audienceSegment`, `campaign`, `page`) come from `searchParams`, rendered as DataTable plus `Pagination`; `loading.tsx` is a one-line re-export of `PageSkeleton`.
- Detail page (`editions/[id]/page.tsx`, 561 lines): PageHeader with breadcrumb and `EditionTabStrip`; sponsorship deals open a right Sheet (`DealQuickViewSheet`).
- Today (`today/page.tsx`): greeting by IST day-part, role-specific `TodaySection` cards, pinned saved views.
- Forbidden and not-found states: `app/(dashboard)/forbidden.tsx`, `EditionNotFound`.
- Auth (`app/(auth)/layout.tsx`): split screen, navy brand panel (dot pattern, blurred orange and green orbs, headline "One system of record for every edition, sponsor and founder.") and paper form panel; `lg:grid-cols-[1.05fr_1fr]`.
- Full-screen operational views: live counter (navy, projector), scanner (mobile, offline).
- Public token portals (no login, mobile first): `app/badge/[qrToken]`, `app/agenda`, `app/agenda/me/[qrToken]`, `app/recap/[qrToken]`, `app/survey/[token]`, `app/investor/[token]`, `app/exec/*`; print pages `app/impact/{editions,season,sponsors}/.../print` (`break-inside-avoid`, 3-column grid).

Member app (`apps/club`): `app/page.tsx` landing (Hero, Benefits, HowItWorks, Tiers, SeasonBand, FinalCta plus phone-only JoinBar); `join` and `join/return`; `login`, `login/confirm`, `verify-request`; `card`; `directory`; `profile`; `partner` (partner desk); `v/[token]` (public card verification); `(legal)/{terms,privacy,refunds,contact}`; `error.tsx`, `global-error.tsx`, `not-found.tsx`; static `opengraph-image.png`.

Marketing site (`apps/site/app`): home; `editions` index and `editions/[slug]` microsite (+ `calendar.ics`, `opengraph-image.tsx`); `tickets/thanks`; `sponsor`; `awards`; `pitch`; `press`; `contact`; `blog` and `blog/[slug]`; `code-of-conduct`; `privacy`, `terms`, `refunds`; `toolkit` (`[tool]`, `glossary`, `government-schemes` with `[slug]` and `state/[state]`); `llms.txt`, `llms-full.txt`, `sitemap.ts`, `robots.ts`; `error.tsx`, `global-error.tsx`, `not-found.tsx`. Root layout adds a skip-to-content link, `<main id="main">`, `viewport.themeColor "#101820"`.

Non-page templates: branded email (560px card, paper background, navy header with 28px logo, 5px tricolor row, preheader, unsubscribe, plain-text twin), OG card 1200x630 (tricolor bar 18px), attendee share card 1080x1080, member card face with QR.

## UX patterns

- Command palette: Cmd/Ctrl+K from anywhere in the console; Actions list filtered by role; entity search from two letters across editions, organisations, people, deals and registrations (top five each; deals only for Super Admin, Partnerships, Finance).
- Optimistic UI with honest rollback: `pipeline-board.tsx` moves a deal immediately, reverts and toasts on failure; SIGN and LOST ask for confirmation.
- No modal stacking: detail in a right `Sheet`, one `Dialog` for confirmations.
- Progressive disclosure: `DataTable defaultVisibleCount` with Columns menu; mobile card list under `sm`.
- Provenance and honesty about data: `MetricTile` provenance tooltip; "Not captured" never zero; per-currency totals via `sumByCurrency`, never blended; AED hidden as an em dash.
- Loading and empty: `PageSkeleton` (`role=status`, `aria-busy`) with a documented rule on where `loading.tsx` may live so 404s stay real; `EmptyState` with an action; dashed border.
- Plain-language errors: `describeError` / `withUserFacingErrors` (message carried in the error `digest` so it survives Next.js production redaction); sign-in errors mapped by `signInErrorMessage`; enumeration-safe "If X has an account..." wording.
- Offline-first field tool: scanner keeps an IndexedDB queue and a downloaded roster, a service worker caches the shell and decoder, haptics `[60,40,60]` / `40` / `[200,80,200]`, `aria-live="polite"` result banner and `role="alert"` for not-saved. Banner states: pending, not-saved, local-duplicate, SUCCESS (green), DUPLICATE (gold), NOT_FOUND (red), LOCKED, TICKET_VOID.
- Wall display resilience: live counter polls every 8s with a 7s abort and shows "Connection lost" with last known values.
- URL as state: `?tab=` for tab strips (server rendered), `?owner=` on the pipeline via `history.replaceState`, list filters in `searchParams`, pagination as links.
- Forms: club uses react-hook-form + zod with `noValidate`, `aria-invalid`/`aria-describedby`, server errors via `setError` with `shouldFocus`, consents never pre-ticked, legal links open in a new tab with sr-only text. Site uses server actions with an idempotency key, a honeypot field (`isw_leave_empty`), `useFormStatus`, an `OfflinePanel` when the backend is down.
- Accessibility baseline: 3px `:focus-visible` outlines (accent-text on light, accent-on-dark on `.on-dark`), skip link, landmarks, `inert` on the page behind the mobile drawer, 44px minimum targets on public pages, `aria-hidden` on decorative art, `role=timer` on the countdown, reduced-motion gating everywhere. Axe WCAG 2.1 A/AA runs on every public page.
- Scroll reveals never hide content: site `Reveal` arms its hidden state only below the fold and not under reduced motion; `CountUp` ships the final number in markup.
- Mobile conversion aids: sticky bottom "Join as a Founder" bar (hides over hero, final CTA and footer, respects safe-area inset), sticky ticket bar on microsites, transparent-over-hero header.
- Privacy defaults: `youtube-nocookie` click-to-load video, no mailto or email address on public site pages, signed expiring portal links, `PortalLinkExpired` state.
- Time honesty: IST display default in the console; microsite agenda shows a timezone caption.

## Content and copy

Voice: plain, direct, second person, Indian/British-English spelling (organisation, programme). The staff guide (`apps/web/lib/guide/types.ts`) states the writing rule: "name buttons and fields exactly as they read on screen"; sections are summary, tour, tasks (imperative headings such as "Move a deal to Signed"), tips and "careful" notes for irreversible or money-moving actions. Guide text is hand-written from the code and says so ("If the code changes, change the text here too").

Rules enforced in code or tests:

- Public site: no em dash in tool copy and never the string "ISW OS" (`apps/site/e2e/founder-resources.spec.ts`); no `mailto:` and no email address on public pages (`site-pages.spec.ts`); legal pages never invent an operator name; the schemes directory carries a `SCHEMES_VERIFIED_ON` date ("keep it true" rule in `apps/site/README.md`).
- Em-dash audit: public site content and components contain essentially none (only 3 code comments), the staff console components contain about 783 and the member app about 38, so the "no em dash" rule is site-only in practice.
- Public pages do not name the internal product: the root layout's default title is the public name; social card still says "ISW OS" (documented gap).

Representative strings (verbatim from source): "Not captured"; "No results. Try a different search."; "Connection lost, showing last known values" (live counter); "Scanned, syncing..." and "Saved on this device, checks in when you're back online" (scanner, with dashes in source); "Our form is offline right now. Please try again in a little while." (`FORM_OFFLINE`); "You're in, welcome to ISW Club." toast (dash in source); "Sample card." caption; "Opening soon" tier cards; "One system of record for every edition, sponsor and founder."

Externalisation: all marketing copy and structured content for the site lives in `apps/site/src/content/*` (`site.ts` exports SEASON_ONE, PLAN, CONTACT, IMAGES, HOME, EDITION incl. nav labels and empty-state copy and FAQ, FORM_OFFLINE, FOOTER, SPONSOR_PAGE, AWARDS_PAGE, PITCH_PAGE, CONTACT_PAGE; also cities, tools, glossary, press, legal, templates, dpiit, schemes). Console and club copy is inline in components. AI prompts (`packages/ai/prompts`) contain no tone rules beyond "plain, professional tone" (inbox triage) and "never state a metric marked 'not captured' as if it were known" (impact narrative).

## Localisation

- Language: English only. PRD: "English only in 1a; copy externalised for later". No i18n library, no message catalogs, no locale routing, no RTL handling. `html lang="en"`; OpenGraph `locale: en_IN`.
- Numbers and currency: `formatNumber` en-IN; compact Indian notation (K / L / Cr) and compact standard (K / M / B / T) in `formatMoney(..., {compact:true})`; formatting built on `toFixed` so server and client render identically (avoids hydration mismatch). Money is stored in minor units with an ISO currency. INR primary (Razorpay), other currencies via Stripe; `HIDDEN_CURRENCIES = ["AED"]` renders an em dash; per-currency sums via `sumByCurrency` / `formatMoneyByCurrency` ("₹1.2Cr · $450K").
- Time: `DISPLAY_TIME_ZONE = "Asia/Kolkata"` in `@isw/ui`; relative time helper; site edition dates use `EDITION_DATE_ZONE = "UTC"` with explicit timezone math (`editionStartInstant`, `zoneLabel`) and a "21-23 Aug 2026" range format; microsite agenda carries a timezone caption.
- Phone: E.164 normalisation per app (`apps/club/src/lib/phone.ts` `toE164`, `E164_PATTERN`; `apps/site/src/lib/phone.ts` `toInternationalPhone`, `looksLikePhone`), WhatsApp number placeholder in India format.
- Content that is regional by nature: government schemes by state, DPIIT checker, Indian numbering, GST and legal text; these are content packages, not translatable resources.

## Inconsistencies

1. No dark mode although `darkMode: ["class"]` is configured; zero `dark:` usages.
2. Tokens are brand-named hex literals with no semantic layer (no success/warning/danger/info/surface/border aliases, no CSS variables except the site accent); `green`/`red`/`gold` are partial ramps merged with Tailwind defaults, and `blue` is used in three components but is not a brand token.
3. Base CSS is triplicated: `packages/ui/src/styles.css`, `apps/web/app/globals.css`, `apps/club/app/globals.css` repeat the same rules instead of importing `@isw/ui/styles.css`; `tricolor-rule` is defined in three places.
4. Two button systems: `buttonVariants` (6px control radius, h-7/9/11) in `@isw/ui` and `btn()` (pill, `min-h-11`/`min-h-14`) on the site.
5. Two input systems: `Input` (`h-9`, 13px, `border-line`) versus site `inputCls` (`min-h-12`, 16px, `border-ink/30`).
6. Form control borders in `packages/ui` use `border-line` (1.35:1 on white), below the 3:1 non-text contrast target; the site's stronger border shows it is known on one side only.
7. `ink-3` (#7C8794) used for text is 3.40:1 on paper and 3.65:1 on white; code comments acknowledge it.
8. Hard-coded hex duplicates tokens in components (`#8a640f`, `#6b4e0f`, `#EE6F12`, `#0c1319`, `#2a3a4c`, `#d8d3c5`, `#EDEAE0`, chart colours, email/QR/OG cards).
9. The `--accent-text` default in `:root` (#b44c0c) differs from what `accentTokens("#F47B20")` computes (#a45820), so a page without the inline style and a page with the brand orange accent render different text colours.
10. `packages/ui/package.json` does not declare `@tanstack/react-table` or `sonner` although `data-table.tsx` and `toast.tsx` import them; it declares `@radix-ui/react-toast` which is not used by `toast.tsx`.
11. Numerals: `tabular-nums` on html in web and club, `lining-nums` on the site.
12. Console type scale is arbitrary px values (11, 11.5, 12, 12.5, 13, 14, 15, 16, 24) rather than named steps.
13. Tab strip markup is copied four times (`EditionTabStrip`, `FinanceTabStrip`, `VendorsTabStrip`, `ClubCardTabStrip`) while `Tabs` in `@isw/ui` is client-only.
14. Tailwind classes that do not exist in the default scale are used (for example `h-4.5 w-4.5` on the topbar Menu icon and sidebar icons), so they silently do nothing.
15. Kanban drag and drop is mouse-only; keyboard users can open a card but cannot move it between stages.
16. `Logo` and some `Avatar` images depend on an external ImageKit URL (`ik.imagekit.io/o3events/...`) with only the logo having an SVG fallback.
17. OG and share cards use the built-in typeface, not IBM Plex Sans, and the attendee share card is branded "ISW OS"/"isw.os" despite the public-name rule.
18. Copy rules differ by app: the site avoids em dashes and `mailto`, the console and club use em dashes freely (783 and 38 occurrences).
19. 35 of 62 empty states explain but do not offer the action that fills them (`docs/prd-conformance.md` S3.1-6) despite the "never a blank screen" principle.
20. Copy is inline in console and club components (not externalised), contradicting the PRD statement that copy is externalised for later translation.
21. Only one chart exists (cohort bar chart) with its own hex colours: no shared chart palette, axis, tooltip or legend components.
22. Motion: the site and club ship large bespoke motion libraries (marquee, kenburns, tilt-card, draw-line, home-rise/float) that are not tokenised; only the preset keyframes are.

## Module inventory (a table)

| id | category | paths | reuse | maturity | coupling | effort |
| --- | --- | --- | --- | --- | --- | --- |
| `isw-tailwind-preset` | design-tokens-theme | `packages/ui/tailwind-preset.ts`<br>`packages/ui/src/styles.css`<br>`apps/web/tailwind.config.ts`<br>`apps/club/tailwind.config.ts`<br>`apps/site/tailwind.config.ts` | 5 | 4 | medium | S |
| `edition-accent-derivation` | design-tokens-theme | `apps/site/src/lib/accent.ts`<br>`apps/site/app/globals.css`<br>`apps/site/tailwind.config.ts` | 4 | 4 | low | S |
| `brand-motifs-and-textures` | design-tokens-theme | `packages/ui/src/styles.css`<br>`apps/web/app/globals.css`<br>`apps/club/app/globals.css`<br>`apps/site/app/globals.css`<br>`apps/site/public/img/ht`<br>`apps/club/src/components/home/art.tsx`<br>`packages/ui/src/components/logo.tsx` | 2 | 3 | high | S |
| `motion-keyframes-and-reduced-motion-css` | design-tokens-theme | `packages/ui/tailwind-preset.ts`<br>`apps/site/app/globals.css`<br>`apps/club/app/globals.css`<br>`apps/web/app/globals.css` | 4 | 4 | low | S |
| `ui-button-cva` | ui-component | `packages/ui/src/components/button-variants.ts`<br>`packages/ui/src/components/button.tsx` | 5 | 5 | low | S |
| `ui-overlay-primitives` | ui-component | `packages/ui/src/components/dialog.tsx`<br>`packages/ui/src/components/sheet.tsx`<br>`packages/ui/src/components/popover.tsx`<br>`packages/ui/src/components/dropdown-menu.tsx`<br>`packages/ui/src/components/tooltip.tsx`<br>`packages/ui/src/components/select.tsx`<br>`packages/ui/src/components/tabs.tsx`<br>`packages/ui/src/components/scroll-area.tsx`<br>`packages/ui/src/lib/use-return-focus.ts` | 5 | 4 | low | S |
| `ui-toast-sonner` | ui-component | `packages/ui/src/components/toast.tsx` | 4 | 4 | low | S |
| `ui-form-controls` | ui-component | `packages/ui/src/components/form.tsx` | 5 | 3 | low | S |
| `ui-surface-kit` | ui-component | `packages/ui/src/components/card.tsx`<br>`packages/ui/src/components/skeleton.tsx`<br>`packages/ui/src/components/empty-state.tsx`<br>`packages/ui/src/components/avatar.tsx` | 5 | 4 | low | S |
| `ui-status-pill` | ui-component | `packages/ui/src/components/status-pill.tsx` | 4 | 4 | low | S |
| `ui-data-table` | ui-component | `packages/ui/src/components/data-table.tsx` | 5 | 4 | medium | M |
| `ui-pagination` | ui-component | `packages/ui/src/components/pagination.tsx` | 4 | 4 | low | S |
| `ui-kanban-board` | ui-component | `packages/ui/src/components/kanban.tsx` | 4 | 3 | low | M |
| `ui-command-palette` | ui-component | `packages/ui/src/components/command-palette.tsx`<br>`apps/web/components/shell/command-palette-provider.tsx` | 5 | 4 | low | S |
| `site-ui-bits` | ui-component | `apps/site/src/components/ui/bits.tsx`<br>`apps/site/src/components/ui/page-hero.tsx` | 4 | 4 | low | S |
| `site-safe-motion-primitives` | ui-component | `apps/site/src/components/ui/reveal.tsx`<br>`apps/site/src/components/ui/count-up.tsx`<br>`apps/site/src/components/ui/countdown.tsx`<br>`apps/site/src/components/ui/marquee.tsx` | 5 | 4 | low | S |
| `framer-motion-reveal-stagger` | ui-component | `apps/club/src/components/motion/reveal.tsx`<br>`apps/club/app/providers.tsx` | 4 | 4 | low | S |
| `site-media-facades` | ui-component | `apps/site/src/components/ui/photo.tsx`<br>`apps/site/src/components/ui/video-embed.tsx`<br>`apps/club/src/components/home/photo.tsx` | 4 | 4 | low | S |
| `sticky-mobile-cta-bars` | ui-component | `apps/club/src/components/home/join-bar.tsx`<br>`apps/site/src/components/microsite/blocks.tsx` | 4 | 3 | low | S |
| `tab-strip-url-state` | ui-component | `apps/web/components/editions/edition-tab-strip.tsx`<br>`apps/web/components/finance/finance-tab-strip.tsx`<br>`apps/web/components/vendors/vendors-tab-strip.tsx`<br>`apps/web/components/club/club-card-tab-strip.tsx` | 3 | 2 | low | S |
| `ui-page-header` | layout-page-template | `packages/ui/src/components/page-header.tsx` | 5 | 4 | low | S |
| `console-app-shell` | app-shell-desktop-mobile | `apps/web/components/shell/shell-chrome.tsx`<br>`apps/web/components/shell/sidebar.tsx`<br>`apps/web/components/shell/topbar.tsx`<br>`apps/web/lib/nav-config.ts`<br>`apps/web/lib/role-labels.ts`<br>`apps/web/app/(dashboard)/layout.tsx` | 5 | 4 | medium | M |
| `auth-split-layout` | layout-page-template | `apps/web/app/(auth)/layout.tsx`<br>`apps/web/components/auth/login-form.tsx`<br>`apps/club/src/components/layout/auth-split-shell.tsx`<br>`apps/club/src/components/auth/login-form.tsx`<br>`apps/club/src/components/auth/sign-in-errors.ts` | 4 | 4 | medium | M |
| `console-page-templates` | layout-page-template | `apps/web/components/shell/page-skeleton.tsx`<br>`apps/web/components/shell/edition-not-found.tsx`<br>`apps/web/app/(dashboard)/forbidden.tsx`<br>`apps/web/app/(dashboard)/leads/(list)/page.tsx`<br>`apps/web/app/(dashboard)/leadership/page.tsx` | 4 | 4 | medium | S |
| `today-view-cards` | layout-page-template | `apps/web/components/today/today-section.tsx`<br>`apps/web/app/(dashboard)/today/page.tsx`<br>`apps/web/lib/getting-started.ts`<br>`apps/web/app/(dashboard)/admin/getting-started.tsx` | 3 | 3 | high | M |
| `site-marketing-shell` | layout-page-template | `apps/site/app/layout.tsx`<br>`apps/site/src/components/layout/site-header.tsx`<br>`apps/site/src/components/layout/mobile-nav.tsx`<br>`apps/site/src/components/layout/site-footer.tsx` | 5 | 4 | medium | M |
| `club-site-shell` | layout-page-template | `apps/club/src/components/layout/site-header.tsx`<br>`apps/club/src/components/layout/site-footer.tsx`<br>`apps/club/app/layout.tsx` | 4 | 4 | medium | M |
| `event-microsite-sections` | layout-page-template | `apps/site/src/components/microsite/landing.tsx`<br>`apps/site/src/components/microsite/sections.tsx`<br>`apps/site/src/components/microsite/agenda.tsx`<br>`apps/site/src/components/microsite/speakers.tsx`<br>`apps/site/src/components/microsite/tickets.tsx`<br>`apps/site/src/components/microsite/mini-nav.tsx`<br>`apps/site/src/components/microsite/blocks.tsx`<br>`apps/site/src/components/microsite/edition-actions.tsx`<br>`apps/site/src/components/city/skyline.tsx`<br>`apps/site/app/editions/[slug]/page.tsx` | 3 | 4 | high | L |
| `public-token-portal-pages` | layout-page-template | `apps/web/app/badge/[qrToken]/page.tsx`<br>`apps/web/app/agenda/me/[qrToken]/page.tsx`<br>`apps/web/app/recap/[qrToken]/page.tsx`<br>`apps/web/components/shared/portal-link-expired.tsx`<br>`apps/web/lib/qr.ts` | 3 | 3 | high | M |
| `site-home-marketing-sections` | content-seo-marketing | `apps/site/src/components/home/sections.tsx`<br>`apps/site/src/components/home/extras.tsx`<br>`apps/site/src/components/home/words.ts` | 3 | 4 | high | M |
| `site-form-kit` | forms-validation | `apps/site/src/components/ui/form-bits.tsx`<br>`apps/site/src/components/forms/form-parts.tsx`<br>`apps/site/src/lib/form-state.ts`<br>`apps/site/src/components/contact/contact-form.tsx` | 5 | 5 | low | S |
| `club-join-form` | forms-validation | `apps/club/src/components/join/join-form.tsx`<br>`apps/club/src/components/join/join-success.tsx`<br>`apps/club/src/components/join/payment-pending.tsx`<br>`apps/club/src/lib/phone.ts` | 4 | 4 | high | M |
| `error-humaniser` | forms-validation | `packages/ui/src/lib/errors.ts` | 5 | 4 | low | S |
| `metric-tile-provenance` | analytics-reporting | `packages/ui/src/components/metric-tile.tsx` | 4 | 4 | low | S |
| `impact-metric-grid-print` | analytics-reporting | `apps/web/components/impact/metric-grid.tsx`<br>`apps/web/components/impact/publish-banner.tsx`<br>`apps/web/app/impact/editions/[id]/print/page.tsx`<br>`apps/web/app/impact/season/[id]/print/page.tsx`<br>`apps/web/app/impact/sponsors/[organisationId]/print/page.tsx` | 3 | 3 | high | M |
| `cohort-bar-chart` | analytics-reporting | `apps/web/components/club/cohort-chart.tsx`<br>`apps/web/components/club/cohort-chart-loader.tsx` | 2 | 2 | high | S |
| `site-copy-externalisation` | content-seo-marketing | `apps/site/src/content/site.ts`<br>`apps/site/src/content/cities.ts`<br>`apps/site/src/content/tools.ts`<br>`apps/site/src/content/glossary.ts`<br>`apps/site/src/content/press.ts`<br>`apps/site/src/content/legal.ts` | 4 | 4 | low | S |
| `seo-jsonld-sitemap-llms-ics` | content-seo-marketing | `apps/site/src/components/ui/json-ld.tsx`<br>`apps/site/src/lib/llms.ts`<br>`apps/site/src/lib/calendar.ts`<br>`apps/site/app/sitemap.ts`<br>`apps/site/app/robots.ts`<br>`apps/site/app/llms.txt/route.ts`<br>`apps/site/app/llms-full.txt/route.ts`<br>`apps/site/app/editions/[slug]/calendar.ics/route.ts` | 5 | 4 | medium | M |
| `og-share-card-renderers` | content-seo-marketing | `apps/site/src/lib/share-card.tsx`<br>`apps/site/app/opengraph-image.tsx`<br>`apps/site/app/editions/[slug]/opengraph-image.tsx`<br>`apps/web/app/api/social-card/[qrToken]/route.ts`<br>`apps/club/app/opengraph-image.png` | 4 | 3 | medium | M |
| `club-editorial-landing` | content-seo-marketing | `apps/club/src/components/home/hero.tsx`<br>`apps/club/src/components/home/benefits.tsx`<br>`apps/club/src/components/home/how-it-works.tsx`<br>`apps/club/src/components/home/tiers.tsx`<br>`apps/club/src/components/home/season-band.tsx`<br>`apps/club/src/components/home/final-cta.tsx`<br>`apps/club/src/components/home/art.tsx`<br>`apps/club/app/page.tsx` | 3 | 4 | high | L |
| `legal-document-templates` | content-seo-marketing | `apps/club/src/components/legal/legal-document.tsx`<br>`apps/club/src/components/legal/markdown.tsx`<br>`apps/club/content/legal/refunds.md`<br>`apps/club/app/(legal)/privacy/page.tsx`<br>`apps/site/src/components/legal/legal-page.tsx`<br>`apps/site/src/content/legal.ts` | 4 | 3 | medium | M |
| `in-app-staff-guide` | admin-console | `apps/web/lib/guide/types.ts`<br>`apps/web/lib/guide/content-basics.ts`<br>`apps/web/lib/guide/content-season.ts`<br>`apps/web/lib/guide/content-money.ts`<br>`apps/web/lib/guide/content-club-admin.ts`<br>`apps/web/components/guide/guide-search.tsx`<br>`apps/web/app/(dashboard)/guide/page.tsx`<br>`apps/web/public/guide` | 3 | 4 | high | M |
| `branded-email-shell` | messaging-notifications | `apps/web/lib/comms/email-template.ts`<br>`apps/web/lib/comms/email-template-legal.ts`<br>`apps/club/src/lib/comms/email-footer.ts` | 4 | 4 | medium | S |
| `offline-first-scanner-ui` | domain-vertical | `apps/web/components/delegates/scanner-client.tsx`<br>`apps/web/components/delegates/scan-db.ts`<br>`apps/web/components/delegates/qr-detector.ts`<br>`apps/web/public/sw.js`<br>`apps/web/public/scanner-decoder` | 3 | 4 | high | L |
| `live-counter-display` | realtime-sync | `apps/web/components/delegates/live-counter-client.tsx`<br>`apps/web/app/api/delegates/live-counter/route.ts` | 3 | 3 | high | S |
| `member-card-face` | domain-vertical | `apps/club/src/components/card/card-face.tsx`<br>`apps/club/src/components/home/member-card.tsx`<br>`apps/club/app/card/page.tsx` | 3 | 3 | high | M |
| `founder-toolkit-calculators` | domain-vertical | `apps/site/src/components/toolkit`<br>`apps/site/src/content/tools.ts`<br>`apps/site/src/content/schemes.ts`<br>`apps/site/src/content/dpiit.ts`<br>`apps/site/app/toolkit` | 2 | 3 | medium | M |
| `pipeline-board-optimistic-move` | domain-vertical | `apps/web/components/sponsorship/pipeline-board.tsx`<br>`apps/web/components/sponsorship/deal-quick-view-sheet.tsx` | 3 | 3 | high | M |
| `locale-india-formatters` | other | `packages/ui/src/lib/format.ts`<br>`apps/site/src/lib/format.ts`<br>`apps/site/src/lib/phone.ts`<br>`apps/club/src/lib/phone.ts` | 4 | 4 | low | S |
| `a11y-axe-e2e-harness` | testing-qa | `apps/site/e2e/a11y.spec.ts`<br>`apps/site/e2e/helpers.ts`<br>`apps/web/playwright.a11y.config.ts`<br>`apps/web/tests/e2e/a11y-public-forms.spec.ts` | 5 | 4 | low | S |
| `copy-and-layout-guard-specs` | testing-qa | `apps/site/e2e/founder-resources.spec.ts`<br>`apps/site/e2e/site-pages.spec.ts`<br>`apps/site/e2e/mock-api`<br>`apps/site/scripts/dev-mock.mjs`<br>`apps/site/scripts/screenshots.mjs` | 4 | 4 | low | S |

Scores: reuse and maturity are 1-5 (5 = best); coupling is how tied the module is to ISW's domain or brand; effort is the work to lift it into a generic module (S, M, L). Summaries, interfaces and parameterisation points per module are in `experience.json`.

## Module notes

Extraction tiers for the Foundry build:

- Tier 1, lift nearly as-is (low coupling, mature): `isw-tailwind-preset`, `ui-button-cva`, `ui-overlay-primitives`, `ui-toast-sonner`, `ui-surface-kit`, `ui-status-pill`, `ui-page-header`, `ui-pagination`, `ui-command-palette` (shell only), `error-humaniser`, `locale-india-formatters`, `site-form-kit`, `site-safe-motion-primitives`, `site-media-facades`, `framer-motion-reveal-stagger`, `seo-jsonld-sitemap-llms-ics`, `a11y-axe-e2e-harness`, `copy-and-layout-guard-specs`, `edition-accent-derivation`.
- Tier 2, parameterise before reuse: `console-app-shell` (nav list, role enum, brand rule), `auth-split-layout`, `ui-data-table` (declare dependency, persist column visibility), `metric-tile-provenance`, `branded-email-shell`, `og-share-card-renderers` (load brand fonts), `site-marketing-shell`, `club-site-shell`, `console-page-templates`, `ui-form-controls` (raise border contrast), `ui-kanban-board` (keyboard move), `legal-document-templates` (legal review).
- Tier 3, pattern only (domain or brand specific): `brand-motifs-and-textures`, `today-view-cards`, `public-token-portal-pages`, `club-editorial-landing`, `event-microsite-sections`, `site-home-marketing-sections`, `offline-first-scanner-ui`, `live-counter-display`, `member-card-face`, `pipeline-board-optimistic-move`, `founder-toolkit-calculators`, `impact-metric-grid-print`, `cohort-bar-chart`, `in-app-staff-guide`.

Specific guidance:

- `isw-tailwind-preset`: keep the structure (colour, fontFamily, borderRadius, boxShadow, keyframes, animation) and replace values. Before extracting, add a semantic alias layer in CSS variables (`--color-surface`, `--color-border`, `--color-success`, ...) so dark mode and second brands become possible; today `darkMode: ["class"]` is unused. Fix the `:root` accent-text default and make the three apps import one `styles.css`.
- `edition-accent-derivation`: portable as-is; replace the INK/paper/navy constants. It is the model for any "tenant colour" feature (WCAG-derived text and on-dark variants from a single hex).
- `ui-button-cva` and `site-ui-bits`: unify into one button recipe with a `shape` axis (control or pill) and a `size` axis that includes the 44px public size; two parallel systems is the main design-system debt.
- `ui-form-controls` and `site-form-kit`: merge the field model (aria wiring, honeypot, idempotency, offline panel) with the console controls; give inputs a 3:1 border token and a mobile 16px size.
- `ui-data-table`: the progressive-disclosure rule (6 columns default, 30 on request) and the mobile card list are the valuable parts; add persisted column state and declare `@tanstack/react-table` in the package.
- `metric-tile-provenance` plus `impact-metric-grid-print`: the provenance contract (definition, formula, source, as-of, notCaptured) is the reusable idea and pairs with `packages/metrics` (not surveyed here).
- `console-app-shell`: the mobile drawer implementation (inert, focus handling, close on viewport growth) is the careful part; the nav model (`NavItem` with section and roles, `visibleNavItems`) is reusable for any role-gated admin.
- `offline-first-scanner-ui`: reusable pieces are the banner state set, haptics, IndexedDB queue and service-worker shell; the 1616-line file should be split before reuse.
- `site-copy-externalisation`: copy this pattern (typed content constants plus tests that assert copy rules) for every future marketing site; extend it to a message catalog if localisation is ever needed.
- `seo-jsonld-sitemap-llms-ics`: strong candidate for a one-line "SEO kit"; `llms.txt` generation is a distinctive feature.
- `og-share-card-renderers`: unify the two card renderers behind one brand-token-driven helper and load Plex into Satori.
- `a11y-axe-e2e-harness`: reuse as the default QA gate for every generated app; the "errors showing" form audit is the unusual and valuable part.
- Consolidation candidates before shipping a design system: one `TabLinks`, one chart theme (series palette, axis, tooltip, legend), one `Toast` dependency declaration, one set of base CSS, one hex-to-token sweep for the off-token colours listed above.

## Coverage

Read in depth: `packages/ui` (all 30 tracked files), `apps/site` (layout, `globals.css`, `content/site.ts`, `lib/accent.ts`, `lib/format.ts`, `lib/share-card.tsx`, `lib/llms.ts`, `lib/calendar.ts`, `components/ui/*`, forms, microsite, layout, README, e2e a11y/founder-resources/site-pages specs), `apps/club` (layouts, `globals.css`, header/footer, auth shell, home sections, motion, join form, legal renderer, card face, `phone.ts`), `apps/web` (shell, auth layout and login form, Today section, scanner client, live counter, pipeline board, tab strips, impact grid, ageing summary, cohort chart, email template, social card route, badge page, guide types and content-basics sample), PRD section 3 and the ADR/doc inventory, `tailwind-preset.ts`, three `globals.css` files. Computed in this survey: WCAG contrast of the token pairs, `accentTokens` outputs, em-dash counts, `dark:` usage count, dependency declarations of `@isw/ui`.

Sampled (structure and signatures only): `apps/web/app/(dashboard)/*` page files (Today 630 lines, `editions/[id]` 561, `leadership`, `leads` list), feature component directories under `apps/web/components` (sponsorship 3421 lines, delegates 4190, admin 5426, finance 1519, programme 2864, comms 1475, impact 2353, fund-connect 3010, awards 2184, exhibitors 1384, vendors 1738, editions 2101, people 942, sequences 978, automations 916, club 2599, war-room 751), `apps/site/src/content/*` (data, `schemes-data.ts` 8680 lines not read), `apps/club/app` route files, public portal pages other than badge.

Skipped with reason:

| Path | Count | Reason |
| --- | --- | --- |
| `apps/web/lib` (243 files) | 243 | server logic and queries, not experience (read only nav-config, guide, comms/email-template, format-adjacent helpers) |
| `apps/web/e2e` (187), `apps/web/e2e-prod`, `e2e-gateway`, `e2e-signin`, `e2e-webhooks` | 199 | behaviour tests; only the a11y config and spec read |
| `apps/club/e2e` (21), `e2e-gateway`, `e2e-wallet`, `e2e-signin`, `e2e-prod` | 33 | behaviour tests; spec names noted, not read |
| `apps/club/src/lib` | 50 | payments, wallet, consent, config (non-visual; only `phone.ts` and `club-constants.ts` consulted) |
| `apps/worker` (6 files) | 6 | background jobs, no UI |
| `packages/db` (prisma 37, src 19, scripts 3) | 59 | schema and data access, no UI |
| `packages/ai` (src 15, prompts 11) | 26 | LLM prompts and clients; only prompt tone rules grepped |
| `packages/metrics` (13) | 13 | metric definitions, no UI (provenance contract noted from `MetricTile`) |
| `apps/*/public` assets (site 40, web 39, club 15) | 94 | images, icons, `sw.js`, guide screenshots; only `favicon.svg`, halftone SVGs and listing viewed |
| `scripts/`, `docs/` (runbook, launch-*, prd-conformance, ADRs 0001-0013) | ~20 | ops and process; `prd-conformance.md` and PRD section 3 consulted for design rules |
| `pnpm-lock.yaml` and config files | 8 | lockfile and tooling config |

Secrets: none found in the files read; `.env.example` was not opened. `apps/web/auth.ts` documents a `DISABLE_AUTH` testing bypass as an owner decision (a configuration risk, not a secret).

Specimens in `shots/` (not the running app; built from the real `iswTailwindPreset` and real class strings, with Plex and Bricolage fonts downloaded from Google Fonts; names, figures and some sample copy inside them are illustrative placeholders, not repo data): `tokens.png` (174KB, colour/type/shadow/radius/button sheet), `console-shell.png` (252KB, sidebar + topbar + PageHeader + metric tiles + Today cards + pill tones), `club-hero.png` (365KB, club landing header and hero with the CSS member card, join CTA and tricolor footer rule), `scanner-states.png` (49KB, the scan result banner states), `microsite-accent.jpg` (125KB, microsite hero and tickets with a blue accent override; JPEG because the PNG exceeded the size cap).
