# admin-console  (55 modules in 17 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## evntx / feature-flags-kill-switch  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Platform feature-flag catalogue with per-tenant overrides and kill switches
- paths: packages/core/src/platform.ts, packages/core/src/seed/platform.ts, packages/db/src/schema/admin.ts, packages/db/sql/010_grants.sql
- summary: feature_flag_def (platform catalogue, read-only to the app role) plus tenant_feature_flag; FEATURE_FLAGS and FEATURE_FLAG_DEFS with defaults (all Phase 2 flags off) and isFeatureEnabled(ctx, key)
- interface: packages/core/src/platform.ts: FEATURE_FLAGS (payout_orchestration, einvoice, tally_bridge, zoho_sync, whatsapp_interactive, esign, payment_links, ai_assist, multi_gstin, internal_costs, bank_verification, verification_live), FEATURE_FLAG_DEFS, isFeatureEnabled(ctx, key), upsertFeatureFlagDefs(systemCtx); ops setTenantFlag/setGlobalFlag.
- external: drizzle-orm
- parameterise: The flag keys and descriptions; optionally add percentage or role scoping.
- evidence: Used by notify, payouts, einvoice, sync; flag defaults are test-fixtured in packages/db/test/fixture.ts.

## isw / admin-operations-console  [platform]  reuse=5 maturity=4 coupling=medium effort=L
- name: Admin console pages (users, audit, operations, health, AI runs, webhooks, data requests, seasons)
- paths: apps/web/app/(dashboard)/admin, apps/web/components/admin, apps/web/lib/actions/admin-ops.ts, apps/web/lib/actions/operations.ts, apps/web/lib/getting-started.ts
- summary: Reference admin surface: role management, job runner, system health, AI review, webhooks, API keys, email suppression, data requests, season and venue management, format templates, getting-started checklist.
- interface: Next App Router pages under /admin guarded by requireRole(SUPER_ADMIN or specific roles).
- external: @isw/ui components
- parameterise: Each Foundry module contributes its admin panel; shell supplies layout.
- evidence: Many admin specs (admin-grant-booth-staff, admin-super-admin-guards, system-health, ai-review-queue, webhook-delivery); runbook documents each screen.

## nitksaa / settings-kill-switch-store  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Typed key-value settings store with kill switches and caps
- paths: src/lib/settings.ts, src/lib/settings-constants.ts, src/server/actions/settings.ts, src/app/(app)/settings/, src/components/settings/, tests/unit/settings/
- summary: app_setting key/value table (JSON text) with SETTING_DEFAULTS as const, shape-checked reads (a stored 'false' string falls back to the default so a kill switch cannot silently invert), getSetting/getSettings/setSetting(key, value, updatedBy). Defaults ship dangerous features OFF (enrichment_enabled, bulk_send_enabled, ai_assists_enabled false). Settings screen also renders driver status for email, storage, AI and jobs.
- interface: getSetting(key), getSettings(keys), getAllSettings(), setSetting(key, value, updatedBy), SETTING_DEFAULTS.
- external: 
- parameterise: Replace SETTING_DEFAULTS; keep the client-safe constants file separate from the server-only reader.
- evidence: tests/unit/settings (7 files); settings-constants.ts is the client-safe sibling (no server-only import).

## stridez / feature-flags-db-env  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Database-backed feature flags with env override and audited ops page
- paths: src/lib/flags.ts, src/app/ops/flags/actions.ts, src/app/ops/flags/page.tsx, src/lib/seed/reference.ts
- summary: A feature_flags table with a 15-second process cache, a FLAG_<KEY> environment override, typed defaults (ai_features false, live_odds false, premium_gate true, locale_hi false, ingest_* true, web_push true, trackwork true), and an admin-only /ops/flags page whose server action writes an audit row. The module is deliberately not server-only so tsx scripts can import it, guarded by an architecture test.
- interface: FLAG_DEFAULTS; type FlagKey; flag(key): Promise<boolean>; allFlags(); setFlag(key, enabled, updatedBy?); invalidateFlagCache(); flagRow(key).
- external: env: FLAG_<KEY> (for example FLAG_AI_FEATURES)
- parameterise: Replace FLAG_DEFAULTS with the next app's keys; move the flag descriptions out of seed/reference.ts into the defaults map; keep the audit write.
- evidence: No dedicated flags test; used as fixtures in tests/entitlements/resolve.test.ts and tests/ingestion/ops.test.ts; an architecture test asserts the module stays free of server-only.

## cohost / admin-broadcast-and-csv-export  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Admin broadcast and CSV export
- paths: app/api/admin/broadcast/route.ts, app/api/admin/export/users/route.ts, app/admin/broadcast/page.tsx, lib/csv.ts
- summary: Broadcast notification to all users in batches of 500 and a users CSV export capped at 50,000 rows, with csvCell guarding against spreadsheet formula injection.
- interface: csvCell(value); POST /api/admin/broadcast; GET /api/admin/export/users.
- external: 
- parameterise: Columns and audience filters.
- evidence: Tests: validation.test.ts and dashboard-guest-list.test.ts cover csvCell.

## evntx / operator-console-break-glass  [platform]  reuse=4 maturity=4 coupling=medium effort=L
- name: Platform operator identity, /ops console and audited break-glass access
- paths: packages/core/src/identity/operator.ts, packages/core/src/ops/auth.ts, packages/core/src/ops/service.ts, packages/core/src/ops/index.ts
- summary: A separate operator identity (own table, email code plus TOTP, 12 hour session, cookie manch_ops_session) and /ops console to manage tenants and rule sets
- interface: identity/operator.ts: requestOperatorCode, checkOperatorCode, openOperatorSession, verifyOperatorCode
- external: Redis, TOTP module, env: MANCH_SESSION_SECRET
- parameterise: Replace the tenant lifecycle verbs and the rule-set pages
- evidence: docs/modules/admin.md and hardening.md; hardening.spec.ts and admin.spec.ts e2e

## evntx / tenant-admin-settings-console  [platform]  reuse=4 maturity=4 coupling=medium effort=L
- name: Tenant admin console: onboarding, organisation, users, series, policies, cost codes, notifications
- paths: packages/core/src/admin/onboarding.ts, packages/core/src/admin/organisation.ts, packages/core/src/admin/users.ts, packages/core/src/admin/policies.ts
- summary: Settings area with a nav and guard: organisation profile, team members and roles (invite, change role, deactivate, MFA status), series editor
- interface: core/admin/users.ts: listTeam, inviteUser, resendInvite, revokeInvite, setMemberRoles, deactivateMember
- external: audit module, notify module, rbac matrix
- parameterise: Replace GSTIN, cost-code and series screens with the new app's tenant configuration
- evidence: docs/modules/admin.md; admin.test.ts; admin.spec.ts Playwright project; 13 core admin files.

## getfit / feature-flags-tenant-settings  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: Per-tenant feature flags and settings defaults
- paths: src/server/db/types.ts, src/modules/conversations/reply-mode.ts
- summary: FeatureFlags and DEFAULT_TENANT_SETTINGS live on the tenant row (including custom roles, caps and the ai_conversation flag defaulting to false); consumers derive state from the flag so there is one source of truth.
- interface: tenant.settings, FeatureFlags, DEFAULT_TENANT_SETTINGS
- external: 
- parameterise: Flag and settings keys; add a settings screen generator.
- evidence: reply-mode.test.ts documents the single-source-of-truth fix.

## nitksaa / kill-switch-indicator-and-flag-cards  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Kill-switch indicator and feature-flag cards
- paths: src/components/app-shell/kill-switch-badge.tsx, src/components/app-shell/types.ts, src/components/settings/flags-panel.tsx
- summary: Sidebar footer popover 'N features paused' (PowerOff, text-warning) that lists what is off and what each switch's whenOff does; settings flag cards get a 3px warning left border when off and ask for confirmation only when turning ON.
- interface: KILL_SWITCHES = {key,label,whenOff}[]; <KillSwitchBadge paused/>; <FlagsPanel/>
- external: 
- parameterise: 
- evidence: screenshot 05

## nitksaa / settings-crud-panels  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Settings tabs and Dialog-CRUD panels
- paths: src/components/settings/branches-panel.tsx, src/components/settings/chapters-panel.tsx, src/components/settings/rejection-reasons-panel.tsx, src/components/settings/populations-panel.tsx, src/components/settings/caps-form.tsx, src/components/settings/settings-tabs.tsx, src/app/(app)/settings/layout.tsx
- summary: Settings layout with PageHeader and link tabs (-mb-4 rule), each panel a table plus Dialog create/edit with EmptyState and ActionResult field errors. Settings content is a centred narrower column than the dashboard.
- interface: 
- external: 
- parameterise: 
- evidence: tests/unit/settings covers actions, meta and parsing (no panel component tests); screenshot 05

## stridez / ops-console-shell-audited-actions  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Internal operations console shell with audited server actions
- paths: src/app/ops/layout.tsx, src/app/ops/page.tsx, src/app/ops/loading.tsx, src/app/ops/error.tsx, src/app/ops/_components/action-result.ts, src/app/ops/_components/format.ts, src/app/ops/_components/ops-nav.tsx, src/app/ops/_components/ops-ui.tsx, src/app/ops/sources, src/app/ops/manual-entry, src/app/ops/editorial, src/app/ops/error-reports, src/app/api/ops/health/route.ts, src/lib/ingestion/ops-controls.ts, src/lib/ingestion/ops-data.ts, tests/ingestion/ops.test.ts, tests/ingestion/ops-render.test.tsx
- summary: An /ops area with a role-gated layout, nav, shared UI primitives, and a result-reporting convention (server actions redirect with ?ok= or ?error= and readOutcome decodes it), pages for sources and kill switches, flags, resolution queue, manual entry, amend-result, editorial review and error reports, and audited mutations (setSourceEnabled, setFlagAudited, acceptShape) that write audit_log.
- interface: ActionOutcome; outcomeParams(base, outcome); describeFailure(err); readOutcome(searchParams); OpsSession; withOps; setSourceEnabled; setFlagAudited; acceptShape; pages under /ops.
- external: 
- parameterise: Make the nav and page registry config; replace the racing pages with a generic list of admin tabs; add real SSO, 2FA and IP allowlisting, which docs require at the edge but the app does not implement.
- evidence: tests/ingestion/ops.test.ts (18), tests/ingestion/ops-render.test.tsx.

## tcktng / admin-console-shell  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Admin console shell with attention counts and setup checklist
- paths: src/app/admin/page.tsx, src/app/admin/AdminNav.tsx, src/app/admin/attention.ts, src/app/admin/ui.tsx, src/app/admin/sections/, src/app/admin/ComplianceChecklist.tsx, src/app/admin/AdminActions.tsx, src/app/admin/ReportsQueue.tsx, src/app/api/admin/
- summary: Section-based admin console: one loadAttention() query set drives both the 'needs attention' inbox and the nav badges, with a compliance/setup checklist built from environment diagnostics and queues for payouts, reports, claims, imports and refunds.
- interface: attention.ts: loadAttention() (parallel counts: payouts pending/processing, reports open, claims, ready imports, to-review imports, commissions, failing sources, failed refunds, unverified organisers), navBadges(attention) (more: platform.md)
- external: 
- parameterise: Section list and the attention queries. The pattern (counts in one place, reused by badges and inbox) is the reusable part.
- evidence: Suites test-admin-console-rules, test-admin-event-actions, test-admin-commissions (more: platform.md)

## clinicos / superadmin-god-mode-console  [platform]  reuse=5 maturity=3 coupling=medium effort=L
- name: Superadmin platform console
- paths: backend/src/routes/superadmin.js, frontend/src/pages/superadmin/, frontend/src/hooks/useSuperAdmin.js, backend/migrations/012_superadmin_schema.sql
- summary: Cross-tenant operator console: dashboard, MRR and forecasting, users, clinics (status, plan, features, quotas), audit logs, system health, broadcast, claims, global Cmd+K search, impersonation.
- interface: /api/superadmin/* (about 25 routes) and 7 pages under pages/superadmin.
- external: recharts, @tanstack/react-query, framer-motion
- parameterise: Rename clinic to tenant, move SQL to services, real plan catalogue, operator permission levels, fix impersonation and CSV escaping.
- evidence: Documented God Mode 2.0 (2026-09-11); partial scratch/test-superadmin-upgrades.js; 1010-line route with inline SQL; several defects verified by reading.

## clinicos / feature-flags-two-layer  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Two-layer feature flags
- paths: frontend/src/contexts/FeatureFlagContext.jsx, backend/migrations/013_feature_flags.sql, backend/src/routes/superadmin.js
- summary: Global flags in global_settings plus per-tenant tenants.feature_flags; rule: global false is a kill switch, tenant may disable; React provider and useFeature hook.
- interface: GET/PUT /superadmin/settings/features, PUT /superadmin/clinics/:id/features, FeatureFlagProvider, useFeature(name).
- external: 
- parameterise: Flag registry with defaults, server-side requireFeature middleware, refetch on login, fail-closed option.
- evidence: Only the telemedicine flag is consumed; provider fetches once on mount (stale after SPA login); useFeature fails open; no tests.

## clinicos / admin-console-shell  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Superadmin console shell with Cmd/Ctrl+K spotlight
- paths: frontend/src/pages/superadmin/SuperAdminLayout.jsx
- summary: 367-line admin layout: w-64 sidebar with section label and badge counts, production health pill with latency, broadcast banner pill, hard-coded version label, indigo accent, and a Cmd/Ctrl+K modal doing cross-tenant search. The only Escape-key handler in the app lives here.
- interface: Layout route with Outlet; useSASystemHealth, search hook, broadcast banner hook.
- external: react-router-dom, lucide-react, useSuperAdmin hooks
- parameterise: Nav config array, injectable search provider, real health feed, theme accent token instead of hard-coded indigo.
- evidence: Read in full; uses undefined custom-scrollbar, backdrop-blur-xs and py-0.2 classes; 'All Systems Operational v2.4.0' is static text.

## cohost / admin-console-user-management  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Admin console: users, revenue, forecasting, activity
- paths: app/admin/layout.tsx, app/admin/page.tsx, app/admin/users, app/admin/revenue, app/admin/forecasting, app/admin/activity, components/admin, app/api/admin/users, scripts/make-admin.ts
- summary: Layout-guarded admin area keyed on is_admin, with user list and detail, manual plan override and admin toggle routes, revenue and forecasting pages segmented by PAYING_PLANS, and a CLI to promote the first admin.
- interface: app/admin routes; POST /api/admin/users/[id]/plan; POST /api/admin/users/[id]/toggle-admin; scripts/make-admin.ts.
- external: 
- parameterise: User model fields, KPI queries, segment definitions.
- evidence: Little direct test coverage (public-content.test.ts touches it); production use by the owner.

## isw / in-app-staff-guide  [experience]  reuse=3 maturity=4 coupling=high effort=M
- name: In-app staff guide (typed content, searchable)
- paths: apps/web/lib/guide/types.ts, apps/web/lib/guide/content-basics.ts, apps/web/lib/guide/content-season.ts, apps/web/lib/guide/content-money.ts, apps/web/lib/guide/content-club-admin.ts, apps/web/components/guide/guide-search.tsx, apps/web/app/(dashboard)/guide/page.tsx, apps/web/public/guide
- summary: A /guide route whose content is plain typed data (GuideGroup, GuideSection with summary, tour, tasks, tips, careful), screenshots per screen, access rules read from nav-config so they cannot drift, and client-side search.
- interface: GuideSection {id,title,href,screenshot,summary,tour,tasks,tips,careful,roles,keywords}
- external: 
- parameterise: Content only.
- evidence: Types file documents authoring rules ('name buttons exactly as on screen').

## mrko / agency-settings-singleton  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Single-row settings table and settings API
- paths: agency-os/src/app/api/portfolio/settings/route.ts, agency-os/src/app/(dashboard)/dashboard/portfolio/settings/page.tsx, agency-os/src/lib/portfolio-schema.sql
- summary: agency_settings with CHECK (id = 1) holding webhook url and secret and branding; owner GET/PUT.
- interface: GET/PUT /api/portfolio/settings.
- external: pg
- parameterise: Column set, encrypt secrets, per-tenant key if multi-tenant.
- evidence: Secret stored plaintext; duplicated by hard-coded agencyProfile in the Zustand store.

## picasso / permission-matrix-and-member-ui  [experience]  reuse=3 maturity=4 coupling=high effort=M
- name: Permission matrix, member table and credential shelf
- paths: src/components/settings/permission-matrix.tsx, src/components/settings/member-table.tsx, src/components/settings/credential-shelf.tsx, src/components/settings/custody-model.tsx
- summary: A permission matrix generated from the RBAC module (roles down, permissions across, grouped by area, sticky first column, scrolls inside .overflow-guard) so the document cannot drift from the server; member and credential management surfaces.
- interface: PermissionMatrix reading PERMISSIONS, ROLES, ROLE_PERMISSIONS from src/lib/auth and src/lib/domain/enums
- external: 
- parameterise: Needs an RBAC module exporting those three constants.
- evidence: Comment records the relative-positioning bug fix for visually hidden cell text.

## planet-group / admin-review-queue-and-cms-console  [platform]  reuse=4 maturity=3 coupling=high effort=L
- name: Next.js admin console: review queue, item editor, brand settings, ops buttons and log pane
- paths: apps/dashboard/src/components/CityDetailClient.tsx, apps/dashboard/src/components/DashboardHomeClient.tsx, apps/dashboard/src/components/cms/ItemModal.tsx, apps/dashboard/src/components/cms/DirectoryTab.tsx, apps/dashboard/src/components/cms/EventsScraperTab.tsx, apps/dashboard/src/components/cms/MonetizationTab.tsx, apps/dashboard/src/app/cities/[id]/page.tsx, apps/dashboard/src/app/api/cities/[id]/{review,item,config,directory,sources,events,inbox}/route.ts
- summary: App Router console. Home: fleet KPIs, city cards, new-city form. City page tabs: overview and review queue (filter, approve/reject, bulk approve), guides, registries, directory JSON editor, events plus scraper health table and source editor, media library, monetization plus newsletter preview, brand settings with logo upload, AI draft panel. Action buttons (Harvest Photos, Scrape Events, Validate, Build Preview, Publish and Deploy) call the action API and print script output in a log pane. ItemModal edits Markdown body, FAQ rows, tags, highlights and status. Gotchas: Directory and sources are…
- interface: Routes /, /cities/[id], /crm, /expansion, /login; JSON API under /api/cities/[id]/* and /api/network/*; all client components fetch() relative URLs.
- external: next ^15.1.0 (15.5.29 locked), react ^19 (19.3.1), typescript ^5.7 (5.9.3), no UI library
- parameterise: Replace city/guide/registry vocabulary with generic collection definitions (fields, status flow); generate tabs from a manifest; schema-driven forms instead of raw JSON; confirm dialogs and roles; split the 657-line client.
- evidence: Deployed on Railway; about 2,900 lines of UI; reviewed and used for the six seeded tenants (README quick start). Tests: none

## planet-group / admin-shell-topbar  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Admin shell: top bar + page wrap
- paths: apps/dashboard/src/components/TopBar.tsx, apps/dashboard/src/app/layout.tsx, apps/dashboard/src/app/globals.css
- summary: Sticky white bar with the emblem and 'City OS Admin' wordmark, ghost pill nav (All Cities, Network CRM, 150-City Expansion, Sign Out) over a 1240px cream page wrap.
- interface: <TopBar/>; .wrap
- external: 
- parameterise: Left sidebar variant, nav config and active state, user menu, mobile drawer.
- evidence: Used by every dashboard route.

## planet-group / tabbed-workspace-with-op-log  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Tabbed workspace with global busy lock and operation log
- paths: apps/dashboard/src/components/CityDetailClient.tsx
- summary: Header action cluster, KPI strip, eight pill tabs, shared runAction(action) that locks all buttons while busy and appends a timestamped result to a dismissible Operation Log panel. A cheap, consistent feedback model for long server tasks.
- interface: runAction(action, extra) -> POST /api/cities/:id/action
- external: 
- parameterise: Toast + job-status stream, per-action busy state, proper tab semantics.
- evidence: Screenshot 05; tablist has role=tablist but tabs lack role=tab/aria-selected.

## planet-group / review-queue-lifecycle-table  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Draft / published / rejected review queue table
- paths: apps/dashboard/src/components/CityDetailClient.tsx
- summary: Filterable table with status chip, type, title+slug, summary and row actions (Edit, Approve, Draft, Delete) plus 'Approve All Drafts' and New Guide/Profile buttons; PUBLISH_ONLY semantics explained inline.
- interface: items: DraftReviewItem[] {kind,slug,title,category,summary,status,registryKey}
- external: 
- parameterise: Confirmation dialog + undo toast, bulk selection, pagination, diff view.
- evidence: Screenshot 05; Delete has no confirmation and no undo.

## planet-group / crm-leads-subscribers-console  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: CRM console (leads pipeline, subscribers, waitlist, CSV)
- paths: apps/dashboard/src/components/CrmClient.tsx
- summary: Pipeline KPIs (total, sponsor count, pipeline INR, won INR, subscribers, waitlist votes), tab set with city/kind filters, lead table with status transitions and delete, subscriber table, waitlist demand roll-up and CSV export links.
- interface: PATCH /api/network/leads {id,status}; DELETE ...; GET ?format=csv
- external: 
- parameterise: Kanban view, assignee, notes timeline, confirm-on-delete.
- evidence: Wired to /api/network/leads and /subscribers.

## stridez / ops-console-kit  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Operator console kit: panels, status pills, stat tiles, SLA meter, rail nav
- paths: src/app/ops/_components/ops-ui.tsx, src/app/ops/_components/ops-nav.tsx, src/app/ops/_components/format.ts, src/app/ops/layout.tsx, src/app/ops/loading.tsx, src/app/ops/error.tsx
- summary: Density-first admin kit: OpsPanel, StatusPill with glyph plus text, StatTile, SlaMeter, Fact/FactList, Stamp, OpsEmpty, Mono, RawPayload and a left rail with badge counts included in the accessible name; layout fails closed when unauthorised; uses the narrower content-wide width.
- interface: OpsPanel, StatusPill, StatTile, SlaMeter, FactList, OpsNav.
- external: 
- parameterise: Replace the nav items; swap Unicode glyph shapes for icons; reconcile FactList with the account one.
- evidence: Operator routes (sources, flags, resolution-queue, manual-entry) use it; backend lens covers behaviour.

## vep / audit-trail-viewer  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Audit trail viewer with filters and humanised actions
- paths: apps/web/src/components/audit-trail.tsx
- summary: Filter by person, area and from-date; entries rendered as 'Actor verb' with area label, entity + short id, reason code and en-IN timestamp; skeleton, error (role=alert, reassuring copy) and empty states; 'tamper-evident' pill; action strings like erp.fee_payment turned into English via an area map.
- interface: <AuditTrail adminKey>; GET /api/admin/audit?limit&actorId&action&from; /api/admin/audit/facets
- external: lucide-react, avatar.tsx, art.tsx, motion.tsx
- parameterise: Take fetcher and area map as props; add cursor pagination (limit fixed at 60), date range, export.
- evidence: Backed by DB-level append-only log (platform lens).

## vep / crud-panel-pattern  [experience]  reuse=4 maturity=3 coupling=medium effort=L
- name: ERP panel pattern: form + table + empty + busy across 11 modules
- paths: apps/web/src/app/erp/panels.tsx, apps/web/src/app/erp/page.tsx, apps/web/src/components/erp-kit.tsx
- summary: 1,862-line panels.tsx with eight panel components (Admissions, Fees, Exams, Timetable, Staff and payroll, Library, Campus = hostel and transport, Office = inventory/visitors/certificates/notices) plus three inline tabs in erp/page.tsx (Overview, Students, Attendance register) all built from Panel + Field + Table + Pill + useForm + useErpCall; flash banners (emerald) on success; CSV download via blob; row actions as ghost Buttons.
- interface: useErpCall(adminKey) => call<T>(path, init) => T/null; <XPanel call students academics onChanged>
- external: erp-kit, lucide-react
- parameterise: Replace with a schema-driven CRUD generator (resource def -> form fields + table columns + row actions); real error handling instead of null returns.
- evidence: Eleven console tabs in the deployed demo; heavy copy-paste across panels (36 <Empty> usages, 16 <Table> usages).

## web-design / admin-dashboard-shell-linear-dark  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Dark admin dashboard shell
- paths: dashboard.html, architecture/schema/inventory_schema.json
- summary: 260px sticky sidebar, header actions, four KPI cards, tabs (Overview, Sites, Domains, Settings), tables with badges, modal form, pulsing status dot, custom scrollbar.
- interface: switchTab(tab); fetch /api/inventory; modal form with form-group.
- external: 
- parameterise: Swap data binding; escape HTML; add auth.
- evidence: 1358-line page, rendered at 1280x800; reads /api/inventory (mock data under file://).

## cohost / admin-console-shell  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: Admin console shell, nav and users table
- paths: components/admin/AdminShell.tsx, components/admin/AdminNav.tsx, components/admin/plan-meta.ts, components/admin/UsersTable.tsx, components/admin/BroadcastForm.tsx, components/admin/PlanChanger.tsx, app/admin/layout.tsx, app/admin/page.tsx
- summary: Separate admin chrome with section nav, plan badge map (PLAN_META, planMeta(), CHURNED_PLANS), GET-form search with plan-filter pill links, broadcast form and plan changer. Overview and forecasting use hand-rolled signup bars, activation funnel and segmented plan bar.
- interface: <AdminShell>{children}</AdminShell>, <AdminNav/>, planMeta(plan), PLAN_META, CHURNED_PLANS
- external: 
- parameterise: Nav items, plan table, row actions; replace window.confirm with a dialog.
- evidence: In use by the platform operator; audit items UI-desktop-29 (own-row Remove admin enabled but refused), RV-dashboard-analytics-D8 (/admin/revenue overflows 17px at 390px).

## mrko / module-visibility-toggles  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Agency-wide module on/off toggles
- paths: agency-os/src/components/layout/Sidebar.tsx, agency-os/src/app/(dashboard)/dashboard/settings/page.tsx, agency-os/src/lib/store.ts
- summary: enabledModules map filtered in the Sidebar with enabledModules[key] ?? true and toggled in Settings ModulesSection.
- interface: Store enabledModules: Record<string, boolean>.
- external: zustand
- parameterise: Central module registry (key, label, icon, route); server-side enforcement.
- evidence: Works as navigation hiding only; per-browser persistence; no tests.

## picasso / ops-admin-surfaces  [platform]  reuse=3 maturity=3 coupling=high effort=L
- name: Operations and settings admin pages
- paths: src/app/settings/audit/, src/app/settings/credentials/, src/app/settings/models/, src/app/settings/operations/, src/app/settings/skills/, src/app/settings/team/, src/components/ops/, src/components/settings/
- summary: Settings area: audit viewer, credential management with masked suffix and step-up, model registry view, operations page (queue status, health, trace buffer, alert sweep), skills, team and roles.
- interface: Next routes under /settings/*.
- external: modules listed above
- parameterise: Strip domain-specific panels (models, skills); keep audit, credentials, team and operations.
- evidence: tests/unit/settings/{skill-install.db,skill-manifest}.test.ts, tests/e2e/surfaces.spec.ts.

## picasso / ops-console-surfaces  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Ops console surfaces (kill switches, provider health, audit, alerts)
- paths: src/components/ops/kill-switches.tsx, src/components/ops/provider-health.tsx, src/components/ops/audit-table.tsx, src/components/ops/audit-filters.tsx, src/components/ops/alert-list.tsx, src/components/ops/isolation-incidents.tsx, src/app/settings/operations/page.tsx, src/app/settings/audit/page.tsx
- summary: Operator surfaces: Switch rows backed by AlertDialog, health rates always beside denominators, a read-only audit table with expandable diffs, and alerts that show their dedupe key and state that acknowledging does not fix anything.
- interface: Components taking query rows and server actions
- external: 
- parameterise: Query and action shapes are domain-specific.
- evidence: e2e kill-switch spec; alert list uses framer-motion with reduced-motion guard.

## planet-group / admin-kpi-cockpit-home  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Admin home cockpit (KPI strip + readiness matrix + cards + create form)
- paths: apps/dashboard/src/components/DashboardHomeClient.tsx
- summary: Yellow-tint hero, 7 KPI tiles, readiness table (status chip, audit score chip, counts, Manage/Preview), per-city cards with metrics and last-run times, and a scaffold-a-city form with a log panel.
- interface: Props: initialCities: CitySummary[], analytics: FleetAnalytics
- external: 
- parameterise: Generic 'entity fleet' dashboard: configurable KPIs, columns and actions.
- evidence: Observed in a local scratch run (not saved as a shot); the Quick Links cell uses display:flex on a <td>, which breaks row borders.

## planet-group / sponsor-tier-editor-with-email-preview  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: Sponsor slot + tier editor with email iframe preview
- paths: apps/dashboard/src/components/cms/MonetizationTab.tsx
- summary: Editors for active sponsor slots (slot select, name, badge, headline, CTA, URL, active) and pricing tiers; newsletter name/cadence; 'Compile Weekly Issue' with srcDoc iframe preview and Copy HTML.
- interface: GET/PUT /api/cities/:id/monetization; POST /newsletter
- external: 
- parameterise: Sandbox the iframe, add test-send, A/B subject.
- evidence: Closes the loop with the site's sponsor slot and the email template.

## stridez / editorial-review-sampling  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: Deterministic hash-ordered review sampling for generated content
- paths: src/lib/content/review.ts, src/app/ops/editorial
- summary: A REVIEW_SAMPLE_RATE of 0.1 over generated previews, selected by a deterministic hash order (so a re-run picks the same items), verdicts accurate, minor_issue or rejected recorded against the article, a review window, and overdueReviews for the desk.
- interface: REVIEW_SAMPLE_RATE; REVIEW_VERDICTS; reviewWindow; reviewSampling; recordArticleReview; reviewHistory; overdueReviews.
- external: 
- parameterise: Generalise 'article' to any generated artefact type; make the rate config.
- evidence: Covered by tests/content/articles.test.ts and the ops pages; no dedicated review test.

## clinicos / system-broadcast-and-maintenance  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: System broadcast banner and maintenance mode settings
- paths: backend/src/routes/superadmin.js, backend/migrations/042_superadmin_quotas_and_broadcast.sql, frontend/src/pages/superadmin/SuperAdminSettings.jsx
- summary: global_settings rows system_broadcast and maintenance_mode with superadmin read/write endpoints; maintenance_mode is stored but nothing enforces it.
- interface: GET/POST /api/superadmin/system/broadcast.
- external: 
- parameterise: Add 503 maintenance middleware with superadmin bypass and expose the broadcast to the app shell.
- evidence: Enforcement absence verified by reading; no tests.

## ecom / admin-console-stats  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Env-allowlisted admin dashboard with stats, user list and credit adjustment
- paths: app.py:756-825, db.py:707-828, templates/admin.html
- summary: Admin gate from ADMIN_USER_IDS, dashboard with user/scrape/credit/active-sub stats, MRR normalised to monthly USD vs a target, tabbed users/transactions/recent-scrapes/platform tables, user search, credit +/- with note, delete user.
- interface: admin_required; GET /admin; POST /admin/users/<id>/credits {amount, note}; POST /admin/users/<id>/delete; db.get_admin_stats, get_all_users, get_admin_recent_scrapes, get_platform_breakdown, get_recent_transactions, delete_user
- external: env: ADMIN_USER_IDS
- parameterise: Fail-closed admin check or role table, MRR target (hard-coded 10000 USD), stats set, audit log with actor id, correct cascade delete, pagination, CSRF
- evidence: No tests. Defects found by review: admin check fails open when ADMIN_USER_IDS is empty; delete_user omits user_settings, subscriptions, usage_monthly, api_keys, scrape_jobs, password_reset_tokens so FK violations are expected.

## expenseflow / user-role-admin  [platform]  reuse=4 maturity=2 coupling=medium effort=S
- name: User and role administration API and screen
- paths: tools/user_crud.py, app.py, dashboard/index.html
- summary: List users, change role between employee, boss and accounts, and delete users, behind boss-only routes, with a dashboard table; env ids define default roles on first contact.
- interface: GET /api/users; PUT /api/users/{user_id}/role {role}; DELETE /api/users/{user_id}; user_crud.update_user_role/delete_user. app.py lines 479-507; user_crud.py lines 24-92; dashboard lines 1207-1273.
- external: sqlite3
- parameterise: Single role source; protect last admin and self-delete; revoke sessions on change; soft delete; audit; escape output.
- evidence: Shipped in the dashboard; no tests; sessions keep the old role after a change or delete; no last-admin or self-delete guard; names rendered through innerHTML (XSS).

## expenseflow / admin-dashboard-shell-vanilla  [platform]  reuse=4 maturity=2 coupling=medium effort=L
- name: Role-aware single-file admin dashboard (vanilla JS)
- paths: dashboard/index.html
- summary: One 1,558-line file with a Telegram login overlay, collapsible and mobile sidebar, role-based navigation, KPI cards, searchable and filterable records table with role-specific action buttons and a receipt modal, reports, settings, users, CSV export, theme toggle, auto-refresh and a responsive table-to-card layout; visual tokens belong to the experience lens.
- interface: Functions: checkAuth, authFetch, applyRoleUI, doAction, loadExpenses, renderTable, filterTable, viewReceipt, loadUsers, renderReports, exportCSV, triggerSync, loadSettings/saveSettings, showView/setNav. dashboard/index.html lines 620-1556.
- external: unpkg lucide@latest, Google Fonts Inter, REST API in app.py
- parameterise: Split into components or a framework; escaping helper; strings and role-to-nav map in config; schema-driven tables; pin and self-host icon library; server-side pagination.
- evidence: Live UI; no tests; stored XSS through unescaped innerHTML of employee-controlled fields while the session token sits in sessionStorage; Lucide loaded as @latest without SRI; data capped at 500 rows.

## expenseflow / users-role-admin-table  [experience]  reuse=4 maturity=2 coupling=medium effort=S
- name: Users admin table with inline role select and delete
- paths: dashboard/index.html:898-918, dashboard/index.html:1206-1273
- summary: Table of name, @username, Telegram ID, role select (employee/boss/accounts, saved on change), delete icon button guarded by confirm(); boss only.
- interface: loadUsers(), renderUsers(users), changeRole(userId, role), deleteUser(userId)
- external: lucide (icons)
- parameterise: Role list from config, confirm-dialog component, optimistic update with undo, real styles, escaping.
- evidence: Uses undefined CSS classes (.fw-bold .font-mono .text-xs .action-btn .danger-btn; .data-table has no rules) so the delete button is unstyled; native alert and confirm; unescaped user names in innerHTML; role change has no confirmation.

## legalflow / invite-only-user-admin  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Invite-only team management (boss provisions users by Telegram id)
- paths: main.py (list_users L552-559, list_lawyers L562-565, create_user L568-586, deactivate_user L589-600), static/app.js (App.loadUsers L687-710, openAddUserModal L712-741), static/index.html (nav item with role-boss/role-employee classes)
- summary: Boss-only creation of users (telegram_id, name, username, role) and soft deactivation (is_active=False); users page with add-user modal and role badges; role-based nav hiding in the SPA. Gotchas: Bootstrap gap: ADMIN_TELEGRAM_ID is documented (deployment.md) and set in render.yaml but never read by code, so the first boss can only be created through the unauthenticated /api/dev/seed or a manual DB insert. No role validation, no reactivate, no role change, no guard against deactivating the last boss or yourself. Employees can list all users with telegram ids.
- interface: GET /api/users (boss, employee); GET /api/users/lawyers (any authed); POST /api/users (boss); PUT /api/users/{id}/deactivate (boss)
- external: env: ADMIN_TELEGRAM_ID (unused)
- parameterise: Bootstrap-admin-from-env on startup; role enum; invite tokens/links; reactivation and role-change endpoints; audit entry per change.
- evidence: Used in local dev UI; no tests.

## mrko / integration-connect-cards  [experience]  reuse=4 maturity=2 coupling=medium effort=M
- name: Integration connect cards and settings sections
- paths: agency-os/src/app/(dashboard)/dashboard/settings/page.tsx
- summary: Settings page pattern: left section list (Agency Profile, Portfolio, Roles & Permissions, Notifications, Appearance, Integrations, Database, Modules, Security); integration cards (Notion, AiSensy, Postiz, Zoho Books, Metricool) with URL/key form, Test, status, list and Disconnect; SaveButton (Save to Saved for 2.5 s).
- interface: 
- external: 
- parameterise: Split the 2180-line file; IntegrationCard({name,fields,test,status}); never store credentials in localStorage or query strings; use SecretField primitive with mask/reveal.
- evidence: Source-read.

## mrko / api-key-reveal-pattern  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: API key list with copy and one-time reveal
- paths: agency-os/src/app/(dashboard)/dashboard/portfolio/api-keys/page.tsx
- summary: CopyButton (copied state) and a RevealModal that shows a new key once; uses native confirm() for revoke and hard-coded text-white on a light-mode surface.
- interface: 
- external: 
- parameterise: Use ConfirmDialog, token-based text colours, masked display, last-used column.
- evidence: Source-read.

## cc / team-directory-and-allocation  [platform]  reuse=3 maturity=2 coupling=high effort=L
- name: Team directory, employee onboarding and client allocation
- paths: agencyos/src/app/(dashboard)/team/page.tsx, agencyos/src/app/api/users/route.ts
- summary: Employee CRUD over /api/users (create, PATCH, delete), role filter/search, a 4-section onboarding modal (personal, bank, contact, employment), a role-permissions tab, and a client-allocation matrix that assigns SMM/designer/photographer etc. per client with toast notifications.
- interface: GET/POST/PATCH/DELETE /api/users (?status ?role ?department; DELETE ?id); mapApiRoleToRole(); TeamAllocationView
- external: @prisma/client
- parameterise: Role model shared with RBAC, soft delete, field-level encryption or exclusion for PII, allocation persisted to RetainerMonth role FKs
- evidence: Member CRUD persists; allocation uses hard-coded clientAllocations; PII sections are collected but not sent

## clinicos / claim-request-approval-flow  [platform]  reuse=3 maturity=2 coupling=high effort=M
- name: Listing claim request approval flow
- paths: backend/migrations/031_claim_requests.sql, backend/src/routes/superadmin.js, backend/src/routes/public.js
- summary: Public users submit a request to claim a pre-listed entity; superadmin approves or rejects.
- interface: GET /superadmin/claims, POST /claims/:claimId/approve and /reject.
- external: 
- parameterise: Generic claimable entity, remove clinic specifics.
- evidence: test-claiming.js referenced in progress.md but missing from the repo.

## expenseflow / runtime-settings-kv  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Runtime settings key-value store with admin Settings page
- paths: tools/db_init.py, app.py, dashboard/index.html
- summary: settings(key,value) table seeded from env, GET and POST /api/settings guarded by role, and a ten-field Settings view; only WEBAPP_URL and GOOGLE_SHEETS_ID are actually consumed.
- interface: GET /api/settings, POST /api/settings (upsert any key), loadSettings/saveSettings in the dashboard. db_init.py lines 63-66, 89-103; app.py lines 545-566; dashboard lines 852-896, 1515-1552.
- external: sqlite3, env: BOSS_TELEGRAM_ID, ACCOUNTS_CHAT_ID, WEBAPP_URL, GOOGLE_SHEETS_ID, SHEETS_SYNC_INTERVAL_MINUTES
- parameterise: Typed settings registry (type, default, validation, secret flag, editable-by, hot reload); change audit; env wins for secrets and ids; whitelist keys.
- evidence: Shipped in the live dashboard; no tests; most keys are cosmetic; POST accepts arbitrary keys; accounts role can read boss and accounts ids.

## planet-group / lead-crm-admin-console  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Lead pipeline, subscriber ledger and CSV export console
- paths: apps/dashboard/src/app/api/network/leads/route.ts, apps/dashboard/src/app/api/network/subscribers/route.ts, apps/dashboard/src/components/CrmClient.tsx, apps/dashboard/src/app/crm/page.tsx
- summary: Minimal CRM over the lead files: filter by city and kind, status pipeline new/contacted/qualified/won/archived (PATCH), delete, CSV export for leads and subscribers (csvCell doubles quotes), waitlist tallies by requestedCity, sponsor pipeline value (INR 15,000 default when no estimate) and won value, subscriber delete by email. Gotchas: CSV export has no formula-injection guard (cells starting with = + - @ are exported raw). Hard-coded INR default value for unvalued sponsor leads inflates the pipeline figure. O(n) JSON scans, no pagination, no audit log of status changes.
- interface: GET /api/network/leads?cityId&kind&format=csv; PATCH {id,status}; DELETE ?id=; GET/DELETE /api/network/subscribers.
- external: next
- parameterise: Entity-agnostic lead model; pipeline stages and currency in config; pagination; CSV escaping; database backend.
- evidence: UI and routes present; no live data. Tests: none

## planet-group / admin-static-preview-proxy  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Auth-gated preview of the built static site inside the dashboard
- paths: apps/dashboard/src/app/api/preview/[id]/[[...slug]]/route.ts
- summary: Serves dist/<id> under /api/preview/<id>/ behind the admin session: traversal-safe resolution (file, dir index, .html), MIME table, 404.html fallback, no-store; for HTML it rewrites root-relative href/src values and the search-index fetch URL so the compiled site works under a sub-path. Gotchas: Regex rewriting misses srcset, CSS url(/...), other inline-script paths, and og/canonical URLs; files are read fully into memory; no range requests; previews still carry absolute canonical URLs to the live domain.
- interface: GET /api/preview/{id}/{...path}.
- external: next
- parameterise: Build previews with a base path instead of rewriting HTML; stream files.
- evidence: Documented as the way to review builds on Railway (README, LAUNCH-PLAYBOOK phase 5). Tests: none

## vep / ops-dashboard-kill-switches  [experience]  reuse=2 maturity=3 coupling=high effort=M
- name: Operations dashboard: unit-economics tiles, cost table, kill-switch toggles
- paths: apps/web/src/app/admin/page.tsx
- summary: Two StatTile rows, cost-by-route mono table with Meter against a limit, kill-switch list of role=switch toggles (ON teal, OFF red-700), academic tiles, embedded AuditTrail; 'cost appears only here' rule.
- interface: Dashboard interface {ops, academic}; toggleSwitch(key, enabled)
- external: viz.tsx, audit-trail.tsx
- parameterise: Pattern is reusable (tiles + table + flags) but data shape is AI-cost specific.
- evidence: Rendered with mock data only by me; no tests.

## web-design / ops-control-api-and-dashboard  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Ops control API and Linear-style dashboard
- paths: server.js, dashboard.html
- summary: Express 4 REST API over a JSON inventory plus a dark Linear-style single-page dashboard to view sites and domains, trigger jobs and deploy analytics.
- interface: GET /api/inventory; POST /api/credentials, /api/sites, /api/domains, /api/trigger-uptime, /api/trigger-domains, /api/trigger-metrics, /api/test-telegram, /api/deploy-analytics, /api/deploy-analytics-bulk; DELETE /api/sites/:id, /api/domains/:domainName; GET /health, /dashboard.
- external: express ^4.19.2, PORT, FontAwesome CDN, Inter/Outfit/JetBrains Mono fonts
- parameterise: Add auth middleware, serve only a public/ dir, strip credentials from responses, replace exec with execFile, escape DOM output.
- evidence: Runs on Railway with /health; no auth, whole repo served statically, exec shell injection, innerHTML XSS; no tests.

## web-design / dual-mode-lead-crud-admin  [experience]  reuse=3 maturity=2 coupling=high effort=M
- name: Dual-mode lead and directory admin (API with localStorage fallback)
- paths: websites/mysore-yoga/admin/index.html, websites/mysore-yoga/admin/admin.js, projects/mysore-yoga/admin/admin.js
- summary: Sidebar admin that fetches /api/dashboard/stats and /api/leads, falls back to localStorage (yoganagari_* keys) with embedded STATIC_SHALAS seed on static hosts.
- interface: switchTab, fetchStats, getLocalData and setLocalData.
- external: 
- parameterise: Entity schema and endpoints from config; auth in front.
- evidence: 361-line admin.js; only the first 120 lines were read.

## planet-group / json-raw-editor-panel  [experience]  reuse=2 maturity=2 coupling=low effort=S
- name: Raw JSON editor panel
- paths: apps/dashboard/src/components/cms/DirectoryTab.tsx
- summary: Monospace textarea editing directory.json with parse-on-save and alert() on error.
- interface: PUT /api/cities/:id/directory
- external: 
- parameterise: Schema-driven form (sections/items repeater) with inline validation.
- evidence: Used because no structured editor exists.

## planet-group / fleet-expansion-console  [experience]  reuse=2 maturity=2 coupling=high effort=M
- name: Fleet expansion console (progress bar, batch actions, blueprint table)
- paths: apps/dashboard/src/components/ExpansionClient.tsx
- summary: Progress meter 'n / 150 cities', five fleet-wide action buttons, blueprint table with tier, hubs, status chip and Seed/Launch actions, region filter.
- interface: POST /api/network/fleet {action,cityId,limit}
- external: 
- parameterise: Generic batch-operation console.
- evidence: Uses var(--line), which is undefined in the dashboard stylesheet, so the progress card loses its border.

## cc / admin-settings-console  [platform]  reuse=3 maturity=1 coupling=medium effort=M
- name: Admin settings console (tabs, invite, role overview)
- paths: agencyos/src/app/(dashboard)/settings/page.tsx
- summary: Settings page with General, Team, Agency, Data tabs (last three admin-only via isAdmin): profile/notification toggles, team list from /api/users with role badges and an invite modal, agency info/billing/branding form, data export and 'delete all data' buttons.
- interface: tabs[] with adminOnly flag; <SettingSection icon title description adminOnly>; role badge map
- external: next-auth/react, lib/auth-context
- parameterise: Wire save endpoints (settings table / org profile), invite flow (email token), real export (CSV/JSON streaming), audit log, typed-confirm for destructive actions
- evidence: Only the team list is data-backed

## mrko / appearance-settings-panel  [experience]  reuse=3 maturity=1 coupling=low effort=S
- name: Appearance settings (theme tiles, brand colour, sidebar default)
- paths: agency-os/src/app/(dashboard)/dashboard/settings/page.tsx
- summary: AppearanceSection inside the 2180-line settings page: three theme tiles (dark/light/system), five brand colour swatches (BRAND_COLORS indigo/violet/blue/emerald/rose as hsl strings) writing --brand-500/--brand-400 and localStorage agencyos-brand-color, plus a sidebar-default setting (agencyos-sidebar-default).
- interface: 
- external: 
- parameterise: Wire swatches to the real token variables (Tailwind brand-* are static hex so the picker currently only affects /join); apply stored brand colour at boot not at settings mount; read sidebar default in AppShell (never read today).
- evidence: Broken as shipped: picker has no visible effect on Tailwind brand classes; sidebar default is never consumed.
