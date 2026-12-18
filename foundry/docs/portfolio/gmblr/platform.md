# gmblr - platform survey (lens: platform)

> Pre-launch Mysuru horse-racing information PWA plus research API: React 19/Vite front end, a zero-dependency hardened Node web server and read-only proxy, FastAPI/SQLAlchemy/Alembic on PostgreSQL with append-only archives, a stdlib-only forecasting engine and operator CLIs. Staging-only on Railway with no end-user auth, but unusually strong data-integrity, migration, offline-PWA, test and evidence-gating patterns.

Repo: `/home/user/gmblr` (read-only survey). Lens: platform (everything that is not visual design). Machine-readable twin: `platform.json` in the same folder.

## Overview

GMBLR is a pre-launch horse-racing information and research platform. The pilot venue is Mysuru, using the Mysore Race Club's published race cards and results. It takes no bets, deposits or wagering, and advice is switched off in code: every API payload carries `advice_enabled=false` and forecast payloads carry `model_status="unvalidated_research"`. The default page is the "race desk" (real imported records) and `?view=demo` is a clearly fictional demo. Intended users are racegoers with limited literacy in Kannada and English (speech output, large text, offline use on weak links), plus analysts, model owners and an operator who runs data loads from the command line.

Status as of the docs (latest dated 20 Oct 2026): nothing is in production. A Railway staging environment exists but is about 81 commits stale and holds no racing data. Launch is gated on operator-supplied inputs listed in `docs/runbooks/launch.md` and `docs/product/launch-readiness.md` (written club permission, legal review, a role mailbox for `CONTACT_EMAIL`, `PUBLIC_ORIGIN`, Kannada review, Railway production, DNS, monitoring). The checkout is a shallow clone with one commit, so history was not available.

The honest research result recorded in the docs is part of the platform's identity. Over 76 race days (538 races, 1,071 horses) a conditional-logit model beats a uniform forecast by 10.5% in log loss on 392 test races, is 18.3% worse than the club's closing prices (375 matched races), adds 0.9% over the sharpened market, and value bets at closing prices lost 9.4% of turnover. The product therefore shows research only.

Size (counted, not claimed): 145 tracked files. Python source (`api`, `engine`, `integrations`, `migrations`) about 4.2k lines; Python scripts about 5.9k; Python tests about 11.2k (448 `def test_` functions; docs claim 537 collected on 20 Oct 2026); TypeScript/TSX source about 5.6k; TypeScript tests about 2.0k (81 `it()` cases); Node scripts (`.mjs`) about 4.6k; `server.mjs` 702 lines; CSS about 3.7k; docs about 3k plus an 828-line PRD (`docs/product/source-prd.md`).

Repo shape: not a monorepo. One root `package.json` (front end and Node scripts) and Python packages `api/`, `engine/`, `integrations/`, `migrations/`, `scripts/` at the root, `infrastructure/api/` holding the API Dockerfile and `railway.toml`, `public/` static assets, `docs/{plans,product,research,runbooks}`, and `.github/workflows/verify.yml`. There is no `CLAUDE.md`, `AGENTS.md` or task-tracking file; decisions live in `README.md` and `docs/`.

What is valuable for Foundry is the platform plumbing and process, not the racing domain: a guarded Alembic runner, append-only archives with database triggers, a commit-ordered event cursor, a hardened zero-dependency Node server with a read-only coalescing proxy, an offline-first service worker, a dual SQLite/PostgreSQL pytest matrix, an evidence-gated claims process and a parallel-audit protocol.

## Stack

- Front end: React 19.3 + react-dom, TypeScript ^6.0.2 (strict, noEmit), Vite ^8.3.0 + @vitejs/plugin-react ^6.1.1 with build.manifest=true; lucide-react ^1.45.0; self-hosted @fontsource/manrope ^5.3.0 and @fontsource/noto-sans-kannada ^5.3.0; no router, no state library, no CSS framework (hand-written CSS)
- Web server: server.mjs, Node >=22.12 <23 (Docker node:22.22-alpine), zero runtime dependencies (node:http, crypto, fs, zlib), listens on PORT (default 8080)
- API: Python 3.13 (python:3.13-slim), FastAPI 0.141.1, Starlette 1.6.0, Pydantic 2.13.5, uvicorn 0.53.0, httpx 0.28.1 (TestClient); all requirements pinned with == including transitive packages
- ORM and migrations: SQLAlchemy 2.0.52 (declarative Mapped[]), Alembic 1.20.0 (6 revisions, driven programmatically), psycopg 3.3.5 (+binary)
- Database: PostgreSQL on Railway (16 locally, postgres:17-alpine in CI) in production design; SQLite for local default and most tests
- Engine: engine/ is pure standard-library Python (no numpy/scipy): softmax, Shin/power margin removal, Plackett-Luce, conditional logit by Newton, temperature scaling, bootstrap
- Tests: pytest 9.1.1 (448 test functions in api/engine/integrations), Vitest ^5.0.0 (81 cases), Playwright ^1.63.0 + @axe-core/playwright ^4.13.0 (Chromium), custom Node check harnesses (verify-server.mjs, verify-research.mjs, verify-browser.mjs, verify-hosted.mjs)
- Lint/format: ruff 0.16.7 (py313, line-length 100, E4 E7 E9 F I UP), ESLint ^10.10.0 flat config + typescript-eslint ^8.70.0 + react-hooks, Prettier ^3.9.6
- Deploy: Railway (Dockerfile builder, healthcheck /health, private networking, railway CLI; three services web/api/postgres, staging only), GitHub Actions workflow (billing-blocked)
- Optional and unwired: laya 0.3.20 (torch + transformers) and TypeSafe Jev hosted HTTP API via stdlib urllib
- Absent from the code: queue or worker framework, cron, Redis, object storage, end-user auth library, payment library, LLM SDK, error tracker, metrics, analytics

Pinned versions come from `package.json`, `requirements.txt`, `requirements-decision-models.txt`, `pyproject.toml`, `Dockerfile` and `infrastructure/api/Dockerfile`. Node is held to `>=22.12 <23` in `engines` and to `node:22.22-alpine` in the web image; the API image is `python:3.13-slim` and runs as uid 10001. Base images are not pinned by digest.

## Architecture

```
browser PWA (race desk, ?view=demo)           service worker: precached shell, never caches /api
        |  same-origin GET /api/...
        v
server.mjs  (Node, zero deps, port 8080)     static dist/ + CSP + compression + /health + /ready
        |  read-only proxy: GET only, path + query allowlist, shared reads 1.5 s, max 8 upstream reads
        |  Railway private network (API_ORIGIN = http://${{api.RAILWAY_PRIVATE_DOMAIN}}:${{api.PORT}})
        v
FastAPI API  (api/app.py create_app, uvicorn on one dual-stack socket, no public domain)
        |  SQLAlchemy 2.0 + psycopg, restricted role gmblr_app
        v
PostgreSQL (Railway)  --  archive tables guarded by triggers; migrations run separately with MIGRATION_DATABASE_URL

operator laptop: scripts/*.py --> POST /operator/* with Authorization: Bearer OPERATOR_TOKEN
                 (via a `railway ssh` session or a temporary service; the API has no public domain)
engine/ (stdlib-only math) is imported by api/ and scripts/; integrations/ sits outside engine/
```

Key architectural decisions, all visible in code or docs:

- **Two processes, one public surface.** Only the Node web service is public. The API is reachable only on Railway's private network. The proxy in `server.mjs` forwards only GET `/api/(meetings|races|horses|venues)` with a per-route query allowlist; it does not forward `/events`, `/health`, `/docs` or `/operator`.
- **FastAPI app factory.** `api/app.py` is one 1,726-line file; every route lives inside the `create_app()` closure, which is why tests can build isolated apps per database. This is also the main structural debt.
- **`engine/` is stdlib-only by convention** (no numpy/scipy), so the forecasting math can be audited and runs anywhere; `integrations/` holds optional third-party model clients that are not wired in.
- **Operator CLIs instead of workers.** All ingestion, forecasting and evaluation are idempotent scripts run by a person. There is no queue, worker or scheduler (the PRD and plan call for one; see Background work).
- **Read model computed per request.** The meeting board is rebuilt on every request; correctness and cost are protected by the content-hash ETag, in-process LRU caches keyed by archive row counts, and the proxy's shared-read window.
- **Race status machine.** `upcoming -> {open, delayed, started, cancelled}`, `open -> {delayed, started, cancelled}`, `delayed -> {open, started, cancelled}`, `started -> {finished}`; `finished` and `cancelled` are terminal. Events carry `expected_version`; time alone never starts a race.
- **Evidence over claims.** Every payload says what is unvalidated; the UI never shows advice; the scorecard and evidence endpoints expose pre-registered gates without enabling advice.

## Data model

SQLAlchemy 2.0 declarative models in `api/models.py`; schema owned by six Alembic revisions in `migrations/versions/`: `0001_research`, `0002_books_results`, `0003_runner_details`, `0004_result_starts`, `0005_result_timings`, `0006_horse_identity`. The migrations are frozen snapshots that do not import the ORM (a test, `test_frozen_migration_matches_current_model_schema`, keeps them equal). There is no tenancy: this is a single-tenant app and `venue` is a plain string column (the proxy and client map the alias `mysore` to `mysuru`).

| Table | Mutability | Notes |
|---|---|---|
| `horses` | mutable (fill-only identity) | id `mrc:horse:<slug>`; identity columns: microchips, foaling_date, colour, sire, dam, former_names, identity_references; microchips never exposed publicly |
| `races` | mutable | id `mysuru:<date>:<n>`; meeting id `mysuru:<date>`; `UniqueConstraint(meeting_id, number)`; `state_version`, `field_version`, `status`, `last_event_at`; timezone stored per race (Asia/Kolkata) |
| `runners` | mutable | PK (race_id, horse_id); draw, weight_kg, rating, jockey, trainer, age, sex, equipment |
| `race_events` | insert-only | `sequence` primary key, deliberately not auto-increment; idempotent event id; trigger rejects UPDATE/DELETE |
| `stream_cursor` | updated in place | single row; `UPDATE ... RETURNING` allocates the next sequence inside the writing transaction |
| `forecasts` | insert-only | race_id, field_version, cutoff, published_at (server time), model_version, features_hash, probabilities, limitations, source_reference |
| `market_books` | insert-only | bookmaker prices keyed by hand; carries source_reference |
| `results` | insert-only, versioned by id | positions, non_runners, unresolved, timings; official supersedes provisional |

Immutability is enforced in the database, not only in code: SQLite `RAISE(ABORT)` triggers and a PostgreSQL function `reject_archive_change()` on `forecasts`, `race_events`, `market_books` and `results`. The serving role is never granted UPDATE on them. Corrections are new rows. Because of this, every migration `downgrade()` raises; the rollback policy is code rollback to a schema-compatible image, and revisions only ever add nullable columns.

Conventions worth copying: derived, human-readable ids; `source_reference` on every row; times stored as aware UTC and re-attached on read (SQLite drops tzinfo); unknown values stay null with a reason instead of being inferred; every stored value traces to retained evidence (`.mrc-cache/` sha256 files for source pages).

Derived views (not tables): the meeting board with ETag, per-runner last three starts, jockey and trainer records "as of the meeting", per-meeting scorecard, and per-venue evidence report. Caches for the expensive ones are keyed by the row counts of the archive tables (see `row-count-keyed-lru-cache`).

Locking: SQLite uses `BEGIN IMMEDIATE`; PostgreSQL uses `pg_advisory_xact_lock(714092026)` for migrations and row locks (`SELECT ... FOR UPDATE`, or a no-op guarded `UPDATE` on SQLite) for identity writes and for serialising "publish a forecast or book" against "the race starts".

## Auth and access model

There are no end-user accounts, sessions, roles or tenants. PRD requirement FR12 (role-based operator access) is still pending, and `docs/product/implementation-status.md` says so.

**Operator boundary.** Routes under `/operator/*` require `Authorization: Bearer <OPERATOR_TOKEN>`, a single shared secret. The app refuses to start if the token is shorter than 16 characters; if it is unset, writes answer 503 `OPERATOR_ACCESS_NOT_CONFIGURED`. Comparison uses `hmac.compare_digest`. The check runs in middleware before any request body is read and again in a route dependency. Write requests without a numeric `Content-Length`, or with a chunked body, get 411; bodies over 1 MiB get 413. CLI clients read the token only from the `OPERATOR_TOKEN` environment variable (never a flag or file) and the runbooks say never to put it in meeting files or shell history.

**Public surface.** The API's GET routes carry no authentication and the API has no public domain. The Node proxy is the only public ingress and enforces: GET only; path allowlist; per-route query allowlist (unknown query names are stripped); refusal of `%2e`, `%2f`, `%5c`, `%00`; no cookies or client headers forwarded; 7 s upstream timeout; shared upstream reads for 1500 ms (`SHARE_MS`); at most 8 uncached upstream reads at once (`UPSTREAM_CONCURRENCY`) with 503 plus `Retry-After: 2`; replies over 200 KB are never kept.

**Not present:** API-level rate limiting, CORS configuration, CSRF (no cookies), password or session handling, audit log of operator actions, token rotation. `/docs` and `/openapi.json` exist on the API but are not proxied.

**Database privilege separation.** Migrations run with `MIGRATION_DATABASE_URL`; the API serves with `DATABASE_URL` as role `gmblr_app`. Grants: SELECT/INSERT/UPDATE on `horses`, `races`, `runners`; SELECT/INSERT on `forecasts` and `race_events`; SELECT/UPDATE on `stream_cursor`; SELECT/INSERT on `market_books` and `results` (added by hand after the provisioning script missed them); no CREATE on the schema.

**Privacy controls.** Microchip numbers are stored as identifiers but never returned publicly; a 15-digit guard rejects public text that looks like one. The web app sets no cookies and uses no analytics; `verify-server.mjs` asserts the about page's storage claims against the source (localStorage keys limited to `gmblr-demo-plans`, `gmblr-follow`, `gmblr-language`, `gmblr-large`, `gmblr-onboarded`; the only network call is GET `/api` in `src/research.ts`).

**Headers** (server.mjs): CSP without `unsafe-inline` (inline critical styles allowed by sha256), HSTS one year, `nosniff`, Referrer-Policy, Permissions-Policy, COOP and CORP.

## Integrations

No third-party service is credentialed in the running product. Everything below is operator-side or optional.

| Integration | What | Credentials (env var names only) | State |
|---|---|---|---|
| Mysore Race Club website | HTML card and result pages, `POST /getFixtures`, official programme `/upload/racecard/DDMMYYYY-racecard-mysore.txt`, results text `/upload/resultsfile/DDMMYYYY-results-mysore.txt` | none | used for 76 backfilled days; adapter refuses without `--authorisation`; only an unverified attestation of permission is on file |
| Fetcher behaviour | serial requests, 2 s pacing, 30 s timeout, 3 attempts, retries only 5xx and connection errors with `2.0*2^attempt` backoff, identifying User-Agent, sha256 evidence cache `.mrc-cache/` with first-seen times | none | implemented, tested |
| TypeSafe Jev | `https://api.typesafe.ai/v1/systemone`, typed decisions, 429/529 retry, 4 attempts, 30 s timeout | `JEV_API_KEY` | coded and unit-tested only; never called; not wired |
| Laya | local model from PyPI (`laya==0.3.20`, torch + transformers) | none | optional extras file only |
| Railway | CLI (`railway up`, `variable list`, `variable set --stdin --skip-deploys`), private networking, TCP proxy for migrations | Railway CLI login; variables `DATABASE_URL`, `OPERATOR_TOKEN`, `API_ORIGIN`, `PORT`, `MIGRATION_DATABASE_URL`, `RAILWAY_PRIVATE_DOMAIN`, `RAILWAY_TCP_PROXY_DOMAIN`, `RAILWAY_TCP_PROXY_PORT`, `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` | staging only |
| GitHub Actions | `.github/workflows/verify.yml` | none | billing-blocked since 24 Sep 2026 |
| Browser APIs | Web Speech, Service Worker, Cache API, localStorage | none | used |
| Bookmaker boards | typed by hand via `scripts/key_book.py` | none | no scraping of bookmakers |

Other environment variables found: `CONTACT_EMAIL`, `PUBLIC_ORIGIN` (public pages), `GMBLR_URL`, `GMBLR_PYTHON`, `GMBLR_CAPTURE`, `GMBLR_TEST_DATABASE_URL`, `GMBLR_TEST_ALL_ON_POSTGRES`, `GMBLR_VERIFY_API_PORT`, `GMBLR_VERIFY_WEB_PORT`, `GMBLR_SKIP_BROWSER`, `GMBLR_SERVER`, `GMBLR_PUBLIC`, `GMBLR_KEEP_GOING`, `GMBLR_FROM`, `GMBLR_DEBUG` (test harness switches). `.env.example` documents `DATABASE_URL` (SQLite), an empty `OPERATOR_TOKEN` and `API_ORIGIN`.

Source rights are treated as an integration: `docs/product/source-register.md` records access method, fields, retention and redistribution rights, owner and status per source, and `docs/product/source-permission-request.md` is a draft permission letter.

## Background work

There is no queue, worker, scheduler or cron in the code, and no Redis or object storage. The PRD and plan (`docs/plans/2026-09-14-gmblr.md`, `docs/product/source-prd.md`) call for a durable job queue, a worker service, object storage and a market-configuration registry, and name paths such as `engine/gmblr_engine/`, `api/quotes.py`, `api/settlement.py`, `api/ledger.py`, `ingestion/` and `worker/`; none of these exist.

What exists instead is operator-run, idempotent CLIs (all exit 0 done / 1 done but needs review / 2 stopped):

| Command | Role |
|---|---|
| `scripts/race_day.py before DATE` | fetch the card, import it, publish immutable forecasts for races still to run, list books to key |
| `scripts/race_day.py after DATE` | fetch results, rebuild history, update scorecard and evidence |
| `scripts/import_meeting.py FILE --api URL` | post a meeting file to `/operator/*` in dependency order; `--dry-run` supported |
| `scripts/publish_forecasts.py` | publish forecasts for a meeting using only earlier history |
| `scripts/key_book.py` | interactive entry of a bookmaker board, posted only on confirmation and before the off |
| `scripts/resolve_starts.py`, `scripts/history_carry.py`, `scripts/mrc_release.py` | resolve unrecorded starts from a second official file; carry resolved data across rebuilds; parse the club's release files |
| `scripts/evaluate_model.py` | walk-forward evaluation, writes a JSON report |
| `scripts/fetch_mysore.py` | single-day fetch or multi-day backfill with offline rebuild from the evidence cache |
| `scripts/provision_railway_api.py`, `scripts/verify_railway_postgres.py`, `scripts/package_api.py` | one-time Railway/PostgreSQL provisioning, verification, API bundle packaging |

In-process caching only: `_FormCache`, `_EvidenceCache` (bounded OrderedDicts keyed by query plus archive row counts) and `functools.lru_cache` for marginals; the Node server keeps a 100-entry shared-read map and per-content compression jobs. SSE for `/events` is pending; clients catch up with `GET /events?after=N&limit<=500` and `next_cursor`.

## AI and LLM usage

No LLM is used in production code. The standing doctrine (PRD "LLM boundaries" and `docs/runbooks/decision-models.md`): a language model may extract or explain, but never writes probabilities, amounts, official status or freshness, and nothing it produces reaches a user without a deterministic check.

- **Spoken race summaries** are a fixed template over the validated payload (`describeRace`, with `spokenStatus`, `spokenDay`, `spokenTime`, `spokenOrdinal` in `src/research.ts`); the sentence "no stake recommendation exists" is built in.
- **Statistical model**: Bolton-Chapman conditional logit (`model_version` `cl-asof-1`) fitted by ridge Newton in `engine/model.py` with temperature scaling (`engine/calibration.py`), Shin/power/proportional overround removal and Plackett-Luce/Harville/Lo-Bacon-Shone place marginals (`engine/probability.py`), and a paired meeting-block bootstrap (2000 repetitions, seed 42) in `engine/evaluation.py`.
- **`integrations/decision_models.py`**: typed-decision clients (`JevClient`, `LayaClient`) behind a `DecisionModel` Protocol, `parse_answers()` that validates every answer against its question set, and `race_note_questions()` with four questions (`first_time_equipment`, `market_mover`, `fitness_concern`, `trainer_expectation`). Not wired in, no accuracy claim; any derived feature must pass the evaluation gate first.
- **Evidence gate**: 500 prospective races over 30 meeting days and a 2% relative log-loss improvement are required; status values are `insufficient_evidence`, `criteria_met_pending_review`, `criteria_not_met`. The gate reports; it never enables advice.
- **Cost control**: none beyond documentation. Jev's published price is noted in the code, no metering exists.
- No prompts, no SDK, no model routing, no evals harness for text. The relevant reusable ideas are the policy flags, the template narration, the validate-or-raise answer parser and the evidence-gate design.

## Deploy and operations

Target: Railway with three services (web, api, postgres). Staging exists; production does not. Deploys are manual: `railway up` from a local checkout (no GitHub link), which is why staging went stale.

- **Web image** (`Dockerfile`): `node:22.22-alpine`, two stages (build with Vite, runtime with `dist/`, `server.mjs`, `public`), `USER node`. `railway.toml`: Dockerfile builder, healthcheck `/health`, timeout 120 s, restart ON_FAILURE with 10 retries.
- **API image** (`infrastructure/api/Dockerfile`): `python:3.13-slim`, uid 10001, only allowlisted source; `infrastructure/api/railway.toml` same but 3 restart retries. `scripts/package_api.py` copies non-test `api/`, `engine/`, `migrations/` into `.deploy/api-<uuid>` for `railway up --path-as-root`.
- **Ignore files**: `.dockerignore` is deny-all with an allowlist; `.railwayignore` and `.gitignore` keep operator data (cache, history, results, meeting files with microchips) out of git, Docker and Railway uploads.
- **Health**: web `/health` is free of dependencies; `/ready` asks the API; API `/health` reads the database.
- **Shutdown**: SIGTERM stops accepting, drains and force-exits after 10 s, so `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` must be at least 10.
- **Database release**: run `python -m api.migrate` with `MIGRATION_DATABASE_URL` over a temporary TCP proxy, then delete the proxy and verify the list is empty (`docs/runbooks/database-migrations.md`, `docs/runbooks/railway-backend.md`). The API never migrates on startup.
- **Provisioning**: `scripts/provision_railway_api.py` creates the restricted role, proves its privileges with `has_*_privilege`, and writes variables through stdin with `--skip-deploys`; `scripts/verify_railway_postgres.py` runs integration tests in a random schema.
- **Runbooks**: `launch.md` (ordered launch, inputs only the operator can supply, rollback), `railway-backend.md`, `database-migrations.md`, `import-meeting.md`, `mysore-race-club.md`, `prospective-forecasts.md`, `decision-models.md`.
- **Observability**: JSON-line logs from the Node server only; no error tracker, metrics, tracing, uptime monitor or alerting; the API logs nothing structured. `scripts/verify-hosted.mjs <https origin>` is the hosted smoke test.
- **CI**: `.github/workflows/verify.yml` (verify and postgres jobs) has failed at billing since 24 Sep 2026 with no job logs; neither image is built in CI.

## Testing

| Layer | Tool and location | Size | Notes |
|---|---|---|---|
| API and scripts | pytest 9.1.1, `api/tests/` | 273 test functions by file counts (docs report 329 collected on PostgreSQL, so some are parametrised) (test_api 14, test_board 4, test_books_results 8, test_evaluate_model 14, test_evidence 7, test_fetch_mysore 47, test_horse_identity 17, test_import_meeting 17, test_key_book 9, test_meetings 10, test_migrations 7, test_mrc_release 58, test_non_runners 5, test_postgres 4, test_publish_forecasts 17, test_race_day 14, test_recent_runs 4, test_resolve_starts 10, test_result_timings 3, test_runner_details 3, test_serving 1) | SQLite file per test by default; `GMBLR_TEST_ALL_ON_POSTGRES=1` with `GMBLR_TEST_DATABASE_URL` (name must end `_test`) runs everything on PostgreSQL in a random schema |
| Engine | pytest, `engine/tests/` | 162 (betting 35, calibration 17, engine 18, evaluation 30, features 6, model 20, probability 36) | pure unit tests with enumerated examples |
| Integrations | pytest, `integrations/tests/` | 13 | hermetic, no network, no model load |
| Front end units | Vitest ^5, `src/*.test.ts` | 81 `it()` (domain 11, research 61, speech 9) | |
| Node server and service worker | `scripts/verify-server.mjs` (2,013 lines) | about 35 checks | stub race service; real Chromium for the service-worker part; includes the source-truth claims check |
| Research desk e2e | `scripts/verify-research.mjs` (1,490 lines) | scenario suite | disposable loopback API (`api/tests/serve_browser_fixture.py`) plus the production web server on free ports |
| Demo e2e and accessibility | `scripts/verify-browser.mjs` (992 lines), `@axe-core/playwright` | 44 demo screens, 0 axe violations (docs) | |
| Hosted smoke | `scripts/verify-hosted.mjs <https origin>` | | against a deployed origin |

Run commands (from `package.json` and the workflow): `npm run lint`, `npm test`, `npm run build`, `npm run test:server`, `npm run test:research`, `npm run test:browser`; `python -m ruff check ...`; `python -m pytest -q`. The repo's docs claim 537 Python tests, 104 app tests and 47 server checks as of 20 Oct 2026; counts here are from grepping definitions and are lower for server checks (about 35 `check()` calls). Nothing was run during this survey.

Practices to keep: a skipped PostgreSQL test is not evidence (the fixture fails instead of falling back); fixtures derive dates from "now + 2 days"; injected `post`, `opener`, `sleep` and `runner` seams keep importers and clients hermetic; the review protocol proves each regression test fails when its fix is removed; `testpaths` is pinned in `pyproject.toml`.

## Conventions and rules

No agent-instruction files exist (`CLAUDE.md`, `AGENTS.md`, `gemini.md`). The conventions below are from `README.md`, `PRODUCT.md`, the plan and the docs.

- **No claim without evidence.** `docs/product/acceptance-evidence.md` maps FR01-FR12 plus quantified gates to proof; `docs/product/pricing-evidence.md` holds gates with a decision rule; deployment, passing tests and a demo are explicitly not evidence of predictive value.
- **Dated status docs** (`implementation-status.md`, `deployment.md`, `launch-readiness.md`) with a "Still required" list; every status carries a date.
- **Plan format** (`docs/plans/2026-09-14-gmblr.md`): Goal, Architecture, Tech Stack, then Task N with Files and numbered test-first steps (write failing tests, implement, run), header naming the execution skill.
- **Data rules**: unknown stays null with a reason; nothing is inferred or repaired from source data; every row carries `source_reference`; parsers refuse and record "problems" rather than guess; importers are idempotent and exit 0/1/2; conflicts never overwrite.
- **API rules**: errors are `SCREAMING_SNAKE` reason codes with 409 for conflicts; strict input models (`extra=forbid`); UTC everywhere; writes only under `/operator/`; optimistic `expected_version` on state changes.
- **Secrets only from the environment**: never a flag, file or commit; `.env.example` has empty values; logs never carry addresses, headers, query strings or tokens.
- **Digit handling**: write digits as `[0-9]` because `\d` and `str.isdigit()` accept other scripts' digits (rule stated in `scripts/mrc_release.py`; `api/app.py` still uses `\d` in the timings pattern and `isdigit()` on Content-Length).
- **Code style**: Python 3.13, ruff line length 100 with rules E4 E7 E9 F I UP; TypeScript strict, ESLint flat config, Prettier; hand-written CSS; copy for legal or ethical statements lives in one file (`src/copy.ts`).
- **Review protocol** (`docs/product/launch-readiness.md`): seven parallel reviewers, fixes in file-disjoint streams, four fresh re-checkers, a mutation-style break-the-code pass, then tests proven to fail when the fix is removed.
- **Accessibility and language**: English and Kannada, large-text mode, speech output, phone-first layout, axe-checked.

## Hard-won lessons

1. CI can be silently dead: every GitHub Actions run since 24 Sep 2026 failed within seconds with no job logs (account billing or spending limit). The full local run (npm run lint, test, build, test:server, test:research, test:browser; ruff; pytest) was the only signal, and the docs forbid claiming CI success without inspecting a later run. CI also never builds either Docker image.
2. The web image failed to build until 12 Oct 2026 because .dockerignore (deny everything, then allowlist) hid vite.config.js, which the Dockerfile COPYs. The API image (infrastructure/api/Dockerfile) had still never been built by 20 Oct. Every file a Dockerfile needs must be on the allowlist and an image build belongs in CI.
3. A successful 'railway up' upload is not a healthy deployment: watch that exact deployment to a terminal state, then verify through the public origin (/health, /api/meetings/active, 404 on /api/operator/events). The Railway CLI worked while the Railway MCP connection returned Unauthorized.
4. Railway private networking needs the API to listen on IPv6 and IPv4: api/serve.py binds one dual-stack socket. The web service reaches it with API_ORIGIN = http://${{api.RAILWAY_PRIVATE_DOMAIN}}:${{api.PORT}} with the API PORT set to 8080, and the web service must be redeployed for the reference to apply.
5. Least-privilege database role drift: the one-time provisioning script granted only the first revision's tables to the serving role gmblr_app, so market_books and results needed a manual GRANT SELECT, INSERT after migrating. Migration credentials (MIGRATION_DATABASE_URL) never go in the API environment, and a temporary TCP proxy used for migrations must be deleted and the empty proxy list verified.
6. Archive triggers make database downgrade impossible by design: every revision's downgrade() raises. Rollback is a code rollback to a schema-compatible image (revisions only add nullable columns); a bad data load is fixed by a reviewed restore or corrective import. Add a new revision for every change and never edit an applied one.
7. Never auto-adopt an existing unversioned schema: migrate_engine refuses when owned tables exist without alembic_version (tested); take a backup and write a reviewed adoption migration instead of stamping by table names.
8. SQLite legacy mode commits DDL before the first DML, so the migrator issues BEGIN IMMEDIATE on SQLite and takes pg_advisory_xact_lock(714092026) on PostgreSQL to serialise concurrent migration runs.
9. Auto-increment sequences do not give commit-ordered visibility, so a poller using /events?after=N could skip an event committed late. The fix is a stream_cursor row incremented with UPDATE ... RETURNING inside the writing transaction so the row lock is held until commit. It is proven only by a PostgreSQL test that pauses the first insert with a before_cursor_execute hook; SQLite cannot show it.
10. SQLite results do not establish PostgreSQL behaviour (commit visibility, triggers, locks) and a skipped PG test is not passing evidence. The test fixture calls pytest.fail when GMBLR_TEST_ALL_ON_POSTGRES is set without a *_test database rather than falling back to SQLite; test schemas are random per test and dropped afterwards.
11. To serialise 'publish a forecast or book' against 'the race starts', a no-op guarded UPDATE (SET state_version = state_version WHERE status IN upcoming/open/delayed) takes the row lock first; identity writes use SELECT ... FOR UPDATE on PostgreSQL and the same no-op UPDATE on SQLite, which ignores FOR UPDATE.
12. SQLite drops timezone info. Every incoming datetime is normalised to UTC in the Pydantic base class (StrictInput) and UTC is re-attached when reading rows (_utc, _row), otherwise naive/aware comparisons fail only in local tests.
13. Pydantic validation errors echo the input, and a NaN in the echo cannot be serialised: it turned a 422 into a 500. The 422 handler now returns only type, loc and msg.
14. A Content-Length limit does not hold for chunked bodies: non-GET requests without a numeric Content-Length get 411, bodies over 1 MiB get 413, and /operator/ routes are refused (401 or 503) in middleware before any body is read.
15. Lax parsing is a bug source: a lax date reads a number as a Unix time and accepts datetime strings (foaling_date now requires YYYY-MM-DD text), and \d and str.isdigit() accept other scripts' digits (scripts/mrc_release.py writes [0-9] throughout; api/app.py still uses \d in the timings pattern and isdigit() on Content-Length, so the rule is applied unevenly).
16. The API rebuilds the whole meeting board on every request, even one it answers 304, so cost must follow the data and not the number of open desks. The web proxy shares identical reads for 1.5 s, allows 8 uncached upstream reads at once (503 with Retry-After: 2 beyond that) and strips query names a route does not read so ?cb=1, ?cb=2 cannot bypass sharing. 600 simulated desks polling together produced no failures.
17. Proxy allowlists must test the exact still-encoded path that is forwarded (%2e %2f %5c %00 refused outright); an upstream redirect is treated as a missing page; only complete, small (<=200 KB) 200 JSON replies without no-store/no-cache/private/max-age=0, cookies or unexpected Vary are kept.
18. Brotli quality 11 stalls the event loop for about half a second on a first request. Compress at level 9 once per content, keep the pending job so a herd of first requests waits for one compression, precompress hashed assets in the background after listen, and use fast levels (5 br, 6 gzip) for uncacheable bodies.
19. Service-worker safety: a captive portal answers every URL with a well-formed HTML page, so never store HTML as a script/style/font, store the page only if it contains id=root and an /assets/*.js reference, fill a build-named cache and commit the page last, prune only after success, delete what a failed attempt added, and run syncs serially. skipWaiting is safe only because the new cache is complete first. Still open: no 'new version' bar and open tabs keep old scripts.
20. Offline-first on weak links: a navigation waits SLOW_MS=3000 for the network and then serves the cached shell, and 5xx also falls back to the cache while the network request carries on to refresh it. A returning visitor on a link stalled for 15 s gets the app in about 3.4 s instead of 15.4 s.
21. Strict CSP without 'unsafe-inline': inline critical styles are allowed by sha256 computed from the HTML actually served. Pages built from operator settings (CONTACT_EMAIL, PUBLIC_ORIGIN) are omitted or answer 404 rather than guessed when a setting is missing or invalid; values are validated, escaped and never logged.
22. Logging hygiene: one JSON line per event, never addresses, headers, query strings or tokens; on exceptions log only error.name because a message can carry a request path or body; /health, /ready and successful asset requests are not logged.
23. Fixed-date test fixtures rot: the browser fixture computes the current card as now + 2 days and derives every other date, because the desk labels a race whose scheduled time has passed 'Start not confirmed'.
24. Test counts get inflated by stray copies: an earlier note quoting 451 tests counted copies of the test files in working folders; pytest testpaths are pinned in pyproject.toml.
25. Review process that worked: seven parallel reviewers reported 129 problems (5 blockers, 29 high); fixes ran in file-disjoint streams; four fresh reviewers re-tested every finding (97 fixed, 28 partly, 3 not, 1 n/a, 35 new, none high); a code review broke the code on purpose in 28 places and tests caught 24; the survivors got tests, each proved to fail when its fix is removed.
26. Which meeting is 'current' must be a pure function of the data (no clock, no state change). The desk first opened on a September 2024 race marked 'Upcoming' because eight old races with no result counted as active. Now the newest meeting that has begun supersedes older ones and a card declared for tomorrow never displaces a meeting in progress; operators declare one day's card at a time.
27. Names are weak identifiers: horse ids derive from published names, so namesakes collide and renames split histories. Microchips are stored as identifiers but never public (15-digit guard on public text, including the horse's own chips) and never merged; conflicts never overwrite and surface as 'needs review' with exit code 1. No correction endpoint exists yet.
28. Do not repair source data: parsers refuse and record problems. 106 of 509 races (21%) listed runners with no placing and no code, so they are excluded from scoring until a second official file resolves them (126 runners resolved, 520 of 538 races scorable). Page times disagreed with the official programme in 63 of 83 races (50 by 30 minutes), so the programme time wins and an operator-keyed time overrides both.
29. Look-ahead is easy to introduce: the first walk-forward built features on the final field (withdrawn runners included) while the publisher used the declared field. Fixed 24 Sep 2026 (moved headlines by at most 0.001 log loss) and a test now pins identical probabilities between the two paths.
30. Selection bias is real: eight published methods gained 2% to 3% on development days but only +0.05% to +0.50% on 25 held-back days (none significant); the adoption rule (Holm over three primaries) was written before the holdout look and the holdout is now spent. A +11.9% value-bet return in doubtful-book races was an artefact of withdrawn runners still carrying prices.
31. Honesty gates as product features: advice_enabled=false and model_status='unvalidated_research' on every payload, deterministic template narration, 'retrospective, not prospective' labels, a fictional demo behind ?view=demo that never falls back into the real desk, and a standing rule that deployment, passing tests or a demo are no evidence of predictive value. The model beats uniform by 10.5% but is 18.3% worse than the club's closing prices.
32. Source terms matter: the club's terms forbid copying, so the adapter refuses without --authorisation and operator data (cache, history, results files, microchips) is excluded from git, Docker and Railway uploads (.gitignore, .dockerignore, .railwayignore). Only an unverified operator attestation is on file and the launch runbook makes written permission a hard gate.
33. Staging was deployed from local source with railway up (no GitHub link), went 81 commits stale and must not be promoted. The web service needs RAILWAY_DEPLOYMENT_DRAINING_SECONDS of at least 10 because server.mjs force-exits 10 s after SIGTERM.
34. A result id hashes placings but not finishing times, so rebuilding a day imported before time capture reports results as present and adds no times; a corrected source yields a new id and therefore a new version by construction.
35. Odds text is ambiguous: key_book.py refuses a bare '3' (a board's 3 usually means 3/1 while decimal 3.0 means 2/1), the club's closing odds treat bare whole numbers as N/1, 16 of 46 withdrawn runners still carried a price, and a book whose chances sum below 100% is refused as a likely typo.
36. Fix evaluation windows before the trial and keep them; widening the matched-book window or changing the gate after seeing results is a change of policy that must be reported. Beating a uniform forecast shows features carry information, not an edge.
37. The delivery plan drifted from the code: docs/plans/2026-09-14-gmblr.md names engine/gmblr_engine/, api/quotes.py, api/settlement.py, api/ledger.py, ingestion/ and worker/, none of which exist. The queue, worker, object storage, user roles, event stream (SSE) and quote/ledger flow it promised are still unbuilt (implementation-status.md 'Still required').

## Module inventory

Scores: reuse = usefulness in a different future app (5 = needed in nearly every app). Maturity is capped at 4 where there is no production use, because nothing here has run in production. Coupling = entanglement with the racing domain. Effort: S hours, M a day, L several days. Module count: 44.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| `fastapi-app-factory-dualstack-server` | database-data | `api/app.py`<br>`api/serve.py`<br>`api/bootstrap.py`<br>`api/__init__.py` | 5 | 4 | medium | M |
| `alembic-guarded-migration-runner` | database-data | `api/migrate.py`<br>`migrations/env.py`<br>`migrations/versions/*.py`<br>`api/tests/test_migrations.py`<br>`docs/runbooks/database-migrations.md` | 5 | 4 | low | S |
| `append-only-archive-versioned-corrections` | database-data | `migrations/versions/0001_research.py`<br>`migrations/versions/0002_books_results.py`<br>`api/models.py`<br>`api/app.py`<br>`api/tests/test_books_results.py`<br>`api/tests/test_postgres.py` | 4 | 4 | medium | M |
| `versioned-event-log-state-machine` | realtime-sync | `api/app.py`<br>`api/models.py`<br>`migrations/versions/0001_research.py`<br>`api/tests/test_api.py`<br>`api/tests/test_postgres.py` | 4 | 4 | medium | M |
| `strict-input-models-and-reason-codes` | forms-validation | `api/app.py`<br>`api/tests/test_api.py`<br>`api/tests/test_horse_identity.py` | 4 | 4 | medium | S |
| `operator-bearer-token-guard` | auth-identity | `api/app.py`<br>`scripts/import_meeting.py`<br>`.env.example` | 4 | 4 | low | S |
| `etag-conditional-polling` | realtime-sync | `api/app.py`<br>`server.mjs`<br>`src/research.ts`<br>`src/ResearchView.tsx` | 4 | 4 | medium | M |
| `strict-response-parsers` | forms-validation | `src/research.ts`<br>`src/research.test.ts` | 4 | 4 | medium | S |
| `row-count-keyed-lru-cache` | database-data | `api/app.py` | 3 | 3 | medium | S |
| `entity-identity-reconciliation-provenance` | database-data | `api/app.py`<br>`migrations/versions/0006_horse_identity.py`<br>`api/models.py`<br>`api/tests/test_horse_identity.py`<br>`docs/runbooks/import-meeting.md` | 3 | 4 | high | M |
| `idempotent-bulk-importer-cli` | scraping-ingestion | `scripts/import_meeting.py`<br>`api/tests/test_import_meeting.py`<br>`docs/runbooks/import-meeting.md` | 4 | 4 | medium | M |
| `paced-fetcher-evidence-cache` | scraping-ingestion | `scripts/fetch_mysore.py`<br>`api/tests/test_fetch_mysore.py` | 4 | 4 | low | S |
| `source-rights-register-authorisation-gate` | scraping-ingestion | `docs/product/source-register.md`<br>`docs/product/source-permission-request.md`<br>`docs/runbooks/mysore-race-club.md`<br>`scripts/fetch_mysore.py` | 4 | 3 | low | S |
| `mysore-race-club-adapters` | domain-vertical | `scripts/fetch_mysore.py`<br>`scripts/mrc_release.py`<br>`scripts/resolve_starts.py`<br>`scripts/history_carry.py`<br>`api/tests/test_mrc_release.py`<br>`api/tests/test_resolve_starts.py` | 1 | 4 | high | L |
| `race-day-operator-workflow` | domain-vertical | `scripts/race_day.py`<br>`scripts/key_book.py`<br>`scripts/publish_forecasts.py`<br>`api/tests/test_race_day.py`<br>`api/tests/test_key_book.py`<br>`api/tests/test_publish_forecasts.py`<br>`docs/runbooks/prospective-forecasts.md` | 1 | 4 | high | L |
| `hardened-node-static-server` | devops-deploy | `server.mjs`<br>`Dockerfile`<br>`railway.toml`<br>`scripts/verify-server.mjs` | 5 | 4 | low | M |
| `read-only-api-proxy-coalescing` | observability-security | `server.mjs`<br>`scripts/verify-server.mjs` | 4 | 4 | medium | S |
| `operator-settings-templated-public-pages` | content-seo-marketing | `server.mjs`<br>`index.html`<br>`public/about.html`<br>`public/robots.txt`<br>`public/sitemap.xml`<br>`public/.well-known/security.txt`<br>`scripts/verify-server.mjs` | 4 | 4 | low | S |
| `redacted-json-logging-graceful-shutdown` | observability-security | `server.mjs`<br>`scripts/verify-server.mjs` | 4 | 4 | low | S |
| `pwa-service-worker-app-shell` | app-shell-desktop-mobile | `public/sw.js`<br>`public/manifest.webmanifest`<br>`src/main.tsx`<br>`server.mjs`<br>`vite.config.js`<br>`scripts/render-icons.mjs`<br>`scripts/verify-server.mjs` | 5 | 4 | medium | M |
| `speech-and-preferences-kit` | ui-component | `src/speech.ts`<br>`src/speech.test.ts`<br>`src/preferences.ts` | 3 | 4 | low | S |
| `deterministic-narration-guardrail` | ai-llm | `src/research.ts`<br>`api/app.py`<br>`docs/runbooks/decision-models.md` | 3 | 4 | medium | S |
| `typed-decision-model-client` | ai-llm | `integrations/decision_models.py`<br>`integrations/tests/test_decision_models.py`<br>`docs/runbooks/decision-models.md`<br>`requirements-decision-models.txt` | 3 | 3 | low | S |
| `grouped-forecast-evaluation-calibration` | analytics-reporting | `engine/evaluation.py`<br>`engine/calibration.py`<br>`engine/tests/test_evaluation.py`<br>`engine/tests/test_calibration.py` | 3 | 4 | low | S |
| `conditional-logit-fitter` | analytics-reporting | `engine/model.py`<br>`engine/tests/test_model.py` | 2 | 4 | low | S |
| `as-of-feature-builder-no-leakage` | domain-vertical | `engine/features.py`<br>`engine/tests/test_features.py` | 2 | 3 | high | M |
| `walk-forward-prospective-evidence-pipeline` | analytics-reporting | `scripts/evaluate_model.py`<br>`scripts/publish_forecasts.py`<br>`api/app.py`<br>`api/tests/test_evaluate_model.py`<br>`api/tests/test_publish_forecasts.py`<br>`api/tests/test_evidence.py`<br>`docs/runbooks/prospective-forecasts.md`<br>`docs/research/*.md` | 3 | 4 | high | L |
| `odds-and-place-probability-math` | domain-vertical | `engine/probability.py`<br>`engine/tests/test_probability.py` | 2 | 4 | low | S |
| `exact-money-settlement-kelly` | payments-billing | `engine/betting.py`<br>`engine/tests/test_betting.py`<br>`src/domain.ts`<br>`src/domain.test.ts` | 2 | 4 | medium | M |
| `quote-eligibility-gate` | domain-vertical | `src/domain.ts`<br>`src/domain.test.ts` | 2 | 4 | high | S |
| `dual-database-pytest-matrix` | testing-qa | `api/tests/conftest.py`<br>`api/tests/test_postgres.py`<br>`.github/workflows/verify.yml`<br>`scripts/verify_railway_postgres.py` | 5 | 4 | low | S |
| `playwright-disposable-stack-e2e` | testing-qa | `scripts/verify-research.mjs`<br>`scripts/verify-browser.mjs`<br>`scripts/verify-hosted.mjs`<br>`api/tests/serve_browser_fixture.py` | 4 | 4 | medium | M |
| `node-server-sw-verification-suite` | testing-qa | `scripts/verify-server.mjs` | 4 | 4 | medium | M |
| `source-truth-claims-test` | testing-qa | `scripts/verify-server.mjs`<br>`src/copy.ts`<br>`public/about.html` | 3 | 4 | medium | S |
| `github-actions-verify-pipeline` | devops-deploy | `.github/workflows/verify.yml` | 4 | 2 | low | S |
| `railway-docker-release-kit` | devops-deploy | `Dockerfile`<br>`infrastructure/api/Dockerfile`<br>`railway.toml`<br>`infrastructure/api/railway.toml`<br>`.dockerignore`<br>`.railwayignore`<br>`scripts/package_api.py`<br>`docs/runbooks/railway-backend.md`<br>`docs/product/deployment.md` | 4 | 3 | medium | M |
| `scoped-db-role-provisioning` | observability-security | `scripts/provision_railway_api.py`<br>`scripts/verify_railway_postgres.py`<br>`docs/runbooks/railway-backend.md` | 4 | 3 | medium | M |
| `vite-react-ts-toolchain-baseline` | devops-deploy | `package.json`<br>`tsconfig.json`<br>`vite.config.js`<br>`eslint.config.js`<br>`.prettierignore`<br>`index.html`<br>`scripts/render-icons.mjs` | 5 | 4 | low | S |
| `python-ruff-pytest-baseline` | testing-qa | `pyproject.toml`<br>`requirements.txt`<br>`requirements-decision-models.txt`<br>`api/tests/conftest.py` | 5 | 4 | low | S |
| `compliance-copy-registry` | content-seo-marketing | `src/copy.ts`<br>`src/SiteNotice.tsx`<br>`src/notice.css`<br>`public/about.html` | 3 | 4 | medium | S |
| `evidence-gated-claims-process` | dev-process-agents | `docs/product/acceptance-evidence.md`<br>`docs/product/pricing-evidence.md`<br>`docs/product/launch-readiness.md`<br>`docs/product/implementation-status.md` | 5 | 4 | low | S |
| `parallel-audit-and-mutation-review-protocol` | dev-process-agents | `docs/product/launch-readiness.md`<br>`docs/research/model-candidates-backtest.md` | 5 | 4 | low | S |
| `launch-and-ops-runbook-templates` | dev-process-agents | `docs/runbooks/launch.md`<br>`docs/runbooks/railway-backend.md`<br>`docs/runbooks/database-migrations.md`<br>`docs/runbooks/import-meeting.md`<br>`docs/runbooks/prospective-forecasts.md`<br>`docs/product/deployment.md` | 4 | 4 | low | S |
| `task-plan-and-status-doc-set` | dev-process-agents | `docs/plans/2026-09-14-gmblr.md`<br>`docs/product/implementation-status.md`<br>`docs/product/deployment.md`<br>`docs/product/proposed-design.md`<br>`PRODUCT.md`<br>`DESIGN.md` | 4 | 3 | low | S |

## Module notes

### fastapi-app-factory-dualstack-server

**FastAPI app factory with dual-stack server and DB URL normalisation** (database-data; reuse 5, maturity 4, coupling medium, effort M).

create_app() builds the FastAPI app around one SQLAlchemy engine: postgres:// and postgresql:// are rewritten to postgresql+psycopg://, SQLite gets PRAGMA foreign_keys=ON, a per-request Session dependency, a DB-reading /health and an engine-disposing lifespan; serve.py binds one dual-stack IPv6/IPv4 socket for Railway private networking.

- **Paths and entry points:** `api/app.py (create_app, session, health, commit)`, `api/serve.py`, `api/bootstrap.py`, `api/__init__.py`
- **Interface:** create_app(database_url=None, operator_token=None, initialize=False) -> FastAPI (app.state.engine); python -m api.serve (PORT, default 8080); python -m api.bootstrap; GET /health
- **External deps and env var names:** fastapi==0.141.1; uvicorn==0.53.0; SQLAlchemy==2.0.52; psycopg[binary]==3.3.5; env: DATABASE_URL, OPERATOR_TOKEN, PORT
- **Parameterise:** Split the 1,726-line create_app closure into APIRouters and move helpers out; make title and health 'mode' configurable; keep URL normalisation, FK pragma, session dependency, commit() IntegrityError->409 helper and the dual-stack listener as the reusable core.
- **Gotchas:** create_app raises RuntimeError when DATABASE_URL is unset (no implicit ephemeral database); initialize=True runs migrations and is for tests only (production never migrates on startup); uvicorn runs with proxy_headers=False; the listener falls back to 0.0.0.0 when the host has no dual-stack IPv6; commit() converts IntegrityError into 409 CONFLICT_REFRESH_REQUIRED.
- **Tests that exist:** api/tests/conftest.py (client fixture: SQLite file per test or random PG schema per test), api/tests/test_serving.py (IPv4 and IPv6 accept), api/tests/test_api.py (14).
- **Evidence for maturity:** Used by every API test through conftest; staging API deployed and health-checked 15 Sep 2026; IPv4/IPv6 listener test; 448 pytest functions in the repo.

### alembic-guarded-migration-runner

**Guarded programmatic Alembic runner with separate migration credentials** (database-data; reuse 5, maturity 4, coupling low, effort S).

migrate_engine(engine) runs 'alembic upgrade head' over a supplied connection in one transaction (SQLite BEGIN IMMEDIATE, PostgreSQL pg_advisory_xact_lock), refuses an unversioned schema that already holds owned tables, never seeds data, and python -m api.migrate reads MIGRATION_DATABASE_URL so the serving role never holds schema rights. Revisions are frozen snapshots independent of the ORM and only add nullable columns.

- **Paths and entry points:** `api/migrate.py`, `migrations/env.py`, `migrations/versions/0001_research.py ... 0006_horse_identity.py`, `api/tests/test_migrations.py`, `docs/runbooks/database-migrations.md`
- **Interface:** migrate_engine(engine); python -m api.migrate; migrations/env.py takes config.attributes['connection'] and raises when run any other way
- **External deps and env var names:** alembic==1.20.0; SQLAlchemy==2.0.52; env: MIGRATION_DATABASE_URL (falls back to DATABASE_URL for local use)
- **Parameterise:** Pass the owned-table set and advisory-lock key as parameters; keep env.py's connection-injection pattern; template a new-revision checklist (add nullable columns, never edit an applied revision).
- **Gotchas:** Downgrades deliberately raise on archive revisions, so rollback is a code rollback; the unversioned-schema guard keys on a hard-coded table set; the advisory lock key 714092026 is global to the app; SQLite and PostgreSQL branches differ for triggers, so both must be exercised.
- **Tests that exist:** api/tests/test_migrations.py (fresh database versioned and repeatable, legacy database not adopted, release migration uses separate credentials, schema parity), api/tests/test_postgres.py.
- **Evidence for maturity:** 7 migration tests (fresh, repeatable, cursor preserved, legacy refused, separate credentials); PostgreSQL migration and restricted-role checks passed on Railway 15 Sep 2026 and on local PG16 3 Oct 2026.

### append-only-archive-versioned-corrections

**Append-only archive tables with DB-level immutability and versioned corrections** (database-data; reuse 4, maturity 4, coupling medium, effort M).

Forecasts, race events, market books and results are insert-only: SQLite RAISE(ABORT) triggers and a PostgreSQL plpgsql reject_archive_change() trigger refuse UPDATE and DELETE, the serving role is granted no UPDATE on them, every row carries source_reference and a server-set published_at/recorded_at, and corrections are new rows (official result supersedes provisional; a provisional differing from a stored official is refused RESULT_OFFICIAL_DIFFERS).

- **Paths and entry points:** `migrations/versions/0001_research.py (reject_archive_change, triggers)`, `migrations/versions/0002_books_results.py`, `api/models.py (Forecast, MarketBook, Result, RaceEvent)`, `api/app.py (publish_forecast, record_book, record_result, _latest_results)`, `api/tests/test_books_results.py`, `api/tests/test_postgres.py`
- **Interface:** Insert-only tables + 'latest version' query (_latest_results orders by recorded_at desc, id desc); POST /operator/{forecasts,books,results} return 409 FORECAST_IMMUTABLE, BOOK_IMMUTABLE, RESULT_IMMUTABLE on replay
- **External deps and env var names:** SQLAlchemy==2.0.52; alembic==1.20.0; PostgreSQL plpgsql triggers (no extra package)
- **Parameterise:** Parameterise the table list and trigger names; extract the 'latest version per key' helper; generate the grants for the serving role from the same list; make the reason codes configurable.
- **Gotchas:** A result id hashes the placings (not the finishing times), so a rebuilt day reports 'present' and adds no times; a corrected source gets a new id; the archive migrations refuse downgrade; replayed writes are reported immutable even after the race has started; published_at is server time, so a historical cutoff never proves prospectivity.
- **Tests that exist:** api/tests/test_books_results.py (8), api/tests/test_non_runners.py (5), api/tests/test_result_timings.py (3), api/tests/test_postgres.py (immutability, ordering).
- **Evidence for maturity:** Trigger behaviour proven on PostgreSQL (test_postgres_archives_reject_update_and_delete) and SQLite; 8 books/results tests; README documents that results are append-only with official supersession.

### versioned-event-log-state-machine

**Optimistic-version status events with commit-ordered durable catch-up** (realtime-sync; reuse 4, maturity 4, coupling medium, effort M).

Operators post status events (open, delayed, started, finished, cancelled) with expected_version (optimistic concurrency), a strict transition table, strictly increasing non-future occurred_at and idempotent event ids; each event takes a sequence from a stream_cursor row incremented with UPDATE ... RETURNING so sequence order equals commit order; GET /events?after=N&limit<=500 returns next_cursor for durable catch-up (SSE still pending).

- **Paths and entry points:** `api/app.py (race_event, events, transitions table)`, `api/models.py (RaceEvent, StreamCursor, Race.state_version)`, `migrations/versions/0001_research.py (stream_cursor)`, `api/tests/test_api.py`, `api/tests/test_postgres.py`
- **Interface:** POST /operator/events {id, race_id, expected_version, status, occurred_at, source_reference, reason>=5 chars}; GET /events?after=0&limit=100; reasons STATE_VERSION_CHANGED, INVALID_STATUS_TRANSITION, FUTURE_EVENT, EVENT_TIME_NOT_INCREASING, EVENT_ID_REUSED:<fields>
- **External deps and env var names:** SQLAlchemy==2.0.52; PostgreSQL row locks
- **Parameterise:** Make entity, statuses and transition table configuration; keep the cursor-lock allocation and idempotent-replay compare; add an SSE or long-poll transport on top.
- **Gotchas:** Time alone never starts a race (only a confirmed event does); EVENT_ID_REUSED names the differing keys so importers can tell a re-timed event from a different one; a later finish event timed before the stored start is refused EVENT_TIME_NOT_INCREASING; SQLite cannot exhibit the commit-order property.
- **Tests that exist:** api/tests/test_api.py (transitions, idempotence), api/tests/test_postgres.py::test_postgres_cursor_cannot_publish_out_of_commit_order, api/tests/test_board.py::test_board_advances_only_on_confirmed_event_and_keeps_closed_race.
- **Evidence for maturity:** PostgreSQL test pauses the first insert via before_cursor_execute and proves a second writer blocks and /events never shows out-of-order commits; test_api covers transitions and idempotence; README and docs describe reconnect catch-up.

### strict-input-models-and-reason-codes

**Strict Pydantic input base, UTC normalisation and reason-code error contract** (forms-validation; reuse 4, maturity 4, coupling medium, effort S).

A StrictInput base (extra=forbid, str_strip_whitespace, every datetime converted to UTC, AwareDatetime only, allow_inf_nan=False, explicit Annotated bounds, YYYY-MM-DD-only date validator, cross-field model validators) feeds routes that answer conflicts with stable SCREAMING_SNAKE reason codes; the 422 handler strips the input echo.

- **Paths and entry points:** `api/app.py (StrictInput, HorseInput, RunnerInput, RaceInput, EventInput, ForecastInput, BookInput, ResultInput, validation_error, guard_writes)`, `api/tests/test_api.py`, `api/tests/test_horse_identity.py`
- **Interface:** class StrictInput(BaseModel); Field(min_length, max_length, ge, le, pattern); @field_validator; @model_validator(mode='after'); HTTPException(409, 'REASON_CODE')
- **External deps and env var names:** pydantic==2.13.5; fastapi==0.141.1
- **Parameterise:** Extract StrictInput, the UTC validator, the 422 handler and the reason-code convention to a shared package; keep per-entity models in the app.
- **Gotchas:** Lax Pydantic coercion reads numbers as Unix times and datetime strings as dates, so dates use a regex pre-validator; the 422 handler must drop 'input' because NaN cannot be serialised; limits are tuned to one domain (100 runners, 1 MiB body).
- **Tests that exist:** api/tests/test_api.py::test_a_short_operator_token_stops_the_api_from_starting, test_writes_are_guarded_before_any_body_is_read, api/tests/test_horse_identity.py (17), api/tests/test_runner_details.py (3).
- **Evidence for maturity:** Used by every operator write; validators exercised by 17 horse-identity tests, 14 API tests and importer tests; NaN-echo and chunked-body bugs fixed with tests.

### operator-bearer-token-guard

**Shared-secret operator bearer guard with pre-body refusal** (auth-identity; reuse 4, maturity 4, coupling low, effort S).

Write routes under /operator/ require 'Authorization: Bearer <OPERATOR_TOKEN>', compared with hmac.compare_digest in middleware before any body is read and again in a dependency; the app refuses to start with a token under 16 characters, an unset token disables writes (503 OPERATOR_ACCESS_NOT_CONFIGURED), chunked or length-less writes get 411 and bodies over 1 MiB get 413. CLI clients read the token only from OPERATOR_TOKEN.

- **Paths and entry points:** `api/app.py (guard_writes middleware, operator dependency, MIN_TOKEN_LENGTH, MAX_BODY_BYTES)`, `scripts/import_meeting.py (http_post)`, `.env.example`
- **Interface:** Header Authorization: Bearer <token>; create_app(operator_token=...); routes prefixed /operator/
- **External deps and env var names:** env: OPERATOR_TOKEN
- **Parameterise:** Make the path prefix, minimum length and body limit configuration; replace with real user auth and roles (FR12 requires role-based operator access) before any multi-operator or public use.
- **Gotchas:** Single shared secret with no rotation, expiry, per-user identity or audit trail; the check is duplicated (middleware and dependency) on purpose; a token left in shell history or a meeting file would leak, so the runbooks forbid both.
- **Tests that exist:** api/tests/test_api.py (test_operator_is_protected, test_writes_are_guarded_before_any_body_is_read, test_a_short_operator_token_stops_the_api_from_starting), api/tests/test_books_results.py (wrong bearer returns 401), api/tests/test_race_day.py (missing OPERATOR_TOKEN exits 2).
- **Evidence for maturity:** Tests for 401/503/411/413 and short-token refusal; documented operator-only exposure (API has no public domain, proxy never forwards writes); explicitly 'an initial operator boundary, not the final role-based user system'.

### etag-conditional-polling

**Content-hash ETag board with client conditional polling and settled cadence** (realtime-sync; reuse 4, maturity 4, coupling medium, effort M).

The server hashes the whole board except observed_at into an ETag and answers If-None-Match with a bodiless 304 (weak comparison, '*'); the client keeps the last body per path (max 8), sends If-None-Match, reuses the already-parsed board on 304, takes observed time from the 304's Date, applies per-request timeouts (8 s, first load 20 s), polls every 5 s while a race is still to run and every 60 s once settled, pauses on hidden tabs and reacts to online/offline.

- **Paths and entry points:** `api/app.py (meeting_board ETag, 304)`, `server.mjs (fresh, proxy 304 stamped with upstream Date)`, `src/research.ts (json, conditionalJson, heldBoards, limited, loadBoard, REQUEST_MS, FIRST_LOAD_MS)`, `src/ResearchView.tsx (poll loop, POLL_MS, SETTLED_POLL_MS, visibility/online listeners, URL sync)`
- **Interface:** GET /meetings/{id}/board with ETag/If-None-Match; client loadBoard(venue, meeting, signal, ms, together); constants POLL_MS=5000, SETTLED_POLL_MS=60000, REQUEST_MS=8000, FIRST_LOAD_MS=20000
- **External deps and env var names:** fetch/AbortController (browser); FastAPI Response/JSONResponse
- **Parameterise:** Generalise to a pollBoard(resource, parser) hook; make cadences and timeouts props; add an SSE transport later (the /events cursor is already there).
- **Gotchas:** AbortSignal.any/timeout are missing from older phone browsers so limited() hand-rolls them; the API still rebuilds the board for a 304, so the proxy must share reads; a meeting counts as settled only when every race has a result or is cancelled, not merely started.
- **Tests that exist:** src/research.test.ts, api/tests/test_recent_runs.py::test_an_unchanged_board_is_answered_with_304_and_a_change_with_the_new_board (ETag, weak match, *), scripts/verify-research.mjs (offline, reconnect, follow on/off), scripts/verify-server.mjs (304 matrix).
- **Evidence for maturity:** Documented 7 KB to 0.5 KB per poll; 600 simulated desks produced no failures; research.test.ts (61) and verify-research.mjs cover offline/reconnect, auto-follow and polling; verify-server checks 304 handling.

### strict-response-parsers

**Hand-written runtime parsers for API payloads (fail loudly on drift)** (forms-validation; reuse 4, maturity 4, coupling medium, effort S).

Zero-dependency runtime validators narrow unknown JSON into typed structures and throw on any contract drift (advice_enabled !== false, duplicate ids, more races run than declared, unknown timezone, wrong meeting or venue), so the UI never renders an unvalidated payload.

- **Paths and entry points:** `src/research.ts (object, string, integer, date, array, unique, parsePlaces, parseForecast, parseResult, parseBoard, parseScorecard, parseEvidence, parseHistory, parseMeetings, parseDetails)`, `src/research.test.ts`
- **Interface:** parseBoard(value): Board; parseMeetings; parseHistory; parseScorecard; parseEvidence; helpers object/string/integer/date/array/unique
- **External deps and env var names:** TypeScript ^6.0.2 only
- **Parameterise:** Keep the helper set and replace entity parsers; consider zod or valibot but keep the 'throw on unsupported advice policy' guard idea; generate parsers from the OpenAPI schema.
- **Gotchas:** Strictness means an additive API change that adds a required field breaks old clients (older-service fields are explicitly optional, e.g. races_cancelled); parsers also hold UI formatting helpers in the same 1,557-line file.
- **Tests that exist:** src/research.test.ts (61), scripts/verify-research.mjs.
- **Evidence for maturity:** 61 Vitest cases in research.test.ts; verify-research.mjs drives the real API through the parsers.

### row-count-keyed-lru-cache

**Per-process LRU cache invalidated by append-only table row counts** (database-data; reuse 3, maturity 3, coupling medium, effort S).

Expensive derived reports (meeting form, jockey/trainer records, venue evidence with a bootstrap) are cached per app instance in a bounded OrderedDict keyed by the query plus the row counts of the append-only input tables, so any write by any process changes the key and nothing needs explicit invalidation.

- **Paths and entry points:** `api/app.py (_FormCache, _EvidenceCache, _cached_marginals)`
- **Interface:** cache.get(db, key_parts, build) -> value
- **External deps and env var names:** stdlib collections.OrderedDict, threading.Lock, functools.lru_cache
- **Parameterise:** Turn into a reusable class taking a list of count-queries; only valid for insert-only tables.
- **Gotchas:** Wrong for tables that allow UPDATE or DELETE (count unchanged, content changed); per-process only, so multiple API replicas each recompute; unbounded query cardinality is limited only by size=16 or 32.
- **Tests that exist:** Indirectly via api/tests/test_evidence.py (7), test_recent_runs.py (4) and test_board.py (4).
- **Evidence for maturity:** Docs report a local rehearsal: board about 40 ms warm and evidence about 10 ms cached; relies on append-only invariants that triggers enforce.

### entity-identity-reconciliation-provenance

**Identity-by-name registry with fill-only enrichment, conflict surfacing and private identifiers** (database-data; reuse 3, maturity 4, coupling high, effort M).

A registry entity keyed by a name-derived id gains published identity (microchips, foaling date, colour, sire, dam, former names) only by fill-if-empty writes, each cited in identity_references; a different value is a 409 IDENTITY_CONFLICT that writes nothing, a shared identifier on another id is stored and flagged for review but never merged, and microchips never appear in any public response or public text field.

- **Paths and entry points:** `api/app.py (HorseInput, import_horse, _identity_changes, _microchips_held_elsewhere, _identity_entry, _public_horse, name_key)`, `migrations/versions/0006_horse_identity.py`, `api/models.py (Horse)`, `api/tests/test_horse_identity.py`, `docs/runbooks/import-meeting.md`
- **Interface:** POST /operator/horses -> 201 created | 200 {identity_added[]} | 409 IDENTITY_ALREADY_EXISTS | 409 IDENTITY_CONFLICT: <fields>; response may list microchips_shared_with; GET /horses, /horses/{id} omit microchips
- **External deps and env var names:** pydantic==2.13.5; SQLAlchemy==2.0.52
- **Parameterise:** Replace the horse-specific field set with a configurable 'identity fields' list, keep the cite-every-write, fill-only, conflict-never-overwrites and private-identifier rules, add a correction/merge workflow.
- **Gotchas:** Name-keyed ids collide for namesakes and split on renames; sire/dam compare ignoring case and a '(IRE)' country suffix; any 15-digit run in a public text field is rejected, including the horse's own stored chips; there is no correction endpoint so a stored value stands and the conflict recurs on every import.
- **Tests that exist:** api/tests/test_horse_identity.py (17), api/tests/test_postgres.py (concurrent identity writes, shared-microchip detection).
- **Evidence for maturity:** 17 identity tests including concurrent writes on PostgreSQL; runbook with a review procedure; real import of 328 horses; no correction endpoint yet.

### idempotent-bulk-importer-cli

**Idempotent dependency-ordered bulk importer with 0/1/2 exit codes** (scraping-ingestion; reuse 4, maturity 4, coupling medium, effort M).

import_meeting(payload, post) posts horses, races, books, events and results in dependency order through the operator API, treats known 409 codes as 'present' so reruns are safe, reports created/present counts, lists review items without stopping, supports --dry-run, reads the token only from OPERATOR_TOKEN, and exits 0 (done), 1 (done but needs review) or 2 (stopped).

- **Paths and entry points:** `scripts/import_meeting.py`, `api/tests/test_import_meeting.py`, `docs/runbooks/import-meeting.md`
- **Interface:** python scripts/import_meeting.py FILE --api URL [--dry-run]; import_meeting(payload, post) -> report dict; Post = Callable[[path, row], (status, body)]
- **External deps and env var names:** stdlib urllib/http.client; env: OPERATOR_TOKEN
- **Parameterise:** Make SECTIONS (endpoint, 'present' codes) configuration, keep the injected post() seam for tests, reuse the exit-code convention for every operator CLI.
- **Gotchas:** Order matters (later sections reference earlier ones); an identity conflict is the only rejection that does not stop the run; token must never be in the file; the summary text and review guide reference domain concepts.
- **Tests that exist:** api/tests/test_import_meeting.py (17), api/tests/test_race_day.py (14).
- **Evidence for maturity:** 17 importer tests; used to import 328 horses, 34 races and 34 results from five real meetings into a local database; runbook documents every refusal.

### paced-fetcher-evidence-cache

**Polite serial fetcher with content-hashed evidence cache** (scraping-ingestion; reuse 4, maturity 4, coupling low, effort S).

Fetcher issues serial GETs with a pause (default 2 s), identifying User-Agent, 30 s timeout and 3 attempts with 2.0*2^n backoff retrying only 5xx, connection errors, timeouts and truncated bodies (never 4xx); Cache stores each page under its sha256 with url, first-seen and last-checked times, keeps superseded versions beside the new one and supports --offline rebuilds, so every imported record traces to retained evidence.

- **Paths and entry points:** `scripts/fetch_mysore.py (Fetcher, Cache, load_page, fetch_day, KEPT_* notes)`, `api/tests/test_fetch_mysore.py`
- **Interface:** Fetcher(delay, attempts, sleep, opener)(url) -> str; Cache(root).read/store(route, url, text, now, kept, keep_versions); load_page(route, cache, fetch|None, now)
- **External deps and env var names:** stdlib urllib, hashlib, json
- **Parameterise:** Extract Fetcher and Cache with a configurable User-Agent and base URL; keep sha256/first-seen semantics and --offline.
- **Gotchas:** The cache can store only the lines actually used (kept) with the full-file hash, to avoid retaining personal data; cache folders carry microchips and must stay out of git and Docker; first-seen time is preserved when identical content is refetched.
- **Tests that exist:** api/tests/test_fetch_mysore.py (47: parsing, cache, retry, offline, backfill).
- **Evidence for maturity:** 47 adapter tests with fictional fixtures; 76 real race days fetched and rebuilt offline; documented cache semantics.

### source-rights-register-authorisation-gate

**Source-rights register and refuse-without-authorisation ingestion gate** (scraping-ingestion; reuse 4, maturity 3, coupling low, effort S).

A register of every data source (access method, fields, retention and redistribution rights, owner, status) plus a draft permission-request letter, enforced in code: the adapter refuses to write any file unless --authorisation names the permission, records that reference in the output note, and the register distinguishes an operator attestation from written permission.

- **Paths and entry points:** `docs/product/source-register.md`, `docs/product/source-permission-request.md`, `docs/runbooks/mysore-race-club.md`, `scripts/fetch_mysore.py (--authorisation)`
- **Interface:** --authorisation '<reference>' required by fetch_mysore.py, race_day.py; register table columns: Source, Access method, Fields, Update frequency, Retention rights, Redistribution rights, Contact owner, Status
- **External deps and env var names:** none (documents plus an argparse flag)
- **Parameterise:** Lift the register and letter into a Foundry template; make the gate a shared CLI helper.
- **Gotchas:** An attestation is not a permission and the docs say the assistant never verified the reply; ToS can forbid copying while a page is public; microchips and personal data need minimisation.
- **Tests that exist:** api/tests/test_fetch_mysore.py (authorisation refusal).
- **Evidence for maturity:** Used for five fetches and 76 backfilled days; only an operator attestation is on file, so launch is documented as blocked on written permission.

### mysore-race-club-adapters

**Mysore Race Club card, result, programme and results-text adapters** (domain-vertical; reuse 1, maturity 4, coupling high, effort L).

Parsers that turn the club's HTML pages and three layouts of official text files into meeting JSON (card, placings, times, identity, closing odds), refusing to guess: anything irregular is recorded under 'problems' or fails the build, unrecorded starts are resolved only from exactly aligned official files, and resolved versions carry forward across rebuilds.

- **Paths and entry points:** `scripts/fetch_mysore.py (build_meeting, parse_card, parse_results, programme_*, identities_to_attach, backfill)`, `scripts/mrc_release.py`, `scripts/resolve_starts.py`, `scripts/history_carry.py`, `api/tests/test_mrc_release.py`, `api/tests/test_resolve_starts.py`
- **Interface:** python scripts/fetch_mysore.py DATE --authorisation REF [--programme] [--times ...]; scripts/mrc_release.py FILE; scripts/resolve_starts.py --results DIR --history DIR
- **External deps and env var names:** stdlib re, html, urllib
- **Parameterise:** Only the 'refuse, record problems, never repair; strict alignment before trusting a second source' pattern generalises; the parsers are bound to one site's markup.
- **Gotchas:** Page markup changes break parsers by design ('Unrecognised ...' means fix the parser, never the data); page times differed from the programme in 63 of 83 races; the club may re-upload files so conflicts must be quarantined.
- **Tests that exist:** api/tests/test_fetch_mysore.py (47), test_mrc_release.py (58), test_resolve_starts.py (10).
- **Evidence for maturity:** 58 + 47 + 10 tests with fictional fixtures; run on 76 real race days (538 races); every runner identity re-read from kept lines.

### race-day-operator-workflow

**Race-day operator workflow (before/after commands, book keying, forecast publishing)** (domain-vertical; reuse 1, maturity 4, coupling high, effort L).

Two commands run a race day (before: fetch card, import, publish immutable forecasts for races still to run, list books to key; after: results, history, scorecard, evidence), plus an interactive odds-keying CLI that parses fractional/decimal prices, shows overround and Shin chances, and posts only on confirmation and only before the off.

- **Paths and entry points:** `scripts/race_day.py`, `scripts/key_book.py`, `scripts/publish_forecasts.py`, `api/tests/test_race_day.py`, `api/tests/test_key_book.py`, `api/tests/test_publish_forecasts.py`, `docs/runbooks/prospective-forecasts.md`
- **Interface:** race_day.py before|after DATE --history DIR --authorisation REF --api URL [--programme|--times] [--dry-run]; key_book.py --race ID --bookmaker NAME [--prices ...]; publish_forecasts.py --history DIR --meeting FILE
- **External deps and env var names:** stdlib argparse, urllib; env: OPERATOR_TOKEN
- **Parameterise:** Domain-bound; reusable ideas are the dry-run flag, confirm-before-post, exit-code convention and 'refuse anything not prospective'.
- **Gotchas:** A forecast is refused when its race's scheduled time has passed or history includes the meeting day; books must price every declared runner; prices summing under 100% are refused.
- **Tests that exist:** api/tests/test_race_day.py (14), test_key_book.py (9), test_publish_forecasts.py (17).
- **Evidence for maturity:** 14 + 9 + 17 tests; runbook with failure semantics; rehearsed by replaying 73 cached days; no live meeting yet.

### hardened-node-static-server

**Zero-dependency hardened Node static server with health, ready and graceful shutdown** (devops-deploy; reuse 5, maturity 4, coupling low, effort M).

A single-file Node server that serves a Vite dist/ with per-content ETags and Last-Modified (304s), immutable caching only for hashed /assets, brotli/gzip compression done once per content off the event loop, a CSP that allows inline <style> only by sha256, HSTS, nosniff, Permissions-Policy and cross-origin policies, path-traversal and dotfile guards, a custom 404/405, /health (free) and /ready (asks the API), and SIGTERM drain with a 10 s force exit.

- **Paths and entry points:** `server.mjs (static serving, headers, CSP, compression, health/ready, shutdown)`, `Dockerfile`, `railway.toml`, `scripts/verify-server.mjs`
- **Interface:** node server.mjs; GET /health, /ready; static routes with aliases / and /about; env API_ORIGIN, CONTACT_EMAIL, PUBLIC_ORIGIN, PORT
- **External deps and env var names:** node >=22.12 <23 (built-ins only); env: PORT, API_ORIGIN, CONTACT_EMAIL, PUBLIC_ORIGIN
- **Parameterise:** Split into modules (static, headers, compression, proxy, pages); read allowed routes, CSP sources and aliases from config; keep Brotli level 9 and compress-once design.
- **Gotchas:** Brotli 11 stalls the loop; the 404 and error pages need their own CSP; HSTS is sent unconditionally so DNS must not point at it before TLS works; hashed-asset detection is by path prefix /assets/; request logging skips health and successful non-HTML responses.
- **Tests that exist:** scripts/verify-server.mjs (35 checks: headers, CSP hash, ETag/304, compression, proxy, 404/405, about/robots/sitemap/security.txt, logging, crash and SIGTERM).
- **Evidence for maturity:** 35 checks in verify-server.mjs including a real-Chromium part; audited by seven reviewers and re-checked; deployed to Railway staging; never in production.

### read-only-api-proxy-coalescing

**Read-only same-origin API proxy with allowlist, query-stripping and shared upstream reads** (observability-security; reuse 4, maturity 4, coupling medium, effort S).

A backend-for-frontend proxy forwarding only GETs on an allowlisted path prefix with an allowlisted query per route, refusing encoded slashes/dots/NUL, never forwarding cookies or client headers, sharing one upstream read between identical concurrent requests for 1.5 s, capping uncached reads at 8 (503 + Retry-After), keeping only small complete JSON 200s, answering matching If-None-Match itself, and turning upstream 5xx/redirects/non-JSON into safe 502/404.

- **Paths and entry points:** `server.mjs (proxy, readUpstream, allowedQuery, keepable, QUERY_NAMES, SHARE_* and UPSTREAM_* constants)`, `scripts/verify-server.mjs`
- **Interface:** inline path test /^\/api\/(meetings|races|horses|venues)(\/|$)/ (server.mjs near line 416); QUERY_NAMES table (route regex -> permitted query names); SHARE_MS=1500, SHARE_ENTRIES=100, SHARE_BYTES=200 KiB, UPSTREAM_MS=7000, UPSTREAM_CONCURRENCY=8
- **External deps and env var names:** node built-ins; env: API_ORIGIN
- **Parameterise:** Make the allowlist, query names and limits configuration; export as a createProxy(options) module.
- **Gotchas:** Test the exact encoded path that is forwarded; strip unknown query names or ?cb=N defeats the share; a reader that disconnects aborts the shared read only when nobody else waits; do not cache replies that Vary on anything but Accept/Accept-Encoding.
- **Tests that exist:** scripts/verify-server.mjs (proxy checks: shell routes, 304 stamping, shared read window, concurrency, redirects, failures never kept, no-store honoured, abort on leave).
- **Evidence for maturity:** Ten or more dedicated checks in verify-server.mjs (coalescing, busy 503, redirect, abort-on-leave, no-leak); 600 simulated desks.

### operator-settings-templated-public-pages

**Operator-settings templated public pages that vanish when unset** (content-seo-marketing; reuse 4, maturity 4, coupling low, effort S).

Public SEO and trust files (canonical/og tags, about page, robots Sitemap line, sitemap.xml, RFC 9116 security.txt with a rolling Expires) are templated from validated env settings CONTACT_EMAIL and PUBLIC_ORIGIN using <!--name-->...<!--/name--> blocks; a missing or invalid setting removes the block or answers 404 rather than guessing, values are HTML-escaped and never logged.

- **Paths and entry points:** `server.mjs (optional, fill, escapeHtml, rendered, aliases)`, `index.html (<!--origin--> blocks)`, `public/about.html`, `public/robots.txt`, `public/sitemap.xml`, `public/.well-known/security.txt`, `scripts/verify-server.mjs`
- **Interface:** fill(text, name, value); optional(name, validator); rendered{} map of path -> renderer returning text or null (404)
- **External deps and env var names:** env: CONTACT_EMAIL, PUBLIC_ORIGIN
- **Parameterise:** Move the template map into config, add more settings (brand name, social handles) and a build-time prerender option.
- **Gotchas:** Replacement patterns in values must not be interpreted (use function replacers); security.txt expiry is computed per request (364 days); the code carries no domain or address of its own.
- **Tests that exist:** scripts/verify-server.mjs (settings used, settings absent, invalid settings ignored, text insertion safe, no e-mail in served files).
- **Evidence for maturity:** Five dedicated checks (set, unset, invalid, replacement-pattern-safe, no embedded e-mail); documented in launch runbook.

### redacted-json-logging-graceful-shutdown

**Redacted JSON-line logging with crash and drain semantics** (observability-security; reuse 4, maturity 4, coupling low, effort S).

One JSON line per page or error (t, level, event, method, path without query, status, ms), never addresses, headers, query strings or tokens; exceptions log only error.name; health checks and successful non-HTML responses are silent; uncaught errors log and exit 1; SIGTERM stops accepting and exits 0 after drain with a 10 s force exit.

- **Paths and entry points:** `server.mjs (log, finish handler, uncaughtException/unhandledRejection, SIGTERM/SIGINT)`, `scripts/verify-server.mjs`
- **Interface:** log(level, event, fields); process.on('SIGTERM'|'uncaughtException'|'unhandledRejection')
- **External deps and env var names:** node built-ins
- **Parameterise:** Add request ids, a log level env var, and optional shipping to a log provider; add the same pattern for the Python API (which has no structured logging).
- **Gotchas:** Needs RAILWAY_DEPLOYMENT_DRAINING_SECONDS >= 10 on Railway; the API side logs nothing custom and no error tracker exists.
- **Tests that exist:** scripts/verify-server.mjs (logs are JSON lines without addresses; crash logged and fails; SIGTERM drains).
- **Evidence for maturity:** Two dedicated checks (log hygiene, crash and SIGTERM); documented lesson on message leakage.

### pwa-service-worker-app-shell

**Offline-first PWA shell with safe versioned service worker** (app-shell-desktop-mobile; reuse 5, maturity 4, coupling medium, effort M).

A build-versioned service worker precaches the shell named by Vite's manifest (page, entry, first view) and fetches the rest later, never stores HTML as a script, commits the page last and prunes after success, serves the cached shell when the network is slow (3 s), fails or 5xxs, never caches /api, posts a 'gmblr-update' message on new builds, plus an installable manifest, rendered icons and a load-error boundary.

- **Paths and entry points:** `public/sw.js`, `public/manifest.webmanifest`, `src/main.tsx (registration, LoadBoundary, Suspense fallback)`, `server.mjs (__BUILD__ substitution via buildId)`, `vite.config.js (build.manifest)`, `scripts/render-icons.mjs`, `scripts/verify-server.mjs (part 2, real Chromium)`
- **Interface:** Registers /sw.js in production on load; constants FIRST_VIEW, PAGES, SLOW_MS=3000, LATER_MS=5000, PREFIX; message {type:'gmblr-update', build}
- **External deps and env var names:** vite ^8.3.0 manifest; playwright (checks); browser Cache API/ServiceWorker
- **Parameterise:** Parameterise FIRST_VIEW, PAGES map, cache prefix and slow threshold; add an in-app 'new version, reload' bar; add a data-saver option.
- **Gotchas:** A captive portal returns HTML for every URL; skipWaiting is safe only after the new cache is complete; an open tab keeps old scripts after a deploy; the Kannada font is fetched in the background (56 KB); no install hint for iOS/Android.
- **Tests that exist:** scripts/verify-server.mjs part 2 (service worker behaviours in Chromium); three SW internals (rollback of failed refresh, data-saver guard, same-tag shortcut) are noted as uncovered.
- **Evidence for maturity:** Real-Chromium checks for warm cache, stalled origin, 502, offline, new deploy, failed deploy, failed font and 404 navigation; installable per Chrome audit; real iOS/Android not tested.

### speech-and-preferences-kit

**Browser speech planner and storage-safe preferences** (ui-component; reuse 3, maturity 4, coupling low, effort S).

planSpeech() picks text, language and a fallback flag (Kannada only spoken by a Kannada voice with Kannada script), speakText() loads voices with a timeout, cancels stale utterances by token and reports no-voice/unavailable outcomes; savedPreferences() reads language and large-text flags from storage defensively.

- **Paths and entry points:** `src/speech.ts`, `src/speech.test.ts`, `src/preferences.ts`
- **Interface:** planSpeech(language, english, kannada?) -> {text, lang, englishFallback}; speakText(text, lang, onSpeaking, onError) -> Promise<'spoken'|'unavailable'|'no-voice'>; stopSpeech(); savedPreferences(read?)
- **External deps and env var names:** Web Speech API (speechSynthesis)
- **Parameterise:** Replace language codes and rate with options; keep the token-cancel pattern and the 'never hand English words to a Kannada voice' guard.
- **Gotchas:** voiceschanged may never fire (2 s timeout); canceled/interrupted errors are not failures; storage can be blocked so reads must not throw.
- **Tests that exist:** src/speech.test.ts (9), scripts/verify-browser.mjs.
- **Evidence for maturity:** 9 Vitest cases; verify-browser.mjs checks speech and focus behaviour; Kannada wording unreviewed.

### deterministic-narration-guardrail

**Template-only narration and advice-disabled flags (LLM never writes user-facing facts)** (ai-llm; reuse 3, maturity 4, coupling medium, effort S).

A fixed-template spoken summary is built only from the validated payload (identity, result, caveats, 'no stake recommendation exists'), every API response carries advice_enabled=false and forecast payloads carry model_status, and the clients reject a payload that does not, encoding the PRD rule that a language model may not author probabilities, amounts, official status or freshness.

- **Paths and entry points:** `src/research.ts (describeRace, spokenStatus, spokenDay, spokenTime, spokenOrdinal)`, `api/app.py (advice_enabled false and model_status 'unvalidated_research' on every payload)`, `docs/runbooks/decision-models.md`
- **Interface:** describeRace(race, ctx) -> string; payload flags advice_enabled:false, model_status:'unvalidated_research'
- **External deps and env var names:** none
- **Parameterise:** Generalise to a 'claims policy' flag set per payload and a template library; reuse for any LLM-adjacent app where facts must stay deterministic.
- **Gotchas:** Wording is domain-specific and English only; Kannada summary is shorter and awaits review; this is a policy pattern, not an LLM integration.
- **Tests that exist:** src/research.test.ts (describeRace cases), api tests asserting advice_enabled false.
- **Evidence for maturity:** Used on the default desk; parser tests reject unsupported advice policy; no LLM is present in production code.

### typed-decision-model-client

**Typed-decision model client with schema-validated answers (Jev hosted, Laya local)** (ai-llm; reuse 3, maturity 3, coupling low, effort S).

NoulQuestion/ChoiceQuestion/ScoreQuestion dataclasses, a DecisionModel Protocol, JevClient (stdlib urllib POST with bearer key from JEV_API_KEY, 429/529 exponential backoff, injectable opener and sleep) and LayaClient (lazy import of the optional laya package, injectable runner), and parse_answers() that validates every response against the question set; shipped as unevaluated feature extraction with an explicit evaluation gate.

- **Paths and entry points:** `integrations/decision_models.py`, `integrations/tests/test_decision_models.py`, `docs/runbooks/decision-models.md`, `requirements-decision-models.txt`
- **Interface:** JevClient(api_key=None, model='jev-latest', base_url=..., timeout=30, max_attempts=4).predict(state, questions); LayaClient(model, runner=None).predict(...); parse_answers(raw, questions); race_note_questions()
- **External deps and env var names:** laya==0.3.20 (optional, requirements-decision-models.txt); TypeSafe Jev HTTP API; env: JEV_API_KEY
- **Parameterise:** Swap the question set; keep the validate-or-raise parser and injected seams; add provider adapters (Anthropic/OpenAI) behind the same Protocol with cost metering.
- **Gotchas:** Each Jev call costs money (published $0.042 per million input tokens) and nothing meters it; Laya pulls torch and transformers and hundreds of MB; neither is evaluated on any data.
- **Tests that exist:** integrations/tests/test_decision_models.py (13).
- **Evidence for maturity:** 13 hermetic tests (no network, no model load); no live Jev call or Laya inference was ever run; decision-models runbook states it is infrastructure only.

### grouped-forecast-evaluation-calibration

**Grouped probabilistic-forecast scoring, meeting-block bootstrap and temperature calibration** (analytics-reporting; reuse 3, maturity 4, coupling low, effort S).

Race-weighted log loss and Brier with skill against a uniform baseline, a seeded paired meeting-block percentile bootstrap, per-segment reports, coverage accounting that forces scored + excluded = eligible, cutoff validation, golden-section temperature scaling, equal-mass reliability bins, ECE and the exact Murphy decomposition.

- **Paths and entry points:** `engine/evaluation.py`, `engine/calibration.py`, `engine/tests/test_evaluation.py`, `engine/tests/test_calibration.py`
- **Interface:** evaluate(rows), compare_by_meeting(a, b, repetitions=2000, seed=42), meeting_block_bootstrap(blocks), by_segment(rows, key), coverage(eligible, scored, excluded), validate_cutoff(...), fit_temperature(scored_races), reliability(rows, bins)
- **External deps and env var names:** stdlib only
- **Parameterise:** Rename ForecastResult/meeting to generic (group, block) fields; keep seeds and the 'do not report zero loss' guards; useful for any grouped prediction or A/B comparison with clustered errors.
- **Gotchas:** Intervals are unreliable under roughly 30 blocks and nothing here judges sample adequacy; log loss clips at 1e-15; temperature scaling cannot fix mis-ranking.
- **Tests that exist:** engine/tests/test_evaluation.py (30), engine/tests/test_calibration.py (17), engine/tests/test_engine.py (18).
- **Evidence for maturity:** 30 + 17 unit tests; used in the API scorecard and evidence endpoints and in a 392-race walk-forward; independent reviewers re-ran numbers and reproduced them.

### conditional-logit-fitter

**Ridge-regularised conditional logit by Newton-Raphson (stdlib)** (analytics-reporting; reuse 2, maturity 4, coupling low, effort S).

fit_conditional_logit() maximises the ridge-penalised multinomial/conditional logit likelihood over groups by damped Newton with Cholesky solves and step-halving, reports convergence, gradient norm and asymptotic standard errors, and never raises on non-convergence (callers must refuse to publish).

- **Paths and entry points:** `engine/model.py`, `engine/tests/test_model.py`
- **Interface:** RaceObservation(features, winner); fit_conditional_logit(races, ridge=0, max_iterations=200, tolerance=1e-9) -> Fit; predict(weights, features); log_likelihood(...)
- **External deps and env var names:** stdlib only
- **Parameterise:** Rename to generic choice-set observations; worth keeping as a no-numpy fallback; otherwise use statsmodels/scikit-learn.
- **Gotchas:** Pure-Python O(n d^2) per iteration; standard errors assume correct specification; non-converged fits must not be used.
- **Tests that exist:** engine/tests/test_model.py (20).
- **Evidence for maturity:** 20 unit tests; fitted in the walk-forward over 76 race days.

### as-of-feature-builder-no-leakage

**As-of (strictly earlier day) feature builder** (domain-vertical; reuse 2, maturity 3, coupling high, effort M).

Builds per-runner features for a day only from races on strictly earlier days (state updated after the whole day is described), with declared-field vs starters handling so a prospective forecast and a walk-forward score are identical, shrunk jockey/trainer win rates and relative weight/draw/rating/age.

- **Paths and entry points:** `engine/features.py`, `engine/tests/test_features.py`
- **Interface:** as_of_features(races, ...); FEATURE_NAMES; Starter, RaceRecord(declared(), scorable, winner)
- **External deps and env var names:** stdlib only
- **Parameterise:** Keep the day-grouped as-of pattern and 'declared()' view; replace feature definitions per domain.
- **Gotchas:** Leakage hides in the field definition (withdrawn runners) as much as in the timestamps; features outside the corpus are unknown and not imputed.
- **Tests that exist:** engine/tests/test_features.py (6), api/tests/test_publish_forecasts.py (pins identical probabilities).
- **Evidence for maturity:** 6 tests, a pinned equality test between publisher and walk-forward probabilities; backtest reviewers recomputed forecasts from data truncated before the day.

### walk-forward-prospective-evidence-pipeline

**Walk-forward evaluation, immutable prospective forecasts and evidence-gate report** (analytics-reporting; reuse 3, maturity 4, coupling high, effort L).

A pipeline that fits only on earlier days, calibrates on earlier out-of-sample predictions, scores against uniform and a closing market with paired block bootstrap, publishes immutable forecasts before each race, and exposes /meetings/{id}/scorecard and /venues/{venue}/evidence whose gate status (insufficient_evidence, criteria_met_pending_review, criteria_not_met) restates pre-registered floors without enabling advice.

- **Paths and entry points:** `scripts/evaluate_model.py`, `scripts/publish_forecasts.py`, `api/app.py (_scorecard, _evidence, meeting_scorecard, venue_evidence)`, `api/tests/test_evaluate_model.py`, `api/tests/test_publish_forecasts.py`, `api/tests/test_evidence.py`, `docs/runbooks/prospective-forecasts.md`, `docs/research/*.md`
- **Interface:** python scripts/evaluate_model.py HISTORY_DIR [--closing-odds DIR] --out report.json; python scripts/publish_forecasts.py --history DIR --meeting FILE --api URL; GET /meetings/{id}/scorecard; GET /venues/{venue}/evidence?model=&baseline=&max_gap_minutes=
- **External deps and env var names:** stdlib engine; env: OPERATOR_TOKEN
- **Parameterise:** Extract the 'pre-registered gate + prospective archive + paired block bootstrap' pattern for any model-claims product (fraud, ranking, forecasting); keep model, baseline, window and floors as config.
- **Gotchas:** Windows must be fixed before the trial; matched baselines captured after the model cutoff favour the market; the holdout is spent after one look; the doubtful-book artefact (+11.9%) came from priced withdrawn runners.
- **Tests that exist:** api/tests/test_evaluate_model.py (14), test_publish_forecasts.py (17), test_evidence.py (7), test_meetings.py (10).
- **Evidence for maturity:** 14 + 17 + 7 tests; results reproducible from a documented command; 76-day corpus; independent backtest of eight methods with a pre-registered adoption rule; rehearsed on 73 days, not yet live.

### odds-and-place-probability-math

**Odds margin removal and Plackett-Luce place marginals (stdlib)** (domain-vertical; reuse 2, maturity 4, coupling low, effort S).

Stable softmax/log-softmax, proportional, power and Shin (Jullien-Salanie closed form) overround removal, Harville/Lo-Bacon-Shone top-K marginals, log-linear pooling and ensemble sensitivity, all with strict input validation and explicit 'not a validated model' docstrings.

- **Paths and entry points:** `engine/probability.py`, `engine/tests/test_probability.py`
- **Interface:** softmax, log_softmax, market_baseline, power_baseline, shin_baseline, shin_insider_fraction, overround, top_k_marginals(win, k<=3), discounted_top_k_marginals, log_linear_pool, sensitivity
- **External deps and env var names:** stdlib only
- **Parameterise:** Only useful to odds/betting or choice-model apps; keep as a stdlib math module.
- **Gotchas:** Supports only top 1-3 paid places; zero-strength runners are rejected for finishing-order models; margin-model choice must be tested per market.
- **Tests that exist:** engine/tests/test_probability.py (36).
- **Evidence for maturity:** 36 tests with enumerated examples; used by the API board, book archiving and walk-forward; Harville place chances kept after fitted discounts underperformed.

### exact-money-settlement-kelly

**Exact-paise settlement, fractional odds parsing and capped Kelly staking (Python and TS parity)** (payments-billing; reuse 2, maturity 4, coupling medium, effort M).

Money as integer paise and odds as Fraction/BigInt, returns floored to paise identically in Python and TypeScript, dead-heat and deduction settlement, unknown terms blocking settlement, isolated fractional Kelly with caps, paper-trial reporting with drawdown, price stress and a meeting-block interval, and evidence floors.

- **Paths and entry points:** `engine/betting.py`, `engine/tests/test_betting.py`, `src/domain.ts (totalReturn, fromDecimalPrice, decimalOdds, matchingChance)`, `src/domain.test.ts`
- **Interface:** parse_fractional, decimal_price, breakeven_probability, Bet, Outcome, settle(bet, outcome), kelly_fraction, fractional_stake, paper_trial(bets, stress, repetitions, seed); TS totalReturn(paise, text)
- **External deps and env var names:** stdlib fractions; TypeScript BigInt
- **Parameterise:** Extract the integer-minor-units + floor-rounding + parity-test pattern for any billing or ledger module; drop betting specifics.
- **Gotchas:** Each-way, tote, refund and commission rules are not modelled; Python and TS regexes must agree (BOM handled); unknown place terms raise PLACE_TERMS_UNKNOWN.
- **Tests that exist:** engine/tests/test_betting.py (35), src/domain.test.ts (11).
- **Evidence for maturity:** 35 + 11 tests including a PRD worked example; never connected to real money, advice disabled.

### quote-eligibility-gate

**Reason-coded eligibility gate with TTL (stale/wrong-race/offline quote rejection)** (domain-vertical; reuse 2, maturity 4, coupling high, effort S).

A pure function returns the first blocking reason (OFFLINE, WRONG_RACE, RACE_STARTED, STATUS_UNCONFIRMED, FIELD_CHANGED, RUNNER_WITHDRAWN, QUOTE_UNCONFIRMED, CAPTURE_TIME_INVALID, QUOTE_STALE, PLACE_TERMS_UNKNOWN) or null, with a TTL of 60 s within 5 minutes of the start and 180 s otherwise, mirroring the API's version checks.

- **Paths and entry points:** `src/domain.ts (eligibility, activeRace, Quote, RaceContext)`, `src/domain.test.ts`
- **Interface:** eligibility(quote, context): string | null; activeRace(races)
- **External deps and env var names:** none
- **Parameterise:** Generalise to a configurable ordered rule list producing reason codes; reusable for any time-sensitive quote, offer or reservation.
- **Gotchas:** Order of checks is the contract; reason codes map to reviewed spoken wording in the PRD.
- **Tests that exist:** src/domain.test.ts (11).
- **Evidence for maturity:** Covered by 11 Vitest cases with boundary tests; used only by the demo's practice flow.

### dual-database-pytest-matrix

**SQLite-by-default, PostgreSQL-per-schema pytest matrix** (testing-qa; reuse 5, maturity 4, coupling low, effort S).

One client fixture runs each API test on its own SQLite file by default or, with GMBLR_TEST_ALL_ON_POSTGRES=1 and GMBLR_TEST_DATABASE_URL (database name must end _test), in a random schema dropped afterwards; the fixture fails rather than silently falling back; dedicated PG tests prove commit ordering, immutability triggers and concurrent identity writes.

- **Paths and entry points:** `api/tests/conftest.py`, `api/tests/test_postgres.py`, `.github/workflows/verify.yml (postgres job)`, `scripts/verify_railway_postgres.py`
- **Interface:** pytest api/tests -q; GMBLR_TEST_ALL_ON_POSTGRES=1 GMBLR_TEST_DATABASE_URL=postgresql+psycopg://.../x_test pytest api/tests
- **External deps and env var names:** pytest==9.1.1; psycopg; env: GMBLR_TEST_DATABASE_URL, GMBLR_TEST_ALL_ON_POSTGRES
- **Parameterise:** Rename env vars and the schema prefix; reuse the fixture unchanged for any SQLAlchemy app.
- **Gotchas:** A skipped PG test is not PG evidence; the guard refuses databases not ending in _test; SQLite-only concurrency tests need explicit skips.
- **Tests that exist:** api/tests/test_postgres.py (4), conftest fixture used by 20+ test modules.
- **Evidence for maturity:** All 329 API tests passed on PostgreSQL 16 on 3 Oct 2026 (one SQLite-only test skips); two PG tests passed on Railway 15 Sep 2026.

### playwright-disposable-stack-e2e

**Disposable loopback stack Playwright e2e with axe and phone matrix** (testing-qa; reuse 4, maturity 4, coupling medium, effort M).

Spawns a seeded SQLite API fixture and the production web server on free ports, drives real Chromium at desktop and phone sizes with axe accessibility, offline/reconnect, auto-follow and empty-meeting states, captures screenshots/reports and cleans up its own processes; a hosted variant checks a live HTTPS origin.

- **Paths and entry points:** `scripts/verify-research.mjs`, `scripts/verify-browser.mjs`, `scripts/verify-hosted.mjs`, `api/tests/serve_browser_fixture.py`
- **Interface:** npm run test:research | test:browser; node scripts/verify-hosted.mjs https://origin
- **External deps and env var names:** @playwright/test ^1.63.0; @axe-core/playwright ^4.13.0; env: GMBLR_PYTHON, GMBLR_URL, GMBLR_CAPTURE, GMBLR_VERIFY_API_PORT, GMBLR_VERIFY_WEB_PORT
- **Parameterise:** Parameterise fixtures and the app's selectors; keep dynamic dates and process cleanup.
- **Gotchas:** Fixed dates rot (current card = now + 2 days); real iOS and Android devices were not tested; the fixture API must be loopback only and must never seed production.
- **Tests that exist:** scripts/verify-research.mjs (1,490 lines), verify-browser.mjs (992), verify-hosted.mjs.
- **Evidence for maturity:** Documented 44 demo screens with 0 axe violations; desk browser suite passes locally; CI cannot run it (billing).

### node-server-sw-verification-suite

**Custom check harness for the Node server and service worker** (testing-qa; reuse 4, maturity 4, coupling medium, effort M).

A 2,013-line harness boots server.mjs against a stub race service and a throwaway dist and asserts headers, CSP hashes, caching, 304s, compression, proxy behaviours, settings pages, logging, shutdown, then real-Chromium service-worker scenarios; supports GMBLR_FROM, GMBLR_KEEP_GOING, GMBLR_SKIP_BROWSER and testing older server versions.

- **Paths and entry points:** `scripts/verify-server.mjs`
- **Interface:** npm run test:server
- **External deps and env var names:** node built-ins; @playwright/test ^1.63.0; env: GMBLR_SERVER, GMBLR_PUBLIC, GMBLR_KEEP_GOING, GMBLR_FROM, GMBLR_SKIP_BROWSER, GMBLR_DEBUG
- **Parameterise:** Lift the check() runner and stub-service helpers; replace assertions with the target server's contract.
- **Gotchas:** Tests assert exact header strings and thus must change with policy; a failing-first run against an old server is the proof the check bites.
- **Tests that exist:** scripts/verify-server.mjs itself (35 checks).
- **Evidence for maturity:** 35 checks; used to audit regressions (it can run against older server/public folders to prove it catches them).

### source-truth-claims-test

**Test that public privacy and data claims match what the source does** (testing-qa; reuse 3, maturity 4, coupling medium, effort S).

Static analysis over the front-end source asserts there are no cookies, session storage, IndexedDB, sockets, beacons, geolocation or foreign URLs, that only named files write localStorage and only these keys, and that only research.ts calls fetch, only GET to /api; copy constants are asserted to appear identically in the about page.

- **Paths and entry points:** `scripts/verify-server.mjs (checks 'what the about page says is stored and sent is what the source does', 'about page keeps the wording the rest of the product uses', 'files carry no email address')`, `src/copy.ts`, `public/about.html`
- **Interface:** Regex/AST assertions over src/**; allowlist of localStorage keys (gmblr-demo-plans, gmblr-follow, gmblr-language, gmblr-large, gmblr-onboarded)
- **External deps and env var names:** node built-ins
- **Parameterise:** Parameterise forbidden-API regexes, allowed storage keys and the privacy page text source; ship as a Foundry compliance test.
- **Gotchas:** Regex checks can be dodged by dynamic code; must be kept in step with the about page wording.
- **Tests that exist:** scripts/verify-server.mjs.
- **Evidence for maturity:** One check in verify-server; ties every public statement about storage and network use to the code.

### github-actions-verify-pipeline

**GitHub Actions verify workflow with PostgreSQL service job** (devops-deploy; reuse 4, maturity 2, coupling low, effort S).

Two jobs on push and pull_request: verify (npm ci, lint, vitest, build, ruff, pytest, Playwright install, test:research) and postgres (postgres:17-alpine service, PG integration tests, then the whole API suite with GMBLR_TEST_ALL_ON_POSTGRES=1).

- **Paths and entry points:** `.github/workflows/verify.yml`
- **Interface:** on: [push, pull_request]; jobs verify, postgres
- **External deps and env var names:** actions/checkout@v4; actions/setup-node@v4; actions/setup-python@v5; postgres:17-alpine
- **Parameterise:** Add docker build for both images, test:server, cache keys, matrix over Node/Python versions, and a status check that fails loudly on billing blocks.
- **Gotchas:** A dead pipeline looks identical to a red one; the CI DB password is a throwaway literal; permissions limited to contents: read.
- **Tests that exist:** Itself.
- **Evidence for maturity:** Blocked since 24 Sep 2026 by account billing; never observed green in the docs; does not run test:server or build either Docker image.

### railway-docker-release-kit

**Railway/Docker release kit (two-stage images, allowlist ignore files, API bundle script)** (devops-deploy; reuse 4, maturity 3, coupling medium, effort M).

A web image (node:22.22-alpine two-stage, non-root, dist only) and an API image (python:3.13-slim, non-root uid 10001, allowlisted source only) with Railway TOMLs (Dockerfile builder, /health check 120 s, restart on failure), deny-all .dockerignore with an allowlist, and package_api.py that copies only non-test API/engine/migrations source into a unique .deploy folder for 'railway up --path-as-root'.

- **Paths and entry points:** `Dockerfile`, `infrastructure/api/Dockerfile`, `railway.toml`, `infrastructure/api/railway.toml`, `.dockerignore`, `.railwayignore`, `scripts/package_api.py`, `docs/runbooks/railway-backend.md`, `docs/product/deployment.md`
- **Interface:** railway up <dir> --path-as-root --no-gitignore --project <p> --environment <e> --service <s> --detach -m <msg>; python scripts/package_api.py
- **External deps and env var names:** Railway CLI; Docker; env: PORT, API_ORIGIN, RAILWAY_DEPLOYMENT_DRAINING_SECONDS
- **Parameterise:** Parameterise service names/ids, image tags and ignore allowlists; add digest-pinned bases and a docker-build CI step.
- **Gotchas:** A deny-all .dockerignore silently hides needed files (vite.config.js incident); requirements.txt includes pytest, ruff and httpx in the API image; base images have no digest pins; no Git link so every deploy is manual.
- **Tests that exist:** None automated for images; scripts/verify-hosted.mjs runs against a deployed origin.
- **Evidence for maturity:** Web image built and served every route with a real Docker daemon on 12 Oct 2026; API image never built; staging deployed from local source.

### scoped-db-role-provisioning

**Scoped serving-role provisioning and Railway PostgreSQL verification scripts** (observability-security; reuse 4, maturity 3, coupling medium, effort M).

A one-time bootstrap reads Railway variables through the CLI, migrates over a temporary TCP proxy, creates a serving role with SELECT/INSERT on archives, SELECT/INSERT/UPDATE on mutable tables and no schema CREATE, proves those limits with has_*_privilege asserts, and writes DATABASE_URL, OPERATOR_TOKEN and PORT through stdin with --skip-deploys; a verifier runs PG integration tests in a random schema with secrets redacted.

- **Paths and entry points:** `scripts/provision_railway_api.py`, `scripts/verify_railway_postgres.py`, `docs/runbooks/railway-backend.md`
- **Interface:** python -m scripts.provision_railway_api --project --environment --database-service --api-service; python scripts/verify_railway_postgres.py --project --environment --service [--create-test-database]
- **External deps and env var names:** psycopg; Railway CLI; env: Railway variables DATABASE_URL, RAILWAY_TCP_PROXY_DOMAIN, RAILWAY_TCP_PROXY_PORT
- **Parameterise:** Derive grants from table metadata instead of a hard-coded list; support rotation and repeat runs; abstract the Railway CLI behind a provider interface.
- **Gotchas:** Secrets pass through memory and stdin only; the temporary TCP proxy must be deleted and the empty list verified; it rejects an existing role with no matching secret.
- **Tests that exist:** None directly (operationally verified on staging).
- **Evidence for maturity:** Run once against empty staging 15 Sep 2026; docs state it is not a general release updater or rotation tool and it missed grants for later revisions.

### vite-react-ts-toolchain-baseline

**Vite + React + TypeScript + Vitest + ESLint + Prettier baseline** (devops-deploy; reuse 5, maturity 4, coupling low, effort S).

Strict TypeScript noEmit with 'tsc && vite build', Vite manifest on, ESLint flat config with react-hooks rules, Prettier, Vitest, an icon/share-image renderer using the installed Chromium, engines pin for Node, private package.

- **Paths and entry points:** `package.json`, `tsconfig.json`, `vite.config.js`, `eslint.config.js`, `.prettierignore`, `index.html`, `scripts/render-icons.mjs`
- **Interface:** npm run dev | build | test | lint | format | icons | start
- **External deps and env var names:** react ^19.3.0; vite ^8.3.0; typescript ^6.0.2; vitest ^5.0.0; eslint ^10.10.0
- **Parameterise:** Adopt as the Foundry web baseline; drop lucide-react or fonts as needed.
- **Gotchas:** Pin the Node minor in Docker and package.json together; build manifest is needed by the service worker.
- **Tests that exist:** npm test (Vitest) and npm run lint.
- **Evidence for maturity:** Used by every build and check in the repo; Node minor pinned in Dockerfile and asserted by verify-server.

### python-ruff-pytest-baseline

**Python 3.13 + ruff + pytest + pinned requirements baseline** (testing-qa; reuse 5, maturity 4, coupling low, effort S).

Python >=3.13 project with ruff (E4, E7, E9, F, I, UP, line length 100), pytest testpaths pinned to avoid stray copies, fully pinned requirements.txt including transitive packages, and an optional requirements file for heavy extras.

- **Paths and entry points:** `pyproject.toml`, `requirements.txt`, `requirements-decision-models.txt`, `api/tests/conftest.py`
- **Interface:** python -m ruff check api engine migrations scripts integrations; python -m pytest -q
- **External deps and env var names:** ruff==0.16.7; pytest==9.1.1
- **Parameterise:** Split requirements into runtime and dev; add a lock tool.
- **Gotchas:** Dev tools are in the production requirements; heavy optional deps live in a separate file so they cannot enter the API bundle.
- **Tests that exist:** Itself.
- **Evidence for maturity:** Used for 448 pytest functions; testpaths pinned after a miscount incident.

### compliance-copy-registry

**Single-source compliance copy registry and shared site notice component** (content-seo-marketing; reuse 3, maturity 4, coupling medium, effort S).

All legally or ethically sensitive wording (not a betting service, helpline, source attribution, evidence summary) lives in one constants file rendered by one component on every public screen and mirrored in the about page, with a test that the copies agree.

- **Paths and entry points:** `src/copy.ts`, `src/SiteNotice.tsx`, `src/notice.css`, `public/about.html`
- **Interface:** NOT_A_BETTING_SERVICE, HELP_NOTICE, SOURCE_NOTICE, WHAT_WE_KNOW, ABOUT_PATH; <SiteNotice source? />
- **External deps and env var names:** React
- **Parameterise:** Replace constants per product; keep one-registry/one-component/parity-test.
- **Gotchas:** Figures in copy must be updated with the research notes; the helpline number needs official confirmation.
- **Tests that exist:** scripts/verify-server.mjs (wording parity).
- **Evidence for maturity:** Used on demo and desk; parity test in verify-server; wording awaits legal and Kannada review.

### evidence-gated-claims-process

**Evidence-gated claims process (acceptance checklist, pricing gates, launch readiness)** (dev-process-agents; reuse 5, maturity 4, coupling low, effort S).

A discipline of writing, before building, what evidence would justify each claim (requirement IDs mapped to proof, quantified gates, decision rules such as 'do not set a price while data-rights, prospective-sample and comprehension gates are open') and recording status with dates, so no demo, unit test or deployment is mistaken for a claim.

- **Paths and entry points:** `docs/product/acceptance-evidence.md`, `docs/product/pricing-evidence.md`, `docs/product/launch-readiness.md`, `docs/product/implementation-status.md`
- **Interface:** Docs: requirement table with 'Evidence needed', gate table with 'Status on <date>', decision rule, 'What only the owner can supply'
- **External deps and env var names:** none (documents)
- **Parameterise:** Turn into a Foundry doc template and CLAUDE.md rule: no claim without its listed evidence.
- **Gotchas:** Status docs go stale quickly (deployment.md says staging is stale); dates must be on every status.
- **Tests that exist:** n/a.
- **Evidence for maturity:** Applied throughout: advice disabled, honest in-product evidence, launch blocked by named operator inputs.

### parallel-audit-and-mutation-review-protocol

**Parallel independent audit, file-disjoint fixes, re-check and mutation review protocol** (dev-process-agents; reuse 5, maturity 4, coupling low, effort S).

A repeatable QA protocol: independent reviewers per concern against the real build and data, fixes in file-disjoint streams each reproduced first, fresh reviewers re-testing every finding, a mutation pass that breaks the code on purpose to see if tests notice, tests proved by removing their fix, and for experiments a pre-registered split, adoption rule and spent-holdout rule.

- **Paths and entry points:** `docs/product/launch-readiness.md (How it was checked)`, `docs/research/model-candidates-backtest.md (Protocol)`
- **Interface:** Checklist with roles, streams, re-check, mutation pass, 'proved by removing the fix'
- **External deps and env var names:** none (process)
- **Parameterise:** Encode as an agent workflow template in Foundry's process docs.
- **Gotchas:** Needs reviewers with real devices; the real-device gap stayed open.
- **Tests that exist:** n/a.
- **Evidence for maturity:** Documented outcome: 129 findings, 97 fixed, 35 new found, 24 of 28 mutations caught.

### launch-and-ops-runbook-templates

**Launch, release, migration and race-day runbook templates** (dev-process-agents; reuse 4, maturity 4, coupling low, effort S).

Ordered, copy-pasteable runbooks that separate 'inputs only the operator can supply' from steps, say what must be verified after each step, include rollback rules that match the schema policy, and name credentials that must never be in files.

- **Paths and entry points:** `docs/runbooks/launch.md`, `docs/runbooks/railway-backend.md`, `docs/runbooks/database-migrations.md`, `docs/runbooks/import-meeting.md`, `docs/runbooks/prospective-forecasts.md`, `docs/product/deployment.md`
- **Interface:** Sections 0-9: inputs, freeze and verify, environment, DB/API/web, data load, domain/TLS, smoke test, monitoring, rollback, after launch
- **External deps and env var names:** none (documents)
- **Parameterise:** Foundry runbook skeleton with variable placeholders.
- **Gotchas:** Steps drift from reality when untested; staging IDs are embedded in docs.
- **Tests that exist:** n/a.
- **Evidence for maturity:** Used to deploy staging; launch runbook written from an audit; several steps never executed.

### task-plan-and-status-doc-set

**Task plan and dated status doc set (plan, implementation status, deployment record)** (dev-process-agents; reuse 4, maturity 3, coupling low, effort S).

A plan format with Goal, Architecture, Tech Stack and numbered Tasks each listing Files and test-first steps ('write failing tests... implement... run'), a header naming the execution skill, plus long-form dated status docs with a 'Still required' list and an approval record.

- **Paths and entry points:** `docs/plans/2026-09-14-gmblr.md`, `docs/product/implementation-status.md`, `docs/product/deployment.md`, `docs/product/proposed-design.md`, `PRODUCT.md`, `DESIGN.md`
- **Interface:** Plan header '> Execution: use executing-plans'; Task N - Files / numbered steps
- **External deps and env var names:** none (documents)
- **Parameterise:** Adopt as Foundry plan template; add a drift check between plan paths and the tree.
- **Gotchas:** The plan names paths that never existed (worker/, ingestion/, api/quotes.py).
- **Tests that exist:** n/a.
- **Evidence for maturity:** Followed for tasks 1-3 and 6; later tasks diverge from the plan's file layout.

## Not reusable

Domain-specific or one-off parts that should not be lifted into Foundry, and why:

- `scripts/fetch_mysore.py` parsers (`parse_card`, `parse_results`, `programme_*`, `build_meeting`), `scripts/mrc_release.py`, `scripts/resolve_starts.py`, `scripts/history_carry.py`: bound to one club's HTML and text file layouts. Only the Fetcher/Cache and the "refuse, record problems, never repair" discipline carry over (captured in modules).
- `api/models.py` entities `Horse`, `Race`, `Runner` and the id scheme `mrc:horse:<slug>`, `mysuru:<date>:<n>`: racing vocabulary. The patterns (derived ids, per-row provenance, fill-only identity) are separate modules.
- `engine/features.py` feature definitions (jockey/trainer win rates, relative weight, draw, rating, age), `engine/betting.py` bet and place terms, and `scripts/evaluate_model.py`: racing semantics; the statistics (conditional logit, bootstrap, calibration) are extracted instead.
- `src/App.tsx`, `src/demo.ts`, `src/ResearchView.tsx` presentation, `src/styles.css`, `src/research.css`, `src/notice.css`, `public/about.html` wording, `src/copy.ts` text: product experience and fictional demo data, covered by the experience lens and not the platform lens.
- Kannada/English copy, the helpline wording and the research figures quoted in docs: jurisdiction and time specific, awaiting legal and Kannada review.
- `docs/product/source-prd.md` (828 lines), `docs/product/proposed-design.md`, `PRODUCT.md`, `DESIGN.md`: product-specific; only the document patterns are reusable.
- `docs/product/deployment.md` and `docs/runbooks/railway-backend.md` embed Railway project, environment and service UUIDs and the operator's setup; templates should be derived without them.
- `public/*.png`, `public/manifest.webmanifest` names and colours, `public/robots.txt`, `public/sitemap.xml` and `public/.well-known/security.txt` content: branding and host-specific; the templating mechanism is what is reusable.
- The unwired `integrations/decision_models.py` question set (`race_note_questions`): the racing questions are domain; the client and parser scaffolding is a module.

## Risks and secrets hygiene

### Secrets hygiene

A secret-pattern scan over tracked files found no real credentials. Items recorded in `secrets_found` (path and kind only, no values):

- `.github/workflows/verify.yml`: ephemeral CI PostgreSQL password literal and derived test URL for a service container (placeholder).
- `api/tests/conftest.py` (same literal also in `test_api.py`, `test_postgres.py`, `test_import_meeting.py`, `serve_browser_fixture.py`, `scripts/verify-research.mjs`): a test-only operator bearer token.
- `docs/product/source-register.md`: the operator's business e-mail address in prose (personal data, not a credential; not copied into this report).
- `docs/runbooks/railway-backend.md` and `docs/product/deployment.md`: Railway project, environment, service and TCP-proxy UUIDs (infrastructure identifiers).
- `.env.example` contains no credentials: a SQLite URL without userinfo, an empty `OPERATOR_TOKEN`, a loopback `API_ORIGIN`.
- Operator data (cache, history, results, meeting files with microchips) is excluded by `.gitignore`, `.dockerignore` and `.railwayignore`; none is tracked.

### Risks

1. **No end-user auth, one shared operator token.** No rotation, expiry, per-user identity or audit trail; FR12 is open.
2. **No API-level rate limiting or CORS**; protection exists only in the Node proxy. `/docs` and `/openapi.json` are served by the API (not proxied, API not public).
3. **CI is dead** (billing, since 24 Sep 2026) and never built either Docker image; the API image had not been built as of 20 Oct 2026. The local run is the only signal.
4. **Production requirements include test and lint tools** (`pytest`, `ruff`, `httpx` in `requirements.txt`), and base images are not digest-pinned.
5. **Grant drift risk**: the provisioning script grants only the first revision's tables; each new table needs a manual grant. Downgrade is impossible by design.
6. **Staging is stale** (about 81 commits behind, no racing data) and was deployed from a laptop; there is no production, no monitoring, no alerting, no error tracker.
7. **Unverified data rights.** The club's terms forbid copying; only an operator attestation is on file; written permission is a launch gate.
8. **Legal and regulatory**: `docs/product/launch-readiness.md` lists online-gaming law, Karnataka racecourse licensing, adult-age wording and an unconfirmed helpline number as open.
9. **Personal data**: microchip numbers and meeting files live on the operator's disk and in the evidence cache; privacy depends on ignore files and the 15-digit public-text guard.
10. **Structural debt**: `api/app.py` is a 1,726-line closure; `src/research.ts` mixes parsers and formatters (1,557 lines); `\d`/`isdigit()` used inconsistently with the repo's own rule.
11. **No dependency licence inventory**, no SBOM, no automated dependency updates; the Laya extra pulls torch and transformers.
12. **Docs drift**: the plan names files that do not exist; status docs quote test counts (537, 104, 47) that exceed counted definitions (448, 81, about 35), partly because of counting rules.
13. **Model risk**: the model is 18.3% worse than closing prices and value bets lost 9.4% of turnover; the holdout is spent, so further model tuning is not out-of-sample.

## Coverage

Read in full: README.md, DESIGN.md, PRODUCT.md, docs/plans, docs/product (all except source-prd.md, read selectively: product decision, scope, API contracts, Railway architecture, LLM boundaries, reliability targets; permission-request draft skimmed), docs/research (walk-forward evaluation to the method and results, model-candidates-backtest, no-api-data-sources; participant-study first 60 lines), all docs/runbooks, Dockerfile, infrastructure/api/*, railway.toml, .github/workflows/verify.yml, ignore files, .env.example (checked for credentials without printing values), package.json, pyproject.toml, requirements files, vite/ts/eslint configs, api/app.py (all 1,726 lines), api/models.py, api/migrate.py, api/serve.py, api/bootstrap.py, migrations/env.py and 0001/0002 (0003-0006 via runbook and models), server.mjs (all), public/sw.js (all), manifest, robots, security.txt, sitemap, index.html head, src/domain.ts, speech.ts, preferences.ts, copy.ts, SiteNotice.tsx, main.tsx, scripts/package_api.py, scripts/provision_railway_api.py, engine/probability.py, engine/betting.py (most), engine/evaluation.py, engine/calibration.py (head and signatures), engine/model.py (fit function), engine/features.py (head), integrations/decision_models.py (clients, question set).

Read in part: src/research.ts (fetch layer, poll helpers, parsers; formatters skimmed), src/ResearchView.tsx (polling, URL sync; presentation skipped), scripts/import_meeting.py (docstring, import_meeting()), fetch_mysore.py (Fetcher, Cache, load_page, function index), race_day.py (docstring, before()), publish_forecasts.py (docstring, track_record, market_record), evaluate_model.py, mrc_release.py, resolve_starts.py, key_book.py, history_carry.py (docstrings and function indexes), verify-server.mjs/verify-research.mjs/verify-hosted.mjs (headers, check names, the claims-vs-source check), serve_browser_fixture.py (head), tests (conftest, test_postgres head, test_migrations head, test_api head, test_serving; others inventoried by count and name only).

Skipped on purpose: package-lock.json (3,130 lines), PNG/binary assets (public/*.png, shots), CSS (src/styles.css, research.css, notice.css: experience lens), App.tsx and ResearchView.tsx presentation (experience lens), parser internals of fetch_mysore.py and mrc_release.py, body of evaluate_model.py (972 lines), public/about.html copy beyond what verify-server asserts, src/research.test.ts and most pytest bodies. Nothing was executed and no test was run; test counts are from grep of test function definitions (448 pytest functions, 81 Vitest cases) and from the repo's own docs (537 Python tests, 104 app tests, 47 server checks as of 20 Oct 2026).

The repo has no CLAUDE.md, AGENTS.md, gemini.md, findings.md, progress.md, task_plan.md, WORK_LOG.md, TODO.md, architecture/ or tools/ directory; decisions live in README.md and docs/. Shallow clone with one commit, so history was not used. Every directory in the ls-files top-60 listing (src, scripts, public, migrations, api, engine, integrations, infrastructure, docs, .github) is covered above or named as skipped. An earlier platform.json for this repo existed in the output directory; it was used only as a cross-check and every claim kept was re-verified against the source.
