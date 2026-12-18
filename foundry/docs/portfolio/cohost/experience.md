# cohost (Hostivate) - EXPERIENCE lens

Repo: `/home/user/cohost` (743 tracked files; 104 files and about 19.8k lines in `components/`, about 17.8k lines in page and layout files). Product name Hostivate, a booking, calendar and guest-messaging tool for casual Indian Airbnb hosts (1 to 10 properties). Operator Merakomedia (India). Stack on the experience side: Next.js 14.2.35 App Router, React 18, TypeScript, Tailwind CSS 3.4.19, framer-motion 12.40.0, lucide-react 1.17.0, `next/font` Inter. There is no component library, no chart library, no toast library, no i18n library and no dark mode.

Six screenshots taken from a scratch copy of the app (outside the repo) live in `shots/`: `landing-hero-desktop.jpg`, `landing-features-desktop.jpg`, `landing-hero-mobile.jpg`, `login-desktop.jpg`, `commission-calculator.jpg`, `not-found.jpg`.

## Design language

Confident, bold, warm and plain-spoken. The look is built from five repeated moves.

- One loud brand colour, orange-red `#E8441A`, used for the primary action, active nav item, focus ring, links and decorative gradients. Tints (`brand-50`, `brand-100`) fill soft badges and icon tiles.
- Very heavy type. Headings are `font-black` (273 uses) or `font-bold` with tight tracking; the landing hero is `text-[2.6rem] md:text-[4.2rem] font-black leading-[0.9] tracking-tight`. Body is `text-sm` (1,046 uses) and `text-xs` (976 uses) in gray scale, so the product reads as dense and information-first.
- Dark `gray-950` anchors: the sidebar, bento feature cards, the pain section, the commission-calculator band and the footer. Everything else sits on a `gray-50` page with white cards.
- Soft cards: `bg-white rounded-2xl border border-gray-100 shadow-sm` (127 uses; 45 more with `rounded-xl`). Corner radius is generous (`rounded-xl` 483, `rounded-2xl` 262, `rounded-3xl` 49 on marketing, `rounded-full` 330 for pills and avatars).
- Emoji and lucide icons as decoration. Icons are lucide-react at stroke width 2 (2.5 when active in nav) with `aria-hidden`; emoji appear on the landing page, login activity feed, onboarding, add-on and recommendation categories and notification types.
- Motion is light: Framer Motion fade and slide-in entrances (`initial {opacity:0,y:20}`, 0.5 to 0.7s, stagger `i*0.1`, `whileInView once`), a 0.2s page fade, `animate-spin` for pending states (51 uses) and a slow marquee on the landing page, with reduced-motion honoured in three layers (CSS backstop, `MotionConfig reducedMotion="user"`, `useReducedMotion` on the marquee).
- Marketing sections use a 12-column bento grid with varied tints and big watermark numerals; the tone of copy is "no BS, built for India" (see Content and copy).

What the screenshots confirm: white-on-brand-600 CTAs, dark gray-950 bento cards, Inter 900 headings, a split-screen login with a photo panel, and a visible mismatch where the marketing nav (`max-w-6xl`) is wider than the tool-page content (`max-w-5xl`), so the logo and the content edges do not line up. The login trust row ("500+ hosts", "Encrypted connections (HTTPS)", "Built in India") wraps awkwardly at 1280px, which matches open audit item UI-desktop-31g.

## Tokens (tables with exact values)

Only one token exists in code: the `brand` colour ramp in `tailwind.config.ts` (`theme.extend.colors.brand`). Everything else below is the Tailwind 3.4.19 default scale, with counts measured by grep over `app/` and `components/`.

### Brand ramp (tailwind.config.ts)

| Token | Hex | Notes |
|---|---|---|
| brand-50 | `#FEF2EE` | soft badge fill (`bg-brand-50` 80 uses) |
| brand-100 | `#FDE4D8` | icon tile, tint |
| brand-200 | `#FAC4B0` | border on tinted blocks |
| brand-300 | `#F79F82` | focus ring on dark surfaces (hard-coded as `#f79f82` in globals.css) |
| brand-400 | `#F47554` | text on gray-950 (7.21:1) |
| brand-500 / DEFAULT | `#E8441A` | primary fill (`bg-brand-500` 116 uses), theme colour, manifest, email, embed |
| brand-600 | `#C93A15` | accessible fill and link text (`text-brand-600` 156, `bg-brand-600` 86), also FALLBACK_ACCENT |
| brand-700 | `#A32F11` | hover and strong text (`text-brand-700` 86) |
| brand-800 | `#7D240D` | rare |
| brand-900 | `#571908` | rare |

Related constants that live outside Tailwind: `BRAND_DARK #B8300F` (asset script), tour colour `#d63c16`, global focus ring `#e8441a`.

### Neutrals and surfaces (Tailwind defaults)

| Role | Class | Hex |
|---|---|---|
| App background | gray-50 | `#f9fafb` |
| Card border | gray-100 | `#f3f4f6` |
| Input and divider border | gray-200 | `#e5e7eb` |
| Disabled border, disabled day | gray-300 | `#d1d5db` |
| Placeholder, quiet text (439 text-gray-400 uses) | gray-400 | `#9ca3af` |
| Secondary text | gray-500 | `#6b7280` |
| Body secondary | gray-600 | `#4b5563` |
| Strong secondary | gray-700 | `#374151` |
| Dark card, admin sidebar border | gray-800 | `#1f2937` |
| Headings, body | gray-900 | `#111827` |
| Sidebar, dark bands | gray-950 | `#030712` |

Family usage (class occurrences): gray 3,626, amber 390, red 387, emerald 306, blue 105, green 56, purple 38, rose 37, orange 20, sky 18, violet 16, yellow 15, teal 8, pink 5, slate 4, indigo 3.

### Semantic colours (ad hoc, no role tokens)

| Meaning | Soft fill | Border / mid | Strong | Text on soft |
|---|---|---|---|---|
| Success | emerald-50 `#ecfdf5` / 100 `#d1fae5` | emerald-200 `#a7f3d0` | emerald-500 `#10b981`, 600 `#059669` | emerald-700 `#047857` (5.21:1 on 50) |
| Warning | amber-50 `#fffbeb` / 100 `#fef3c7` | amber-200 `#fde68a`, 400 `#fbbf24` | amber-500 `#f59e0b`, 600 `#d97706` | amber-700 `#b45309` (4.84:1), 800 `#92400e` |
| Danger | red-50 `#fef2f2` / 100 `#fee2e2` | red-200 `#fecaca`, 400 `#f87171` | red-500 `#ef4444`, 600 `#dc2626` | red-700 `#b91c1c` (5.91:1), 800 `#991b1b` |
| Info | blue-50 `#eff6ff` | sky-400 `#38bdf8` | blue-600 `#2563eb`, 700 `#1d4ed8`, sky-500 `#0ea5e9` | blue-700 |
| Accents seen | rose-50 `#fff1f2`, rose-400 `#fb7185`, 500 `#f43f5e` | violet-500 `#8b5cf6` | purple-500 `#a855f7`, 600 `#9333ea` | orange-500 `#f97316`, yellow-400 `#facc15`, teal-600 `#0d9488`, green-500 `#22c55e`, 600 `#16a34a` |

### Colour constants outside Tailwind

| Constant | Hex | Where |
|---|---|---|
| Default property accent | `#6ab5e0` | `properties.color_hex` default; 13 TSX uses |
| Accessible fallback accent | `#C93A15` | `FALLBACK_ACCENT` in `lib/public-site/color.ts`, `global-error.tsx` |
| Airbnb | `#FF5A5F` | `SOURCE_COLORS` in analytics, landing chips |
| Booking.com | `#003580` | `SOURCE_COLORS` |
| VRBO | `#1d4ed8` | `SOURCE_COLORS` |
| Google | `#4285f4` | `SOURCE_COLORS` |
| MakeMyTrip | `#f97316` | `SOURCE_COLORS` |
| Direct | `#10b981` | `SOURCE_COLORS` |
| Other / Manual | `#9ca3af` / `#6b7280` | `SOURCE_COLORS` |
| WhatsApp | `#25D366` | email CTA, chips (5 TSX uses) |
| Email urgent | `#dc2626`; email panel `#f9fafb` | `lib/resend/emails.ts` |
| Hex frequency in TSX | `#e8441a` 48, `#6b7280` 39, `#111827` 28, `#ffffff` 16, `#6ab5e0` 13, `#10b981` 12, `#ff5a5f` 8, `#f59e0b` 8 | inline styles and SVG |

### Typography

| Item | Value |
|---|---|
| Family | Inter via `next/font/google`, `subsets ['latin']`, `display 'swap'`, `preload true`, `adjustFontFallback true`, `variable '--font-inter'`; applied as `inter.className` on `<body>`. The CSS variable is declared but Tailwind `fontFamily` is not extended, so it is unused. |
| Fallbacks | system-ui, -apple-system, Segoe UI, Roboto, sans-serif |
| Weights in use | font-semibold 563, font-bold 426, font-medium 334, font-black 273, font-normal 22 (variable font, 100 to 900 available) |
| Mono | `font-mono` in 17 files (codes, tokens) |
| Size scale (counts) | text-sm 1,046; text-xs 976; text-2xl 143; text-xl 79; text-lg 70; text-3xl 56; text-4xl 28; text-base 27; text-5xl 12; text-6xl 10 |
| Arbitrary micro sizes | `text-[10px]` 88; `text-[11px]` 81; `text-[9px]` 11; `text-[8px]` 5; landing hero `text-[2.6rem]` / `md:text-[4.2rem]`; 404 `text-[9rem]` |
| Numerals | `tabular-nums` in only 9 files |
| Page h1 variants | `text-2xl font-black`, `text-2xl font-semibold`, `text-2xl font-bold`, `text-xl sm:text-2xl font-black break-words` |
| Mobile input rule | `font-size:16px` for input/select/textarea at 767px and below (prevents iOS zoom) |

### Radius, shadow, border

| Token | Count | Use |
|---|---|---|
| rounded-xl | 483 | inputs, buttons, stat tiles |
| rounded-full | 330 | pills, avatars, dots |
| rounded-2xl | 262 | primary cards |
| rounded-lg | 250 | small controls |
| rounded-3xl | 49 | marketing bento, hero cards |
| rounded / rounded-sm | 42 / 10 | misc |
| shadow-sm | 272 | cards |
| shadow-lg / xl / 2xl | 21 / 12 / 13 | modals, drawers, marketing |
| shadow-brand-500/30, /25, /20 | 10, 6, 2 | coloured CTA glow |
| Border | `border border-gray-100` cards, `border-gray-200` inputs | |

### Layout, breakpoints, stacking

| Token | Values |
|---|---|
| Breakpoints (usage) | sm: 175, md: 158, lg: 90, xl: 5, `min-[380px]` 2 (Tailwind defaults 640 / 768 / 1024 / 1280) |
| Dashboard wrapper | `PageWrapper max-w-[1400px]`, then page wrapper `p-4 md:p-8 max-w-6xl` (13 pages), `max-w-3xl` (8), `max-w-2xl` (4), `max-w-5xl` (3), `max-w-4xl` (3), none (4); admin uses `p-6 space-y-8` |
| Sidebar widths | rail `md:w-16` (64px), labelled `lg:w-48` (192px), mobile drawer `w-72`, top bar `h-14`, bottom nav `h-16`; main offset `md:ml-16 lg:ml-48 pt-14 md:pt-0 pb-16 md:pb-0` |
| Content max widths | max-w-md 31, 6xl 24, 5xl 18, 7xl 15, 2xl 15, 4xl 14, 3xl 14, lg 12 |
| z-index | z-50 19, z-10 15, z-40 9, z-30 5, z-20 5 |

### Motion

| Token | Values |
|---|---|
| Framer durations (s) | 0.6 (23), 0.7 (13), 0.5 (4), 0.2 (2), also 0.25, 0.18, 0.8 and 40 for the marquee loop |
| Tailwind durations | duration-500 11, 200 4, 700 3, 300 3, 150 1 |
| Page transition | `PageWrapper`: opacity 0 to 1 and y 8 to 0 in 0.2s inside `MotionConfig reducedMotion="user"` |
| Reduced motion CSS | `prefers-reduced-motion: reduce` sets animation and transition durations to 0.01ms |
| Spinners | `animate-spin` 51, `animate-pulse` 16 |

### Measured contrast (WCAG 2.x ratios)

| Pair | Ratio | Verdict |
|---|---|---|
| white on brand-500 `#E8441A` | 3.98 | fails 4.5; used for 32 filled buttons |
| white on brand-600 | 5.12 | passes (13 buttons use it) |
| white on brand-700 | 7.07 | passes |
| brand-600 on brand-50 | 4.67 | passes |
| gray-400 on white | 2.54 | fails (439 uses) |
| gray-500 on white | 4.83 | passes |
| gray-600 on white | 7.56 | passes |
| gray-300 on white (disabled day) | 1.47 | decorative only |
| gray-600 on gray-950 (sidebar section labels) | 2.66 | fails |
| gray-500 on gray-950 (sidebar email, 10px) | 4.16 | fails |
| gray-400 on gray-950 | 7.93 | passes |
| brand-400 on gray-950 | 7.21 | passes |
| white on emerald-500 (copied state) | 2.54 | fails |
| white on amber-500 | 2.15 | fails |
| white on green-500 (WhatsApp chip) | 2.28 | fails |
| white on `#25D366` | 1.98 | fails |
| white on default accent `#6ab5e0` | 2.26 | fails; fixed by `accentForText` on the public page |
| emerald-700 on emerald-50 | 5.21 | passes |
| amber-700 on amber-50 | 4.84 | passes |
| red-700 on red-50 | 5.91 | passes |

## Theming mechanism

- Static theme: `tailwind.config.ts` extends only `colors.brand` (50 to 900 plus DEFAULT). Tailwind scans `./app/**`, `./components/**` and `./pages/**`. There are no CSS variables for colour, no `darkMode` setting, no `next-themes`, no `dark:` variants and no `prefers-color-scheme` queries. The only dark surfaces are fixed gray-950 or gray-900 panels.
- Hard-coded brand hex: `#E8441A` appears in about 48 TSX places and in `globals.css` (focus ring), `lib/resend/emails.ts`, `public/embed/booking-button.js` (`data-color` default), `public/manifest.json` (`theme_color`), `app/layout.tsx` (viewport `themeColor`), `DashboardTour`/`TourCallout`, `CleanerPortal` (`const BRAND`) and the cleaner not-found page. Changing the brand today means editing all of these by hand.
- Runtime tenant accent (the only dynamic theming): each property has `color_hex` (default `#6ab5e0`). The public booking page applies it with inline styles. `lib/public-site/color.ts` makes it safe: `accentForText(hex)` darkens until white-on-accent or accent-on-white reaches AA 4.5 (`AA_NORMAL`), `accentOnTint(hex, alpha)` does the same on a tinted background (via `blendOver`), `heroGradient(hex)` builds the hero background, `legibleOn(fg, bg, min)` is the generic solver, `contrastRatio(a, b)` measures, and `FALLBACK_ACCENT '#C93A15'` covers invalid input. `public-color.test.ts` and `public-accent-wiring.test.ts` guard it. The embed widget accepts `data-color` and `DateRangePicker` accepts a `color` prop.
- Font mechanism: a single `next/font/google` Inter instance; no per-tenant font.
- Email and OG assets are themed separately: `lib/resend/emails.ts` inlines hex values; `scripts/generate-brand-assets.mjs` has `BRAND` and `BRAND_DARK` constants and renders icons and the OG card with sharp.
- Accessibility theming is global: `:focus-visible { outline: 2px solid #e8441a; outline-offset: 2px }` with `#f79f82` on `.bg-gray-950` and `.bg-gray-900`.
- Gap for Foundry: a single token file (colours, radii, shadows, type scale, motion, z-index) exported to Tailwind, CSS variables, email, embed and asset script, plus semantic roles and a dark theme.

## Component inventory (a table)

No shared primitives exist for Button, Input, Select, Textarea, Modal, Card, Badge, Tabs, Toast, Tooltip, EmptyState, PageHeader or Table: they are Tailwind class strings repeated inline. What does exist as components is below (line counts from `wc -l`; others as noted from reading).

| Component | Path | Lines | What it is | Accessibility and issues |
|---|---|---|---|---|
| Sidebar | `components/layout/Sidebar.tsx` | 391 | Dark rail / labelled / drawer / bottom nav; role-filtered nav, count badges, `HostivateLogo`, initials `Avatar` | `useDialog` drawer, `aria-current`, sr-only badge text; badges clipped at lg (UI-desktop-1); avatar splits astral characters |
| PageWrapper | `components/layout/PageWrapper.tsx` | 18 | Framer fade and 8px slide, `max-w-[1400px]` | `MotionConfig reducedMotion="user"` |
| SessionWrapper | `components/layout/SessionWrapper.tsx` | 6 | next-auth SessionProvider | none |
| TopNav | `components/layout/TopNav.tsx` | 7 | Header stub, looks unused | none |
| TrialBanner | `components/layout/TrialBanner.tsx` | 37 | Amber or red plan banner from `planBanner()` | server component |
| VerifyEmailBanner | `components/layout/VerifyEmailBanner.tsx` | 108 | Resend with cooldown; never says an email was sent | status text; tested |
| AdminShell / AdminNav | `components/admin/` | n/a | Admin chrome, mobile drawer, `plan-meta.ts` badge map | drawer not checked for dialog semantics |
| UsersTable | `components/admin/UsersTable.tsx` | n/a | GET-form search, plan pill links, admin toggle | `window.confirm` |
| BroadcastForm, PlanChanger | `components/admin/` | n/a | Admin forms | `confirm()` in BroadcastForm |
| Skeleton set | `components/ui/Skeleton.tsx` | 76 | Skeleton, CalendarSkeleton, BookingListSkeleton, DrawerSkeleton | only CalendarSkeleton used |
| CopyButton | `components/ui/CopyButton.tsx` | 56 | Clipboard with fallback, default and ghost variants | no aria-live; success white on emerald-500 |
| useDialog | `lib/hooks/useDialog.ts` | 116 | Modal behaviour hook | Escape, focus trap and restore, scroll lock, dialog ARIA |
| useDialogFocus | `components/automations/useDialogFocus.ts` | n/a | Duplicate of the above for automations | duplicate |
| LogStatusBadge | `components/automations/LogStatusBadge.tsx` | n/a | Tone-driven status pill and dot | text label plus colour |
| logStatus | `components/dashboard/logStatus.ts` | n/a | Mirror class maps | `log-status-consistency.test.ts` keeps in sync |
| RecipeCard | `components/automations/RecipeCard.tsx` | n/a | Automation card with `role="switch"`, blockers, actions | second toggle implementation |
| TemplateDrawer | `components/automations/TemplateDrawer.tsx` | n/a | Slide-over editor, variable chips, WhatsApp-style preview | Escape, `useDialogFocus` |
| RecipePreviewModal, TemplateEditor | `components/automations/` | n/a | Preview modal and editor | `useDialogFocus` |
| NotificationToggles | `components/settings/NotificationToggles.tsx` | n/a | 44x24 `Toggle` with optimistic update and revert | only optimistic UI in the app |
| SettingsTabs | `components/settings/SettingsTabs.tsx` | n/a | Button tab strip, red danger tab | no `role="tablist"/"tab"`; clips "Danger zone" |
| BrandForm, ProfileForm, PreferencesForm, DeleteAccountButton | `components/settings/` | n/a | Settings forms | BrandForm submit is `bg-purple-600` |
| RevenueGoal | `components/dashboard/RevenueGoal.tsx` | n/a | Goal progress with on-track logic | `role="progressbar"` |
| WeekStrip | `components/dashboard/WeekStrip.tsx` | n/a | 7-day check-in and check-out dots | aria-labelled day buttons |
| SmartActionCards | `components/dashboard/SmartActionCards.tsx` | n/a | Dismissible suggestions with guarded localStorage | hard to dismiss on phones (audit) |
| DateRangePicker | `components/booking/DateRangePicker.tsx` | 253 | Range picker with accent colour and booked ranges | real buttons, aria-labels, `aria-live` hint |
| CalendarView | `components/calendar/CalendarView.tsx` | n/a | Month grid, chips, hatched blocks, conflict ring | prev/next without aria-label; today is `bg-blue-600` |
| BookingDrawer, NewBookingModal, BlockDatesButton | `components/calendar/` | n/a | Drawer and modals | drawer not an accessible dialog (UI-desktop-19) |
| ConflictBanner | `components/calendar/ConflictBanner.tsx` | n/a | Collapsible red banner | button disclosure |
| GapAlerts, CalendarSyncStatus | `components/calendar/` | n/a | Gap and sync status strips | n/a |
| BookingCard | `components/bookings/BookingCard.tsx` | n/a | StatusBadge, SourceBadge, GuestAvatar, "WA" chip | colour maps local |
| BookingsFilter, BookingsPager | `components/bookings/` | n/a | URL-driven filter and pager | `aria-busy`, nav label |
| BookingStatusChanger, OverlapConfirm, ProfitCalculator, ManualBookingForm, BookingEditor | `components/bookings/` | n/a | Booking actions | cancel uses `window.confirm` |
| NotificationItem, NotificationsClient, MarkAllReadButton | `components/notifications/` | n/a | Feed | click errors surfaced inline |
| MarketingNav, MarketingFooter | `components/marketing/` | n/a | Sticky nav, dark footer | landing duplicates both |
| ToolPage | `components/marketing/ToolPage.tsx` | n/a | Tool shell with FAQ and FAQPage JSON-LD | `<details>` FAQ |
| CalcSlider | `components/marketing/CalcSlider.tsx` | n/a | Labelled range slider, `dark` prop | `aria-valuetext` |
| CommissionCalculator, GstCalculator, OccupancyCalculator | `components/marketing/` | n/a | Lead-gen calculators | section and card variants |
| BlogImagePlaceholder | `components/marketing/BlogImagePlaceholder.tsx` | n/a | Brand gradient with mark | decorative |
| LegalLayout (+ Section, List, A, Note, Table) | `components/legal/LegalLayout.tsx` | n/a | Legal page chrome | headings and anchors |
| OnboardingWizard | `components/onboarding/OnboardingWizard.tsx` | 822 | 4-step wizard | progress nav with `aria-current="step"`, heading focus |
| DashboardTour, TourCallout, tour-steps, tour-placement | `components/onboarding/` | n/a | Spotlight tour | dialog via `useDialog` |
| DirectBookingPage | `components/properties/DirectBookingPage.tsx` | 1,589 | Branded public listing page with lightbox, scroll-spy tabs, sticky form | lightbox focus hand-rolled |
| HostPortfolioPage | `components/properties/HostPortfolioPage.tsx` | 318 | Host portfolio | n/a |
| PropertyCard | `components/properties/PropertyCard.tsx` | 253 | Card with health bar | tooltip hover or click only |
| StayPortal | `components/stay/StayPortal.tsx` | n/a | Public stay directory with chips and search | n/a |
| GuestPortal | `components/guest/GuestPortal.tsx` | 902 | Mobile-first guest portal | tabs without ARIA roles |
| CleanerPortal | `components/cleaning/CleanerPortal.tsx` | 845 | Token portal for cleaners with photo queue | n/a |
| Manager panels | `components/pricing/PricingManager.tsx` (670), `components/cleaning/CleanersManager.tsx` (609), `components/pricing/DiscountCodesManager.tsx` (458), `components/channels/CalendarSyncManager.tsx` (393), `components/guests/GuestList.tsx` (251), `components/team/TeamManager.tsx` (201) | sampled | CRUD list-and-form panels | `confirm()` in several; not read line by line |
| ChannelCard | `components/channels/ChannelCard.tsx` | 159 | Channel connect card, availability ready / demo / soon | two `confirm()` calls; own `formatSynced` |
| Add-on components | `components/addons/` (6 files) | sampled | AddonCard, EditAddonForm, NewAddonButton (uses `useDialog`), CategoryFilter, StatusFilter, OrderStatusChanger | n/a |
| Billing buttons | `components/billing/SubscribeButton.tsx`, `CustomerPortalButton.tsx` | 69 / 42 | Stripe action buttons | n/a |

## Layouts and page templates

1. Dashboard shell (`app/(dashboard)/layout.tsx`): server layout calls `requireUser()`, loads unread, urgent maintenance and Outbox counts, wraps children in `SessionWrapper`, renders `Sidebar` and `<main id="main-content" className="flex-1 md:ml-16 lg:ml-48 pt-14 md:pt-0 pb-16 md:pb-0">` with `VerifyEmailBanner`, `TrialBanner` and `PageWrapper` (`max-w-[1400px]`). Pages then add `p-4 md:p-8 max-w-6xl` (five different max widths across pages).
2. Dashboard home (`app/(dashboard)/dashboard/page.tsx`, 880 lines): greeting header, setup checklist with progress bar, paywall, trial and automation warnings, `WeekStrip`, six-tile stat grid, `RevenueGoal`, Today's operations list, hand-rolled six-month bar chart, growth tip cards, 5/2 column main grid, empty states.
3. Analytics (`app/(dashboard)/analytics/page.tsx`, 1,012 lines): range selector, stat grids with YoY badges, top-performer gradient card, 12-week confirmed/projected forecast, monthly bars in a focusable scroll region, source bars, occupancy heatmap, length-of-stay and lead-time histograms, property table, top add-ons.
4. Admin (`app/admin/layout.tsx` + `AdminShell`): separate dark sidebar, pages for overview (14-day signup bars), users, revenue, forecasting (activation funnel, segmented plan bar), activity, broadcast and blog editor.
5. Marketing landing (`app/page.tsx`, 1,191 lines): see `landing-page-template`. Order: fixed nav and mobile drawer, hero, OTA chips, pain section with phone mock, stats row, bento grid, testimonials marquee, before/after, India section, how it works, guides, commission calculator, comparison table, 17-item FAQ, pricing, final CTA, footer.
6. Tool pages (`app/tools/*`) use `ToolPage`: kicker pill, h1, intro, calculator, FAQ, related tools; `MarketingNav` and `MarketingFooter` around it.
7. Legal pages (about 15 routes such as terms, privacy, refund-policy, cookies, dpa, sub-processors, acceptable-use, grievance, data-request, accessibility, security, foreign-guest-registration) share `LegalLayout`.
8. Blog (`app/blog/(index)`, `app/blog/[slug]`): index with `loading.tsx`, article with breadcrumb, key takeaways, CTA aside and related guides; `error.tsx`.
9. Auth (`app/(auth)/*`, `app/verify-email`): split screen, left 45% photo panel with gradient and live-activity mock, right form column `max-w-md`.
10. Public booking and discovery (`app/p/[id]`, `app/h/[hostId]`, `app/stay`): `DirectBookingPage`, `HostPortfolioPage`, `StayPortal`.
11. Token portals: `app/guest/[token]` (`GuestPortal`, `max-w-lg`, host-coloured accent bar) and `app/cleaner/[token]` (`CleanerPortal`); plus `app/booking/[token]`, `app/booking/success`, `app/review/[token]` and `app/invite/[token]`.
12. Embed (`app/embed/layout.tsx`, `app/embed/booking/[propertyId]`, `public/embed/booking-button.js`): chrome-free page for iframes.
13. Error and empty pages: `app/error.tsx` (amber icon tile, Try again, Back, digest reference), `app/not-found.tsx` (giant 404 watermark `text-[9rem] text-gray-100`), `app/global-error.tsx` (inline styles, no Tailwind), `app/blog/error.tsx`, `app/embed/not-found.tsx`, `app/cleaner/[token]/not-found.tsx`.
14. Onboarding (`app/onboarding/page.tsx` + `OnboardingWizard`) and tour (`DashboardTour`).

## UX patterns

- Navigation: one persistent sidebar with exactly one `aria-current` link (`activeHref` picks the longest matching href); on phones a top bar, drawer and a five-item bottom nav labelled "Quick navigation". Count badges for Outbox (amber), Maintenance (red) and Notifications (brand) carry sr-only text and cap at "99+".
- Feedback: no toast system. Success is an inline "Saved!" span or a changed button label; errors are `role="alert"` blocks (70 uses) showing the server's own sentence via `responseErrorMessage()` (401 becomes "Your session has ended. Please sign in again.", network failure "Network error. Please try again."). Status regions use `role="status"` (39).
- Destructive actions: native `window.confirm`/`confirm()` in 15 files (16 calls), for example booking cancel, admin toggle, channel disconnect, delete; there is no confirm dialog component.
- Optimistic UI: only `NotificationToggles` updates first and reverts on failure; everywhere else the UI waits for the response, and tests exist to ensure rows are removed only when the server confirms (expenses delete, `misc-forms-feedback.test.ts`).
- Loading: `animate-spin` Loader2 inside buttons (51), a single `loading.tsx` (blog index), a single Suspense skeleton (calendar). Pending filter changes dim the list (`aria-busy`, `opacity-60`).
- Empty states: designed per page (icon, one-line explanation, primary action); no shared EmptyState component.
- Lists and filtering: URL-driven filters with `useTransition`, 400ms debounced search, status pills with counts, "Clear filters" and a labelled pager. Tables are hand-built `<table>` with repeated `px-6 py-4` classes; wide ones sit in scroll regions (`role="region" tabIndex=0` with a caption or sr-only caption).
- Forms: labels linked (`htmlFor` 147 vs `<label` 162), `autoComplete` (23) and `inputMode` (9) set, `aria-invalid` (13), password show/hide with `aria-pressed`, three-bar strength meter scoring length only, 16px inputs on phones, shared `inputCls` strings inside the wizard, and 12+ divergent focus-ring variants elsewhere (brand-500 36, brand-300 33, brand-400 25, brand-500/30 24, amber-200 4, blue-500 3, gray-400 1).
- Dialogs and drawers: `useDialog` for modals (Escape, focus trap, focus return, scroll lock); the calendar drawer and the photo lightbox are exceptions.
- Onboarding and activation: four-step wizard (property, calendar, guide, messages) with skip, progress nav and focus moved to each heading; a dashboard setup checklist with a progress bar; a spotlight tour; dismissible smart suggestion cards.
- Public conversion: scroll-spy section tabs, sticky booking form, photo lightbox, host-coloured hero, share links, WhatsApp deep links, SEO calculators as lead magnets, FAQ accordions with `aria-expanded` (13 uses).
- Accessibility baseline: skip link (`SKIP_TARGET_ID='main-content'`), global focus ring, `prefers-reduced-motion`, a Pause button on the auto-scrolling testimonials (WCAG 2.2.2), `aria-live` (13), sr-only text (48), real `<button>` day cells in the date picker. Gaps: `role="tab"` is 0 across three tab UIs, hover-only controls in places, hand-rolled charts with no text alternative, small 8 to 11px text (about 185 uses).
- Absent: command palette, keyboard shortcuts, dark mode, data tables with sorting, drag and drop, i18n.

## Content and copy

- Voice: plain, warm and direct, first-person plural for the product, second person for the host. Marketing is punchy and a little combative ("Host more. Worry less.", "Built for India. Not adapted for it.", "You deserve to sleep."), with em dashes used heavily. In-app copy is calm and specific.
- Honesty-first rules written into `CLAUDE.md` and enforced by tests: never claim an email or WhatsApp message was delivered (say "Handed to the mail service"); WhatsApp text that the app cannot send goes to the Outbox ("Waiting for you"); never print raw exception text (`describeSendFailure`, `friendlyLogReason`, `safe-error.ts`); no unverifiable claims; money wording is centralised in `lib/billing/lifecycle.ts`; microcopy tests assert that old untrue phrases ("sent automatically", "auto-sent", "Always.") are gone (`automations-ui-copy.test.ts`, `public-site-honesty.test.ts`, `bookings-status-copy.test.ts`).
- Vocabulary: log statuses Queued, Sending..., Sent, Waiting for you, Failed, Skipped, Cancelled; booking statuses Pending, Confirmed, Checked in, Checked out, Cancelled; brand name is "Hostivate" (not "CoHost", which survives only in the repo name); "Outbox" for manual sends.
- Marketing claims that remain unverifiable and are listed in `TODO.md`: "500+ hosts", "Rs 2.4Cr+ revenue tracked", "12,000+ automated messages", "98% time saved", five named testimonials with stock portraits, "15 mins/week", "earn 20% more per booking", "Priority support".
- Structured content: 17-question FAQ, comparison table, 2-card pricing, blog `Article` records with `keyTakeaways`, tool pages with their own FAQ and `FAQPage` JSON-LD, and in-app "What's New" release notes grouped by Wave N with colour-coded tag pills (`app/(dashboard)/whats-new/page.tsx`, flagged as stale).
- Legal copy is draft text for about 15 documents, written to Indian rules (grievance officer, data requests, foreign guest registration, GST), operator Merakomedia (India), via `lib/legal.ts` and `lib/legal-meta.ts`; `public/llms.txt` summarises the product for AI crawlers.
- Imagery: remote Unsplash photos for hero, login panel, India section and testimonial avatars (`PHOTOS` const, allow-listed in `next.config.js` `remotePatterns` with muscache, bstatic and mmtcdn); brand-gradient placeholder for blog posts.

## Localisation

- Single locale: `en-IN`. `<html lang="en-IN">`, OG locale `en_IN`, JSON-LD `inLanguage en-IN`, `Intl`-free helpers for output stability.
- Money: INR with lakh/crore grouping through `formatInr(value, {decimals?})` in `lib/format.ts` (for example `1,84,000`; negative values use a proper minus before the rupee sign). Chart labels use `L` and `k` shorthand. The analytics page still defines its own `formatINR` using `toLocaleString('en-IN')`, and several files concatenate `'₹' + n`.
- Dates and time: everything is IST (`lib/dates.ts`: `istTodayUtc`, `istDateKey`, `formatIst`, `formatDateOnly`, `MONTH_SHORT_NAMES`); display style like `Mon, 5 Nov 2026`; 12-hour check-in and check-out labels. Deterministic formatters avoid SSR hydration mismatch. Three other styles coexist: hand-rolled arrays in GuestPortal and CleanerPortal, `toLocaleDateString('en-IN', {timeZone:'UTC'})`, and `ChannelCard.formatSynced`.
- Tax and compliance: GST slabs date-dependent in the GST calculator and report; foreign guest registration page; data request and grievance pages.
- Phone and messaging: WhatsApp numbers normalised to `+91` for 10-digit input (`whatsappNumber()`; known gap with `00`-prefixed numbers, audit RV-dashboard-analytics-D9).
- No i18n framework (`next-intl`, `react-i18next`), no message catalogue and no RTL support; strings are inline JSX. Font subset is Latin only, so Hindi or other Indic text would fall back to system fonts.

## Inconsistencies

1. Tokens: only `brand` is a token. `#E8441A` hard-coded in about 48 TSX places, `globals.css`, email, embed, manifest, tour, CleanerPortal and not-found; no CSS variables; `--font-inter` declared but unused; no semantic success/warning/danger/info roles.
2. Contrast: 32 filled buttons use white on `brand-500` (3.98:1) although `CLAUDE.md` says filled buttons use `brand-600` (13 do); `text-gray-400` 439 uses; sidebar labels gray-600 on gray-950 (2.66:1); white on amber-500, emerald-500 and WhatsApp green; 88 uses of `text-[10px]` and 81 of `text-[11px]`.
3. No primitives: card string 127 + 45 times, 12+ input ring variants, many primary-button variants (`bg-brand-500 hover:bg-brand-600` 32 vs `bg-brand-600 hover:bg-brand-700` 13), five page widths, four h1 styles.
4. Status colours in at least five separate maps: `BookingCard.StatusBadge`, `LogStatusBadge` plus `logStatus.ts` (duplicated deliberately with a consistency test), `PLAN_META`, `CleanerPortal.STATUS_FLOW`, `NotificationItem` config, billing plan badge.
5. Duplicates: logo SVG path copied into 18 files; two Toggle switches (`RecipeCard` vs `NotificationToggles`); three dialog-focus implementations (`useDialog`, `useDialogFocus`, lightbox); two marketing nav and footer implementations (landing inline vs `MarketingNav`/`MarketingFooter`); two INR formatters; four date formatters.
6. Brand drift: `BrandForm` submit is `bg-purple-600`; the calendar marks today in `bg-blue-600`; the property template editor uses blue instead of brand orange (UI-desktop-31d); "Booking.Com" casing (UI-desktop-31f).
7. Dead classes: `no-scrollbar` (5 uses) and `prose-custom` are referenced but not defined in `globals.css`.
8. Unused code: `TopNav.tsx`, most of `Skeleton.tsx`, the `--font-inter` variable.
9. ARIA gaps: `role="tab"`/`tablist` count is 0 in SettingsTabs, GuestPortal and DirectBookingPage tabs; calendar prev/next arrows lack labels; `PropertyCard` health tooltip is hover or click only; review stars carry no text alternative; unlabeled icon-only and hover-only delete controls (UI-mobile-23); calendar drawer not a dialog (UI-desktop-19).
10. Feedback gaps: no toast, 16 native `confirm()` calls in 15 files, one optimistic update, one `loading.tsx`, hand-rolled charts with no axes, tooltips or accessible data tables.
11. Layout bugs still open (from `docs/audit/open`): sidebar content wider than the 192px sidebar (UI-desktop-1), stat cards squeezed to 157px at 1280px (UI-desktop-2), "Add property" cut off on phones (UI-mobile-1, REV-dashboard-analytics-honesty-3), analytics monthly chart clipped (UI-mobile-4), settings tab strip clips "Danger zone" (UI-desktop-15), GST table columns off-screen at 1280px (UI-desktop-16), `/admin/revenue` overflows 17px at 390px (RV-dashboard-analytics-D8), login trust row wrap (UI-desktop-31g, confirmed in my screenshot), onboarding h1 focus ring visible (UI-desktop-31a), sidebar name stale after profile save (UI-desktop-22).
12. Images: 13 raw `<img>` against `next/image` in 5 files; remote stock photos in the hero and login panel.
13. Marketing: marketing nav container wider than tool-page content; unverifiable social proof still in copy; What's New is stale (UI-desktop-28).

## Module inventory (a table: id | category | paths | reuse | maturity | coupling | effort)

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| brand-palette-tailwind | design-tokens-theme | `tailwind.config.ts`, `postcss.config.js` | 4 | 3 | low | S |
| a11y-base-css | design-tokens-theme | `app/globals.css`, `lib/public-site/skip-link.ts`, `app/layout.tsx` | 5 | 4 | low | S |
| accent-contrast-engine | design-tokens-theme | `lib/public-site/color.ts`, `tests/unit/public-color.test.ts`, `tests/unit/public-accent-wiring.test.ts` | 4 | 5 | low | S |
| root-layout-font-metadata | content-seo-marketing | `app/layout.tsx`, `lib/site.ts` | 5 | 4 | low | S |
| seo-jsonld-sitemap-kit | content-seo-marketing | `lib/json-ld.ts`, `app/sitemap.ts`, `app/robots.ts`, `public/llms.txt`, `lib/public-site/site-url.ts`, `lib/public-site/sitemap-limits.ts` | 5 | 5 | low | S |
| brand-asset-generator-pwa | content-seo-marketing | `scripts/generate-brand-assets.mjs`, `public/manifest.json`, `public/icon-192.png`, `public/icon-512.png`, `public/icon-maskable-512.png`, `app/icon.svg`, `app/apple-icon.png`, `app/opengraph-image.png`, `app/twitter-image.png`, `app/favicon.ico` | 4 | 3 | medium | S |
| responsive-sidebar-shell | app-shell-desktop-mobile | `components/layout/Sidebar.tsx`, `lib/nav/active.ts`, `app/(dashboard)/layout.tsx`, `components/layout/PageWrapper.tsx`, `components/layout/SessionWrapper.tsx` | 5 | 4 | medium | M |
| status-banners | ui-component | `components/layout/TrialBanner.tsx`, `components/layout/VerifyEmailBanner.tsx`, `components/calendar/ConflictBanner.tsx` | 4 | 3 | medium | S |
| admin-console-shell | admin-console | `components/admin/AdminShell.tsx`, `components/admin/AdminNav.tsx`, `components/admin/plan-meta.ts`, `components/admin/UsersTable.tsx`, `components/admin/BroadcastForm.tsx`, `components/admin/PlanChanger.tsx`, `app/admin/layout.tsx`, `app/admin/page.tsx` | 3 | 3 | medium | M |
| use-dialog-hook | ui-component | `lib/hooks/useDialog.ts`, `components/automations/useDialogFocus.ts` | 5 | 4 | low | S |
| status-tone-badges | ui-component | `lib/automations/status.ts`, `components/automations/LogStatusBadge.tsx`, `components/dashboard/logStatus.ts`, `components/bookings/BookingCard.tsx`, `components/admin/plan-meta.ts`, `components/notifications/NotificationItem.tsx` | 5 | 4 | medium | M |
| toggle-switch | ui-component | `components/settings/NotificationToggles.tsx`, `components/automations/RecipeCard.tsx` | 4 | 3 | low | S |
| copy-button | ui-component | `components/ui/CopyButton.tsx`, `components/guest/GuestPortal.tsx` | 4 | 3 | low | S |
| skeleton-set | ui-component | `components/ui/Skeleton.tsx`, `app/blog/(index)/loading.tsx` | 3 | 2 | low | S |
| stat-card-grid | ui-component | `app/(dashboard)/dashboard/page.tsx`, `app/(dashboard)/analytics/page.tsx` | 5 | 3 | low | S |
| css-bar-charts | analytics-reporting | `app/(dashboard)/dashboard/page.tsx`, `app/(dashboard)/analytics/page.tsx`, `app/(dashboard)/expenses/page.tsx`, `app/admin/page.tsx`, `app/admin/forecasting/page.tsx`, `app/(dashboard)/billing/page.tsx` | 4 | 3 | medium | M |
| goal-progress-widgets | ui-component | `components/dashboard/RevenueGoal.tsx`, `app/(dashboard)/dashboard/page.tsx`, `app/(dashboard)/billing/page.tsx` | 3 | 3 | medium | S |
| week-strip-smart-cards | ui-component | `components/dashboard/WeekStrip.tsx`, `components/dashboard/SmartActionCards.tsx` | 3 | 3 | medium | S |
| date-range-picker | forms-validation | `components/booking/DateRangePicker.tsx`, `lib/guest/date-range-rules.ts` | 4 | 4 | medium | M |
| calendar-month-grid | ui-component | `components/calendar/CalendarView.tsx`, `components/calendar/BookingDrawer.tsx`, `components/calendar/NewBookingModal.tsx`, `components/calendar/BlockDatesButton.tsx`, `components/calendar/GapAlerts.tsx`, `components/calendar/CalendarSyncStatus.tsx` | 3 | 3 | high | L |
| url-driven-filter-bar | search-filtering | `components/bookings/BookingsFilter.tsx`, `components/bookings/BookingsPager.tsx`, `components/addons/CategoryFilter.tsx`, `components/addons/StatusFilter.tsx` | 5 | 4 | medium | S |
| notification-feed-item | messaging-notifications | `components/notifications/NotificationItem.tsx`, `components/notifications/NotificationsClient.tsx`, `components/notifications/MarkAllReadButton.tsx` | 3 | 3 | medium | S |
| guided-product-tour | ui-component | `components/onboarding/DashboardTour.tsx`, `components/onboarding/TourCallout.tsx`, `components/onboarding/tour-steps.ts`, `components/onboarding/tour-placement.ts` | 4 | 3 | medium | M |
| onboarding-wizard | layout-page-template | `components/onboarding/OnboardingWizard.tsx`, `app/onboarding/page.tsx` | 3 | 3 | high | L |
| landing-page-template | layout-page-template | `app/page.tsx` | 4 | 3 | medium | L |
| marketing-sections-kit | ui-component | `app/page.tsx`, `components/marketing/CommissionCalculator.tsx`, `components/marketing/BlogImagePlaceholder.tsx` | 5 | 3 | medium | M |
| marketing-nav-footer | layout-page-template | `components/marketing/MarketingNav.tsx`, `components/marketing/MarketingFooter.tsx` | 4 | 3 | low | S |
| tool-page-shell-calculators | content-seo-marketing | `components/marketing/ToolPage.tsx`, `components/marketing/CalcSlider.tsx`, `components/marketing/CommissionCalculator.tsx`, `components/marketing/GstCalculator.tsx`, `components/marketing/OccupancyCalculator.tsx`, `app/tools/page.tsx`, `app/tools/commission-calculator/page.tsx`, `app/tools/gst-calculator/page.tsx`, `app/tools/occupancy-calculator/page.tsx` | 4 | 4 | low | M |
| legal-layout | content-seo-marketing | `components/legal/LegalLayout.tsx`, `lib/legal.ts`, `lib/legal-meta.ts` | 5 | 3 | low | S |
| blog-article-engine | content-seo-marketing | `app/blog/(index)/page.tsx`, `app/blog/(index)/loading.tsx`, `app/blog/[slug]/page.tsx`, `app/blog/error.tsx`, `lib/blog-articles.ts`, `lib/blog-articles-extra.ts`, `lib/public-site/blog-image.ts`, `lib/public-site/blog-slug.ts`, `components/marketing/BlogImagePlaceholder.tsx`, `app/admin/blog` | 5 | 4 | medium | M |
| markdown-lite-renderer | content-seo-marketing | `lib/public-site/inline-markup.ts`, `app/blog/[slug]/page.tsx` | 4 | 5 | low | S |
| auth-split-screen-pages | layout-page-template | `app/(auth)/login/page.tsx`, `app/(auth)/signup/page.tsx`, `app/(auth)/forgot-password/page.tsx`, `app/(auth)/reset-password/page.tsx`, `app/verify-email/page.tsx` | 5 | 4 | medium | M |
| password-field-patterns | forms-validation | `app/(auth)/signup/page.tsx`, `app/(auth)/login/page.tsx`, `lib/host-input/response-error.ts` | 5 | 4 | low | S |
| error-and-404-pages | layout-page-template | `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`, `app/blog/error.tsx`, `app/embed/not-found.tsx`, `app/cleaner/[token]/not-found.tsx` | 5 | 4 | low | S |
| branded-public-listing-page | layout-page-template | `components/properties/DirectBookingPage.tsx`, `components/properties/HostPortfolioPage.tsx`, `components/stay/StayPortal.tsx`, `app/p/[id]`, `app/h/[hostId]`, `app/stay/page.tsx`, `lib/amenities.ts` | 3 | 4 | high | L |
| guest-portal-template | layout-page-template | `components/guest/GuestPortal.tsx`, `app/guest/[token]/page.tsx` | 3 | 4 | high | L |
| token-task-portal | layout-page-template | `components/cleaning/CleanerPortal.tsx`, `app/cleaner/[token]/page.tsx`, `app/cleaner/[token]/not-found.tsx` | 3 | 4 | high | L |
| embed-booking-widget | ui-component | `public/embed/booking-button.js`, `app/embed/booking/[propertyId]/page.tsx`, `app/embed/layout.tsx`, `app/embed/not-found.tsx` | 4 | 3 | low | S |
| transactional-email-shell | messaging-notifications | `lib/resend/emails.ts` | 5 | 4 | low | S |
| inr-ist-format-utils | other | `lib/format.ts`, `lib/dates.ts` | 4 | 5 | low | S |
| photo-lightbox | ui-component | `components/properties/DirectBookingPage.tsx` | 4 | 3 | medium | S |
| message-template-editor | messaging-notifications | `components/automations/TemplateDrawer.tsx`, `components/automations/TemplateEditor.tsx`, `components/automations/RecipeCard.tsx`, `components/automations/RecipePreviewModal.tsx` | 3 | 3 | high | M |
| settings-tabs-forms | ui-component | `components/settings/SettingsTabs.tsx`, `components/settings/ProfileForm.tsx`, `components/settings/PreferencesForm.tsx`, `components/settings/BrandForm.tsx`, `components/settings/DeleteAccountButton.tsx` | 3 | 2 | medium | S |
| whats-new-changelog | content-seo-marketing | `app/(dashboard)/whats-new/page.tsx` | 3 | 2 | low | S |
| amenity-icon-catalog | domain-vertical | `lib/amenities.ts` | 2 | 3 | medium | S |

## Module notes

Priority order for extraction into Foundry (reuse times maturity, then effort).

1. `accent-contrast-engine`, `markdown-lite-renderer`, `use-dialog-hook`, `responsive-sidebar-shell` (with `nav/active.ts`), `inr-ist-format-utils` and `password-field-patterns` (with `response-error.ts`) are the highest-value pieces: pure or near-pure, covered by unit tests or wiring-guard tests, and independent of the booking domain. Lift them as they are and add the missing tests where noted.
2. `a11y-base-css`, `brand-palette-tailwind`, `root-layout-font-metadata` and `seo-jsonld-sitemap-kit` form the token and page-shell foundation. The design-system build should replace the single `brand` ramp with a full token source (colour roles, radii, shadows, type scale, motion, z-index) emitted to Tailwind, CSS variables and the email and embed outputs, and add a dark theme. Keep `a11y-base-css` behaviours (focus ring, skip link, reduced motion, 16px inputs) as non-negotiable defaults.
3. Primitive gap to close in the first release: Button (filled brand-600 by default, loading state), Input and Select with consistent ring and `aria-invalid`/`aria-describedby`, Card, Badge (from `status-tone-badges` with one tone table), Modal (wrapping `use-dialog-hook`), ConfirmDialog (replaces 16 `confirm()` calls), Toast, Tabs with ARIA roles, Table with scroll region and caption, EmptyState, PageHeader and Skeleton variants. None exist today, so Foundry has to author them; the extractable evidence here is the class strings and behaviours above.
4. `status-tone-badges`: keep the pure table pattern (`describeLogStatus` returns label, tone and description; `describeSendFailure` hides raw errors) and collapse every colour map into one tone-to-class table. The consistency test in `log-status-consistency.test.ts` shows the template for guarding it.
5. `stat-card-grid` and `css-bar-charts`: extract `<StatCard>`, `<BarChart>`, `<ProgressBar>`, `<Heatmap>`, `<Ring>` from the dashboard, analytics, expenses, billing and admin pages. Add axes, tooltips, legends, a text or table alternative and token-driven series colours; keep the hatched "projected" bar and the forecast pattern. Fix the clipping reported in UI-mobile-4.
6. Marketing kit (`landing-page-template`, `marketing-sections-kit`, `marketing-nav-footer`, `tool-page-shell-calculators`, `legal-layout`, `blog-article-engine`, `error-and-404-pages`, `auth-split-screen-pages`): convert to data-driven sections (hero, bento, FAQ, pricing, comparison, testimonials with pause control, CTA) so a new app only supplies copy, imagery and brand tokens. Remove the duplicate nav and footer on the landing page, replace stock testimonials and unverifiable numbers with placeholders, and keep the SEO scaffolding (JSON-LD, breadcrumb, canonical, OG).
7. Domain-bound templates (`branded-public-listing-page`, `guest-portal-template`, `token-task-portal`, `calendar-month-grid`, `onboarding-wizard`, `message-template-editor`, `amenity-icon-catalog`) have high coupling to bookings, properties and cleaning. Extract only their patterns: per-tenant accent theming, scroll-spy section tabs with lightbox, token-gated mobile portal, client-side photo resize (800px JPEG) with a retrying save queue, month grid with hatched blocks and conflict rings, stepper with focus management, variable-chip template editor with chat-bubble preview.
8. `date-range-picker`, `url-driven-filter-bar`, `guided-product-tour`, `status-banners`, `toggle-switch`, `copy-button`, `photo-lightbox`, `embed-booking-widget`, `transactional-email-shell`, `notification-feed-item`: small and mostly low coupling. Clean-ups to apply while extracting: pass the accent colour as a prop, read the brand colour from the token source, add `aria-live` and contrast-safe success colours to `CopyButton`, make the lightbox use `useDialog`, and let the email shell take colours and logo as parameters.
9. Quality bars to carry across: wiring-guard tests that read component source, import-free leaf modules so `node --experimental-strip-types` can test them, deterministic date and money formatting, honest-copy tests, and `prefers-reduced-motion` handling in three layers. Anti-patterns to avoid: duplicated logo SVG, per-file status colour maps, native `confirm()`, hard-coded brand hex, and tab UIs without ARIA roles.

Evidence caveats: counts are grep measurements over the working tree on this date; contrast ratios were computed from Tailwind default colours; screenshots show public pages only because the authenticated dashboard needs a database that was not run.

## Coverage

Read in depth: `CLAUDE.md`, `FOLDER-STRUCTURE.md`, `TODO.md`, `tailwind.config.ts`, `app/globals.css`, `app/layout.tsx`, `next.config.js`, `public/manifest.json`, `scripts/generate-brand-assets.mjs`, `lib/public-site/{color,skip-link,inline-markup,blog-image}.ts`, `lib/hooks/useDialog.ts`, `lib/nav/active.ts`, `lib/json-ld.ts`, `lib/format.ts`, `lib/dates.ts`, `lib/amenities.ts`, `lib/automations/status.ts`, `lib/resend/emails.ts`, `lib/host-input/response-error.ts`, `app/page.tsx`, `app/(auth)/login` and `signup`, `app/(dashboard)/layout.tsx`, `dashboard/page.tsx`, `analytics/page.tsx`, `app/blog/[slug]/page.tsx`, the error, not-found and global-error pages, and about 60 components across `layout`, `ui`, `admin`, `automations`, `bookings`, `calendar`, `dashboard`, `settings`, `notifications`, `onboarding`, `marketing`, `legal`, `guest`, `cleaning`, `properties`, `stay` and `booking`.

Measured by grep: palette family, radius, shadow, type size, breakpoint, z-index, motion, hex and accessibility-attribute counts. Contrast ratios were computed from Tailwind default colours. The app was run in a scratch copy outside the repo (public routes `/`, `/login`, `/signup`, `/tools/*`, `/blog`, `/legal`, 404) and six screenshots were captured into `shots/`. Open audit findings in `docs/audit/open` were grepped for UI items.

Sampled by size and exports only, not read line by line: `components/pricing`, `components/cleaning` (CleanersManager, CleanerForm), `components/channels`, `components/team`, `components/guests`, `components/addons`, `components/billing`, the property editors in `components/properties` (PropertyEditForm, RecommendationsEditor, ReviewsManager, InventoryEditor, HouseGuideForm, ImportFromUrlModal), authenticated pages under `app/(dashboard)` other than dashboard and analytics, admin sub-pages other than the overview, and the `invite`, `review`, `booking` and `foreign-guest-registration` public pages.

Skipped as outside the experience lens, with reason: `app/api` (83 route handlers, server logic), `prisma/` schema, server modules in `lib/` (`auth`, `payments`, `billing`, `ical`, `airbnb`, `cleaning`, `automations` scheduler and sender, `host-input` validation, `guest` rules, `stripe`, `rate-limit`, `db`), `middleware.ts`, `auth.ts`, `types/`, `tests/unit` (203 files, used only as evidence of tested UI leaf modules and wiring guards), `docs/audit` (read only for UI findings), `package-lock.json`, `nixpacks.toml`, `.eslintrc.json`, `tsconfig.json`. `.env.example` was not opened and no secret values were read or copied; no secrets were found.
