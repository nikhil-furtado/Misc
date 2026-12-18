# app-shell-desktop-mobile  (78 modules in 22 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## harness / electron-secure-shell  [platform]  reuse=5 maturity=5 coupling=low effort=M
- name: Hardened Electron shell with embedded server
- paths: electron/main.cjs, electron/preload.cjs, electron/platform.cjs, server/index.ts, package.json
- summary: Electron main embeds startServer() on a random loopback port, with a preload bridge exposing exactly openPath, pickFolder, platform and saveFile; electron-builder fuses (runAsNode false, asar integrity, onlyLoadAppFromAsar); Chromium spellchecker disabled on session-created; offline-capable CSP; powerSaveBlocker; safeStorage for secrets.
- interface: main.cjs: createWindow, startServer wiring; preload.cjs: contextBridge API; platform.cjs: OS helpers.
- external: electron 44.4.5, electron-builder 26.15.3, env HARNESS_EMBEDDED, HARNESS_USER_DATA, HARNESS_STATIC_DIR
- parameterise: Parameterise app id (dev.harness.desktop), port, window options. GOTCHAS: Chromium's spellchecker silently downloads a dictionary from Google (caught only by the offline smoke test); Finder-launched macOS apps lack shell PATH.
- evidence: TESTS: tests/shell/electron-main.test.ts, desktop-platform.test.ts; scripts/desktop-smoke.cjs launches the packaged app under xvfb and fails on any request that leaves 127.0.0.1 or any change to the bridge surface.

## clinicos / react-query-hook-conventions  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Hook-per-resource TanStack Query convention
- paths: frontend/src/hooks/, frontend/src/lib/api.js
- summary: 25 use<Resource>.js files exposing query and mutation hooks over one axios client with key invalidation; statically verified against backend routes.
- interface: useX, useCreateX, useUpdateX per resource.
- external: @tanstack/react-query, axios
- parameterise: Generate hooks from a route manifest; typed query keys.
- evidence: Pervasive production use; audit-api-routes.js reports 201 calls and 0 unmatched (progress.md, 2026-09-09).

## cohost / responsive-sidebar-shell  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Responsive dashboard shell (rail, labelled sidebar, drawer, bottom nav)
- paths: components/layout/Sidebar.tsx, lib/nav/active.ts, app/(dashboard)/layout.tsx, components/layout/PageWrapper.tsx, components/layout/SessionWrapper.tsx
- summary: Dark gray-950 navigation: 64px icon rail at md, 192px labelled sidebar at lg, mobile top bar with a dialog-based hamburger drawer (w-72) and a 5-item bottom nav. Role-filtered nav arrays, count badges with sr-only text, exactly-one aria-current via activeHref, main#main-content skip target, Framer fade+8px entrance with MotionConfig reducedMotion='user'.
- interface: <Sidebar unreadCount urgentMaintenanceCount outboxCount/> (reads the session with useSession); matchesPath(pathname, href), activeHref(pathname, hrefs), badgeText(count) -> null / '1'..'99+'; <PageWrapper>
- external: framer-motion, lucide-react, next/navigation
- parameterise: Nav item arrays and roles, logo, badge sources, widths; fix label/badge overflow; extract the Avatar and logo into shared components.
- evidence: Every host page renders through it; nav/active.ts is unit-tested (dashboard-ui-helpers.test.ts). Open audit items: UI-desktop-1 (badges and OWNER pill clipped at lg width), UI-desktop-22 (stale name after profile save), NEW-signup-verification-1 (initials split a UTF-16 pair).

## getfit / console-shell  [experience]  reuse=4 maturity=5 coupling=medium effort=L
- name: Authenticated console shell: Sidebar, TopBar, BranchCard, MobileNav, ShellContext
- paths: src/components/shell/Sidebar.tsx, src/components/shell/TopBar.tsx, src/components/shell/BranchCard.tsx, src/components/shell/ShellContext.tsx, src/components/shell/sidebarKey.ts, src/app/(console)/layout.tsx
- summary: White 264px sidebar that folds to a 72px rail (key akhara-sidebar), collapsible nav groups (akhara-nav-groups-v2), a branch card, a 64px top bar with Quick add, search tile, door tile, fullscreen and theme toggles, and a 64px phone bottom tab bar with a More sheet. One breakpoint (lg 1024px) switches between them.
- interface: <ConsoleLayout> assembling <Sidebar/>, <TopBar/>, <MobileNav/>, <ShellContext.Provider>
- external: 
- parameterise: Rename akhara-* keys, replace branch concept with tenant switcher, and inject nav via the NAV tree.
- evidence: Sidebar and rail and phone e2e cases; 638-line Sidebar.tsx. Known gaps: TopBar renders a child without a key (dev-mode React warning on every console page); QuickAdd duplicates Button classes.

## gmblr / pwa-service-worker-app-shell  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Offline-first PWA shell with safe versioned service worker
- paths: public/sw.js, public/manifest.webmanifest, src/main.tsx, server.mjs, vite.config.js, scripts/render-icons.mjs, scripts/verify-server.mjs
- summary: A build-versioned service worker precaches the shell named by Vite's manifest (page, entry, first view) and fetches the rest later, never stores HTML as a script, commits the page last and prunes after success, serves the cached shell when the network is slow (3 s), fails or 5xxs, never caches /api, posts a 'gmblr-update' message on new builds, plus an installable manifest, rendered icons and a load-error boundary.
- interface: Registers /sw.js in production on load; constants FIRST_VIEW, PAGES, SLOW_MS=3000, LATER_MS=5000, PREFIX; message {type:'gmblr-update', build}
- external: vite ^8.3.0 manifest, playwright (checks), browser Cache API/ServiceWorker
- parameterise: Parameterise FIRST_VIEW, PAGES map, cache prefix and slow threshold; add an in-app 'new version, reload' bar; add a data-saver option.
- evidence: Real-Chromium checks for warm cache, stalled origin, 502, offline, new deploy, failed deploy, failed font and 404 navigation; installable per Chrome audit; real iOS/Android not tested.

## gmblr / safe-area-short-viewport-css  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Safe-area, dvh and landscape-phone CSS kit
- paths: index.html:6-8, src/styles.css:170-184, src/styles.css:299-308, src/styles.css:349-365, src/styles.css:1762-1775, src/styles.css:2056-2065, src/styles.css:2310-2345, src/research.css:50-61, src/research.css:112-117, src/research.css:1080-1088, src/research.css:28-34
- summary: viewport-fit=cover plus env(safe-area-inset-*) on every fixed or edge-hugging bar (rail, top bar, banner, bottom nav, footers), 100dvh/100svh, a max-height:520px landscape-phone profile that drops secondary notes and makes the rail scrollable, a slim bottom-nav row at max-height 480px, and overscroll-behavior containment in standalone mode.
- interface: padding: max(Npx, env(safe-area-inset-*)); @media (max-height: 520px)
- external: 
- parameterise: Expose as utility classes or a mixin; make 520/480 height thresholds tokens.
- evidence: Audit round: 'No sideways scrolling from 280 to 430 px wide, in portrait and landscape'; browser suite section 6 'Safe areas on all four sides, and landscape'.

## gmblr / app-shell-rail-and-bottom-nav  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Responsive app shell: left rail to sticky bottom navigation
- paths: src/styles.css:166-327, src/styles.css:1548-1552, src/styles.css:1597-1755, src/styles.css:1756-1812, src/styles.css:2056-2086, src/App.tsx:363-380, src/App.tsx:429-484, src/App.tsx:1732-1743
- summary: Fixed 232px rail (195 at <=1200, 176 at <=1000) with brand lockup, tagline, 54px nav buttons (aria-current, dot marker), bottom block with research-preview note, Preferences button and profile chip; at <=760px the rail disappears, a mobile brand + settings icon appear in the top bar and a 4-item bottom nav (56px buttons, labels wrap, icons aligned) sits IN the flow (sticky, not overlaid) so no text is ever hidden behind it. Stable positions are a PRD rule.
- interface: nav items [{id,label,icon}], aria-current, onNavigate(id)
- external: lucide-react
- parameterise: Config-driven <AppShell nav brand actions/>; add collapsed rail and top-nav variants; drop the fake 'GM / Preview workspace' avatar.
- evidence: Audit lesson: bottom nav in flow; 'Model & data' Kannada label wraps to 3 lines at 280px (open item).

## harness / app-shell-grid  [experience]  reuse=5 maturity=4 coupling=medium effort=L
- name: Responsive app shell (top bar, nav rail, quota rail, dock, ticker)
- paths: src/app/Shell.tsx, src/app/NavRail.tsx, src/app/TopBar.tsx, src/app/Dock.tsx, src/app/Ticker.tsx, src/app/Connection.tsx, src/app/DemoOffBanner.tsx, src/app/NotFound.tsx, src/app/useViewport.ts, src/app/uiStore.ts
- summary: CSS-grid frame with skip link, lazy routes under Suspense, collapsible 60/184px nav, rail overlay under 1200px, narrow top bar under 1100px, phone bottom nav (4 primary + More menu) and dock sheet under 900px, boot screen and connection banner.
- interface: <Shell/>, NAV_ITEMS, useViewport()
- external: lucide-react
- parameterise: 18 domain nav items and workspace store wiring must become config; keep grid, skip link and overlay behaviours.
- evidence: tests/shell/*, Playwright e2e, desktop smoke; viewport thresholds in useViewport.ts

## isw / console-app-shell  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Console app shell (sidebar, topbar, drawer, role-filtered nav)
- paths: apps/web/components/shell/shell-chrome.tsx, apps/web/components/shell/sidebar.tsx, apps/web/components/shell/topbar.tsx, apps/web/lib/nav-config.ts, apps/web/lib/role-labels.ts, apps/web/app/(dashboard)/layout.tsx
- summary: 240px navy sidebar at lg and above, off-canvas drawer below 1024px with inert on the page behind it and Escape/focus management, 56px translucent topbar with search button and account menu, nav driven by a typed NavItem list (section, roles, lucide icon) filtered by role.
- interface: <ShellChrome .../>; NAV_ITEMS: NavItem[]; visibleNavItems(roles)
- external: lucide-react, next-auth (session roles)
- parameterise: Replace nav-config entries and role enum; the sidebar tricolor rule and 'Press K' hint are brand/UX choices to keep or drop.
- evidence: Used by every staff screen; documented in the in-app guide; sidebar/topbar rendered as a specimen in shots/console-shell.png.

## nitksaa / app-shell-sidebar-rail-mobile-drawer  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: App shell: collapsible sidebar rail with mobile drawer
- paths: src/components/app-shell/app-shell.tsx, src/components/app-shell/sidebar.tsx, src/components/app-shell/user-menu.tsx, src/components/app-shell/types.ts, src/app/(app)/layout.tsx
- summary: Sticky h-svh sidebar (w-60 expanded, w-[3.75rem] icon rail with tooltips and sr-only labels) from lg, mobile topbar h-12 with the same nav in a Dialog drawer (w-[17rem], max-w-[85vw]); collapse state persisted in a cookie (nitkaa_sidebar, 1 year) and read server-side so there is no flash; Ctrl/Cmd+B toggles; skip link; a red non-dismissible banner when auth is disabled; footer with kill-switch badge and user menu (initials avatar, role and chapter Badges, sign out).
- interface: <AppShell nav user paused collapsedInitial>{children}</AppShell>
- external: 
- parameterise: Feed NAV_GROUPS and brand from config; no bottom-nav variant for mobile.
- evidence: screenshots 03-06; tests/a11y/internal-screens.spec.ts scans 18 screens

## picasso / workspace-shell  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Multi-tenant workspace shell (sidebar, top bar, mobile drawer)
- paths: src/components/shell/workspace-shell.tsx, src/components/shell/sidebar.tsx, src/components/shell/top-bar.tsx, src/components/shell/global-bar.tsx, src/components/shell/user-menu.tsx, src/components/shell/skip-link.tsx, src/stores/sidebar.ts
- summary: Two-tone-accent shell: 240px sidebar collapsing to a 56px rail with persisted state and a hydrated flag, h-14 top bar with breadcrumb, command trigger, status pill, theme toggle and user menu, left Sheet drawer below md that closes on route change, skip link and a main landmark with tabIndex -1. GlobalBar variant for cross-tenant pages.
- interface: WorkspaceShell, Sidebar, TopBar, GlobalBar, SIDEBAR_WIDTH 240, SIDEBAR_RAIL_WIDTH 56, zustand key cd.shell.sidebar
- external: zustand ^5.0.3, lucide-react
- parameterise: Replace brand switcher and cap rail with slots; take nav from a config; no bottom nav exists for mobile.
- evidence: Used by every in-app page; e2e surfaces.spec.ts; rendered in the real app.

## stridez / app-shell-consumer  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Consumer app shell: masthead, tab bar, footer, single-source navigation
- paths: src/components/shell/consumer-shell.tsx, src/components/shell/masthead.tsx, src/components/shell/nav.tsx, src/components/shell/tab-bar.tsx, src/components/shell/footer.tsx, src/components/shell/skip-link.tsx, src/components/shell/search-entry.tsx, src/components/providers/index.tsx, src/lib/brand.ts, tests/shell/nav.test.ts, tests/shell/footer.test.tsx, tests/shell/no-external-links.test.ts
- summary: Async server-component shell: providers, skip link, sticky masthead that condenses from 64 to 56px on scroll with backdrop blur, main landmark with tabIndex -1, 5-destination bottom tab bar (60px plus safe area), footer with brand lockup, theme toggle, link groups, legal and grievance lines; one NAV_ITEMS list feeds all three navigations with owns-prefix active matching; search entry is a GET form that works without JS.
- interface: ConsumerShell, Masthead, TabBar, Footer, NAV_ITEMS, SHELL_ROUTES, isNavActive, resolveNav, footerGroups, BRAND.
- external: 
- parameterise: Replace NAV_ITEMS and SHELL_ROUTES; parameterise BRAND (name, wordmark, tagline, emails, domain, legalEntity), the non-transactional statement and the India DPDP grievance line; let methodology-like sections use a layout slot rather than copy the shell.
- evidence: tests/shell/nav, footer and no-external-links tests; axe e2e; live probe: exactly one main and one h1 per page.

## tcktng / console-shell-sidebar-nav  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Console shell with role-gated sidebar
- paths: src/app/organizer/ConsoleFrame.tsx, src/app/organizer/layout.tsx, src/lib/organizer-console.ts, src/app/admin/AdminNav.tsx, src/app/admin/page.tsx
- summary: lg:grid-cols-[224px_minmax(0,1fr)] sticky sidebar that becomes a horizontal scroll strip on phones; avatar initials gradient, role label (Owner, Manager or Staff access), amber count badges (99+), active = bg-brand-500/20 ring-1 ring-inset ring-brand-400/40 with accent marker; sections from CONSOLE_SECTIONS filtered by sectionsFor(role); server layout gates access and falls back to bare children for door tools. Admin uses ?tab= tabs with shared attention counts.
- interface: <ConsoleFrame sections role org>, CONSOLE_SECTIONS, activeSection, isFocusPath, sectionsFor(role).
- external: next/navigation
- parameterise: Section registry and role map as config; count providers as props.
- evidence: Two shipped consoles.

## tcktng / pwa-offline-kit  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: PWA kit (offline bar, install prompt, SW update flow, service worker, offline page)
- paths: src/components/OfflineBar.tsx, src/components/PWAInstallPrompt.tsx, src/components/ServiceWorkerRegistration.tsx, public/sw.js, public/offline.html, src/app/manifest.ts
- summary: Offline/online banner with spring (red offline, green 'Back online' 3 s); beforeinstallprompt prompt after 2 s with iOS Add-to-Home-Screen tip after 3 s and 14-day dismissal; update banner that only skipWaiting on user approval and reloads only if a controller already existed; sw.js with versioned caches (eventsnearby-v7, static v5, img v1 capped at 60), RSC guard, 6000 ms tickets timeout; offline.html shows saved tickets as door passes.
- interface: <OfflineBar>, <PWAInstallPrompt>, <ServiceWorkerRegistration>, manifest(), sw.js cache names.
- external: Service Worker API
- parameterise: Cache names, offline page content, install copy; fix manifest theme_color mismatch.
- evidence: Saved-ticket offline path is a core feature; update flow avoids reload loops.

## web-dashboard / app-shell-sidebar-topbar  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Sidebar + sticky topbar app shell with off-canvas mobile nav
- paths: dashboard/styles.css, dashboard/index.html, dashboard/app.js
- summary: .app grid 232px 1fr, sticky 100vh sidebar with brand mark (white-label via paintBrand), ten icon nav items with aria-current and a critical-count badge, a foot with stats, theme toggle and account menu, sticky blurred topbar, content max 1560px, off-canvas drawer under 900px, role-gated nav (data-owner-only, data-seo-only).
- interface: .app, .sidebar, .nav-item[aria-current=page], .nav-count[data-tone], .topbar, .content; paintBrand()
- external: 
- parameterise: Nav as data, add a bottom-nav mode for phones, collapse topbar actions into an overflow menu.
- evidence: Rendered on desktop and 390px in the survey. Weakness: no bottom nav; the topbar's five actions wrap onto two rows at 390px.

## web-design / responsive-nav-header-and-drawer  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Responsive sticky header and mobile drawer
- paths: websites/prettyumakeovers/assets/css/style.css, websites/prettyumakeovers/assets/js/main.js, websites/mysore-yoga/styles.css, websites/brev-theme/header.php, websites/restaurant-theme/js/navigation.js, websites/HOR/sections/header.liquid
- summary: Sticky blur header with scrolled shadow and gold underline active link, floating pill header (brev), shrink-on-scroll, announcement bar, 85 percent slide-in drawer (max 380px, 0.35s), SVG hamburger swap, four documented nav tiers (under 640, 640-1023, 1024-1279, 1280 and up).
- interface: Classes .site-header(.scrolled), .nav-link, .mobile-drawer, .header-main, .nav-desktop; JS toggles open and scrolled state.
- external: 
- parameterise: Nav items from config, one breakpoint set, aria-expanded on the toggle.
- evidence: Five implementations; Prettyu is the cleanest; Mysore has two competing header systems; Prettyu drawer never toggles aria-hidden.

## web-design / mobile-action-surfaces  [experience]  reuse=5 maturity=4 coupling=medium effort=S
- name: Mobile quick dock, sticky CTA bar and floating contact buttons
- paths: websites/mysore-yoga/app.js, websites/mysore-yoga/styles.css, index.html, app.js, websites/prettyumakeovers/assets/css/style.css, global-alumni-convention-2026.html, websites/HOR/assets/theme.js
- summary: Five-tab SVG quick dock with active detection, sticky mobile CTA bar (Investoday .mobile-bar at 800px and below; root app.js after scrollY above 250), 56px floating WhatsApp (#25D366), floating registration nudge, sticky purchase bar (pdpStickyBar).
- interface: Classes .mobile-bar, .floating-whatsapp, quick-dock markup; scroll listeners.
- external: 
- parameterise: Content from config (links, labels, icons); safe-area insets.
- evidence: Present on every conversion-oriented site; WhatsApp icon rules documented in findings.md.

## content-machine / dashboard-api-client-and-shell  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Dashboard API client, auth gate, error boundaries and app shell
- paths: dashboard/src/api/client.js, dashboard/src/api/queries.js, dashboard/src/api/errors.js, dashboard/src/api/apiBase.js, dashboard/src/api/refreshKeys.js, dashboard/src/app/Auth.jsx, dashboard/src/app/ErrorBoundary.jsx, dashboard/src/app/ConnectionBanner.jsx, dashboard/src/app/AppShell.jsx, dashboard/src/app/CommandPalette.jsx, dashboard/src/ui/query.jsx, dashboard/src/main.jsx, dashboard/vite.config.js
- summary: One request() door (cookie auth, X-Requested-With CSRF header, ApiError, onUnauthorized listeners, queryString), hierarchical react-query keys, lazy routes inside an AuthGate and AppShell, a three-level error boundary (app, route, page), a ConnectionBanner that probes every 4s when the server is unreachable and refreshes all queries on recovery, a read-state helper that orders failed, loading, empty, ready, a command palette, and Vite config with manual chunk groups and a /generated-media proxy.
- interface: api.<group>.<method>() calls; keys.* query keys; <AuthGate>, <ErrorBoundary>, <RouteError>, <PageError>, <ConnectionBanner>, failed()/retryOf()/readFailure() helpers.
- external: react 19.2, react-router-dom 7, @tanstack/react-query 5, sonner, cmdk, vite 8
- parameterise: The giant api object and key table are brand/domain specific; keep request(), errors, refreshKeys, shell and boundary patterns.
- evidence: Tests: test_dashboard_api_base, test_dashboard_refresh_keys, test_dashboard_query_count, test_ui_dist, test_ui_* (Python-driven). Gotchas: pages that branched on 'loading' alone showed empty states under a failed request, hence ui/query.jsx; checks are npm run lint and npm run build only; client.js…

## content-machine / cm-app-shell  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: App shell: sidebar, toolbar, drawer, routing frame
- paths: dashboard/src/app/AppShell.jsx, dashboard/src/app/nav.js, dashboard/src/main.jsx, dashboard/src/app/theme.js
- summary: Responsive shell with brand switcher menu, collapsible icon rail (persisted), mobile off-canvas drawer, skip link, sticky translucent toolbar with one-primary-action rule and phone overflow menu, route-change focus and scroll reset, nav badges, data-driven nav groups, lazy routes with errorElement and chunk splitting.
- interface: AppShell, Toolbar, ToolbarStrip, PrimaryButton, BrandPageFrame, RouteChange, useActiveBrand, workspaceNav, brandNavGroups
- external: react-router-dom, @radix-ui/react-dropdown-menu, localStorage cm_sidebar_collapsed
- parameterise: Nav config, product name, brand switcher noun (workspace/tenant), storage-key prefix, badge sources.
- evidence: 436-line AppShell; 27 lazy routes; verified at 1280px and 390px in screenshots.

## evntx / app-shell-capability-nav  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: App shell with capability-filtered navigation, command palette and tenant switcher
- paths: apps/web/src/lib/nav.ts, apps/web/src/components/shell, apps/web/src/components/providers.tsx, apps/web/src/components/nav-tabs.tsx
- summary: A navigation model whose entries carry the capability needed, so the sidebar, command palette and quick actions are filtered by can()
- interface: apps/web/src/lib/nav.ts: NAV, SETTINGS_NAV, SETTINGS_ITEM, QUICK_ACTIONS, filterNav, flattenNav, isActivePath
- external: cmdk, sonner, next-themes, lucide-react ^1.48
- parameterise: NAV entries, quick actions, brand component; the visual layer belongs to the design lens.
- evidence: nav.test.ts; shell.spec.ts runs desktop and mobile projects

## evntx / app-shell-datum  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Application shell (sidebar, top bar, switcher, menus)
- paths: apps/web/src/components/shell/app-shell.tsx, apps/web/src/components/shell/app-sidebar.tsx, apps/web/src/components/shell/top-bar.tsx, apps/web/src/components/shell/tenant-switcher.tsx, apps/web/src/components/shell/user-menu.tsx, apps/web/src/components/shell/notifications-popover.tsx, apps/web/src/components/shell/quick-action-dialogs.tsx, apps/web/src/components/brand.tsx
- summary: Skip link, sidebar with brand row and tenant/GSTIN switcher, capability-filtered nav groups, disclosure or flyout parents, setup progress strip, 48px top bar with period readout, crumbs, palette field, notifications and New menu, main landmark with 1680px max width.
- interface: AppShell, AppSidebar, TopBar, TenantSwitcher, UserMenu, NotificationsPopover
- external: tRPC (notifications), cookies for sidebar and GSTIN
- parameterise: Replace GSTIN switcher, FY readout and setup strip with slots.
- evidence: Production shell; shell.spec.ts e2e; web-shell.md documents it.

## evntx / keyboard-shortcut-system  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Keyboard shortcut system
- paths: apps/web/src/components/shell/shell-provider.tsx, apps/web/src/components/shell/shortcuts-dialog.tsx, packages/ui/src/components/kbd.tsx
- summary: Global hotkeys (Cmd/Ctrl+K, slash, question mark, G-then-letter within 1500ms with a hint toast, C for new, Alt+N, digit keys jumping to numbered sections) guarded for typing targets and open overlays, with a shortcuts dialog derived from the nav model.
- interface: useShell(), ShortcutsDialog, GoHint, Shortcut
- external: 
- parameterise: Nav model and binding table.
- evidence: 237-line provider; shortcuts dialog documents bindings.

## evntx / nav-model-capability-gating  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Declarative nav model with capability gating
- paths: apps/web/src/lib/nav.ts, apps/web/src/lib/permissions.ts
- summary: One NAV tree (home, sell, deliver, money, finance), SETTINGS_NAV and QUICK_ACTIONS with capability keys, shortcut letters and icons, plus filterNav and isActivePath, feeding sidebar, palette, breadcrumbs and the shortcuts dialog.
- interface: NAV, SETTINGS_NAV, QUICK_ACTIONS, filterNav(can), isActivePath()
- external: 
- parameterise: Capability names and tree content.
- evidence: 492-line nav.ts documented in web-shell.md.

## getfit / pwa-manifest-no-service-worker  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Installable PWA manifests with deliberately no service worker
- paths: src/app/manifest.ts, src/app/m/[token]/manifest.webmanifest/route.ts, src/components/shell/appIdentity.ts, scripts/make-app-icons.mjs
- summary: Console manifest, a per-member manifest route with Cache-Control private, no-store, app identity constants and a script that renders icons through Playwright Chromium. No service worker by design because an offline copy of a signed-in page is a risk.
- interface: manifest.ts default export; manifest route handler
- external: @playwright/test (icon rendering)
- parameterise: Names, colours and icon set.
- evidence: e2e/portal.spec.ts exercises the portal; manifest route is small.

## getfit / nav-tree-and-role-access  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Single NAV tree plus role-aware filtering
- paths: src/components/shell/nav.ts, src/components/shell/navAccess.ts, src/components/shell/DestinationRefused.tsx, src/components/shell/RoleSwitcher.tsx, src/middleware.ts
- summary: One NAV data structure feeds the sidebar, the mobile sheet, the bottom bar and the palette; navAccess filters it to what the person may use (nothing is greyed out); DestinationRefused keeps the page title on a refusal.
- interface: NAV, filterNav(role/permissions), <DestinationRefused>
- external: 
- parameterise: Replace the permission model; keep the tree-as-data pattern.
- evidence: shell-access.test.tsx and nav-pages.test.ts; permissions.spec.ts e2e.

## getfit / pwa-manifest-and-install  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Per-surface PWA manifests and install capture
- paths: src/components/shell/appIdentity.ts, src/app/manifest.ts, src/app/m/[token]/manifest.webmanifest/route.ts, src/app/layout.tsx
- summary: Console manifest and a per-member-portal manifest named for the member's own gym, app icon as a first-letter tile, an INSTALL_CAPTURE script that stashes beforeinstallprompt, and no service worker on purpose.
- interface: appIdentity(), manifest(), INSTALL_CAPTURE
- external: 
- parameterise: App name, background and theme colours.
- evidence: scripts/make-app-icons.mjs generates icons.

## gmblr / shareable-url-view-state  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Shareable URL view state with safe fallback
- paths: src/ResearchView.tsx:128-157, src/ResearchView.tsx:299-311, src/main.tsx:17-18
- summary: Query-string view state (?view=demo, &meeting=, &race=, venue) read once, validated against the venue prefix and a 150-char limit, written back with history.replaceState only when it deviates from the followed default (so following stays clean), and a stale/mistyped link silently falls back to the current meeting.
- interface: linked(venue) => {meeting, race}; replaceState sync effect
- external: 
- parameterise: Generic useUrlState(schema) hook.
- evidence: scripts/verify-research.mjs:634-650 checks that a stale link falls back to the current meeting instead of an error; lines 687-691 check a washed-out (cancelled) meeting is worded as cancelled.

## harness / renderer-lib-routes-shortcuts-store  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Renderer lib: router, shortcuts, desktop bridge, store
- paths: src/lib/store.ts, src/lib/routes.ts, src/lib/shortcuts.ts, src/lib/desktop.ts, src/lib/api.ts, src/lib/format.ts, src/lib/theme.ts
- summary: A small non-framework client toolkit: hash-route table, keyboard shortcut registry, desktop bridge wrapper, snapshot store with selectors, formatters and a theme switcher (dark default, light via data-theme).
- interface: routes.ts: route table and match; shortcuts.ts: register(keys, handler).
- external: react 19.3.0, vite 6.4.3
- parameterise: Swap route list. GOTCHAS: none recorded.
- evidence: TESTS: tests/foundation/store.test.ts, routes-shortcuts.test.ts, routes-memory.test.ts, format.test.ts, selectors-ui.test.ts, api.test.ts.

## harness / hash-router  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Hash router with titles and shortcuts
- paths: src/lib/routes.ts, src/app/App.tsx, tests/foundation/routes-memory.test.ts, tests/foundation/routes-shortcuts.test.ts
- summary: Tiny hash router (#/home etc.) with ROUTE_TITLES setting document.title to '<Route> · Taskmith', href/navigate helpers and route-memory behaviour; works under file:// and Electron.
- interface: href, navigate, ROUTE_TITLES
- external: 
- parameterise: Make route table and product name injectable.
- evidence: route tests under tests/foundation

## harness / desktop-shell-electron  [experience]  reuse=4 maturity=4 coupling=medium effort=L
- name: Electron desktop shell (UI-facing bridge)
- paths: electron/main.cjs, electron/platform.cjs, electron/preload.cjs, scripts/desktop-smoke.cjs, scripts/mac-after-pack.cjs, src/lib/desktop.ts
- summary: Sandboxed renderer with context isolation and a tiny preload bridge (platform, pickFolder, openPath, saveFile, savePdf), embedded loopback service, HttpOnly cookie auth, safeStorage secrets, tray hide-on-close, single instance, powerSaveBlocker, notifications, min window 900x620.
- interface: window.harnessDesktop preload API
- external: electron 44.4.5, electron-builder 26
- parameterise: Rename harnessDesktop bridge and app id; most of the shell overlaps the platform lens.
- evidence: tests/shell/electron-main.test.ts, desktop-platform.test.ts; CI runs desktop smoke under xvfb; cross-reference platform lens

## nitksaa / nav-registry-role-filtered  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Role-filtered navigation registry
- paths: src/components/app-shell/nav.ts
- summary: One NAV_GROUPS array (Content, Roster, Insight, Outreach, Admin) of items with permission, icon key, description and keywords; navigationFor(role) filters through can(); activeHref picks the longest matching prefix; homeFor(role). Feeds both the sidebar and the command palette.
- interface: NAV_GROUPS, navigationFor(role), activeHref(pathname), homeFor(role)
- external: 
- parameterise: Permission strings come from the host RBAC module.
- evidence: tests/unit/auth/navigation.test.ts (permission-derived nav, per-role sets, active-item matching)

## picasso / app-shell-workspace-guard  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Authenticated app shell: guard layouts, thin actions, scoped queries
- paths: src/app/(app)/layout.tsx, src/app/b/[brandSlug]/layout.tsx, src/server/actions/, src/server/queries/, src/stores/sidebar.ts, src/stores/command-palette.ts, src/lib/utils.ts, src/lib/vocabulary.ts
- summary: Layout-level guard (getActor then redirect to /login), brand layout resolves the slug against what the actor may reach and calls notFound() on a miss so existence never leaks ...
- interface: ActionResult{ok,message,detail,needsStepUp}; query modules per area; export const dynamic = 'force-dynamic' on session-dependent layouts.
- external: next ^15.5.4, zustand ^5, next-themes ^0.4.4, cmdk ^1.0.4
- parameterise: Route names (/brands, /b/[brandSlug]); replace brand with your sub-scope.
- evidence: tests/unit/shell/{cap-readout,collapse-changes}.test.ts, tests/e2e/surfaces.spec.ts.

## stridez / pwa-service-worker-offline  [platform]  reuse=4 maturity=4 coupling=low effort=M
- name: Installable PWA with per-surface cache strategy and offline shell
- paths: public/sw.js, src/app/manifest.ts, src/app/offline/page.tsx, src/app/offline/retry.tsx, src/components/shell/service-worker-registrar.tsx, src/components/shell/install-prompt.tsx, scripts/generate-icons.mjs, public/icons, e2e/pwa.spec.ts, docs/pwa.md
- summary: A hand-written service worker: cache-first for hashed assets, network-first for race pages, stale-while-revalidate for profiles, never-cache for /api, /ops, /account, checkout and auth, version-suffixed cache names, push and notificationclick handlers, and an /offline page that precaches its own build output by parsing the served HTML (D14). The registrar is a late, production-only component and icons come from a script that writes PNGs with node:zlib.
- interface: GET /sw.js; manifest.ts; /offline; <ServiceWorkerRegistrar/>; <InstallPrompt/>; node scripts/generate-icons.mjs.
- external: 
- parameterise: Rename the stridez-shell, stridez-pages and stridez-assets cache names; make the strategy table config; adopt a build-time manifest injection if hashed names change.
- evidence: e2e/pwa.spec.ts collects ChunkLoadError separately (D14); there is no unit test for sw.js.

## stridez / pwa-offline-install  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: PWA: manifest, service worker, offline shell, install prompt
- paths: public/sw.js, src/app/manifest.ts, src/app/offline/page.tsx, src/app/offline/retry.tsx, src/components/shell/install-prompt.tsx, src/components/shell/service-worker-registrar.tsx, scripts/generate-icons.mjs, public/icons, docs/pwa.md, e2e/pwa.spec.ts
- summary: Hand-written service worker with per-surface caching strategy and an offline shell that precaches its own hashed assets (D14); idle production-only registration with an update-ready toast; install prompt after 6000ms using beforeinstallprompt or iOS instructions with permanent dismissal; designed offline page with retry; manifest with shortcuts; PNG icons generated by script.
- interface: manifest(), registerServiceWorker, InstallPrompt, /offline route, npm run icons.
- external: Playwright for e2e
- parameterise: Rewrite cache lists and shortcuts, theme_color and background_color, icon source art; rename the install-dismissal key.
- evidence: e2e/pwa.spec.ts; docs/pwa.md; D14 lesson about hashed-asset precache.

## tcktng / pwa-service-worker-shell  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: PWA shell: service worker, offline page, install prompt, update flow
- paths: public/sw.js, public/offline.html, src/components/ServiceWorkerRegistration.tsx, src/components/PWAInstallPrompt.tsx, src/components/OfflineBar.tsx, src/components/BottomNav.tsx, src/app/manifest.ts, scripts/test-service-worker.ts, scripts/test-service-worker-push.ts
- summary: Versioned caches (pages, static, capped image cache of 60 entries), an offline page that shows saved tickets, never-intercept rules for API and React Server Component fetches, a timeout fallback for flaky venue networks, and user-approved updates through SKIP_WAITING.
- interface: sw.js: CACHE_NAME eventsnearby-v7, STATIC_CACHE eventsnearby-static-v5, IMAGE_CACHE eventsnearby-img-v1, IMAGE_CACHE_MAX_ENTRIES 60, TICKETS_TIMEOUT_MS 6000; message {type:'SKIP_WAITING'}; same-origin GET only; /api/ never intercepted (more: platform.md)
- external: 
- parameterise: Cache names, offline page, which routes get a network-first-with-timeout treatment.
- evidence: Suites test-service-worker, test-service-worker-push. Version comments v4 to v7 record each cache bug.

## tcktng / bottom-nav-mobile  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Mobile bottom tab bar
- paths: src/components/BottomNav.tsx
- summary: Fixed lg:hidden bar with Home, Explore, Tickets, Account or Sign in; accent top bar on active; unread badge; padding max(0.25rem, env(safe-area-inset-bottom)); hidden on organiser, admin, checkout, embed and check-in.
- interface: <BottomNav />
- external: usePathname, /api/me
- parameterise: Items and hidden-route list as config.
- evidence: Primary mobile navigation.

## vep / next-api-runtime-proxy  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Next.js catch-all API proxy with runtime upstream URL
- paths: apps/web/src/app/api/[...path]/route.ts, apps/web/src/app/verify/[id]/route.ts, apps/web/src/components/session-bar.tsx, apps/web/src/components/use-demo-role.ts, apps/web/src/components/sso-button.tsx
- summary: Route handler proxying /api/* to the API with API_URL read per request (not baked at build), forwarding content-type, accept, authorization, cookie, x-sso-subject and x-admin-key and passing set-cookie back, returning 502 api_unreachable on failure. Keeps cookies first-party so SameSite=Lax works. Session bar and honest SSO placeholder components sit on top.
- interface: GET/POST/... /api/* proxy; env API_URL
- external: next, env API_URL
- parameterise: Header allow-list (x-sso-subject and x-admin-key should not be forwarded in a hardened build); upstream timeout; streaming pass-through.
- evidence: Production proxy for the Railway deployment

## web-dashboard / keyboard-shortcuts-and-hash-routing  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Global shortcuts with chords and URL-hash view routing
- paths: dashboard/app.js
- summary: wireEvents global handler: Ctrl/Cmd+K, g-then-a/s/d/, chords with a 1.2s window, / search, r refresh, n add, ? shortcut sheet, 1/2/3 severity filter, Esc; role-gated (seo role only r and ?). stateToHash/parseHash/syncUrl/goTo keep view and filters linkable and Back-friendly.
- interface: keydown handler, location.hash grammar, #shortcuts modal
- external: 
- parameterise: Declarative shortcut registry with scopes and a generated help sheet; route table instead of a bespoke parser.
- evidence: app.js 11624-11720 and 12736 onward; shortcut modal copy in index.html; UI tests cover navigation.

## clinicos / react-spa-shell  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: React SPA shell
- paths: frontend/src/main.jsx, frontend/src/App.jsx, frontend/src/components/ErrorBoundary.jsx, frontend/vite.config.js, frontend/eslint.config.js, frontend/postcss.config.js
- summary: Provider stack QueryClient, Offline, Router, Auth, FeatureFlag, Suspense; lazy routes; ErrorBoundary; Vite manualChunks.
- interface: Provider order and route table.
- external: react, vite, react-router-dom
- parameterise: Route table, providers, re-enable exhaustive-deps, add error reporting.
- evidence: Production; ErrorBoundary claims team notified but reports nothing; ESLint rules relaxed.

## clinicos / clinic-app-shell  [experience]  reuse=5 maturity=3 coupling=medium effort=M
- name: Role-gated app shell (sidebar, mobile header, bottom nav)
- paths: frontend/src/pages/Dashboard.jsx
- summary: 177-line shell: w-52 white sidebar with gradient brand tile, nav items filtered by role and feature flags, active state bg-blue-50 text-blue-700 ring-1 ring-blue-700/10, user footer with sign-out, mobile top header and fixed bottom nav (h-16, only 4 items picked by name), content p-4 md:p-8 pb-24, Outlet for routed pages.
- interface: Layout route component wrapping Outlet; reads user.role and feature flags from contexts; navLinks array of {name, to, icon, roles, flag}.
- external: react-router-dom, lucide-react, AuthContext, FeatureFlagContext
- parameterise: Drive nav from a config array (label, icon, route, roles, flag, mobile:boolean), add collapsible/drawer sidebar, brand slot, tenant name slot, safe-area and dvh handling.
- evidence: Rendered in shots/app-dashboard.jpg and app-patients.jpg via Playwright against a scratch copy; no desktop-collapse or mobile drawer; bottom nav chooses items by hard-coded names.

## edubuddy / permission-filtered-app-shell  [platform]  reuse=5 maturity=3 coupling=medium effort=S
- name: Permission-filtered navigation and role-aware app shell
- paths: src/app/(app)/layout.tsx, src/components/layout/nav.ts, src/components/layout/shell.tsx
- summary: NAV groups with a permission per item and PRD provenance, a server layout that filters links by can() so unusable links are never rendered, and an AppShell with sidebar, top bar, actor switcher and external surfaces. The dashboard branches on canReadField so teachers never trigger fee or risk queries.
- interface: NAV: NavGroup[], EXTERNAL_SURFACES, AppShell, server layout calling getSession and can.
- external: lucide-react
- parameterise: Nav config, brand, actor switcher behind a demo flag.
- evidence: Running three screens. Nav filtering is cosmetic; routes still need requirePermission and only the fees pages call it.

## edubuddy / app-shell-sidebar-drawer  [experience]  reuse=5 maturity=3 coupling=medium effort=M
- name: AppShell (fixed sidebar, mobile drawer, sticky blurred top bar)
- paths: src/components/layout/shell.tsx, src/app/(app)/layout.tsx
- summary: Client shell: 248px left sidebar (brand mark, school name, grouped nav with 11px uppercase group labels, 16px lucide icons, active = bg-brand-soft + brand text, hover reveals the PRD section id) that is static at lg and an off-canvas drawer below lg with a full-screen scrim, auto-closing on pathname change; sticky h-14 top bar with bg-surface/85 backdrop-blur holding the hamburger, theme toggle and user menu; content in <main> px-4 py-6 lg:px-8 inside max-w-[1400px]; min-h-dvh. The server layout filters nav by permission before passing it down.
- interface: <AppShell nav={NavGroup[]} actor actors>{children}</AppShell>; server wrapper (app)/layout.tsx builds nav with can(session, permission).
- external: next ^16.3.1, lucide-react ^1.31.0, react ^19.2.8
- parameterise: Make brand mark, tenant label, external-surface links and footer slots props; add skip link, aria-current, Escape + focus trap (or Radix Dialog) for the drawer; replace `import * as Icons` with an explicit icon registry; add a bottom-nav variant for parent/mobile apps and a collapsible rail for density.
- evidence: Rendered at 1440 and 390 (drawer screenshot) in both themes. Defects verified in the browser: nav active-state uses startsWith so /fees/reconciliation highlights both Fees & ledger and Reconciliation; no aria-current, no skip link; drawer has no Escape handling, focus trap or inert background; nav …

## expenseflow / collapsible-sidebar-shell  [experience]  reuse=5 maturity=3 coupling=low effort=M
- name: Collapsible sidebar plus sticky topbar app shell with mobile drawer
- paths: dashboard/index.html:51-177, dashboard/index.html:396-560, dashboard/index.html:649-708, dashboard/index.html:1446-1478
- summary: Fixed sidebar 150px expanded / 52px collapsed (persisted in localStorage['sb']) / 240px off-canvas drawer under 768px with 50% scrim, grouped nav sections (Views, Analytics, Admin), icon-only collapsed mode with CSS data-tip tooltip, footer action button, sticky topbar (title, live date, user chip, logout, live pulse dot, clock chip, theme toggle). Label fade via max-width plus opacity over 0.22s cubic-bezier(0.4,0,0.2,1).
- interface: Markup aside.sidebar > .brand, nav (.nav-section, a[data-tip], .sidebar-divider), .sidebar-footer; .main; .topbar; toggleSidebar(), toggleMobileSidebar(), closeMobileSidebar()
- external: lucide (icons)
- parameterise: Slot-based brand, nav groups and footer action; nav items as data; widths as tokens; aria attributes; Esc and focus management for the drawer; replace inline handlers with component events.
- evidence: Rendered at 1280, 390 and other widths. Gaps: no aria-expanded/aria-current, hover-only tooltip, inline onclick handlers, 150px width truncates brand name, page overflows horizontally at 769-1279px because of the table.

## mrko / app-shell-responsive  [experience]  reuse=5 maturity=3 coupling=medium effort=M
- name: Responsive app shell
- paths: agency-os/src/components/layout/AppShell.tsx, agency-os/src/app/(dashboard)/layout.tsx
- summary: Fixed desktop sidebar (hidden md:block), mobile off-canvas drawer (x -280, 0.25s, backdrop bg-black/50 backdrop-blur-sm), motion.main marginLeft 200/72, content p-4 md:p-6, fixed mesh-bg, QuickActions and Toaster, store sync on mount.
- interface: <AppShell>{children}</AppShell>; reads sidebar collapsed state and calls syncFromSupabase once
- external: 
- parameterise: Single SIDEBAR_WIDTH constant (sidebar is 196/68 px but margin is 200/72, a 4 px gap), drop Supabase sync coupling, read sidebar-default setting, trap focus in drawer, add skip link and landmark roles.
- evidence: Screenshots at 1440x900 and 390x844 show it working; no tests.

## mrko / sidebar-nav-collapsible  [experience]  reuse=5 maturity=3 coupling=medium effort=M
- name: Collapsible sidebar navigation
- paths: agency-os/src/components/layout/Sidebar.tsx, agency-os/src/components/portfolio/PortfolioNav.tsx
- summary: 196 px / 68 px glass sidebar with six sections (Overview, Business, Operations, Marketing, Knowledge, Portfolio), gradient active item, live red count badges (overdue deliverables, overdue/sent invoices, sent/viewed proposals, new leads), collapsed hover tooltips with 9+ cap, bottom Settings / Client Portal / Sign Out, per-module visibility via enabledModules[key] ?? true. PortfolioNav is a tab-pill sub-nav.
- interface: <Sidebar collapsed onToggle onNavigate/>; navSections const array inside Sidebar.tsx; badge counts computed from store
- external: 
- parameterise: Hoist navSections to a prop {sections:[{label,items:[{href,icon,label,moduleKey,badge}]}]}; swap store reads for a badge hook; add aria-current, aria-label on nav, keyboard tooltips; theme-aware logo.
- evidence: Verified in screenshots; wordmark disappears in light mode (logo-white.svg).

## picasso / command-palette-nav-config  [experience]  reuse=5 maturity=3 coupling=medium effort=M
- name: Command palette driven by one nav config
- paths: src/components/shell/command-palette.tsx, src/components/shell/nav-config.ts, src/stores/command-palette.ts, src/components/ui/combobox.tsx
- summary: cmdk palette (Cmd-K) whose navigation entries come from the same nav-config that feeds the sidebar and breadcrumbs, with grouped items, longest-prefix active matching and a store to open it from anywhere.
- interface: NAV_GROUPS, OVERVIEW_ITEM, GLOBAL_NAV, matchNavItem, useCommandPalette store, CommandPalette
- external: 
- parameterise: The 402-line palette mixes generic navigation with domain actions and badges (Look, Move, New bake-off); split generic core from domain entries.
- evidence: In production use in the shell; no unit tests for the palette or nav config.

## planet-group / mobile-bottom-dock-nav  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Mobile floating bottom dock (5 items)
- paths: apps/site/src/styles/brisk.css, apps/site/src/layouts/Base.astro
- summary: Fixed, rounded, bordered 5-slot dock under 900px (Home, Events, Map, Directory, Search-action) with icon over 0.68rem label, is-active tint, footer gets 96px bottom padding. Desktop nav hides at the same breakpoint.
- interface: .pm-mobile-dock > a.pm-dock-btn(.is-active) / button[data-search-open]
- external: 
- parameterise: Config-driven items and badges, safe-area-inset-bottom, hide-on-scroll option, aria-current instead of class only, hit area >= 48px.
- evidence: Verified in Playwright at 390px: dock display grid, 5 buttons each 72x44px, no horizontal overflow.

## rolo / flutter-shell-router-riverpod-wiring  [platform]  reuse=5 maturity=3 coupling=medium effort=M
- name: Flutter app shell: Riverpod providers, GoRouter ShellRoute, bottom-nav shell
- paths: lib/main.dart, lib/app/router.dart, lib/app/app_shell.dart, lib/app/providers.dart, lib/core/providers/providers.dart
- summary: main(): ensureInitialized, build and init ApiClient, ProviderScope override. Root ConsumerStatefulWidget initialises auth, queue, connectivity and last-sync. MaterialApp.router with light/dark themes, ThemeMode and accent providers, root ScaffoldMessenger key. GoRouter: /splash, /onboarding, ShellRoute (5 tabs: /home, /contacts, /scan, /lists, /settings) with nested /contacts/new, /contacts/:id, /contacts/:id/edit, /lists/:id; root-navigator overlays /search and /analytics. StreamProvider over Drift plus derived Provider/Provider.family.
- interface: appRouter (GoRouter), AppShell(child), providers (apiClientProvider, authServiceProvider, syncQueueProvider, databaseProvider, contactsStreamProvider, ...).
- external: flutter_riverpod 2.6.1, go_router 14.8.1
- parameterise: Route table and tab list from config; auth/onboarding redirect; persisted theme/accent via SharedPreferences. GOTCHAS: databaseProvider and contactsStreamProvider are defined twice (lib/app/providers.dart and lib/core/providers/providers.dart); splash always goes to /home and onboarding is never reached; no route guards; theme/accent/profile StateProviders are not persisted; Navigator.push Materi…
- evidence: This is the running app skeleton; analyzer dumps show recurring infos and warnings plus transient compile errors that were later fixed. No widget tests. Tests: None.

## vep / floating-glass-app-shell  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Floating glass top-nav shell with skip link, session slot and footer
- paths: apps/web/src/app/layout.tsx
- summary: Root layout: sticky z-20 floating rounded-2xl glass nav (h-14 sm:h-16, logo tile + wordmark that hides under sm, scrollable link row, SessionBar slot), main max-w-6xl px-4 py-10, three-column footer (blurb, Consoles links, helpline block), Space Grotesk variable on html, viewport meta, title template and OpenGraph locale en_IN.
- interface: RootLayout; const NAV, FOOTER_LINKS; metadata.title.template; viewport
- external: next ^15, next/font/google
- parameterise: Nav items from config; add aria-current for active link, mobile menu or bottom nav, accessible name for logo link on mobile.
- evidence: At 390px the nav overflows (Passport clipped, no scroll affordance); logo link has no name under sm (axe link-name).

## clinicos / offline-first-pwa-sync  [platform]  reuse=4 maturity=3 coupling=low effort=M
- name: Offline-first API layer with write queue
- paths: frontend/src/lib/api.js, frontend/src/contexts/OfflineContext.jsx, frontend/src/components/OfflineBanner.jsx, frontend/public/sw.js
- summary: Axios adapter caching GET responses, queuing POST/PUT/DELETE offline with optimistic cache updates and replay on reconnect, plus a service worker and banner.
- interface: api axios instance, OfflineProvider and useOffline, sw.js precache.
- external: browser localStorage, service worker
- parameterise: Queue PATCH, id remapping, per-user keys cleared on logout, IndexedDB, conflict policy, encryption.
- evidence: test-offline.js tests a copy of the logic; PATCH not queued, PHI cache persists after logout, replayed failures silently discarded, temp ids not remapped.

## clinicos / offline-sync-banner  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Offline banner with queued-write sync UX
- paths: frontend/src/components/OfflineBanner.jsx, frontend/src/contexts/OfflineContext.jsx, frontend/src/lib/api.js
- summary: Floating spring-animated pill with four states (offline, syncing, success, error) and a Sync Now button, driven by OfflineContext (localStorage offline_sync_queue, replay with X-Offline-Replay header, invalidates all react-query caches) and axios interceptors that queue offline writes, update cache optimistically and cache GET responses under api_cache_<url>.
- interface: <OfflineProvider>, useOffline() => {isOnline, syncQueue, syncStatus, addToQueue, clearQueue, triggerManualSync}; <OfflineBanner/>; api.js request/response interceptors.
- external: axios, @tanstack/react-query, framer-motion, navigator.onLine
- parameterise: Make storage key prefix, replay header, retryable-method list and endpoint allowlist configurable; add conflict handling and a visible queue count.
- evidence: Code read; findings.md lessons 13-15 document service-worker bypass, queue-outside-React-state and adapter override decisions. No tests.

## clinicos / route-guard-and-loading-states  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: ProtectedRoute, ErrorBoundary, PageLoader and ScrollToTop
- paths: frontend/src/components/ProtectedRoute.jsx, frontend/src/components/ErrorBoundary.jsx, frontend/src/App.jsx, frontend/src/main.jsx
- summary: Role-aware route guard with loading and Account Not Configured states and superadmin redirect, class ErrorBoundary with Something went wrong reload card, Suspense PageLoader spinner for roughly 60 lazy pages, ScrollToTop with hash scrolling, QueryClient defaults (staleTime 30s, retry 1).
- interface: <ProtectedRoute roles={[...]}>, <ErrorBoundary>, lazy route table in App.jsx.
- external: react-router-dom, @tanstack/react-query
- parameterise: Inject auth hook and redirect targets, add onError reporter and per-route boundaries, replace spinner with skeleton slots.
- evidence: Read in full; ErrorBoundary wraps the app in main.jsx; no error reporting hook.

## dd / scroll-reveal-sticky-nav  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Frosted sticky nav that appears after 120px scroll
- paths: index.html:81 (#dd-sticky-nav), app.js:18-32, styles.css:83-95
- summary: Fixed bar at top:30px (under the announcement bar), starts opacity 0, translateY(-24px), pointer-events none; passive scroll listener adds .is-visible at scrollY>120, giving rgba(255,255,255,0.92) background, backdrop-filter blur(12px) and a 1px rgba(0,0,0,0.06) bottom border. Contains logo (5.826rem x 2.023rem) and MENU toggle.
- interface: Hooks: #dd-sticky-nav, .is-visible; threshold constant 120
- external: 
- parameterise: Expose threshold, offset (announcement height) and blur as props; use data-attributes for hooks; render hero nav above the hero with z-index.
- evidence: Verified in Chromium: opacity 0 at load, visible after scroll. The CSS transition is overridden by an inline 'opacity 250ms ease-in-out', so transform and background snap. The hero-top nav (large logo + MENU, #dd-hero-top-nav, index.html:83) is painted under the hero image and cannot be seen or cli…

## edubuddy / nav-config-permission-filtered  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Declarative nav config with per-item permission
- paths: src/components/layout/nav.ts
- summary: NavItem {href, label, icon (lucide name string), permission, prd?, badge?} grouped into NavGroup[]; 8 groups and 28 items ordered by frequency of use (daily first), plus EXTERNAL_SURFACES for apps outside the shell. Filtering happens on the server with the same can() the actions use, so a role never sees a link that would 403.
- interface: type NavItem; type NavGroup; const NAV; const EXTERNAL_SURFACES.
- external: lucide-react ^1.31.0
- parameterise: Type the Permission generic, drop the `prd` provenance field from user-visible UI, add `matchExact`/`activeMatch` to fix double highlighting, and add badge counts and role-specific ordering.
- evidence: Only 3 of the 28 routes (/dashboard, /fees, /fees/reconciliation) exist; the rest 404 with the default Next page (verified /attendance returns 404, title falls back to the root default).

## getfit / member-portal-frame  [experience]  reuse=3 maturity=4 coupling=high effort=L
- name: Token-link member portal frame (mobile-first)
- paths: src/components/portal/PortalFrame.tsx, src/components/portal/MemberCard.tsx, src/components/portal/StreakCalendar.tsx, src/app/m/[token]/layout.tsx, src/app/m/[token]/(home)/page.tsx
- summary: A no-login, signed-link customer app: tenant-branded frame, member card, streak calendar, bottom-tab nav, install prompt and a self-serve get-my-link flow.
- interface: 
- external: 
- parameterise: Replace tenant branding and the link-token auth.
- evidence: 

## harness / pty-terminal-signin  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: In-app PTY terminal for CLI sign-in
- paths: server/terminals.ts, server/adapters/install.ts, server/brain/signIn.ts
- summary: Embedded xterm.js terminals backed by node-pty (optional) used to let the user sign in to provider CLIs inside the app, with secret masking and Windows tree-kill.
- interface: open(command), write, resize, kill.
- external: node-pty 1.1.0 (optional), @xterm/xterm 6
- parameterise: Make the command allow-list configurable. GOTCHAS: macOS arm64 needs prebuild and spawn-helper chmod 755.
- evidence: TESTS: tests/runtime/terminals-secrets.test.ts, terminals-windows-kill.test.ts, install.test.ts, claude-signin-steady.test.ts, tests/brain/sign-in.test.ts.

## isw / offline-door-scanner  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Offline-tolerant QR door scanner with atomic check-in
- paths: apps/web/app/(dashboard)/delegates/scanner, apps/web/app/api/delegates/checkin, apps/web/lib/services/check-in.ts, apps/web/lib/scan-time.ts, apps/web/public/sw.js, apps/web/public/scanner-decoder, apps/web/app/(dashboard)/booth
- summary: Camera scanner that works on a flaky venue network: roster download, IndexedDB queue, 10 s timeout and retry, 'Needs attention' list, scans timestamped at scan time, DUPLICATE and TICKET_VOID answers, atomic check-in with capacity locking, attendance locked after the +3 gate with a Super Admin override that needs a reason. Self-hosted WASM barcode decoder (barcode-detector) with CDN fallback. Booth lead scan reuses it.
- interface: POST /api/delegates/checkin returning SUCCESS/DUPLICATE/TICKET_VOID/NOT_FOUND/LOCKED/ERROR; scanner client with queue.
- external: barcode-detector ^3.2.2, service worker public/sw.js, Permissions-Policy camera
- parameterise: Entity (ticket, member) and lock rules as hooks.
- evidence: check-in.spec.ts, scanner-camera.spec.ts, booth-scanner.spec.ts; PRD AC3.x criteria.

## rolo / floating-glass-bottom-nav-shell  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Floating frosted bottom navigation + shell route
- paths: lib/core/widgets/app_bottom_nav.dart, lib/app/app_shell.dart, lib/app/router.dart
- summary: 5-tab floating pill nav (64 high, blur 12, 90% surface, active accent icon + label + animated dot, raised centre action) on a go_router ShellRoute with NoTransitionPage tab routes and extendBody; route-prefix-based active index. Dark-locked colours and no semantics.
- interface: AppBottomNav({currentIndex, onTap}), AppShell({child}), appRouter ShellRoute
- external: go_router ^14.8.1, phosphor_flutter ^2.1.0
- parameterise: Drive items from a config list (icon, label, route, optional centre action) instead of 5 hard-coded entries; use InkWell/NavigationBar semantics and tooltips; theme colours for light mode; add responsive rail/sidebar variant for tablet/desktop; centre-action icon/label should match its meaning.
- evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03). Tabs consistent on all main screens (a stated invariant). No tests (repo has no test/ dir).

## tcktng / site-header-nav  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Sticky site header with desktop nav and mobile menu
- paths: src/components/Header.tsx
- summary: Sticky z-50 header with blur(24px) saturate(200%) over rgba(7,7,17,0.75); desktop nav with active pill (bg-brand-500/15 text-brand-300) and accent underline; mobile dropdown; hides on /embed; gradient CTA. Fetches /api/me on every pathname change.
- interface: <Header />
- external: usePathname, /api/me
- parameterise: Nav items as config; share auth state via a provider instead of per-component fetches.
- evidence: Root of every public page.

## tcktng / site-footer-legal-payments  [experience]  reuse=3 maturity=4 coupling=medium effort=S
- name: Footer with legal links and payment badges
- paths: src/components/Footer.tsx, src/components/PaymentBadges.tsx, src/assets/payments
- summary: Four-column footer with accent hairline, legal hub links, payment-method badges (server component, PNG assets), 'Made in Bangalore, India'. Uses new Date().getFullYear() in a client component.
- interface: <Footer payments={<PaymentBadges />} /> (client Footer takes the server-rendered badges as a slot prop).
- external: 
- parameterise: Columns from config; compute the year on the server.
- evidence: Every public page.

## vep / session-bar-user-chip  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: SessionBar: who is signed in + sign out with hard reload
- paths: apps/web/src/components/session-bar.tsx
- summary: Shows avatar, name and role list from /api/auth/me and a Sign out button; re-checks on a custom window event (vep:auth-changed) and on tab visibilitychange; sign-out does a full page reload because consoles hold fetched data in memory on shared machines.
- interface: default SessionBar; SESSION_EVENT; announceSignIn()
- external: lucide-react
- parameterise: Take me-endpoint and logout path as props; menu with profile/theme for richer apps.
- evidence: Rationale for hard reload documented from a real shared-machine concern.

## vep / next-runtime-api-proxy  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Next catch-all runtime proxy to the API with cookie passthrough
- paths: apps/web/src/app/api/[...path]/route.ts, apps/web/src/app/verify/[id]/route.ts
- summary: Route handler forwards content-type, accept, authorization, cookie, x-sso-subject, x-admin-key to API_URL read per request, passes set-cookie back, returns a JSON 502 with a plain-language detail when the API is down, force-dynamic.
- interface: GET/POST/PATCH/PUT/DELETE proxy; env API_URL
- external: env API_URL, next/server
- parameterise: Header allow-list from config; stream request bodies; drop dev-only x-sso-subject forwarding in production.
- evidence: Comment documents why build-time rewrites were abandoned.

## web-dashboard / vanilla-spa-shell-strict-csp  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Vanilla JS SPA shell under strict CSP
- paths: dashboard/app.js, dashboard/index.html, dashboard/styles.css, dashboard/login.html, dashboard/login.js, dashboard/favicon.svg
- summary: A 25,622-line hash-routed single-page app with no framework or bundler, served with script-src self, honest empty states and role-scoped views, plus 9,216 lines of CSS. UI patterns belong to the experience lens; recorded here as the platform's front-end shell.
- interface: Static assets served by express.static; calls the /api surface listed in API.md
- external: fonts self-hosted under /fonts
- parameterise: Split app.js into modules before reuse.
- evidence: Covered by the Playwright UI test; contents not read by this survey.

## legalflow / pwa-shell-manifest-sw  [platform]  reuse=5 maturity=2 coupling=low effort=S
- name: PWA shell (manifest + service worker + registration)
- paths: static/manifest.json, static/sw.js (22 lines), static/index.html (L7 manifest link, L91 registration)
- summary: Installable PWA: manifest (standalone, theme/background colours, 192/512 icons), service worker with install-time precache of ['/', style.css, app.js], activate cleanup of old caches, and a cache-first GET handler that bypasses /api/. Gotchas: icon-192.png and icon-512.png are referenced but not in the repo (no png in git ls-files). Cache-first with fixed CACHE name 'legalflow-v1' and unversioned URLs means returning users keep stale app.js, style.css and '/' until the name is bumped. No offline fallback page; no Push API or IndexedDB although findings.md lists both as PWA requirements.
- interface: navigator.serviceWorker.register('/static/sw.js'); manifest at /static/manifest.json
- external: browser Service Worker / Cache API
- parameterise: App name/colours/icons; asset list from build manifest; versioned cache name (build hash); stale-while-revalidate for shell; offline page.
- evidence: No tests; installability never recorded as verified (task_plan.md: 'Final PWA verification' unchecked).

## dd / announcement-marquee-bar  [experience]  reuse=3 maturity=3 coupling=low effort=S
- name: Fixed announcement ticker (CSS marquee with duplicated aria-hidden track)
- paths: index.html:60 (#dd-announcement-bar), styles.css:42-56 (.dd-marquee-track, marqueeScroll)
- summary: 30px fixed bar, rust background, white 12px/700 uppercase tracking 0.1em links separated by bullets; content duplicated (second copy aria-hidden) and translated -50% over 25s linear infinite for a seamless loop; hover pauses; a 30px spacer div pushes content down. Links open the ticketing page in a new tab.
- interface: Markup contract: .dd-marquee-track > 2 identical groups; CSS var for duration recommended
- external: 
- parameterise: Accept an array of messages + href, speed, tone (brand/ink); add reduced-motion and a visible pause button.
- evidence: Renders and animates in Chromium (screenshots 01 and 05). No reduced-motion override and no pause control for keyboard users.

## dd / sticky-app-header-dark  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Dark sticky app header with brand tile, mono subtitle and action buttons
- paths: exhibitors.html:69-111
- summary: Top strip (rust, 12px tracking-wider: left date, centre pulsing gold dot + message, right 'Exit to Home' link) above a sticky z-40 header: bg #171717/95 with backdrop-blur-md and border-b #262626; brand tile = 32px rust circle 'DD' + 'DESIGN DEMOCRACY' Uncut Sans 700 + 10px mono 'Directory' chip + 11px mono subtitle; right side Export CSV (secondary) and Back to Main Site (rust) buttons. max-w-7xl, px-4 sm:px-6 lg:px-8.
- interface: Static markup; hard-coded copy
- external: Tailwind CDN
- parameterise: Props: brand {mark, name, badge, subtitle}, actions[], strip message; compute sticky offsets from header height (CSS var).
- evidence: Screenshots 02 to 04 and 06. At 390px the brand text wraps and the Directory chip overlaps the subtitle. Header measures 79.5px but the controls bar below is hard-coded sticky top-[61px], so 18.5px of the controls are hidden under the header while scrolled.

## clinicos / pwa-service-worker  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: Minimal PWA service worker (network-first, API bypass)
- paths: frontend/public/sw.js, frontend/src/main.jsx
- summary: Cache clinicos-static-cache-v1, network-first strategy, bypasses /api/ and socket.io, precaches '/', '/index.html', '/favicon.svg'; registered in main.jsx. No web app manifest, so it is not installable.
- interface: Registered from main.jsx on load; cache name constant at top of sw.js.
- external: 
- parameterise: Add manifest.webmanifest and icons, versioned cache name from build hash, offline fallback page, update-available prompt.
- evidence: File read; findings.md lesson 13 explains the API/socket bypass.

## dd / fullscreen-menu-drawer  [experience]  reuse=4 maturity=2 coupling=low effort=M
- name: Full-width slide-down menu drawer with Esc/backdrop close and inert toggling
- paths: index.html:82 (#dd-menu-drawer), app.js:37-85, styles.css:98-109
- summary: role=dialog aria-modal drawer, top:30px, max-height calc(100vh - 30px), white panel with large logo, MENU/close toggle and a content slot; open sets .is-open (translateY(0), opacity 1, visibility visible, shadow 0 20px 40px rgba(0,0,0,.15)), aria-hidden false, removes inert, locks body scroll; closes on Esc, on backdrop click and via close button.
- interface: Hooks: #dd-menu-drawer, #menu-close-btn, button[aria-label='Open menu']
- external: 
- parameterise: Generic Drawer({side, trapFocus, restoreFocus}) driven by data-attributes; links rendered from a nav config; use visibility with delayed close only.
- evidence: Probed: the content slot is permanently a 'Loading menu...' spinner (w/h 40px, border-4 #2C2C2C, border-t-transparent, animate-spin) with zero navigation links, so the menu is empty. Inline 'visibility .4s steps(1)' keeps the drawer invisible for the whole 400ms slide-in (visible only at 450ms), fo…

## legalflow / spa-api-client-session-shell  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Vanilla-JS API client + session + navigation core
- paths: static/app.js (API L2-27, App core L29-133, toast L744-751, debouncedSearch L311-314), static/index.html (screens, modal, toast container)
- summary: Dependency-free front-end core: API.request wrapper (Bearer token, JSON or FormData, 401 triggers logout, server detail becomes Error.message), localStorage session (lf_token, lf_user), role-based nav visibility via CSS classes, page switcher, modal and toast primitives; page loaders attached as App.loadX. Gotchas: No output escaping anywhere: server data (case titles, notes, names) is interpolated into innerHTML, giving stored XSS, and the JWT sits in localStorage. Inline onclick handlers with interpolated ids; the 829-line file is four concatenated 'Part N' blocks sharing a global App. No U…
- interface: API.get/post/put/delete/postForm; App.init/setSession/logout/showApp/navigate/openModal/closeModal; toast(msg, type)
- external: browser fetch/localStorage
- parameterise: Escape helper or a template library; hash router; token storage strategy; role-to-nav map from config; retire globals.
- evidence: Used in local dev; no tests.

## mrko / top-header-bar  [experience]  reuse=4 maturity=2 coupling=medium effort=M
- name: Top header bar
- paths: agency-os/src/components/layout/Header.tsx
- summary: h-16 glass header: mobile hamburger and page title (pageTitles map covers only 15 routes), search trigger with Cmd+K hint, notifications, theme toggle (Sun amber-400 / Moon), profile dropdown (Account Settings, Sign Out).
- interface: 
- external: 
- parameterise: Split into Header, PageTitle (from route metadata), UserMenu, ThemeToggle; use a shared Popover primitive instead of the per-component mousedown click-outside listeners (Header, QuickActions, chat, settings); fallback title from segment.
- evidence: 692-line file combining five features.

## mrko / pwa-manifest-offline  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: PWA manifest and offline caching
- paths: agency-os/public/manifest.json, agency-os/next.config.js, agency-os/public/icons/icon-192.png, agency-os/public/icons/icon-512.png, agency-os/src/app/layout.tsx
- summary: Standalone PWA manifest (background #0f0f1a, theme #6366f1, portrait, maskable icons, shortcuts to CRM/Proposals/Deliverables) with next-pwa 5.6 and a NetworkFirst runtime rule for all https requests (200 entries, 24 h). sw.js and workbox-*.js are committed build artefacts.
- interface: 
- external: next-pwa 5.6
- parameterise: Real brand icons, theme_color from the brand token (indigo #6366f1 is not the brand), exclude /api and auth routes from caching (current rule can serve stale data), do not commit generated sw.js.
- evidence: Icons are 412 B and 1495 B flat squares.

## rolo / flutter-dio-api-client  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Flutter Dio API client with persisted base URL and secure token
- paths: lib/core/api/api_client.dart, lib/core/api/api.dart
- summary: Dio wrapper: 15 s connect / 30 s receive timeouts, Bearer interceptor, base URL persisted in SharedPreferences with an HTTPS-only guard (allows localhost and 10.0.2.2), token in flutter_secure_storage, typed endpoint methods (contacts, lists, sync, accounts, enrich, notion) and ApiResponse{success,data,error,statusCode} with getData<T>() that unwraps {success,data}.
- interface: ApiClient.init(), setBaseUrl(url), setAuthToken(token), get/post/put/delete wrappers, ApiResponse.
- external: dio 5.9.1, shared_preferences 2.5.4, flutter_secure_storage 10.0.0
- parameterise: Base URL and defaults from --dart-define; endpoint table generated from an OpenAPI/route manifest; refresh-token interceptor with 401 retry. GOTCHAS: onError resolves fake 200 responses for /auth/accounts, /enrich, /sync/google, /auth/link, /notion (delete this); _get/_post treat a DioException with status 200 as success; default base URL 'https://api.rolo.app' has no /api prefix while routes liv…
- evidence: Used by repository, sync queue and settings. Contains a large mock-backend fallback in onError (see Not reusable). No tests. Tests: None.

## clinicos / patient-mobile-frame-shell  [experience]  reuse=3 maturity=2 coupling=high effort=M
- name: Patient mobile portal shell (400px frame, care-circle switcher, 7-tab bottom nav)
- paths: frontend/src/pages/patient/PatientApp.jsx
- summary: Mobile-first portal rendered inside max-w-[400px] h-screen: sticky header with initials avatar and horizontal care-circle chips, segmented sub-tabs (bg-slate-100 p-1 rounded-xl), AnimatePresence tab content, absolute bottom nav with 7 tabs at 9px labels, bottom-sheet modals (rounded-t-3xl, items-end sm:items-center). 4781-line single file.
- interface: Single page component with internal tab state; no extracted subcomponents.
- external: framer-motion, lucide-react, react-query hooks
- parameterise: Extract MobileShell (header, switcher slot, 5-tab max bottom nav, safe-area padding), SegmentedControl and BottomSheet; remove fixed 400px frame on real phones.
- evidence: Read in slices only; 7 tabs and 9px labels verified in code; hard-coded 'Good Morning,' greeting; h-screen without dvh or safe-area.

## edubuddy / user-switcher-menu  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: User/actor switcher dropdown
- paths: src/components/layout/shell.tsx, src/app/api/actor/route.ts
- summary: Top-bar account button (initials chip, name, role, chevron; name hidden below sm) opening a 340px popover listing users with role, campus and a one-line description; selection is a plain HTML form POST to /api/actor with a 303 redirect back (works without JS).
- interface: <ActorSwitcher actor actors/>; POST /api/actor (formData userId).
- external: lucide-react ^1.31.0, next ^16.3.1
- parameterise: Rebuild on a Radix/Headless popover with focus management; add sign-out, profile and tenant (campus) switcher; keep the no-JS form-post pattern for the demo-role switcher.
- evidence: Works in the live run (role switch to Class Teacher re-scoped the page, screenshot exp-05). Escape does not close it (aria-expanded stays true), the first Tab stop is the invisible full-viewport 'Close' button, no role=menu or arrow-key navigation.

## mrko / next-pwa-setup  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: next-pwa installable app setup
- paths: agency-os/next.config.js, agency-os/public/manifest.json, agency-os/public/sw.js, agency-os/public/workbox-cb477421.js, agency-os/public/icons
- summary: next-pwa wrapper with NetworkFirst caching of every http(s) request (cache agency-os-cache, 200 entries, 24 h), manifest with theme color #6366f1, committed generated service worker.
- interface: withPWA(nextConfig); manifest.json.
- external: next-pwa@5.6.0
- parameterise: Exclude /api/**, do not commit generated workers, fix icons and theme.
- evidence: Cache-all regex also caches authenticated API GETs; generated files committed.

## mrko / quick-add-fab  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: Quick Add floating action menu
- paths: agency-os/src/components/layout/QuickActions.tsx
- summary: Bottom-right FAB (gradient #6366f1 to #8b5cf6) opening a menu of 7 create actions (Proposal, Client, Invoice, Activity, Deliverable, Lead, Shoot, each routing with ?new=1), toggled with Cmd/Ctrl+/. Single-letter hints (P C I A D L S) are display only.
- interface: 
- external: 
- parameterise: Take actions from config; bind the displayed letter shortcuts or remove them; hide on mobile screens where it overlaps content; use brand gradient tokens (FAB uses indigo, not brand).
- evidence: Overlaps dashboard content in screenshots; code comment says Ctrl+K but binds Ctrl+/.

## vep / expo-mobile-scaffold  [platform]  reuse=2 maturity=1 coupling=low effort=S
- name: Expo mobile chat scaffold
- paths: apps/mobile/App.tsx, apps/mobile/app.json, apps/mobile/package.json, apps/mobile/README.md
- summary: Minimal Expo 53 and React Native 0.79 chat screen kept outside the pnpm workspace on purpose. The offline cache is marked as landing later. Not a usable base yet.
- interface: App.tsx
- external: expo, react-native
- parameterise: Almost everything; use a fresh Expo template.
- evidence: none

## vep / mobile-rn-chat-scaffold  [experience]  reuse=2 maturity=1 coupling=medium effort=M
- name: Expo React Native tutor chat scaffold
- paths: apps/mobile/App.tsx, apps/mobile/app.json, apps/mobile/README.md
- summary: Single-screen chat (89 lines): SafeAreaView, ScrollView log, 44px TextInput + Ask Pressable, StyleSheet using Tailwind stone greys (#fafaf9, #1c1917, #d6d3d1) with no brand colour; offline copy stub; kept outside the pnpm workspace.
- interface: App(); EXPO_PUBLIC_API_URL
- external: expo ~53.0, react-native 0.79.2, react 19.0.0, expo-status-bar ~2.2.0
- parameterise: Shared tokens package (JSON) consumed by Tailwind and React Native StyleSheet; navigation, offline cache, accessibility roles.
- evidence: README says offline cache layer is future work; no tests.
