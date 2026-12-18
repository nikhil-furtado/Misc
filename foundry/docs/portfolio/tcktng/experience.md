# tcktng (Events Nearby) - Experience lens

Repo: `/home/user/tcktng` (read-only survey). Product: India event ticketing ("events-nearby"), Bangalore and Mysore live. Lens: the visual and interaction layer, written so Foundry modules can be built from it. Everything below was read from source; nothing was invented. The app was not rendered (it needs a database); the six screenshots in `shots/` are the repo's own captures from `shots-out/accent/`.

## Design language

**Summary.** Dark-first, violet-brand, glassy and cinematic, with a logo-orange secondary accent and a warm off-white light theme. The product feels like a nightlife poster wall: 2:3 poster cards, extended geometric display type, soft purple glows, film grain, blurred sticky bars. It is India-first in content (UPI, rupees, IST, "Made in Bangalore, India") and mobile-first in structure (bottom nav, 44px targets, safe-area insets).

**Stack that carries the look (lockfile-verified):** Next.js 15.5.14 App Router, React 19.2.4, TypeScript 5.9.3 strict, Tailwind CSS 4.2.2 in CSS-first mode (`@import "tailwindcss"` + `@theme` in `src/app/globals.css`, `@tailwindcss/postcss`, no `tailwind.config`), `motion` 12.40.0 (imported as `motion/react`, 22 files), `lucide-react` 1.61.0 (only 14 files), `qrcode` 1.5.4, `jsqr` 1.4.0, Node 20 (`.nvmrc`). Not used: Radix, class-variance-authority, shadcn, recharts or d3, next-themes, any toast library, any i18n library, Storybook. All 377 `.tsx` files are hand-written.

**Personality rules (from `CLAUDE.md` and code):**
- Primary brand is violet (`brand-500 #7c3aed`). The logo orange (`accent-500 #f68712`, `BRAND_ORANGE` in `src/lib/brand-logo.ts`) is a secondary accent used for roughly 10 percent of a page: fills, borders, icons, graphics, hairlines, badges, active markers. Orange is never a button or a link; calls to action stay purple. Orange fills carry dark text (`.text-on-accent`, `#1a1530`) because white on orange is 2.5:1. Orange text uses accent-300/400, which the light layer deepens.
- Display type is Syne (wide, extended, geometric) for headings, numbers and wordmark moments; body is DM Sans. `font-display` appears 242 times, `tabular-nums` 185 times.
- Surfaces are translucent: `bg-white/[0.025]` panels with `border-white/[0.08]`, `.glass` blur(20px), header blur(24px) saturate(200%), a fixed film-grain layer at 0.028 opacity.
- Depth comes from glows, not hard shadows: `.shadow-glow` purple halos, 1px purple ring borders on cards.
- Cards are posters: 2:3 ratio, large radius (rounded-xl 706 uses, rounded-2xl 403, rounded-3xl 18), badges overlaid on the image.
- Icons are meant to be SVG with no emoji ("icons are SVG" rule), but emoji leaked into 100 of 377 files (see Inconsistencies).
- Motion is restrained and transform-only; the hero never hides text while it animates.
- Honest, concrete copy; status is never colour alone (glyph + word + colour); every interactive target is at least 44px.

**Audience.** (1) Indian event-goers on phones, often on weak networks and at the door with a QR; (2) organisers and admins on desktop consoles; (3) door staff on shared phones in the dark (forced dark island).

**Screenshots (repo's own captures, WebP).**
- `shots/repo-home-dark.webp`: home hero, purple gradient word with orange hand-drawn underline, poster fan, category chips with tinted icon discs.
- `shots/repo-home-light.webp`: same page in the warm off-white theme with lavender glow.
- `shots/repo-home-phone-dark.webp`: 390px phone home.
- `shots/repo-event-page-dark.webp`: event detail, "Things to know" cards (these use emoji icons) and third-party-coloured "Ask AI" buttons.
- `shots/repo-organiser-overview-dark.webp`: left sidebar console, five KPI cards with sparklines, purple bar chart with the best day in orange.
- `shots/repo-checkout-phone-dark.webp`: checkout on a phone, emoji stepper and amber group-discount banner.

## Tokens

All colour tokens live in the `@theme` block of `src/app/globals.css` (lines 5-43). Values are exact.

### Colour scales

| Step | brand (violet, primary) | accent (logo orange) | neutral (violet-tinted) |
|---|---|---|---|
| 50 | `#f5f0ff` | `#fff7ed` | `#f8f7ff` |
| 100 | `#ede0ff` | `#ffedd5` | `#eeeaff` |
| 200 | `#d8c0ff` | `#fed7aa` | `#d5cfee` |
| 300 | `#bb8fff` | `#fdba74` | `#aea8cc` |
| 400 | `#9b60fa` | `#fb9d3a` | `#7e78a0` |
| 500 | `#7c3aed` | `#f68712` | `#5a5478` |
| 600 | `#6821d4` | `#dc6d0a` | `#3e3a56` |
| 700 | `#5618ab` | `#b65410` | `#292638` |
| 800 | `#450f88` | `#924314` | `#1a1826` |
| 900 | `#2e0b5a` | `#773a14` | `#100f1e` |
| 950 | not defined (but `from-brand-950/80` is used in `src/app/(auth)/layout.tsx` and silently generates nothing) | not defined | `#070711` |

### Fonts

| Token | Value | Loaded by |
|---|---|---|
| `--font-display` | `var(--font-syne), "Helvetica Neue", sans-serif` | `next/font/google` Syne, weights 400/500/600/700/800, `subsets: ["latin"]`, `display: "swap"`, CSS variable `--font-syne` |
| `--font-sans` | `var(--font-dm-sans), system-ui, sans-serif` | `next/font/google` DM Sans, weights 300/400/500/600/700, `subsets: ["latin"]`, `display: "swap"`, CSS variable `--font-dm-sans` |

Body: background `#070711`, text `#f0eeff`, antialiased. The body font is declared in three places (globals body rule, layout style, `@theme`).

### Theme page tokens (`src/app/theme.css`, hand-written `--eb-*`)

| Token | Dark | Light |
|---|---|---|
| `--eb-bg` | `#070711` | `#faf8f4` |
| `--eb-fg` | `#f0eeff` | `#1a1530` |
| `--eb-card` | `rgba(255,255,255,0.05)` | `#ffffff` |
| `--eb-card-solid` | `#14131f` | (white card surface) |
| `--eb-line` | `rgba(255,255,255,0.1)` | `rgba(26,21,48,0.12)` |
| `--eb-accent-text` | `#c4b5fd` | `#6d28d9` (6.3:1 on page, 7:1 on white) |
| `<meta name="theme-color">` | `#070711` | `#faf8f4` |
| Logo word / dot (`--logo-word`, `--logo-dot`) | `#fff` / `#fff` | `#4f4c4d` / `#f68712` |

Light remap rules (from `scripts/lib/theme-css.ts`): `--color-white` becomes ink `rgb(26 21 48)`; `neutral-950` becomes `#faf8f4`, `neutral-900` becomes `#ffffff`, `neutral-800` becomes `#f1eee8`; pale text colours map to deeper equivalents (accent-400 becomes `#b65410` at 5.4:1, accent-300 becomes `#924314`). Secondary text alpha floors: 0.55 for secondary, 0.65 for stronger secondary (after a codemod across 141 files).

### Shadows (utility classes in `globals.css`; light overrides in `theme.css`)

| Class | Value (dark) |
|---|---|
| `.shadow-card` | `0 0 0 1px rgba(124,58,237,.08), 0 2px 8px rgba(0,0,0,.3), 0 8px 24px rgba(0,0,0,.2)` |
| `.shadow-card-hover` | `0 0 0 1px rgba(124,58,237,.2), 0 4px 16px rgba(0,0,0,.4), 0 0 40px rgba(124,58,237,.15)` |
| `.shadow-float` | `0 8px 32px rgba(0,0,0,.4), 0 2px 8px rgba(0,0,0,.3)` |
| `.shadow-glow` | `0 0 30px rgba(124,58,237,.45), 0 0 60px rgba(124,58,237,.18)` |
| `.shadow-glow-sm` | `0 0 16px rgba(124,58,237,.35)` |
| `.shadow-glow-gold` | `0 0 24px rgba(245,158,11,.4)` |
| light `.shadow-card` | `0 0 0 1px rgba(26,21,48,.06), 0 1px 2px rgba(26,21,48,.05), 0 6px 20px rgba(26,21,48,.06)` |
| light `.shadow-float` | `0 12px 32px rgba(26,21,48,.16), 0 2px 8px rgba(26,21,48,.08)` |

### Gradients, glass and effects

| Name | Value |
|---|---|
| CTA gradient (hand-typed in 75 places) | `linear-gradient(135deg,#7c3aed,#9b60fa)` |
| `.text-gradient` | `135deg, #f0eeff 0%, #c084fc 45%, #7c3aed 100%` (light: `#1a1530, #5b21b6, #7c3aed`) |
| `.text-gradient-fire` | `#fef3c7, #f59e0b, #ef4444` |
| `.text-gradient-cool` | `#f0eeff, #60a5fa, #a855f7` |
| `.text-accent-highlight` | accent-300 to accent-400 |
| `.accent-rule::after` | 2.5rem x 3px bar in accent-500 |
| `.accent-glow` | radial orange glow at 13% in a corner, border at 28% |
| `.glass` | `rgba(255,255,255,0.04)`, blur(20px) saturate(180%), border `rgba(255,255,255,0.06)` |
| `.glass-purple` | `rgba(124,58,237,0.08)` |
| `.glass-card` | `rgba(20,19,35,0.8)`, blur(20px), border `rgba(124,58,237,0.12)` |
| Header | blur(24px) saturate(200%), bg `rgba(7,7,17,0.75)` |
| Bottom nav | bg `rgba(7,7,17,0.92)` |
| Film grain | opacity 0.028, z-index 9999 (light 0.035, multiply) |
| Scrollbar | 6px, thumb `#3b2d6b` (light `#c9bfe0`) |
| `.ticket-dash` | purple dashes 8px on / 8px off |
| Hero grid | 64px grid at 3.5% opacity, fading to `#070711` |

### Semantic colours (used consistently but not tokenised)

| Meaning | Values in use |
|---|---|
| Success | emerald-300/400, `#34d399` ("Free"), `#10b981` (back online bar), door admit `#047857` |
| Warning | amber-300/400, `#f59e0b`, door warn `#b45309` |
| Danger | red-300/400, `#f87171`, `#ef4444`, door deny `#b91c1c` |
| Info | sky/blue, `#93c5fd`, Tomorrow pill `rgba(96,165,250,0.25)` |
| Chart series | bars brand-400, line `#a78bfa`, forecast and peak accent-600, heat strip `rgba(124,58,237, 0.14 + v/max*0.62)` |
| Ticket status chips | good `#d1fae5/#065f46`, info `#dbeafe/#1e3a8a`, warn `#fef3c7/#78350f`, bad `#fee2e2/#7f1d1d`, muted `#e5e7eb/#374151` |
| Console TONES | green, amber, red, blue, purple, accent, grey |

### Categorical palettes

| Set | Values |
|---|---|
| Seat tiers (`src/components/seating/tierPalette.ts`) | amber `#fcd34d`, sky `#7dd3fc`, emerald `#6ee7b7`, pink `#f9a8d4`, orange `#fdba74`, lime `#bef264`; each at least 3:1 on `#070711`; violet excluded because it means selected; `SELECTED_COLOR` `#7c3aed` |
| Lineup stages (`LineupSchedule.tsx`) | eight Tailwind hues: violet, pink, amber, emerald, sky, rose, orange, teal |
| Category tints (`CategoryRail.tsx`) | Music `#c084fc`, Comedy `#fbbf24`, Workshop `#38bdf8`, Food `#fb923c`, Art `#f472b6`, Tech `#60a5fa`, Sports `#34d399`, Festival `#facc15`, Dance `#e879f9`, Theatre `#f87171` |

### Usage statistics (counts of what the code actually does)

| Dimension | Observed |
|---|---|
| Radius | rounded-xl 706, rounded-full 477, rounded-2xl 403, rounded-lg 368, rounded-3xl 18, rounded-md 8 |
| Type sizes | text-xs 1476, text-sm 1443, text-[10px] 151, text-[11px] 92, text-base 98, text-lg 89, text-xl 55, text-2xl 80, text-3xl 44, text-4xl 32, text-5xl 13 |
| Touch targets | `min-h-11` 304 uses, `min-h-12` 35 uses |
| Focus | `focus-visible` 612 uses; global `:focus-visible { outline: 2px solid #7c3aed; outline-offset: 2px }` |
| Breakpoints (Tailwind defaults) | sm 540 uses, lg 227, xl 51, md 48, 2xl 0; `lg` (1024px) is the structural pivot |
| z-index | z-10 (21), z-50 (16), z-[100] (8), z-30 and z-20 (6 each), z-[60] (5), z-40 (5), plus z-[61], z-[70], z-[80], z-[120], z-[900], z-[950]; no scale |
| Inline styles | 1378 `style={{` uses; 1072 hex and 2199 rgba literals in tsx (677 are `rgba(240,238,255,...)`) |
| Inline SVG | 143 `<svg` occurrences |
| Max widths | `max-w-7xl` marketing, `max-w-[1400px]` consoles |
| Console grid | `lg:grid-cols-[224px_minmax(0,1fr)]` organiser, `[220px_...]` admin |

### Motion tokens (implicit, not named in code)

| Item | Value |
|---|---|
| House easing | `[0.22, 1, 0.36, 1]` |
| Hero entrance | durations 0.6 to 0.75 s, stagger about 0.08 s |
| `fadeUp` | `{opacity: 0, y: 28}` over 0.55 s, stagger 0.07 |
| Sheet spring | damping 32, stiffness 320 |
| Banner springs | stiffness 340-400, damping 30-32 |
| Rise spring | stiffness 120, damping 17, mass 0.9 |
| Card hover | `y: -6, scale: 1.015`, spring 350/22 |
| Keyframes | float-slow 9s, float-med 13s, float-fast 6s, blob 12s/16s, shimmer-x 2.5s, spin-slow 20s, pulse-glow 2.5s, ticker 30s, accent-ping 1.6s, seat-shake 420ms |
| Reduced motion | CSS media query sets durations to 0.01ms and `MotionConfig reducedMotion="user"` |

### Seat-map CSS tokens (`globals.css` lines 371-481)

44px seat pitch, 36px seat box, `data-s` states `A` available, `M` held for you, `O` held for you from the waitlist, `H` in someone's cart, `S` sold, `B` blocked or not available, `L` loading (spoken labels in `src/components/seating/model.ts`), each with ring, fill, hatching and glyph so state is never colour alone, `--k` and `--inv` zoom variables, zoom bands far / overview / select.

### PWA and meta colours

`src/app/manifest.ts`: `background_color #070711`, `theme_color #7c3aed` (this does not match the meta theme-color `#070711` or `#faf8f4`), maskable icon `/brand/icon-maskable-512.png`.

## Theming mechanism

**Selectors.** `html[data-theme="dark"|"light"]` is the resolved theme; `html[data-theme-pref="system"|"light"|"dark"]` is the stored preference.

**Persistence.** Cookie `eb_theme`, max-age 31536000 (1 year), SameSite=Lax, JS-readable (no HttpOnly) so the client switcher can write it. Constants and helpers are in `src/lib/theme.ts`: `THEME_COOKIE`, `THEME_MAX_AGE`, `THEME_PREFERENCES`, `THEME_COLORS`, `parseTheme`, `themePreference`, `serverTheme`, `resolveTheme`, `themeAttributes`, `themeCookieString`, `themeInitScript`.

**No flash.** `src/app/layout.tsx` is an async server component that reads the cookie (`themePreference((await cookies()).get(THEME_COOKIE)?.value)`) and spreads `themeAttributes(pref)` on `<html>` with `suppressHydrationWarning`. For `system`, an inline ES5 script from `themeInitScript()` (under 1.2 KB) runs in `<head>` before first paint, resolves the preference with `matchMedia('(prefers-color-scheme: dark)')`, defines `window.__ebTheme(pref)`, and updates `<meta name="theme-color">` by hand (the Next `viewport.themeColor` is deliberately not used so the meta follows the chosen theme).

**Switcher UI.** `src/components/ThemeSwitcher.tsx`: segmented radiogroup (three 44px buttons, arrow/Home/End keys, roving tabindex) and a menu variant (`role=menu`, `menuitemradio`, `aria-haspopup`, Escape, outside click). The hook `useThemePreference` uses `useSyncExternalStore` with a `MutationObserver` on `data-theme-pref`, so any other writer stays in sync.

**Light theme is a generated layer.** The codebase was written dark-first with literal colours, so light mode is produced, not authored:
- `src/app/theme.css`: hand-written `--eb-*` tokens plus light overrides of the shadow utilities.
- `src/app/theme.generated.css`: 2176 lines ("98 palette variables, 160 class rules, 174 inline-style rules, 20 svg rules"), emitted by `scripts/gen-theme-css.ts` using `scripts/lib/theme-css.ts` (490 lines). The generator scans `src/**` for colour literals, remaps Tailwind classes and inline-style attributes (as `!important` attribute-selector rules) and SVG fills.
- `scripts/test-theme.ts` (61 checks) fails when the generated file is stale or any colour cannot be remapped; `scripts/theme-allowlist.ts` lists intentional exceptions.
- **Dark islands.** `data-theme="dark"` on a subtree restores original values. Used by the door tools (`organizer/events/[id]/checkin/page.tsx`, `boxoffice/page.tsx`), the embed widget (`embed/[slug]/page.tsx`), photo scrims on `HomeEventSections.tsx` and `events/[slug]/page.tsx`.

**Rules recorded in `CLAUDE.md`:** never edit the generated file; never use CSS `filter: invert()` (QR codes and images must not be inverted); solid `#fff` or `bg-white` is physical white and is never inverted; saturated fills keep white text; use `border-neutral-950` instead of `border-[#070711]`; verify both themes at 390 px and 1440 px.

**Accent contrast rules (`scripts/test-accent.ts`, 67 checks):** computes contrast from the real token values, greps for forbidden patterns, and asserts CTAs stay purple.

**Lesson for a new app:** this generator is a migration device. A token-first app (semantic CSS variables per theme: surface, text, border, accent, plus a literal-colour lint) gets both themes for free and avoids 174 `!important` inline-style rules.

## Component inventory

All components are hand-written (no Radix, no cva, no shadcn). Paths are relative to `/home/user/tcktng`.

| Component | Path | Kind | Key facts |
|---|---|---|---|
| Header | `src/components/Header.tsx` (209 lines) | shell | sticky z-50 blurred; desktop nav active pill `bg-brand-500/15 text-brand-300` plus accent-600 underline; mobile dropdown (no focus trap); fetches `/api/me` on each path change; hides on `/embed` |
| BottomNav | `src/components/BottomNav.tsx` (126) | shell | `lg:hidden`; Home / Explore / Tickets / Account or Sign in; accent top bar; unread badge `text-[8px]`; safe-area padding; hidden on organiser, admin, checkout, embed, checkin |
| Footer | `src/components/Footer.tsx` (145) | shell | 4 columns, accent hairline, `payments` slot, hidden on `/embed` and `/checkout`; `new Date().getFullYear()` in a client component |
| PaymentBadges | `src/components/PaymentBadges.tsx` | server | PNG badges from `src/assets/payments` |
| ThemeSwitcher | `src/components/ThemeSwitcher.tsx` (213) | control | segmented radiogroup and menu variants, full keyboard support |
| BrandLogo | `src/components/BrandLogo.tsx` | media | inline SVG, colours via `--logo-word` and `--logo-dot` |
| AccentBadge, AccentDot | `src/components/AccentBadge.tsx` (46) | badge | tones soft / solid / photo; pulse dot with `motion-reduce:hidden` |
| SearchBar | `src/components/SearchBar.tsx` (287) | input | ARIA combobox with listbox, 220 ms debounce, 5 recents in localStorage, trending |
| SaveButton | `src/components/SaveButton.tsx` (69) | control | optimistic toggle, revert, 401 redirect, 44px, `active:scale-90` |
| SmartImage | `src/components/SmartImage.tsx` (33) | media | next/image wrapper with host allowlist and one-shot fallback |
| CityPicker | `src/components/CityPicker.tsx` (141) | dialog | z-[100], sheet on mobile and centred on sm, cookie city, opt-in geolocation |
| NotificationBell | `src/components/NotificationBell.tsx` (152) | popover | polls every 30 s; unread dot and count; lacks menu semantics |
| CookieNotice | `src/components/CookieNotice.tsx` (69) | banner | non-blocking, Accept all / Essential only, `eb-consent-change` event |
| OfflineBar | `src/components/OfflineBar.tsx` (50) | banner | top z-[100], spring; red offline, green "Back online" for 3 s |
| PWAInstallPrompt | `src/components/PWAInstallPrompt.tsx` (137) | banner | `beforeinstallprompt` after 2 s, iOS tip after 3 s, 14-day dismissal (`eb_install_dismissed`) |
| ServiceWorkerRegistration | `src/components/ServiceWorkerRegistration.tsx` (89) | banner | update banner; skipWaiting only on user approval |
| MotionProvider | `src/components/MotionProvider.tsx` (11) | provider | `MotionConfig reducedMotion="user"` |
| EventFilterSheet | `src/app/events/EventFilterSheet.tsx` (298) | dialog | bottom sheet, focus trap, scroll lock, fieldset chips with `aria-pressed`, count badge |
| EventCard | `src/app/events/EventCard.tsx` (150) | card | 2:3 poster, status and price badges, capacity bar |
| PosterCard, SectionHeader | `src/components/HomeEventSections.tsx` (708) | card, section | spring hover, pulsing section dot |
| StickyBookingBar | `src/app/events/[slug]/StickyBookingBar.tsx` (79) | bar | fixed above bottom nav (`calc(4rem + env(safe-area-inset-bottom))`), urgency tiers <=20 amber, <=5 red |
| TicketSelector | `src/app/events/[slug]/TicketSelector.tsx` (719) | form | 44px stepper, `aria-live=polite` count, fee note, fill bar |
| AddonCarousel | `src/components/AddonCarousel.tsx` (114) | carousel | "Make it a night" upsell |
| LineupSchedule, LineupPoster | `src/app/events/[slug]/LineupSchedule.tsx` (416), `LineupPoster.tsx` (126) | grid | day tabs, clash detection, ICS, stars |
| SeatCanvas and seating kit | `src/components/seating/*` (9 files) | canvas | pan/zoom, roving tabindex grid, states by glyph |
| HoldCountdown | `src/components/seating/HoldCountdown.tsx` (147) | timer | server-clock correction, tiered colour, live region |
| SeatPicker | `src/app/events/[slug]/seating/SeatPicker.tsx` (695) | flow | buyer seat selection |
| HomeHero and hero kit | `src/components/HomeHero.tsx` (291), `src/components/hero/*` | marketing | clamp headline, backdrop, stage, rail, motion primitives |
| ResultOverlay | `src/app/organizer/events/[id]/checkin/ResultOverlay.tsx` (179) | overlay | admit / warn / deny verdict with glyph and word |
| CheckinScanner family | `src/app/organizer/events/[id]/checkin/*` | tool | scanner 776 lines, camera 319, velocity chart 98 |
| TicketQRSheet and ticket family | `src/app/account/tickets/*` | sheet | door pass with status chips |
| Console kit | `src/app/organizer/ui.tsx` (273), `src/app/admin/ui.tsx` (181) | kit | Panel, PageHeader, Kpi, Delta, Pill, Empty, Fill, table classes, Icon, filters, pager |
| ConsoleFrame | `src/app/organizer/ConsoleFrame.tsx` (93) | shell | role-gated sidebar, mobile scroll strip |
| AdminNav | `src/app/admin/AdminNav.tsx` | shell | 10 `?tab=` tabs with attention badges |
| ConsoleSkeleton | `src/app/organizer/Skeleton.tsx` | loading | `animate-pulse motion-reduce:animate-none`, `role=status` |
| Charts | `src/app/organizer/charts.tsx` (145) | chart | BarChart, LineChart, HBars, HeatStrip, Sparkline, AsTable |
| AnalyticsPanels | `src/app/organizer/AnalyticsPanels.tsx` (187) | panels | eight analytics panels |
| LegalDoc | `src/components/legal/LegalDoc.tsx` (221) | content | block-based renderer with safe inline links |
| Profile parts | `src/components/profile/parts.tsx` (131) and siblings | content | StatStrip, Facilities, Hours, Player, banners |
| Login | `src/app/(auth)/login/page.tsx` (305) | page | phone then OTP |
| Checkout | `src/app/checkout/page.tsx` (845) | page | stepper, summary, hold timer |
| Error pages | `src/app/error.tsx`, `not-found.tsx`, `global-error.tsx`, `checkout/error.tsx` | page | centered max-w-sm |
| Embed | `src/app/embed/[slug]/page.tsx` | page | chrome-free widget |
| Tour kit | `src/app/inside-events-nearby/*` | marketing | PhoneFrame, BrowserFrame, Showcase, Reveal, ShotZoom, SectionNav |
| HostLanding | `src/app/organizer/HostLanding.tsx` (307) | marketing | organiser pitch with computed examples |
| MapView | `src/app/events/map/MapView.tsx` (233) | map | OpenStreetMap iframe |

Not present: Button, Input, Field, Select, Checkbox, Tabs, Dialog primitive, Toast, Tooltip, Dropdown primitive, Avatar, Table component (only class strings), DataGrid, DatePicker (only native inputs and `istLocalInputValue`).

## Layouts and page templates

**Root shell (`src/app/layout.tsx`).** `<html lang="en">` with font variables and theme attributes; head has the pre-paint theme script and a hand-rendered theme-color meta; body wraps `MotionProvider` around `OfflineBar`, `ServiceWorkerRegistration`, `PWAInstallPrompt`, `Header`, `{children}`, `Footer` (with `PaymentBadges` slot), `BottomNav`, `CookieNotice`, plus JSON-LD for organisation and website, and the grain layer. Viewport: `width=device-width`, `initialScale=1`, `viewportFit=cover`, no `maximumScale`. Chrome components hide themselves by pathname.

| Template | Where | Structure |
|---|---|---|
| Marketing home | `src/app/(home)/page.tsx`, `HomeHero.tsx`, `HomeEventSections.tsx` | hero (copy / stage / extras grid, two columns from lg at 1.02fr / 0.98fr), category rail, event rails, organiser band, city tiles |
| Browse | `src/app/events/(browse)/` | filter bar plus sheet on phones, poster grid, loading skeleton |
| Event detail | `src/app/events/[slug]/page.tsx` | poster header, info cards, ticket selector, lineup, sticky booking bar above bottom nav on phones |
| Seating | `events/[slug]/seating/` | full-bleed canvas plus list view alternative |
| Checkout | `src/app/checkout/page.tsx` | stepper, form, summary (collapsed card on phones), hold timer; no bottom nav or footer |
| Auth | `src/app/(auth)/layout.tsx` | full-height centred card on dimmed photo and gradient |
| Account | `src/app/account/*` (52 files) | ticket list, door-pass sheets, orders |
| Organiser console | `src/app/organizer/layout.tsx` plus `ConsoleFrame` | 224px sidebar plus content, `max-w-[1400px]`, role gated; falls back to bare children for door tools |
| Admin console | `src/app/admin/page.tsx` plus `AdminNav` | 220px column, `?tab=` sections, attention inbox |
| Door tools | `organizer/events/[id]/checkin`, `boxoffice` | no chrome, forced dark island, full-screen verdicts |
| Profiles | venue and artist pages with `components/profile/*` | hero, StatStrip, sections, SectionNav, claim banners |
| Content pages | legal, help, accessibility, blog | `LegalDoc` renderer or `.prose-eb` article |
| Product tour | `src/app/inside-events-nearby/` | sticky SectionNav, PhoneFrame and BrowserFrame showcases |
| Embed | `src/app/embed/[slug]/page.tsx` | own inline styles, `data-theme="dark"`, `frame-ancestors *` |
| Error and loading | `error.tsx`, `not-found.tsx`, `global-error.tsx`, many `loading.tsx` | centred max-w-sm, pulse skeletons |
| Offline | `public/offline.html` | self-contained CSS, shows saved tickets as passes |

**Responsive rules.** Mobile-first with Tailwind defaults; `lg` is the structural switch (bottom nav hides, desktop nav shows, sidebar appears). Consoles collapse the sidebar into a horizontally scrolling strip on phones. Sticky bars account for the bottom nav height and `env(safe-area-inset-bottom)`.

## UX patterns

- **Accessibility target:** WCAG 2.1 AA. An axe-core sweep of 19 pages found 321 violations, all fixed (CHANGELOG). The accessibility statement page says there has been no full independent audit yet.
- **Contrast governance:** a codemod lifted secondary text alpha to 0.55 (was 0.2-0.35) and 0.65 (was 0.4-0.5) across 141 files (583 classes, 217 inline colours). `scripts/test-accent.ts` computes contrast from real tokens.
- **Touch:** 44px minimum (`min-h-11`), `touch-action: manipulation`, inputs forced to 16px or larger on coarse pointers to stop iOS zoom, pinch zoom allowed, safe-area insets everywhere.
- **Focus:** global `:focus-visible` ring (2px `#7c3aed`, 2px offset); dialogs move focus in, trap Tab, close on Escape and return focus to the trigger (EventFilterSheet is the full example; CityPicker and Header menu lack the trap).
- **Announcements:** `role="alert"` in 63 files, `role="status"` in 52; counts use `aria-live="polite"`; the hold timer has a visual timer hidden from AT and a per-minute `role=timer` summary plus announcements at 2:00 and 0:30.
- **State is never colour alone:** seats use ring, fill, hatch and glyph; door verdicts use glyph, word and colour; charts offer "View as table" (`AsTable` details).
- **Loading:** per-route `loading.tsx` skeletons shaped like the page; `role="status" aria-label="Loading"` on console skeletons.
- **Empty states:** `Empty` component (title, text, action) in consoles; "See details" for unknown price (never "Free").
- **Errors:** inline `role="alert"` boxes with friendly copy ("That code isn't right. Check the SMS and try again."); `friendlyError()` maps provider codes to human sentences; error boundaries offer "Try again" and "Go home". No toast system. 20 native `confirm()` and 3 `alert()` remain for destructive actions.
- **Optimistic UI:** `SaveButton` toggles instantly and reverts on failure; 401 goes to `/login?redirect=...` through `safeRedirect`.
- **Offline and flaky networks:** `OfflineBar`, versioned service-worker caches, tickets cached with a 6000 ms network timeout, offline page that renders saved tickets as door passes, door scans queued with retry and never double-counted.
- **Update flow:** the service worker only `skipWaiting` after the user approves the update banner, and the page reloads only if a controller already existed (no reload loop on first install).
- **Time:** countdowns use the server clock, corrected for skew; all dates render in IST; time-dependent text renders after mount to avoid hydration mismatches.
- **Consent:** non-blocking cookie notice with two clear choices, "Accept all" and "Essential only".
- **Filtering and lists:** URL-driven (`FilterChips`, `SearchForm` GET with `role=search`, `Pager`, `hrefWith`) so server components render and links are shareable; CSV export links.
- **Motion:** see Tokens; ambient loops pause offscreen, on hidden tab and under reduced motion; hero entrances are transform-only so text is never invisible.
- **Install:** PWA install prompt delayed 2 s, iOS Add-to-Home-Screen tip, 14-day dismissal, positioned to clear the bottom nav and sticky booking bar.
- **Spec practice:** UX specs (`docs/reserved-seating/ux-buyer.md`) include house conventions, seat-state table, tier palette, keyboard map and performance budgets before code.

## Content and copy

**Voice.** Plain, honest, concrete, second person, short sentences. Promises are phrased as "never X". India-specific nouns are used without explanation (UPI, QR, door, GST). Examples: "Events worth showing up for.", "Book in 30 seconds", "Show your QR at the door", "Live in 4 steps", "Make it a night", "Made in Bangalore, India", trust badges "UPI payments", "QR entry tickets", "Free to list", "Payouts to your UPI ID". CTAs use a trailing arrow ("See all →"). Em dashes are used in copy. Fee note on tickets: "+ 2.5% platform fee and 18% GST on the fee at checkout".

**Governance (copy as code).**
- `scripts/test-copy-claims.ts` scans every page, component, blog post and structured-data block and bans claims such as "lowest commission", named rival fees, "T+2", "fast" or "instant" payouts, "tickets on WhatsApp", and QR-in-email claims. It pins wording to code (`finance.ts`, `pricing.ts`).
- Marketing worked examples are computed: `HostLanding` derives examples from `priceWithFees(100_000)`, `PLATFORM_FEE_PERCENT_LABEL` and `GST_PERCENT_LABEL`, so copy cannot drift from checkout.
- `scripts/test-tour.ts` (41 checks) and the rule in `src/app/inside-events-nearby/features.ts`: show only what the app does today; roadmap goes in `COMING_NEXT`.
- The "never invent a count" rule: counts shown to users must come from data.
- `CLAUDE.md` marks platform fee, pricing tiers and refund defaults as "STOP and ask before changing"; every push needs a CHANGELOG entry.

**Formatting of money.** Stored in paise; `fmtPrice` prints "Free" for 0, "See details" for `PRICE_UNKNOWN` (-1), `₹799` for whole rupees and `₹1,029.50` only when paise are present; `fmtPriceOnwards` prints "₹799 onwards"; `fmtAmount` always prints two decimals; digit grouping via `toLocaleString("en-IN")`.

**Legal and help content.** Fourteen legal documents plus the `/legal` hub registered in `src/lib/legal-docs.ts`: terms, privacy, cookies, refund-policy, fees, resale-policy, community-guidelines, copyright, security, data-rights, grievance, accessibility, organizer-terms, contact. FAQ in `src/app/help/page.tsx` (204 lines). Blog: nine posts in `src/lib/blog-posts.ts`.

**SEO copy.** Title template `"%s | Events Nearby"`, default OG image `/api/og?title=...`, `llms.txt` route, JSON-LD for organisation, website, events, breadcrumbs and lists.

## Localisation

- **Language:** English only. `<html lang="en">`, `og:locale en_IN`. No i18n library; strings are inline in components. There is no message catalogue, no pluralisation helper and no right-to-left support.
- **Region formats:** `en-IN` everywhere: Indian digit grouping (lakh/crore) through `toLocaleString("en-IN")`, ₹ symbol, dates through `Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata" })` (example output "Sat, 12 Dec, 4:00 pm"). `src/instrumentation.ts` sets `TZ=Asia/Kolkata` on the server. Helpers in `src/lib/dates.ts` (`istDayKey`, `istDayOffset`, `publicName`, `istLocalInputValue`, `parseIstInput`) and `src/lib/format.ts`.
- **Hydration safety:** time-of-day text renders after mount in client code; the Footer year is the one place that still uses `new Date()` during render in a client component.
- **Indic scripts:** the UI loads only Latin subsets of Syne and DM Sans. Indic shaping exists only for generated images: `src/lib/shaped-text.ts` uses Pango with Noto Sans Devanagari, Bengali, Gurmukhi, Gujarati, Tamil, Telugu, Kannada, Malayalam and Naskh Arabic because Satori mis-shapes them (used by `src/lib/certificate-image.tsx`, `src/lib/certificates.ts`, `src/app/api/badges/[ticketId]/route.tsx` and the organiser poster route; the OG route does not use it).
- **Spelling:** British in prose ("organiser", "Colour theme") but code and URLs use "organizer" (`/organizer`, `src/app/organizer`), so user-visible and path spellings differ.
- **Phone input:** `+91` prefix hard-coded in the login card.
- **For Foundry:** the formatters module should take locale, currency and timezone as configuration, and a new app should add a message catalogue (for example next-intl) before strings multiply.

## Inconsistencies

1. **No shared primitives.** There is no Button, Input, Field, Select, Dialog, Tabs or Toast component. The CTA gradient is hand-typed in 75 places; there are 1378 inline style objects, 1072 hex and 2199 rgba literals in tsx. Light mode only works because a generator rewrites those literals.
2. **Duplicated kits.** `src/app/organizer/ui.tsx` and `src/app/admin/ui.tsx` are near-identical (the button class strings exist only in the organiser copy). `fmtPrice`, `fmtDate` and `fmtINR` are defined three or more times with different outputs: `HomeEventSections.tsx` has a local `fmtPrice` that prints "₹799 onwards" and ignores paise, `AdminRevenueChart` has its own `rupees`, and `src/lib/format.ts` is the canonical one. `CATEGORY_IMAGES` is duplicated with a different Theatre photo in `EventCard` and `HomeEventSections`. `CATEGORY_EMOJI` in `SearchBar` duplicates the line-icon set in `hero/icons.tsx`.
3. **Four icon systems.** Heroicons-style inline paths (`ICONS` in the two consoles, raw SVG in Header and BottomNav, 143 inline `<svg>`), Lucide through `lucide-react` (14 files), Lucide path copies in `hero/icons.tsx` (ISC licence note), and emoji (366 characters in 100 of 377 files) despite the stated "icons are SVG, no emoji" rule. Emoji appear in the checkout stepper, `HostLanding` feature, step and event-type icons, `StickyBookingBar` urgency flame, the PWA install prompt ticket glyph, the service-worker update banner sparkle, `offline.html`, `ResultOverlay`, the event page "Things to know" cards, and the group-discount banner.
4. **Dialogs hand-rolled 11+ times** (CityPicker, EventFilterSheet, TicketQRSheet, the Refund, Badge, Transfer, ShareGroup and Resale buttons, SeatPicker, CancelEventButton, PayoutRequestButton, PublishDialog, ShowQrModal, ResultOverlay) with varying focus handling. `NotificationBell` has no `aria-expanded`, menu role or Escape, a dead `isDark` prop (always true) and hover through inline JS handlers. The Header mobile menu has no focus trap. CityPicker has no Tab trap.
5. **Token gaps.** No semantic tokens (success, warning, danger, info, surface, border); no radius, spacing, shadow, motion or z-index scales; `brand-950` is referenced but undefined; hand-picked purples (`#a855f7`, `#c4b5fd`, `#a78bfa`) sit beside the brand ramp; manifest `theme_color #7c3aed` disagrees with the meta theme-color; 243 arbitrary font sizes (`text-[10px]` and `text-[11px]`); the body font is declared in three places.
6. **Motion philosophy drift.** The hero deliberately never hides text, yet `Reveal.tsx` (tour) and `HomeEventSections` `fadeUp` start at `opacity: 0` on the server render. `Footer` calls `new Date().getFullYear()` in a client component.
7. **Charts** hard-code `#a78bfa` and rgba values rather than theme tokens, have no legend, and show only three y labels. Categorical palettes are defined in four places.
8. **No i18n,** British and American spellings mixed, no Indic UI font subsets.
9. **Page-level.** Checkout stepper step is hard-coded to 1. `Header` and `BottomNav` each fetch `/api/me` on every navigation. Product-tour screenshots are stale (TODO.md T-44). Vendored skill `__pycache__/*.pyc` files and `shots-out/` (5 MB) are committed. The captured screenshots show a Next.js dev "N" badge.
10. **Confirmations** use 20 native `confirm()` and 3 `alert()` calls.

## Module inventory

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| `tokens-brand-accent-neutral` | design-tokens-theme | `src/app/globals.css`<br>`src/app/layout.tsx` | 5 | 4 | low | S |
| `a11y-baseline-css` | design-tokens-theme | `src/app/globals.css`<br>`src/app/layout.tsx` | 5 | 4 | low | S |
| `theme-switcher-ssr-cookie` | design-tokens-theme | `src/lib/theme.ts`<br>`src/components/ThemeSwitcher.tsx`<br>`src/app/layout.tsx` | 5 | 5 | low | S |
| `light-theme-generator-layer` | design-tokens-theme | `scripts/gen-theme-css.ts`<br>`scripts/lib/theme-css.ts`<br>`scripts/test-theme.ts`<br>`scripts/theme-allowlist.ts`<br>`src/app/theme.css`<br>`src/app/theme.generated.css` | 3 | 4 | medium | M |
| `surface-effects-utilities` | design-tokens-theme | `src/app/globals.css`<br>`src/app/theme.css` | 4 | 3 | low | S |
| `categorical-series-palettes` | design-tokens-theme | `src/components/seating/tierPalette.ts`<br>`src/app/events/[slug]/LineupSchedule.tsx`<br>`src/components/hero/CategoryRail.tsx`<br>`src/components/HomeEventSections.tsx` | 4 | 3 | low | S |
| `accent-badge-dot` | ui-component | `src/components/AccentBadge.tsx` | 4 | 4 | low | S |
| `brand-logo-themeable-svg` | ui-component | `src/lib/brand-logo.ts`<br>`src/components/BrandLogo.tsx` | 3 | 4 | high | S |
| `dialog-sheet-pattern` | ui-component | `src/app/events/EventFilterSheet.tsx`<br>`src/components/CityPicker.tsx`<br>`src/app/account/tickets/TicketQRSheet.tsx` | 5 | 3 | low | M |
| `menu-popover-dropdown` | ui-component | `src/components/ThemeSwitcher.tsx`<br>`src/components/NotificationBell.tsx`<br>`src/components/Header.tsx` | 5 | 3 | low | M |
| `button-system` | ui-component | `src/app/organizer/ui.tsx`<br>`src/components/HomeHero.tsx`<br>`src/app/globals.css` | 5 | 3 | low | S |
| `filter-chips-search-pager` | ui-component | `src/app/organizer/ui.tsx`<br>`src/app/admin/ui.tsx` | 5 | 4 | low | S |
| `console-ui-kit` | ui-component | `src/app/organizer/ui.tsx`<br>`src/app/admin/ui.tsx` | 5 | 4 | low | M |
| `skeleton-loading-patterns` | ui-component | `src/app/organizer/Skeleton.tsx`<br>`src/app/(home)/loading.tsx`<br>`src/app/events/(browse)/loading.tsx` | 4 | 3 | low | S |
| `smart-image` | ui-component | `src/components/SmartImage.tsx`<br>`src/lib/image-hosts.ts` | 4 | 4 | low | S |
| `optimistic-toggle-button` | ui-component | `src/components/SaveButton.tsx`<br>`src/components/profile/FollowButton.tsx` | 4 | 4 | low | S |
| `hold-countdown-timer` | ui-component | `src/components/seating/HoldCountdown.tsx` | 4 | 5 | medium | S |
| `status-verdict-overlay` | ui-component | `src/app/organizer/events/[id]/checkin/ResultOverlay.tsx`<br>`src/lib/door-result.ts` | 3 | 4 | medium | S |
| `combobox-search-bar` | ui-component | `src/components/SearchBar.tsx` | 4 | 3 | medium | M |
| `quantity-stepper` | ui-component | `src/app/events/[slug]/TicketSelector.tsx` | 3 | 4 | low | S |
| `notification-bell-dropdown` | ui-component | `src/components/NotificationBell.tsx` | 4 | 2 | medium | S |
| `location-scope-picker` | ui-component | `src/components/CityPicker.tsx` | 3 | 3 | medium | S |
| `cookie-consent-notice` | ui-component | `src/components/CookieNotice.tsx`<br>`src/lib/consent.ts`<br>`scripts/test-consent.ts` | 5 | 4 | low | S |
| `motion-primitives` | ui-component | `src/components/MotionProvider.tsx`<br>`src/components/hero/Motion.tsx`<br>`src/app/inside-events-nearby/Reveal.tsx` | 5 | 4 | low | S |
| `poster-event-card` | ui-component | `src/app/events/EventCard.tsx`<br>`src/components/HomeEventSections.tsx` | 3 | 4 | high | M |
| `profile-page-parts` | ui-component | `src/components/profile/parts.tsx`<br>`src/components/profile/Gallery.tsx`<br>`src/components/profile/SectionNav.tsx`<br>`src/components/profile/ShareButton.tsx` | 3 | 3 | medium | M |
| `site-header-nav` | app-shell-desktop-mobile | `src/components/Header.tsx` | 4 | 3 | medium | M |
| `bottom-nav-mobile` | app-shell-desktop-mobile | `src/components/BottomNav.tsx` | 4 | 4 | medium | S |
| `site-footer-legal-payments` | app-shell-desktop-mobile | `src/components/Footer.tsx`<br>`src/components/PaymentBadges.tsx`<br>`src/assets/payments` | 3 | 4 | medium | S |
| `console-shell-sidebar-nav` | app-shell-desktop-mobile | `src/app/organizer/ConsoleFrame.tsx`<br>`src/app/organizer/layout.tsx`<br>`src/lib/organizer-console.ts`<br>`src/app/admin/AdminNav.tsx`<br>`src/app/admin/page.tsx` | 5 | 4 | medium | M |
| `pwa-offline-kit` | app-shell-desktop-mobile | `src/components/OfflineBar.tsx`<br>`src/components/PWAInstallPrompt.tsx`<br>`src/components/ServiceWorkerRegistration.tsx`<br>`public/sw.js`<br>`public/offline.html`<br>`src/app/manifest.ts` | 5 | 4 | medium | M |
| `error-not-found-pages` | layout-page-template | `src/app/error.tsx`<br>`src/app/not-found.tsx`<br>`src/app/global-error.tsx`<br>`src/app/checkout/error.tsx` | 5 | 3 | low | S |
| `auth-login-card-template` | layout-page-template | `src/app/(auth)/layout.tsx`<br>`src/app/(auth)/login/page.tsx` | 4 | 4 | medium | M |
| `checkout-flow-ui` | layout-page-template | `src/app/checkout/page.tsx` | 3 | 3 | high | L |
| `embed-widget-shell` | layout-page-template | `src/app/embed/[slug]/page.tsx`<br>`next.config.ts` | 3 | 3 | high | S |
| `catalog-home-sections` | layout-page-template | `src/components/HomeEventSections.tsx`<br>`src/app/(home)/page.tsx` | 3 | 3 | high | M |
| `marketing-hero-home` | content-seo-marketing | `src/components/HomeHero.tsx`<br>`src/components/hero/HeroBackdrop.tsx`<br>`src/components/hero/HeroStage.tsx`<br>`src/components/hero/CategoryRail.tsx`<br>`src/components/hero/icons.tsx`<br>`src/components/hero/art.ts`<br>`src/components/hero/Motion.tsx` | 4 | 4 | high | L |
| `host-landing-page` | content-seo-marketing | `src/app/organizer/HostLanding.tsx` | 4 | 3 | high | M |
| `product-tour-page` | content-seo-marketing | `src/app/inside-events-nearby/page.tsx`<br>`src/app/inside-events-nearby/features.ts`<br>`src/app/inside-events-nearby/shots.ts`<br>`src/app/inside-events-nearby/Frames.tsx`<br>`src/app/inside-events-nearby/Showcase.tsx`<br>`src/app/inside-events-nearby/Reveal.tsx`<br>`src/app/inside-events-nearby/SectionNav.tsx`<br>`src/app/inside-events-nearby/ShotZoom.tsx`<br>`src/app/inside-events-nearby/tour.css`<br>`scripts/test-tour.ts` | 4 | 4 | medium | M |
| `legal-doc-renderer` | content-seo-marketing | `src/components/legal/LegalDoc.tsx`<br>`src/lib/legal-docs.ts`<br>`src/lib/legal.ts`<br>`src/app/help/page.tsx`<br>`src/app/accessibility/page.tsx` | 5 | 4 | low | M |
| `og-image-icon-routes-shaped-text` | content-seo-marketing | `src/app/api/og/route.tsx`<br>`src/app/api/icon/route.tsx`<br>`src/lib/shaped-text.ts`<br>`src/lib/certificate-image.tsx` | 4 | 4 | medium | M |
| `structured-data-seo` | content-seo-marketing | `src/lib/structured-data.tsx`<br>`src/app/robots.ts`<br>`src/app/sitemap.ts`<br>`src/app/llms.txt/route.ts`<br>`src/app/layout.tsx` | 4 | 4 | medium | M |
| `blog-prose-and-index` | content-seo-marketing | `src/app/blog/(list)/page.tsx`<br>`src/app/blog/[slug]/page.tsx`<br>`src/app/blog/[slug]/layout.tsx`<br>`src/lib/blog-posts.ts` | 3 | 3 | medium | S |
| `form-field-styles-inputs` | forms-validation | `src/app/globals.css`<br>`src/app/(auth)/login/page.tsx`<br>`src/app/organizer/ui.tsx` | 5 | 3 | low | S |
| `charts-svg-lite` | analytics-reporting | `src/app/organizer/charts.tsx` | 5 | 4 | low | S |
| `analytics-panels-kit` | analytics-reporting | `src/app/organizer/AnalyticsPanels.tsx`<br>`src/app/organizer/events/[id]/checkin/CheckinVelocityChart.tsx`<br>`src/app/admin/AdminRevenueChart.tsx`<br>`src/app/organizer/page.tsx` | 3 | 3 | medium | M |
| `seat-map-kit` | domain-vertical | `src/components/seating/SeatCanvas.tsx`<br>`src/components/seating/usePanZoom.ts`<br>`src/components/seating/useSeatAvailability.ts`<br>`src/components/seating/pick.ts`<br>`src/components/seating/model.ts`<br>`src/components/seating/SeatLegend.tsx`<br>`src/components/seating/SeatIcons.tsx`<br>`src/components/seating/tierPalette.ts`<br>`src/app/events/[slug]/seating/SeatPicker.tsx`<br>`src/app/globals.css` | 3 | 4 | high | L |
| `lineup-schedule-grid` | domain-vertical | `src/app/events/[slug]/LineupSchedule.tsx`<br>`src/app/events/[slug]/LineupPoster.tsx` | 3 | 4 | high | M |
| `door-pass-ticket-ui` | domain-vertical | `src/app/account/tickets/TicketQRSheet.tsx`<br>`src/app/account/tickets/TicketPoster.tsx`<br>`src/app/account/tickets/EventCountdown.tsx`<br>`src/app/account/tickets/WalletButtons.tsx` | 3 | 4 | high | M |
| `checkin-scanner-ui` | domain-vertical | `src/app/organizer/events/[id]/checkin/CheckinScanner.tsx`<br>`src/app/organizer/events/[id]/checkin/CameraScanner.tsx`<br>`src/app/organizer/events/[id]/checkin/AttendeeList.tsx`<br>`src/app/organizer/events/[id]/checkin/ShowQrModal.tsx`<br>`src/app/organizer/events/[id]/checkin/BarMode.tsx`<br>`src/app/organizer/events/[id]/checkin/useDoorFeedback.ts` | 2 | 4 | high | L |
| `formatters-en-in-ist` | other | `src/lib/format.ts`<br>`src/lib/dates.ts` | 4 | 4 | medium | S |
| `design-guard-tests` | testing-qa | `scripts/test-theme.ts`<br>`scripts/test-accent.ts`<br>`scripts/test-copy-claims.ts`<br>`scripts/test-tour.ts` | 4 | 5 | medium | M |
| `ui-ux-pro-max-skill` | dev-process-agents | `.claude/skills/ui-ux-pro-max/SKILL.md` | 4 | 3 | low | S |
| `ux-spec-template` | dev-process-agents | `docs/reserved-seating/ux-buyer.md`<br>`CLAUDE.md` | 4 | 4 | low | S |

## Module notes

**Highest-value, lowest-risk starting set for Foundry (reuse 5).** `tokens-brand-accent-neutral` (after adding semantic, radius, z-index and motion tokens), `theme-switcher-ssr-cookie` (drop in, rename cookie), `a11y-baseline-css`, `motion-primitives`, `console-ui-kit` (after merging the two copies), `filter-chips-search-pager`, `charts-svg-lite`, `legal-doc-renderer`, `cookie-consent-notice`, `console-shell-sidebar-nav`, `pwa-offline-kit`, `design-guard-tests`.

**Build-new-from-patterns (reuse 5 but no component exists).** `dialog-sheet-pattern`, `menu-popover-dropdown`, `button-system` and `form-field-styles-inputs` are patterns repeated across the repo with no single implementation. The right Foundry module is a consolidated primitive that takes `EventFilterSheet` (focus trap, scroll lock, restore focus), `ThemeSwitcher` menu (menu roles) and the BTN strings as its reference and removes native `confirm()`.

**Token-first, not generator-first.** For a new app skip `light-theme-generator-layer` and define theme tokens as CSS variables from day one (`--surface`, `--surface-raised`, `--text`, `--text-muted`, `--border`, `--accent-fill`, `--accent-text`) mapped in `@theme`, with a lint that rejects colour literals in tsx. Keep the generator only as a migration tool for existing dark-first apps; its test pattern (fail when generated output is stale) is reusable.

**Accent rule is a design-system feature.** The "secondary accent at about 10 percent, never a button or link, dark text on fills, deepened for text on light" rule with `.text-on-accent`, `AccentBadge` and a contrast test is a compact, portable policy. Port the numbers (white on `#f68712` is 2.5:1; accent-400 deepened to `#b65410` is 5.4:1).

**Categorical palettes.** Consolidate the seat tier, lineup stage and category sets into one contrast-verified categorical module with a test that checks each hue at least 3:1 on the surface.

**Charts.** `charts-svg-lite` is dependency-free and server-rendered, ideal for dashboards that must stay light; add a legend, a theme-token series colour API and more ticks.

**Domain-coupled but reusable ideas.** `seat-map-kit` generalises to any seat, table or slot grid; `hold-countdown-timer` generalises to OTP resend, offers and holds; `status-verdict-overlay` and the offline queue in `lib/door-queue.ts` generalise to any scan-and-confirm flow; `lineup-schedule-grid` generalises to timetables.

**Marketing set.** `marketing-hero-home`, `host-landing-page` and `product-tour-page` are high-coupling to copy and art but strong layouts; the data-driven tour (`features.ts` plus `shots.ts` plus a 4 MB asset budget plus a test) and the "compute examples from code" pattern are the reusable parts.

**Dev process.** `ux-spec-template` (spec before code, with state tables, keyboard maps and budgets) and `design-guard-tests` encode quality as tests. `ui-ux-pro-max-skill` is third-party and its licence file was not found, so verify before redistributing; it also ships committed `__pycache__` files.

**Priority fixes to bake in when extracting:** merge `organizer/ui.tsx` and `admin/ui.tsx`; one `format` module; one icon set (Lucide through a thin `<Icon>`); one `<Dialog>`; semantic tokens; remove emoji from UI; add a toast and a confirm dialog; share auth state between Header and BottomNav; set the manifest `theme_color`; define `brand-950`.

## Coverage

**Read in full or in substance:** `CLAUDE.md`, `TODO.md`, `docs/reserved-seating/ux-buyer.md`, `src/app/globals.css`, `src/app/theme.css`, the first 120 lines of `src/app/theme.generated.css`, `src/app/layout.tsx`, `src/lib/theme.ts`, `scripts/lib/theme-css.ts`, `src/components/*` (shell, nav, switcher, badges, sheets, banners, PWA, hero and legal and profile folders), `src/app/organizer/ui.tsx`, `admin/ui.tsx`, `charts.tsx`, `AnalyticsPanels.tsx`, `ConsoleFrame.tsx`, `organizer/layout.tsx`, `AdminNav.tsx`, `events/EventCard.tsx`, `EventFilterSheet.tsx`, `StickyBookingBar.tsx`, `TicketSelector.tsx` (stepper and fee note), `HoldCountdown.tsx`, `ResultOverlay.tsx`, login page, checkout page structure, error pages, `HostLanding.tsx`, `LegalDoc.tsx`, help page, tour files (page, features first 90 lines, shots, Frames), `public/sw.js`, `public/offline.html`, `src/app/manifest.ts`, `next.config.ts`, formatters, SEO routes (OG, icon, robots, sitemap, llms), `.claude/skills/ui-ux-pro-max/SKILL.md`. Seven repo screenshots were converted and viewed (home dark, home light, home phone, event page, organiser overview, checkout phone, admin).

**Skimmed or not read in full:** `CheckinScanner.tsx`, `CameraScanner.tsx`, `BarMode.tsx` internals; `SeatPicker.tsx` and `SeatCanvas.tsx` bodies beyond headers and exports; `LineupSchedule.tsx` body; `MapView.tsx`; account page bodies, `TicketPoster`, `WalletButtons`; Ask-AI widgets, `EventMenu`, `CalendarSubscribe`; venue and artist page bodies; most admin sections; `events/[slug]/page.tsx`; `TicketSelector.tsx` outside the stepper; `ImportQueue` and `DiscoveryConsole`; `features.ts` after line 90; `SearchBar.tsx` render body after line 140; `theme.generated.css` beyond the first 120 lines; `test-theme.ts` and `test-accent.ts` beyond headers (check counts come from file headers and CLAUDE.md).

**Not covered (out of lens):** `src/app/api/**` handlers other than `og` and `icon` (208 files), backend libraries in `src/lib` (seating engine, scrape, jobs, finance, Razorpay, scheduler), `prisma/`, backend test scripts, `docs/designs/*` (money, payout and resale design docs), `CHANGELOG.md` (searched only for UX lessons), `package-lock.json`, binaries under `public/` and `shots-out/` (84 files, 5.0 MB).

**Caveats:** the app was not rendered; screenshots in `shots/` are the repo's own captures (`shots-out/accent/`), not fresh renders, and show a Next.js dev badge. Counts such as "75 hand-typed gradients" and "366 emoji in 100 files" come from searches run during the survey. `package.json` and lockfile versions were checked; stated component line counts are from `wc -l`. A secret scan found no committed secrets: `.env.example` holds placeholders and `.mcp.json` references `$RAILWAY_API_TOKEN` only as an environment variable name, so `secrets_found` is empty.
