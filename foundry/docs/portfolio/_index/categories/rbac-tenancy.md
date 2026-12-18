# rbac-tenancy  (35 modules in 18 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## evntx / rls-tenancy-foundation  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Postgres FORCE-RLS multi-tenancy with tenant context and role split
- paths: packages/db/sql/010_grants.sql, packages/db/sql/020_rls.sql, packages/db/src/schema/_tenant.ts, packages/db/src/schema/_columns.ts
- summary: Every tenant table has tenant_id with RLS ENABLED and FORCED and one tenant_isolation policy; two NOBYPASSRLS roles (owner for migrations/seeds, app for runtime)
- interface: packages/core/src/db/context.ts exports withTenant, withSystem, withUser, afterCommit, userActor, todayIst
- external: postgres 16, drizzle-orm ^0.45.3, postgres (postgres.js) ^3.4.9, env: DATABASE_URL (app role)
- parameterise: Role names (manch_owner, manch_app), the GUC names
- evidence: packages/db/test/rls.test.ts (49 db/RLS tests in docs) auto-discovers tables through information_schema and checks enable/force/policy

## evntx / rbac-capability-matrix  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Capability-based RBAC matrix with grants, deny-by-default and maker-checker
- paths: packages/core/src/identity/permissions.ts, apps/web/src/server/permission-matrix.ts, apps/web/src/lib/permissions.ts, packages/core/test/permissions.test.ts
- summary: A single B1_MATRIX (16 capability rows by 6 roles) and CAPABILITIES map drive can/assertCan/canAccess, grants (full, read, own_events, own_clients, no_bank_fields, read_masked, none)
- interface: packages/core/src/identity/permissions.ts exports can(actor, cap, resource?), canAccess(), assertCan(), grantFor()
- external: none beyond the Actor/Ctx types in packages/core/src/db/context.ts
- parameterise: Replace the six roles and sixteen rows with the new app's matrix
- evidence: permissions.test.ts checks the matrix cell by cell

## evntx / trpc-procedure-ladder  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: tRPC v11 procedure ladder (public/authed/tenant/cap/portal/ops) plus server-action wrapper
- paths: apps/web/src/server/trpc.ts, apps/web/src/server/context.ts, apps/web/src/server/action.ts, apps/web/src/server/action-result.ts
- summary: Procedure ladder publicProcedure -> authedProcedure -> tenantProcedure (runs the call inside withTenant, ctx.svc is the service Ctx) -> capProcedure(cap) / requireCap, plus portalProcedure and opsProcedure
- interface: apps/web/src/server/trpc.ts exports router, mergeRouters, createCallerFactory, middleware, publicProcedure
- external: @trpc/server ^11.19, @trpc/tanstack-react-query, @tanstack/react-query ^5.103, superjson
- parameterise: Replace the router list and capability names; keep DomainError->TRPCError mapping and the formatter
- evidence: docs/modules/trpc.md; wire-services.test.ts and wire-auth.test.ts in core

## getfit / rbac-permission-matrix  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Permission matrix, role matrix and narrowing presets
- paths: src/modules/tenancy/permissions.ts, src/modules/tenancy/access.ts, src/modules/tenancy/gates.ts, src/lib/permission-preset.ts, src/modules/tenancy/permissions.test.ts, src/modules/tenancy/access.test.ts, src/modules/tenancy/gates.test.ts, src/modules/tenancy/call-sites.test.ts, src/lib/permission-preset.test.ts
- summary: 30 permissions (e.g. 'members:read'), a ROLE_MATRIX over 5 roles, PERMISSION_CLASS mapping to a ChangeKind (view/add/edit/delete) and five presets (full, no_delete, add_only, edit_only, view_only) that only narrow. allowed(subject, permission, kind) is the single check; can() exists for the matrix screen only. gates.ts holds derived gates with checkedBy and a drift test.
- interface: ROLE_MATRIX, PERMISSIONS, PERMISSION_CLASS, allowed(subject, permission, kind), assertAllowed, presetOf, gates.ts
- external: 
- parameterise: Permission list, role names and the ChangeKind set; keep the narrowing-only rule and the call-site test.
- evidence: src/modules/tenancy has 8 test files and 82 cases; call-sites.test.ts fails the build if app or server code calls can() or assertCan(); e2e/permissions.spec.ts.

## picasso / tenant-rls-scoped-db  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Tenant and brand scoped Postgres access with RLS
- paths: src/lib/db/client.ts, src/lib/db/rls.sql, src/lib/db/schema/tenancy.ts, src/lib/db/schema/enums.ts
- summary: Two-connection Postgres client. Every tenant-facing query runs inside withTenant(ctx, fn): a transaction that drops to the NOLOGIN NOBYPASSRLS role creative_director_app and sets app.tenant_id, app.brand_ids ...
- interface: withTenant(ctx: TenantContext{tenantId, brandIds, role, userId}, fn(tx)); withSystem(fn) (privileged, allowlisted by architecture test); pingDb() ...
- external: drizzle-orm ^0.39.3, drizzle-kit ^0.30.4, postgres ^3.4.5, DATABASE_URL, DB_POOL_MAX (default 12)
- parameterise: Rename the role and the app.* GUC prefix; generalise brand to a configurable sub-scope (workspace/project/site) ...
- evidence: tests/unit/security/{isolation,rls-craft}.test.ts, DB-backed *.db.test.ts, tests/e2e/isolation.spec.ts ...

## web-dashboard / default-deny-role-access-gate  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Default-deny role access gate with route-walk test
- paths: src/access.js, scripts/list-routes.js
- summary: Per-role allowlist of method plus path patterns compiled to regexes that match Express routing, requireAccess (default deny), requireAdmin, scopeForRole which strips out-of-scope keys and plainDiagnostic which hides provider error text, and a test that walks the real route table as the restricted role and fails if any unlisted route answers anything but 403.
- interface: ROLES, FORBIDDEN, mayCall, seoAllowlist, compilePattern, roleOf, scopeForRole, plainDiagnostic, requireAccess, requireAdmin; list-routes.js prints the router stack as JSON
- external: express, api.param('siteId') scoping in server.js
- parameterise: Replace SEO_ALLOWED (13 routes) and OUT_OF_SCOPE_KEY with the new app's role table; keep compilePattern and the route-walk test unchanged.
- evidence: About 13 smoke titles on allowlist and SEO-user access; the route walk makes a new unlisted route fail the suite.

## getfit / server-action-wrapper  [platform]  reuse=5 maturity=4 coupling=medium effort=S
- name: action() wrapper: session, permission, scoped db, revalidate
- paths: src/server/action.ts, src/server/session.ts, src/app/actions/auth.test.ts, src/app/actions/billing.test.ts
- summary: action(permission, handler, {kind, revalidate}) runs getSession, resolves the change kind, assertAllowed, hands the handler a tenant-scoped db and revalidatePath, returning a typed ActionResult<T> ok/fail so no action can forget its permission or scope.
- interface: action<Input, Output>(permission, handler(db, input), options) -> ActionResult<Output>
- external: next/cache (revalidatePath)
- parameterise: Session shape and default revalidate paths (default is '/' and '/(console)').
- evidence: 16 files under src/app/actions have tests; the pattern is used by every one of the 47 action entries.

## isw / rbac-scoped-expiring-roles  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: RBAC with edition/organisation scope and expiring grants
- paths: apps/web/lib/rbac.ts, apps/web/lib/role-expiry.ts, apps/web/lib/role-labels.ts, apps/web/lib/actions/admin-users.ts, apps/web/lib/queries/admin-users.ts, apps/web/components/admin/user-role-manager.tsx, packages/db/prisma/schema.prisma (User, UserRole, RoleName)
- summary: UserRole(userId, role, editionId?, organisationId?, pod?, expiresAt?) gives scoped and expiring grants for 13 roles. Server guards requireRole, requireSession, requireEditionAccess, requireOrganisationAccess, hasRole, editionScope, organisationScope; deny() calls forbidden() on pages and throws UnauthorizedError in actions and routes. Last-Super-Admin guard, default expiry per role, grant UI.
- interface: requireRole(roles), requireSession(), requireEditionAccess(editionId), requireOrganisationAccess(orgId), hasRole, editionScope(), organisationScope(), isSuperAdmin, STAFF_ROLES, deny().
- external: Prisma UserRole model, next/navigation forbidden() (needs experimental.authInterrupts), a Next internal (workAsyncStorage) imported by rbac.ts
- parameterise: Rename the scope dimensions (edition, organisation, pod) to generic tenant and sub-scope; load the role enum from app config; keep the expiry defaults table as data.
- evidence: authz-page-guards.spec.ts (ratchet), admin-grant-booth-staff.spec.ts, admin-super-admin-guards.spec.ts, booth and club-card access specs; role table and expiry defaults in docs/runbook.md section on roles.

## nitksaa / rbac-permission-matrix-scoped-access  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Role-permission matrix with row-level scope and deny-by-default routing
- paths: src/lib/auth/rbac.ts, src/lib/auth/errors.ts, src/lib/auth/session.ts, src/middleware.ts, src/app/(app)/forbidden/, tests/e2e/security/authorization.spec.ts
- summary: ROLES x PERMISSIONS in one file (5 roles, 22 permissions, admin = all), can/canAll/canAny, chapterScope(user) that fails closed for a scoped role with no scope, requireScopedUser returning scopedChapterId so queries apply the scope inside SQL, page guards that redirect to /login or /forbidden with a reason, and middleware where every non-whitelisted path is protected the moment it exists.
- interface: ROLE_PERMISSIONS, can(role, permission), chapterScope(user) -> chapterId, ChapterScopeError, PERMISSION_LABELS, ROLE_LABELS/ROLE_DESCRIPTIONS; every server action begins requirePermission(...).
- external: 
- parameterise: Replace role and permission names; generalise 'chapter' to tenant/team/org id. This repo is single-tenant: only chapter_lead is scoped, so true multi-tenancy (tenant column on every table, RLS) is NOT demonstrated here.
- evidence: tests/unit/auth, 17/17 authorization e2e on production build, AUDIT remediation list.

## picasso / rbac-permission-matrix  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Role and permission matrix with load-time invariants
- paths: src/lib/auth/rbac.ts, src/lib/domain/enums.ts, src/lib/db/schema/tenancy.ts
- summary: Six roles (owner, admin, creative_director, designer, account, external_reviewer) with ROLE_RANK and a per-role matrix of 29 permissions. can() and assertCan() are the only checks ...
- interface: can(role, permission), canAll, permissionsFor(role), assertCan(ctx with role, permission, detail?), assertCanAll, isPermission; PERMISSIONS ...
- external: zod ^3.24.2
- parameterise: Replace the permission and role names; keep the load-time invariant pattern for the lowest-privilege role.
- evidence: tests/unit/security/rbac.test.ts.

## picasso / isolation-incident-guard  [platform]  reuse=4 maturity=5 coupling=medium effort=S
- name: Pre-call tenant/brand ownership assertion with incident record
- paths: src/lib/isolation/assert.ts, src/lib/isolation/partition.ts, src/lib/pipeline/isolation-check.ts, src/lib/pipeline/isolation-port.ts
- summary: assertBrandOwnership(tx, brandId, refs[]) is called before any provider call. A violation writes a P1 isolation_incidents row ...
- interface: assertBrandOwnership(tx, brandId, refs), checkBrandOwnership, partitionByBrand, dedupeRefs, refKey, describePartition, ISOLATION_ENTITY_KINDS.
- external: tenant-rls-scoped-db, audit-log, alerts-dedupe-sweep
- parameterise: Resource kinds checked.
- evidence: tests/unit/security/isolation.test.ts; golden brand-isolation.

## vep / deny-by-default-rbac-matrix  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Deny-by-default RBAC action matrix
- paths: apps/api/src/modules/identity/authz.ts, apps/api/test/authz.test.ts
- summary: One table MATRIX: Record<Action, Role[]> (8 roles, about 40 actions) with isAllowed/allowedRoles/allActions and requireAuth/requireAction route helpers. Unknown action means denied. Row-level ownership checks are left to services and have known gaps (any faculty can publish or grade any assessment).
- interface: Action and Role types, MATRIX, isAllowed(role[],action), allowedRoles(action), allActions(), requireAuth, requireAction
- external: 
- parameterise: Role and action vocabulary; add an optional ownership predicate per action so row-level checks are declared in the matrix; add tenant scoping (the repo has none).
- evidence: authz.test.ts; matrix is the single source for UI and tests

## web-dashboard / public-token-links-and-log-redaction  [platform]  reuse=4 maturity=5 coupling=medium effort=M
- name: Bearer-token public pages and log path redaction
- paths: src/logPath.js, server.js, src/store.js
- summary: A pattern for client-facing pages opened by an unguessable token in the path (/p/, /s/, /i/, /c/ with report, invoice and PDF children), each with its own CSP, revocable tokens stored on the record, constant-time token match, and redactTokenPath so an error line never writes a live link or webhook secret into logs (case-insensitive).
- interface: redactTokenPath; store: ensure/revoke/find ShareToken functions for portfolio, invoice and portal; server.js public route blocks
- external: DASHBOARD_PUBLIC_URL
- parameterise: Token prefixes and route families; extract the token mint, revoke and lookup helpers from store.js.
- evidence: Backup tests assert links never travel; the /c/ gap in redaction was found by review and fixed.

## cohost / tenant-ownership-guards  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: Single-level tenancy by host_id and ownership guards
- paths: lib/auth/ownership.ts, lib/auth/team-access.ts, lib/auth/requireAdmin.ts, prisma/schema.prisma
- summary: Tenancy is one column: every table carries host_id with onDelete Cascade from profiles, and ownership helpers resolve a body-supplied property id to one the session user owns. There is no RBAC beyond profiles.is_admin; the team-invite feature is switched off (TEAM_INVITES_ENABLED = false) because no real permission model exists.
- interface: ownsProperty(userId, propertyId), resolveOwnedPropertyId(...), TEAM_INVITES_ENABLED, requireAdmin()/getApiAdmin().
- external: Prisma client
- parameterise: Tenant root table and FK column name (profiles / host_id), the resource being guarded (properties).
- evidence: Test auth-team-access; the pattern is applied by convention in every route (CLAUDE.md rule on isUuid plus ownership).

## getfit / custom-roles-narrowing  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: Tenant custom roles (narrowing only, capped)
- paths: src/modules/tenancy/custom-roles.ts, src/modules/tenancy/custom-roles.test.ts, src/modules/tenancy/staff-access.actions.test.ts, src/app/actions/custom-roles.test.ts, e2e/custom-roles.spec.ts
- summary: Up to 12 custom roles per tenant stored in tenant settings; each derives from a base role and can only remove permissions, never grant, and never derive from owner.
- interface: custom-roles.ts create/update/resolve helpers
- external: 
- parameterise: Cap and base-role exclusions.
- evidence: Unit, action and e2e tests exist.

## getfit / nav-access-and-search-filter  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Permission-driven navigation, page refusal and filtered search API
- paths: src/components/shell/navAccess.ts, src/components/shell/nav-pages.test.ts, src/components/shell/shell-access.test.tsx, src/app/api/search/route.ts, src/app/api/search/route.test.ts
- summary: DESTINATION_RULES is the one table that drives the sidebar, the command palette and the per-page destinationRefusal(); the search route filters every hit through allowed() so search cannot leak what navigation hides.
- interface: DESTINATION_RULES, destinationRefusal(path, subject), GET /api/search
- external: 
- parameterise: Destination table and the searchable entity list.
- evidence: nav-pages.test.ts and shell-access.test.tsx read source and fail when a page lacks a rule; route.test.ts.

## stridez / rbac-role-ladder-gates  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: Role ladder with fail-closed ops and editorial gates
- paths: src/lib/accounts/auth.ts, src/lib/ingestion/ops-auth.ts, src/lib/content/auth.ts, src/app/ops/layout.tsx
- summary: A single users.role enum (user < author < editor < ops < admin) with ROLE_RANK, requireRole, assertRole, assertAnyRole and request-scoped variants; ops-auth adds OpsSession, a non-production OPS_DEV_USER override that is ignored in production, opsPageSession that returns null rather than throwing (so anonymous /ops hits do not log stack traces), requireAdminSession and actorFor for audit attribution; content/auth adds canWrite and canReview. There is no multi-tenancy.
- interface: ROLE_RANK; roleSatisfies; requireRole; assertRole; assertAnyRole; requireRoleFromRequest; OPS_ROLES; currentOpsSession; opsSessionFromRequest; requireOpsSession; opsPageSession; requireAdminSession; assertAdmin; actorFor.
- external: env: OPS_DEV_USER (development only)
- parameterise: Replace the five role names; add an organisation or tenant column and a membership table if the next app is multi-tenant (nothing here helps with that); implement the documented SSO plus 2FA plus IP-allowlist edge requirement for the admin surface.
- evidence: tests/ingestion/ops.test.ts (18) and tests/accounts/auth.test.ts cover the gates; role checks sit in the API suites.

## stridez / entitlements-capability-matrix-payload-gating  [platform]  reuse=4 maturity=4 coupling=high effort=M
- name: Capabilities-as-data entitlement matrix with field-stripping payload gate
- paths: src/lib/entitlements/tiers.ts, src/lib/entitlements/resolve.ts, src/lib/entitlements/guard.ts, src/lib/entitlements/index.ts, e2e/premium-gate.spec.ts, tests/entitlements/matrix.test.ts, tests/entitlements/resolve.test.ts, tests/entitlements/guard.test.ts, tests/entitlements/fr24.test.ts
- summary: Tiers free, premium and comp, CAPABILITIES as data with neverGated flags and PREMIUM_FIELD_KEYS, resolve.ts that merges the entitlement row with the subscription state, takes the stronger grant, honours the grace clock and fails to free on a DB error, and guard.ts whose projection helpers remove premium keys from the payload (never null them) before it leaves the server, plus scrubPremiumFields and findPremiumFields used by tests. The Playwright spec scans DOM, the RSC flight payload and JSON bodies for the absence of premium figures and, after D18, also asserts the entitled side.
- interface: TIERS; TIER_RANK; CAPABILITIES; NEVER_GATED; PREMIUM_FIELD_KEYS; capabilitiesFor; entitlementFor; currentEntitlement; entitlementFromRequest; can; requireEntitlement; requireEntitlementFor; gateNotice; project*ForTier helpers; scrubPremiumFields; payloadFor; findPremiumFields.
- external: 
- parameterise: Replace the racing projections (runner, run, result, race card, compare, profiles) with a generic projector driven by a field-key registry; keep the matrix-as-data and the remove-not-null rule; the fixture-style tests port directly.
- evidence: tests/entitlements: matrix (14), resolve (20), guard (18), fr24 (5); e2e/premium-gate.spec.ts.

## tcktng / platform-admin-roles  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Platform admin and super-admin power rules
- paths: src/lib/auth.ts, src/lib/admin-power.ts, src/app/api/auth/make-admin/route.ts, scripts/make-admin.ts, src/app/api/admin/
- summary: Two-tier platform admin model: any admin moderates ordinary accounts, only super-admins (phones in ADMIN_PHONES) can grant/revoke admin or act on another admin; a pure function decides refusals.
- interface: admin-power.ts: type UserAdminAction ('suspend'/'unsuspend'/'grant-admin'/'revoke-admin'), powerRefusal(action, actor, target) returns a 403 message or null. auth.ts: hasSuperAdmins, isSuperAdmin, isAdminUser (never true when suspended), requireAdmin (more: platform.md)
- external: ADMIN_PHONES, ADMIN_BOOTSTRAP_SECRET
- parameterise: Identify super-admins by user id or email instead of phone. Action list. Messages mention ADMIN_PHONES by name.
- evidence: Suites test-admin-power, test-admin-user-revoke, test-admin-make-admin-audit, test-admin-organizer-suspension.

## tcktng / organizer-team-rbac  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Tenant (organizer) membership with Owner/Manager/Staff roles and invites
- paths: src/lib/organizer-auth.ts, src/lib/invites.ts, src/lib/invite-mail.ts, src/lib/organizer-slugs.ts, src/app/api/account/invites/, src/app/api/organizer/, src/app/organizer/team/
- summary: Multi-tenant access layer: a user belongs to one organizer through an OrganizerMember row (Owner/Manager/Staff, Pending/Active/Declined), invites grant nothing until accepted, and every tenant route resolves access through one guard with 'any'/'manage'/'owner' levels and a suspension guard for money and door actions.
- interface: organizer-auth.ts: OrganizerRoleName, OrganizerAccess, resolveOrganizerAccess (one Active membership per user, explicit orderBy createdAt then id), canManageEvent, isOwner, suspensionGuard(access, event), OrganizerRequirement = 'any'/'manage'/'owner' (more: platform.md)
- external: INVITE_FROM_EMAIL, INVITE_DAILY_LIMIT, Resend (email)
- parameterise: Rename Organizer to Tenant/Workspace. Role names and the can-manage matrix. The one-active-membership-per-user rule (a generic app may want many). The reserved-slug list.
- evidence: Suites test-organizer-role-gaps, test-organizer-dashboard-roles, test-organizer-invites (more: platform.md)

## clinicos / rbac-role-guards  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: RBAC role guard middleware
- paths: backend/src/middleware/rbac.js
- summary: requireRole, authorize, ownerOnly, doctorAccess, receptionistAccess, anyRole and ownTenantOnly guards over a DB-CHECKed role column.
- interface: Express middleware factories taking role names.
- external: 
- parameterise: Role vocabulary and permission matrix; consider permission strings; roles are a DB CHECK so changes need a migration.
- evidence: Applied across 26 route files in production; no dedicated tests.

## clinicos / tenant-schema-kit  [platform]  reuse=5 maturity=3 coupling=medium effort=M
- name: Tenant and user schema kit
- paths: backend/migrations/001_extensions.sql, backend/migrations/002_tenants_users.sql, backend/migrations/003_patients_scheduling.sql
- summary: tenants and users tables with tenant_id on every row, UNIQUE(tenant_id,email), UUID keys, updated_at trigger, per-tenant JSONB configs and counters, soft delete convention.
- interface: SQL schema; tenant_id filter convention in services.
- external: Postgres uuid-ossp, Postgres pg_trgm
- parameterise: Remove clinic-specific tenant columns, centralise plan names, add RLS with a session tenant setting, keep demo data out of migrations.
- evidence: 42 migrations in production; no RLS despite docstring claim; CHECK enums drifted from code.

## expenseflow / bearer-session-rbac  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Bearer session authentication with role-gated routes
- paths: app.py, dashboard/index.html
- summary: _authenticate_request(request, required_roles) validates an Authorization: Bearer token against a sessions table with expiry, returns telegram_id and role, raises 401 or 403, and employee routes are row-scoped to the caller; the browser wraps fetch in authFetch with auto-logout on 401.
- interface: _authenticate_request(request, required_roles=None) -> {telegram_id, role}; per-route role lists; authFetch(url, options). app.py lines 93-118, 323-342; dashboard lines 925-936.
- external: fastapi, sqlite3, env: DATABASE_PATH
- parameterise: Make it a FastAPI Depends(require_roles(...)) so a route cannot forget it; load role from users per request or revoke sessions on role change; Postgres or Redis session store; move expiry compare into SQL; HttpOnly cookie option.
- evidence: Applied to all data routes except receipts; no tests; role is a snapshot at login so changes lag up to 24 h; open-sheet skips expiry.

## rolo / owner-scoped-crud-route-pattern  [platform]  reuse=5 maturity=3 coupling=medium effort=M
- name: Owner-scoped REST CRUD routes (Next.js route handlers + Prisma)
- paths: backend/src/app/api/contacts/route.ts, backend/src/app/api/contacts/[id]/route.ts, backend/src/app/api/contacts/batch/route.ts, backend/src/app/api/lists/route.ts
- summary: Per-user isolation by construction: every query carries userId from getAuthUser; mutations first findFirst({id,userId}) and 404 otherwise. GET list with page/limit/search (OR over fields, case-insensitive contains)/tier/fanStage/tag/sortBy/sortDir and a {contacts,pagination{page,limit,total,totalPages}} envelope. POST validates required fields and trims. PUT does partial updates with spread-if-defined. batch uses createMany skipDuplicates.
- interface: GET/POST /api/contacts, GET/PUT/DELETE /api/contacts/[id], POST /api/contacts/batch, GET/POST /api/lists.
- external: @prisma/client 7.4.2, Next.js 16 route handlers (params is a Promise)
- parameterise: Generate handlers from a resource definition (fields, searchable, filterable, sortable) with zod validation and role checks. GOTCHAS: sortBy is used as an object key and limit is unbounded (no allowlist/cap); field mapping is copy-pasted in POST, PUT and batch; no input validation library; no soft delete or audit log; skipDuplicates is a no-op without a unique constraint.
- evidence: Consistent across all routes, exercised by the Flutter ApiClient. No tests, never deployed. Tests: None.

## nitksaa / rbac-matrix-and-users-panel  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Role matrix derived from can()
- paths: src/app/(app)/users/roles/page.tsx, src/app/(app)/users/users-panel.tsx, src/app/(app)/users/users-tabs.tsx, src/app/(app)/users/layout.tsx
- summary: Roles and permissions matrix rendered by calling can(role, permission) for every cell, so documentation cannot drift from enforcement; the users panel wires invite, resend sign-in link, activate/deactivate and edit through server actions in a Dialog.
- interface: 
- external: 
- parameterise: 
- evidence: 

## edubuddy / rbac-permission-matrix  [platform]  reuse=5 maturity=2 coupling=medium effort=M
- name: Role and permission matrix with field masks and agent ceiling
- paths: src/server/rbac/index.ts
- summary: 25 roles mapped to domain.action permission strings with wildcards; can() evaluates override-deny, then an AI-agent forbidden list, then override-grant, then role set; sensitive field classes are ordinary permissions; maskRecord nulls masked keys; MFA-required role list.
- interface: ROLES, ROLE_PERMISSIONS, can(session, perm), requirePermission (throws AccessDeniedError), canReadField, maskRecord, visibleSchoolIds, isClassroomFacingRole, roleLabel, MFA_REQUIRED_ROLES, SENSITIVE_FIELDS, AGENT_FORBIDDEN_PERMISSIONS, types Session/Role/Permission.
- external: 
- parameterise: Turn the hard-coded tables into createRbac({roles, permissions, sensitiveFields, agentForbidden}); keep wildcard matching, deny-beats-grant, agent ceiling and explicit-null masking as the kernel. Gotchas: group_admin has ['*'] and bypasses field classes; accountant fees.* matches fees.waive and fees.refund; roles stored as free varchar(48) cast to Role with no runtime check.
- evidence: Used by the app shell nav filter, the fees and reconciliation pages and exportDefaulterList. No RBAC tests exist (CLAUDE.md claims a permission fuzz; it is absent). visibleSchoolIds and maskRecord are never called.

## cc / client-side-rbac-permission-gate  [platform]  reuse=4 maturity=2 coupling=medium effort=S
- name: Role -> permission map with React gates
- paths: agencyos/src/lib/auth-context.tsx, agencyos/src/app/(dashboard)/settings/page.tsx, agencyos/src/app/(dashboard)/retainers/page.tsx
- summary: Static ROLE_PERMISSIONS matrix (ADMIN, MANAGER, TEAM_MEMBER, CLIENT x 8 permissions such as viewFinancials, manageTeam, exportData) exposed through AuthProvider/useAuth (hasPermission, isAdmin, isManager) and the <PermissionGate> and <AdminOnly> components; used to hide financial data and admin tabs.
- interface: type UserRole = 'ADMIN'/'MANAGER'/'TEAM_MEMBER'/'CLIENT'; ROLE_PERMISSIONS[role][permission]; useAuth(): {user,isLoading,hasPermission(p),isAdmin,isManager}; <PermissionGate permission fallback>; <AdminOnly fallback>
- external: next-auth/react useSession
- parameterise: Move the matrix to a shared typed module imported by BOTH client gates and a server `requirePermission(session, p)` used in every route handler; fail closed when role is missing; permission names from app config; add tenant scoping
- evidence: Used on settings (admin tabs), retainers (financial columns); WORK_LOG item 17 marks it done; enforcement is UI-only

## clinicos / plans-quotas-subscription-model  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Plans, quotas and subscription model
- paths: backend/migrations/002_tenants_users.sql, backend/migrations/042_superadmin_quotas_and_broadcast.sql, backend/src/routes/superadmin.js
- summary: tenants.plan, plan_expires_at and quotas JSONB with superadmin plan and quota endpoints; plan names disagree between DB CHECK and API and quotas are never enforced.
- interface: PATCH /clinics/:id/plan, PATCH /clinics/:id/quotas, GET /subscriptions.
- external: 
- parameterise: Single plan catalogue used by DB, API and MRR maths; add metering counters and enforcement middleware.
- evidence: Enum mismatch and missing enforcement verified by reading; no tests.

## edubuddy / hierarchical-tenancy-model  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Group, school, academic-year tenancy hierarchy
- paths: src/db/schema/core.ts, src/server/session.ts, src/server/rbac/index.ts
- summary: groups -> schools -> academic_years -> classes -> sections with school_id on nearly every table, group-scoped roles via user_roles.school_id = null, per-school config json, and a rule that every query is filtered by the session's schoolId and by academicYearId.
- interface: tables groups, schools, academic_years (lockedAt), user_roles (overrides json); getGroupSchoolIds, getActiveSchool, visibleSchoolIds (unused).
- external: 
- parameterise: Generic org -> site -> period; add Postgres RLS with a per-request tenant setting. Gaps: familyGraph(familyId) and schoolHeadcount take bare ids; reconciliationStatus webhook counts are not school-scoped; getActiveSchool picks an arbitrary first school for group roles; locked years are not enforced in code.
- evidence: Fixtures create isolated tenants per test. The promised tenancy fuzz test does not exist. No RLS, CHECK or trigger in the migration (grep confirmed).

## expenseflow / role-gated-navigation-ui  [experience]  reuse=4 maturity=2 coupling=medium effort=S
- name: Role-adaptive navigation and row actions (client hint)
- paths: dashboard/index.html:665-679, dashboard/index.html:1060-1088, dashboard/index.html:1090-1110, dashboard/index.html:1170-1171
- summary: applyRoleUI hides nav entries and toolbar actions per role (employee: no Reports/Settings/Sync/Sheet link; accounts: no Settings; boss: plus Admin/Users); row actions render only for the right role and status (boss on submitted: Approve/Reject; accounts on approved: Mark Paid). Server-side bearer-token RBAC is authoritative.
- interface: applyRoleUI(); doAction(id, action); currentUser.role
- external: 
- parameterise: Declarative roles: [] on nav items and actions; role vocabulary from config; keep as UX hint only.
- evidence: Used in production; imperative style.display toggles; no tests.

## harness / workspace-scoped-engines  [platform]  reuse=2 maturity=4 coupling=high effort=M
- name: Two-workspace isolation (demo and local engines)
- paths: server/index.ts, server/engine/engine.ts, server/engine/demo.ts, server/db.ts
- summary: Tenancy is only workspace isolation: a ?ws= parameter plus a workspace column; one Engine per workspace ('demo' simulated, 'local' real), each with its own Clock. No user accounts exist. The demo workspace trims at 60,000 events and 1,200 jobs.
- interface: startServer(options) returns RunningServer; engines looked up by workspace id.
- external: 
- parameterise: Only the pattern transfers (scoping column plus per-scope engine and clock); real multi-user RBAC would need new design. GOTCHAS: simulated and real adapters must never share state.
- evidence: TESTS: tests/runtime/demo-switch.test.ts, demo-flow.test.ts, tests/foundation/demo-switch.test.ts.

## legalflow / role-guard-and-assignment-scoping  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Role guard + assignment-based row scoping
- paths: main.py (require_role L54-59; lawyer scoping L192-195, L248-251, L326-330, L336-338, L532-533), models.py (CaseLawyer L51-60), architecture/user_roles.md, architecture/case_management.md ('User Roles & Permissions')
- summary: Two-layer RBAC: route-level require_role(*roles) dependency factory (boss/lawyer/employee) plus row-level scoping through an assignment join table (CaseLawyer). Lawyers only see assigned cases and only documents flagged is_shared_with_lawyer. Single-tenant: there is no org/tenant id. Gotchas: Scoping is hand-repeated per route (no central query filter), so it is easy to miss: download_document checks the share flag but not that the lawyer is assigned to the case. GET /api/users and /api/users/lawyers return telegram_id/usernames to employees (and lawyers) despite the do-not rule about lawyer …
- interface: require_role(*roles) -> FastAPI dependency returning User; pattern: q.filter(Case.case_id.in_(assigned_ids)) for scoped roles
- external: sqlalchemy
- parameterise: Role enum + permission map; generic assignment table (resource_id, user_id); a single scoped_query(user, Model) helper; per-resource visibility flags.
- evidence: Documented in architecture/user_roles.md and gemini.md invariant 8; drifts from code; no tests.

## mrko / roles-permissions-matrix  [experience]  reuse=4 maturity=2 coupling=medium effort=M
- name: Roles and permissions matrix UI
- paths: agency-os/src/app/(dashboard)/dashboard/settings/page.tsx, agency-os/src/types/index.ts, agency-os/src/components/layout/Sidebar.tsx
- summary: Five access levels (owner, senior_manager, manager, specialist, viewer) with per-module toggles and canEdit, AccessLevelDropdown, ModulesSection toggle switches (w-10 h-5), and ACCESS_LEVEL_DEFAULTS in types; Sidebar hides modules via enabledModules.
- interface: ACCESS_LEVELS, APP_MODULES, ACCESS_LEVEL_DEFAULTS; store.enabledModules/toggleModule
- external: 
- parameterise: Extract <PermissionMatrix roles modules value onChange/> and <Switch/>; this is UI-only toggling (no server enforcement visible in these files).
- evidence: Source-read.

## mrko / rbac-access-levels-and-modules  [platform]  reuse=4 maturity=1 coupling=medium effort=M
- name: Access levels and per-module permission model (unenforced)
- paths: agency-os/src/types/index.ts, agency-os/src/app/(dashboard)/dashboard/settings/page.tsx, agency-os/src/lib/store.ts
- summary: AccessLevel owner/senior_manager/manager/specialist/viewer, AppModule list, ACCESS_LEVEL_DEFAULTS, TeamMemberPermissions {access_level, modules[], can_edit}, settings UI and crm_team_permissions table; nothing enforces it.
- interface: Types AccessLevel, AppModule, TeamMemberPermissions; store setTeamAccessLevel, updateTeamPermissions.
- external: zustand
- parameterise: Module list and level names; add a server-side can(user,module,action) used by routes and navigation.
- evidence: Grep confirms only the settings page and store reference it; no server enforcement.

## mrko / collection-visibility-gate  [platform]  reuse=2 maturity=2 coupling=medium effort=S
- name: Collection visibility with password gate
- paths: agency-os/src/app/api/portfolio/collections/[id]/route.ts, agency-os/src/app/api/portfolio/collections/[id]/verify-password/route.ts, agency-os/src/app/(public)/portfolio/collections/[slug]/page.tsx
- summary: public/private/password visibility with bcrypt password; verify route compares; the detail GET returns the project list before any password check.
- interface: POST /api/portfolio/collections/[id]/verify-password; needs_password flag in GET.
- external: bcryptjs
- parameterise: Signed short-lived cookie after success and server-side enforcement on reads; rate limit.
- evidence: Gate is UI-only; no rate limit; bcrypt cost 10 on create vs 12 on update.
