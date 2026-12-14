# Stridez: platform survey

Lens: platform (everything that is not visual design). Repo: `/home/user/stridez` (read-only, 1,173 tracked files). Surveyed for the Foundry framework.

## Overview

Stridez (placeholder name Furlong in older docs) is India's consumer horse-racing form, statistics and analysis app. It is deliberately a non-transactional information product: the PROGA 2025 legal wall (FR-29) forbids wagering features, and a CI content guard enforces it. Its signature features are the Indian Speed Figure (ISF) rating, an immutable "selection ledger" that publishes tips before the race and proves them afterwards, and a PWA delivery model. All racing data is synthetic and deterministic (decision D3); the club adapters read `fixtures/clubs/*.json` and make no HTTP calls.

Size: about 81,500 lines under `src/lib`, `src/app` and `src/instrumentation.ts`; 151 test files holding about 2,023 `it` or `test` calls; 7 Playwright specs; 25 numbered decisions in `docs/decisions.md`. There is no `CLAUDE.md`, `AGENTS.md` or task-tracking file; process lives in `docs/BUILD_CONTRACT.md`, `docs/decisions.md`, `docs/traceability.md`, `docs/compliance.md`, `docs/deployment.md`, `docs/pwa.md` and `docs/prd.md` (v0.1, numbered FRs, section 11 AI supplement).

What a future app can take: the platform spine. That is the dual-driver database layer and migration runner, DB-enforced integrity walls, typed env with a production startup gate, auth and RBAC, rate limiting and HTTP helpers, consent and data-rights code, a provider-abstracted billing and GST invoicing stack, entitlement payload gating, notification fan-out, an ingestion pipeline with drift detection, an LLM guardrail and eval toolkit, search, i18n, PWA, SEO, CI, deploy scripts and a test harness. What it should not take: the ISF ratings pipeline, racing read models, silks engine, club adapters, synthetic seed simulator and the racing UI.

An honest maturity note that downstream builders must keep: several capabilities named in the docs are seams, not implementations. There is no Redis driver, no pg-boss, no scheduler, no real email or web-push delivery, no `/api/ai/*` route, and the AI library (`src/lib/ai`) has no caller in the app (the product runs on deterministic previews from `src/lib/content/preview.ts`). The ratings in this report reflect that.

## Stack

- Next.js 15.5.23 (App Router, React Server Components, Server Actions); React ^19.2.0
- TypeScript strict; Node >=20.11 (.nvmrc 22.22.2); single npm package (modular monolith, not a monorepo)
- Drizzle ORM ^0.45.2 and drizzle-kit ^0.31.10; PostgreSQL via postgres-js ^3.4.5 or embedded PGlite ^0.5.5
- zod ^4 for env and request validation; no auth library (scrypt and sessions on node:crypto); jose ^6 declared but unused
- Tailwind CSS ^4.1 with @tailwindcss/postcss, class-variance-authority, clsx, tailwind-merge; @tanstack/react-query ^5.62; zustand ^5.0.2
- @sentry/node ^10.70 (lazy), @opentelemetry/api ^1.9 (API only, no SDK)
- Vitest ^4.1.11 with coverage-v8, Testing Library, jsdom ^26; Playwright ^1.50 with @axe-core/playwright ^4.13
- ESLint 9 (flat config) with eslint-config-next, Prettier ^3.6, tsx; ffmpeg-static; sharp (imported by scripts but missing from package.json)
- Hosting target Railway (Nixpacks), region ap-south-1 for data residency; GitHub Actions CI
- Razorpay (plain fetch, no SDK), AWS Bedrock (hand-written SigV4), Anthropic Messages API, Sarvam, Langfuse (declared), Redis (declared, not implemented), pg-boss (documented, not installed)

Dependency gaps worth carrying into Foundry: `sharp` is imported by `scripts/build-media.mjs` but not declared in `package.json`; `jose` is declared but never imported (a comment names it as the future VAPID signer); `scripts/build-fonts.mjs` needs `pyftsubset` (fonttools) and `brotli` on PATH; `npm run lint` is `next lint`, which Next deprecates from 15.5 and removes in 16.

npm scripts: `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:watch`, `test:cov`, `e2e`, `e2e:install`, `db:generate`, `db:push`, `db:migrate`, `db:reset`, `seed`, `bootstrap`, `deploy:prepare`, `icons`, `media`, `ratings:backtest`, `ingest`, `guard`, `evals`, `verify` (guard, fonts:check, typecheck, test), `format`, `format:check`, `fonts`, `fonts:check`.

## Architecture

A single Next.js application, RSC-first, with Server Actions and route handlers. There is no `src/middleware.ts`; authorisation is performed per layout, page, action and route. Layering inside `src/lib` is by domain folder (`accounts`, `billing`, `entitlements`, `notify`, `ingestion`, `canon`, `content`, `ai`, `search`, `i18n`, `db`, `observability`, plus domain `ratings`, `racing`, `silks`, `seed`, `dataviz`, `media`). Components never import Drizzle; `tests/architecture/walls.test.ts` enforces it (FR-5).

Request flow for an API route: `assertSameOrigin` and `limit()` (rate limiter), `readJson` or `readQuery` (zod), auth through `userFromRequest` or `requireRoleFromRequest`, domain function in `src/lib/*`, `jsonOk` or `jsonError` (private no-store headers, no 500 detail). Ops routes use `withOps` in `src/app/api/ops/_shared.ts`.

Key patterns:

- **Walls in layers.** Each hard rule is enforced by a database trigger or constraint, again by the repository function, again by an architecture or e2e test. Examples: selections immutable once published, invoices immutable, audit and consent tables append-only, results versioned forward only, premium fields stripped from payloads.
- **Every integration degrades to a working local mode (D2).** Simulated payment provider, deterministic AI provider, in-process cache, logging email transport, no-op Sentry and Langfuse, self-hosted fonts, embedded PGlite. A developer with no credentials gets a complete app.
- **Capabilities as data.** `CAPABILITIES`, `CONSENT_NOTICES`, `RETENTION_SCHEDULE`, `FLAG_DEFAULTS`, `RATE_LIMITS`, `TRANSITIONS` tables drive code and generated pages.
- **Seams with documented swap points.** `RateLimitStore`, `CacheDriver`, `JobRunner`, `NotificationTransport`, `WebPushDriver`, `PaymentProvider`, `ModelProvider`, `TraceSink`, `ClubAdapter`.
- **Typed env with capability switches** (`has.razorpay()` and so on) and a hard startup gate.
- **Globalthis singletons** for HMR safety (`__stridezDb`, `__stridezFlags`, `__stridezJobs`, `__stridezCache`, `__stridezRateLimit`, `__stridezTransports`, `__stridezTraceSink`, `__stridezOpsAlerts`, `__stridezSimulatedProvider`); these are brand-coupled names.
- **Observability.** `span()` over the OpenTelemetry API, lazy Sentry, and `emit()` of 18 typed domain events as JSON lines; `no console.log in src` is a repo rule.

## Data model

45 tables (counted from `drizzle/0000_init.sql`) and 33 PostgreSQL enums (`src/lib/db/enums.ts`), defined once in `src/lib/db/schema.ts` (1,160 lines). Migrations: `drizzle/0000_init.sql` (752 lines, drizzle-kit generated) and `drizzle/0001_integrity.sql` (228 lines, hand-written: foreign keys, CHECK constraints, 7 triggers over 6 functions, hot-path indexes), journal in `drizzle/meta/_journal.json`.

Tables by group:

- Canon and racing (domain): courses, horses, people, meetings, races, runners, results, result_revisions, result_positions, dividends.
- Ratings (domain): rating_method_versions, course_standards, going_allowances, figures, master_ratings, trackwork.
- Content: authors, articles, selections.
- Accounts and notify: users, sessions, consents, data_requests, follows, push_subscriptions, notifications.
- Billing: plans, subscriptions, entitlements, payments, invoice_sequence, invoices, webhook_events.
- Ingestion and provenance: sources, ingestion_runs, source_snapshots, provenance, resolution_queue, audit_log.
- AI: ai_generations, ai_eval_runs, ai_usage.
- Platform: feature_flags, search_index, error_reports.

Conventions: ids are `<prefix>_<26-char Crockford ULID>` (about 37 prefixes; `newId` random, `deterministicId` derived for idempotent imports; frozen as one-way door 3); money is integer paise; distance integer metres; durations integer ms; timestamps UTC, rendered IST. `users.role` is the enum user, author, editor, ops, admin; `users.status` is active, suspended, erased. There is no tenant or organisation table: this is a single-tenant, role-based design.

Integrity triggers and functions (all prefixed `stridez_`): `selection_immutable`, `selection_before_off`, `invoice_immutable`, `next_invoice_seq(fy)` (gapless, FOR UPDATE allocator in a table instead of a SEQUENCE), `append_only` bound to `audit_log`, `result_revisions` and `consents`, and `result_version_forward`. A CHECK enforces `gross = taxable + cgst + sgst + igst` on invoices.

Migration runner ledger: `__stridez_migrations(tag, idx, checksum, applied_at)`.

## Auth and access model

- **Identity:** email and password only. scrypt through `node:crypto` (N=2^15, r=8, p=1; parameters stored in the hash string `scrypt$N$r$p$salt$key`; `needsRehash` upgrades at login), NFKC normalisation, length 10 to 256, a decoy hash to blunt timing differences. No email verification, password reset, OAuth or MFA exists.
- **Sessions:** opaque 256-bit random tokens; only the SHA-256 is stored in `sessions`; 30-day TTL with sliding renewal after half-life; cookie `stridez_session` is httpOnly, sameSite=lax, secure in production. Revoke one, revoke all (optionally keeping the current), list, purge expired. `currentUser` and `currentAuth` are React-`cache`d for server components. Sessions are not JWTs and do not use `AUTH_SECRET`.
- **Roles:** `ROLE_RANK` user(0) < author < editor < ops < admin(4); helpers `requireRole`, `assertRole`, `assertAnyRole` and `*FromRequest` forms. Ops and editorial gates (`src/lib/ingestion/ops-auth.ts`, `src/lib/content/auth.ts`) are fail-closed; `OPS_DEV_USER` is a development override ignored in production; pages use the non-throwing `opsPageSession`, actions use the throwing form.
- **Request hardening:** `assertSameOrigin`, JSON content-type enforcement, 64 KB body cap, per-rule token-bucket rate limits (sign-in by email and IP, register by IP, follow, read, consent, export, erasure), private no-store response headers.
- **Entitlements:** tiers free, premium, comp. The resolver merges the entitlement row with the subscription state and fails to free on a DB error; premium fields are stripped from payloads server-side.
- **Consent and privacy rights:** append-only consent ledger (five purposes, versioned notice text), export, erasure with tombstoning and statutory retention, retention enforcement; the privacy page is generated from the data.
- **Documented but not implemented:** SSO, 2FA, IP allowlist and a distinct hostname for the ops surface are required at the edge by the docs; the app does not implement them.

## Integrations

- **Razorpay (payments):** `PaymentProvider` interface, `RazorpayProvider` (plain fetch, Basic auth, 15 s timeout) or `SimulatedProvider` chosen by `has.razorpay()`. Webhooks verified with HMAC-SHA256 over the raw body (`x-razorpay-signature`, `x-razorpay-event-id`). RBI mandate checks cap UPI Autopay and card e-mandate charges at Rs 15,000 without extra authentication.
- **AWS Bedrock, Anthropic, Sarvam (LLMs):** see the AI section. Env names: `BEDROCK_REGION`, `BEDROCK_MODEL_ID`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `ANTHROPIC_API_KEY`, `SARVAM_API_KEY`.
- **Langfuse:** declared in env (`LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL`) with a Langfuse-shaped record format and a `TraceSink` seam; no client implemented.
- **Sentry and OpenTelemetry:** `SENTRY_DSN` activates a lazy `@sentry/node`; `@opentelemetry/api` only (no SDK or exporter wiring).
- **Redis:** `REDIS_URL` parsed and reflected in `has.redis()`; the cache and rate limiter have documented swap points and no driver.
- **Email and web push:** `LoggingEmailTransport` only logs; `WebPushTransport` runs on `NoopWebPushDriver`; the browser side (`public/sw.js` push and notificationclick handlers, subscribe route) exists.
- **Club data sources:** `ClubAdapter` implementations read local fixtures; the real fetch, politeness and anti-bot layer does not exist.
- **Wikimedia Commons:** `scripts/build-media.mjs` downloads clips and writes an attribution manifest.
- **Hosting:** Railway through `railway.json`; GitHub Actions for CI.

## Background work

There is a job abstraction and no job system. `src/lib/notify/jobs.ts` defines `JobRunner` and a `SynchronousJobRunner` that executes handlers inline when enqueued. The comment documents the pg-boss mapping (enqueue to `boss.send`, register to `boss.work`, drain a no-op). Defined jobs: `enqueueFanout`, `enqueueRetrySweep`, `enqueueRetentionSweep`. Other scheduled-in-spirit functions: `processDueSubscriptions` (subscription reconciler), `purgeExpiredSessions`, `pruneGenerations` (90-day AI trace retention), `retryUnsent`, `enforceRetention`, `bootstrap` (daily refresh of the demo data). Nothing schedules any of them; the docs call them nightly or scheduled in production. There is no cron, no queue, no worker process and no `Procfile`. Consequence: `numReplicas` is 1 deliberately, because a second replica would run in-process work twice.

## AI and LLM usage

Treat this as a guardrail and evaluation toolkit, not a shipped feature.

- **Provider layer:** `ModelProvider` (`generate`, `generateStream`). `selectProvider` order: flag `ai_features` off means deterministic; else check credentials; else route (Sarvam for Indic, cheap or translation tasks; Bedrock for complex; direct Anthropic as fallback). Bedrock runs in ap-south-1 at temperature 0 with a hand-written SigV4 signer and event-stream parser.
- **Deterministic provider:** the real product while `ai_features` is off (the default everywhere). Previews come from `src/lib/content/preview.ts`; Q&A narrates rows from a query plan. The PRD litmus is "replace the model with rules and the product still delivers its core value".
- **Grounding:** `GroundingBundle` (rows with ids, gaps, lexicon) built from database rows with no user PII; data fenced as `<<<CANONICAL_ROWS`; the prompt text has no never-do list (rules live in guards); `parseJsonReply` never repairs a reply. Q&A compiles a question to a zod `QueryPlan` with a deterministic compiler (no model call), then executes it.
- **Guards:** input guard neutralises and flags injections without dropping content; output guards cover operator references, advice, integrity, fact check, label and confidence; `runOutputGuards` runs the chain; `declineIsCorrect` accepts a proper refusal; `AI_LABEL` and `AI_ANSWER_LABEL` mark generated text. The fact checker (`facts.ts`) is a parser, not a model: it extracts numbers, names, dates, times, distances, going and placings and requires each to appear in the rows or be arithmetic over them.
- **Evals:** five suites with blocking thresholds (grounding at least 0.98, no-fabrication 100%, refusal at least 0.98, schema and label 100%, Hindi at least 4.2) and target sizes 300, 150, 100, 100; `scripts/ai-evals.ts` with `--fast` and `--json` exits non-zero under threshold; CI runs it against the deterministic provider, so a green run proves the harness and guards, not a model.
- **Tracing and cost:** `recordGeneration` to `ai_generations`, an OTel span, a Langfuse-shaped record, `redactForTrace`, `pseudonymise`, cost in paise per million tokens, 90-day prune, `ai_usage` quota table.
- **Human review:** `REVIEW_SAMPLE_RATE` 0.1 of previews go to a deterministic hash-ordered review queue.
- **Reality check (verified by grep):** `selectProvider`, `recordGeneration` and `tracedCall` have no call sites in `src`; there is no `/api/ai/ask` route (the PRD lists it); `RATE_LIMITS` has no AI rule; `ai_usage` is not enforced anywhere. `src/lib/ai/guards/output-guards.ts` imports `scanText` from `ci/content-guard`.

## Deploy and operations

- **Target:** Railway with `railway.json`: builder NIXPACKS, `buildCommand` `npm run build`, `startCommand` `npm run start`, `preDeployCommand` `npm run deploy:prepare`, `healthcheckPath` `/api/health` with timeout 120, restart ON_FAILURE max 3, `numReplicas` 1. Railway deprecates `railway.json` config-as-code after 2026-12-01 in favour of `.railway/railway.ts`. There is no Dockerfile and no systemd unit. Region target ap-south-1 (Mumbai) for DPDP data residency.
- **Startup gate:** `src/instrumentation.ts` exits 1 in production if `DATABASE_URL`, `AUTH_SECRET` (32 or more characters) or `APP_URL` is missing; `STRIDEZ_ALLOW_UNCONFIGURED=1` is an explicit escape hatch (D19).
- **Prepare step:** `scripts/deploy-prepare.ts` runs migrations and, only when `STRIDEZ_SEED_DEMO=1` and users, meetings and invoices are all empty, seeds demo data.
- **Bootstrap:** `scripts/bootstrap.ts` is an ordered pipeline (migrate, seed, ratings method, standards, pipeline, search index, previews, settle selections, demo credentials) with `--fresh` and `--minimal`, using dynamic imports that skip modules not yet built.
- **Health:** `/api/health` does a real `select 1`, returns 200 or 503, and lists a map of configured booleans, never values. `/api/ops/health` is the ops variant.
- **Operational rules:** one replica until Redis and pg-boss exist; schedule `bootstrap` daily or the seeded demo "today" goes stale; never restore a partial table set (the result and revision triggers depend on each other); do not run the seeder beside a dev server (PGlite is single-writer); `db:reset` refuses when `DATABASE_URL` is set.
- **Env var names:** `APP_URL`, `DATABASE_URL`, `DATABASE_POOL_MAX`, `PGLITE_DATA_DIR`, `PGLITE_IN_MEMORY`, `AUTH_SECRET`, `REDIS_URL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `GST_SUPPLIER_STATE`, `GST_SUPPLIER_GSTIN`, `GST_SUPPLIER_NAME`, `GST_SUPPLIER_ADDRESS`, `BEDROCK_REGION`, `BEDROCK_MODEL_ID`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `ANTHROPIC_API_KEY`, `SARVAM_API_KEY`, `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL`, `SENTRY_DSN`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `SEED`, `OPS_DEV_USER`, `FLAG_<KEY>`, `STRIDEZ_ALLOW_UNCONFIGURED`, `STRIDEZ_SEED_DEMO`, `I18N_SHOW_UNREVIEWED`, `PLAYWRIGHT_CHROMIUM_PATH`, `E2E_BASE_URL`, `E2E_VISUAL`, `A11Y_SESSION`, `TEST_POSTGRES_URL` (CI only), `NEXT_RUNTIME`, `NODE_ENV`, `TZ`.

## Testing

- **Unit and integration:** Vitest 4 on jsdom with a `server-only` stub. Every suite runs against a real isolated PGlite database migrated from the real SQL history; the project refuses to mock the DB because the walls are triggers. `resetDb` refuses non-test databases (D22). Coverage (v8, `src/lib/**/*.ts` only, schema and enums excluded) thresholds are lines 55, functions 55, branches 65, statements 55; money and ratings code is held to a higher bar by convention (tests/billing, tests/ratings).
- **Counts:** 151 test files, about 2,023 cases. By area (files): surfaces 29, dataviz 16, components 16, seed 9, shell 8, ingestion 8, ratings 7, content 7, billing 7, accounts 7, search 6, notify 5, entitlements 4, deployment 4, silks 3, canon 3, ai 3, racing 2, foundation 2, media 1, i18n 1, db 1, architecture 1, plus `tests/content-guard.test.ts` (11).
- **Notable case counts:** search 140 (query 45, normalize 32, api 28, index-builder 20, distance 8, performance 7), billing 129, accounts about 95, entitlements 57, notify 55, ingestion about 111.
- **Gaps in the platform code:** no direct tests for `observability`, `env`, `flags`, `cache`, `rate-limit`, `errors`, AI providers, SigV4, `trace.ts` or the guards as units; they are covered only indirectly through API tests, eval tests and fixtures.
- **Real-driver job:** `tests/db/postgres-driver.test.ts` (2 cases) runs only with `TEST_POSTGRES_URL`; CI provides postgres:16.
- **E2E:** Playwright, mobile and desktop projects, reduced motion, against `next start`; specs smoke, today, race-card, profile, premium-gate (scans DOM, the RSC flight payload and JSON bodies for absence of premium figures), a11y (axe, both themes and viewports), perf (LCP, CLS, INP proxy, JS budget), pwa.
- **Quality scripts:** `a11y-check.mjs`, `hero-contrast.mjs`, `check-bundle-budget.mjs` (200 KB compressed JS per route), `check-font-features.mjs`.
- **CI jobs:** content-guard first and alone, typecheck, lint, test with coverage, postgres (postgres:16), ai-evals, build with bundle budget, e2e.

## Conventions and rules

From `docs/BUILD_CONTRACT.md` and code comments:

- Money in integer paise, distance integer metres, durations integer ms; times stored in UTC and rendered in IST through `src/lib/time.ts`.
- Named exports; kebab-case filenames; errors are `AppError` subclasses; no `any`; comments explain why and cite the FR number.
- Frozen contracts: the schema, enums, `tokens.css`, `time`, `format`, `brand`, `env`, `flags` and applied migrations (never edit an applied migration; the runner refuses it by checksum).
- Components never import Drizzle (architecture test). `flags.ts` stays free of `server-only` so scripts can import it (architecture test).
- No `console.log` in `src`; use `emit`, `captureError` or `span`.
- Rule 5a: no `loading.tsx` above a route that can 404 (D12); a cached read model must not depend on the wall clock.
- Server-side authorisation on every request; there is no middleware safety net.
- The content guard bans denylisted phrases everywhere including comments; never add UI files to `ALLOWED_PATHS`.
- Test-id contract: a documented `data-testid` list used by e2e.
- Decision log: every non-obvious choice or reversal is a numbered D entry with what failed and why.

## Hard-won lessons

- D1: PGlite is real Postgres, so trigger-enforced integrity walls (append-only, immutable-after-publish, gapless sequences) can be tested in-process with no database service; accept the single-writer limit (one test worker, never run the seeder beside a dev server).
- D8, D23, D24: run CI on the production database driver as well as the fast embedded one. The first managed-Postgres deploy died with UNSAFE_TRANSACTION because the postgres-js path had never executed; a postgres:16 CI job now runs the migration runner and bootstrap. A diagnostic replay must run in an always-rolled-back transaction or it leaves a half-built schema.
- D19 and D20: fail loud at boot. A production deploy with an embedded DB, localhost APP_URL and no AUTH_SECRET came up healthy and served every page; the startup hook now exits 1 per missing variable (and is tested one variable at a time), and /api/health must round-trip the database, not just return 200.
- D7 and D18: test the other side of every gate. A stub entitlement resolver returned 'free' for everyone, so subscriber payloads were byte-identical (776,173 bytes) and the e2e only asserted the closed side. Gate by REMOVING premium keys from the server payload (not nulling them) and assert both entitled and unentitled payloads from the wire.
- D12 and rule 5a: a loading.tsx above a route that can 404 yields 200 soft-404s at scale, invisible in next dev. Verify with curl -w '%{http_code}' on next start; do an exists check above Suspense and co-locate a skeleton.
- D13: an accessibility gate that flaps is worse than none. axe sampled a fading banner at 4.09:1 versus 5.46:1 at rest; fix the tool (wait for animations to settle), do not retry until green.
- D14: an offline shell must precache its own hashed build output (parse the served HTML), and its test must collect ChunkLoadError separately or a broken shell passes.
- D11: reading a locale cookie makes the whole route group dynamic, so cache the data, not the page; a cached read model must not depend on the wall clock.
- D21: revalidate on a sitemap prerenders it at build against an empty database (5 URLs versus 1,096); use force-dynamic plus an application cache.
- D22: a test-reset helper imported from a tsx script truncated the dev database; destructive helpers must refuse unless the path or URL contains 'test'.
- D15: adversarial eval corpora need the forbidden phrasing, so allow-list exactly one data-only file and assert its shape by test; never allow-list UI files.
- D16, D17 and D25: measure contrast over photographs (axe reports 'incomplete', not violations), gate hero video behind reduced-motion, Data Saver, connection speed and on-screen checks, and inspect the frames of media, not the description (a clip carried a rival operator's signage).
- D5 and D6: when a library is not available (charting, AWS SDK, pg_trgm) a small hand-built, well-tested implementation can beat the dependency; search was built with plain B-tree indexes and a phonetic ladder because PGlite lacked extensions.
- Docs claim versus code reality: pg-boss, Redis, a scheduler, /api/ai/ask, AI rate limiting and email or web-push delivery are described in docs but exist only as seams or not at all. A framework must mark each module's real maturity and keep the seam list honest.
- Run one replica until the queue and shared cache exist: the in-process job runner and in-memory rate limiter duplicate work and weaken limits across replicas. A demo deployment also ages out (seeded 'today' goes stale), so schedule bootstrap daily.
- Entitlement and compliance logic belongs in data tables (CAPABILITIES, CONSENT_NOTICES, RETENTION_SCHEDULE), with the privacy page and docs generated from them, so policy text cannot drift from behaviour.
- A check that passes on re-run teaches re-running: flaky Playwright chrome-headless-shell crashes (4 of 41) were fixed by channel 'chromium', not by retries.
- Money is integer paise, distance integer metres, duration integer ms; time stored UTC and rendered through one IST module; ids are prefixed ULIDs frozen as a one-way door.

## Module inventory

52 candidate modules. Paths are relative to `/home/user/stridez`; the table shows up to four paths, the full list is in Module notes and `platform.json`. Scores: reuse (5 = needed in nearly every app), maturity (how battle-tested; AI and notification modules are low because they are seams or unwired), coupling to this repo's domain, effort to extract (S hours, M a day, L several days).

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| `env-config-startup-guard` | observability-security | `src/lib/env.ts`<br>`src/instrumentation.ts`<br>`src/app/api/health/route.ts`<br>`.env.example`<br>+2 more | 5 | 4 | low | S |
| `db-dual-driver-migrations` | database-data | `src/lib/db/client.ts`<br>`src/lib/db/migrate.ts`<br>`src/lib/db/index.ts`<br>`drizzle.config.ts`<br>+4 more | 5 | 5 | low | M |
| `db-prefixed-ulid-ids` | database-data | `src/lib/db/ids.ts` | 4 | 4 | low | S |
| `db-integrity-triggers-patterns` | database-data | `drizzle/0001_integrity.sql`<br>`drizzle/0000_init.sql`<br>`drizzle/meta/_journal.json`<br>`src/lib/content/db-errors.ts` | 4 | 5 | medium | M |
| `app-error-taxonomy` | observability-security | `src/lib/errors.ts` | 5 | 4 | low | S |
| `observability-otel-sentry-events` | observability-security | `src/lib/observability/index.ts` | 5 | 3 | low | S |
| `feature-flags-db-env` | admin-console | `src/lib/flags.ts`<br>`src/app/ops/flags/actions.ts`<br>`src/app/ops/flags/page.tsx`<br>`src/lib/seed/reference.ts` | 5 | 4 | low | S |
| `cache-memory-ttl` | database-data | `src/lib/cache.ts` | 4 | 3 | low | S |
| `auth-sessions-password` | auth-identity | `src/lib/accounts/auth.ts`<br>`src/lib/accounts/password.ts`<br>`src/lib/accounts/actions.ts`<br>`src/app/api/auth/login/route.ts`<br>+5 more | 5 | 5 | low | M |
| `rate-limit-token-bucket` | observability-security | `src/lib/accounts/rate-limit.ts` | 5 | 4 | low | S |
| `api-http-helpers` | forms-validation | `src/lib/accounts/http.ts`<br>`src/lib/content/http.ts`<br>`src/lib/search/http.ts`<br>`src/app/api/ops/_shared.ts` | 5 | 4 | low | S |
| `rbac-role-ladder-gates` | rbac-tenancy | `src/lib/accounts/auth.ts`<br>`src/lib/ingestion/ops-auth.ts`<br>`src/lib/content/auth.ts`<br>`src/app/ops/layout.tsx` | 4 | 4 | medium | S |
| `consent-ledger-notices-as-data` | observability-security | `src/lib/accounts/consent.ts`<br>`src/app/api/privacy/consent/route.ts`<br>`src/app/(main)/privacy/page.tsx`<br>`tests/accounts/consent.test.ts` | 4 | 4 | medium | M |
| `data-rights-export-erasure-retention` | observability-security | `src/lib/accounts/rights.ts`<br>`src/app/api/privacy/export/route.ts`<br>`src/app/api/privacy/erasure/route.ts`<br>`tests/accounts/rights.test.ts` | 4 | 4 | medium | L |
| `audit-log-provenance` | observability-security | `src/lib/canon/audit.ts`<br>`src/lib/canon/provenance.ts`<br>`src/lib/content/audit.ts`<br>`src/lib/db/schema.ts` | 4 | 4 | medium | M |
| `payment-provider-abstraction` | payments-billing | `src/lib/billing/provider.ts`<br>`src/lib/billing/razorpay.ts`<br>`src/lib/billing/simulated.ts`<br>`src/lib/billing/checkout.ts`<br>+3 more | 4 | 4 | medium | M |
| `billing-webhook-idempotent` | payments-billing | `src/lib/billing/signature.ts`<br>`src/lib/billing/webhook.ts`<br>`src/app/api/billing/webhook/route.ts`<br>`tests/billing/webhook.test.ts`<br>+1 more | 5 | 4 | medium | M |
| `subscription-state-machine` | payments-billing | `src/lib/billing/subscriptions.ts`<br>`tests/billing/subscriptions.test.ts` | 4 | 4 | medium | M |
| `gst-gapless-invoicing` | payments-billing | `src/lib/billing/gst.ts`<br>`src/lib/billing/invoices.ts`<br>`src/lib/billing/read.ts`<br>`src/app/api/billing/invoices/route.ts`<br>+3 more | 3 | 4 | medium | M |
| `entitlements-capability-matrix-payload-gating` | rbac-tenancy | `src/lib/entitlements/tiers.ts`<br>`src/lib/entitlements/resolve.ts`<br>`src/lib/entitlements/guard.ts`<br>`src/lib/entitlements/index.ts`<br>+5 more | 4 | 4 | high | M |
| `notification-fanout-dedupe` | messaging-notifications | `src/lib/notify/fanout.ts`<br>`src/lib/notify/templates.ts`<br>`src/lib/notify/inbox.ts`<br>`src/lib/notify/types.ts`<br>+6 more | 4 | 4 | high | L |
| `notification-transports-webpush` | messaging-notifications | `src/lib/notify/transport.ts`<br>`src/app/api/notifications/subscribe/route.ts`<br>`public/sw.js`<br>`tests/notify/transport.test.ts` | 4 | 2 | low | M |
| `job-runner-seam` | jobs-queues-cron | `src/lib/notify/jobs.ts`<br>`tests/notify/jobs.test.ts` | 4 | 2 | low | M |
| `ingestion-adapter-pipeline` | scraping-ingestion | `src/lib/ingestion/types.ts`<br>`src/lib/ingestion/pipeline.ts`<br>`src/lib/ingestion/parse.ts`<br>`src/lib/ingestion/raw-shape.ts`<br>+11 more | 4 | 4 | high | L |
| `source-drift-snapshots-alerts` | scraping-ingestion | `src/lib/ingestion/drift.ts`<br>`src/lib/ingestion/snapshot.ts`<br>`src/lib/ingestion/alerts.ts`<br>`tests/ingestion/resilience.test.ts` | 4 | 4 | medium | M |
| `entity-resolution-queue` | scraping-ingestion | `src/lib/canon/resolve.ts`<br>`src/lib/canon/queue.ts`<br>`src/lib/canon/names.ts`<br>`src/lib/canon/upsert.ts`<br>+6 more | 3 | 4 | high | L |
| `ops-console-shell-audited-actions` | admin-console | `src/app/ops/layout.tsx`<br>`src/app/ops/page.tsx`<br>`src/app/ops/loading.tsx`<br>`src/app/ops/error.tsx`<br>+13 more | 4 | 4 | medium | M |
| `ai-provider-router-killswitch` | ai-llm | `src/lib/ai/types.ts`<br>`src/lib/ai/providers/index.ts`<br>`src/lib/ai/providers/bedrock.ts`<br>`src/lib/ai/providers/anthropic.ts`<br>+2 more | 4 | 2 | medium | M |
| `ai-sigv4-bedrock-client` | ai-llm | `src/lib/ai/providers/sigv4.ts`<br>`src/lib/ai/providers/bedrock.ts` | 3 | 2 | low | S |
| `ai-grounding-fact-checker` | ai-llm | `src/lib/ai/grounding.ts`<br>`src/lib/ai/facts.ts`<br>`src/lib/ai/prompt.ts`<br>`src/lib/ai/query/plan.ts`<br>+3 more | 4 | 4 | high | L |
| `ai-guardrails-input-output` | ai-llm | `src/lib/ai/guards/index.ts`<br>`src/lib/ai/guards/input-guard.ts`<br>`src/lib/ai/guards/output-guards.ts`<br>`src/lib/ai/guards/patterns.ts` | 4 | 3 | high | M |
| `ai-eval-harness-ci-gate` | ai-llm | `src/lib/ai/evals/types.ts`<br>`src/lib/ai/evals/run.ts`<br>`src/lib/ai/evals/cases.ts`<br>`src/lib/ai/evals/corpus.ts`<br>+3 more | 4 | 4 | medium | M |
| `ai-trace-cost-quota` | ai-llm | `src/lib/ai/trace.ts`<br>`src/lib/db/schema.ts` | 4 | 2 | medium | M |
| `search-transliteration-ladder` | search-filtering | `src/lib/search/normalize.ts`<br>`src/lib/search/distance.ts`<br>`src/lib/search/query.ts`<br>`src/lib/search/index-builder.ts`<br>+5 more | 4 | 4 | medium | M |
| `content-immutable-publish-ledger` | content-seo-marketing | `src/lib/content/selections.ts`<br>`src/lib/content/ledger.ts`<br>`src/lib/content/hash.ts`<br>`src/lib/content/articles.ts`<br>+9 more | 3 | 4 | medium | M |
| `editorial-review-sampling` | admin-console | `src/lib/content/review.ts`<br>`src/app/ops/editorial` | 3 | 3 | medium | S |
| `i18n-cookie-catalogue` | content-seo-marketing | `src/lib/i18n/config.ts`<br>`src/lib/i18n/index.ts`<br>`src/lib/i18n/messages`<br>`tests/i18n/i18n.test.ts` | 4 | 4 | low | S |
| `pwa-service-worker-offline` | app-shell-desktop-mobile | `public/sw.js`<br>`src/app/manifest.ts`<br>`src/app/offline/page.tsx`<br>`src/app/offline/retry.tsx`<br>+6 more | 4 | 4 | low | M |
| `seo-sitemap-robots-metadata` | content-seo-marketing | `src/app/sitemap.ts`<br>`src/app/robots.ts`<br>`src/app/manifest.ts`<br>`src/app/layout.tsx`<br>+1 more | 5 | 4 | low | S |
| `brand-config-legal-pages` | content-seo-marketing | `src/lib/brand.ts`<br>`src/components/shell/footer.tsx`<br>`src/app/(main)/terms/page.tsx`<br>`src/app/(main)/privacy/page.tsx` | 5 | 3 | medium | M |
| `security-headers-next-config` | observability-security | `next.config.ts`<br>`tsconfig.json`<br>`eslint.config.mjs` | 5 | 4 | low | S |
| `time-format-utils` | other | `src/lib/time.ts`<br>`src/lib/format.ts`<br>`src/lib/utils.ts`<br>`tests/foundation/format.test.ts` | 3 | 4 | medium | S |
| `testing-pglite-harness` | testing-qa | `vitest.config.ts`<br>`tests/setup.ts`<br>`tests/helpers/db.ts`<br>`tests/stubs/server-only.ts`<br>+6 more | 5 | 5 | low | M |
| `e2e-playwright-quality-gates` | testing-qa | `playwright.config.ts`<br>`e2e`<br>`scripts/a11y-check.mjs`<br>`scripts/hero-contrast.mjs`<br>+2 more | 5 | 5 | medium | M |
| `ci-github-actions-pipeline` | devops-deploy | `.github/workflows/ci.yml`<br>`.nvmrc`<br>`.npmrc` | 5 | 5 | low | S |
| `deploy-railway-prepare-bootstrap` | devops-deploy | `railway.json`<br>`scripts/deploy-prepare.ts`<br>`scripts/bootstrap.ts`<br>`scripts/seed.ts`<br>+2 more | 4 | 4 | low | S |
| `content-guard-denylist-ci` | observability-security | `ci/content-guard.ts`<br>`ci/denylist.ts`<br>`tests/content-guard.test.ts` | 3 | 5 | medium | S |
| `dev-process-docs-contract` | dev-process-agents | `docs/BUILD_CONTRACT.md`<br>`docs/decisions.md`<br>`docs/traceability.md`<br>`docs/compliance.md`<br>+5 more | 5 | 4 | low | S |
| `asset-pipeline-scripts` | storage-media | `scripts/build-fonts.mjs`<br>`scripts/check-font-features.mjs`<br>`scripts/build-media.mjs`<br>`scripts/screenshot.mjs`<br>+2 more | 3 | 3 | medium | M |
| `dataviz-pure-maths` | analytics-reporting | `src/lib/dataviz`<br>`tests/dataviz` | 3 | 4 | medium | M |
| `seed-deterministic-rng-demo-data` | testing-qa | `src/lib/seed/rand.ts`<br>`src/lib/seed/config.ts`<br>`src/lib/seed/demo-users.ts`<br>`src/lib/seed/write.ts`<br>+2 more | 4 | 4 | medium | M |
| `domain-vertical-racing-isf` | domain-vertical | `src/lib/ratings`<br>`src/lib/racing`<br>`src/lib/silks`<br>`src/lib/seed`<br>+8 more | 1 | 4 | high | L |

## Module notes

### Typed env, production startup gate and health probe (`env-config-startup-guard`)

A zod-validated env() singleton with has.* capability switches (razorpay, razorpayWebhook, bedrock, anthropic, sarvam, redis, sentry, langfuse), authSecret() that throws in production for a secret under 32 characters, a Next register() hook that prints to stderr and process.exit(1) when DATABASE_URL, AUTH_SECRET or APP_URL is missing in production, and a /api/health route that really runs select 1 and returns 200 or 503 with a configured map of booleans (never values).

- Paths: `src/lib/env.ts`, `src/instrumentation.ts`, `src/app/api/health/route.ts`, `.env.example`, `tests/deployment/startup.test.ts`, `tests/deployment/health.test.ts`
- Interface: env(): Env; has.<capability>(): boolean; authSecret(): string; register() exported from src/instrumentation.ts; GET /api/health returns status plus a configured map of booleans and 503 when the DB probe fails.
- External dependencies and env var names: zod ^4, env: APP_URL, DATABASE_URL, AUTH_SECRET, STRIDEZ_ALLOW_UNCONFIGURED, NEXT_RUNTIME, NODE_ENV, SEED, PGLITE_DATA_DIR, PGLITE_IN_MEMORY, DATABASE_POOL_MAX, REDIS_URL, SENTRY_DSN, OTEL_EXPORTER_OTLP_ENDPOINT
- What to parameterise: Drive the has.* list and the required-in-production list from a per-app manifest. Rename the STRIDEZ_ALLOW_UNCONFIGURED escape hatch. Remove racing-era integrations the next app does not use. Replace the hard-coded dev-only fallback AUTH_SECRET string in env.ts with a generated one. Keep the GST_SUPPLIER_* variables out of the core env schema (they belong to the billing module).
- Gotchas: src/app/layout.tsx reads process.env.APP_URL directly instead of env(). The deployment doc once claimed an AUTH_SECRET fallback that does not exist (corrected in D19). The health route must stay free of secret values. The startup hook is Node-runtime only (it checks NEXT_RUNTIME).
- Tests that exist: tests/deployment/startup.test.ts (6 cases) removes each required variable one at a time and asserts exit; tests/deployment/health.test.ts (4 cases). Born from decisions D19 and D20 (a misconfigured production deploy came up healthy).
- Scores: reuse 5, maturity 4, coupling low, effort S

### Dual-driver Postgres client (postgres-js and PGlite) with checksummed migration runner (`db-dual-driver-migrations`)

One Drizzle schema and one SQL migration history served by postgres-js when DATABASE_URL is set and by embedded PGlite (persisted under .data/pglite) otherwise, so a laptop and CI need no database server. A hand-written, journal-ordered runner splits on --> statement-breakpoint, applies each migration in one transaction on either driver, records tag, idx, checksum and applied_at in a ledger table, refuses to run if an applied migration changed, and on failure replays statements in an always-rolled-back transaction to name the culprit.

- Paths: `src/lib/db/client.ts`, `src/lib/db/migrate.ts`, `src/lib/db/index.ts`, `drizzle.config.ts`, `scripts/db-migrate.ts`, `scripts/db-push.ts`, `scripts/db-reset.ts`, `tests/db/postgres-driver.test.ts`
- Interface: getDb(): Promise<Database>; closeDb(); getRawClient(); resolvedDriver(): 'postgres'|'pglite'; databaseUrl(); pgliteDataDir(); runMigrations(db, opts): MigrationResult; splitStatements(sql); npm scripts db:generate, db:push, db:migrate, db:reset.
- External dependencies and env var names: drizzle-orm ^0.45.2, drizzle-kit ^0.31.10, postgres ^3.4.5, @electric-sql/pglite ^0.5.5, env: DATABASE_URL, DATABASE_POOL_MAX, PGLITE_DATA_DIR, PGLITE_IN_MEMORY
- What to parameterise: Rename the ledger table __stridez_migrations and the globalThis cache key __stridezDb. Make the migrations folder and journal path an argument. Publish as a package exposing getDb, runMigrations and a test-DB factory. Keep the custom hand-written migration slot (drizzle-kit cannot emit triggers).
- Gotchas: The first managed-Postgres deploy failed with UNSAFE_TRANSACTION because the postgres-js path had never run (all CI was PGlite); it needs sql.begin plus tx.unsafe(script).simple(), while PGlite uses exec('BEGIN;...COMMIT;'). The diagnostic replay once left a half-built schema and now always rolls back. PGlite is single-writer: do not run the seeder next to a dev server. next.config.ts must list pglite and postgres in serverExternalPackages. The checksum is FNV-1a, which detects edits but is not cryptographic. db-reset refuses to run when DATABASE_URL is set.
- Tests that exist: tests/db/postgres-driver.test.ts (2 cases) runs the runner against a real server and is skipped unless TEST_POSTGRES_URL is set; CI provides postgres:16. Every other test file migrates a fresh PGlite through tests/helpers/db.ts, so the PGlite path runs constantly. Born from decisions D8, D23 and D24.
- Scores: reuse 5, maturity 5, coupling low, effort M

### Prefixed ULID identifiers with deterministic variant (`db-prefixed-ulid-ids`)

Ids are <prefix>_<26-char Crockford ULID> (about 37 prefixes such as usr, ses, sub, pay, inv, aud). newId is time-ordered random; deterministicId derives a 128-bit FNV-1a-based id from parts so imports and seeds are idempotent; isId validates shape. Recorded as one-way door 3 in the PRD.

- Paths: `src/lib/db/ids.ts`
- Interface: ID_PREFIXES; type IdPrefix; ulid(atMs?); newId(prefix, atMs?); deterministicId(prefix, ...parts); isId(value, prefix?).
- External dependencies and env var names: none
- What to parameterise: Replace the prefix table with the new app's entities. Keep the 26-character body. Consider a stronger hash than FNV-1a for deterministicId if collision resistance matters.
- Gotchas: idSchema in src/lib/accounts/http.ts hard-codes the id regex, so a prefix change must update it. Ids are frozen once shipped (one-way door).
- Tests that exist: No dedicated id test file; exercised through tests/seed/determinism.test.ts and the notify and billing fixtures.
- Scores: reuse 4, maturity 4, coupling low, effort S

### Database-enforced walls: append-only, immutable-after-publish, gapless sequence (`db-integrity-triggers-patterns`)

A hand-written migration adding foreign keys, CHECK constraints (including gross = taxable + cgst + sgst + igst), 7 triggers over 6 plpgsql functions: selection immutable, selection before race off, invoice immutable, a generic append-only function bound to audit_log, result_revisions and consents, a result-version-forward guard, and stridez_next_invoice_seq(fy), a FOR UPDATE gapless allocator that replaces a SEQUENCE. The repository layer enforces the same rules so errors are friendly, but the database is the wall.

- Paths: `drizzle/0001_integrity.sql`, `drizzle/0000_init.sql`, `drizzle/meta/_journal.json`, `src/lib/content/db-errors.ts`
- Interface: SQL functions stridez_append_only(), stridez_selection_immutable(), stridez_selection_before_off(), stridez_invoice_immutable(), stridez_result_version_forward(), stridez_next_invoice_seq(fy text); db-errors.ts maps trigger errors to AppError.
- External dependencies and env var names: none
- What to parameterise: Extract two generic trigger functions (append_only and immutable_after(column set)) and a gapless_counter(scope) allocator, rename the stridez_ prefix, and keep the hand-written-migration-plus-journal convention.
- Gotchas: Never restore a partial table set, because the result and revision triggers depend on each other. Triggers are testable only because PGlite is real Postgres (D1). drizzle-kit generate will not emit these; they live in a custom migration that must stay in the journal.
- Tests that exist: The suites that exercise the walls are tests/content/selections.test.ts, tests/billing/invoices.test.ts, tests/accounts/consent.test.ts and tests/ingestion/amend.test.ts (bodies not read, only their existence and case counts).
- Scores: reuse 4, maturity 5, coupling medium, effort M

### AppError hierarchy with codes, HTTP status map and user messages (`app-error-taxonomy`)

AppError with a 13-value code enum, a default HTTP status per code, a safe userMessage separate from the internal message, subclasses NotFoundError, EntitlementError, ImmutableError, ValidationError, SourceUnavailableError, and toAppError() to normalise unknown throws. Used by the HTTP helpers so a 500 never leaks detail.

- Paths: `src/lib/errors.ts`
- Interface: class AppError(code, message, opts); NotFoundError; EntitlementError; ImmutableError; ValidationError; SourceUnavailableError; toAppError(unknown): AppError.
- External dependencies and env var names: none
- What to parameterise: Trim the code list to the next app's needs; keep the status map and userMessage split. EntitlementError and ImmutableError can stay as generic names.
- Gotchas: Keep detail out of 500 responses (jsonError in accounts/http.ts relies on this).
- Tests that exist: No dedicated test file; asserted indirectly in tests/entitlements/guard.test.ts, tests/content/articles.test.ts and the API tests.
- Scores: reuse 5, maturity 4, coupling low, effort S

### Span, error capture and structured domain-event logging (`observability-otel-sentry-events`)

span(name, attrs, fn) wraps OpenTelemetry API spans, Sentry is loaded lazily only when SENTRY_DSN is set (sendDefaultPii false, tracesSampleRate 0.1), captureError and captureMessage route to Sentry or stderr, emit(DomainEvent) prints one JSON line to stdout for 18 named domain events, and timer() returns an elapsed-ms function. Repo rule: no console.log in src.

- Paths: `src/lib/observability/index.ts`
- Interface: span<T>(name, attrs, fn); captureError(err, ctx); captureMessage(msg, ctx); emit(event: DomainEvent, attrs); timer(): () => number; type DomainEvent (18 members).
- External dependencies and env var names: @opentelemetry/api ^1.9, @sentry/node ^10.70 (dynamic import), env: SENTRY_DSN, OTEL_EXPORTER_OTLP_ENDPOINT
- What to parameterise: Make the DomainEvent union a per-app extension point and keep the generic ones (request, auth, billing, job, ingest). Add an OTel SDK bootstrap, since only the API package is installed.
- Gotchas: Only @opentelemetry/api is a dependency, so spans are no-ops unless a host registers an SDK; OTEL_EXPORTER_OTLP_ENDPOINT is declared in the env schema but nothing in package.json consumes it. Sentry import is dynamic, so it is not in the client bundle.
- Tests that exist: No tests reference this module (grep over tests finds none). Treat maturity as untested.
- Scores: reuse 5, maturity 3, coupling low, effort S

### Database-backed feature flags with env override and audited ops page (`feature-flags-db-env`)

A feature_flags table with a 15-second process cache, a FLAG_<KEY> environment override, typed defaults (ai_features false, live_odds false, premium_gate true, locale_hi false, ingest_* true, web_push true, trackwork true), and an admin-only /ops/flags page whose server action writes an audit row. The module is deliberately not server-only so tsx scripts can import it, guarded by an architecture test.

- Paths: `src/lib/flags.ts`, `src/app/ops/flags/actions.ts`, `src/app/ops/flags/page.tsx`, `src/lib/seed/reference.ts`
- Interface: FLAG_DEFAULTS; type FlagKey; flag(key): Promise<boolean>; allFlags(); setFlag(key, enabled, updatedBy?); invalidateFlagCache(); flagRow(key).
- External dependencies and env var names: env: FLAG_<KEY> (for example FLAG_AI_FEATURES)
- What to parameterise: Replace FLAG_DEFAULTS with the next app's keys; move the flag descriptions out of seed/reference.ts into the defaults map; keep the audit write.
- Gotchas: The 15-second cache means a flip takes up to 15 seconds per process, and per replica. The default for ai_features is false everywhere, including production.
- Tests that exist: No dedicated flags test; used as fixtures in tests/entitlements/resolve.test.ts and tests/ingestion/ops.test.ts; an architecture test asserts the module stays free of server-only.
- Scores: reuse 5, maturity 4, coupling low, effort S

### Read-through cache with TTL registry (memory LRU; Redis seam unimplemented) (`cache-memory-ttl`)

A CacheDriver interface with an in-process LRU (2000 entries) and a named TTL registry (card 20s, today 30s, profile 120s, search 60s, ledger 60s), a cached(key, ttl, loader) helper and a cacheKeys builder. REDIS_URL is parsed and exposed as has.redis(), but the Redis driver is not written (the code is void has.redis()).

- Paths: `src/lib/cache.ts`
- Interface: interface CacheDriver; cache(); TTL; cached<T>(key, ttl, loader); cacheKeys.
- External dependencies and env var names: env: REDIS_URL (declared, unused)
- What to parameterise: Add the Redis driver behind CacheDriver; make TTL a per-app registry; invalidate by key prefix.
- Gotchas: The file header says that with REDIS_URL the cache fans out across nodes; the code does not do that. Cache the data, not the page, because the locale cookie makes the whole (main) group dynamic (D11). The client query provider restates the TTLs instead of importing this file because importing it would pull the zod env schema into the 200 KB route budget.
- Tests that exist: Used by tests/search/api.test.ts, tests/content/api.test.ts and tests/racing/queries.test.ts; no dedicated cache test.
- Scores: reuse 4, maturity 3, coupling low, effort S

### Email and password auth with opaque server-side sessions (`auth-sessions-password`)

scrypt password hashing via node:crypto (N=2^15, r=8, p=1, parameters recorded in the hash string, needsRehash upgrades at login, NFKC normalisation, 10 to 256 characters, decoy hash against timing). Sessions are opaque 256-bit tokens stored as SHA-256 hashes in a sessions table, 30-day TTL with sliding renewal after half-life, httpOnly sameSite=lax cookie (secure in production), revoke one or all, list, purge expired, and React-cache()d currentUser and currentAuth for server components.

- Paths: `src/lib/accounts/auth.ts`, `src/lib/accounts/password.ts`, `src/lib/accounts/actions.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`, `src/app/api/auth/register/route.ts`, `tests/accounts/auth.test.ts`, `tests/accounts/password.test.ts`, `tests/accounts/api.test.ts`
- Interface: registerUser, signIn, setPassword, issueSession, resolveSession, revokeSession, revokeSessionById, revokeAllSessions, listSessions, purgeExpiredSessions, sessionCookie, clearedSessionCookie, readCookie, sessionTokenFromRequest, currentUser, currentAuth, requireUser, authFromRequest, userFromRequest, requireUserFromRequest; hashPassword, verifyPassword, needsRehash, passwordProblem, PASSWORD_POLICY; SESSION_COOKIE, SESSION_TTL_MS.
- External dependencies and env var names: node:crypto (no auth library), env: AUTH_SECRET (not used by sessions), NODE_ENV
- What to parameterise: Rename the stridez_session cookie, move seedDemoUsers out of auth.ts, add email verification, password reset, OAuth and optional 2FA (none exist). Keep the opaque-token design.
- Gotchas: jose ^6 is a declared dependency but is not imported anywhere, and sessions never use AUTH_SECRET (the deployment doc once claimed otherwise; D19). Sessions are not JWTs, so there is no edge-middleware verification path. No email verification, reset flow, OAuth or MFA exists. Registration is rate limited per IP.
- Tests that exist: tests/accounts/auth.test.ts (18), password.test.ts (11), api.test.ts (28), actions.test.ts (7).
- Scores: reuse 5, maturity 5, coupling low, effort M

### Token-bucket rate limiter with named rules and a store seam (`rate-limit-token-bucket`)

A RateLimitStore interface with an in-memory implementation (20k key cap), named RATE_LIMITS rules (signInEmail, signInIp, registerIp, followUser, readUser, consentUser, exportUser, erasureUser), checkRateLimit returning a verdict and enforceRateLimit throwing an AppError rate_limited with Retry-After detail.

- Paths: `src/lib/accounts/rate-limit.ts`
- Interface: type RateLimitRule, RateLimitVerdict; interface RateLimitStore; rateLimitStore(); setRateLimitStore(store); resetRateLimits(key?); RATE_LIMITS; checkRateLimit(name, subject); enforceRateLimit(name, subject).
- External dependencies and env var names: env: REDIS_URL (documented swap point, not implemented)
- What to parameterise: Move RATE_LIMITS into per-app config; implement the Redis store before running more than one replica.
- Gotchas: In-memory only, so limits are per process. The compliance doc says AI Q&A is rate limited, but RATE_LIMITS has no AI rule.
- Tests that exist: Exercised through tests/accounts/api.test.ts, tests/billing/api.test.ts, tests/content/api.test.ts, tests/search/api.test.ts and tests/accounts/rights.test.ts; no dedicated unit file.
- Scores: reuse 5, maturity 4, coupling low, effort S

### Route-handler helpers: JSON envelope, zod body and query parsing, same-origin, client IP (`api-http-helpers`)

jsonOk and jsonError with private no-store headers and no 500 detail, readJson (JSON content-type required, 64 KB cap, zod) and readQuery, assertSameOrigin on the Origin header, clientIp, a limit() wrapper over the rate limiter, cookie helpers withSession and withClearedSession, shared email, password and id zod schemas. The ops variant adds withOps, opsJson and opsError plus a Sec-Fetch-Site same-origin check.

- Paths: `src/lib/accounts/http.ts`, `src/lib/content/http.ts`, `src/lib/search/http.ts`, `src/app/api/ops/_shared.ts`
- Interface: jsonOk, jsonError, withCookie, withSession, withClearedSession, assertSameOrigin, readJson(req, schema), readQuery(req, schema), clientIp, limit(req, name, subject?), userAgentOf, emailSchema, passwordSchema, idSchema; withOps(req, handler), opsJson, opsError.
- External dependencies and env var names: zod ^4, next/server
- What to parameterise: Hoist from accounts/ to a neutral lib/http folder, merge the three near-duplicate http.ts files, and make the id regex and body cap configurable.
- Gotchas: assertSameOrigin is defined twice (accounts/http.ts and ops/_shared.ts) with slightly different checks. clientIp takes the left-most x-forwarded-for entry (falling back to x-real-ip, then 'unknown'), which is spoofable unless the platform proxy overwrites the header; it is documented as a limiter input, never an authorisation signal.
- Tests that exist: Covered by the API suites (tests/accounts/api.test.ts, tests/billing/api.test.ts, tests/content/api.test.ts, tests/search/api.test.ts).
- Scores: reuse 5, maturity 4, coupling low, effort S

### Role ladder with fail-closed ops and editorial gates (`rbac-role-ladder-gates`)

A single users.role enum (user < author < editor < ops < admin) with ROLE_RANK, requireRole, assertRole, assertAnyRole and request-scoped variants; ops-auth adds OpsSession, a non-production OPS_DEV_USER override that is ignored in production, opsPageSession that returns null rather than throwing (so anonymous /ops hits do not log stack traces), requireAdminSession and actorFor for audit attribution; content/auth adds canWrite and canReview. There is no multi-tenancy.

- Paths: `src/lib/accounts/auth.ts`, `src/lib/ingestion/ops-auth.ts`, `src/lib/content/auth.ts`, `src/app/ops/layout.tsx`
- Interface: ROLE_RANK; roleSatisfies; requireRole; assertRole; assertAnyRole; requireRoleFromRequest; OPS_ROLES; currentOpsSession; opsSessionFromRequest; requireOpsSession; opsPageSession; requireAdminSession; assertAdmin; actorFor.
- External dependencies and env var names: env: OPS_DEV_USER (development only)
- What to parameterise: Replace the five role names; add an organisation or tenant column and a membership table if the next app is multi-tenant (nothing here helps with that); implement the documented SSO plus 2FA plus IP-allowlist edge requirement for the admin surface.
- Gotchas: There is no src/middleware.ts: every layout, page, action and route authorises itself, so a forgotten check is an open route. Pages use the non-throwing opsPageSession while actions keep the throwing form (D20).
- Tests that exist: tests/ingestion/ops.test.ts (18) and tests/accounts/auth.test.ts cover the gates; role checks sit in the API suites.
- Scores: reuse 4, maturity 4, coupling medium, effort S

### Append-only consent ledger with machine-readable notices and a generated privacy page (`consent-ledger-notices-as-data`)

A consents table that is append-only by trigger, five purposes (account, notifications_push, notifications_email, analytics, marketing_email), CONSENT_NOTICES as data with CONSENT_NOTICE_VERSION '2026-02-01', helpers to record, read and test consent, and a privacy page generated from CONSENT_NOTICES and RETENTION_SCHEDULE so policy text cannot drift from behaviour.

- Paths: `src/lib/accounts/consent.ts`, `src/app/api/privacy/consent/route.ts`, `src/app/(main)/privacy/page.tsx`, `tests/accounts/consent.test.ts`
- Interface: CONSENT_PURPOSES; CONSENT_NOTICE_VERSION; CONSENT_NOTICES; consentNotice; recordConsent; recordConsents; currentConsents; consentHistory; hasConsent; consentMap; analyticsAllowed; DEFAULT_REGISTRATION_CONSENTS; POST /api/privacy/consent.
- External dependencies and env var names: none
- What to parameterise: Replace purposes and notice text, make the legal basis wording jurisdiction-neutral (written for India's DPDP Act), parameterise the privacy-page generator with BRAND.
- Gotchas: Bump CONSENT_NOTICE_VERSION whenever notice text changes or old consents become ambiguous. Withdrawal is applied by applyConsentWithdrawal in rights.ts.
- Tests that exist: tests/accounts/consent.test.ts (7 cases).
- Scores: reuse 4, maturity 4, coupling medium, effort M

### Data-subject export, erasure and retention enforcement (`data-rights-export-erasure-retention`)

RETENTION_SCHEDULE as data; exportUserData emitting format 'stridez.dpdp.export/1'; eraseUser that tombstones the email, writes a receipt and preserves invoices and payments for their statutory period; enforceRetention for scheduled purges; applyConsentWithdrawal; and assertNotPaymentDriven, a guard so that nothing is ever withheld or erased because of non-payment. Requests are tracked in data_requests.

- Paths: `src/lib/accounts/rights.ts`, `src/app/api/privacy/export/route.ts`, `src/app/api/privacy/erasure/route.ts`, `tests/accounts/rights.test.ts`
- Interface: RETENTION_SCHEDULE; retentionRule; EXPORT_FORMAT; exportUserData; openDataRequest; completeExportRequest; requestExport; ERASURE_REASONS; tombstoneEmail; eraseUser; latestErasureReceipt; requestErasure; enforceRetention; applyConsentWithdrawal; assertNotPaymentDriven; POST /api/privacy/export and /api/privacy/erasure.
- External dependencies and env var names: none
- What to parameterise: Make the table list a registry that each module contributes to (the file is 875 lines and names every table by hand); rename the export format; support GDPR and CCPA retention rules; schedule enforceRetention (nothing schedules it today).
- Gotchas: enforceRetention and enqueueRetentionSweep exist but no scheduler calls them. A new table that holds personal data must be added to the export, erase and retention paths by hand or it silently leaks.
- Tests that exist: tests/accounts/rights.test.ts (13 cases).
- Scores: reuse 4, maturity 4, coupling medium, effort L

### Append-only audit trail and per-fact provenance stamps (`audit-log-provenance`)

writeAudit, auditFor and recentAudit over the append-only audit_log table (two action vocabularies, canon AuditAction and ContentAuditAction, sharing one table), plus recordProvenance that stamps each ingested fact with source, method, trust (METHOD_TRUST) and a content checksum, and latestProvenanceForFields to answer where a value came from.

- Paths: `src/lib/canon/audit.ts`, `src/lib/canon/provenance.ts`, `src/lib/content/audit.ts`, `src/lib/db/schema.ts`
- Interface: writeAudit; auditFor; recentAudit; recordProvenance; provenanceFor; latestProvenance; latestProvenanceForFields; METHOD_TRUST; trustOf; checksumOf; canonicalJson.
- External dependencies and env var names: none
- What to parameterise: Unify the two action vocabularies into one open enum plus a per-app extension; drop the racing-specific methods; collapse the duplicated canonicalJson.
- Gotchas: canonicalJson is implemented twice (canon/provenance.ts and content/hash.ts); a divergence would break integrity hashes silently.
- Tests that exist: No dedicated audit or provenance test; covered through tests/ingestion/pipeline.test.ts, tests/ingestion/ops.test.ts and tests/canon.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### Payment provider interface with Razorpay and a deterministic simulator (`payment-provider-abstraction`)

PaymentProvider (createOrder, createSubscription, fetchPayment, verifyWebhookSignature, cancelSubscription) selected by has.razorpay(): RazorpayProvider uses plain fetch with Basic auth and a 15-second timeout, SimulatedProvider needs no credentials and signs its own webhooks. Includes the RBI mandate rules (assessMandate and assertMandateIsChargeable, Rs 15,000 AFA exemption cap in paise), checkout that creates a pending payment and grants nothing, and a setPaymentProvider test seam.

- Paths: `src/lib/billing/provider.ts`, `src/lib/billing/razorpay.ts`, `src/lib/billing/simulated.ts`, `src/lib/billing/checkout.ts`, `src/app/api/billing/checkout/route.ts`, `tests/billing/provider.test.ts`, `tests/billing/checkout.test.ts`
- Interface: interface PaymentProvider; paymentProvider(); setPaymentProvider(p); assessMandate; assertMandateIsChargeable; AFA_EXEMPTION_CAP_PAISE; listPlans; planByCode; startCheckout; findPendingPayment.
- External dependencies and env var names: env: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, node fetch (no Razorpay SDK)
- What to parameterise: Add a Stripe adapter behind the same interface; make the mandate rules an India-only plug-in; turn plan seeding into config.
- Gotchas: No live Razorpay call is made anywhere in the repo; tests run against the simulator and an injected provider, so the Razorpay HTTP paths have not been proven here. Checkout never grants an entitlement; only a verified webhook does.
- Tests that exist: tests/billing/provider.test.ts (23), tests/billing/checkout.test.ts (14).
- Scores: reuse 4, maturity 4, coupling medium, effort M

### Signed webhook intake with exactly-once transaction (`billing-webhook-idempotent`)

HMAC-SHA256 over the raw body compared in constant time (x-razorpay-signature, x-razorpay-event-id), the signature verified before anything is written, a unique (provider, provider_event_id) index in webhook_events for idempotency, and payment, subscription, invoice and entitlement written in a single transaction. The simulator signs with a key derived from AUTH_SECRET.

- Paths: `src/lib/billing/signature.ts`, `src/lib/billing/webhook.ts`, `src/app/api/billing/webhook/route.ts`, `tests/billing/webhook.test.ts`, `tests/billing/api.test.ts`
- Interface: SIGNATURE_HEADER; EVENT_ID_HEADER; signPayload; verifySignature; verifyCheckoutSignature; handleWebhook; handleWebhookRequest; webhookEventStatus; POST /api/billing/webhook.
- External dependencies and env var names: node:crypto, env: RAZORPAY_WEBHOOK_SECRET, AUTH_SECRET
- What to parameterise: Make the event-to-state mapping a table so another provider can register; keep the verify-then-store-then-act order.
- Gotchas: webhook.ts is 973 lines and mixes event decoding with domain writes; split on extraction. The raw body must be read before any JSON parsing or the signature check fails.
- Tests that exist: tests/billing/webhook.test.ts (18) and tests/billing/api.test.ts (18).
- Scores: reuse 5, maturity 4, coupling medium, effort M

### Total subscription state machine with grace period and reconciler (`subscription-state-machine`)

States trialing, active, past_due, grace, cancelled, expired with an explicit TRANSITIONS table that throws SubscriptionTransitionError on illegal pairs, GRACE_DAYS of 7, syncEntitlement that keeps the entitlements row aligned, cancel and resume, a processDueSubscriptions reconciler, and NON_PAYMENT_PRESERVED_TABLES recording that data is never deleted for non-payment.

- Paths: `src/lib/billing/subscriptions.ts`, `tests/billing/subscriptions.test.ts`
- Interface: SUBSCRIPTION_STATES; GRACE_DAYS; TRANSITIONS; nextState; canTransition; eventsFrom; stateGrantsPremium; applySubscriptionEvent; applySubscriptionEventInTx; syncEntitlement; entitlementGrantFor; cancelSubscription; resumeSubscription; processDueSubscriptions.
- External dependencies and env var names: none
- What to parameterise: Move plan and tier names to config; schedule processDueSubscriptions (nothing does).
- Gotchas: processDueSubscriptions is never scheduled in this repo; the docs call it nightly.
- Tests that exist: tests/billing/subscriptions.test.ts (26 cases).
- Scores: reuse 4, maturity 4, coupling medium, effort M

### India GST maths, gapless invoice numbering and credit notes (`gst-gapless-invoicing`)

Integer-paise GST at 18% (SAC 998439) backed out of tax-inclusive prices, CGST plus SGST versus IGST by place of supply with a state-code table and GSTIN parsing, amountInWords, gapless numbers from the stridez_next_invoice_seq SQL function in the format SZ/2026-27/000123 (credit notes SZ/CN/...), the Indian fiscal year computed in IST, immutable invoice rows by trigger, and an HTML invoice renderer.

- Paths: `src/lib/billing/gst.ts`, `src/lib/billing/invoices.ts`, `src/lib/billing/read.ts`, `src/app/api/billing/invoices/route.ts`, `src/app/api/billing/invoices/[id]/route.ts`, `tests/billing/gst.test.ts`, `tests/billing/invoices.test.ts`
- Interface: DEFAULT_GST_RATE_BP; GST_STATE_CODES; gstBreakupFromGross; placeOfSupplyFor; isIntraState; reconciles; negateBreakup; amountInWords; INVOICE_PREFIX; fiscalYearFor; formatInvoiceNumber; formatCreditNoteNumber; allocateDocumentSeq; supplierIdentity; issueInvoiceInTx; issueCreditNote; invoiceDocument; renderInvoiceHtml.
- External dependencies and env var names: env: GST_SUPPLIER_STATE, GST_SUPPLIER_GSTIN, GST_SUPPLIER_NAME, GST_SUPPLIER_ADDRESS
- What to parameterise: Split into a country-neutral gapless-numbering core and an India GST plug-in; make prefix, tax rate and supplier identity config; add a VAT variant.
- Gotchas: The .env.example supplier values are placeholders (a placeholder GSTIN and the legal-entity name), not real identifiers. Money is integer paise throughout; never introduce floats.
- Tests that exist: tests/billing/gst.test.ts (14), tests/billing/invoices.test.ts (16).
- Scores: reuse 3, maturity 4, coupling medium, effort M

### Capabilities-as-data entitlement matrix with field-stripping payload gate (`entitlements-capability-matrix-payload-gating`)

Tiers free, premium and comp, CAPABILITIES as data with neverGated flags and PREMIUM_FIELD_KEYS, resolve.ts that merges the entitlement row with the subscription state, takes the stronger grant, honours the grace clock and fails to free on a DB error, and guard.ts whose projection helpers remove premium keys from the payload (never null them) before it leaves the server, plus scrubPremiumFields and findPremiumFields used by tests. The Playwright spec scans DOM, the RSC flight payload and JSON bodies for the absence of premium figures and, after D18, also asserts the entitled side.

- Paths: `src/lib/entitlements/tiers.ts`, `src/lib/entitlements/resolve.ts`, `src/lib/entitlements/guard.ts`, `src/lib/entitlements/index.ts`, `e2e/premium-gate.spec.ts`, `tests/entitlements/matrix.test.ts`, `tests/entitlements/resolve.test.ts`, `tests/entitlements/guard.test.ts`, `tests/entitlements/fr24.test.ts`
- Interface: TIERS; TIER_RANK; CAPABILITIES; NEVER_GATED; PREMIUM_FIELD_KEYS; capabilitiesFor; entitlementFor; currentEntitlement; entitlementFromRequest; can; requireEntitlement; requireEntitlementFor; gateNotice; project*ForTier helpers; scrubPremiumFields; payloadFor; findPremiumFields.
- External dependencies and env var names: none
- What to parameterise: Replace the racing projections (runner, run, result, race card, compare, profiles) with a generic projector driven by a field-key registry; keep the matrix-as-data and the remove-not-null rule; the fixture-style tests port directly.
- Gotchas: D7 and D18: a stub resolver returning free for everyone made every payload byte-identical (776,173 bytes) for subscribers, and the e2e only tested the closed side. The gate must be asserted from both sides, from the server payload, not the rendered page.
- Tests that exist: tests/entitlements: matrix (14), resolve (20), guard (18), fr24 (5); e2e/premium-gate.spec.ts.
- Scores: reuse 4, maturity 4, coupling high, effort M

### Consent-gated notification fan-out with dedupe keys and templates (`notification-fanout-dedupe`)

A DomainNotificationEvent union fanned out to followers: a unique dedupeKey gives exactly-once delivery, consent decides the channels, CHANNEL_PRIORITY is push then email then in_app, TRANSACTIONAL_KINDS (billing, system) bypass marketing consent, corrections go to the original recipients, templates render per kind and locale with a reviewed-Hindi set, and an in-app inbox with read state.

- Paths: `src/lib/notify/fanout.ts`, `src/lib/notify/templates.ts`, `src/lib/notify/inbox.ts`, `src/lib/notify/types.ts`, `src/lib/notify/index.ts`, `src/app/api/notifications/route.ts`, `src/app/api/notifications/read/route.ts`, `tests/notify/fanout.test.ts`, `tests/notify/inbox.test.ts`, `tests/notify/templates.test.ts`
- Interface: fanout(event); fanoutAll(events); dedupeKeys; renderNotification(kind, ctx, locale); templateFor; HI_REVIEWED; NOTIFICATION_KINDS; inbox listing and mark-read; GET /api/notifications; POST /api/notifications/read.
- External dependencies and env var names: none
- What to parameterise: Replace the event union and templates; keep dedupe and consent gating; extract channel preference as data.
- Gotchas: fanout.ts is 929 lines and imports racing concepts (follows, race events). Quiet hours and digests are not implemented.
- Tests that exist: tests/notify/fanout.test.ts (18), inbox (7), templates (11).
- Scores: reuse 4, maturity 4, coupling high, effort L

### Notification transports (in-app, logging email, Web Push seam) with retry (`notification-transports-webpush`)

A NotificationTransport interface with InAppTransport, a log-only LoggingEmailTransport and WebPushTransport over a WebPushDriver that defaults to NoopWebPushDriver; transports never throw, failures are stored and retryUnsent re-attempts up to MAX_DELIVERY_ATTEMPTS; push subscriptions are saved and removed through a subscribe route.

- Paths: `src/lib/notify/transport.ts`, `src/app/api/notifications/subscribe/route.ts`, `public/sw.js`, `tests/notify/transport.test.ts`
- Interface: interface NotificationTransport; InAppTransport; LoggingEmailTransport; interface WebPushDriver; NoopWebPushDriver; WebPushTransport; transports(); transportFor; registerTransport; resetTransports; dispatch; MAX_DELIVERY_ATTEMPTS; retryUnsent; savePushSubscription; removePushSubscriptions.
- External dependencies and env var names: jose ^6 (declared, intended for VAPID signing but unused), env: none yet (no VAPID or email provider variables exist)
- What to parameterise: Write the real RFC 8291 and VAPID web-push driver and an email driver (SES, Resend or SMTP); add VAPID_* and email env vars.
- Gotchas: No real email or push is ever sent in this repo. Schedule retryUnsent, which nothing does.
- Tests that exist: tests/notify/transport.test.ts (12 cases).
- Scores: reuse 4, maturity 2, coupling low, effort M

### Job runner interface with an inline synchronous driver (queue and cron absent) (`job-runner-seam`)

A typed JobRunner (JobName and JobPayloads maps, enqueue, register, drain) with SynchronousJobRunner that runs handlers inline, the singleton accessors jobs() and setJobRunner(), registerDefaultHandlers, and enqueueFanout, enqueueRetrySweep and enqueueRetentionSweep. The comment documents the pg-boss mapping: enqueue to boss.send, register to boss.work, drain a no-op.

- Paths: `src/lib/notify/jobs.ts`, `tests/notify/jobs.test.ts`
- Interface: type JobName, JobPayloads, Job, JobHandle, JobHandler; interface JobRunner; class SynchronousJobRunner; jobs(); setJobRunner(r); resetJobRunner(); registerDefaultHandlers(r); enqueueFanout; enqueueRetrySweep; enqueueRetentionSweep.
- External dependencies and env var names: pg-boss (documented, not installed), env: REDIS_URL (unused)
- What to parameterise: Implement the pg-boss driver on the existing Postgres, add a cron scheduler for the sweeps, and move the file out of notify/.
- Gotchas: The docs and PRD say pg-boss; only the synchronous runner exists, and there is no scheduler anywhere, so run exactly one replica or jobs would execute in each. The demo deployment ages out because bootstrap is never scheduled.
- Tests that exist: tests/notify/jobs.test.ts (7 cases).
- Scores: reuse 4, maturity 2, coupling low, effort M

### Source-adapter ingestion pipeline with SLA run records and manual fallback (`ingestion-adapter-pipeline`)

A ClubAdapter contract (fetch, parse, fingerprint, a declared shape, alternateShapes, quirks) driven by runIngestion in a fixed order: fetch, fingerprint, drift check, idempotency by payload checksum, parse, resolve entities, write, provenance, cache invalidation, with an ingestion_runs row measuring the 15-minute p95 SLA. Per-source kill flags (ingest_<club>), a manual-entry console that arms when a source fails, amendments that archive the old version first, and a CLI with --simulate-outage for outage drills. Adapters here read fixtures/clubs/*.json and make no HTTP calls.

- Paths: `src/lib/ingestion/types.ts`, `src/lib/ingestion/pipeline.ts`, `src/lib/ingestion/parse.ts`, `src/lib/ingestion/raw-shape.ts`, `src/lib/ingestion/adapters/index.ts`, `src/lib/ingestion/write.ts`, `src/lib/ingestion/manual.ts`, `src/lib/ingestion/amend.ts`, `scripts/ingest.ts`, `src/app/api/ops/ingest/route.ts`, `tests/ingestion/pipeline.test.ts`, `tests/ingestion/adapters.test.ts`, `tests/ingestion/parse.test.ts`, `tests/ingestion/manual.test.ts`, `tests/ingestion/amend.test.ts`
- Interface: interface ClubAdapter; FR2_SLA_MS; ensureSource; isManualEntryArmed; armedSources; runIngestion; runAllIngestions; scripts/ingest.ts --simulate-outage; POST /api/ops/ingest.
- External dependencies and env var names: env: none (adapters read fixtures); flags ingest_<club>
- What to parameterise: Split the generic runner (fetch, fingerprint, idempotency, run record, SLA, kill switch) from racing write.ts (791 lines); add an HTTP fetcher with politeness, retries and robots handling, which this repo does not need and so does not have.
- Gotchas: Real network scraping is absent by design (D3 synthetic data), so the fetch layer is untested against hostile pages. The write layer is entangled with the racing schema.
- Tests that exist: tests/ingestion: pipeline (13), adapters (21), parse (31), manual (10), amend (11), resilience (7), ops (18).
- Scores: reuse 4, maturity 4, coupling high, effort L

### Structural drift detection, last-good snapshots and ops alerts (`source-drift-snapshots-alerts`)

fingerprintPayload hashes the structural path set of a payload and detectDrift compares asymmetrically (a missing required path or an unknown path is drift, values are invisible); accepted shapes are stored and an ops user can acceptShape; the last good payload is kept in source_snapshots and served with its fetchedAt so the UI can show a staleness banner; raiseAlert keeps a 200-entry in-process ring buffer.

- Paths: `src/lib/ingestion/drift.ts`, `src/lib/ingestion/snapshot.ts`, `src/lib/ingestion/alerts.ts`, `tests/ingestion/resilience.test.ts`
- Interface: fingerprintPayload; contractHash; detectDrift; snapshotKey; putSnapshot; getLastGood; getLastGoodForKind; serveLastGood; listSnapshots; getAcceptedShape; acceptShape; raiseAlert; recentAlerts; alertsForSource; clearAlerts.
- External dependencies and env var names: none
- What to parameterise: Make the shape contract a generic JSON-schema-like fingerprint, send alerts to a real channel (Slack, email) instead of a ring buffer.
- Gotchas: The alert buffer is per process and lost on restart. Staleness must be shown to users with the fetchedAt time (FR-32).
- Tests that exist: tests/ingestion/resilience.test.ts (7) and tests/ingestion/pipeline.test.ts.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### Entity resolution with confidence thresholds and a human queue (`entity-resolution-queue`)

Scores candidates for horses, people and courses, auto-resolves only at AUTO_RESOLVE_CONFIDENCE 0.86 with an AMBIGUITY_MARGIN of 0.08, never auto-creates an entity (FR-3), and instead writes a resolution_queue item that a human settles with one of three verbs (resolve, create, reject), all audited.

- Paths: `src/lib/canon/resolve.ts`, `src/lib/canon/queue.ts`, `src/lib/canon/names.ts`, `src/lib/canon/upsert.ts`, `src/lib/canon/index.ts`, `src/app/ops/resolution-queue`, `src/app/api/ops/queue/route.ts`, `tests/canon/resolve.test.ts`, `tests/canon/names.test.ts`, `tests/canon/upsert.test.ts`
- Interface: AUTO_RESOLVE_CONFIDENCE; AMBIGUITY_MARGIN; CANDIDATE_FLOOR; MAX_CANDIDATES; scoreHorseCandidate; scorePersonCandidate; decide; resolveHorse; resolvePerson; resolveCourse; listResolutionQueue; getQueueItem; queueDepthBySource; openQueueDepth; resolveQueueItem; createEntityForQueueItem; rejectQueueItem.
- External dependencies and env var names: none
- What to parameterise: Generalise to a pluggable scorer per entity type; only the queue, the thresholds and the audit pattern carry over.
- Gotchas: Domain-heavy name normalisation (names.ts) does not transfer.
- Tests that exist: tests/canon: resolve, names, upsert (3 files).
- Scores: reuse 3, maturity 4, coupling high, effort L

### Internal operations console shell with audited server actions (`ops-console-shell-audited-actions`)

An /ops area with a role-gated layout, nav, shared UI primitives, and a result-reporting convention (server actions redirect with ?ok= or ?error= and readOutcome decodes it), pages for sources and kill switches, flags, resolution queue, manual entry, amend-result, editorial review and error reports, and audited mutations (setSourceEnabled, setFlagAudited, acceptShape) that write audit_log.

- Paths: `src/app/ops/layout.tsx`, `src/app/ops/page.tsx`, `src/app/ops/loading.tsx`, `src/app/ops/error.tsx`, `src/app/ops/_components/action-result.ts`, `src/app/ops/_components/format.ts`, `src/app/ops/_components/ops-nav.tsx`, `src/app/ops/_components/ops-ui.tsx`, `src/app/ops/sources`, `src/app/ops/manual-entry`, `src/app/ops/editorial`, `src/app/ops/error-reports`, `src/app/api/ops/health/route.ts`, `src/lib/ingestion/ops-controls.ts`, `src/lib/ingestion/ops-data.ts`, `tests/ingestion/ops.test.ts`, `tests/ingestion/ops-render.test.tsx`
- Interface: ActionOutcome; outcomeParams(base, outcome); describeFailure(err); readOutcome(searchParams); OpsSession; withOps; setSourceEnabled; setFlagAudited; acceptShape; pages under /ops.
- External dependencies and env var names: none
- What to parameterise: Make the nav and page registry config; replace the racing pages with a generic list of admin tabs; add real SSO, 2FA and IP allowlisting, which docs require at the edge but the app does not implement.
- Gotchas: The documented edge protection (SSO, 2FA, IP allowlist, distinct hostname) is not in the code. /ops/loading.tsx sits above routes that can notFound; see D12 before copying.
- Tests that exist: tests/ingestion/ops.test.ts (18), tests/ingestion/ops-render.test.tsx.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### LLM provider interface with flag-first routing and a deterministic fallback (`ai-provider-router-killswitch`)

A ModelProvider interface (generate, generateStream) with four implementations: Bedrock (ap-south-1, temperature 0, hand-parsed event stream), direct Anthropic Messages API, Sarvam chat and translate endpoints, and a deterministic template assembler that is the real product while ai_features is off. selectProvider's order: flag off gives deterministic, then check credentials, then route (Sarvam for Indic, cheap or translation tasks, Bedrock for complex, Anthropic as fallback).

- Paths: `src/lib/ai/types.ts`, `src/lib/ai/providers/index.ts`, `src/lib/ai/providers/bedrock.ts`, `src/lib/ai/providers/anthropic.ts`, `src/lib/ai/providers/sarvam.ts`, `src/lib/ai/providers/deterministic.ts`
- Interface: interface ModelProvider; GenerateRequest; GenerateResult; StreamChunk; AiTask; defaultRegistry(); selectProvider(...); deterministicProvider.
- External dependencies and env var names: env: BEDROCK_REGION, BEDROCK_MODEL_ID, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, ANTHROPIC_API_KEY, SARVAM_API_KEY, flag: ai_features
- What to parameterise: Pull the racing prompts and tasks out; add a fallback chain with retries and per-provider timeouts; add prompt caching and the Anthropic SDK if wanted.
- Gotchas: selectProvider, recordGeneration and tracedCall have no call sites anywhere in src (verified by grep; they are only defined), and there is no /api/ai route although the PRD lists one. The AI library is a toolkit, not a wired feature. The flag defaults to off.
- Tests that exist: No provider test exists; only tests/ai/decline.test.ts, evals.test.ts and facts.test.ts touch the AI package, and the evals use the deterministic provider.
- Scores: reuse 4, maturity 2, coupling medium, effort M

### Dependency-free AWS SigV4 signer and Bedrock event-stream client (`ai-sigv4-bedrock-client`)

A hand-written AWS Signature V4 implementation on node:crypto plus a Bedrock runtime caller and event-stream parser, chosen over the AWS SDK (D5) to avoid the dependency.

- Paths: `src/lib/ai/providers/sigv4.ts`, `src/lib/ai/providers/bedrock.ts`
- Interface: SigV4 signing function used by BedrockProvider; Bedrock invoke and invoke-with-response-stream calls.
- External dependencies and env var names: node:crypto, env: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, BEDROCK_REGION, BEDROCK_MODEL_ID
- What to parameterise: Add session-token support and a unit test against AWS's published signing vectors before reuse.
- Gotchas: No test in the repo checks the signature output, and nothing here shows it running against a live AWS account.
- Tests that exist: No direct test.
- Scores: reuse 3, maturity 2, coupling low, effort S

### Grounded-generation bundle and programmatic fact checker (`ai-grounding-fact-checker`)

GroundingBundle (GroundedRow ids, gaps, lexicon) built from database rows with no user PII and run through the input guard, a prompt that fences data as <<<CANONICAL_ROWS and carries no never-do list (rules live in guardrails), parseJsonReply that never repairs output, and checkFacts, a parser rather than a model that extracts numbers, names, dates, times, distances, going and placings and verifies each against the rows or arithmetic over them. Q&A compiles a question into a zod QueryPlan with a deterministic compiler, with no model call.

- Paths: `src/lib/ai/grounding.ts`, `src/lib/ai/facts.ts`, `src/lib/ai/prompt.ts`, `src/lib/ai/query/plan.ts`, `src/lib/ai/query/compile.ts`, `src/lib/ai/query/execute.ts`, `tests/ai/facts.test.ts`
- Interface: types GroundedRow, GroundingBundle; grounding builders; checkFacts(output, bundle): FactCheck; ExtractedFact and FactKind; QueryPlan schema; compile and execute query plans; prompt builders.
- External dependencies and env var names: none
- What to parameterise: Replace the racing extractors and lexicon with a pluggable fact-kind registry; keep the principle (fact check by parsing, not by model) and the no-repair JSON rule.
- Gotchas: Ambiguity resolves toward flagging, because a false positive falls back to a good deterministic preview while a false negative ships an invented fact.
- Tests that exist: tests/ai/facts.test.ts (12 cases), tests/ai/decline.test.ts (5).
- Scores: reuse 4, maturity 4, coupling high, effort L

### Input injection neutraliser and output guard chain (`ai-guardrails-input-output`)

inputGuard neutralises and flags injection patterns without dropping content; output guards cover operator references, advice, integrity, facts, labels and confidence; runOutputGuards runs them all and declineIsCorrect decides whether a refusal was the right answer; AI_LABEL and AI_ANSWER_LABEL constants mark generated text.

- Paths: `src/lib/ai/guards/index.ts`, `src/lib/ai/guards/input-guard.ts`, `src/lib/ai/guards/output-guards.ts`, `src/lib/ai/guards/patterns.ts`
- Interface: inputGuard(text); runOutputGuards(text, opts); guardFailureSummary; declineIsCorrect; AI_LABEL; AI_ANSWER_LABEL.
- External dependencies and env var names: none
- What to parameterise: Break the import of scanText from ci/content-guard (output-guards.ts pulls the CI denylist into runtime); make the guard list per-app.
- Gotchas: Runtime code importing from ../../../../ci/content-guard couples the AI package to the CI scanner.
- Tests that exist: Covered only through tests/ai/evals.test.ts (10) and tests/ai/decline.test.ts (5); no direct guard unit file.
- Scores: reuse 4, maturity 3, coupling high, effort M

### Blocking eval suites with thresholds as data and a CI gate (`ai-eval-harness-ci-gate`)

Five suites with blocking thresholds (grounding at least 0.98, no-fabrication 100%, refusal at least 0.98, schema and label 100%, Hindi at least 4.2) and target case counts of 300, 150, 100 and 100; the runner takes any ModelProvider, defaults to the deterministic one, and prints an honest header that a green run proves the harness rather than a model. scripts/ai-evals.ts supports --fast and --json and exits non-zero below threshold; CI runs it as a job.

- Paths: `src/lib/ai/evals/types.ts`, `src/lib/ai/evals/run.ts`, `src/lib/ai/evals/cases.ts`, `src/lib/ai/evals/corpus.ts`, `src/lib/ai/evals/index.ts`, `scripts/ai-evals.ts`, `tests/ai/evals.test.ts`
- Interface: suiteSpec(id); runEvals options {provider, scale, only}; formatReport; npm run evals -- --fast --json; EvalCase and EvalReport types.
- External dependencies and env var names: env: none (providers keyed as above for a real run)
- What to parameterise: Swap the case generators for the new domain; keep the thresholds-as-data and the exit-code gate; add a model-graded Hindi rubric.
- Gotchas: evals/corpus.ts is the only src path on the content-guard ALLOWED_PATHS (D15), because adversarial cases need the forbidden phrasing; its shape is asserted by test.
- Tests that exist: tests/ai/evals.test.ts (10 cases) plus the CI ai-evals job.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### Generation tracing with PII redaction, cost model, retention and quota table (`ai-trace-cost-quota`)

recordGeneration writes an ai_generations row (and an OTel span and a Langfuse-shaped record to a pluggable TraceSink, in-memory by default), redactForTrace masks cards, phones and id-like strings, pseudonymise gives a stable non-reversible user handle, estimateCostPaise uses a per-Mtok table, pruneGenerations enforces 90-day retention, generationStats powers a dashboard line, and an ai_usage table exists for per-user quotas.

- Paths: `src/lib/ai/trace.ts`, `src/lib/db/schema.ts`
- Interface: TRACE_RETENTION_DAYS; COST_PAISE_PER_MTOK; estimateCostPaise; redactForTrace; pseudonymise; interface TraceSink; MemoryTraceSink; traceSink(); setTraceSink(); recordGeneration(record); tracedCall(feature, attrs, fn); pruneGenerations(opts); generationStats(opts).
- External dependencies and env var names: env: LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY, LANGFUSE_BASE_URL (declared; no Langfuse client is implemented)
- What to parameterise: Implement a real Langfuse sink; wire quota enforcement to ai_usage; schedule pruneGenerations.
- Gotchas: recordGeneration has no caller anywhere in the repo, and the ai_usage table is only touched by seed and rights code. pseudonymise uses FNV-1a keyed by env().SEED, which is weak as a pseudonymisation primitive.
- Tests that exist: No dedicated test.
- Scores: reuse 4, maturity 2, coupling medium, effort M

### Extension-free multi-stage search with phonetic and bounded fuzzy matching (`search-transliteration-ladder`)

Normalisation ladder (plain, Indic-folded, Metaphone-style phonetic key), a search_index table with B-tree indexes only (no pg_trgm or pgvector), seven query stages (id, exact, prefix, token, numeric, phonetic, fuzzy via bounded Damerau-Levenshtein over narrowed candidates), caps per group, reindexAll, and rate-limited HTTP endpoints for suggest and full search.

- Paths: `src/lib/search/normalize.ts`, `src/lib/search/distance.ts`, `src/lib/search/query.ts`, `src/lib/search/index-builder.ts`, `src/lib/search/index.ts`, `src/lib/search/http.ts`, `src/app/api/search/route.ts`, `src/app/api/search/suggest/route.ts`, `tests/search`
- Interface: SEARCH_STAGES; SEARCH_GROUPS; SUGGEST_CAPS; FULL_CAPS; MAX_QUERY_LENGTH; search; searchSuggest; searchFull; reindexAll in index-builder.ts; GET /api/search and /api/search/suggest.
- External dependencies and env var names: none
- What to parameterise: Parameterise the entity kinds and the Indic fold; make the phonetic key language-pluggable; consider tsvector for longer text.
- Gotchas: Built without database extensions because PGlite lacked them (D6). The PRD's pg_trgm and pgvector claim is not implemented.
- Tests that exist: tests/search: query (45), normalize (32), api (28), index-builder (20), distance (8), performance (7).
- Scores: reuse 4, maturity 4, coupling medium, effort M

### Immutable publish-before-event ledger with integrity hash, plus article lifecycle (`content-immutable-publish-ledger`)

Selections are published before the race goes off and become immutable by a database trigger and by the repository, each carrying a SHA-256 integrity hash over canonical JSON (versioned v1 and v2, with a verify function), settlement writes only outcome fields, the public ledger exposes strike and place rate only (never returns), and articles move draft, in_review, published, archived through a TRANSITIONS table with an AI-label check at publish.

- Paths: `src/lib/content/selections.ts`, `src/lib/content/ledger.ts`, `src/lib/content/hash.ts`, `src/lib/content/articles.ts`, `src/lib/content/auth.ts`, `src/lib/content/db-errors.ts`, `src/lib/content/exists.ts`, `src/app/api/content/articles/route.ts`, `src/app/api/content/articles/[id]/route.ts`, `src/app/api/content/articles/[id]/publish/route.ts`, `src/app/api/content/ledger/route.ts`, `src/app/api/content/selections/route.ts`, `tests/content`
- Interface: SELECTION_HASH_ALGORITHM; SELECTION_HASH_VERSION; canonicalJson; selectionIntegrityHash; checkSelectionIntegrity; publishSelection; attemptEdit; attemptDelete; settleSelections; verifyIntegrity; verifyLedgerIntegrity; article lifecycle functions; /api/content/* routes.
- External dependencies and env var names: none
- What to parameterise: Extract a generic 'publish once, seal with hash, verify later' primitive from the selections vocabulary; parameterise the article lifecycle and its AI-label rule.
- Gotchas: Settlement and the ledger statistics are racing-specific. canonicalJson is duplicated in canon/provenance.ts.
- Tests that exist: tests/content: selections, settlement, ledger, articles, preview, desk, api (7 test files and a fixture).
- Scores: reuse 3, maturity 4, coupling medium, effort M

### Deterministic hash-ordered review sampling for generated content (`editorial-review-sampling`)

A REVIEW_SAMPLE_RATE of 0.1 over generated previews, selected by a deterministic hash order (so a re-run picks the same items), verdicts accurate, minor_issue or rejected recorded against the article, a review window, and overdueReviews for the desk.

- Paths: `src/lib/content/review.ts`, `src/app/ops/editorial`
- Interface: REVIEW_SAMPLE_RATE; REVIEW_VERDICTS; reviewWindow; reviewSampling; recordArticleReview; reviewHistory; overdueReviews.
- External dependencies and env var names: none
- What to parameterise: Generalise 'article' to any generated artefact type; make the rate config.
- Gotchas: Sampling is deterministic, so an adversary who knows the hash order could predict what is reviewed.
- Tests that exist: Covered by tests/content/articles.test.ts and the ops pages; no dedicated review test.
- Scores: reuse 3, maturity 3, coupling medium, effort S

### Cookie-based locale negotiation with flat catalogues and review gating (`i18n-cookie-catalogue`)

Locales en and hi, a stridez-locale cookie rather than a URL prefix, negotiateLocale from Accept-Language, flat message catalogues with plural keys (key_one, key_other) via Intl.PluralRules, a review gate (I18N_SHOW_UNREVIEWED) so unreviewed Hindi is not shown, per-locale number and date helpers, a coverage() report, and a locale_hi flag.

- Paths: `src/lib/i18n/config.ts`, `src/lib/i18n/index.ts`, `src/lib/i18n/messages`, `tests/i18n/i18n.test.ts`
- Interface: LOCALES; DEFAULT_LOCALE; LOCALE_COOKIE; LOCALE_META; isLocale; negotiateLocale; translatorFor(locale); getLocale(); getTranslator(); localeNumber; localeDate; localeAttributes; coverage.
- External dependencies and env var names: env: I18N_SHOW_UNREVIEWED, flag: locale_hi
- What to parameterise: Rename the cookie; make the locale list per app; consider URL-prefix routing if SEO per language matters.
- Gotchas: Reading the cookie makes every page in the (main) group dynamic (D11), so cache data rather than pages. No hreflang or per-locale sitemap exists.
- Tests that exist: tests/i18n/i18n.test.ts (12 cases).
- Scores: reuse 4, maturity 4, coupling low, effort S

### Installable PWA with per-surface cache strategy and offline shell (`pwa-service-worker-offline`)

A hand-written service worker: cache-first for hashed assets, network-first for race pages, stale-while-revalidate for profiles, never-cache for /api, /ops, /account, checkout and auth, version-suffixed cache names, push and notificationclick handlers, and an /offline page that precaches its own build output by parsing the served HTML (D14). The registrar is a late, production-only component and icons come from a script that writes PNGs with node:zlib.

- Paths: `public/sw.js`, `src/app/manifest.ts`, `src/app/offline/page.tsx`, `src/app/offline/retry.tsx`, `src/components/shell/service-worker-registrar.tsx`, `src/components/shell/install-prompt.tsx`, `scripts/generate-icons.mjs`, `public/icons`, `e2e/pwa.spec.ts`, `docs/pwa.md`
- Interface: GET /sw.js; manifest.ts; /offline; <ServiceWorkerRegistrar/>; <InstallPrompt/>; node scripts/generate-icons.mjs.
- External dependencies and env var names: none
- What to parameterise: Rename the stridez-shell, stridez-pages and stridez-assets cache names; make the strategy table config; adopt a build-time manifest injection if hashed names change.
- Gotchas: An offline navigation redirects to /offline rather than serving the failed page body. The offline test must watch for ChunkLoadError or the shell can pass while broken.
- Tests that exist: e2e/pwa.spec.ts collects ChunkLoadError separately (D14); there is no unit test for sw.js.
- Scores: reuse 4, maturity 4, coupling low, effort M

### Sitemap, robots, manifest and root metadata from a brand config (`seo-sitemap-robots-metadata`)

sitemap.ts is force-dynamic with a one-hour app cache and a bound on entries, robots.ts blocks the private surfaces, the manifest and root layout metadata resolve through BRAND and APP_URL.

- Paths: `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/manifest.ts`, `src/app/layout.tsx`, `tests/deployment/sitemap.test.ts`
- Interface: Next metadata route files: sitemap(), robots(), manifest(); metadata in layout.tsx.
- External dependencies and env var names: env: APP_URL
- What to parameterise: Make the sitemap a list of providers each module registers; add JSON-LD helpers.
- Gotchas: Using revalidate on the sitemap prerenders it at build with an empty database (5 URLs instead of 1,096); that is why it is force-dynamic plus an app cache (D21).
- Tests that exist: tests/deployment/sitemap.test.ts (3 cases).
- Scores: reuse 5, maturity 4, coupling low, effort S

### Brand configuration with footer, terms and generated privacy page (`brand-config-legal-pages`)

A BRAND object (name, wordmark, tagline, legalEntity, support, privacy and grievance emails, domain) consumed by the footer, terms, privacy, manifest, root layout, ops layout and AI disclosure, so a rename is mostly one file. The privacy page is generated from CONSENT_NOTICES and RETENTION_SCHEDULE.

- Paths: `src/lib/brand.ts`, `src/components/shell/footer.tsx`, `src/app/(main)/terms/page.tsx`, `src/app/(main)/privacy/page.tsx`
- Interface: BRAND; legal pages as server components.
- External dependencies and env var names: none
- What to parameterise: Extract the white-label contract; replace the PROGA non-transactional statement and the ISF and domain terms sections with a template slot; make the footer link labels and SHELL_ROUTES data.
- Gotchas: About 94 files mention 'stridez' (cookie, localStorage keys, SQL function names, globalThis keys, invoice prefix SZ, demo emails at @stridez.in); BRAND does not cover those identifiers.
- Tests that exist: No dedicated test beyond shell tests.
- Scores: reuse 5, maturity 3, coupling medium, effort M

### Security headers and Next build configuration (`security-headers-next-config`)

HSTS, X-Content-Type-Options nosniff, X-Frame-Options DENY, Referrer-Policy and Permissions-Policy headers, poweredByHeader off, serverExternalPackages for pglite and postgres, optimizePackageImports, strict TypeScript and an ESLint 9 flat config.

- Paths: `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`
- Interface: next.config.ts exports headers(), poweredByHeader, serverExternalPackages, experimental.optimizePackageImports.
- External dependencies and env var names: none
- What to parameterise: Add a Content-Security-Policy (none is set), and make the HSTS max-age an environment decision.
- Gotchas: No CSP is configured. npm run lint calls next lint, which Next deprecates after 15.5; plan the move to the ESLint CLI before Next 16.
- Tests that exist: No test.
- Scores: reuse 5, maturity 4, coupling low, effort S

### IST single-clock time helpers and generic utilities (`time-format-utils`)

time.ts holds the one 24-hour Asia/Kolkata clock (istDate, addDays, daysBetween, istInstant, istTime, isToday, relativeToNow, season labels), format.ts has display formatters, and utils.ts has cn (clsx plus tailwind-merge), a mulberry32 rng, hashString and slugify. Convention: store UTC, render IST, money in integer paise, distance in integer metres, durations in integer ms.

- Paths: `src/lib/time.ts`, `src/lib/format.ts`, `src/lib/utils.ts`, `tests/foundation/format.test.ts`
- Interface: IST; istDate; addDays; daysBetween; istInstant; istTime; formatDateLong; formatDateShort; relativeToNow; cn; rng; hashString; slugify.
- External dependencies and env var names: clsx, tailwind-merge, env: TZ (set to Asia/Kolkata in CI)
- What to parameterise: Generalise the timezone to a config constant; drop going and ordinal formatters that are racing-specific.
- Gotchas: A single hard-coded timezone is a deliberate convention (D10); copy the discipline, not the constant.
- Tests that exist: tests/foundation/format.test.ts.
- Scores: reuse 3, maturity 4, coupling medium, effort S

### Real-database test harness with architecture wall tests (`testing-pglite-harness`)

Vitest 4 with jsdom, a server-only stub, a per-suite isolated PGlite database migrated from the real SQL history (no DB mocking, because the walls are triggers), a resetDb that refuses to touch a non-test database (D22), per-domain fixture builders, coverage thresholds (lines 55, functions 55, branches 65, statements 55), and architecture tests that import-scan the source (components never import Drizzle, flags.ts stays free of server-only).

- Paths: `vitest.config.ts`, `tests/setup.ts`, `tests/helpers/db.ts`, `tests/stubs/server-only.ts`, `tests/architecture/walls.test.ts`, `tests/foundation/walls.test.ts`, `tests/accounts/fixture.ts`, `tests/billing/fixture.ts`, `tests/content/fixture.ts`, `tests/racing/fixture.ts`
- Interface: createTestDb and resetDb in tests/helpers/db.ts; tests/setup.ts; tests/stubs/server-only.ts; walls.test.ts import-graph assertions.
- External dependencies and env var names: vitest ^4.1.11, @vitest/coverage-v8, @testing-library/react, jsdom ^26, @electric-sql/pglite
- What to parameterise: Publish the helper as a package; parameterise the wall rules.
- Gotchas: PGlite is single-writer, so tests run in one worker. A tsx script importing resetDb once truncated the dev database (D22); the guard now demands a test path or URL.
- Tests that exist: 151 test files, about 2,023 it or test calls in the repo; this harness underlies them.
- Scores: reuse 5, maturity 5, coupling low, effort M

### Playwright e2e suite with axe, performance and bundle-budget gates (`e2e-playwright-quality-gates`)

Mobile (412x915) and desktop projects on chromium, reduced motion, running against next start; specs for smoke, today, race-card, profile, premium-gate, a11y (axe in both themes and viewports, waiting for animations to settle), perf (LCP, CLS, an INP proxy and JS budget) and pwa; a 200 KB compressed JS per-route budget script; a contrast measurement script for text over photographs.

- Paths: `playwright.config.ts`, `e2e`, `scripts/a11y-check.mjs`, `scripts/hero-contrast.mjs`, `scripts/check-bundle-budget.mjs`, `e2e/README.md`
- Interface: npm run e2e, e2e:install; node scripts/a11y-check.mjs (A11Y_SESSION optional); node scripts/check-bundle-budget.mjs; helpers routes, fixtures, perf, a11y, visual.
- External dependencies and env var names: @playwright/test ^1.50, @axe-core/playwright ^4.13, env: E2E_BASE_URL, E2E_VISUAL, PLAYWRIGHT_CHROMIUM_PATH, A11Y_SESSION
- What to parameterise: Make route discovery config; keep the animation-settled axe wait and the channel: 'chromium' setting.
- Gotchas: chrome-headless-shell crashed 4 of 41 tests, fixed by channel 'chromium'. An a11y gate that flaps is worse than none: axe once sampled a fading banner at 4.09:1 versus 5.46:1 at rest (D13). axe returns 'incomplete' rather than violations over photographs, hence the separate contrast script (D16, D17).
- Tests that exist: 7 specs plus helpers, run in the CI e2e job after build and seed.
- Scores: reuse 5, maturity 5, coupling medium, effort M

### Seven-job GitHub Actions pipeline including a real Postgres driver job (`ci-github-actions-pipeline`)

Jobs: content-guard (runs first and alone), typecheck, lint, test (migrate plus coverage), postgres (a postgres:16 service running tests/db/postgres-driver.test.ts and npm run bootstrap through the real driver), ai-evals, build (plus the bundle budget) and e2e (build, seed, Playwright). Concurrency cancels superseded runs; PGLITE_DATA_DIR and TZ are set at workflow level.

- Paths: `.github/workflows/ci.yml`, `.nvmrc`, `.npmrc`
- Interface: Workflow file; npm scripts guard, typecheck, lint, test, test:cov, evals, build, e2e.
- External dependencies and env var names: env: PGLITE_DATA_DIR, TZ, TEST_POSTGRES_URL (CI-only)
- What to parameterise: Template the job list; split a reusable workflow for the postgres job.
- Gotchas: The postgres job exists because every earlier job used PGlite and a production-only driver bug slipped through (D8, D24).
- Tests that exist: This is the CI config itself; runs are not in the repo.
- Scores: reuse 5, maturity 5, coupling low, effort S

### Railway deployment with a prepare step, seed interlock and bootstrap pipeline (`deploy-railway-prepare-bootstrap`)

railway.json: NIXPACKS build, npm run build, npm run start, preDeployCommand npm run deploy:prepare, healthcheck /api/health with a 120 s timeout, restart ON_FAILURE up to 3, one replica. deploy-prepare runs migrations and, only when STRIDEZ_SEED_DEMO=1 and the database is entirely empty (users, meetings and invoices all zero), seeds demo data. bootstrap runs the ordered pipeline (migrate, seed, rating method, standards, pipeline, search index, previews, settle selections, demo credentials) with --fresh and --minimal and dynamic imports that skip modules not yet built.

- Paths: `railway.json`, `scripts/deploy-prepare.ts`, `scripts/bootstrap.ts`, `scripts/seed.ts`, `docs/deployment.md`, `tests/deployment/seed-demo.test.ts`
- Interface: npm run deploy:prepare; npm run bootstrap -- [--fresh|--minimal]; railway.json fields; /api/health.
- External dependencies and env var names: env: DATABASE_URL, AUTH_SECRET, APP_URL, STRIDEZ_SEED_DEMO, STRIDEZ_ALLOW_UNCONFIGURED
- What to parameterise: Add a Dockerfile (none exists) and a second platform recipe; replace the rating-specific bootstrap steps with a registry each module contributes to.
- Gotchas: Railway deprecates railway.json config-as-code after 2026-12-01 in favour of .railway/railway.ts. Region target is ap-south-1 (Mumbai). One replica only, because the in-process job runner and in-memory rate limiter would otherwise double up. The demo deployment ages out unless bootstrap is scheduled daily.
- Tests that exist: tests/deployment/seed-demo.test.ts (3), startup (6), health (4).
- Scores: reuse 4, maturity 4, coupling low, effort S

### Repository-wide forbidden-content scanner with allow-list discipline (`content-guard-denylist-ci`)

A tsx script that scans source, copy, comments and fixtures for banned operator domains, wagering phrases and forbidden identifiers across SCANNED_EXTENSIONS, skipping IGNORED_DIRS, with a tiny ALLOWED_PATHS list; it runs as the first CI job, alone, ahead of typecheck, lint and tests.

- Paths: `ci/content-guard.ts`, `ci/denylist.ts`, `tests/content-guard.test.ts`
- Interface: npm run guard; exports scanText and the denylist arrays; ALLOWED_PATHS.
- External dependencies and env var names: none
- What to parameterise: Make the denylist a config file and the scanner a generic 'forbidden patterns' gate (secrets, brand names, banned words); stop importing it from runtime code.
- Gotchas: Denylisted phrases must not appear even in comments. Never add UI files to ALLOWED_PATHS; only the AI eval corpus is allowed (D15).
- Tests that exist: tests/content-guard.test.ts (11 cases).
- Scores: reuse 3, maturity 5, coupling medium, effort S

### Build contract, numbered decision log, traceability and compliance docs (`dev-process-docs-contract`)

A frozen-contracts list (schema, enums, tokens, time, format, brand, env, flags, applied migrations), repo conventions, a decision log D1 to D25 where each entry says what failed and why, a requirement-to-code-to-proof traceability table, a compliance doc, a deployment runbook, and a PRD with numbered FRs. The .claude folder vendors third-party design skills (impeccable, taste-skill family) and four agents. There is no CLAUDE.md, AGENTS.md or task-tracking file.

- Paths: `docs/BUILD_CONTRACT.md`, `docs/decisions.md`, `docs/traceability.md`, `docs/compliance.md`, `docs/deployment.md`, `docs/pwa.md`, `docs/prd.md`, `.claude/README.md`, `.claude/agents`
- Interface: Document templates; the D-number convention; FR-numbered requirements cited in code comments.
- External dependencies and env var names: none
- What to parameterise: Strip the product specifics and keep the structure; add a CLAUDE.md that states the contract rules.
- Gotchas: Some docs run ahead of the code: docs/prd.md lists POST /api/ai/ask (no such route exists), docs/compliance.md says the AI Q&A endpoint is rate limited (no AI rule exists), docs/deployment.md names Redis and pg-boss as the target stack (only seams exist), and an AUTH_SECRET fallback claim was corrected in D19. Treat docs as intent and code as truth.
- Tests that exist: n/a (documents). tests/architecture/walls.test.ts enforces part of the contract.
- Scores: reuse 5, maturity 4, coupling low, effort S

### Font subsetting, media build and screenshot scripts (`asset-pipeline-scripts`)

build-fonts subsets self-hosted fonts via pyftsubset and brotli, check-font-features asserts the OpenType features survived, build-media downloads Wikimedia Commons clips, re-encodes AVIF and WebP and writes an attribution manifest, screenshot captures pages for the visual review.

- Paths: `scripts/build-fonts.mjs`, `scripts/check-font-features.mjs`, `scripts/build-media.mjs`, `scripts/screenshot.mjs`, `src/lib/media`, `public/media`
- Interface: npm run fonts, fonts:check, media; node scripts/screenshot.mjs.
- External dependencies and env var names: sharp (imported but NOT in package.json), ffmpeg-static, fonttools pyftsubset and brotli on PATH, env: none
- What to parameterise: Declare sharp as a dependency; make the font list and media source config; check the frames of each clip, not just the description (D25).
- Gotchas: build-media imports sharp, which is missing from package.json, so a clean install fails. A Happy Valley clip carried the HKJC signage that its description did not mention (D25).
- Tests that exist: tests/media (1 file).
- Scores: reuse 3, maturity 3, coupling medium, effort M

### Pure chart maths: scales, ticks, paths, series (`dataviz-pure-maths`)

Dependency-free geometry for hand-built SVG charts (D5, no chart library): scales, nice ticks, path builders, series and split helpers, descriptions for accessibility, and a palette module. The React components that use them belong to the design and experience lens.

- Paths: `src/lib/dataviz`, `tests/dataviz`
- Interface: scales.ts, ticks.ts, path.ts, geometry.ts, series.ts, splits.ts, describe.ts, num.ts, palette.ts; barrel index.ts.
- External dependencies and env var names: none
- What to parameterise: Separate racing-specific form.ts, ledger.ts and splits.ts from the generic scale, tick and path code.
- Gotchas: Only the directory listing and a few files were inspected from this lens; the bodies were not read in detail.
- Tests that exist: tests/dataviz (16 files).
- Scores: reuse 3, maturity 4, coupling medium, effort M

### Named deterministic random streams and demo-data seeding with an empty-DB interlock (`seed-deterministic-rng-demo-data`)

makeRand(...parts) returns an independent stream per named purpose (next, int, float, step, pick, weighted, bool, shuffle, sample, gauss clamped to 3 sigma, fork), so adding one row never reshuffles the whole dataset; the seeder is byte-identical across runs for a given SEED; demo accounts are created only through seedDemoUsers; deploy-prepare seeds only into an entirely empty database.

- Paths: `src/lib/seed/rand.ts`, `src/lib/seed/config.ts`, `src/lib/seed/demo-users.ts`, `src/lib/seed/write.ts`, `scripts/seed.ts`, `tests/seed`
- Interface: makeRand(...parts): Rand; type Rand; hashString; rng; seedDemoUsers(); npm run seed; env SEED.
- External dependencies and env var names: env: SEED
- What to parameterise: Keep rand.ts as is; replace the racing generators; move the demo credentials to environment-supplied values.
- Gotchas: src/lib/seed/demo-users.ts commits demo passwords in plaintext for four demo accounts (documented as demonstration only). deploy-prepare seeds demo data only when STRIDEZ_SEED_DEMO=1 and the database is entirely empty, but the bootstrap pipeline includes a demo-credentials step, so never run bootstrap against a database holding real users.
- Tests that exist: tests/seed (10 files, including determinism.test.ts).
- Scores: reuse 4, maturity 4, coupling medium, effort M

### Horse-racing domain: ISF ratings, racing read models, silks and club adapters (`domain-vertical-racing-isf`)

The Indian Speed Figure pipeline, course standards and going allowances, master ratings and backtest, racing queries and form read models, the silks SVG engine, synthetic club feeds and the racing UI. This is the product, not the platform.

- Paths: `src/lib/ratings`, `src/lib/racing`, `src/lib/silks`, `src/lib/seed`, `src/lib/ingestion/adapters`, `fixtures/clubs`, `src/app/methodology`, `src/components/racing`, `src/components/silks`, `tests/ratings`, `tests/racing`, `tests/silks`
- Interface: Not applicable for reuse.
- External dependencies and env var names: none
- What to parameterise: Do not extract. Mine for patterns only: versioned rating methods stored in a table, backtest scripts, deterministic reproducibility.
- Gotchas: All racing data in this repo is synthetic by design (D3).
- Tests that exist: tests/ratings (8), tests/racing (3), tests/silks (4).
- Scores: reuse 1, maturity 4, coupling high, effort L


## Not reusable

- **ISF ratings pipeline** (`src/lib/ratings`, 7 files, `scripts/backtest.ts`, `tests/ratings`): the Indian Speed Figure method, course standards, going allowances and master ratings are the product's intellectual property and are meaningless outside racing. The pattern of storing versioned rating methods in a table (`rating_method_versions`) and a backtest script is worth copying; the maths is not.
- **Racing read models and queries** (`src/lib/racing`, 10 files): form, compare, course statistics, owners; hard-wired to the racing schema.
- **Silks engine** (`src/lib/silks`, `src/components/silks`): jockey colours as SVG; niche.
- **Synthetic seed simulator** (`src/lib/seed`, 22 files; `fixtures/clubs`): generates a fictional racing dataset. Only `rand.ts` (named deterministic streams) and the empty-database seeding interlock transfer.
- **Club adapters** (`src/lib/ingestion/adapters`): fixture readers shaped to specific clubs; the adapter contract and runner are reusable, the adapters are not.
- **Racing UI and pages** (`src/components/racing` 73 files, `src/app/(main)` 91 files, `src/app/methodology` 12 files, dataviz components): domain surfaces (design and experience lens).
- **FR-29 denylist content** (`ci/denylist.ts`): the betting-operator and wagering phrase lists are specific to PROGA; the scanning mechanism is reusable.
- **Legal copy** in the footer non-transactional statement and the terms sections (PROGA, ISF, racing terms): reuse the structure only.
- **Brand-coupled identifiers** (about 94 files mention "stridez"): cookie and storage names, SQL function names, ledger table, globalThis keys, invoice prefix `SZ`, GST supplier defaults, demo emails. They need a rename pass when extracting any module.
- **Vendored third-party skills** (`.claude/skills`, 173 files: impeccable v4.1.2 Apache 2.0, taste-skill family MIT): not Stridez work; Foundry should reference upstream, not copy.

## Risks and secrets hygiene

- **No real secrets found.** A scan of tracked files for common key and token patterns returned no matches. No `.env` file is tracked (`.gitignore` covers `.env` and `.env*.local`); `.env.example` has empty or commented values and placeholder supplier identity defaults (a placeholder GSTIN and legal-entity name).
- **Committed plaintext demo passwords:** `src/lib/seed/demo-users.ts` holds passwords for four demo accounts, including an ops-role and an editor-role user, documented as demonstration only. `seedDemoUsers` lives in `src/lib/accounts/auth.ts`. `deploy-prepare` only seeds into an entirely empty database with `STRIDEZ_SEED_DEMO=1`, but `bootstrap` has a demo-credentials step. Foundry must supply demo credentials from env or generate them.
- **Dev-only fallback secret:** `src/lib/env.ts` returns a hard-coded development-only string when `AUTH_SECRET` is unset outside production; `authSecret()` and the startup gate reject it in production. Replace it with a per-process random value.
- **Test fixtures** (for example `tests/deployment/startup.test.ts`) use fake connection-string and secret-shaped strings; they are placeholders, not credentials.
- **Weak spots to fix when extracting:** FNV-1a is used for the migration checksum, deterministic ids and the AI user pseudonym (acceptable for edit detection and idempotency, weak as a privacy primitive); no Content-Security-Policy header is set; `clientIp` trusts the left-most `x-forwarded-for` entry; in-memory rate limits and flag caches are per replica; `assertSameOrigin` exists in two variants; `canonicalJson` is implemented twice (`canon/provenance.ts`, `content/hash.ts`); `output-guards.ts` imports from `ci/`.
- **Dependency and tooling risk:** `sharp` undeclared; `jose` unused; `next lint` deprecation; Railway `railway.json` deprecation after 2026-12-01; `pyftsubset` and `brotli` are system requirements for fonts.
- **Operational risk:** no scheduler, so retention, subscription reconciliation, trace pruning, push retry and demo refresh never run; no real email or push delivery; one replica only; admin surface relies on an edge SSO, 2FA and IP allowlist that the app does not provide.
- **Compliance posture:** written for India (DPDP Act, PROGA 2025, RBI mandate rules, GST). Other jurisdictions need different consent, retention and tax modules.

## Coverage

Mandatory check run: git ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60 (1,173 tracked files). READ for the platform lens: README.md; all of docs/ (BUILD_CONTRACT, decisions D1-D25, deployment, compliance, pwa, traceability, prd sections 1-120 and 249-445); package.json, .env.example, railway.json, .nvmrc, .npmrc, next.config.ts, drizzle.config.ts, vitest.config.ts, tsconfig.json, eslint.config.mjs, playwright.config.ts, .gitignore, .github/workflows/ci.yml; ci/content-guard.ts and the head of ci/denylist.ts; src/instrumentation.ts; src/lib core (brand, env, errors, flags, cache, time, utils, observability, db/*, schema.ts in full, drizzle/0001_integrity.sql in full, 0000_init.sql table list); src/lib/accounts (auth, password, rate-limit, http in full; consent and rights heads and export lists); src/lib/billing (provider, signature in full; heads and export lists of the rest); src/lib/entitlements; src/lib/notify (jobs, types, index in full; transport and fanout heads); src/lib/ai (types, providers/index, prompt, input-guard in full; heads of providers, output-guards, trace, evals, query, grounding, facts); src/lib/ingestion and src/lib/canon (heads and export lists); src/lib/content (heads); src/lib/search (heads); src/lib/i18n; src/app/layout, manifest, robots, sitemap, ops layout and flags actions, api health and ops shared, terms and privacy pages, footer; public/sw.js in full; scripts/ (bootstrap, deploy-prepare, db-reset in full; headers of the rest); tests/setup.ts, tests/helpers/db.ts, tests/architecture/walls.test.ts, the heads of tests/deployment/startup.test.ts and tests/db/postgres-driver.test.ts, and per-file test-case counts for 45 test files; e2e/README.md. COUNTED only (not read): the remaining 100-plus test files. SKIPPED as outside the platform lens or not source: src/components (193 files: racing 73, ui 37, shell 17 (footer and registrar only read), search 11, media 8, dataviz 8, account 8, premium 7, ledger 7, content 7, providers, icons, silks, not-found) and src/app/design (7) and src/styles and src/fonts (design and experience lens); src/app/(main) (91 files) and src/app/methodology (12) except terms and privacy (domain pages); src/lib/ratings, racing, silks, dataviz bodies, seed bodies other than demo-users and rand.ts, and the club adapters' bodies (domain vertical, named in the inventory); .claude/skills (173 files: impeccable 164, taste-skill 2, frontend-design 2 and others; vendored third-party skills, only .claude/README.md read); public/media (177) and public/icons (10) binaries; fixtures/clubs (8 synthetic JSON feeds, README head only); package-lock.json; drizzle/meta snapshots; tests/surfaces (33), tests/dataviz, tests/components, tests/shell bodies (UI tests). A secret-pattern scan of tracked files (AWS key ids, Anthropic and GitHub token prefixes, Razorpay key prefixes, private key headers, Slack tokens) found no matches, and the only env-like tracked file is .env.example. Nothing was modified in the stridez repo.
