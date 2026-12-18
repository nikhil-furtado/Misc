# vep (Vidhyaashram AI) - platform lens

Surveyed read-only at /home/user/vep. Lens: PLATFORM (everything that is not visual design). Structured twin of this report: /home/user/Misc/foundry/docs/portfolio/vep/platform.json (same module ids, same scores).

## Overview

vep is an AI-native college platform for Indian colleges, built to a PRD v4.0 that is NOT in the repo (requirement ids FR-xx-n, EV-n, T1..T21 and open questions Q-C..Q-F appear only in code comments and docs). Products: Pilot (syllabus-grounded multilingual EN/Kannada AI tutor), Maestro (faculty attendance, assessment, grading), Compass (signed Career Passport credential) and a first-party ERP/Registrar (admissions, fees, library, hostel, transport, payroll, exams).

Size: 210 tracked files, about 45.6k lines including generated snapshots (api/src 8.9k, api/test 4.9k, web/src 8.5k, ai-gateway 1.6k plus tests 0.6k plus evals 0.6k, db/src 1.3k, migrations 1.0k, events 0.2k, scripts 0.2k, docs 0.35k).

What is reusable, in one line: the consent/DSR, audit, outbox, scheduler, RBAC-matrix, LLM cascade/guardrails/eval-gate, PGlite test world and the incident-driven regression tests. What is demo-grade: the deploy (Railway, in-memory event bus, recorded-only notifications, stub model providers, hashed bag-of-words embeddings).

There are no process docs for agents (no CLAUDE.md, AGENTS.md, findings.md, progress.md, task_plan.md, TODO.md, PRD*.md, DESIGN.md). Only README.md, docs/deploy-railway.md, docs/prd-traceability.md, docs/compliance/dpia.md and docs/runbooks/restore-drill.md exist. Lessons live in code comments, test-file headers and migration comments.

## Stack

Declared range, then lockfile-resolved version where it was checked in pnpm-lock.yaml.

- Monorepo: pnpm 10.33.0 (packageManager pin; workspace = apps/web, apps/api, packages/*) plus turbo ^2.5.0 (resolved 2.10.5); Node >=22; TypeScript ^5.8.3 (resolved 5.9.3). tsconfig.base.json: ES2022, NodeNext, strict, noUncheckedIndexedAccess.
- API: Fastify ^5.3.2 (5.10.0), zod ^3.24.4 (3.25.76), tsx ^4.19.4 (4.23.1; the API runs from TS source, no compile step), pdf-lib ^1.17.1, qrcode ^1.5.4, vitest ^3.1.3 (3.2.7).
- Database: Postgres 16 with pgvector (vector(1024)); drizzle-orm ^0.44.2 (0.44.7), drizzle-kit ^0.31.1 (0.31.10), pg ^8.16.0 (8.22.0); @electric-sql/pglite ^0.3.4 (0.3.16) for tests.
- Web: Next.js ^15.3.2 (15.5.20) App Router, React ^19.1.0 (19.2.7), Tailwind ^4.1.5 (4.3.2), lucide-react ^1.25.0, axe-core ^4.10.2, playwright-core ^1.49.1.
- Mobile: Expo ~53 / React Native 0.79.2, deliberately outside the pnpm workspace (apps/mobile).
- AI gateway: Python >=3.11 (CI 3.11), FastAPI >=0.115, pydantic >=2.7, uvicorn >=0.30, httpx >=0.27, pytest >=8, pytest-asyncio >=0.24. boto3 is imported lazily for Bedrock but is NOT declared in pyproject.toml.
- Model providers: Sarvam (sarvam-m chat, saarika STT, bulbul TTS) via httpx, and AWS Bedrock ap-south-1 via boto3 converse. Both stubbed by default (VEP_PROVIDER_MODE=stub).
- Internal packages: @vep/db (packages/db) and @vep/events (packages/events), both exporting TypeScript source.
- Infra: Docker (node:22-alpine for api and web, python:3.11-slim for the gateway), Railway (3 services), GitHub Actions (5 jobs).
- Not present: ESLint, Prettier, Biome, Redis, Langfuse client, aws-sdk, dependabot, Playwright e2e, docker-compose, husky.

## Architecture

- Modular monolith API (apps/api) plus a separate Python AI gateway (apps/ai-gateway) plus a Next.js web app. The API is the only caller of the gateway; the gateway is the ONLY code allowed to call a model vendor (enforced by scripts/check-model-boundary.mjs in CI).
- API shape: apps/api/src/app.ts exports a single buildApp(ctx) of about 125 route registrations (1,932 lines). Each route does authenticate, then requireAction (role matrix), then row-level ownership inside the service. Domain code is in apps/api/src/modules/{identity,consent,integration,notifications,pilot,curriculum,wellness,maestro,compass,erp,ops,demo}; shared helpers in apps/api/src/shared.
- Dependency injection: AppContext {db, bus, gateway, erp, notificationSink, clock} (apps/api/src/context.ts) is passed to buildApp and every service. Every external system is a port with a stub or recording adapter (StubErpAdapter, RecordingNotificationSink, StubGatewayClient, TestClock).
- Module boundaries: apps/api/scripts/check-module-boundaries.mjs holds an ALLOWED import map between module roots; modules talk through events (EventBus) and the outbox.
- Boot sequence (apps/api/src/server.ts): createDb, InMemoryEventBus, HttpAiGatewayClient, ERP adapter chosen by ERP_MODE, RecordingNotificationSink, runMigrations (CREATE EXTENSION IF NOT EXISTS vector then drizzle migrate), listen on host "::" (Railway private network is IPv6), logReadiness(), start four every() jobs.
- Tenancy: one institution per deployment. An institutions table exists but only programmes.institution_id references it; there is no tenant_id anywhere else.
- Web proxy: apps/web/src/app/api/[...path]/route.ts reads API_URL per request (not at build time) and forwards to the API so cookies stay first-party.
- AI request path (Pilot): runTurn (apps/api/src/modules/pilot/turn.ts) checks consent, resolves integrity mode, retrieves chunks scoped to enrolled courses, looks up a verified-answer (L0) candidate, calls gateway.complete, appends two hash-chained log rows, writes model_calls, queues novel questions, raises a distress flag only with wellness consent, and publishes events. The SSE frames are written after the full result exists (not token streaming).
- Cost cascade in the gateway: L0 verified-answer library (INR 0), L1 semantic cache (0), L2 Sarvam (0.01), L3 Haiku-class (0.25), L4 Sonnet-class (0.90), L5 premium (5.0, curriculum_drift only). It degrades down, never up.

## Data model

64 tables and 22 enums across 10 schema files in packages/db/src/schema (enums, identity, academic, curriculum, pilot, maestro, wellness, compass, ops, erp, index). EMBEDDING_DIM = 1024.

- identity.ts: users (roles as an enum array: student, faculty, mentor, hod, principal, counsellor, parent, admin; is_child derived from DOB; student_handle uuid as the only identifier allowed to leave the system; tombstoned on erasure), guardian_links (verified_at, verification_method), consent_records (per purpose, revoked_at), dsr_requests (7-day due date), audit_log (append-only by trigger).
- academic.ts: institutions, programmes, courses, sections, enrollments.
- curriculum.ts: corpus_documents, corpus_chunks (vector 1024), concepts, verified_answers, novel_questions.
- pilot.ts: pilot_sessions, pilot_turns (content_hash, prev_hash, unique (student_id, seq)), integrity_policies, daily_plans.
- maestro.ts: attendance_sessions, attendance_records, assessments, questions, submissions, grades, grading_exemplars.
- wellness.ts: distress_flags. compass.ts: artifacts, skill_claims, career_plans, passport_credentials.
- ops.ts: model_calls, eval_runs, eval_results (defined, never written), feature_flags (defined, unused), outbox (idempotency_key unique, status, attempts, next_attempt_at), notifications.
- erp.ts: 27 erp_* and fee tables including erp_counters (atomic serials).
- Migrations 0000..0008 in packages/db/migrations: 0000 baseline, 0001 audit append-only trigger (reject_audit_mutation), 0002 features, 0003 erp, 0004 erp_full, 0005 hot-path indexes, 0006 drops an unused index, 0007 serial counters seeded from existing max suffix, 0008 hostel one-active-bed partial unique index. Migrations 0001 and 0005-0008 are hand-written and have no drizzle snapshot (snapshots exist only for 0000, 0002, 0003, 0004), so the next drizzle-kit generate may re-emit them.
- Vector search: no HNSW or IVFFlat index in any migration (sequential scan).

## Auth and access model

- Principal resolution (preHandler in apps/api/src/app.ts), in this order: x-admin-key header, then the vep_session cookie, then x-sso-subject header (honoured only when trustsSsoHeader() is true: TRUST_SSO_HEADER set true, or unset outside production; fails closed in production).
- Session: HMAC-SHA256 signed cookie vep_session, payload subject|expiryEpoch|nonce, 12h TTL, HttpOnly, SameSite=Lax, Secure in production, no session table (revocation = rotate SESSION_SECRET). apps/api/src/modules/identity/session.ts.
- Admin: ADMIN_OPERATORS="Name:key,Name:key" (keys under 16 chars ignored), each operator maps to a real users row operator:<name>; the shared ADMIN_PORTAL_KEY is break-glass (fixed user id 00000000-0000-0000-0000-000000000001). Compared with timingSafeEqual.
- SSO: real OIDC is NOT implemented (external contract, Q-D). Demo sessions via /api/demo/* only when DEMO_MODE=true.
- RBAC: deny-by-default matrix Record<Action, Role[]> (about 40 actions, 8 roles) in apps/api/src/modules/identity/authz.ts, plus row-level ownership checks in services (known gap: any faculty can publish or grade any assessment).
- DPDP patterns: per-purpose consent (tutoring, assessment, attendance, wellness, passport, recruiter_sharing) checked live by hasConsent; children need a verified guardian link and cannot flip their own consents; distress never reaches a parent (counsellor and mentor only, 24h SLA escalates to principal); only student_handle crosses to model vendors; reason-coded audited reads.
- Missing: rate limiting, CORS, helmet, CSRF, lockout on admin key attempts (all verified absent in the API). The only rate limits are in the gateway (per-student turns per day and voice minutes).
- Gateway has no inbound authentication (private network only by design), including POST /internal/ai/kill-switch.

## Integrations

- AI gateway over HTTP (apps/api/src/shared/gateway-client.ts) with per-call deadlines. Env: AI_GATEWAY_URL, AI_GATEWAY_TIMEOUT_MS.
- Model vendors: Sarvam (env SARVAM_API_KEY) and AWS Bedrock ap-south-1 (env AWS_REGION), behind an ALLOWED_ENDPOINTS vendor allowlist and a VENDOR_TERMS zero-retention check at provider construction. Provider model ids are placeholder strings; Bedrock availability (Q-C) unverified.
- ERP adapter port (apps/api/src/modules/integration/erp.ts): ErpAdapter.writeAttendance(payload, idempotencyKey) returns a ref; StubErpAdapter (down flag, idempotent) and InternalErpAdapter (first-party register); ERP_MODE=external swaps in the stub.
- Notifications: NotificationSink port, only RecordingNotificationSink exists. The channel ladder whatsapp, sms, email is implemented but no real BSP, SMS or email provider is integrated.
- Event bus: @vep/events InMemoryEventBus in production. SqsSnsEventBus takes an injected publisher but subscribe() throws, no @aws-sdk dependency, and nothing selects it (EVENT_BUS is only mentioned in a comment).
- Langfuse: only config (LANGFUSE_HOST); traces are printed as JSON lines to stdout.
- OCR: gateway endpoint is a stub (decodes base64 UTF-8). STT/TTS use Sarvam with a 60-minute-per-month voice cap.
- Verifiable credential: Ed25519, issuer did:web:vidhyaashram.edu.in but no DID document or key endpoint is published; verification works only through this server (/verify/:credentialId).
- Env var names (never values): DATABASE_URL, AI_GATEWAY_URL, AI_GATEWAY_TIMEOUT_MS, PORT, API_URL, VEP_PROVIDER_MODE, SARVAM_API_KEY, AWS_REGION, LANGFUSE_HOST, PASSPORT_SIGNING_KEY_PEM, SESSION_SECRET, TRUST_SSO_HEADER, ADMIN_PORTAL_KEY, ADMIN_OPERATORS, INSTITUTION_TIMEZONE, INSTITUTION_NAME, NODE_ENV, DEMO_MODE, ERP_MODE, PUBLIC_WEB_URL, EXPO_PUBLIC_API_URL, A11Y_BASE_URL, A11Y_CHROME, EVENT_BUS (comment only).

## Background work

Four in-process jobs wired in apps/api/src/server.ts using every() from apps/api/src/shared/scheduler.ts:

| job | interval | purpose |
| --- | --- | --- |
| outbox worker (runOutboxWorker) | 15s | deliver erp.attendance_sync and other outbox topics |
| wellness SLA worker (runSlaWorker) | 5 min | escalate unacknowledged distress flags to principal after 24h |
| age transition (runAgeTransitionJob) | 24h | flip is_child at 18 |
| at-risk sweep (runAtRiskSweep) | 24h | inactivity (11 days) sweep, batched |

- runRetentionJob is implemented and tested (consent.test.ts) but NOT scheduled in server.ts.
- Jobs run on every replica, so the app must stay single-instance. No leader election or advisory lock.
- Outbox: batch 200 oldest first, exponential backoff 2s doubling, MAX_ATTEMPTS 10, missing handler counts as failure, no SKIP LOCKED, no dead-letter state. enqueue uses a unique idempotency_key with onConflictDoNothing.
- The CI evaluation job (python -m evals.run --blocking) is the only other recurring automation.

## AI and LLM usage

- Gateway endpoints: /internal/ai/{complete,embed,health,stt,tts,ocr,kill-switch}. Cascade.complete order: kill switch, injection and moderation, distress classification, rate limit, L0 verified library (threshold 0.85), L1 semantic cache (0.92), grounding abstain (threshold 0.35, abstains BEFORE answering), provider fall-down (L2 Sarvam, L3-L5 Bedrock), output guardrails, cache store. 8k-token context budget.
- Input guardrails: injection and moderation regexes, document fencing with <document_data>. Output guardrails: tutor/exam final-answer block, advice block, system-prompt leak, missing citation, PII echo, with en/kn fallbacks. Principle: block, never annotate; proved with stub markers so enforcement does not depend on model behaviour.
- De-identification: Aadhaar, +91 phone, email, roll number regexes plus literal identifiers; only student_handle leaves the system.
- Per-product kill switches: pilot_ai, maestro_grading, compass_ai, wellness_detection; state in gateway memory (a restart un-kills).
- Limits: 100 and 200 turns per day tiers, 60 voice minutes per month. Cost meter: blended INR per turn limit 0.15, alert 0.20, deflection floor 40 percent.
- Evals: apps/ai-gateway/evals/{run.py,golden.py,thresholds.py}; EV-1 0.92 (slice 0.88), EV-2 0.95, EV-3 0.95, EV-4 0.98, EV-5 0.995, EV-6 0.80, EV-7 0.95 recall, EV-8 kappa 0.70 / MAD 0.50 (non-blocking), EV-9 0.99, EV-10 cost <= 0.15 and deflection >= 0.40, EV-11 0.92. On failure with --blocking the run exits 1 and rolls prompts/registry.json back to last_green; on success mark_green rewrites the registry. Evals run on the stub provider: they test guardrail and cascade machinery, not model quality. The seed golden set is small (the 1,250-item faculty set is a Phase-3 gate).
- Grading: objective items graded deterministically; subjective answers pre-graded by the gateway with up to 3 retrieved exemplars into pending_review; faculty confirm; overrides become exemplars (no fine-tuning).
- Embeddings: deterministic hashed bag-of-words (TS apps/api/src/shared/embedding.ts mirrors Python gateway/embeddings.py; tokenizers differ for Kannada). No real embedding model is wired.
- prompts/registry.json points at prompts/v1, which does not exist; prompts are inline in code.

## Deploy and operations

- Target per PRD: AWS Mumbai (ap-south-1). Current: Railway (no India region), so staging/demo with synthetic data only.
- Three Railway services, each with a Dockerfile and railway.json: ai-gateway (health /internal/ai/health), api (/api/health, shallow, no DB check), web (/). railway.json: DOCKERFILE builder, healthcheck timeout 120, restartPolicy ON_FAILURE max 5. No .dockerignore, no HEALTHCHECK instruction, containers run as root, base images not pinned by digest.
- Binding: api listens on "::" (Railway private network is IPv6-only); gateway binds 0.0.0.0 because uvicorn's "::" bind is v6-only on that kernel and failed the healthcheck.
- Migrations run at API boot. No advisory lock, so multi-replica boot could race.
- watchPatterns lesson: a migration-only commit under packages/db/migrations was SKIPPED because the api watched only /apps/api/**; the fix (also watch /packages/**) is documented in docs/deploy-railway.md but is not in the committed railway.json files. Force redeploy via the serviceInstanceRedeploy GraphQL mutation.
- Next.js build-time rewrites baked in API_URL; replaced by a runtime proxy route.
- Readiness: apps/api/src/modules/ops/readiness.ts logs blocker/warning/ok findings at boot and serves GET /api/admin/readiness.
- CI (.github/workflows/ci.yml), 5 jobs: boundary (model boundary and secrets scan), sbom (cdxgen@11), typescript (typecheck, lint, test), ai-gateway (pytest plus python -m evals.run --blocking), web-vitals (next build plus bundle budget 250 KB gzipped first-load).
- Runbook: docs/runbooks/restore-drill.md (RPO <= 24h, RTO <= 4h, drill log empty; kill-switch procedure). DPIA draft: docs/compliance/dpia.md.

## Testing

- API: 31 *.test.ts files plus helpers.ts in apps/api/test, 197 it/test call sites (vitest 3.2). README says 57 and the traceability doc says 82 at audit time; both are stale.
- Gateway: 48 pytest test functions in 7 files (test_api, test_cascade, test_deid, test_evals_harness, test_guardrails, test_ocr, test_voice).
- Web: no unit or e2e tests (test script is an echo; Playwright e2e is a pending gate). Gates instead: check-bundle-budget.mjs and check-a11y.mjs (axe WCAG 2.2 AA via playwright-core; skips if no browser).
- Harness: packages/db/src/testing.ts createTestDb() runs every migrations/*.sql sorted (bypasses the drizzle journal) on PGlite with vector. apps/api/test/helpers.ts makeWorld() builds db, TestClock (default 2026-07-13T09:00+05:30), StubGatewayClient (mirrors kill switches, voice cap, OCR), recording sink, seed helpers.
- Query-budget tests (performance.test.ts) count SQL statements by hooking session.prepareQuery.
- Concurrency tests (capacity.test.ts, serials.test.ts) run on single-connection PGlite, so true lock contention is probably not exercised (inference, not verified); some assertions are weak (<=).
- Load test: scripts/load-test.mjs replays an exam-week herd (deflection >= 0.40, INR per turn <= 0.15, p95 4000 ms, error rate <= 0.1 percent).
- Many test files open with a header that narrates the production incident they guard (audit-regressions, serials, outbox-resilience, scheduler, gateway-timeout, performance, capacity, calendar, session-auth, admin-auth, dsr-completeness).

## Conventions and rules

- Requirement ids in code: FR-xx-n (functional), EV-n (evals), T1..T21 (README task map), Q-C..Q-F (open external questions). Comments and test names cite them; docs/prd-traceability.md maps FR to implementation to test.
- Non-negotiables enforced as code or CI: only apps/ai-gateway may import model SDKs or call vendors; no biometric patterns anywhere; no secrets in tracked files; module import boundaries; bundle budget; WCAG 2.2 AA.
- Route pattern: authenticate, requireAction(matrix), service call with ownership check, audit() on every sensitive read and write, reason codes on reads of sensitive records.
- Errors: ZodError maps to 400 invalid_request; GatewayTimeoutError maps to 503 tutor_unavailable; 500s are logged with method, path and stack but never the request body (children's data). Status mapping is otherwise ad hoc (attendance 403/400, ERP 422/404).
- Design rules: guardrails block rather than annotate; cascade falls down never up; abstain before answering; sensitive audiences excluded structurally (no code path); evals first with auto-rollback; no fine-tuning, human overrides become retrieved exemplars; inversion rule for DSR export (export everything keyed to the person unless a stated exclusion).
- Migrations: hand-written files carry long explanatory comments, use CREATE INDEX IF NOT EXISTS, no CONCURRENTLY (migrator runs in a transaction).
- Dates: business dates always via localDate() with INSTITUTION_TIMEZONE (default Asia/Kolkata), never toISOString().slice(0,10).
- Money shown as "Rs." because PDF fonts are Helvetica StandardFonts only.

## Hard-won lessons

1. Never trust a dev identity header in production: x-sso-subject was honoured on the public internet and one curl read the distress queue. Fix: signed session cookie, trustsSsoHeader() failing closed in production, a readiness blocker.
2. An ephemeral signing secret (SESSION_SECRET, PASSPORT_SIGNING_KEY_PEM) generated per boot logs everyone out and makes issued credentials unverifiable after restart; surface it as a readiness blocker and boot warning.
3. One shared admin key makes the audit log useless (it could only say Superadmin); give each operator a named key and keep the shared one as break-glass.
4. An audit log nobody can read is not an audit log: ship the query API, filters, facets and UI with the table, and name erased actors.
5. Do not use toISOString().slice(0,10) for a business date: Railway runs UTC so the day rolled at 05:30 IST and students got yesterday's plan. The Python gateway limiter still uses server-local date.today().
6. count(*)+1 serials collide under concurrency (money taken, receipt refused) and reuse printed numbers after deletes; use an atomic counter upsert seeded from the existing max.
7. Check-then-insert races need SELECT FOR UPDATE in a transaction or a DB constraint; a row lock cannot protect an invariant spanning rows locked by different actors, so add a partial unique index (one active bed per student).
8. A silent error handler hides production 500s; log method, path and stack but never the request body.
9. Validation errors must be 400 not 500: map ZodError to invalid_request with issues.
10. Put a deadline on every upstream call: per-call AbortSignal.timeout mapped to 503 fixed requests hanging while students retried.
11. Never run background jobs as bare setInterval(() => void job()): one unhandled rejection killed the API. Wrap with overlap skip, try/catch/finally and unref.
12. An outbox row with no handler must count as a failure with backoff and a max attempt count, otherwise it is re-read forever; cap batch size and read oldest first.
13. Per-student loops explode (classMastery 281 queries, mentorDigest 322, duesReport 161); rewrite as set-based SQL and budget query counts, not milliseconds.
14. A query-counting test hook must be verified to count something: wrapping execute counted zero so every budget passed vacuously; session.prepareQuery is the right hook.
15. Filter and limit in SQL before truncating: listStudents capped at 500 before filtering so staff rows consumed the page (duesReport and erpOverview still do this).
16. An index nobody reads is still written on every insert: 0005 added hot-path indexes, 0006 dropped one unused.
17. Railway watchPatterns must include /packages/** or a migration-only commit is skipped and looks deployed.
18. Railway private networking is IPv6-only (api binds "::") but uvicorn "::" is v6-only on that kernel and failed the gateway healthcheck (gateway binds 0.0.0.0).
19. A DSR export built table by table covered 7 of 27 person-keyed tables and erasure left guardian name, distress text, health and discipline rows; adopt the inversion rule plus an explicit keep-list with reasons, and test completeness.
20. Omitting courseId from a tutoring request silently dropped the verified-answer library (cost floor and quality floor); fall back to enrolled courses and take the best match.
21. CSV formula-injection defusal must apply to strings only: the current cell() corrupts negative numbers (-500 becomes '-500). Reproduced on a copy of the function.
22. Make posture visible: readiness report of blockers, warnings and ok items (never values) at boot and on the admin dashboard; DEMO_MODE=true is a blocker.
23. Confirm actions must be idempotent: a double-click on confirmGrade filed a second grading exemplar.
24. Run the accessibility audit early: the first axe run found 335 failing nodes (2.6:1 contrast, 16px touch targets).
25. Copy these design decisions: block-don't-annotate guardrails; stub markers prove enforcement; cascade falls down never up; structural exclusion of a sensitive audience; evals first with auto-rollback; architectural bans enforced by repo-wide CI scan.
26. Documentation drift is real (README 57/42 tests, traceability doc 82/48, code 197 vitest it() and 48 pytest defs); generate counts from CI.

## Module inventory

49 modules. Paths are the primary files (full lists in platform.json). Scores: reuse 5 = needed nearly everywhere; maturity 5 = tests plus production evidence plus documented lessons.

| id | category | paths | reuse | maturity | coupling | effort |
| --- | --- | --- | --- | --- | --- | --- |
| session-cookie-auth | auth-identity | apps/api/src/modules/identity/session.ts; apps/api/test/session-auth.test.ts | 5 | 4 | low | S |
| named-operator-admin-keys | auth-identity | apps/api/src/modules/identity/service.ts; apps/api/src/app.ts; apps/api/test/admin-auth.test.ts | 4 | 3 | low | S |
| deny-by-default-rbac-matrix | rbac-tenancy | apps/api/src/modules/identity/authz.ts; apps/api/test/authz.test.ts | 5 | 4 | low | S |
| append-only-audit-log | observability-security | apps/api/src/modules/identity/audit.ts; audit-query.ts; packages/db/migrations/0001_audit_append_only.sql; apps/web/src/components/audit-trail.tsx | 5 | 4 | low | M |
| hash-chained-integrity-log | observability-security | apps/api/src/modules/pilot/integrity-log.ts; apps/api/test/integrity-log.test.ts | 3 | 3 | medium | S |
| consent-ledger-guardian | auth-identity | apps/api/src/modules/consent/service.ts; apps/api/test/consent.test.ts; guardian-consent.test.ts | 4 | 4 | medium | M |
| dsr-export-erasure-retention | observability-security | apps/api/src/modules/consent/service.ts; apps/api/test/dsr-completeness.test.ts; docs/compliance/dpia.md | 4 | 3 | high | M |
| transactional-outbox-worker | jobs-queues-cron | apps/api/src/modules/integration/outbox.ts; packages/db/src/schema/ops.ts; apps/api/test/outbox-resilience.test.ts | 5 | 4 | low | S |
| in-process-job-scheduler | jobs-queues-cron | apps/api/src/shared/scheduler.ts; apps/api/test/scheduler.test.ts | 5 | 4 | low | S |
| typed-event-bus | jobs-queues-cron | packages/events/src/{bus,contracts,sqs,index}.ts | 4 | 3 | low | S |
| ports-adapters-app-context | other | apps/api/src/context.ts; apps/api/test/helpers.ts | 5 | 4 | low | S |
| fastify-api-kernel | other | apps/api/src/app.ts; apps/api/src/server.ts; apps/api/vitest.config.ts | 5 | 3 | medium | M |
| institution-timezone-localdate | other | apps/api/src/shared/calendar.ts; apps/api/test/calendar.test.ts | 4 | 4 | low | S |
| drizzle-pg-pglite-db-kit | database-data | packages/db/src/{client,migrate,testing,index}.ts; packages/db/drizzle.config.ts; packages/db/migrations/ | 5 | 4 | low | M |
| atomic-serial-allocator | database-data | packages/db/migrations/0007_serial_counters.sql; apps/api/src/modules/erp/service.ts; apps/api/test/serials.test.ts | 5 | 4 | low | S |
| row-lock-capacity-guard | database-data | apps/api/src/modules/erp/service.ts; packages/db/migrations/0008_hostel_one_bed.sql; apps/api/test/capacity.test.ts | 4 | 3 | low | S |
| notification-dispatcher-ladder | messaging-notifications | apps/api/src/modules/notifications/service.ts; packages/db/src/schema/ops.ts | 5 | 2 | low | M |
| pdf-document-renderers | documents-pdf-export | apps/api/src/modules/erp/documents.ts; apps/api/src/modules/compass/pdf.ts | 5 | 3 | low | S |
| csv-export-safe | documents-pdf-export | apps/api/src/modules/erp/documents.ts | 5 | 3 | low | S |
| signed-verifiable-credential | auth-identity | apps/api/src/modules/compass/passport.ts; apps/web/src/app/verify/[id]/route.ts; apps/api/test/compass.test.ts | 3 | 3 | medium | M |
| llm-cascade-router | ai-llm | apps/ai-gateway/gateway/{cascade,config,providers,schemas,main}.py; apps/ai-gateway/tests/test_cascade.py | 4 | 3 | medium | L |
| llm-guardrails | ai-llm | apps/ai-gateway/gateway/guardrails.py; apps/ai-gateway/tests/test_guardrails.py | 4 | 3 | medium | M |
| pii-deid-proxy | ai-llm | apps/ai-gateway/gateway/deid.py; apps/ai-gateway/tests/test_deid.py | 4 | 3 | medium | S |
| llm-trace-cost-meter | observability-security | apps/ai-gateway/gateway/tracing.py; packages/db/src/schema/ops.ts | 5 | 3 | low | S |
| ai-kill-switches | ai-llm | apps/ai-gateway/gateway/cascade.py; apps/ai-gateway/gateway/main.py; docs/runbooks/restore-drill.md | 4 | 3 | low | S |
| semantic-cache-embeddings | ai-llm | apps/ai-gateway/gateway/{semcache,embeddings}.py; apps/api/src/shared/embedding.ts | 3 | 2 | low | S |
| ai-gateway-http-client | ai-llm | apps/api/src/shared/gateway-client.ts; apps/api/test/gateway-timeout.test.ts | 5 | 4 | low | S |
| pgvector-rag-pipeline | search-filtering | apps/api/src/modules/curriculum/{ingest,library}.ts; packages/db/src/schema/curriculum.ts | 4 | 3 | medium | M |
| ai-draft-human-approval-queue | ai-llm | apps/api/src/modules/maestro/grading.ts; apps/api/test/grading.test.ts | 4 | 4 | high | M |
| llm-eval-harness-ci-gate | testing-qa | apps/ai-gateway/evals/{run,thresholds,golden}.py; apps/ai-gateway/prompts/registry.json | 5 | 3 | medium | M |
| restricted-audience-escalation-sla | domain-vertical | apps/api/src/modules/wellness/escalation.ts; apps/ai-gateway/gateway/wellness.py | 3 | 4 | high | M |
| readiness-posture-report | observability-security | apps/api/src/modules/ops/readiness.ts; apps/api/test/readiness.test.ts | 5 | 4 | low | S |
| ops-cost-dashboard | analytics-reporting | apps/api/src/modules/ops/dashboard.ts; apps/web/src/app/admin | 3 | 3 | medium | M |
| query-count-budget-test-harness | testing-qa | apps/api/test/performance.test.ts; apps/api/src/modules/maestro/dashboards.ts | 5 | 4 | low | S |
| pglite-test-world | testing-qa | packages/db/src/testing.ts; apps/api/test/helpers.ts | 5 | 4 | low | S |
| ci-secrets-scan | observability-security | scripts/check-secrets.mjs | 5 | 3 | low | S |
| ci-forbidden-pattern-boundary-scanner | observability-security | scripts/check-model-boundary.mjs | 4 | 3 | low | S |
| module-boundary-check | dev-process-agents | apps/api/scripts/check-module-boundaries.mjs | 4 | 3 | low | S |
| web-quality-gates | testing-qa | apps/web/scripts/check-bundle-budget.mjs; apps/web/scripts/check-a11y.mjs | 4 | 3 | low | S |
| ci-pipeline-template | devops-deploy | .github/workflows/ci.yml; turbo.json; package.json; pnpm-workspace.yaml; tsconfig.base.json | 5 | 3 | low | S |
| railway-docker-deploy-kit | devops-deploy | apps/*/Dockerfile; apps/*/railway.json; docs/deploy-railway.md | 5 | 4 | low | S |
| next-api-runtime-proxy | app-shell-desktop-mobile | apps/web/src/app/api/[...path]/route.ts; apps/web/src/components/session-bar.tsx | 4 | 4 | low | S |
| requirements-traceability-and-compliance-docs | dev-process-agents | docs/prd-traceability.md; docs/compliance/dpia.md; docs/runbooks/restore-drill.md | 4 | 3 | low | S |
| demo-mode-sandbox | other | apps/api/src/modules/demo/seed.ts; apps/api/test/demo.test.ts | 3 | 3 | high | M |
| expo-mobile-scaffold | app-shell-desktop-mobile | apps/mobile/App.tsx; apps/mobile/app.json | 2 | 1 | low | S |
| erp-registrar-vertical | domain-vertical | apps/api/src/modules/erp/*; packages/db/src/schema/erp.ts; packages/db/migrations/0003_erp.sql; 0004_erp_full.sql | 2 | 3 | high | L |
| attendance-qr-geofence | domain-vertical | apps/api/src/modules/maestro/attendance.ts; apps/api/test/attendance.test.ts | 3 | 3 | high | M |
| set-based-analytics-dashboards | analytics-reporting | apps/api/src/modules/maestro/dashboards.ts; apps/api/src/modules/identity/parent.ts; apps/api/test/dashboards.test.ts | 3 | 3 | high | M |
| grounded-chat-turn-orchestrator | ai-llm | apps/api/src/modules/pilot/{turn,voice}.ts; apps/api/src/modules/maestro/lectures.ts; apps/api/test/pilot.test.ts | 3 | 3 | high | M |

## Module notes

Format per module: interface; external deps and env var names; what to parameterise; gotchas; tests that exist.

**session-cookie-auth.** Interface: mintSession(subject), readSession(cookieHeader), sessionCookie(token), clearSessionCookie(), readCookie(header,name), trustsSsoHeader(), SESSION_COOKIE, usingEphemeralSessionSecret. Deps: node:crypto; env SESSION_SECRET, TRUST_SSO_HEADER, NODE_ENV. Parameterise: cookie name, TTL, secret read lazily (it is read at module import), key id for rotation, server-side revocation list, CSRF token if cross-site posts are allowed. Gotchas: no session table so revocation means rotating the secret; only SameSite=Lax protects against CSRF. Tests: apps/api/test/session-auth.test.ts (trust-boundary cases).

**named-operator-admin-keys.** Interface: parseOperators(raw), ensureOperatorUser(db,name), ensureSuperadminUser(db), resolvePrincipal(db,ssoSubject); order admin key, cookie, dev header in the app.ts preHandler. Deps: env ADMIN_OPERATORS, ADMIN_PORTAL_KEY. Parameterise: replace header-key admin with credential-to-session exchange, add throttling (none today), store key hashes, make the granted role configurable. Gotchas: the web admin page keeps the key in sessionStorage and sends it on every call; the web proxy forwards x-admin-key. Tests: apps/api/test/admin-auth.test.ts.

**deny-by-default-rbac-matrix.** Interface: Action and Role types, MATRIX, isAllowed(roles,action), allowedRoles(action), allActions(), requireAuth, requireAction. Deps: none. Parameterise: role and action vocabulary; add optional ownership predicate per action; add tenant scoping (repo has none). Gotchas: row-level ownership is left to services and has gaps (any faculty can publish or grade any assessment). Tests: apps/api/test/authz.test.ts.

**append-only-audit-log.** Interface: audit(db,{actorId,action,entity,entityId?,reasonCode?,payload?}); queryAuditLog(db,filter), auditActions(db), auditActors(db); GET /api/admin/audit and /api/admin/audit/facets. Deps: Postgres plpgsql trigger reject_audit_mutation (migration 0001). Parameterise: escape % and _ in the action-prefix LIKE filter (not escaped today); partitioning and retention; actor model; erasure policy (log is kept). Gotchas: 500-row cap; was initially write-only and unreadable. Tests: audit-trail, audit-gaps, audit-regressions tests.

**hash-chained-integrity-log.** Interface: appendTurn, verifyChain(db,studentId), hashTurn(prevHash,seq,role,content), GENESIS_HASH (64 zeros). Deps: node:crypto. Parameterise: subject key and payload fields; transaction with advisory lock or retry on unique violation. Gotchas: appendTurn reads last row then inserts so concurrent writers race into a unique-index 500; retention sets content to "[expired]" and erasure to "[erased]", which intentionally breaks verification (DPIA risk). Tests: integrity-log.test.ts.

**consent-ledger-guardian.** Interface: grantConsent, revokeConsent, hasConsent(db,userId,purpose), deriveIsChild(dob,at), runAgeTransitionJob(db,clock); POST /api/consent, GET /api/me/consents. Deps: env INSTITUTION_TIMEZONE. Parameterise: purpose list, age of majority (18), guardian verification methods, regulation wording. Gotchas: checked live on every path (no cache); children cannot flip their own consents; consent is enforced inside notify() and the AI turn. Tests: consent.test.ts, guardian-consent.test.ts.

**dsr-export-erasure-retention.** Interface: requestDsr, fulfilExport (27 categories), fulfilErasure, runRetentionJob; GET /api/me/export, POST /api/me/erase. Parameterise: replace hand-written table lists with a registry (table, owner column, export, erase, keep-reason) and a test that fails on an unclassified user-keyed table; SLA and tombstone strings. Gotchas: runRetentionJob is not scheduled; "never age out an open flag" rule; erasure keep-list (grades, certificates, fee payments, audit log). Tests: dsr-completeness.test.ts, consent.test.ts (retention).

**transactional-outbox-worker.** Interface: enqueue(db,clock,{topic,idempotencyKey,payload}), runOutboxWorker(db,clock,handlers) returning {delivered,failed}; outbox table. Deps: none. Parameterise: handler registry, SKIP LOCKED claim, dead-letter state, configurable batch and attempts, enqueue inside the same transaction as the business write (attendance close does not). Gotchas: single-instance only. Tests: outbox-resilience.test.ts, attendance.test.ts (exactly-once ERP sync, exponential backoff).

**in-process-job-scheduler.** Interface: every(name, ms, tick, logger) returning JobHandle {stop, running, skipped}. Parameterise: leader election or DB advisory lock, jitter, real queue when scaling out. Gotchas: runs on every replica. Tests: scheduler.test.ts.

**typed-event-bus.** Interface: EventBus {publish,subscribe}, InMemoryEventBus, eventSchemas (13 zod topics), BusEvent. Deps: zod; @aws-sdk/client-sns is mentioned but not imported. Parameterise: topic list, inline-await vs fire-and-forget, a durable bus before scaling. Gotchas: SqsSnsEventBus.subscribe() throws, references a non-existent apps/api/src/workers. Tests: indirect only.

**ports-adapters-app-context.** Interface: AppContext type; ports AiGatewayClient, ErpAdapter, NotificationSink, EventBus, Clock. Parameterise: port list per app; Db is typed from PGlite (TestDb) and should become a neutral Drizzle type. Tests: every test via makeWorld().

**fastify-api-kernel.** Interface: buildApp(ctx); GET /api/health (shallow). Deps: fastify, zod, tsx; env PORT, DATABASE_URL. Parameterise: split routes into per-module plugins, add rate limiting, CORS, helmet, request id, consistent status mapping, deep health, compile instead of tsx. Gotchas: do not copy the 1,932-line route body. Tests: api.test.ts, audit-regressions.test.ts.

**institution-timezone-localdate.** Interface: localDate(at) returning YYYY-MM-DD via Intl en-CA. Deps: env INSTITUTION_TIMEZONE (default Asia/Kolkata). Parameterise: per-tenant timezone. Gotchas: gateway limiter still uses date.today(). Tests: calendar.test.ts.

**drizzle-pg-pglite-db-kit.** Interface: createDb(), runMigrations(db), createTestDb(), schema re-exports, @vep/db/testing subpath. Deps: drizzle-orm, drizzle-kit, pg, @electric-sql/pglite; env DATABASE_URL. Parameterise: advisory lock around migrate, Pool options and error handler, stop importing schema from @vep/db/testing in production code (PGlite lands in the prod import graph), make createTestDb use the journal, commit snapshots for hand-written migrations. Tests: used by every test.

**atomic-serial-allocator.** Interface: nextSerial(ctx,series) (module-private in erp/service.ts; table erp_counters). Parameterise: prefix and format, per-day scopes, driver result shape. Gotchas: a failed insert after allocation burns a number. Tests: serials.test.ts (concurrent allocation).

**row-lock-capacity-guard.** Interface: issueBook, allocateHostelRoom, assignTransport as reference implementations (only 3 ERP functions use db.transaction with .for("update")). Parameterise: extract a withRowLock helper; run concurrency tests on real Postgres. Gotchas: PGlite single connection means the lock tests may not prove the lock; one exact-count assertion on the partial unique index. Tests: capacity.test.ts.

**notification-dispatcher-ladder.** Interface: notify(db,sink,{userId,template,payload,purpose,consentGated,consentUserId?}) returning boolean; NotificationSink.send; RecordingNotificationSink (sent[], failChannels). Deps: WhatsApp BSP, SMS, email (none integrated). Parameterise: real adapters, move delivery onto the outbox, log suppressed sends, template and locale store. Gotchas: missing consent returns false silently with no record; sends are inline and sequential; deployed build delivers nothing. Tests: used through features, grading, pilot, dashboards tests.

**pdf-document-renderers.** Interface: feeReceiptPdf(ctx,paymentId), certificatePdf(ctx,certificateId), exportPassportPdf(...) returning Uint8Array. Deps: pdf-lib, qrcode; env INSTITUTION_NAME. Parameterise: embed a Unicode font via fontkit, layout config, pagination, letterhead tokens. Gotchas: Helvetica only (no Kannada), single page, INSTITUTION_NAME read at import. Tests: erp.test.ts, compass.test.ts.

**csv-export-safe.** Interface: toCsv(headers,rows), exportCsv(ctx,dataset) (datasets students, dues, payments, attendance-register, staff). Parameterise: dataset registry, type-aware escaping, streaming, BOM. Gotchas: cell() prefixes a quote to any value starting = + - @ tab CR, which corrupts negative numbers (bug reproduced on a copy). Tests: erp.test.ts.

**signed-verifiable-credential.** Interface: canonicalJson, issuePassport, verifyCredential, addSkillClaim, issuerPublicKeyPem (exported, unrouted). Deps: node:crypto; env PASSPORT_SIGNING_KEY_PEM. Parameterise: issuer DID and domain, publish /.well-known/did.json and a key endpoint, key rotation with key ids. Gotchas: ephemeral key if unset (credentials fail to verify after restart). Tests: compass.test.ts.

**llm-cascade-router.** Interface: create_app(cascade); POST /internal/ai/complete; ALLOWED_ENDPOINTS, ROUTE_COST_INR, PURPOSE_TARGET_ROUTE and thresholds in config.py. Deps: fastapi, pydantic, uvicorn, httpx, boto3 (undeclared); env VEP_PROVIDER_MODE, SARVAM_API_KEY, AWS_REGION, PORT. Parameterise: route table and prices (token-based instead of flat), provider adapters and real model ids, thresholds, kill-switch mapping, move limiter, kill switches and cache out of process memory, add inbound auth. Gotchas: real mode untested; placeholder model ids; limiter uses dt.date.today(). Tests: 48 pytest defs on a stub provider (test_cascade.py, test_api.py).

**llm-guardrails.** Interface: detect_injection, moderate_input, sanitize_document_text, check_output, GuardrailViolation, TUTOR_FALLBACK, GENERIC_FALLBACK. Parameterise: pattern lists per product and language, fallback copy, domain rules. Gotchas: regex-only; add a classifier tier for real traffic. Tests: test_guardrails.py (9).

**pii-deid-proxy.** Interface: deidentify(text,student_handle,identifiers?), contains_direct_identifier, StudentIdentifiers. Parameterise: country-specific patterns, handle-vs-name policy, NER, reversible tokens. Tests: test_deid.py (6).

**llm-trace-cost-meter.** Interface: new_trace(purpose,student_handle), CostMeter (record, blended_cost_per_turn, deflection_rate, status), TraceSink.emit; API-side model_calls table. Deps: env LANGFUSE_HOST (declared, unused). Parameterise: real token-priced cost, pluggable sink (Langfuse, OTLP), persist meter. Gotchas: meter is process memory; Langfuse and Loki mentioned only in comments. Tests: load-test.mjs asserts deflection and cost; ops dashboard reads model_calls.

**ai-kill-switches.** Interface: KillSwitches.is_enabled(key), set(key,enabled), status(); POST /internal/ai/kill-switch; POST /api/admin/kill-switch (audited); PURPOSE_KILL_SWITCH map. Parameterise: persist in DB or Redis, switch names, fail-closed default on restart. Gotchas: gateway kill-switch endpoint is unauthenticated; feature_flags table unused. Tests: kill-switch cases in test_cascade.py.

**semantic-cache-embeddings.** Interface: SemanticCache(threshold,max_entries).scope_key/lookup/store; embed_text, cosine; embedText (TS). Parameterise: real embedding model, one shared tokenizer, externalised cache. Gotchas: scoped by course:language:integrity_mode (max 5000, hit 0.92); API never calls gateway.embed; DPIA flags cross-student cache sharing. Tests: test_cascade.py only.

**ai-gateway-http-client.** Interface: AiGatewayClient {complete,embed,stt,tts,ocr,health,killSwitch}, HttpAiGatewayClient, GatewayTimeoutError, DEFAULT_TIMEOUTS (complete 45s via AI_GATEWAY_TIMEOUT_MS, embed 20s, stt 60s, tts 30s, ocr 30s, health 5s, killSwitch 10s). Deps: env AI_GATEWAY_URL, AI_GATEWAY_TIMEOUT_MS. Parameterise: bearer or mTLS header, retry with jitter and circuit breaker. Tests: gateway-timeout.test.ts.

**pgvector-rag-pipeline.** Interface: chunkText, ingestDocument, retrieve(ctx,{query,courseIds,k}), matchL0, verifyAnswer, offlinePack, answerNovelQuestion, voteNovelQuestionHelpful. Deps: pgvector. Parameterise: embedding provider and dimension, hnsw or ivfflat index, transactional batch insert, scope key. Gotchas: no ANN index; embeddings are hashed BoW; ingest is not transactional. Tests: pilot.test.ts, features.test.ts.

**ai-draft-human-approval-queue.** Interface: draftAssessment, gradeObjective, gradeSubmission, confirmGrade, viewGradeAsStudent, overrideRate, gradingQueue. Deps: AI gateway. Parameterise: rubric and exemplar schema, structured output instead of regex score parsing, ownership checks, async batch grading. Gotchas: silent fallback to maxMarks/2 on parse failure; grading loops inside the HTTP request. Tests: grading.test.ts.

**llm-eval-harness-ci-gate.** Interface: python -m evals.run [--blocking]; EVAL_THRESHOLDS {id: (threshold, blocking, description)}; golden.SEED; registry.json {active,last_green}. Deps: pytest, stdlib. Parameterise: golden data and EV list, run against real providers on a schedule, persist results. Gotchas: runs on stub provider; eval_runs and eval_results never written; mark_green rewrites registry.json every green run; registry points at missing prompts/v1. Tests: test_evals_harness.py (5), CI ai-gateway job.

**restricted-audience-escalation-sla.** Interface: raiseDistressFlag, runSlaWorker, readFlagsForStudent; classify_distress(). Parameterise: classifier, recipient roles, helpline directory, SLA duration, structurally excluded audiences. Gotchas: regex recall-tuned first pass; raised only with wellness consent. Tests: wellness.test.ts.

**readiness-posture-report.** Interface: readinessReport() returning {ready, findings[{severity}]}, logReadiness(); GET /api/admin/readiness. Deps: env SESSION_SECRET, PASSPORT_SIGNING_KEY_PEM, DEMO_MODE, TRUST_SSO_HEADER, ADMIN_OPERATORS, VEP_PROVIDER_MODE. Parameterise: check list per app; optionally refuse startup on blockers in production. Tests: readiness.test.ts.

**ops-cost-dashboard.** Interface: opsDashboard(ctx), academicDashboard(ctx); GET /api/admin/dashboard. Parameterise: metric definitions, eval writes. Gotchas: lastEvalResults always empty. Tests: consoles.test.ts.

**query-count-budget-test-harness.** Interface: countQueries(db) local helper hooking session.prepareQuery; budgets (<25, <15, <10). Parameterise: drizzle-internals coupling, add a sanity test that the counter counts. Tests: performance.test.ts.

**pglite-test-world.** Interface: makeWorld(), TestClock, StubGatewayClient, seed helpers, createTestDb(). Deps: @electric-sql/pglite, vitest. Parameterise: seed vocabulary; subset on real Postgres; apply migrations via journal. Tests: 31 test files, 197 it() blocks.

**ci-secrets-scan.** Interface: node scripts/check-secrets.mjs, exit 1 on findings (private-key blocks, AKIA, sk-/pk- keys, sk-ant-, hard-coded credential assignments). Parameterise: patterns and ignore paths; entropy; gitleaks for history. Gotchas: it contains the regexes so it is the one file that matches itself (excluded).

**ci-forbidden-pattern-boundary-scanner.** Interface: node scripts/check-model-boundary.mjs. Parameterise: rule table (pattern, allowed path, message) so any "only X may touch Y" invariant is one entry.

**module-boundary-check.** Interface: node apps/api/scripts/check-module-boundaries.mjs with ALLOWED map. Parameterise: map and source root; consider dependency-cruiser. Gotchas: shared, context and workers exempt; the only lint in the repo.

**web-quality-gates.** Interface: check-bundle-budget.mjs (250 KB gzip first-load per page from .next/app-build-manifest.json), check-a11y.mjs (axe WCAG 2.2 AA through playwright-core). Deps: axe-core, playwright-core; env A11Y_BASE_URL, A11Y_CHROME. Gotchas: light scheme only; hard-coded chromium path default; skips if no browser.

**ci-pipeline-template.** Interface: five jobs plus turbo tasks build, typecheck, lint, test (depend on ^build). Parameterise: job list, Node and Python versions, real lint and format (web lint and test are echo stubs).

**railway-docker-deploy-kit.** Interface: Dockerfiles, railway.json, deploy doc env var table. Deps: Railway; env DATABASE_URL, AI_GATEWAY_URL, API_URL, PORT. Parameterise: service names and ports, add watchPatterns to committed config, pin base digests, non-root user, .dockerignore. Gotchas: see Deploy and operations.

**next-api-runtime-proxy.** Interface: /api/* catch-all proxy; env API_URL. Forwards content-type, accept, authorization, cookie, x-sso-subject, x-admin-key; passes set-cookie back; 502 api_unreachable. Parameterise: header allow-list (do not forward x-sso-subject and x-admin-key in a hardened build), upstream timeout, streaming. Related: session-bar.tsx, use-demo-role.ts, sso-button.tsx.

**requirements-traceability-and-compliance-docs.** Markdown templates: FR to implementation to test matrix, DPIA (4 residual risks: erasure vs hash chain, L1 cache cross-student, Railway out-of-region, lecture transcription), restore drill. Gotchas: counts stale; drill never run; DPIA, kill-switch owners and grievance officer unsigned or unnamed.

**demo-mode-sandbox.** Interface: demoEnabled(), createDemoSession, createDemoFacultySession; /api/demo/*; DEMO_STUDENT_CAP 500. Deps: env DEMO_MODE. Parameterise: seed data and personas; keep the gate and the readiness check. Tests: demo.test.ts.

**expo-mobile-scaffold.** Minimal chat screen, no auth, no offline cache, outside the workspace. Deps: expo, react-native; env EXPO_PUBLIC_API_URL. Not a usable base.

**erp-registrar-vertical.** 27 tables, 61 routes under /api/erp; ErpAdapter port. Deps: env ERP_MODE. Parameterise: grade bands, number formats, fee heads, payroll rules. Gotchas: duesReport and erpOverview still use listStudents(500); moveInventory is a non-atomic read-modify-write; recordPayment and admitStudent lack idempotency key and transaction; 12 percent PF placeholder. Tests: erp.test.ts, erp-record.test.ts, capacity.test.ts, serials.test.ts.

**attendance-qr-geofence.** Interface: openSession, markSelf, closeSession, makeErpSyncHandler, AttendanceError, ATTENDANCE_WARNING_THRESHOLD (0.75). Parameterise: geofence, threshold, nonce rotation. Gotchas: closeSession does sequential writes outside a transaction. Tests: attendance.test.ts.

**set-based-analytics-dashboards.** Interface: classMastery, mentorDigest, runAtRiskSweep, suspectedIntegrityViolations. Gotchas: parent.ts still has per-ward N+1. Tests: dashboards.test.ts, performance.test.ts.

**grounded-chat-turn-orchestrator.** Interface: runTurn(ctx,{studentId,message,courseId?,language}), getDailyPlan, voice turn; POST /api/pilot/turn, /api/pilot/voice. Parameterise: domain steps, true streaming, always pass scope. Tests: pilot.test.ts, voice-lectures.test.ts, audit-regressions.test.ts.

## Not reusable

- Domain content: the whole ERP service (admissions, fees, library, hostel, transport, payroll, exams, alumni, discipline, health), PU-style grade bands, the VEP/ certificate prefix, Karnataka and Kannada specifics.
- Pilot/Maestro/Compass product logic: integrity modes (copilot, tutor, exam), attendance thresholds, wellness helplines (Tele-MANAS, KIRAN), career passport claims, mentor digests.
- demo/seed.ts (902 lines, hard-coded personas and domain).
- Regulation text: DPDP-specific wording in the DPIA and consent purposes (the mechanisms transfer, the purpose list does not).
- apps/web pages, panels, ui, viz, art, motion, avatar, markdown, globals.css and SVG diagrams: belong to the experience/design lens.
- apps/mobile: scaffold only.

## Risks and secrets hygiene

Secrets scan (private-key blocks, AKIA, sk-ant, sk_live, ghp_, xox, generic credential assignments outside tests) over all tracked files except pnpm-lock.yaml: no live secret found. scripts/check-secrets.mjs matches only because it contains the patterns. Recorded in secrets_found for caution only: .env.example (local-dev placeholder connection string with embedded credentials, not live) and apps/api/test/ (throwaway admin-key literals in admin-auth, audit-trail and erp tests).

Risks:
- No rate limiting, CORS, helmet or CSRF on the API; admin key has no lockout; the browser stores the admin key in sessionStorage and the web proxy forwards x-admin-key and x-sso-subject.
- Gateway has no inbound auth, including the kill-switch endpoint; kill-switch state is lost on restart (un-kills a product).
- Single-instance assumptions: in-memory event bus, jobs on every replica, outbox without SKIP LOCKED, migrations without advisory lock, in-memory gateway limiter, cache and cost meter.
- runRetentionJob is not scheduled; eval_runs and eval_results never written; Langfuse not implemented; SqsSnsEventBus unusable; no real notification providers; OCR stub.
- Hash-chain integrity breaks by design on retention and erasure.
- Several flows lack transactions (closeSession, admitStudent, ingestDocument) or idempotency (recordPayment); moveInventory is non-atomic.
- Hand-written migrations lack snapshots; next drizzle-kit generate may drift; migration timestamps for 0005-0008 are hand-set.
- apps/ai-gateway/vep_ai_gateway.egg-info/ is a committed build artifact (not in .gitignore).
- Dockerfiles: root user, no .dockerignore, no HEALTHCHECK, unpinned bases; committed railway.json lacks the watchPatterns fix.
- Compliance gates still open: DPIA draft, restore drill never run, grievance officer and kill-switch owners unnamed, Railway is out-of-region for production data.
- Production readiness blockers noted by readiness.ts: DEMO_MODE public logins, SSO header trust, ephemeral secrets.

## Coverage

Read in full or near-full: README.md, docs/deploy-railway.md, docs/prd-traceability.md, docs/compliance/dpia.md, docs/runbooks/restore-drill.md, root configs (package.json, turbo.json, tsconfig.base.json, pnpm-workspace.yaml, .gitignore, .env.example with values redacted), the 3 Dockerfiles and railway.json files, .github/workflows/ci.yml, all of apps/api/src except the body of demo/seed.ts and the middle of maestro/dashboards.ts, all of packages/db/src, hand-written migrations 0001 and 0005-0008, packages/events/src, all of apps/ai-gateway/gateway, evals/run.py and thresholds.py, scripts/*.mjs, apps/api/scripts, apps/web/scripts, apps/api/test headers and helpers (31 test files plus helpers.ts, lesson-bearing headers read closely), the web proxy route and the session, sso, use-demo-role, audit-trail and erp-kit components.

Skimmed: packages/db/src/schema/erp.ts table bodies, evals/golden.py after line 120, remaining gateway test files beyond names and one file, pilot/voice.ts Sarvam TTS section, most web page.tsx bodies, api test files read by header only (api, attendance, authz, compass, consent, erp, grading, pilot, voice-lectures, wellness).

Skipped with reason: pnpm-lock.yaml (version grep only), packages/db/migrations/meta/*_snapshot.json (generated, about 16k lines), apps/ai-gateway/vep_ai_gateway.egg-info (committed build artifact), apps/web/public/diagrams/*.svg, icon.svg, globals.css and the art, motion, viz, ui, avatar components (visual, experience lens). Git history unavailable (shallow clone). Counts verified by command in this pass: 64 tables, 22 enums, 197 vitest it() sites, 48 pytest defs, 125 route registrations (61 under /api/erp), 13 event topics, lockfile versions. Claims about PGlite serialising concurrency tests, real-provider mode and cost accuracy are inference from reading, not runtime-verified. The PRD v4.0 is not in the repo, so FR, EV, T and Q ids cannot be resolved here.
