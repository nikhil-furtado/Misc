# web-dashboard (merako-site-monitor) - platform survey

Repo: `/home/user/web-dashboard` (read-only, shallow clone). Lens: platform. Package name `merako-site-monitor` v2.0.0.

## Overview

A multi-site agency operations dashboard for Merako Media (Mysore, India; default time zone Asia/Kolkata). It began as a WordPress and website design workspace and grew into a monitoring product: uptime, TLS, DNS, domain expiry, Core Web Vitals, SEO, answer-engine (AEO) and accessibility audits, a hack and cloaking integrity check, an Action Center of issues, Telegram alerts with a two-way bot, a weekly digest, SSH server probes, Google Search Console and GA4 reporting, GST invoicing, a client portal, prospecting and a multi-channel outreach pipeline, proposals and PDF output.

Shape of the code (170 tracked files):

- `server.js` 9,729 lines; `src/` 50k lines across 53 files plus 28 collectors in `src/collectors/` (12.5k lines).
- `dashboard/app.js` 25,622 lines, `dashboard/styles.css` 9,216, `dashboard/index.html` 1,984.
- `scripts/smoke-test.js` 53,213 lines (1,217 top-level `test(` cases), `scripts/ui-test.js` 10,997, `scripts/seed-demo.js` 1,833.
- `MONITORING.md` 4,063 lines is the runbook and decision log; `API.md` 4,761 lines lists about 149 routes.

Domain vocabulary a future reader will meet: sites or fleet, issues or Action Center, servers, leads, prospecting, pipeline, proposals, portal, retainer, invoices (GST), work log, off-page placements, SEO-only users, planned maintenance windows, digest.

The repo itself says it "is the monitoring dashboard only"; an earlier marketing landing page was removed. `gemini.md` still carries the old design-workspace constitution and an unrelated "AI Wealth" landing-page palette.

What makes it valuable to Foundry is not the monitoring domain but the platform layer underneath: nearly every subsystem records the incident that shaped it, and the security, persistence and scheduling code is far more careful than typical for a three-dependency app.

## Stack

- Runtime: Node >=22.12.0, CommonJS, Express ^4.22.3. No build step, no bundler, no TypeScript.
- Runtime dependencies (only three): `express`, `puppeteer-core` ^25.16.0 (PDF only, against system Chromium), `qrcode` ^1.5.4 (UPI QR on invoices).
- Dev dependencies: `eslint` 9.39.5, `playwright` 1.64.1.
- No database, no ORM. State is JSON and JSONL files under `DATA_DIR`.
- Crypto: `node:crypto` only (AES-256-GCM, scrypt, SHA-256, RS256 JWT for Google service accounts).
- Frontend: vanilla JS SPA in `dashboard/` with a hash router, strict CSP (`script-src 'self'`), self-hosted Manrope and Geist Mono variable fonts under `/fonts`, light and dark theme via a `data-theme` attribute.
- Container: `node:22-alpine` plus `su-exec openssh-client sshpass chromium nss freetype harfbuzz ca-certificates ttf-freefont`.
- Hosting: Railway (Dockerfile builder, mandatory volume) or docker-compose self-host.
- CI: GitHub Actions (check, lint, ui, secrets with gitleaks).
- Legacy: `requirements.txt` (`requests==2.31.0`, `urllib3==2.0.7`) and `tools/*.py` are leftovers from the WordPress era; Python is dropped from the image.

## Architecture

Single Express process, single tenant, everything in memory plus files.

Middleware order in `server.js`:

1. Own compression middleware (`src/compress.js`, zlib gzip and brotli).
2. Request id (`X-Request-ID`) and operational counters (`GET /api/operations`, admin only).
3. `dataEpoch` counter bumped on every API write (version key for caches).
4. `/api/webhooks` router, mounted before the JSON parser so signature checks see the raw body.
5. `/api/config/import` with its own 32 MB JSON parser, gated by `sameOriginOnly`, `requireAuth`, `requireAdmin`.
6. `express.json` with a 256 KB limit and a parse-error and too-large handler.
7. `BLOCKED_PATHS` regexes that 404 `inventory.json`, `/data`, `/src`, `/tools`, `/.env`, `/.git`, package files, `server/app.js`, `Dockerfile`, `*.md`, `/architecture`, `/websites`.
8. Security headers: `nosniff`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN`, HSTS when secure.

The API router is mounted as `api.use(auth.sameOriginOnly)`, then `auth.requireAuth`, then `access.requireAccess` (default deny for non-admin roles), with `api.param('siteId')` scoping for SEO users. About 149 routes; `scripts/list-routes.js` prints the live route table.

Public pages, each opened by an unguessable token in the path and each with its own CSP: `/p/:token` portfolio (with `/shot/:siteId` and `/og`), `/p/proposal/:token.pdf`, `/s/:token` site preview, `/i/:token` and `/i/:token.pdf` invoice, `/c/:token` client portal (with `/report`, `/invoice/:id`, `.pdf`). `src/logPath.js` redacts those tokens from error logs.

Other platform decisions:

- `TRUST_PROXY` is a hop count and defaults to off.
- `/health` is not auth-gated; it checks store writability and that the scheduler is armed and returns 503 when degraded. Detail is shown only to signed-in sessions.
- The error handler returns a generic message plus a hex `reference` and logs the detail under `[ERROR] <ref>`. Errors with `error.expose` and status below 500 pass their message through; `billingStopped` and users-file errors return 503 with their own sentence.
- Boot `main()`: `store.init()`, `auth.init()`, `initApiToken()`, `startSessionReaper()`, `users.status()`, listen on 0.0.0.0, `scheduler.start()`, then `telegramBot.start(runner)` unless `TELEGRAM_BOT_DISABLED=1`.
- Shutdown on SIGTERM and SIGINT: `scheduler.stop`, `telegramBot.stop`, `server.close`, `store.flush()`, forced exit after `SHUTDOWN_GRACE_MS` (default 10000). `unhandledRejection` is logged; `uncaughtException` triggers shutdown.
- `server.js` exports `{app, api, errorHandler}` and listens only when `require.main === module`, so tests and `list-routes.js` can load it.
- Log tags: `[HTTP]`, `[CRON]`, `[STORE]`, `[AUTH]`, `[SECRETS]`, `[ERROR] <ref>`, `[SHUTDOWN]`. There is no external error tracker.

## Data model

No database and no formal migrations. Files under `DATA_DIR`:

| File | Content |
| --- | --- |
| `config.json` | sites, servers, encrypted credentials, settings, maintenance windows, `removed_sites` |
| `state.json` | latest snapshot per site, `last_run` per job, digest record, monitor health |
| `history.jsonl` | append-only check log, 90-day retention, in-memory per-site per-day index |
| `issues.json` | derived and acknowledged issues |
| `leads.json`, `offpage.json`, `worklog.json` | CRM, link placements, work log |
| `invoices.json` (+ `.bak`), `invoice-series.json` | invoices and the number-series high-water mark |
| `users.json` (mode 0600) | managed SEO-only users |
| `seo-history.json`, `pending-alerts.json`, `alert-actions.json` | rank history, deferred alerts, Telegram action tokens |
| `screenshots/`, `.ssh_identity` | per-site screenshots, SSH key material |

Rules worth keeping:

- Site id is derived from the domain, not the clock, so delete and re-add restores history.
- Defaults are merged on read. A legacy `inventory.json` is migrated into the encrypted store on first run (with a warning) if present.
- Tenancy is single-tenant. "Client" is only a label on sites. Roles are `admin` (owner) and `seo`.
- Money is stored as integer paise. Invoice numbers use financial-year series `PREFIX/2026-27/0001`.
- Persistence safety lives in `src/store.js`: one serialised write chain (`enqueueWrite`), temp-file-fsync-rename (`atomicRewrite`), orphan temp sweep, corrupt-file quarantine as `.corrupt-<ts>`, `critical: true` files that refuse to boot with an empty fleet, debounced state writes (`STATE_WRITE_DEBOUNCE_MS`, `STATE_WRITE_MAX_DELAY_MS`), `flush()` on shutdown, config transactions with versions, and an `unsafeRecordKey` guard for `__proto__`.

## Auth and access model

- Owner login: password from `DASHBOARD_PASSWORD_HASH` (format `scrypt:salt:hash`, N=16384 r=8 p=1, 64-byte digest) or `DASHBOARD_PASSWORD`. If neither is set a random password is generated and printed at boot.
- Sessions: opaque 32-byte random tokens in an in-memory Map (a restart signs everyone out), cookie `merako_session`, HttpOnly, SameSite=Strict, Secure on https, TTL `SESSION_TTL_HOURS` (default 12, max 720).
- Optional bearer API token (`DASHBOARD_API_TOKEN_HASH` or `DASHBOARD_API_TOKEN`, SHA-256 compare) that resolves to admin.
- CSRF: `sameOriginOnly` checks Origin against Host and `Sec-Fetch-Site`.
- Login throttle: 8 attempts per IP and 60 global (`LOGIN_GLOBAL_MAX_ATTEMPTS`) per 15 minutes, a per-username bucket with owner and user families kept separate (Owner Unlock lifts a user lock). Attempts are charged when they start and refunded on success. scrypt verify runs behind a gate: `LOGIN_CONCURRENT_CHECKS`=2 running, `LOGIN_QUEUED_CHECKS`=16 queued, overflow gets 429.
- Managed users (`src/users.js`): username 3-32 chars `[a-z0-9._-]`, password 10-256 chars with a common-password check, at most 50 users and 20 sessions each. SEO sessions re-check `users.json` on every request (credential stamp), so disable, delete or reset ends sessions at once. A damaged `users.json` fails closed.
- Authorisation (`src/access.js`): `SEO_ALLOWED` is an allowlist of 13 method-plus-path patterns compiled to Express-equivalent regexes; everything else is 403 for the `seo` role. `scopeForRole` strips out-of-scope keys (`OUT_OF_SCOPE_KEY`) and `plainDiagnostic` hides provider error text. The smoke test walks every registered route as an SEO user and fails if an unlisted route answers anything but 403.
- Webhook ingress (AiSensy, Brevo): shared secret in path or header, per-IP limit, failure lockout, global verified ceiling, raw body only after the secret check, 404 on every failure.
- Secrets at rest: `src/secrets.js` AES-256-GCM, `enc:v1:<iv>:<tag>:<ct>`, key = sha256 of `DASHBOARD_SECRET` (min 16 chars, otherwise an ephemeral key with a loud warning). Credential precedence in `store.getCredentials()`: env var, then OpenBao, then decrypted stored value. APIs only return `redact()` shapes (`{configured, hint}`).

## Integrations

Environment variable names only; no values appear here.

| Service | Purpose | Env var names |
| --- | --- | --- |
| Telegram Bot API | alerts, long-poll bot | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_BOT_DISABLED`, `TELEGRAM_API_BASE` |
| Generic alert webhook | alternate alert channel | `ALERT_WEBHOOK_URL` |
| Google (service-account JWT, GA4, Search Console, Admin, Verify, Places) | traffic, rank, provisioning | `GOOGLE_SERVICE_ACCOUNT_JSON`, `GOOGLE_IMPERSONATE_SUBJECT`, `GOOGLE_TOKEN_URL`, `GOOGLE_ANALYTICS_API`, `GOOGLE_SEARCH_API`, `GOOGLE_ADMIN_API`, `GOOGLE_VERIFY_API`, `PLACES_API_URL`, `PLACES_API_KEY` |
| PageSpeed Insights | Core Web Vitals, screenshots | `PAGESPEED_API_KEY` |
| Open PageRank | authority score | `OPENPAGERANK_KEY` |
| GoDaddy, Namecheap, rdap.org | domain expiry, TXT writes | `GODADDY_KEY`, `GODADDY_SECRET`, `NAMECHEAP_USER`, `NAMECHEAP_KEY` |
| Hostinger API and SSH | account data, server probe, MU-plugin deploy | `HOSTINGER_TOKEN`, `HOSTINGER_SSH_HOST`, `HOSTINGER_SSH_PORT`, `HOSTINGER_SSH_PASSWORD`, `HOSTINGER_ACCOUNTS` |
| WHM reseller, WordPress REST | stored credential `whm_token`, application passwords | stored via the credentials store |
| AiSensy (WhatsApp) | outreach | `AISENSY_API_KEY`, `AISENSY_WEBHOOK_SECRET` |
| Brevo (email) | outreach | `BREVO_API_KEY`, `BREVO_WEBHOOK_SECRET`, `OUTREACH_FROM_EMAIL`, `OUTREACH_FROM_NAME`, `OUTREACH_REPLY_TO` |
| Call webhook (vendor-agnostic) | outreach calls | `CALL_WEBHOOK_URL`, `CALL_WEBHOOK_TOKEN` |
| OpenBao | external secret store | `OPENBAO_ADDR`, `OPENBAO_ROLE_ID`, `OPENBAO_SECRET_ID`, `OPENBAO_SECRET_PATH_PREFIX` |

Core and tuning variables: `DASHBOARD_SECRET`, `DASHBOARD_PASSWORD(_HASH)`, `DASHBOARD_API_TOKEN(_HASH)`, `DASHBOARD_PUBLIC_URL`, `DATA_DIR`, `PORT`, `TRUST_PROXY`, `SESSION_TTL_HOURS`, `QUIET_HOURS_TZ`, `ALLOW_PRIVATE_TARGETS`, `MAX_RESPONSE_BYTES`, `UPTIME_*`, `AUDIT_*`, `DOMAIN_INTERVAL_HOURS`, `VITALS_*`, `SERVER_*`, `SEO_*`, `SITE_CRAWL_*`, `CRAWL_*`, `MAX_SEO_KEYWORDS`, `PDF_RENDER_TIMEOUT_MS`, `PDF_MAX_CONCURRENT`, `PDF_MAX_PUBLIC_CONCURRENT`, `PDF_MAX_QUEUE`, `PDF_CACHE_TTL_MS`, `PUPPETEER_EXECUTABLE_PATH`, `CHROMIUM_PATH`, `PORTAL_PAGE_TTL_MS`, `SHUTDOWN_GRACE_MS`, `HISTORY_RETENTION_DAYS`, `MAX_HISTORY_BYTES`, `AUDIT_MAX_DOC_BYTES`, `WEBHOOK_*`, `STATE_WRITE_*`, `LOGIN_*`, `RAILWAY_VOLUME_MOUNT_PATH`, and test-only `TEST_ONLY`, `TEST_CLOCK_AT`, `UI_TEST_*`, `SLOW_INVOICES_FLAG`.

Outbound safety: every collector goes through `src/net.js` `safeFetch` (per-hop DNS resolution and reserved-range blocking, manual redirects up to 5, byte caps, sensitive headers stripped across origins). Google base URLs are overridable only to loopback or googleapis.com (`util.googleApiBase`), which is how tests point at stand-in servers. SSH uses `execFile` with `assertSshTarget` rather than a shell.

## Background work

All in-process; no queue server.

- `src/scheduler.js` `buildJobs(settings)`: uptime 5 min, audit 12 h, domains 24 h, vitals 24 h, seorank 24 h, sitecrawl weekly, servers 30 min, prospect weekly (off by default, `deferFirstRun`), followupReaudit 12 h, prune 24 h, retainerDrafts 6 h. Time-of-day job: digest on Monday 09:00 agency time with a 30-minute retry (`planAtJob`).
- Boot catch-up: `state.last_run` decides which jobs are overdue; they run staggered at `5000 + index*20000` ms; intervals carry 0.85-1.15 jitter. `reconfigure()` re-arms on settings save, with a generation counter to stop duplicate chains and a `MAX_TIMER_MS` clamp.
- `src/runner.js`: `once(jobName, task, {queue})` prevents overlap, `runTask` records `markRun`, `mapWithConcurrency` bounds each job (`UPTIME_CONCURRENCY`=8, `AUDIT_CONCURRENCY`=3, `VITALS_CONCURRENCY`=2, `SEO_RANK_CONCURRENCY`=2). `POST /api/jobs/:job` triggers a job manually.
- Safety nets: `selfcheck.js` (monitor blindness) and `maintenance.js` (planned windows, scope site, server or fleet, max 72 h).
- Telegram long-poll bot (`getUpdates`, 50 s timeout, backoff); only the configured chat id is obeyed.
- Monthly retainer drafts are idempotent and create drafts only. The outreach cadence runs a 5-touch sequence on days 0/3/8/15/25.

## AI and LLM usage

None. There is no LLM SDK, no prompt, no eval and no cost control anywhere in the repo. "AI" appears only as answer-engine optimisation auditing in `src/collectors/aeo.js`: AI-crawler rules in robots.txt (crawler access carries 6 of 12 points), `llms.txt` and FAQ schema (reported, not scored), JSON-LD, and an AI-phrase lexicon check. `llms-full.txt` support was deliberately removed as an unsupported claim. The `ai-llm` category therefore has no modules from this repo.

## Deploy and operations

- `Dockerfile`: `node:22-alpine`, `apk add su-exec openssh-client sshpass chromium nss freetype harfbuzz ca-certificates ttf-freefont`, `PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser`, `npm ci --omit=dev`, `PORT=8080`, HEALTHCHECK via `node -e fetch(/health)`.
- `docker-entrypoint.sh`: the mounted volume arrives owned by root, so it chowns then runs `su-exec node`; honours `RAILWAY_VOLUME_MOUNT_PATH`.
- `railway.json`: DOCKERFILE builder, `/health` check with timeout 100, restart ON_FAILURE x5. A volume at `/app/data` is mandatory or data is lost on redeploy.
- `docker-compose.monitor.yml`: named volume `monitor_data`, `TRUST_PROXY: 0`, required `DASHBOARD_PASSWORD_HASH` and `DASHBOARD_SECRET`.
- `.dockerignore` excludes `tools`, `architecture`, `*.md` (except `MONITORING.md`).
- `MONITORING.md` states the Dockerfile and entrypoint were never build-tested by the author. Treat the deploy recipe as unverified.
- Observability: `/health`, admin-only `/api/operations` counters, console logs. No metrics backend, no tracing, no error reporter.
- Backups: in-app export and restore (`src/backup.js`) with preview; no scheduled off-box backup.

## Testing

- `npm run check` = `node --check server.js && node scripts/smoke-test.js`. Offline and sequential: tests register with `test(name, fn)`, `TEST_ONLY=<regex>` filters, and a guard fails the run if the process exits before every registered test ran. It uses a temp `DATA_DIR` and in-process stand-in HTTP servers for Telegram, Google and Places via overridable base URLs. 1,217 top-level `test(` cases.
- Title-match counts in the suite (indicative only): backup or restore 41, invoice 38, integrity or cloak 36, Google or GA4 33, store or atomic or corrupt 53, login or throttle or session 28, portal 25, DNS or TXT 21, digest 20, crawl or robots 20, outreach or gate 16, SEO-user access 13, history 13, scheduler 12, Telegram 9, quiet hours or rate limit 7, Places 7, PDF 5, webhooks 4, OpenBao 4.
- Route-table walk: `scripts/list-routes.js` dumps the router; the suite requests every route as an SEO user and expects 403 unless allowlisted.
- `scripts/test-clock.js`: a Date shifter loaded with `node --require` and `TEST_CLOCK_AT`, for bugs that live between 18:30 and midnight UTC when it is already tomorrow in IST.
- `scripts/ui-test.js` (`npm run test:ui`): Playwright against a seeded fleet; any page error or console error fails. `scripts/seed-demo.js` uses PRNG seed 20260814 and refuses a directory that already holds config.
- ESLint flat config with `--max-warnings 0`, including `require-atomic-updates`, `no-return-await`, `no-async-promise-executor`. CI also runs `node --check dashboard/*.js` and gitleaks over full history.
- Gaps: a single 53k-line test file is hard to navigate, the container build is untested, and no coverage tool is configured.

## Conventions and rules

- `gemini.md` is the project constitution: schemas, behavioural rules (Sacred Copy Mandate, Zero Breakdown WordPress Protocol, Security Invariants, SEO/AEO/GEO invariants, child-theme enforcement, monitoring alerting invariants) and a maintenance log. `task_plan.md`, `progress.md`, `findings.md` act as planning, log and research files. No `CLAUDE.md`, `AGENTS.md`, `README`.
- Honesty rule: "Nothing on this dashboard is estimated". Never fabricate a metric; render an honest empty state such as "Not connected".
- Long header comments recording the incident behind each decision; pure functions that take `now` and a zone; fail closed on damaged data files; default-deny with a second lock behind it (route allowlist plus key scrubbing).
- Never put a user-supplied string into a shell; `execFile` only.
- Time is the agency clock (`agencyTimeZone`), never the container clock.
- Retired rules and removed sites are dropped, not "resolved"; inputs that were not evaluated never resolve an issue.
- Copy rules: no legal claims on accessibility, no vendor-name-based block detection, no `llms-full.txt` claims.

## Hard-won lessons

1. Fabricated metrics: the earlier `tools/fetch_analytics_metrics.py` seeded `random` by domain to invent visitors and rankings, and its Google branch was a `pass`. Show "Not connected" instead.
2. Unauthenticated RCE: `/api/test-telegram` and `/api/deploy-analytics` interpolated request bodies into `exec()`. Fixed with session auth, `execFile`, and `assertSshTarget` (a user beginning with `-` becomes a ProxyCommand option).
3. A credentials file was served statically at `/inventory.json`. Fixed with `BLOCKED_PATHS`, AES-256-GCM, redacted APIs and strict CSP.
4. `trust proxy: true` made the login throttle decorative because `X-Forwarded-For` varies per request. `TRUST_PROXY` is now a hop count.
5. Login race: check count, await scrypt, record failure let 300 concurrent attempts through. Charge before awaiting, refund on success; `scryptSync` blocked the loop, so async scrypt behind a 2-slot gate with a 16-deep queue.
6. scrypt with an empty digest matched every password. `parseScryptHash` demands a 64-byte digest in canonical base64url.
7. `users.json` fails closed; `readJson`'s move-aside-and-default would have signed everyone out and overwritten the list.
8. `config.json` corruption would boot an empty fleet and overwrite it. Quarantine plus a `critical` refusal to start.
9. Telegram: three concurrent mint-token read-modify-writes left two of three buttons dead (atomic `mintTokens`); `editMessageText` without `reply_markup` removes the keyboard; an unescaped `-` in MarkdownV2 (negative cert days) caused a 400 and a silent `/site`. Tests use a stand-in that rejects malformed MarkdownV2.
10. Alert storms and quiet hours: container UTC clock was backwards for IST users; use an explicit zone defaulting to the agency zone. Held alerts defer to disk, minus anything that resolved meanwhile. Audit findings default off, incidents on.
11. Escalation (cert 20 days to 5) looked like resolve plus new issue. Tiers share a key and escalation reopens even if acknowledged or snoozed.
12. Silence is not recovery: Hostinger API down, Search Console refused, keyword untracked all hold the issue open instead of resolving it.
13. Monitor blindness: if all sites fail in one sweep, probe DNS of reference hosts, discard the sweep, raise `monitor_blind`, write nothing to history.
14. False positives: three confirm probes before declaring down, likewise for an unexpected redirect; a WAF or Cloudflare challenge 403 or 503 is a refusal, not an outage; Hostinger renews Let's Encrypt certs about 30 days out so its warning threshold is 14 days.
15. Cloaking detection needs two confirmations and a per-site baseline that is never auto-refreshed.
16. Container volumes mount as root: chown in the entrypoint then `su-exec`; an unwritable `DATA_DIR` must fail at boot, and `/health` verifies a write.
17. Alpine lacked `ssh` and `sshpass`, so SSH features failed with ENOENT that looked like a wrong password.
18. PDF: `page.pdf()` returns a `Uint8Array` that Express JSON-serialises unless wrapped in `Buffer.from`; 12 parallel requests produced 135 Chromium processes and 9 GB, hence the semaphore gate, public lane, queue, 60 s cache and in-flight dedupe.
19. Invoices: numbers never reused (series high-water mark written first and never lowered); restore never merges invoices; dates on the agency clock; TDS is not "collected"; tax computed on the whole taxable value with halves winning a paisa difference; GST rate is a whole percent 0-40 because `1.8` was always a typo for 18; SAC is never defaulted.
20. Backups never carry bearer links or tokens (a restore could revive a revoked link or plant a public page); credentials travel as ciphertext with a key fingerprint.
21. Re-parsing a 32 MB `history.jsonl` per poll was replaced by an in-memory per-day index with retention and a size ceiling.
22. A regex over robots.txt was quadratic (211 KB took 1.5 s, 844 KB 24.5 s) and blocked the only thread; parse line by line and cap the size.
23. Outreach: one `send()` gate with about 15 refusals; do-not-contact keyed by contact detail not lead; claim in-flight before the first await; hourly caps WhatsApp 20, email 40, call 15; stale audit over 30 days or down over 3 days blocks a pitch; sequence gaps moved from 0/3/7/14/30 to 0/3/8/15/25 because touches 4-5 landed after the audit expired. WhatsApp templates are Meta-approved and cannot be reworded. There is no working-hours rule and no consent record, although docs once claimed both.
24. Places sweeps: budget counts attempts, not billed requests; cursor persists before the audits; a bad key stops on the first request; closed businesses are skipped; the sweep never runs on boot.
25. Scheduler: weekly jobs never ran when the service restarted daily. Record `last_run`, run overdue jobs on boot with jitter; time-of-day catch-up is exactly-once via a recorded `sentWeek`; a settings save mid-run once lost the digest retry (generation counter fix).
26. DNS write allowlist is exactly TXT, re-checked before send and on the wire; Namecheap is refused because its API replaces the whole zone.
27. GA4: the Admin API has no `accounts.create`; one 503 on one of five reports once discarded all five; the daily series must include zero-session days; a wrong property link silently shows another client's traffic so name matches are only suggestions.
28. WordPress admin passwords cannot authenticate the REST API; use application passwords. Plugin update and cache purge are not in core REST.
29. Accessibility automation settles about 15 of 50 WCAG criteria, so no score is shown. AEO: crawler access weighs 6 of 12 points.
30. A curl cookie jar once reached the repo root; `.gitignore` carries a comment about it.
31. Every public token path must be redacted from logs. `/c/` was added to the redaction list after review found only the webhooks covered; paths match case-insensitively because Express does.

## Module inventory

| id | category | paths | reuse | maturity | coupling | effort |
| --- | --- | --- | --- | --- | --- | --- |
| secrets-at-rest-and-password-hash | observability-security | `src/secrets.js` | 5 | 5 | low | S |
| session-auth-login-throttle | auth-identity | `src/auth.js`, `scripts/hash-password.js`, `scripts/generate-api-token.js`, `dashboard/login.html`, `dashboard/login.js` | 5 | 5 | medium | M |
| managed-users-fail-closed-store | auth-identity | `src/users.js` | 4 | 4 | medium | M |
| default-deny-role-access-gate | rbac-tenancy | `src/access.js`, `scripts/list-routes.js` | 5 | 5 | medium | M |
| atomic-json-store-write-queue | database-data | `src/store.js` (subset) | 5 | 5 | high | M |
| history-jsonl-day-index | database-data | `src/history.js` | 3 | 4 | medium | M |
| ttl-version-cache | other | `src/ttlCache.js` | 4 | 4 | low | S |
| ssrf-safe-fetch | observability-security | `src/net.js` | 5 | 5 | low | S |
| credential-resolver-openbao | observability-security | `src/openbao.js`, `src/store.js` (getCredentials) | 3 | 3 | low | S |
| scheduler-catchup-and-job-runner | jobs-queues-cron | `src/scheduler.js`, `src/util.js`, `src/runner.js` (once, runTask) | 5 | 5 | medium | M |
| issue-reconcile-engine | observability-security | `src/issues.js` | 4 | 4 | high | L |
| monitor-self-check-and-maintenance-windows | observability-security | `src/selfcheck.js`, `src/maintenance.js` | 3 | 4 | low | S |
| alert-gating-quiet-hours-deferral | messaging-notifications | `src/notifyRules.js`, `src/notify.js` | 5 | 5 | medium | M |
| telegram-two-way-bot | messaging-notifications | `src/telegramBot.js` | 4 | 4 | medium | M |
| weekly-digest-builder | messaging-notifications | `src/digest.js` | 4 | 4 | medium | M |
| webhook-ingress-guard | third-party-integrations | `server.js` (webhook router), `src/inbound.js` | 4 | 4 | medium | S |
| pdf-render-service | documents-pdf-export | `src/pdf.js` | 5 | 5 | low | S |
| gst-invoicing-engine | payments-billing | `src/billing.js`, `src/invoiceHtml.js`, `src/store.js` (invoice functions) | 3 | 4 | high | L |
| backup-restore-with-preview | database-data | `src/backup.js` | 4 | 4 | high | L |
| public-token-links-and-log-redaction | rbac-tenancy | `src/logPath.js`, `server.js` (public routes), `src/store.js` (share tokens) | 4 | 5 | medium | M |
| client-portal-live-page | domain-vertical | `src/clientPortal.js`, `src/portfolioPage.js`, `src/sitePreview.js` | 2 | 4 | high | L |
| http-hardening-and-error-reference | observability-security | `server.js`, `src/compress.js` | 5 | 5 | medium | M |
| health-shutdown-ops-telemetry | devops-deploy | `server.js` | 5 | 4 | medium | S |
| container-deploy-docker-railway | devops-deploy | `Dockerfile`, `docker-entrypoint.sh`, `railway.json`, `docker-compose.monitor.yml`, `.dockerignore`, `.env.example` | 5 | 3 | low | S |
| ci-lint-gitleaks-workflow | devops-deploy | `.github/workflows/ci.yml`, `eslint.config.js` | 5 | 4 | low | S |
| offline-smoke-test-harness | testing-qa | `scripts/smoke-test.js`, `scripts/test-clock.js`, `scripts/list-routes.js` | 5 | 5 | medium | M |
| browser-ui-test-and-demo-seed | testing-qa | `scripts/ui-test.js`, `scripts/seed-demo.js`, `scripts/proposal-fixtures.js` | 3 | 4 | high | M |
| site-health-collectors | observability-security | `src/collectors/uptime.js`, `ssl.js`, `dns.js`, `vitals.js`, `hostingLocation.js` | 5 | 4 | low | M |
| domain-expiry-rdap-registrars | third-party-integrations | `src/collectors/domains.js` | 3 | 4 | low | M |
| html-robots-sitemap-extractors | content-seo-marketing | `src/collectors/html.js`, `robots.js`, `sitemap.js` | 4 | 4 | low | S |
| bounded-site-crawl | scraping-ingestion | `src/collectors/crawl.js` | 3 | 4 | medium | M |
| seo-aeo-accessibility-audits | content-seo-marketing | `src/collectors/seo.js`, `aeo.js`, `accessibility.js`, `platform.js`, `src/seo.js`, `src/seoAdvice.js`, `src/seoReportHtml.js` | 3 | 4 | medium | L |
| hack-integrity-cloaking-detector | observability-security | `src/collectors/integrity.js` | 3 | 4 | medium | L |
| google-service-account-client | third-party-integrations | `src/collectors/google.js`, `provision.js`, `src/googleLink.js` | 4 | 4 | low | M |
| gsc-keyword-rank-history | analytics-reporting | `src/collectors/seoRank.js`, `openPageRank.js` | 3 | 4 | medium | M |
| hosting-ssh-wordpress-integrations | third-party-integrations | `src/collectors/server.js`, `deploy.js`, `hostinger.js`, `whm.js`, `wordpress.js` | 2 | 3 | medium | M |
| dns-txt-only-writer | third-party-integrations | `src/dnsWrite.js`, `src/collectors/whmDns.js` | 3 | 4 | medium | M |
| places-budgeted-sweep | scraping-ingestion | `src/collectors/places.js`, `src/prospect.js`, `src/discovery.js`, `src/collectors/contacts.js` | 3 | 3 | medium | M |
| outreach-send-gate-and-cadence | messaging-notifications | `src/outreach.js`, `src/cadence.js`, `src/inbound.js` | 3 | 4 | high | L |
| agency-crm-and-delivery-records | domain-vertical | `src/leads.js`, `leadView.js`, `pipeline.js`, `pitch.js`, `proposal.js`, `proposalHtml.js`, `scenario.js`, `profitability.js`, `worklog.js`, `offpage.js`, `agency.js`, `websiteKind.js`, `devbrief.js`, `analytics.js`, `screenshots.js`, `src/collectors/placement.js` | 2 | 3 | high | L |
| vanilla-spa-shell-strict-csp | app-shell-desktop-mobile | `dashboard/app.js`, `index.html`, `styles.css`, `login.html`, `login.js`, `favicon.svg` | 3 | 4 | high | L |
| theme-preference-bootstrap | design-tokens-theme | `dashboard/theme.js`, `dashboard/preferences.js`, `dashboard/fonts/` | 4 | 4 | low | S |
| constitution-sop-process-docs | dev-process-agents | `gemini.md`, `task_plan.md`, `progress.md`, `findings.md`, `architecture/*_sop.md`, `architecture/*.json`, `architecture/schema/` | 4 | 4 | low | S |

## Module notes

Common note: the single smoke suite `scripts/smoke-test.js` is the only test file; "tests" below means the title-match counts given under Testing, not a coverage measure.

### secrets-at-rest-and-password-hash
- Interface: `encrypt`, `decrypt`, `isEncrypted`, `isEphemeral`, `keyFingerprint`, `hashPassword(Async)`, `verifyPassword(Async)`, `isWellFormedHash`, `redact`.
- Deps and env: `node:crypto`; `DASHBOARD_SECRET` (min 16 chars), `DASHBOARD_PASSWORD_HASH`.
- Parameterise: env var name; add key id and rotation (key is an unsalted sha256 of the secret).
- Gotchas: without a valid secret the key is ephemeral and stored ciphertext becomes unreadable after a restart (redact reports `unreadable: true`). The `enc:v1` tag allows a later format.
- Tests: indirect through login and backup tests.

### session-auth-login-throttle
- Interface: `init`, `login`, `logout`, `requireAuth`, `requireAuthPage`, `sameOriginOnly`, `me`, `changePassword`, `destroySessionsForUser`, `unlockUser`, `userLockState`, `startSessionReaper`, `initApiToken`, `verifyApiToken`, `bearerToken`, `COOKIE_NAME`.
- Deps and env: `DASHBOARD_PASSWORD(_HASH)`, `DASHBOARD_API_TOKEN(_HASH)`, `SESSION_TTL_HOURS`, `TRUST_PROXY`, `LOGIN_GLOBAL_MAX_ATTEMPTS`, `LOGIN_CONCURRENT_CHECKS`, `LOGIN_QUEUED_CHECKS`; needs `secrets.js` and `users.js`.
- Parameterise: cookie name, bucket sizes, session store (in-memory today, single instance only).
- Gotchas: the throttle is only meaningful when `TRUST_PROXY` matches the real hop count. If no password env is set a random one is printed to the log at boot.
- Tests: about 28 login, throttle and session titles.

### managed-users-fail-closed-store
- Interface: `status`, `list`, `get`, `findActive`, `authenticate`, `create`, `setDisabled`, `resetPassword`, `changeOwnPassword`, `remove`, `noteLogin`, `generatePassword`, `POLICY`.
- Deps and env: `DATA_DIR`, shared `store.enqueueWrite` and `atomicRewrite`.
- Parameterise: roles, policy constants.
- Gotchas: share the single write queue or a user write races a config write on shutdown. A damaged file means "usersFile" errors and 503, by design.
- Tests: one fail-closed title plus SEO route tests.

### default-deny-role-access-gate
- Interface: `ROLES`, `mayCall`, `seoAllowlist`, `compilePattern`, `roleOf`, `scopeForRole`, `plainDiagnostic`, `requireAccess`, `requireAdmin`.
- Deps: express only.
- Parameterise: the `SEO_ALLOWED` list and `OUT_OF_SCOPE_KEY`.
- Gotchas: regexes must stay equivalent to Express matching (case-insensitive static parts, optional trailing slash); the route-walk test is what protects this.
- Tests: about 13 titles including the full walk.

### atomic-json-store-write-queue
- Interface: `enqueueWrite`, `atomicWrite`, `atomicRewrite`, `init`, `flush`, `getConfig`, `saveConfig`, `replaceConfig`, `withConfigTransaction`, `mutateIssues`, `mutateAlertActions`.
- Deps and env: `DATA_DIR`, `RAILWAY_VOLUME_MOUNT_PATH`, `STATE_WRITE_DEBOUNCE_MS`, `STATE_WRITE_MAX_DELAY_MS`.
- Parameterise: file list, which files are `critical`, quarantine suffix.
- Gotchas: single process only; extraction from a 5,476-line file that also holds every domain record (invoices, offpage, worklog, seo history) is the real cost. Do read-modify-write inside the queue.
- Tests: about 53 titles.

### history-jsonl-day-index
- Interface: `init`, `sync`, `note`, `uptimeStats`, `uptimeStatsBulk`, `latencyBaseline`, `dailySeries`, `incidents`, `windowUptime`, `pruneInPlace`, `setZone`.
- Env: `HISTORY_RETENTION_DAYS`, `MAX_HISTORY_BYTES`.
- Parameterise: record shape and zone.
- Gotchas: index must be rebuilt after external edits to the file; local-day bucketing depends on `setZone`.
- Tests: about 13 titles.

### ttl-version-cache
- Interface: `createTtlCache({ttlMs, max, now})` with `get(key, version)`, `set`, `clear`, `size`.
- Parameterise: none. Needs a global write counter (`dataEpoch`) bumped by every mutating API call.
- Gotchas: version mismatch is a miss, so forgetting to bump on a write path serves stale pages.

### ssrf-safe-fetch
- Interface: `safeFetch`, `pinnedRequest`, `readCapped`, `assertPublicHost`, `isBlockedAddress`, `isMonitorableHostname`, `detectRefusal`, `BlockedTargetError`.
- Env: `ALLOW_PRIVATE_TARGETS` (tests), `MAX_RESPONSE_BYTES`.
- Gotchas: use `pinned: true` when the same DNS answer must be used for connect (rebinding). A headless browser pointed at a third-party URL would bypass this guard, which is why placement checks never use one.
- Tests: about 2 SSRF titles plus every collector test.

### credential-resolver-openbao
- Interface: `configuration`, `loadCredentials`, `createCredentialProvider`, `getCredentials`, `GROUPS`.
- Env: `OPENBAO_ADDR`, `OPENBAO_ROLE_ID`, `OPENBAO_SECRET_ID`, `OPENBAO_SECRET_PATH_PREFIX`.
- Gotchas: HTTPS only; 5-minute cache means rotation is delayed; precedence is env, then OpenBao, then stored value.
- Tests: about 4 titles.

### scheduler-catchup-and-job-runner
- Interface: `start`, `stop`, `reconfigure`, `describe`, `buildJobs`, `planAtJob`; `util.mapWithConcurrency`, `withTimeout`, `zonedInstant`, `previousOccurrence`, `nextOccurrence`; `runner.once`, `runTask`.
- Env: the `*_CONCURRENCY` and interval variables listed under Background work.
- Parameterise: the job table; the agency time zone setting.
- Gotchas: `mapWithConcurrency` never rejects (errors come back per item); settings saves must call `reconfigure`; keep the generation counter. Do not lift `runner.js` whole.
- Tests: about 12 titles.

### issue-reconcile-engine
- Interface: `reconcile`, `summarise`, `deriveSiteIssues`, `deriveAccountIssues`, `deriveMonitorIssues`, `deriveServerIssues`, `availableInputs`, `RULE_INPUTS`, `CONSEQUENCE`, `SERVICES`.
- Parameterise: rule table, consequence tiers, services scoping. Keep the contract that an issue resolves only if its input was evaluated.
- Gotchas: stable key `siteId:rule`; retired rules are dropped silently; account-scope issues hold open when the provider is unreadable.
- Tests: about 5 reconcile and escalation titles.

### monitor-self-check-and-maintenance-windows
- Interface: `assessSweep`, `probeEgress`, `REFERENCE_HOSTS`, `MIN_FLEET_FOR_INFERENCE`; `parseWindow`, `isOpen`, `coveringWindow`, `expired`, `MAX_WINDOW_HOURS` (72), `SCOPES`.
- Gotchas: inference needs a minimum fleet size; windows mark results "planned" rather than skipping checks.
- Tests: about 3 titles each.

### alert-gating-quiet-hours-deferral
- Interface: `shouldNotify`, `selectNotifications`, `RateLimiter`, `DEFAULT_NOTIFICATION_SETTINGS`, `notifyTransitions`, `sendTelegram`, `sendWebhook`, `inQuietHours`, `escapeMarkdown`.
- Env: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `ALERT_WEBHOOK_URL`, `QUIET_HOURS_TZ`, `TELEGRAM_MAX_SITE_MESSAGES`.
- Parameterise: categories and severity gates; make the sender pluggable.
- Gotchas: the `RateLimiter` is in memory, so a restart resets caps; MarkdownV2 needs every special char escaped.
- Tests: about 7 plus 9 Telegram titles.

### telegram-two-way-bot
- Interface: `start(runner)`, `stop`, `handleUpdate`, `handleCommand`, `applyAction`, `mintToken`, `resolveToken`, `prune`, `HELP`.
- Env: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_BOT_DISABLED`, `TELEGRAM_API_BASE`.
- Gotchas: only one process may long-poll a token; set `TELEGRAM_BOT_DISABLED=1` in tests and second instances. Tokens expire after 30 days and are capped at 2000.
- Tests: about 9 titles with a stand-in Bot API.

### weekly-digest-builder
- Interface: `summariseWeek`, `renderDigest`, `digestDue`, `owedWeek`, `recordedWeek`, `lastCompleteWeek`, `SEND_AT`.
- Gotchas: sections appear only when data exists; the message is held under 4096 characters; exactly-once is by recorded week, not by timer.
- Tests: about 20 titles.

### webhook-ingress-guard
- Interface: `/api/webhooks/*` routes; `inbound.read`, `apply`, `matchLead`.
- Env: `AISENSY_WEBHOOK_SECRET`, `BREVO_WEBHOOK_SECRET`, `WEBHOOK_MAX_PER_MINUTE`, `WEBHOOK_GLOBAL_MAX_PER_MINUTE`.
- Gotchas: mount before the JSON parser; answer 404 for every failure; redact the secret from logs (`logPath.js`).
- Tests: about 4 titles.

### pdf-render-service
- Interface: `renderPdf`, `renderPdfShared`, `createPdfService`, `PdfBusyError`.
- Deps and env: `puppeteer-core`, Chromium in the image, `PUPPETEER_EXECUTABLE_PATH`, `CHROMIUM_PATH`, `PDF_*`.
- Gotchas: wrap output in `Buffer.from`; map `PdfBusyError` to 503 with `Retry-After`; `--no-sandbox` is container-only.
- Tests: about 5 titles.

### gst-invoicing-engine
- Interface: validators and calculators in `billing.js`, document HTML in `invoiceHtml.js`, lifecycle functions in `store.js`.
- Deps: `qrcode`; files `invoices.json`, `invoices.json.bak`, `invoice-series.json`.
- Parameterise: swap the GST layer for a tax-regime interface; keep integer minor units, never-reused numbers, void not delete, agency-clock dates.
- Gotchas: "billing stopped" 503 on an unreadable or wrong-shaped file is intended; restore never merges invoices.
- Tests: about 38 titles.

### backup-restore-with-preview
- Interface: `buildExport`, `parseBackup`, `planImport`, `applyImport`, `prepareRestore`, `planInvoices`, `mergeRecords`.
- Gotchas: no tokens, links or `users.json` in the file; credentials are ciphertext and need the same `DASHBOARD_SECRET` fingerprint to be readable.
- Tests: about 41 titles.

### public-token-links-and-log-redaction
- Interface: `redactTokenPath`; store share-token helpers; per-route CSP.
- Env: `DASHBOARD_PUBLIC_URL`.
- Gotchas: tokens are bearer credentials: never in logs, never in backups, revocable. Redaction must cover every new route family.
- Tests: backup and portal tests.

### client-portal-live-page
- Interface: `buildClientPortal`, `renderClientPortal`, `shareMessage`.
- Env: `PORTAL_PAGE_TTL_MS`.
- Gotchas: no script on the page; balances come from live invoices so caching must be version-keyed.
- Tests: about 25 titles.

### http-hardening-and-error-reference
- Interface: exported `app`, `api`, `errorHandler`; `compression`.
- Env: `TRUST_PROXY`.
- Gotchas: order matters (webhooks before JSON parser; blocked paths before static). Lift into a bootstrap module rather than copying `server.js`.
- Tests: exercised by the in-process route tests.

### health-shutdown-ops-telemetry
- Interface: `GET /health`, `GET /api/operations`, shutdown handler.
- Env: `SHUTDOWN_GRACE_MS`, `PORT`.
- Gotchas: health must verify a write, not just return 200.

### container-deploy-docker-railway
- Interface: the five files.
- Gotchas: untested build; volume mandatory; remove `chromium` and `sshpass` if unused; entrypoint expects to start as root.

### ci-lint-gitleaks-workflow
- Gotchas: gitleaks needs `fetch-depth: 0`; ESLint ignores `tools`, `architecture`, `.claude`.

### offline-smoke-test-harness
- Interface: `npm run check`, `TEST_ONLY`, `TEST_CLOCK_AT`, `scripts/list-routes.js`.
- Parameterise: split per domain; keep the exit guard and stand-ins.
- Gotchas: the file is 53k lines; run a filtered subset while developing.

### browser-ui-test-and-demo-seed
- Gotchas: needs Playwright browsers installed; seed refuses a directory with config; seed is deterministic (PRNG seed 20260814).

### site-health-collectors
- Env: `PAGESPEED_API_KEY`, `UPTIME_*`, `VITALS_*`.
- Gotchas: confirm failures three times; challenge pages are refusals; prefer CrUX field data over lab data.

### domain-expiry-rdap-registrars
- Env: `GODADDY_KEY`, `GODADDY_SECRET`, `NAMECHEAP_USER`, `NAMECHEAP_KEY`, `DOMAIN_INTERVAL_HOURS`.
- Gotchas: rdap.org is keyless but rate limited by registry; registrable-domain parsing is a heuristic.

### html-robots-sitemap-extractors
- Gotchas: HTML extraction is deliberately regex-light and not a DOM; robots parse is linear and capped at 512 KB.

### bounded-site-crawl
- Env: `CRAWL_MAX_PAGES` (30), `CRAWL_MAX_DEPTH` (3), `CRAWL_CONCURRENCY` (4), `CRAWL_PAGE_TIMEOUT_MS`, `CRAWL_MAX_PAGE_BYTES`.
- Gotchas: server HTML only, no JavaScript rendering.

### seo-aeo-accessibility-audits
- Gotchas: scores and copy are opinionated (no accessibility score, no legal claims, AEO weights). Bodies not read by this survey.

### hack-integrity-cloaking-detector
- Gotchas: two confirmations before alerting; baseline never auto-refreshes; no vendor-name detection. Body not read by this survey.

### google-service-account-client
- Env: `GOOGLE_SERVICE_ACCOUNT_JSON`, `GOOGLE_IMPERSONATE_SUBJECT`, `GOOGLE_*_API`.
- Gotchas: read and provision scopes are requested separately; GA4 account creation needs a human to accept terms; honour `Retry-After`.
- Tests: about 33 titles.

### gsc-keyword-rank-history
- Gotchas: no impressions means an explicit null ("not ranking"), but an empty property response means "not measured"; 16-month backfill.

### hosting-ssh-wordpress-integrations
- Gotchas: SSH via `execFile` with `ssh` and `sshpass` binaries; admin passwords do not work for WP REST.

### dns-txt-only-writer
- Gotchas: payload asserted TXT-only twice; Namecheap refused; GoDaddy PATCH, Hostinger PUT with `overwrite:false`.
- Tests: about 21 titles.

### places-budgeted-sweep
- Env: `PLACES_API_KEY`, `PLACES_API_URL`.
- Gotchas: budget counts attempts; resumable cursor; off by default and never on boot.
- Tests: about 7 titles.

### outreach-send-gate-and-cadence
- Env: `AISENSY_API_KEY`, `BREVO_API_KEY`, `OUTREACH_FROM_EMAIL`, `OUTREACH_FROM_NAME`, `OUTREACH_REPLY_TO`, `CALL_WEBHOOK_URL`, `CALL_WEBHOOK_TOKEN`.
- Gotchas: no working-hours rule, no consent record; templates cannot be reworded; opt-outs keyed by contact detail.
- Tests: about 16 titles.

### agency-crm-and-delivery-records
- Gotchas: domain-heavy; mostly unread. Use as reference only.

### vanilla-spa-shell-strict-csp
- Gotchas: one 25k-line file; strict CSP forbids inline scripts, so any new inline handler breaks it.
- Tests: Playwright UI test.

### theme-preference-bootstrap
- Gotchas: `theme.js` must run before first paint to avoid a flash; fonts are served from `/fonts`.

### constitution-sop-process-docs
- Gotchas: `gemini.md` still holds identifiers of a previous hosting account; strip before reuse.

## Not reusable

- `tools/*.py` (29 files, about 2,115 lines): one-off WordPress theme and HTML patch scripts with hardcoded Windows paths (`d:\Dev\AG\Website design`) and client-specific text. `tools/setup_design_systems.py` (clones design-system repos into a registry) is only mildly reusable.
- `requirements.txt`: Python leftovers; Python is not in the image.
- `findings.md` and the WordPress SOPs: reference research on Elementor, WPBakery, Core Web Vitals and security; useful reading, not code.
- `architecture/` design docs (award-winning site analysis, motion and WebGL, 3D scroll tutorials, Framer Motion tutorial, design blueprints, tech-stack and design standards, Core Web Vitals mobile spec, mobile-first SEO/AEO): design lens, not platform.
- Indian GST specifics (state codes, GSTIN, SAC, LUT, TDS, lakh and crore wording): reusable only as a pattern.
- Prospecting copy, pitch and proposal text, WhatsApp template names, Hostinger shared-hosting SSH logic, WHM reseller logic.
- Four stray PNGs at the repo root (`domains-375.png`, `mobile-drawer.png`, `mobile-sites.png`, `sites-375.png`): screenshots, not assets.
- `.claude/settings.json`: only enables the impeccable, taste-skill and frontend-design plugins.

## Risks and secrets hygiene

- History is not recoverable in this clone, but the docs say plaintext admin, application and SSH passwords were once committed and later redacted. Treat them as compromised; rotation is recorded as a manual outstanding task in `task_plan.md`. `gemini.md` and `MONITORING.md` still name the hosting account and SSH endpoint.
- `inventory.json` held a plaintext SSH password; it is no longer tracked, gitignored and blocked from serving, but `store.init()` still migrates it if present and warns.
- `scripts/smoke-test.js` contains a fake private-key fixture marked as not real; `.env.example` holds placeholders only. No `.env`, `data/` or `cookies*.txt` is tracked. CI runs gitleaks with full history.
- Single instance only: in-memory sessions, rate limiters and write queue mean no horizontal scaling and a restart signs everyone out.
- `DASHBOARD_SECRET` unset or short gives an ephemeral key and unreadable stored credentials after restart; the key is an unsalted sha256 with no rotation.
- Chromium runs with `--no-sandbox` inside the container.
- Container recipe never build-tested; no scheduled off-box backup.
- Outreach has no consent record or working-hours rule despite earlier docs claiming both.
- `server.js` (9.7k lines), `store.js`, `app.js` and the single test file are large; extraction costs are real.

## Coverage

- Tracked files: 170 (`src/` 81 including 28 collectors, `tools/` 29, repo root 22, `architecture/` 17, `dashboard/` 11, `scripts/` 8, `.github/` 1, `.claude/` 1). Every directory is covered by a module above or named below.
- Read in full or mostly: `gemini.md`, `findings.md`, `progress.md`, `task_plan.md`; large parts of `MONITORING.md` (lines 1-760, 1194-2030, 2490-2680, 2863-4063) and the first 80 lines of `API.md`; `package.json`, `Dockerfile`, `docker-entrypoint.sh`, `docker-compose.monitor.yml`, `railway.json`, `.dockerignore`, `.gitignore`, `.env.example` (names only), `ci.yml`, `eslint.config.js`; `src/secrets.js`, `access.js`, `auth.js`, `openbao.js`, `scheduler.js`, `pdf.js`, `notifyRules.js`, `ttlCache.js`, `logPath.js`, `selfcheck.js` exports; `dashboard/theme.js`, `preferences.js`.
- Partly read (headers, exports, selected ranges): `src/store.js`, `runner.js`, `issues.js`, `notify.js`, `telegramBot.js`, `net.js`, `users.js`, `billing.js`, `outreach.js`, `cadence.js`, `inbound.js`, `clientPortal.js`, `history.js`, `util.js`, `backup.js`, `digest.js`, `dnsWrite.js`, `server.js` (about 40 percent), collector headers (`google`, `uptime`, `hostinger`, `deploy`, `server`, `whm`, `wordpress`, `places`, `provision`, `dns`, `ssl`, `vitals`, `domains`, `robots`, `html`, `crawl`, `seoRank`, `placement`), heads of `scripts/smoke-test.js`, `ui-test.js`, `seed-demo.js`, `test-clock.js`, `list-routes.js`.
- Not read in detail: `src/proposal.js`, `proposalHtml.js`, `pitch.js`, `prospect.js`, `leads.js`, `leadView.js`, `pipeline.js`, `scenario.js`, `profitability.js`, `seo.js`, `seoAdvice.js`, `seoReportHtml.js`, `offpage.js`, `sitePreview.js`, `websiteKind.js`, `portfolioPage.js`, `invoiceHtml.js`, `discovery.js`, bodies of the `integrity`, `aeo`, `accessibility`, `crawl`, `seoRank` collectors; `MONITORING.md` lines 760-1190, 2030-2490, 2680-2860; `API.md` past line 80.
- Skipped on purpose: `dashboard/app.js`, `styles.css`, `index.html`, `login.*` bodies (experience lens), `architecture/` design docs (design lens), `tools/*.py` (legacy, not reusable), the stray PNGs, `package-lock.json`.
- Git history unavailable (shallow clone). Test counts are title matches in `scripts/smoke-test.js`, not measured coverage.
