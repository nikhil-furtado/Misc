# Cluster synthesis: Identity, access, tenancy and admin consoles (`identity-access`)

Scope: surveyed categories auth-identity (59 modules, 58 with reuse >= 3), rbac-tenancy (35, 33) and admin-console (55, 52), plus the security slices of observability-security (sessions, CSRF, rate limiting, impersonation, password policy, secret handling). Completeness: all 143 modules with reuse >= 3 are either absorbed into a candidate or listed under Deferred. Machine-readable twin: `identity-access.json`.

## Narrative

Across the 25 repos, identity and access is the most re-implemented capability: 143 surveyed modules (reuse of 3 or more) in three categories collapse into 41 canonical candidates, of which only 14 are P0. The strongest single codebase is evntx, which supplies the best sessions, RLS tenancy, capability matrix, MFA, passkeys, operator identity and boot guard, but it is deliberately not copied whole: stridez provides the best password hashing and ops-console kit, getfit the best OTP flow, action wrapper and authorization ratchets, cohost the best credential lifecycle and login-throttle model, nitksaa the best magic-link store and typed settings, harness the best API keys, picasso the best step-up and load-time role invariants, and isw the best first-admin bootstrap and scanner-safe sign-in. The recurring failure modes are consistent and are encoded as lessons in each candidate: spoofable leftmost X-Forwarded-For, check-then-act throttles, per-identity OTP lockouts that let a stranger lock a user out, dev bypasses that reach production (000000 codes, dummy-login routes, AUTH_DISABLED, development secrets), role matrices that nothing enforces, and settings or maintenance flags that are stored but never read. The plan is a small set of framework-neutral cores behind explicit ports (SessionStore, ThrottleStore, ChallengeStore, LinkStore, KeyProvider, Mailer, AuditSink) with reference Drizzle/Postgres schemas, plus thin Next, Express and FastAPI adapters. Python apps get a parallel kit whose hash format is byte-compatible with the TypeScript module, and Telegram bot access control is its own Python module. Multi-tenancy is split into database-enforced RLS (evntx, the only complete design), a portable application-scoped fallback, membership and invitations, entitlements, and an auto-discovering isolation test suite. The admin half is a shell and primitives kit, flags and typed settings, user management, an operator identity with revocable read-only impersonation (built on evntx because the clinicos version has no revocation, reason or banner), audit viewer, and config-driven CRUD panels. Ten of the 143 modules are deferred as single-repo, domain-specific or unenforced, and the gaps list names what none of the repos does well, led by safe social-login linking, a shared Postgres-backed limiter, key rotation and lost-MFA recovery.

## Candidates

| id | layer | primary source | priority | effort | why this source |
|---|---|---|---|---|---|
| `auth-password-hashing` | foundation | stridez: `src/lib/accounts/password.ts` | P0 | S | Only implementation with parameters in the hash, bounds-checked parsing, decoy hash, rehash-on-login, max length and NFKC; picasso lacks decoy and bounds, cohost uses bcrypt. |
| `auth-tokens-signed` | foundation | tcktng: `src/lib/tokens.ts` | P0 | M | Cleanest purpose-bound API (tcktng) fused with isw's usable-secret rule, getfit's per-purpose secrets and harness's replay-safe request signing; kid rotation is new. |
| `auth-login-throttle` | foundation | cohost: `lib/auth/login-throttle.ts` | P0 | M | cohost's bucket model, web-dashboard's race fix and hash gate, content-machine's bad-token pre-check and /64 bucketing, evntx's right-to-left client IP and shared store. |
| `auth-request-guards` | foundation | stridez: `src/lib/accounts/http.ts` | P0 | S | stridez has the origin, content-type and body-cap trio; cohost the redirect guard; harness the loopback guard; web-dashboard Sec-Fetch-Site. |
| `auth-sessions` | platform | evntx: `packages/core/src/identity/sessions.ts` | P0 | M | Most complete lifecycle (rotation, MFA freshness, tenant context, one-statement revoke-all, definer lookup); picasso step-up and getfit device list fused in. |
| `auth-credential-lifecycle` | platform | cohost: `lib/auth/reset-token.ts` | P0 | M | Only complete, pure-function, unit-tested lifecycle with mail budgets and a stateless single-use reset token; ecom adds grant-once, stridez revoke-on-change. |
| `auth-otp-signin` | platform | getfit: `src/server/auth/otp.ts` | P1 | M | Only design that is enumeration-safe in body and timing and cannot become a lockout weapon; evntx contributes HMAC storage and row locking. |
| `auth-magic-link` | platform | nitksaa: `src/lib/auth/magic-link.ts` | P1 | S | Best storage and abuse handling (atomic consume, limits that count unknown addresses); isw adds the scanner-safe confirm page and no-open-sign-up policy. |
| `auth-mfa-totp` | platform | evntx: `packages/core/src/identity/mfa.ts` | P1 | M | Only implementation, with replay guard, recovery codes and attempt limit; its 000000 development bypass is removed. |
| `auth-passkeys` | platform | evntx: `packages/core/src/identity/passkeys.ts` | P1 | M | evntx's atomic challenge store plus getfit's decoys, user verification, counter check and tests. |
| `auth-access-links` | platform | nitksaa: `src/lib/tokens.ts` | P1 | M | Most reusable table (purpose, uses, revoke) with evntx's portal actor, picasso's narrow scope and cohost's lifecycle rules. |
| `auth-api-keys` | platform | harness: `server/control/tokens.ts` | P1 | M | Only one with a constant-time unknown-key path, rotation grace, expiry, key caps and a human-only matrix learned from a real cost-policy bypass. |
| `authjs-integration` | platform | isw: `apps/web/auth.ts` | P1 | M | Only Auth.js v5 setup that gets revocation right (roles re-read per request) and refuses open sign-up; cohost adds the Edge/Node split. |
| `oauth-connect-accounts` | platform | content-machine: `tools/lib_oauth.py` | P2 | M | Only complete engine (state, PKCE, refresh locking, scope-derived capabilities, revoke); rolo adds the cross-user link refusal. |
| `auth-single-operator-gate` | platform | planet-group: `apps/dashboard/src/lib/auth.ts` | P1 | S | Only Edge-compatible version; content-machine adds password-fingerprint binding, web-dashboard the hashed secret. |
| `auth-bootstrap` | platform | isw: `apps/web/lib/bootstrap-admin.ts` | P0 | S | Race-safe first admin (isw), setup-key discipline (getfit), audited dev bypass (nitksaa) and the strongest boot guard (evntx). |
| `auth-ui-screens` | ui | evntx: `apps/web/src/app/login` | P1 | M | Only complete set (OTP, passkey, MFA, mobile) matching the platform factors; content-machine and nitksaa add error-state copy. |
| `auth-python-session-kit` | platform | content-machine: `tools/lib_security.py` | P1 | M | Strongest Python security code (hashed sessions, correct CSRF, /64 throttling); the others are JWT or signed-cookie variants with known weaknesses. |
| `auth-telegram-access` | platform | expenseflow: `bot/handlers/auth_check.py` | P1 | M | Only complete request/approve UX and role model; legalflow's initData check and assetbot's fail-closed allow-list fixed and fused. |
| `rbac-core` | platform | evntx: `packages/core/src/identity/permissions.ts` | P0 | M | Most complete model (actor kinds, human-only, maker-checker, scoped grants, golden tests); getfit classes, picasso invariants and nitksaa fail-closed scope fused. |
| `rbac-action-guards` | platform | getfit: `src/server/action.ts` | P0 | M | Cleanest single enforcement point, kept honest by a source-reading test; evntx adds the tRPC ladder, legalflow the assignment scoping. |
| `rbac-custom-roles-grants` | platform | getfit: `src/modules/tenancy/custom-roles.ts` | P1 | M | Narrowing-only custom roles are safe by construction; isw adds scoped, expiring grants and the last-admin guard. |
| `rbac-ui-gates` | ui | getfit: `src/components/shell/navAccess.ts` | P1 | M | Only version where nav, palette and search share one tested rule table; nitksaa and picasso matrix screens derive from the real policy. |
| `auth-route-wall` | platform | getfit: `src/middleware.ts` | P0 | M | Clearest Next wall plus web-dashboard's compiled allowlist and route-walk test, the only mechanism that guarantees every route is classified. |
| `authz-testkit` | tooling | getfit: `src/modules/tenancy/call-sites.test.ts` | P1 | M | The ratchets exist as bespoke tests in four repos; extracting the shapes gives every app the same guarantees. |
| `tenancy-rls-postgres` | platform | evntx: `packages/db/sql/010_grants.sql` | P0 | L | Only complete database-enforced design (forced RLS, classified tables, definer lookups, auto-discovering tests); picasso adds sub-scope GUCs. |
| `tenancy-isolation-guard` | tooling | evntx: `packages/db/test/rls.test.ts` | P1 | M | Only suite that auto-discovers tables so new tables are covered by default; picasso adds a runtime tripwire. |
| `tenancy-app-scoped` | platform | rolo: `backend/src/app/api/contacts/route.ts` | P1 | M | No repo has a reusable layer; rolo has the cleanest owner scoping, edubuddy the hierarchy, clinicos the schema kit. |
| `tenancy-membership-invites` | platform | tcktng: `src/lib/organizer-auth.ts` | P1 | M | Only full invite/accept/suspend lifecycle, with the hard-won suspension-guard lesson; evntx adds multi-membership actors. |
| `entitlements-plans` | platform | stridez: `src/lib/entitlements/tiers.ts` | P1 | M | Only entitlements as testable data enforced on server and payload; clinicos shows the quota schema but not enforcement. |
| `feature-flags-settings` | platform | stridez: `src/lib/flags.ts` | P0 | M | Best operational semantics (env override, outage-safe, audited) plus nitksaa's shape-checked typed settings and evntx's per-tenant resolution. |
| `admin-user-management` | platform | evntx: `packages/core/src/admin/users.ts` | P0 | M | Most complete audited backend (evntx), best role guards (isw), fail-closed store and instant session termination (web-dashboard). |
| `operator-identity-break-glass` | platform | evntx: `packages/core/src/identity/operator.ts` | P1 | M | Only real separate operator identity with break-glass; impersonation rebuilt on it because clinicos's version has no revocation, reason or banner. |
| `platform-tenant-console` | ui | clinicos: `backend/src/routes/superadmin.js` | P2 | M | Broadest operator feature set (clinicos), best metrics views (cohost), clearest MRR and credit rules (ecom); needs the safe operator identity first. |
| `admin-shell-layout` | ui | stridez: `src/app/ops/_components/ops-ui.tsx` | P0 | M | Cleanest primitives and audited-action convention (stridez), single attention loader (tcktng), tabbed workspace with operation log (planet-group). |
| `admin-flag-settings-panels` | ui | nitksaa: `src/components/app-shell/kill-switch-badge.tsx` | P1 | S | Panels already pair with a typed settings store and the shell badge; picasso adds confirm-before-flip and honest health display. |
| `admin-crud-panels` | ui | vep: `apps/web/src/components/erp-kit.tsx` | P1 | M | vep proves the primitives are reusable but copied them; planet-group has the pipeline and CSV flow; cohost the formula-safe csvCell. |
| `admin-review-queue` | platform | planet-group: `apps/dashboard/src/components/CityDetailClient.tsx` | P2 | M | Three approval workflows share one state machine; stridez adds deterministic sampling none of the others have. |
| `admin-audit-viewer` | ui | vep: `apps/web/src/components/audit-trail.tsx` | P1 | S | Most complete viewer (filters, diffs, masking, step-up) from picasso with vep's compact timeline; writer and chain stay in audit-log. |
| `admin-broadcast-maintenance` | platform | clinicos: `backend/migrations/042_superadmin_quotas_and_broadcast.sql` | P2 | S | clinicos has the banner and maintenance data model but no enforcement; cohost has the broadcast sender. |
| `admin-in-app-guide` | ui | isw: `apps/web/lib/guide/types.ts` | P2 | S | Only isw implements it: documentation that cannot drift from permissions because access comes from the nav config. |

P0 (short list, 14): `auth-password-hashing`, `auth-tokens-signed`, `auth-login-throttle`, `auth-request-guards`, `auth-sessions`, `auth-credential-lifecycle`, `auth-bootstrap`, `rbac-core`, `rbac-action-guards`, `auth-route-wall`, `tenancy-rls-postgres`, `feature-flags-settings`, `admin-user-management`, `admin-shell-layout`.

## How the candidates fit together

Design rules that every candidate follows:

- Framework-neutral core, thin adapters (Next, Express, FastAPI). Storage is behind ports: SessionStore, UserDirectory, ThrottleStore, ChallengeStore, LinkStore, KeyStore, KeyProvider, Mailer, OtpSender, AuditSink. Each module ships a reference Drizzle schema and SQL.
- Fail closed in production: no literal secrets, no derived key fallbacks, no dev bypasses, no fixed OTP codes. `auth-bootstrap` supplies the boot guard; every module that has a dev affordance refuses it when `NODE_ENV=production`.
- One enforcement point per concern: `rbac-action-guards` is the only caller of `can()`; `auth-route-wall` classifies every route; `tenancy-rls-postgres` (or `tenancy-app-scoped`) is the only place tenant filters live. `authz-testkit` and `tenancy-isolation-guard` turn those rules into CI ratchets.
- Responses are enumeration-safe by default (registration, forgot-password, OTP, magic link, passkey options) and 404 replaces 403 across tenants.

Build waves (derived from `depends_on`; candidates in a wave can be built in parallel):

1. `auth-login-throttle`, `auth-password-hashing`, `auth-python-session-kit`, `auth-request-guards`, `auth-tokens-signed`, `auth-ui-screens`, `feature-flags-settings`, `rbac-core`, `tenancy-rls-postgres`
2. `auth-access-links`, `auth-api-keys`, `auth-sessions`, `auth-single-operator-gate`, `auth-telegram-access`, `entitlements-plans`, `rbac-ui-gates`, `tenancy-isolation-guard`
3. `auth-bootstrap`, `auth-credential-lifecycle`, `auth-magic-link`, `auth-mfa-totp`, `auth-otp-signin`, `auth-passkeys`, `auth-route-wall`, `oauth-connect-accounts`, `rbac-action-guards`, `rbac-custom-roles-grants`, `tenancy-app-scoped`, `tenancy-membership-invites`
4. `admin-shell-layout`, `admin-user-management`, `authjs-integration`, `authz-testkit`, `operator-identity-break-glass`
5. `admin-audit-viewer`, `admin-broadcast-maintenance`, `admin-crud-panels`, `admin-flag-settings-panels`, `admin-in-app-guide`
6. `admin-review-queue`, `platform-tenant-console`

Ids assumed to be provided by other clusters (resolve or rename at integration time): `audit-log`, `config-env`, `errors-core`, `tokens-core`, `ui-primitives`. Where a module needs them only through a port (audit, mail, key provider), it ships an in-memory stub so it can be verified alone.

## Source calls worth recording

- Password hashing: stridez over picasso (no decoy, no bounds), cohost (bcrypt 72-byte truncation) and web-dashboard (only the well-formed-hash check is kept).
- Sessions: evntx primary; picasso's step-up and revoke-with-links, getfit's device list and write-throttled last-seen, cohost's Auth.js JWT workaround as an adapter only. vep's stateless cookie survives only as a mode for tiny apps.
- Throttling: cohost's bucket model plus web-dashboard's charge-before-await fix (cohost has an open TODO for it), content-machine's bad-token pre-check, evntx's right-to-left client IP. stridez's leftmost X-Forwarded-For is a defect, not a source.
- OTP: getfit's design (no identity lockout, decoy path) over evntx's 15-minute email lockout, which a stranger can trigger; evntx's HMAC(challengeId:code) storage is kept. tcktng's Firebase flow is the provider-delegated mode; its dummy-login route is not ported.
- MFA: evntx is the only implementation; the 000000 development bypass is removed.
- API keys: harness primary (constant-time with dummy path, rotation grace, human-only matrix after a real cost-policy bypass); mrko, ecom, vep and gmblr become modes.
- RBAC: evntx matrix primary, fused with getfit narrowing classes and action wrapper, picasso load-time invariants, nitksaa fail-closed scope, edubuddy wildcard and deny semantics. mrko's access-level matrix is deferred because nothing enforces it.
- Tenancy: evntx RLS over picasso (hard-coded default DATABASE_URL) and clinicos (tenant_id with no RLS); application-level scoping is the portable fallback, not the default.
- Impersonation: built on evntx's separate operator identity and break-glass, not on clinicos's 2-hour full-write JWT.
- Admin shell: stridez kit, tcktng attention loader, planet-group workspace with an operation log; the other shells are theme variants. Domain consoles (CRM, sponsor editor, preview proxy, ERP panels) contribute mechanisms only.
- Python: content-machine is the only Python code with hashed sessions and CSRF; legalflow's JWT and expenseflow's Telegram dashboard login are rebuilt, not copied.

## Deferred modules

- `isw/oidc-provider-club-sso`: Single-repo OIDC provider (own authorize/token/userinfo endpoints for a club app). Foundry apps are OIDC consumers or use a maintained provider library; hand-rolled OIDC provider code is a security liability. Revisit as P2 only if two apps need to be an identity provider.
- `vep/signed-verifiable-credential`: Domain-specific signed credentials (student passport with PEM signing key and public verify route). Belongs to a documents/credentials cluster, not identity; the signing primitives are already covered by auth-tokens-signed.
- `vep/consent-ledger-guardian`: Consent ledger with guardian approvals is a privacy/compliance capability shared with getfit and stridez consent ledgers; belongs to the privacy and data-rights cluster, not identity and access.
- `rolo/flutter-google-signin-v7-service`: Flutter-only client wrapper for google_sign_in 7.x (single Flutter repo, hard-coded client id, a mock-token path). Revisit when the flutter track opens; the server half is covered by auth-sessions (Bearer transport) and authjs-integration.
- `mrko/rbac-access-levels-and-modules`: The survey records that nothing enforces these access levels or module permissions; there is nothing to extract beyond the idea, which rbac-core (policy) and feature-flags-settings (module visibility) cover with enforcement.
- `mrko/appearance-settings-panel`: Theme (dark/light/system), brand-colour swatches and sidebar default stored in localStorage and written as raw CSS variables from inside a 2,180-line settings page. Theming and brand colour belong to the design-system cluster (token themes), not to the admin console.
- `planet-group/sponsor-tier-editor-with-email-preview`: Domain-specific CMS editor for sponsor slots and pricing tiers with newsletter compile preview; belongs to monetisation/newsletter modules, not the admin shell.
- `planet-group/admin-static-preview-proxy`: Serves a compiled static site under an admin-guarded sub-path by regex-rewriting HTML; fragile (survey notes srcset and CSS url() are missed) and specific to the static-site generator track. Belongs to static-track tooling.
- `web-design/ops-control-api-and-dashboard`: A JSON-inventory control API and dark dashboard for the web-design repo's own site fleet; unauthenticated tooling for one internal use case, nothing generalisable beyond what admin-shell-layout already provides.
- `web-design/dual-mode-lead-crud-admin`: Static-host admin that falls back to localStorage with embedded seed data; not a secure admin pattern. The CRUD ideas are in admin-crud-panels; a static-track lead admin should be designed with the forms/leads cluster.

## Gaps: capabilities every new app needs that no repo implements well

1. Complete social login (Google, GitHub, Apple) with safe account linking: link only on provider-verified email, unlink rules, takeover prevention. Auth.js usage in cc, rolo, isw and mrko is shallow; rolo's linking is the only attempt and it has a mock-token path.
2. A shared, multi-instance rate limiter used by every auth flow. Every repo's limiter is per-process (Map, token bucket) or ad hoc Redis (evntx); there is no Postgres-backed limiter for apps without Redis.
3. Breached and common-password checking. No repo implements it (stridez only has length rules); needs a local list plus an optional k-anonymity adapter.
4. Lost-device recovery: operator-assisted MFA reset with identity proof, cool-off period and user notification. evntx has recovery codes only.
5. Key and secret rotation: signing secrets and encryption keys have no key-id versioning anywhere (web-dashboard's key has no rotation); committed development secrets are only caught in evntx.
6. Synchroniser or double-submit CSRF tokens for form posts: every repo relies on SameSite plus Origin plus a custom header, which does not protect same-site subdomain attacks.
7. Impersonation done end to end: clinicos mints a 2-hour full-write JWT with no session handle; nobody has read-only default, banner, tenant-visible audit and tenant notification together.
8. Session and device management for end users plus security notifications (new-device sign-in, password changed, MFA changed, sign out everywhere). getfit has a device list; nothing sends notifications.
9. Organisation lifecycle: ownership transfer, tenant switcher, domain-verified auto-join, invite expiry reminders, and per-tenant MFA-required policy with grace period. Only tcktng has invites and it allows exactly one membership.
10. Enterprise SSO: SAML or OIDC consumer per tenant and SCIM provisioning. isw only has an OIDC provider, which is deferred.
11. Entitlement enforcement tied to billing: clinicos stores quotas that are never enforced; stridez gates content without a billing provider sync; there is no quota-enforcement-in-transaction implementation.
12. Abuse protection for public identity endpoints: CAPTCHA or proof-of-work on sign-up and OTP send (SMS pumping and cost abuse).
13. A schema-driven admin CRUD generator and API key management UI with usage analytics: panels are copy-pasted (vep 1,862 lines) and key UIs are one-off (mrko reveal page, picasso credential shelf).
14. Permission-matrix documentation and review tooling: generating a human-readable role matrix and a diff for pull requests exists nowhere (evntx has only a golden test).
15. A safe end-to-end test login: AUTH_DISABLED (nitksaa) and dummy-login (tcktng) are production-risk shortcuts; no repo has a compiled-out, test-only persona login for Playwright.
16. Account lifecycle states (invited, active, suspended, erased) with a shared state machine and data-subject erasure that cascades to sessions, links, keys and consent (stridez and vep have partial versions).
