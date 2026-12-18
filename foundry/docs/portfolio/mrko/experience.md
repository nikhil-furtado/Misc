# mrko - Experience lens (visual and interaction layer)

Repo: `/home/user/mrko` (private, read-only). One application: `agency-os/` ("Agency OS" for Merako Media, a digital-marketing agency in India). Next.js 14.2.35 App Router, React 18.3.1, Tailwind 3.4.19, TypeScript 5.9, framer-motion 12.35, lucide-react 0.577, Zustand 5, next-auth 5 beta. No Radix, shadcn, cva, next-themes, recharts, tailwind-merge, tests, loading.tsx or i18n library exist. All numbers below were measured over `agency-os/src` unless stated. Evidence screenshots (local run with seeded mock data, Chromium 1440x900 unless noted) are in `shots/`.

Scoring used in this report: reuse 1-5 (5 = needed in nearly every app); maturity 1-5 (5 = tests + production evidence + documented lessons; the repo has no tests, so 3 is the ceiling here); coupling = entanglement with this repo's domain; effort S/M/L = hours/day/several days to extract.

## Design language

**Personality.** Dark-first "glassmorphism": translucent, blurred cards (`backdrop-filter: blur(20px) saturate(180%)`) floating over a fixed radial mesh gradient, a three-stop brand gradient (cyan `#0094F0` to violet `#6749F6` to magenta `#CE00FC`) reserved for primary buttons, the active nav item, avatars, the logo and gradient headlines. Mood: modern, techy, confident, dense. Numbers and status are shown as small coloured pills, thin bars and rings rather than heavy charts.

**Audience.** Four surfaces with different treatments:
1. Agency staff and owner: the dashboard (`(dashboard)`), dense CRM/operations UI, dark by default.
2. Agency clients: the client portal (`(client-portal)`), lighter, approval-centred.
3. Prospects: public proposal viewer (`(viewer)/p/[token]`), a long-scroll marketing page on an indigo hero.
4. Public: portfolio site, careers, join, onboarding and shoot-request forms (`(public)`), on near-black `#0a0a0f`.
Printable documents (proposal deck, invoice, contract, report, calendar) are a fifth, paper-white A4 surface.

**Brand rules actually written down.** There is no DESIGN.md, CLAUDE.md or style guide. The only stated rules are knowledge-base articles seeded in `agency-os/src/lib/kb-seed.ts`:
- Brand voice: "Professional + Inspirational. Modern + Futuristic. Direct + Crisp. Bold + Confident. We don't hedge. We don't pad."
- Design principles: maximum 2 typefaces; maximum 3 type sizes per layout; 8pt grid; body text at least 14 px for digital; line-height 1.4-1.6; never all-caps body copy; primary palette of 1-2 colours; "more whitespace = more premium"; social image specs 1080x1080, 1080x1350, 1080x1920, 1200x630, 1200x627, 1280x720.
- Manifesto values: Put Soul into Service; Smart Work Over Busy Work; Radical Ownership; Customer as North Star; Relentless Performance; Passion-Fueled Creativity; Grow Together; Legacy over Vanity.
- Client communication standards: response times (WhatsApp 2 h, email 4 h, urgent 30 min; business hours Mon-Sat 10am-7pm IST), "Own it fast, Explain briefly, Lead with the fix, Set a new timeline", never promise a deadline you cannot keep, never blame the client, never go silent.
The product breaks its own rules (type down to 7 px, ten-plus sizes, at least three palettes); see Inconsistencies.

**Logo.** Gradient symbol mark plus wordmark in `agency-os/public/` (`logo-mark.svg`, `logo-full.svg`, `logo-white.svg`, `logo-all-white.svg`, `logo-symbol.png`, three `Merako SVG*.svg`). The sidebar always uses `logo-white.svg`, so in light mode the second wordmark line disappears.

**Evidence screenshots.**
- `shots/dashboard-dark.png` and `shots/dashboard-light.png`: dashboard home in both themes (greeting, stat cards, Needs Attention, tables).
- `shots/clients-dark.png`: CRM list page with funnel chips, view switcher and the `+ Add Lead` button defect.
- `shots/analytics-dark.png`: analytics page with collapsed bar charts.
- `shots/palette-dark.png`: command palette overlapping page content (containing-block bug).
- `shots/dashboard-mobile.png`: 390x844 mobile view with drawer-based nav and the floating quick-add button.
Fonts in these screenshots fall back to the system sans (the sandbox had no internet and the Google Fonts `@import` is misplaced anyway).

![Dashboard dark](shots/dashboard-dark.png)
![Dashboard light](shots/dashboard-light.png)

## Tokens

Source of truth: `agency-os/tailwind.config.ts` (Tailwind theme extension, `darkMode: "class"`) and `agency-os/src/styles/globals.css` (319 lines, CSS variables and component classes). The two disagree in places (glass border, surface); the CSS variables are what the UI really uses.

### Colour: brand scale (`colors.brand`)

The scale is a gradient path (cyan to violet to magenta), not a monotone ramp: 700 is not "darker 600".

| Token | Hex | tsx uses | Role |
|---|---|---|---|
| brand-50 | `#e6f4ff` | 0 | unused |
| brand-100 | `#b3dcff` | 0 | unused |
| brand-200 | `#66b8f7` | 0 | unused |
| brand-300 | `#339df3` | 78 | light accent text on dark (tags, chips) |
| brand-400 | `#0094F0` | 304 | primary accent: links, icons, active text, gradient start |
| brand-500 | `#0080D4` | 296 | primary tint fills (`bg-brand-500/15`, `/20`), borders (`border-brand-500/30`) |
| brand-600 | `#6749F6` | 10 | gradient mid, focus ring tint |
| brand-700 | `#9A25FC` | 0 | unused |
| brand-800 | `#CE00FC` | 9 | gradient end |
| brand-900 | `#7a009c` | 0 | unused |

Other `colors` extensions: `glass.light rgba(255,255,255,0.72)`, `glass.dark rgba(15,15,25,0.72)`, `glass.border-light rgba(255,255,255,0.2)`, `glass.border-dark rgba(255,255,255,0.08)`, `surface.light #f8f9fc`, `surface.dark #0a0a14`. No tsx file uses `bg-glass*` or `bg-surface*` (0 uses).

### Colour: gradients

| Token | Value |
|---|---|
| `bg-gradient-brand` | `linear-gradient(135deg, #0094F0 0%, #6749F6 50%, #CE00FC 100%)` (18 uses) |
| `bg-gradient-brand-hover` | `linear-gradient(135deg, #33aaf5 0%, #8a6ff8 50%, #d940fd 100%)` |
| `bg-gradient-glass-light` / `-dark` | defined, 0 uses |
| CSS vars | `--gradient-start #0094F0`, `--gradient-mid #6749F6`, `--gradient-end #CE00FC` |
| `.mesh-bg` | fixed radial gradients, opacity .5 light / .3 dark (7 uses) |
| Public portfolio background | `radial-gradient(ellipse at 20% 20%, #0d1a2e 0%, #060b14 60%)` |
| Viewer hero | `#1e1b4b` to `#4f46e5` to `#7c3aed` |
| Proposal cover / emails / footer | indigo `#4f46e5` to violet `#7c3aed` (off-brand) |
| Quick Add FAB | `#6366f1` to `#8b5cf6` (off-brand) |

### Colour: theme variables (`globals.css`)

| Variable | `:root` (light) | `.dark` |
|---|---|---|
| `--glass-bg` | `rgba(255,255,255,.72)` | `rgba(28,28,46,.75)` |
| `--glass-border` | `rgba(0,0,0,.09)` | `rgba(255,255,255,.14)` |
| `--glass-shadow` | `0 1px 3px rgba(0,0,0,.05), 0 .5px 1px rgba(0,0,0,.03)` | `0 1px 4px rgba(0,0,0,.3), ...` |
| `--surface-bg` / `--bg` | `#f0f2f8` | `#0a0a14` |
| `--text-primary` | `#1a1a2e` | `#f1f5f9` |
| `--text-secondary` | `#64748b` | `#94a3b8` |
| `color-scheme` | (unset) | `dark` |
| `<select> option` bg | (default) | `#1a1a2e` |

Hard-coded surfaces outside the variables: `(public)` and `(viewer)` layouts use `bg-[#0a0a0f]` (not `#0a0a14`); toaster uses inline `rgba(10,10,15,.85)` in both themes; PWA `background_color #0f0f1a`; PWA/viewport `theme_color #6366f1`.

### Colour: light-mode remaps (`:root:not(.dark)`, all `!important`)

| Utility | Light value |
|---|---|
| `.bg-white\/3` | `rgba(0,0,0,.025)` |
| `.bg-white\/4` | `rgba(0,0,0,.03)` |
| `.bg-white\/5` | `rgba(0,0,0,.04)` |
| `.bg-white\/8` | `rgba(0,0,0,.05)` |
| `.bg-white\/10` | `rgba(0,0,0,.06)` |
| `.bg-white\/15` | `rgba(0,0,0,.08)` |
| `.border-white\/10` / `/15` / `/20` | `rgba(0,0,0,.08)` / `.1` / `.12` |
Plus hover variants and `.ring-white\/50`. Tailwind 3.4.19 does not generate `bg-white/3`, `/4`, `/6`, `/8`, `/2`, `border-white/8`, `/12` (verified in the compiled CSS). The remap CSS happens to define `/3`, `/4`, `/8` for light mode only, so those utilities work in light mode and silently do nothing in dark mode.

### Colour: semantic status maps (`agency-os/src/types/index.ts`)

| Map | Values |
|---|---|
| CLIENT_STAGES | Lead `#0099FF`, Proposal `#0099FF`, Negotiation `#ff9f0a`, Contract `#6633FF`, Onboarding `#6633FF`, Active `#34c759`, Paused `#aeaeb2`, Churned `#ff3b30` |
| DELIVERABLE_STATUS_COLORS | pending `#aeaeb2`, in_progress `#ff9f0a`, review `#0099FF`, approved `#6633FF`, delivered `#34c759`, overdue `#ff3b30` |
| INVOICE_STATUSES | draft `#aeaeb2`, sent `#0099FF`, viewed `#6633FF`, paid `#34c759`, overdue `#ff3b30`, cancelled `#aeaeb2` |
| PLATFORM_COLORS | instagram `#E1306C`, facebook `#1877F2`, linkedin `#0A66C2`, youtube `#FF0000`, twitter `#1DA1F2` |
| ACTIVITY_TYPES | note `#8b5cf6`, call `#22c55e`, meeting `#3b82f6`, email `#f59e0b`, status_change `#f97316`, deliverable_update `#06b6d4` |
| Score verdicts (ResearchPanel, viewer ScoreBadge) | strong/>=70 `#22c55e`, average/>=40 `#f59e0b`, weak/else `#ef4444` |
| Team load bars | >=80 red, >=60 amber, else emerald |

Most-used hex literals in tsx/ts (frequency): `#f59e0b` 56, `#94a3b8` 49, `#22c55e` 49, `#ef4444` 47, `#8b5cf6` 45, `#3b82f6` 41, `#6b7280` 27, `#6366f1` 21, `#a5b4fc` 20, `#10b981` 19, `#6c47ff` 14, `#7c3aed` 11, `#4f46e5` 11. 43 of 89 tsx files use inline `style={{}}`.

### Colour: contrast (computed, WCAG relative luminance)

| Pair | Ratio |
|---|---|
| text-primary `#1a1a2e` on `#f0f2f8` | 15.24 |
| text-primary `#f1f5f9` on `#0a0a14` | 17.98 |
| text-secondary `#64748b` on `#f0f2f8` (light) | 4.25 (fails AA for body) |
| text-secondary `#94a3b8` on `#0a0a14` (dark) | 7.68 |
| white on brand-400 `#0094F0` | 3.23 (fails AA body, passes large) |
| white on brand-600 `#6749F6` | 5.44 |
| white on brand-800 `#CE00FC` | 4.17 |
| brand-400 text on white / on `#f0f2f8` | 3.23 / 2.89 |
| brand-400 text on `#0a0a14` | 6.09 |
| amber-400 `#fbbf24` on white (theme toggle icon, alert values) | 1.67 |
| status `#34c759` / `#ff9f0a` / `#aeaeb2` as text on white | 2.22 / 2.06 / 2.21 |
| `#22c55e` / `#f59e0b` on white | 2.28 / 2.15 |

### Typography

| Aspect | Value |
|---|---|
| Family (`fontFamily.sans`) | `Montserrat, "SF Pro Display", -apple-system, BlinkMacSystemFont, sans-serif` |
| Loading | `@import url(https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@...300-800&display=swap)` at `globals.css` line 3 (after `@tailwind` directives, so it is ignored); no `next/font` |
| Mono | Tailwind default `font-mono` (28 uses) |
| Scale (Tailwind) | `text-xs` 1008, `text-sm` 883, `text-xl` 73, `text-lg` 62, `text-2xl` 61, `text-base` 56, `text-3xl` 19, `text-4xl` 7, `text-5xl` 3, `text-7xl` 1 |
| Arbitrary sizes | `text-[10px]` 274, `[11px]` 60, `[9px]` 14, `[8px]` 5, `[7px]` 3, `[15px]` 3 |
| Weights | `font-medium` 585, `font-semibold` 393, `font-bold` 266, `font-extrabold` 33 |
| Roles in practice | page title `text-xl/2xl font-bold`, card title `text-sm font-semibold`, body `text-sm`, meta `text-xs`, micro labels `text-[10px]/[11px]`, hero 4xl-7xl (404 page `text-7xl`) |
| Gradient text | `.text-gradient` (3 uses) |

### Spacing

No spacing extension; Tailwind 4 px scale. Dominant values (class counts): `py-2` 448, `px-3` 359, `px-4` 292, `gap-2` 491, `gap-1` 295, `gap-3` 264, `gap-1.5` 176, `py-3` 172, `gap-4` 140, `mb-4` 112, `space-y-3` 70, `p-3` 69, `p-4` 69, `space-y-4` 65, `mb-6` 45, `space-y-6` 44, `p-5` 31, `p-6` 21, `p-8` 7, `gap-6` 17. App padding: `p-4 md:p-6`. Card padding: GlassCard md = `p-5`. Layout grid: `grid-cols-2` 127, `grid-cols-1` 88, `grid-cols-3` 53, `grid-cols-4` 37.

### Radius

| Use | Value |
|---|---|
| `.glass-card` | 16 px |
| `.btn-brand`, `.glass-input` | 12 px |
| `.stage-badge` | 20 px |
| Tailwind classes | `rounded-xl` 468, `rounded-lg` 256, `rounded-full` 238, `rounded` 76, `rounded-2xl` 69 |
| Tokens `rounded-glass` 16 / `rounded-glass-lg` 24 | 0 uses |

### Shadows, blur, borders

| Token | Value |
|---|---|
| `shadow-glass` | `0 8px 32px rgba(0,0,0,.08), inset 0 1px 0 rgba(255,255,255,.2)` (0 uses) |
| `shadow-glass-dark` | `0 8px 32px rgba(0,0,0,.3), inset 0 1px 0 rgba(255,255,255,.05)` (0 uses) |
| `shadow-glass-hover` | `0 12px 40px rgba(0,148,240,.15), inset ...` (0 uses) |
| `shadow-glass-elevated` | `0 16px 48px rgba(0,0,0,.12), inset ...` (0 uses) |
| `shadow-brand` | `0 4px 24px rgba(0,148,240,.25)` (12 uses) |
| `.btn-brand` | `0 4px 16px rgba(0,148,240,.3)`; hover lift -1 px |
| Active nav item | `shadow-[0_2px_10px_rgba(0,153,255,0.25)]` |
| Tailwind shadows | `shadow-xl` 16, `shadow-sm` 18, `shadow-lg` 13, `shadow-2xl` 3 |
| Blur | `.glass-card` `blur(20px) saturate(180%)`; `.glass-sidebar` `blur(32px)`; `backdrop-blur-sm` 18, `-xl` 9, `-md` 3; tokens `backdrop-blur-glass` 20 px / `-glass-heavy` 40 px (0 uses) |
| Borders | `.glass-card` 0.5 px `var(--glass-border)`; `border` 400, `border-t` 87, `border-b` 65, `border-2` 9, `border-dashed` 7, `border-l-2` 3; kanban column left border 3 px |
| Focus | only `.glass-input:focus` (border `rgba(103,73,246,.5)` + 3 px ring `rgba(103,73,246,.1)`); `.focus-ring` exists with 0 uses |

### Motion

| Item | Value |
|---|---|
| Card mount (GlassCard) | opacity 0 to 1, y 12 to 0, 0.4 s, ease `[0.4,0,0.2,1]`; hover y -1.5 |
| Button | `whileHover scale 1.02`, `whileTap 0.98` |
| Modal | scale .95 / y 20, 0.2 s |
| Mobile drawer | x -280 to 0, 0.25 s; backdrop `bg-black/50 backdrop-blur-sm` |
| Main margin on collapse | animated `marginLeft` 200 / 72 |
| CollapsibleSection | height, 0.2 s |
| `.glass-card` CSS transition | 0.22 s `cubic-bezier(.4,0,.2,1)` |
| Dashboard stagger | 0.08 s per item |
| Toast | 3500 ms default, 5000 ms errors; progress bar |
| Tailwind keyframes | `fade-in` .5s ease-out, `slide-up` .5s (translateY 20px), `slide-in-right` .3s (translateX 20px), `shimmer` 2s linear infinite; 0 uses of any `animate-*` custom class |
| Utilities | `transition-colors` 453, `transition-all` 110, `duration-200` 9, `duration-300` 3, `duration-500` 8; spinner `animate-spin` 59, `animate-pulse` 5 |
| Reduced motion | none: 0 `prefers-reduced-motion`, 0 `useReducedMotion`; 187 `<motion.` elements, 95 `AnimatePresence` |

### Breakpoints and layout constants

Tailwind defaults (no `screens` override): sm 640, md 768, lg 1024, xl 1280, 2xl 1536. Usage: `sm:` 193, `md:` 38, `lg:` 31, `xl:` 24, `2xl:` 0. Shell switches at `md` (sidebar `hidden md:block`; `.table-scroll-container` fade edge below 768 px). Fixed dimensions: sidebar 196 px expanded / 68 px collapsed (main margin 200 / 72), header `h-16`, modal widths `max-w-md` / `lg` / `2xl` / `4xl`, toast `max-w 360px`, kanban column `w-72`, table `min-w-[580px]`, right drawer `max-w-md`.

### z-index

`z-50` x15, `z-10` x14, `z-[100]` x2, `z-40` x2, `z-30` x2, `z-20` x2, `z-[200]` x1, `z-[9999]` x1 (toaster). No named scale.

### Density

Compact. Controls are `text-sm` with `py-2`/`px-3`; labels and meta `text-xs` and `text-[10px]`; lists use `gap-2`/`gap-3`; header 64 px; cards `p-3` to `p-6`. Touch-size hints appear only twice in the whole app.

## Theming mechanism

1. **Tailwind** `darkMode: "class"`; `dark:` variants are rarely used. Colours come from CSS variables referenced as `bg-[var(--surface-bg)]`, `text-[var(--text-primary)]`, `border-[var(--glass-border)]`.
2. **Variables** are declared on `:root` (light) and `.dark` (dark) in `globals.css` (see Tokens).
3. **Switching**: `agency-os/src/hooks/useTheme.ts` returns `{ theme: "light" | "dark", setTheme, toggleTheme }`. On mount it reads `localStorage["agencyos-theme"]` (`light` | `dark` | `system` | null); `system` or null resolves through `matchMedia("(prefers-color-scheme: dark)")` with a change listener; it toggles the `dark` class on `document.documentElement` inside `useEffect`. `setTheme` persists only light or dark; the Settings page writes `system` separately. Initial React state is `"dark"`.
4. **Consumers**: `Header.tsx` (Sun amber-400 / Moon toggle), `settings/page.tsx` AppearanceSection (three tiles), client portal header. `agency-os/src/app/layout.tsx` has `<html lang="en" suppressHydrationWarning>` but no pre-hydration script.
5. **Light mode is an overlay**: most surfaces were authored dark (white-alpha utilities such as `bg-white/5`, `border-white/10`), then `:root:not(.dark)` rewrites them with `!important` to black-alpha equivalents (see remap table). Components that hard-code `text-white` or dark hex stay dark.
6. **Brand colour picker** (Settings, `BRAND_COLORS` indigo `hsl(239,84%,67%)`, violet `hsl(263,70%,50%)`, blue `hsl(217,91%,60%)`, emerald `hsl(160,84%,39%)`, rose `hsl(350,89%,60%)`) writes `--brand-500` and `--brand-400` plus `localStorage["agencyos-brand-color"]` when the settings page mounts. Tailwind `brand-*` are static hex, so only `/join` (which reads `var(--brand-500, #6366f1)`) reacts. `agencyos-sidebar-default` is stored and never read.
7. **Not themed**: `/login`, `/client/login`, all `(public)` and `(viewer)` routes never get `.dark`; public pages rely on white-alpha utilities on a hard-coded dark background, which the light remap then breaks (see Inconsistencies). Documents (`.print-page`) are always paper-white.
8. **PWA / meta**: `viewport.themeColor "#6366f1"`; `manifest.json` `theme_color #6366f1`, `background_color #0f0f1a`.

## Component inventory

Generality 1-5 = how portable the unit is to another product (5 = drop-in). a11y column records what is present in code; the whole app has 0 `aria-*` attributes, 1 `role="button"`, 0 `sr-only`, 0 `tabIndex`, 0 `focus-visible`.

| Component | Path | Props / variants | States | a11y | Deps | Gen. |
|---|---|---|---|---|---|---|
| Button | `agency-os/src/components/ui/Button.tsx` | `variant` brand\|glass\|ghost\|danger; `size` sm\|md\|lg; native button props | hover scale 1.02, tap 0.98; no disabled/loading style | none; no focus ring; not inline-flex/nowrap | framer-motion, cn | 5 |
| GlassCard | `.../ui/GlassCard.tsx` | `hover` (default true), `padding` none\|sm\|md\|lg, `onClick`, `className` | mount fade-up, hover lift, pointer cursor | clickable div without role/keyboard | framer-motion | 5 |
| Badge | `.../ui/Badge.tsx` | `color` hex, `className` | static | none | none | 5 |
| Avatar | `.../ui/Avatar.tsx` | `name`, `src`, `size` xs\|sm\|md\|lg | image or gradient initials | raw `<img>` no alt handling | none | 4 |
| Input | `.../ui/Input.tsx` | forwardRef, `label`, `error` | focus ring, error border red-400 | label not linked (no htmlFor) | none | 5 |
| Select | `.../ui/Select.tsx` | `options[]`, `label` | native; `appearance-none` hides chevron | none | none | 4 |
| Modal | `.../ui/Modal.tsx` | `isOpen`, `onClose`, `title`, `size` sm\|md\|lg\|xl | open/close animation, Escape, scroll lock | no role=dialog, no focus trap | framer-motion | 5 |
| Toaster + useToast | `.../ui/Toaster.tsx`, `agency-os/src/lib/toast-store.ts` | success\|error\|info\|warning | auto-dismiss, progress bar, max 5 | no aria-live | zustand, framer-motion | 5 |
| Skeleton set | `.../ui/Skeleton.tsx` | Skeleton, StatCardSkeleton, TableRowSkeleton | pulse | none | none | 4 (dead code) |
| EmptyState | `.../ui/EmptyState.tsx` | icon, title, description, action | static | none | lucide | 5 (dead code) |
| ErrorBoundary | `.../ui/ErrorBoundary.tsx` | class component | error fallback | none | none | 4 |
| CollapsibleSection | `.../ui/CollapsibleSection.tsx` | title, children | animated height | no aria-expanded | framer-motion | 3 |
| AppShell | `agency-os/src/components/layout/AppShell.tsx` | children | collapsed 200/72 margin, mobile drawer open | no landmark/skip link/focus trap | framer-motion, store | 4 |
| Sidebar | `.../layout/Sidebar.tsx` | `collapsed`, `onToggle`, `onNavigate`; `navSections` const | active gradient item, red count badges, collapsed tooltips | no aria-current | next/link, lucide, store | 4 |
| Header | `.../layout/Header.tsx` (692 lines) | none (reads store, route) | palette open, notifications, profile menu, theme | none; click-outside via mousedown | useTheme, store, lucide | 3 |
| Command palette | inside `Header.tsx` | Cmd/Ctrl+K | grouped results, arrow/enter/esc, hover select | no combobox/listbox roles | store | 4 |
| Notifications dropdown | inside `Header.tsx` | derived alerts | red dot, empty 'All caught up!' | none | store | 3 |
| QuickActions FAB | `.../layout/QuickActions.tsx` | 7 actions, Cmd/Ctrl+/ | open/close menu | none; letter hints are decoration | framer-motion, router | 3 |
| PortfolioNav | `agency-os/src/components/portfolio/PortfolioNav.tsx` | tabs Projects/Collections/Tags/Analytics/API Keys | active pill | none | next/link | 3 |
| ScoreRing / ResearchPanel | `agency-os/src/components/research/ResearchPanel.tsx` (1057 lines) | `score`, `size` 72; verdict colours | animated stroke | none | none | 3 |
| StatCard (inline) | `dashboard/page.tsx`, `analytics/page.tsx` | gradient icon tile, value, sub | stagger in | none | GlassCard | 5 |
| Bar / area charts (inline) | `analytics/page.tsx`, `social-analytics/page.tsx` | CSS bars, SVG area with non-scaling stroke | group-hover tooltip | none; hover-only tooltips | framer-motion | 3 |
| Month grid (inline) | `calendar/page.tsx` | 7-col grid, chips, day detail | selected day, filters | none | store | 3 |
| Kanban columns (inline) | `clients/page.tsx` | w-72 columns, dot header | read-only | none | store | 3 |
| Timeline (inline) | `activity/page.tsx` | grouped by date | inline delete confirm | none | store | 3 |
| MarkdownRenderer | `knowledge/[id]/page.tsx` | markdown string | static | unsanitised hrefs | none | 3 |
| TagAdder / ListAdder / Tag | `clients/[id]/page.tsx` | placeholder, onAdd | Enter to commit | none | lucide | 3 |
| LineItemRow | `proposals/page.tsx` | service, title, desc, qty, price, frequency | computed total | labels unlinked | store | 3 |
| IntegrationCard | `settings/page.tsx` | URL/key, Test, Disconnect | connected/disconnected, testing | none | store | 3 |
| AccessLevelDropdown, toggle switch, SaveButton | `settings/page.tsx` | access level, `w-10 h-5` switch, Save to Saved 2.5 s | toggled, saved | no role=switch | none | 4 |
| CopyButton, RevealModal | `portfolio/api-keys/page.tsx` | copy, one-time reveal | copied | none | Modal | 4 |
| ProposalDrawer | `leads/outbound-tab.tsx` | right slide-over `max-w-md` | open/close | none | framer-motion | 4 |
| ProjectCard, YouTubeEmbed, ImageLightbox, PasswordGate | `(public)/portfolio/**` | media cards, Esc closes lightbox | hover, gate locked/unlocked | none | next/og, framer-motion | 3 |
| RespondButtons | `(viewer)/p/[token]/respond-buttons.tsx` | Accept/Decline | two-step confirm, accepted card | none | none | 3 |
| BoolFlag, StatusDot, ConnectionBanner | `social-meetings/page.tsx`, `ad-campaigns/page.tsx` | small status atoms, amber banner | on/off, connected | none | none | 2 |

## Layouts and page templates

Route groups (`agency-os/src/app`): `(dashboard)` (auth-gated by `src/middleware.ts`, matcher `/dashboard/:path*` and `/api/notion/:path*`), `(client-portal)`, `(viewer)`, `(public)`, `login`. Only `(dashboard)` and `(client-portal)` have `error.tsx`; there is one global `not-found.tsx`; there is no `loading.tsx` anywhere.

| Template | Files | Structure |
|---|---|---|
| App shell | `components/layout/AppShell.tsx`, `(dashboard)/layout.tsx` | fixed sidebar + glass header + `motion.main` `p-4 md:p-6`, fixed `.mesh-bg`, FAB, toaster; mobile off-canvas drawer |
| Split login | `login/page.tsx`, `(client-portal)/client/login/page.tsx` | brand panel (3 feature bullets) + glass form card; mobile brand header; password show/hide; error banner; spinner button |
| Dashboard home | `(dashboard)/dashboard/page.tsx` (724 lines) | greeting, checklist, stat cards, Due Today, Needs Attention, Upcoming Deliverables table, Upcoming Shoots tiles, Pipeline, Team Load |
| CRUD list page | `clients/page.tsx` (archetype); also invoices, contracts, leads, proposals, deliverables, shoots | title + count, filters, view switch cards/kanban/table, export/import, primary Add, empty states, detail modal, `?new=1` deep link |
| Analytics page | `analytics/page.tsx`, `social-analytics/page.tsx` | KPI row, range toggle 3/6/12M, bars, funnel, health score table |
| Calendar | `calendar/page.tsx`, `calendar/plan/page.tsx` | month grid + selected-day panel, list view, filters, share/print |
| Timeline | `activity/page.tsx` | date-grouped feed |
| Entity detail with tabs | `clients/[id]/page.tsx` | Overview and DNA tabs (SectionHead, TagAdder, ListAdder) |
| Settings | `settings/page.tsx` (2180 lines) | section list + panels: Agency Profile, Portfolio, Roles & Permissions, Notifications, Appearance, Integrations, Database, Modules, Security |
| Chat | `chat/page.tsx` | channel list + message pane; mobile toggle |
| AI Studio | `creative/page.tsx` | config panel + output panel |
| Client portal | `(client-portal)/client/dashboard/page.tsx` (1442 lines) | sticky header, tabs with count badges, approval cards, bottom-sheet revision modal |
| Printable document | `proposals/[id]/preview`, `invoices/[id]/preview`, `contracts/[id]/preview`, `reports/preview`, `calendar/preview` (+ `(viewer)/preview/*` duplicates) | toolbar + paper-white A4 pages, `@page` A4 margin 0 |
| Public proposal | `(viewer)/p/[token]/page.tsx` | hero, findings, approach, services, investment, about, next steps, CTA, respond buttons |
| Public portfolio | `(public)/portfolio/page.tsx`, `[slug]`, `collections/[slug]` | dark gallery with filters, detail with media, password-gated collections |
| Public intake forms | `(public)/join`, `onboard/[id]`, `careers`, `shoots/request` | wizard or single glass form on `#0a0a0f` |
| Error / 404 | `(dashboard)/error.tsx`, `(client-portal)/error.tsx`, `not-found.tsx` | centred glass card with icon, message, retry |

## UX patterns

- **Global command palette** (Cmd/Ctrl+K): grouped entity search (Pages, Clients, Proposals, Invoices, Contracts, Team, Deliverables), arrow keys, Enter, Esc, hover selects, footer hints.
- **Quick Add** (Cmd/Ctrl+/): FAB menu of 7 create actions that navigate with `?new=1`, which opens the add modal on the target page (deep-link-to-modal pattern).
- **Entity pages share one shape**: header with title and count, primary Add button, funnel chips doubling as filters, search + select, view switcher (cards, kanban, table), CSV export and bulk import.
- **Empty states** come in two flavours (no data vs no match) but are hand-rolled per page; the shared `EmptyState` is unused.
- **Confirmation** has three styles: inline two-step (activity), modal confirm with impact list (team), two-step accept/decline (viewer); three portfolio pages use native `confirm()`.
- **Feedback**: Zustand toasts (35 success, 19 error, 2 info), button-level spinners (`Loader2` 60, `animate-spin` 59), "Save" to "Saved" for 2.5 s.
- **Notifications are derived**, not stored: overdue deliverables and invoices, sent/viewed proposals, follow-ups within 7 days.
- **Sidebar**: collapses to icons with hover tooltips, live count badges (capped 9+), modules can be hidden per workspace (`enabledModules[key] ?? true`).
- **Responsive**: sidebar becomes a drawer below `md`; tables use `min-w-[580px]` with hidden columns and a fade-edge scroll container; chat toggles list/pane on mobile; revision modal becomes a bottom sheet (`items-end sm:items-center`).
- **Wizards**: 2-3 step public forms with progress bars, chip pickers (services, budget in INR, timelines), final summary.
- **Public documents**: copy link, portrait/landscape toggle, Download PDF (html2canvas + jsPDF, scale 2, JPEG .95), Print, Send via WhatsApp (`wa.me`).
- **Secrets UX**: API keys shown once in a reveal modal with a copy button.
- **Tooltips** are `title=` attributes (106) and CSS `group-hover` popovers; neither is keyboard accessible.
- **Keyboard**: Cmd/Ctrl+K, Cmd/Ctrl+/, Esc in modal/lightbox/palette, Enter commits tags. Single-letter hints in Quick Add are display only.
- **Click-outside** is re-implemented with `mousedown` listeners in 4 files (`Header.tsx`, `QuickActions.tsx`, `chat/page.tsx`, `settings/page.tsx`); no shared Popover.
- **State**: Zustand persist (`agency-os-store-v5`) in localStorage, with `syncFromSupabase` on shell mount; most "backend" interactions are local.
- **Read-only kanban**: no drag and drop. Fake flows exist: client portal revision send and client login are simulated.

## Content and copy

- **Tone**: direct and confident, matching the written brand voice. Headline copy in the apps is short and imperative.
- **Microcopy examples (from source)**: "All caught up!" (empty notifications), "Something went wrong" / "Try again" (error page; falls back to "An unexpected error occurred."), "Page not found" / "Back to Dashboard" (404), "Awaiting Your Approval" (portal), "Needs Attention", "Due Today", "Quick Add", "Tax Invoice" (document title).
- **Capitalisation**: Title Case for primary buttons and section headings ("Back to Dashboard", "Needs Attention", "Add Lead"), sentence case for secondary ("Try again"). Not enforced.
- **Greeting**: time-based on the dashboard.
- **Terminology**: Deliverables (not tasks), Pipeline and Stage (CRM), Proposals, Contracts, Invoices, Shoots, Social Meetings, AI Studio (route `creative`), Client Portal, Knowledge, Portfolio, Team, Activity. Status words: Lead, Proposal, Negotiation, Contract, Onboarding, Active, Paused, Churned; deliverable states pending, in progress, review, approved, delivered, overdue.
- **Banned words**: none listed. The brand voice bans hedging and padding; the communication standards prohibit blame, silence and unkeepable deadlines.
- **Numbers, dates, currency**: INR via `Intl.NumberFormat("en-IN", {currency:"INR"})` with 0 decimals (`formatCurrency`), dates `3 Mar 2026` (`formatDate`, en-IN), relative times "Today / Yesterday / N days|weeks|months ago", invoice numbers `INV-0001`, GST 18% on proposals and invoices, GSTIN printed on invoices, phone `+91`, WhatsApp links `wa.me/91...`.
- **Emoji**: used as content in a few places (AI Studio tone chips, knowledge categories, onboarding service chips, chat reactions); icons everywhere else are lucide.
- **Claims**: viewer proposal hard-codes agency stats ("10+ Years", "25+ Team", "400+ Clients", "50+ Industries") and service outcome claims with unattributed marketing statistics (duplicated `SERVICE_GROUPS` in the viewer and in the proposal preview).
- **Seed data**: `src/lib/mock-data.ts` uses fictional clients (for example GreenLeaf Organics, Bloom Boutique); default current user and agency profile in `src/lib/store.ts` are the owner's real details (personal data, not a secret; values deliberately not copied here).
- **Metadata**: root title "Agency OS - Digital Marketing Agency Management".

## Localisation

- No i18n library, message catalogue or locale routing; all strings are literals in JSX. `<html lang="en">`; no `dir` handling or RTL.
- Locale is hard-coded as en-IN: `toLocaleDateString("en-IN"` 29x, `toLocaleString("en-IN"` 23x, `toLocaleTimeString("en-IN"` 2x, `Intl.NumberFormat("en-IN"` 1x, plus 14 `en-US` calls (`toLocaleDateString("en-US"` 11x, `toLocaleString("en-US"` 3x) that bypass the shared helpers and produce US-style dates.
- Currency is INR only (formatCurrency); budget chips use the rupee sign; GST 18% hard-coded; business hours in IST.
- Nothing is time-zone aware beyond the browser.
- For Foundry: centralise `locale`, `currency`, `taxRate` and date formats in one config and route all formatting through it.

## Inconsistencies

Each item is something a design system should fix. Evidence in parentheses.

![Command palette overlap](shots/palette-dark.png)
![Collapsed bar charts](shots/analytics-dark.png)
![CRM list with Add Lead button defect](shots/clients-dark.png)
![Mobile dashboard](shots/dashboard-mobile.png)

1. **Command palette collapses** (`shots/palette-dark.png`): it renders inside `<header class="glass-card">`; `backdrop-filter` makes the header the containing block of `position: fixed`, so the overlay is only 64 px tall, has no blur and results overlap page content.
2. **Charts collapse**: Revenue Trend and Monthly Completion bars in `analytics/page.tsx` measure 4 px high (DOM-measured: `[4,4,4,4,4,4,0,...]`) because the parent `flex items-end gap-2 h-40` gives content-height columns (`shots/analytics-dark.png`). The social-analytics chart uses `h-full` and works.
3. **Font never loads**: the Google Fonts `@import` at `globals.css` line 3 follows `@tailwind` rules (line 3631 of the compiled CSS) so it is ignored; no `next/font`. Montserrat is declared but the fallback stack renders.
4. **Theme not global**: only dashboard/portal headers run `useTheme`; `/login` and public pages ignore the stored theme; no no-flash script; hook keeps the media listener after a manual toggle.
5. **Invalid Tailwind opacity utilities**: `bg-white/3` (58 uses), `/4` (20), `/8` (37), `/6` (5), `/2` (1), `border-white/8` (8), `border-white/12` do not exist in Tailwind 3.4.19. They work in light mode only through the remap block. On the public portfolio `bg-white/6` yields a white search input with white text and `border-white/8` falls back to a bright default gray.
6. **Three-plus palettes**: brand cyan/violet/magenta (tailwind, logo); Apple-system status hues (`types/index.ts`); Tailwind hues in pages (`#8b5cf6`, `#3b82f6`, `#22c55e`, `#f59e0b`, `#ef4444`, `#10b981`); indigo `#6366f1`/`#4f46e5`/`#7c3aed` (PWA theme, FAB, documents, emails, viewer hero); `#6c47ff` (planner, Postiz card). Lead and Proposal share `#0099FF`; Contract and Onboarding share `#6633FF`.
7. **Duplicated status colours**: `calendar/page.tsx` redeclares deliverable colours (`in_progress` `#3b82f6` vs `#ff9f0a`) and `PLATFORM_COLORS`.
8. **Token usage**: only a fraction of defined tokens is used (`shadow-glass*`, `backdrop-blur-glass*`, `rounded-glass*`, `bg-surface*`, `bg-glass*`, `animate-*`, `.glass-card-interactive`, `.stat-card-glow`, `.focus-ring` all have 0 uses; brand-50/100/200/700/900 unused). Two definitions of glass border exist (tailwind vs CSS variable).
9. **Brand picker is cosmetic**: sets `--brand-500/400` that Tailwind classes do not read; sidebar-default setting never read.
10. **Shell geometry**: sidebar is 196/68 px but main margin is 200/72 px (4 px gap).
11. **Button defects**: `Button` lacks `inline-flex`/`whitespace-nowrap`, so "+ Add Lead" stacks icon over label and renders taller than neighbours (`shots/clients-dark.png`); no disabled or loading style; native `<select>` has no chevron.
12. **Primitive adoption**: `<Button` 131 vs raw `<button` 439; `<Input` 126 vs `<input` 118; `<Select` 40 vs `<select` 38; `Skeleton` and `EmptyState` have 0 importers; `glass-input` class is used directly 71 times; no `loading.tsx`.
13. **FAB overlap**: the Quick Add FAB covers content (Pipeline badges, truncated "Lead"; mobile "Overdue" badge) (`shots/dashboard-mobile.png`); its gradient is indigo, not brand. Code comment says Ctrl+K but binds Ctrl+/. Letter shortcut hints are non-functional.
14. **Light-mode contrast**: amber-400 theme icon 1.67:1; brand-400 text on light 2.89:1; status hues 2.0-2.3:1; hard-coded `text-white` inside light surfaces (API key reveal); logo-white hides the wordmark line in light mode; `bg-white/5` skeleton fill is only a faint `rgba(0,0,0,.04)` on light via the remap hack.
15. **Accessibility**: 0 `aria-*`, 0 focus-visible, 4 `htmlFor` vs 206 `<label>`, no dialog roles or focus traps, hover-only tooltips, no reduced-motion handling, text as small as 7-10 px (10 px used 274 times), 22 raw `<img>` and 0 `next/image`/`loading="lazy"`.
16. **Own rules broken**: KB says max 2 typefaces, max 3 sizes per layout, body >= 14 px; the UI uses 10+ sizes, mostly 12-14 px with 7-11 px micro text.
17. **Duplication**: invoice and contract previews exist in `(dashboard)` and `(viewer)/preview` and differ; `SERVICE_GROUPS` duplicated; ~20 inline-style glass form cards across public pages; click-outside logic copied.
18. **Fake or silent flows**: portal login is a client-side email match (800 ms fake delay); revision send only shows success; careers form shows success even if submit fails; `filterService` on the public portfolio is never sent to the API.
19. **Security-adjacent UI**: unescaped user strings in `emailTemplates.ts`; markdown renderer passes `href` unchecked (`javascript:` possible); integration credentials kept in localStorage or query strings; `next-pwa` NetworkFirst caches all https responses for 24 h (stale API data).
20. **Misc**: viewport `themeColor` indigo not brand; PWA icons are flat placeholder squares; `pageTitles` map covers 15 routes so mobile title often falls back to agency name; invalid `hover:r-[1.5]` in social-analytics; kanban is read-only.

## Module inventory

Paths are repo-relative. Scores follow the rules at the top of this file.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| brand-tokens-tailwind | design-tokens-theme | `agency-os/tailwind.config.ts` | 4 | 3 | low | S |
| glass-css-system | design-tokens-theme | `agency-os/src/styles/globals.css` | 4 | 2 | low | M |
| theme-switcher-hook | design-tokens-theme | `agency-os/src/hooks/useTheme.ts` | 5 | 2 | low | S |
| appearance-settings-panel | admin-console | `agency-os/src/app/(dashboard)/dashboard/settings/page.tsx` | 3 | 1 | low | S |
| brand-logo-kit | design-tokens-theme | `agency-os/public/logo-mark.svg`<br>`agency-os/public/logo-full.svg`<br>`agency-os/public/logo-white.svg`<br>`agency-os/public/logo-all-white.svg`<br>`agency-os/public/logo-symbol.png`<br>`agency-os/public/Merako SVG.svg`<br>`agency-os/public/Merako SVG- W.svg`<br>`agency-os/public/Merako SVG -FW.svg`<br>`agency-os/public/icons/icon-192.png`<br>`agency-os/public/icons/icon-512.png` | 1 | 2 | high | S |
| status-colour-maps | design-tokens-theme | `agency-os/src/types/index.ts` | 3 | 2 | medium | S |
| format-helpers-en-in | other | `agency-os/src/lib/utils.ts`<br>`agency-os/src/lib/export.ts` | 5 | 3 | low | S |
| glass-card-primitive | ui-component | `agency-os/src/components/ui/GlassCard.tsx` | 5 | 3 | low | S |
| button-primitive | ui-component | `agency-os/src/components/ui/Button.tsx` | 5 | 2 | low | S |
| form-field-primitives | ui-component | `agency-os/src/components/ui/Input.tsx`<br>`agency-os/src/components/ui/Select.tsx`<br>`agency-os/src/styles/globals.css` | 5 | 2 | low | S |
| modal-dialog | ui-component | `agency-os/src/components/ui/Modal.tsx` | 5 | 2 | low | S |
| toast-system | ui-component | `agency-os/src/components/ui/Toaster.tsx`<br>`agency-os/src/lib/toast-store.ts` | 5 | 3 | low | S |
| badge-pill | ui-component | `agency-os/src/components/ui/Badge.tsx` | 5 | 3 | low | S |
| avatar-initials | ui-component | `agency-os/src/components/ui/Avatar.tsx` | 4 | 3 | low | S |
| skeleton-loaders | ui-component | `agency-os/src/components/ui/Skeleton.tsx` | 4 | 1 | low | S |
| empty-state-block | ui-component | `agency-os/src/components/ui/EmptyState.tsx` | 5 | 1 | low | S |
| collapsible-section | ui-component | `agency-os/src/components/ui/CollapsibleSection.tsx` | 3 | 2 | low | S |
| error-boundary-and-pages | ui-component | `agency-os/src/components/ui/ErrorBoundary.tsx`<br>`agency-os/src/app/(dashboard)/error.tsx`<br>`agency-os/src/app/(client-portal)/error.tsx`<br>`agency-os/src/app/not-found.tsx` | 4 | 3 | low | S |
| stat-kpi-card | ui-component | `agency-os/src/app/(dashboard)/dashboard/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/analytics/page.tsx`<br>`agency-os/src/styles/globals.css` | 5 | 3 | low | S |
| score-ring-svg | ui-component | `agency-os/src/components/research/ResearchPanel.tsx`<br>`agency-os/src/app/(viewer)/p/[token]/page.tsx` | 3 | 3 | medium | S |
| chart-primitives-handrolled | analytics-reporting | `agency-os/src/app/(dashboard)/dashboard/analytics/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/social-analytics/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/page.tsx` | 4 | 2 | medium | M |
| destructive-confirm-patterns | ui-component | `agency-os/src/app/(dashboard)/dashboard/activity/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/team/page.tsx`<br>`agency-os/src/app/(viewer)/p/[token]/respond-buttons.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/portfolio/api-keys/page.tsx` | 5 | 2 | medium | S |
| markdown-renderer-lite | ui-component | `agency-os/src/app/(dashboard)/dashboard/knowledge/[id]/page.tsx` | 3 | 2 | low | S |
| tag-chip-adder | forms-validation | `agency-os/src/app/(dashboard)/dashboard/clients/[id]/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/portfolio/tags/page.tsx` | 4 | 2 | medium | S |
| command-palette | search-filtering | `agency-os/src/components/layout/Header.tsx` | 4 | 2 | high | M |
| notification-dropdown | messaging-notifications | `agency-os/src/components/layout/Header.tsx` | 3 | 2 | high | M |
| quick-add-fab | app-shell-desktop-mobile | `agency-os/src/components/layout/QuickActions.tsx` | 3 | 2 | medium | S |
| app-shell-responsive | app-shell-desktop-mobile | `agency-os/src/components/layout/AppShell.tsx`<br>`agency-os/src/app/(dashboard)/layout.tsx` | 5 | 3 | medium | M |
| sidebar-nav-collapsible | app-shell-desktop-mobile | `agency-os/src/components/layout/Sidebar.tsx`<br>`agency-os/src/components/portfolio/PortfolioNav.tsx` | 5 | 3 | medium | M |
| top-header-bar | app-shell-desktop-mobile | `agency-os/src/components/layout/Header.tsx` | 4 | 2 | medium | M |
| pwa-manifest-offline | app-shell-desktop-mobile | `agency-os/public/manifest.json`<br>`agency-os/next.config.js`<br>`agency-os/public/icons/icon-192.png`<br>`agency-os/public/icons/icon-512.png`<br>`agency-os/src/app/layout.tsx` | 4 | 2 | low | S |
| auth-split-login | layout-page-template | `agency-os/src/app/login/page.tsx`<br>`agency-os/src/app/(client-portal)/client/login/page.tsx` | 5 | 3 | low | S |
| dashboard-home-template | layout-page-template | `agency-os/src/app/(dashboard)/dashboard/page.tsx` | 4 | 3 | high | M |
| crud-list-page-archetype | layout-page-template | `agency-os/src/app/(dashboard)/dashboard/clients/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/invoices/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/contracts/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/leads/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/proposals/page.tsx` | 5 | 3 | high | L |
| kanban-board-readonly | ui-component | `agency-os/src/app/(dashboard)/dashboard/clients/page.tsx` | 4 | 2 | medium | M |
| month-calendar-grid | ui-component | `agency-os/src/app/(dashboard)/dashboard/calendar/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/calendar/plan/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/calendar/preview/page.tsx` | 4 | 2 | high | M |
| activity-timeline-feed | ui-component | `agency-os/src/app/(dashboard)/dashboard/activity/page.tsx` | 3 | 3 | medium | S |
| client-portal-shell | layout-page-template | `agency-os/src/app/(client-portal)/layout.tsx`<br>`agency-os/src/app/(client-portal)/client/dashboard/page.tsx`<br>`agency-os/src/app/(client-portal)/client/page.tsx` | 3 | 2 | high | L |
| public-portfolio-site | layout-page-template | `agency-os/src/app/(public)/portfolio/page.tsx`<br>`agency-os/src/app/(public)/portfolio/[slug]/page.tsx`<br>`agency-os/src/app/(public)/portfolio/[slug]/ProjectDetailClient.tsx`<br>`agency-os/src/app/(public)/portfolio/collections/[slug]/page.tsx`<br>`agency-os/src/app/(public)/portfolio/layout.tsx`<br>`agency-os/src/app/(public)/layout.tsx` | 3 | 2 | medium | L |
| public-proposal-viewer | domain-vertical | `agency-os/src/app/(viewer)/p/[token]/page.tsx`<br>`agency-os/src/app/(viewer)/p/[token]/respond-buttons.tsx`<br>`agency-os/src/app/(viewer)/layout.tsx` | 3 | 3 | high | M |
| printable-a4-documents | documents-pdf-export | `agency-os/src/app/(dashboard)/dashboard/proposals/[id]/preview/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/invoices/[id]/preview/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/contracts/[id]/preview/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/reports/preview/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/calendar/preview/page.tsx`<br>`agency-os/src/app/(viewer)/preview/invoices/[id]/page.tsx`<br>`agency-os/src/app/(viewer)/preview/contracts/[id]/page.tsx` | 4 | 3 | high | M |
| pdf-export-html2canvas | documents-pdf-export | `agency-os/src/app/(dashboard)/dashboard/proposals/[id]/preview/page.tsx` | 4 | 3 | medium | S |
| portfolio-seo-bundle | content-seo-marketing | `agency-os/src/app/(public)/portfolio/[slug]/page.tsx`<br>`agency-os/src/app/(public)/portfolio/[slug]/opengraph-image.tsx`<br>`agency-os/src/app/sitemap.ts`<br>`agency-os/src/app/robots.ts` | 4 | 3 | medium | S |
| public-wizard-forms | forms-validation | `agency-os/src/app/(public)/join/page.tsx`<br>`agency-os/src/app/(public)/onboard/[id]/page.tsx`<br>`agency-os/src/app/(public)/careers/page.tsx`<br>`agency-os/src/app/(public)/shoots/request/page.tsx` | 4 | 2 | medium | M |
| html-email-templates | messaging-notifications | `agency-os/src/lib/emailTemplates.ts` | 4 | 2 | medium | S |
| integration-connect-cards | admin-console | `agency-os/src/app/(dashboard)/dashboard/settings/page.tsx` | 4 | 2 | medium | M |
| roles-permissions-matrix | rbac-tenancy | `agency-os/src/app/(dashboard)/dashboard/settings/page.tsx`<br>`agency-os/src/types/index.ts`<br>`agency-os/src/components/layout/Sidebar.tsx` | 4 | 2 | medium | M |
| line-item-builder | forms-validation | `agency-os/src/app/(dashboard)/dashboard/proposals/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/invoices/page.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/contracts/page.tsx` | 5 | 3 | medium | M |
| api-key-reveal-pattern | admin-console | `agency-os/src/app/(dashboard)/dashboard/portfolio/api-keys/page.tsx` | 4 | 2 | low | S |
| ai-studio-panel | ai-llm | `agency-os/src/app/(dashboard)/dashboard/creative/page.tsx` | 3 | 2 | high | M |
| chat-channel-ui | messaging-notifications | `agency-os/src/app/(dashboard)/dashboard/chat/page.tsx` | 2 | 2 | high | M |
| team-workload-views | domain-vertical | `agency-os/src/app/(dashboard)/dashboard/team/page.tsx` | 2 | 2 | high | M |
| leads-outbound-workspace | domain-vertical | `agency-os/src/app/(dashboard)/dashboard/leads/outbound-tab.tsx`<br>`agency-os/src/app/(dashboard)/dashboard/leads/page.tsx`<br>`agency-os/src/components/research/ResearchPanel.tsx` | 2 | 2 | high | L |
| brand-voice-design-rules-kb | content-seo-marketing | `agency-os/src/lib/kb-seed.ts` | 3 | 2 | high | S |

## Module notes

How to read: "Parameterize" says what must change to make the unit generic for Foundry; "Evidence" says what backs the maturity score. Highest-value extractions for a design system, in order: tokens and CSS (`brand-tokens-tailwind`, `glass-css-system`, `theme-switcher-hook`), primitives (`glass-card-primitive`, `button-primitive`, `form-field-primitives`, `modal-dialog`, `toast-system`, `badge-pill`, `avatar-initials`), shell (`app-shell-responsive`, `sidebar-nav-collapsible`, `top-header-bar`, `command-palette`), templates (`auth-split-login`, `crud-list-page-archetype`, `dashboard-home-template`, `printable-a4-documents`), formatters (`format-helpers-en-in`). Fix-before-reuse items are called out in each parameterize line (palette portal, chart heights, font loading, remap hack).

### brand-tokens-tailwind (Tailwind brand and glass token set)

Tailwind theme extension: brand 50-900 scale (cyan #0094F0 at 400, violet #6749F6 at 600, magenta #CE00FC at 800), glass and surface colours, gradient-brand backgrounds, glass blur/radius/shadow tokens, Montserrat stack, four keyframe animations, darkMode class.

- Interface: colors.brand.{50..900}; colors.glass.{light,dark,border-light,border-dark}; colors.surface.{light,dark}; backgroundImage.gradient-brand|gradient-brand-hover|gradient-glass-light|gradient-glass-dark; backdropBlur.glass(20px)|glass-heavy(40px); borderRadius.glass(16px)|glass-lg(24px); boxShadow.glass|glass-dark|glass-hover|glass-elevated|brand; fontFamily.sans; animation.fade-in|slide-up|slide-in-right|shimmer
- Parameterize: Replace the non-monotone brand scale with a monotone 50-950 ramp generated from one seed colour and keep the gradient as a separate 3-stop token; bind colours to CSS variables via rgb(var(--brand-500) / <alpha-value>) so runtime brand switching works; delete tokens with zero usage (shadow-glass*, backdrop-blur-glass*, rounded-glass*, bg-surface, bg-glass, animate-* all have 0 tsx uses).
- Evidence: Used app-wide: text-brand-400 x304, bg-brand-500/N x192, bg-gradient-brand x18, shadow-brand x12. brand-50/100/200/700/900 are unused. No tests.
- Scores: reuse 4, maturity 3, coupling low, effort S

### glass-css-system (Glass component CSS and theme variables)

Global stylesheet: light/dark CSS variables (--glass-bg, --glass-border, --glass-shadow, --surface-bg, --text-primary, --text-secondary, --gradient-start/mid/end, --bg), component classes (.glass-card, .glass-sidebar, .btn-brand, .glass-input, .stage-badge, .mesh-bg, .text-gradient, .scrollbar-thin, .table-scroll-container), custom scrollbar, print rules, and light-mode !important remaps of bg-white/N and border-white/N.

- Interface: Classes: glass-card, glass-card-interactive, glass-sidebar, stat-card-glow(+blue|violet|emerald|amber), btn-brand, glass-input, stage-badge, mesh-bg, text-gradient, scrollbar-thin, table-scroll-container, focus-ring. Variables: --glass-bg, --glass-border, --glass-shadow, --surface-bg, --bg, --text-primary, --text-secondary, --gradient-start, --gradient-mid, --gradient-end.
- External: Google Fonts Montserrat (CSS @import)
- Parameterize: Split into tokens.css (variables only) and components.css; replace the :root:not(.dark) remap block with semantic tokens; move the font to next/font (the @import is placed after the @tailwind rules, so it is ignored by browsers); add :focus-visible and prefers-reduced-motion rules; drop dead classes (glass-card-interactive, stat-card-glow, focus-ring all have 0 uses).
- Evidence: Every page depends on it. Known defects: misplaced @import, opacity-remap hack, dead classes. No tests.
- Scores: reuse 4, maturity 2, coupling low, effort M

### theme-switcher-hook (Theme switcher hook (light/dark/system))

useTheme() returns { theme: 'light'|'dark', setTheme, toggleTheme }; on mount reads localStorage agencyos-theme (light|dark|system|null), resolves system/null through prefers-color-scheme with a change listener, and toggles the dark class on document.documentElement. setTheme persists only light or dark. Consumed by the Header sun/moon button, the Settings Appearance tiles and the client portal header.

- Interface: const { theme, setTheme(t: 'light'|'dark'), toggleTheme() } = useTheme(); storage key agencyos-theme; 'system' is stored only by the Settings page, not by the hook
- Parameterize: Add a blocking inline script in <head> that applies the class before paint (current code flashes: initial state is dark, applied after hydration); expose a real 'system' option and detach the media-query listener once the user picks a theme (it stays attached after a manual toggle); mount once in the root layout so login, public and viewer route groups are themed; make the storage key a config value; set color-scheme and theme-color meta per theme.
- Evidence: Works in dashboard; login and public pages never receive .dark; FOUC; listener not removed after manual toggle. No tests.
- Scores: reuse 5, maturity 2, coupling low, effort S

### appearance-settings-panel (Appearance settings (theme tiles, brand colour, sidebar default))

AppearanceSection inside the 2180-line settings page: three theme tiles (dark/light/system), five brand colour swatches (BRAND_COLORS indigo/violet/blue/emerald/rose as hsl strings) writing --brand-500/--brand-400 and localStorage agencyos-brand-color, plus a sidebar-default setting (agencyos-sidebar-default).

- Parameterize: Wire swatches to the real token variables (Tailwind brand-* are static hex so the picker currently only affects /join); apply stored brand colour at boot not at settings mount; read sidebar default in AppShell (never read today).
- Evidence: Broken as shipped: picker has no visible effect on Tailwind brand classes; sidebar default is never consumed.
- Scores: reuse 3, maturity 1, coupling low, effort S

### brand-logo-kit (Logo and icon kit)

Brand artwork: gradient mark (#0094F0 to #CE00FC), full lockup (text #454545 / #0292F0), white and all-white variants, PNG symbol 330x273, and PWA icons that are flat #6366f1 squares (placeholders).

- Parameterize: Brand-specific artwork: replace wholesale. Keep the role naming (mark, full, white, all-white, symbol) and a LogoSwap component that picks light/dark variant (Sidebar always uses logo-white.svg so the wordmark disappears in light mode).
- Evidence: Used in Sidebar, login pages, manifest. PWA icons are not real brand icons.
- Scores: reuse 1, maturity 2, coupling high, effort S

### status-colour-maps (Semantic status/stage colour maps)

Single-file constants mapping domain statuses to hex colours (CLIENT_STAGES, DELIVERABLE_STATUS_COLORS, INVOICE_STATUSES, PLATFORM_COLORS, ACTIVITY_TYPES) consumed by Badge, bars, calendar chips and charts. Uses Apple-system hues (#34c759, #ff9f0a, #ff3b30, #aeaeb2) that differ from the Tailwind hues used elsewhere.

- Interface: CLIENT_STAGES[{id,label,color}], DELIVERABLE_STATUS_COLORS{pending,in_progress,review,approved,delivered,overdue}, INVOICE_STATUSES, PLATFORM_COLORS{instagram,facebook,linkedin,youtube,twitter}, ACTIVITY_TYPES
- Parameterize: Turn into a semantic token layer (status.success/warning/danger/info/neutral + categorical series) that Badge, charts and calendar all import; the calendar page re-declares its own deliverable colours (in_progress #3b82f6 vs #ff9f0a here) and PLATFORM_COLORS is duplicated.
- Evidence: Widely consumed; duplicated in calendar/page.tsx; contrast of several hues on white is 2.0-2.3:1.
- Scores: reuse 3, maturity 2, coupling medium, effort S

### format-helpers-en-in (Formatting and utility helpers (en-IN))

cn (clsx only, no tailwind-merge), formatCurrency (Intl en-IN INR, 0 decimals), formatDate (en-IN, '3 Mar 2026'), getInitials, getRelativeTime (Today/Yesterday/N days|weeks|months ago), nextInvoiceNumber (INV-0001), plus downloadCSV and downloadJSON.

- Interface: cn(...classes), formatCurrency(n), formatDate(iso), getInitials(name), getRelativeTime(iso), nextInvoiceNumber(existing), downloadCSV(rows, filename), downloadJSON(data, filename)
- Parameterize: Take locale and currency from one config object; add tailwind-merge to cn so variant overrides work; 29 + 23 direct toLocale*('en-IN') calls and 14 'en-US' calls bypass these helpers.
- Evidence: Used across pages; no tests.
- Scores: reuse 5, maturity 3, coupling low, effort S

### glass-card-primitive (GlassCard)

motion.div card with .glass-card styling, mount animation (opacity 0 to 1, y 12 to 0, 0.4s, ease [0.4,0,0.2,1]), optional hover lift (y -1.5), padding none|sm(p-3)|md(p-5)|lg(p-6), optional onClick (adds cursor-pointer).

- Interface: <GlassCard hover? padding? onClick? className?>children</GlassCard>; used 168 times
- Parameterize: hover defaults to true even for static cards; add role/tabIndex/onKeyDown when onClick is set; forward ref and extra props; respect prefers-reduced-motion.
- Evidence: 168 usages, the most-used primitive; no tests.
- Scores: reuse 5, maturity 3, coupling low, effort S

### button-primitive (Button)

motion.button with variants brand (.btn-brand gradient) | glass | ghost | danger, sizes sm|md|lg, whileHover scale 1.02, whileTap 0.98.

- Interface: <Button variant='brand'|'glass'|'ghost'|'danger' size='sm'|'md'|'lg' ...ButtonHTMLAttributes>
- Parameterize: Add inline-flex, whitespace-nowrap, gap, loading and disabled styling, icon slots, focus-visible ring; remove the as-any prop spread; drop scale animation under reduced motion. Primitive adoption is low (131 <Button vs 439 raw <button).
- Evidence: Screenshot shows '+ Add Lead' wrapping icon above text and taller than neighbours (clients page).
- Scores: reuse 5, maturity 2, coupling low, effort S

### form-field-primitives (Input and Select primitives)

Input (forwardRef, label, error with red-400 border) and Select (native, appearance-none, options[]) built on .glass-input (radius 12px, padding 12px 16px, focus border rgba(103,73,246,.5) plus 3px ring rgba(103,73,246,.1)).

- Interface: <Input label? error? ...inputProps/>, <Select label? options=[{value,label}] .../>
- Parameterize: Link label with htmlFor/id (4 htmlFor vs 206 <label> in the app), aria-invalid and aria-describedby for errors, add a chevron to Select (appearance-none removes it), add Textarea, Checkbox, Switch siblings.
- Evidence: Input x126 vs raw <input x118; Select x40 vs raw <select x38.
- Scores: reuse 5, maturity 2, coupling low, effort S

### modal-dialog (Modal)

Controlled modal with title, sizes sm(max-w-md)|md(lg)|lg(2xl)|xl(4xl), Escape to close, body scroll lock, backdrop bg-black/40 backdrop-blur-sm, AnimatePresence scale .95 / y 20 over 0.2s.

- Interface: <Modal isOpen onClose title? size?>children</Modal>
- Parameterize: Add role=dialog, aria-modal, aria-labelledby, focus trap and focus restore, portal to document.body, click-outside option, mobile bottom-sheet variant (client portal hand-rolls one with items-end sm:items-center).
- Evidence: 32 usages; no focus management.
- Scores: reuse 5, maturity 2, coupling low, effort S

### toast-system (Toast system (Zustand store + Toaster))

Zustand toast queue with useToast() helpers success/error/info/warning, default 3500 ms (error 5000), max 5 retained, fixed bottom-5 right-5 z-[9999], 360 px max width, progress bar, always-dark glass card.

- Interface: const toast = useToast(); toast.success(msg) | error | info | warning; <Toaster/> mounted once in AppShell
- External: zustand, framer-motion, lucide-react
- Parameterize: Add role=status/alert and aria-live, pause on hover, action button, theme-aware surface (currently inline rgba(10,10,15,.85) in both themes), position prop, reduced motion.
- Evidence: 25 call sites (35 success, 19 error, 2 info, 0 warning).
- Scores: reuse 5, maturity 3, coupling low, effort S

### badge-pill (Badge / stage pill)

Pill with dot, background ${color}18, border ${color}30, text colour = color, built on .stage-badge (radius 20px, 12px, weight 600). Colour comes from the status maps.

- Interface: <Badge color='#hex' className?>label</Badge>
- Parameterize: Replace free hex input with semantic tone prop (success|warning|danger|info|neutral|brand) mapped to tokens; guarantee contrast (several mapped hues are 2.0-2.3:1 on white).
- Evidence: 44 usages.
- Scores: reuse 5, maturity 3, coupling low, effort S

### avatar-initials (Avatar)

Avatar with sizes xs(w-5, 8px text) | sm(w-8) | md(w-10) | lg(w-14), image or gradient-brand initials fallback.

- Interface: <Avatar name src? size?/>
- Parameterize: Use next/image, add alt text, group/stack variant, status dot.
- Evidence: 36 usages.
- Scores: reuse 4, maturity 3, coupling low, effort S

### skeleton-loaders (Skeleton loaders)

Skeleton, StatCardSkeleton, TableRowSkeleton using animate-pulse bg-white/5. Zero importers: the app has no loading.tsx and no loading states beyond Loader2 spinners.

- Parameterize: Make theme-safe (bg-white/5 only becomes a faint rgba(0,0,0,.04) on light surfaces through the global remap hack), add CardSkeleton and ListSkeleton, wire into loading.tsx templates.
- Evidence: Dead code (0 imports).
- Scores: reuse 4, maturity 1, coupling low, effort S

### empty-state-block (EmptyState)

Icon + title + description + action empty-state block. Zero importers: every page hand-rolls its own empty state (no data vs no match variants appear in clients and activity pages).

- Parameterize: Adopt as the only empty/no-results/error block with variants; add illustration slot.
- Evidence: Dead code (0 imports).
- Scores: reuse 5, maturity 1, coupling low, effort S

### collapsible-section (CollapsibleSection)

Header-toggled section with AnimatePresence height animation (0.2s).

- Parameterize: Add aria-expanded/aria-controls, controlled mode.
- Evidence: 3 usages.
- Scores: reuse 3, maturity 2, coupling low, effort S

### error-boundary-and-pages (Error boundary, error pages and 404)

Class ErrorBoundary (getDerivedStateFromError) used once in the dashboard layout; route-level error.tsx with glass card, AlertTriangle in red-500/10 circle, error.message, btn-brand 'Try again' (reset); not-found with gradient '404', 'Page not found', link back to /dashboard.

- Parameterize: Hide raw error.message in production, add digest/support ID, add error/not-found for (public) and (viewer) groups, add loading.tsx.
- Evidence: Only dashboard and client-portal groups have error.tsx.
- Scores: reuse 4, maturity 3, coupling low, effort S

### stat-kpi-card (Stat / KPI card pattern)

GlassCard with gradient icon tile (from-blue-500 to-indigo-500 etc.), label, large value, sub-line and optional alert colouring (text-amber-400), framer-motion stagger 0.08; .stat-card-glow variants exist in CSS but are unused.

- Parameterize: Extract <StatCard icon label value delta tone/> with trend arrow, loading skeleton and a11y; replace inline arrays of 4-6 hand-written cards on 6 pages.
- Evidence: Repeated on dashboard, analytics, deliverables, invoices, team, social-analytics.
- Scores: reuse 5, maturity 3, coupling low, effort S

### score-ring-svg (Score ring and score badge (SVG))

SVG circular gauge (circumference/dashoffset, default size 72) with verdict colours (strong #22c55e >=70, average #f59e0b >=40, weak #ef4444) and a ScoreBadge variant on the public proposal.

- Interface: ScoreRing({score,size?}), ScoreBadge({score}), VERDICT_COLORS
- Parameterize: Unify the two implementations; expose thresholds and tone tokens; add role=img with aria-label.
- Evidence: Two separate implementations of the same idea.
- Scores: reuse 3, maturity 3, coupling medium, effort S

### chart-primitives-handrolled (Hand-rolled chart primitives)

No chart library. CSS vertical bars animated with framer-motion, horizontal bars, stacked progress bars, funnel, 3/6/12M range toggle, SVG area/line chart (viewBox 0..N x 0..100, preserveAspectRatio none, vectorEffect non-scaling-stroke, gradient #8b5cf6) and CSS group-hover tooltips.

- Interface: Inline per page; no shared component
- Parameterize: Extract BarChart, HBar, StackedBar, AreaChart, Sparkline, Funnel with explicit-height grid layout and aria-label/table fallback; tooltip by pointer and focus, not only CSS group-hover; take colours from a categorical series token.
- Evidence: Verified in browser: Revenue Trend and Monthly Completion bars collapse to 4 px (parent flex items-end h-40 with content-height columns); social-analytics chart (h-full) renders correctly.
- Scores: reuse 4, maturity 2, coupling medium, effort M

### destructive-confirm-patterns (Destructive action confirm patterns)

Three coexisting confirm styles: inline two-step (trash icon becomes Delete/X, activity), modal confirm with impact list (team DeleteMemberConfirm lists affected clients), two-step Accept/Decline with result card (public proposal). Native confirm() is used in 3 portfolio pages.

- Parameterize: Standardise on ConfirmDialog (modal, danger tone, impact list slot, typed-confirm option) plus an InlineConfirm button; remove native confirm().
- Evidence: Pattern inconsistency is itself the finding.
- Scores: reuse 5, maturity 2, coupling medium, effort S

### markdown-renderer-lite (Lightweight Markdown renderer)

Hand-rolled MarkdownRenderer: headings, tables, code blocks, bold/italic/inline code, links, lists, styled with theme variables.

- Parameterize: Sanitise link hrefs (javascript: URLs pass through unchecked) or swap for react-markdown with a sanitising plugin; share typography classes with a Prose component.
- Evidence: One consumer; no tests.
- Scores: reuse 3, maturity 2, coupling low, effort S

### tag-chip-adder (Tag chips and list adders)

Tag (pill with remove X), TagAdder (input + plus button, Enter commits), ListAdder, SectionHead (icon tile + title + sub), FieldInput; used by the client DNA tab. Portfolio TagRow adds inline rename.

- Parameterize: Single ChipInput with paste-split, dedupe, max, suggestions, keyboard removal and aria-live announcements.
- Evidence: Pattern repeated with different markup across pages.
- Scores: reuse 4, maturity 2, coupling medium, effort S

### command-palette (Command palette (Cmd/Ctrl+K))

Global palette opened from the header search trigger or Cmd/Ctrl+K: groups Pages, Clients, Proposals, Invoices, Contracts, Team, Deliverables (top 5 each), arrow/enter/esc navigation, hover selects, footer key hints.

- Interface: Embedded inside Header.tsx (692 lines); data pulled from the Zustand store
- Parameterize: Extract <CommandPalette sources={[{id,label,items,onSelect}]}/>, render via portal (currently inside the backdrop-filter header, which makes the fixed overlay only 64 px tall and un-blurred), add role=combobox/listbox and aria-activedescendant, fuzzy match, recent items.
- Evidence: Visual bug reproduced in shots/palette-dark.png: results overlap page content unreadably.
- Scores: reuse 4, maturity 2, coupling high, effort M

### notification-dropdown (Notification dropdown (derived alerts))

Bell dropdown with a red dot; alerts are derived, not stored: overdue deliverables and invoices, sent/viewed proposals, follow-ups within 7 days; empty state 'All caught up!'.

- Parameterize: Make it a feed component fed by NotificationSource[] with read/unread persistence, severity tones, deep links and aria-live.
- Evidence: Click-outside via a manual mousedown listener; no Escape close observed.
- Scores: reuse 3, maturity 2, coupling high, effort M

### quick-add-fab (Quick Add floating action menu)

Bottom-right FAB (gradient #6366f1 to #8b5cf6) opening a menu of 7 create actions (Proposal, Client, Invoice, Activity, Deliverable, Lead, Shoot, each routing with ?new=1), toggled with Cmd/Ctrl+/. Single-letter hints (P C I A D L S) are display only.

- Parameterize: Take actions from config; bind the displayed letter shortcuts or remove them; hide on mobile screens where it overlaps content; use brand gradient tokens (FAB uses indigo, not brand).
- Evidence: Overlaps dashboard content in screenshots; code comment says Ctrl+K but binds Ctrl+/.
- Scores: reuse 3, maturity 2, coupling medium, effort S

### app-shell-responsive (Responsive app shell)

Fixed desktop sidebar (hidden md:block), mobile off-canvas drawer (x -280, 0.25s, backdrop bg-black/50 backdrop-blur-sm), motion.main marginLeft 200/72, content p-4 md:p-6, fixed mesh-bg, QuickActions and Toaster, store sync on mount.

- Interface: <AppShell>{children}</AppShell>; reads sidebar collapsed state and calls syncFromSupabase once
- Parameterize: Single SIDEBAR_WIDTH constant (sidebar is 196/68 px but margin is 200/72, a 4 px gap), drop Supabase sync coupling, read sidebar-default setting, trap focus in drawer, add skip link and landmark roles.
- Evidence: Screenshots at 1440x900 and 390x844 show it working; no tests.
- Scores: reuse 5, maturity 3, coupling medium, effort M

### sidebar-nav-collapsible (Collapsible sidebar navigation)

196 px / 68 px glass sidebar with six sections (Overview, Business, Operations, Marketing, Knowledge, Portfolio), gradient active item, live red count badges (overdue deliverables, overdue/sent invoices, sent/viewed proposals, new leads), collapsed hover tooltips with 9+ cap, bottom Settings / Client Portal / Sign Out, per-module visibility via enabledModules[key] ?? true. PortfolioNav is a tab-pill sub-nav.

- Interface: <Sidebar collapsed onToggle onNavigate/>; navSections const array inside Sidebar.tsx; badge counts computed from store
- Parameterize: Hoist navSections to a prop {sections:[{label,items:[{href,icon,label,moduleKey,badge}]}]}; swap store reads for a badge hook; add aria-current, aria-label on nav, keyboard tooltips; theme-aware logo.
- Evidence: Verified in screenshots; wordmark disappears in light mode (logo-white.svg).
- Scores: reuse 5, maturity 3, coupling medium, effort M

### top-header-bar (Top header bar)

h-16 glass header: mobile hamburger and page title (pageTitles map covers only 15 routes), search trigger with Cmd+K hint, notifications, theme toggle (Sun amber-400 / Moon), profile dropdown (Account Settings, Sign Out).

- Parameterize: Split into Header, PageTitle (from route metadata), UserMenu, ThemeToggle; use a shared Popover primitive instead of the per-component mousedown click-outside listeners (Header, QuickActions, chat, settings); fallback title from segment.
- Evidence: 692-line file combining five features.
- Scores: reuse 4, maturity 2, coupling medium, effort M

### pwa-manifest-offline (PWA manifest and offline caching)

Standalone PWA manifest (background #0f0f1a, theme #6366f1, portrait, maskable icons, shortcuts to CRM/Proposals/Deliverables) with next-pwa 5.6 and a NetworkFirst runtime rule for all https requests (200 entries, 24 h). sw.js and workbox-*.js are committed build artefacts.

- External: next-pwa 5.6
- Parameterize: Real brand icons, theme_color from the brand token (indigo #6366f1 is not the brand), exclude /api and auth routes from caching (current rule can serve stale data), do not commit generated sw.js.
- Evidence: Icons are 412 B and 1495 B flat squares.
- Scores: reuse 4, maturity 2, coupling low, effort S

### auth-split-login (Split-screen login template)

Two-column login: brand panel with three feature bullets plus glass form card (email, password with show/hide, error banner bg-red-500/10, loading spinner button); mobile shows a branding header instead of the panel.

- Parameterize: Take brand, bullets and fields as props; the client-portal login is a client-side email match with an 800 ms fake delay (not real auth); both pages always render light because no theme is applied outside the dashboard.
- Evidence: Screenshot-verified.
- Scores: reuse 5, maturity 3, coupling low, effort S

### dashboard-home-template (Dashboard home template)

Time-based greeting, admin vs employee views, getting-started checklist, stat cards, Due Today, Needs Attention aggregate list (colour bar, date, Badge, hover arrow), Upcoming Deliverables table (min-w-[580px] with responsive hidden columns), upcoming shoots mini-calendar tiles, pipeline list, team load bars (>=80 red, >=60 amber, else emerald).

- Parameterize: Extract Greeting, Checklist, AttentionList, DataTable (with column hiding), LoadBar; replace store reads with props.
- Evidence: 724 lines; screenshots dark/light/mobile.
- Scores: reuse 4, maturity 3, coupling high, effort M

### crud-list-page-archetype (CRUD list page archetype (cards / kanban / table))

Header with title and count line, view switcher (cards, kanban, table), pipeline funnel chips as filters, search plus select, CSV export, bulk import, primary Add button, two empty states (no data vs no match), detail Modal (size lg), ?new=1 deep link to open the add modal.

- Parameterize: Extract <ListPage columns entity views filters actions/> and a useListState hook; the same layout is re-implemented per entity in files of 650-1565 lines.
- Evidence: Screenshot clients-dark.png; the '+ Add Lead' button defect is on this page.
- Scores: reuse 5, maturity 3, coupling high, effort L

### kanban-board-readonly (Kanban board (read-only))

Columns w-72 with colour dot headers and 3 px left border, cards inside, counts. No drag and drop.

- Parameterize: Add drag and drop with keyboard alternative (dnd-kit), column WIP limits and empty column states.
- Evidence: Read-only by design today.
- Scores: reuse 4, maturity 2, coupling medium, effort M

### month-calendar-grid (Month calendar grid with day detail)

grid-cols-7 month view with aspect-square cells, platform-coloured 7 px chips, selected-day detail panel, calendar/list toggle, four filters, share, print and plan-month planner.

- Parameterize: Generic <MonthGrid events renderChip onSelectDay/>; use semantic tokens instead of local #6c47ff/#a78bfa; add keyboard grid navigation and aria roles.
- Evidence: Screenshot calendar-light.png was reviewed (not copied).
- Scores: reuse 4, maturity 2, coupling high, effort M

### activity-timeline-feed (Activity timeline feed)

Entries grouped by date, floating icon circle per type (ACTIVITY_TYPES array of {value,label,color}), type filter chips, inline two-step delete, empty states.

- Parameterize: Generic <Timeline groups renderItem/>; localise date headings.
- Evidence: One consumer.
- Scores: reuse 3, maturity 3, coupling medium, effort S

### client-portal-shell (Client portal shell and approval flow)

Sticky glass header, tab bar (Overview, Deliverables, Invoices, Analytics, Chat) with amber count badges, progress bar, stat cards, 'Awaiting Your Approval' cards (approve or request revision), CSV download, bottom-sheet style revision modal.

- Parameterize: Split the 1442-line page into tab components; revision submit is fake (shows success, sends nothing) and logo is a hard-coded 'A'; needs real persistence before reuse.
- Evidence: Unverified in browser; read from source.
- Scores: reuse 3, maturity 2, coupling high, effort L

### public-portfolio-site (Public portfolio gallery, detail and collections)

Dark showcase site (radial bg #0d1a2e to #060b14), hero, featured-tag pills, search and filters panel, grid/list toggle, stagger animation, project detail with YouTubeEmbed, ImageLightbox (Esc closes), MediaArea, and password-gated collections.

- External: framer-motion, next/og
- Parameterize: Fix invalid opacity utilities (bg-white/6 makes the search input white-on-white; border-white/8 falls back to a bright default border); filterService is never sent to the API; give public pages their own theme tokens instead of white overlays remapped by :root:not(.dark).
- Evidence: Screenshot-verified defects; has SEO bundle (separate module).
- Scores: reuse 3, maturity 2, coupling medium, effort L

### public-proposal-viewer (Public proposal viewer with accept/decline)

Token-addressed server page (force-dynamic, tracks views): gradient hero (#1e1b4b to #4f46e5 to #7c3aed), research findings with ScoreBadge, approach, services with outcomes, investment summary, About with hard-coded stats, next steps 01-04, CTA, plus Accept/Decline buttons with two-step confirm and result states.

- Parameterize: Replace hard-coded stats (10+ Years, 25+ Team, 400+ Clients, 50+ Industries) with AgencyProfile fields; SERVICE_GROUPS is duplicated with the proposal preview; inline rgba styles to tokens.
- Evidence: Source-read only.
- Scores: reuse 3, maturity 3, coupling high, effort M

### printable-a4-documents (Printable A4 document templates)

Paper-white document pages with toolbar (copy link, portrait/landscape, download, send via WhatsApp), @media print @page A4 margin 0 plus .print-page, proposal deck (indigo to violet to purple cover with grid pattern, About, service pitches, investment summary with GST 18%), invoice (GSTIN, gradient rule, 'Tax Invoice', Bill To, items table, totals, gradient footer), contract and report templates.

- External: html2canvas 1.4.1, jspdf 4.2.1
- Parameterize: Extract <DocumentPage/>, <DocToolbar/>, <DocHeader/>, <TotalsTable/> and a document token set (paper white, rule gradient, footer) that is separate from app theme; invoice and contract previews exist twice ((dashboard) and (viewer)) and differ.
- Evidence: Production-style output (GST, GSTIN); no tests.
- Scores: reuse 4, maturity 3, coupling high, effort M

### pdf-export-html2canvas (Client-side PDF export)

Exports each .print-page child via html2canvas (scale 2) to a JPEG (quality .95) and stitches into jsPDF, portrait or landscape; window.print() as the alternative.

- External: html2canvas, jspdf
- Parameterize: Lift into exportElementsToPdf(elements, {orientation, filename}); lazy-import the libraries; embed fonts (Montserrat may not load).
- Evidence: Source-read.
- Scores: reuse 4, maturity 3, coupling medium, effort S

### portfolio-seo-bundle (Page SEO bundle (metadata, OG image, sitemap, robots, JSON-LD))

generateMetadata with canonical and OG, opengraph-image.tsx via next/og ImageResponse, sitemap.ts, robots.ts and a JSON-LD CreativeWork block.

- External: next/og
- Parameterize: Take site name, base URL and image template from config; add Organization/WebSite JSON-LD; root layout still has the generic 'Agency OS' title and indigo themeColor.
- Evidence: Source-read.
- Scores: reuse 4, maturity 3, coupling medium, effort S

### public-wizard-forms (Public wizard and intake forms)

Four public forms on #0a0a0f with inline-style glass cards: join (2-step invite code), onboard (3-step with progress bars, emoji service chips, INR budget chips, timelines), careers (swallows submit errors and still shows success), shoot request (wa.me WhatsApp CTA).

- Parameterize: One <Wizard steps/> + <ChipGroup/> + <FormCard/> shared by all four; real validation and error surfaces; replace inline styles with tokens; /join hard-codes 'M' as logo.
- Evidence: ~20 near-duplicate hand-rolled form cards with inline styles.
- Scores: reuse 4, maturity 2, coupling medium, effort M

### html-email-templates (HTML email templates)

Table-based 600 px HTML emails (proposalEmailHtml, outreachEmailHtml, invoiceEmailHtml, buildOutreachBody) with indigo-to-violet gradient header (#4f46e5 to #7c3aed), CTA button and #f9fafb footer.

- Parameterize: HTML-escape every interpolated string (none escaped today), tokenise colours from brand, add plain-text parts, dark-mode meta, preview route.
- Evidence: Security finding: unescaped interpolation.
- Scores: reuse 4, maturity 2, coupling medium, effort S

### integration-connect-cards (Integration connect cards and settings sections)

Settings page pattern: left section list (Agency Profile, Portfolio, Roles & Permissions, Notifications, Appearance, Integrations, Database, Modules, Security); integration cards (Notion, AiSensy, Postiz, Zoho Books, Metricool) with URL/key form, Test, status, list and Disconnect; SaveButton (Save to Saved for 2.5 s).

- Parameterize: Split the 2180-line file; IntegrationCard({name,fields,test,status}); never store credentials in localStorage or query strings; use SecretField primitive with mask/reveal.
- Evidence: Source-read.
- Scores: reuse 4, maturity 2, coupling medium, effort M

### roles-permissions-matrix (Roles and permissions matrix UI)

Five access levels (owner, senior_manager, manager, specialist, viewer) with per-module toggles and canEdit, AccessLevelDropdown, ModulesSection toggle switches (w-10 h-5), and ACCESS_LEVEL_DEFAULTS in types; Sidebar hides modules via enabledModules.

- Interface: ACCESS_LEVELS, APP_MODULES, ACCESS_LEVEL_DEFAULTS; store.enabledModules/toggleModule
- Parameterize: Extract <PermissionMatrix roles modules value onChange/> and <Switch/>; this is UI-only toggling (no server enforcement visible in these files).
- Evidence: Source-read.
- Scores: reuse 4, maturity 2, coupling medium, effort M

### line-item-builder (Line-item builder rows)

Repeatable rows: service select, title, description, qty, unit price, frequency (monthly|yearly|one_time), computed line total; invoice and contract builders reuse the idea (ScopeItemRow).

- Parameterize: Generic <LineItems columns totals/> with add/remove/reorder, tax (GST 18%) and discount rows, currency from config.
- Evidence: Core flow; no tests.
- Scores: reuse 5, maturity 3, coupling medium, effort M

### api-key-reveal-pattern (API key list with copy and one-time reveal)

CopyButton (copied state) and a RevealModal that shows a new key once; uses native confirm() for revoke and hard-coded text-white on a light-mode surface.

- Parameterize: Use ConfirmDialog, token-based text colours, masked display, last-used column.
- Evidence: Source-read.
- Scores: reuse 4, maturity 2, coupling low, effort S

### ai-studio-panel (AI Studio generator panel)

Two-panel generator: config (client, platform, tone chips with emoji, content-type chips) and output list (All/Saved filter, copy, save, export); POSTs /api/ai/generate and falls back to a hard-coded CAPTION_BANK.

- Parameterize: Abstract GeneratorPanel({controls, onGenerate, results}); visible fallback/offline state instead of silently using canned captions.
- Evidence: Source-read.
- Scores: reuse 3, maturity 2, coupling high, effort M

### chat-channel-ui (Channel chat UI)

Channel list plus message pane, rounded-2xl bubbles, Today/Yesterday day headers, emoji reactions, share menu, mobile list/pane toggle.

- Parameterize: Presentation only (local store, no realtime); split ChannelList, MessageList, Composer.
- Evidence: Source-read.
- Scores: reuse 2, maturity 2, coupling high, effort M

### team-workload-views (Team workload and allocation views)

Cards/table views, WorkloadDashboard bars, ClientAllocationTable and AllocationCell, MemberDetail, DeleteMemberConfirm modal listing impacted clients.

- Parameterize: Domain-specific (agency staffing); extract LoadBar and allocation grid only.
- Evidence: Source-read.
- Scores: reuse 2, maturity 2, coupling high, effort M

### leads-outbound-workspace (Outbound leads workspace and slide-over drawer)

SetupWizard, AutopilotBar, EnrichedCard, ReviewCard, PipelineTable, ConfigPanel, right slide-over ProposalDrawer (max-w-md), ScoreBreakdown, ColdEmailPanel, AuditColdEmailPanel, SocialSnapshotSection (ResearchPanel 1057 lines).

- Parameterize: Domain-specific; salvage the right slide-over Drawer primitive and the wizard/autopilot status bar.
- Evidence: Source-read.
- Scores: reuse 2, maturity 2, coupling high, effort L

### brand-voice-design-rules-kb (Agency brand voice and design-principles content)

The only written design and copy rules in the repo, seeded as knowledge-base articles: brand voice ('Professional + Inspirational. Modern + Futuristic. Direct + Crisp. Bold + Confident'), eight manifesto values, design principles (max 2 typefaces, max 3 type sizes per layout, 8pt grid, body min 14 px, line-height 1.4-1.6, never all-caps body, 1-2 primary colours), social image specs, client communication standards and response times.

- Parameterize: Brand-specific; lift the rule structure (voice pillars, type/spacing rules, response SLAs) as a template and enforce the rules in lint/tokens.
- Evidence: The app itself violates its own rules (text down to 7 px, many sizes, 3+ palettes).
- Scores: reuse 3, maturity 2, coupling high, effort S

## Coverage

Experience-lens survey of mrko (205 tracked files, one app: agency-os, Next.js 14 App Router). Read in full or in depth: tailwind.config.ts, src/styles/globals.css, src/hooks/useTheme.ts, src/app/layout.tsx, public/manifest.json, next.config.js, all 12 src/components/ui files, the 4 layout components, PortfolioNav, ResearchPanel, src/lib/{utils,export,toast-store,emailTemplates,kb-seed,store(defaults),mock-data}.ts, src/types/index.ts, login pages, dashboard home, clients list, analytics, social-analytics, calendar(+plan), deliverables, activity, team, chat, creative, settings, proposals builder and preview, invoice/contract/report previews, public proposal viewer, public portfolio (+detail, collections, OG, sitemap, robots), public forms (join, onboard, careers, shoots/request), client portal dashboard, leads outbound-tab, knowledge, portfolio admin (projects, tags, api-keys), social-meetings, ad-campaigns. Skimmed by structure only (component names and size, not line by line): clients/[id] (Overview and DNA tabs), invoices/contracts/leads/proposals builders beyond the list pages, reports, web-design, shoots, team/hire, team/onboarding, clients/[id]/onboarding, portfolio collections/analytics/edit. Evidence: measured usage counts over agency-os/src, WCAG contrast calculations, compiled-CSS check of opacity utilities, and 9 browser screenshots of the app run locally with seeded mock data (6 kept under shots/). Skipped as not visual: src/app/api/** route handlers, src/lib/{db,db-client,supabase,portfolio-db,portfolio-ingest,portfolio-schema.sql,notion,notion-config,research,mailer,webhook,api-key-auth,auth,data}.ts, src/auth.ts, src/middleware.ts, agency-os/supabase/schema.sql (covered by the platform lens), package-lock.json, generated public/sw.js and workbox-*.js, INSTALL.md (documents an unrelated tool), .claude/worktrees/ (empty stub entry), .gitignore/tsconfig/postcss config. No tests, loading.tsx, i18n library, Storybook or design documentation exist. Secrets: none committed; agency-os/.env.example contains placeholders only. Personal data (owner name, email, phone) is present as defaults in src/lib/store.ts and an email default in src/lib/mailer.ts; scrub before reuse.

Reconciliation with `git -C /home/user/mrko ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60`:

| Tracked group | Files | Status |
|---|---|---|
| `agency-os/src/app` | 135 (73 route/page/layout files + 62 API route files) | 73 UI files surveyed (see inventory); 62 `src/app/api/**` handlers skipped as non-visual (portfolio 19, v1 5, public 4, postiz 4, outbound 4, notion 4, research 3, auth 3, proposals 2, inbound 2, ads 2, plus single routes webhooks, track, supabase, sign, p, kb, intent-webhook, email, crm, ai) |
| `agency-os/src/lib` | 21 | surveyed: `utils.ts`, `export.ts`, `toast-store.ts`, `emailTemplates.ts`, `kb-seed.ts`, `store.ts` (defaults, PII note), `mock-data.ts`; skipped (platform lens): `api-key-auth.ts`, `auth.ts`, `data.ts`, `db-client.ts`, `db/index.ts`, `mailer.ts`, `notion*.ts`, `portfolio-db.ts`, `portfolio-ingest.ts`, `portfolio-schema.sql`, `research.ts`, `supabase.ts`, `webhook.ts` |
| `agency-os/src/components` | 18 | all surveyed (12 ui, 4 layout, PortfolioNav, ResearchPanel) |
| `agency-os/public/icons` | 2 | surveyed (flat placeholder squares) |
| `agency-os/public` logos, `manifest.json` | 9 | surveyed (`logo-*.svg`, `Merako SVG*.svg`, `logo-symbol.png`, `manifest.json`) |
| `agency-os/public/sw.js`, `workbox-cb477421.js` | 2 | skipped: generated by next-pwa |
| `agency-os/src/styles`, `src/hooks`, `src/types`, `tailwind.config.ts`, `next.config.js`, `postcss.config.js` | 6 | surveyed (tokens, theme hook, status maps, PWA config) |
| `agency-os/src/middleware.ts`, `src/auth.ts` | 2 | read for gating behaviour only; auth is another lens |
| `agency-os/supabase/schema.sql` | 1 | skipped: database schema, not visual |
| `agency-os/package.json`, `package-lock.json`, `tsconfig.json`, `.gitignore`, `.env.example`, `README.md` | 6 | package.json and README read (versions, module list); lockfile skipped; `.env.example` checked for secrets only (placeholders) |
| `INSTALL.md`, `.gitignore` (root) | 2 | `INSTALL.md` documents an unrelated tool (claude-code-best-practice); skipped |
| `.claude/worktrees/agent-ad45356b4633b26ba` | 1 | empty stub entry; nothing to survey |

Not found in the repo (so nothing to inventory): tests, Storybook, loading.tsx, i18n catalogue, CLAUDE.md, AGENTS.md, DESIGN.md, a charting library, Radix/shadcn/cva/next-themes.

Method limits: usage counts are regex counts over `agency-os/src` tsx/ts (class strings built dynamically are undercounted); contrast ratios are computed, not measured in-browser; screenshots were taken from a local copy of the app seeded with `mock-data.ts` (no real data, no network), 9 captured and 6 kept; several 600-1565 line pages (invoices, contracts, leads, proposals, reports, web-design, ad-campaigns, social-meetings, shoots) were read by structure and key blocks, not line by line.

