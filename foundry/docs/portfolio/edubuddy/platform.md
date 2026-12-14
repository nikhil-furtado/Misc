# Sahayak School OS (repo `edubuddy`) - platform survey (lens: PLATFORM)

Repo surveyed read-only: `/home/user/edubuddy`. Evidence tags: **[read]** = I read the code path, did not execute it; **[documented]** = the repo's own docs claim it; **[inferred]** = deduction; **[not executed]** = no tests, build or seed were run by me (no `node_modules` in the clone, and running would write into the repo).

## Overview

- **What it is.** Package name `sahayak-school-os` v0.1.0 (private). A K-12 school operating system for India: ERP (fees, SIS, attendance, exams) + admissions CRM + parent engagement (WhatsApp, voice). The directory is called `edubuddy`; the product is branded "Sahayak". The spec is `PRD.md` (1,205 lines, "Draft v1.0", dated 2 Aug 2026), which the code cites by requirement id (`FEE-3`, `CP-5`, `§10.1`) in every module comment.
- **Status.** README is explicit and honest: "a working implementation of the PRD's spine, not a finished product". Real and tested: the fee ledger, RBAC matrix, audit chain, schema (143 tables), deterministic seed, three screens (`/dashboard`, `/fees`, `/fees/reconciliation`). Schema-only (tables designed and migrated, no logic or screens): admissions CRM and RTE lottery, attendance/timetable/exams, Attention Ledger, WhatsApp, Awaaz voice, transport and child safety, APAAR/UDISE compliance, Retention Radar, consent vault, verifiable credentials, Copilot. The nav (`src/components/layout/nav.ts`) lists ~30 routes of which 3 exist. Single commit visible (`1b87346 feat(dashboard): role-aware landing page, SIS read models, docs`); shallow clone, no history to mine.
- **Intended users.** Buyers: trustee/chairman, principal, head of admissions. Operators: office admin, accountant, class/subject teacher, counsellor, transport in-charge, exam controller, IT admin. Beneficiaries: parents (English-comfortable ~55%, vernacular-first ~40%), students. Segments: mid-market private CBSE/ICSE schools (500-2,000 students) and chains.
- **Domain vocabulary.** Group (trust) -> School (campus) -> AcademicYear -> Class -> Section -> Enrolment; Family Graph (household is first-class, spans siblings and campuses); Person (student/guardian/staff) separate from Enrolment (one row per person per year); paise (integer money); lakh/crore; APAAR (national student ID), UDISE+, LOC (CBSE list of candidates), RTE 25% quota and lottery, HPC (NEP Holistic Progress Card), TC (transfer certificate), DPDP (data protection act), IST, PTM, Attention Ledger (per-family daily notification budget), Awaaz (vernacular voice), hardship pathway, payment watchdog, Sev-1.
- **Size.** 65 tracked files. `src/` = 59 files, 13,830 lines (TS/TSX/CSS): schema 4,607, ledger server code 3,001 + test 434, rbac 381, audit 268, session 224, UI (ui + charts + layout + css) about 2,150. Migration `drizzle/0000_nervous_jane_foster.sql` = 2,515 lines, 143 `CREATE TABLE`, 236 index statements, 59 foreign keys. `PRD.md` is 107 KB. `pnpm-lock.yaml` 88 KB.
- **Deploy target.** Railway (Dockerfile builder, `railway.toml`, `preDeployCommand` runs migrations, `/api/health` healthcheck). Local/CI use PGlite (in-process Postgres WASM). No evidence in the repo that it was ever deployed; DEPLOYMENT.md is instructions, not a log.
- **What is genuinely worth harvesting for Foundry.** (1) The event-sourced, idempotent, hash-chained double-entry ledger plus invariant checker, (2) the dual-driver Postgres setup (PGlite locally, `pg` in prod, one schema, one migration set), (3) the RBAC matrix with deny-beats-grant, field masks and an agent ceiling, (4) the hash-chained audit log, (5) the paise/INR/IST kit, (6) the Railway standalone Docker recipe, (7) the CLAUDE.md "non-negotiables" and PRD-id-traceability process, (8) the token-driven light/dark design system and a11y-first SVG charts (visual lens owns the detail).
- **What is NOT real despite the docs.** Authentication (a raw user-id cookie, no signing), every external integration, every background job, every AI call, and the "fuzz tests" CLAUDE.md says exist. See Risks.

## Stack

| Layer | Choice | Version (from `pnpm-lock.yaml`) |
|---|---|---|
| Framework | Next.js App Router, RSC by default, `output: 'standalone'` | next 16.3.1 |
| UI runtime | React | 19.2.8 (react-dom 19.2.8) |
| Language | TypeScript strict, ES2022, `moduleResolution: bundler`, alias `@/*` -> `src/*` | typescript 5.9.3 |
| Styling | Tailwind CSS v4 CSS-first (`@import 'tailwindcss'`, `@theme`), `@tailwindcss/postcss` | 4.3.3 |
| ORM | Drizzle ORM `pg-core`, `casing: 'snake_case'`; drizzle-kit for generate/push/studio | drizzle-orm 0.45.2, drizzle-kit 0.31.10 |
| DB (prod) | PostgreSQL via node-postgres Pool | pg 8.23.0 |
| DB (local/CI) | PGlite (real Postgres compiled to WASM, in-process, dir `.data/pglite`) | @electric-sql/pglite 0.5.5 |
| Validation | zod is installed but **imported nowhere** in `src` | zod 4.4.3 |
| Auth lib | **none** | - |
| Payments lib | **none** (gateway names only appear as enum values) | - |
| Queue / scheduler | **none** | - |
| AI SDK | **none** | - |
| Tests | Vitest (node env, PGlite), 1 test file | vitest 4.1.10 |
| E2E | `playwright-core` is a devDependency, unused, no config | 1.62.1 |
| Lint | `"lint": "next lint"` but no eslint dependency or config | not functional |
| Icons / helpers | lucide-react, clsx, tailwind-merge | 1.31.0 / 2.1.1 / 3.6.0 |
| Runtime tooling | tsx (runs migrate and seed) | 4.23.12 |
| Container | `node:22-alpine`, pnpm 10.33.0 via `corepack prepare`; `engines.node >=20.11` | - |
| Package manager | pnpm, lockfileVersion 9.0 | - |

Layout is a **single package**, not a monorepo. Boundaries are folder conventions, enforced only by CLAUDE.md: `src/app` (routes), `src/components` (ui, charts, layout), `src/db` (client, migrate, schema/, seed/), `src/server/<module>` (domain logic), `src/server/{rbac,audit,session}`, `src/lib` (pure helpers, "no DB imports").

Scripts (`package.json`): `dev`, `build`, `start`, `typecheck` (`tsc --noEmit`), `db:generate`, `db:migrate` (`tsx src/db/migrate.ts`), `db:push`, `db:studio`, `db:seed` (`tsx src/db/seed/index.ts`), `db:reset` (`rm -rf .data/pglite && migrate && seed`), `test` (`vitest run`), `test:watch`, `verify` (`typecheck && test`, "must pass before any commit"), `railway:release` (= `db:migrate`).

## Architecture

- **Modular monolith** (PRD section 12 mandates "modular monolith first"). One Next.js server renders everything; no separate API service, no workers.
- **Server-code rule** (CLAUDE.md): domain logic lives in `src/server/<module>/**`, never in a component. Pages are async Server Components that call `getSession()`, `requirePermission(...)`, then compose server functions (`src/app/(app)/fees/page.tsx`, `dashboard/page.tsx`, `fees/reconciliation/page.tsx`). `export const dynamic = 'force-dynamic'` on data pages; the Docker build "must not reach for a database".
- **Role-aware rendering, not role-hidden panels.** `src/app/(app)/layout.tsx` filters the `NAV` config by `can(session, item.permission)` on the server, so a link a role cannot use is never rendered. The dashboard branches on `canReadField(session,'financial')`: a teacher gets a different page and the fee/risk queries are never issued ("not selected, so there is nothing to leak", `students/queries.ts`).
- **Write path for money** has exactly one door: `postEvent` in `src/server/ledger/engine.ts` is "the only module permitted to write `ledgerEvents`/`ledgerPostings`". Reads go through raw SQL aggregates in `queries.ts` and `engine.ts` (`familyBalance`, `collectionSummary`). Balances are never stored.
- **Cross-module reaction model (designed, not built).** `domain_events` + `webhook_subscriptions` tables (CP-7) are the outbox/event bus; no publisher or dispatcher exists.
- **Dual driver.** `src/db/client.ts` picks `pg` when `DATABASE_URL` is set, else PGlite. "Never add a driver-specific branch outside `client.ts`" (CLAUDE.md). The one tolerated leak is `db.execute()` returning an array on one driver and `{rows}` on the other, normalised by a `rowsOf()` helper duplicated in four files.
- **Surfaces planned beyond the staff shell:** `parent/` (PWA), `wa/` (WhatsApp simulator), `verify/` (public credential check, framed `SAMEORIGIN`). None of these routes exist yet; only `(app)/{dashboard,fees,fees/reconciliation}`, `/api/health`, `/api/actor`, and `/` exist (5-line `page.tsx`).
- **Seed as architecture.** `src/db/seed/index.ts` auto-discovers `src/server/<module>/seed.ts` exporting `seed<Module>(ctx)` in dependency order and skips absent ones, so the app stays bootable while modules land.

## Data model

Source of truth: `src/db/schema/*.ts` (8 domain files + `_helpers.ts` + barrel `index.ts`); generated into one migration. **143 tables** (verified by counting `CREATE TABLE`): core 20, fees 21, admissions 13, academics 29, comms 16, safety 19, compliance 14, intelligence 11.

**Conventions (`_helpers.ts`).** `id()` = `varchar(32)` PK holding an app-generated 26-char ULID; `ref(name)` = same width, used for FK-shaped columns (mostly **without** a declared FK: only 59 FKs across 143 tables); `money(name)` = `bigint({mode:'number'})` and every money column is named `*_paise`; `ts()` = timestamptz (UTC storage, IST rendering); `createdAt()/updatedAt()/deletedAt()`; `flag()`; `json<T>()` = typed `jsonb`. Enums are `text('x',{enum:[...]})`, i.e. TypeScript-only: the migration has **0 CHECK constraints, 0 triggers, 0 RLS policies** (grep confirmed), so every invariant below is application-level.

**Tenancy.** `groups` (trust) -> `schools` (campus; `code` unique per group; `config` jsonb; `cityTier`, `feeBand` feed benchmarking cohorts) -> `academic_years` (`lockedAt` makes a year read-only, "enforced by no role writing", not by code I could find) -> `classes` (year-scoped; `isEntryLevel` for RTE) -> `sections`. Almost every table carries `school_id`; people and families carry `group_id` so a family spans campuses. Group-scoped roles have `user_roles.school_id = null`.

**People and the Family Graph (`core.ts`).** `families` (first-class, `preferredLanguage`, `preferredChannel`), `persons` (kind student/guardian/staff; `aadhaarLast4` + `aadhaarEnc`; `apaarId`), `family_members` (relation, `isAccountHolder`, `isAuthorizedPickup`, `annualIncomePaise`), `enrolments` (unique per `(academicYearId, personId)` and `(schoolId, admissionNo)`; status lifecycle; `quotaCategory`; acquisition attribution `source`, `sourceCampaign`), `staff` (max periods, police verification date).

**Access and audit (`core.ts`).** `users` (phone is the login identity, unique per group; `mfaEnabled`), `user_roles` (role varchar, `overrides {grant,deny}`, `revokedAt`), `audit_events` (per-school `seq`, `hash`, `prevHash`, `before/after` jsonb, `reason`, `actorIsAgent`), `recycle_bin` (snapshot + `purgeAfter`), `domain_events`, `webhook_subscriptions`, `custom_field_defs/values` (EAV with per-role visibility), `documents` (polymorphic owner, `storageKey`, `expiresOn`), `certificates` (serial unique per school+kind, duplicates need a reason).

**Financial core (`fees.ts`).** Chart of accounts is a code constant `LEDGER_ACCOUNTS` (13 accounts: FEE_RECEIVABLE, CASH, GATEWAY_CLEARING, BANK, CHEQUE_CLEARING, RTE_RECEIVABLE, FEE_INCOME, LATE_FEE_INCOME, CONCESSION_EXPENSE, BAD_DEBT_EXPENSE, GATEWAY_FEE_EXPENSE, ADVANCE_LIABILITY, REFUND_PAYABLE, GST_PAYABLE; `REFUND_PAYABLE` is unused). `ledger_events` (14 event types; UNIQUE `(school_id, idempotency_key)` and UNIQUE `(school_id, seq)`; `hash`/`prev_hash`), `ledger_postings` (event_id FK, account, side, dims family/student/feeHead/invoice, indexed for aggregates). Config: `fee_heads` (gstRateBp, allocationPriority, lateFeeExempt), `fee_structures` (effective-dated, lockable), `fee_structure_items`, `fee_instalments`, `late_fee_rules` (modes per_day/slab/flat/percent, cap, `pauseOnHardship` default true), `concessions` (dual approval columns), `hardship_cases`, `payment_mandates` (eNACH/UPI autopay), `refunds`. Documents: `invoices` (UNIQUE `(school_id, number)`; `status` is a denormalised projection), `invoice_lines`, `receipts` (UNIQUE `(school_id, number)`, `issued_latency_ms`). Safety net: `payment_intents` (UNIQUE `(school_id, idempotency_key)`, `allocation_plan` jsonb, watchdog columns), `payments`, `gateway_webhooks` (UNIQUE `(gateway, external_id)`, `replay_count`), `settlement_batches/rows`, `reconciliation_exceptions` (8 kinds, sev1-3), `ledger_invariant_runs`.

**Other domains (schema only).** `admissions.ts`: pipeline stages, enquiries, applications, assessments, `seat_inventory`, `lottery_draws` (published seed + applicant-list hash + result hash, algorithm `sha256-fisher-yates-v1`), `lottery_entries`, seat allocations, offers, waitlist, `rte_claims`. `academics.ts`: subjects, attendance (device id + `lamport` + `synced_at` for offline merge, unique `(enrolment, date, period)`), timetable entries/runs, substitutions, `teacher_workload_days`, exams, `marks` + `mark_revisions` (approver NOT NULL), `question_items`, `paper_blueprints`, `competency_mastery`, `evidence_items`, `report_cards`, `hpc_comments`, `remediation_plans`. `comms.ts`: see Integrations and AI. `safety.ts`: vehicles/routes/stops, `trip_runs`, `boarding_events` (alert SLA column), pickup authorizations, visitors, gate passes, `incidents` + `incident_access_log`, `anonymous_reports`, drills, `health_records`, infirmary. `compliance.ts`: `compliance_schemas` (config-driven field rules), `apaar_records` (blocker taxonomy), readiness snapshots, exports with row-level errors, inspection templates/runs, `compliance_alerts` (unique per subject+threshold), `consent_records`, `data_access_log`, `erasure_requests`, `retention_policies`, `credentials`, `migration_jobs`, `data_exports`. `intelligence.ts`: `retention_scores`, `default_risk_scores`, `interventions`, `operating_scores`, benchmark contributions/cohorts, `copilot_sessions/turns`, `model_cards`, `ai_usage`, `reliability_windows`.

**Migrations approach.** drizzle-kit generates plain PostgreSQL DDL from the TS schema (`drizzle.config.ts`: `dialect postgresql`, `casing snake_case`, `strict`, `out ./drizzle`; PGlite driver when `DATABASE_URL` unset). One migration so far, applied by `src/db/migrate.ts` with the drizzle migrators for each driver. No down-migrations, no data migrations, no seed of reference data outside `seed/`. `db:push` exists for dev.

**Seed (documented, not run by me).** Deterministic (`deterministicId`, seeded Mulberry32 PRNG), two campuses, 1,981 students, 1,438 families, 5,943 invoices, about 10,900 ledger events (figures are from the README, not re-verified); `src/db/seed/core.ts` creates 26 demo users across 15 of the 25 roles (trustee, group_finance, it_admin, then per campus principal, office_admin, accountant, admissions_head, counsellor, transport_incharge, exam_controller, committee_icc, nurse, class_teacher, subject_teacher, plus one parent), so the other 10 roles (group_admin, vice_principal, academic_coordinator, cashier, librarian, hostel_warden, hr_manager, gate_staff, committee_pocso, student) have no demo user; the ledger seed runs the invariant checker at the end of `db:reset`.

## Auth and access model

**There is no authentication.** `src/server/session.ts` is explicit: "a cookie-backed *demo* identity ... deliberately not a credential system: no password, no token signing and no MFA challenge".

- **Login method.** None. Intended: phone-OTP (`users.phone` is the identity) plus MFA for principal/accountant/IT admin/group finance/trustee (`MFA_REQUIRED_ROLES` in rbac; `mfaEnabled` seeded true for those roles). Neither is implemented.
- **Session.** Cookie `sahayak_actor` (httpOnly, sameSite lax, secure in prod, 7 days) whose value is the **raw user id**, unsigned. `POST /api/actor` takes `userId` from form data with no authentication and sets it. If the cookie is missing or invalid, `loadDefaultUser()` returns **any user with role `principal`** (first row, no group filter). Net effect today: an unauthenticated visitor is a principal, and anyone can become any user by id. Fine for a demo, a critical hole if deployed as-is.
- **Session shape (the good part).** `Session { userId, displayName, groupId, schoolId|null, role, sectionIds?, familyIds?, overrides?{grant,deny}, isAgent? }`. Teachers get `sectionIds` from `sections.classTeacherId`; parents get `familyIds` from `family_members`. Per-request memoisation via `WeakMap` keyed on the cookies store. Replacing `session.ts` with OTP is claimed to change "this file and nothing else".
- **Roles.** 25 in `ROLES`: trustee, group_admin, group_finance, principal, vice_principal, academic_coordinator, exam_controller, office_admin, accountant, cashier, admissions_head, counsellor, class_teacher, subject_teacher, librarian, transport_incharge, hostel_warden, nurse, hr_manager, it_admin, gate_staff, committee_icc, committee_pocso, parent, student.
- **Permissions.** Flat `domain.action` strings, `*` and `domain.*` wildcards, matched by `matches()`. `can(session, perm)` order: override deny -> agent-forbidden list (if `isAgent`) -> override grant -> role set. `AGENT_FORBIDDEN_PERMISSIONS` = fees.waive/refund/writeoff/adjust, marks.edit_locked, records.delete/purge, admissions.reject, incidents.close, rbac.grant, consent.override. `requirePermission` throws `AccessDeniedError`.
- **Field-level masking.** `SENSITIVE_FIELDS` classes (health, identity, financial, safeguarding, risk, hr, teacher_workload) are ordinary permissions (`field.financial` ...) that a role must hold explicitly. `canReadField`, `maskRecord` (returns explicit `null` for masked keys). Class/subject teachers hold neither `field.financial` nor `field.risk`, which is what makes "no fee status in classroom-facing views" structural. `isClassroomFacingRole()` helper.
- **Tenant isolation.** App-level only: callers must filter by `schoolId` from the session; `visibleSchoolIds(session, groupSchoolIds)` is the intended single constructor of the filter and `getGroupSchoolIds` its input. **Neither `visibleSchoolIds` nor `maskRecord` is called anywhere in the codebase** [read, grep]. No RLS, no DB roles. Several read functions take bare ids with no session (`familyGraph(familyId)`, `schoolHeadcount`, ledger queries take `schoolId`); safety depends on every caller.
- **API protection / rate limits / CSRF.** None. Two API routes: `/api/health` (public by design) and `/api/actor` (unauthenticated). No Server Actions exist yet, no rate limiter, no CSRF token (Next's built-in origin check on Server Actions would apply when they are added), zod unused so no input validation.
- **Sensitive-action rules encoded.** `exportDefaulterList` requires `fees.report` AND role in {principal, accountant, group_admin} and writes an audit row. Audit "reason required" set (13 actions). Ledger "reason required" set (6 event types).

## Integrations

**No third-party integration is implemented.** Evidence: `package.json` has no SDKs; `src/app/api` contains only `actor` and `health`; grep for razorpay/twilio/whatsapp/sentry/otel/hmac/cipher finds only enum values, comments and a column default.

What exists is the *shape* of integrations:
- **Payment gateways** (enum `razorpay|payu|cashfree|counter|bank`). `initiatePayment` fabricates `gatewayOrderId = order_<id slice>`; no gateway client. `ingestWebhook` persists any payload with `signatureValid` defaulting to `true`; **no signature verification code exists** and there is no webhook route to call it. `runWatchdog(schoolId, queryGateway)` takes the gateway query function as an injected dependency (stubbed in tests and seed).
- **Receipt delivery.** `issueReceipt` sets `deliveredChannels = [whatsapp|app, 'sms']` and `deliveredAt = issuedAt` unconditionally: delivery is simulated, no channel is called.
- **Reconciliation.** `settlement_batches/rows` are populated only by the seed; no ingestion or matching engine (the match columns exist: `gateway_id|utr|amount_date|manual|unmatched`).
- **WhatsApp BSP, SMS (DLT), IVR/telephony, ASR/TTS, Tally/Zoho, DigiLocker, UDISE+/APAAR/LOC portals, biometrics, GPS telematics.** Listed in PRD section 13 only.
- **Env var names read by code:** `DATABASE_URL`, `DATABASE_SSL`, `DATABASE_POOL_MAX`, `PGLITE_DIR`, `NODE_ENV`; image sets `PORT`, `HOSTNAME`, `NEXT_TELEMETRY_DISABLED`. `.env.example` documents only the DB ones (commented). No credentials, signing keys, or webhook secrets are configured anywhere (`webhook_subscriptions.secret` is a plain text column; `credentials.keyId/algorithm 'hmac-sha256-v1'` has no signer).
- **Retries.** Idempotency, not retry loops: the three confirmation paths (callback/webhook/settlement) plus the watchdog are all idempotent re-entries; `domain_events.attempts` and `payment_intents.watchdogAttempts` are bookkeeping columns.

## Background work

**No queue, worker, cron or scheduler exists.** Designed but unscheduled (each is a plain async function awaiting a caller):
- `runWatchdog(schoolId, queryGateway, now)` (payments.ts): scans intents `created|redirected|authorized` older than 60 s, polls the gateway, confirms (source `watchdog`), expires failed ones, and after 3 unknown polls raises an `orphan_intent` sev2 exception.
- `runInvariantChecks(schoolId, {persist})` (invariants.ts): meant to run "continuously"/nightly. DEPLOYMENT.md: "Add it as a Railway cron service pointed at a small script once you have more than a demo's worth of data".
- `verifyAuditChain(schoolId, since?)`: "run nightly alongside the ledger invariant check".
- `applyLateFees({schoolId, academicYearId, asOf})`: idempotent per `(invoice, day)` via key `latefee:<invoiceId>:<YYYY-MM-DD>`.
- Designed in schema/PRD only: Attention digest at `digestAtMin` 17:30, compliance alerts at 90/60/30/7 days (`compliance_alerts` unique per subject+threshold), retention purges, SLA escalation, `domain_events` fan-out, scheduled settlement-file poll, 7-day migration rollback window, Retention Radar recompute, exam-season capacity (`reliability_windows`).
- Long-running pipelines: none. The only heavy script is `pnpm db:seed` (~90 s per README, bulk-inserting in chunks of 400-500 rows).

## AI and LLM usage

**No LLM or ML code exists**: no SDK dependency, no prompts, no evals, no model calls. Everything is schema plus policy text. Worth capturing because the guardrails are carefully designed:
- **PRD section 14 guardrails.** Human-in-the-loop by default ("AI drafts; humans decide", CLAUDE.md non-negotiable 6); explainability for any score; model cards; bias monitoring blocking release; graceful degradation (no AI dependency may block a core workflow); no cross-tenant training without opt-in, no child data to third-party models without DPA and Indian residency; per-tenant inference budgets. Explicitly prohibited: admission rejection, final marks, discipline, teacher rating, unapproved parent messages.
- **Enforced in code today:** `can()` caps an agent session (`isAgent: true`) below its principal via `AGENT_FORBIDDEN_PERMISSIONS`; `audit_events.actorIsAgent` and `recordAudit(session.isAgent)` tag agent writes; `mark_revisions.approvedBy NOT NULL`.
- **Schema-level (no logic):** `copilot_sessions/turns` (role ceiling, `isWrite`, `writePreview`, `confirmedAt/By`, `refused`, `auditEventIds`), `model_cards` (limitations, `performanceBySegment`, `biasChecks`), `ai_usage` (per-tenant per-feature per-day calls/tokens/`costPaise`/`throttledAt`), `retention_scores` and `default_risk_scores` (mandatory `factors: ScoreFactor[]` with signed `contribution` that sums to the score, `modelVersion`, `actualOutcome` for calibration), `hpc_comments`/`hpc_assessment_inputs` (AI-assist flags), `voice_interactions` (`asrConfidence`, `authorizedStudentIds`, `refused`, `escalatedToUserId`), `migration_jobs.columnMappings` with confidence.
- Planned quality gates for report-card drafting (PRD 10.6): genericity detector, evidence check, bias/tone screen, repetition check, edit-rate tracking (>40% median edit flags the model). None implemented.

## Deploy and operations

- **Dockerfile (56 lines)**: `node:22-alpine`, `corepack enable && corepack prepare pnpm@10.33.0`; stages `deps` (frozen lockfile) -> `builder` (`pnpm build`, `NEXT_TELEMETRY_DISABLED=1`, "the build must not reach for a database") -> `runner` (non-root user `nextjs` uid 1001, copies `public`, `.next/standalone`, `.next/static`, plus **migration tooling**: `drizzle/`, `src/db`, `drizzle.config.ts`, `tsconfig.json`, `node_modules/{.bin/tsx,tsx,drizzle-orm,pg}`). `EXPOSE 3000`, `HOSTNAME=0.0.0.0`, Docker `HEALTHCHECK` (30 s, `fetch('/api/health')`), `CMD ["node","server.js"]`.
- **`railway.toml`**: `builder = "DOCKERFILE"`; `startCommand = "node server.js"`; `healthcheckPath = "/api/health"`, timeout 120; restart `ON_FAILURE` max 3; `preDeployCommand = "node_modules/.bin/tsx src/db/migrate.ts"` (runs once per deploy, not per replica).
- **`next.config.ts`**: `output: 'standalone'`, `poweredByHeader: false`, `serverExternalPackages: ['@electric-sql/pglite','pg']`, `experimental.optimizePackageImports: ['lucide-react']`, global headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy: camera=(), microphone=(self), geolocation=(self)`), `/verify/:path*` overridden to `SAMEORIGIN`. No CSP, no HSTS.
- **Health check (`/api/health`)**: `select 1` against the DB, returns `{status, database: postgres|pglite, latencyMs, uptimeSec}` or 503 `{status:'degraded'}`; `dynamic = 'force-dynamic'`.
- **Env management**: Railway variables (DEPLOYMENT.md table): `DATABASE_URL` auto-injected when Postgres is linked, `DATABASE_SSL=require` only over the public proxy (sets `rejectUnauthorized:false`), `DATABASE_POOL_MAX` default 10, `NODE_ENV=production` from image. `.env*` git-ignored; `.env.example` has only commented placeholders.
- **Seeding a demo env**: `railway run pnpm db:seed` (destructive `TRUNCATE ... RESTART IDENTITY CASCADE` of every table, no guard, "a documented sharp edge"). Note the runner image does not contain `pnpm` scripts or the seed's dependencies beyond tsx, so this relies on Railway's `run` using the build context [inferred, unverified].
- **Logging / error tracking / monitoring**: none. Only `console.log` in migrate and seed. No Sentry, no structured logger, no metrics, no tracing.
- **Not wired (DEPLOYMENT.md says so)**: RPO 5 min / RTO 60 min / 99.95% targets, backups, pre-scaling from `reliability_windows`, invariant cron, status page.
- **No CI** (`.github` absent), no release pipeline, no preview environments.

## Testing

- **Runner**: Vitest 4.1.10 (`vitest.config.mts`): `include: ['src/**/*.test.ts']`, `env.PGLITE_DIR='.data/test-pglite'`, `globalSetup` rebuilds the PGlite dir and applies `./drizzle` migrations once per run, **`fileParallelism: false`** (PGlite holds an exclusive dir lock), timeouts 30 s test / 60 s hook, alias `@`.
- **Fixtures**: `src/test/fixtures.ts::createSchoolFixture()` builds a whole isolated tenant (group, school, year, class, section, family, student, enrolment) per test so hash chains and receipt series never collide. Seed data is deterministic so tests can assert on it.
- **What exists**: exactly one file, `src/server/ledger/engine.test.ts` (434 lines, 15 `it` cases in 5 `describe`s): refuses unbalanced event; derives family balance over charge/concession/payment; overpayment becomes advance liability; repeated idempotency key collapses (one sequential first post, then 4 concurrent replays of the same key; two simultaneous first writers are never tested); concession requires reason; **FEE-2 chaos test** (webhook replayed 5x -> 1 payment, 1 receipt); three confirmation paths -> same payment; receipt inside 60 s and number format `/RCT\/2026-27\/\d{5}$/`; late fee per-day with grace, hardship stops accrual, cap; `splitPaise` and `allocateProportionally` sum exactly; invariant checker passes then detects an event altered in place (direct `UPDATE`) and a posting deleted.
- **Test naming**: acceptance criteria are used verbatim as test names/comments ("FEE-2", "§10.1", "§10.5").
- **What does not exist** (despite CLAUDE.md priority list): RBAC permission fuzz, tenant-isolation fuzz (called "a release blocker (CP-1)"), field-masking tests, audit-chain tamper tests (`verifyAuditChain` is untested), session tests, UI/e2e/visual tests, load tests, evals. `playwright-core` is installed but unused.
- **Caveats on the one suite**: it runs on single-connection PGlite, so `Promise.all` replays are serialised; it does **not** prove concurrency safety on a real `pg` pool (see Risks). I did not execute it [not executed].
- **Typecheck**: `tsc --noEmit` is the second half of `pnpm verify`; `strict: true`.

## Conventions and rules

From `CLAUDE.md` (133 lines, the only agent-protocol file; no AGENTS.md/gemini.md/progress/task_plan/findings/tools/architecture exist):
1. **Money is integer paise**; use `money()` and `src/lib/money.ts`; every money column ends `_paise`; no floats, no rupee variables outside formatting.
2. **Balances are derived, never stored.** Writing a `balance` column "is writing a bug".
3. **Every write touching money, marks, records, waivers or consent calls `recordAudit` in the same transaction.**
4. **Every external payment carries an idempotency key**; a replayed webhook is a no-op.
5. **Never render fee status or risk scores in a teacher- or student-facing view** (RBAC enforces it).
6. **AI drafts, humans decide**; a named approver recorded on the row.
7. **Notifications go through the Attention Ledger** (`src/server/comms/attention.ts` "the only door"; **file does not exist yet**).
8. **No hard deletes**: soft delete via `deletedAt` + `recycleBin`.
- **Data access**: import tables from `@/db/schema` only (barrel); every query tenant-scoped by `schoolId` from the session; `requirePermission(session,'domain.action')` at the top of every server action; field masking via `maskRecord/canReadField`; year-scope everything by `academicYearId` (CP-2).
- **UI**: compose from `@/components/ui`; colours only via tokens (`bg-surface`, `text-ink-2`, `border-line`), never raw hex or Tailwind palette colours; status colour always paired with icon or word; money via `formatINR/formatINRCompact` (lakh/crore, never K/M); dates via `src/lib/datetime.ts` (DD/MM/YYYY, IST); wide content scrolls inside `.scroll-x`; Server Components by default; every chart passes `tableView`; legend for >= 2 series; never dual-axis; categorical hues in fixed slot order via `seriesColor(i)`, ninth series folds into "Other".
- **Testing priority**: ledger invariants -> RBAC (permission fuzz, tenant isolation, masking) -> anything with a PRD acceptance criterion -> pure scorers and solvers.
- **Commit style**: Conventional Commits scoped by module (`feat(fees): ...`).
- **Traceability**: every module comment cites the PRD requirement id it satisfies; tests are named from acceptance criteria.
- **Process**: `pnpm verify` must pass before any commit.
- **Auto-managed block**: `<!-- BEGIN:nextjs-agent-rules -->` "This is NOT the Next.js you know" (written and re-added by `next dev`; tells the agent to read `node_modules/next/dist/docs/` before coding, because Next 16 has breaking changes). Keep it committed or it re-creates a dirty diff.
- **PRD as spec template**: requirement ids by area (CP-n, AD-n, SIS-n, FEE-n, ATT-n, TT-n, EX-n, COM-n, HR-n, FIN-n, TR-n), P0/P1/P2 priorities, per-feature "what / why nobody has it / how it works / acceptance criteria / metric", Appendix feature checklist, section 17 risks, section 18 open questions with owners.

## Hard-won lessons

No `findings.md`/`progress.md` exist; these are recorded in code comments and docs, each with where to find it. All **[read]**.

1. **Hash the postings as an unordered set.** The verifier reads postings back ordered by id, which need not match insertion order, so `computeEventHash` sorts postings canonically (engine.ts ~130-137). Same reason `canonical()` sorts object keys so a JSON round-trip never raises a false tamper alarm (engine.ts, audit/index.ts).
2. **Outstanding is debits minus credits.** The seed's invoice-status projection notes that credits-minus-debits "reads as the negative ... and quietly marks every paid invoice overdue" (`ledger/seed.ts` ~704).
3. **Measure realisation against what is due, not what is billed.** Otherwise raising the December instalment in August makes every class look in arrears; `collectionSummary` and `realisationByClass` only count `due_on <= asOf` (engine.ts ~495-506, queries.ts ~125).
4. **Scope invariant checks precisely.** `receivable_vs_invoices` compares only `charge.raised` postings that carry an invoice id; folding late fees and concessions in "would report drift that is not drift" (invariants.ts ~212-230).
5. **Overpayment is a liability, not a negative receivable.** `recipes.payment` splits `applied` vs `advance` into `ADVANCE_LIABILITY`; display must not show a negative due.
6. **Concession is an explicit expense, bad debt is a different account.** "A loss, not a policy"; a discount applied twice (netted into the charge and again as a waiver) is exactly what `concessions_reconcile` catches.
7. **Write the payment intent before redirecting the parent**, key it with the idempotency key, and make callback, webhook, settlement poll and watchdog all converge on `ledgerKey = <gateway>:<intent.idempotencyKey>` (one key per intent, not per delivery).
8. **Issue the receipt from the ledger, not from the gateway response**, so a receipting outage delays delivery but cannot lose the receipt.
9. **Enforce policy inside the calculation, not in a UI toggle.** `computeLateFee` returns exactly 0 while a hardship case is open ("someone will eventually try to satisfy this with a cron job"); the dignity guardrail lives at the query layer (`exportDefaulterList`), and teacher pages never issue fee/risk queries.
10. **Unique index as the concurrency backstop.** Receipt numbers (`count+1`) and audit/ledger `seq` rely on UNIQUE indexes so a race "fails loudly rather than issuing a duplicate number". (Gap: no retry loop; see Risks.)
11. **PGlite takes an exclusive lock on its dir**: tests need their own `PGLITE_DIR` and `fileParallelism: false` so a test run can never touch the seeded dev DB.
12. **HMR exhausts connections.** Next re-evaluates modules on every edit; the db handle (and PGlite instance) is cached on `globalThis` outside production (`client.ts`).
13. **Lazy-`require` each driver** so PGlite-only envs never resolve `pg` and vice versa, and list both in `serverExternalPackages` (WASM binary, raw sockets cannot be bundled).
14. **Driver return-shape drift**: `db.execute()` returns an array on one driver and `{rows}` on the other. The `rowsOf()` normaliser is copy-pasted in `engine.ts`, `invariants.ts`, `queries.ts` and `hardship.ts`: a Foundry client should expose one `queryRows()`.
15. **Bulk seed must reuse the real write path's pure parts.** 6,000 invoices through `postEvent` is ~30k PGlite round-trips, so the seed keeps the hash chain in memory and bulk-inserts, reusing `computeEventHash` and `recipes` verbatim, then runs the invariant checker; 10k-row single inserts "choke" both drivers, hence `insertChunked` (and a guard because Drizzle throws on `values([])`).
16. **Don't fabricate balances in seed data**: raise real charges through real recipes, then prove it with the checker.
17. **Irwin-Hall normal**: sum of 12 uniforms minus 6 has unit variance; "summing six and dividing by three yields sigma ~0.14 and a hard +/-1 range" and silently collapses the distribution (seed/context.ts ~68-76).
18. **Deterministic ids from SHA-256, not a hand-rolled 64-bit hash**: tens of thousands of near-identical strings (`enrolment:412:1`) collide on ad-hoc hashes (lib/id.ts).
19. **Use `Intl.NumberFormat('en-IN')`** for lakh/crore grouping instead of hand-rolling it; compact scale is `L`/`Cr`, never K/M (money.ts).
20. **Strip honorifics before greeting**: first token of "Mrs. Latha Venkatesh" greets the principal as "Mrs." (`greetingName`, utils.ts).
21. **React Server Component boundary**: palette helpers live in a non-`'use client'` file because a function exported from a client module becomes an unusable client reference on the server; chart formatters are passed as string tokens (`ValueFormat`), not functions, for the same reason.
22. **Railway specifics**: use the Dockerfile builder and do not add a Nixpacks build command ("it will conflict"); the runner image must keep `tsx`, `drizzle-orm`, `pg` and the `drizzle/` folder because `preDeployCommand` runs inside it; `preDeployCommand` is once per deploy so concurrent migration is not a concern; internal network needs no TLS flag, public proxy needs `DATABASE_SSL=require`; without `DATABASE_URL` the app silently uses ephemeral PGlite and loses data on redeploy.
23. **Health check must round-trip the DB** or a container that cannot reach Postgres gets rolled into the load balancer during a fee window.
24. **Denormalised columns are projections.** `invoices.status` exists only for list views; `refreshInvoiceStatuses` re-derives it and a named invariant reports any disagreement.
25. **Anonymity is structural**: anonymous reports store a SHA-256 of a claim token only the reporter holds, day-precision timestamps, and a coarse reporter kind; survey answers are "genuinely null, not hashed-but-recoverable".

## Module inventory

Scores: reuse 1-5 (usefulness in a different app), maturity 1-5 (tests + production evidence + documented lessons; nothing here has production evidence, so 4 is the ceiling in practice), coupling to this repo's domain, effort to extract and generalise.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| ledger-event-engine | payments-billing | src/server/ledger/engine.ts; src/db/schema/fees.ts (ledger_events, ledger_postings, LEDGER_ACCOUNTS); src/server/ledger/engine.test.ts | 4 | 3 | medium | L |
| payment-intent-safety-net | payments-billing | src/server/ledger/payments.ts; fees.ts (payment_intents, payments, receipts, gateway_webhooks) | 4 | 2 | high | L |
| ledger-invariant-checks | observability-security | src/server/ledger/invariants.ts; fees.ts (ledger_invariant_runs) | 3 | 3 | medium | M |
| audit-hash-chain | observability-security | src/server/audit/index.ts; core.ts (audit_events) | 5 | 3 | low | M |
| rbac-permission-matrix | rbac-tenancy | src/server/rbac/index.ts | 5 | 2 | medium | M |
| hierarchical-tenancy-model | rbac-tenancy | core.ts (groups, schools, academic_years, user_roles); rbac `visibleSchoolIds`; session.ts `getGroupSchoolIds` | 4 | 2 | medium | M |
| demo-actor-session | auth-identity | src/server/session.ts; src/app/api/actor/route.ts | 2 | 1 | medium | S |
| dual-driver-postgres-client | database-data | src/db/client.ts; src/db/migrate.ts; drizzle.config.ts; next.config.ts (serverExternalPackages) | 5 | 3 | low | S |
| drizzle-schema-helpers | database-data | src/db/schema/_helpers.ts; src/db/schema/index.ts | 4 | 4 | low | S |
| ulid-id-kit | database-data | src/lib/id.ts | 4 | 3 | low | S |
| money-paise-kit | payments-billing | src/lib/money.ts | 4 | 3 | low | S |
| ist-datetime-kit | other | src/lib/datetime.ts | 3 | 2 | low | S |
| utils-kit | other | src/lib/utils.ts | 3 | 2 | low | S |
| late-fee-engine | payments-billing | src/server/ledger/hardship.ts (computeLateFee, applyLateFees); fees.ts (late_fee_rules) | 3 | 3 | medium | S |
| hardship-case-workflow | domain-vertical | hardship.ts (openHardshipCase, offerRelief, exportDefaulterList, familiesWithOpenHardship); fees.ts (hardship_cases) | 2 | 2 | high | M |
| reconciliation-exception-queue | payments-billing | fees.ts (settlement_batches, settlement_rows, reconciliation_exceptions); queries.ts (reconciliationStatus, receiptSlaStats); fees/reconciliation/page.tsx | 3 | 2 | medium | M |
| statutory-sequential-numbering | database-data | payments.ts `issueReceipt`; fees.ts (invoices_number_uq, receipts_number_uq); core.ts (certificates_serial_uq) | 4 | 2 | low | S |
| railway-standalone-docker-deploy | devops-deploy | Dockerfile; railway.toml; next.config.ts; DEPLOYMENT.md; .env.example | 5 | 3 | low | S |
| db-health-endpoint | observability-security | src/app/api/health/route.ts | 5 | 3 | low | S |
| security-headers-policy | observability-security | next.config.ts (headers) | 4 | 3 | low | S |
| deterministic-seed-framework | testing-qa | src/db/seed/context.ts; src/db/seed/index.ts; src/db/seed/core.ts; src/server/ledger/seed.ts | 4 | 3 | medium | M |
| vitest-pglite-harness | testing-qa | vitest.config.mts; src/test/global-setup.ts; src/test/fixtures.ts | 5 | 3 | low | S |
| outbox-event-bus-schema | jobs-queues-cron | core.ts (domain_events, webhook_subscriptions) | 4 | 1 | low | M |
| attention-budget-notification-ledger | messaging-notifications | comms.ts (attention_policies, attention_budgets, attention_spend, notification_preferences, messages, message_deliveries, digests); datetime.ts `isWithinQuietHours` | 4 | 1 | medium | L |
| whatsapp-voice-surface-schema | messaging-notifications | comms.ts (whatsapp_sessions, whatsapp_events, voice_interactions, conversations, conversation_messages) | 3 | 1 | medium | L |
| consent-vault-access-log | observability-security | compliance.ts (consent_records, data_access_log, erasure_requests, retention_policies) | 4 | 1 | medium | L |
| verifiable-credential-qr | documents-pdf-export | compliance.ts (credentials); lib/id.ts `newPublicCode`; next.config.ts `/verify` header | 3 | 1 | medium | M |
| config-driven-compliance-schema | forms-validation | compliance.ts (compliance_schemas, compliance_exports, apaar_records, compliance_readiness, compliance_alerts, inspection_templates, inspection_runs) | 3 | 1 | medium | L |
| import-dry-run-and-open-export | database-data | compliance.ts (migration_jobs, data_exports) | 4 | 1 | low | L |
| ai-guardrails-copilot-governance | ai-llm | intelligence.ts (copilot_sessions, copilot_turns, model_cards, ai_usage); rbac AGENT_FORBIDDEN_PERMISSIONS; audit `actorIsAgent` | 4 | 1 | low | M |
| explainable-scores-and-benchmarks | analytics-reporting | intelligence.ts (ScoreFactor, retention_scores, default_risk_scores, operating_scores, benchmark_contributions, benchmark_cohorts, interventions) | 3 | 1 | medium | M |
| offline-lamport-attendance-columns | realtime-sync | academics.ts (attendance_records: device_id, lamport, synced_at, unique key) | 3 | 1 | medium | L |
| sensitive-case-register | observability-security | safety.ts (incidents, incident_access_log, anonymous_reports) | 3 | 1 | medium | M |
| custom-fields-eav | forms-validation | core.ts (custom_field_defs, custom_field_values) | 4 | 1 | low | M |
| soft-delete-recycle-bin | database-data | _helpers.ts `deletedAt`; core.ts (recycle_bin) | 4 | 2 | low | M |
| document-vault-expiry-alerts | storage-media | core.ts (documents); compliance.ts (compliance_alerts) | 4 | 1 | low | M |
| household-person-enrolment-model | domain-vertical | core.ts (families, persons, family_members, enrolments); src/server/students/queries.ts | 3 | 3 | medium | M |
| k12-school-domain-schema | domain-vertical | src/db/schema/{admissions,academics,safety,compliance,intelligence}.ts | 2 | 2 | high | L |
| permission-filtered-app-shell | app-shell-desktop-mobile | src/app/(app)/layout.tsx; src/components/layout/nav.ts; src/components/layout/shell.tsx | 5 | 3 | medium | S |
| claude-md-nonnegotiables-template | dev-process-agents | CLAUDE.md | 5 | 3 | low | S |
| prd-requirement-id-template | dev-process-agents | PRD.md; README.md | 4 | 3 | low | S |
| ui-primitives-token-driven | ui-component | src/components/ui/index.tsx | 5 | 3 | low | S |
| svg-chart-kit-a11y | ui-component | src/components/charts/index.tsx; src/components/charts/palette.ts | 4 | 3 | medium | M |
| design-tokens-light-dark | design-tokens-theme | src/app/globals.css; src/app/layout.tsx (theme script); postcss.config.mjs | 4 | 3 | low | S |

## Module notes

Common caveat: all test statements refer to `src/server/ledger/engine.test.ts` (15 cases) unless stated; none were executed by me.

### ledger-event-engine
- **Interface.** `postEvent(input: PostEventInput, tx?: Tx): Promise<PostedEvent{id,seq,hash,deduplicated}>`; `recipes.{charge,payment,paymentReversal,concession,lateFee,lateFeeWaiver,refund,writeOff,settlement,rteClaimRaised,rteClaimReceived}` returning balanced `PostingInput[]`; `computeEventHash`; derived reads `familyBalance(schoolIds, familyId, yearId?)`, `studentBalance`, `balanceByHead`, `collectionSummary`; errors `UnbalancedPostingError`, `ReasonRequiredError`. `PostEventInput` carries `schoolId, academicYearId, type, idempotencyKey (<source>:<naturalId>), amountPaise, postings, dims, occurredAt, payload, reason, correlationId, actor`.
- **Guarantees.** One transaction: idempotency lookup first (replay = one indexed read, no writes), balanced debits/credits asserted pre-insert, per-school `seq` + SHA-256 `prevHash` chain, audit row in the same tx. Hash covers seq, schoolId, type, idempotencyKey, amountPaise, occurredAt, sorted postings (account, side, amount), prevHash.
- **Deps.** drizzle-orm, `@/db/client`, `recordAudit`, `lib/id`, `lib/money`. No env vars.
- **Parameterise.** Move `LEDGER_ACCOUNTS` to a per-app registry; rename tenant (`schoolId`) and period (`academicYearId`) dims to generic `tenantId`/`periodId`; make dims (family/student/invoice/head) a typed extension; event type enum to a registry; `REASON_REQUIRED` to config.
- **Gotchas.** (a) Chain head is read without a lock (`select ... order by seq desc limit 1`), then inserted: under real concurrency two writers read the same head and the loser throws a unique violation on `(school_id, seq)` or `(school_id, idempotency_key)` instead of retrying or returning the dedup result; add `SELECT ... FOR UPDATE`/advisory lock per tenant or `ON CONFLICT` + bounded retry. (b) The hash does **not** cover family/student/invoice/fee-head dims, `payload`, `actor*`, or `reason`, so those can be altered without breaking the chain. (c) 7 of 11 recipes are unused anywhere (paymentReversal, lateFeeWaiver, refund, writeOff, settlement, rteClaim*), and account `REFUND_PAYABLE` is unused: they are untested sketches. (d) `payment.reversed`, `settlement.received`, `advance.applied`, `gateway_fee.charged` event types have no service code.
- **Tests.** Unbalanced rejection, balance derivation, advance liability, idempotent collapse (a first sequential post, then 4 replays via `Promise.all` on single-connection PGlite; the dedup-read path is covered, a race between two first writers is not), reason required.

### payment-intent-safety-net
- **Interface.** `planAllocation(schoolId, familyId, amount, policy)`, `initiatePayment(InitiateInput)` -> `{intent, created}`, `confirmPayment(ConfirmInput)` -> `{paymentId, receiptId, receiptNumber, ledgerEventId, deduplicated, receiptLatencyMs, slaBreached}`, `issueReceipt`, `runWatchdog(schoolId, queryGateway, now)`, `ingestWebhook({gateway, externalId, eventType, payload, signatureValid})`, `refreshInvoiceStatuses`, constants `RECEIPT_SLA_MS = 60_000`, `WATCHDOG_THRESHOLD_MS = 60_000`.
- **Design worth keeping.** Intent persisted before redirect; allocation computed up front and stored on the intent (a payment confirmed days later by settlement lands where the parent was told); three confirmation sources + watchdog all idempotent via one ledger key per intent; receipt derived from ledger; SLA breach auto-raises a `missing_receipt` sev1 exception; watchdog gateway query is injected.
- **Deps.** Gateway client (not present), channel dispatcher (not present). No env vars. `issueReceipt` uses raw SQL against `schools`/`academic_years` for the receipt prefix and year label.
- **Parameterise.** Replace family/invoice/fee-head/school vocabulary; inject a `GatewayAdapter { createOrder, verifyWebhook, fetchStatus }`; replace hard-coded `deliveredChannels` with a real dispatcher result; make SLA, thresholds and receipt format config.
- **Gotchas.** (a) `confirmPayment` is **not one transaction**: `postEvent`, `payments` insert, intent update, receipt insert and invoice-status refresh are separate calls; a crash between them is self-healing only because a replay/watchdog re-enters and the dedup branch falls through to create the missing payment. (b) Receipt latency is `now - at` where `at` is caller-supplied; for watchdog recoveries `at = now`, so a payment lost for hours reports ~0 ms and never breaches the SLA. (c) `ingestWebhook` does read-then-`replayCount+1` (lost updates under concurrency; use `SET replay_count = replay_count + 1`). (d) `initiatePayment` is check-then-insert (concurrent double tap -> unique violation, not the existing intent). (e) No signature verification, no gateway client, no webhook route. (f) `planAllocation` stamps every line with `feeHeadId = defaultHeadId` (the school's lowest-`allocationPriority` head, `heads[0]`), not the invoice's real heads, and the `head_priority` policy actually sorts by smallest outstanding amount, not by `allocationPriority`. (g) Receipt number is `count(*)+1` per school-year (see statutory-sequential-numbering).
- **Tests.** Chaos replay x5 -> 1 payment/1 receipt, three-paths-one-payment, SLA < 60 s and number format. Not covered: watchdog, planAllocation, concurrency.

### ledger-invariant-checks
- **Interface.** `runInvariantChecks(schoolId, {persist?}) -> InvariantRun{id, results[], passed, eventsChecked, durationMs}`; eight named checks: `balanced_postings`, `global_balance`, `hash_chain`, `receivable_vs_invoices`, `concessions_reconcile`, `receipt_coverage`, `no_orphan_intents`, `invoice_status_projection`. Each returns `{check, label, passed, detail, driftPaise?}`; runs persisted in `ledger_invariant_runs` with jsonb results; dashboard reads `latestInvariantRun`.
- **Parameterise.** Checks 1-3 are generic (balance, hash chain); 4-8 are fee-domain SQL (invoices, payments, receipts, intents). Define a `Check` interface and register per-app checks; add a runner that pages on failure (nothing pages today).
- **Gotchas.** `checkHashChain` loads every event and posting for the school into memory (fine at 10k events, not at the PRD's 500k payments/day); needs keyset pagination. A hash-chain failure is documented as "a security incident, not a bug". Dashboard "Ledger integrity: Verified" depends on a run having been executed (the seed runs one).
- **Tests.** Clean ledger passes; direct `UPDATE` of an event amount fails `hash_chain` ("altered in place"); deleted credit posting fails `balanced_postings` and `global_balance`.

### audit-hash-chain
- **Interface.** `recordAudit(session|null, {schoolId, entity, entityId, action, before?, after?, reason?, ip?}, tx?)` -> `{id, seq, hash}`; `verifyAuditChain(schoolId, since?)` -> `{valid, checked, brokenAtSeq?, reason?}`; `auditTrailFor(entity, entityId, limit)`; `AuditReasonRequiredError`; `REASON_REQUIRED` set of 13 actions. There is deliberately no delete function.
- **Deps.** drizzle, node:crypto. Table `audit_events` (UNIQUE `(school_id, seq)`).
- **Parameterise.** Tenant key generic; `REASON_REQUIRED` as config; add retry/lock; hash coverage for `actorRole`, `actorIsAgent`, `ip`.
- **Gotchas.** (a) The comment says a concurrent loser "fails and retries" but **no retry exists**. (b) `UNIQUE(school_id, seq)` does not constrain rows where `school_id IS NULL` (NULLs are distinct in Postgres), so the null-tenant chain can fork. (c) Append-only is enforced only by the absence of a delete function; no trigger, no revoke, so anyone with DB access can edit (the chain makes that *detectable*, which is the stated goal). (d) `offerRelief` calls `recordAudit(null, {schoolId: ''...})`, creating a bogus chain for the empty string; `openHardshipCase` writes its audit row outside any transaction with a null actor (violates CLAUDE.md rule 3). (e) Verification reads the entire chain.
- **Tests.** Exercised indirectly by every `postEvent`; `verifyAuditChain` has no test despite CLAUDE.md claiming an append-only test.

### rbac-permission-matrix
- **Interface.** `ROLES` (25), `ROLE_PERMISSIONS: Record<Role, Permission[]>`, `can`, `requirePermission`, `AccessDeniedError`, `canReadField`, `maskRecord(session, record, fieldMap)`, `visibleSchoolIds`, `isClassroomFacingRole`, `roleLabel`, `MFA_REQUIRED_ROLES`, `SENSITIVE_FIELDS`, `AGENT_FORBIDDEN_PERMISSIONS`, types `Session`, `Role`, `Permission`.
- **Parameterise.** Turn the hard-coded role table into a registry object passed to `createRbac({roles, permissions, sensitiveFields, agentForbidden})`; keep wildcard matching, deny-beats-grant, agent ceiling and explicit-null masking as the kernel.
- **Gotchas.** (a) `group_admin: ['*']` bypasses even field classes. (b) `accountant` holds `fees.*` which matches `fees.waive`/`fees.refund` (only the agent ceiling blocks them; dual-approval is not modelled in `can`). (c) Wildcard `matches` is prefix-based on `domain.` so `fees.*` also matches `fees.x.y`; fine but undocumented. (d) Roles are stored as free `varchar(48)` and cast `as Role` in session.ts with no runtime validation. (e) Nothing is tested.
- **Tests.** None (CLAUDE.md claims a permission fuzz; it does not exist).

### hierarchical-tenancy-model
- **Interface.** Tables `groups`, `schools`, `academic_years` (+`lockedAt`), role rows scoped by `user_roles.school_id` (null = group-wide), `visibleSchoolIds(session, groupSchoolIds)`, `getGroupSchoolIds`, `getActiveSchool`. Rule: every query filters by session-derived `schoolId` and by `academicYearId`.
- **Parameterise.** Generic `org -> site -> period`; add RLS (`SET app.tenant_id` per request + policies) so isolation is not one forgotten `WHERE` away.
- **Gotchas.** Never enforced at DB level; `visibleSchoolIds` is unused by any caller; `getActiveSchool` for group roles picks an arbitrary first school (no `ORDER BY`); `reconciliationStatus` counts `gateway_webhooks` globally (no school column), a cross-tenant aggregate leak; locked years are not enforced by code I could find. A tenancy fuzz test is promised and absent.
- **Tests.** None.

### demo-actor-session
- **Interface.** `getSession()`, `listActors()`, `setActor(userId)`, `getActiveSchool(session)`, `getGroupSchoolIds(session)`; cookie `sahayak_actor`; `POST /api/actor` (303 back to referer).
- **What to keep.** The `Session` shape, per-request `WeakMap` memoisation, and the idea of a **role switcher built from real seeded users** so demos exercise real permission paths. Replace everything else with real auth (OTP/JWT/session store).
- **Gotchas.** Raw unsigned user id as the credential; fallback to first principal; no CSRF on `/api/actor`; the shell renders the switcher for everyone. Must be gated behind a `DEMO_MODE` env var in any Foundry version.
- **Tests.** None.

### dual-driver-postgres-client
- **Interface.** `db`, `Database` type, `isManagedPostgres`, `PGLITE_DIR`, `schema`; `migrate.ts` runs the right migrator; env `DATABASE_URL`, `DATABASE_SSL=require`, `DATABASE_POOL_MAX` (default 10, `idleTimeoutMillis 30000`, `connectionTimeoutMillis 10000`), `PGLITE_DIR` (default `.data/pglite`). `drizzle.config.ts` switches `dbCredentials` the same way.
- **Parameterise.** App name in the `globalThis` cache keys (`__sahayakDb`), schema import, pool sizes; add `queryRows()` to hide the array-vs-`{rows}` difference; **fail fast in production when `DATABASE_URL` is absent** (today it silently uses ephemeral PGlite).
- **Gotchas.** `rejectUnauthorized:false` when `DATABASE_SSL=require` (documented trade-off, MITM-able); the `pg` path is not exercised by any test in the repo; transactions typed loosely (`Tx = Parameters<...>`).
- **Tests.** The PGlite path is exercised by all 15 cases and the seed; `pg` path none.

### drizzle-schema-helpers
- **Interface.** `money(name)` (bigint number mode), `ts`, `createdAt`, `updatedAt` (app-bumped, "not a trigger"), `deletedAt`, `flag`, `id()` (varchar 32 PK), `ref(name)`, `json<T>()`. Barrel `index.ts` with a file map comment.
- **Parameterise.** Currency/unit suffix, id width and generator; optional FK-aware `ref()`.
- **Gotchas.** `ref()` carries no FK, so most relationships are unenforced; `bigint number` mode is safe only to 2^53; enums are not DB-enforced.
- **Tests.** Used by 143 migrated tables.

### ulid-id-kit
- **Interface.** `newId()` (26-char Crockford ULID: 10 time + 16 random), `newPrefixedId(prefix)`, `newPublicCode(len=12)`, `newCorrelationId()` (UUID), `deterministicId(seed)` (SHA-256 -> base32, 26 chars).
- **Gotchas.** Not monotonic within the same millisecond (random tail only); `deterministicId` must never be used on a write path (documented); no unit tests.

### money-paise-kit
- **Interface.** `Paise` type (plain `number` alias; "branded" comment is aspirational), `toPaise`, `toRupees`, `formatINR(paise,{precise})`, `formatINRCompact` (L/Cr/k), `formatCount`, `parseRupeeInput` (null on bad input), `splitPaise`, `allocateProportionally` (largest-remainder), `applyBasisPoints`, `percentToBp`, `bpToPercent`.
- **Parameterise.** Currency, locale and compact scale table (INR lakh/crore -> K/M/B for others).
- **Gotchas.** `toPaise` multiplies a float (`Math.round(rupees*100)`); `formatINRCompact` mixes `k` lowercase with `L`/`Cr`; display functions rely on `Intl` data (full ICU needed in minimal containers).
- **Tests.** `splitPaise` and `allocateProportionally` only.

### ist-datetime-kit
- **Interface.** `formatDate` (DD/MM/YYYY IST), `formatDateMedium`, `formatDayMonth`, `formatTime`, `formatDateTime`, `formatWeekday`, `formatMonthYear`, `formatMinutes`, `formatRelative`, `daysBetween` (calendar days in IST), `startOfDayIST`, `addDays`, `isWithinQuietHours(at, startMin, endMin)` (wraps midnight), `academicYearLabel` (Apr-Mar -> "2026-27"), `formatDuration`.
- **Parameterise.** Time zone, fixed offset (IST has no DST so `5.5h` constant is correct only there), fiscal-year start month.
- **Tests.** Indirect only (`daysBetween` via late-fee cases).

### utils-kit
- **Interface.** `cn` (clsx + tailwind-merge), `clamp`, `percent`, `formatPercent`, `groupBy`, `sum`, `median`, `percentile` (linear interpolation), `initials`, `stableIndex`, `pluralize`, `truncate`, `maskIdentifier(value, visible=4)`, `formatPhone` (+91 xxxxx xxxxx), `greetingName` (honorific-aware).
- **Gotchas.** `formatPhone`/honorific list are India-specific; no tests.

### late-fee-engine
- **Interface.** `computeLateFee({rule, outstandingPaise, dueOn, asOf, hasOpenHardshipCase, isExemptHead})` -> `{amountPaise, daysOverdue, explanation, suppressedByHardship}` (pure; modes flat/per_day/percent(bp)/slab, grace, cap); `applyLateFees({schoolId, academicYearId, asOf, actor})` idempotent via `latefee:<invoice>:<day>`; `familiesWithOpenHardship`.
- **Parameterise.** Rename hardship pause to a generic `dunningPause` predicate; school -> tenant.
- **Gotchas.** `applyLateFees` posts a *new* event per invoice per day (key `latefee:<invoiceId>:<YYYY-MM-DD>`), while `computeLateFee` in `per_day` mode returns `perDayPaise * daysOverdue`, the cumulative amount to date, and `applyLateFees` never subtracts late fees already posted. Run daily, day N charges N days' worth on top of the earlier days' charges (verified by reading the code, not executed; untested). Late-fee waiver recipe unused. Explanation text shown to the parent is a good pattern.
- **Tests.** 3 pure-function cases (accrual after grace, hardship stops accrual, cap). `applyLateFees` untested.

### hardship-case-workflow
- **Interface.** `openHardshipCase`, `offerRelief`, `exportDefaulterList({schoolId, academicYearId, session})`, `hardship_cases` (status open/plan_offered/plan_active/resolved/declined/lapsed; relief kinds; `lateFeePausedAt`).
- **Reusable idea.** Dunning that routes to a human handler and pauses penalties, plus a permission-gated, audited export of "who owes". Domain-specific otherwise.
- **Gotchas.** Audit calls not transactional; `offerRelief` uses empty `schoolId`; no status transitions beyond open/plan_offered.
- **Tests.** None for these functions.

### reconciliation-exception-queue
- **Interface.** Tables `settlement_batches`, `settlement_rows` (match method enum), `reconciliation_exceptions` (8 kinds, sev1-3, `suggestedResolution`, resolved fields); reads `reconciliationStatus` (auto-match %, webhook replay stats, open exceptions), `receiptSlaStats` (p50/p95/p99, breach rate via `percentile_disc`), `agingBuckets`, `collectionByHead`, `collectionCurve`, `realisationByClass`, `recentPayments`, `paymentChannelMix`, `familiesWithDues`; page `fees/reconciliation/page.tsx`.
- **Gotchas.** There is **no ingestion or matching engine**; the seed fabricates 220 settlement rows, three sample exceptions (including narrative text claiming the watchdog resolved one) and webhook replay counts. Treat the screen as a UI spec. `reconciliationStatus` webhook counts are global.
- **Tests.** None.

### statutory-sequential-numbering
- **Interface.** Pattern: unique `(tenant, number)` indexes on invoices, receipts, certificates (`(school, kind, serial)`); number format `<schoolCode>/RCT/<yearLabel>/<5-digit seq>`.
- **Gotchas.** Implementation is `count(*)+1` inside `issueReceipt` ("under real concurrency this needs a sequence or advisory lock"); a race fails on the unique index (loud, safe) but the failing payment path has no retry, which in a payments flow means a debited customer with no receipt. Foundry should provide `nextNumber(tenant, series, period)` backed by a counter row with `FOR UPDATE` and gap-audit support (statutory gaps are "an audit finding").
- **Tests.** Number format regex only.

### railway-standalone-docker-deploy
- **Interface.** Multi-stage Dockerfile (deps/builder/runner), `output: 'standalone'`, `railway.toml` (Dockerfile builder, healthcheck, restart policy, `preDeployCommand` migrate), DEPLOYMENT.md checklist (link Postgres, `DATABASE_SSL`, pool max, seeding warning, scaling notes).
- **Deps.** Railway; env `DATABASE_URL`, `DATABASE_SSL`, `DATABASE_POOL_MAX`, `NODE_ENV`, `PORT`, `HOSTNAME`.
- **Parameterise.** App name, migration command, extra runtime packages to copy into the runner, pnpm version pin (also add `packageManager` to package.json), health path.
- **Gotchas.** Runner copies only `tsx`, `drizzle-orm`, `pg` into `node_modules`; any new import in `src/db/migrate.ts` chain must be added there or the pre-deploy fails. Never add a Nixpacks build command. Build cannot touch the DB.
- **Tests.** None; never exercised in the repo.

### db-health-endpoint
- **Interface.** `GET /api/health` -> 200 `{status:'ok', database, latencyMs, uptimeSec}` / 503 `{status:'degraded', database:'unreachable', error}`; used by Railway and by Docker `HEALTHCHECK`.
- **Gotchas.** Returns the raw error message (information disclosure); no readiness vs liveness split; no timeout on the probe query.

### security-headers-policy
- **Interface.** `headers()` in `next.config.ts` (see Deploy), per-route override for the public verify page.
- **Parameterise.** Camera/mic/geolocation permissions, framing policy, add CSP/HSTS.
- **Gotchas.** `microphone=(self)` and `geolocation=(self)` are granted for planned voice and bus features, not for the current UI.

### deterministic-seed-framework
- **Interface.** `makeRng(seed)` (Mulberry32: `next, int, chance, pick, weighted, shuffle, normal`), `insertChunked(rows, size, fn)`, `SeedContext`, orchestrator `seed/index.ts` (truncate all tables, `seedCore`, discover `seed<Module>` exports in order), a shared hidden latent variable (`reliability`) that every domain seeder reuses so risk models have a real signal, fixed `SEED_NOW`.
- **Parameterise.** Corpus (names/localities), campuses, `DOMAIN_ORDER`, truncate guard (refuse unless `ALLOW_SEED_RESET=1` or non-production).
- **Gotchas.** `TRUNCATE ... CASCADE` has no guard; dashboard pages hard-code `AS_OF = 2026-08-14` to match the seed; seed is ~90 s.
- **Tests.** Seed ends with the invariant check; no test asserts on specific seeded ids despite the comment.

### vitest-pglite-harness
- **Interface.** `vitest.config.mts` (env, globalSetup, no file parallelism, alias), `global-setup.ts` (rm dir, mkdir, migrate once), `createSchoolFixture()`.
- **Gotchas.** Serial files only; fixture covers only tenancy and enrolment; test DB is a real Postgres dialect so SQL features (`percentile_disc`, `filter`) are genuinely exercised.

### outbox-event-bus-schema
- **Interface.** `domain_events(type, payload, correlationId, occurredAt, deliveredAt, attempts)`, `webhook_subscriptions(schoolId, url, eventTypes, secret, active)`. No code writes or reads either.
- **Gotchas.** `secret` stored as plain text; needs signer, dispatcher with backoff, DLQ, and an `INSERT` inside the same tx as the change (transactional outbox).

### attention-budget-notification-ledger
- **Interface (schema).** Tiers `emergency > transactional > actionable > informational`, nine categories, per-school `attention_policies` (daily cap default 4, max 8; quiet hours 21:00-07:00 as minutes; digest 17:30; mute-risk read-rate bp), per-family-per-day `attention_budgets`, `attention_spend` debit lines with outcomes (`delivered|deferred_to_digest|suppressed_quiet_hours|suppressed_preference|failed`), `notification_preferences`, `messages` (+impact preview json), `message_deliveries` (cost per message), `digests`, `communication_boundaries`.
- **What is real.** Only `isWithinQuietHours`. The dispatcher `src/server/comms/attention.ts` ("the only door") **does not exist**.
- **Parameterise.** family -> recipient; categories and tiers as config; implement dispatch(), digest batcher, pre-send impact preview.
- **Tests.** None.

### whatsapp-voice-surface-schema
- **Interface (schema).** `whatsapp_sessions` (flow enum of 12 flows, `context` json, `stepUpVerifiedAt`, expiry), `whatsapp_events`, `voice_interactions` (ASR/intent confidences, `authorizedStudentIds`, `refused`, latency), `conversations`/`conversation_messages` (internal notes flag, voice link, SLA `firstResponseMs`).
- **Gotchas.** Stateful-flow session per `(school, phone)`; refusal must not disclose that another child exists; no BSP or ASR integration chosen (PRD open question Q2).

### consent-vault-access-log
- **Interface (schema).** `consent_records` (12 purposes, versioned by supersede, verification method, policy version), `data_access_log` (role-aggregated for parents, user id internal), `erasure_requests` (dual approval + retention exceptions), `retention_policies` (statutory minimums).
- **Parameterise.** Purposes and policy texts per product; implement withdrawal propagation (<1 h acceptance) in the same transaction as denormalised flags.
- **Tests.** None.

### verifiable-credential-qr
- **Interface (schema).** `credentials(publicId unique, payloadHash, signature, keyId, algorithm 'hmac-sha256-v1', publicSummary, revokedAt, supersededBy, verifyCount)`; `newPublicCode()` for the QR code; `/verify` framing override.
- **Gotchas.** No signing or verification code; HMAC is symmetric, so "anyone can verify without the school" actually requires asymmetric signatures (Ed25519) or a server-side verify page; keep verify page to validity only.

### config-driven-compliance-schema
- **Interface (schema).** Versioned `compliance_schemas.fields[]` (key, required, type, `pattern`, `maxLength`, `enum`, `sourcePath`), `compliance_exports` with row-level `errors[{row, field, message, fix}]` and status machine, `apaar_records` with a fixed blocker taxonomy mapped to a required action, readiness snapshots with deadline countdown, `inspection_templates/runs` with gap list, `compliance_alerts` (90/60/30/7).
- **Reusable idea.** "Validation rules as data, errors that name the fix", for any regulated export. No validator exists.

### import-dry-run-and-open-export
- **Interface (schema).** `migration_jobs` (status machine uploaded -> committed/rolled_back, `columnMappings` with confidence, `dryRun {willCreate, willMerge, willSkip}`, `anomalies[row,...]`, `rollbackAvailableUntil`), `data_exports` (scope, `schemaVersion`, documents flag, SLA < 4 h).
- **Gotchas.** Pure schema; the dry-run diff, mapper and rollback are unbuilt.

### ai-guardrails-copilot-governance
- **Interface.** `AGENT_FORBIDDEN_PERMISSIONS`, `Session.isAgent`, `audit_events.actor_is_agent`, `copilot_sessions/turns` (write preview + confirm + refusal), `model_cards`, `ai_usage` (budget throttle), explainable score tables.
- **Parameterise.** Provider-agnostic: add a `generate()` wrapper that checks `ai_usage` budget, logs prompt/response, falls back to manual, and a confirm-before-write tool executor.
- **Gotchas.** The ceiling only blocks the listed permissions; every other permission is inherited from the user.

### explainable-scores-and-benchmarks
- **Interface (schema).** `ScoreFactor{key,label,contribution,direction,evidence}` with factors summing to the score; `horizonDays` and `modelVersion` on every score; `actualOutcome` for calibration; six-pillar `operating_scores`; benchmark cohorts guarded by k >= 20 and recorded Laplace `noiseEpsilon`; `interventions` tracked to outcome.
- **Gotchas.** The k-anonymity floor is claimed "enforced at computation time ... a test asserts it": neither the writer nor the test exists.

### offline-lamport-attendance-columns
- **Interface (schema).** `attendance_records(deviceId, lamport, syncedAt, source, unique(enrolmentId, onDate, periodNo))`. Intent: CRDT-style last-writer-wins by Lamport clock, teacher source of truth.
- **Gotchas.** No sync endpoint or client; unique key with nullable `period_no` does not dedupe daily rows (NULLs distinct); needs a merge function and tests.

### sensitive-case-register
- **Interface (schema).** `incidents` (category, committee ownership, statutory due date, sealed parties for POSH/POCSO), `incident_access_log` (every view/edit/export with purpose), `anonymous_reports` (claim-token SHA-256, day-precision date, coarse reporter kind, reply readable by token).
- **Reusable idea.** Need-to-know register with view logging and technically-preserved anonymity (whistleblower/HR/security-incident tools).

### custom-fields-eav
- **Interface (schema).** `custom_field_defs(entity, key, type, options, required, visibleToRoles)` + `custom_field_values(defId, entityId, value text)` unique per def+entity.
- **Gotchas.** Values are `text` (no typing/validation layer), no index for filtering, role visibility array is separate from RBAC field classes.

### soft-delete-recycle-bin
- **Interface.** `deletedAt()` column helper on families, persons, enrolments, documents, staff; `recycle_bin(snapshot, purgeAfter, restoredAt)`.
- **Gotchas.** No code performs soft delete, restore or purge; queries must remember `isNull(deletedAt)`: `schoolHeadcount`, `familyGraph`, `sectionRoster` and `classStrength` filter deleted enrolments, `apaarCoverage` does not, and no query filters deleted `persons`.

### document-vault-expiry-alerts
- **Interface (schema).** `documents(ownerType, ownerId, kind, storageKey, expiresOn, verifiedBy)`, `compliance_alerts(subjectType, subjectId, thresholdDays, ownerUserId, sentAt, acknowledgedAt)` unique per threshold.
- **Gotchas.** No storage adapter (S3/R2) or alert scheduler; `sizeBytes` is `integer` (4 GB cap).

### household-person-enrolment-model
- **Interface.** Entities `families`, `persons`, `family_members`, `enrolments`; `familyGraph(familyId)`, `sectionRoster`, `schoolHeadcount`, `classStrength`, `apaarCoverage` in `students/queries.ts`.
- **Reusable idea.** Household as the account object; a person persists while each participation (enrolment/membership/subscription) is a per-period row, so history is append-only.
- **Gotchas.** `familyGraph` has no tenant/permission parameter; `deletedAt` filter inconsistencies; used by fixtures and seed so maturity is moderate.

### k12-school-domain-schema
- **Interface.** ~100 tables across admissions (pipeline, seat inventory, RTE lottery, waitlist), academics (attendance, timetable, exams, marks + revisions, item bank, HPC), safety (transport, boarding events, pickup, visitors, health), compliance, intelligence.
- **Value.** Strong head start for any school/edu product; zero logic behind it except fees.

### permission-filtered-app-shell
- **Interface.** `NAV: NavGroup[]` with `permission` per item (+`prd` provenance), server layout filtering by `can()`, `AppShell` client component (sidebar, top bar, actor switcher, external surfaces), `EXTERNAL_SURFACES`.
- **Parameterise.** Nav config, brand, actor switcher behind a demo flag.
- **Gotchas.** Nav filtering is cosmetic; routes still need `requirePermission` (only 3 pages call it, and the dashboard uses `can/canReadField` branching).

### claude-md-nonnegotiables-template
- **Content.** Stack line, "one database two drivers" rule, numbered non-negotiables, layout map, data-access rules, UI conventions, chart rules, testing priority order, commit style, auto-managed Next.js agent-rules block.
- **Parameterise.** Replace domain rules; keep the shape (invariants as defects, not preferences).
- **Gotchas.** The doc over-claims (see Risks): a Foundry template should list only rules a test or lint enforces, and mark the rest as "convention".

### prd-requirement-id-template
- **Content.** PRD with id'd requirements, priorities, acceptance criteria that become test names, per-feature novelty/why/how/metric blocks, non-goals, phased roadmap with exit thresholds, risks, open questions with owners; README with an honest "built vs schema-only" table.
- **Gotchas.** 107 KB single file; consider splitting per module.

### ui-primitives-token-driven
- **Interface.** `Card, CardHeader, CardBody, CardFooter, Button (primary|secondary|ghost|danger|quiet; sm|md|lg), IconButton, Badge, StatusPill, Tone, TableWrap, Table, Th, Td, Tr, PageHeader, EmptyState, Field, FieldGrid, Meter, Avatar, Hint, Note, Divider`. Token utilities only, no raw colours.
- **Note.** Not deeply reviewed in this lens; the experience lens owns it.

### svg-chart-kit-a11y
- **Interface.** `'use client'` hand-built SVG: `ChartFrame (tableView), BarChart, ColumnChart, LineChart, Sparkline, StatTile, HeroFigure, Heatmap, Funnel, DistributionStrip`; `palette.ts` (non-client): `seriesColor(i)` clamps at 8, `seqColor`, `STATUS_COLORS`, `ChartDatum`, `ValueFormat` tokens (`number|inr|inrCompact|percent|decimal`).
- **Rules enforced by components.** One axis, fixed slot order, legend at >=2 series, table view on every chart, thin marks.
- **Gotchas.** INR formats are hard-wired through `ValueFormat`; hues were validated against this app's two surfaces only. Not deeply reviewed here.

### design-tokens-light-dark
- **Interface.** `:root` and `:root[data-theme='dark']` custom properties (surfaces, ink, lines, brand, status good/warning/serious/critical with soft/ink variants, chart grid/axis, series-1..8, seq-100..700, div-neg/mid/pos, shadows) aliased in `@theme` as `--color-*`; `@custom-variant dark`; head script stamps `data-theme` before first paint (localStorage key `sahayak-theme`, falls back to `prefers-color-scheme`); Indic-script-aware system font stack; `.scroll-x` utility.
- **Gotchas.** Storage key and `Sahayak` name hard-coded; `themeColor` meta in `layout.tsx`.

## Not reusable

- **K-12 and India-specific domain logic:** APAAR/UDISE+/LOC blockers, RTE lottery/quota/reimbursement, NEP HPC, TC/bonafide, fee-head categories (tuition, transport GST 5%), POSH/POCSO committees, 25 school roles and their permission sets, lakh/crore compact formats as defaults, the Indian name/locality corpus in the seed, `cityTier`/`feeBand` benchmarking cohorts.
- **The ledger's chart of accounts and recipes** (fee receivable, RTE receivable, concession expense...): the engine is reusable, the account set is not.
- **Hardship pathway policy** (compassionate collections): a product stance for school fees; only the "pause penalties + route to human + gated export" pattern generalises.
- **Seed content** (`CAMPUSES`, `DESIGNATIONS`, `SUBJECT_POOL`, named demo users) and `AS_OF` constants in pages.
- **Provably-fair RTE lottery** (`lottery_draws` with published seed, `sha256-fisher-yates-v1`): neat but schema-only and narrow; keep as a pattern note.
- **Demo-only identity** (`sahayak_actor` cookie, default-principal fallback).
- **Schema-only domain tables** whose behaviour is undefined (timetable solver, transport telematics, library, hostel, HR/payroll, finance).

## Risks and secrets hygiene

**Secrets.** None committed. `.gitignore` excludes `.env` and `.env*.local`. `.env.example` contains only commented placeholders, including a dummy `postgresql://user:pass@host:5432/railway` pattern (not a credential). A regex sweep of tracked files (private keys, `sk_*`, AWS ids, URL-embedded passwords, `api_key=` literals) found nothing real. Seed phone numbers and UDISE/affiliation numbers are synthetic. `secrets_found` is therefore empty.

**Security risks (all verified by reading).**
1. **Authentication bypass.** Unsigned user-id cookie; unauthenticated `POST /api/actor`; default fallback to a principal. Deploying this app as-is exposes every role and all (synthetic) child data. `public/robots.txt` is just `User-agent: *` (nothing disallowed).
2. **Tenant isolation is application-level only**; no RLS, no DB roles; `visibleSchoolIds` and `maskRecord` are dead code; some reads take bare ids (`familyGraph`) or aggregate globally (`reconciliationStatus` webhooks).
3. **Webhook intake has no signature verification** and no route; `signatureValid` defaults to true.
4. **`DATABASE_SSL=require` disables certificate verification** (`rejectUnauthorized:false`).
5. **Silent data loss path.** Missing `DATABASE_URL` in production falls back to ephemeral PGlite instead of failing.
6. **Destructive seed with no guard** (`TRUNCATE ... CASCADE` of all tables).
7. **PII at rest:** `persons.aadhaarEnc` is described as field-level encrypted but no encryption code exists; `webhook_subscriptions.secret` plain text.
8. **No rate limiting, CSRF handling, input validation (zod unused), CSP or HSTS.** Health endpoint echoes raw DB error text.
9. **Audit/ledger integrity caveats**: null-tenant audit chain not unique-constrained; no retry on sequence races; hash does not cover dims, payload, actor, reason; append-only is not enforced in the database; chain verification is O(n) in memory.

**Correctness risks in the money path.** Non-transactional `confirmPayment`; receipt SLA computed from a caller-supplied timestamp (understates breaches for watchdog recoveries); check-then-insert races in `initiatePayment`, `ingestWebhook`, `issueReceipt`; `planAllocation` assigns the wrong fee head to every line; per-day late-fee mode likely double-charges when run daily; 7 of 11 posting recipes untested.

**Docs vs reality (trust calibration).** CLAUDE.md/README/schema comments assert: a tenancy fuzz test, a permission fuzz test, an audit append-only test, a k-anonymity writer + test, `src/server/comms/attention.ts` as "the only door", and a `src/server/ledger/watchdog.ts` (the watchdog is actually in `payments.ts`). None of these exist. `README` "Status" table is accurate about what is schema-only; the engineering-conventions text is aspirational. Dashboard "Ledger integrity: Verified" and the reconciliation page's exceptions come from seeded data, not live jobs.

**Operational risks.** No CI, no linter (`next lint` with no eslint), no error tracking or logging, no backups configured, single migration without down path, unverified `pg` path, unverified Docker build, `playwright-core` unused.

## Coverage

**Read in full:** `CLAUDE.md`, `README.md`, `DEPLOYMENT.md`, `PRD.md` (all 1,205 lines), `package.json`, `.env.example`, `.gitignore`, `railway.toml`, `Dockerfile`, `next.config.ts`, `drizzle.config.ts`, `vitest.config.mts`, `tsconfig.json`, `postcss.config.mjs`, `public/robots.txt`, `drizzle/meta/_journal.json`, `src/db/{client,migrate}.ts`, `src/db/schema/{_helpers,index,core,fees,comms,compliance,intelligence}.ts`, `src/db/seed/{index,context}.ts`, `src/server/{session,rbac/index,audit/index,students/queries}.ts`, `src/server/ledger/{engine,payments,hardship,invariants,queries,engine.test}.ts`, `src/lib/{money,id,datetime,utils}.ts`, `src/test/{fixtures,global-setup}.ts`, `src/app/{layout,page}.tsx`, `src/app/(app)/layout.tsx`, `src/app/api/{actor,health}/route.ts`, `src/components/layout/nav.ts`.

**Read in part:** `src/db/schema/{academics,admissions,safety}.ts` (headers, table lists, and the attendance, mark revision, lottery, incident, anonymous report and boarding tables); `src/db/seed/core.ts` (lines 1-200 and 556-626); `src/server/ledger/seed.ts` (1-120 and 700-834; the middle that raises charges and payments was skimmed via its header comment only); `src/app/(app)/dashboard/page.tsx` (1-120), `fees/page.tsx` (120-210), `fees/reconciliation/page.tsx` (1-70); `src/components/layout/shell.tsx` (1-40); `src/components/ui/index.tsx` and `src/components/charts/index.tsx` (export lists, headers, button variants); `src/components/charts/palette.ts` (1-72); `src/app/globals.css` (1-135, 168-225).

**Skipped, with reasons:** `pnpm-lock.yaml` (queried for resolved versions only), `drizzle/0000_nervous_jane_foster.sql` and `drizzle/meta/0000_snapshot.json` (generated; counted tables/indexes/FKs/triggers by grep, read first lines), remaining bodies of chart/ui components and pages (visual lens), `.git` history (single shallow commit).

**Directory sweep** (`git ls-files | cut -d/ -f1-3 | sort | uniq -c`): `src/db/schema` (10 files) covered; `src/server/ledger` (7) covered; `src/app/(app)` (4) covered; `src/db/seed` (3) covered; `src/components/{layout,charts}` (2 each) covered; `src/app/api` (2) covered; `src/components/ui`, `src/server/{students,rbac,audit}`, `src/lib`, `src/test`, `drizzle/`, and all root files covered or named above. No `tools/`, `architecture/`, `docs/`, `.github/`, `scripts/` directories and no AGENTS.md, gemini.md, findings.md, progress.md, task_plan.md, WORK_LOG.md, TODO.md exist in this repo. Nothing was executed (no install, typecheck, tests, build or seed).
