# content-machine: platform survey

Lens: PLATFORM (everything that is not visual design). Repo: `/home/user/content-machine` (read-only). Survey date 2026-12-14. Paths below are relative to the repo root unless they start with `/`.

## Overview

Content Machine is a brand-true content engine for one owner (GRU, gruworks.com, India, IST). It discovers a brand from its website, locks a versioned Brand Profile, drafts posts for about ten platforms plus blogs, runs a critic gate, a humaniser and an honesty check, then handles two-gate approval, scheduling, publishing, metrics, a comments inbox with replies, and Telegram alerts and approvals. Publishing goes through Postiz, direct OAuth providers (LinkedIn profile, X, Meta Facebook Page and Instagram, YouTube), Ayrshare, WordPress and Ghost.

It is deployed as one Railway service (Hobby plan, Singapore, 1 replica, one volume at `/app/data`). The tenant unit is a "client" (a brand); there is no user table, one `APP_PASSWORD` protects everything. About 602 tracked files: 99 `tools/lib_*.py`, 28 `tools/api_*.py` files (27 routers plus `api_server.py`), 199 `tools/test_*.py` files (about 5,164 test functions by grep), 133 dashboard page files. Largest files: `tools/db.py` 5,470 lines, `tools/lib_designs.py` 5,434, `tools/api_server.py` 4,750, `tools/lib_publish.py` 4,455.

What is worth extracting: the platform layer (safe boot, session auth, SSRF guard, secret redaction, credential encryption, LLM gateway and cost ledger, exactly-once send engine, OAuth connect, backups, health, supervised loops, Telegram ops, fake-network test harness). What is not: the content-domain core (psychology, hooks, viral templates, platform specs, brand profile semantics, design templates).

## Stack

| Layer | Choice (version where seen) |
|---|---|
| Backend language | Python 3.11 (`python:3.11-slim`) |
| Web framework | FastAPI >=0.136.0, uvicorn[standard] >=0.47.0, python-multipart >=0.0.28 |
| Database | raw `sqlite3`, WAL, `foreign_keys=ON`, FTS5; no ORM; file at `DB_PATH` on the volume |
| HTTP clients | requests, httpx >=0.27 |
| LLM | anthropic >=1.0 (defaults `claude-opus-5`, `claude-haiku-4-5`), Gemini over HTTP (`gemini-flash-latest`) |
| ML / numeric | river >=0.26,<0.27 (UCB bandit), numpy >=1.26 |
| Security | cryptography >=42 (Fernet, lazy import), PyJWT >=2.8, nh3 (HTML sanitiser) |
| Imaging | pillow, resvg_py >=0.5.0, fonttools, brotli |
| Parsing | beautifulsoup4, feedparser, tzdata, python-dotenv |
| Frontend | React 19.2, Vite 8, react-router-dom 7, @tanstack/react-query 5, JavaScript (JSX), eslint 9, version 4.0.0 |
| UI libs | Radix UI primitives, cmdk, framer-motion, recharts 3, sonner, dnd-kit, dompurify, lucide-react, date-fns 4 |
| Container | Docker multi-stage (`node:22-alpine` builds dashboard, `python:3.11-slim` runs), tini as PID 1 |
| Host | Railway; `railway.toml` healthcheckPath `/api/health`, healthcheckTimeout 120, restartPolicyType ALWAYS, numReplicas 1 |
| Tests | pytest in `tools/` (about 25 minutes full), fake HTTP servers on 127.0.0.1; dashboard checked by `npm run lint && npm run build` |
| CI | none (no `.github`) |

Dashboard build output is served by the API server; Vite proxies `/generated-media` to 127.0.0.1:8000 in dev and splits chunks into vendor, ui, icons, motion and charts groups.

## Architecture

A modular monolith: one FastAPI process (`tools/api_server.py`, 4,750 lines) loads the 27 `api_*.py` router modules through an include_router loop, hosts every background loop in-process, and serves the built React app. `tools/` is a flat directory of bare-name imports (`import lib_llm`, `import db`) that relies on `sys.path`; there is no package structure beyond `tools/__init__.py`.

Request path: browser -> Railway proxy -> `serve.py` (execvp into uvicorn) -> middleware stack (security headers, auth_middleware, rate limits per route) -> router -> `lib_*` module -> `db.py` (SQLite). Outbound: every integration goes through one of three seams (`lib_llm` for models, `lib_direct_http` for the four social networks, `lib_postiz`/`lib_telegram` for their own APIs), all guarded by `lib_ssrf_guard` and scrubbed by `lib_redact`.

Layering rules visible in the code and docs:
- `lib_redact`, `lib_ssrf_guard`, `lib_direct_http` import almost nothing, so any module can import them first.
- `lib_health` takes engine state through a registered probe (`set_pulse_probe`) so it does not import the server.
- `lib_comments`, `lib_direct_metrics`, `lib_direct_budget` talk to no network; networks are reached only through a provider's methods.
- Each module owns its tables and creates them lazily (`auth_sessions`, `llm_usage`, `memory_*`), `db.init_db()` owns the core ones.
- Two kinds of reader/writer for a post exist: a direct provider (the network's own API through the channel's sign-in) or Postiz; a post is measured and published by exactly one.

Two heavy jobs run as tracked child processes (`auto_cycle.py` drafting and `blog_scheduler.py`) started by `lib_runtime.run_tracked`; everything else is asyncio loops or threads inside the server.

## Data model

Raw SQLite, WAL, foreign keys on. Times are UTC text; `lib_zone` converts to a brand's IANA zone. Migrations are additive only: `CREATE TABLE IF NOT EXISTS` in `init_db()` then `_migrate(con)`, a dictionary driven `PRAGMA table_info` + `ALTER TABLE ADD COLUMN` pass (about 60 columns added to `jobs` over time, comment-feature columns versioned v5 to v19). `repair_virtual_tables()` rebuilds FTS5 tables and `protect_stored_credentials()` seals secrets.

Core tables in `tools/db.py`:
- `clients` (a brand, the tenant unit; `client_id` FK with CASCADE or SET NULL appears on nearly everything), `brand_versions` (draft | locked | archived).
- `jobs` (a post or idea; status machine Draft, Planned, Pending Generation, Pending Approval, Done, Scheduled, Posted, Rejected, Error, Unconfirmed, Ready to post; `sent_json` is the record of what went out; the claim marker `[attempting] provider ts UTC` lives in `last_publish_error`), `blog_topics`, `publish_log`.
- `channels` (sealed `credentials_json`, `settings_json`, status connected | expired | error | disabled, `live`, `token_expires_at`, `capabilities_json`, `reconnect_reason`), `oauth_pending` (hashed state, 15-minute TTL), `direct_usage` (PK channel_id, day, kind).
- `post_metrics` (nullable fields; NULL means not reported, 0 means measured zero), `post_metrics_reads`, `post_refs`.
- `comments` (UNIQUE channel_id + external_id, `retention_until`), `comment_replies` (partial UNIQUE index: one live reply per comment), `comment_sync_state`, `reply_ledger`.
- `app_settings` (key/value; secret keys sealed), `calendar_shares`, `report_shares`, `post_links`, `bio_pages`, `bio_links`.
- `designs`, `assets`, `hygiene_checks`, `competitors`, `competitor_posts`, `brand_mentions`, `rss_sources`, `rss_items`.
- Lazily created by modules: `auth_sessions` (lib_security), `llm_usage` (lib_usage), `memory_events`, `memory_models`, `memory_notes`, `memory_note_vectors`, `memory_phrases` (lib_memory, lib_recall; FTS5).

Rules worth copying: store what the network reported and nothing else; never default a missing metric to 0; one claim marker per in-flight send; every cross-table feature keys on `client_id`.

## Auth and access model

- Single owner, single password. `POST /api/auth/login` is the only place a password is accepted. It returns a random session token stored only as a sha256 hash in `auth_sessions`, bound to a PBKDF2 (150k iterations) fingerprint of `APP_PASSWORD`, so changing the password signs everyone out. Idle expiry 7 days, hard max 30.
- Cookie `cm_session`: HttpOnly, SameSite=Strict, Secure on https. CSRF protection by a required header `X-Requested-With: content-machine` plus an Origin check. Optional bearer token when login is called with `{"want_token": true}`.
- Brute force: 5 wrong passwords per 15 minutes per visitor (IPv4 or IPv6 /64), a 0.4 s pause on failure, a pre-check at 30 bad bearer tokens per minute, constant-time comparison of sha256 digests.
- `lib_ratelimit` keys on `client_ip`; `X-Forwarded-For` is honoured only when the peer is in `TRUSTED_PROXY_IPS` (`serve.py` sets Railway's `100.64.0.0/10,fd12::/16` when on Railway).
- `auth_middleware` protects `/api*`, `/trigger` and `/docs`. Open: `/api/health`, `/api/auth/*`, `/api/telegram/webhook` (own secret) and the public prefixes `/api/calendar/public/`, `/api/plan/public/`, `/api/bio/public/`, `/api/reports/public/`. `IMAGE_API_KEYS` are scoped keys that open only `/api/images/*`.
- Security headers: CSP, X-Frame-Options, nosniff, Referrer-Policy (no-referrer on `/oauth/`), also on 401 responses. `SecretSafeJSONResponse` strips `upload_session`.
- No roles, no RBAC, no user table. Tenancy (brand isolation) is by convention: handlers filter by `client_id`, nothing enforces it centrally. Outside reviewers get tokened no-login share links (calendar, plan, report, bio) with per-decision attribution.

## Integrations

Environment variable names only; no values were read.

| Integration | How | Env var names |
|---|---|---|
| Anthropic, Gemini | `lib_llm` gateway | `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `LLM_PROVIDER`, `ANTHROPIC_MODEL`, `ANTHROPIC_MODEL_FAST`, `ANTHROPIC_EFFORT`, `GEMINI_MODEL`, `GEMINI_MODEL_FAST`, `MONTHLY_BUDGET_INR`, `USD_INR_RATE` |
| Postiz (self-hosted, REST) | `lib_postiz`, `lib_postiz_sync` | `POSTIZ_URL`, `POSTIZ_API_KEY`, `POSTIZ_ALLOW_PRIVATE_URL`, `POSTIZ_RELEASE_ATTEMPTS`, `POSTIZ_RELEASE_INTERVAL`, `POSTIZ_SYNC_SECONDS` |
| Ayrshare | provider in `lib_publish` | `AYRSHARE_API_KEY` |
| LinkedIn profile (OAuth2, 60-day token, no refresh) | `lib_provider_linkedin` | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `LINKEDIN_API_VERSION` (default 202608), `LINKEDIN_CMA_CLIENT_ID`, `LINKEDIN_CMA_CLIENT_SECRET`, `LINKEDIN_ACCESS_TOKEN` (legacy) |
| X (OAuth2 PKCE, pay-per-use) | `lib_provider_x` | `X_CLIENT_ID`, `X_CLIENT_SECRET`, `X_MONTHLY_BUDGET_USD` ($15), `X_DAILY_READ_BUDGET_USD` ($0.10), `X_MENTION_NAMES` |
| Meta Graph (Facebook Page, Instagram) | `lib_provider_meta` | `META_APP_ID`, `META_APP_SECRET`, `META_LOGIN_CONFIG_ID`, `META_GRAPH_VERSION` (v25.0) |
| YouTube (resumable upload, Data/Analytics/Reporting) | `lib_provider_youtube`, `lib_youtube` | `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET` |
| WordPress, Ghost | `lib_blog` / publish providers (not read in detail) | stored per channel |
| Apify (REST, 11 platforms, 18 actors), Reddit anon JSON/RSS | `lib_apify_scrapers`, `lib_trend_radar`, `lib_rss_curation` | `APIFY_API_TOKEN` |
| Telegram Bot API | `lib_telegram`, `lib_telegram_bot` | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_MODE`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_API_BASE`, `OPS_ALERT_INTERVAL_SECONDS` |
| S3-compatible bucket (hand-rolled SigV4) | `lib_backup` | `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_ACCESS_KEY`, `BACKUP_S3_SECRET_KEY`, `BACKUP_S3_REGION`, `BACKUP_S3_PREFIX`, `BACKUP_S3_KEEP`, `BACKUP_S3_ADDRESSING` |
| Image generation | `lib_codex_images` (Codex CLI, subscription device auth), `lib_gemini_images`, `lib_higgsfield` | `CODEX_IMAGE_WORKSPACE_DIR`, `GEMINI_API_KEY`, Higgsfield settings in `lib_higgsfield` |

Direct-network rules: one HTTP seam (`lib_direct_http`), per-network quota counters (`lib_direct_budget`), a failure classifier with kinds auth, permission, forbidden_action, quota, rate_limited, server, bad_request, and a legal pages module (`PRIVACY_CONTACT_EMAIL`, `LEGAL_ENTITY_NAME`) because Meta and Google app review require them. Test seams: `ALLOW_TEST_API_BASES`, `DIRECT_API_BASE_<NAME>` (loopback only).

## Background work

All in-process, started from `api_server.py` startup and supervised by `lib_runtime`:
- autonomy pulse every 900 s (`AUTONOMY_INTERVAL_SECONDS`) which runs `auto_cycle.py` and `blog_scheduler.py` as tracked child processes;
- posting clock `_posting_clock_loop` every 60 s (`POSTING_CLOCK_SECONDS`), its own timer, per-channel caps;
- sync clocks, each on its own timer and immune to the engine pause switch (stopped only by `DISABLE_WORKERS`): Postiz sync, direct sync, metrics sync, comments sync;
- ops alerts every 5 minutes, backups `run_if_due`, a Telegram webhook registrar or poller, session pruning;
- a bounded write-on-approve worker pool (`lib_writer`, `WRITER_WORKERS` default 2).

Supervision: restarters allow at most 3 restarts per hour per loop, probes feed `lib_health`, graceful shutdown uses `begin_stop`, `track_pass`/`wait_for_passes`, `track_thread`, `terminate_children`, `SHUTDOWN_PATIENCE_SECONDS`, tini as PID 1 and uvicorn `--timeout-graceful-shutdown 25`. Persisted switches: publishing pause (`lib_gate`, in `app_settings`), engine enabled, posting rules (daily_cap 2, spacing 30 min, late 60 min, max 3 sends per sweep). Legacy standalone scripts (`heartbeat.py`, `run_system.py`, `auto_poster.py`, `telegram_receiver.py`) remain from an earlier design.

## AI and LLM usage

- `lib_llm.py` is the only door to models: `generate_text`, `generate_json`, `extract_json`, `provider_status`, `LLMError` with codes provider_busy, quota, rejected, budget, not_configured and `retry_after`. Chain Anthropic then Gemini; a failed provider goes last for a 120 s cooldown; tiers `quality` and `fast`; a monthly INR budget guard; placeholder keys are rejected by prefix (`sk-ant-`, `AIza`); a Gemini key refusal is remembered in `app_settings`.
- `lib_usage.py` writes every call to `llm_usage` (USD source of truth, INR via manual rate, PRICES table with source URL and checked date, unpriced models stored with priced=0).
- Generation pipeline (`lib_generate`): brand block, winning examples, hook tournament (`lib_hooks`, `lib_hook_judge`), psychology and viral templates, structured JSON draft, `lib_humanizer`, platform format, `lib_critic` (7 checks, pass 7.0, one repair), `lib_originality`, `lib_honesty` (deterministic, re-run at send time), `lib_audience`, `lib_observatory` (drift alerts).
- Learning: `lib_memory` River UCB bandit with an event log as source of truth and silence below MIN_N; `lib_recall` FTS5 BM25 plus NumPy embeddings merged by RRF; `lib_winning_posts` and `lib_content_dna` per client.
- Images: `lib_codex_images`, `lib_gemini_images`, `lib_image_qa` (vision QA with auto-remake), `lib_layers_ai` (Gemini separate-subjects and extract-text jobs).
- Human gates: two approval gates (`lib_plan`), Telegram Approve / Rewrite / Reject, a stricter autonomy readiness gate (`lib_autonomy`) for unattended runs. Comments written by strangers are treated as untrusted data in prompts.
- Older docs (`architecture/*.md`, `findings.md`) mention gpt-4o routing; that is stale, the router lives in `lib_llm`.

## Deploy and operations

- `Dockerfile`: stage 1 `node:22-alpine` builds `dashboard/`; stage 2 `python:3.11-slim` installs apt gcc, libffi-dev, libssl-dev, curl, fonts-dejavu-core, fonts-liberation, fonts-noto-core, tini, installs the Codex CLI with `curl https://chatgpt.com/codex/install.sh | sh` (codex-auth symlinked into the volume), sets `DATA_DIR=/app/data`, `DB_PATH`, `GENERATED_MEDIA_DIR`, `REQUIRE_VOLUME=true`, `REQUIRE_APP_PASSWORD=true`, `HEALTHCHECK` curl `/api/health`, `ENTRYPOINT tini`, `CMD python -m tools.serve`.
- `railway.toml`: healthcheckPath `/api/health`, healthcheckTimeout 120, restartPolicyType ALWAYS, numReplicas 1.
- Boot: `lib_preflight` refuses to start (banner "CONTENT MACHINE WILL NOT START", exit 78, 10 s pause) without `APP_PASSWORD` on a public bind, without a mounted volume, with an unwritable data dir, a damaged DB (quick_check) or DB/media outside the data dir; `serve.py` then `os.execvp` into uvicorn.
- Health: `lib_health` healthy / degraded / unhealthy, 503 when unhealthy; probes for db, volume, engine, clock, syncs, backups, telegram.
- Backups: `lib_backup` uses the SQLite online backup API plus integrity check, media tarball, sha256 manifest, rotation, optional S3 upload; staged restore applied at next start; publishing paused after restore; CLI `python -m tools.lib_backup backup|list|verify|restore|clean|offsite-test`.
- Alerts: `lib_ops_alerts` fingerprint-set dedupe, 6 h repeat, delivery verified, `system_alerts`; logs are structured JSON with 7-day retention and scrubbed by `lib_redact`.
- Go-live: `lib_golive` readiness checklist; `docs/DEPLOY.md` (16 sections) covers volume, env tables, CREDENTIALS_KEY, Telegram, backups, staged go-live, direct connections, X cost model.
- Scale limit: one replica only, because SQLite, loops and the rate limiter are in-process.

## Testing

- Location and run: `cd tools && python3 -m pytest -q`, about 25 minutes. 199 `test_*.py`, about 5,164 test functions by grep. No CI; no `.github`.
- `tools/conftest.py` (364 lines): forced temp `DB_PATH` and `GENERATED_MEDIA_DIR`, one run folder removed at the end, switches off IMAGE_QA, HOOK_TOURNAMENT, WRITE_ON_APPROVE, AI_KEY_PROBE, and a 4-layer NetworkGuard (sockets, proxy env removal, requests adapter, http.client tunnels) that fails any test touching a non-loopback address even if the code swallowed the exception; `netguard.expect_blocked()` opts in.
- Fakes serve real HTTP on 127.0.0.1: `fake_postiz`, `fake_telegram`, `fake_oauth`, `fake_google`, `fake_meta`, `fake_x`, `fake_linkedin`, `fake_s3`, with fault switches (unauthorized, drop_after_create, hang_after_create, quota_exceeded, rotate_refresh, lock_private, usage_capped). Fixtures: `media_fixtures.py`, `metrics_fixtures.py`, `tools/testdata/layers_ai/`.
- Some older modules carry a standalone `python3 module.py` self-test (for example `lib_zone.py`). Some tests drive the built dashboard (`ui_dist.py` builds dist, and fails rather than skips). Dashboard checks are `npm run lint && npm run build`; no frontend unit tests were seen.
- Test naming reveals coverage by area: security (`test_security_login`, `test_ratelimit`, `test_ssrf_guard`, `test_redact_tokens`, `test_credentials`), send safety (`test_publish_*`, `test_stale_sweep`, `test_crosspost_partial_failure`), providers (`test_provider_*`, `test_oauth_*`, `test_direct_*`), data honesty (`test_analytics_not_reported`, `test_metrics_*`), comments (`test_comments_*`), hosting (`test_hosting_*`, `test_api_startup`, `test_backup`).

## Conventions and rules

- Module naming: `lib_<area>.py` libraries, `api_<area>.py` routers, `fake_<service>.py` test servers, `test_<topic>.py`. Every module opens with a long docstring that states why it exists, the incident that caused it, and its rules; these docstrings are the real documentation.
- One door per concern: `lib_llm` for models, `lib_direct_http` for network calls, `lib_paths` for the data directory, `lib_gate` for pause state, `lib_post_state` for job statuses.
- Safe by default: reading is always safe and never blocked by the pause switch; anything irreversible passes the same gates (live switch, Test or Live channel, pause, brand pause, honesty check, caps and spacing, provider preflight) and a Test channel rehearses without a request.
- Honesty rules: NULL is not zero; an unpriced model is not free; the average of nothing is not zero; a draft is a suggestion until a person approves that exact text; an edit revokes approval.
- Never print a secret: errors pass through `error_snippet` / `safe_exception_text`; the credential key is never logged.
- Additive migrations only; UTC in storage; brand zone for display and scheduling.
- Briefs before code: `docs/plans/*.md` carry design principles, a safety-layer contract, an error classifier table and a register of unverified vendor claims (Appendix B). `gemini.md` is the project constitution (partly stale vocabulary from the Notion era). No `CLAUDE.md` or `AGENTS.md`.
- Env switches exist for tests only (`ALLOW_TEST_API_BASES`, `DIRECT_API_BASE_<NAME>`, `TELEGRAM_API_BASE`) and are never set in Railway.

## Hard-won lessons

- A lost response after the network accepted a post is not a failure: the original retry loop produced up to 3 copies. Introduce an Unconfirmed state, never auto-retry, look the post up on the network and let a person resolve it.
- Claim before you send: write an atomic claim marker before the irreversible call, heartbeat long uploads, and sweep stale claims, otherwise long uploads get settled as dead and doubled.
- Keep every kill switch in the database, not in memory: the in-memory publishing pause reset on restart and posts went out.
- Refuse to boot unsafely (no password on a public bind, no volume, damaged DB) and pause before exit so the platform cannot restart-loop; state written outside the mounted volume is wiped on every deploy.
- PID 1 must be a signal-forwarding init (tini) and the app must execvp into the server, or SIGTERM never reaches it and shutdown is never graceful.
- A constant 'healthy' health check is a lie: report healthy/degraded/unhealthy from real probes and return 503 when it cannot do its job.
- Never classify a 403 as an expired token without reading the body: duplicate-post, quota and permission refusals must not trigger reconnect; only a dead token does.
- Analytics must not invent zeros: store NULL for not-reported, merge new readings over old ones so a fast poll cannot blank a slow one, and treat 'average of nothing' as nothing.
- OAuth state must be stored (hashed, with a TTL) not held in memory; refresh tokens that rotate must be persisted before use and refreshed under a per-channel lock.
- A reconnect must not silently demote a Live channel to Test: fingerprint the account identity.
- Scrub secrets from logs by value and by shape, and add every new token shape (fb_exchange_token, upload_id, JSON-form bodies leaked); keep regexes ReDoS-safe.
- Do the SSRF check on the connected peer address, not just the resolved name, and re-validate every redirect.
- A restore can double-post: pause publishing after restore and carry over the record of what already went out.
- Store UTC and convert through the tenant's IANA zone; a '9am' post defaulting to UTC went out at 14:30 IST.
- LLM drafts invent clients, quotes and results: run a deterministic honesty check at generation and again at send time; a critic that rewards phrases like 'case study' trains the model to lie.
- Silent auto-remake of AI images doubled cost versus the UI figure: every model call, including retries, must land in one cost ledger; unpriced models are recorded as unpriced, never zero.
- Provider keys that are placeholders or billing-held look 'configured': validate prefix shape and remember a refusal.
- Pages that branch on 'loading' alone show empty states under a failed request: order failed, loading, empty, ready.
- Fail tests that touch the real network even when the code swallows the exception: a socket-level, proxy, requests and http.client guard catches it.
- Keep unverified vendor claims in a register (direct-connections-brief Appendix B) instead of building on them: YouTube private-upload forcing, Meta dev-mode visibility, X reply restrictions.
- Telegram buttons need a webhook or polling loop inside the server, a revision stamp on every callback and a check that only the saved chat may press.
- Google OAuth apps left in 'Testing' expire tokens after 7 days; LinkedIn tokens last 60 days and cannot refresh: surface expiry as days left and alert before it lapses.

## Module inventory

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| safe-boot-preflight | devops-deploy | `tools/serve.py`<br>`tools/lib_preflight.py`<br>`tools/lib_paths.py` | 5 | 5 | low | S |
| docker-railway-deploy-template | devops-deploy | `Dockerfile`<br>`railway.toml`<br>`.dockerignore`<br>`.env.template`<br>`docs/DEPLOY.md` | 5 | 4 | low | S |
| password-session-auth | auth-identity | `tools/lib_security.py`<br>`tools/api_server.py`<br>`dashboard/src/app/Auth.jsx`<br>`dashboard/src/api/client.js` | 5 | 5 | low | M |
| sliding-window-rate-limiter | observability-security | `tools/lib_ratelimit.py` | 5 | 4 | low | S |
| ssrf-guard | observability-security | `tools/lib_ssrf_guard.py` | 5 | 5 | low | S |
| secret-redaction-logging | observability-security | `tools/lib_redact.py`<br>`tools/lib_logger.py` | 5 | 5 | low | S |
| credentials-at-rest-encryption | observability-security | `tools/lib_credentials.py`<br>`tools/db.py` | 4 | 5 | low | S |
| http-security-middleware | observability-security | `tools/api_server.py`<br>`tools/lib_security.py` | 5 | 4 | medium | S |
| sqlite-data-layer | database-data | `tools/db.py` | 5 | 4 | medium | M |
| fts5-embedding-recall | search-filtering | `tools/lib_recall.py`<br>`tools/db.py` | 3 | 3 | medium | M |
| backup-restore-offsite | devops-deploy | `tools/lib_backup.py`<br>`tools/api_backups.py`<br>`tools/fake_s3.py`<br>`dashboard/src/api/client.js` | 5 | 5 | medium | M |
| health-endpoint-probes | observability-security | `tools/lib_health.py` | 5 | 5 | low | S |
| supervised-background-loops | jobs-queues-cron | `tools/lib_runtime.py`<br>`tools/api_server.py`<br>`tools/lib_writer.py` | 5 | 5 | medium | M |
| posting-clock-and-pause-gates | jobs-queues-cron | `tools/lib_gate.py`<br>`tools/lib_autonomy.py`<br>`tools/lib_golive.py`<br>`tools/api_golive.py`<br>`tools/api_server.py`<br>`dashboard/src/app/PublishingBanner.jsx` | 3 | 4 | medium | M |
| exactly-once-send-claim | jobs-queues-cron | `tools/lib_publish.py`<br>`tools/lib_post_state.py`<br>`tools/lib_gate.py`<br>`tools/db.py` | 4 | 5 | high | L |
| provider-adapter-contract | third-party-integrations | `tools/lib_publish.py`<br>`tools/lib_direct_http.py`<br>`tools/lib_direct_sync.py`<br>`tools/lib_direct_ids.py`<br>`tools/lib_direct_flags.py` | 4 | 5 | medium | M |
| oauth-connect-engine | auth-identity | `tools/lib_oauth.py`<br>`tools/lib_direct_auth.py`<br>`tools/api_oauth.py`<br>`dashboard/src/pages/brands/OAuthCallback.jsx`<br>`dashboard/src/lib/oauthReturn.js`<br>`tools/fake_oauth.py` | 4 | 4 | medium | L |
| network-quota-budget-counters | third-party-integrations | `tools/lib_direct_budget.py`<br>`tools/db.py` | 3 | 4 | low | S |
| direct-network-providers | third-party-integrations | `tools/lib_provider_linkedin.py`<br>`tools/lib_provider_x.py`<br>`tools/lib_provider_meta.py`<br>`tools/lib_provider_youtube.py`<br>`tools/lib_metrics_meta.py`<br>`tools/lib_metrics_x.py`<br>`tools/lib_metrics_youtube.py`<br>`tools/lib_youtube.py`<br>`tools/fake_x.py`<br>`tools/fake_meta.py`<br>`tools/fake_google.py`<br>`tools/fake_linkedin.py` | 3 | 4 | medium | L |
| postiz-client | third-party-integrations | `tools/lib_postiz.py`<br>`tools/lib_postiz_sync.py`<br>`tools/api_postiz.py`<br>`tools/fake_postiz.py` | 3 | 4 | medium | M |
| llm-gateway-failover | ai-llm | `tools/lib_llm.py` | 5 | 5 | low | M |
| llm-cost-ledger-budget | ai-llm | `tools/lib_usage.py`<br>`tools/api_usage.py` | 5 | 4 | low | S |
| output-quality-gate | ai-llm | `tools/lib_honesty.py`<br>`tools/lib_critic.py`<br>`tools/lib_originality.py`<br>`tools/lib_observatory.py`<br>`tools/lib_audience.py` | 3 | 4 | medium | M |
| humanizer | ai-llm | `tools/lib_humanizer.py` | 3 | 3 | medium | S |
| bandit-learning-memory | ai-llm | `tools/lib_memory.py`<br>`tools/api_memory.py`<br>`tools/lib_recall.py` | 3 | 4 | medium | M |
| content-generation-pipeline | domain-vertical | `tools/lib_generate.py`<br>`tools/lib_hooks.py`<br>`tools/lib_hook_judge.py`<br>`tools/lib_psychology.py`<br>`tools/lib_viral_templates.py`<br>`tools/lib_content_dna.py`<br>`tools/lib_winning_posts.py`<br>`tools/lib_repurposer.py`<br>`tools/lib_playbook.py`<br>`tools/platform_router.py`<br>`tools/calendar_engine.py`<br>`tools/auto_cycle.py`<br>`tools/compile_brain.py`<br>`tools/content_brain.json`<br>`tools/knowledge` | 2 | 4 | high | L |
| scraping-trend-ingestion | scraping-ingestion | `tools/lib_apify_scrapers.py`<br>`tools/lib_trend_radar.py`<br>`tools/lib_rss_curation.py`<br>`tools/lib_competitors.py`<br>`tools/lib_mentions.py`<br>`tools/api_competitors.py`<br>`tools/api_mentions.py`<br>`tools/api_rss.py`<br>`tools/fetch_seo_insights.py` | 3 | 4 | medium | M |
| brand-discovery-profile | content-seo-marketing | `tools/lib_brand_discovery.py`<br>`tools/lib_brand_profile.py`<br>`tools/lib_brand.py`<br>`tools/lib_brand_style.py`<br>`tools/api_brand.py` | 3 | 4 | medium | L |
| metrics-null-vs-zero-sync | analytics-reporting | `tools/lib_metrics_sync.py`<br>`tools/lib_direct_metrics.py`<br>`tools/lib_analytics.py`<br>`tools/api_analytics.py`<br>`tools/api_metrics_sync.py`<br>`tools/metrics_fixtures.py` | 3 | 4 | medium | L |
| comments-inbox-reply-pipeline | messaging-notifications | `tools/lib_comments.py`<br>`tools/lib_comments_sync.py`<br>`tools/api_comments.py`<br>`dashboard/src/pages/inbox` | 3 | 4 | high | L |
| telegram-notifier-ops-alerts | messaging-notifications | `tools/lib_telegram.py`<br>`tools/lib_ops_alerts.py`<br>`tools/fake_telegram.py`<br>`tools/api_telegram.py` | 5 | 5 | low | M |
| telegram-approval-bot | messaging-notifications | `tools/lib_telegram_bot.py`<br>`tools/api_telegram.py`<br>`tools/send_telegram_approval.py`<br>`tools/telegram_receiver.py` | 3 | 4 | medium | M |
| two-gate-approval-plan | domain-vertical | `tools/lib_plan.py`<br>`tools/api_plan.py`<br>`dashboard/src/pages/review`<br>`dashboard/src/pages/calendar` | 3 | 4 | high | M |
| public-share-links | other | `tools/api_links.py`<br>`tools/api_bio.py`<br>`tools/api_reports.py`<br>`tools/lib_plan.py`<br>`dashboard/src/SharedCalendar.jsx`<br>`dashboard/src/PublicBioPage.jsx`<br>`dashboard/src/PublicReportPage.jsx` | 3 | 4 | medium | M |
| brand-timezone-clock | other | `tools/lib_zone.py`<br>`dashboard/src/lib/zone.js`<br>`dashboard/src/app/useZone.js` | 4 | 4 | low | S |
| legal-pages | other | `tools/lib_legal.py` | 3 | 3 | low | S |
| image-generation-and-qa | storage-media | `tools/lib_codex_images.py`<br>`tools/lib_gemini_images.py`<br>`tools/lib_image_qa.py`<br>`tools/lib_higgsfield.py`<br>`tools/lib_pictures.py`<br>`tools/lib_media_rules.py`<br>`tools/lib_assets.py`<br>`tools/api_pictures.py`<br>`tools/api_assets.py` | 3 | 4 | medium | M |
| template-svg-renderer-layers | documents-pdf-export | `tools/lib_designs.py`<br>`tools/lib_layers.py`<br>`tools/lib_layers_ai.py`<br>`tools/design_templates.json`<br>`tools/fonts`<br>`tools/api_designs.py`<br>`tools/api_layers.py`<br>`tools/api_carousels.py`<br>`tools/lib_carousel.py` | 3 | 4 | high | L |
| fake-network-test-harness | testing-qa | `tools/conftest.py`<br>`tools/fake_postiz.py`<br>`tools/fake_telegram.py`<br>`tools/fake_oauth.py`<br>`tools/fake_google.py`<br>`tools/fake_meta.py`<br>`tools/fake_x.py`<br>`tools/fake_linkedin.py`<br>`tools/fake_s3.py`<br>`tools/media_fixtures.py`<br>`tools/metrics_fixtures.py`<br>`tools/ui_dist.py`<br>`tools/testdata/layers_ai` | 5 | 5 | low | M |
| dashboard-api-client-and-shell | app-shell-desktop-mobile | `dashboard/src/api/client.js`<br>`dashboard/src/api/queries.js`<br>`dashboard/src/api/errors.js`<br>`dashboard/src/api/apiBase.js`<br>`dashboard/src/api/refreshKeys.js`<br>`dashboard/src/app/Auth.jsx`<br>`dashboard/src/app/ErrorBoundary.jsx`<br>`dashboard/src/app/ConnectionBanner.jsx`<br>`dashboard/src/app/AppShell.jsx`<br>`dashboard/src/app/CommandPalette.jsx`<br>`dashboard/src/ui/query.jsx`<br>`dashboard/src/main.jsx`<br>`dashboard/vite.config.js` | 4 | 4 | medium | M |
| dev-process-docs | dev-process-agents | `gemini.md`<br>`findings.md`<br>`task_plan.md`<br>`progress.md`<br>`architecture`<br>`docs/plans`<br>`docs/research`<br>`docs/DEPLOY.md`<br>`tools/knowledge` | 4 | 3 | low | S |
| retry-backoff | other | `tools/lib_retry.py` | 3 | 3 | low | S |

Scores: reuse 1-5 (5 = needed in nearly every app), maturity 1-5 (5 = tests plus production evidence plus documented lessons), coupling = entanglement with this repo's domain, effort S (hours) / M (a day) / L (several days).

## Module notes

### safe-boot-preflight: Safe boot preflight and data-path authority

- Summary: Refuses to start when it would be unsafe: no APP_PASSWORD on a public bind, no mounted volume, unwritable data dir, a damaged SQLite file (quick_check), or DB/media outside the data dir. Prints a 'CONTENT MACHINE WILL NOT START' banner, exits 78 and pauses 10s so the platform does not restart-loop. serve.py then os.execvp's into uvicorn so the server itself receives SIGTERM; lib_paths is the single source of DATA_DIR/DB_PATH/GENERATED_MEDIA_DIR.
- Interface: python -m tools.serve (entrypoint); lib_preflight checks run before bind, exit code 78, banner text; lib_paths exposes the resolved data/db/media/backup paths; serve.py auto-sets TRUSTED_PROXY_IPS to Railway's 100.64.0.0/10,fd12::/16 when on Railway.
- External dependencies and env var names: env: DATA_DIR, DB_PATH, GENERATED_MEDIA_DIR, BACKUP_DIR, REQUIRE_VOLUME, REQUIRE_APP_PASSWORD, ALLOW_OPEN_ACCESS, BIND_HOST, PORT, TRUSTED_PROXY_IPS, STARTUP_REFUSAL_PAUSE_SECONDS, uvicorn
- Parameterise: Product name in the banner; volume mount path; which checks are fatal (a flag per check); move the Railway CIDR constants into config; replace the uvicorn target 'tools.api_server:app'; serve.py also applies a staged restore (lib_backup) before it starts uvicorn.
- Gotchas: exists because docs/plans/golive-brief.md found state written outside the volume was wiped on every deploy and PID 1 was sh so SIGTERM never reached the app; the 10s refusal pause is deliberate to stop a restart loop; tools/ is a flat bare-name import layout that relies on sys.path.
- Tests that exist: test_hosting_start, test_hosting_state, test_api_startup.
- Scores: reuse 5, maturity 5, coupling low, effort S

### docker-railway-deploy-template: Docker + Railway deploy template and runbook

- Summary: Two-stage image (node:22-alpine builds the Vite dashboard, python:3.11-slim runs the API and serves the built dist), tini as ENTRYPOINT, HEALTHCHECK curl /api/health, fonts for Latin and Devanagari, data-dir ENV defaults, and a 16-section Railway runbook (volume, env tables, CREDENTIALS_KEY, Telegram, backups and restore, staged go-live, direct connections, cost model).
- Interface: railway.toml: healthcheckPath=/api/health, healthcheckTimeout=120, restartPolicyType=ALWAYS, numReplicas=1. Dockerfile ENV: DATA_DIR=/app/data, REQUIRE_VOLUME=true, REQUIRE_APP_PASSWORD=true; CMD python -m tools.serve.
- External dependencies and env var names: Railway, node:22-alpine, python:3.11-slim, apt: gcc, libffi-dev, libssl-dev, curl, fonts-dejavu-core, fonts-liberation, fonts-noto-core, tini
- Parameterise: Remove the Codex CLI install step and codex-auth symlink for apps that do not use it; swap font packages; replace cm.gruworks.com examples in DEPLOY.md and .env.template; make the dashboard build stage optional.
- Gotchas: numReplicas must stay 1 because SQLite and the in-process loops and rate limiter are single-process; the Dockerfile pipes https://chatgpt.com/codex/install.sh into sh, an unpinned remote script; .env.template holds names with empty or placeholder values only.
- Tests that exist: test_ui_dist builds dist and fails rather than skips; no CI config exists (no .github).
- Scores: reuse 5, maturity 4, coupling low, effort S

### password-session-auth: Single-password session auth with throttle and CSRF

- Summary: One door for a password: POST /api/auth/login returns a random session token stored only as a sha256 hash in auth_sessions, bound to a PBKDF2 (150k iterations) fingerprint of APP_PASSWORD so changing the password signs everyone out. Idle expiry 7 days, hard max 30. Cookie cm_session is HttpOnly, SameSite=Strict, Secure on https. CSRF by a required X-Requested-With: content-machine header plus an Origin check. Wrong-password limiter 5 per 15 min per visitor (IPv4 or IPv6 /64), 0.4s failure pause, a pre-check on bad bearer tokens, constant-time compare of digests. Optional bearer token via want_token, scoped IMAGE_API_KEYS that open only /api/images/*. Frontend AuthGate checks health.auth_required then the session and shows SignIn.
- Interface: POST /api/auth/login {password, want_token}; session/logout under /api/auth/*; auth_middleware protects /api*, /trigger, /docs; open paths /api/health, /api/auth/*, /api/telegram/webhook (own secret) and public prefixes /api/calendar/public/, /api/plan/public/, /api/bio/public/, /api/reports/public/; React <AuthGate>, api.login(), onUnauthorized(), setAuthRequired().
- External dependencies and env var names: env: APP_PASSWORD, IMAGE_API_KEYS, CORS_ORIGINS, TRUST_PROXY, stdlib hashlib/hmac/secrets
- Parameterise: Cookie name, expiry numbers, limiter numbers, the public-path allowlist; for a multi-user app replace the single-password fingerprint with a users table (none exists here); lift the middleware out of the 4,750-line api_server.py.
- Gotchas: the original defects were a static session token and unlimited guessing (~620/s via an X-App-Token header); with no APP_PASSWORD the API was open (now refused at boot); a stale 401 must still carry security headers; there are no roles, share links are the only other credential.
- Tests that exist: test_security_login, test_security_headers_on_401, test_ratelimit.
- Scores: reuse 5, maturity 5, coupling low, effort M

### sliding-window-rate-limiter: In-process sliding-window rate limiter with trusted-proxy client IP

- Summary: Per-key sliding window keyed on client_ip. X-Forwarded-For is honoured only when the direct peer is inside TRUSTED_PROXY_IPS (empty means trust nothing). Named limiters: ai 20/min, cycle 5/min, auth 10/min, ops 20/min, login 30/min, discovery 6/min, design preview 180/min, design render 30/min, bulk upload 10/min.
- Interface: client_ip(request); named limiter objects checked in route handlers or dependencies; returns 429 with a retry hint.
- External dependencies and env var names: env: TRUSTED_PROXY_IPS, TRUST_PROXY
- Parameterise: The named-limiter table; swap the in-memory dict for Redis if ever multi-replica.
- Gotchas: state is in process memory so it resets on restart and does not span replicas; trusting X-Forwarded-For from an untrusted peer lets a client spoof its IP, hence the CIDR allowlist.
- Tests that exist: test_ratelimit.
- Scores: reuse 5, maturity 4, coupling low, effort S

### ssrf-guard: SSRF-safe outbound fetch

- Summary: Resolves the host, refuses private/loopback/link-local targets, re-checks the actual connected peer IP after connect (defeats DNS rebinding), re-validates every redirect (max 5 hops) and caps the echoed error body at 200 characters. Used by brand discovery, design fetches, media fetches, Apify colour fetch and Postiz URL handling.
- Interface: A guarded GET/fetch helper that other lib_* modules call instead of requests directly; an explicit private-URL opt-out is used for the Postiz URL.
- External dependencies and env var names: requests, env: POSTIZ_ALLOW_PRIVATE_URL (opt-out for Postiz only)
- Parameterise: Allowlist/denylist ranges and the opt-out hook; hard-wire into the app's single HTTP client so no module can bypass it.
- Gotchas: a _PeerChecked https super() bug was fixed; checking only the resolved name (not the connected peer) is the classic bypass this module closes.
- Tests that exist: test_ssrf_guard, test_brand_discovery_ssrf, test_designs_ssrf, test_postiz_ssrf, test_apify_color_ssrf, test_fetch_media_bytes_ssrf.
- Scores: reuse 5, maturity 5, coupling low, effort S

### secret-redaction-logging: Secret redaction for logs and stdout plus structured logger

- Summary: lib_redact scrubs stdout/stderr and log text: values of secret-named env vars, a by-value registry of live channel tokens, token shape regexes (Telegram bot token, Bearer, Google ya29/1// /GOCSPX, Meta EAA, sk-, AIza, ghp), and URL query strings; ReDoS-hardened. lib_logger emits structured JSON logs with 7-day retention.
- Interface: lib_redact.install(streams=bool) at process start (child processes call it too, auto_cycle does with CM_SERVE); scrub helpers used by lib_direct_http.error_snippet and safe_exception_text; lib_logger.get_logger(name).
- External dependencies and env var names: stdlib only, env: CM_SERVE
- Parameterise: Add the new app's token shapes and secret env names to the regex/registry tables; keep lib_redact import-free so it can be imported first.
- Gotchas: tokens leaked through fb_exchange_token, upload_id and JSON-form bodies before being added; an earlier regex was ReDoS-prone (lookbehind fix) hence the speed test; subprocesses must install it themselves.
- Tests that exist: test_redact_tokens, test_redact_speed, test_meta_token_redaction.
- Scores: reuse 5, maturity 5, coupling low, effort S

### credentials-at-rest-encryption: Credentials encrypted at rest (Fernet) with locked-state handling

- Summary: Optional Fernet encryption of stored secrets (channels.credentials_json, secret keys in app_settings) with an 'enc:v1:' prefix. cryptography is imported lazily only when CREDENTIALS_KEY is set. Without the key the data is stored plain and flagged; with a wrong or missing key an encrypted value is reported as locked and is never overwritten; the key is never logged. db.protect_stored_credentials() seals existing rows.
- Interface: seal/open helpers around a string value; locked-state reporting surfaced in the dashboard; db.protect_stored_credentials().
- External dependencies and env var names: cryptography >=42, env: CREDENTIALS_KEY
- Parameterise: Key rotation (v1 prefix leaves room for v2); which settings keys count as secret.
- Gotchas: losing CREDENTIALS_KEY makes saved connections unreadable (documented in docs/DEPLOY.md); never write a blank over an unreadable value.
- Tests that exist: test_credentials.
- Scores: reuse 4, maturity 5, coupling low, effort S

### http-security-middleware: HTTP security headers, secret-safe responses, CORS and caching middleware

- Summary: Middleware stack in api_server: CSP, X-Frame-Options, X-Content-Type-Options nosniff, Referrer-Policy (no-referrer on /oauth/), CORS from CORS_ORIGINS, SecretSafeJSONResponse (strips upload_session), auth middleware, and cache/gzip behaviour for the built dashboard. Headers are also applied to 401 responses.
- Interface: Starlette middlewares registered on the FastAPI app; SecretSafeJSONResponse as default_response_class.
- External dependencies and env var names: fastapi, env: CORS_ORIGINS, PUBLIC_BASE_URL, DASHBOARD_URL
- Parameterise: CSP sources per app; list of keys the response class strips; extract from the monolithic api_server.py into a standalone module.
- Gotchas: route shadowing (a catch-all hiding an API route) has its own test; middleware only read at the top of api_server.py, details not verified line by line.
- Tests that exist: test_security_headers_on_401, test_static_cache_headers, test_gzip_compression, test_route_shadowing, test_api_routes.
- Scores: reuse 5, maturity 4, coupling medium, effort S

### sqlite-data-layer: SQLite data layer: additive migrations, per-module tables, settings KV

- Summary: Raw sqlite3 with WAL and foreign_keys=ON, no ORM. init_db() runs CREATE TABLE IF NOT EXISTS then _migrate(con), an additive PRAGMA table_info + ALTER TABLE ADD COLUMN dictionary (about 60 migrated jobs columns, v5..v19 comments). repair_virtual_tables() rebuilds FTS5 tables after shadow-table loss. app_settings is a key/value store whose secret keys are sealed via lib_credentials. Modules own their tables and create them lazily (auth_sessions, llm_usage, memory_*). Every timestamp is UTC text; client_id FKs use ON DELETE CASCADE or SET NULL. 5,470 lines, domain tables mixed in.
- Interface: db._conn(), init_db(), _migrate(con), repair_virtual_tables(), protect_stored_credentials(), app_settings get/set helpers, spend_direct_usage().
- External dependencies and env var names: sqlite3 (stdlib), env: DB_PATH
- Parameterise: Extract only the connection/PRAGMA setup, the additive-migration helper, the settings KV and the repair routine (a few hundred lines); leave the clients/jobs/channels/comments tables behind; the tenant unit 'client' (brand) is domain naming.
- Gotchas: 'Page N: never used' integrity messages are harmless but real damage is not, so start-up runs quick_check and VACUUM; FTS5 virtual tables break when shadow tables are lost; additive-only migrations mean no column drops or type changes; single-writer SQLite caps scale-out.
- Tests that exist: no test_db file; every test runs against a forced temp DB_PATH from conftest.py.
- Scores: reuse 5, maturity 4, coupling medium, effort M

### fts5-embedding-recall: FTS5 BM25 plus NumPy embedding recall with RRF merge

- Summary: Semantic memory search without a vector extension: FTS5 BM25 and NumPy cosine over stored embedding vectors, merged by reciprocal-rank fusion; tables memory_notes, memory_note_vectors, memory_phrases are created lazily and repaired by repair_virtual_tables().
- Interface: Index a note, query by text, return merged ranking; first-use setup path.
- External dependencies and env var names: numpy >=1.26, an embedding source (not examined in detail), SQLite FTS5
- Parameterise: Embedding provider and vector dimension; table names; per-tenant scoping key.
- Gotchas: read by docstring and outline only; no sqlite-vec by design so cost is linear in note count.
- Tests that exist: test_recall_setup, test_recall_first_use.
- Scores: reuse 3, maturity 3, coupling medium, effort M

### backup-restore-offsite: Online SQLite backup, verified restore, optional S3 offsite

- Summary: Uses the SQLite online backup API, runs an integrity check, adds a media tarball and a sha256 manifest, rotates old sets, and uploads to any S3-compatible bucket with a hand-rolled SigV4 (no boto). Restores are staged and applied at the next start; after a restore publishing is paused and carry_over_what_went_out preserves the record of what was already sent so posts are not duplicated. run_if_due is driven by a server loop.
- Interface: CLI: python -m tools.lib_backup backup|list|verify|restore|clean|offsite-test; REST router api_backups.py; run_if_due(); health probe for 'backup is late'.
- External dependencies and env var names: env: BACKUP_ENABLED, BACKUP_INTERVAL_HOURS, BACKUP_KEEP, BACKUP_DIR, BACKUP_S3_ENDPOINT, BACKUP_S3_BUCKET, BACKUP_S3_ACCESS_KEY, BACKUP_S3_SECRET_KEY, BACKUP_S3_REGION, BACKUP_S3_PREFIX, BACKUP_S3_KEEP, BACKUP_S3_ADDRESSING, MAX_RESTORE_UPLOAD_MB
- Parameterise: The carry-over step is specific to the jobs/publish_log tables; make it a hook. Table list for the media tarball.
- Gotchas: a restore once could re-send posts, hence 'publishing paused after restore'; a volume and the S3 offsite bucket are the only durable stores; body of the 1,500-line file read by docstring and outline only.
- Tests that exist: test_backup with fake_s3.
- Scores: reuse 5, maturity 5, coupling medium, effort M

### health-endpoint-probes: Truthful health endpoint with pluggable probes

- Summary: /api/health returns healthy, degraded or unhealthy, with HTTP 503 when unhealthy so the platform and uptime monitors notice. Probes cover db, volume, engine pulse, posting clock, syncs, backups and Telegram. The engine state arrives through set_pulse_probe so the module does not import the server.
- Interface: health report dict plus HTTP status; set_pulse_probe(callable); probes registered by lib_runtime restarters.
- External dependencies and env var names: lib_paths, lib_preflight, lib_redact
- Parameterise: Which probes are fatal versus degraded; the probe list per app.
- Gotchas: the original /api/health returned healthy unconditionally, so Railway restarts and monitors learned nothing; the frontend also reads auth_required from this endpoint.
- Tests that exist: no test file named for it (hosting tests may cover it; not opened).
- Scores: reuse 5, maturity 5, coupling low, effort S

### supervised-background-loops: Supervised in-process loops with graceful shutdown

- Summary: A small runtime for background work inside one server process: asyncio loops each on their own clock (autonomy pulse 900s, posting clock 60s, Postiz/direct/metrics/comments syncs, ops alerts every 5 minutes, backup run_if_due, session pruning), restarters limited to 3 restarts per hour per loop, probes feeding health, tracked child processes for auto_cycle.py and blog_scheduler.py (run_tracked), and graceful stop (begin_stop, track_pass/wait_for_passes, track_thread, terminate_children, SHUTDOWN_PATIENCE_SECONDS). lib_writer is a bounded write-on-approve worker pool.
- Interface: lib_runtime.run_tracked, restarters, track_pass/wait_for_passes, track_thread, begin_stop, terminate_children; the loops are declared in api_server startup; DISABLE_WORKERS stops all of them.
- External dependencies and env var names: env: DISABLE_WORKERS, AUTONOMOUS_MODE, AUTONOMY_INTERVAL_SECONDS, POSTING_CLOCK_SECONDS, WRITE_ON_APPROVE, WRITER_WORKERS, SHUTDOWN_PATIENCE_SECONDS, RAILWAY_DEPLOYMENT_DRAINING_SECONDS, uvicorn --timeout-graceful-shutdown 25
- Parameterise: The loop registry (names, intervals, probe ids) lives in api_server.py and must be extracted into a declarative table; swap to a real queue if multi-replica.
- Gotchas: posting once ran only inside the drafting pulse so a stuck draft blocked sends (now a separate clock); sync clocks are deliberately immune to the engine pause switch; everything is in-process so numReplicas must be 1; lib_runtime read to line 200 only.
- Tests that exist: test_auto_cycle_pulse_lock, test_stale_sweep, test_write_on_approve, test_api_startup.
- Scores: reuse 5, maturity 5, coupling medium, effort M

### posting-clock-and-pause-gates: Posting clock, persisted pause switches and go-live readiness

- Summary: Publishing pause is stored in app_settings (survives restart), with an engine-enabled switch, per-brand pause, posting rules (daily_cap 2, spacing 30 min, late window 60 min, max 3 sends per sweep) and a readiness checklist (lib_golive) plus a stricter autonomy readiness gate for unattended runs. A separate 60s posting clock sends due posts with per-channel caps.
- Interface: gate state getters/setters, readiness checklist endpoints under api_golive.py, a banner component showing paused state.
- External dependencies and env var names: env: USE_LIVE_POSTING, AUTONOMOUS_MODE, POSTING_CLOCK_SECONDS
- Parameterise: Rule numbers; the checklist items; generalise 'posting' to any irreversible outbound action.
- Gotchas: the pause flag was originally in memory and reset on restart; the posting clock must not share a pulse with drafting; times are UTC internally so a '9am' post must be converted through the brand zone.
- Tests that exist: test_publish_gate, test_scheduling_slots.
- Scores: reuse 3, maturity 4, coupling medium, effort M

### exactly-once-send-claim: Exactly-once send engine: claim, Unconfirmed, lookup, heartbeat

- Summary: The pattern for any irreversible external call. A job moves Draft, Planned, Pending Approval, Scheduled, Posted, Rejected, Error, Unconfirmed, Ready to post. Before the network is touched an atomic claim writes '[attempting] provider ts UTC' into last_publish_error; a lost response after the network may have accepted the post becomes Unconfirmed and is never auto-retried, the network is asked, and a person resolves it. Long uploads call send_heartbeat/touch_claim so the stale-claim sweep (10 min) does not settle them as dead; sent_json records what went out; the honesty check is re-run at send time (hold_approved_post); a Test channel rehearses without a request.
- Interface: lib_publish.publish_job and the per-provider send path; lib_post_state status constants and transitions; publish_log rows; Ready to post for manual hand-off.
- External dependencies and env var names: env: USE_LIVE_POSTING, POSTIZ_RELEASE_ATTEMPTS, POSTIZ_RELEASE_INTERVAL, MAX_VIDEO_UPLOAD_MB
- Parameterise: Replace 'job/post' with a generic outbox row (id, status, claim marker, provider, sent record); keep the state machine and claim primitive; the 4,455-line lib_publish.py mixes in platform content rules that must be split out.
- Gotchas: the go-live brief found an auto-retry after a lost response produced up to 3 copies of a post; a Posted post could be re-sent through the API; link tracking once put localhost into public posts; long uploads were settled dead by the sweep.
- Tests that exist: test_publish_core, test_publish_gate, test_publish_ownership, test_publish_rehearsal, test_stale_sweep, test_crosspost_partial_failure, test_integration_send, test_finalize_job_attribution, test_postiz_regressions.
- Scores: reuse 4, maturity 5, coupling high, effort L

### provider-adapter-contract: Provider adapter contract and failure classifier

- Summary: A common shape for every outbound integration: BaseProvider/PublishResult in lib_publish, one HTTP seam (lib_direct_http) with per-host test overrides, mandatory timeouts, and classify_failure_kind that reads status plus the body to return one of auth, permission, forbidden_action, quota, rate_limited, server, bad_request. Only 'auth' means reconnect the channel. error_snippet and safe_exception_text scrub tokens. lib_direct_sync periodically checks connections and looks up in-doubt sends.
- Interface: BaseProvider methods (send, find_sent_post, read_status, read_metrics, read_comments, reply, capabilities); lib_direct_http.request(..., transport=) and classify_failure_kind; request() calls requests.<method> by name so tests can patch.
- External dependencies and env var names: requests, env: ALLOW_TEST_API_BASES, DIRECT_API_BASE_<NAME> (loopback only, tests)
- Parameterise: HOSTS table and FAILURE_KINDS vocabulary; capability flags per provider.
- Gotchas: a body-blind '403 means expired' rule used to expire healthy channels; a duplicate-post 403 or a spent quota must never look like a dead token; test API-base overrides are honoured only for loopback addresses.
- Tests that exist: test_fake_networks, test_direct_sync, test_direct_ids, test_provider_x, test_provider_meta, test_provider_youtube, test_provider_linkedin.
- Scores: reuse 4, maturity 5, coupling medium, effort M

### oauth-connect-engine: OAuth connect engine with token refresh and account chooser

- Summary: One fixed callback (/oauth/callback) for every network, with state stored hashed in oauth_pending (15-minute TTL, survives restart), adapters for Google, Meta, X (PKCE), LinkedIn and LinkedIn Page, an account/page chooser, capabilities derived from the scopes actually granted, revoke on disconnect, token refresh under a per-channel lock that persists a rotated refresh token before use, NeedsReconnect signalling, and a channel_identity fingerprint so a reconnect keeps the Live switch.
- Interface: GET /oauth/callback (outside /api, sign-in enforced by AuthGate), connect/start endpoints in api_oauth.py, lib_direct_auth.expiry_view and refresh helpers.
- External dependencies and env var names: env: LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET, LINKEDIN_CMA_CLIENT_ID, LINKEDIN_CMA_CLIENT_SECRET, X_CLIENT_ID, X_CLIENT_SECRET, META_APP_ID, META_APP_SECRET, META_LOGIN_CONFIG_ID, META_GRAPH_VERSION, YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, PUBLIC_BASE_URL
- Parameterise: Provider adapter table and scope sets; the channels table shape; the post-connect landing route.
- Gotchas: OAuth state held in memory was lost on restart; X refresh tokens raced; Google apps in 'Testing' expire tokens after 7 days; LinkedIn tokens last 60 days with no refresh; a reconnect once silently demoted a Live channel to Test; Referrer-Policy no-referrer on /oauth/.
- Tests that exist: test_oauth_flow, test_oauth_redirect_safety, test_direct_auth, test_channel_identity, test_connect_status, test_ui_connect, with fake_oauth/fake_google/fake_meta/fake_x/fake_linkedin.
- Scores: reuse 4, maturity 4, coupling medium, effort L

### network-quota-budget-counters: Per-network quota and budget counters

- Summary: spend(channel_id, kind, amount, limit=...) atomically counts a metered call against the network's own day: midnight Pacific for YouTube, UTC for X and LinkedIn (X also a UTC calendar-month dollar kind), a rolling 24h in hour buckets for Meta. When over budget nothing is added and the reset moment is returned. A spent budget pauses that call type for that channel and never blocks posting. Table direct_usage PK (channel_id, day, kind).
- Interface: spend(), LIMITS defaults, db.spend_direct_usage.
- External dependencies and env var names: zoneinfo, env: X_MONTHLY_BUDGET_USD, X_DAILY_READ_BUDGET_USD
- Parameterise: LIMITS table and the network-day rules.
- Gotchas: the 'day' differs by network, so a single UTC day counter would mis-budget YouTube and Meta.
- Tests that exist: no test file named for it (covered indirectly by comments/metrics sync tests; not verified).
- Scores: reuse 3, maturity 4, coupling low, effort S

### direct-network-providers: Direct social network providers (LinkedIn, X, Meta, YouTube)

- Summary: Four providers behind the adapter contract. LinkedIn profile: post only (text, image, multi-image, PDF carousel), 150 calls/member/day, a 201 without x-restli-id is Unconfirmed, no numbers or comments. X: OAuth2 PKCE with pay-per-use cost modelling. Meta: Facebook Page and Instagram via Graph v25.0 and Facebook Login for Business. YouTube: resumable upload plus Data/Analytics/Reporting APIs, 100 uploads/day counter.
- Interface: Each module exposes a provider class implementing the contract plus capabilities(); readers register through lib_direct_metrics.register_reader.
- External dependencies and env var names: env: LINKEDIN_API_VERSION (default 202608), X_MONTHLY_BUDGET_USD, X_DAILY_READ_BUDGET_USD, X_MENTION_NAMES, META_GRAPH_VERSION, YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET
- Parameterise: Version and scope constants; the budgets; which capabilities to enable.
- Gotchas: unverified items in docs/plans/direct-connections-brief.md Appendix B (YouTube may force direct uploads private, Meta dev-mode posts visible only to app roles, X reply restrictions since 2026-02-23); LinkedIn sunsets API versions yearly and answers 426 for a retired one; read mostly by docstring.
- Tests that exist: test_provider_linkedin, test_provider_x, test_provider_meta, test_provider_youtube, test_metrics_meta, test_metrics_x, test_metrics_youtube, test_x_threads, test_comments_x.
- Scores: reuse 3, maturity 4, coupling medium, effort L

### postiz-client: Postiz scheduler client and sync

- Summary: Speaks the public HTTP API of a self-hosted Postiz instance (holds OAuth for ~40 networks). Publishing is asynchronous so the permalink is read back later; analytics arrive as labels, not fields, and are mapped by an in-repo table with unmapped labels returned verbatim; a metric not measured is absent, never zero. A periodic sync reads results and metrics.
- Interface: create_post, listing and analytics calls, sync loop, REST settings router, fake_postiz with fault switches (unauthorized, drop_after_create, hang_after_create...).
- External dependencies and env var names: env: POSTIZ_URL, POSTIZ_API_KEY, POSTIZ_ALLOW_PRIVATE_URL, POSTIZ_RELEASE_ATTEMPTS, POSTIZ_RELEASE_INTERVAL, POSTIZ_SYNC_SECONDS, requests
- Parameterise: The label-to-field mapping table; base URL and key.
- Gotchas: the label mapping is the part most likely to drift when Postiz updates; Postiz is AGPL-3.0 so only its API is used, nothing is vendored.
- Tests that exist: test_postiz, test_postiz_api, test_postiz_regressions, test_postiz_route, test_postiz_ssrf, test_w4_final_postiz.
- Scores: reuse 3, maturity 4, coupling medium, effort M

### llm-gateway-failover: LLM gateway with provider failover, tiers and budget guard

- Summary: The single door to models: generate_text, generate_json, extract_json, provider_status. Chain Anthropic then Gemini with a failed provider moved last for a 120s cooldown, tiers quality and fast, typed LLMError codes (provider_busy, quota, rejected, budget, not_configured) with retry_after, a monthly INR budget guard, placeholder-key rejection (real keys must start sk-ant- or AIza), and a remembered Gemini key refusal in app_settings so a billing-held key stops looking configured.
- Interface: lib_llm.generate_text(prompt, tier=...), generate_json(...), extract_json(text), provider_status(); LLMError(code, retry_after).
- External dependencies and env var names: anthropic >=1.0, env: ANTHROPIC_API_KEY, GEMINI_API_KEY, LLM_PROVIDER, ANTHROPIC_MODEL (claude-opus-5), ANTHROPIC_MODEL_FAST (claude-haiku-4-5), ANTHROPIC_EFFORT, GEMINI_MODEL (gemini-flash-latest), GEMINI_MODEL_FAST, MONTHLY_BUDGET_INR, USD_INR_RATE, AI_KEY_PROBE
- Parameterise: Provider chain and model names; budget currency and unit (INR here); remove app_settings coupling for the refusal memory or keep it behind a KV interface.
- Gotchas: Gemini billing-hold refusals look 'configured' without the remembered-refusal fix; older docs (architecture/*.md, findings.md) mention gpt-4o routing, which is stale; read the first ~330 lines plus outline.
- Tests that exist: test_lib_llm.
- Scores: reuse 5, maturity 5, coupling low, effort M

### llm-cost-ledger-budget: Per-call LLM cost ledger and monthly budget status

- Summary: Every model call is recorded in llm_usage with USD as the source of truth and INR via a manual rate. A PRICES table carries a source URL and checked date per entry; a model with no price is stored with priced=0 rather than guessed. Summaries and group_by feed the dashboard and the gateway's budget guard.
- Interface: record(...) per call, summary/group_by queries, budget status; REST router api_usage.py; dashboard usage queries.
- External dependencies and env var names: env: MONTHLY_BUDGET_INR, USD_INR_RATE
- Parameterise: PRICES table (lists claude-opus-5, claude-sonnet-5, claude-fable-5-1, claude-haiku-4-5, gemini-2.5-flash/pro/flash-lite and others); currency; a hardcoded USD_INR default of 94.69 must become config.
- Gotchas: AI image cost was ~2x the UI figure because a silent auto-remake was not counted; unpriced models must never read as free.
- Tests that exist: no test file named for it (test_picture_costs and test_lib_llm are nearby; not verified).
- Scores: reuse 5, maturity 4, coupling low, effort S

### output-quality-gate: Deterministic output quality gate (honesty, critic, originality, observatory)

- Summary: A reusable pattern of cheap deterministic checks around LLM output: lib_honesty blocks invented clients, quotes, stories and results (and is re-run at send time), lib_critic runs a 7-check scorer with pass threshold 7.0 and one repair cycle, lib_originality does stdlib near-duplicate detection, lib_observatory raises quality-drift alerts (an average of nothing is not zero), lib_audience adds an LLM holistic read with calibration.
- Interface: check functions returning a verdict with reasons; hold_approved_post in lib_publish consumes the honesty verdict; Telegram surfaces blocked drafts.
- External dependencies and env var names: lib_llm for the audience read only, stdlib
- Parameterise: The claim patterns and thresholds are copy-domain specific; the shape (verdict, reasons, repair loop, re-check at the irreversible step) is what to keep.
- Gotchas: drafts invented clients and quotes, and the old critic rewarded the phrase 'case study'; read by docstring and outline only.
- Tests that exist: test_honesty, test_honesty_review, test_honesty_seems, test_honesty_telegram, test_critic_info_gain, test_studio_originality_wiring, test_observatory, test_audience, test_slop.
- Scores: reuse 3, maturity 4, coupling medium, effort M

### humanizer: Humanizer: AI-tell scrubber

- Summary: Two-pass rewrite that removes 29 documented AI-writing patterns from a draft before the critic runs.
- Interface: Takes draft text, returns the rewritten text plus what it changed.
- External dependencies and env var names: lib_llm
- Parameterise: Pattern list and tone rules.
- Gotchas: docstring-level read only; an extra LLM pass adds cost recorded in llm_usage.
- Tests that exist: test_humanizer_judge_wiring, test_slop.
- Scores: reuse 3, maturity 3, coupling medium, effort S

### bandit-learning-memory: Bandit-based learning memory with event log

- Summary: A River UCB bandit chooses among options (hooks, templates, formats) using a scaled reward from measured results. The event log table is the source of truth and the model can be rebuilt from it; the learned model is pickled per River version; nothing is reported below MIN_N observations.
- Interface: record an event with a reward, ask for the next choice, REST router api_memory.py.
- External dependencies and env var names: river >=0.26,<0.27, numpy, tables memory_events, memory_models, memory_notes, memory_note_vectors, memory_phrases
- Parameterise: Arm definitions and reward scaling; per-tenant isolation key.
- Gotchas: River is pinned below 0.27 because pickled models are keyed by version; reward is biased by posting time (timing-bias test); read by docstring and outline.
- Tests that exist: test_memory, test_memory_performance, test_memory_timing_bias, test_delete_client_memory, test_dna_metrics_learning_isolation.
- Scores: reuse 3, maturity 4, coupling medium, effort M

### content-generation-pipeline: Brand-true content generation pipeline

- Summary: Brand block, winning examples, hook tournament, psychology and viral templates, structured JSON draft, humanise, platform format, critic with one repair, honesty check, audience read. The compiled content brain (compile_brain.py from tools/knowledge/*.md into content_brain.json) is the knowledge base. Domain-specific; valuable as a worked example of a multi-stage LLM pipeline with gates.
- Interface: lib_generate entry points called by studio and auto_cycle; platform_router and calendar_engine for per-platform rules and slots.
- External dependencies and env var names: lib_llm, lib_memory, lib_playbook
- Parameterise: Everything: brand block, platform specs, psychology and template libraries.
- Gotchas: architecture/01,02,03,05 and content_cycle.md describe the old Notion/GDrive design and are stale against this code; comments under posts are treated as untrusted data in prompts.
- Tests that exist: test_hook, test_hook_judge, test_hook_learning, test_psychology_intent_wiring, test_playbook_score_folding, test_content_platforms_wiring, test_auto_cycle_concept_gate, test_auto_cycle_escalation, test_auto_cycle_topic_wiring.
- Scores: reuse 2, maturity 4, coupling high, effort L

### scraping-trend-ingestion: Scraping and trend ingestion (Apify, RSS, Reddit)

- Summary: Apify over plain REST (no SDK) covering 11 platforms through 18 actors; a three-tier trend radar (RSS, Reddit anonymous JSON/RSS via feedparser, Apify); RSS curation with rss_sources/rss_items; competitor posts and benchmarks; brand mentions.
- Interface: Scraper functions returning normalised post/item dicts; REST routers per feature.
- External dependencies and env var names: env: APIFY_API_TOKEN, feedparser, requests, beautifulsoup4
- Parameterise: Actor table and platform list; item schema.
- Gotchas: actors drift as vendors change input schemas; a failed scrape raises an alert instead of silently returning empty; read by docstring only.
- Tests that exist: test_rss_curation, test_competitors, test_competitor_scrape_alert, test_competitor_benchmark, test_mentions, test_apify_color_ssrf.
- Scores: reuse 3, maturity 4, coupling medium, effort M

### brand-discovery-profile: Brand discovery and versioned Brand Profile

- Summary: Fetches a website through the SSRF guard, extracts voice, colours and facts, runs a questionnaire, and stores a versioned profile (brand_versions with draft, locked, archived). Downstream generation reads the locked version.
- Interface: discover(url), profile create/lock/archive endpoints, brand kit tokens.
- External dependencies and env var names: beautifulsoup4, lib_ssrf_guard, lib_llm, env: none specific
- Parameterise: Profile schema; discovery prompts; rate limit 'discovery' 6/min.
- Gotchas: draft to locked versioning is the reusable idea; read by docstring and outline only.
- Tests that exist: test_brand_discovery_ssrf, test_brand_questionnaire, test_brand_kit_tokens, test_brand_brain, test_brain_seed, test_brand_social_import.
- Scores: reuse 3, maturity 4, coupling medium, effort L

### metrics-null-vs-zero-sync: Metrics sync with NULL-vs-zero rule and per-age read ladders

- Summary: A post is measured by exactly one reader (a direct network reader or Postiz). MetricsReading carries only the fields the network reported; the merge rule overlays them on the previous snapshot so a fast poll cannot blank a field a slower poll filled; unreported stays NULL, never 0 (one documented omitted-means-zero case records extra_json.zero_by_omission). Ladders set how often a post of each age is read; reads count against channel budgets and a network-requested pause is remembered. lib_analytics turns snapshots into overview, top posts, best-times grid, distribution, learning, CSV import (LinkedIn, X).
- Interface: MetricsReader.read(channel, post, ctx), register_reader, record_reading/merge, Ladder, set_reading_enabled; analytics overview/top/best_times/learning/parse_metrics_csv.
- External dependencies and env var names: env: METRICS_SYNC_ENABLED, METRICS_SYNC_INTERVAL_MINUTES, METRICS_MAX_REQUESTS, METRICS_MAX_DIRECT_READS, METRICS_TICK_SECONDS, METRICS_START_DELAY, DIRECT_SYNC_SECONDS, DIRECT_SYNC_START_DELAY
- Parameterise: The metric column set and per-network ladders; the NULL-vs-0 rule itself is fully generic.
- Gotchas: invented zeros (int(r.get(k) or 0)) were a real defect; best-times built-in windows are a labelled prior, not advice; lib_analytics (2,536 lines) read by docstring only.
- Tests that exist: test_metrics_sync, test_metrics_meta, test_metrics_x, test_metrics_youtube, test_metrics_watch, test_analytics_not_reported, test_analytics_periods, test_analytics_csv_import.
- Scores: reuse 3, maturity 4, coupling medium, effort L

### comments-inbox-reply-pipeline: Comments inbox with approved-reply send pipeline

- Summary: A short-retention store of other people's comments (upsert once by (channel, external_id), statuses new/seen/replied/hidden/ignored, retention_until) with a reply pipeline reusing the post safety layer: a draft is only a suggestion until a person approves that exact text, an edit revokes approval, claim_reply is atomic, Test channels rehearse, Unconfirmed replies are looked up, and a partial UNIQUE index allows one live reply per comment. A sync clock reads YouTube, Instagram, Facebook and X mentions within per-channel budgets.
- Interface: upsert_comment, list_inbox, save_draft, approve_reply, claim_reply, finish_reply, press_send, sweep_replies; sync_comments(); REST router and an inbox page.
- External dependencies and env var names: env: COMMENTS_SYNC_SECONDS, COMMENTS_SYNC_START_DELAY, COMMENTS_DIGEST_PREVIEWS, X_MENTION_NAMES
- Parameterise: Network list and budgets; generic to any inbox-with-approved-replies feature.
- Gotchas: comment text is untrusted input (prompt injection) and is fenced as data; X mentions cost money so reading is off by default; reading is safe so the pause switch does not stop it.
- Tests that exist: test_comments_store, test_comments_reply, test_comments_sync, test_comments_x, test_comments_telegram, test_ui_inbox.
- Scores: reuse 3, maturity 4, coupling high, effort L

### telegram-notifier-ops-alerts: Telegram notifier with verified delivery and deduplicated ops alerts

- Summary: lib_telegram sends through the Bot API with a Result object, retry on 5xx/429, fallback from HTML parse mode to plain text, delivery state, webhook secret and TELEGRAM_API_BASE for tests. lib_ops_alerts keeps a fingerprint set so each problem alerts once, repeats after 6h, verifies delivery, and records system_alerts; evaluated every 5 minutes.
- Interface: send(...) returning Result; ops alert evaluation returning the active fingerprint set; fake_telegram server for tests.
- External dependencies and env var names: env: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TELEGRAM_MODE (auto|webhook|polling|off), TELEGRAM_WEBHOOK_SECRET, TELEGRAM_API_BASE, OPS_ALERT_INTERVAL_SECONDS, requests
- Parameterise: Alert rule list and the transport (swap Telegram for email/Slack behind the Result interface).
- Gotchas: Telegram buttons did nothing in production until a webhook or polling mode ran inside the server; HTML messages fail on stray angle brackets so a plain-text fallback exists; docstring and outline read.
- Tests that exist: test_telegram, test_ops_alerts, test_stuck_approval_alert, test_telegram_chat_auth.
- Scores: reuse 5, maturity 5, coupling low, effort M

### telegram-approval-bot: Telegram approve / rewrite / reject bot

- Summary: Inline-button approvals for drafts. Button callbacks carry a revision of the draft; only the saved chat may press; a stale button states what already happened; failed sends go to an unsent retry queue; modes webhook, polling or auto. telegram_receiver.py is a legacy standalone receiver.
- Interface: webhook endpoint /api/telegram/webhook (own secret), polling loop, callback handler.
- External dependencies and env var names: env: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TELEGRAM_MODE, TELEGRAM_WEBHOOK_SECRET
- Parameterise: Callback actions and the object being approved.
- Gotchas: revision-in-callback prevents approving text that has since changed; test tokens like 123456789:AAH... are fixtures.
- Tests that exist: test_telegram, test_telegram_chat_auth, test_comments_telegram, test_honesty_telegram, test_send_back_rewrite.
- Scores: reuse 3, maturity 4, coupling medium, effort M

### two-gate-approval-plan: Two-gate approval plan (concept then content) with review queue

- Summary: A plan of upcoming posts passes two human gates (concept, then content) before anything can be scheduled; supports month planning, bulk actions, send-back with rewrite, and tokened share links for outside reviewers with per-decision attribution.
- Interface: plan endpoints under /api/plan, public plan share under /api/plan/public/.
- External dependencies and env var names: env: none specific
- Parameterise: Gate names and the entity being approved.
- Gotchas: the autonomy gate is stricter than the manual one; read by docstring only.
- Tests that exist: test_plan, test_plan_month, test_plan_share, test_review_queue, test_review_counts, test_send_back_rewrite, test_bulk_job_actions.
- Scores: reuse 3, maturity 4, coupling high, effort M

### public-share-links: Token-scoped public share links (calendar, plan, report, bio) with click tracking

- Summary: No-login pages reached by an unguessable token: shared calendar, shared plan, frozen reports, and a bio link page; a tracked-link redirect counts clicks (post_links). Public path prefixes bypass the auth middleware by design.
- Interface: /api/calendar/public/, /api/plan/public/, /api/bio/public/, /api/reports/public/; React routes /calendar/shared/:token, /bio/:slug, /reports/:token.
- External dependencies and env var names: env: PUBLIC_BASE_URL
- Parameterise: Resource types and token table; expiry and revocation.
- Gotchas: link tracking once put localhost/Railway domains into public posts, so only public https bases are accepted; share tokens are the only non-password credential.
- Tests that exist: test_calendar_share, test_plan_share, test_report_shares, test_bio_page, test_link_tracking, test_reshare.
- Scores: reuse 3, maturity 4, coupling medium, effort M

### brand-timezone-clock: Per-tenant time zone and country clock

- Summary: Everything is stored in UTC; each brand has an IANA zone and country. lib_zone converts 'this brand's 9am' to UTC and a stored instant back to words in that city. Only a country with exactly one zone gets a default (India, UK, Singapore...), otherwise the owner is asked; changing the zone does not move already scheduled posts. Offline self-test via python3 lib_zone.py.
- Interface: zone conversion helpers, country-to-zones table, /zones endpoint, React useZone hook.
- External dependencies and env var names: zoneinfo, tzdata
- Parameterise: Default zone; tenant key.
- Gotchas: before this module a '9am' post for an Indian brand went out at 14:30 IST; a phone on holiday showed another day; lib_zone has a 437-line country table.
- Tests that exist: test_brand_zone, test_scheduling_slots.
- Scores: reuse 4, maturity 4, coupling low, effort S

### legal-pages: Public privacy, terms and data-deletion pages

- Summary: Serves /privacy, /terms and /data-deletion, which Meta and Google app review require before OAuth apps can go live.
- Interface: Three public HTML routes.
- External dependencies and env var names: env: PRIVACY_CONTACT_EMAIL, LEGAL_ENTITY_NAME
- Parameterise: Entity name, contact, retention text.
- Gotchas: content is the owner's own legal text and must be reviewed per app; docstring-level read.
- Tests that exist: none named for it.
- Scores: reuse 3, maturity 3, coupling low, effort S

### image-generation-and-qa: Image generation providers with vision QA and cost counting

- Summary: Image generation through the Codex CLI (subscription device auth, codex-auth symlinked into the volume), Gemini images and Higgsfield, a vision QA pass with automatic remake, per-platform media rules, and an asset library; costs are written to llm_usage.
- Interface: generate image functions returning bytes plus cost; image_qa verdict; media rule checks before a send.
- External dependencies and env var names: env: CODEX_IMAGE_WORKSPACE_DIR, GEMINI_API_KEY, IMAGE_QA, IMAGE_API_KEYS, GENERATED_MEDIA_DIR, Codex CLI binary
- Parameterise: Provider list; QA rubric; storage path.
- Gotchas: silent auto-remake doubled real cost versus the UI figure; the Codex dependency relies on an unpinned installer; docstring-level read.
- Tests that exist: test_codex_images, test_gemini_images, test_image_qa, test_media_rules, test_assets, test_picture_costs, test_higgsfield_visual_prompt, test_media_cleanup.
- Scores: reuse 3, maturity 4, coupling medium, effort M

### template-svg-renderer-layers: SVG template renderer and layer editor

- Summary: Brand-aware SVG/PNG design rendering through resvg_py with embedded fonts, a layered document model, Gemini separate-subjects and extract-text jobs, carousel assembly, and design QA (required-field, logo plate, logo blank). 5,434-line lib_designs. Overlaps the visual design lens.
- Interface: render design from template plus brand tokens, layers model, preview and render rate limits (180/min and 30/min).
- External dependencies and env var names: resvg_py >=0.5.0, pillow, fonttools, brotli, fonts-noto-core
- Parameterise: Template JSON schema, brand tokens, font set.
- Gotchas: a text SVG logo lost letters when rasterised; docstring and outline only.
- Tests that exist: test_design_formats, test_design_quality, test_design_remediation, test_design_required_field_qa, test_design_variant_rotation, test_layers_model, test_layers_api, test_layers_check, test_layers_ai, test_logo_blank, test_logo_plate, test_logo_placement, test_carousels.
- Scores: reuse 3, maturity 4, coupling high, effort L

### fake-network-test-harness: Fake-network pytest harness with 4-layer network guard

- Summary: conftest.py forces a temporary DB_PATH and GENERATED_MEDIA_DIR, removes the run folder at the end, switches off slow or paid features (IMAGE_QA, HOOK_TOURNAMENT, WRITE_ON_APPROVE, AI_KEY_PROBE), and installs a NetworkGuard across four layers (sockets, proxy env removal, requests adapter, http.client tunnels) so any test touching a non-loopback address fails even if the exception is swallowed; netguard.expect_blocked() is the opt-in. Fake servers run real HTTP on 127.0.0.1 with fault switches (unauthorized, drop_after_create, hang_after_create, quota_exceeded, rotate_refresh, lock_private, usage_capped).
- Interface: pytest fixtures; fake_<service>.py servers started by tests; DIRECT_API_BASE_<NAME> and TELEGRAM_API_BASE point code at them.
- External dependencies and env var names: pytest, env: ALLOW_TEST_API_BASES, DIRECT_API_BASE_<NAME>, TELEGRAM_API_BASE
- Parameterise: Replace the fake servers with the new app's integrations; keep NetworkGuard verbatim.
- Gotchas: the full suite takes about 25 minutes; no CI runs it; some tests drive the built dashboard and fail rather than skip when dist is missing; the fake bot tokens in tests are fixtures, not secrets.
- Tests that exist: this is the test infrastructure for 199 test_*.py files (~5,164 test functions by grep); test_fake_networks and test_suite_tmp test the harness itself.
- Scores: reuse 5, maturity 5, coupling low, effort M

### dashboard-api-client-and-shell: Dashboard API client, auth gate, error boundaries and app shell

- Summary: One request() door (cookie auth, X-Requested-With CSRF header, ApiError, onUnauthorized listeners, queryString), hierarchical react-query keys, lazy routes inside an AuthGate and AppShell, a three-level error boundary (app, route, page), a ConnectionBanner that probes every 4s when the server is unreachable and refreshes all queries on recovery, a read-state helper that orders failed, loading, empty, ready, a command palette, and Vite config with manual chunk groups and a /generated-media proxy.
- Interface: api.<group>.<method>() calls; keys.* query keys; <AuthGate>, <ErrorBoundary>, <RouteError>, <PageError>, <ConnectionBanner>, failed()/retryOf()/readFailure() helpers.
- External dependencies and env var names: react 19.2, react-router-dom 7, @tanstack/react-query 5, sonner, cmdk, vite 8
- Parameterise: The giant api object and key table are brand/domain specific; keep request(), errors, refreshKeys, shell and boundary patterns.
- Gotchas: pages that branched on 'loading' alone showed empty states under a failed request, hence ui/query.jsx; checks are npm run lint and npm run build only; client.js is 461 lines, AppShell 436; visual layer is the experience lens.
- Tests that exist: test_dashboard_api_base, test_dashboard_refresh_keys, test_dashboard_query_count, test_ui_dist, test_ui_* (Python-driven).
- Scores: reuse 4, maturity 4, coupling medium, effort M

### dev-process-docs: Spec-first process docs and research briefs

- Summary: gemini.md is a 'Project Constitution' with schemas and V3 invariants; docs/plans holds go-live and direct-connections briefs that list design principles, a safety-layer contract of 10 provider requirements, unverified items (Appendix B) and a test-seam list; findings.md records external research gaps; DEPLOY.md is a full operator runbook. No CLAUDE.md or AGENTS.md exists.
- Interface: Document templates: constitution, brief with principles and appendix of unverified claims, SOP files, runbook.
- External dependencies and env var names: none
- Parameterise: Replace product names and vocabulary; drop the Notion-era architecture/*.md.
- Gotchas: progress.md, task_plan.md and architecture 01/02/03/05 describe Notion/GDrive-era design and are stale; gemini.md still uses outbound/inbound vocabulary from that era; direct-connections-brief.md (1,092 lines) was read in part.
- Tests that exist: none (docs).
- Scores: reuse 4, maturity 3, coupling low, effort S

### retry-backoff: Retry with exponential backoff decorator

- Summary: retry_with_backoff(max_attempts=3, base_delay=2.0, max_delay=30.0, jitter=True) decorator; retries 429/500/502/503/504 responses and ConnectionError/TimeoutError/OSError, raises MaxRetriesExceeded with the last error.
- Interface: @retry_with_backoff(...) on a function; MaxRetriesExceeded exception.
- External dependencies and env var names: lib_logger
- Parameterise: Per-call retryable set; never use it around a non-idempotent send (see exactly-once-send-claim).
- Gotchas: OSError is treated as retryable, which is broad; the publishing path deliberately avoids auto-retry after an accepted request.
- Tests that exist: none named for it.
- Scores: reuse 3, maturity 3, coupling low, effort S


## Not reusable

Domain-specific or too entangled to lift; keep as reference or leave:
- The content-domain core: `lib_psychology`, `lib_viral_templates`, `lib_hooks`, `lib_hook_judge`, `lib_playbook`, `platform_router.py` platform specs and limits, `calendar_engine.py`, `tools/content_brain.json`, `tools/knowledge/*.md`, industry and occasion libraries (`lib_occasions`, `lib_persona`). They encode one product's idea of good social content.
- Brand-specific sample data (`lib_sample.py`, `lib_sample_person.py`) and the GRU / gruworks.com identity in `docs/DEPLOY.md` and `.env.template`.
- The 133 dashboard page files in `dashboard/src/pages` (analytics, brands, calendar, inbox, layers, posts, review, settings, studio): screens bound to this domain; only the shell, client and error patterns are reusable.
- Network quirk code (YouTube, Meta, X, LinkedIn providers and their metrics readers): valuable as a reference and as test fixtures, but each encodes vendor behaviour that dates quickly and is only reusable for an app that posts to the same networks.
- `lib_designs.py` (5,434 lines) and the design template JSON: the visual lens owns it.
- INR-specific constants (`MONTHLY_BUDGET_INR`, `USD_INR_RATE`, the hardcoded 94.69 default in `lib_usage.py`), the Codex CLI subscription image path, and Notion-era leftovers (`heartbeat.py`, `run_system.py`, `auto_poster.py`, `architecture/01,02,03,05`, `progress.md`, `task_plan.md`).
- `db.py` as a whole: extract the small patterns (connection, additive migrate, settings KV, repair), not the 5,470 lines of domain tables.

## Risks and secrets hygiene

- Secret scan: no real credential was found in tracked files. `.env.template` holds names with empty or placeholder values (the only values over 20 characters are CORS_ORIGINS, DB_PATH, GENERATED_MEDIA_DIR and DASHBOARD_URL, none secret). Pattern matches were fake Telegram bot tokens used as fixtures in `tools/fake_telegram.py`, `tools/test_telegram.py`, `tools/test_comments_telegram.py`, `tools/test_w4_integrated.py`, `tools/test_hosting_start.py`, `tools/test_hosting_state.py`, and test constants named SECRET/PASSWORD in `tools/test_integration_rest.py`, `tools/test_meta_token_redaction.py`, `tools/test_publish_gate.py`. They are fixtures, so `secrets_found` is empty. No values are reproduced here.
- Committed build artefacts: 19 `tools/__pycache__/*.pyc` files are tracked even though `.gitignore` lists `__pycache__/`. They should be removed from the index.
- Supply chain: the Dockerfile pipes `https://chatgpt.com/codex/install.sh` into `sh` with no pin or checksum.
- Single point of failure: SQLite on one volume, one replica, in-process loops and in-memory rate limiter; losing the volume loses everything not yet in the S3 offsite bucket; limiter state resets on restart.
- Single credential: one shared `APP_PASSWORD`, no users, no roles; share-link tokens are the only other credential. Tenant (brand) isolation is by convention, not enforced centrally. The `lib_ssrf_guard.py` docstring itself says the app's own audit found that editing a brand's channel settings is not brand-scoped everywhere, so an operator or an attacker with edit access could point a WordPress, Ghost or Postiz URL at an internal address (the guard exists to close that).
- Encryption is optional: without `CREDENTIALS_KEY` channel tokens are stored in plain text in SQLite; losing the key makes saved connections unreadable.
- Monoliths and a flat bare-name import layout (`db.py`, `lib_designs.py`, `api_server.py`, `lib_publish.py`) make extraction costly; extracting a module means resolving its `import db` / `import lib_*` edges.
- No CI and a 25-minute suite: regressions rely on someone running pytest locally; no lint, type-check or pytest config file was found for the Python side (no pyproject.toml, ruff.toml, mypy.ini or pytest.ini).
- Stale documentation can mislead: `architecture/01,02,03,05`, `content_cycle.md`, `progress.md`, `task_plan.md`, `findings.md` mention Notion, Google Drive and gpt-4o that the code no longer uses.
- Vendor drift: LinkedIn API version header (sunset yearly), Meta Graph version, Postiz analytics label mapping, Apify actor inputs, X pricing; Appendix B of `docs/plans/direct-connections-brief.md` lists unverified claims.
- Hardcoded owner details in docs: `cm.gruworks.com` and `gruworks.com` appear in `docs/DEPLOY.md` and `.env.template`; they must be parameterised when the template is reused.

## Coverage

Read in full or substantial part: README.md, gemini.md, findings.md, progress.md, task_plan.md, docs/DEPLOY.md, docs/plans/golive-brief.md, golive-postiz-research.md, direct-connections-brief.md (lines 1-60, 162-415), Dockerfile, railway.toml, requirements.txt, .dockerignore, .gitignore, .env.template (names only), architecture/01,02,03,05,07, calendar_sop, content_cycle, platform_frameworks, tools/serve.py, lib_preflight, lib_paths, lib_security, lib_ratelimit, lib_ssrf_guard, lib_credentials, lib_post_state, conftest.py, lib_redact (first 140 lines), lib_llm (first 330 lines), lib_usage (first 120), lib_runtime (first 200), lib_gate (first 150), db.py (1-730), api_server.py (1-160, 240-440), lib_publish.py (1-115, 795-975, 1340-1475, 2940-3280), lib_zone and lib_retry (first 60 lines), dashboard api/client.js, queries.js (first 90 lines), app/Auth.jsx, main.jsx, ui/query.jsx (first 60 lines), package.json, vite.config.js. Docstring and outline only: lib_telegram, lib_telegram_bot, lib_ops_alerts, lib_health, lib_backup, lib_oauth, lib_direct_*, lib_provider_*, lib_postiz, lib_comments, lib_comments_sync, lib_metrics_sync, lib_analytics, lib_generate, lib_honesty, lib_memory, lib_recall, lib_critic, lib_humanizer, brand and design modules, auto_cycle.py, fake_postiz and fake_telegram headers. Test files were enumerated by name and cited, not opened except conftest.py. Skipped with reason: dashboard/src/pages (133 files of screens, belongs to the experience lens); dashboard/src/styles and ui primitives (visual lens); package-lock.json and fonts (binary/lockfile); tools/__pycache__ (19 stale committed .pyc); tools/content_brain.json and design_templates.json (generated or data); tools/knowledge/*.md (content domain); docs/plans/2026-09-* image plans and docs/research (content-domain); heartbeat.py, run_system.py, auto_poster.py (legacy Notion-era scripts); api_*.py routers not named in a module (read by name only). A secret scan found no real secrets; only fake Telegram bot tokens in test fixtures. Claims marked not verified in the module evidence were not confirmed in code.
