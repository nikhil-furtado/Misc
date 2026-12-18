# Design signals per repo

## clinicos
- language: JavaScript (JSX frontend, CommonJS backend); no TypeScript
- palette: warm slate neutrals, blue and indigo accents (exact tokens not surveyed; visual lens covers it)
- fonts: Inter, Outfit
- theming: Tailwind with shadcn-style HSL CSS variables; theme tokens in frontend/tailwind.config.js and src CSS
- ui libs: tailwindcss ^3.4.19, lucide-react ^1.17, framer-motion ^12.40, recharts ^3.8.1
- dark mode: Light theme; a dark theme was migrated to light in Sep 2026 (documented) with some dark hero sections remaining

## clinicos
- language: English-only UI (html lang=en, og:locale en_IN), rupee currency and en-IN formats; regional languages exist only as prescription instruction translation (hi, mr, ta, te, bn, gu, kn) via a static backend dictionary; no i18n library or Indic webfont.
- palette: #FFFFFF background/card (--background 0 0% 100%), #F8FAFC slate-50 app canvas, #E2E8F0 slate-200 borders (border-slate-200 used 1387 times), #64748B slate-500 secondary text, #0F172A slate-900 headings (--foreground 222.2 47.4% 11.2%), #2563EB blue-600 primary (--primary 221.2 83.2% 53.3%), #4F46E5 indigo-600 alternate primary on login, queue Call In and superadmin, #10B981 emerald-500 success, #F59E0B amber-500 warning, #F43F5E rose-500 danger, #8B5CF6 violet-500 telemedicine / in-consultation, #0B132B landing hero navy (LandingPage C.hero)
- fonts: Inter (body, 400-700), Outfit (display, 500-800), Tailwind font-mono for IDs and numbers (113 uses)
- theming: shadcn-style HSL CSS variables in :root mapped through tailwind.config.js, but unused: JSX relies on raw Tailwind palette classes (slate 7537, blue 1548, indigo 1403, emerald 1134 uses), so theming requires a mass rewrite.
- ui libs: tailwindcss 3.4.19, framer-motion 12, lucide-react 1.17, recharts 3.8, @tanstack/react-query 5, date-fns 4, react-router-dom 7
- dark mode: None. 0 dark: classes and no .dark variable block; the app was deliberately converted to light-only in Sept 2026, with dark islands (Encounter header, patient health pass, video call, ImageViewer).

## cohost
- language: English (en-IN): html lang en-IN, OG locale en_IN, INR with Indian lakh/crore grouping via formatInr, IST timezone, GST, +91 WhatsApp normalisation; no i18n framework or message catalogue (strings inline) and Latin-only font subset.
- palette: brand #E8441A (DEFAULT/500), 50 #FEF2EE, 100 #FDE4D8, 200 #FAC4B0, 300 #F79F82, 400 #F47554, 600 #C93A15, 700 #A32F11, 800 #7D240D, 900 #571908, gray-950 #030712 (sidebar and dark bands), gray-900 #111827, gray-800 #1f2937, gray-600 #4b5563, gray-500 #6b7280, gray-400 #9ca3af, gray-200 #e5e7eb, gray-100 #f3f4f6, gray-50 #f9fafb (page background), success emerald 50 #ecfdf5, 500 #10b981, 600 #059669, 700 #047857, warning amber 50 #fffbeb, 100 #fef3c7, 500 #f59e0b, 700 #b45309, danger red 50 #fef2f2, 500 #ef4444, 600 #dc2626, 700 #b91c1c, info blue 50 #eff6ff, 600 #2563eb, 700 #1d4ed8; sky 500 #0ea5e9, OTA source colours: airbnb #FF5A5F, direct #10b981, makemytrip #f97316, booking.com #003580, vrbo #1d4ed8, google #4285f4, other #9ca3af, manual #6b7280, WhatsApp green #25D366; default per-property accent #6ab5e0; accessible fallback accent #C93A15; BRAND_DARK #B8300F; email urgent #dc2626
- fonts: Inter (next/font/google, variable, latin subset only, display swap, applied as body className; weights used 400-900, font-semibold 563, font-bold 426, font-medium 334, font-black 273), Fallback stack: system-ui, -apple-system, Segoe UI, Roboto, sans-serif, font-mono in 17 files for codes and tokens
- theming: Tailwind theme.extend.colors.brand ramp only; everything else uses the default Tailwind palette (gray dominant) and #E8441A is hard-coded in about 48 TSX places, globals.css, email, embed script, manifest and tour. Per-property runtime accent (properties.color_hex) is applied with inline styles and…
- ui libs: tailwindcss 3.4.19, framer-motion 12.40.0, lucide-react 1.17.0, next/image and next/font, hand-rolled primitives (no Radix, shadcn, cva, clsx, headlessui, chart library, toast library or i18n library)
- dark mode: None. No dark: variants, no prefers-color-scheme, no next-themes. Only fixed dark surfaces: the gray-950 sidebar, dark marketing bands and bento cards, and the login photo panel.

## content-machine
- language: JavaScript (JSX) frontend; Python 3.11 backend
- palette: 
- fonts: Inter (woff2 in dashboard/public/fonts, ttf in tools/fonts), fonts-noto-core installed in the image for Devanagari
- theming: CSS custom properties in dashboard/src/styles/tokens.css (e.g. --bg-canvas, --accent) with base.css, components.css, layers.css, pages.css, postiz.css; dashboard/src/app/theme.js (104 lines) exists but was not read. Visual design belongs to the experience lens.
- ui libs: Radix UI primitives, cmdk, framer-motion, recharts 3, sonner, dnd-kit, lucide-react, dompurify, date-fns 4
- dark mode: not verified (theme.js not read)

## content-machine
- language: English only (html lang en), no i18n library or catalogue; hardcoded en, en-US and en-IN formatting with INR as the only currency; mixed British and American spelling in UI copy; no RTL.
- palette: bg-canvas #F5F5F7 light / #0F0F11 dark, bg-surface #FFFFFF light / #18181B dark, bg-sidebar #F0F0F3 light / #131316 dark, fg-primary #1D1D1F light / #F5F5F7 dark, fg-secondary #5A5A60 light / #A6A6AD dark, accent #0A66E3 light / #0A6CF0 dark, accent-fg #0A56C0 light / #4C9DFF dark, success #146C2E light / #34C759 dark, warning #8A5200 light / #FFB340 dark, danger #A8241D light / #FF5F57 dark, chart-1..6 light #0A66E3 #E0862B #1F9D6B #8E5AD1 #D64570 #2A9CB8, chart-1..6 dark #5A9DFF #F0A048 #3FC182 #B084F0 #F06A93 #4FC0DC
- fonts: Inter 400 and 700 (self-hosted woff2, font-display swap, cv11/ss01 features), System fallback stack: -apple-system, BlinkMacSystemFont, SF Pro Text, Segoe UI, Roboto, system-ui, JetBrains Mono named for --font-mono but not shipped (falls back to ui-monospace)
- theming: Hand-written CSS custom properties on :root; dark values under [data-theme=dark] and duplicated in a prefers-color-scheme media block scoped to :root:not([data-theme=light]); public/theme-init.js stamps localStorage cm_theme onto <html data-theme> before first paint; useTheme via useSyncExternalSto…
- ui libs: Radix UI primitives (dialog, dropdown-menu, popover, slider, switch, tabs, toggle-group, tooltip), cmdk, sonner, lucide-react, recharts, @dnd-kit/core and sortable, DOMPurify, date-fns
- dark mode: First-class and tri-state (System, Light, Dark) with true neutral near-black surfaces (#0F0F11 canvas), separate chart, shadow and semantic colours, and persisted choice; dark block omits --fg-on-dar…

## dd
- language: English only (html lang=en), Latin script, Indian-English event copy; single locale with strings hard-coded in HTML and JS, no i18n mechanism.
- palette: #A6362C rust: brand primary, announcement bar, partners band, primary action on dark page, #1E1E1E charcoal: ink, primary button, body text, #2C2C2C neutral-dark: secondary ink, input text, #3A3A3B: body secondary, footer links, captions, #9F9E9E subtle gray: muted text, footer headings, hairlines, placeholders, #F6B401 gold: accent, active pager dot, emphasis on dark, #E76181 pink: kicker for DD Talks and Special Exhibitions, #027980 teal: kicker for Magazine, handle hover, #E90F13 red: YouTube subscribe button (hover #c00d11, active #a00a0e), #FFFEFA warm white: footer tagline text, #FFFFFF page background (light page), #121212 dark canvas, #171717 header, #191919 card, #262626 chip, #2B2B2B border (dark page), #E0E0E0 dark-page body text, #9CA3AF secondary, #2e7d32 success (newsletter confirmation, JS inline)
- fonts: Uncut Sans Variable (display, weights 100-900, assets/fonts/UncutSans_Variable.woff2, 78KB), Roboto (body; latin subset assets/fonts/Roboto_Fallback.woff2, 37KB; also linked from Google Fonts 300/400/500/700/900), SFMono-Regular / Menlo / Monaco / Consolas (tailwind fontFamily.mono on the directory page: stall IDs, counters, hostnames), Helvetica / Arial (carousel counters n/N)
- theming: Light page: Tailwind arbitrary hex classes plus five unused-by-var() CSS custom properties in styles.css:22-27 and a fluid root font-size custom property. Dark page: Tailwind Play CDN with inline tailwind.config colours (ddRed, ddGold, ...) and arbitrary hex. Unwired shadcn HSL :root/.dark variable…
- ui libs: Tailwind CSS 3.x (compiled output + Play CDN), lucide (inline SVG: instagram, youtube, megaphone, play), Heroicons-style outline SVG paths (directory page), vanilla JS only (no React/Radix/shadcn components; shadcn tokens only)
- dark mode: No theme switch. exhibitors.html is a permanently dark page built from hard-coded hex (#121212 canvas) while index.html is permanently light. A shadcn-style .dark HSL variable set exists in styles.cs…

## ecom
- language: English (html lang=en); prices in USD and INR.
- palette: #4f46e5 primary (--primary), #4338ca primary hover, #6366f1 indigo focus/accent, #8b5cf6 violet gradient end, #10b981 success, #ef4444 error, #f59e0b amber warning, #0f172a ink and topbar, #f1f5f9 app background, #ffffff card, #e2e8f0 border, #64748b muted text, #94a3b8 dimmed text, #0a0a12 / #070711 dark landing and auth backgrounds
- fonts: Inter (Google Fonts, weights 400-900, loaded by link in every template), ui-monospace / SF Mono / Fira Code / Courier New (code and keys)
- theming: One :root block of CSS custom properties in static/style.css (--bg, --card, --border, --primary, --radius 12px, --shadow) used by app pages; landing, auth and several app pages redefine their own variables and large inline style blocks, so tokens are duplicated and there is no shared base template.
- ui libs: 
- dark mode: None: no prefers-color-scheme rules and no toggle; landing and auth pages use a fixed dark background while app pages are light.

## edubuddy
- language: TypeScript strict, React 19.2.8
- palette: light: canvas #f4f4f2, surface #ffffff, ink #101113, brand #1c5cab, dark: canvas #0e0f11, surface #17181b, ink #f4f5f6, brand #4d95ea, status: good #0ca30c, warning #fab219, serious #ec835a, critical #d03b3b, categorical series 1-8 in fixed slot order: #2a78d6, #eb6834, #1baf7a, #eda100, #e87ba4, #008300, #4a3aa7, #e34948, 7-step sequential blue ramp seq-100 #cde2fb to seq-700 #0d366b
- fonts: system sans stack with Noto Sans Indic fallbacks (Devanagari, Bengali, Tamil, Telugu, Kannada, Malayalam, Gujarati, Gurmukhi, Oriya), mono: ui-monospace, SF Mono, Cascadia Mono, Roboto Mono, Menlo
- theming: CSS custom properties on :root and [data-theme], aliased into Tailwind v4 @theme as --color-*; --radius-card 0.75rem, --radius-control 0.5rem; components use token utilities only.
- ui libs: tailwindcss 4.3.3, lucide-react 1.31.0, clsx 2.1.1, tailwind-merge 3.6.0, hand-built SVG charts (no chart library)
- dark mode: Selected tokens redefined under [data-theme='dark']; a pre-paint script sets data-theme from localStorage key sahayak-theme or prefers-color-scheme.

## edubuddy
- language: English only today (html lang='en', inline string literals, no i18n library or message catalogue). Intl en-IN and Asia/Kolkata drive numbers and dates (lakh/crore, IST). Font stack names Noto Indic families but loads none; data model has preferred_language columns; PRD targets 12+ Indian languages plus Hinglish and Urdu (RTL) with voice, none of it built.
- palette: light canvas #f4f4f2, surface #ffffff, sunken #eeeeeb, inset #f8f8f6, ink #101113, ink-2 #4a4d52, ink-3 #7c8085 (fails AA), line #e3e3de, line-strong #cdcdc6, dark canvas #0e0f11, surface #17181b, raised #1e2024, sunken #121316, inset #1b1d21, ink #f4f5f6, ink-2 #b4b8bf, ink-3 #82868e, line #2a2d32, line-strong #3b3f46, brand light #1c5cab (hover #184f95, soft #e8f0fc, ink #ffffff), dark #4d95ea (hover #6da7ec, soft #16233a, ink #0b1220); focus #2a78d6 light, #6da7ec dark, status light good #0ca30c/#e6f6e6/#056105, warning #fab219/#fdf3dd/#7a5300, serious #ec835a/#fdeee7/#8a3b16, critical #d03b3b/#fbeaea/#8f1f1f (solid/soft/ink); dark soft/ink #10240f/#6ede6e, #2b2107/#f6c757, #2c1a11/#f3a684, #2c1315/#f08a8a, series light #2a78d6 #eb6834 #1baf7a #eda100 #e87ba4 #008300 #4a3aa7 #e34948; dark #3987e5 #d95926 #199e70 #c98500 #d55181 #008300 #9085e9 #e66767, sequential light #cde2fb #9ec5f4 #6da7ec #3987e5 #256abf #184f95 #0d366b (reversed in dark); diverging neg/mid/pos #d03b3b/#f0efec/#2a78d6 light, #e66767/#383835/#3987e5 dark; grid/axis #e9e9e4/#cdcdc6 light, #24262b/#363940 dark
- fonts: Sans (system, no web font): ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Noto Sans, then Noto Sans Devanagari, Bengali, Tamil, Telugu, Kannada, Malayalam, Gujarati, Gurmukhi, Oriya, sans-serif, Mono (system): ui-monospace, SF Mono, Cascadia Mono, Roboto Mono, Menlo, monospace, Scale in px (arbitrary utilities, untokenised): 10, 11, 12, 13, 14, 15, 22 (h1), 26 (stat), 48 (hero); weights 400/500/600 (700 on two glyphs); tabular-nums only on th/td/.tabular
- theming: Two-layer CSS variables: raw values on :root and :root[data-theme='dark'] in src/app/globals.css, aliased through Tailwind v4 @theme inline so utilities (bg-surface, text-ink-2, border-line, bg-brand-soft) follow the live variables; @custom-variant dark keyed to [data-theme] exists but no component…
- ui libs: tailwindcss ^4.3.3 + @tailwindcss/postcss (CSS-first @theme inline, no tailwind.config), lucide-react ^1.31.0 (imported as a namespace and resolved by name), clsx ^2.1.1 + tailwind-merge ^3.6.0 (cn helper), Hand-built SVG charts and primitives (no Radix, cva, shadcn, framer-motion, next-themes, Recharts or form library)
- dark mode: Selected, not inverted. data-theme on <html> set by a synchronous head script (localStorage 'sahayak-theme', else prefers-color-scheme, else light) so there is no flash; ThemeToggle persists the choi…

## evntx
- language: TypeScript, English (en-IN) with INR currency formatting
- palette: indigo #4f46e5 is the default tenant brand colour in packages/db/src/tenant-settings.ts (design lens to confirm the app palette)
- fonts: Geist Sans and Geist Mono (per docs/modules/ui.md), Inter embedded as base64 in PDFs, IBM Plex Mono and Archivo appear as @fontsource dependencies
- theming: Tailwind v4 CSS-first tokens with next-themes class strategy; per-tenant branding settings (platform lens only noted, not audited)
- ui libs: shadcn/ui on radix-ui ^1.6.7, Tailwind v4 (CSS-first @theme), lucide-react, cmdk, sonner, recharts, TanStack Table and Virtual, react-hook-form, @dnd-kit
- dark mode: light and dark via next-themes (not audited by the platform lens)

## evntx
- language: English (en-IN) only; INR with lakh/crore grouping, true minus, IST, Indian FY; Hindi labels planned (P2) but no i18n mechanism
- palette: #ff4f00 signal orange (dark #ff5a1f), #f7f7f4 canvas paper (dark #111110), #0e0e0d ink-1 and datum rule (dark #edede8), #45443f ink-2 (dark #b9b8af), #64635c ink-3 (dark #8f8e86), #e4e3dd line-1 (dark #252523), #d3d2cb line-2 (dark #33332f), #1f7a3a positive (dark #4cc274), #8a5a00 caution (dark #f2b53a), #c4182f critical (dark #ff6b78), #2b54c8 info (dark #7c9dff), viz-1..8 #2f5bd9 #b27d00 #d54c8c #7d8a00 #9b3d8a #2f8a2f #6a4bd0 #12a086, viz-seq #93abee #5f82e3 #2f5bd9 #1c3a94
- fonts: Archivo variable (wght 100-900, wdth 62-125; five voices), IBM Plex Mono 400/500 (identifiers only), Inter embedded base64 (PDF documents only)
- theming: next-themes class strategy with system default and no transition flash; tokens declared on :root,.theme-light and .dark with a custom dark variant that lets any subtree force a theme; shadcn variable contract aliased to Datum tokens and mapped through Tailwind v4 @theme inline; per-user density via…
- ui libs: shadcn/ui new-york (adapted), radix-ui (unified package), class-variance-authority, tailwind-merge 3 (extended), lucide-react, cmdk, sonner, vaul, recharts 3, @tanstack/react-table, @tanstack/react-virtual, react-hook-form, zod 4, react-day-picker 9, input-otp, @dnd-kit/core, next-themes, tw-animate-css
- dark mode: Fully designed stepped dark palette (not an inversion) for every token including washes, viz and sequential ramp; documents and emails stay on paper (email is light-only)

## expenseflow
- language: English only (Latin script), locale en-IN, INR fixed with the rupee sign prefixed and 2 decimals, Indian (lakh) grouping on the web and western grouping in Python; ISO YYYY-MM-DD dates; no i18n mechanism. Personality: sober dark-first premium fintech admin with hairline borders, one crimson accent, uppercase micro-labels with wide tracking, large bold numerals, compact density (most text 11.5-14p…
- palette: #0a0a0a bg dark, #f4f4f5 bg light, #111111 surface dark, #ffffff surface light, #1a1a1a surface2 dark, #f1f1f2 surface2 light, #222222 surface3 dark, #e8e8ea surface3 light, #2a2a2a border dark, #e0e0e2 border light, #333333 border2 dark, #ccccce border2 light, #c0392b primary / brand red (both themes), #e74c3c primary hover, danger text, rejected (both themes), rgba(192,57,43,0.12) primary-dim dark / 0.08 light, rgba(192,57,43,0.25) primary-glow dark / 0.18 light, #f0f0f0 text dark, #111111 text light, #888888 text-muted dark, #777777 text-muted light, #aaaaaa text-dim dark, #444444 text-dim light, #6fcf97 success (paid badge, hard-coded), #fbbf24 warning (pending badge, hard-coded), #9ca3af neutral (approved badge, hard-coded), #3b82f6 info (Mark Paid hover only), #22c55e live dot, #555555 chart series 2 / KPI accent, #c0392b chart series 1, #2ecc71 Mini App success, #e74c3c Mini App accent and error
- fonts: Inter (Google Fonts; dashboard weights 300-800 loaded, 500/600/700/800 used; Mini App 400-700), fallback generic sans-serif, Courier New / monospace for short reference IDs
- theming: CSS custom properties on :root with an html[data-theme] attribute override; no Tailwind, next-themes or CSS-in-JS; separate, divergent variable sets for the dashboard and the Mini App; sidebar collapse state in localStorage['sb']; breakpoints 1100, 768, 600 and 480px; motion 0.15s/0.2s/0.22s with c…
- ui libs: Lucide icons (unpkg UMD, lucide@latest), Telegram WebApp SDK, No component library, no Tailwind, no framework
- dark mode: Dark is the default. Light theme via html[data-theme='light'] overrides, toggled manually and persisted in localStorage['theme']; no prefers-color-scheme, no color-scheme property; status badges, pai…

## getfit
- language: TypeScript (strict)
- palette: #2463eb, #2f6bea, #0f172a, #f7f8fa, #e4e7ec, #0b1220, #111a2e
- fonts: Inter, Anek Devanagari
- theming: Tailwind v4 @theme inline tokens over CSS variables; light console with class-selected dark theme; cn() = clsx + tailwind-merge; WCAG 2.2 AA enforced by e2e/design-system.spec.ts and e2e/accessibility.spec.ts
- ui libs: @phosphor-icons/react, motion, clsx, tailwind-merge
- dark mode: Selected dark theme (slate #0b1220 page, #111a2e surface) alongside the light console; both themes are axe-checked in e2e/accessibility.spec.ts

## getfit
- language: English only UI, hard-coded strings, no i18n framework; Indian formats (INR paise, en-IN grouping, IST); Hindi and Marathi content set in Anek Devanagari with lang attributes; ten language codes in languages.ts.
- palette: paper #f7f8fa / dark #0b1220, surface #ffffff / dark #111a2e, line #e4e7ec / dark #1f2a44, ink #0f172a / dark #e6ebf5, accent #2463eb / dark #2f6bea, ok #067647, warn #b54708, risk #b42318, info #5925dc, chart #2463eb #eb6834 #1baf7a #eda100 #e87ba4
- fonts: Inter variable 100-900 (UI), Anek Devanagari 100-800 (Hindi/Marathi), Anek Latin 100-800 stretch 75-125 (landing display only), Spline Sans Mono 300-700 (identifiers)
- theming: CSS variables in :root, .dark and [data-board] mapped through Tailwind v4 @theme inline; .dark class on html set by an inline boot script from localStorage akhara-theme or prefers-color-scheme; meta theme-color kept in sync; single accent, no per-tenant theming.
- ui libs: hand-rolled src/ui primitives, @phosphor-icons/react, motion (motion/react), clsx, tailwind-merge, hand-drawn SVG charts
- dark mode: Yes: class strategy, hand-picked slate palette (not an inversion), axe-tested in both themes.

## gmblr
- language: Restrained 'approved sports utility': warm off-white canvas, white cards, near-black ink, one cobalt primary, amber only for uncertainty; plain sentence headlines, English plus partial unreviewed Kannada, en-IN formats, no photos, gradients, shadows or casino effects.
- palette: #f5f4ef canvas, #ffffff paper, #202820 ink, #5c655f muted, #1649d8 primary (hover #103bad, pressed #0e3399), #eaf0ff / #e9eefc info surface, #fff2da warning surface with #80521a text (alt #6b4310), #e6cf9f warning border, #e9eddf sage context surface, #fafbf7 rail and top bar, #e2e5df hairline line, #767f78 control border (desk, 4.14:1), #297648 connected dot, #8b3a1c blocking reason text, #5e7260 #85549a #af632b #507e88 #9b5b70 identity tile colours
- fonts: Manrope (self-hosted @fontsource 5.3.0, latin 400/500/600/700/800), Noto Sans Kannada (400 static, 700 lazy when Kannada chosen), system-ui for boot paint and static pages
- theming: Plain CSS custom properties: 8 variables on :root and .research-shell; html.large-type scales root font to 125%; html simple-mode/expert-mode classes; preferences in localStorage (gmblr-language, gmblr-large, gmblr-follow, gmblr-onboarded); no theme provider, no Tailwind, 81 hex literals bypass the…
- ui libs: lucide-react ^1.45.0, React 19.3, native dialog, details/summary, progress, Web Speech API, Intl (en-IN)
- dark mode: None by design: light-only for outdoor glare (color-scheme: light in meta and CSS); no prefers-color-scheme, forced-colors or prefers-contrast support.

## harness
- language: TypeScript strict with plain CSS (src/styles/tokens.css)
- palette: #070b16 (--bg dark default), #ff8a3d (--action), Blueprint Paper light theme via [data-theme=light]
- fonts: Inter Variable (--font-ui), Space Grotesk Variable (--font-display), JetBrains Mono Variable (--font-mono), Silkscreen (--font-pixel)
- theming: CSS custom properties in src/styles/tokens.css, chamfered-panel system (--chamfer 8px); design lens owned by another agent
- ui libs: react 19.3.0, pixi.js 8.21.0, lucide-react, @xterm/xterm 6, marked, dompurify
- dark mode: Dark by default; light 'Blueprint Paper' theme through the data-theme attribute; motion modes Full, Reduced and Static

## harness
- language: English only; Indian-first formatting (INR with Indian grouping, 24-hour clock); no i18n layer, latin-only fonts
- palette: #070b16 bg, #0d1426 panel, #121b32 raised, #1c2745 line, #e8edf8 text, #ff8a3d action (sodium orange), #7dd3fc focus, #4ade80 running, #fb7185 needs-you, #f5c542 estimated/waiting, #efe9dd light bg (Blueprint Paper), #e2621b light action
- fonts: Inter Variable (UI), Space Grotesk Variable (display), JetBrains Mono Variable (mono), Silkscreen (pixel eyebrows, wordmark)
- theming: html data-theme dark/light plus data-motion full/reduced/static; CSS custom properties; src/lib/theme.ts persists to localStorage (harness.theme, harness.motion), syncs meta theme-color, initTheme before first paint, follows workspace settings
- ui libs: lucide-react 0.468, in-repo ui- primitives (src/components/ui), pixi.js 8.21, @xterm/xterm 6, marked 18 + dompurify 3.4
- dark mode: Dark 'Night Grid' is the default :root; light 'Blueprint Paper' via :root[data-theme="light"]; both fully tokenised and contrast-tested

## isw
- language: English (India-first: INR, GST, E.164 phones, Asia/Kolkata default timezone)
- palette: #101820 navy, #1C2733 navy-2, #F47B20 orange, #176B3A green, #0D5130 forest, #F5B544 gold, #F8F7F2 paper, #46505C ink-2, #E2DED2 line, #B23A2E red
- fonts: IBM Plex Sans
- theming: Tailwind preset (packages/ui/tailwind-preset.ts) plus packages/ui/src/styles.css CSS variables; radius 8px cards and 6px controls
- ui libs: Radix UI primitives, shadcn-style @isw/ui, class-variance-authority, tailwind-merge, tailwindcss-animate, lucide-react, cmdk, sonner, recharts, framer-motion (club only), @tanstack/react-table
- dark mode: not observed in the tokens or configs read (design lens will confirm)

## isw
- language: English only (locale en_IN, html lang en); IST display default, Indian numbering (K/L/Cr), INR primary with Razorpay (Stripe for others), AED hidden; copy hardcoded in web and club components, centralised in apps/site/src/content/site.ts; no i18n library or catalogs.
- palette: navy #101820, navy-2 #1C2733, orange #F47B20 (50 #FFF4EA, 100 #FFE4CB, 200 #FFC894, 300 #FFA85C, 400 #FB8F38, 600 #DB6210, 700 #B44C0C, 800 #8C3B0C, 900 #6E300E), green #176B3A (50 #EAF6EE, 100 #CDEBD8), forest #0D5130, gold #F5B544 (50 #FEF7E9), paper #F8F7F2, ink #191510, ink-2 #46505C, ink-3 #7C8794, line #E2DED2, red #B23A2E (50 #FBEBE9)
- fonts: IBM Plex Sans 400/500/600/700 via next/font/google, var --font-plex-sans (all apps), Bricolage Grotesque variable, var --font-display (club and site display type), tabular numerals on html (web, club), lining numerals (site)
- theming: Build-time Tailwind preset (packages/ui/tailwind-preset.ts, hex literals) consumed by every app; the only runtime theming is five CSS variables (--accent, --on-accent, --accent-text, --accent-on-dark, --accent-soft) computed from one hex by apps/site/src/lib/accent.ts and applied inline per edition…
- ui libs: Tailwind CSS 3.4 + tailwindcss-animate, Radix UI, class-variance-authority, lucide-react, cmdk, sonner, @tanstack/react-table, react-hook-form + zod, recharts, framer-motion (club)
- dark mode: None. The preset sets darkMode ['class'] but there are zero dark: utilities, no next-themes and no prefers-color-scheme; dark areas (sidebar, heroes) are fixed navy sections.

## mrko
- language: TypeScript
- palette: #0094F0, #6749F6, #CE00FC, #0080D4, #9A25FC, #6366f1, #f0f2f8, #0a0a14
- fonts: Montserrat
- theming: CSS variables (--glass-bg, --surface-bg, --text-primary, --text-secondary) plus Tailwind brand-50..900 scale; brand colour override stored under agencyos-brand-color
- ui libs: tailwindcss 3.4.19, lucide-react 0.577.0, framer-motion 12.35.0, clsx 2.1.1
- dark mode: Tailwind darkMode class toggled by useTheme (localStorage agencyos-theme) with CSS variable surfaces and glass tokens

## mrko
- language: Dark-first glassmorphism: blurred translucent cards over a fixed radial mesh gradient, a cyan to violet to magenta brand gradient on primary actions, active nav and logo, 12-16 px radii, very dense small type (10-12 px), English (en-IN), INR and GST.
- palette: brand-400 #0094F0 (cyan, primary), brand-600 #6749F6 (violet), brand-800 #CE00FC (magenta), gradient-brand 135deg #0094F0 0%, #6749F6 50%, #CE00FC 100%, surface light #f0f2f8 (CSS var) / #f8f9fc (tailwind token); surface dark #0a0a14, text-primary #1a1a2e light / #f1f5f9 dark; text-secondary #64748b light / #94a3b8 dark, status (types/index.ts): success #34c759, warning #ff9f0a, danger #ff3b30, info #0099FF, accent #6633FF, neutral #aeaeb2, status (tailwind hues in pages): #22c55e, #f59e0b, #ef4444, #3b82f6, #8b5cf6, #10b981, off-brand indigo #6366f1 / #4f46e5 / #7c3aed (PWA themeColor, FAB, documents, emails) and #6c47ff (planner)
- fonts: Montserrat 300-800 incl. italic (declared; @import placed after Tailwind rules so likely not applied), SF Pro Display, -apple-system, BlinkMacSystemFont, sans-serif (effective fallback), Tailwind font-mono (28 uses)
- theming: Tailwind darkMode 'class' plus CSS variables on :root and .dark; hand-rolled useTheme hook (localStorage agencyos-theme: light/dark/system) toggling .dark on <html>; light mode additionally implemented by :root:not(.dark) !important remaps of white-alpha utilities.
- ui libs: Tailwind CSS 3.4.19, framer-motion 12.35, lucide-react 0.577, clsx, Zustand 5, html2canvas 1.4.1 + jspdf 4.2.1
- dark mode: Class-based, default 'dark' inside the hook; only applied in dashboard and client-portal headers; no pre-hydration script (flash); login, public and viewer pages never get .dark.

## nitksaa
- language: TypeScript (strict), UI copy in plain calm English; internal surfaces 13-14px, public surfaces 18px with 44px targets (.public-surface)
- palette: not examined (design lens belongs to another agent); docs mention --color-warning retuned to about oklch(0.47 0.12 70) for contrast and error red #b92f2e on #f9fafb in public surfaces
- fonts: 
- theming: Tailwind v4 CSS-first design tokens in globals.css (bg-surface, text-ink-muted, border-line, text-danger, .public-surface, .tnum); rule: no raw hex or palette colours in components
- ui libs: Radix UI primitives, class-variance-authority, clsx, tailwind-merge, lucide-react, sonner, recharts
- dark mode: not observed

## nitksaa
- language: English only (html lang="en" hardcoded, no i18n library, copy inline in JSX). Formats: en-IN number grouping, en-GB and en-IN dates, Asia/Kolkata time zone on public pages. Kannada and Hindi deliberately deferred (docs/DECISIONS.md).
- palette: canvas #F9FAFB oklch(0.985 0.002 250), surface #FFFFFF oklch(1 0 0), surface-muted #F4F6F8 oklch(0.972 0.003 250), surface-sunken #EEF0F3 oklch(0.955 0.004 250), line #DFE2E5 oklch(0.912 0.005 250), line-strong #C8CDD1 oklch(0.845 0.008 250), ink #151A20 oklch(0.215 0.014 255), ink-muted #585D63 oklch(0.475 0.012 255), ink-subtle #6A6F75 oklch(0.54 0.011 255), ink-inverse #FCFCFC oklch(0.99 0 0), brand #29528D oklch(0.44 0.108 258), brand-hover #18427E oklch(0.385 0.112 258), brand-soft #E8F1FD oklch(0.955 0.019 258), brand-border #C8D8F0 oklch(0.878 0.038 258), brand-ink #10366C oklch(0.34 0.104 258), accent #CE6336 oklch(0.62 0.148 42) (unused), accent-soft #FFEEE1 oklch(0.962 0.028 55) (unused), success #1B7C4A oklch(0.52 0.118 155), success-soft #E0F9E7, success-border #B2DEC0, warning #8F5805 oklch(0.51 0.11 68), warning-soft #FFF0D2, warning-border #F1D09E, danger #B92F2E oklch(0.522 0.176 26), danger-soft #FFECE9, danger-border #F9CCC6, info #1473A7 oklch(0.53 0.115 240), info-soft #E1F4FF, info-border #B4D9F5
- fonts: Inter via next/font/google (latin subset, display swap, variable --font-inter), --font-sans fallback stack: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif, --font-mono: ui-monospace, 'SF Mono', SFMono-Regular, Menlo, Consolas, monospace
- theming: Tailwind v4 CSS-first: all tokens are CSS variables in one @theme block in src/app/globals.css (--color-*, --font-*, --radius-*, --shadow-*, --animate-*) that generate utilities such as bg-surface, text-ink-muted, border-line, text-danger. No theme switching and no dark mode. Density is switched by…
- ui libs: Tailwind CSS v4 (@tailwindcss/postcss), Radix UI primitives (checkbox, dialog, dropdown-menu, label, popover, progress, select, separator, slot, switch, tabs, tooltip), class-variance-authority ^0.7.1, clsx, tailwind-merge ^2.6, lucide-react ^0.469 (106 distinct icons used), sonner ^1.7.1 (Toaster mounted, toast() never called), recharts ^2.15 (declared, zero imports)
- dark mode: None. Light only: no next-themes, no dark: classes, no color-scheme declaration (the email layout declares color-scheme light). A dark token set would have to be added.

## picasso
- language: English only (html lang=en, no i18n library). Formats hard-coded to en-IN with INR default and lakh grouping; Hindi/Devanagari exists only in generated assets, not UI chrome.
- palette: canvas light #FBFAF7 (oklch 0.985 0.004 85) / dark #110E0C (oklch 0.168 0.007 62), surface light #FFFFFF / dark #1A1613, ink light #1D1713 (oklch 0.21 0.012 60) / dark #F6F3EF, ink-2 light #57514D / dark #BAB5AF; ink-3 light #736E6A / dark #857F79, line light #DEDCD8 / dark #332E2A; line-strong light #C0BDB8 / dark #4D4641, flare (saffron accent) light #C05200 (oklch 0.57 0.168 52) / dark #FC9C39 (oklch 0.775 0.157 62), signal (teal, data and links only) light #008193 / dark #56CEDB, pass light #1F8A4B / dark #58D78E, warn light #C28500 / dark #F0BB43, fail light #CC323E / dark #FB6D73, info light #3772BB / dark #7BAFFC, each tone has -wash (10-15% alpha) and -line (24-34% alpha) variants, radius scale 0.25/0.375/0.5/0.75/1/1.25/1.75rem (shifts Tailwind defaults: rounded-lg = 12px)
- fonts: Schibsted Grotesk (UI body, --font-sans, next/font/google, latin + latin-ext), Bricolage Grotesque (display voice, --font-display, opsz + wdth axes, used once per page), JetBrains Mono (tabular numbers via .num, --font-mono)
- theming: Semantic CSS variables in OKLCH in src/app/globals.css (:root/.theme-light for light, [data-theme='dark'] override), mapped to Tailwind v4 utilities via @theme inline. next-themes sets the data-theme attribute. Components use only semantic tokens, so a rebrand means changing flare/signal hue and ch…
- ui libs: radix-ui primitives (accordion, alert-dialog, avatar, checkbox, collapsible, dialog, dropdown-menu, hover-card, label, popover, progress, radio-group, scroll-area, select, separator, slider, slot, switch, tabs, toggle-group, tooltip), class-variance-authority, tailwind-merge + clsx (cn), cmdk (command palette, combobox), sonner (toasts), lucide-react, framer-motion, next-themes, zustand
- dark mode: Dark is the default theme (defaultTheme dark, enableSystem on). Light and dark are both full token sets; a .theme-light class forces paper inside a dark app (landing page, login aside, chapters). Tai…

## planet-group
- language: en-IN (TypeScript for dashboard, Astro/JS for site; India-specific copy and INR pricing)
- palette: #faf7f0 cream, #101114 ink, #0a84d0 blue, #ffa90f yellow, #0bc5a5 green, #f50a0a red
- fonts: Bricolage Grotesque, Figtree
- theming: CSS custom properties in apps/site/src/styles/brisk.css (hard offset shadows, 2px ink borders); one theme shared by all tenants, per-tenant differences come only from city.json brand fields; ported from the Planet Mysuru v10.3.1 'Mysuru Pulse' UI
- ui libs: 
- dark mode: none (no prefers-color-scheme rules; single light 'Brisk Neo-Editorial' theme)

## planet-group
- language: English only. lang=en-IN, og:locale en_IN, timezone Asia/Kolkata hard-coded, currency INR written as code ('INR 4,500'), en-IN number and date formatting; no i18n mechanism, no hreflang, no regional-script fonts (Kannada/Malayalam appear only in photo credits)
- palette: ink #101114 (text, borders, shadows), ink-muted #565a66, cream #faf7f0 (canvas), cream-2 #f6f4ee (dashboard #f2eee4), surface #ffffff, line-soft #e2e4e9, blue #0a84d0 / ink #0868a8 / tint #dcf0fc (primary, info, hubs pin), red #f50a0a / ink #c40a0a / tint #fde1e1 (danger, live dot, events pin), yellow #ffa90f / tint #fff0d0 (accent, stickers, preview banner; text #92400e literal), green #0bc5a5 / ink #087a66 / tint #d3f6ee (success, progress, tech pin), shadows 2px/4px/6px 2px 0 offset hard ink, radius 16/10/9999
- fonts: Bricolage Grotesque (display, 600/700/800, opsz 12..96, Google Fonts, display=swap), Figtree (body, 400-800, Google Fonts), ui-monospace stack (kbd, admin log), Arial Black as display fallback; OG SVGs use Arial Black
- theming: Global CSS custom properties in :root of apps/site/src/styles/brisk.css (lines 5-26), a separate drifted copy in apps/dashboard/src/app/globals.css (lines 3-19). Per-tenant variation is build-time data only: CITY env selects cities/<id>/city.json supplying brand.name, logoEyebrow, logoText, logoUrl…
- ui libs: none (hand-written CSS classes; no Tailwind, shadcn, Radix, cva, framer-motion, recharts), Leaflet 1.9.4 via unpkg CDN (no SRI), marked ^14 and gray-matter ^4 for markdown, Astro 5 components and Next.js 15 / React 19 client components
- dark mode: none: no prefers-color-scheme, no data-theme, no toggle; #fff hard-coded about 81 times and white/ink literals in inline styles, so a token migration is required first

## rolo
- language: English only, Latin script, LTR; no localisation framework (no flutter_localizations/ARB, intl declared but never imported); every string is an inline literal; US-style phone placeholder; dates rendered as ISO or d/m/yyyy
- palette: background #0B0F19 app ground (dark), surface #141B2D cards, panels, inputs, sheets, surfaceVariant #1C2538 elevated cards, dialogs, snackbar, surfaceElevated #212B42 highest surface (barely used), surfaceBorder rgba(255,255,255,0.08) hairline border / outline, divider rgba(255,255,255,0.05), primary #7C74FF accent: CTA, active nav, links, focus, primaryMuted rgba(124,116,255,0.15) tinted chip background, secondary #5EC6D4 muted teal, tertiary #E8789A rare pink, success #4ADE80 connected / positive / healthy, warning #FBBF24 amber / pending, error #F87171 error / destructive / disconnected, textPrimary #F0F0F8 headings and body (15.1:1 on surface), textSecondary #A0A3B5 subtitles (6.9:1 on surface), textTertiary #6B6F82 metadata, eyebrows (3.45:1 on surface, fails AA), light background #F8F9FD / surface #F0F2F8 / onSurface #101218 / outline #D0D2D8 (derived literals in app_theme.dart), health scale #4ADE80 #86EFAC #FBBF24 #FB923C #F87171 (80/60/40/20 cut points), tier #FBBF24 gold, #A0A3B5 silver, #CD7F32 bronze, #6B6F82 default, brand: LinkedIn #0A66C2, X #1DA1F2 (rendered black in one place), Instagram #E4405F, WhatsApp #25D366, Facebook #1877F2, Telegram #0088CC, accent choices: #7C74FF #4ADE80 #E8789A #FBBF24 #5EC6D4 #F87171
- fonts: Space Grotesk (display, headline, stat numbers; 600-700; negative tracking), Inter (title, body, label, uppercase section eyebrow; 400-600), Both fetched at runtime through google_fonts ^6.2.1; nothing bundled in pubspec.yaml, Icons: phosphor_flutter Bold (147 uses), 16/20/24/32 size ladder
- theming: Flutter ThemeData built by AppTheme.dark(accent)/AppTheme.light(accent) from const Dart token classes (AppColors, AppTypography, AppDimensions). Riverpod StateProviders themeModeProvider, accentColorIndexProvider (6 accents) and accentColorProvider feed MaterialApp.router. No ThemeExtension, no JSO…
- ui libs: Flutter Material 3 (useMaterial3), flutter_riverpod ^2.6.1, go_router ^14.8.1, phosphor_flutter ^2.1.0, flutter_animate ^4.5.2, fl_chart ^0.70.2, google_fonts ^6.2.1, flutter_markdown ^0.7.7+1, camera ^0.11.0+2, mobile_scanner ^7.2.0, backend/: Next.js create-next-app template only (no product UI)
- dark mode: Dark is the primary theme (default ThemeMode.dark). Light is derived from inline literals in AppTheme._buildTheme and is only half-applied because 149 feature-level reads use dark AppColors tokens di…

## stridez
- language: TypeScript (strict) with React 19 Server Components
- palette: 
- fonts: 
- theming: Design tokens in src/styles (tokens.css is a frozen contract in BUILD_CONTRACT.md); not inspected from the platform lens.
- ui libs: tailwindcss ^4.1, class-variance-authority, clsx, tailwind-merge, @tanstack/react-query ^5.62, zustand ^5.0.2
- dark mode: Both themes exist (theme-provider.tsx and theme-toggle.tsx; the a11y spec runs both); mechanism not inspected from the platform lens.

## stridez
- language: Modern sporting editorial: broadsheet form-book credibility with matchday-app pace; serif display on warm paper, hairline rules over boxes, one moment of theatre per screen, gold reserved for Grade 1 and premium, custom 1.5px line icons, no emoji, honest-data rules. English (en-IN) ships; Hindi (Devanagari) is scaffolded behind a flag with human-review gating.
- palette: turf-900 #0B3D2E (brand green), paper-50 #FAF7F0 (page ground), gold-500 #C8A24B (Grade 1 and premium accent only), ink #14211C, line #E6DDCC, dark paper #071C16, dark surface #0E2F25, dark ink #EDF3EF, dark brand turf-400 #57C298, dark accent #E2C274, positive #1A6B42, negative #B0362D, warning #8A5F0C, info #065D6D, going ramp firm #C56940 to heavy #473788
- fonts: Fraunces (variable display serif, optical-size axis), Inter (variable UI and tabular data), Noto Sans Devanagari (Hindi), system mono stack (ui-monospace, SF Mono, Cascadia Mono, Menlo)
- theming: CSS custom properties in src/styles/tokens.css (raw ramps, then semantic aliases) bridged to Tailwind v4 in src/styles/globals.css with @theme inline and @custom-variant dark on [data-theme=dark]; components consume semantic tokens only, so they rarely need dark: variants.
- ui libs: class-variance-authority ^0.7.1, clsx ^2.1.1, tailwind-merge ^3.0.0, tailwindcss ^4.1 with @tailwindcss/postcss, zustand ^5.0.2 (toast store only), hand-built inline-SVG dataviz, hand-built overlays and primitives, no Radix, no shadcn, no framer-motion, no chart library, no theme library
- dark mode: Full-parity deep pine theme (paper #071C16) selected by the data-theme attribute on html; three-state preference (system, light, dark), defaults to the OS, pre-paint inline script, cross-tab sync, co…

## tcktng
- language: English (India); UI copy is English only as read
- palette: #faf8f4 (light page colour, THEME_COLORS.light), #070711 (dark page colour, THEME_COLORS.dark)
- fonts: 
- theming: Platform mechanism only: first-party eb_theme cookie (system/light/dark), server-rendered html data-theme and data-theme-pref attributes, a pre-paint head script (themeInitScript) and a generated CSS file (scripts/gen-theme-css.ts) guarded by scripts/theme-allowlist.ts and test-theme. Visual tokens…
- ui libs: tailwindcss 4.2.2, motion 12.40.0, lucide-react 1.61.0
- dark mode: System, light or dark chosen by the user and stored in a 1-year cookie; the server renders the dark default for 'system' and the head script corrects it before paint.

## tcktng
- language: English only (lang=en, og:locale en_IN); en-IN number and date formats, rupees in paise, all dates in Asia/Kolkata; no i18n library; Indic script shaping only for generated images (Pango + Noto).
- palette: brand violet 500 #7c3aed (scale 50 #f5f0ff to 900 #2e0b5a), accent logo orange 500 #f68712 (scale 50 #fff7ed to 900 #773a14), neutral violet-tinted 950 #070711 (scale 50 #f8f7ff to 900 #100f1e), dark page bg #070711, text #f0eeff, light page bg #faf8f4, ink #1a1530, seat tier set #fcd34d #7dd3fc #6ee7b7 #f9a8d4 #fdba74 #bef264, door verdicts admit #047857, warn #b45309, deny #b91c1c
- fonts: Syne (display, 400-800), DM Sans (body, 300-700)
- theming: Cookie eb_theme (1 year, SameSite=Lax) read by the server in the root layout (themeAttributes), inline ES5 head script resolves 'system' via matchMedia and updates meta theme-color, window.__ebTheme(pref) for the switcher; hand-written --eb-* tokens in theme.css plus generated rules from scripts/ge…
- ui libs: Tailwind CSS 4.2.2, motion 12.40.0, lucide-react 1.61.0 (14 files), next/font, next/image, qrcode 1.5.4, jsqr 1.4.0
- dark mode: Dark-first. html[data-theme=dark/light] plus data-theme-pref=system/light/dark; default is dark with system resolved before first paint. Light theme is a generated layer (theme.generated.css, 2176 li…

## vep
- language: Calm, warm-neutral institutional-modern: stone canvas with graph-paper grid and soft colour washes, white cards with ink-tinted shadows, red-to-maroon brand accent and three product accents (teal, amber-brown, slate-navy), Space Grotesk display over a system UI body, drawn-in-code campus illustration, earnest and honest copy. English with Kannada support; audience: Indian college students (many u…
- palette: canvas #f9f8f7, surface #ffffff, raised #ffffff, sunken #f1efed, line #e7e3e0, line-strong #cec8c4, ink #1a1715, muted #5c5551, faint #6c645f, brand #ab1f24 (ramp 50 #f6efe9, 100 #eeded6, 200 #dcbcb2, 400 #bf5449, 500 #b8232a, 600 #ab1f24, 700 #8c181d, 800 #731318, 900 #5a0f13), maroon #731318, brand-soft #f6efe9, teach #0f766e (soft #e2f4f1), proof #a4530b (soft #fbf0e0), office #1f3a5c (soft #e8edf3), viz-series #1f6ac4 (legacy #2a78d6), status good #0ca30c / warning #fab219 / serious #ec835a / critical #d03b3b, success text emerald-700, warn text amber-700, danger text red-700 (raw Tailwind palette)
- fonts: Space Grotesk 500/600/700 (next/font/google, variable --font-display, display swap) for headings, numerals and wordmark, System UI stack: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Noto Sans, Noto Sans Kannada, sans-serif (body; no webfont loaded), Tailwind default mono (font-mono) for IDs, receipt and admission numbers, nonces, PDFs: Helvetica / Helvetica-Bold (pdf-lib StandardFonts)
- theming: Single light scheme: :root CSS custom properties (--canvas, --surface, --ink, ...) bridged to Tailwind v4 utilities through @theme (--color-x: var(--x)); @utility blocks (card, glass, eyebrow, glow-*, pressable, row-hover, text-gradient, halo, rule-soft) and plain .motion-* classes in globals.css; …
- ui libs: tailwindcss 4.3.2 (CSS-first @theme, no tailwind.config), @tailwindcss/postcss 4.3.2, lucide-react 1.25.0, next 15.5.20 (App Router), react / react-dom 19.2.7, next/font/google, pdf-lib 1.17 and qrcode 1.5 (documents), axe-core 4.13.0 + playwright-core 1.62.1 (a11y gate), expo ~53 / react-native 0.79.2 (mobile scaffold), no Radix, shadcn, cva, framer-motion, recharts, next-themes, zod on the web
- dark mode: None. A dark scheme existed earlier and was deliberately removed (globals.css header: colours had to be chosen and checked twice and drifted). Leftovers: VIZ.seriesDark #3987e5 (unused), comments cla…

## web-dashboard
- language: English, India-centred (INR, GST, Asia/Kolkata default time zone)
- palette: gemini.md documents an unrelated AI Wealth landing-page palette: Obsidian #080b11, Midnight Navy #0d131f, Electric Cyan #00f2fe, Azure Teal #4facfe, Emerald #00e676, Crimson #ff3b30 (the dashboard's own palette is left to the experience lens)
- fonts: Manrope (self-hosted woff2), Geist Mono (self-hosted woff2), system font stack, gemini.md landing-page doc also names Outfit, Plus Jakarta Sans and Inter
- theming: data-theme attribute on the root element set by theme.js; styles in a single 9,216-line dashboard/styles.css (token structure not inspected by the platform lens)
- ui libs: 
- dark mode: Yes: light and dark, chosen before paint by dashboard/theme.js and persisted by dashboard/preferences.js

## web-dashboard
- language: English only (lang=en), no i18n mechanism. Dates pinned to en-GB ('22 Aug 2026'), India GST invoices with INR helpers (inr, inrWhole, paiseInput), phone numbers via formatPhone, WhatsApp-first contact; number and some chart-date formatting follow the browser locale.
- palette: #0b0b10 canvas, #14141c surface-1, #1b1b24 surface-2, #23232d surface-3, #2a2a36 surface-raised, #f3f4f6 ink, #bcbec8 ink-secondary, #a3a5b3 ink-muted, #8f919e ink-faint, #4a86f7 accent, #6d9ffa accent-hover, #2a9e88 good, #c99a1e warning, #c96a35 serious, #cf4a4a critical, #5b8def series-1, #e0743c series-2, linear-gradient(135deg,#2f80ed,#6a5cf2) brand gradient, light: #f0f2f8 canvas, #1c1c1e ink, #0099ff accent, #1a7f4b good-ink, #c1121f critical-ink, documents: #2681ff accent, #1a5fd0 accent-deep, #ab15ff violet, #333940 ink
- fonts: Manrope 5.3.0 variable (wght 200-800, latin, self-hosted), Geist Mono 5.3.0 variable (wght 100-900, latin, self-hosted), Inter (A4 documents, not embedded), system sans fallback stack
- theming: CSS custom properties on :root; theme switch is one data-theme attribute on <html>, toggled by applyTheme() which also updates the sun/moon glyph, label text and aria-pressed and persists through DashboardPreferences. Brand (agency logo and name) is data, applied by paintBrand(). Documents and port…
- ui libs: Phosphor Icons (MIT, inlined path data), hand-written SVG charts, no component library or CSS framework
- dark mode: Dark is the default and light is opt-in. Light is a :root[data-theme='light'] override block (styles.css 7006-7033) that moves colour tokens only. A 21-line external dashboard/theme.js sets the attri…

## web-design
- language: Anti-AI-Aesthetic luxury and editorial: warm tinted neutrals, one sharp accent, serif display with geometric sans, generous negative space, layered soft shadows, tracked uppercase labels, hover isolation, no emojis or dashes in copy.
- palette: #FAF8F5, #F4EFEA, #181514, #C5A880, #B29367, #EAE2D8, #b04e2a, #1b352a, #fbf7ef, #d4820a, #101010, #fbf9f6, #9b7e4d, #010102, #5e6ad2, #05020a, #f5a623, #0d0e12, #cfa278, #0d0d0d, #D2FF00, #1457d9, #0f172a, #00f2fe, #00374e, #028398, #d4a017
- fonts: Cormorant Garamond, Plus Jakarta Sans, DM Mono, Marcellus, Rozha One, Cinzel Decorative, Outfit, Inter, JetBrains Mono, Noto Sans Kannada, Poppins, Nunito, Jost, Playfair Display, Fraunces, Space Grotesk, Lora
- theming: Per-project CSS custom properties on :root (inconsistent naming), Tailwind theme.extend in WordPress themes, Shopify settings_schema colour pickers that are not wired to theme.css. No shared token file, no runtime switch, no prefers-reduced-motion handling.
- ui libs: Tailwind CSS 3.4 (CDN and build), GSAP 3.12.5 and 3.15, ScrollTrigger, ScrollSmoother, SplitText, Lenis 1.0.42, Three.js 0.184, Astro 6.4, FontAwesome 6.5.1 (CDN), WooCommerce, Shopify OS 2.0 Liquid, Web Audio API
- dark mode: None. No prefers-color-scheme, no data-theme or toggle anywhere. Light sites are light-only (Mysore explicitly bans night mode and purges legacy theme keys); dark sites (brev, restaurant, demo-site, …
