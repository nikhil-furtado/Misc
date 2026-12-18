# ClinicOS - platform survey (lens: PLATFORM)

Repo surveyed read-only: `/home/user/clinicos`. Lens: everything that is not visual design. Evidence tags used below: "verified by reading" means I read the code path and did not execute it; "documented" means the repo's own docs claim it (`progress.md`, `gemini.md`, `findings.md`); "inferred" means a deduction, not proven.

## Overview

ClinicOS is a multi-tenant clinic management SaaS for Indian OPD practices (EMR, appointments, live queue, billing, WhatsApp, telemedicine, ABDM/ABHA-ready). PRD v2.0 is dated June 2025. Original internal name was "MediOS" (dev path `d:\Dev\AG\MediOS`, frontend package name `ddevagmediosfrontend`). It was built on Windows with Gemini/Antigravity agents driving a "Project Constitution" process (`gemini.md`). Deployed on Railway (`clinic-os.up.railway.app`, documented in `progress.md` entries of 2026-06-11 and 2026-07-27).

Size: 297 tracked files, about 66k lines of JS/JSX. Backend app code is about 13.9k lines (`backend/src` plus `backend/*.js`), frontend `src` about 52k lines. Largest single-file pages: `frontend/src/pages/patient/PatientApp.jsx` 4781, `frontend/src/pages/Encounter.jsx` 4538, `frontend/src/pages/marketing/LandingPage.jsx` 3679, `frontend/src/pages/PatientProfile.jsx` 3098, `frontend/src/pages/Settings.jsx` 2648. 42 SQL migrations (2,333 lines, about 53 tables). 53 tracked files under `scratch/` plus 1 under `backend/scratch/`.

What is real versus mock (critical for module maturity):
- Real and reasonably solid: tenant-scoped schema, local JWT auth, RBAC guards, request audit log, migration runner, invoicing and inventory trigger, appointment/queue services, CSV patient import, superadmin console, two-layer feature flags, offline write queue, API-contract audit script, the documentation protocol.
- Mock or stub: all "AI" endpoints (no LLM call anywhere), WhatsApp and SMS dispatch (console.log), Razorpay payment links (fabricated URL), marketing campaign metrics (fabricated), ABHA OTP check (client-side fixed value), PHI "encryption at rest" and S3 storage claims in docs (no code).
- Not present at all: scheduler or worker process, test framework, CI, Docker, error tracker, PDF generation, file/media storage, password reset, MFA.

Value for Foundry is concentrated in infrastructure patterns (tenant schema, auth/RBAC, audit, migrations, superadmin console, feature flags, offline layer, CSV import, invoicing, hook conventions, audit scripts) and in the documented lessons. Domain features (EMR, IPD, vaccines, labs) are not reusable as code.

## Stack

| Layer | Choice | Version evidence |
|---|---|---|
| Monorepo | npm workspaces (`frontend`, `backend`), root `package.json` `engines.node` "22.x" | root `package.json` |
| Backend runtime | Node, CommonJS, Express | `express` ^4.22.2; backend `engines.node` >=18 |
| DB | PostgreSQL, raw `pg` ^8.21.0 (no ORM); extensions `uuid-ossp`, `pg_trgm` (migration 001) | `backend/package.json` |
| Prisma | `prisma` ^7.8.0 installed but `backend/prisma/schema.prisma` is an empty stub; used only because `config/database.js` parses `prisma+postgres://` URLs | verified by reading |
| Auth libs | `bcryptjs` ^3.0.3 (cost 10), `jsonwebtoken` ^9.0.3 (HS256, 7d) | |
| Security libs | `helmet` ^8, `express-rate-limit` ^7.4.1, `cors`, `compression` | |
| Logging | `winston` ^3.15 (JSON in production), `morgan` piped into winston | |
| Realtime | `socket.io` ^4.8.3 (server), `socket.io-client` ^4.8.3 | |
| Cache | `ioredis` ^5.4.1 (fail-open helpers; effectively only a drug-search cache and the health check) | |
| Uploads | `multer` ^1.4.5-lts.1 (CSV import) | |
| Misc | `date-fns` ^4.4.0, `uuid` ^10, `dotenv` ^16.6.1 | |
| Unused deps | `bull` ^4.16.0, `axios` (backend), aws-sdk never used, `.env.example` lists SUPABASE_*, AWS_* leftovers | verified by reading |
| Validation | none (no zod, joi, express-validator); hand-rolled checks in routes and services | |
| Frontend | React ^19.2.6, Vite ^8.0.12, `@vitejs/plugin-react` ^6, react-router-dom ^7.16, `@tanstack/react-query` ^5.100.14, axios ^1.16.1, framer-motion ^12.40, lucide-react ^1.17, recharts ^3.8.1 | `frontend/package.json`, `engines.node` >=20.19 |
| Styling | Tailwind ^3.4.19, shadcn-style HSL CSS variables, fonts Inter and Outfit | `frontend/tailwind.config.js` |
| Lint | ESLint ^10 with `no-unused-vars` and `react-hooks/exhaustive-deps` turned off | `frontend/eslint.config.js` |
| Language | JavaScript (JSX), no TypeScript anywhere | |
| Build tweaks | `frontend/vite.config.js` manualChunks: vendor-react, vendor-query, vendor-motion, vendor-charts, vendor-icons | |
| Deploy | Railway, NIXPACKS (`railway.toml`) | |

Env var names used by code (values never recorded): `DATABASE_URL`, `DATABASE_URL_DIRECT`, `DB_POOL_MAX`, `JWT_SECRET`, `NODE_ENV`, `PORT`, `FRONTEND_URL`, `REDIS_URL`, `LOG_LEVEL`, `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX`; frontend `VITE_API_URL`. `backend/.env.example` is stale: it omits `JWT_SECRET`, `DB_POOL_MAX`, `LOG_LEVEL`, `DATABASE_URL_DIRECT` and still lists Supabase, AWS, Razorpay, AiSensy and MSG91 keys.

## Architecture

Single deployable: one Express process serves `/api/*`, the built SPA (`../../frontend/dist`, `index.html` sent with no-cache) and Socket.IO signaling. Request pipeline in `backend/src/app.js` (order matters): `helmet`, CORS allowlist (`FRONTEND_URL`, the production domain, localhost 5173/3000 and 127.0.0.1; permissive when not production; `app.set('trust proxy', 1)`), global rate limiter on `/api`, `compression`, `express.json` limit 10mb, `morgan`, routes, static SPA with catch-all, `/api` 404, `errorHandler`, Socket.IO attach. Process-level `uncaughtException` and `unhandledRejection` call `process.exit(1)`; a missing `JWT_SECRET` exits only in production.

Backend layout: `backend/src/routes/index.js` mounts 26 route files; `backend/src/services/` (16 files) holds business logic; `backend/src/middleware/` has `auth.js`, `rbac.js`, `audit.js`, `errorHandler.js`; `backend/src/config/` has `database.js`, `redis.js`, `logger.js`. Routes are thin `asyncHandler` wrappers over services in most domains, but several large routes (`public.js`, `superadmin.js`, `ai.js`, `settings.js`, `marketing.js`, `referrals.js`) contain raw SQL inline.

Frontend layout: `frontend/src/pages` (57 files incl. `marketing/`, `patient/`, `superadmin/` subfolders), `frontend/src/hooks` (25 `use*.js`, one per backend resource, TanStack Query), `frontend/src/contexts` (Auth, FeatureFlag, Offline), `frontend/src/components` (7 files plus `marketing/`), `frontend/src/lib/api.js` (axios instance and offline layer). Provider order in `main.jsx`/`App.jsx`: `QueryClientProvider > OfflineProvider > BrowserRouter > AuthProvider > FeatureFlagProvider > Suspense`; routes are `React.lazy`.

Multi-tenancy: row-level, `tenant_id` column on every tenant table, enforced only by `WHERE tenant_id = $1` in application code. There is no Postgres RLS (zero migrations enable it) even though the `query()` docstring in `config/database.js` claims "RLS enforcement". Every cross-tenant read happens in superadmin or public routes.

Realtime: Socket.IO used for WebRTC signaling only (`services/signaling.js`). The live queue board is not socket-driven; it uses TanStack `refetchInterval` of 10 s.

## Data model

53 tables (verified by listing `CREATE TABLE`), grouped:
- Core: `tenants`, `users`, `superadmins`, `patients`, `doctor_schedules`, `doctor_leaves`, `appointments`, `queue_entries`, `encounters`, `prescriptions`, `prescription_items`, `drugs` (about 190 seeded rows, migration 008), `specialty_templates` (migration 009), `doctor_smart_shortcuts`.
- Billing and stock: `service_catalog`, `invoices`, `invoice_items`, `payments`, `inventory_items`, `inventory_logs`.
- Messaging and audit: `communication_logs`, `reminder_schedules` (unused), `audit_logs`, `superadmin_audit_logs`, `global_settings`.
- Platform: `migration_jobs`, `migration_records`, `patient_consents`, `clinic_claim_requests`.
- Clinical: `lab_catalog`, `lab_orders`, `lab_order_items`, `ipd_wards`, `ipd_beds`, `ipd_admissions`, `ipd_clinical_logs`, `treatment_plans`, `treatment_sessions`, `vaccine_catalog`, `patient_vaccinations`, `vaccination_alerts`, `patient_vitals_logs`, `chronic_care_pathways`, `patient_pathway_enrollments`, `follow_up_reminders`.
- Network and growth: `referred_doctors`, `patient_referrals`, `doctor_referral_slips`, `patient_referral_invites`, `doctor_colleague_invites`, `patient_care_circles`, `health_recall_campaigns`.
- Business extras: `marketing_campaigns`, `clinic_reviews`, `marketing_content`, `staff_attendance`, `device_lending`.

Patterns worth lifting:
- UUID primary keys via `uuid-ossp`; `created_at`/`updated_at` with a shared `update_updated_at_column()` trigger (triggers need `DROP TRIGGER IF EXISTS` first to keep migrations idempotent).
- Per-tenant JSONB config columns on `tenants`: `whatsapp_config`, `sms_config`, `razorpay_config`, `reminder_config`, `feature_flags`, `quotas`, `billing_rules`, `reputation_config`, `greetings_config`.
- Per-tenant counters on `tenants`: `uhid_sequence`, `rx_sequence`, `invoice_sequence`. Only `uhid_sequence` is used (atomic `UPDATE ... RETURNING` in `generateUHID`, `backend/src/services/patients.js`); invoice, Rx and IPD numbers use a `Date.now()` slice instead (collision-prone, 7 occurrences).
- Soft delete via `deleted_at` on `patients` and `encounters`.
- `invoices.balance_amount` is a `GENERATED ALWAYS` column.
- `audit_logs` is made immutable with Postgres RULEs (`ON UPDATE DO INSTEAD NOTHING`, `ON DELETE DO INSTEAD NOTHING`), migration 006.
- plpgsql trigger `process_invoice_inventory_deduction` on invoice status changes (draft/sent to paid/partial deducts stock; paid/partial to cancelled returns it; stock clamped at 0; every move logged in `inventory_logs`), migration 021.
- `pg_trgm` GIN indexes on `patients.name` and `drugs.name` (migrations 003, 004) for fuzzy search (`similarity()` in `services/patients.js`).
- Users are unique per `(tenant_id, email)` (constraint `uq_user_tenant_email`), not globally.
- CHECK constraints for enumerations (role, status, plan); several drifted from application values (see lessons).

Migrations: plain SQL in `backend/migrations/` (001 to 042), executed by `backend/scripts/migrate.js` with a `_migrations` tracking table.

## Auth and access model

- Login: email plus password, bcrypt cost 10, issues HS256 JWT `{userId}` valid 7 days. Superadmins are a separate table (`superadmins`, migration 012) with token `{userId, role:'superadmin'}`.
- `authenticate` (`backend/src/middleware/auth.js`) verifies the JWT, then re-queries the user and tenant on every request, so deactivating a user or tenant takes effect immediately. It attaches `req.user` and `req.tenant`.
- Roles: `owner`, `doctor`, `receptionist` (DB CHECK) plus `superadmin`. Guards in `backend/src/middleware/rbac.js`: `requireRole`, `authorize`, `ownerOnly`, `doctorAccess`, `receptionistAccess`, `anyRole`, `ownTenantOnly`.
- Rate limits: global limiter on `/api` (defaults 100 requests per 15 min per IP, configurable via `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX`) and a login limiter (30 per 15 min, `skipSuccessfulRequests`).
- Client: token stored in `localStorage`; axios request interceptor adds `Authorization`; 401 interceptor hard-redirects to `/login`. `ProtectedRoute` checks role.
- Supabase auth was removed in migration 010.
- Gaps (verified by reading): no refresh or revocation, no password reset, no email verification, no MFA, open `POST /api/auth/register-tenant`, login looks up `users WHERE email = $1` globally though emails are only unique per tenant, token in localStorage.
- Public and patient-facing surfaces are unauthenticated by design but over-exposed: the whole `/api/portal/patient/:patientId/*` router has no authentication (PHI guarded only by UUID secrecy), and `routes/public.js` exposes `/prescription/:encounterId`, `/appointment/:appointmentId`, `/clinic/:tenantId/patient-check` (returns allergies). Foundry must not copy this model.
- Superadmin impersonation signs `{id, email, role, tenant_id, is_impersonated, impersonated_by}` but `authenticate` requires `decoded.userId`, so the token is rejected (see lessons).

## Integrations

Everything external is stubbed or simulated.
- WhatsApp (AiSensy) and SMS (MSG91): `backend/src/services/communication.js` writes `communication_logs` rows and calls `console.log`; no provider HTTP call. Per-tenant provider settings live in `tenants.whatsapp_config` / `sms_config`.
- Razorpay: `backend/src/services/billing.js createPaymentLink` fabricates `https://rzp.io/i/stubbed_...`. The webhook `POST /api/public/webhooks/razorpay` has no signature verification and no event idempotency, and trusts `invoiceId` and `amount` from the body (anyone can mark an invoice paid).
- Per-tenant secrets (`razorpay_config`, whatsapp, sms) are stored in plaintext JSONB. `routes/settings.js` masks them on read (first 4 plus last 4 characters) and on PUT preserves the stored secret if the client sends the masked placeholder back.
- WebRTC: Socket.IO signaling with STUN only (`stun.l.google.com:19302`), no TURN, unauthenticated sockets.
- Redis: optional cache and health ping.
- ABDM/ABHA: only an `abha_id` column (migration 029) and a simulated OTP check in `frontend/src/pages/patient/PatientOnboarding.jsx`.
- AWS S3: claimed in docs, no code.

## Background work

There is no scheduler or worker process. `bull` is a dependency but unused, and the `reminder_schedules` table is unused. "Cron" is simulated by HTTP endpoints that must be hit externally:
- `POST /api/vaccinations/cron/dispatch` calls `processPendingAlerts` (`backend/src/services/vaccinations.js`), idempotent through a `NOT EXISTS` check on `vaccination_alerts` by alert_date and status.
- `POST /api/follow-ups/dispatch-due` (`backend/src/routes/followUps.js`).
- `GET /api/marketing/health-recalls/scan-due` and `POST /api/marketing/health-recalls/dispatch` (`backend/src/routes/marketing.js`).
- Device-lending overdue status is computed on the fly (`syncOverdueStatuses`, `backend/src/services/lending.js`).
- Queue refresh is client-side polling (10 s).
Pattern to keep: scan-then-dispatch endpoints with idempotency enforced by a log table. Pattern to replace: nothing triggers them; Foundry needs a real scheduler.

## AI and LLM usage

No LLM SDK or API call exists anywhere in the repo. Every "AI" endpoint is a deterministic heuristic with a `setTimeout` fake latency:
- `backend/src/routes/ai.js`: `/scribe`, `/copilot`, `/document`, `/analyze-report` (filename-based canned output), `/cdss-check`, `/generic-optimize`, `/ambient-scribe`, `/translate-rx`, `/pre-intake`.
- `backend/src/routes/encounters.js`: `POST /scribe` (comment: "In production, this would call OpenAI/Anthropic").
- `backend/src/routes/public.js`: `/ai/translate` (dictionary), `/ai/symptom-triage` (keywords).
- `backend/src/routes/marketing.js`: `/content/generate` (templates).
The only real logic is the rule-based clinical safety engine (`/cdss-check`: allergy, drug-drug, drug-food rules with info/warning/critical severities, mirrored in `services/encounters.js savePrescription`) and a 12-entry `GENERIC_CATALOG` behind `/generic-optimize` (`llms.txt` overstates this as "500+" molecules). What is reusable here is the JSON contracts: the SOAP scribe output schema is documented in `gemini.md` and the frontend hook `frontend/src/hooks/useAI.js` consumes them. A real LLM layer (provider adapter, prompts, caching, cost caps, PHI redaction) must be built fresh.

## Deploy and operations

- `railway.toml`: builder NIXPACKS; `buildCommand` deletes lockfiles and `frontend/node_modules` contents, then runs `npm install` and `npm run build` in `frontend` and `npm install` in `backend`; `startCommand` is `cd backend && npm start`; `healthcheckPath` `/api/health` with `healthcheckTimeout` 100; `restartPolicy` ON_FAILURE, 10 retries.
- `npm start` in `backend` is `node scripts/migrate.js && node src/app.js`, so migrations run at every boot, in one transaction, with no advisory lock (unsafe with more than one instance).
- `/api/health` (`backend/src/routes/health.js`) pings Postgres and Redis and returns 503 "degraded" if Redis is down, even though Redis is optional. This can fail Railway's deploy healthcheck. Verified by reading.
- Logging: winston JSON in production, morgan through winston. No error tracker: `ErrorBoundary.jsx` says "team has been notified" but nothing reports. No Docker, no CI, no `.github`.
- Process hygiene: `pool.on('error')` calls `process.exit(-1)`; slow query warning at over 1000 ms in `query()`.
- Seed and ops scripts: `backend/scripts/seed.js`, `seed_drugs.js`, `seed-all-modules.js`, `list-tables.js`, `check-constraint.js`, `migrate_direct.js`.

## Testing

- No test framework (no jest, vitest, playwright). About 46 standalone Node scripts in `scratch/` use `assert` against a live PostgreSQL database; they mutate data and clean FK children first.
- `scratch/run-all-tests.js` lists 46 suites and runs them sequentially with up to 3 retries on connection errors, `DB_POOL_MAX=2`, and a 7.5 s cooldown between suites. `progress.md` claims "47/47 passed" at 2026-09-09 (documented, not re-run by me). `test-medical-safeguards.js` is not in the runner list; `test-claiming.js` and `test-sharing.js` are referenced in `progress.md` but missing from the repo.
- 46 of the 52 scratch `.js` files hardcode the Windows path `d:\\Dev\\AG\\MediOS\\backend`, so they do not run elsewhere.
- Tests hit services and SQL directly, never the HTTP routes. That explains why route-level bugs shipped (see lessons). `scratch/test-offline.js` tests a copy of the offline logic with mocked localStorage, not the real `frontend/src/lib/api.js`.
- Static audits worth reusing: `scratch/audit-api-routes.js` (regex-matches frontend `api.*()` calls against backend route mounts; `progress.md` reports 201 calls and 0 unmatched on 2026-09-09; output is `scratch/api-audit-report.json`) and `scratch/audit-jsx-icons.js` (finds JSX tags that have no import, born from lucide icon import crashes).
- Other: `backend/scratch/test-billion-dollar-upgrade.js`, `backend/scripts/test-directory-filters.js`, `scratch/test-forecasting.js`.

## Conventions and rules

- Documentation protocol ("Project Constitution"): `gemini.md` holds Build Rules ("Law"), a tech stack table with [TO CONFIRM] markers, behavioural rules and targets, JSON data schemas, and a dated Maintenance Log (the 2026-09-11 entry documents God Mode 2.0). `task_plan.md` uses phases Blueprint, Link, Architect and Build, Stylize (plus phases 6 to 8). `findings.md` records numbered discoveries (items 1 to 30, then 53 to 65; numbering skips 31 to 52). `progress.md` is a dated milestone log. `architecture/verification_sop.md` plus `tools/verify_installations.py` is an SOP-to-tool pairing.
- Product rules from PRD and `gemini.md`: "measured, not assumed" for metrics (violated by hardcoded benchmarks), keep PHI inside tenant scope, finalized encounters are immutable.
- Backend: `asyncHandler` on every route; throw errors, let `errorHandler` map Postgres codes (23505 and 23503 to 409, 23514 to 400) and mask 500s in production; services own SQL and take an optional transaction client; `WHERE tenant_id = $1` on every query.
- Hook-per-resource frontend: each backend resource has `frontend/src/hooks/use<Resource>.js` exporting TanStack Query `useQuery`/`useMutation` wrappers that call `lib/api.js` and invalidate keys.
- Response envelope: list and detail endpoints return `{ data: ... }`.
- Soft delete and finalized-document locks for clinical records.
- CommonJS on the backend, ESM/JSX on the frontend; no TypeScript.

## Hard-won lessons

Documented lessons (from `findings.md`, `gemini.md`, `progress.md`):
1. Windows `localhost` resolves to IPv6 `::1` and dropped connections to the Prisma dev Postgres; fix is `127.0.0.1` (now baked into `config/database.js`) or a Docker Postgres on 5432.
2. `TRUNCATE ... CASCADE` in seed scripts wiped `specialty_templates` and `vaccine_catalog`; seed scripts must re-seed reference tables from their SQL files.
3. Triggers need `DROP TRIGGER IF EXISTS` for idempotent migrations.
4. A nested `generateUHID` call deadlocked unless the outer transaction client was passed down.
5. WebRTC signaling races: the caller joining before the callee, emitting `join-room` before handlers are registered; fix by registering handlers first and re-emitting `join-room`.
6. Lucide icon imports that were missing crashed whole pages, which produced `scratch/audit-jsx-icons.js`.
7. Frontend/backend route drift was frequent enough to justify `scratch/audit-api-routes.js`.
8. Tests that bypass HTTP miss route-level bugs; the mismatches below all slipped through service-level tests.
9. Migration CHECK constraints drift from application enums (status lists for appointments and communication logs needed repair migrations 017 and 025).

Defects found by reading (verified by reading, not executed), each a lesson for Foundry:
1. Impersonation token uses different claim names than `authenticate` expects, so impersonation cannot work; the test only checks a jwt sign/verify round trip.
2. Plan enum mismatch: `PATCH /clinics/:id/plan` accepts Title-case names, the DB CHECK (migration 002) allows lowercase `starter|clinic|chain|enterprise`; MRR maths are keyed on the wrong names and would compute 0.
3. Quotas (`tenants.quotas`) and `global_settings.maintenance_mode` are stored but enforced nowhere.
4. Public booking passes the string `'public_online'` to `appointments.booked_by`, a UUID FK; the test passes `null` so it passed.
5. Route order bug: `GET /encounters/shortcuts` is declared after `GET /:id`, so "shortcuts" is captured as an id and a UUID cast error follows.
6. Razorpay webhook accepts unsigned calls and has no idempotency.
7. `referrals.js POST /patient-invites/:id/reward` uses pooled `query('BEGIN')`/`query('COMMIT')`, which land on different connections, so there is no real transaction and no double-reward guard.
8. Self-improvement auto-fix writes a non-existent column (`invoice_items.total_price`, schema has `total_amount`) and an invalid queue status (`cancelled`), and fabricates campaign counts.
9. Invoice, Rx and IPD numbers use `Date.now().toString().slice(-6)` against `UNIQUE(tenant_id, invoice_number)`; the unused per-tenant sequence columns were the right design.
10. Slot booking race: `SELECT ... FOR UPDATE` locks nothing when no rows match, and there is no unique index on `(doctor_id, scheduled_date, scheduled_time)`; slot availability ignores `doctor_leaves` and `max_patients`.
11. Queue token is `MAX+1` under a UNIQUE constraint with no retry; an ORDER BY uses `in_progress`, which is not a valid status (`in_consultation`).
12. Global limiter default (100 per 15 min per IP) conflicts with 10 s queue polling (about 90 requests per 15 min per open tab) and shared clinic NAT IPs (inferred; check `RATE_LIMIT_MAX` in Railway).
13. `/api/health` fails on Redis outage though Redis is optional.
14. `migrate.js` runs all pending migrations in one transaction at every boot with no lock or checksum; `migrate:rollback` is a no-op alias.
15. Offline layer: PATCH is not queued, PHI GET caches (`api_cache_*`) and the write queue persist in localStorage after logout, replayed 4xx/5xx items are silently discarded, temp ids are never remapped, the 401 interceptor hard-redirects even on failed login.
16. `FeatureFlagProvider` fetches flags once on mount with `[]` deps, so flags stay empty after an SPA login until reload; `useFeature` defaults to true (fail-open); only the `telemedicine` flag is consumed.
17. CSV importer: per-row errors share one transaction without SAVEPOINTs (one SQL error aborts the rest); CLI parser uses naive `split(',')`; duplicate detection matches exact phone only; the superadmin CSV export escapes quotes naively (CSV/formula injection).
18. `normalizePhone` strips `^91` from any string, so a valid 10-digit mobile starting with 91 is mangled to 8 digits and then fails validation.
19. Docs claim "PHI encrypted at rest AES-256" and "S3 ap-south-1" but there is no app-level encryption and no S3 code; `index.html` JSON-LD carries a fabricated `aggregateRating`; seed migrations insert fake reviews and campaigns into production tenants.
20. `settings.js POST /staff` catches constraint name `users_email_key`, which does not exist (actual `uq_user_tenant_email`), so duplicate staff emails fall through to a generic 500.

## Module inventory

Scores: reuse = usefulness in a different future app (5 = nearly every app); maturity = battle-testedness (5 = tests, production use, documented lessons); coupling = entanglement with ClinicOS domain; effort = S (hours), M (a day), L (several days) to extract into Foundry.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| jwt-local-auth-backend | auth-identity | backend/src/routes/auth.js, backend/src/middleware/auth.js | 5 | 3 | low | M |
| react-auth-context-protected-routes | auth-identity | frontend/src/contexts/AuthContext.jsx, frontend/src/components/ProtectedRoute.jsx | 5 | 3 | low | S |
| superadmin-impersonation | auth-identity | backend/src/routes/superadmin.js (L822), frontend/src/hooks/useSuperAdmin.js | 3 | 2 | medium | S |
| rbac-role-guards | rbac-tenancy | backend/src/middleware/rbac.js | 5 | 3 | low | S |
| tenant-schema-kit | rbac-tenancy | backend/migrations/001_extensions.sql, 002_tenants_users.sql, 003_patients_scheduling.sql | 5 | 3 | medium | M |
| plans-quotas-subscription-model | rbac-tenancy | backend/migrations/002_tenants_users.sql, 042_superadmin_quotas_and_broadcast.sql, backend/src/routes/superadmin.js (L376, L982) | 4 | 2 | medium | M |
| pg-pool-database-layer | database-data | backend/src/config/database.js | 4 | 3 | low | S |
| sql-migration-runner | database-data | backend/scripts/migrate.js | 5 | 3 | low | S |
| tenant-sequence-numbering | database-data | backend/src/services/patients.js (generateUHID), backend/migrations/002_tenants_users.sql | 4 | 3 | low | S |
| redis-cache-helper | database-data | backend/src/config/redis.js | 3 | 2 | low | S |
| csv-import-wizard | database-data | frontend/src/components/CSVImportWizard.jsx, backend/src/services/migration.js, backend/src/routes/migration.js, backend/src/scripts/migrateCsv.js, backend/migrations/007_migration_tool.sql, frontend/src/hooks/useMigration.js | 5 | 3 | medium | M |
| db-seed-and-reset-scripts | database-data | backend/scripts/seed.js, backend/scripts/seed_drugs.js, backend/scripts/seed-all-modules.js | 3 | 2 | medium | S |
| superadmin-god-mode-console | admin-console | backend/src/routes/superadmin.js, frontend/src/pages/superadmin/, frontend/src/hooks/useSuperAdmin.js, backend/migrations/012_superadmin_schema.sql | 5 | 3 | medium | L |
| feature-flags-two-layer | admin-console | frontend/src/contexts/FeatureFlagContext.jsx, backend/migrations/013_feature_flags.sql, backend/src/routes/superadmin.js (L400-L450) | 5 | 3 | low | S |
| system-broadcast-and-maintenance | admin-console | backend/src/routes/superadmin.js (L886-L945), backend/migrations/042_superadmin_quotas_and_broadcast.sql, frontend/src/pages/superadmin/SuperAdminSettings.jsx | 4 | 2 | low | S |
| claim-request-approval-flow | admin-console | backend/migrations/031_claim_requests.sql, backend/src/routes/superadmin.js (L539-L645), backend/src/routes/public.js | 3 | 2 | high | M |
| express-api-bootstrap | observability-security | backend/src/app.js, backend/src/routes/index.js | 5 | 3 | low | S |
| error-handling-and-logging | observability-security | backend/src/middleware/errorHandler.js, backend/src/config/logger.js | 5 | 3 | low | S |
| request-audit-log | observability-security | backend/src/middleware/audit.js, backend/migrations/006_communication_audit.sql | 5 | 3 | low | S |
| superadmin-audit-log | observability-security | backend/migrations/028_superadmin_audit_logs.sql, backend/src/routes/superadmin.js (L455), frontend/src/pages/superadmin/SuperAdminAuditLogs.jsx | 4 | 3 | low | S |
| health-check-endpoint | devops-deploy | backend/src/routes/health.js, backend/src/routes/superadmin.js (L488) | 4 | 3 | low | S |
| railway-monorepo-deploy | devops-deploy | railway.toml, package.json, backend/package.json | 4 | 3 | low | S |
| smart-entity-search | search-filtering | backend/src/services/patients.js, backend/migrations/003_patients_scheduling.sql, frontend/src/hooks/usePatients.js | 4 | 3 | medium | S |
| global-spotlight-search | search-filtering | backend/src/routes/superadmin.js (L772), frontend/src/pages/superadmin/SuperAdminLayout.jsx | 3 | 2 | medium | S |
| public-directory-search | search-filtering | backend/src/routes/public.js (/directory), backend/migrations/032_doctor_directory_enhancements.sql, 033_doctor_directory_more_filters.sql, backend/scripts/test-directory-filters.js | 3 | 2 | high | M |
| invoicing-engine | payments-billing | backend/src/services/billing.js, backend/src/routes/billing.js, backend/migrations/005_billing.sql, backend/migrations/021_inventory.sql, frontend/src/hooks/useBilling.js, frontend/src/pages/Billing.jsx, NewInvoice.jsx, InvoiceDetail.jsx | 5 | 3 | medium | M |
| razorpay-webhook-and-payment-links | payments-billing | backend/src/services/billing.js (createPaymentLink), backend/src/routes/public.js (webhook), backend/migrations/020_invoice_razorpay_links.sql | 5 | 1 | low | M |
| billing-rules-presets | payments-billing | backend/migrations/037_billing_rules.sql, backend/src/routes/settings.js (L242-L300), frontend/src/pages/NewInvoice.jsx | 3 | 2 | medium | S |
| tenant-integration-credentials | third-party-integrations | backend/src/routes/settings.js | 4 | 3 | low | S |
| messaging-dispatcher-comm-logs | messaging-notifications | backend/src/services/communication.js, backend/migrations/006_communication_audit.sql, backend/migrations/025_expand_communication_logs.sql, frontend/src/hooks/useComms.js | 5 | 2 | medium | M |
| scan-and-dispatch-recall-jobs | jobs-queues-cron | backend/src/services/vaccinations.js, backend/src/routes/vaccinations.js, backend/src/routes/followUps.js, backend/src/routes/marketing.js, backend/migrations/026_vaccination_scheduler.sql, 034_follow_up_reminders.sql | 5 | 2 | medium | M |
| webrtc-signaling-socketio | realtime-sync | backend/src/services/signaling.js, frontend/src/pages/TeleConsult.jsx, frontend/src/pages/Telemedicine.jsx, frontend/src/pages/patient/PatientTelemedicine.jsx, frontend/src/pages/patient/PatientWaitingRoom.jsx | 3 | 3 | medium | M |
| live-queue-token-board | realtime-sync | backend/src/services/queue.js, backend/src/routes/queue.js, frontend/src/hooks/useQueue.js, frontend/src/pages/Queue.jsx, frontend/src/pages/QueueBoard.jsx | 4 | 3 | medium | M |
| offline-first-pwa-sync | app-shell-desktop-mobile | frontend/src/lib/api.js, frontend/src/contexts/OfflineContext.jsx, frontend/src/components/OfflineBanner.jsx, frontend/public/sw.js | 4 | 3 | low | M |
| react-query-hook-conventions | app-shell-desktop-mobile | frontend/src/hooks/ (25 use*.js files), frontend/src/lib/api.js | 5 | 4 | low | S |
| react-spa-shell | app-shell-desktop-mobile | frontend/src/main.jsx, frontend/src/App.jsx, frontend/src/components/ErrorBoundary.jsx, frontend/vite.config.js, frontend/eslint.config.js, frontend/postcss.config.js | 5 | 3 | low | S |
| linear-regression-forecasting | analytics-reporting | backend/src/services/analytics.js, backend/src/routes/superadmin.js (L107), scratch/test-forecasting.js | 4 | 3 | low | S |
| analytics-dashboard-queries | analytics-reporting | backend/src/services/analytics.js, backend/src/routes/analytics.js, backend/src/routes/superadmin.js (L646), frontend/src/hooks/useAnalytics.js | 4 | 3 | medium | M |
| practice-health-index-autofix | analytics-reporting | backend/src/services/analytics.js (executeSelfImprovementAutoFix) | 2 | 1 | high | M |
| ai-endpoint-contracts-soap-scribe | ai-llm | backend/src/routes/ai.js, backend/src/routes/encounters.js (POST /scribe), backend/src/routes/public.js (/ai/*), frontend/src/hooks/useAI.js, gemini.md | 3 | 1 | medium | M |
| consent-signature-capture | forms-validation | backend/migrations/036_digital_consent.sql, frontend/src/pages/Settings.jsx (signature canvas), frontend/src/pages/patient/PatientOnboarding.jsx | 4 | 3 | medium | S |
| phone-normalization-validators | forms-validation | backend/src/services/patients.js (normalizePhone, isValidIndianPhone) | 3 | 2 | low | S |
| print-templates-thermal-a4 | documents-pdf-export | frontend/src/pages/InvoiceDetail.jsx, frontend/src/pages/Encounter.jsx | 4 | 3 | medium | M |
| seo-geo-static-assets | content-seo-marketing | frontend/public/robots.txt, frontend/public/sitemap.xml, frontend/public/llms.txt, frontend/index.html | 5 | 3 | low | S |
| growth-referral-loops | other | backend/src/routes/referrals.js, backend/migrations/038_referrals.sql, 040_patient_referral_growth.sql, 041_doctor_colleague_growth_and_care_circles.sql | 4 | 2 | high | L |
| reviews-and-reputation | other | backend/migrations/016_marketing.sql, backend/src/routes/public.js, frontend/src/pages/patient/PublicReview.jsx | 4 | 2 | medium | M |
| staff-attendance-and-device-lending | other | backend/migrations/027_attendance_lending.sql, backend/src/services/attendance.js, backend/src/services/lending.js, frontend/src/hooks/useAttendance.js, frontend/src/hooks/useLending.js | 3 | 2 | low | M |
| appointment-slot-scheduler | domain-vertical | backend/src/services/appointments.js, backend/src/routes/appointments.js, backend/migrations/003_patients_scheduling.sql, 017_fix_appointment_status_constraint.sql | 4 | 2 | medium | M |
| inventory-stock-ledger | domain-vertical | backend/src/services/inventory.js, backend/migrations/021_inventory.sql, backend/src/routes/inventory.js, frontend/src/pages/Inventory.jsx | 4 | 3 | medium | M |
| rule-based-clinical-safety-engine | domain-vertical | backend/src/routes/ai.js (/cdss-check), backend/src/services/encounters.js (savePrescription) | 2 | 3 | high | M |
| immutable-document-finalization | domain-vertical | backend/src/services/encounters.js, backend/src/routes/encounters.js, backend/migrations/004_clinical.sql | 4 | 3 | medium | S |
| project-memory-protocol | dev-process-agents | gemini.md, task_plan.md, findings.md, progress.md | 5 | 4 | low | S |
| verification-sop-installer-check | dev-process-agents | architecture/verification_sop.md, tools/verify_installations.py | 2 | 2 | low | S |
| integration-test-runner | testing-qa | scratch/run-all-tests.js | 4 | 3 | low | S |
| frontend-backend-contract-audit | testing-qa | scratch/audit-api-routes.js, scratch/api-audit-report.json | 5 | 3 | low | S |
| jsx-missing-import-audit | testing-qa | scratch/audit-jsx-icons.js | 3 | 3 | low | S |

## Module notes

### jwt-local-auth-backend
- Interface: `POST /api/auth/login` (with `authLimiter`), `POST /api/auth/register-tenant` (open), `POST /api/auth/register-user` (authenticated), `GET /api/auth/me`, `GET /api/auth/users` in `routes/auth.js`; `authenticate` middleware exports `req.user`, `req.tenant`. Token `{userId}` HS256 7 days; superadmin token adds `role:'superadmin'`.
- External: `bcryptjs`, `jsonwebtoken`, `express-rate-limit` (login limiter); env `JWT_SECRET`.
- Parameterise: token TTL, claims, role list, tenant lookup (make tenancy optional), password policy. Add refresh tokens, reset flow, MFA, per-tenant email uniqueness handling (login must disambiguate).
- Gotchas: the per-request user and tenant re-query is a deliberate feature (instant deactivation) but costs two queries per request; JWT secret guard exits only in production; tokens in localStorage.
- Tests: indirect only (`scratch/test-e2e.js` and others hit services); none for middleware.

### react-auth-context-protected-routes
- Interface: `AuthContext` (user, tenant, login, logout, token handling), `ProtectedRoute` role-gating wrapper.
- External: react-router-dom, `lib/api.js`.
- Parameterise: storage (cookie versus localStorage), role names, redirect targets, avoid the hard redirect in the 401 interceptor.
- Gotchas: 401 interceptor hard-redirects to `/login`, including on failed login attempts; demo routes `/patient/app/:patientId` marked "Mock Public for demo" must not be copied.
- Tests: none.

### superadmin-impersonation
- Interface: `POST /api/superadmin/impersonate/:tenantId` (2 h token), client helper in `useSuperAdmin.js` that swaps localStorage tokens.
- External: `jsonwebtoken`.
- Parameterise: claims must match `authenticate`; keep `impersonated_by` in the audit log; keep the original token so the operator can return.
- Gotchas: current claim names (`id`, `tenant_id`) do not match the `userId` that `authenticate` requires, so it fails (verified by reading); client overwrites the superadmin token with no restore path.
- Tests: `scratch/test-superadmin-upgrades.js` only checks sign/verify, which is why the defect survived.

### rbac-role-guards
- Interface: `requireRole(...roles)`, `authorize`, `ownerOnly`, `doctorAccess`, `receptionistAccess`, `anyRole`, `ownTenantOnly` in `middleware/rbac.js`.
- External: none.
- Parameterise: role vocabulary (owner, doctor, receptionist) and permission matrix; consider permissions instead of roles.
- Gotchas: roles are a DB CHECK, so adding a role needs a migration.
- Tests: none dedicated.

### tenant-schema-kit
- Interface: SQL: `tenants` (plan, plan_expires_at, per-tenant JSONB configs, counters, `is_active`, `area`/`city`), `users` (role CHECK, `UNIQUE(tenant_id,email)` as `uq_user_tenant_email`), `update_updated_at_column()` trigger, composite `(tenant_id, ...)` indexes, UUID PKs.
- External: Postgres with `uuid-ossp`, `pg_trgm`.
- Parameterise: strip clinic-specific tenant columns (`area`, `abha`, `greetings_config`), plan names, decide on RLS (recommended: add `SET app.tenant_id` plus RLS policies because app-only filtering is the single line of defence).
- Gotchas: no RLS despite the docstring claim; CHECK enums drifted from code; do not seed demo data in migrations.
- Tests: `backend/scripts/list-tables.js` and `check-constraint.js` are inspection helpers only.

### plans-quotas-subscription-model
- Interface: `tenants.plan`, `plan_expires_at`, `quotas` JSONB (`max_doctors`, `max_storage_mb`, `monthly_whatsapp_limit`, `monthly_sms_limit`), `PATCH /clinics/:id/plan`, `PATCH /clinics/:id/quotas`, `GET /subscriptions`.
- External: none.
- Parameterise: plan catalogue should live in one table or constant used by DB CHECK, API validation and MRR maths.
- Gotchas: plan names disagree across DB (lowercase) and API/MRR (Title-case); quotas never enforced; no metering counters exist.
- Tests: none.

### pg-pool-database-layer
- Interface: `query(text, params)`, `getClient()` (double-release guard), `pool`; slow-query warning over 1000 ms.
- External: `pg`; env `DATABASE_URL`, `DB_POOL_MAX` (default 20), `NODE_ENV`; SSL `{rejectUnauthorized:false}` in production; connect timeout 5 s, idle 30 s.
- Parameterise: drop the `prisma+postgres://` URL decoding and the `localhost` to `127.0.0.1` rewrite unless needed; make SSL verification configurable.
- Gotchas: `pool.on('error')` kills the process; docstring claims RLS that does not exist; `connection_limit=10` rewritten to 100.
- Tests: every scratch test uses it; no unit test.

### sql-migration-runner
- Interface: `node scripts/migrate.js`; `_migrations` table; lexical file order; skips applied files.
- External: `pg`; env `DATABASE_URL`.
- Parameterise: add per-migration transactions, `pg_advisory_lock`, checksums, down migrations, a dry-run flag, and a real `migrate:rollback`.
- Gotchas: all pending migrations share one transaction; runs at every boot via `npm start`; `migrate.js` ignores argv so `migrate:rollback` is a no-op; `migrate_direct.js` hardcodes a local connection string (secret path recorded below).
- Tests: none; used in production on every deploy.

### tenant-sequence-numbering
- Interface: `generateUHID(tenantId, client)` using `UPDATE tenants SET uhid_sequence = uhid_sequence + 1 ... RETURNING`.
- External: none.
- Parameterise: generalise to a `tenant_counters(tenant_id, name, value)` table and a prefix/format function; use it for invoices and Rx instead of the `Date.now()` slice.
- Gotchas: must pass the transaction client or it deadlocks (documented lesson 4).
- Tests: patient tests under `scratch/` exercise it.

### redis-cache-helper
- Interface: `cacheGet`, `cacheSet`, `cacheDel`, `publish` in `config/redis.js`, all fail-open.
- External: `ioredis`; env `REDIS_URL`.
- Parameterise: key namespace per tenant, TTL defaults; remove the subscriber-less `publish`.
- Gotchas: used only for drug search cache; health check wrongly treats it as required.
- Tests: none.

### csv-import-wizard
- Interface: React `CSVImportWizard` (upload, column mapping, preview, import, progress), backend `routes/migration.js` (multer upload, job create, run, status), `services/migration.js` (field mapping, normalisation, duplicate detection, per-row result), tables `migration_jobs`, `migration_records`, CLI `src/scripts/migrateCsv.js`.
- External: `multer`, `uuid`; no CSV library (hand parsing).
- Parameterise: entity schema (currently patients: name, phone, dob, gender), mapping presets for competitor exports, row validators, duplicate key.
- Gotchas: one transaction for all rows without SAVEPOINTs; naive CSV split in CLI; duplicates by exact phone only; the phone normaliser bug (lesson 18).
- Tests: `scratch/test-import.js` (reads a copy; not portable path-wise per progress notes).

### db-seed-and-reset-scripts
- Interface: `seed.js` (reference data and demo tenants), `seed_drugs.js`, `seed-all-modules.js` (demo data for every module).
- External: `pg`, `bcryptjs`.
- Parameterise: environment guard (refuse to run against production), no embedded connection strings.
- Gotchas: `seed-all-modules.js` contains a hardcoded fallback production-proxy connection string (secret path in section 16); TRUNCATE CASCADE wipes reference tables.
- Tests: none.

### superadmin-god-mode-console
- Interface: `/api/superadmin/*` (dashboard, subscriptions, forecasting, analytics export and platform-deep, users and invite-admin, clinics status/plan/features/quotas, settings/features, audit-logs, system health/db-stats/broadcast, claims, global search, impersonate) and 7 pages under `frontend/src/pages/superadmin/` (Layout with Cmd+K spotlight, Dashboard, Clinics, Users, Subscriptions, AuditLogs, Settings).
- External: recharts, TanStack Query, framer-motion; separate `superadmins` table.
- Parameterise: rename "clinic" to "tenant"; move inline SQL to services; wire real plan catalogue; add RBAC levels for operators.
- Gotchas: 1010-line route file with inline SQL; CSV export escapes naively; plan enum mismatch; impersonation broken.
- Tests: `scratch/test-superadmin-upgrades.js` (partial).

### feature-flags-two-layer
- Interface: `global_settings` row for platform-wide defaults and `tenants.feature_flags` JSONB per tenant; merge rule: global false is a kill switch, tenant may disable; React `FeatureFlagProvider`, `useFeature(name)`; routes `GET/PUT /superadmin/settings/features`, `PUT /superadmin/clinics/:id/features`.
- External: none.
- Parameterise: flag registry, default-on versus default-off, server-side `requireFeature` middleware (currently flags are only enforced by 3 SQL spots and one frontend check).
- Gotchas: provider fetches once on mount (stale after SPA login); `useFeature` fails open.
- Tests: none.

### system-broadcast-and-maintenance
- Interface: `GET/POST /superadmin/system/broadcast` storing `{is_active, type, title, message}` in `global_settings.system_broadcast`; `maintenance_mode` row `{is_enabled, bypass_superadmin, message}`.
- External: none.
- Parameterise: add middleware that returns 503 when maintenance is on (currently nothing reads `maintenance_mode`), expose broadcast to the app shell.
- Gotchas: enforcement missing; seeded in migration 042.
- Tests: none.

### claim-request-approval-flow
- Interface: `clinic_claim_requests` table, `GET /superadmin/claims`, `POST /claims/:claimId/approve|reject`, public submit route.
- External: none.
- Parameterise: generic "claim a pre-seeded listing" workflow; remove clinic specifics.
- Gotchas: tied to the directory-listing business model.
- Tests: `test-claiming.js` is referenced in `progress.md` but missing from the repo.

### express-api-bootstrap
- Interface: `app.js` pipeline described in Architecture; `routes/index.js` mounting convention; SPA static fallback; Socket.IO attach.
- External: `helmet`, `cors`, `compression`, `morgan`, `express-rate-limit`; env `PORT`, `FRONTEND_URL`, `NODE_ENV`, `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX`.
- Parameterise: CORS allowlist from env (remove hardcoded production domain and unused `X-Tenant-ID` header), per-route limiters, body-size limit.
- Gotchas: global limiter default versus polling; `trust proxy` must match the platform; SPA static plus API in one process couples deploys.
- Tests: none.

### error-handling-and-logging
- Interface: `asyncHandler(fn)`, `errorHandler` (maps PG 23505 and 23503 to 409, 23514 to 400, masks 500 messages in production), winston logger with JSON in production.
- External: `winston`; env `LOG_LEVEL`.
- Parameterise: error class with codes, request-id correlation, Sentry hook (ErrorBoundary and API both lack reporting).
- Gotchas: constraint-name based handling in routes drifts (lesson 20).
- Tests: none.

### request-audit-log
- Interface: `audit` middleware overrides `res.json` and writes an `audit_logs` row (user, tenant, action, resource_type, resource_id from `req.params.id|patientId|encounterId|prescriptionId`, ip, user agent) for 2xx responses only; table made append-only by PG RULEs.
- External: none.
- Parameterise: action naming, redact request bodies, async write via queue, resource-id extractor, retention policy.
- Gotchas: awaits the INSERT before responding (adds latency); failures swallowed; does not log failed attempts or reads unless mounted.
- Tests: none dedicated.

### superadmin-audit-log
- Interface: `superadmin_audit_logs` (migration 028), `GET /superadmin/audit-logs` with filters, page `SuperAdminAuditLogs.jsx`.
- External: none.
- Parameterise: standard action vocabulary; link to impersonation.
- Gotchas: coverage depends on each handler remembering to write a row.
- Tests: none.

### health-check-endpoint
- Interface: `GET /api/health` (Postgres plus Redis), `GET /api/superadmin/system/health`, `/system/db-stats`.
- External: `pg`, `ioredis`.
- Parameterise: split liveness from readiness; make Redis optional (return 200 with a degraded flag).
- Gotchas: 503 on Redis down can fail deploy healthchecks.
- Tests: none.

### railway-monorepo-deploy
- Interface: `railway.toml` as summarised in Deploy and operations; root `package.json` workspaces; backend `start` runs migrations then the app.
- External: Railway, NIXPACKS; env as listed.
- Parameterise: replace the lockfile-deleting build command (non-reproducible) with `npm ci`; add a pre-deploy migration step rather than boot-time; pin Node via `engines`.
- Gotchas: build deletes lockfiles; migrations at boot with no lock; `/api/health` coupling.
- Tests: none; this is the live production path.

### smart-entity-search
- Interface: `searchPatients(tenantId, q, limit, offset)` and `searchByPhone(tenantId, rawPhone)` in `services/patients.js`; the former auto-detects UHID pattern, phone digits or fuzzy name (`similarity()` over a GIN trigram index) with ranked results; frontend `usePatients` search hook.
- External: Postgres `pg_trgm`.
- Parameterise: entity (patients) and identifier formats; similarity threshold.
- Gotchas: `normalizePhone` bug affects phone detection.
- Tests: patient service tests in `scratch/`.

### global-spotlight-search
- Interface: `GET /api/superadmin/search/global?q=` across tenants, users and patients; Cmd+K dialog in `SuperAdminLayout.jsx` (around L185 and L230).
- External: none.
- Parameterise: result type registry; keep cross-tenant search superadmin only.
- Gotchas: cross-tenant PHI search; ensure audit log entry.
- Tests: none. I read this only by grep and header lines.

### public-directory-search
- Interface: `GET /api/public/directory` with filters (q, specialty, city, area, minRating, telemedicine, gender, language, experience, minFee, maxFee, queueStatus, sortBy, page, limit) over doctors joined to tenants, with live queue status.
- External: none.
- Parameterise: marketplace entity and facets; replace ILIKE with trigram or full text.
- Gotchas: numeric filters are interpolated into SQL after `parseInt`/`parseFloat` (safe only because they are parsed, but fragile); correlated subqueries per row; unauthenticated.
- Tests: `backend/scripts/test-directory-filters.js`.

### invoicing-engine
- Interface: `services/billing.js` (create, add items, discounts and tax, record payments, status machine draft/sent/partial/paid/cancelled, payment link), `routes/billing.js`, `invoices.balance_amount` generated column, stock-deduction trigger, hooks `useBilling.js`, pages Billing/NewInvoice/InvoiceDetail.
- External: none required (Razorpay optional).
- Parameterise: service catalogue, tax model (GST here), number format via the sequence module, currency.
- Gotchas: invoice number collision risk; `billing_rules` presets mix tax and discount policy; thermal printing in `InvoiceDetail.jsx`.
- Tests: billing sections in `scratch/` suites (service-level).

### razorpay-webhook-and-payment-links
- Interface: `createPaymentLink(invoice)` (stub), `POST /api/public/webhooks/razorpay`, `tenants.razorpay_config`, migration 020 link columns.
- External: Razorpay SDK or REST (not installed); env would be per-tenant keys.
- Parameterise: build fresh: HMAC signature verification of the raw body, event-id idempotency table, amount reconciliation against the invoice, provider adapter interface.
- Gotchas: current webhook is exploitable; do not copy.
- Tests: none.

### billing-rules-presets
- Interface: `tenants.billing_rules` JSONB, read and written via `GET /api/settings/billing` and `PUT /api/settings/billing` (owner only) in `settings.js` (L240 to L325), consumed by `NewInvoice.jsx`.
- External: none.
- Parameterise: rule schema (default discount, tax, rounding, payment terms).
- Gotchas: shares an endpoint with Razorpay secrets.
- Tests: none.

### tenant-integration-credentials
- Interface: `GET/PUT /api/settings/whatsapp` and `GET/PUT /api/settings/billing` (razorpay keys) in `routes/settings.js` that store provider config JSONB, mask secrets on read (first 4 and last 4), and keep the stored value when the client resubmits the masked placeholder.
- External: none.
- Parameterise: encrypt at rest (not done here), per-provider schema, rotation.
- Gotchas: plaintext at rest; masked placeholder detection is string based.
- Tests: none.

### messaging-dispatcher-comm-logs
- Interface: `services/communication.js` (`sendMessage({tenantId, patientId, appointmentId, channel, messageType, templateName, variables, phone})` dispatching to `sendAiSensyWhatsApp` or `sendMSG91SMS`, then inserting a `communication_logs` row with status pending/sent/failed; the CHECK also allows delivered and read, which nothing ever sets; `getPatientCommsHistory`), `communication_logs` table, `useComms.js`.
- External: AiSensy and MSG91 (not called); env keys in tenant JSONB.
- Parameterise: provider adapters, templates, retries, webhooks for delivery status, per-tenant quotas.
- Gotchas: console.log stub; CHECK constraint on type and status drifted (migration 025); `rx_link` hardcoded to a demo domain.
- Tests: indirect.

### scan-and-dispatch-recall-jobs
- Interface: `processPendingAlerts` (vaccinations), follow-up `dispatch-due`, health-recall `scan-due` plus `dispatch`; idempotency through log or alert tables.
- External: none; needs an external trigger (cron or Railway cron).
- Parameterise: generic "due item" scanner with window, channel and template; secure the endpoints with a shared secret (they are authenticated user routes today).
- Gotchas: nothing schedules them; fabricated metrics in campaign creation.
- Tests: vaccination service tests in `scratch/`.

### webrtc-signaling-socketio
- Interface: socket events `join-room`, offer, answer, ice-candidate, `user-left`; client pages create the RTCPeerConnection.
- External: `socket.io`, `socket.io-client`; STUN `stun.l.google.com:19302`.
- Parameterise: authenticate sockets with the JWT, authorise room membership, add TURN, scope `user-left` to the room.
- Gotchas: any client can join any room; disconnect broadcasts to everyone; join-ordering races (documented).
- Tests: none; checked by grep only on the client side.

### live-queue-token-board
- Interface: `services/queue.js` (token issue, status machine waiting/in_consultation/billing/done/skipped, reorder), routes, `useQueue.js` with 10 s polling, board display page.
- External: none.
- Parameterise: statuses, token numbering (use the counter module), upgrade polling to Socket.IO or SSE.
- Gotchas: `MAX+1` token under UNIQUE with no retry; ORDER BY uses invalid status `in_progress`; polling versus rate limiter.
- Tests: queue tests in `scratch/`.

### offline-first-pwa-sync
- Interface: axios adapter in `lib/api.js`: caches GET responses to `api_cache_*`, queues POST/PUT/DELETE when offline, optimistic cache updates, replay on reconnect; `OfflineContext`, `OfflineBanner`, `sw.js` precache.
- External: browser localStorage and service worker.
- Parameterise: queue PATCH, id remapping, per-user storage keys cleared on logout, IndexedDB instead of localStorage, conflict policy, encryption for PHI.
- Gotchas: listed in lesson 15.
- Tests: `scratch/test-offline.js` (tests a copy, not the real code).

### react-query-hook-conventions
- Interface: one hook file per resource exporting `useX`, `useCreateX`, `useUpdateX`, with query-key arrays and invalidation; `lib/api.js` base client.
- External: `@tanstack/react-query`, axios.
- Parameterise: generate hooks from an OpenAPI or route manifest; typed keys.
- Gotchas: 25 files, inconsistent key shapes; see contract audit.
- Tests: validated statically by `scratch/audit-api-routes.js`.

### react-spa-shell
- Interface: `main.jsx` and `App.jsx` provider stack, lazy routes with Suspense, `ErrorBoundary`, Vite manualChunks, Tailwind/PostCSS config, relaxed ESLint.
- External: React 19, Vite 8, react-router 7.
- Parameterise: route table, provider list, remove the "team has been notified" copy until reporting exists, re-enable `exhaustive-deps`.
- Gotchas: single-file pages of 3k to 4.7k lines.
- Tests: none.

### linear-regression-forecasting
- Interface: pure functions in `services/analytics.js` (least squares over a daily or monthly series, projection with a confidence band), used by `GET /superadmin/forecasting`.
- External: none.
- Parameterise: series source and horizon.
- Gotchas: MRR input is wrong when plan names mismatch.
- Tests: `scratch/test-forecasting.js`.

### analytics-dashboard-queries
- Interface: SQL aggregations with `generate_series` zero-filling and whitelisted day ranges (7, 30, 90, 365), services plus `useAnalytics.js` and `Analytics.jsx`.
- External: `recharts` on the client.
- Parameterise: metric registry; cache with Redis helper.
- Gotchas: day range whitelist is the SQL injection guard; hardcoded benchmarks (avgCheckInSecs 48, avgConsultSecs 82) violate "measured, not assumed".
- Tests: analytics tests in `scratch/`.

### practice-health-index-autofix
- Interface: health score and `executeSelfImprovementAutoFix` actions (AUTO_GENERATE_INVOICES, PURGE_STALE_TOKENS, DISPATCH_CHRONIC_CAMPAIGN).
- External: none.
- Parameterise: not recommended; keep the idea of an owner scorecard only.
- Gotchas: writes non-existent column, invalid status, fabricated counts (lesson 8).
- Tests: none that catch it.

### ai-endpoint-contracts-soap-scribe
- Interface: request and response JSON shapes for scribe, copilot, document, report analysis, translate, pre-intake; SOAP schema in `gemini.md`.
- External: none today; future LLM provider.
- Parameterise: use as the contract spec for a real provider-backed service with schema validation, redaction and cost controls.
- Gotchas: setTimeout fake latency; filename-based report analysis; do not ship as AI.
- Tests: none.

### consent-signature-capture
- Interface: `patient_consents` (type, `signature_svg` base64, timestamp), canvas pointer-event signature pad in `Settings.jsx` (doctor signature stored as `signature_url`), consent step in patient onboarding.
- External: none.
- Parameterise: extract a `SignaturePad` component and a consent ledger table; add hash and IP evidence.
- Gotchas: embedded inside 2.6k-line page; no legal audit trail.
- Tests: none.

### phone-normalization-validators
- Interface: `normalizePhone`, `isValidIndianPhone` (`^[6-9]\d{9}$`).
- External: none.
- Parameterise: use libphonenumber with E.164 and per-tenant default region.
- Gotchas: the `^91` strip bug (lesson 18); validation is Indian only.
- Tests: indirect.

### print-templates-thermal-a4
- Interface: browser `window.print()` using injected `@page` CSS: A4 with configurable top margin in cm (letterhead mode) or 80mm thermal slip; paper size and margin state in `InvoiceDetail.jsx` and `Encounter.jsx`.
- External: none (no PDF library).
- Parameterise: shared `PrintFrame` component and template registry; add server-side PDF (Puppeteer or similar) for sharing links.
- Gotchas: no PDF anywhere; `prescriptions.pdf_url` unused; duplicated template code across two huge pages.
- Tests: none.

### seo-geo-static-assets
- Interface: `robots.txt` allowing AI crawlers (GPTBot, ChatGPT-User, ClaudeBot, PerplexityBot, Google-Extended, Applebot-Extended, CCBot), `sitemap.xml`, `llms.txt`, JSON-LD (SoftwareApplication, MedicalOrganization, WebSite, FAQPage), OpenGraph, Twitter, canonical tags in `frontend/index.html`.
- External: none.
- Parameterise: brand, URLs, FAQ content; template generator.
- Gotchas: fabricated `aggregateRating` (4.9 over 540 reviews) must never be copied; `llms.txt` overstates catalogue size.
- Tests: none.

### growth-referral-loops
- Interface: referral codes, credit wallet, colleague free months, care circles; `routes/referrals.js`, migrations 038, 040, 041.
- External: none.
- Parameterise: reward rules, referral entities.
- Gotchas: non-atomic reward (no real transaction), no double-reward guard.
- Tests: referral tests in `scratch/` (service-level).

### reviews-and-reputation
- Interface: `clinic_reviews`, public review page, `tenants.reputation_config`, review-request dispatch.
- External: none.
- Parameterise: review target entity, moderation, rating aggregation.
- Gotchas: seed migrations insert fake reviews into production.
- Tests: indirect.

### staff-attendance-and-device-lending
- Interface: `staff_attendance` clock in/out, `device_lending` with on-the-fly overdue status (`syncOverdueStatuses`).
- External: none.
- Parameterise: generic "asset checkout" and "timesheet" modules.
- Gotchas: overdue status derived on read, not stored.
- Tests: attendance and lending tests in `scratch/`.

### appointment-slot-scheduler
- Interface: `getAvailableSlots`, `createAppointment`, doctor schedules and leaves, status lifecycle.
- External: `date-fns`.
- Parameterise: resource (doctor) and slot length; add unique index and real locking or advisory lock.
- Gotchas: race (lesson 10), inconsistent status vocabulary ('arrived', 'checked_in', 'billing'), `booked_by` UUID versus public string.
- Tests: `scratch/test-public-booking.js` and appointment tests, which miss the `booked_by` bug.

### inventory-stock-ledger
- Interface: `inventory_items`, `inventory_logs`, trigger `process_invoice_inventory_deduction`, service and `useInventory.js`, page `Inventory.jsx`.
- External: none.
- Parameterise: generic SKU model, batches and expiry, negative-stock policy (currently clamps at 0).
- Gotchas: trigger-based side effects hidden from the app; clamp hides oversell.
- Tests: inventory tests in `scratch/`.

### rule-based-clinical-safety-engine
- Interface: `/cdss-check` rules for allergy, drug-drug and drug-food interactions with severity levels; mirrored in `savePrescription`.
- External: none.
- Parameterise: as a pattern only: "rule table plus severity plus override reason" for any domain safety check.
- Gotchas: tiny rule set; clinical content is not reusable; liability.
- Tests: `scratch/test-medical-safeguards.js` (not in the runner).

### immutable-document-finalization
- Interface: encounter status draft to finalized, writes rejected once finalized, soft delete, snapshot of prescription items.
- External: none.
- Parameterise: generic `documents` lifecycle (draft, final, amended with versions).
- Gotchas: no amendment/versioning path.
- Tests: encounter tests in `scratch/`.

### project-memory-protocol
- Interface: four markdown files with fixed roles (constitution, plan, findings, progress), maintenance log, dated entries, discovery numbering.
- External: none.
- Parameterise: template set for new repos plus a CLAUDE.md pointer; fix the numbering gaps and [TO CONFIRM] hygiene.
- Gotchas: files grew to 32 KB and 54 KB and were partly stale versus code (docs claimed encryption and S3).
- Tests: not applicable.

### verification-sop-installer-check
- Interface: `architecture/verification_sop.md` plus `tools/verify_installations.py` (checks Antigravity skills at Windows paths).
- External: Python.
- Parameterise: general "SOP document plus checker script" pairing; drop Windows paths.
- Gotchas: environment-specific.
- Tests: not applicable.

### integration-test-runner
- Interface: `scratch/run-all-tests.js` runs listed suite files sequentially, retries up to 3 times on connection errors, sets `DB_POOL_MAX=2`, waits 7.5 s between suites.
- External: Node `child_process`, live Postgres.
- Parameterise: suite discovery by glob, test database per run, move to a standard runner (node:test or vitest), remove Windows paths.
- Gotchas: tests mutate the target DB; 46 files hardcode a Windows path.
- Tests: it is the harness.

### frontend-backend-contract-audit
- Interface: `scratch/audit-api-routes.js` parses backend route mounts and frontend `api.get/post/...` calls, reports unmatched calls to `api-audit-report.json`.
- External: Node fs only.
- Parameterise: path globs, method extraction, support for template-literal params; run in CI.
- Gotchas: regex based; misses dynamic URLs; does not check payload shape or route-order shadowing (lesson 5).
- Tests: `progress.md` reports 201 calls and 0 unmatched on 2026-09-09.

### jsx-missing-import-audit
- Interface: `scratch/audit-jsx-icons.js` finds JSX tags with no matching import.
- External: Node fs only.
- Parameterise: replace with ESLint `react/jsx-no-undef` plus `no-undef` (which this repo turned off).
- Gotchas: regex based.
- Tests: not applicable.

## Not reusable

- EMR, SOAP, prescription workflow, drug master, the 12-entry generic catalogue, Jan Aushadhi pricing: clinical content tied to Indian practice.
- Chronic care pathways, vaccination schedule (IAP offsets), IPD wards and beds, lab catalogue and reference ranges, treatment plans: vertical data models with domain rules.
- ABDM/ABHA specifics and the simulated OTP step, Indian-language Rx translation dictionaries, symptom triage keyword lists.
- Doctor directory and marketplace pages, clinical calculators (eGFR CKD-EPI 2021, CHA2DS2-VASc, ASCVD, paediatric dosing), competitor comparison and case-study pages (named third-party brands; unverifiable claims).
- The unauthenticated patient portal and public routes: security anti-pattern, not a module.
- `marketing/` pages, `LandingPage.jsx` and the patient app pages belong to the experience lens and are not platform modules.
- Stubs that look like features (AI endpoints, WhatsApp/SMS, campaign metrics): reuse only their contracts.

## Risks and secrets hygiene

Committed secrets (paths and kinds only; values deliberately not recorded):
- `backend/scripts/seed-all-modules.js` (around line 552): hardcoded fallback production-proxy Postgres connection string with embedded password.
- `backend/scripts/migrate_direct.js`: hardcoded local Postgres connection string with credentials.
- `backend/migrations/012_superadmin_schema.sql`: default superadmin account with a known bcrypt hash and the plaintext password documented in a SQL comment.
- `backend/scratch/test-billion-dollar-upgrade.js` and `scratch/test-tele-invites.js`: hardcoded seeded-user passwords.
- `backend/.env.example` and `frontend/.env.example` contain placeholders only. No `.env` files are committed; `.gitignore` covers `.env`, `node_modules`, `dist`, `.tmp`, `*.log`.

Risks to carry into Foundry decisions:
- Rotate the exposed database credential and the default superadmin password before any further use of this repo.
- No RLS and unauthenticated PHI routes; no encryption at rest despite claims; tokens in localStorage; plaintext provider secrets in JSONB.
- Unsigned payment webhook can mark any invoice paid.
- Unauthenticated WebRTC sockets.
- No scheduler, tests are not portable (Windows paths) and run against a live DB.
- Docs and marketing assets contain unverifiable or fabricated claims (aggregateRating, "PHI encrypted at rest", "500+ molecules", competitor comparisons); Foundry templates must not inherit them.
- Boot-time single-transaction migrations with no lock.

## Coverage

Read fully or substantially: `gemini.md`, `findings.md`, `task_plan.md`, `architecture/verification_sop.md`, `tools/verify_installations.py`, `extract_prd.js`, `frontend/README.md`, first 150 lines of `progress.md`, head and tail of `PRD.md` (the middle was truncated by the tool), heads of `robots.txt`, `llms.txt`, `sitemap.xml`; backend config (`app.js`, `config/*`), all four middleware files, `routes/index.js`, `auth.js`, `health.js`, `superadmin.js` (nearly all), `public.js` (large majority), `settings.js`, `migration.js`, `pathways.js`, and partial reads of `portal.js`, `billing.js`, `encounters.js`, `patients.js`, `appointments.js`, `queue.js`, `labs.js`, `marketing.js`, `referrals.js`, `followUps.js`, `vaccinations.js`, `ai.js` (lines 1-380 and 540-740); services `billing.js`, `communication.js`, `queue.js`, `signaling.js`, `appointments.js`, `migration.js`, `encounters.js` in full, plus partial `patients.js`, `analytics.js`, `ipd.js`, `treatmentPlans.js`, `vaccinations.js`, `lending.js`, `pathways.js`; migrations 001-007, 010-017, 021, 023, 027, 028, 030, 031, 035-042 (several heads only), 008 head; scripts `migrate.js`, `migrate_direct.js` (head), `list-tables.js`, `check-constraint.js`, `seed.js` (head), `seed_drugs.js` (head), `seed-all-modules.js` (head and tail), `src/scripts/migrateCsv.js` (head); frontend `lib/api.js`, the three contexts, `ProtectedRoute.jsx`, `ErrorBoundary.jsx`, `public/sw.js`, `main.jsx`, `App.jsx`, `vite.config.js`, `tailwind.config.js` (head), `eslint.config.js`, `postcss.config.js`, hook heads (`usePatients`, `useQueue`, `useSuperAdmin`), `Dashboard.jsx` head, `CSVImportWizard.jsx` head, `index.html` by grep; scratch `run-all-tests.js`, `audit-api-routes.js`, `audit-jsx-icons.js`, heads of `test-e2e.js`, `test-offline.js`, `test-superadmin-upgrades.js`, head of `api-audit-report.json`.

Skipped or only grepped: binary and image assets (`frontend/public/assets/*`, `frontend/src/assets`), `package-lock.json`; most of the 57 frontend pages (visual lens), including all of `marketing/` and the large single-file pages (PatientApp, Encounter, PatientProfile, Settings, Marketing, Analytics, Inventory, Labs, IPD, TeleConsult), which were inspected only by grep and size (print logic and signature canvas confirmed by grep in `InvoiceDetail.jsx`, `Encounter.jsx`, `Settings.jsx`); about 35 of the scratch test files (only the runner and samples read); migration bodies for 008/009 seeds, 018, 020, 022, 024, 025, 029, 032-034; `ai.js` lines 380-540 and 740-962; bodies of `services/inventory.js`, `attendance.js`, and the tails of `lending.js` and `pathways.js`; WebRTC client code (grep only). Nothing was executed: no tests, no server, no migrations. Defect statements are verified by reading, not by running, unless labelled documented. The spotlight search backend was identified by route listing, not read in detail. Test-file attributions such as `test-forecasting.js` and `test-import.js` come from file names and runner contents, not from reading every assertion.
