# ecom (ScrapeHQ) - platform lens

Surveyed read-only at /home/user/ecom (shallow clone, one commit). There are no docs in the repo: no CLAUDE.md, AGENTS.md, README, PRD, architecture/ or docs/ directory. Everything below is derived from code, code comments, config files and the one commit message. Statements marked REVIEW are my own findings from reading or running small checks; they are not author-recorded.

## Overview

- **What it is.** "ScrapeHQ" (domain default `scrapehq.in`, API-key prefix `shq_`), a pay-as-you-go and subscription SaaS. A signed-in user pastes product URLs, or one category/collection URL, and the app scrapes e-commerce product pages, streams progress live to the browser, and exports rows in the WooCommerce product-importer column format to Google Sheets or to a client-side CSV. The landing title is "ScrapeHQ - Product Data, Without the Manual Work". A Growth/Agency REST API (`/api/v1/scrape`) exists.
- **Status.** Looks launched or launch-ready: Stripe plans in USD and INR, Resend email, landing/pricing/guide pages, admin dashboard, two PaaS deploy descriptors. No runtime or traffic evidence in the repo. Single commit `acadd43` "Fix Gunicorn gevent deployment dependencies" (author name "Hermes Agent", git date 2026-10-24) on branch `claude/product-scraper-sheets-SC6xW`; origin is github.com/nikhil-furtado/ecom.
- **Intended users.** Store owners and agencies who need to copy catalogues into WooCommerce (inferred from the WooCommerce importer columns, INR-first pricing, Indian-store scrapers Robu.in and IndianRoboStore, and the "Agency - for agencies & resellers" plan).
- **Domain vocabulary.** scrape, product, platform (Shopify, WooCommerce, OpenCart, Magento, PrestaShop, BigCommerce, Generic, Robu.in, IndianRoboStore), category crawl, job, job events, plan quota (Starter 500, Growth 2,500, Agency 10,000 products per month), credits / wallet / credit packs (100, 500, 2,000), signup bonus (20 credits, `SIGNUP_CREDITS`), Sheet ID / tab name / selected fields, API key, history.
- **Size.** 42 tracked files, 12,057 lines: Python 5,288 (app.py 831, db.py 858, billing.py 291, tasks.py 183, sheets.py 225, search.py 177, email_utils.py 59, worker.py 39, scrapers/ 2,598, tests 27), Jinja templates 4,816 (landing.html alone 1,202), static JS 787 and CSS 1,019, config about 147.
- **Deploy target.** Render (`render.yaml`: one web service plus a free Postgres `scraper-db`, region oregon) and Railway (`railway.toml` with `builder = "dockerfile"`). Same Gunicorn command in Procfile, Dockerfile and render.yaml.
- **UI in static/ (brief).** Vanilla JS (`static/app.js`, an IIFE, no build step) and one hand-written `static/style.css` with a `:root` token block (indigo `--primary:#4f46e5`, `--bg:#f1f5f9`, `--radius:12px`). Inter from Google Fonts. No UI library, no dark-mode media query, no CSRF tokens. Templates are standalone pages (no Jinja inheritance) and most embed large inline `<style>` blocks. Visual design belongs to the experience lens.

## Stack

| Concern | Choice (evidence) |
|---|---|
| Language | Python. `runtime.txt` says `python-3.11`; Docker image `mcr.microsoft.com/playwright/python:v1.44.0-jammy`. Code uses PEP 604 (`str \| None`) so needs 3.10 or newer. |
| Web framework | Flask `>=3.0.0` (server-rendered Jinja, JSON endpoints, SSE via `stream_with_context`) |
| WSGI server | `gunicorn[gevent]>=22.0.0`, `--worker-class gevent --workers 1 --timeout 300 --bind 0.0.0.0:$PORT` |
| DB / ORM | PostgreSQL via `psycopg2-binary>=2.9.0`, hand-written SQL, no ORM, no migration tool (DDL in `db.init_db()`) |
| Auth lib | none; `werkzeug.security` password hashes plus Flask signed cookie session; SHA-256 hashed API keys |
| Payments | `stripe>=15.0.0` (Checkout, Billing Portal, webhooks) |
| Email | Resend REST API through `requests>=2.31.0` (no SDK) |
| Queue | none external; Postgres table plus `FOR UPDATE SKIP LOCKED` |
| Scraping | `requests`, `beautifulsoup4>=4.12.0` with `lxml>=5.0.0`, `playwright>=1.44.0` (sync API, Chromium), `playwright-stealth>=2.0.0`, `apify-client>=2.0.0` |
| Search | `googlesearch-python>=1.2.3`, fallback `ddgs>=6.0.0` |
| Sheets | `gspread>=6.0.0`, `google-auth>=2.29.0` (service account) |
| Config | `python-dotenv>=1.0.0` |
| AI SDKs | none |
| Tests | stdlib `unittest`, one file |
| Pinning | every dependency is `>=` with no upper bound and no lockfile |
| Layout | flat single app, no monorepo. Only package: `scrapers/`. Others: `static/`, `templates/`, `tests/` |

## Architecture

```
Browser (vanilla JS, fetch + ReadableStream SSE)
   |  POST /scrape | /scrape/category  -> create_job() -> stream events as SSE
   v
Flask app.py (gunicorn gevent, 1 worker)
   |-- auth/session routes, settings, billing routes, Stripe webhook, REST API v1, admin
   |-- INLINE_WORKER=true -> daemon thread running tasks.work_forever()
   v
PostgreSQL  (users, subscriptions, usage_monthly, credit_transactions, api_keys,
             scrape_jobs, scrape_job_events, scrape_history, ...)
   ^
   |  claim_job() FOR UPDATE SKIP LOCKED, heartbeat, requeue_stale_jobs
worker.py (optional separate process, same tasks.work_forever loop)
   |-- scrapers.get_scraper(url).scrape(url) -> Product -> consume_scrape() -> history -> events
   |-- CategoryCrawler.get_product_urls() for kind=category
   |-- SheetsClient.write_products() at job end
   `-- Playwright/Apify fallbacks for Cloudflare-protected stores
```

- **Design rule stated by the author** (tasks.py docstring, app.py 57-60, render.yaml comments): the web process never scrapes. Work is queued, one job at a time per worker loop, "which is what keeps headless-browser memory bounded no matter how many users click Scrape". Progress is persisted as events and replayed to the browser over SSE, so the UI contract is unchanged when the worker moves out of process.
- **Scrape request lifecycle.** `POST /scrape` -> `database.create_job(user_id, 'urls', payload)` -> `_job_stream(job_id)` polls `scrape_job_events` (idle backoff 0.25 to 2.0 s, keep-alive comment frames, 30-minute cap). Worker: `claim_job()` -> `run_job()` -> `_resolve_urls()` (validate http/https, or crawl category) -> per URL `_scrape_one()` -> `consume_scrape()` only when a title was extracted -> `add_scrape_history()` -> emit `result` -> after the loop `_write_sheet()` -> emit `done` -> `finish_job()`.
- **REVIEW: the "web never scrapes" rule is not fully honoured.** `POST /api/v1/scrape` (app.py 695-736) scrapes up to 50 URLs synchronously inside the web request, including the Playwright fallbacks. `POST /api/search` also blocks on Google/DDG calls in the request. With `INLINE_WORKER=true` the "worker thread" is, under gunicorn's gevent worker, a greenlet in the same OS thread as the web server; non-cooperative blocking calls (psycopg2, Playwright sync driver) would stall all requests. Not verified at runtime.
- **Routes.** Public: `/`, `/login`, `/register`, `/verify-email/<token>`, `/forgot-password`, `/reset-password/<token>`, `/logout` (GET), `/pricing`, `/guide`, `POST /billing/webhook`. Session-protected: `/app`, `/history`, `/billing`, `POST /billing/{subscribe,checkout,portal}`, `/api/settings` (GET/POST), `/api/credits`, `POST /scrape`, `POST /scrape/category`, `/jobs/<id>/stream`, `/api/jobs/<id>`, `POST /api/search`, `POST /api/keys`, `DELETE /api/keys/<id>`. API-key protected: `POST /api/v1/scrape`, `GET /api/v1/usage`. Admin: `/admin`, `POST /admin/users/<id>/delete`, `POST /admin/users/<id>/credits`.

## Data model

All tables are created by `db.init_db()` (db.py 49-157) with `CREATE TABLE IF NOT EXISTS` plus `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`. Every timestamp is stored as ISO-8601 TEXT (`datetime.now(timezone.utc).isoformat()`) and cast with `::timestamptz` in queries.

| Table | Key columns | Notes |
|---|---|---|
| `users` | id SERIAL, username UNIQUE, password_hash, email, email_verified, credits INT (wallet), stripe_customer_id, created_at | email and verified flag added later through ALTER |
| `user_settings` | user_id PK, sheet_id, sheet_name, selected_fields (JSON text) | one row per user, created in `create_user` |
| `credit_transactions` | user_id, amount (signed), description, stripe_session_id, created_at | wallet ledger; the stripe_session_id is the pack idempotency key (no unique index) |
| `email_verification_tokens`, `password_reset_tokens` | token PK, user_id, created_at | expiry checked in code (24 h and 1 h) |
| `subscriptions` | user_id PK, plan_id, interval, currency, status, stripe_customer_id, stripe_sub_id, current_period_start/end, cancel_at_period_end, created_at, updated_at | one subscription per user; index on stripe_sub_id |
| `usage_monthly` | PK (user_id, period_start), scrapes_used | period key is the Stripe period start date or the calendar month |
| `api_keys` | user_id, key_hash UNIQUE, key_prefix, name, last_used_at, revoked | only the SHA-256 hash is stored |
| `scrape_jobs` | id BIGSERIAL, user_id, kind (`urls` or `category`), payload (JSON text), status (`queued`/`running`/`done`/`error`), total, done_count, fail_count, error, created_at, started_at, finished_at, heartbeat_at | index (status, id) for the claim query |
| `scrape_job_events` | id BIGSERIAL, job_id (FK, ON DELETE CASCADE), payload (JSON text), created_at | SSE transport; index (job_id, id) |
| `scrape_history` | user_id, url, platform, title, price, image_url, scraped_at | doubles as the admin activity source |

- **Tenancy model.** Single-tenant-per-user: every row is scoped by `user_id`; no organisations, teams or roles table. Isolation is enforced only in application code (`WHERE user_id = %s`, and `job["user_id"] != session["user_id"]` on job routes). No row-level security.
- **Migrations.** None. Idempotent DDL runs at every boot of the web process and the worker. No version table, no down path.
- **REVIEW: foreign keys and deletion.** `user_settings`, `subscriptions`, `usage_monthly`, `api_keys`, `scrape_jobs`, `password_reset_tokens` all reference `users(id)` without `ON DELETE CASCADE`, yet `delete_user` (db.py 809-815) deletes only scrape_history, credit_transactions, email_verification_tokens and users. Because `create_user` always inserts a `user_settings` row, the admin "Delete user" action should fail with a foreign-key violation for every user (derived by reading; not run against a database).

## Auth and access model

- **Login methods.** Username plus password (`check_password_hash`, `generate_password_hash` defaults), email required at signup. No OAuth, no 2FA, no magic links.
- **Session.** Flask signed cookie holding `user_id`; `session.permanent = True` after login/register/verify/reset. `app.secret_key = os.environ.get("SECRET_KEY", os.urandom(24))`, so without `SECRET_KEY` every restart (and every process) invalidates sessions. No `SESSION_COOKIE_SECURE`, `SAMESITE` or lifetime configuration.
- **Signup rules.** username at least 3 chars, password at least 6, email contains "@". If Resend is configured: account is created with `grant_credits=False`, a 24 h verification token is emailed, and the 20 signup credits are granted only when the link is clicked (`verify_email_token`, anti-abuse). If Resend is not configured: credits are granted immediately and the user is logged in. Login does not check `email_verified`.
- **Password reset.** `/forgot-password` always answers "sent" (no user enumeration); one active token per user (older deleted on create); 1 h expiry; reset logs the user in.
- **Authorisation.** `login_required` (redirects to `/login`), `api_key_required` (Bearer `shq_...`; resolves the user, then requires `plan_has_api(active_plan_id)`, else 402 with an `upgrade_url`), `admin_required`. Admins are user ids listed in `ADMIN_USER_IDS` (comma-separated). REVIEW: if `ADMIN_USER_IDS` is unset or empty the check `if ADMIN_USER_IDS and ...` is skipped, so every logged-in user is an admin (app.py 763-771); fail-open.
- **Plan gating.** API key creation and use require Growth or Agency (`api_access` flag in `PLANS`). Scrape quota comes from the active plan; credits are the fallback.
- **Rate limits.** None anywhere (login, register, forgot-password, search, scrape, API). **CSRF.** None; JSON POST endpoints rely on Flask 3 rejecting non-JSON content types, the form POSTs and the GET `/logout` do not. **Enumeration.** `/register` reveals "Username already taken".
- **REVIEW: SSRF.** All user-supplied URLs are fetched server-side (requests, Playwright, category crawler, Apify) with no private-IP or metadata-endpoint blocking, and signup is open.

## Integrations

| Service | Use | Credentials (env var names only) | Notes |
|---|---|---|---|
| Stripe | Checkout (subscription and one-time), Billing Portal, webhook | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | read at import time in billing.py; `is_configured()` = secret key present; no publishable key (redirect flow) |
| Resend | verification and reset emails | `RESEND_API_KEY`, `FROM_EMAIL` | POST https://api.resend.com/emails, 10 s timeout, no retry |
| Google Sheets | write products to a user's sheet | `GOOGLE_CREDENTIALS_JSON` (one-line service-account JSON) or `GOOGLE_CREDENTIALS_PATH` (default `credentials.json`) | user must share the sheet with the service-account email |
| Apify | residential proxy for robu.in; Actor `apify/playwright-scraper` for Cloudflare | `APIFY_API_TOKEN` (robu.py, .env.example, render.yaml) and `APIFY_API_KEY` (scrapers/base.py) | REVIEW: the two names disagree, see Hard-won lessons |
| Google search / DuckDuckGo | product URL discovery | none | `googlesearch-python` scrapes Google; `ddgs` fallback |
| Store APIs (no auth) | Shopify `/products/<slug>.json`, `/meta.json`, `/collections/.../products.json`; WooCommerce `/wp-json/wc/store/v1/products?slug=`; BigCommerce `/graphql`; Zoho Commerce `/api/v1/store/products/<id>`; Robu `https://backend.robu.in/graphql` | none | per-store, undocumented or public endpoints |
| CDN geo headers | currency selection | none | `CF-IPCountry`, `X-Vercel-IP-Country`, `X-Country-Code`, then `Accept-Language` containing `-IN` |
| Google Fonts | Inter | none | `<link>` in every template |

- **Webhook (Stripe, `/billing/webhook`).** Signature verified with `stripe.Webhook.construct_event`; failure returns 400. Handled: `checkout.session.completed` (kind subscription -> retrieve and mirror the subscription, falling back to metadata if the retrieve fails; paid one-time -> `add_credits`, idempotent through `credit_transaction_exists`), `customer.subscription.created|updated` (mirror), `customer.subscription.deleted` (status canceled), `invoice.paid` (open a fresh usage period), `invoice.payment_failed` (status past_due). Other events return 200.
- **Retries.** Outbound HTTP has no retry. Resilience is by strategy chains (JSON API -> HTML -> Playwright -> Apify) and a DB-boot retry loop. Inbound Stripe retries are the only retry mechanism for the webhook.

## Background work

- **Queue.** Postgres-backed. `claim_job()` does `UPDATE ... WHERE id = (SELECT id ... WHERE status='queued' ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`. FIFO by id; no priority (the Growth plan advertises "Priority scraping queue" but nothing implements it).
- **Workers.** `tasks.work_forever(stop_event)` polls every `WORKER_POLL_SECONDS` (default 1.0), sweeps stale jobs every 60 s (`requeue_stale_jobs(300)` returns `running` jobs whose `heartbeat_at` is older than 300 s to `queued`), and runs one job at a time. `INLINE_WORKER` (default true) starts it as a daemon thread inside the web process; `python worker.py` runs the same loop standalone with SIGTERM/SIGINT graceful stop and `FOR UPDATE SKIP LOCKED` safety for several workers. `Procfile` defines both `web:` and `worker:`; `render.yaml` has the worker block commented out.
- **No cron or scheduler.** `prune_job_events` and the advertised 30/90/365-day history retention are never invoked (dead code), so `scrape_job_events` and `scrape_history` grow without bound.
- **Long-running pipelines.** A category job runs discovery (up to 50 pages, possibly Playwright) before the first heartbeat, then scrapes URL by URL; the heartbeat is updated only after each URL. REVIEW: a single slow URL or discovery phase longer than 300 s makes `requeue_stale_jobs` re-queue a live job (duplicate execution and double metering, because there is no attempt counter and no per-URL idempotency).

## AI and LLM usage

None. There are no AI SDKs, prompts, evals, guardrails or cost controls, and no human-approval steps. The repo's only "intelligence" is heuristic extraction (JSON-LD, OpenGraph, selector ladders, URL scoring in `search.py`). The sole commit was authored by an agent ("Hermes Agent"), but no agent protocol files are committed.

## Deploy and operations

- **Runtime commands.** `gunicorn app:app --worker-class gevent --workers 1 --timeout 300 --bind 0.0.0.0:$PORT` (Procfile, Dockerfile CMD, render.yaml startCommand). One worker is intentional: the inline worker thread and in-process caches assume a single process.
- **Dockerfile (11 lines).** `FROM mcr.microsoft.com/playwright/python:v1.44.0-jammy`, `pip install -r requirements.txt`, `playwright install chromium` (needed because pip may install a Playwright newer than the image's bundled browsers), `COPY . .`, shell-form `CMD`. No `USER` (runs as root), no `HEALTHCHECK`, no multi-stage, no `.dockerignore` committed.
- **railway.toml.** Dockerfile builder; `restartPolicyType = "on_failure"`, `restartPolicyMaxRetries = 3`; `healthcheckPath = "/login"` with `healthcheckTimeout = 30` (a login page is used as the health check; there is no `/healthz`, and it does not touch the DB).
- **render.yaml.** Free Postgres `scraper-db` (database name `scraper`), web service `product-scraper` (python, region oregon, plan free). `SECRET_KEY` uses `generateValue: true`; `DATABASE_URL` uses `fromDatabase.connectionString`; secrets are declared with `sync: false` (`GOOGLE_CREDENTIALS_JSON`, `APIFY_API_TOKEN`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `ADMIN_USER_IDS`). `PLAYWRIGHT_BROWSERS_PATH=/opt/render/project/src/.playwright` so browsers installed at build survive to runtime; the build command ends `|| true` so a failed browser install does not fail the build. `STRIPE_*` and `RESEND_API_KEY` appear only in the web block.
- **Env management.** `.env.example` (placeholders only), `.gitignore` excludes `.env` and `credentials.json`. Full env var list: `FLASK_ENV`, `SECRET_KEY`, `DATABASE_URL`, `GOOGLE_CREDENTIALS_JSON`, `GOOGLE_CREDENTIALS_PATH`, `PLAYWRIGHT_BROWSERS_PATH`, `APIFY_API_TOKEN`, `APIFY_API_KEY`, `INLINE_WORKER`, `WORKER_POLL_SECONDS`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `FROM_EMAIL`, `ADMIN_USER_IDS`, `PORT`. `.env.example` is missing the Stripe, Resend, FROM_EMAIL and ADMIN_USER_IDS names that the code and render.yaml use.
- **Boot resilience.** `_init_db_with_retry(attempts=6, base_delay=1.5)` retries schema init with exponential backoff (1.5, 3, 6, 12, 24 s, about 46 s total) before raising, because the platform restart policy gives up after a few attempts.
- **Logging and monitoring.** `app.logger` only for boot messages, `print`/`traceback.print_exc()` in the worker, nothing structured. No Sentry or error tracker, no metrics, no request IDs, no audit log.

## Testing

- One file, `tests/test_deployment_dependencies.py` (27 lines, stdlib `unittest`): parses `requirements.txt` and asserts the `gunicorn` line is `gunicorn[gevent]`. I ran `python3 -B -m unittest tests.test_deployment_dependencies -v`: 1 test, OK.
- No unit, route, scraper, billing or webhook tests; no fixtures or recorded HTML; no e2e; no CI configuration (no `.github/`, tox, pytest config or Makefile). No evals (no AI).
- The only recorded regression is turned into a test: the gevent worker class fails without its optional dependencies, so the guard test pins the extra.

## Conventions and rules

No author-written rules exist (no CLAUDE.md, AGENTS.md, gemini.md, task_plan.md, findings.md, progress.md, WORK_LOG.md, TODO.md, PRD, DESIGN.md or tools/ scripts). Conventions visible in the code:

- Flat module layout with one-purpose files (`db.py`, `billing.py`, `email_utils.py`, `sheets.py`, `search.py`, `tasks.py`, `worker.py`); `tasks.py` is declared "import-clean of Flask".
- Section banners `# -- Section ---` in app.py and db.py; docstrings explain why (race, quota, retry), which is where most lessons live.
- All SQL is parameterised with `%s`; atomicity is expressed in single statements (`UPDATE ... WHERE credits > 0 RETURNING`, `INSERT ... ON CONFLICT ... WHERE ... RETURNING`).
- Money is stored in minor units (USD cents, INR paise) and formatted by `money()`.
- Best-effort side effects never fail the main path (email send errors swallowed, Sheets formatting wrapped in try/except, Sheets errors emitted as `sheets_error` events).
- Users are charged only for data received (a scrape without a title is free).
- Secrets only from env; `*_CONFIGURED` style guards (`billing.is_configured()`, `email_utils.is_configured()`) degrade features instead of crashing.
- Event vocabulary is a stable contract between worker and UI: `progress`, `result`, `error_item`, `credits_exhausted`, `discovering`, `discovered`, `sheets_writing`, `sheets_done`, `sheets_error`, `done`, `error`.

## Hard-won lessons

Author-recorded (comments, docstrings, commit message, config comments):

1. Managed platforms start the app before the database accepts connections; crashing on the first refused connection turns that race into a failed deploy because the restart policy gives up after a few attempts. Retry schema init with exponential backoff (app.py 28-54; railway.toml `restartPolicyMaxRetries = 3`).
2. Render issues `postgres://` URIs but psycopg2 needs `postgresql://` (db.py 33).
3. Gunicorn's gevent worker class needs its optional dependencies; install `gunicorn[gevent]` (commit acadd43; guarded by `tests/test_deployment_dependencies.py`).
4. Never launch headless Chromium inside a web request: queue the work, run one job at a time per worker, and bound memory that way (tasks.py docstring; render.yaml and Procfile comments). Chromium is memory-hungry: give the worker more RAM than the web process (render.yaml).
5. Claim jobs with `FOR UPDATE SKIP LOCKED`; any number of workers is then safe (worker.py, db.py 441-447).
6. A process restart mid-scrape leaves a job `running` forever and the user's tab hanging; heartbeat plus a periodic stale-job sweep fixes it (db.py 536-543, tasks.py 174-177).
7. SSE through proxies needs `Cache-Control: no-cache`, `X-Accel-Buffering: no`, comment keep-alive frames, a hard time cap, and a closing frame when a crashed worker leaves no terminal event (app.py 522-567). Job events are a transient transport, not a record; history lives elsewhere (db.py 554-556).
8. Quota and wallet draws must be single atomic statements so concurrent scrapes cannot overdraw (db.py 398-438). Quota exhaustion falls back to the credit wallet instead of hard-blocking (billing.py 38-41).
9. Plan-quota scrapes never touch the credit ledger, so admin "total scrapes" must count `scrape_history`, not `credit_transactions` (db.py 715-717).
10. Bill only for data actually received: a scrape with no title is never charged (tasks.py 36-39).
11. Webhook robustness: if retrieving the Stripe subscription fails, fall back to the checkout metadata and let `customer.subscription.updated` reconcile (app.py 435-437); `invoice.paid` opens a new usage period; credit-pack grants dedupe on `stripe_session_id`.
12. Do not block signup when the email provider fails; always show "check your email" on forgot-password to avoid enumeration (app.py 185, 218). Grant free credits only after email verification when email is configured (db.py 213).
13. Image URLs from stores are often protocol-relative (`//cdn.x/y.jpg`) or root-relative; a plain `startswith("http")` check silently drops them. Use `urljoin` and discard `data:` placeholders (scrapers/base.py 139-154). Filter logo/badge/sprite noise from image candidates (scrapers/generic.py 74-79).
14. Cloudflare Turnstile cannot be bypassed by automation; the code says so honestly in the error text. Challenge pages ("just a moment", "checking your browser", "verification successful", "enable javascript") are detected by title and waited out (25 s function wait plus a 20 s network-idle wait), then Apify's `playwright-scraper` Actor with RESIDENTIAL proxies is the last resort (scrapers/base.py 186-237, 267-295). Apify proxy is also the fallback for sites that block datacentre IPs (.env.example).
15. Probe Shopify first with `<product path>.json` before any HTML fetch; get the store currency from `/meta.json` and cache it per host (scrapers/__init__.py 63-74, shopify.py 25-36). WooCommerce JSON-LD descriptions are often truncated; override from the Store API (woocommerce.py 43-46).
16. Google Sheets: update the header row in place, never insert (insertion causes duplication); formatting is best-effort and must never fail the export (sheets.py 150-153, 215-216). The WooCommerce importer needs exact column names (`ID, Type, SKU, Name, Published, Short description, Description, Regular price, Sale price, Categories, Tags, Images, Slug, Source URL`) followed by `Attribute N name / value(s) / visible` triplets, with Brand as attribute 1 (sheets.py 10-14, 67-85).
17. Price strings like "₹1473 (MRP ₹1999)" mean sale first and MRP last (sheets.py `_parse_price`, duplicated in app.js `parsePrice`).
18. Pricing logic: annual is 10x monthly (two months free); everyone outside India is billed in USD "where the willingness-to-pay actually is" (billing.py 16-17, 38-41).

REVIEW findings (mine, with how verified):

19. `host.lstrip("www.")` strips characters, not a prefix: `'webstore.com'.lstrip('www.')` returns `'ebstore.com'` (ran it). Used in scrapers/__init__.py:25, scrapers/category.py:49, search.py:105 and 150.
20. `sheets._parse_price("€12,50")` returns `('1250', '')` (ran it): decimal-comma prices are read as thousands.
21. `SheetsClient.write_products(..., fields=None)` never uses `fields`; the "selected fields" UI, `user_settings.selected_fields` and the job payload therefore have no effect on the sheet (read the body). The web UI's field chips only apply to settings storage.
22. `scrapers/base.py` reads `APIFY_API_KEY` but `.env.example`, `render.yaml` and `scrapers/robu.py` use `APIFY_API_TOKEN`; the documented variable never enables the Apify Actor fallback for Cloudflare.
23. `OpenCartScraper.scrape` does `url.split("?")[0]`, which turns `https://shop.example.com/index.php?route=product/product&product_id=40` into `https://shop.example.com/index.php` (ran it); non-SEO-URL OpenCart stores break.
24. `app.py` imports `db`, `billing` and `email_utils` (lines 16-19) before `load_dotenv()` (line 23), but those modules read `DATABASE_URL`, `STRIPE_*` and `RESEND_API_KEY` at import time; a local `.env` file is therefore ignored for them in the web process (worker.py correctly calls `load_dotenv()` before importing). PaaS-injected env vars are unaffected.
25. `Product.to_dict()` truncates `description` and `short_description` to 300 chars; that dict feeds both the SSE `result` event (so the client-side CSV from `allProducts` has truncated descriptions) and the `/api/v1/scrape` response, while the Sheets export uses the full `Product` objects.
26. `static/app.js` `addLog()` sets `innerHTML` with strings that include scraped titles, URLs and error text (lines 190, 201, 209, 233, 249): DOM XSS from a hostile product page, while the result table correctly uses `esc()`. The CSV export also has no spreadsheet-formula neutralisation.
27. The job-reattach endpoints (`/jobs/<id>/stream`, `/api/jobs/<id>`) are never called by the UI and the job id is never sent to the browser, so reattach after reload is unused.
28. `guide.html` tells users to share their sheet with "the service account email shown in your app settings", but no code exposes that email.
29. Stripe API drift: `_sync_subscription` reads `current_period_start/end` from the subscription root; newer Stripe API versions moved these onto subscription items (from memory of the Stripe changelog, not verified here), and `stripe>=15.0.0` has no upper bound. Portal "plan changes" are advertised in a docstring, but plans are created with ad-hoc `price_data`, so a portal plan switch would not be reflected in `plan_id` (taken from subscription metadata).
30. Marketing claims exceed code: "All 11 platforms" (9 scraper classes: 6 platform engines, Generic, and 2 single-store scrapers), "Priority scraping queue", and 30/90/365-day history retention.

## Module inventory

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| flask-session-auth | auth-identity | app.py:76-90,140-243,246-270; db.py:160-198; templates/login.html, register.html | 5 | 2 | medium | M |
| email-token-flows | auth-identity | db.py:200-241,620-662; app.py:195-237; templates/forgot_password.html, reset_password.html | 5 | 3 | low | M |
| api-key-bearer-auth | auth-identity | db.py:566-617; app.py:656-692 | 5 | 3 | low | S |
| resend-email-sender | messaging-notifications | email_utils.py | 4 | 2 | low | S |
| stripe-checkout-portal-webhooks | payments-billing | billing.py:166-291; app.py:316-510 | 5 | 3 | medium | M |
| plan-catalog-multicurrency-pricing | payments-billing | billing.py:1-163; app.py:94-118; templates/pricing.html | 4 | 3 | medium | S |
| quota-then-wallet-metering | payments-billing | db.py:244-438; app.py:121-137; tasks.py:33-71 | 5 | 3 | medium | M |
| postgres-skip-locked-job-queue | jobs-queues-cron | db.py:441-563; tasks.py; worker.py; app.py:57-73 | 5 | 3 | medium | M |
| job-event-sse-stream | realtime-sync | app.py:511-631; db.py:514-533 | 4 | 3 | medium | M |
| fetch-sse-client | realtime-sync | static/app.js:182-294 | 4 | 3 | medium | S |
| pg-access-and-boot-schema | database-data | db.py:1-157; app.py:28-54 | 4 | 2 | low | S |
| admin-console-stats | admin-console | app.py:756-825; db.py:707-828; templates/admin.html | 4 | 2 | medium | M |
| deploy-config-render-railway-docker | devops-deploy | Dockerfile, Procfile, railway.toml, render.yaml, runtime.txt, requirements.txt, .env.example, .gitignore | 4 | 3 | low | S |
| scraper-core-product-model | scraping-ingestion | scrapers/base.py:1-168; scrapers/__init__.py | 3 | 3 | medium | M |
| playwright-stealth-apify-fetch | scraping-ingestion | scrapers/base.py:171-304; scrapers/__init__.py:63-130 | 4 | 3 | low | M |
| structured-data-product-extractor | scraping-ingestion | scrapers/generic.py; scrapers/base.py:91-168 | 3 | 3 | medium | M |
| ecommerce-platform-scrapers | scraping-ingestion | scrapers/{shopify,woocommerce,opencart,magento,prestashop,bigcommerce,robu,indianrobostore}.py; scrapers/__init__.py:23-60 | 3 | 3 | high | L |
| category-crawler | scraping-ingestion | scrapers/category.py | 3 | 3 | medium | M |
| google-sheets-woocommerce-exporter | third-party-integrations | sheets.py; static/app.js:567-645 | 3 | 2 | medium | M |
| web-search-product-finder | search-filtering | search.py; app.py:642-653 | 2 | 2 | medium | S |
| billing-and-pricing-pages | layout-page-template | templates/billing.html, pricing.html; templates/index.html:450-490 | 4 | 2 | medium | M |
| deployment-requirements-guard-test | testing-qa | tests/test_deployment_dependencies.py | 2 | 2 | low | S |

## Module notes

### flask-session-auth
- **Interface.** `login_required(f)`, `current_user()`, routes `/login`, `/register`, `/logout`; DB helpers `get_user_by_username`, `get_user_by_id`, `create_user(username, password_hash, email, grant_credits)`; settings routes `/api/settings`. Passwords via `generate_password_hash`/`check_password_hash`.
- **Deps/env.** Flask, Werkzeug; `SECRET_KEY`.
- **Parameterise.** Identifier (username vs email-as-login), password policy (currently 6 chars), signup grant amount (`SIGNUP_CREDITS`), post-login redirect (`index` -> `/app`), user table name and extra columns (`credits`, `stripe_customer_id` belong in a billing module, not in `users`).
- **Gotchas.** Fail closed on a missing `SECRET_KEY` in production (currently a random fallback). Add CSRF, session cookie flags (`Secure`, `SameSite`, lifetime), login rate limiting, make `/logout` POST. Register reveals "Username already taken". Login ignores `email_verified`. `create_user` couples signup to credit grant and settings row creation.
- **Tests.** None.

### email-token-flows
- **Interface.** `create_verification_token`, `verify_email_token` (24 h; marks verified, grants `SIGNUP_CREDITS`, ledger row, deletes token), `create_password_reset_token` (deletes prior tokens), `verify_password_reset_token` (1 h), `reset_password`; routes `/verify-email/<token>`, `/forgot-password`, `/reset-password/<token>`; email senders in `email_utils`.
- **Deps/env.** `secrets.token_urlsafe(32)`; requires `RESEND_API_KEY` for the verification path (otherwise signup is instant).
- **Parameterise.** TTLs, token table names (merge into one `auth_tokens(kind, token_hash, user_id, expires_at, used_at)`), base-URL construction (`request.host_url` is derived from the Host header, so configure trusted hosts / a fixed `BASE_URL`), what verification unlocks.
- **Gotchas.** Tokens stored in plaintext; created_at is TEXT; a token expiry check deletes the row on read. Reset flow logs the user in directly. The grant UPDATE is guarded by `email_verified = FALSE` so double clicks do not double-credit (good pattern to keep).
- **Tests.** None.

### api-key-bearer-auth
- **Interface.** `create_api_key(user_id, name)` returns the raw key once (`shq_` + `token_urlsafe(32)`), stores SHA-256 hex plus a 12-char display prefix; `get_api_keys`, `revoke_api_key(user_id, key_id)`, `user_for_api_key(raw)` stamps `last_used_at` and returns the user id or None; decorator `api_key_required` reads `Authorization: Bearer ...`, then plan-gates (402 with `upgrade_url`). Routes `POST /api/keys`, `DELETE /api/keys/<id>`.
- **Deps/env.** stdlib only.
- **Parameterise.** Key prefix (brand `shq_`), plan gate predicate, key-name length (60), scopes (none today), per-key rate limit and expiry (none today).
- **Gotchas.** Unsalted SHA-256 is acceptable for 256-bit random keys. Revoke only filters by `user_id`. No per-key usage metering or limits. The decorator injects `user_id` as the first positional arg.
- **Tests.** None.

### resend-email-sender
- **Interface.** `is_configured()`, `send_verification_email(to, username, url)`, `send_password_reset_email(...)`, private `_send(to, subject, html)` (POST to `https://api.resend.com/emails`, Bearer key, 10 s timeout, `raise_for_status`).
- **Deps/env.** `requests`; `RESEND_API_KEY`, `FROM_EMAIL` (default `ScrapeHQ <noreply@scrapehq.in>`).
- **Parameterise.** Brand name, from-address default, templates (move HTML to Jinja files), add `reply_to`, text alternative, retry/backoff, provider interface so SES/Postmark can swap in.
- **Gotchas.** `username` is interpolated into HTML unescaped (HTML injection into a transactional email). Callers swallow all exceptions, so delivery failures are invisible. Both keys are read at import time.
- **Tests.** None.

### stripe-checkout-portal-webhooks
- **Interface.** `billing.create_subscription_checkout(user_id, plan_id, interval, currency, success_url, cancel_url, customer_id, email)`, `create_checkout_session(user_id, pack_id, ...)`, `create_portal_session(customer_id, return_url)`, `get_subscription(sub_id)`, `parse_webhook(payload, sig)` returning `(type, object)`; app routes `/billing/subscribe`, `/billing/checkout`, `/billing/portal`, `/billing/webhook`; `_sync_subscription(user_id, sub, meta)`; DB `upsert_subscription` (COALESCE-preserving upsert), `get_subscription_by_stripe_id`, `set_subscription_status`, `active_plan_id` (entitled only when status is `active` or `trialing`).
- **Deps/env.** `stripe`; `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`. Metadata contract: `user_id`, `plan_id`, `kind` (`subscription` or `credits`), `interval`, `pack_id`, `credits`; also `client_reference_id`.
- **Parameterise.** Plan/pack catalogue (see next module), product display names (hard-coded "ScrapeHQ ..."), `allow_promotion_codes`, success/cancel URLs, move from inline `price_data` to stored Stripe Price IDs so the portal can switch plans, entitlement mapping of statuses (past_due loses access immediately today).
- **Gotchas.** No event-id table: the credit-pack path dedupes with check-then-insert on a non-unique column, so concurrent webhook deliveries can double-grant; subscription events have no ordering guard. `int(meta.get("user_id", 0))` raises on non-numeric. Verify the Stripe API version before trusting `current_period_*` on the subscription root. Redirect-only flow (no Stripe.js).
- **Tests.** None; no webhook fixtures.

### plan-catalog-multicurrency-pricing
- **Interface.** `PLANS`, `FREE_PLAN`, `CREDIT_PACKS`, `CURRENCIES`, `resolve_currency(country, override)`, `money(minor, currency)`, `get_plan`, `plan_quota`, `plan_has_api`, `plans_for_currency(currency, interval)` (adds `price_label`, `per_month_label`, `annual_saving`, `per_scrape`), `packs_for_currency`; app `visitor_currency()` (override `?currency=` stored in session, else CDN country header, else `Accept-Language`).
- **Deps/env.** none.
- **Parameterise.** Everything is data: plan ids, quotas, prices per currency in minor units, `api_access` flags, feature bullets, INR country set, annual multiplier (10x), the metered unit name ("scrapes"). Move to a config file/DB so pricing changes do not need a deploy.
- **Gotchas.** `money()` assumes 2-decimal currencies. Admin MRR uses the USD catalogue price regardless of the customer's currency or coupon. Feature copy ("30-day history", "Priority queue") is not enforced by code.
- **Tests.** None.

### quota-then-wallet-metering
- **Interface.** `consume_scrape(user_id, quota)` returns `'plan'`, `'credit'` or `None`; `add_credits(user_id, amount, description, stripe_session_id)`; `get_credits`; `get_usage`; `reset_usage(user_id, period_start)`; `_current_period_start` (Stripe period start date, else calendar month); `billing_state(user_id)` returning `{plan_id, plan_name, quota, used, remaining, credits, api_access, renews_at, cancelling}` used by `/api/credits` and the API; `credit_transactions` ledger; `deduct_credit` is dead code.
- **Deps/env.** psycopg2; `SIGNUP_CREDITS` constant.
- **Parameterise.** Metered unit and ledger descriptions ('Product scraped'), multiple meters per plan, rollover rules, overage policy (here: quota first then wallet), admin adjustment actor.
- **Gotchas.** Both draws are single atomic statements (keep). Plan-quota use is not in the ledger, so ledger-based reporting undercounts. Not idempotent per unit: a requeued job re-meters. If the checkout fallback path writes a subscription without period dates, the usage key falls back to the calendar month and later switches to the Stripe period date, splitting usage across two keys. Each helper opens its own connection and transaction, so "scrape + history + meter" is not atomic.
- **Tests.** None.

### postgres-skip-locked-job-queue
- **Interface.** DB: `create_job(user_id, kind, payload)`, `claim_job()`, `get_job`, `heartbeat_job(job_id, done, failed, total)`, `finish_job(job_id, status, error)`, `requeue_stale_jobs(max_age_seconds=300)`, `add_job_event`, `get_job_events(job_id, after_id)`, `prune_job_events(keep_days=3)`. Runner: `tasks.run_job(job)`, `work_once()`, `work_forever(stop_event)`; `worker.py` main (`init_db`, SIGTERM/SIGINT -> event); inline thread in app.py `_start_inline_worker()`.
- **Deps/env.** psycopg2; `INLINE_WORKER` (true/false/0/no), `WORKER_POLL_SECONDS`, `DATABASE_URL`.
- **Parameterise.** Table name and `kind` -> handler registry (today `_resolve_urls` hard-codes `urls` and `category`), concurrency, poll interval vs LISTEN/NOTIFY, stale threshold, priority and per-user fairness (none), retry counter and dead-letter state (none), JSONB payload, `timestamptz` columns.
- **Gotchas.** Heartbeat is only updated per URL, so long single steps trigger stale requeue and duplicate execution; no max-attempts, so a job that kills the worker is requeued forever. Polling is a hot DB loop at 1 s per worker. The inline worker plus gevent caveat in Architecture. `prune_job_events` is never scheduled. Any user can enqueue unlimited jobs.
- **Tests.** None.

### job-event-sse-stream
- **Interface.** `_job_stream(job_id)` returns a `text/event-stream` Response replaying persisted events in order; `_enqueue_and_stream(kind, payload)`; reattach `GET /jobs/<id>/stream` and status `GET /api/jobs/<id>` (owner-checked, 404 on foreign ids). Event types listed in Conventions. Terminal types: `done`, `error`.
- **Deps/env.** Flask `stream_with_context`; relies on gevent for cheap long-lived connections.
- **Parameterise.** Event-type vocabulary, stream deadline (30 min), idle backoff (0.25-2.0 s), retry hint (2000 ms), auth, event retention.
- **Gotchas.** Each poll tick runs two queries on fresh connections. No `Last-Event-ID` support (SSE `id:` lines are not emitted), so reattach always replays from event 0. The UI never uses reattach. Event table needs pruning.
- **Tests.** None.

### fetch-sse-client
- **Interface.** `handleSseStream(fetchPromise, onFinish)`: POST via `fetch`, read `resp.body.getReader()`, split on blank lines, parse `data: ` JSON, switch on `ev.type` to update progress bar, log, results table, entitlement badge.
- **Deps/env.** none (browser only).
- **Parameterise.** Event handlers (the `switch` is domain-specific), endpoint, reconnect/backoff, `AbortController` for cancel.
- **Gotchas.** `EventSource` cannot POST, hence the fetch reader; there is no auto-reconnect, no cancel button and no `retry:` handling. `addLog` uses `innerHTML` with unescaped text (XSS, see lesson 26).
- **Tests.** None.

### pg-access-and-boot-schema
- **Interface.** `db._db()` context manager (new `psycopg2.connect` per call, commit on success, rollback on error, `postgres://` -> `postgresql://`), `init_db()`, `app._init_db_with_retry(attempts=6, base_delay=1.5)`; pattern of `RealDictCursor` + `dict(row)`.
- **Deps/env.** `psycopg2-binary`; `DATABASE_URL`.
- **Parameterise.** Replace with a connection pool, a real migration runner (versioned files, advisory lock, per-file transaction), `timestamptz`/`jsonb` types, ON DELETE rules, and a single place that reads env after `load_dotenv()`.
- **Gotchas.** A connection per helper call (a scrape touches the DB dozens of times); DDL at every boot from several processes can race; env read at import time (see lesson 24).
- **Tests.** None.

### admin-console-stats
- **Interface.** `admin_required` (allowlist from `ADMIN_USER_IDS`), `/admin` dashboard (stats, user list with last activity, recent transactions, recent scrapes, platform breakdown, MRR vs target), `POST /admin/users/<id>/credits` (signed amount plus note, writes a ledger row), `POST /admin/users/<id>/delete`. DB: `get_admin_stats`, `get_all_users`, `get_admin_recent_scrapes`, `get_platform_breakdown`, `get_recent_transactions`, `delete_user`. Template admin.html has tabs, user search, toast, activity-dot colouring.
- **Deps/env.** `ADMIN_USER_IDS`.
- **Parameterise.** Fail-closed admin check, role table instead of env list, MRR target (hard-coded 10000 USD), stats set, audit log with actor id (the credit note does not record who adjusted), user-delete cascade.
- **Gotchas.** Fail-open when `ADMIN_USER_IDS` is empty; `delete_user` FK problem (see Data model); fixed `LIMIT 200/100/50` lists with no pagination or search on the server; no CSRF on admin POSTs.
- **Tests.** None.

### deploy-config-render-railway-docker
- **Interface.** Procfile (`web`, `worker`), Dockerfile (Playwright base image), `railway.toml` (Dockerfile builder, on_failure restart x3, healthcheck `/login` 30 s), `render.yaml` blueprint (generated `SECRET_KEY`, `fromDatabase` `DATABASE_URL`, `sync: false` secrets, commented worker service), `runtime.txt`, `.env.example`, `.gitignore`.
- **Deps/env.** `PORT`, `PLAYWRIGHT_BROWSERS_PATH`, all app env names above.
- **Parameterise.** Service/db names (`product-scraper`, `scraper-db`), region/plan, Playwright version pin, health path (add `/healthz` with a DB ping, liveness vs readiness), non-root `USER`, lockfile, `.dockerignore`, complete `.env.example`.
- **Gotchas.** Playwright image pinned to 1.44.0 while pip installs `>=1.44.0`; `playwright install chromium` repairs drift. `|| true` hides a failed browser install on Render. Only the web service block carries the Stripe/Resend keys. `--workers 1` is load-bearing. Root user.
- **Tests.** `deployment-requirements-guard-test` (below).

### scraper-core-product-model
- **Interface.** `Product` dataclass (`url, title, brand, price, short_description, description, tags, images, specs, slug, sku, category, platform, scraped_at`; `finalize()`, `to_dict()`, `to_row()` unused), `BaseScraper` (`scrape(url) -> Product`, `HEADERS`), helpers `html_to_text`, `absolutize(src, page_url)`, `extract_breadcrumb_category(soup)`, registry `get_scraper(url)` (host-specific, then detected platform, then Generic) and `_detect(url)`.
- **Deps/env.** `requests`, `beautifulsoup4`, `lxml`.
- **Parameterise.** Output schema (make it a pluggable model), registry as a declarative list of (matcher, scraper), UA string and timeouts, remove `to_row` coupling to `db.DEFAULT_FIELDS`.
- **Gotchas.** `_detect` downloads the page and then the chosen scraper downloads it again; `lstrip("www.")` bug; `to_dict()` truncation (lesson 25); `ALL_FIELDS` in db.py omits `sku`.
- **Tests.** None.

### playwright-stealth-apify-fetch
- **Interface.** `BaseScraper._get_page_html(url, timeout=30000)`: stealth Chromium (`--disable-blink-features=AutomationControlled`, `navigator.webdriver` patched, `playwright_stealth.Stealth().apply_stealth_sync`), challenge-title detection and wait, scroll nudge, returns HTML or None; on None falls back to `__apify_fetch` (Actor `apify/playwright-scraper`, RESIDENTIAL proxy group, 180 s run timeout), else raises a `RuntimeError` explaining Turnstile. `_detect()` has its own lighter Playwright path.
- **Deps/env.** `playwright`, `playwright-stealth`, `apify-client`; `APIFY_API_KEY` (mismatch vs `APIFY_API_TOKEN`), `PLAYWRIGHT_BROWSERS_PATH`.
- **Parameterise.** Challenge phrases, timeouts, proxy provider, single env var name, shared browser instance with per-job contexts instead of a browser launch per fetch, `ignore_https_errors`.
- **Gotchas.** A new browser per call is slow and memory heavy; runs unsandboxed in a root container; the `proxy` parameter is never passed by `_get_page_html`; bot-evasion carries legal/ToS risk for a product.
- **Tests.** None.

### structured-data-product-extractor
- **Interface.** `GenericScraper._parse(url, soup)`: JSON-LD (`@graph`, offers list, brand dict or string, image list/dict/string) then OpenGraph, `product:brand`, `product:price:*`, then ordered CSS selector lists (`TITLE_SELECTORS`, `PRICE_SELECTORS`, `SHORT_DESC_SELECTORS`, `DESC_SELECTORS`, `IMAGE_SELECTORS`), specs from `ul`, `table`, `dl`, SKU selectors, category from breadcrumb, meta, Zoho API. The same ladder is copied into Magento, PrestaShop, WooCommerce, BigCommerce and Shopify parsers.
- **Deps/env.** `beautifulsoup4`, `lxml`.
- **Parameterise.** Selector lists as config, output model, currency formatting (`f"{currency} {price}"` vs symbols differ per scraper).
- **Gotchas.** Heavy copy-paste across scrapers (JSON-LD block repeated about six times) is the main refactor target; broad selectors such as `table` and `[class*='description']` can pull wrong data.
- **Tests.** None; needs recorded-HTML fixtures per platform.

### ecommerce-platform-scrapers
- **Interface.** One class per engine with `scrape(url) -> Product`, each doing API or JSON first, then HTML parse, then Playwright: Shopify (`.json` endpoint, `/meta.json` currency, variants to price range spec), WooCommerce (HTML plus Store API enrichment), OpenCart, Magento, PrestaShop, BigCommerce (Storefront GraphQL `site.route.node`), Robu.in (GraphQL via `backend.robu.in`, direct then Apify proxy, then OG page, then slug stub), IndianRoboStore (regex over Next.js RSC `self.__next_f.push` payload).
- **Deps/env.** `requests`, `beautifulsoup4`; `APIFY_API_TOKEN` for Robu.
- **Parameterise.** Selectors, endpoint templates and platform signatures (`_platform_from_html`) as data; Indian-store scrapers are one-offs.
- **Gotchas.** OpenCart query-stripping bug; Robu returns a stub product titled from the slug when everything fails (which then counts as a success and is billed); `_currency_cache` is an unbounded process-local dict; platform fingerprints are substring checks (`"woocommerce" in html`) prone to false positives.
- **Tests.** None.

### category-crawler
- **Interface.** `CategoryCrawler().get_product_urls(url)`: Shopify `/collections/.../products.json` pagination (limit 250), WooCommerce listing selectors and `/page/N/`, OpenCart links containing `route=product/product`, generic same-domain link heuristics (`_PRODUCT_PATH_RE`), Playwright fallback with next-page discovery; `_MAX_PAGES = 50`; `_dedup`.
- **Deps/env.** `requests`, `beautifulsoup4`, `playwright`.
- **Parameterise.** Page cap, per-job URL cap (none; up to 12,500 Shopify URLs), host overrides (`indianrobostore.com` forced to Playwright), selectors.
- **Gotchas.** Discovery is unmetered and runs before the first heartbeat; `lstrip("www.")` bug; generic mode excludes any URL whose query contains `category` or `filter`.
- **Tests.** None.

### google-sheets-woocommerce-exporter
- **Interface.** `SheetsClient().write_products(sheet_id, sheet_name, products, fields=None)`: builds WooCommerce importer headers (fixed 14 plus attribute triplets from brand and union of spec keys), creates the worksheet if missing, writes or rewrites the header row, `append_rows(..., value_input_option="RAW")`, best-effort formatting (bold header, freeze, wrap, column widths A-N). Helpers `_parse_price`, `_clean_text`, `_col_letter`. A client-side twin lives in `static/app.js` `downloadCsv`.
- **Deps/env.** `gspread`, `google-auth`; `GOOGLE_CREDENTIALS_JSON` or `GOOGLE_CREDENTIALS_PATH`.
- **Parameterise.** Target schema (WooCommerce, Shopify CSV, generic), header-row handling, price parsing locale, and the unused `fields` argument.
- **Gotchas.** `fields` ignored (lesson 21); decimal-comma bug (lesson 20); `ws.update("A1", [headers])` uses the pre-6.0 argument order (gspread 6 changed it to values-first; verify before reuse); append-only, so repeat runs duplicate rows; a new `SheetsClient` (credential parse and authorise) per job; `RAW` insertion prevents formula injection in Sheets but the CSV path has none.
- **Tests.** None.

### web-search-product-finder
- **Interface.** `search_products(query, max_results=10)` returns `[{url, title, platform, domain, snippet}]`: Google through `googlesearch-python` (queries `"<q>" buy` and `<q> shop buy`), DuckDuckGo fallback through `ddgs`; `_url_score` (2 = product path, 1 = store signal, 0 = skip), `_SKIP_DOMAINS`; route `POST /api/search`.
- **Deps/env.** `googlesearch-python`, `ddgs`.
- **Parameterise.** Skip-domain list, product-path and electronics-specific store patterns (`/drone/`, `/fpv/`, `/esc/`), result count (12 in the route).
- **Gotchas.** Scraping Google is brittle and rate-limited; `lstrip("www.")` bug; blocking, sleep-based calls in a request thread; the route returns `str(e)` on 500; no caching or per-user limits.
- **Tests.** None.

### billing-and-pricing-pages
- **Interface.** `pricing.html` (public; `?billing=annual`, `?currency=`), `billing.html` (current plan, quota bar, credit packs, transactions, API-key create/copy/revoke, Stripe portal button), and in `index.html` the `window.refreshEntitlement()` badge and low-balance bar driven by `/api/credits`. JSON contract: `POST /billing/subscribe {plan_id, interval}`, `POST /billing/checkout {pack_id}`, `POST /billing/portal` all return `{url}` or `{error}`; `POST /api/keys {name}` returns `{key}`.
- **Deps/env.** none beyond Flask/Jinja.
- **Parameterise.** Copy, brand, plan card layout (data-driven from `plans_for_currency`), toast helper (duplicated in admin and billing templates). Visual treatment is covered by the experience lens.
- **Gotchas.** Inline `<style>` and `<script>` per page; no base template; no CSRF token on the fetch POSTs.
- **Tests.** None.

### deployment-requirements-guard-test
- **Interface.** `unittest` class `DeploymentDependencyTests.test_gunicorn_gevent_worker_installs_its_optional_dependencies`.
- **Deps/env.** stdlib.
- **Parameterise.** Generalise to "worker class in Procfile requires extra X in requirements", add checks that every Procfile/Dockerfile entrypoint imports, that `.env.example` covers every `os.environ` name, and that Playwright image tag equals the pinned package.
- **Gotchas.** Trivial but encodes a real production failure.
- **Tests.** It is the test (passes).

## Not reusable

- **Product/scrape domain.** `Product` field list, WooCommerce importer column mapping, per-store scrapers (Robu.in, IndianRoboStore, Zoho category lookup), `search.py` electronics URL patterns, `ALL_FIELDS`/`DEFAULT_FIELDS`, platform fingerprint strings. Reusable only as examples for a different scraping product.
- **Pricing numbers and copy.** Plan quotas and USD/INR prices, credit packs, "ScrapeHQ" product names, email copy, `shq_` prefix, `scrapehq.in` sender default, admin MRR target of 10,000 USD.
- **scrape_history and admin "platform breakdown".** A domain activity log; the pattern (per-user activity table feeding admin stats) is generic, the columns are not.
- **Landing, guide and history pages** (`templates/landing.html` 1,202 lines, `guide.html`, `history.html`): marketing and product copy; for the experience lens.
- **Selected-fields settings** (`user_settings.selected_fields`): has no effect on exports today.
- **Dead code:** `Product.to_row`, `deduct_credit`, `prune_job_events` (reusable idea, never wired).

## Risks and secrets hygiene

- **No real secrets committed.** `.env.example` holds placeholders only (`SECRET_KEY=change-me`, `DATABASE_URL=postgresql://user:password@localhost:5432/scraper`, commented Google JSON and Apify token examples). `.gitignore` excludes `.env` and `credentials.json`. A pattern scan of all tracked files for Stripe, Resend, AWS, Apify key shapes and private-key headers found nothing else.
- **Security gaps (REVIEW).** Admin fail-open when `ADMIN_USER_IDS` is empty; SSRF through user-supplied URLs; DOM XSS in `addLog`; HTML injection in emails via username; no CSRF; no rate limits (login, signup, search, API); GET `/logout`; session cookie flags unset; random `SECRET_KEY` fallback; Docker runs as root with Chromium (unsandboxed); weak password policy (6 chars); username enumeration on register.
- **Billing integrity (REVIEW).** Webhook idempotency by non-unique column; at-least-once job execution with non-idempotent metering; `/api/v1/scrape` charges inside a loop with no transaction; admin credit adjustments unattributed.
- **Operational risks (REVIEW).** No error tracking or structured logs; unbounded tables (`scrape_job_events`, `scrape_history`); new DB connection per call; Playwright plus gevent plus inline thread interplay untested; unpinned dependencies without a lockfile; third-party Google scraping libraries can break at any time; scraping other sites' pages and bypassing bot protection carries ToS/legal exposure.

## Coverage

- **Read fully:** `app.py`, `db.py`, `billing.py`, `tasks.py`, `worker.py`, `email_utils.py`, `search.py`, `sheets.py`, `scrapers/__init__.py`, `scrapers/base.py`, `scrapers/generic.py`, `scrapers/category.py`, `scrapers/shopify.py`, `scrapers/robu.py`, `scrapers/indianrobostore.py`, `Dockerfile`, `Procfile`, `railway.toml`, `render.yaml`, `requirements.txt`, `runtime.txt`, `.env.example`, `.gitignore`, `tests/test_deployment_dependencies.py`.
- **Read in part:** `scrapers/woocommerce.py` (lines 1-64 plus structure grep), `scrapers/bigcommerce.py` (1-100), `scrapers/opencart.py` (1-40), `scrapers/magento.py` (1-40); `scrapers/prestashop.py` (structure grep only; same ladder as Magento); `static/app.js` (lines 160-360, 386-430, 567-660 and a structure grep of the remainder); `templates/admin.html`, `billing.html`, `index.html` (script blocks only).
- **Skimmed by grep only (UI, experience lens):** `templates/landing.html`, `login.html`, `register.html`, `pricing.html`, `guide.html`, `history.html`, `forgot_password.html`, `reset_password.html`, `static/style.css` (first 60 lines and token grep).
- **Verified by running:** `python3 -B -m unittest tests.test_deployment_dependencies` (OK); `lstrip("www.")` behaviour; `sheets._parse_price` with stubbed gspread/google imports; OpenCart URL stripping. No network, DB or Stripe calls were made; the repo was left unmodified (no `__pycache__` created).
- **Not present:** CLAUDE.md, AGENTS.md, gemini.md, findings.md, progress.md, task_plan.md, WORK_LOG.md, TODO.md, PRD*.md, PRODUCT.md, DESIGN.md, README, architecture/, docs/, tools/, CI files, lockfiles, migrations. Git history is one commit (shallow), so no further lessons are recoverable from it.
- **Directory check** (`git ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60`): 42 single-file entries. Top-level files all covered above; `scrapers/` (12 files) covered in the scraping modules; `static/` (2), `templates/` (11), `tests/` (1) covered as stated. Nothing skipped except visual-design depth in the 8 templates listed under "grep only".
