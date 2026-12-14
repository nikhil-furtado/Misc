# picasso: platform survey (Foundry portfolio)

Repo: `/home/user/picasso` (package `creative-director` v0.1.0, private). Lens: platform (everything that is not visual design). Surveyed read-only; nothing in the repo was changed. One git commit on the shallow clone: "Measure the demo corpus on the basis it was actually made on" (2026-09-08).

## Overview

Creative Director is a multi-brand, bring-your-own-key (BYOK) AI creative production harness for agencies: brief, plan, pre-flight, approval, generation, quality gates, review, delivery. It is built against a "PRD v2.2" that is not in the repo (scripts/trace.ts defaults PRD_PATH to a `/root/.claude/uploads/...` path). Scale: 1125 tracked files, about 168K lines of TS/TSX under `src/` (src/app 114 files, src/components 270, src/lib 393, src/server 33, src/stores 2), 53 Postgres tables, 3 migrations, 165 vitest files with about 1885 test cases, 4 Playwright specs, 5 golden cases, 26 Python tests. A demo is deployed on Railway (hostname hard-coded in `probe.mjs`).

The organising principle, stated in `docs/ARCHITECTURE.md` (the "build contract") and enforced by tests, is that deterministic logic and AI logic are separated along the line of consequence. Money, access, compliance, consent and state changes are deterministic and model-free. Taste and judgement are probabilistic, sit behind an interface with a deterministic fallback, and have a kill switch. The test the repo applies: if every model provider goes down, everything that could send an invoice, expose data or ship an asset must still work.

What makes it valuable to Foundry: the platform core is production-minded and unusually well defended by tests (architecture import rules, real-Postgres RLS tests, golden cases, degraded-mode e2e). The domain layer (Craft, Client DNA, Canon, Indic typography, video assembly, consent) is specific to creative production and is listed under Not reusable.

There is no CLAUDE.md, AGENTS.md, PRD, PRODUCT.md or DESIGN.md in the repo. Docs are `README.md`, `docs/ARCHITECTURE.md`, `docs/DEPLOY.md`, `docs/OPEN-QUESTIONS.md`, `docs/REQUIREMENTS-TRACE.md` (generated), `forge/README.md`, `scorer/README.md`.

## Stack

- Web: Next.js ^15.5.4 App Router (turbopack in dev), React ^19, TypeScript ^5.7.3 strict, Node >=22, ESM, npm (package-lock.json). One Next app plus two Python services; not a workspace monorepo.
- UI libraries (listed for completeness, owned by the experience lens): Tailwind ^4.0.9 via @tailwindcss/postcss, Radix UI (about 21 primitives), class-variance-authority ^0.7.1, clsx, tailwind-merge ^3, cmdk ^1.0.4, lucide-react, sonner ^2, next-themes ^0.4.4, framer-motion ^12, zustand ^5 (only `src/stores/sidebar.ts` and `command-palette.ts`). `@tanstack/react-query` ^5.66 is declared but has no usage in `src/`.
- Data: PostgreSQL 16 with pgvector (HNSW cosine indexes on brand_assets, cast_references, practice_items, signals) and uuid-ossp; drizzle-orm ^0.39.3, drizzle-kit ^0.30.4, postgres-js ^3.4.5 (`prepare: false`).
- Jobs: pg-boss ^10.1.6 plus an inline in-process driver.
- Validation and libs: zod ^3.24.2, nanoid, server-only, sharp ^0.33.5, tesseract.js ^6.0.0, tsx.
- Python: `scorer/` FastAPI >=0.115, uvicorn, pydantic >=2.9, numpy, pillow (optional torch and open-clip-torch); `forge/` psycopg[binary] >=3.2.
- Test and quality: vitest ^3.0.7 (node env, globals, 30s timeouts), @playwright/test ^1.50.1, jsdom, ESLint ^9 with eslint-config-next, Prettier ^3.5.2.
- Hosting and CI: Railway (RAILPACK builder), docker-compose (pgvector/pgvector:pg16, optional scorer profile), GitHub Actions.
- Not present: no auth library (custom), no payment or billing code (Q12 out of scope), no email or SMS, no text-LLM provider SDK. Provider calls are plain fetch.

## Architecture

Layering, from `src/lib/` outward:

- `src/lib/domain/*` pure types, Zod taxonomies (`enums.ts` is the single source of truth, mirrored by Postgres enums) and gate keys. It imports nothing from the rest of the app (architecture rule 1).
- Platform kernels with no business knowledge: `db`, `auth`, `crypto`, `credentials`, `audit`, `isolation`, `config`, `flags`, `jobs`, `observability`, `storage`, `ledger`, `delivery`.
- Provider seam: `adapters` (one directory per provider, fetch only), `registry` (model rows and routing table), `scorer` (HTTP client to the Python scorer).
- Production pipeline: `pipeline` (state machine, routing, execute, repair, settle, hexagonal `ports.ts` so tests can watch seams, `live-deps.ts` production wiring), `gates`, `planner`, `learning`, `knowledge`, `provenance`, `consent`, `finishing`, `typography`, `colour`, `video`, `craft`.
- App layer: `src/server/queries/*` (all brand-scoped through `withTenant`), `src/server/actions/*` (thin: authorise, call a query, revalidate, return `ActionResult{ok, message, detail, needsStepUp}`), `src/app/*` routes and layouts, `src/components/*`.

Enforced import rules (`tests/unit/architecture.test.ts`, 552 lines): (1) domain is pure; (2) no provider brand name outside `src/lib/adapters` and the registry; (3) only `src/lib/credentials` may call the decrypt entry points, with 3b asserting those names still exist; (4) deterministic gates import no scorer or network; (5) route handlers and server actions import no db schema or unscoped `db`; (6) `src/components/ui` imports only `lib/utils`; (7) `withSystem`/`withSystemDb` is allowlisted to eight modules, with 7b asserting the list cannot rot. Further tests: every keepable source file is tracked, one definition of "blocking gate", no copyright-ownership assertions (FR-69), no raw-volume success metrics, requirement ids never shown to readers, retired vocabulary (`src/lib/vocabulary.ts` `RETIRED_TERMS`) kept out of UI strings.

Request path conventions: no `middleware.ts`; authentication is enforced in layouts (`src/app/(app)/layout.tsx` calls `getActor()` and redirects to `/login`; `src/app/b/[brandSlug]/layout.tsx` resolves the brand against what the actor may reach and calls `notFound()` on a miss so existence never leaks) and again per query. Session-dependent layouts export `dynamic = 'force-dynamic'`. About 50 routes: brands, `b/[brandSlug]/{assets,briefs,cast,cost,craft,dna,jobs,review}`, craft, knowledge, `settings/{audit,credentials,models,operations,skills,team}`, `share/[token]`, login, logout, marketing landing, and `api/*`.

Hexagonal ports are used where tests need to watch a seam: `src/lib/pipeline/ports.ts`, `src/lib/planner/ports.ts` (CraftLibraryPort, CanonPort, PracticePort, SignalPort, ReferencePort, CostLedgerPort, Clock, OrchestrationModelPort) with in-memory fakes.

## Data model

53 tables in `src/lib/db/schema/{tenancy,brand,craft,governance,knowledge,production,providers,enums,index}.ts`; migrations `drizzle/0000_init.sql` (1218 lines), `0001_isolation_incident_brand_set_null.sql`, `0002_cost_ledger_non_negative.sql`; RLS in `src/lib/db/rls.sql` (455 lines) re-applied after every migration.

- Tenancy: `tenants` (slug, dataRegion default ap-south-1, currency INR, monthlyCapMinor, perAssetCeilingMinor, killSwitches jsonb, settings jsonb), `users` (scrypt passwordHash, unique lower(email)), `memberships` (tenant, user, role, removedAt), `brands` (slug, accentHex, caps, currentDnaVersionId, archivedAt), `brand_members` (narrow-only), `sessions` (tokenHash, revokedAt, expiresAt, stepUpAt), `share_links`.
- Governance: `cost_ledger` (integer minor units, three CHECK constraints), `audit_log` (append-only), `isolation_incidents` (FKs set null), `alerts` (unique tenant + dedupe_key), `gate_overrides`, `approvals`, `provenance_records`, `consent_records`, `refusal_records`, `deliveries`, `compiled_prompt_programs`.
- Production: `briefs`, `creative_plans`, `deliverables`, `shot_lists`, `shots`, `generation_jobs` (unique idempotency_key, costCeilingMinor, costSpentMinor, state enum), `generation_attempts` (full trace, unique job_id + attempt_no), `assets`, `asset_variants`, `eval_runs`, `eval_scores`.
- Providers: `provider_credentials` (envelope-encrypted bytea columns, masked_suffix, health, haltedAt), `provider_models` (registry), `provider_health`, `routing_policies` (bandit_state jsonb).
- Knowledge: `knowledge_sources`, `canon_records`, `canon_verifications`, `practice_items`, `signals`, `knowledge_proposals`, `knowledge_stats`.
- Craft: `looks`, `moves`, `recipes`, `craft_stats`, `craft_imports`, `skills`, `skill_versions`. Brand: `brand_dna_versions`, `brand_dna_fields`, `brand_assets`, `cast_members`, `cast_references`, `dna_proposals`, `dna_extractions`. Learning: `feedback_events`.

Patterns worth copying: money as integer minor units with CHECK constraints; deterministic ids derived from natural keys (job ids, idempotency keys); append-only audit table; jsonb for per-tenant settings and kill switches; pgvector HNSW indexes; Postgres enums mirrored from Zod arrays; versioned records (DNA versions, skill versions, compiled programs) with a "current" pointer.

## Auth and access model

- Identity: custom, no library. Opaque 256-bit token in cookie `cd_session` (httpOnly, sameSite lax, secure in production, 30-day TTL); only the SHA-256 digest is stored. `revokeAllForUser` revokes sessions and share links in one transaction and reports against a 60s SLA. Step-up window 10 minutes (`requireStepUp`, `assertCredentialAuthority`) guards credential changes. Passwords are scrypt N=16384 r=8 p=1, self-describing `scrypt$N$r$p$salt$hash`, NFKC-normalised, with `needsRehash`. Login returns one generic failure message and runs a decoy scrypt for unknown accounts. No rate limiting or lockout exists.
- Roles: owner, admin, creative_director, designer, account, external_reviewer, with 29 permissions in a per-role matrix (`src/lib/auth/rbac.ts`). A load-time guard asserts external_reviewer holds exactly `asset.review` and `asset.approve_client`. `brand_members` can only narrow.
- Tenancy: tenant to brand hierarchy. Postgres RLS with `FORCE ROW LEVEL SECURITY` and session variables `app.tenant_id`, `app.brand_ids`, `app.role`, `app.user_id` set by `withTenant` via `set_config(..., true)` after switching to the NOLOGIN NOBYPASSRLS role `creative_director_app`. RLS is the floor, not the ceiling: queries add their own brand predicates. Policy shapes: tenant, brand, shared-read, craft, plus hand-written ones for brands, tenants, users, sessions, provider_models and canon_verifications. SECURITY DEFINER functions return aggregate scalars for tenant-wide caps.
- External reviewers: share links (256-bit token stored as a digest) resolve to an external_reviewer actor limited to an explicit asset list; an empty list shares nothing.
- Secrets: envelope encryption with a per-tenant KEK (HKDF-SHA256 from `KMS_LOCAL_ROOT_KEY`, salt tenant id), AES-256-GCM, AAD tenantId|kekId. AWS KMS driver is a stub that refuses. Provider keys are decrypted only by `withCredential`; there is no platform fallback key and no read-back.
- Pre-call isolation: `assertBrandOwnership` runs before any provider call and records a P1 incident through a privileged transaction.

## Integrations

- Image and video providers (all via fetch, no SDKs): black-forest-labs (flux-2-pro, flux-2-flex), google-gemini (gemini-2.5-flash-image, gemini-3-pro-image, Veo video), ideogram (v3), kling (video), openai-images (gpt-image-1), recraft (raster and vector), plus the keyless `local-render` adapter (`local.render.v1`, with video). The registry also contains an excluded Sora row. No text-LLM provider exists.
- Inbound: `POST /api/webhooks/providers/[provider]?t=<capability token>` (HMAC token keyed by AUTH_SECRET, 24h TTL, optional adapter signature check, 1MB cap, settle once, 200 on redelivery).
- Outbound: signed webhooks for four events (asset.internally_approved, asset.client_approved, asset.delivered, asset.superseded), HMAC-SHA256 over `timestamp.body`, 3 retries with exponential backoff, 300s replay window on verification. Endpoints live in `tenants.settings.webhooks[]` (no create UI; test-fire route only).
- Storage: local filesystem or any S3-compatible endpoint through hand-written SigV4.
- Scorer: HTTP service at `SCORER_URL` (8s client timeout). Telemetry: optional OTLP/HTTP JSON export (`OTEL_EXPORTER_OTLP_ENDPOINT`).
- Not present: payments, email, SMS, push, OAuth sign-in, analytics SDKs.

## Background work

- Queue: `JobQueue` interface with PgBossQueue (pg-boss v10, schema `pgboss`, per-queue retry policy, batchSize 1 with N workers, Asia/Kolkata schedules) and InlineQueue (tests and fallback). `getQueue()` falls back to inline loudly if pg-boss cannot start. `JOB_DRIVER` selects the driver; tests force `inline`.
- Idempotency: `deterministicJobId(name, singletonKey)` turns the dedupe key into the primary key; generation jobs also carry a unique `idempotency_key`.
- Fairness: `interleaveByGroup` round-robin by brand, lane limits image 50 and video 10 per tenant (`IMAGE_CONCURRENCY`, `VIDEO_CONCURRENCY`).
- Ten named queues in `JOB_NAMES`: generation.submit, generation.poll, generation.webhook, gates.run, craft.preview, canon.reverify, knowledge.ingest, learning.compile, delivery.webhook, alerts.sweep. Only the three generation queues have registered handlers (`registerGenerationHandlers`). `schedule()` is never called in app code, so nothing runs on cron; the alerts sweep is a manual button (`sweepAlertsAction`) and canon re-verification is `npm run canon:reverify`.
- Workers start lazily from producers (`startJobWorkers()` memoised, called from `approvePlan`), not from `instrumentation.ts`.
- Offline batch work: `forge/` compiles prompt programs; `scripts/promote-program.ts` promotes them; `scripts/reverify-canon.ts` re-checks Canon.
- Spend safety for background work: budget reservation with row locks and a 6h stale-hold reaper in the ledger module.

## AI and LLM usage

- All production AI is image and video generation through the provider adapters, plus an optional neural scorer. There is no LLM text adapter. `OrchestrationModelPort` (`src/lib/planner/ports.ts`) has no implementation, `ModelOrchestrator` exists as a seam that charges each call to the ledger, and `getOrchestrator()` always returns `DeterministicOrchestrator` in practice (`src/server/queries/brief.ts` passes no model).
- Routing: ranked chains in `DEFAULT_ROUTING_TABLE` (each ends at the local renderer except the draft pass) with a bandit layer (`src/lib/learning/bandit.ts`, exploration floor 0.1, static-table warm start). Registry rows carry `verifiedAt` (REGISTRY_VERIFIED_AT 2026-07-01) and are described as shape, not truth.
- Gates: 15 deterministic and 8 neural gate keys (`src/lib/domain/gates.ts`). Neural gates call the scorer; any failure yields `unavailable`, which blocks. Thresholds are uncalibrated by design until per-brand calibration (Youden J on a held-out split, minimum 20 samples).
- Learning loop: feedback capture with mandatory rejection reason codes and gate snapshots, traces, proposals, Agent Skills loader with trust tiers (first_party, tenant_authored, third_party_unverified) and tightening-only directives, offline `forge` compiler with guarded promotion (not yet wired: `execute.ts` composes with `program: null`).
- Knowledge: canon, practice and signals as three typed classes; ingestion creates proposals only; instruction-shaped content is flagged and shown, not obeyed.
- Controls: `INFERENCE_ENABLED` and `MODULE_*` flags plus per-tenant kill switches, enforced at `guardAdapter` (submit) and `withCredential`; per-call cost estimates and caps before every submit; provenance (XMP, conditional EXIF, C2PA-shaped sidecar) required before deliver, export or share.
- Local deterministic fallback: `local-render` renders without any key, so the product works with zero provider credentials.

## Deploy and operations

- Railway: `railway.json` (RAILPACK, healthcheckPath `/api/health`, timeout 900, restart ON_FAILURE max 10), `railpack.json` (apt: fonts-noto-core, fontconfig). `scripts/start.sh` migrates on every boot, optionally seeds when `SEED_ON_BOOT=1`, then `next start`. Postgres must have pgvector (template or `pgvector/pgvector:pg16` with a volume and a PGDATA subdirectory). `PORT=3000` must be set. Use S3 or a mounted volume for storage; local container disk loses data at the next deploy. ffmpeg is optional (railpack aptPackages).
- Local: `docker-compose.yml` runs `db` (pgvector/pgvector:pg16 with healthcheck) and an optional `scorer` under profile `scorer`. `npm run db:setup` is what CI runs before the tests; `npm run db:migrate`, `db:reset` and `db:seed` are the individual steps.
- Config: `src/lib/config` validates env at boot and logs problems by key only (`src/instrumentation.ts`); `/api/health` reports configuration problems by key.
- Health: `GET /api/health` runs five separate checks (database, storage, queue, scorer, inference) with latencies and returns 503 only when the database is down; there is no aggregate boolean.
- Observability: JSON-line logs, spans with AsyncLocalStorage, ring buffer (`TRACE_BUFFER_SIZE`, `TRACE_RETENTION_DAYS`), OTLP export; the operations settings page (`src/app/settings/operations`) surfaces health and the manual alert sweep.
- Operations runbooks: `docs/DEPLOY.md`; alerts are rows plus UI only (no notification transport).
- `.env.example` lists env names. Env names read by code: DATABASE_URL, KMS_DRIVER, KMS_LOCAL_ROOT_KEY, KMS_KEY_ARN, AWS_REGION, AUTH_SECRET, STORAGE_DRIVER, STORAGE_LOCAL_DIR, S3_REGION, S3_BUCKET, S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_URL_TTL_SECONDS, INFERENCE_ENABLED, MODULE_IMAGE, MODULE_VIDEO_GENERATIVE, MODULE_VIDEO_ASSEMBLY, MODULE_LEARNING, SCORER_URL, SCORER_DEVICE, SCORER_CACHE_SIZE, SCORER_LOG_LEVEL, SCORER_CLIP_MODEL, FORGE_ARTIFACT_DIR, NEXT_PUBLIC_APP_URL, JOB_DRIVER, DATA_REGION, DB_POOL_MAX, DB_APP_ROLE, IMAGE_CONCURRENCY, VIDEO_CONCURRENCY, JOB_BLOCKED_ALERT_MINUTES, OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_EXPORTER_OTLP_HEADERS, OTEL_SERVICE_NAME, LOG_LEVEL, TRACE_BUFFER_SIZE, TRACE_RETENTION_DAYS, SEED_ON_BOOT, PORT, PRD_PATH, E2E_BASE_URL, E2E_NO_SERVER.

## Testing

- Unit and integration: vitest, node environment, `tests/setup.ts` fixes NODE_ENV, TZ=Asia/Kolkata, JOB_DRIVER=inline, a local KMS root key and AUTH_SECRET from fixed bytes. 165 test files (about 1885 `it/test` cases) under `tests/unit/{adapters,compliance,cost,craft,gates,knowledge,learning,ledger,marketing,media,pipeline,planner,platform,review,scorer,security,settings,shell,traceability,typography,ui}` plus `architecture.test.ts`. `*.db.test.ts` files run against a real Postgres via `DATABASE_URL`. In the files read, tests do not mock the module under test.
- Golden set: `scripts/golden.ts` with `tests/golden/{harness,db,types,index}.ts`; five required cases (indic-typography, likeness-refusal, brand-isolation, budget-cap, craft-reproducibility); `missingRequiredCases()` fails if one is dropped.
- E2E: four Playwright specs (degradation, isolation, kill-switch, surfaces) plus fixtures; one worker, chromium, retries 1 in CI; `test:e2e:degraded` runs with dependencies down. Evidence is uploaded on failure.
- Python: forge 20 tests (`test_cli.py` 11, `test_compile.py` 9), scorer 6 (`tests/test_backends.py`).
- Traceability: `npm run trace -- --check` fails when a cited FR requirement has no test (101 of 101 named in a test at survey time).
- CI order (`.github/workflows/ci.yml`, job `check` with a pgvector service): npm ci, db:setup, typecheck, test, craft:verify, golden, trace --check, playwright install, build, test:e2e, test:e2e:degraded, lint last. Job `python` on 3.11 runs pytest in forge and scorer. Job `drift` runs on cron `17 4 * * *` (craft:verify and golden) to catch provider drift under unchanged model names.

## Conventions and rules

- Requirement-driven comments: source files open with a block comment stating the requirement (FR-nnn), the rule and why. The comments carry the design rationale and are the best documentation in the repo.
- Money is integer minor units; cost is derived in exactly one function (`computeCostMinor`, half-up).
- Fail closed: a missing measurement is `unavailable` and blocks, never passes; a refused credential halts rather than falling back; refuse rather than return a misleading zero.
- Never leak existence: wrong tenant or brand returns `notFound()`; a single generic login failure; unknown errors return generic text to clients.
- Server actions are thin; queries are brand-scoped; routes and actions never import raw `db` (rule 5).
- Provider brand names only in adapters and registry (rule 2); the UI speaks a plain vocabulary and a list of retired terms is test-enforced.
- Claims must be true: custody copy driven by `describeKmsCustody()`, marketing claims tested against the registry, no ownership assertions, no raw-volume success metrics.
- Open questions go to `docs/OPEN-QUESTIONS.md` and a seam is built instead of guessing a default.
- Design system rules (for the experience lens): semantic tokens only, Schibsted Grotesk and Bricolage Grotesque with a mono `.num`, radius lg/xl/2xl, skeletons not spinners, WCAG 2.2 AA.
- Formatting: Prettier ^3.5.2, ESLint ^9; lint runs last in CI and `eslint.ignoreDuringBuilds` is true.

## Hard-won lessons

These are failure modes recorded in the repo's own source comments, tests and docs. Each one is cheap to avoid in Foundry if built in from the start.

1. A kill switch can resolve correctly and stop nothing: INFERENCE_ENABLED=0 showed 'off' while provider calls still billed the customer key. Enforce at chokepoints (guardAdapter on submit, withCredential) and prove it in e2e by asserting zero provider calls and zero ledger rows from the export, not from a rendered figure.
2. Architecture-test rules that can never fail: rule 3 grepped openSecret( while the real path was openSecretBuffer(; rule 7 matched withSystem( while every call site used withSystemDb(. Add companion checks (3b, 7b) that the matched names still exist and every allowlisted file still uses them.
3. Tenant cap hole under RLS: summing cost_ledger inside withTenant covered only the actor's brands, so the tenant monthly cap never refused. Fix with SECURITY DEFINER scalar functions guarded by assert_tenant_scope that refuse (not return zero) when app.tenant_id is unset.
4. A shared_read RLS policy on brand-carrying Craft tables gave no brand isolation inside an agency; brand B could read and overwrite brand A. Use a dedicated policy shape (apply_craft_rls).
5. Under FORCE RLS a FOR SELECT-only policy rejects every write: canon_verifications failed closed and silently until INSERT and UPDATE policies were added.
6. Negative or NaN cost rows manufacture cap headroom: derive cost only in computeCostMinor, add DB CHECK constraints (migration 0002) and bound float columns (< 'Infinity'; NaN sorts above all numbers in Postgres).
7. isolation_incidents FKs defaulted to no action and made any brand that had raised an incident undeletable; use ON DELETE SET NULL (migration 0001) and write incidents through a privileged transaction so they survive the caller's rollback.
8. Parallel reservations all passed a cap they collectively breached: serialise with SELECT ... FOR UPDATE on the tenant+brand budget scope, commit the block and alert before throwing, and reap stale holds (6h) so a killed worker does not hold budget forever.
9. pg-boss: singleton keys do not enforce uniqueness under the default queue policy (derive the job id from name+singletonKey); v10 requires createQueue before send and retry policy is per queue; batchSize 1 so one poisoned payload does not fail its neighbours; fall back loudly to the inline queue when the DB queue cannot start.
10. Registering workers from instrumentation.ts broke next dev (21 module-not-found errors) because that bundle ignores serverExternalPackages; register workers lazily from producers with a memoised promise.
11. A .gitignore line storage/ without a leading slash silently excluded src/lib/storage and the object route (eight files a fresh clone lacked); use /storage/ and add a test that every keepable source file is tracked.
12. reset.ts must drop the drizzle journal schema as well as public, otherwise migrate reports success, applies nothing, and RLS then fails on missing tables.
13. Redaction must be idempotent and length-preserving, must use label-based detectors for credentials in URL query strings, must not blank every field whose name contains key (gate_key, model_key, storage_key, idempotency_key emptied audit rows), and error-path fallbacks must over-redact. TransportError once kept the raw URL as an own property after redacting the message.
14. A security claim the code does not keep is worse than none: the custody page said 'held in a managed KMS' while the KEK was derived in process from an env secret. Drive UI copy from describeKmsCustody() and test marketing claims against the registry (landing-claims.test.ts).
15. A scorer outage must never pass: the neural client returns unavailable (blocking). An earlier version folded the kill switch into scorerConfigured and removed the very gates holding candidates; the scorer port was null on every run until wired; a golden isolation case once passed with its assertion deleted because the pipeline was handed its own verdict.
16. tesseract.js: a failed job rethrows from the worker message callback and kills the process; a language pack that will not load leaves createWorker pending forever (load core first, then packs, with an error handler); language order matters (hin+eng); tag PNG density 300 or Devanagari conjuncts misread; ZWNJ cannot round-trip, so report it rather than pass it.
17. Railway deploy: plain Postgres lacks pgvector (use the template or pgvector/pgvector:pg16 with a volume and PGDATA subdirectory); set PORT=3000; local storage on container disk is data loss at the next deploy; never seed in a pre-deploy command (use SEED_ON_BOOT=1 once or railway ssh -- npm run db:seed); fonts-noto-core is needed or Devanagari renders no ink; a broken deploy looks half alive, so /api/health returns 503 when the DB is down.
18. Session-dependent pages must export dynamic = 'force-dynamic' or the build prerenders them and /brands fails.
19. Alert dedupe keys must encode the condition (brand+period, credential+health, job), not the moment; installer and reader must agree on field names (declared_tier vs trust_tier left every installed skill with a null tier); the client share path and the internal path must share one consent decision (consentDecisionFromGate); a forge artifact's own evaluation block is not evidence, so promotion re-scores; a held candidate must not become the incumbent baseline.
20. Process: record open questions in OPEN-QUESTIONS.md and build the seam instead of a plausible default; generate requirement traceability from source and gate CI on it; require five golden cases and fail if one is dropped; run a nightly drift job for provider behaviour under unchanged model names; stamp registry rows with verifiedAt and treat them as shape, not truth.

## Module inventory

Scores: reuse = how likely a second app wants it as is (5 = every app); maturity = tested and production-hardened (5 = highest). Paths are abbreviated here; full paths are in Module notes. platform.json carries the same modules with the text fields shortened.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| tenant-rls-scoped-db | rbac-tenancy | `src/lib/db/client.ts`, `src/lib/db/rls.sql`, `src/lib/db/schema/tenancy.ts` (+1) | 5 | 5 | medium | M |
| session-auth-stepup | auth-identity | `src/lib/auth/session.ts`, `src/lib/auth/context.ts`, `src/lib/auth/errors.ts` (+6) | 5 | 4 | medium | M |
| rbac-permission-matrix | rbac-tenancy | `src/lib/auth/rbac.ts`, `src/lib/domain/enums.ts`, `src/lib/db/schema/tenancy.ts` | 5 | 4 | low | S |
| envelope-encryption-kms | observability-security | `src/lib/crypto/kms.ts`, `src/lib/crypto/envelope.ts`, `src/lib/crypto/errors.ts` (+1) | 4 | 4 | low | M |
| byok-credential-vault | third-party-integrations | `src/lib/credentials/store.ts`, `src/lib/credentials/resolve.ts`, `src/lib/credentials/health.ts` (+3) | 4 | 5 | medium | L |
| secret-redaction-leak-guard | observability-security | `src/lib/crypto/redaction.ts`, `src/lib/observability/redaction.ts`, `src/lib/credentials/leak-guard.ts` | 5 | 5 | low | S |
| audit-log | observability-security | `src/lib/audit/log.ts`, `src/lib/audit/diff.ts`, `src/lib/db/schema/governance.ts` | 5 | 4 | low | S |
| typed-env-config | devops-deploy | `src/lib/config/env.ts`, `src/lib/config/problems.ts`, `src/lib/config/index.ts` (+2) | 5 | 5 | low | S |
| kill-switch-flags | observability-security | `src/lib/flags/flags.ts`, `src/lib/flags/tenant.ts`, `src/lib/flags/capabilities.ts` (+3) | 4 | 5 | medium | S |
| job-queue-pgboss-inline | jobs-queues-cron | `src/lib/jobs/queue.ts`, `src/lib/jobs/inline.ts`, `src/lib/jobs/names.ts` (+6) | 5 | 4 | medium | M |
| observability-tracing-logging-health | observability-security | `src/lib/observability/logger.ts`, `src/lib/observability/trace.ts`, `src/lib/observability/otlp.ts` (+6) | 5 | 4 | low | M |
| object-storage-drivers | storage-media | `src/lib/storage/driver.ts`, `src/lib/storage/local.ts`, `src/lib/storage/s3.ts` (+5) | 5 | 4 | low | M |
| api-route-helpers-and-webhook-tokens | third-party-integrations | `src/app/api/_lib/http.ts`, `src/app/api/_lib/webhook-token.ts`, `src/app/api/webhooks/providers/[provider]/route.ts` (+1) | 4 | 3 | medium | S |
| signed-outbound-webhooks | messaging-notifications | `src/lib/delivery/webhooks.ts`, `src/app/api/webhooks/outbound/test/route.ts` | 4 | 4 | low | S |
| share-links-external-review | auth-identity | `src/lib/delivery/share.ts`, `src/lib/auth/context.ts`, `src/lib/db/schema/tenancy.ts` | 4 | 4 | medium | M |
| cost-ledger-and-spend-caps | analytics-reporting | `src/lib/ledger/caps.ts`, `src/lib/ledger/decide.ts`, `src/lib/ledger/record.ts` (+8) | 4 | 5 | medium | L |
| alerts-dedupe-sweep | messaging-notifications | `src/lib/ledger/alerts.ts`, `src/lib/ledger/raise.ts`, `src/server/queries/ops.ts` (+1) | 4 | 3 | low | S |
| provider-adapter-registry-routing | ai-llm | `src/lib/adapters/types.ts`, `src/lib/adapters/base.ts`, `src/lib/adapters/http.ts` (+10) | 4 | 4 | high | L |
| quality-gate-runner | testing-qa | `src/lib/gates/runner.ts`, `src/lib/gates/result.ts`, `src/lib/gates/thresholds.ts` (+4) | 3 | 5 | medium | M |
| bandit-routing-and-feedback-learning | ai-llm | `src/lib/learning/bandit.ts`, `src/lib/pipeline/bandit.ts`, `src/lib/learning/feedback.ts` (+5) | 3 | 3 | high | M |
| scorer-http-service-and-client | ai-llm | `scorer/`, `src/lib/scorer/client.ts`, `src/lib/scorer/neural-client.ts` (+4) | 3 | 3 | medium | M |
| forge-offline-program-compiler | ai-llm | `forge/`, `scripts/promote-program.ts`, `src/lib/learning/programs.ts` (+3) | 2 | 2 | high | L |
| agent-skills-loader | dev-process-agents | `src/lib/learning/skills.ts`, `src/lib/learning/skill-frontmatter.ts`, `src/lib/learning/skill-directives.ts` (+1) | 3 | 3 | medium | M |
| knowledge-classes-ingest-firewall | ai-llm | `src/lib/knowledge/`, `src/lib/db/schema/knowledge.ts`, `scripts/reverify-canon.ts` | 3 | 3 | high | L |
| provenance-xmp-c2pa-disclosure | documents-pdf-export | `src/lib/provenance/embed.ts`, `src/lib/provenance/xmp.ts`, `src/lib/provenance/assertion.ts` (+4) | 3 | 3 | medium | M |
| ocr-roundtrip-verification | testing-qa | `src/lib/gates/ocr.ts`, `src/lib/typography/ocr.ts`, `src/lib/consent/ocr.ts` | 2 | 3 | medium | M |
| ciede2000-colour-library | other | `src/lib/colour/ciede2000.ts`, `src/lib/colour/convert.ts`, `src/lib/colour/contrast.ts` (+4) | 3 | 5 | low | S |
| image-finishing-chain | storage-media | `src/lib/finishing/chain.ts`, `src/lib/finishing/image.ts`, `src/lib/finishing/profiles.ts` (+3) | 3 | 3 | medium | M |
| video-assembly-renderer | storage-media | `src/lib/video/`, `src/lib/video/assembly/` | 2 | 2 | high | L |
| local-deterministic-renderer | domain-vertical | `src/lib/adapters/local-render/` | 2 | 3 | high | L |
| consent-likeness-refusal | domain-vertical | `src/lib/consent/`, `src/lib/db/schema/governance.ts` | 2 | 3 | high | L |
| isolation-incident-guard | rbac-tenancy | `src/lib/isolation/assert.ts`, `src/lib/isolation/partition.ts`, `src/lib/pipeline/isolation-check.ts` (+1) | 4 | 5 | medium | S |
| app-shell-workspace-guard | app-shell-desktop-mobile | `src/app/(app)/layout.tsx`, `src/app/b/[brandSlug]/layout.tsx`, `src/server/actions/` (+5) | 4 | 4 | medium | M |
| ops-admin-surfaces | admin-console | `src/app/settings/audit/`, `src/app/settings/credentials/`, `src/app/settings/models/` (+5) | 3 | 3 | high | L |
| architecture-tests-import-rules | dev-process-agents | `tests/unit/architecture.test.ts`, `docs/ARCHITECTURE.md` | 5 | 5 | low | S |
| requirements-traceability | dev-process-agents | `scripts/trace.ts`, `docs/REQUIREMENTS-TRACE.md`, `tests/unit/traceability/` | 4 | 4 | low | S |
| golden-set-harness | testing-qa | `scripts/golden.ts`, `tests/golden/harness.ts`, `tests/golden/db.ts` (+3) | 4 | 4 | medium | M |
| degraded-mode-e2e | testing-qa | `tests/e2e/fixtures.ts`, `tests/e2e/degradation.spec.ts`, `tests/e2e/kill-switch.spec.ts` (+3) | 4 | 4 | medium | M |
| ci-railway-deploy | devops-deploy | `.github/workflows/ci.yml`, `railway.json`, `railpack.json` (+5) | 5 | 5 | low | S |
| db-migrate-reset-seed-scripts | database-data | `scripts/migrate.ts`, `scripts/reset.ts`, `scripts/seed.ts` (+3) | 4 | 4 | medium | S |
| open-questions-and-vocabulary | dev-process-agents | `docs/OPEN-QUESTIONS.md`, `src/lib/vocabulary.ts`, `tests/unit/marketing/landing-claims.test.ts` | 4 | 3 | low | S |
| enums-single-source-of-truth | forms-validation | `src/lib/domain/enums.ts`, `src/lib/db/schema/enums.ts` | 4 | 4 | low | S |
| planner-orchestrator-seam | ai-llm | `src/lib/planner/orchestrator.ts`, `src/lib/planner/ports.ts`, `src/lib/planner/index.ts` | 4 | 3 | medium | M |

## Module notes

### tenant-rls-scoped-db (Tenant and brand scoped Postgres access with RLS)

- Summary: Two-connection Postgres client. Every tenant-facing query runs inside withTenant(ctx, fn): a transaction that drops to the NOLOGIN NOBYPASSRLS role creative_director_app and sets app.tenant_id, app.brand_ids, app.role, app.user_id with set_config(..., true). rls.sql defines reusable policy shapes (tenant, brand, shared-read, craft) with FORCE ROW LEVEL SECURITY, re-applied idempotently after every migration, plus SECURITY DEFINER scalar functions for tenant-wide aggregates.
- Paths: `src/lib/db/client.ts`, `src/lib/db/rls.sql`, `src/lib/db/schema/tenancy.ts`, `src/lib/db/schema/enums.ts`
- Interface: withTenant(ctx: TenantContext{tenantId, brandIds, role, userId}, fn(tx)); withSystem(fn) (privileged, allowlisted by architecture test); pingDb(); SQL functions apply_tenant_rls, apply_brand_rls, apply_shared_read_rls, apply_craft_rls, assert_tenant_scope, caller_bypasses_rls; tenant_period_spend_minor and tenant_committed_minor (SECURITY DEFINER).
- External deps and env var names: drizzle-orm ^0.39.3; drizzle-kit ^0.30.4; postgres ^3.4.5; DATABASE_URL; DB_POOL_MAX (default 12); DB_APP_ROLE (default creative_director_app); Postgres 16 with pgvector and uuid-ossp extensions
- Parameterise: Rename the role and the app.* GUC prefix; generalise brand to a configurable sub-scope (workspace/project/site); make the table-to-policy-shape list a config array; move the cost-specific DEFINER functions out into the ledger module; keep prepare:false.
- Gotchas:
  - FORCE RLS plus a FOR SELECT-only policy rejects every write, silently (canon_verifications). Every table needs explicit INSERT/UPDATE policies.
  - Summing RLS-scoped rows covers only the brands the actor holds, so a tenant-wide cap never refuses. Use the SECURITY DEFINER scalar functions, guarded by assert_tenant_scope, and refuse (not return zero) when app.tenant_id is unset.
  - RLS is the floor: every query still adds its own brand_id predicate (architecture test rule 5 keeps route handlers and actions from importing raw db).
  - The client uses prepare:false and two connections (app role and privileged); keep both when porting.
  - migrate.ts must re-apply rls.sql after drizzle migrate, otherwise new tables ship without policies.
- Tests that exist: tests/unit/security/isolation.test.ts, tests/unit/security/rls-craft.test.ts, tests/e2e/isolation.spec.ts, tests/golden (brand-isolation).
- Scores: reuse 5/5, maturity 5/5, coupling medium, effort M. Evidence: tests/unit/security/{isolation,rls-craft}.test.ts, DB-backed *.db.test.ts, tests/e2e/isolation.spec.ts, golden brand-isolation case. Four production-grade RLS bugs found and fixed (see lessons 3-5, 7).

### session-auth-stepup (Custom session auth with step-up and revoke-all)

- Summary: No auth library. Opaque 256-bit session token in the cd_session cookie (httpOnly, sameSite lax, secure in production, 30-day TTL); only the SHA-256 digest is stored in sessions. Step-up window of 10 minutes (requireStepUp, assertCredentialAuthority). revokeAllForUser kills sessions and share links in one transaction and reports against a 60s SLA. Login returns one generic failure and burns a decoy scrypt hash for unknown accounts. Passwords are self-describing scrypt (N=16384, r=8, p=1) with needsRehash and NFKC normalisation. Enforcement is in layouts via getActor plus per-query scoping; there is no middleware.ts.
- Paths: `src/lib/auth/session.ts`, `src/lib/auth/context.ts`, `src/lib/auth/errors.ts`, `src/lib/auth/db.ts`, `src/lib/auth/index.ts`, `src/server/actions/session.ts`, `src/lib/crypto/password.ts`, `src/lib/crypto/hash.ts`, `src/app/(app)/layout.tsx`
- Interface: getActor(), requireActor(), actorFromSession, actorTenantContext(actor), assertBrandAccess(actor, brandId), assertAssetVisible, assertCredentialAuthority(actor); createSession, readSession, requireSession, destroySession, revokeSession, revokeAllForUser, purgeExpiredSessions; hasFreshStepUp, requireStepUp, recordStepUp; constants SESSION_COOKIE, SESSION_TTL_MS, STEP_UP_WINDOW_MS, SESSION_REVOCATION_SLA_MS; hashPassword, verifyPassword, needsRehash; login server action returning ActionResult{ok, message, detail, needsStepUp}.
- External deps and env var names: node:crypto (scrypt, randomBytes, timingSafeEqual); next/headers cookies; AUTH_SECRET; NEXT_PUBLIC_APP_URL
- Parameterise: Cookie name, TTLs and step-up window to config; users/memberships/sessions tables are generic; decouple the post-login redirect (/brands); add rate limiting and lockout (absent).
- Gotchas:
  - No rate limit or lockout on login (the only grep hit for rate limiting is a comment in credentials/health.ts).
  - Decoy hash exists so unknown-account and wrong-password take the same time; keep it when porting.
  - Because there is no middleware, forgetting getActor() in a new layout leaves a page open; tests/e2e/surfaces.spec.ts is the net.
  - Layouts that touch the session must export dynamic = 'force-dynamic' or the build prerenders them and fails.
- Tests that exist: tests/unit/security/session.test.ts, tests/unit/security/password.test.ts, tests/unit/security/rbac.test.ts; e2e login in tests/e2e/fixtures.ts.
- Scores: reuse 5/5, maturity 4/5, coupling medium, effort M. Evidence: tests/unit/security/{session,password,rbac}.test.ts; DB-backed session tests; e2e login walkthrough in tests/e2e/fixtures.ts. Gap: no login rate limiting or lockout.

### rbac-permission-matrix (Role and permission matrix with load-time invariants)

- Summary: Six roles (owner, admin, creative_director, designer, account, external_reviewer) with ROLE_RANK and a per-role matrix of 29 permissions. can() and assertCan() are the only checks; a load-time guard asserts external_reviewer holds exactly asset.review and asset.approve_client so a future edit cannot widen the outside reviewer. brand_members can only narrow a membership, never widen it.
- Paths: `src/lib/auth/rbac.ts`, `src/lib/domain/enums.ts`, `src/lib/db/schema/tenancy.ts`
- Interface: can(role, permission), canAll, permissionsFor(role), assertCan(ctx with role, permission, detail?), assertCanAll, isPermission; PERMISSIONS, ROLE_PERMISSIONS, EXTERNAL_REVIEWER_PERMISSIONS, EXTERNAL_REVIEWER_FORBIDDEN; ROLES and roleSchema in src/lib/domain/enums.ts.
- External deps and env var names: zod ^3.24.2
- Parameterise: Replace the permission and role names; keep the load-time invariant pattern for the lowest-privilege role.
- Gotchas:
  - Roles live in domain/enums.ts and are mirrored as a Postgres enum; add a role in both places.
  - Brand-level membership narrows only; do not let it grant.
- Tests that exist: tests/unit/security/rbac.test.ts.
- Scores: reuse 5/5, maturity 4/5, coupling low, effort S. Evidence: tests/unit/security/rbac.test.ts.

### envelope-encryption-kms (Envelope encryption with per-tenant KEK and KMS driver seam)

- Summary: LocalKmsDriver derives a per-tenant key-encryption key by HKDF-SHA256 from KMS_LOCAL_ROOT_KEY with the tenant id as salt, wraps data keys with AES-256-GCM (AAD tenantId|kekId, version byte 0x01). sealSecret / openSecretBuffer zero their buffers. AwsKmsDriver is a deliberate stub that refuses to run. describeKmsCustody() returns the truthful custody claim so UI copy cannot overstate protection.
- Paths: `src/lib/crypto/kms.ts`, `src/lib/crypto/envelope.ts`, `src/lib/crypto/errors.ts`, `src/lib/crypto/index.ts`
- Interface: KmsDriver (data-key generation and unwrap; types GeneratedDataKey, WrappedDataKey), LocalKmsDriver, AwsKmsDriver (refuses), getKms(); sealSecret, openSecretBuffer, openSecret, maskSecret (MASKED_SUFFIX_LENGTH 4); describeKmsCustody() returning KmsCustody.
- External deps and env var names: node:crypto; KMS_DRIVER (local|aws); KMS_LOCAL_ROOT_KEY; KMS_KEY_ARN; AWS_REGION
- Parameterise: Implement the AWS (or GCP/Vault) driver behind the existing interface; rotate root key story; keep describeKmsCustody so claims follow the driver.
- Gotchas:
  - With KMS_DRIVER=local the root key sits in an env var, so custody is NOT a managed KMS; the page once claimed otherwise (lesson 14).
  - Wrap format is versioned (0x01); keep the byte when you add drivers.
- Tests that exist: tests/unit/security/envelope.test.ts, custody-claim.test.ts.
- Scores: reuse 4/5, maturity 4/5, coupling low, effort M. Evidence: tests/unit/security/{envelope,custody-claim}.test.ts. AWS driver is not implemented (refuses).

### byok-credential-vault (BYOK provider credential vault with health halting)

- Summary: Customers bring their own provider keys. provider_credentials stores envelope-encrypted bytea plus a masked 4-char suffix, health and haltedAt. withCredential is the only decrypt path (architecture rule 3), has no fallback and no platform key, and checks the kill switch at the chokepoint. leak-guard scans return values and errors (incl. Error.cause, AggregateError, Headers, FormData, Map/Set). health.ts classifies provider failures (auth, quota, billing), halts the credential, alerts an admin and never substitutes another credential.
- Paths: `src/lib/credentials/store.ts`, `src/lib/credentials/resolve.ts`, `src/lib/credentials/health.ts`, `src/lib/credentials/leak-guard.ts`, `src/lib/credentials/index.ts`, `src/lib/db/schema/providers.ts`
- Interface: addCredential(tx, input), listCredentials, getCredentialSummary, removeCredential, markHealth; withCredential(...) (the only decrypt path), assertCredentialUsable, credentialUsable; classifyProviderError, normaliseProviderError, isHaltingFailure, verdictForProbe, recordProviderFailure; leak-guard containsSecret(value, secret) and scrubSecret(error, secret).
- External deps and env var names: envelope-encryption-kms; tenant-rls-scoped-db; audit-log; kill-switch-flags; provider_credentials table
- Parameterise: Provider id enum to config; alert channel; step-up requirement (assertCredentialAuthority) wiring to your auth module.
- Gotchas:
  - No read-back: the UI shows the masked suffix only.
  - A credential failure must halt that credential, never fall through to another key (billing the wrong party).
  - The decrypt entry-point names are asserted to exist (rule 3b); renaming them without updating the test makes the rule vacuous.
- Tests that exist: tests/unit/security/credentials.test.ts; tests/unit/architecture.test.ts rules 3, 3b.
- Scores: reuse 4/5, maturity 5/5, coupling medium, effort L. Evidence: tests/unit/security/credentials.test.ts, redaction.test.ts, DB-backed credential tests; architecture rules 3 and 3b.

### secret-redaction-leak-guard (Idempotent secret redaction with fallback chain)

- Summary: Ordered detectors (bearer, URL query credential, labelled credential, basic auth, sk- keys, AKIA ids, JWT, prefixed tokens, long hex blobs, high-entropy strings) replace matches with [redacted:<n>chars]. Placeholders are length-preserving and idempotent so audit diffs stay meaningful. The observability transport applies a fallback chain: authoritative redactor, then an independent fallback, then blanket [redacted], so error paths over-redact rather than leak.
- Paths: `src/lib/crypto/redaction.ts`, `src/lib/observability/redaction.ts`, `src/lib/credentials/leak-guard.ts`
- Interface: crypto/redaction.ts: redactString(input) -> RedactionResult, redact(value), redactValue, isSensitiveKey, containsCredentialShape. observability/redaction.ts: REDACTED, fallbackRedact, installRedactor, activeRedactor, redactValue. credentials/leak-guard.ts: containsSecret, scrubSecret.
- External deps and env var names: none (pure TypeScript)
- Parameterise: Add provider-specific prefixes; tune the entropy threshold; keep label-based detectors.
- Gotchas:
  - Do not blank every field whose name contains key: gate_key, model_key, storage_key and idempotency_key rows were emptied and equal-length keys diffed as no change (lesson 13).
  - Redact error properties as well as messages: TransportError once kept the raw URL as an own property.
  - Short or hyphenated values in URL query strings slipped past value-shape detectors; labels are the fix.
- Tests that exist: tests/unit/security/redaction.test.ts.
- Scores: reuse 5/5, maturity 5/5, coupling low, effort S. Evidence: tests/unit/security/redaction.test.ts, tests/unit/platform/observability.test.ts (fixtures are fake credential-shaped strings).

### audit-log (Append-only audit log with redacted diffs)

- Summary: writeAudit(tx, entry) appends to audit_log inside the caller's transaction, redacts before and after, and stores a changed-paths diff. The table is append-only (no UPDATE or DELETE policy).
- Paths: `src/lib/audit/log.ts`, `src/lib/audit/diff.ts`, `src/lib/db/schema/governance.ts`
- Interface: writeAudit(tx, AuditEntry) -> WrittenAudit; diffState(before, after) -> ChangedPath[]; summariseDiff(changes, max).
- External deps and env var names: observability redaction; audit_log table
- Parameterise: Entity and action vocabularies to config; retention policy.
- Gotchas:
  - Writing in the caller's transaction means a rolled-back action leaves no audit row; isolation incidents use a privileged transaction for exactly that reason.
  - Redact before diffing, otherwise secrets enter the diff.
- Tests that exist: tests/unit/security/audit.test.ts.
- Scores: reuse 5/5, maturity 4/5, coupling low, effort S. Evidence: tests/unit/security/audit.test.ts.

### typed-env-config (Zod-validated env reader with consistency problems)

- Summary: EnvReader parses with zod and never throws; it collects EnvProblem{key, severity, message}. readEnv(source) is pure and testable. Cross-field checks: s3 needs bucket and keys, local KMS needs a root key, production needs an https NEXT_PUBLIC_APP_URL, local storage in production is an error unless the path is absolute. Secrets are reported by length, never echoed. instrumentation.ts logs boot problems by key only; assertEnvValid() is for scripts.
- Paths: `src/lib/config/env.ts`, `src/lib/config/problems.ts`, `src/lib/config/index.ts`, `src/instrumentation.ts`, `.env.example`
- Interface: readEnv(source) -> EnvSnapshot (pure), getEnv(), envProblems(), envErrors(), envIsValid(), resetEnvCache(), assertEnvValid(), EnvironmentError, env (lazy Proxy); NODE_ENVS, STORAGE_DRIVERS, KMS_DRIVERS, JOB_DRIVERS, LOG_LEVELS.
- External deps and env var names: zod ^3.24.2; all env names in .env.example
- Parameterise: Replace the schema; keep problems.ts severity model and the secret-by-length rule.
- Gotchas:
  - Do not throw on boot; a broken config must still serve /api/health so the platform shows what is wrong.
  - assertEnvValid() belongs in scripts only.
- Tests that exist: tests/unit/platform/env.test.ts.
- Scores: reuse 5/5, maturity 5/5, coupling low, effort S. Evidence: tests/unit/platform/env.test.ts.

### kill-switch-flags (Module flags and kill switches enforced at chokepoints)

- Summary: Five modules (inference, image, video_generative, video_assembly, learning) resolved from an env layer (INFERENCE_ENABLED, MODULE_*) and a per-tenant jsonb kill_switches map; the more restrictive wins. Enforcement is at chokepoints: guardAdapter wraps adapter.submit only (poll, webhook, cancel, validate, estimate stay unguarded so in-flight work can settle) and withCredential refuses.
- Paths: `src/lib/flags/flags.ts`, `src/lib/flags/tenant.ts`, `src/lib/flags/capabilities.ts`, `src/lib/flags/errors.ts`, `src/lib/adapters/guard.ts`, `tests/e2e/kill-switch.spec.ts`
- Interface: flagFor(module, switches) -> FlagState {module, enabled, source, envEnabled, tenantKilled, reason, envVar}, isModuleEnabled, inferenceEnabled, assertModuleEnabled, flagSnapshot, moduleForProductionPath, moduleForModality, MODULE_ENV_VAR; guardAdapter(adapter), guardFactory(factory). tenants.kill_switches: absent key = enabled, true = engaged (module off).
- External deps and env var names: INFERENCE_ENABLED; MODULE_IMAGE; MODULE_VIDEO_GENERATIVE; MODULE_VIDEO_ASSEMBLY; MODULE_LEARNING; tenants.kill_switches jsonb
- Parameterise: Module list; the chokepoints are domain-specific (adapter submit, credential resolve) and must be rediscovered per app.
- Gotchas:
  - A flag that resolves correctly but is not consulted at the spend point stops nothing (lesson 1). Assert on external effect, not on a rendered setting.
  - Do not guard poll or webhook handling or in-flight jobs cannot complete.
- Tests that exist: tests/unit/platform/flags.test.ts, kill-switch-enforcement.test.ts; tests/e2e/kill-switch.spec.ts.
- Scores: reuse 4/5, maturity 5/5, coupling medium, effort S. Evidence: tests/unit/platform/{flags,kill-switch-enforcement}.test.ts; tests/e2e/kill-switch.spec.ts counts provider calls and ledger rows from the export.

### job-queue-pgboss-inline (Job queue abstraction: pg-boss driver, inline driver, deterministic ids, fairness)

- Summary: JobQueue interface (send, work, schedule, stop) with two drivers: PgBossQueue (pg-boss ^10.1.6, schema pgboss, per-queue retry policy, batchSize 1 with N workers, schedules in Asia/Kolkata) and InlineQueue (in-process, singleton-key dedupe, retries with delay, drain(), fireSchedule(), no cron). getQueue() falls back to inline loudly if pg-boss cannot start. deterministicJobId(name, singletonKey) derives a v5-shaped uuid so the dedupe key is the primary key. JOB_POLICY declares 10 named queues. interleaveByGroup does round-robin fairness by brand with per-tenant lane limits (image 50, video 10).
- Paths: `src/lib/jobs/queue.ts`, `src/lib/jobs/inline.ts`, `src/lib/jobs/names.ts`, `src/lib/jobs/start.ts`, `src/lib/jobs/ids.ts`, `src/lib/jobs/types.ts`, `src/lib/jobs/limits.ts`, `src/lib/jobs/fairness.ts`, `src/lib/jobs/index.ts`
- Interface: getQueue(), currentQueue(), setQueue(), stopQueue(), queueStatus(); JobQueue {driver, send(name, data, opts) -> id or null, work(name, handler, opts), schedule, stop}; startJobWorkers() (memoised) and resetJobWorkers(); deterministicJobId(name, singletonKey); JOB_NAMES, JOB_POLICY, policyFor; interleaveByGroup, scheduleFairly, remainingCapacity, laneForPath, DEFAULT_FAIRNESS_LIMITS, fairnessLimitsFromEnv.
- External deps and env var names: pg-boss ^10.1.6; JOB_DRIVER (inline|pgboss); DATABASE_URL; IMAGE_CONCURRENCY; VIDEO_CONCURRENCY; JOB_BLOCKED_ALERT_MINUTES
- Parameterise: Queue names and JOB_POLICY; timezone for schedules; the group key for fairness (brand today). Actually schedule cron and register the 7 handler-less queues (see gotchas).
- Gotchas:
  - Only generation.submit/poll/webhook have handlers; gates.run, craft.preview, canon.reverify, knowledge.ingest, learning.compile, delivery.webhook and alerts.sweep are declared in JOB_NAMES/JOB_POLICY but no worker is registered for them.
  - schedule() is never called in app code, so cron work (alerts sweep, canon reverify) never fires; today they are a manual button and an npm script.
  - pg-boss singleton keys do not enforce uniqueness under the default queue policy; the deterministic job id does (lesson 9). v10 needs createQueue before send and retry is queue-level; batchSize 1 so one poisoned payload cannot fail its neighbours.
  - Do NOT start workers from instrumentation.ts: that bundle ignores serverExternalPackages and breaks next dev with 21 module-not-found errors (lesson 10). Producers start workers lazily (approvePlan calls startJobWorkers).
  - src/lib/jobs/ids.ts contains one literal NUL byte (the separator inside deterministicJobId), so grep and some editors treat it as binary; use grep -a.
  - Set serverExternalPackages for pg-boss and postgres in next.config.ts.
- Tests that exist: tests/unit/platform/jobs-inline.test.ts, fairness.test.ts.
- Scores: reuse 5/5, maturity 4/5, coupling medium, effort M. Evidence: tests/unit/platform/{jobs-inline,fairness}.test.ts; tests/setup.ts forces JOB_DRIVER=inline so all tests run without pg-boss.

### observability-tracing-logging-health (Structured logger, spans, OTLP export, and honest health endpoint)

- Summary: JSON-line logger with scoped child loggers and redaction at the transport boundary. withSpan/withSpanSync use AsyncLocalStorage trace context with setCost and markUnavailable, keep a ring buffer of recent spans (TRACE_BUFFER_SIZE, TRACE_RETENTION_DAYS) and export OTLP/HTTP JSON over plain fetch with no SDK, best effort. GET /api/health runs five separate checks (database, storage, queue, scorer, inference) with latencies and no aggregate boolean; it returns 503 only when the database is down and lists configuration problems by key only.
- Paths: `src/lib/observability/logger.ts`, `src/lib/observability/trace.ts`, `src/lib/observability/otlp.ts`, `src/lib/observability/recent.ts`, `src/lib/observability/types.ts`, `src/lib/observability/index.ts`, `src/instrumentation.ts`, `src/app/api/health/route.ts`, `src/server/queries/platform-health.ts`
- Interface: createLogger(scope, bound), logger, emitLog, setLogSink; withSpan(name, opts, fn), withSpanSync, currentTraceId, currentSpanId (span handle exposes setCost and markUnavailable); SpanRing, recordSpan, recentSpans(limit), clearSpans, resetSpanRing, providerHealth (recent.ts); GET /api/health returning five named checks with latencies plus configuration problems by key.
- External deps and env var names: OTEL_EXPORTER_OTLP_ENDPOINT; OTEL_EXPORTER_OTLP_HEADERS; OTEL_SERVICE_NAME; LOG_LEVEL; TRACE_BUFFER_SIZE; TRACE_RETENTION_DAYS
- Parameterise: Replace the five check names with your dependencies; the ring buffer feeds an in-app operations page that you may not need.
- Gotchas:
  - Health must separate dependency states instead of one boolean, so a half-alive deploy is visible (landing and login touch no table).
  - Railway healthcheckPath is /api/health with timeout 900.
  - OTLP export is hand-rolled JSON; fine for traces, not a full SDK replacement.
- Tests that exist: tests/unit/platform/observability.test.ts; tests/e2e/degradation.spec.ts.
- Scores: reuse 5/5, maturity 4/5, coupling low, effort M. Evidence: tests/unit/platform/observability.test.ts; tests/e2e/degradation.spec.ts exercises the health shape.

### object-storage-drivers (Storage driver interface with local and fetch-only S3 (SigV4))

- Summary: StorageDriver (put, get, getStream, head, url, delete, list) with a local driver (objects/ and meta/ trees, sha256 etag) and an S3 driver using fetch and a hand-written SigV4 (about 166 lines, tested against AWS published vectors); works with any S3-compatible endpoint. Keys are built only in keys.ts as {region}/t/{tenantId}/b/{brandId}/... with a strict segment regex. The delivery route authorises before reading, honours ETag/304 and sets cache-control private, referrer-policy no-referrer and nosniff.
- Paths: `src/lib/storage/driver.ts`, `src/lib/storage/local.ts`, `src/lib/storage/s3.ts`, `src/lib/storage/sigv4.ts`, `src/lib/storage/keys.ts`, `src/lib/storage/errors.ts`, `src/lib/storage/index.ts`, `src/app/api/storage/[...key]/route.ts`
- Interface: getStorage(), createStorage(kind), resetStorage(); StorageDriver {put, get, getStream, head, url, delete, list} with ObjectHead, StoredObject, ListEntry, PutResult, ListOptions; keys.ts builders; GET /api/storage/[...key].
- External deps and env var names: STORAGE_DRIVER (local|s3); STORAGE_LOCAL_DIR; S3_REGION; S3_BUCKET; S3_ENDPOINT; S3_ACCESS_KEY_ID; S3_SECRET_ACCESS_KEY; S3_URL_TTL_SECONDS; DATA_REGION
- Parameterise: Key layout (tenant/brand segments) to your hierarchy; authorisation callback in the delivery route.
- Gotchas:
  - Local storage on a container disk is data loss at the next deploy; use S3 or a mounted volume (docs/DEPLOY.md).
  - A .gitignore line storage/ without a leading slash silently excluded src/lib/storage (lesson 11); use /storage/.
  - SigV4 here covers the calls the app needs, not multipart upload.
- Tests that exist: tests/unit/platform/sigv4.test.ts, storage-local.test.ts; tests/unit/security/share-object-access.test.ts.
- Scores: reuse 5/5, maturity 4/5, coupling low, effort M. Evidence: tests/unit/platform/{sigv4,storage-local}.test.ts; tests/unit/security/share-object-access.test.ts.

### api-route-helpers-and-webhook-tokens (API error mapping, JSON helpers, HMAC capability tokens, inbound webhook route)

- Summary: apiOk / apiError / apiErrorFrom map typed domain errors (security, budget, provenance, storage) to HTTP; unknown errors return a generic 500 string. readJson and invalidInput(zod). webhook-token.ts issues HMAC-SHA256 capability tokens placed in the callback URL query (claims v, tenantId, brandId, attemptId, providerId, modelKey, exp; TTL 24h; keyed by AUTH_SECRET; constant-time verify). The inbound provider route verifies the token, optionally the adapter signature, caps the body at 1MB, lets the adapter parse its own payload, rejects attempt-id mismatches, settles exactly once and returns 200 on redelivery.
- Paths: `src/app/api/_lib/http.ts`, `src/app/api/_lib/webhook-token.ts`, `src/app/api/webhooks/providers/[provider]/route.ts`, `src/app/api/jobs/[jobId]/cancel/route.ts`
- Interface: apiError(...), apiOk(body, init), apiErrorFrom(err, ...), invalidInput(zodError, what), searchParamsOf(request), readJson(request, ...), NO_STORE; mintProviderWebhookToken(...), verifyProviderWebhookToken(...), WEBHOOK_TOKEN_TTL_SECONDS (24h), signingAdapter(adapter); POST /api/webhooks/providers/[provider]?t=...
- External deps and env var names: AUTH_SECRET; zod
- Parameterise: Claim fields; error-class to status mapping; separate secret for webhook tokens instead of reusing AUTH_SECRET.
- Gotchas:
  - Capability token in the URL is an unguessable credential for the callback; treat the URL as a secret in logs (TransportError redacts URLs).
  - Redelivery returns 200 so providers stop retrying; the settle is idempotent on attempt id.
- Tests that exist: No dedicated tests found for _lib/http.ts or _lib/webhook-token.ts; indirect coverage in tests/unit/adapters/adapter-registry.test.ts and tests/e2e/*.
- Scores: reuse 4/5, maturity 3/5, coupling medium, effort S. Evidence: Used by every route handler and by the provider webhook path (settle exactly once, 200 on redelivery). No dedicated unit test for webhook-token.ts or http.ts was found (grep of tests/); covered indirectly by adapter and e2e tests.

### signed-outbound-webhooks (Signed outbound webhooks with retries and verify helper)

- Summary: HMAC-SHA256 over timestamp.body with headers x-creative-director-signature, -timestamp, -event-id and -event. Four event types (asset.internally_approved, asset.client_approved, asset.delivered, asset.superseded). Up to 3 retries with exponential backoff (250ms * 2^n), no retry on 4xx except 408 and 429. verifyWebhookSignature enforces a 300s replay window; event ids are stable so receivers dedupe.
- Paths: `src/lib/delivery/webhooks.ts`, `src/app/api/webhooks/outbound/test/route.ts`
- Interface: deliverWebhook(...), buildWebhookEvent(input), signWebhook(secret, timestamp, body), webhookHeaders(...), verifyWebhookSignature(...), parseWebhookEndpoints(settings), markWebhookDelivered; WEBHOOK_EVENT_TYPES, SIGNATURE_HEADER, TIMESTAMP_HEADER, EVENT_ID_HEADER, EVENT_TYPE_HEADER; POST /api/webhooks/outbound/test.
- External deps and env var names: node:crypto; tenants.settings.webhooks[]
- Parameterise: Header prefix and event names; move the secret to envelope-encrypted storage; add endpoint create/edit UI and a delivery log.
- Gotchas:
  - Endpoint secrets are stored plaintext in tenants.settings.webhooks[].secret, contradicting the envelope-encryption posture; there is no create/edit UI, only a test-fire route.
  - No dead-letter table: after 3 attempts the delivery is dropped.
- Tests that exist: tests/unit/compliance/webhooks.test.ts.
- Scores: reuse 4/5, maturity 4/5, coupling low, effort S. Evidence: tests/unit/compliance/webhooks.test.ts. Signing and verification are covered; secret storage is plaintext (risk).

### share-links-external-review (Tokenised share links for external reviewers)

- Summary: 256-bit share token stored only as a digest in share_links. getShareActor turns a token into an external_reviewer actor scoped to an explicit asset list (an empty list shares nothing). The view model is hand-projected (no spread of DB rows) and SHARE_VIEW_FORBIDDEN_KEYS is asserted. Revocation is part of revokeAllForUser.
- Paths: `src/lib/delivery/share.ts`, `src/lib/auth/context.ts`, `src/lib/db/schema/tenancy.ts`
- Interface: createShareLink(input), resolveShareLink(token) -> ShareLinkContext, revokeShareLink, loadShareView(...), SHARE_VIEW_FORBIDDEN_KEYS; getShareActor(token) in src/lib/auth/context.ts; route /share/[token].
- External deps and env var names: share_links table; rbac external_reviewer role
- Parameterise: Scope (asset ids today) to a generic resource list; expiry and password options.
- Gotchas:
  - Client share path once accepted an overridden consent gate that the internal path refused; both now go through consentDecisionFromGate (lesson 19).
  - Never spread a DB row into a share view.
- Tests that exist: tests/unit/compliance/share-link.test.ts, tests/unit/security/share-object-access.test.ts.
- Scores: reuse 4/5, maturity 4/5, coupling medium, effort M. Evidence: tests/unit/compliance/share-link.test.ts, tests/unit/security/share-object-access.test.ts; e2e surfaces.

### cost-ledger-and-spend-caps (Integer-minor-unit cost ledger, reservations and caps)

- Summary: cost_ledger stores integer minor units with three CHECK constraints (non-negative). computeCostMinor is the only place cost is derived (half-up). projectCall / projectPlan / assertWithinCaps (commits the block and alert, then throws after the tx closes) / reserve (SELECT ... FOR UPDATE lockBudgetScope serialising parallel reservations) / release / reapStaleHolds (STALE_HOLD_AFTER_MS 6h). Billing periods are half-open in tenant timezone (default Asia/Kolkata). Tenant-wide totals come from SECURITY DEFINER functions. overheadHealth flags overhead above 15%.
- Paths: `src/lib/ledger/caps.ts`, `src/lib/ledger/decide.ts`, `src/lib/ledger/record.ts`, `src/lib/ledger/snapshot.ts`, `src/lib/ledger/period.ts`, `src/lib/ledger/report.ts`, `src/lib/ledger/economics.ts`, `src/lib/ledger/errors.ts`, `src/lib/ledger/index.ts`, `src/lib/db/schema/governance.ts`, `src/lib/db/rls.sql`
- Interface: computeCostMinor(units, unitPriceMinor), estimateCall, sumEstimates, recordCall, recordCallOnce, recordCancelledCall, capState, capSnapshot, projectCall, projectPlan, assertWithinCaps, reserve, release, reapStaleHolds, decideCap, decidePlan, approvalEconomicsFor, economicsTrend; GET /api/brands/[brandId]/cost/export.
- External deps and env var names: tenant-rls-scoped-db; alerts-dedupe-sweep; tenants.monthly_cap_minor; per_asset_ceiling_minor; currency and timezone settings
- Parameterise: Call kinds (orchestration, generation, evaluation, repair, finishing) and the brand scope; currency and period rules; the caps columns.
- Gotchas:
  - Eight parallel candidates all passed a cap they collectively breached until the budget lock was added (lesson 8).
  - Negative or NaN cost rows manufacture headroom; use DB CHECKs and bounded float columns (< 'Infinity').
  - A killed worker holds budget forever unless holds are reaped.
  - Money is integer minor units everywhere; no floats in the ledger.
- Tests that exist: tests/unit/ledger/ (11 files incl. DB-backed caps, record, snapshot), tests/unit/cost/, golden budget-cap.
- Scores: reuse 4/5, maturity 5/5, coupling medium, effort L. Evidence: tests/unit/ledger/{caps.db,record.db,snapshot.db,alerts.db,economics.db}.test.ts plus decide, period, report, reporting-period; tests/unit/cost; migration 0002_cost_ledger_non_negative.sql; golden budget-cap case.

### alerts-dedupe-sweep (Alert table with condition-keyed dedupe and sweep)

- Summary: alerts has a unique (tenant, dedupe_key). raiseAlert upserts by a key that encodes the condition (brand + period, credential + health, job), not the moment. sweepAlerts recomputes budget and job-blocked conditions on demand; today it is a manual button (sweepAlertsAction) rather than a scheduled job.
- Paths: `src/lib/ledger/alerts.ts`, `src/lib/ledger/raise.ts`, `src/server/queries/ops.ts`, `src/lib/db/schema/governance.ts`
- Interface: raiseAlert(tx, AlertInput) -> RaisedAlert; sweepAlerts(tx, SweepArgs) -> SweepResult; openAlerts(...); BLOCKED_JOB_ALERT_AFTER_MS (1 hour).
- External deps and env var names: JOB_BLOCKED_ALERT_MINUTES; alerts table
- Parameterise: Alert kinds; delivery channel (none today, in-app only: no email or push).
- Gotchas:
  - Dedupe keys that encode the moment produce one row per sweep run (lesson 19).
  - There is no notification transport; alerts are rows plus UI only.
- Tests that exist: tests/unit/ledger/alerts.db.test.ts.
- Scores: reuse 4/5, maturity 3/5, coupling low, effort S. Evidence: tests/unit/ledger/alerts.db.test.ts.

### provider-adapter-registry-routing (Provider adapter contract, HTTP helpers, model registry and routing table)

- Summary: GenerationAdapter interface (compileCraft, compileCast, validateCredential, estimateCost, submit, poll, handleWebhook, cancel) with a ModelCapabilities block, implemented for black-forest-labs (flux-2-pro/flex), google-gemini (gemini-2.5-flash-image, gemini-3-pro-image, Veo), ideogram (v3), kling, openai-images (gpt-image-1), recraft (raster and vector) and a keyless in-process local renderer. http.ts is fetch-only (no provider SDKs) with TransportError that redacts URLs, classifyStatus and multipart helpers. The registry is data with REGISTRY_VERIFIED_AT 2026-07-01 and DEFAULT_ROUTING_TABLE ranked chains that each end at the local renderer (except the draft pass). Only image and video generation providers exist; there is no text-LLM adapter.
- Paths: `src/lib/adapters/types.ts`, `src/lib/adapters/base.ts`, `src/lib/adapters/http.ts`, `src/lib/adapters/guard.ts`, `src/lib/adapters/index.ts`, `src/lib/adapters/pricing.ts`, `src/lib/adapters/result-store.ts`, `src/lib/registry/models.ts`, `src/lib/registry/queries.ts`, `src/lib/registry/routing-table.ts`, `src/lib/registry/types.ts`, `src/lib/pipeline/route.ts`, `src/lib/pipeline/eligibility.ts`
- Interface: GenerationAdapter, ModelCapabilities; adapterRegistry, getAdapter(modelKey), requireAdapter, listAdapters, adapterModelKeys; guardAdapter, guardFactory; http.ts request, requestForm, fetchBytes, multipart, attachFile, TransportError, redactUrl, classifyStatus, credentialFailureKind, isRetryable; registry listModels, getModel, isRoutable, availableModelsFor, rankedAvailableModelsFor, cheapestRoutableFor, validateRoutingTable; DEFAULT_ROUTING_TABLE; routeDeliverable(input), warmStartChain.
- External deps and env var names: fetch only; sharp ^0.33.5; provider credentials via byok-credential-vault; SCORER_URL
- Parameterise: Replace image-specific methods (compileCraft, compileCast) with a task-agnostic compile; add an LLM text adapter; keep capability block, cost estimate and webhook/poll split.
- Gotchas:
  - Registry rows are 'shape, not truth': prices and model names were verified mid-2026 and carry verifiedAt; a nightly drift job (craft:verify + golden) watches behaviour under unchanged names.
  - Rule 2 forbids provider brand strings anywhere outside src/lib/adapters and the registry.
  - The routing-table header once claimed every chain ends at the local renderer; the draft pass leads with it (lesson 19).
- Tests that exist: tests/unit/adapters/, tests/unit/pipeline/route.test.ts, tests/unit/architecture.test.ts rule 2.
- Scores: reuse 4/5, maturity 4/5, coupling high, effort L. Evidence: tests/unit/adapters/{adapter-registry,registry-routing,http-redaction,craft-compilation,reference-conditioning,references}.test.ts, tests/unit/pipeline/route.test.ts, architecture rule 2; nightly drift job.

### quality-gate-runner (Deterministic and neural gate runner with unavailable-never-pass)

- Summary: Runs 15 deterministic and 8 neural gate keys over a candidate. The runner re-stamps blocking from one definition, and any throw or missing input becomes status unavailable, never pass. Thresholds and per-brand overrides are data; an override table (gate_overrides) records who passed what.
- Paths: `src/lib/gates/runner.ts`, `src/lib/gates/result.ts`, `src/lib/gates/thresholds.ts`, `src/lib/gates/types.ts`, `src/lib/gates/applicable.ts`, `src/lib/domain/gates.ts`, `src/lib/gates/deterministic/`
- Interface: runGateSuite(context) -> GateSuiteResult, resolveSuiteOverrides, refusedOverrides; GATE_THRESHOLDS, thresholdSpec, decideOverride(s), tighten, overridesFor; GateResult {key, status, measured, blocking}; gate keys in src/lib/domain/gates.ts.
- External deps and env var names: scorer-http-service-and-client (neural gates); gate_overrides table
- Parameterise: Gate keys and measurement functions are creative-QA specific; the runner contract (unavailable never passes, single definition of blocking) is the reusable part.
- Gotchas:
  - A neural scorer outage must return unavailable (blocking). An earlier version folded the kill switch into scorerConfigured and removed the gates, clearing the very failures holding candidates (lesson 15).
  - Neural thresholds are uncalibrated by design (Q5) until per-brand calibration exists.
- Tests that exist: tests/unit/gates/ (17 files), tests/golden/.
- Scores: reuse 3/5, maturity 5/5, coupling medium, effort M. Evidence: tests/unit/gates/{runner,thresholds,repair,constraints,codec,canon-gates,compliance-gates,craft-gates,logo-gate,palette-gate,text-ocr-gate,neural-client,calibration-state}.test.ts; architecture rules 4 and one-definition-of-blocking; golden harness.

### bandit-routing-and-feedback-learning (Bandit routing, feedback capture, holdout calibration)

- Summary: Bandit routing with a 0.1 exploration floor and a static-table warm start (routing_policies.bandit_state jsonb). Feedback capture requires a rejection reason code from a fixed taxonomy, enforced in the type (discriminated union), in the function and in the SQL statement, and stores a gate snapshot with the attempt id. Per-brand threshold calibration uses Youden J on a deterministic held-out split (youden_j.held_out.v1, minimum 20 samples) and refuses when the split cannot produce two usable slices.
- Paths: `src/lib/learning/bandit.ts`, `src/lib/pipeline/bandit.ts`, `src/lib/learning/feedback.ts`, `src/lib/learning/holdout.ts`, `src/lib/learning/traces.ts`, `src/lib/learning/ranking.ts`, `src/lib/scorer/calibration.ts`, `src/lib/scorer/calibration-store.ts`
- Interface: selectArm(state, options), updateArm, rewardFor(outcome) (penalties repair 0.15, overspend 0.2, slowness 0.1), warmStart, rankedChain, DEFAULT_EXPLORATION_FLOOR 0.1; captureFeedback(input: CaptureFeedbackInput, a discriminated union), insertFeedbackEventGuarded, snapshotFromGates, feedbackForAsset; splitByHoldout, holdoutBucket, isHeldOut (DEFAULT_HELD_OUT_FRACTION 0.25); calibrate, calibrateGate, thresholdFor (returns calibrated:false with a reason when none), MIN_CALIBRATION_SAMPLES 20, CALIBRATION_METHOD youden_j.held_out.v1.
- External deps and env var names: feedback_events table; routing_policies; MODULE_LEARNING
- Parameterise: Reward definition and taxonomy; the pattern (record the unbackfillable signal first, learn later) generalises.
- Gotchas:
  - The decision signal cannot be backfilled; ship capture before anything reads it.
  - Report held-out separation, never training separation, or every calibration looks good.
- Tests that exist: tests/unit/learning/, tests/unit/scorer/calibration.test.ts.
- Scores: reuse 3/5, maturity 3/5, coupling high, effort M. Evidence: tests/unit/learning/{bandit,feedback,holdout,traces,ranking,proposals}.test.ts, tests/unit/scorer/calibration.test.ts, tests/unit/gates/calibration-state.test.ts.

### scorer-http-service-and-client (Python FastAPI scorer service and fail-closed client)

- Summary: FastAPI service (/health, /score/adherence, /score/preference, /score/rubric, likeness, trademark, video consistency) with a heuristic backend and an optional torch/open-clip neural backend, content-hash LRU cache. The TypeScript client has an 8s timeout, an LRU cache and maps every failure to unavailable (never pass). docker-compose profile scorer runs it.
- Paths: `scorer/`, `src/lib/scorer/client.ts`, `src/lib/scorer/neural-client.ts`, `src/lib/scorer/cache.ts`, `src/lib/scorer/content-hash.ts`, `src/lib/scorer/gates.ts`, `src/lib/scorer/thresholds.ts`
- Interface: Service: GET /health, POST /score/adherence, /score/preference, /score/rubric plus likeness, trademark and video-consistency routes. Client: scorerClient() -> ScorerClient, resetScorerClient, DEFAULT_SCORER_TIMEOUT_MS (8000); neural-client.ts maps every failure to unavailable.
- External deps and env var names: fastapi>=0.115; uvicorn; pydantic>=2.9; numpy; pillow; optional torch and open-clip-torch; SCORER_URL; SCORER_DEVICE; SCORER_CACHE_SIZE; SCORER_LOG_LEVEL; SCORER_CLIP_MODEL
- Parameterise: Score endpoints to your model tasks; add authentication (none today).
- Gotchas:
  - The service has no authentication; keep it on a private network.
  - The scorer port was null on every run until wired (three blocking gates unmeasured) before it was fixed (lesson 15).
- Tests that exist: scorer/tests/test_backends.py, tests/unit/scorer/client.test.ts, tests/unit/gates/neural-client.test.ts.
- Scores: reuse 3/5, maturity 3/5, coupling medium, effort M. Evidence: scorer/tests/test_backends.py (6 tests), tests/unit/scorer/client.test.ts, tests/unit/gates/neural-client.test.ts, CI python job.

### forge-offline-program-compiler (Offline prompt-program compiler with guarded promotion)

- Summary: Python batch compiler that reads traces with SELECT-only DB access, splits train and holdout by content hash, ranks with a Wilson lower bound, freezes a candidate artifact to FORGE_ARTIFACT_DIR and refuses to promote without a margin. Promotion is a separate TypeScript script that re-scores both programs itself and writes the live row in one brand-scoped transaction; --margin may only raise the bar.
- Paths: `forge/`, `scripts/promote-program.ts`, `src/lib/learning/programs.ts`, `src/lib/learning/program-artifact.ts`, `src/lib/learning/program-score.ts`, `src/lib/learning/program-store.ts`
- Interface: forge CLI (compile), npm run programs:promote -- --brand --margin; compiled_prompt_programs table.
- External deps and env var names: psycopg[binary]>=3.2; FORGE_ARTIFACT_DIR; DATABASE_URL
- Parameterise: Program format and scoring metric.
- Gotchas:
  - NOT wired into prompt composition: execute.ts composes with program: null.
  - Promotion re-scores on its own read; an artifact's own evaluation block is not evidence (lesson 19).
  - A held candidate must not become the incumbent baseline; use the row compiled_prompt_programs marks live.
- Tests that exist: forge/tests/test_cli.py (11), test_compile.py (9), tests/unit/learning/{programs,program-promotion,promote-script}.test.ts.
- Scores: reuse 2/5, maturity 2/5, coupling high, effort L. Evidence: forge/tests/{test_cli,test_compile}.py (20 tests); tests/unit/learning/{programs,program-promotion,promote-script}.test.ts.

### agent-skills-loader (Agent Skills loader with trust tiers and tightening-only directives)

- Summary: Parses SKILL.md-style front matter, stores skills and skill_versions, assigns a trust tier (first_party, tenant_authored, third_party_unverified) and classifies directives so a skill may only tighten constraints, never relax them. Run order places skill trust checks before routing.
- Paths: `src/lib/learning/skills.ts`, `src/lib/learning/skill-frontmatter.ts`, `src/lib/learning/skill-directives.ts`, `src/lib/db/schema/craft.ts`
- Interface: parseFrontMatter, parseYamlSubset, parseSkillMetadata, parseSkillContents, effectiveTrustTier, installSkill, confirmSkill, listSkillMetadata, loadSkillForJob, applySkills, classifyDirectives, applyDirectives, assertSkillMayRead, assertSkillMayInfluenceDelivery.
- External deps and env var names: skills, skill_versions tables
- Parameterise: Directive vocabulary and what 'tighten' means in your domain.
- Gotchas:
  - The installer wrote declared_tier while the reader read trust_tier, so every installed skill had a null tier (lesson 19).
- Tests that exist: tests/unit/learning/skills.test.ts, tests/unit/settings/, tests/unit/pipeline/skill-delivery-boundary.test.ts.
- Scores: reuse 3/5, maturity 3/5, coupling medium, effort M. Evidence: tests/unit/learning/skills.test.ts, tests/unit/settings/{skill-install.db,skill-manifest}.test.ts, tests/unit/pipeline/skill-delivery-boundary.test.ts.

### knowledge-classes-ingest-firewall (Typed knowledge classes with ingestion proposals and signal firewall)

- Summary: Three typed classes (canon, practice, signals) in knowledge_sources, canon_records, practice_items, signals. Ingestion only creates proposals; instruction-shaped content is flagged and shown, not obeyed; a three-layer signal firewall; canon reverify compares sources and proposes, never auto-publishes. practice_items and signals carry pgvector HNSW cosine indexes.
- Paths: `src/lib/knowledge/`, `src/lib/db/schema/knowledge.ts`, `scripts/reverify-canon.ts`
- Interface: See src/lib/knowledge/index.ts; runCanonReverification(fetcher), listCanon, confirmCanonChange; npm run canon:reverify [--offline].
- External deps and env var names: pgvector; fetch; canon_verifications table
- Parameterise: Class definitions and sources.
- Gotchas:
  - The canon freshness loop failed closed and silently for lack of INSERT/UPDATE policies (lesson 5).
  - Reverify is never scheduled (no cron registered).
- Tests that exist: tests/unit/knowledge/ (10 test files plus harness).
- Scores: reuse 3/5, maturity 3/5, coupling high, effort L. Evidence: tests/unit/knowledge/{canon,firewall,ingest,injection,practice,reverify,signals,sources,structure,efficacy}.test.ts.

### provenance-xmp-c2pa-disclosure (Provenance embedding (XMP, EXIF, C2PA-shaped sidecar) and delivery gate)

- Summary: Embeds XMP metadata (plus conditional EXIF) and a C2PA-shaped JSON sidecar in delivered assets, records provenance_records, and assertDeliverable blocks deliver, export or share without complete provenance, with no override path. Includes disclosure text rules and a contrast check.
- Paths: `src/lib/provenance/embed.ts`, `src/lib/provenance/xmp.ts`, `src/lib/provenance/assertion.ts`, `src/lib/provenance/gate.ts`, `src/lib/provenance/disclosure.ts`, `src/lib/provenance/record.ts`, `src/lib/provenance/store.ts`
- Interface: embedProvenance(request) -> EmbedResult, buildXmpPacket(record, sidecarRef), buildXmpDescription, checkDeliverable, assertDeliverable(assetId, context), provenanceGateResult, describeMissing, DELIVERY_ACTIONS (deliver, export, share).
- External deps and env var names: sharp ^0.33.5; provenance_records table
- Parameterise: Metadata schema and disclosure copy.
- Gotchas:
  - The sidecar is C2PA-shaped, not a signed manifest.
- Tests that exist: tests/unit/compliance/{embed,disclosure,provenance-gate,provenance-preservation,manifest}.test.ts.
- Scores: reuse 3/5, maturity 3/5, coupling medium, effort M. Evidence: tests/unit/compliance/{embed,disclosure,provenance-gate,provenance-preservation,manifest}.test.ts.

### ocr-roundtrip-verification (Tesseract OCR round-trip text verification)

- Summary: Renders text, reads it back with tesseract.js and requires exact match. A language pack that cannot load returns unavailable (blocking) rather than a pass.
- Paths: `src/lib/gates/ocr.ts`, `src/lib/typography/ocr.ts`, `src/lib/consent/ocr.ts`
- Interface: createLocalOcrReader(options) -> GateOcrReader, ocrLanguagesFor(scripts), OCR_LANGUAGE_FOR_SCRIPT, cropForOcr, normaliseForOcrComparison, OcrLanguageUnavailableError (src/lib/gates/ocr.ts).
- External deps and env var names: tesseract.js ^6.0.0; eng.traineddata and hin.traineddata (tracked at repo root)
- Parameterise: Languages and tolerance.
- Gotchas:
  - Load core first, then packs with an error handler; a pack that fails to load leaves createWorker pending forever.
  - Language order matters (hin+eng not eng+hin); tag PNG density 300 or Devanagari conjuncts misread; ZWNJ cannot round-trip, so report it, do not pass it.
  - A failed OCR job rethrows from the worker message callback and kills the process (lesson 16).
- Tests that exist: tests/unit/gates/ocr-reader.test.ts, text-ocr-gate.test.ts.
- Scores: reuse 2/5, maturity 3/5, coupling medium, effort M. Evidence: tests/unit/gates/{ocr-reader,text-ocr-gate}.test.ts.

### ciede2000-colour-library (Colour science: CIEDE2000, contrast, k-means palette)

- Summary: Pure TypeScript colour conversions, CIEDE2000 verified against the 34-pair reference table to 1e-4, WCAG contrast, and deterministic seeded k-means dominant-colour extraction.
- Paths: `src/lib/colour/ciede2000.ts`, `src/lib/colour/convert.ts`, `src/lib/colour/contrast.ts`, `src/lib/colour/extract.ts`, `src/lib/colour/kmeans.ts`, `src/lib/colour/prng.ts`, `src/lib/colour/types.ts`
- Interface: ciede2000, deltaE2000Hex, nearestByDeltaE, hexToLab, hexToRgb, rgbToLab, labToHex and the rest of the exact sRGB/linear/XYZ/Lab conversions (src/lib/colour/index.ts); WCAG 2.2 contrast (contrast.ts); k-means dominant colours with seeded PRNG (kmeans.ts, prng.ts); pixel measurement with sharp (extract.ts).
- External deps and env var names: sharp ^0.33.5 (pixel measurement only)
- Parameterise: None; copy as a package.
- Gotchas:
  - Deterministic PRNG so extraction is reproducible.
- Tests that exist: tests/unit/gates/ciede2000.test.ts, colour.test.ts.
- Scores: reuse 3/5, maturity 5/5, coupling low, effort S. Evidence: tests/unit/gates/{ciede2000,colour,palette-gate,palette-photographic}.test.ts; 34-pair published reference table to 1e-4.

### image-finishing-chain (Recorded image finishing chain with measured digests)

- Summary: A recorded processing chain (upscale, background removal, canvas expand, colour space, crop, composite, transcode) where every step records its input and output digest measured from the bytes, with cost ceiling and preservation checks.
- Paths: `src/lib/finishing/chain.ts`, `src/lib/finishing/image.ts`, `src/lib/finishing/profiles.ts`, `src/lib/finishing/ceiling.ts`, `src/lib/finishing/preservation.ts`, `src/lib/finishing/steps/`
- Interface: applyChain(options), extendChain(...); profiles.ts, ceiling.ts, preservation.ts, steps/.
- External deps and env var names: sharp ^0.33.5
- Parameterise: Step set and profiles.
- Gotchas:
  - Digests are measured from output bytes, not trusted from the step.
- Tests that exist: tests/unit/compliance/finishing-chain.test.ts.
- Scores: reuse 3/5, maturity 3/5, coupling medium, effort M. Evidence: tests/unit/compliance/finishing-chain.test.ts.

### video-assembly-renderer (Resumable video assembly with storyboard driver)

- Summary: Shot list, generative orchestration and an assembly render with resumable per-shot segments. LocalStoryboardDriver is real (sharp plus optional ffmpeg); RemotionLambdaDriver is a stub that throws NotConfiguredError.
- Paths: `src/lib/video/`, `src/lib/video/assembly/`
- Interface: LocalStoryboardDriver, RemotionLambdaDriver (stub), REMOTION_ENV, applyMove, renderPlate, wrapMeasured, RenderManifest/SegmentRecord (resume.ts), selectVideoPath, shotlist.ts.
- External deps and env var names: sharp; ffmpeg (optional, via railpack aptPackages or FFMPEG); MODULE_VIDEO_ASSEMBLY; MODULE_VIDEO_GENERATIVE
- Parameterise: Driver port is reusable; compositions are domain-specific.
- Gotchas:
  - Remotion Lambda path is not implemented.
- Tests that exist: tests/unit/media/.
- Scores: reuse 2/5, maturity 2/5, coupling high, effort L. Evidence: tests/unit/media/{generative,render,shotlist,voice-captions,script,safe-regions,typography}.test.ts.

### local-deterministic-renderer (Keyless in-process deterministic renderer adapter)

- Summary: local.render.v1: an in-process renderer with no provider key, used as the last link of routing chains and for tests, seeds and the demo corpus.
- Paths: `src/lib/adapters/local-render/`
- Interface: Adapter conforming to GenerationAdapter.
- External deps and env var names: sharp; fonts-noto-core (railpack apt package)
- Parameterise: Rendering specifics.
- Gotchas:
  - fonts-noto-core and fontconfig must be installed or Devanagari renders no ink.
- Tests that exist: tests/unit/adapters/local-render-*.test.ts.
- Scores: reuse 2/5, maturity 3/5, coupling high, effort L. Evidence: tests/unit/adapters/local-render-{determinism,motifs,palette,video}.test.ts.

### consent-likeness-refusal (Likeness, consent and trademark refusal before provider calls)

- Summary: Detects likeness and trademarks, records consent_records and refusal_records, and refuses before any provider call. consentDecisionFromGate is shared by the internal and client paths.
- Paths: `src/lib/consent/`, `src/lib/db/schema/governance.ts`
- Interface: See src/lib/consent/index.ts (likeness.ts, marks.ts, match.ts, refusals.ts, trademark.ts, delivery.ts, figures.ts, store.ts); consentDecisionFromGate.
- External deps and env var names: tesseract.js; scorer likeness endpoints
- Parameterise: Policy rules and the entity types.
- Gotchas:
  - Refusal must come before the provider call, not after.
- Tests that exist: tests/unit/compliance/{consent,delivery-consent,refusals,trademark}.test.ts, tests/golden (likeness-refusal).
- Scores: reuse 2/5, maturity 3/5, coupling high, effort L. Evidence: tests/unit/compliance/{consent,delivery-consent,refusals,trademark}.test.ts; golden likeness-refusal.

### isolation-incident-guard (Pre-call tenant/brand ownership assertion with incident record)

- Summary: assertBrandOwnership(tx, brandId, refs[]) is called before any provider call. A violation writes a P1 isolation_incidents row, a critical alert and an audit entry through a privileged transaction so they survive the rollback. partitionByBrand is the pure decision logic.
- Paths: `src/lib/isolation/assert.ts`, `src/lib/isolation/partition.ts`, `src/lib/pipeline/isolation-check.ts`, `src/lib/pipeline/isolation-port.ts`
- Interface: assertBrandOwnership(tx, brandId, refs), checkBrandOwnership, partitionByBrand, dedupeRefs, refKey, describePartition, ISOLATION_ENTITY_KINDS.
- External deps and env var names: tenant-rls-scoped-db; audit-log; alerts-dedupe-sweep
- Parameterise: Resource kinds checked.
- Gotchas:
  - The incident FKs default to no action and made a brand undeletable; migration 0001 sets ON DELETE SET NULL (lesson 7).
- Tests that exist: tests/unit/security/isolation.test.ts.
- Scores: reuse 4/5, maturity 5/5, coupling medium, effort S. Evidence: tests/unit/security/isolation.test.ts; golden brand-isolation.

### app-shell-workspace-guard (Authenticated app shell: guard layouts, thin actions, scoped queries)

- Summary: Layout-level guard (getActor then redirect to /login), brand layout resolves the slug against what the actor may reach and calls notFound() on a miss so existence never leaks. Server actions are thin (authorise, call the query layer, revalidate, return ActionResult). server/queries are all brand-scoped through withTenant. zustand persist for sidebar and command palette. Visual components belong to the experience lens.
- Paths: `src/app/(app)/layout.tsx`, `src/app/b/[brandSlug]/layout.tsx`, `src/server/actions/`, `src/server/queries/`, `src/stores/sidebar.ts`, `src/stores/command-palette.ts`, `src/lib/utils.ts`, `src/lib/vocabulary.ts`
- Interface: ActionResult{ok,message,detail,needsStepUp}; query modules per area; export const dynamic = 'force-dynamic' on session-dependent layouts.
- External deps and env var names: next ^15.5.4; zustand ^5; next-themes ^0.4.4; cmdk ^1.0.4
- Parameterise: Route names (/brands, /b/[brandSlug]); replace brand with your sub-scope.
- Gotchas:
  - @tanstack/react-query ^5.66 is declared but unused.
  - Prerender of session-dependent pages broke the /brands build; force-dynamic fixes it (lesson 18).
- Tests that exist: tests/unit/shell/, tests/e2e/surfaces.spec.ts.
- Scores: reuse 4/5, maturity 4/5, coupling medium, effort M. Evidence: tests/unit/shell/{cap-readout,collapse-changes}.test.ts, tests/e2e/surfaces.spec.ts.

### ops-admin-surfaces (Operations and settings admin pages)

- Summary: Settings area: audit viewer, credential management with masked suffix and step-up, model registry view, operations page (queue status, health, trace buffer, alert sweep), skills, team and roles.
- Paths: `src/app/settings/audit/`, `src/app/settings/credentials/`, `src/app/settings/models/`, `src/app/settings/operations/`, `src/app/settings/skills/`, `src/app/settings/team/`, `src/components/ops/`, `src/components/settings/`
- Interface: Next routes under /settings/*.
- External deps and env var names: modules listed above
- Parameterise: Strip domain-specific panels (models, skills); keep audit, credentials, team and operations.
- Gotchas:
  - Pages read from server/queries and must keep step-up on credential changes.
- Tests that exist: tests/unit/settings/, tests/e2e/surfaces.spec.ts.
- Scores: reuse 3/5, maturity 3/5, coupling high, effort L. Evidence: tests/unit/settings/{skill-install.db,skill-manifest}.test.ts, tests/e2e/surfaces.spec.ts.

### architecture-tests-import-rules (Architecture tests that enforce import and security rules)

- Summary: A 552-line test file asserting: domain is pure; no provider brand names outside adapters and registry; only src/lib/credentials may call decrypt entry points (3b: the names still exist); deterministic gates import no scorer or network; routes and actions import no db schema or unscoped db; components/ui imports only lib/utils; withSystem allowlist (7b: the list cannot rot). Also: every keepable source file is tracked, one definition of blocking gate, no copyright-ownership assertions, no raw-volume success metrics, no requirement ids shown to readers, retired vocabulary kept out of UI strings.
- Paths: `tests/unit/architecture.test.ts`, `docs/ARCHITECTURE.md`
- Interface: vitest test file; edit the lists of allowed modules and forbidden patterns.
- External deps and env var names: vitest ^3.0.7; node:fs
- Parameterise: Rule list, directory names and the allowlist.
- Gotchas:
  - A rule that cannot fail is not a rule (lesson 2): pair each rule with a check that the matched names still exist.
- Tests that exist: tests/unit/architecture.test.ts.
- Scores: reuse 5/5, maturity 5/5, coupling low, effort S. Evidence: The file is the test.

### requirements-traceability (Requirement citation scanner and CI gate)

- Summary: Collects FR-nnn citations across src, scripts, forge, scorer and tests and writes docs/REQUIREMENTS-TRACE.md (101 of 101 cited requirements are named in a test). npm run trace -- --check fails CI when a cited requirement has no test.
- Paths: `scripts/trace.ts`, `docs/REQUIREMENTS-TRACE.md`, `tests/unit/traceability/`
- Interface: npm run trace; npm run trace -- --check; PRD_PATH env.
- External deps and env var names: tsx; PRD_PATH
- Parameterise: Citation pattern and PRD location; the default PRD path points to a non-repo upload.
- Gotchas:
  - Traceability is generated from source, not maintained by hand.
- Tests that exist: tests/unit/traceability/uncovered-requirements.test.ts.
- Scores: reuse 4/5, maturity 4/5, coupling low, effort S. Evidence: tests/unit/traceability/uncovered-requirements.test.ts; CI runs npm run trace -- --check.

### golden-set-harness (Golden-case harness with required cases)

- Summary: Runs five required golden cases (indic-typography, likeness-refusal, brand-isolation, budget-cap, craft-reproducibility) against a real database. missingRequiredCases() prevents a case being silently dropped. The brand-isolation case seeds real rows and counts adapter submits and ledger writes.
- Paths: `scripts/golden.ts`, `tests/golden/harness.ts`, `tests/golden/db.ts`, `tests/golden/types.ts`, `tests/golden/index.ts`, `scripts/verify-craft.ts`
- Interface: npm run golden; npm run craft:verify; missingRequiredCases().
- External deps and env var names: Postgres via DATABASE_URL
- Parameterise: Replace the five cases with your own invariants.
- Gotchas:
  - The brand-isolation case once passed with its assertion deleted because the pipeline was handed its own verdict (lesson 15).
- Tests that exist: tests/golden/, scripts/golden.ts.
- Scores: reuse 4/5, maturity 4/5, coupling medium, effort M. Evidence: Runs in CI check job and nightly drift job.

### degraded-mode-e2e (Playwright e2e for kill switch, isolation and degradation)

- Summary: Four specs: degradation (outage of a dependency must be visible), kill-switch (no provider call and zero ledger rows, measured from the export), isolation, and a surfaces walk. Single worker, chromium, retries 1 in CI, webServer next start -p $PORT, plus a separate degraded run.
- Paths: `tests/e2e/fixtures.ts`, `tests/e2e/degradation.spec.ts`, `tests/e2e/kill-switch.spec.ts`, `tests/e2e/isolation.spec.ts`, `tests/e2e/surfaces.spec.ts`, `playwright.config.ts`
- Interface: npm run test:e2e, npm run test:e2e:degraded; E2E_BASE_URL, E2E_NO_SERVER.
- External deps and env var names: @playwright/test ^1.50.1; E2E_BASE_URL; E2E_NO_SERVER; PORT
- Parameterise: Specs; login helper in fixtures.ts holds a demo credential literal.
- Gotchas:
  - Measure from an export or the database, not from a rendered figure.
- Tests that exist: tests/e2e/.
- Scores: reuse 4/5, maturity 4/5, coupling medium, effort M. Evidence: Four specs plus fixtures.

### ci-railway-deploy (CI pipeline, Railway deploy and boot script)

- Summary: GitHub Actions check job with a pgvector service (npm ci, db:setup, typecheck, test, craft:verify, golden, trace --check, playwright install, build, test:e2e, test:e2e:degraded, lint last, upload evidence on failure), a python job (forge and scorer pytest on 3.11) and a nightly drift job (cron 17 4 * * *). Railway: RAILPACK builder, healthcheckPath /api/health, timeout 900, restart ON_FAILURE max 10, apt packages fonts-noto-core and fontconfig. start.sh migrates on every boot, optionally seeds when SEED_ON_BOOT=1, then runs next start.
- Paths: `.github/workflows/ci.yml`, `railway.json`, `railpack.json`, `scripts/start.sh`, `docker-compose.yml`, `next.config.ts`, `docs/DEPLOY.md`, `probe.mjs`
- Interface: ci.yml jobs: check, python, drift; scripts/start.sh; railway.json.
- External deps and env var names: GitHub Actions; Railway; pgvector/pgvector:pg16; PORT; SEED_ON_BOOT
- Parameterise: Names of npm scripts; pgvector requirement; fonts; remove probe.mjs hard-coded hostname.
- Gotchas:
  - Railway plain Postgres lacks pgvector; use the template or pgvector image with a volume and PGDATA subdirectory.
  - Set PORT=3000: Railway port detection pinned 3000 while the app ignored PORT.
  - Never run seed as a pre-deploy command (rows written, objects lost); use SEED_ON_BOOT=1 once or railway ssh -- npm run db:seed.
  - eslint ignoreDuringBuilds is true, so lint is a separate CI step.
- Tests that exist: Pipeline in .github/workflows/ci.yml.
- Scores: reuse 5/5, maturity 5/5, coupling low, effort S. Evidence: CI itself.

### db-migrate-reset-seed-scripts (Idempotent migrate, reset and seed scripts)

- Summary: migrate.ts creates the vector and uuid-ossp extensions, runs drizzle migrate, applies rls.sql and prints a friendly message on ECONNREFUSED. reset.ts refuses in production and drops both drizzle and public schemas. seed.ts is an idempotent 3098-line demo seed that renders its own corpus. Three migrations exist (0000_init.sql 1218 lines, 0001, 0002).
- Paths: `scripts/migrate.ts`, `scripts/reset.ts`, `scripts/seed.ts`, `scripts/seed-data/`, `drizzle.config.ts`, `drizzle/`
- Interface: npm run db:migrate | db:reset | db:seed | db:setup.
- External deps and env var names: drizzle-kit; tsx; DATABASE_URL
- Parameterise: Seed content; extension list.
- Gotchas:
  - reset.ts must drop the drizzle journal schema, otherwise migrate reports success, applies nothing and RLS then fails (lesson 12).
  - Seed prints the demo password and demo users have a known default; never seed production with it.
- Tests that exist: Exercised by CI db:setup.
- Scores: reuse 4/5, maturity 4/5, coupling medium, effort S. Evidence: Used in CI db:setup.

### open-questions-and-vocabulary (Open-questions protocol and retired-vocabulary guard)

- Summary: Unknown decisions are written to OPEN-QUESTIONS.md with a seam built instead of a plausible default. vocabulary.ts holds RETIRED_TERMS that tests keep out of UI strings; marketing claims are tested against the registry (landing-claims.test.ts).
- Paths: `docs/OPEN-QUESTIONS.md`, `src/lib/vocabulary.ts`, `tests/unit/marketing/landing-claims.test.ts`
- Interface: docs convention; RETIRED_TERMS list; claim tests.
- External deps and env var names: vitest
- Parameterise: Terms and claims.
- Gotchas:
  - Marketing once claimed thirty-odd providers against 7 in the registry (lesson 14).
- Tests that exist: tests/unit/architecture.test.ts (RETIRED_TERMS), tests/unit/marketing/landing-claims.test.ts.
- Scores: reuse 4/5, maturity 3/5, coupling low, effort S. Evidence: RETIRED_TERMS is enforced from tests/unit/architecture.test.ts; tests/unit/marketing/landing-claims.test.ts checks landing claims against the registry.

### enums-single-source-of-truth (Zod enums mirrored as Postgres enums)

- Summary: Taxonomies (roles, deliverable categories, production paths, field provenance, craft scope, licence classes, rejection reasons, module keys) are defined once as const arrays plus Zod enums in src/lib/domain/enums.ts; Drizzle pgEnum definitions in src/lib/db/schema/enums.ts mirror them so UI, API input and database cannot drift. The domain layer is pure (architecture rule 1).
- Paths: `src/lib/domain/enums.ts`, `src/lib/db/schema/enums.ts`
- Interface: export const ROLES = [...]; export const roleSchema = z.enum(ROLES); same pattern for deliverableCategorySchema, productionPathSchema, fieldProvenanceSchema, craftScopeSchema, licenceClassSchema; pgEnum built from the same arrays.
- External deps and env var names: zod ^3.24.2; drizzle-orm
- Parameterise: Taxonomy contents.
- Gotchas:
  - Adding an enum value needs a migration; the architecture test keeps domain free of imports.
- Tests that exist: tests/unit/architecture.test.ts rule 1.
- Scores: reuse 4/5, maturity 4/5, coupling low, effort S. Evidence: tests/unit (domain via architecture rule 1).

### planner-orchestrator-seam (Orchestrator port with deterministic default and model-backed seam)

- Summary: Orchestrator interface (plan drafting, failure diagnosis, candidate ranking) with a DeterministicOrchestrator that needs no model and a ModelOrchestrator that calls an OrchestrationModelPort and records each call's cost to the ledger. getOrchestrator() returns the deterministic one unless a model port is passed. No OrchestrationModelPort implementation exists anywhere in the repo, and src/server/queries/brief.ts passes none, so production planning is deterministic only. Ports (CraftLibraryPort, CanonPort, PracticePort, SignalPort, ReferencePort, CostLedgerPort, Clock) have in-memory fakes for tests.
- Paths: `src/lib/planner/orchestrator.ts`, `src/lib/planner/ports.ts`, `src/lib/planner/index.ts`
- Interface: Orchestrator, DeterministicOrchestrator, ModelOrchestrator(deps), getOrchestrator(input), planningSurfaceState(orchestrator), OrchestrationModelPort, OrchestrationRequest/Response/Charge, inMemoryCraftLibrary, inMemoryReferences, emptyPracticePort, emptySignalPort.
- External deps and env var names: MODULE flags via inference kill switch; cost-ledger-and-spend-caps
- Parameterise: Plan, diagnosis and ranking shapes are creative-production specific; the pattern (deterministic default, model optional behind a port, every model call charged to the ledger, UI states what is active via planningSurfaceState) is the reusable core.
- Gotchas:
  - There is no text-LLM adapter in the repo; wiring one is the missing step for any LLM-backed app built on this seam.
- Tests that exist: tests/unit/planner/orchestrator.test.ts, plan.test.ts, validate.test.ts.
- Scores: reuse 4/5, maturity 3/5, coupling medium, effort M. Evidence: tests/unit/planner/orchestrator.test.ts plus 14 other planner test files.


## Not reusable

- Craft system (`src/lib/craft/*`, `src/components/craft/*`, tables looks, moves, recipes, craft_stats, craft_imports): creative-direction vocabulary (Looks, Moves, Recipes) and its seed library. Valuable only to a creative-production product. The brand-scoped RLS lesson it taught is captured in tenant-rls-scoped-db.
- Client DNA and cast (tables brand_dna_*, cast_members, cast_references, dna_*; related directories under src/lib and `src/components/cast`): brand-identity extraction and likeness references; domain data model.
- Canon, print and safe-zone rules and Canon gates (`src/lib/gates/canon.ts`, knowledge/canon): regulatory and print specifications for ad formats; content, not framework.
- Planner, briefs and pre-flight checks (`src/lib/planner/checks`, `preflight.ts`, `formats.ts`, `typography.ts`): creative-production workflow. Only the orchestrator seam pattern is lifted (planner-orchestrator-seam).
- Typography and Indic shaping, font licence checks (`src/lib/typography/*`): Devanagari-specific; the OCR lessons are lifted separately.
- Video shot lists, assembly compositions and TTS (`src/lib/video/*` beyond the driver port), local deterministic renderer: heavy domain code, listed as low-reuse modules only so nobody rediscovers them.
- Likeness, trademark and consent policy (`src/lib/consent/*`): policy content is domain-specific; the refuse-before-provider-call pattern is lifted.
- Landing page and marketing assets (`src/app/(marketing)/*`, `public/landing/*`, `scripts/landing-assets.mts`, `scripts/contact-sheet.mts`, `src/components/marketing/*`): brand copy and imagery.
- Seed corpus (`scripts/seed.ts` 3098 lines, `scripts/seed-data/*`, `src/lib/craft/seed/*`, knowledge seed files): demo data for this product.
- Pipeline execute and live-deps (`src/lib/pipeline/execute.ts`, `live-deps.ts` 950 lines): production wiring of this product's job; useful as an example of ports-and-fakes, not as code to reuse.
- Review and approval UI (`src/components/review/*`, `src/app/b/[brandSlug]/review`): domain surface.
- Not extractable by package boundary: everything lives in one Next app with `@/` path aliases, so each module above must be copied and its imports rewired; there is no workspace package split.

## Risks and secrets hygiene

Pattern scan for sk-, AKIA, ghp_, xox, AIza and PRIVATE KEY found only test fixtures. `.env.example` is the only tracked env file and holds blank values; `.env` and `.env.local` are gitignored and absent. No real secret was found. Secret values are intentionally not reproduced here. Items to carry as warnings:

- `scripts/seed-data/brands.ts`: demo owner password literal in seed data (demo account, not a service credential)
- `tests/e2e/fixtures.ts`: demo owner password literal used by the e2e login helper
- `scripts/seed.ts`: fallback default DEMO_PASSWORD constant; the script prints the demo password on seed
- `.github/workflows/ci.yml`: dummy KMS_LOCAL_ROOT_KEY and AUTH_SECRET placeholder values for CI only
- `tests/unit/security/redaction.test.ts`: fake credential-shaped fixture strings (sk-live style), not real
- `tests/unit/platform/sigv4.test.ts`: the published AWS documentation example access key pair used as a SigV4 test vector (public, not real)
- `tenants.settings.webhooks[].secret (runtime data, schema src/lib/db/schema/tenancy.ts)`: outbound webhook signing secrets stored in plaintext jsonb, not envelope-encrypted
- `probe.mjs`: hard-coded production Railway hostname (not a secret, an infrastructure identifier)

Risks, in rough order of importance for anyone reusing this code:

- Production KMS is not implemented: `KMS_DRIVER=aws` refuses everything, and the local driver keeps the root key in an env var. Do not describe it as managed key custody.
- Outbound webhook signing secrets sit in plaintext in `tenants.settings.webhooks[].secret`, contradicting the envelope-encryption posture; no create or edit UI exists.
- No login rate limiting or lockout; no `middleware.ts` (a new layout that forgets `getActor()` is unauthenticated).
- Hosted demo seeding via `SEED_ON_BOOT=1` creates a demo owner with a known default password; `scripts/seed.ts` prints it. Never seed production tenants this way. `src/app/login/demo-credentials.ts` deliberately omits the password but hard-codes the demo owner email.
- The scorer HTTP service has no authentication.
- Cron never fires and seven of ten job names have no worker; alerts have no outbound transport.
- Provider webhook capability tokens reuse `AUTH_SECRET` as the HMAC key; rotating that secret invalidates in-flight callback tokens.
- `probe.mjs` hard-codes the production Railway hostname; `scripts/trace.ts` defaults to a `/root/.claude/uploads/...` PRD path.
- 6.6MB of `*.traineddata` files (`eng.traineddata`, `hin.traineddata`) are tracked at the repo root even though the ignore rule lists the extension.
- `@tanstack/react-query` is declared but unused; `eslint.ignoreDuringBuilds` is true (lint is a separate CI step).
- Registry prices and models are mid-2026 snapshots flagged for re-verification; neural thresholds are uncalibrated by design (Q5); forge promotion is not wired into prompt composition.

## Coverage

Read in full or in substantial part: README, docs/ARCHITECTURE.md, docs/DEPLOY.md, docs/OPEN-QUESTIONS.md, forge/ and scorer/ READMEs, package.json, .env.example, docker-compose.yml, railway.json, railpack.json, .github/workflows/ci.yml, next.config.ts, drizzle.config.ts, vitest and playwright configs, scripts (start.sh, migrate, reset, golden, reverify-canon, promote-program, trace headers), src/lib/{db,auth,crypto,credentials,audit,isolation,config,flags,jobs,observability,storage,ledger,delivery} and src/app/api, head and interface of adapters, registry, gates runner, scorer client, learning (feedback, bandit, calibration, skills), planner ports and orchestrator, provenance, finishing, colour, video index files; test directory listings and key platform and security tests; the git file listing and counts. Skimmed by header or export list only: per-provider adapter bodies, per-gate implementations, knowledge class internals, consent internals, video compositions, pipeline execute.ts and live-deps.ts. Skipped: public/landing/* images and video (44+ frames), *.traineddata binaries, package-lock.json, drizzle/meta snapshots, src/components/ui/* and other visual component bodies and src/app/globals.css (experience lens), src/app/(marketing)/*, scripts/landing-assets.mts and contact-sheet.mts, seed corpus bodies (scripts/seed.ts 3098 lines, scripts/seed-data/*, src/lib/craft/seed/*, knowledge seed files). The PRD (v2.2) is not in the repo. No files in the repo were modified.

Tracked-file distribution checked with `git ls-files | cut -d/ -f1-3 | sort | uniq -c`: the largest directories are src/components/ui (72 files, experience lens), public/landing/frames (44 images, skipped), src/lib/adapters (36), src/app/b (36), src/lib/gates (30), src/lib/pipeline (28), src/lib/knowledge (28), src/components/knowledge (28), src/lib/planner (27), src/lib/craft (26), src/components/shell (25), src/lib/video (24), src/components/craft (22), src/server/queries (21), src/components/review (20), src/lib/learning (19), src/lib/finishing (17), src/components/settings/dna (17), src/server/actions (12). Every platform directory above appears in the module inventory or in Not reusable; the visual component directories (src/components/*) are covered only where an ops or settings surface is named, and are otherwise left to the experience lens.
