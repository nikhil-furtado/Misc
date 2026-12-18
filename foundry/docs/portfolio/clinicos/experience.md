# clinicos - Experience lens (visual and interaction layer)

Repo surveyed: `/home/user/clinicos` (read-only). Frontend only: `frontend/` (React 19 SPA, Vite 8, Tailwind 3.4, JS/JSX). All counts below are grep or build measurements made during this survey, not estimates; where something is inferred it says so.

Screenshots (rendered from a scratch copy of the frontend with the API mocked; sample data is invented by the survey, not from the repo):

| File | What it shows |
|---|---|
| `shots/landing-hero.jpg` | Marketing landing hero (dark navy hero token, blue CTA, terminal-style HUD) |
| `shots/landing-pricing.jpg` | Pricing section with monthly/annual toggle and highlighted plan card |
| `shots/login.jpg` | Split-screen login |
| `shots/app-dashboard.jpg` | In-app Home dashboard inside the app shell |
| `shots/app-queue.jpg` | Routed queue table (QueueBoard) |
| `shots/app-patients.jpg` | Patient Directory list template with sidebar shell |

## Design language

**Character.** A light "premium SaaS" canvas in the Stripe/Linear vein for a clinic product: slate-50/white surfaces, slate-900 Outfit headings, Inter body, hairline `border-slate-200` (1387 uses), `rounded-xl`/`rounded-2xl` cards with `shadow-sm`, soft tinted status pills, and gradient accents (blue-600 to indigo-500 brand tile, amber-to-orange and emerald-to-teal callouts, photo hero with gradient overlays on login). Glassmorphism is a seasoning (`backdrop-blur`, white/70 panels) rather than the base.

**Density and rhythm.** Information-dense. Text is small and heavy: `text-xs` 1684 uses vs `text-sm` 986, arbitrary micro sizes `text-[10px]` 664, `[11px]` 233, `[9px]` 177, `[8px]` 28; weights lean bold (`font-bold` 2407, `font-black` 560, `font-medium` 465, `font-semibold` 450). Micro-labels are uppercase with wide tracking (`uppercase` 934, `tracking-wider` 689, `tracking-widest` 57). Outfit (`font-display`) is applied 290 times to headings and big numbers; `font-mono` 113 times for IDs, phone numbers and UHIDs. Numeric tables never use `tabular-nums` (0 uses).

**Colour usage.** Neutral slate does 7537 class uses; blue 1548 and indigo 1403 share the "primary" role (see Inconsistencies); emerald 1134 = success/available/completed; amber 358 = waiting/warning; rose 317 and red 259 = danger/cancelled; purple 125 and violet = in-consultation/telemedicine. Status colour is always "tint-50 background + tone-700 text + tone-200 ring/border", rounded-full pill.

**Shape and elevation.** Radius ladder by use: `rounded-xl` 1050, `rounded-full` 601, `rounded-2xl` 562, `rounded-lg` 414, `rounded` 152, `rounded-3xl` 137 (modals and bottom sheets). Shadows are light: `shadow-sm` 459, `shadow-md` 180, `shadow-lg` 90, `shadow-2xl` 77 (modals); `shadow-xs` (149) and `shadow-2xs` (64) are Tailwind v4 names that emit no CSS on the installed v3.4 (see Inconsistencies).

**Motion.** Framer-motion is pervasive (49 of 69 JSX files): fade/slide entry on pages and cards, staggered KPI cards (`delay: idx * 0.07`), `AnimatePresence` for modals, accordions and toasts (66 uses), scroll reveals with `whileInView` (16), spring toggles and banners, infinite `animate-pulse` (82) / `animate-ping` (19) / marquee for "live" cues. No `prefers-reduced-motion` handling anywhere.

**Light only, with dark islands.** There is no dark mode (0 `dark:` classes). History from `gemini.md` and `progress.md`: a dark navy landing was built on 2026-06-16, then everything was converted to light on 2026-09-08/09 ("eliminate all dark"). Dark surfaces that remain by design: the Encounter (EMR) patient header, the patient Emergency Health Pass and pillbox cards, ImageViewer, the video call room, the ABHA card, and the landing hero (token `#0B132B`).

**Imagery.** Nine hero/section images in `frontend/public/assets/` (PNG/JPG, 487-913KB each, about 5.9MB total, unoptimised), lucide line icons everywhere (stroke style, no icon font), initials avatars with blue-to-indigo gradient, emoji used as labels in a few places (slot buckets). The favicon is the default Vite bolt logo (`#863bff`).

**Tone of the product surface.** Confident, outcome-claiming and India-specific (OPD, UHID, ABHA/ABDM, Jan Aushadhi, Rx); see Content and copy.

## Tokens

All values read from source. Where a value is derived (not literally in a file) it says "derived".

### CSS variables (`frontend/src/index.css`, `:root`, HSL triplets, shadcn convention)

| Variable | Value | Approx. hex (derived) |
|---|---|---|
| `--background` | `0 0% 100%` | #FFFFFF |
| `--foreground` | `222.2 47.4% 11.2%` | #0F172A (slate-900) |
| `--muted` | `210 40% 96.1%` | #F1F5F9 (slate-100) |
| `--muted-foreground` | `215.4 16.3% 46.9%` | #64748B (slate-500) |
| `--popover` | `0 0% 100%` | #FFFFFF |
| `--popover-foreground` | `222.2 47.4% 11.2%` | #0F172A |
| `--card` | `0 0% 100%` | #FFFFFF |
| `--card-foreground` | `222.2 47.4% 11.2%` | #0F172A |
| `--border` | `214.3 31.8% 91.4%` | #E2E8F0 (slate-200) |
| `--input` | `214.3 31.8% 91.4%` | #E2E8F0 |
| `--primary` | `221.2 83.2% 53.3%` | #2563EB (blue-600) |
| `--primary-foreground` | `210 40% 98%` | #F8FAFC |
| `--secondary` | `210 40% 96.1%` | #F1F5F9 |
| `--secondary-foreground` | `222.2 47.4% 11.2%` | #0F172A |
| `--accent` | `210 40% 96.1%` | #F1F5F9 |
| `--accent-foreground` | `222.2 47.4% 11.2%` | #0F172A |
| `--destructive` | `0 100% 50%` | #FF0000 |
| `--destructive-foreground` | `210 40% 98%` | #F8FAFC |
| `--ring` | `221.2 83.2% 53.3%` | #2563EB |
| `--radius` | `0.75rem` | 12px |

There is no `.dark` block and no `--success`/`--warning`/`--info` variables (the standard shadcn set is complete otherwise).

### Tailwind extensions (`frontend/tailwind.config.js`)

| Key | Value |
|---|---|
| `content` | `./index.html`, `./src/**/*.{js,ts,jsx,tsx}` |
| `theme.container` | `center: true`, `padding: 2rem`, `screens['2xl']: 1400px` |
| `colors.*` | each shadcn token mapped to `hsl(var(--token))`: border, input, ring, background, foreground; DEFAULT/foreground pairs for primary, secondary, destructive, muted, accent, popover, card |
| `borderRadius.lg` | `var(--radius)` = 0.75rem |
| `borderRadius.md` | `calc(var(--radius) - 2px)` = 10px (derived) |
| `borderRadius.sm` | `calc(var(--radius) - 4px)` = 8px (derived) |
| `fontFamily.sans` | `["Inter", "sans-serif"]` |
| `fontFamily.display` | `["Outfit", "sans-serif"]` |
| `boxShadow.soft` | `0 4px 20px -2px rgba(0,0,0,0.05)` |
| `boxShadow.float` | `0 10px 40px -10px rgba(0,0,0,0.08)` |
| `plugins` | none (no tailwindcss-animate, forms or typography) |

Derived consequence: `rounded-lg` (0.75rem) equals the default `rounded-xl` (0.75rem), so the two used 414 and 1050 times are visually identical.

### Fonts (`frontend/index.html`, Google Fonts link, `display=swap`)

| Family | Weights loaded | Role |
|---|---|---|
| Inter | 400, 500, 600, 700 | body, UI (Tailwind `font-sans`) |
| Outfit | 500, 600, 700, 800 | headings, big numbers (`font-display`) |
| system monospace | n/a | `font-mono` for IDs (113 uses) |
| Plus Jakarta Sans / Helvetica Neue / system-ui | not loaded | print-popup windows only |

Body rule in `index.css`: `bg-background text-foreground font-sans antialiased selection:bg-primary/10`, plus a fixed dotted background `radial-gradient(#e5e7eb 1px, transparent 1px)` at 24px. Headings: `tracking-tight font-semibold text-slate-900`. (The dotted background is not visible in the app-shell screenshots.)

### Custom CSS utilities (`index.css`)

| Class | Definition | Uses |
|---|---|---|
| `.animate-in` | 0.4s ease-out forwards, from opacity 0 and translateY(10px) | 72 |
| `.animate-fade` | 0.3s fade | few |
| `.premium-glass` | `bg-white/70 backdrop-blur-xl` | 0 |
| `@media print` | `.print-rx-container` rules | Encounter print |

### Landing-page local palette (`LandingPage.jsx`, object `C`, about line 22)

| Key | Value |
|---|---|
| hero | `#0B132B` |
| heroMid | `#1C2541` |
| primary | `#2563EB` |
| primaryBright | `#3B82F6` |
| primaryDark | `#1E40AF` |
| emerald | `#10B981` |
| indigo | `#6366F1` (barely used) |

### Semantic colour maps found in code

| Domain | Mapping |
|---|---|
| Appointment type (Analytics `APPOINTMENT_TYPE_COLORS`) | appointment `#3b82f6`, telemedicine `#8b5cf6`, walk_in `#10b981` |
| Appointment status (Analytics `STATUS_COLORS`) | scheduled `#64748b`, arrived `#3b82f6`, in_consultation `#8b5cf6`, completed `#10b981`, cancelled `#f43f5e`, no_show `#f97316` |
| Demographic donut (`DEMO_COLORS`) | `#3b82f6`, `#8b5cf6` |
| Chart chrome | gridlines `#e2e8f0`, axis text `#64748b` |
| Queue status (QueueBoard `getStatusConfig`) | waiting amber, in_consultation blue, billing purple, done emerald, skipped rose |
| Wait-time chip (Queue.jsx) | green under 15 min, amber over 15, red over 30 |
| Vitals lines (PatientProfile) | `#ef4444`, `#3b82f6`, `#8b5cf6`, `#10b981` |
| Tone triplets (Home `colorMap`) | blue, violet, emerald, amber, indigo; each bg-50 / text-600 / badge |
| WhatsApp mock (WhatsAppDemo) | header `#008069`, bg `#e5ddd5`, outgoing `#d9fdd3`, button `#00a884`, ticks `#53bdeb`, input bar `#f0f2f5`, text `#111b21` |

### Measured scale usage (grep counts over `frontend/src`)

| Category | Values (uses) |
|---|---|
| Colour families | slate 7537, blue 1548, indigo 1403, emerald 1134, amber 358, rose 317, red 259, purple 125 |
| Top classes | border-slate-200 1387, text-slate-500 956, text-slate-900 811, text-slate-400 797, bg-slate-50 769 |
| Radius | rounded-xl 1050, rounded-full 601, rounded-2xl 562, rounded-lg 414, rounded 152, rounded-3xl 137 |
| Shadow | shadow-sm 459, shadow-md 180, shadow-xs 149 (no CSS), shadow-lg 90, shadow-2xl 77, shadow-2xs 64 (no CSS) |
| Text size | text-xs 1684, text-sm 986, text-lg 156, text-2xl 146, text-xl 120, text-3xl 113; text-[10px] 664, [11px] 233, [9px] 177, [8px] 28, [7px] 3 |
| Weight | font-bold 2407, font-black 560, font-medium 465, font-semibold 450, font-extrabold 153 |
| Breakpoints | sm: 433, md: 256, lg: 224, xl: 7 |
| Containers | max-w-7xl 43, 4xl 33, 6xl 27, 5xl 13 |
| z-index | z-10 157, z-50 87 |
| Duration | duration-200 46, -300 45, -500 43 |
| Animation | animate-spin 168, animate-pulse 82, animate-in 72, animate-ping 19 |
| Icon-button sizes | w-6/7/8 with h-6/7/8: 261 uses (below the 44px touch target) |

### Layout constants

| Item | Value |
|---|---|
| App sidebar | `w-52` (208px), white, `border-r` |
| Admin sidebar | `w-64` (256px) |
| Content padding | `p-4 md:p-8 pb-24` |
| Mobile bottom nav (app) | fixed, `h-16`, 4 items |
| Patient portal frame | `max-w-[400px] h-screen`, bottom nav `absolute bottom-0 pb-5`, 7 tabs, labels 9px |
| Phone mockup | `max-w-[400px] h-[800px] rounded-[3rem] border-[8px]` |
| Page-level `h-screen` | 56 uses, 0 `dvh`/`svh`, 0 `safe-area` |

### Motion constants

| Pattern | Value |
|---|---|
| Entry (CSS) | `.animate-in` 0.4s ease-out, 10px rise |
| Marketing variants | `fadeUp` / `stagger` with ease `[0.16, 1, 0.3, 1]` (FeaturesPage) |
| KPI stagger | `delay: idx * 0.07` (Home) |
| Typical transition | `duration: 0.2` (14 uses) |
| Springs | stiffness 350 / damping 25 (OfflineBanner); stiffness 500 / damping 30 (pricing toggle); 9 spring uses in total |
| Reduced motion | none |

### Formats

| Item | Convention |
|---|---|
| Currency | rupee sign everywhere; `toLocaleString('en-IN')` (44 uses incl. variants) mixed with `toFixed(2)` (33 uses, no lakh grouping) |
| Dates (date-fns) | `dd MMM yyyy`, `yyyy-MM-dd`, `dd/MM/yyyy hh:mm a`, `EEEE, MMMM d, yyyy` |
| Dates (Intl) | `toLocaleDateString` with `en-IN`, `en-GB` and `en-US` mixed |
| Time | 12-hour with am/pm |

## Theming mechanism

- **Defined:** shadcn-style HSL variables in `:root` of `frontend/src/index.css`, surfaced as Tailwind colours in `frontend/tailwind.config.js` (`hsl(var(--primary))` etc.). Changing `--primary` would recolour only `bg-primary`/`text-primary`-class usages.
- **Not adopted:** a repo-wide grep finds 0 uses of the semantic classes (`bg-primary`, `text-foreground`, `bg-card`, `border-border`...) in JSX. Components use raw palette classes (`bg-blue-600`, `text-slate-900`, `border-slate-200`). `.premium-glass` has 0 uses; `shadow-soft`/`shadow-float` 4 uses.
- **Consequence:** there is no runtime theme switch, no brand-colour swap, no dark mode (no `.dark` block, 0 `dark:` classes, no `class`/`data-theme` toggling code). The dark-to-light flip in Sept 2026 was a manual rewrite of hundreds of class strings, which is the evidence that the token layer was decorative.
- **Per-surface local theming** exists only as ad-hoc objects: the landing `C` palette and per-page `colorMap`/`STATUS_CONFIG` maps.
- **Multi-tenant branding:** none in the UI shell. The clinic name is shown under the brand ("Sample Care Clinic" in the screenshot) but colours, logo and fonts are fixed.
- **What a Foundry token layer should do (recommendation, not present in clinicos):** semantic tokens including success/warning/danger/info and tone tints, `.dark` block, brand hue variables, and an ESLint or CI rule forbidding raw palette classes in app code.

## Component inventory

There is no component library: no shadcn/radix/headless-ui/cva, no form library, no toast library. `frontend/src/components/` has 5 shared files plus `marketing/` (Navbar, Footer). Everything else is inline JSX repeated per page.

| Component / pattern | Where | Variants and notes | Shared or forked |
|---|---|---|---|
| Buttons (primary, secondary, ghost, danger, icon) | inline everywhere | solid blue-600 (43) vs indigo-600 (40) CTAs; slate-900 (28) and emerald-600 (21) alternatives; 687 `<button>` vs 238 `type="button"`; `btn`/`btn-ghost`/`btn-emerald` classes in InvoiceDetail are undefined | forked |
| Inputs / selects / textareas | inline everywhere | `bg-slate-50 border-slate-200 rounded-xl` with leading lucide icon; `focus:ring` rather than `focus-visible` (101 `focus:outline-none`); 332 `<label>` but only 5 `htmlFor` | forked |
| Card / panel | inline everywhere | white, `rounded-2xl`, `border-slate-200`, `shadow-sm`; some gradient callouts | forked |
| Status badge / chip | Appointments (`StatusBadge`, `TypeBadge`), QueueBoard `getStatusConfig`, Billing `getStatusBadge`, Home `STATUS_CONFIG`, Patients `GENDER_COLORS`, IPD, SuperAdminClinics | six implementations, mismatched vocabularies | forked x6 |
| Avatar (initials) | Patients, PatientApp, DoctorDirectory | gradient tile with initials | forked |
| Data table | Patients, Appointments, Billing, QueueBoard, Labs, Inventory | uppercase micro header row, row hover, action column | forked |
| Pagination | Patients (5-page window), Appointments | prev/next + numbered | forked |
| Search input with debounce | Patients (hook, min 2 chars) | local client-side search for small lists (findings lesson 26) | partly |
| Segmented control / tab pills | Analytics x5, PatientApp, Billing, Appointments | `bg-slate-100 p-1 rounded-xl/2xl`, active `bg-white shadow-sm`; time-range pills active `bg-slate-900 text-white` | forked |
| Vertical settings tabs | Settings.jsx | `bg-blue-50 text-blue-700` active | forked |
| Modal / drawer / bottom sheet | 64 `fixed inset-0` overlays | centred dialogs, right drawers (Encounter), bottom sheets `items-end sm:items-center rounded-t-3xl` (PatientApp) | forked, no a11y |
| Toast | InvoiceDetail (inline `fixed top-6 right-6`), TeleConsult | only two ad-hoc copies | forked |
| Native dialogs | 146 `alert/confirm/prompt` calls | e.g. SuperAdminClinics plan/suspend/impersonate | n/a |
| Command palette | SuperAdminLayout (Cmd/Ctrl+K) | cross-tenant search | single |
| Offline banner | `components/OfflineBanner.jsx` | 4 states, spring pill, Sync Now | shared |
| Error boundary | `components/ErrorBoundary.jsx` | class component, reload card | shared |
| Route guard | `components/ProtectedRoute.jsx` | roles, superadmin redirect, loading, Account Not Configured | shared |
| Page loader | `App.jsx` `PageLoader` | spinner for 60 lazy pages | shared |
| CSV import wizard | `components/CSVImportWizard.jsx` | 4 steps | shared (patient-specific) |
| Image viewer | `components/ImageViewer.jsx` | zoom, brightness, contrast, drag | shared |
| Stat / KPI card | Home, IPD, SuperAdminDashboard | `colorMap` tones; sparkline variant | forked |
| Sparkline / charts | Analytics, SuperAdminDashboard, PatientProfile | recharts Area/Composed/Pie/Line | inline |
| Chart tooltip | Analytics `CustomTooltip` | dark slate-900/95 blur card | single |
| Progress ring / score bar | PatientApp pillbox ring (r=28), SuperAdminDashboard health index | SVG | inline |
| Accordion | LandingPage FAQ, PricingPage FAQ | AnimatePresence height | forked x2 |
| Pricing card + toggle | LandingPage, PricingPage | spring toggle; highlighted plan ring | forked x2 |
| Marquee strip | LandingPage | infinite scroll text | inline |
| Mega-menu navbar | `components/marketing/Navbar.jsx` | Compare/Resources dropdowns, mobile accordion | shared by 15 pages |
| Footer | `components/marketing/Footer.jsx` | 6 columns | shared by 15 pages |
| Time-slot picker | DoctorDirectory drawer, ClinicBooking | Morning/Afternoon/Evening | forked x2 |
| Star rating | DoctorDirectory `StarRating` | display | single |
| Bed/resource grid | IPD | 2/4/6 columns, status dots | single |
| Phone chat mockup | WhatsAppDemo | scripted typing | single |
| Digital ID / health pass | PatientApp | dark metallic card + QR | single |
| Video call UI | TeleConsult, PatientTelemedicine, PatientWaitingRoom | PIP, control bar | forked |
| Drag-reorder list | Queue.jsx (unrouted) | `Reorder.Group` | single |
| Date navigator | Appointments | prev, next, Today | single |
| Signature pad | Settings `DoctorProfileForm` | canvas | single |
| Empty states | about 55 ad-hoc | icon circle + title + hint | forked |
| Loading | 191 `Loader2` spinners; about 1 skeleton | colour varies (blue, sky, indigo, purple) | forked |

## Layouts and page templates

| Template | File(s) | Structure |
|---|---|---|
| Marketing page | 15 files in `pages/marketing/`, `components/marketing/*` | fixed Navbar, stacked sections on slate-50/white with `max-w-7xl`/`6xl`/`5xl` wrappers, FAQ and CTA band, Footer |
| Landing page | `LandingPage.jsx` | Hero (HUD terminal mock, 2x2 StatBox, scribe pill, avatar trust strip) > Marquee > Platform primer > Flagship bento > Jan Aushadhi explorer > Growth showcase > ABDM scorecard quiz > Specialty showcase > Case studies > Insights hub > Feature tabs > Resource library > ROI calculator > Competitor banner > Pricing > Testimonials > FAQ > Final CTA > Footer |
| Auth split screen | `Login.jsx` | 2 columns: form on white, hero photo with glass quote card (hidden below `lg`) |
| App shell | `Dashboard.jsx` | w-52 sidebar (brand tile, role/flag-gated nav, user footer), mobile header + 4-item bottom nav, `p-4 md:p-8 pb-24` content, Outlet |
| Admin shell | `superadmin/SuperAdminLayout.jsx` | w-64 sidebar with badges, health pill, broadcast pill, Cmd/Ctrl+K spotlight |
| KPI dashboard | `Home.jsx`, `IPD.jsx`, `SuperAdminDashboard.jsx` | greeting header, KPI card row, live list + schedule, quick actions, gradient callout |
| List page | `Patients.jsx`, `Appointments.jsx`, `Billing.jsx` | H1 + subtitle + action buttons, search/filter card, table, pagination, empty state |
| Board | `QueueBoard.jsx` (routed), `Queue.jsx` (not routed) | status chips, role-based row actions; drag-reorder cards and wait chips in the unrouted one |
| EMR / detail workspace | `Encounter.jsx`, `PatientProfile.jsx` | dark navy patient header with chips and allergy alert, action-button row, sectioned form, right drawers, print preview |
| Settings | `Settings.jsx` | left vertical tabs, right sub-panels |
| Rapid-entry form | `NewPatient.jsx` | oversized single-field steps, Enter to advance |
| Wizard modal | `CSVImportWizard.jsx`, `PatientOnboarding.jsx` (5 steps) | step indicator, back/next footer, summary |
| Patient mobile portal | `patient/PatientApp.jsx` | 400px frame, sticky header, switcher chips, segmented sub-tabs, 7-tab bottom nav, bottom-sheet modals |
| Public booking / directory | `patient/DoctorDirectory.jsx`, `ClinicBooking.jsx`, `PublicDoctorProfile.jsx` | search + filter chips, cards, compare deck, instant-booking drawer |
| Public document | `patient/PublicPrescription.jsx`, `PublicReview.jsx` | single-column card, `print:hidden` controls, language switcher |
| Print documents | Encounter Rx, InvoiceDetail, Labs | A4 or 80mm thermal via injected `@page` style; letterhead toggle |
| Video call | `TeleConsult.jsx`, `PatientTelemedicine.jsx`, `PatientWaitingRoom.jsx` | dark full-height room, PIP, floating control bar |

Responsive approach: mobile-first Tailwind with `sm:` (433 uses) dominant, `md:` 256, `lg:` 224, `xl:` 7. The main app sidebar is simply hidden on mobile (no drawer) and replaced by a 4-item bottom nav chosen by name filter. Heights use `h-screen` (56) with no dynamic-viewport units.

## UX patterns

- **Role and feature-gated navigation.** Nav items filtered by `user.role` and feature flags (`FeatureFlagContext`, which defaults flags to true); `ProtectedRoute` supports `roles`, redirects superadmins, and shows loading and "Account Not Configured" states.
- **Route-level code splitting.** About 60 `React.lazy` pages behind one `PageLoader`; vite `manualChunks` for react, query, motion, charts, icons. Real build (scratch copy): 84 JS chunks, CSS 155,711 bytes (21,845 gzip), largest chunk vendor-charts 502KB (140KB gzip).
- **Data fetching feel.** react-query with `staleTime` 30s and `retry` 1; hooks per domain in `src/hooks/*`; loading is a spinner (191 `Loader2`), nearly no skeletons.
- **Offline-first write path.** `api.js` axios interceptors queue failed offline writes in localStorage (`offline_sync_queue`), apply optimistic cache updates, cache GET responses (`api_cache_<url>`), and replay on reconnect with an `X-Offline-Replay` header; `OfflineBanner` shows offline, syncing, success and error states with a Sync Now button; the service worker bypasses `/api/` and socket.io. 401 clears the token and redirects to /login.
- **Search.** Debounced input with a 2-character minimum (Patients); client-side filtering for small lists.
- **Queue handling.** Live queue chips and wait-time colour thresholds (15/30 min), urgent flags, token numbers, drag-to-reorder (unrouted Queue.jsx), role-based row actions that are hover-reveal on desktop (`opacity-100 lg:opacity-0 lg:group-hover:opacity-100`).
- **Rapid entry.** NewPatient "Fast Registration": large single-line inputs, Enter-to-advance using refs, DOB-to-age calculation, target "check-in under 60s" (gemini.md).
- **Wizards and bulk operations.** 4-step CSV importer with auto column mapping, validation, results summary, template download; 5-step patient onboarding.
- **Segmented sub-navigation.** Pill segmented controls inside pages (Analytics, PatientApp, Billing) rather than routes; Care Circle chips for switching family members.
- **Overlays.** Everything modal is a hand-rolled `fixed inset-0` layer with framer-motion; bottom sheets on mobile, centred dialogs on desktop.
- **Keyboard.** One global shortcut (Cmd/Ctrl+K in the admin console) and one Escape handler app-wide; rapid-entry uses Enter. 6 `onKeyDown` handlers in total; 0 `tabIndex`.
- **Feedback.** One inline success toast (InvoiceDetail), one transient success message (FollowUpPanel, 4s), otherwise 146 native alert/confirm/prompt.
- **Printing.** Print preview pages with paper-size switch (A4 vs 80mm thermal), letterhead toggle and top margin offset; `print:hidden` controls on public Rx.
- **Admin.** Impersonation stores the target token and user in localStorage and redirects to /dashboard with no persistent "you are impersonating" banner; broadcast banner pill; health pill with latency.
- **Public growth surfaces.** ROI calculator, ABDM readiness scorecard quiz, competitor pages, WhatsApp mockup preview, resource library, JSON-LD for SEO/AEO.
- **Patient-facing.** Health pass with QR, medication adherence ring, vaccination tracker tab, documents vault, family "Care Circle", live queue position card.
- **Clinical micro-UX.** Allergy chip that pulses in the EMR header, calculators drawer (mg/kg, eGFR CKD-EPI 2021, CHA2DS2-VASc, BMI, ASCVD, MAP), protocol bundles, consent pad, lab values highlighted in rose against reference/panic ranges.

## Content and copy

**Voice.** Direct, outcome-led and product-confident ("The Autonomous Clinic Operating System for India" is the hero headline). Feature names are capitalised noun phrases (Ambient AI Scribe Studio, Multilingual Rx, Protocol Bundles, Document Generator, Consent Pad, Clinical Calculators). Buttons are verb-first and short (Add Patient, Import CSV, Sync Now, Contact sales). Microcopy is functional: "Search by name, UHID, or phone number...", placeholder `doctor@clinic.com`.

**Vocabulary (India OPD).** OPD, IPD, UHID, ABHA/ABDM, Jan Aushadhi, NKDA, Rx, e-Rx, GST/Razorpay billing language, WhatsApp as primary comms channel; rupee currency; 12-hour times.

**Empty and error states (exact strings found).** "No patients yet" vs "No patients found" (search-aware, Patients.jsx); "No appointments found"; "No patients waiting" (Queue.jsx); "No patients currently admitted" (IPD.jsx); "All Clear!" (Home outstanding-dues card); "Account Not Configured" (ProtectedRoute); "Something went wrong" (ErrorBoundary). Empty-state hint lines are written per page.

**Marketing copy facts (all hard-coded, not data-driven).** Pricing: Starter 1,499/month (1,199 billed annually), Pro 2,999 (2,399), Enterprise Custom; duplicated in `LandingPage.jsx` and `PricingPage.jsx`. Social proof is inconsistent: hero "Trusted by 1,200+ doctors across 18 Indian cities", final CTA "Live on 500+ Outpatient Clinics", JSON-LD `aggregateRating` 4.9 from 540. Login shows a testimonial by a named persona ("Prime Care Clinic") and a "HIPAA Compliant" chip although the product targets India. Footer company line "ClinicOS Technologies Inc." and legal links `to="#"`.

**Honesty problems in shipped copy and demo content (verified in code).**
- Patient Emergency Health Pass hard-codes "No Known Drug Allergies" and "Verified Insurance Active"; defaults blood group "O+ Positive" and phone "+91 9876543210".
- Encounter header shows "NKDA (No Known Allergies)" whenever the allergy array is empty, which conflates "unknown/not recorded" with "none".
- ImageViewer shows a fixed "AI Radiologist" finding ("Suspected hairline fracture ... 94%") for any image, with an Unsplash fallback image.
- NewPatient "ABHA Lookup" fills a fixed sample identity after a `setTimeout` and then says "Identity Verified".
- DoctorDirectory fabricates fallbacks: rating 4.8, review count 32, "10+ Yrs Exp", "Available Today", satisfaction `88 + (rating - 4) * 11`, video fee 85% of fee.
- ROI shown as "{roi}x ROI" where the number is a percentage (about 2116 for default inputs).
- Rx translation UI says "AI Translating..."/"Auto-Translated" but the backend uses a static dictionary (`REGIONAL_INSTRUCTION_DICT`).
- Greeting derived from `user.name.split(' ')[0]` yields "Dr." for "Dr. Asha Mehra"; Home prints "Dr. {doctor_name}" even when the name already starts with "Dr." (double prefix); PatientApp header says "Good Morning," at all hours.

## Localisation

- **UI language:** English only. `<html lang="en">`, `og:locale` en_IN. No i18n library, no message catalogues, no RTL concern, `lang` never switches.
- **Where other languages exist:** prescription instruction translation only. Backend dictionary `REGIONAL_INSTRUCTION_DICT` in `backend/src/routes/ai.js` (about line 748) covers hi, mr, ta, te, bn, gu, kn; endpoint `POST /api/ai/translate-rx`. `Encounter.jsx` modal offers 7 languages with codes `hi`, `mr`, `ta`, `te`, `bn`, `gu`, `kn`; `PublicPrescription.jsx` offers 6 with different codes `en`, `hindi`, `marathi`, `telugu`, `tamil`, `bengali`. DoctorDirectory has a language filter with only Hindi and Marathi.
- **Fonts:** no Indic webfont loaded (Devanagari etc. fall back to system fonts, print popups use other fonts).
- **SEO signals:** JSON-LD lists `availableLanguage` English, Hindi, Tamil, Marathi, Bengali, which the UI does not deliver.
- **Formats:** en-IN where used (rupee, lakh grouping only in some places), mixed with en-GB and en-US date formats.
- **Gap for Foundry:** a single language registry (code, label, script, font stack), `Intl`-based number/date/currency helpers keyed by locale, and string extraction from day one.

## Inconsistencies

Each item was verified from code or from the built CSS.

1. **Token layer not adopted.** 0 semantic-class uses; raw slate/blue/indigo classes everywhere; `.premium-glass` 0 uses; `shadow-soft`/`shadow-float` 4.
2. **Phantom utilities that generate no CSS in the production build** (verified by searching the built stylesheet): `shadow-xs` (149 uses) and `shadow-2xs` (64) are Tailwind v4 names on v3.4; `backdrop-blur-xs`; nonexistent shades `text-slate-450/550/650/850`, `text-indigo-650`, `border-blue-550`, `border-slate-250`, `text-amber-350` (roughly 99, 46, 45, 35, 18, 17, 7 uses for the most common); `custom-scrollbar`, `hide-scrollbar`, `scrollbar-none`, `scrollbar-thin`; tailwindcss-animate names without the plugin (`zoom-in-95`, `fade-in`, `slide-in-from-bottom-4`; only custom `.animate-in` works); undefined `btn btn-ghost`/`btn-emerald`/`card` (InvoiceDetail buttons are unstyled); `tooltip`/`data-tip` in ImageViewer; invalid scale values `py-0.2`, `w-4.5`, `sm:w-18`. (`bg-slate-950` does exist.)
3. **Primary colour split.** blue-600 CTAs (43) vs indigo-600 (40), plus indigo-700 33, blue-700 23, slate-900 28, emerald-600 21. Login, superadmin and queue "Call In" use indigo; Patients, Appointments, Settings use blue; the landing uses a blue-to-indigo gradient. Page H1s have about 10 class variants (`text-2xl`/`text-3xl`, bold/extrabold/black).
4. **Accessibility gaps.** 64 `fixed inset-0` overlays with 0 `role="dialog"`/`aria-modal` and 1 Escape handler; 3 `aria-` attributes and 2 `sr-only` in total; 332 `<label>` vs 5 `htmlFor`; 0 `tabIndex`; 2 clickable `<div onClick>`; 687 `<button>` vs 238 `type="button"`; 0 `prefers-reduced-motion`; infinite animations (`animate-pulse`, `animate-ping`, marquee); hover-only actions (QueueBoard, IPD bed overlay, Home follow-ups); micro type (9-11px about 1000 uses; bottom-nav labels 9px); focus indication via `focus:ring` and 101 `focus:outline-none`; icon buttons below touch-target size (261 `w-6..8 h-6..8`).
5. **Mobile.** 56 `h-screen`, no `dvh`/`svh`, no `safe-area`; PatientApp is a fixed 400px frame with a cramped 7-tab bottom nav; app shell has no mobile drawer and the bottom nav shows only 4 names (Dashboard, Patients, Telemedicine, EMR / Rx).
6. **Feedback infrastructure missing.** No toast system (two ad-hoc copies), 146 native dialogs, one skeleton vs 191 spinners (four colour variants), 55 ad-hoc empty states, six status-badge implementations with mismatched status vocabularies (Home bug: `STATUS_CONFIG` keyed by appointment statuses is fed queue statuses, so "waiting" and "billing" render as "Scheduled").
7. **Duplicated UI blocks.** Five copy-pasted segmented-tab blocks in Analytics; repeated settings nav buttons; slot buckets duplicated in two files; pricing plans and FAQs duplicated; two different ROI calculators (LandingPage vs PricingPage) with different assumptions.
8. **Formatting.** `toFixed(2)` (33) next to `toLocaleString('en-IN')` (44); mixed `en-IN`/`en-GB`/`en-US` locales and several date-fns patterns; no shared formatter. `CustomTooltip` hard-codes the rupee sign by series name containing "revenue" and " min" for "wait".
9. **Content honesty / safety.** See Content and copy (hard-coded allergies and insurance, fake AI finding, simulated ABHA verification, fabricated ratings, percent shown as "x", "AI Translating" on a static dictionary, inconsistent social proof, "HIPAA Compliant" chip, "Dr. Dr.", hard-coded greeting).
10. **Stale API usage.** `SuperAdminClinics.jsx` quota modal reads `updateQuotas.isLoading` (react-query v5 uses `isPending`), so the spinner never shows. No impersonation banner. Login "Forgot password?" and "Contact sales" are `href="#"`.
11. **Privacy and performance.** QR codes are produced by a third party (`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=CLINICOS-PATIENT-${patient.id}`; ABHA QR likewise) so patient identifiers leave the system, against the repo's own data-residency rule in `gemini.md`; Google Fonts external dependency; about 5.9MB of unoptimised PNG/JPG hero images with only 9 `loading="lazy"` for 47 `<img>` (46 with `alt=`); 502KB charts chunk.
12. **Dead and leftover code.** `src/App.css` (Vite template, not imported), `src/assets/{hero.png,react.svg,vite.svg}` and `public/icons.svg` unused; default Vite favicon is the brand logo and is referenced as the Organization logo in JSON-LD; `Queue.jsx` (691 lines, the richer board) imported in `App.jsx` but never routed; `Telemedicine.jsx` vs `TeleConsult.jsx` overlap; ESLint `no-unused-vars` and `exhaustive-deps` switched off; `frontend/.env.example` still names Supabase variables though Supabase was removed (migration 010).
13. **Mega-files.** PatientApp 4781, Encounter 4538, LandingPage 3679, PatientProfile 3098, Settings 2648, DoctorDirectory 2301 lines, each with inline modals and subcomponents.
14. **Undefined/odd CSS.** A no-op inline gradient (`linear-gradient(slate 1px...)`) in NewPatient; dotted body background not visible inside the shell.

## Module inventory

Scores: reuse 1-5 (usefulness in a different future app), maturity 1-5 (battle-testedness; none of these have frontend tests, so 3 is the ceiling), coupling (entanglement with clinic domain and this repo), effort to extract as a generic Foundry module (S hours, M a day, L several days).

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| `token-layer-hsl-vars` | design-tokens-theme | `frontend/src/index.css`, `frontend/tailwind.config.js` | 5 | 2 | low | S |
| `typography-surface-recipes` | design-tokens-theme | `frontend/index.html`, `frontend/src/index.css`, `frontend/tailwind.config.js` | 4 | 3 | low | S |
| `motion-presets` | design-tokens-theme | `frontend/src/index.css`, `frontend/src/pages/marketing/FeaturesPage.jsx`, `frontend/src/components/OfflineBanner.jsx`, `frontend/src/pages/Home.jsx`, `frontend/src/pages/marketing/LandingPage.jsx` | 4 | 2 | low | S |
| `clinic-app-shell` | app-shell-desktop-mobile | `frontend/src/pages/Dashboard.jsx` | 5 | 3 | medium | M |
| `patient-mobile-frame-shell` | app-shell-desktop-mobile | `frontend/src/pages/patient/PatientApp.jsx` | 3 | 2 | high | M |
| `offline-sync-banner` | app-shell-desktop-mobile | `frontend/src/components/OfflineBanner.jsx`, `frontend/src/contexts/OfflineContext.jsx`, `frontend/src/lib/api.js` | 4 | 3 | medium | M |
| `route-guard-and-loading-states` | app-shell-desktop-mobile | `frontend/src/components/ProtectedRoute.jsx`, `frontend/src/components/ErrorBoundary.jsx`, `frontend/src/App.jsx`, `frontend/src/main.jsx` | 4 | 3 | low | S |
| `pwa-service-worker` | app-shell-desktop-mobile | `frontend/public/sw.js`, `frontend/src/main.jsx` | 4 | 2 | low | S |
| `auth-split-screen-login` | layout-page-template | `frontend/src/pages/Login.jsx`, `frontend/public/assets/login_hero.png` | 5 | 3 | low | S |
| `admin-console-shell` | admin-console | `frontend/src/pages/superadmin/SuperAdminLayout.jsx` | 4 | 3 | medium | M |
| `kpi-dashboard-page` | layout-page-template | `frontend/src/pages/Home.jsx`, `frontend/src/pages/IPD.jsx`, `frontend/src/pages/superadmin/SuperAdminDashboard.jsx` | 4 | 3 | medium | M |
| `list-page-template` | layout-page-template | `frontend/src/pages/Patients.jsx`, `frontend/src/pages/Appointments.jsx`, `frontend/src/pages/Billing.jsx` | 5 | 3 | low | M |
| `settings-vertical-tabs-template` | layout-page-template | `frontend/src/pages/Settings.jsx` | 3 | 3 | medium | M |
| `status-badge-system` | ui-component | `frontend/src/pages/Appointments.jsx`, `frontend/src/pages/QueueBoard.jsx`, `frontend/src/pages/Billing.jsx`, `frontend/src/pages/Home.jsx`, `frontend/src/pages/Patients.jsx`, `frontend/src/pages/IPD.jsx`, `frontend/src/pages/superadmin/SuperAdminClinics.jsx` | 5 | 2 | low | S |
| `segmented-tabs-and-filter-pills` | ui-component | `frontend/src/pages/Analytics.jsx`, `frontend/src/pages/patient/PatientApp.jsx`, `frontend/src/pages/Billing.jsx`, `frontend/src/pages/Appointments.jsx` | 4 | 3 | low | S |
| `modal-drawer-bottom-sheet` | ui-component | `frontend/src/components/CSVImportWizard.jsx`, `frontend/src/pages/Encounter.jsx`, `frontend/src/pages/IPD.jsx`, `frontend/src/pages/Settings.jsx`, `frontend/src/pages/patient/PatientApp.jsx`, `frontend/src/pages/superadmin/SuperAdminClinics.jsx` | 5 | 2 | low | M |
| `toast-and-confirm-feedback` | ui-component | `frontend/src/pages/InvoiceDetail.jsx`, `frontend/src/pages/TeleConsult.jsx`, `frontend/src/pages/superadmin/SuperAdminClinics.jsx` | 5 | 1 | low | S |
| `command-palette-spotlight` | ui-component | `frontend/src/pages/superadmin/SuperAdminLayout.jsx` | 4 | 3 | medium | S |
| `pagination-and-empty-state` | ui-component | `frontend/src/pages/Patients.jsx`, `frontend/src/pages/Appointments.jsx`, `frontend/src/pages/IPD.jsx`, `frontend/src/pages/Queue.jsx` | 4 | 3 | low | S |
| `stat-kpi-card-and-sparkline` | ui-component | `frontend/src/pages/Home.jsx`, `frontend/src/pages/superadmin/SuperAdminDashboard.jsx`, `frontend/src/pages/IPD.jsx` | 5 | 3 | low | S |
| `progress-ring-and-score-bar` | ui-component | `frontend/src/pages/patient/PatientApp.jsx`, `frontend/src/pages/superadmin/SuperAdminDashboard.jsx` | 3 | 3 | low | S |
| `time-slot-picker` | ui-component | `frontend/src/pages/patient/DoctorDirectory.jsx`, `frontend/src/pages/patient/ClinicBooking.jsx` | 4 | 3 | low | S |
| `drag-reorder-queue-board` | ui-component | `frontend/src/pages/Queue.jsx`, `frontend/src/pages/QueueBoard.jsx` | 3 | 2 | medium | M |
| `resource-occupancy-grid` | ui-component | `frontend/src/pages/IPD.jsx` | 3 | 3 | medium | S |
| `phone-chat-mockup` | ui-component | `frontend/src/pages/patient/WhatsAppDemo.jsx` | 3 | 3 | low | S |
| `digital-id-pass-card` | ui-component | `frontend/src/pages/patient/PatientApp.jsx` | 3 | 2 | medium | S |
| `video-call-room-ui` | ui-component | `frontend/src/pages/TeleConsult.jsx`, `frontend/src/pages/patient/PatientTelemedicine.jsx`, `frontend/src/pages/patient/PatientWaitingRoom.jsx` | 3 | 2 | medium | M |
| `image-viewer-lightbox` | ui-component | `frontend/src/components/ImageViewer.jsx` | 3 | 2 | medium | S |
| `csv-import-wizard` | forms-validation | `frontend/src/components/CSVImportWizard.jsx` | 4 | 3 | medium | M |
| `rapid-entry-form-pattern` | forms-validation | `frontend/src/pages/NewPatient.jsx` | 3 | 2 | medium | S |
| `chart-theme-and-wrappers` | analytics-reporting | `frontend/src/pages/Analytics.jsx`, `frontend/src/pages/PatientProfile.jsx`, `frontend/src/pages/superadmin/SuperAdminDashboard.jsx`, `frontend/vite.config.js` | 4 | 3 | medium | M |
| `print-stylesheet-a4-thermal` | documents-pdf-export | `frontend/src/pages/Encounter.jsx`, `frontend/src/pages/InvoiceDetail.jsx`, `frontend/src/pages/Labs.jsx`, `frontend/src/index.css` | 4 | 3 | medium | M |
| `marketing-navbar-footer` | content-seo-marketing | `frontend/src/components/marketing/Navbar.jsx`, `frontend/src/components/marketing/Footer.jsx` | 4 | 3 | low | S |
| `landing-section-kit` | content-seo-marketing | `frontend/src/pages/marketing/LandingPage.jsx` | 5 | 3 | medium | L |
| `pricing-table-with-billing-toggle` | content-seo-marketing | `frontend/src/pages/marketing/LandingPage.jsx`, `frontend/src/pages/marketing/PricingPage.jsx` | 5 | 3 | low | S |
| `faq-accordion` | ui-component | `frontend/src/pages/marketing/LandingPage.jsx`, `frontend/src/pages/marketing/PricingPage.jsx` | 5 | 3 | low | S |
| `roi-calculator` | content-seo-marketing | `frontend/src/pages/marketing/LandingPage.jsx`, `frontend/src/pages/marketing/PricingPage.jsx` | 3 | 2 | medium | S |
| `readiness-scorecard-quiz` | content-seo-marketing | `frontend/src/pages/marketing/LandingPage.jsx`, `frontend/src/pages/marketing/ABDMScorecardPage.jsx` | 3 | 3 | medium | M |
| `competitor-comparison-pages` | content-seo-marketing | `frontend/src/pages/marketing/CompetitorHub.jsx`, `frontend/src/pages/marketing/CompetitorDetail.jsx` | 4 | 3 | medium | M |
| `seo-aeo-geo-bundle` | content-seo-marketing | `frontend/index.html`, `frontend/public/robots.txt`, `frontend/public/llms.txt`, `frontend/public/sitemap.xml` | 5 | 3 | low | S |
| `rx-language-switcher` | domain-vertical | `frontend/src/pages/Encounter.jsx`, `frontend/src/pages/patient/PublicPrescription.jsx` | 2 | 2 | high | M |
| `doctor-directory-marketplace-ui` | domain-vertical | `frontend/src/pages/patient/DoctorDirectory.jsx`, `frontend/src/pages/patient/PublicDoctorProfile.jsx` | 3 | 2 | high | L |
| `clinical-calculators-drawer` | domain-vertical | `frontend/src/pages/Encounter.jsx` | 2 | 3 | high | M |
| `lab-reference-range-table` | domain-vertical | `frontend/src/pages/Labs.jsx` | 2 | 3 | high | M |

## Module notes

**Recommended extraction order for Foundry** (each step unlocks the next):
1. `token-layer-hsl-vars` + `typography-surface-recipes` + `motion-presets`: take the variable list and recipe values from the Tokens section, add success/warning/danger/info tones, `.dark`, brand hues, tabular numerals, reduced-motion. Do not copy the usage pattern; the point is to make semantic classes the only option.
2. Primitives that clinicos lacks and the other modules depend on: `modal-drawer-bottom-sheet`, `toast-and-confirm-feedback`, `status-badge-system`, `segmented-tabs-and-filter-pills`, `pagination-and-empty-state`. Each exists only as copies; build once, with a11y (focus trap, Escape, aria-modal, aria-live, labels).
3. Shells: `clinic-app-shell` (config-driven nav, drawer on mobile, 5-item bottom nav, safe-area), `admin-console-shell` (+ `command-palette-spotlight`), `auth-split-screen-login`, `patient-mobile-frame-shell` (as a generic mobile shell, without the 400px frame), `route-guard-and-loading-states`.
4. Templates: `list-page-template`, `kpi-dashboard-page` (+ `stat-kpi-card-and-sparkline`, `progress-ring-and-score-bar`), `settings-vertical-tabs-template`, `chart-theme-and-wrappers`.
5. Infrastructure UX: `offline-sync-banner`, `pwa-service-worker` (add a manifest), `print-stylesheet-a4-thermal`, `csv-import-wizard` (inject field schema and submit callback).
6. Marketing kit: `marketing-navbar-footer`, `landing-section-kit` (split the 3679-line file into sections driven by content config), `pricing-table-with-billing-toggle`, `faq-accordion`, `seo-aeo-geo-bundle`, optional `roi-calculator`, `readiness-scorecard-quiz`, `competitor-comparison-pages`.
7. Domain-specific (keep as examples, low reuse): `doctor-directory-marketplace-ui`, `clinical-calculators-drawer`, `lab-reference-range-table`, `rx-language-switcher`, `time-slot-picker` (this one is broadly reusable for any booking app).

**High-value, near-ready (reuse 4-5):**
- `seo-aeo-geo-bundle`: the whole bundle is plain files plus a head block; parameterise brand, host, offers, FAQs; delete the fabricated `aggregateRating` and replace the default Vite favicon. `robots.txt` allows GPTBot, ChatGPT-User, ClaudeBot and similar crawlers and disallows `/api`, `/superadmin`, `/dashboard`. `sitemap.xml` has 10 URLs; generate it from the route table instead.
- `auth-split-screen-login`: 183 lines, props-ready. Needs: brand/hero/quote slots, working forgot-password link, remove fake testimonial and compliance chip, optional show-password toggle (none exists).
- `clinic-app-shell`: the nav array already has role and flag gating; add `mobile: true` flags instead of name filtering, a collapsible sidebar and a drawer for small screens.
- `list-page-template`: Patients.jsx is the cleanest source (275 lines): header, debounced search card, table with avatar and chips, 5-page window pagination, empty state with search-aware copy. Wrap as a column-driven `ListPage`.
- `offline-sync-banner`: the interface is `useOffline()` returning `isOnline, syncQueue, syncStatus, addToQueue, clearQueue, triggerManualSync`; parameterise storage keys and replay header; findings.md lessons 13-15 (service worker bypass, queue outside React context to avoid circular deps, axios adapter override) are the design notes.
- `csv-import-wizard`: map `SYSTEM_FIELDS` to a schema prop and replace the hard-wired `useBulkImportPatients` with an `onSubmit` prop; add parser unit tests.
- `chart-theme-and-wrappers`: use the colour maps in Tokens; replace the series-name sniffing in `CustomTooltip` with a formatter prop; lazy-load recharts (502KB chunk).

**Fix-before-reuse (safety or correctness):**
- `digital-id-pass-card`: swap the third-party QR service for client-side QR generation; remove hard-coded allergy and insurance claims; render explicit "not recorded" states.
- `image-viewer-lightbox`: delete the built-in fake AI finding and Unsplash fallback; accept annotations as props.
- `rapid-entry-form-pattern`: remove the simulated "Identity Verified" flow or label it as demo.
- `roi-calculator`: fix the percent-vs-multiplier display and reconcile the two calculators; expose assumptions.
- `doctor-directory-marketplace-ui`: render only real data (no fabricated rating, review count, "Available Today").
- `status-badge-system`: unify vocabularies; Home currently maps queue statuses through an appointment map.

**Dependencies and coupling notes.**
- `clinic-app-shell` depends on `AuthContext` and `FeatureFlagContext` (flags default to true); `admin-console-shell` depends on `useSuperAdmin` hooks; `offline-sync-banner` depends on `api.js` (token key `token`, 401 redirect to /login).
- Motion and modal modules depend on framer-motion 12; charts on recharts 3; icons on lucide-react 1.17. Foundry should keep these three as the default UI dependency set or wrap them.
- The EMR (`Encounter.jsx`), patient portal (`PatientApp.jsx`) and settings are domain-heavy mega-files; extract UI shells and drawers, not the clinical logic.

**Tailwind version trap for downstream builders.** The code base was written against v4 naming in places but installs v3.4.19. Foundry should either pin v3 and use only v3 names or move to v4 (with `@theme` tokens, which also suits the token goal) and verify built CSS.

## Coverage

**Read in full or nearly full:** `frontend/tailwind.config.js`, `src/index.css`, `index.html`, `vite.config.js`, `package.json`, `src/App.jsx`, `src/main.jsx`, `public/sw.js`, `public/robots.txt`, `public/llms.txt`, `public/sitemap.xml`, `pages/Dashboard.jsx`, `superadmin/SuperAdminLayout.jsx`, `Login.jsx`, `Home.jsx`, `QueueBoard.jsx`, `Queue.jsx`, `Patients.jsx`, `components/{CSVImportWizard,ErrorBoundary,ImageViewer,OfflineBanner,ProtectedRoute}.jsx`, `components/marketing/{Navbar,Footer}.jsx`, `contexts/OfflineContext.jsx`, `lib/api.js`.

**Read in slices or via targeted grep (large files):** `marketing/LandingPage.jsx`, `patient/PatientApp.jsx`, `Encounter.jsx`, `Analytics.jsx`, `Settings.jsx`, `InvoiceDetail.jsx`, `IPD.jsx`, `patient/DoctorDirectory.jsx`, `patient/PublicPrescription.jsx`, `patient/WhatsAppDemo.jsx`, `NewPatient.jsx`, `Appointments.jsx`, `Billing.jsx`, `superadmin/SuperAdminDashboard.jsx`, `superadmin/SuperAdminClinics.jsx`, `marketing/FeaturesPage.jsx`, `marketing/PricingPage.jsx`, `marketing/CompetitorHub.jsx`, `marketing/CompetitorDetail.jsx`.

**Counted or skimmed only (not inspected in depth, reason: size or low relevance to the visual layer):** `Marketing.jsx` (clinic-side marketing module, 1895 lines), `Inventory.jsx`, `Labs.jsx`, `PatientProfile.jsx`, `TeleConsult.jsx`, `Telemedicine.jsx`, `patient/PublicDoctorProfile.jsx`, `PatientOnboarding.jsx`, `PatientVault.jsx`, `ClinicBooking.jsx`, `PublicReview.jsx`, the other 12 marketing pages (About, CaseStudies, Contact, GrowthEngine, JanAushadhi, Legal, Migration, Resources, Specialties, ABDMScorecard, and so on), `superadmin/{AuditLogs,Settings,Subscriptions,Users}.jsx`, `BookAppointment.jsx`, `DoctorProfile.jsx`, `EMR.jsx`, `NewInvoice.jsx`. Counts in this report span all of `frontend/src` (69 JSX files).

**Skipped as out of scope for the experience lens:** `src/hooks/*.js` (data hooks), `src/contexts/AuthContext.jsx` and `FeatureFlagContext.jsx` (state, only their usage was noted), everything under `backend/` (only `routes/ai.js` `REGIONAL_INSTRUCTION_DICT` consulted for localisation evidence), `scratch/` (backend integration tests), `tools/`, `architecture/`, migrations, `package-lock.json`, and root docs `PRD.md`, `findings.md`, `progress.md`, `task_plan.md`, `gemini.md` (read for history and lessons only). No CLAUDE.md, AGENTS.md or README exists at the repo root.

**Dynamic evidence:** a scratch copy of the frontend was installed (344 packages) and built with vite (4.66s, 84 JS chunks, `dist/assets` 9.1MB, CSS 155,711 bytes / 21,845 gzip), and six screenshots were captured with Playwright against vite dev with the API intercepted; the built CSS was searched to prove which utility classes generate nothing. No clinicos files were modified; the scratch copy and its vite server (now stopped) lived outside this directory.

**Secrets:** none found. Only `frontend/.env.example` was opened (variable names only: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL`; values not recorded) and `backend/.env.example` exists but was not opened. A pattern scan over tracked files hit only the placeholder text `rzp_live_...` in `frontend/src/pages/Settings.jsx` (a placeholder, not a key).
