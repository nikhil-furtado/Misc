# layout-page-template  (112 modules in 23 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## getfit / page-header-body-greeting  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: PageHeader / PageBody scaffold and greeting header
- paths: src/components/shell/PageHeader.tsx, src/ui/PageGreeting.tsx, src/ui/SectionHeader.tsx
- summary: Standard page chrome: one h1, optional description and one primary action; PageBody centres content at max 100rem with px-4/6/8 gutters and space-y-8 sections.
- interface: <PageHeader title description action>, <PageBody>, <PageGreeting>
- external: 
- parameterise: 
- evidence: 

## cohost / auth-split-screen-pages  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Split-screen auth pages
- paths: app/(auth)/login/page.tsx, app/(auth)/signup/page.tsx, app/(auth)/forgot-password/page.tsx, app/(auth)/reset-password/page.tsx, app/verify-email/page.tsx
- summary: Left 45% photo panel with gradient and live-activity mock, right form column (max-w-md), spinner button, role=alert errors, safeRedirectPath. Also forgot/reset and verify-email screens.
- interface: Route pages; shared form markup duplicated between login and signup
- external: next-auth, lucide-react, images.unsplash.com
- parameterise: Panel imagery and copy, provider buttons, redirect allow-list; extract an <AuthShell>.
- evidence: Screenshotted (login-desktop.jpg); audit UI-desktop-31g trust row wraps awkwardly at 1280px, confirmed.

## cohost / error-and-404-pages  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Error, global-error and not-found pages
- paths: app/error.tsx, app/global-error.tsx, app/not-found.tsx, app/blog/error.tsx, app/embed/not-found.tsx, app/cleaner/[token]/not-found.tsx
- summary: Amber icon-tile error page with Try again, Back and digest reference; giant 404 watermark (text-[9rem] text-gray-100); inline-styled global-error that works without Tailwind; minimal embed and cleaner not-found variants.
- interface: Next.js error/not-found conventions
- external: lucide-react
- parameterise: Brand colour, copy, support link.
- evidence: The 404 page was rendered in the scratch dev server and screenshotted (not-found.jpg); other variants read from source. Raw exception text is never shown.

## edubuddy / page-header  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: PageHeader (eyebrow, h1, subtitle, actions)
- paths: src/components/ui/index.tsx
- summary: Page title block: optional 12px uppercase eyebrow (school and academic year), h1 22px/600/32px with -0.01em tracking, subtitle 14px/24px max-w-3xl ink-2, and a right-aligned actions slot; flex-wrap so actions drop below on narrow screens.
- interface: PageHeader({title, subtitle?, eyebrow?, actions?}).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Add breadcrumbs slot, status pill slot and sticky variant; the eyebrow convention (tenant · period) becomes a prop contract.
- evidence: First element on all three pages; wraps correctly at 390px (screenshot of /fees).

## evntx / page-structure-primitives  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Page structure primitives
- paths: packages/ui/src/components/section.tsx, packages/ui/src/components/page-header.tsx, packages/ui/src/components/description-list.tsx, packages/ui/src/components/card.tsx, apps/web/src/components/layout.tsx
- summary: Section (2px datum rule, 40px header, mono index that doubles as a 1-9 jump key), PageHeader with a crumb sink to the top bar, DescriptionList, DetailGrid (fluid plus 20/21rem rail), Stack and MetaItem.
- interface: Section({index,title,meta,action}), PageHeader({title,description,actions}), PageCrumbsProvider, DetailGrid
- external: 
- parameterise: Token file only.
- evidence: Every page is composed from these; DESIGN.md section 11 patterns.

## getfit / error-loading-notfound-templates  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: error.tsx, loading.tsx, not-found.tsx page templates
- paths: src/app/(console)/error.tsx, src/app/(console)/loading.tsx, src/app/(console)/not-found.tsx
- summary: Route-level boundary pages that name the problem and the recovery, keep the shell, and use PageSkeleton during loading.
- interface: 
- external: 
- parameterise: 
- evidence: 

## gmblr / two-column-detail-and-context-rail-layout  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Page-title block, two-column detail grid, panels and context rail
- paths: src/styles.css:393-409, src/styles.css:489-493, src/styles.css:1090-1126, src/styles.css:1597-1755, src/App.tsx:690-957, src/App.tsx:959-1050, src/App.tsx:1137-1243
- summary: The page recipe used by 7 screens: .page-title (h1 + lede + optional primary CTA and mode toggle, wraps; lede hidden and CTA promoted full-width on phones), .detail-grid (1.25fr/1fr, one column at <=1000), .panel (white, 1px line, radius 12, padding 30/24/20), and a 270-310px context rail (.race-layout) that moves under the main column and becomes two columns then one.
- interface: .page-title, .detail-grid, .panel, .race-layout, .context-rail
- external: 
- parameterise: Express as <PageHeader/>, <TwoColumn/>, <Panel/>, <Rail/> with container queries; token the breakpoints.
- evidence: All 8 demo screens verified at 1440/390/320 with 0 axe violations.

## harness / page-frame-op-pattern  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Operations page frame (.op, .op-head, .op-grid with container queries)
- paths: src/styles/app.css
- summary: Page template: container-type inline-size, max-width 1560px, header with eyebrow square, h1, 78ch lede and action cluster over a hairline, 1.5fr/1fr and halves grids that collapse at a container width of 980px.
- interface: classes .op .op--center .op-head .op-head__titles .op-head__eyebrow .op-head__lede .op-head__actions .op-grid .op-grid--2 .op-grid--halves
- external: 
- parameterise: Extract from the 2480-line app.css into its own file.
- evidence: used by Home, Work, Needs You, Job pages

## isw / app-shell-nav-layout  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Dashboard shell: sidebar, topbar, role-aware nav, skeletons and error pages
- paths: apps/web/components/shell, apps/web/lib/nav-config.ts, apps/web/app/(dashboard)/layout.tsx, apps/web/app/error.tsx, apps/web/app/global-error.tsx, apps/web/app/forbidden.tsx, apps/web/app/not-found.tsx, apps/web/app/(dashboard)/loading.tsx
- summary: Shell chrome with role-filtered nav config, command palette hook, edition-not-found state, page skeletons and the forbidden, error and not-found pages.
- interface: ShellChrome, Sidebar, Topbar, NAV_CONFIG with required roles per item.
- external: lucide-react, @isw/ui
- parameterise: Nav items from module manifests.
- evidence: Used by every console page; a11y Playwright project covers key pages. Design details belong to the design lens.

## isw / ui-page-header  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: PageHeader
- paths: packages/ui/src/components/page-header.tsx
- summary: Page title block: eyebrow, breadcrumb, h1 at 24px/32 semibold, description, primary action (one per screen), secondary actions and optional tabs row.
- interface: <PageHeader eyebrow title description breadcrumb primaryAction secondary tabs/>
- external: 
- parameterise: None.
- evidence: First child of every dashboard page template.

## isw / site-marketing-shell  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Marketing site shell (header, mobile nav, footer, skip link)
- paths: apps/site/app/layout.tsx, apps/site/src/components/layout/site-header.tsx, apps/site/src/components/layout/mobile-nav.tsx, apps/site/src/components/layout/site-footer.tsx
- summary: Skip-to-content link, 92px header with eight nav links, an external member-app link and a 3px tricolor rule, mobile nav (Escape closes, aria-expanded), four-column footer whose links are min-h-11, themeColor #101820 and main#main landmark.
- interface: RootLayout, SiteHeader, MobileNav, SiteFooter
- external: next/font (IBM Plex Sans, Bricolage Grotesque)
- parameterise: Nav list, footer columns, brand rule, fonts.
- evidence: Axe audit of every page; skip-link and landmark checks in a11y.spec.ts.

## nitksaa / public-surface-layout-shell  [experience]  reuse=4 maturity=5 coupling=low effort=S
- name: Public (no-account) layout shell
- paths: src/app/(public)/layout.tsx, src/app/b/[token]/layout.tsx, src/components/public/masthead.tsx, src/components/public/styles.ts
- summary: Layout for login-free pages: .public-surface wrapper, skip link, PublicMasthead, single column max-w-[42rem] px-5 sm:px-6, footer reassurance paragraph ('You never need an account or a password here...'). Documented rule: no loading.tsx under public routes because a Suspense fallback can stick on no-JS or old Android browsers.
- interface: export default function PublicLayout({children})
- external: 
- parameterise: 
- evidence: 12/12 public surfaces axe-clean, works with JS off

## nitksaa / auth-screen-templates  [experience]  reuse=4 maturity=5 coupling=medium effort=S
- name: Passwordless sign-in screen set
- paths: src/app/(auth)/layout.tsx, src/app/(auth)/login/page.tsx, src/app/(auth)/login/sent/page.tsx, src/app/(auth)/login/link-expired/page.tsx, src/app/(auth)/login/sign-in-form.tsx
- summary: Centred max-w-[26rem] column: Wordmark, h1, Alerts for signed-out and returnTo, one email input (h-11), no-password copy ('15-minute single-use link'), a check-your-inbox page (MailCheck icon, wording that never reveals whether the address exists) and an expired-link page; dev-mode panel shows the link locally.
- interface: login, login/sent, login/link-expired routes
- external: 
- parameterise: Pair with the auth-identity module of the platform lens.
- evidence: /login is in the internal a11y scan (tests/a11y/internal-screens.spec.ts); the D21 contrast defect was found on /login and /settings

## nitksaa / error-empty-forbidden-screen-set  [experience]  reuse=4 maturity=5 coupling=low effort=S
- name: Error, not-found, forbidden and intake-unavailable screens
- paths: src/app/error.tsx, src/app/not-found.tsx, src/app/(app)/forbidden/page.tsx, src/app/(public)/submit/error.tsx, src/app/(public)/submit/unavailable/page.tsx, src/components/public/intake-unavailable.tsx
- summary: Calm, specific failure screens: 'Something went wrong on our side' with Try again, Back to dashboard and a digest reference in mono; 'There is nothing at this address' (Compass icon); a forbidden page that names the user's role, says in plain words what permission was needed and lists what they CAN open as link cards; a static 'We are back shortly' page with no refresh.
- interface: app/error.tsx, app/not-found.tsx, (app)/forbidden/page.tsx
- external: 
- parameterise: 
- evidence: tests/unit/public/degraded.test.tsx

## picasso / route-state-templates  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Not-found, error and loading templates
- paths: src/app/not-found.tsx, src/app/error.tsx, src/app/b/[brandSlug]/error.tsx, src/app/b/[brandSlug]/not-found.tsx, src/app/b/[brandSlug]/loading.tsx, src/components/shell/brand-not-found.tsx, src/components/cost/cost-skeletons.tsx, src/components/ops/ops-skeletons.tsx, src/components/settings/settings-skeletons.tsx
- summary: Route-state set built on EmptyState and ErrorState: 404 with a way back, error with a reference digest, an anti-oracle not-found, and per-surface skeleton files matching each page's shape. 27 loading, 5 error and 7 not-found files across the route tree.
- interface: Next.js app-router conventions (not-found.tsx, error.tsx, loading.tsx)
- external: 
- parameterise: Copy text; add a shared page-skeleton primitive (none exists today).
- evidence: Rendered 404 (shots not saved); e2e coverage in surfaces.spec.ts.

## planet-group / hero-card-page-header  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Hero card page header with KPI grid
- paths: apps/site/src/styles/brisk.css, apps/site/src/components/RegistryHub.astro, apps/site/src/pages/guides/index.astro, apps/site/src/pages/events/index.astro, apps/site/src/pages/directory/index.astro, apps/site/src/pages/404.astro
- summary: Two-column bordered hero (sticker + H1 + muted lead on the left, 2x2 KPI tiles on the right) with a crumb row above. The common head of every index page; collapses to one column at 960px.
- interface: .b-hero-card > div(.b-sticker .b-h1 .b-sub) + .b-kpis
- external: 
- parameterise: Slot-based component (eyebrow, title, lead, actions, stats).
- evidence: Identical structure reused on 5 page types (registry hub, guides, events, directory, 404).

## stridez / page-scaffold-header-section  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Page scaffold: PageHeader, Section, Prose
- paths: src/components/shell/page-header.tsx, src/components/shell/section.tsx, src/components/shell/prose.tsx, src/components/ui/prose.tsx, src/components/ui/section-heading.tsx
- summary: PageHeader with eyebrow, display title, standfirst, meta <dl> with <time> and actions; Section with width content (720), feature (1200), wide (1120), full and spacing none/tight/default/loose; Prose caps measure; typographic Prose styles live in ui/.
- interface: PageHeader({eyebrow,title,standfirst,meta,actions}), Section({width,space}), Prose.
- external: 
- parameterise: Merge the two Prose components; fix the content-wide versus content-feature ordering.
- evidence: Used on every route; live probe: no horizontal overflow at 1280, 412, 390.

## content-machine / cm-approval-inbox  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Approval inbox with keyboard triage and undo
- paths: dashboard/src/pages/review/, dashboard/src/lib/review.js, dashboard/src/styles/pages.css
- summary: List-plus-detail review queue with roving focus, j/k/a/r/e keys, 10 second undo toasts, bulk approve, send-back with reason, sticky action bar that raises toast clearance, and an 'invented details' hold for risky claims. Two gates (idea then finished copy).
- interface: 
- external: 
- parameterise: Decision verbs, gate names, reason options, domain nouns.
- evidence: decisions.js and ReviewPage.jsx read; UNDO_MS constant; body:has(.inbox__actions) toast offset.

## content-machine / cm-settings-layout  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Settings page template
- paths: dashboard/src/pages/settings/SettingsPage.jsx, dashboard/src/styles/pages.css
- summary: Two-column settings layout (220px section nav plus sections), nested rows, Appearance segmented control (System/Light/Dark), Shortcuts table with Kbd chords, actor-name card.
- interface: 
- external: 
- parameterise: Section registry.
- evidence: Nine sections read; screenshot saved.

## evntx / client-portal-template  [experience]  reuse=4 maturity=4 coupling=high effort=M
- name: Tenant-branded external portal template
- paths: apps/web/src/app/portal/layout.tsx, apps/web/src/app/portal/[token], apps/web/src/components/portal
- summary: Shell-less, mobile-first page for external approvers: --portal-brand white-label colour, document frame, tabs, ConsequenceList (When you approve), privacy banner, sticky decision bar with safe-area padding, and friendly link-state screens with a mono state code.
- interface: PortalView, LinkState, brand variable
- external: 
- parameterise: Document slot, decision actions, brand variable and copy.
- evidence: portal.spec.ts e2e and axe check; PRD requires 360px usability.

## getfit / view-model-layer  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Server view-model layer and enforced layering
- paths: src/server/views, docs/ARCHITECTURE.md
- summary: Dependency direction app to components to server/views to modules to server to lib; components import neither modules nor server and receive view models with money as a paise string; ui imports only lib. 17 view builders under src/server/views shape module data per page.
- interface: one view builder per page returning serialisable props
- external: 
- parameterise: Add an import-boundary lint (eslint no-restricted-imports) to enforce the layer table; eslint.config.mjs has no restricted-import rule, so the layering is held only by convention and the source-reading tests.
- evidence: attendance.test.ts, billing.test.ts, checklist.test.ts, commission.test.ts, dashboard.test.ts, reports.guardrails.test.ts, staff.test.ts under src/server/views.

## getfit / auth-card-signin-page  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Sign-in card page (OTP + passkey)
- paths: src/app/signin/page.tsx, src/app/signin/SignInForm.tsx, src/app/signin/error.tsx, src/app/signin/loading.tsx
- summary: Centred 28rem card with a +91 mobile field, a primary Send code, an or rule, a secondary passkey button and a quieter demo-mode note. Never reveals whether a number is registered.
- interface: 
- external: 
- parameterise: Replace OTP and passkey server actions; keep the layout and copy rules.
- evidence: auth.spec.ts e2e.

## gmblr / card-with-status-strip-and-footer  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Card with heading, status strip and footer
- paths: src/styles.css:494-558, src/styles.css:727-743, src/research.css:420-458, src/research.css:1054-1059, src/App.tsx:753-851
- summary: Primary content card: radius 14 (demo) / 20 (desk), header row (number badge or eyebrow + h2 + meta + status chip), a full-width status strip beneath it (neutral, or amber when blocked/offline) with a 'follow' toggle label on the right, body, and a footer with a 44px help icon button.
- interface: .race-card, .race-heading, .race-status[.warning], .race-card-footer
- external: 
- parameterise: Generic <Card header status footer/>; reconcile the two radii.
- evidence: The main composite on both surfaces.

## gmblr / desk-page-template-header-title-controls  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Public page template: header, eyebrow title, notice, controls, jump nav, footer
- paths: src/research.css:50-125, src/research.css:140-200, src/research.css:368-373, src/research.css:1080-1093, src/research.css:1094-1200, src/ResearchView.tsx:389-495, src/ResearchView.tsx:649-653
- summary: Single-column responsive page: white header with wordmark + tagline + a nav (current 'Race desk' label and one link to the demo), max-width 1220px main, uppercase eyebrow above a bold sentence h1 and a muted lede, info notice, status bar, control row (Refresh button + native details), sidebar-or-strip list plus card, footer with the site notice. On phones the title shrinks, the lede and decorative icon are hidden so the content is on the first screen.
- interface: .research-header, .research-main, .research-title, .research-eyebrow, .research-controls, .research-footer
- external: 
- parameterise: Template with slots (eyebrow, title, lede, notice, controls, content, footer); unify with the demo shell.
- evidence: Launch audit: 'the race on or near the first screen; a desk about 21% shorter'.

## isw / auth-split-layout  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Auth split layout and login forms
- paths: apps/web/app/(auth)/layout.tsx, apps/web/components/auth/login-form.tsx, apps/club/src/components/layout/auth-split-shell.tsx, apps/club/src/components/auth/login-form.tsx, apps/club/src/components/auth/sign-in-errors.ts
- summary: Two-panel sign-in: navy brand panel with dot pattern and blurred orbs beside a paper form panel (lg grid-cols-[1.05fr_1fr]); the club version collapses the photo panel to a banner. Login forms offer magic link, optional Google, and a demo passcode; errors map to plain-language messages and the confirmation is enumeration-safe.
- interface: AuthSplitShell, LoginForm, signInErrorMessage(error, code)
- external: next-auth 5.0.0-beta.32
- parameterise: Headline copy, panel art, providers list.
- evidence: signInErrorMessage mapping; e2e login and signin-link specs in apps/club/e2e.

## isw / console-page-templates  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Console page templates (page, list, detail, loading, forbidden, not-found)
- paths: apps/web/components/shell/page-skeleton.tsx, apps/web/components/shell/edition-not-found.tsx, apps/web/app/(dashboard)/forbidden.tsx, apps/web/app/(dashboard)/leads/(list)/page.tsx, apps/web/app/(dashboard)/leadership/page.tsx
- summary: The repeated page recipe: requireRole() at the top, <div className='pb-16'><PageHeader/><div className='px-6 py-6'>...; list pages read filters and page from searchParams and render DataTable plus Pagination; loading.tsx re-exports PageSkeleton (role=status, aria-busy) with a documented rule about where loading.tsx may live so 404s stay real.
- interface: PageSkeleton, EditionNotFound({module, href}), forbidden.tsx convention
- external: 
- parameterise: requireRole and role enum.
- evidence: Pattern repeated across 20+ route groups under apps/web/app/(dashboard).

## isw / club-site-shell  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Member-app shell (transparent-over-hero header, navy footer)
- paths: apps/club/src/components/layout/site-header.tsx, apps/club/src/components/layout/site-footer.tsx, apps/club/app/layout.tsx
- summary: Sticky h-20 header that is transparent over the hero on / until scrolled 48px, avatar dropdown, 44px mobile tap targets; navy footer with min-h-11 links, tricolor 2px rule, legal nav and white/55 text chosen for AA; title template '%s · ISW Club'.
- interface: SiteHeader, SiteFooter
- external: next-auth
- parameterise: Nav, legal links, brand.
- evidence: Landing and legal e2e specs.

## nitksaa / three-pane-review-desk-template  [experience]  reuse=4 maturity=4 coupling=high effort=M
- name: Three-pane review desk (filters | list | detail)
- paths: src/app/(app)/queue/queue-screen.tsx, src/components/queue/queue-list.tsx, src/components/queue/review-pane.tsx, src/components/queue/filter-rail.tsx
- summary: Master-detail desk: filter rail lg:w-64, list lg:w-[24rem], detail flex-1; below lg the panes stack and the detail replaces the list when a row is selected; selection, filters and page live in the URL so every row is an address. Cramped at 1440px (screenshot 04).
- interface: <ReviewDesk filters list detail selectedId/>
- external: 
- parameterise: Make pane widths props, and collapse the filter rail to a popover under xl.
- evidence: screenshot 04; tests/unit/queue/queue-list.test.tsx, queue-screen.test.ts, review-pane.test.tsx

## nitksaa / confirmation-receipt-pages  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Confirmation and status-lookup pages
- paths: src/app/(public)/submit/sent/page.tsx, src/app/(public)/status/page.tsx, src/app/(public)/unsubscribe/page.tsx, src/app/(public)/unsubscribe/done/page.tsx
- summary: Receipt pattern: huge tabular reference (text-[2.25rem] sm:text-[2.75rem] tracking-[0.08em]), three outcomes by contact route (email, sending, none); the 'none' variant is a warning-soft box with border-2 saying 'Please write this reference down now'. Status page uses outcome-coloured panels and shows a rejection reason in full. Unsubscribe pages are force-static.
- interface: submit/sent?ref=...&via=email/sending/none
- external: 
- parameterise: 
- evidence: tests/unit/public/phone-only.test.tsx; screenshot 02

## picasso / settings-layout-rail  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Settings layout with sticky rail
- paths: src/app/settings/layout.tsx, src/components/settings/settings-rail.tsx, src/components/settings/settings-header.tsx, src/components/settings/permission-notice.tsx
- summary: GlobalBar plus a sticky 14rem rail and a content column up to 92rem, with a header component and a permission notice that explains why a section is read-only.
- interface: settings/layout.tsx, SettingsRail, SettingsHeader, PermissionNotice
- external: 
- parameterise: Rail items from config.
- evidence: Seven settings routes use it (settings, audit, credentials, models, operations, skills, team).

## planet-group / multi-tenant-astro-site-template  [platform]  reuse=4 maturity=4 coupling=medium effort=L
- name: One Astro 5 static template building N tenants from data folders (CITY env)
- paths: apps/site/astro.config.mjs, apps/site/src/lib/city.ts, apps/site/src/lib/registries.ts, apps/site/src/pages/**, apps/site/src/components/Registry*.astro, apps/site/package.json
- summary: astro.config.mjs reads CITY (default goa) and CITY_OS_ROOT, loads cities/<CITY>/city.json, sets site=https://<brand.domain>, publicDir=cities/<CITY>/public, outDir=dist/<CITY>, trailingSlash always, format directory. lib/city.ts loads JSON and Markdown at build time (readJson with fallback, guides() via gray-matter + marked, PUBLISH_ONLY filter, a tolerant registry() normaliser aliasing subtitle/tag, badge/statusBadge, facts array/record, answer/directAnswer, excerpt/description). Five registries share one hub and one detail component keyed by a REGISTRIES config; dynamic routes use getStatic…
- interface: env CITY, CITY_OS_ROOT, PUBLISH_ONLY, PUBLIC_LEAD_API_URL; exports city, registry(key), guides(), events(), directory(), monetization(), network(), url(path), photoCreditFor(); REGISTRIES config.
- external: astro ^5.0.0, marked ^14.0.0, gray-matter ^4.0.3, Node >=20
- parameterise: Collection definitions in config (name, path, schema type, noun); a tenant manifest instead of India defaults; move inline scripts into components; build matrix across tenants.
- evidence: Six tenants build and audit at 100/100; design lineage from Planet Mysuru v10.3.1 (last commit message). Tests: audit.mjs and validate.mjs only

## planet-group / editorial-site-shell  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Editorial site shell (topbar, masthead, sticky nav, footer)
- paths: apps/site/src/layouts/Base.astro, apps/site/src/styles/brisk.css
- summary: Astro base layout: dark utility strip, optional preview banner, centred masthead, sticky 3-column nav with mega dropdowns and search button, main slot, mobile dock, 4-column dark footer with network chips, and three modal mounts. Emits full SEO head, JSON-LD graph, speculation rules and Google Fonts.
- interface: <Base title description canonicalPath ogType ogImage schemas noindex><slot/><slot name="head"/>
- external: astro ^5, Google Fonts
- parameterise: Drive nav, footer columns, utility-strip buttons and tagline from a config object instead of 913 lines of hard-coded Goa-style links; move the several hundred lines of inline scripts into modules; remove city imports.
- evidence: Wraps every page of all 6 portals; build gate audit 100/100 (40 pages for Goa).

## planet-group / registry-hub-template  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Registry hub (directory listing) template
- paths: apps/site/src/components/RegistryHub.astro, apps/site/src/lib/registries.ts, apps/site/src/pages/jobs/index.astro
- summary: One generic listing page rendering any of five entity registries from a REGISTRIES config (label, path, noun, portrait flag, searchHint, blurb, schema type): breadcrumb, registry switcher pills, hero card with KPIs, filter toolbar, card grid, empty state, CollectionPage + ItemList JSON-LD. Each registry route is a 4-line wrapper.
- interface: <RegistryHub registryKey="startups"/>; REGISTRIES[key] config
- external: 
- parameterise: Rename Registry to a neutral Directory/Collection concept; take entity shape and filters from config; remove geo/city copy.
- evidence: 5 registries x 6 cities build at 100/100; routes jobs/startups/industries/legends/creators are 4-line files.

## planet-group / registry-detail-template  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Entity profile (detail) template with sticky sidebar
- paths: apps/site/src/components/RegistryDetail.astro, apps/site/src/lib/registries.ts, apps/site/src/lib/city.ts
- summary: Profile page: crumbs, detail hero (4:3 or 4:5 photo with yellow offset shadow, sticker group, status chip, tags, Save and Copy-link pills), two-column body (answer box, highlights, FAQ) with sticky sidebar (fact sheet, CTA, claim panel, embeddable badge, back link) and related cards. Emits JobPosting/Person/Organization + FAQPage + BreadcrumbList.
- interface: <RegistryDetail registryKey entity/>; Entity type in lib/city.ts (slug,name,tag,summary,description,group,tags,facts,highlights,faqs,ctaUrl,image,photoCredit)
- external: 
- parameterise: Entity shape and sections configurable; remove claim/badge or make optional; related items by tag.
- evidence: Rendered for 20 Goa registry entries plus other cities; audit checks one h1, canonical, JSON-LD.

## stridez / error-and-lost-pages  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Error, 404 and global-error pages with search-first recovery
- paths: src/components/not-found/lost-page.tsx, src/app/not-found.tsx, src/app/error.tsx, src/app/global-error.tsx, src/app/(main)/error.tsx, src/app/(main)/not-found.tsx, src/app/ops/error.tsx
- summary: A 404 that is search-first with a destination index, rendered inside the shell; segment error boundaries using ErrorState; a global-error that carries its own theme script so it still themes; convention: no loading.tsx above a route that can 404 (D12) so status codes stay correct.
- interface: LostPage, ErrorState, error.tsx and not-found.tsx conventions.
- external: 
- parameterise: Swap destination list and copy.
- evidence: tests/shell/global-states.test.tsx; D12 recorded.

## stridez / bento-profile-grid  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Bento profile grid with ruled blocks and titled movements
- paths: src/components/racing/profile/bento.tsx, src/components/racing/profile/profile-masthead.tsx, src/components/racing/profile/profile-hero.tsx, src/components/racing/profile/blocks.tsx, src/components/racing/profile/expandable-row.tsx, src/components/racing/profile/profile-skeleton.tsx, src/components/racing/profile/profile-error.tsx, src/components/racing/profile/profile-not-found.tsx
- summary: Six-column grid with spans 2/3/4/6, lg overrides, tones plain, boxed, sunken, feature and ruled (hairline top only), items-start so blocks are as tall as their content, BentoBlock title sizes lead/default/sub, BentoMovement grouping; paired with a photo masthead, skeleton, error and not-found variants.
- interface: BentoGrid, BentoBlock({span,lgSpan,tone,titleSize,eyebrow,action,footnote}), BentoMovement.
- external: 
- parameterise: Rename domain blocks; keep the ruled-over-boxed rule.
- evidence: Screenshot 04; profile skeleton, error and 404 states exist.

## tcktng / auth-login-card-template  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Auth layout and phone-OTP login card
- paths: src/app/(auth)/layout.tsx, src/app/(auth)/login/page.tsx
- summary: Full-height centred layout with a dimmed photo background and gradient; two-step card (phone then OTP) with +91 prefix input, 6-digit OTP in tracking-[0.4em] font-mono, 30 s resend countdown, friendlyError() mapping to human copy, role=alert, demo mode, safeRedirect, invisible reCAPTCHA.
- interface: page default export; friendlyError(code).
- external: firebase auth, reCAPTCHA
- parameterise: Swap provider, prefix, OTP length; the layout and copy mapping carry over.
- evidence: Production login.

## web-dashboard / login-screen  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Branded sign-in page with heartbeat trace motif
- paths: dashboard/login.html, dashboard/login.js, dashboard/styles.css
- summary: Two-column intro plus frosted card at about 1040px (stacked under 900px), ambient drifting glows, graph-paper grid, SVG heartbeat sweeping every 7s, shake on error, role-neutral static copy (served pre-auth), optional username with explanatory hint, autofocus password with show/hide and Caps Lock hint, session-ended note via ?reason=ended, novalidate.
- interface: login.html, login.js, .login-* classes
- external: 
- parameterise: Replace the monitoring heartbeat motif with a slot, parameterise statement and support copy, fix token bypasses.
- evidence: styles.css 2429-2795; login.js 255 lines; rendered in the survey. The login grid lines use a dark rgba(16,22,34,...) that is near-invisible on the dark canvas.

## web-design / landing-page-section-kit-workshop  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Workshop and webinar landing page section kit
- paths: index.html, websites/aiui-forex-landing/index.html
- summary: Topbar, dark glass hero with price card, 3-col cards, split panels, agenda rows, speaker card, partner box, carousel, final gradient CTA, mobile sticky bar, Event JSON-LD, Razorpay payment buttons, Meta Pixel.
- interface: Inline CSS tokens and section classes; Event JSON-LD block.
- external: Razorpay Payment Button, Meta Pixel, Google Fonts
- parameterise: Move copy, price, dates and payment id to a content config; one shared payment CTA.
- evidence: 1181-line live page; defects: typo in meta description, wrong duration copy, emoji in agenda, 5x repeated inline payment forms.

## web-design / luxury-service-portfolio-site-template  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Luxury service portfolio site template
- paths: websites/prettyumakeovers/index.html, websites/prettyumakeovers/about.html, websites/prettyumakeovers/services.html, websites/prettyumakeovers/portfolio.html, websites/prettyumakeovers/events.html, websites/prettyumakeovers/blog.html, websites/prettyumakeovers/contact.html, websites/prettyumakeovers/README.md, websites/prettyumakeovers/vercel.json
- summary: Seven-page static site: announcement bar, hero with bento, brand marquee, services, group-booking section, portfolio, testimonials, FAQ, noir footer; WhatsApp-first conversion; documented first-fold height budget.
- interface: Static pages plus assets/css/style.css and assets/js/main.js.
- external: Tailwind CDN, Google Fonts
- parameterise: Content schema for services, portfolio items, testimonials and FAQs.
- evidence: Deployed client site with SOP and release checklist; hero has about 250px dead space at 1280x800.

## web-design / editorial-knowledge-hub-template  [experience]  reuse=4 maturity=4 coupling=high effort=L
- name: Editorial knowledge hub template (Mysore)
- paths: websites/mysore-yoga/index.html, websites/mysore-yoga/articles.html, websites/mysore-yoga/shalas-directory.html, websites/mysore-yoga/about.html, websites/mysore-yoga/contact.html, websites/mysore-yoga/styles.css, projects/mysore-yoga/index.html, mysore-yoga.html
- summary: Notice bar, sticky header, arch hero, 12-col bento portal, directory with filter bar, article pages with FAQ vault, timeline, comparison table and eight-limbs grid, quick dock, reading progress; 101 pages.
- interface: Static HTML pages sharing styles.css and app.js.
- external: 
- parameterise: Article and directory data schema; page generator; tokens extracted.
- evidence: Production site; fonts do not load (late @import), 332 !important, mirrored in three places.

## cc / dashboard-app-shell  [platform]  reuse=5 maturity=3 coupling=medium effort=M
- name: Authenticated dashboard shell (sidebar, header, theme, providers)
- paths: agencyos/src/app/(dashboard)/layout.tsx, agencyos/src/components/layout/sidebar.tsx, agencyos/src/components/layout/header.tsx, agencyos/src/components/providers.tsx, agencyos/src/lib/theme-context.tsx, agencyos/src/app/layout.tsx
- summary: Server layout that guards on auth() then renders a fixed collapsible sidebar (state in localStorage 'sidebar-collapsed', mobile drawer with overlay, active-link detection, sign-out) and per-page <Header title description action> with search box, light/dark toggle (localStorage 'agencyos-theme', `.light` class on <html>) and notification bell. Providers chain: SessionProvider > ThemeProvider > AuthProvider.
- interface: navigation[] = {name, href, icon}; <Sidebar/>; <Header title description? action?/>; useTheme(); useSidebarState(); <Providers>
- external: lucide-react 0.563.0, next/navigation usePathname/useRouter, next-auth/react, tailwindcss 4
- parameterise: Nav items and brand/tagline from config; per-role nav filtering; localStorage keys namespaced per app; move <Header> into the layout; real search
- evidence: Wraps all 15 dashboard pages in a deployed app; no tests

## clinicos / auth-split-screen-login  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Split-screen login page
- paths: frontend/src/pages/Login.jsx, frontend/public/assets/login_hero.png
- summary: 183-line auth template: form column on white (rotated logo tile, email and password inputs with icons, framer-motion error banner, indigo-600 submit; no show-password toggle) beside a hero photo panel with gradient overlays and a glass testimonial card; hides the hero below lg.
- interface: Page component calling useAuth().login(email, password) then navigate.
- external: framer-motion, lucide-react, AuthContext
- parameterise: Props for brand mark, hero image, quote, links and onSubmit; wire forgot-password; remove clinic-specific copy.
- evidence: Rendered in shots/login.jpg. Forgot password and Contact sales are href='#' dead links; testimonial and HIPAA chip are placeholder content.

## clinicos / list-page-template  [experience]  reuse=5 maturity=3 coupling=low effort=M
- name: List page template (header, search card, table, pagination, empty state)
- paths: frontend/src/pages/Patients.jsx, frontend/src/pages/Appointments.jsx, frontend/src/pages/Billing.jsx
- summary: Header with H1 (text-2xl font-display tracking-tight) and primary/secondary buttons, rounded search card with debounced input (min 2 chars), bordered table with uppercase column labels, initials gradient avatar and chips, 5-page window pagination footer, empty state, optional status tabs with counts, date navigator (prev, next, Today) and CSV export.
- interface: Page-level components using hooks usePatients/useAppointments/useBilling.
- external: lucide-react, date-fns, react-query hooks
- parameterise: Generic <ListPage columns rows pagination filters emptyState actions/> with column renderers and URL-synced filters.
- evidence: Rendered in shots/app-patients.jpg; Patients.jsx (275 lines) is the cleanest instance; H1 has about 10 class variants across pages.

## mrko / auth-split-login  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Split-screen login template
- paths: agency-os/src/app/login/page.tsx, agency-os/src/app/(client-portal)/client/login/page.tsx
- summary: Two-column login: brand panel with three feature bullets plus glass form card (email, password with show/hide, error banner bg-red-500/10, loading spinner button); mobile shows a branding header instead of the panel.
- interface: 
- external: 
- parameterise: Take brand, bullets and fields as props; the client-portal login is a client-side email match with an 800 ms fake delay (not real auth); both pages always render light because no theme is applied outside the dashboard.
- evidence: Screenshot-verified.

## mrko / crud-list-page-archetype  [experience]  reuse=5 maturity=3 coupling=high effort=L
- name: CRUD list page archetype (cards / kanban / table)
- paths: agency-os/src/app/(dashboard)/dashboard/clients/page.tsx, agency-os/src/app/(dashboard)/dashboard/invoices/page.tsx, agency-os/src/app/(dashboard)/dashboard/contracts/page.tsx, agency-os/src/app/(dashboard)/dashboard/leads/page.tsx, agency-os/src/app/(dashboard)/dashboard/proposals/page.tsx
- summary: Header with title and count line, view switcher (cards, kanban, table), pipeline funnel chips as filters, search plus select, CSV export, bulk import, primary Add button, two empty states (no data vs no match), detail Modal (size lg), ?new=1 deep link to open the add modal.
- interface: 
- external: 
- parameterise: Extract <ListPage columns entity views filters actions/> and a useListState hook; the same layout is re-implemented per entity in files of 650-1565 lines.
- evidence: Screenshot clients-dark.png; the '+ Add Lead' button defect is on this page.

## planet-group / empty-and-404-states  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Empty, no-results and 404 states
- paths: apps/site/src/pages/404.astro, apps/site/src/styles/brisk.css
- summary: 404 reuses the hero-card header with a red sticker, three CTAs (home, open search, guides) and four quick-link KPI tiles; no-results panels share .b-empty (title, hint, reset button). Loading states are plain text only.
- interface: .b-empty#xx-empty; 404.astro
- external: 
- parameterise: Add illustrated empty states, error boundary pages (500/offline), skeleton loaders.
- evidence: audit.mjs requires 404.html in every build.

## planet-group / admin-login-screen  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Admin sign-in screen
- paths: apps/dashboard/src/app/login/page.tsx
- summary: Centred 460px panel with emblem, H1, helper text, password input, error chip and busy-state submit button. Posts to /api/auth.
- interface: POST /api/auth {password}
- external: 
- parameterise: Label + autocomplete attributes, show-password, error aria-live, SSO buttons slot.
- evidence: Works in dev; input has only a placeholder (no label).

## tcktng / error-not-found-pages  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Error, not-found and global-error pages
- paths: src/app/error.tsx, src/app/not-found.tsx, src/app/global-error.tsx, src/app/checkout/error.tsx
- summary: Centered max-w-sm layout, red icon circle for errors, gradient 404, 'Try again' and 'Go home' actions.
- interface: default exports for app router boundaries.
- external: 
- parameterise: Copy only.
- evidence: Standard Next.js error boundaries.

## web-design / legal-and-thank-you-page-set  [experience]  reuse=5 maturity=3 coupling=medium effort=S
- name: Legal and thank-you page set
- paths: privacy-policy.html, refund-policy.html, terms-and-conditions.html, contact.html, thank-you.html
- summary: Privacy, refund, terms, contact and a thank-you page with popIn animation, details-row card and Meta Pixel Purchase and Lead events.
- interface: Static pages; AD_CONVERSION_ID placeholder.
- external: 
- parameterise: Company, jurisdiction and contact variables; pixel id from config.
- evidence: Required by the KB mandatory-pages rule; wording is Investoday-specific.

## clinicos / kpi-dashboard-page  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: KPI dashboard page template (stat cards, live list, action cards)
- paths: frontend/src/pages/Home.jsx, frontend/src/pages/IPD.jsx, frontend/src/pages/superadmin/SuperAdminDashboard.jsx
- summary: Greeting header, row of KPI cards with colorMap tones (blue, violet, emerald, amber, indigo) and staggered entry, live queue list, schedule list, quick actions grid, gradient callout card (amber-to-orange Outstanding Dues or emerald-to-teal All Clear). Superadmin variant adds sparkline KPIs and a platform health score.
- interface: Page components composed from inline StatCard/FollowUpPanel; no shared export.
- external: framer-motion, recharts (sparkline), react-query hooks
- parameterise: Extract StatCard, ListCard, ActionTile and CalloutCard with tone prop; fix status vocabulary; accept slots for domain widgets.
- evidence: Rendered in shots/app-dashboard.jpg. Home.jsx STATUS_CONFIG keyed by appointment statuses is fed queue statuses so waiting and billing render as Scheduled; first-name logic yields Dr. for 'Dr. Asha Mehra'.

## cohost / landing-page-template  [experience]  reuse=4 maturity=3 coupling=medium effort=L
- name: Marketing landing page
- paths: app/page.tsx
- summary: 1,191-line landing: fixed nav with mobile drawer, hero ('Host more. Worry less.'), floating notification cards, OTA chips, dark pain section with phone mock, stats row, 12-col bento feature grid, testimonials marquee, before/after, India section over photo, 3-step how-it-works, guides, commission calculator, comparison table, FAQ accordion (17 items), 2-card pricing, final CTA, 6-column footer, JSON-LD.
- interface: Default page component; PHOTOS const for Unsplash URLs
- external: framer-motion, lucide-react, images.unsplash.com
- parameterise: Split into data-driven sections (see marketing-sections-kit); copy, photos, brand and pricing as config.
- evidence: Screenshots captured (landing-hero-desktop, landing-features-desktop, landing-hero-mobile). Single monolithic file with its own inline nav and footer duplicating MarketingNav/MarketingFooter; unverifiable stats listed in TODO.md.

## cohost / marketing-nav-footer  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Marketing nav and footer
- paths: components/marketing/MarketingNav.tsx, components/marketing/MarketingFooter.tsx
- summary: Sticky h-14 nav (max-w-6xl) and dark four-column footer used by tool, blog and legal pages. The landing page re-implements both inline.
- interface: <MarketingNav/>, <MarketingFooter/>
- external: lucide-react
- parameterise: Link lists, logo, container width.
- evidence: Screenshot shows nav container wider than max-w-5xl tool content so edges do not align.

## cohost / branded-public-listing-page  [experience]  reuse=3 maturity=4 coupling=high effort=L
- name: Per-tenant branded public listing page
- paths: components/properties/DirectBookingPage.tsx, components/properties/HostPortfolioPage.tsx, components/stay/StayPortal.tsx, app/p/[id], app/h/[hostId], app/stay/page.tsx, lib/amenities.ts
- summary: 1,589-line public page: hero gradient from the host's accent, scroll-spy section tabs, photo lightbox dialog, collapsible sections, star ratings, amenity chips, add-ons, reviews and a sticky booking form mounted twice; plus host portfolio and a searchable stay directory.
- interface: <DirectBookingPage property/>, <HostPortfolioPage/>, <StayPortal/>
- external: lucide-react, next/image
- parameterise: Section list, accent source, booking form slot; split the monolith.
- evidence: public-booking-page-wiring.test.ts, public-polish-wiring.test.ts, public-site-honesty.test.ts. Hand-rolled lightbox focus handling; review stars have no text alternative (REV-dashboard-analytics-honesty-11).

## cohost / guest-portal-template  [experience]  reuse=3 maturity=4 coupling=high effort=L
- name: Mobile-first guest portal
- paths: components/guest/GuestPortal.tsx, app/guest/[token]/page.tsx
- summary: 902-line token-gated portal (max-w-lg) with a host-coloured top accent bar, stage badge, countdown card, tabs (no ARIA tab roles), WMO weather emoji, deterministic date formatters and a copy hook with honest failure.
- interface: <GuestPortal booking/> (wraps GuestPortalView({booking, now}) with a shared useNow clock)
- external: lucide-react
- parameterise: Tab definitions, stage model, accent source.
- evidence: Mobile-first portal fed by a server-fetched booking; remaining low-severity audit items NEW-guest-portal-5 and -6 concern add-ons and link sharing, not layout. Tabs have no ARIA tab roles.

## cohost / token-task-portal  [experience]  reuse=3 maturity=4 coupling=high effort=L
- name: Token-gated mobile task portal (cleaner)
- paths: components/cleaning/CleanerPortal.tsx, app/cleaner/[token]/page.tsx, app/cleaner/[token]/not-found.tsx
- summary: 845-line phone-first portal for outside workers with no account: checklist, photo capture resized client-side to 800px JPEG, save queue with retry, STATUS_FLOW map and an issue report form. Hard-codes BRAND '#E8441A'.
- interface: <CleanerPortalClient job token/> (default export of CleanerPortal.tsx)
- external: 
- parameterise: Task model, status flow, upload endpoint; extract the photo-resize and save-queue helpers.
- evidence: Transition rules in lib/cleaning/status.ts are unit-tested (cleaning-status.test.ts); the portal UI itself is not. Open audit REV-cleaning-claims-4 (last-write-wins checklist writes).

## dd / site-footer-columns-newsletter  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Marketing footer: banner image + tagline, newsletter band, four link columns, legal strip
- paths: index.html:121-125 (banner, newsletter, link columns, legal), styles.css:148 (.footer-newsletter-form-container)
- summary: Full-bleed photo banner aspect 429/540 mobile to 1512/540 desktop with centred uppercase Uncut Sans 800 tagline (#FFFEFA); 'STAY UPDATED' band with email form; hairline #9F9E9E80; four columns (EVENT, ALLIED ACTIVITIES, COMPANY, CONNECT) with 12px/700 uppercase #9F9E9E headers and 14px/20.8px links (lucide icons for Press, Instagram, YouTube); legal strip 14px #9F9E9E with copyright and social links; max-w-[1600px]. Mobile and desktop column sets are duplicated markup.
- interface: Static markup
- external: lucide icons (inline SVG)
- parameterise: Footer({columns: [{title, links[]}], newsletter, legal, banner}) rendering one responsive column set.
- evidence: Renders; two empty 10px legal disclaimer paragraphs lost in the scrape; 13 of the 14 internal footer links (everything except /exhibitors) point at pages that do not exist in this repo.

## dd / display-hero-intro-block  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Giant uppercase display title + stat/tagline/CTA row
- paths: index.html:84 (h1.home-intro-heading after #home-banner), styles.css:148 (.home-intro-heading)
- summary: H1 'DESIGN / DEMOCRACY 2026' with three responsive breakpoints of line breaks (stacked with right-aligned '2026' on mobile, inline on lg, 2xl variant), word-spacing .05em to .4em at md; below it a 3-part row: '15K+ Visitors' / '204+ Exhibitors ->' link / tagline paragraph (359px wide) + charcoal CTA 'VIEW EVENT SCHEDULE'.
- interface: Static markup
- external: 
- parameterise: Hero({title: [lines], stats[], tagline, cta}) with container-query-based wrapping.
- evidence: Screenshot 01. Three duplicated spans toggled by hidden/lg:hidden/2xl:hidden to control wrapping; scales to 155px at 1440.

## dd / editorial-section-header  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Section header pair (title + intro + action) with mobile and desktop variants
- paths: index.html:84-105 (every section opener)
- summary: Title (uppercase Uncut Sans, two scales) left, optional paragraph (max-w-[650px] 15/17px), CTA right on md+; mobile stacks title, paragraph and CTA with 20px gaps and drops tracking to -0.03em; section rhythm px 20/30/40, pb 40-60 (md 120), spacer divs md:h-[120px] h-[60px].
- interface: Static markup
- external: 
- parameterise: SectionHeader({title, description, action, size}).
- evidence: Duplicated per breakpoint (md:hidden and hidden md:flex copies) in 6 sections.

## edubuddy / page-template-kpi-dashboard  [experience]  reuse=4 maturity=3 coupling=high effort=M
- name: KPI dashboard template (hero card + stat grid + chart/list columns)
- paths: src/app/(app)/dashboard/page.tsx
- summary: Template: PageHeader (eyebrow = tenant · period, greeting title), one Card holding the HeroFigure and two StatTiles, a 4-up StatTile row (grid gap-3 sm:grid-cols-2 lg:grid-cols-4), then a 1.5fr/1fr two-column grid with a LineChart card on the left and a stack of list cards (CardHeader with action link, divided rows with Badge) on the right, ending with a linked 'payment safety net' card.
- interface: Server Component page composing @/components/ui and @/components/charts.
- external: next ^16.3.1, lucide-react ^1.31.0
- parameterise: Extract a <DashboardLayout hero stats main aside/> composition component with slots and Suspense boundaries per card; time-aware greeting; remove PRD ids from subtitles.
- evidence: Rendered in light and dark at 1440 (exp-01, exp-02); stacks cleanly at 390. Uses force-dynamic with a single Promise.all so nothing paints until every query returns; no Suspense/skeletons; fixed AS_OF demo clock and a hard-coded 'Good morning'.

## expenseflow / settings-form-page  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Settings page with grouped cards, toggles and inline save status
- paths: dashboard/index.html:320-344, dashboard/index.html:852-896, dashboard/index.html:1514-1552
- summary: Save button row with inline status text (Saved successfully or Save failed, clears after 3s, colour set inline), 2-column cards (Telegram configuration, Google Sheets), an Approval Rules card with two toggles and numeric fields, categories textarea; loads and saves a flat key/value map.
- interface: loadSettings(), saveSettings(); ids s-boss s-accounts s-webapp s-sheet s-sync-interval s-currency s-max-resub s-categories s-require-receipt s-approval-required
- external: 
- parameterise: Schema-driven fields (type, label, help, validation), toast feedback, dirty-state tracking, bound labels.
- evidence: Rendered via mock API. Settings are not consumed by the Mini App (categories hard-coded there) and the Currency field is ignored by every formatter.

## getfit / dashboard-page-template  [experience]  reuse=3 maturity=4 coupling=high effort=M
- name: Dashboard: greeting, stat-card grid, bucket columns, today list
- paths: src/app/(console)/page.tsx, src/components/dashboard/TodayList.tsx, src/components/dashboard/OpeningChecklistCard.tsx, src/components/dashboard/touch.ts
- summary: Server-rendered landing page: PageGreeting, 5 stat cards plus 2 wide cards, three columns of bucket rows with chevrons, and a Today list with optimistic hide.
- interface: 
- external: 
- parameterise: Replace the module queries; keep the grid and card composition.
- evidence: 

## getfit / list-page-template  [experience]  reuse=3 maturity=4 coupling=high effort=M
- name: List page: stat cards, filter chips, toolbar, table, pagination
- paths: src/app/(console)/members, src/components/members/RosterTable.tsx, src/components/members/MemberProfileHeader.tsx
- summary: Members list and profile pages: stat cards, chip filters with counts, search and five selects, selectable table with CSV export (UTF-8 BOM), a profile header and tabbed detail pages.
- interface: 
- external: 
- parameterise: Keep the composition; swap the columns and filters.
- evidence: 

## harness / needs-you-inbox  [experience]  reuse=3 maturity=4 coupling=high effort=M
- name: Decision inbox with option keys and celebrate empty state
- paths: src/pages/NeedsYou.tsx, src/app/panels/Approvals.tsx
- summary: Inbox of items waiting on the user: J/K selection, 1-4 option keys, calm AllClear celebrate state ('Nothing needs you. The city is handling it.'), badge in nav.
- interface: page component; Approval domain type
- external: 
- parameterise: Abstract the Approval type into a generic decision-card schema.
- evidence: shell tests and e2e; nav badge counts

## harness / onboarding-checklist  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: State-derived onboarding checklist
- paths: src/features/onboarding/Onboarding.tsx, src/features/onboarding/steps.ts, src/features/onboarding/onboarding.css, tests/pages/onboarding.test.ts
- summary: Checklist computed from live app state (onboardingModel) rather than a stored wizard, so progress cannot drift.
- interface: onboardingModel(state), steps list
- external: 
- parameterise: Steps and predicates are domain; the derived-model pattern is the reusable part.
- evidence: tests/pages/onboarding.test.ts

## isw / event-microsite-sections  [experience]  reuse=3 maturity=4 coupling=high effort=L
- name: Event microsite section set (hero, mini-nav, agenda, speakers, tickets, venue, FAQ)
- paths: apps/site/src/components/microsite/landing.tsx, apps/site/src/components/microsite/sections.tsx, apps/site/src/components/microsite/agenda.tsx, apps/site/src/components/microsite/speakers.tsx, apps/site/src/components/microsite/tickets.tsx, apps/site/src/components/microsite/mini-nav.tsx, apps/site/src/components/microsite/blocks.tsx, apps/site/src/components/microsite/edition-actions.tsx, apps/site/src/components/city/skyline.tsx, apps/site/app/editions/[slug]/page.tsx
- summary: A per-event landing page driven by CMS data and an accent colour: hero with city skyline, countdown and ticket card; sticky section mini-nav (IntersectionObserver); agenda with day, track and room filters and a timezone caption; speaker grid with Dialog bios; tickets with idempotency key, sold-out and 'Only N left' states; sponsors, venue, gallery, recap, FAQ.
- interface: <MicrositeHero edition past hasTickets from/>, <MiniNav items cta/>, <Agenda sessions timezone/>, <SpeakerGrid speakers timezone/>, <Tickets editionSlug tickets/>, <Section id title eyebrow tone/>
- external: IntersectionObserver, Radix Dialog via @isw/ui
- parameterise: Data contract from the CMS API (isw-api.ts); skyline art per city.
- evidence: microsite-landing.spec.ts, backend-content.spec.ts, a11y.spec.ts; shots/microsite-accent.jpg shows the accent override.

## mrko / dashboard-home-template  [experience]  reuse=4 maturity=3 coupling=high effort=M
- name: Dashboard home template
- paths: agency-os/src/app/(dashboard)/dashboard/page.tsx
- summary: Time-based greeting, admin vs employee views, getting-started checklist, stat cards, Due Today, Needs Attention aggregate list (colour bar, date, Badge, hover arrow), Upcoming Deliverables table (min-w-[580px] with responsive hidden columns), upcoming shoots mini-calendar tiles, pipeline list, team load bars (>=80 red, >=60 amber, else emerald).
- interface: 
- external: 
- parameterise: Extract Greeting, Checklist, AttentionList, DataTable (with column hiding), LoadBar; replace store reads with props.
- evidence: 724 lines; screenshots dark/light/mobile.

## nitksaa / loading-skeleton-per-route  [experience]  reuse=3 maturity=4 coupling=medium effort=M
- name: Per-route loading.tsx skeletons shaped like the final layout
- paths: src/app/(app)/dashboard/loading.tsx, src/app/(app)/queue/loading.tsx, src/app/(app)/roster/loading.tsx, src/app/(app)/coverage/loading.tsx, src/app/(app)/merge-review/loading.tsx
- summary: Thirteen hand-built loading.tsx files (assets, batches x2, campaigns x2, coverage, dashboard, enrichment, merge-review x2, queue, roster x2) that mimic the final layout with Skeleton blocks. Never bare spinners; deliberately absent under public routes. Screenshot capture in dev mode actually caught the queue skeleton.
- interface: 
- external: 
- parameterise: Generate skeletons from a page-layout descriptor instead of copying.
- evidence: 13 loading.tsx; Skeleton 97 uses

## picasso / auth-split-login-template  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Split-layout login page
- paths: src/app/login/page.tsx, src/app/login/login-form.tsx
- summary: Form on one side and a forced-light aside of real product frames on the other; one generic error message (no account enumeration); a dev-only demo hint.
- interface: page.tsx server component + login-form.tsx client form
- external: 
- parameterise: Aside content and copy; the page still says Client DNA in places.
- evidence: Rendered in dark and light (shots/login-dark.png).

## planet-group / guide-article-template  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Editorial article template (crumbs, meta row, cover, answer, prose, FAQ, related)
- paths: apps/site/src/pages/guides/[slug].astro, apps/site/src/pages/guides/index.astro, apps/site/src/lib/city.ts
- summary: Long-form article page: sticker category + read time, H1, byline/published/updated meta with Save and Copy buttons, cover figure with photo credit, direct-answer callout, rendered Markdown, FAQ, sponsor strip, newsletter box and related cards. Markdown + YAML frontmatter via gray-matter and marked.
- interface: Frontmatter: title category excerpt readTime published updated status image photoCredit answer faqs[]
- external: gray-matter ^4, marked ^14
- parameterise: Fix the duplicated block, sanitise HTML (set:html on marked output), add table of contents, heading anchors, reading-progress, author model.
- evidence: 7 guides in Goa render; BUT a merge accident (lines 183-197) duplicates the sponsor + newsletter block inside the related-cards map, so each guide page carries 4 lead forms instead of 1 (verified in a scratch build of the Goa portal).

## planet-group / directory-dock-scrollspy  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Sectioned reference page with sticky anchor dock and scroll-spy
- paths: apps/site/src/pages/directory/index.astro, apps/site/src/styles/brisk.css
- summary: Utility directory (helplines, transit, hospitals, civic, climate): sticky pill dock of section anchors with IntersectionObserver scroll-spy (rootMargin -140px 0 -60% 0), smooth scroll + history.replaceState, in-page filter box, sectioned panels of value/detail/link tiles.
- interface: directory.json {intro, sections[{id,title,shortTitle,badge,description,items[{name,zone,value,detail,href,linkLabel}]}]}
- external: 
- parameterise: Generic 'anchored sections' layout (docs, settings, help centre); aria-current on active link; respect reduced motion.
- evidence: Live on 6 cities; data schema documented in docs/CITY-DATA-SCHEMA.md.

## planet-group / events-calendar-page  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Events calendar page with filters and .ics export
- paths: apps/site/src/pages/events/index.astro, apps/site/src/lib/city.ts
- summary: Event cards with poster, category and price badges, timing/category pills, neighbourhood select, free count KPI, per-card Add to Calendar (client-built .ics Blob), booking and map links, per-event Event JSON-LD (first 30), sponsor slot and newsletter box.
- interface: events.json item: title slug summary category timing_group start_date end_date venue{name,address,neighborhood,latitude,longitude,maps_url} pricing{is_free,price_type,amount,booking_url}
- external: 
- parameterise: Extract ICS builder as a util with proper escaping and stable UID; month/week calendar view; timezone from config.
- evidence: 61 Goa events render; ICS builder uses Date.now() UID and does not escape commas/newlines (RFC 5545 gap).

## rolo / collapsing-profile-header-tabs  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Profile detail page: collapsing hero + quick actions + pinned tabs
- paths: lib/features/contacts/presentation/contact_detail_screen.dart
- summary: CustomScrollView with SliverAppBar (expanded 240, transparent, accent-tinted gradient banner, ringed avatar scale-in, name and 'title at company'), a row of 56 px quick-action tiles, a pinned 3-tab TabBar via SliverPersistentHeader and TabBarView inside SliverFillRemaining; tabs: Overview (grouped info cards), Interactions (timeline), Insights (AI snapshot + special events).
- interface: ContactDetailScreen({contactId}); _QuickActionButton; _SliverTabHeaderDelegate; _OverviewTabContent; _InteractionsTabContent; _InsightsTabContent
- external: flutter_markdown ^0.7.7+1, url_launcher ^6.3.1, flutter_animate
- parameterise: Extract ProfileScaffold(header, actions, tabs[]) taking slots; fix nested scrolling (NestedScrollView) and light-mode colours; 'title at company' guard when either part is empty (currently renders ' at ').
- evidence: Core screen of the app; iterated through feedback sessions ('Data Depth [Expanded]'). No tests (repo has no test/ dir).

## vep / grouped-rail-console-shell  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Grouped sidebar rail that collapses to a horizontal chip strip
- paths: apps/web/src/app/erp/page.tsx
- summary: Console template: breakout container w-[min(100%,88rem)], page header with eyebrow, rail of grouped modules (Office/People/Academics/Services) that is a sticky vertical list at lg and a snap-scrolling horizontal strip below, active item inset bar + aria-current, scrollIntoView of the active chip, module header with icon and blurb, overview tab = 4 headline tiles + dense one-line rows + two panels.
- interface: GROUPS: {label, items:{id,label,icon,blurb}[]}[]; tab state; <nav aria-label>
- external: lucide-react
- parameterise: Drive from a module registry (id,label,icon,group,component); URL-sync the tab; replace admin-key state with the app's session.
- evidence: Eleven modules shipped through it; responsive behaviour documented in comments.

## vep / card-grid-dashboard-template  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: PageHeader + staggered card-grid dashboard template
- paths: apps/web/src/app/student/page.tsx, apps/web/src/app/parent/page.tsx, apps/web/src/app/admin/page.tsx
- summary: Self-service/summary page recipe: space-y-8 stack, PageHeader, 'stagger grid gap-5 lg:grid-cols-2' of Cards each with its own loading text, empty text and content, inset rounded-xl sunken stat blocks (display-face tabular numbers), closing explanatory strip.
- interface: useDemoStudent()/useDemoRole(role) => {session, unavailable, call}; Card grid
- external: ui.tsx, viz.tsx, use-demo-role.ts
- parameterise: Wrap as <DashboardPage header cards[]> with suspense-style loading per card.
- evidence: Rendered in screenshot 06.

## web-dashboard / slide-over-drawer-tabs  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Slide-over detail drawer with tabbed sections
- paths: dashboard/styles.css, dashboard/app.js, dashboard/index.html
- summary: min(720px,100%) right drawer with scrim, role=dialog aria-modal, a visibility transition so closed drawers leave the tab order, focus trap with return, and a tab strip built by buildDrawerNav (Availability, Homepage, Response, TLS, Security, Vitals, SEO, AEO, Accessibility, Traffic, Search, Issues, Work, Portal, Setup, WordPress).
- interface: #drawer[role=dialog][aria-modal], .drawer-nav [role=tab], buildDrawerNav(body)
- external: 
- parameterise: Make sections a config list, add an overflow tab menu, fix the narrow-width header layout.
- evidence: The CSS concedes twelve-plus tabs wrap and the real fix is fewer sections; the committed mobile-drawer.png shows the title clipped at 375px.

## web-dashboard / client-status-portal-page  [experience]  reuse=3 maturity=4 coupling=high effort=L
- name: Client-facing status portal page
- paths: src/clientPortal.js
- summary: 1,566-line single-column (max 760px) private page with a coloured-edge 'Right now' card, uptime strip, speed hero and chart, vitals, security, search, work list, 'Invoices due' with 'View and pay', contact footer (WhatsApp, call, email), noindex and no-referrer meta, print styles, and rules such as 'Every figure says when it was measured' and a sourced-from footer line built from what is present.
- interface: buildClientPortal(), renderClientPortal(model, agency, {base}), shareMessage, isClientView, hasContact
- external: /fonts route for Manrope
- parameterise: Replace the monitoring model with a generic status-page schema, adopt shared tokens, share the A4/portal status colours.
- evidence: Own STYLES at line 1262 with a fifth token set (good #0ca30c, warn #fab219, bad #d03b3b, radius 18px); the min-width:0 fix for pasted URLs is documented.

## web-design / wordpress-tailwind-theme-scaffold  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: WordPress and Tailwind theme scaffold
- paths: websites/brev-theme/package.json, websites/brev-theme/tailwind.config.js, websites/brev-theme/src/input.css, websites/brev-theme/functions.php, websites/brev-theme/header.php, websites/brev-theme/footer.php, websites/brev-theme/front-page.php, websites/restaurant-theme/tailwind.config.js, websites/restaurant-theme/functions.php, websites/prettyumakeovers/wordpress-theme/functions.php
- summary: Common spine of three WordPress themes: Tailwind 3.4 build from src/input.css to style.css, PHP templates (front-page, page, single, header, footer), enqueue scripts, preload hero, theme-color meta.
- interface: npm scripts build Tailwind; WordPress template hierarchy.
- external: tailwindcss ^3.4.1, WordPress, Astra parent theme (brev)
- parameterise: Theme name, text domain and tokens from config; strip emoji content.
- evidence: Three themes shipped as zips; brev is an Astra child theme.

## rolo / settings-page-template  [experience]  reuse=5 maturity=2 coupling=medium effort=M
- name: Settings page template
- paths: lib/features/settings/presentation/settings_screen.dart, lib/features/settings/presentation/connected_accounts_screen.dart
- summary: Long scrolling settings: profile card (avatar picker + edit name dialog), 'Visual Interface' (dark switch + accent dots), 'Connected Intelligence' (provider rows), 'Cloud Sync & Backup' (online dot, last synced, pending chip, import/enrich/mirror/push/backend URL/sign out), 'Data & Export' (CSV/vCard/import). Uppercase section eyebrows over GlassCard groups.
- interface: SettingsScreen; _showEditProfileDialog; _showBackendUrlDialog
- external: file_picker ^10.3.10, image_picker ^1.1.2, share_plus ^12.0.1
- parameterise: Split into declarative sections of SettingsTile; move actions to controllers; confirm destructive actions; persist theme; account/profile/billing slots for other apps.
- evidence: Used; 916-line file mixing UI and side-effects. No tests (repo has no test/ dir).

## clinicos / settings-vertical-tabs-template  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: Settings page with vertical tab navigation
- paths: frontend/src/pages/Settings.jsx
- summary: Left vertical tab list of repeated buttons (active bg-blue-50 text-blue-700) switching sub-panels (clinic profile, billing settings, team table with add-staff modal, WhatsApp, attendance, schedules, referral network, offline sync hub). 2648-line file with all panels inline.
- interface: Page component with activeTab state and conditional panels.
- external: react-query hooks, lucide-react
- parameterise: Config-driven tabs (id, label, icon, roles, component), URL-synced active tab, shared FormSection and SaveBar primitives.
- evidence: Read in slices; the tab-button markup is copy-pasted for every tab.

## cohost / onboarding-wizard  [experience]  reuse=3 maturity=3 coupling=high effort=L
- name: Step wizard with progress nav
- paths: components/onboarding/OnboardingWizard.tsx, app/onboarding/page.tsx
- summary: 822-line four-step wizard (property, calendar, guide, messages, done) with a labelled progress nav (aria-current=step), focus moved to each step heading, per-step skip, and shared inputCls/primaryBtn/skipBtn class strings.
- interface: <OnboardingWizard firstName appUrl propertyId propertyName .../>
- external: framer-motion, lucide-react
- parameterise: Step definitions array; extract a generic <Stepper> and step container.
- evidence: Audit UI-desktop-31a (h1 focus ring visible after step change).

## edubuddy / page-template-health-checks-exception-queue  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: System-health page template (SLA hero, invariant checklist, exception queue)
- paths: src/app/(app)/fees/reconciliation/page.tsx
- summary: Trust page: hero SLA figure with 2x2 percentile tiles, a Card listing named checks (CheckCircle2/AlertTriangle icon + label + detail row per check, 'All passing' / 'Attention needed' badge), supporting stat tiles and explanatory Notes, and an exception-queue table (kind label map, SEV badge via tone map, suggested resolution, Resolved/Open badge with relative time) with an EmptyState.
- interface: Server Component page; constants SEVERITY_TONE and KIND_LABEL show the enum-to-tone/label map pattern.
- external: next ^16.3.1, lucide-react ^1.31.0
- parameterise: Extract <CheckList checks/>, <ExceptionTable rows kindLabels severityTone/> and a generic 'status page' shell.
- evidence: Rendered in both themes (exp-04); the best-composed screen; stays inside its card at 390 (scrollWidth 375). Pattern generalises to ops/status/audit consoles; the content is ledger-specific.

## edubuddy / role-variant-dashboard-pattern  [experience]  reuse=3 maturity=3 coupling=high effort=S
- name: Role-variant page pattern (different page per role, with an explanatory Note)
- paths: src/app/(app)/dashboard/page.tsx
- summary: Pages branch on a field-level permission (canReadField(session,'financial')) before issuing queries: teachers get a smaller page of StatTiles plus a Note titled 'What you cannot see here, by design' instead of a page with hidden panels; nav is filtered the same way.
- interface: canReadField(session, domain) / can(session, permission) gate at the top of a server page.
- external: 
- parameterise: Turn into a <RoleGate variants={{financial: <A/>, default: <B/>}}/> helper plus a standard 'restricted by design' Note.
- evidence: Verified live: switching to Class Teacher renders the reduced page (exp-05) and the sidebar shrinks to Attendance, Progress cards, Evidence portfolio.

## evntx / onboarding-wizard  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: First-run onboarding wizard
- paths: apps/web/src/app/onboarding/_components/onboarding-wizard.tsx, apps/web/src/app/onboarding/_components/steps.ts, apps/web/src/app/onboarding/_components/setup-checklist-card.tsx
- summary: Six-step guided setup (organisation, GSTINs and states, numbering, cost codes, vendors and clients, sample event) with stepper, heading focus on step change, sidebar progress strip and deletable sample data.
- interface: OnboardingWizard, steps.ts config
- external: 
- parameterise: Replace steps; keep wizard shell and progress strip.
- evidence: Axe-covered route list includes onboarding flows in e2e; PRD section 8 first-run flow.

## expenseflow / reports-page-template  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: Reports page template (actions, filter bar, stat row, chart cards)
- paths: dashboard/index.html:274-318, dashboard/index.html:391-394, dashboard/index.html:789-849, dashboard/index.html:1276-1308
- summary: Action row (Export CSV primary, Print outline), filter bar (date from/to, category), three stat tiles, a 2-up card row (by category, top spenders) and two full-width cards (monthly, status); 2-up grid collapses at 1100px.
- interface: renderReports(); classes .report-actions .report-filters .report-stat-row .report-grid .report-card .report-card-full .report-title
- external: 
- parameterise: Section schema (title, chart type, data endpoint), shared formatters, print stylesheet, server-side aggregation.
- evidence: Rendered in exp-03. Aggregation is client-side over the 500 fetched rows; Print Report calls window.print() with no print stylesheet; average prints three decimals.

## expenseflow / glass-login-telegram-approval  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: Glass login overlay with two-path passwordless Telegram login
- paths: dashboard/index.html:347-380, dashboard/index.html:622-646, dashboard/index.html:945-1058, dashboard/login_pattern.png
- summary: Full-screen overlay (#08080a plus pattern at 60% opacity) with a centred 380px glass card (rgba(26,26,32,0.75), blur 12px saturate 180%, 20px radius, 0 30px 60px shadow): logo, title, /login instruction, status line, username request form, polling state with spinner. Flow: ?login_token exchange, or username request then Approve in Telegram while the page polls every 2s; token stripped from the URL.
- interface: checkAuth(), requestTelegramLogin(), startPolling(token); endpoints /api/auth/token, /api/auth/request-link, /api/auth/poll
- external: Telegram bot (approval button)
- parameterise: Brand assets and copy, auth endpoint paths, theme-safe colours, form semantics, aria-live status, remove duplicate instructions.
- evidence: Rendered (exp-01). In light theme the title uses var(--white) (#111) on the dark card, contrast 1.09 measured; inputs not in a form so Enter does nothing; mostly inline styles; competing instructions.

## isw / today-view-cards  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Today view (role-specific to-do cards, setup checklist)
- paths: apps/web/components/today/today-section.tsx, apps/web/app/(dashboard)/today/page.tsx, apps/web/lib/getting-started.ts, apps/web/app/(dashboard)/admin/getting-started.tsx
- summary: Landing page per role: greeting by IST day-part, TodaySection cards with a tone bar (red, gold, neutral), urgent tint, count pill, staggered fade-up and a green check empty state; a getting-started checklist whose done flags come from data.
- interface: <TodaySection .../>
- external: lucide-react
- parameterise: Extract TodaySection and the checklist helper; the queries stay per app.
- evidence: PRD rule 'a Today view per role'; today/page.tsx is 630 lines of domain queries.

## isw / public-token-portal-pages  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Public token-link portal pages (badge, agenda, recap, survey, investor)
- paths: apps/web/app/badge/[qrToken]/page.tsx, apps/web/app/agenda/me/[qrToken]/page.tsx, apps/web/app/recap/[qrToken]/page.tsx, apps/web/components/shared/portal-link-expired.tsx, apps/web/lib/qr.ts
- summary: Mobile-first pages opened from an emailed or QR link with no login: navy header, content card, tricolor rule footer, QR rendered as inline SVG, signed expiring link and a shared PortalLinkExpired state; the browser tab never says 'ISW OS'.
- interface: PortalLinkExpired; qr.ts: signedBadgeUrl, signPortalUrl, verifyPortalLink (valid/invalid/expired), renderQrSvg(text,size)
- external: qrcode
- parameterise: Token verification and page copy.
- evidence: Only the badge page was read in depth; others share the layout by convention.

## mrko / app-shell-sidebar-header-cmdk  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Dashboard shell with sidebar, header command palette and quick actions
- paths: agency-os/src/components/layout/AppShell.tsx, agency-os/src/components/layout/Sidebar.tsx, agency-os/src/components/layout/Header.tsx, agency-os/src/components/layout/QuickActions.tsx, agency-os/src/app/(dashboard)/layout.tsx
- summary: Layout with module-aware sidebar, cmd-K palette over pages and entities, derived notifications (overdue invoices, follow-ups) and a keyboard-shortcut FAB.
- interface: AppShell, Sidebar, Header, QuickActions components.
- external: lucide-react, framer-motion, zustand
- parameterise: Navigation registry, searchable-entity providers, notification rules.
- evidence: Header is 692 lines and bound to the CRM store.

## picasso / dashboard-overview-template  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Attention / in-flight / trend / changes overview
- paths: src/app/b/[brandSlug]/page.tsx, src/components/shell/overview/attention-queue.tsx, src/components/shell/overview/in-flight.tsx, src/components/shell/overview/trend.tsx, src/components/shell/overview/changes.tsx, src/components/shell/overview/collapse-changes.ts, tests/unit/shell/collapse-changes.test.ts
- summary: Dashboard answering what needs me, what is running, how is it trending and what changed, with a pure collapse function that merges repeated change entries.
- interface: Overview widgets taking server-query rows
- external: 
- parameterise: Row shapes are domain-specific.
- evidence: 10 collapse-changes tests.

## picasso / external-share-surface  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: External reviewer share page (no shell, mobile-first)
- paths: src/app/share/layout.tsx, src/app/share/[token]/page.tsx, src/components/share/share-surface.tsx, src/components/share/share-unavailable.tsx, src/components/share/skip-link.tsx
- summary: A page for outsiders: no navigation, noindex, its own skip link, 44px-plus touch targets, aria-live decision count, max-w-3xl column, and not-found copy identical for no-such and not-permitted.
- interface: /share/[token] route, ShareSurface, ShareUnavailable
- external: 
- parameterise: Item type and decision actions.
- evidence: Accessibility rules stated in ARCHITECTURE.md; no unit tests.

## planet-group / home-magazine-template  [experience]  reuse=3 maturity=3 coupling=high effort=L
- name: Magazine home page composition (14 sections)
- paths: apps/site/src/pages/index.astro, apps/site/src/styles/brisk.css
- summary: Home assembled from stories reel, cover story + curator stack, four icon hub cards, ranked trending strip, 48h itinerary tabs, on-page search band, events strip, photo pillar hubs, bento registry panels, dish tiles, 35mm filmstrip, pull quote, bucket-list checklist and sponsor + newsletter. All content is derived from city.json, guides and registries so no copy is hard-wired except section chrome.
- interface: Data: city.hubs, city.dishes, city.itineraries, city.hero.featuredGuideSlug/curatorGuideSlugs, guides(), events(), registries
- external: 
- parameterise: Split into section components with props; section order/visibility from config; replace inline styles with classes; remove Mysuru naming.
- evidence: Home page of all 6 portals; heavy inline styles; legacy 'mysuru-*' class names.

## stridez / broadsheet-front-page-template  [experience]  reuse=3 maturity=3 coupling=high effort=L
- name: Broadsheet front-page template
- paths: src/app/(main)/_home/nameplate.tsx, src/app/(main)/_home/day-band.tsx, src/app/(main)/_home/folio.tsx, src/app/(main)/_home/lead-frame.tsx, src/app/(main)/_home/lead-package.tsx, src/app/(main)/_home/meeting-package.tsx, src/app/(main)/_home/race-table.tsx, src/app/(main)/_home/results-package.tsx, src/app/(main)/_home/week-grid.tsx, src/app/(main)/_home/the-off.tsx, src/app/(main)/_home/going-ladder.tsx, src/app/(main)/_home/section-rule.tsx, src/app/(main)/_home/broadsheet.module.css
- summary: Newspaper-style front page: large serif date nameplate with an ear table, day band, lead with a drop cap and two-column standfirst at lg, meeting packages, rules instead of boxes, and scoped CSS-module motion that only runs under no-preference.
- interface: Nameplate, DayBand, Folio, LeadFrame, LeadPackage, SectionRule.
- external: 
- parameterise: Keep the layout grammar (nameplate, lead, rules) and replace content models.
- evidence: Screenshot 01; hero contrast measured for the day band.

## tcktng / checkout-flow-ui  [experience]  reuse=3 maturity=3 coupling=high effort=L
- name: Checkout page with stepper, summary and hold timer
- paths: src/app/checkout/page.tsx
- summary: 845-line page: stepper, sign-in nudge, group-discount banner, HoldCountdown, order summary (collapsed card on phones). Stepper uses emoji icons and a hard-coded current step.
- interface: page default export.
- external: Razorpay
- parameterise: Split into Stepper, SummaryCard, Banner; drive step from state.
- evidence: Production checkout; lessons in Inconsistencies.

## tcktng / embed-widget-shell  [experience]  reuse=3 maturity=3 coupling=high effort=S
- name: Embeddable widget shell
- paths: src/app/embed/[slug]/page.tsx, next.config.ts
- summary: Page with its own inline style block, forced data-theme='dark', Header/Footer/BottomNav/Cookie notice suppressed, frame-ancestors * header while the rest of the app sends X-Frame-Options SAMEORIGIN.
- interface: /embed/[slug].
- external: 
- parameterise: Replace content; keep the header and chrome-suppression recipe.
- evidence: Documented header split in next.config.ts.

## tcktng / catalog-home-sections  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Home page sections (rails, organiser band, city tiles)
- paths: src/components/HomeEventSections.tsx, src/app/(home)/page.tsx
- summary: 708-line section library: SectionHeader (pulsing dot, font-display text-xl, 'See all'), event rails, organiser band, city tiles.
- interface: SectionHeader, PosterCard, rails.
- external: 
- parameterise: Section registry from config; remove duplicated helpers.
- evidence: Home page.

## vep / key-login-card  [experience]  reuse=3 maturity=3 coupling=low effort=S
- name: Centred key-entry (gate) card for operator consoles
- paths: apps/web/src/app/admin/page.tsx, apps/web/src/app/erp/page.tsx
- summary: max-w-sm card with icon tile, title, one-line purpose, password input (min-h-11, font-mono), full-width submit with spinner, role=alert error; ERP variant has a RuledPaper banner. Distinguishes wrong key (401/403) from service trouble in the message; key kept in sessionStorage only.
- interface: local state key/authedKey/error/busy; POST header x-admin-key
- external: lucide-react
- parameterise: Generalise to <GateCard title blurb onSubmit(secret)>; swap the header for the app's auth; keep the 401-vs-5xx message split.
- evidence: Two copies exist (admin, erp) with slightly different markup.

## web-design / wp-theme-auto-seed-and-cpt-patterns  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: WordPress auto-seed, CPT and JSON-LD patterns
- paths: websites/brev-theme/functions.php, websites/restaurant-theme/functions.php, websites/prettyumakeovers/wordpress-theme/functions.php
- summary: Theme functions that auto-seed pages/posts on init, force /%postname%/ permalinks, register CPTs and taxonomies and emit hand-rolled schema JSON-LD.
- interface: init hooks, register_post_type menu_item/portfolio_item/client_testimonial, Customizer, JSON-LD output.
- external: 
- parameterise: Page list, slugs, CPT names; seed once behind a version option; remove fake ratings.
- evidence: brev functions.php read in full (986 lines); runs lookups on every request; hard-coded aggregateRating and price; no tests.

## web-design / event-convention-page-template  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Event and convention page template
- paths: global-alumni-convention-2026.html, tools/package_standalone_html.py
- summary: Transparent-to-navy-glass fixed header, countdown hero, pillars, president letter, agenda marquee, photo grid, past events collage, pricing cards with FAQ, venue, final CTA, membership, mobile nav drawer, registration nudge, scroll progress, cursor glow.
- interface: Single page; Lenis and GSAP from CDN.
- external: Lenis, GSAP
- parameterise: Split into sections and data; ship images as files.
- evidence: 2956-line, 3.2MB single file with base64 images; nav wraps to two lines at 1280px.

## dd / directory-page-template  [experience]  reuse=4 maturity=2 coupling=medium effort=M
- name: Directory page template (strip, header, hero + stats, sticky console, three views, empty, footer)
- paths: exhibitors.html
- summary: Dark list page: announcement strip, sticky header, hero with pill eyebrow (rust/10 bg, rust/30 border, 12px uppercase), 36px H1 and stat strip, sticky filter console, main max-w-7xl with grid 1/2/3 columns gap-5 (cards), table or floor-plan viewer, empty state, footer (#141414, 12px gray-500, three links). Uses flex min-h-screen column so the footer sticks to the bottom.
- interface: Single HTML file with inline script
- external: Tailwind Play CDN
- parameterise: ListPage({header, hero, filters, views, empty}) bound to a data adapter.
- evidence: Screenshots 02 to 04 and 06. Tailwind Play CDN script is render-blocking and logs a production warning; 63KB dataset inlined in the HTML (duplicate of data/exhibitors_enriched.json). Footer link 'Home Clone' exposes that this is a clone of designdemocracy.in.

## ecom / billing-and-pricing-pages  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Pricing, billing and entitlement UI contract (pages plus JSON shapes)
- paths: templates/billing.html, templates/pricing.html, templates/index.html:450-490
- summary: Public pricing page (monthly/annual and currency toggles), billing page (plan, quota, packs, ledger, API keys, portal button) and the window.refreshEntitlement badge and low-balance bar fed by /api/credits; defines the JSON contract between billing routes and the browser.
- interface: POST /billing/subscribe {plan_id, interval}, POST /billing/checkout {pack_id}, POST /billing/portal -> {url}/{error}; POST /api/keys {name} -> {key}; GET /api/credits -> billing_state
- external: flask/jinja
- parameterise: Copy, brand, data-driven plan cards, shared toast helper (duplicated across templates), CSRF token on fetch POSTs; visual design is for the experience lens
- evidence: No tests; pages are standalone with inline CSS/JS and no base template.

## edubuddy / page-template-analytics-detail  [experience]  reuse=4 maturity=2 coupling=high effort=M
- name: Analytics detail page template (hero + KPI row + chart grid + table + side list)
- paths: src/app/(app)/fees/page.tsx
- summary: Detail page for one domain area: PageHeader with a secondary action link, one hero Card, a 4-up KPI row, two 2-column chart rows (line+bar, bar+progress list inside ChartFrame), then a 1.4fr/1fr row with a TableWrap card (recent items with Badge latency) and a side column (ranked list card, governance Note).
- interface: Server Component page; pattern only.
- external: next ^16.3.1, lucide-react ^1.31.0
- parameterise: Add min-w-0 to grid children (or a <Grid> helper that does), constrain hero caption, give the progress-list chart its own component (RealisationBars), responsive chart widths.
- evidence: Screenshot exp-03 shows two real layout defects at 1440 (hero stat grid crushed by the long caption) and a horizontal page overflow at 390 (scrollWidth 652 vs 390) caused by the Card holding the table sitting directly in a grid without min-w-0.

## picasso / page-title-display-type  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: PageTitle and DisplayType
- paths: src/components/shell/page-title.tsx, src/components/shell/display-type.tsx
- summary: Display-face h1 wrapper (1.75rem, leading 1.1, tracking -0.01em) intended as the only way to render a page heading.
- interface: <PageTitle>, <DisplayType>
- external: 
- parameterise: Make it the enforced h1 (lint rule); about 21 pages still use inline h1 classes and PageTitle is used 7 times.
- evidence: Partial adoption documented under Inconsistencies; comment still says serif.

## rolo / dashboard-home-template  [experience]  reuse=4 maturity=2 coupling=high effort=M
- name: Dashboard / home template
- paths: lib/features/dashboard/presentation/dashboard_screen.dart
- summary: Sliver home screen: greeting header with initials avatar and 4 icon actions, 2-up stat cards, donut health card with legend, 'today's events' card, 'daily outreach' card with sync pill, 100 dp bottom padding for the nav. Time-aware greeting.
- interface: DashboardScreen (ConsumerWidget) with private cards
- external: fl_chart, go_router, flutter_riverpod
- parameterise: Make a DashboardTemplate(header, kpis[], sections[]) of card slots; remove personal literals; real greeting by locale; empty/loading skeletons.
- evidence: Main tab; hard-coded owner name/initials and placeholder deltas. No tests (repo has no test/ dir).

## rolo / splash-onboarding-intro  [experience]  reuse=4 maturity=2 coupling=medium effort=S
- name: Splash and welcome/onboarding
- paths: lib/features/onboarding/presentation/splash_screen.dart, lib/features/onboarding/presentation/onboarding_screen.dart
- summary: Animated splash (logo scale + shimmer, wordmark fade/slide, spinner, fixed 2.5 s timer) and a welcome screen (glass logo tile, wordmark with accent, tagline, 3 value-prop cards with staggered 200 ms fades, full-width CTA, sign-in link). The welcome route is never reached and the sign-in link is a no-op.
- interface: SplashScreen, OnboardingScreen, _ValuePropCard({icon,title,description})
- external: flutter_animate ^4.5.2, phosphor_flutter
- parameterise: Take brand (logo widget, name, tagline), value props list and CTA callbacks as parameters; skip artificial 2.5 s delay (wait for init); respect reduced motion; real first-run flag and auth gate.
- evidence: Splash is live; onboarding is orphaned. No tests (repo has no test/ dir).

## dd / festival-home-page-template  [experience]  reuse=3 maturity=2 coupling=high effort=L
- name: Event landing page composition (ticker, hero, speakers, content rails, partners, press, social, gallery, footer)
- paths: index.html, app.js, styles.css
- summary: Ordered sections: announcement ticker; sticky nav; full-screen hero slider; giant title + stats; 'The Voices That Will Lead' speaker carousel; DD Talks rail; Special Exhibitions split hero (773px) + cards; DD Focus; Magazine two-up + 'Fresh Perspectives'; rust Partners accordion; Newsroom (3 press cards + portrait); Instagram follow; Throwback collage; footer banner; newsletter; link columns; legal. Page gutters 20/30/40px, vertical rhythm 40/60/120px.
- interface: Static HTML
- external: Tailwind CSS, lucide
- parameterise: Assemble from MediaCard, SectionHeader, Carousel, Accordion, Footer modules driven by a content model.
- evidence: Rendered end to end (13,671px tall at 1440). Contains 154 images (143 hotlinked from admin.designdemocracy.in), 33 unique internal links of which only /exhibitors resolves, 6 /_next/static/media image URLs that 404, and 3 dead skeleton sections (320px, 600px and 250px grey blocks).

## mrko / client-portal-shell  [experience]  reuse=3 maturity=2 coupling=high effort=L
- name: Client portal shell and approval flow
- paths: agency-os/src/app/(client-portal)/layout.tsx, agency-os/src/app/(client-portal)/client/dashboard/page.tsx, agency-os/src/app/(client-portal)/client/page.tsx
- summary: Sticky glass header, tab bar (Overview, Deliverables, Invoices, Analytics, Chat) with amber count badges, progress bar, stat cards, 'Awaiting Your Approval' cards (approve or request revision), CSV download, bottom-sheet style revision modal.
- interface: 
- external: 
- parameterise: Split the 1442-line page into tab components; revision submit is fake (shows success, sends nothing) and logo is a hard-coded 'A'; needs real persistence before reuse.
- evidence: Unverified in browser; read from source.

## mrko / public-portfolio-site  [experience]  reuse=3 maturity=2 coupling=medium effort=L
- name: Public portfolio gallery, detail and collections
- paths: agency-os/src/app/(public)/portfolio/page.tsx, agency-os/src/app/(public)/portfolio/[slug]/page.tsx, agency-os/src/app/(public)/portfolio/[slug]/ProjectDetailClient.tsx, agency-os/src/app/(public)/portfolio/collections/[slug]/page.tsx, agency-os/src/app/(public)/portfolio/layout.tsx, agency-os/src/app/(public)/layout.tsx
- summary: Dark showcase site (radial bg #0d1a2e to #060b14), hero, featured-tag pills, search and filters panel, grid/list toggle, stagger animation, project detail with YouTubeEmbed, ImageLightbox (Esc closes), MediaArea, and password-gated collections.
- interface: 
- external: framer-motion, next/og
- parameterise: Fix invalid opacity utilities (bg-white/6 makes the search input white-on-white; border-white/8 falls back to a bright default border); filterService is never sent to the API; give public pages their own theme tokens instead of white overlays remapped by :root:not(.dark).
- evidence: Screenshot-verified defects; has SEO bundle (separate module).

## rolo / icon-grid-list-page  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: Icon-card grid page + list detail
- paths: lib/features/lists/presentation/lists_screen.dart, lib/features/lists/presentation/list_detail_screen.dart
- summary: Segmented 'My / Smart' toggle over a 2-column grid of emoji cards (name, count, sparkle for rule-based); detail page with three summary stats and member rows; add-list dialog with emoji + name.
- interface: ListsScreen; ListDetailScreen({listId, listName}); _ListCard({id, emoji, name, color, isSmart})
- external: emoji_picker_flutter (declared, unused)
- parameterise: Generic CollectionGrid(items, onCreate) and DetailHeaderStats(stats[]); real emoji picker; confirm-delete and rename.
- evidence: Used. No tests (repo has no test/ dir). Default title 'Investors' leaks if route extra is missing.

## web-design / astro-dark-scroll-site-starter  [experience]  reuse=3 maturity=2 coupling=low effort=M
- name: Astro dark scroll site starter
- paths: websites/demo-site/package.json, websites/demo-site/src/pages/index.astro, websites/demo-site/src/styles/global.css
- summary: Astro 6 page with skip link, Restaurant JSON-LD, Lenis plus GSAP ticker, Three.js scroll scene, magnetic buttons, spotlight grid and noise overlay.
- interface: Astro page and global CSS.
- external: astro ^6.4.6, gsap ^3.15.0, three ^0.184.0, @studio-freight/lenis ^1.0.42
- parameterise: Split into Astro components; add mobile nav and reduced-motion.
- evidence: Single 601-line page; no mobile menu (nav hidden at 768px and below); body cursor none.

## dd / collage-gallery-grid  [experience]  reuse=2 maturity=2 coupling=high effort=M
- name: Asymmetric captioned collage gallery (absolute percent layout)
- paths: index.html:105 (Throwback to DD 2025)
- summary: Desktop: a relative box with padding-bottom 38% and six absolutely positioned tiles (e.g. left 0% top 7.2% width 19.99%; left 45.58% top 0.11% width 25.07%) each with its own aspect ratio and a 1.125rem/1.2 #3A3A3B caption; mobile: 2-col grid with 20-21px gaps and hand-tuned aspect ratios (210/346, 171/171, 362/208).
- interface: Static markup
- external: 
- parameterise: Collage({tiles:[{img, x, y, w, ratio, caption}]}) or CSS grid areas.
- evidence: Pixel positions were copied from a design export; tiles have alt='' despite captions.

## web-design / shopify-os2-theme-kit  [platform]  reuse=2 maturity=2 coupling=medium effort=M
- name: Shopify OS 2.0 saree theme kit
- paths: websites/HOR
- summary: Shopify OS 2.0 theme with sections/snippets/templates, blouse customizer, currency selector with hard-coded rates and a theme zipper.
- interface: Liquid sections/snippets, assets/theme.js currency selector, package_theme.py.
- external: 
- parameterise: Live exchange rates, brand strings.
- evidence: README plus theme.js sampled; static rates will go stale; no tests.
