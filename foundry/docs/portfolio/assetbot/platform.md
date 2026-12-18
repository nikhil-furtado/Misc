# assetbot: platform survey

Lens: platform. Repo: `/home/user/assetbot` (plus the read-only variant `/home/user/nikhil-furtado/oc`). Surveyed for the Foundry reusable-module library. Every statement below comes from files in those two repositories; items marked REVIEW or "verify" are my own observations or external knowledge and are labelled as such. No secret values appear here.

## Overview

- **Purpose.** AssetBot is a Telegram bot for downloading stock assets. A user pastes a Freepik, Magnific or Envato Elements URL into an allow-listed chat. The bot fetches the asset and replies with it as a Telegram document. If the file is over Telegram's 50 MB bot upload limit (`TG_MAX_BYTES`, `assetbot.py:41`) it uploads the file to a Google Shared Drive and replies with a view link instead. An optional `/generate <prompt>` command calls the Gathos image generation API.
- **Status.** Deployed and in use as a personal or small-team tool. Evidence: systemd units with absolute `/root/assetbot` paths, README operations section (`journalctl -u assetbot -f`, `./restart.sh`), a cleanup timer for the Drive hand-off storage, and a recent bug-fix commit (`9eaa17c`, 2026-08-19, "Fix video detection regex missing individual item URLs like /premium-video/"). It is a shallow clone with one visible commit, so there is no history to mine.
- **Intended users.** The owner and whichever Telegram group chats are listed in `ALLOWED_CHAT_IDS` (the config comments use two supergroup IDs as examples, which suggests group use rather than a single person). Access is chat-level; every member of an allowed chat is trusted.
- **Domain vocabulary.** asset, resource ID (Freepik numeric ID), item slug (Envato), Magnific (the rebranded Freepik API at `api.magnific.com`), signed CDN URL, licence modal, Shared Drive, service account, retention window, chat allowlist, hand-off storage, Gathos (image generation provider), EditThisCookie (browser cookie exporter).
- **Size.** 13 tracked files. Python: `assetbot.py` 585 lines, `gathos.py` 101, `gdrive.py` 101, `gdrive_cleanup.py` 86 (873 total). Shell 8 lines, three systemd units (18, 9 and 10 lines), `.env.example` 22 lines, `README.md` 70 lines. About 76 KB on disk without `.git`.
- **Deploy target.** A Linux VPS under systemd as root, working directory `/root/assetbot`, Python virtualenv at `.venv`, Chromium run headful through `xvfb-run`.
- **Docs available.** Only `README.md`. None of CLAUDE.md, AGENTS.md, gemini.md, findings.md, progress.md, task_plan.md, WORK_LOG.md, TODO.md, PRD*, PRODUCT.md, DESIGN.md, `architecture/` or `docs/` exist (confirmed with `git ls-files`). The decisions and lessons are written as module docstrings and inline comments, which is why this report cites line numbers.
- **The `oc` variant.** `/home/user/nikhil-furtado/oc` has one commit (805e78d, 2026-02-13, "Create requirements.txt") and three files. `assetbot.py` there is a shell installer (`mkdir -p ~/assetbot && cd ~/assetbot`, then `cat > assetbot.py <<'PY'`), not a Python module; it fails `ast.parse`, and the embedded program has a mis-indented `await` at column 0 after the rate-limit check. It predates the main repo's Playwright design (it only handles Envato, by direct HTTP, and says Freepik is "not wired yet"), but it contains three ideas the main bot lacks: a sliding-window rate limiter, fail-closed allowlist with groups-only policy, and a streaming size cap.
- **Language note for Foundry.** Everything here is Python. Other surveyed repos are largely Node/TypeScript, so modules from this repo become either a Python sidecar template or are ported; the design notes in Module notes say which parts are pure logic (easy to port) and which are platform specific.

## Stack

- Language: Python 3 (PEP 604 annotations such as 'str | None' and 'tuple[Path, str]' require 3.10 or newer; no version pinned; sandbox check used 3.13)
- Telegram: python-telegram-bot==21.10 (async Application, long polling via run_polling(drop_pending_updates=True), no webhook)
- HTTP: requests==2.32.3 (all REST calls, including Drive; no google-api-python-client)
- Browser automation: playwright==1.50.0 (sync API, Chromium, headless=False under xvfb-run)
- Google auth: google-auth>=2.35 (unpinned) service-account credentials only
- Config: python-dotenv==1.0.1; env var names: TELEGRAM_BOT_TOKEN, MAGNIFIC_API_KEY, ALLOWED_CHAT_IDS, GATHOS_IMAGE_API_KEY, GDRIVE_SERVICE_ACCOUNT_JSON, GDRIVE_FOLDER_ID, GDRIVE_RETENTION_DAYS (oc variant: ENVATO_COOKIES_JSON, MAX_FILE_MB)
- No ORM, no database, no queue, no cache, no web framework, no AI SDK (Gathos is called over plain REST), no payment library, no test framework, no linter or formatter config, no type checker config
- Deploy: systemd units (assetbot.service, assetbot-cleanup.service, assetbot-cleanup.timer) on a Linux VPS, WorkingDirectory /root/assetbot, venv at .venv, xvfb-run wrapper; no Docker, no CI, no cloud platform config
- Layout: flat single-package repo (13 tracked files), no monorepo or package boundaries; four Python modules: assetbot.py (585 lines), gathos.py (101), gdrive.py (101), gdrive_cleanup.py (86)
- Companion read-only variant 'oc' (/home/user/nikhil-furtado/oc): 3 files, requirements python-telegram-bot==21.10 and requests==2.32.3 only; assetbot.py is a shell installer with heredocs, not valid Python as stored

## Architecture

Flat, single-process, single-purpose. There is no package structure, no dependency injection and no persistence beyond the local filesystem.

| File | Role |
|---|---|
| `assetbot.py` | Entry point: env config, logging, `FreepikDownloader`, `EnvatoDownloader`, file helpers, platform router, allowlist guard, Telegram handlers, `main()` |
| `gdrive.py` | `GoogleDriveUploader` (resumable upload to a Shared Drive plus link sharing) |
| `gdrive_cleanup.py` | Standalone retention sweeper, run by the systemd timer |
| `gathos.py` | `GathosClient` plus `GathosError` for the image generation API |
| `assetbot.service`, `assetbot-cleanup.service`, `assetbot-cleanup.timer`, `restart.sh` | Process supervision and scheduling |
| `.env.example`, `.gitignore`, `cookies/.gitkeep` | Configuration contract and secret hygiene |

Request flow for a pasted URL (`handle_message`, `assetbot.py:490-559`):

1. Telegram long poll delivers a text update to `MessageHandler(filters.TEXT & ~filters.COMMAND, handle_message)`.
2. `is_allowed(chat_id)` checks `ALLOWED_CHAT_IDS`; otherwise replies "Unauthorized.".
3. First `https?://\S+` match is extracted and trailing `.,)>` stripped; `detect_platform(url)` returns `freepik` (Freepik or Magnific hosts), `envato` or `None`.
4. A status message "Fetching from <Platform>" is sent; the blocking downloader runs in the default thread pool via `loop.run_in_executor`.
5. Freepik path: `FreepikDownloader.download` calls the Magnific REST API (info, then download URL), then streams the file into `downloads/`.
6. Envato path: `EnvatoDownloader.download` launches headful Chromium with cookies from `cookies/envato.json`, clicks Download and the licence modal, and captures the file or the signed CDN URL.
7. Size routing: at or under 50 MiB, `reply_document` and delete the status message; over 50 MiB with Drive configured, `GoogleDriveUploader.upload` and reply with a Markdown link; over 50 MiB without Drive, reply with the local path.
8. Any exception is logged with traceback and shown to the chat as the status message text "❌ <exception>".

Execution model: one asyncio event loop (PTB) with blocking work pushed to the default executor. PTB's default is sequential update handling (`concurrent_updates=False`; `main()` does not change it), so effectively one request at a time per process (inference from PTB defaults, verify against 21.10 docs). There is no job queue, no persistence of in-flight work, no retry layer and no health endpoint; `/status` is the only self-report.

Foundry packaging note: the files already separate cleanly into (a) pure helpers with no I/O (cookie conversion, URL regexes, filename parsing, rate limiter, allowlist parsing), (b) thin REST clients (Magnific, Drive, Gathos), (c) one browser flow, and (d) ops files. A Foundry "python-bot-kit" template should keep that separation and add a downloader registry, typed settings and tests.

## Data model

There is no database and no ORM, so there are no entities, relations, tenants or migrations. State is held in:

| State | Location | Notes |
|---|---|---|
| Downloaded files | `downloads/` (relative to working directory, gitignored) | Never deleted by the main bot (no remove/unlink/rmtree anywhere); grows without bound |
| Envato session cookies | `cookies/envato.json` (gitignored; only `.gitkeep` is tracked) | Secret; IP-bound and expiring |
| Service-account key | `gdrive-service-account.json` (gitignored) | Secret |
| Drive files | Shared Drive root, default 7-day retention | Only durable shared storage; swept by timer |
| Application log | `assetbot.log` (gitignored, no rotation) and the systemd journal | Dual sink |
| Rate-limit history (oc only) | in-process dict keyed by (chat_id, user_id) | Lost on restart |

Implicit domain objects: Asset (url, platform, resource ID or slug, title, file path, size) and the chat allowlist. Tenancy is chat-level allowlisting only; there are no per-user records, quotas, audit or download history, so the bot cannot answer "who downloaded what" or "how much quota was used".

## Auth and access model

- **Inbound (Telegram).** Chat-ID allowlist from `ALLOWED_CHAT_IDS` (comma-separated, groups have negative IDs). In the main bot an empty value allows every chat (`is_allowed` returns `not ALLOWED_CHAT_IDS or ...`, `assetbot.py:401-402`); unauthorised chats get the reply "Unauthorized.". `/start` and `/help` skip the check. The oc variant is stricter: the variable is required (raises `RuntimeError('Missing env var: ...')`), IDs are parsed as ints with whitespace stripped, private chats are ignored and unlisted chats get no reply.
- **Roles and permissions.** None. No admin versus user distinction, no per-user ACL, no sessions or JWT. Anyone in an allowed group is a full user.
- **Rate limits.** None in the main bot. oc has an in-memory sliding window: 10 requests per 3600 s per (chat, user), reply "Rate limit hit. Try again later.".
- **Outbound credentials.** Magnific: header `x-magnific-api-key` (key from `MAGNIFIC_API_KEY`). Gathos: `Authorization: Bearer` from `GATHOS_IMAGE_API_KEY`. Google: service-account JSON from `GDRIVE_SERVICE_ACCOUNT_JSON`, scope `https://www.googleapis.com/auth/drive` (full Drive scope), refreshed via google-auth. Envato: browser cookies from `cookies/envato.json`. Telegram: `TELEGRAM_BOT_TOKEN`.
- **Link sharing.** Uploaded Drive files get `role: reader, type: anyone`, so the link is public until the retention sweeper trashes the file.
- **API protection.** The bot exposes no HTTP server, so there is no inbound API surface other than the Telegram poll.

## Integrations

| Service | Purpose | Credential (env var name) | Endpoints and behaviour | Retries and timeouts |
|---|---|---|---|---|
| Telegram Bot API | User interface | `TELEGRAM_BOT_TOKEN` | Long polling, `drop_pending_updates=True`, sends text, documents, photos | PTB internal; none added |
| Magnific / Freepik API | Official asset download | `MAGNIFIC_API_KEY` | `GET https://api.magnific.com/v1/{resources\|videos}/{id}` then `/download[/{fmt}]`, then GET of the returned signed URL | 30 s API calls, 120 s streaming; no retries |
| Envato Elements | Asset download without an official API | `cookies/envato.json` (file) | Browser automation of elements.envato.com; CDN hosts matched by substring `envatousercontent.com` and `envato-downloadable` | Playwright timeouts 45 s navigation, 20 s download, fallback to intercepted URL; 120 s stream; no retries |
| Envato internal endpoints (oc only) | Browserless variant | `ENVATO_COOKIES_JSON` (file path) | `GET elements.envato.com/api/v1/items/{id}.json`, `POST app.envato.com/download.data` per guessed item type | 30 s and 300 s; no retries |
| Google Drive v3 | >50 MB hand-off | `GDRIVE_SERVICE_ACCOUNT_JSON`, `GDRIVE_FOLDER_ID` | Resumable upload API, permissions, files list and patch, all with `supportsAllDrives=true` | 30 s control calls, 120 s per 8 MiB chunk; no retries |
| Gathos | Optional image generation | `GATHOS_IMAGE_API_KEY` | `POST https://gathos.com/api/v1/image-generation`, `GET .../jobs/{job_id}` | 30 s per request; polls every 3 s for up to 300 s; no retry on 429 or 5xx |

No webhooks are used or received. The only retry-like behaviour is the Gathos poll loop and the Envato fallback from native download to intercepted URL.

## Background work

- **Long-running process.** The Telegram polling loop under systemd (`Restart=always`, `RestartSec=10`).
- **Scheduled job.** `gdrive_cleanup.py` as a `Type=oneshot` service triggered by `assetbot-cleanup.timer` (`OnCalendar=daily`, `RandomizedDelaySec=1h`, `Persistent=true`). It trashes Shared Drive files older than `GDRIVE_RETENTION_DAYS` (default 7). Only the first 100 matches are handled per run (no pagination) and only direct children of the drive root.
- **In-process asynchrony.** Blocking downloads, uploads and the Gathos poll run in the default `ThreadPoolExecutor` through `run_in_executor`. There is no queue, no concurrency limiter (every Envato request starts a full Chromium), no persistence of pending work and no retry. A crash or restart loses in-flight requests and, because of `drop_pending_updates=True`, any messages sent meanwhile.
- **Long-running pipelines.** The Envato flow is the longest: navigate (up to 45 s) then click flow (up to 20 s) then stream (up to 120 s per read) then possible Drive upload in 8 MiB chunks.

## AI and LLM usage

No LLM is used. The only generative integration is Gathos image generation behind `/generate`:

- Provider and client: `gathos.py`, `GathosClient`, async job API (submit, poll, base64 PNG result).
- Defaults: 1024x1024, `guidance_scale=1.0`, `steps=8`, `use_prompt_enhancer=True`, optional `seed` (the low step count and guidance suggest a distilled model; inference).
- Prompt handling: `update.message.text.partition(' ')[2].strip()` becomes the prompt; the caption on the returned photo is the prompt truncated to 1024 characters (Telegram caption limit).
- Guardrails: only the chat allowlist and the presence of the key. No moderation, no per-user quota, no cost ledger, no human approval step, no evals. `/generate` is also not covered by any rate limit.
- Cost controls: none; the job timeout of 300 s is the only bound.

## Deploy and operations

- **Install (README).** `python3 -m venv .venv`, `pip install -r requirements.txt`, `playwright install --with-deps chromium`, `cp .env.example .env`, export Envato cookies to `cookies/envato.json`, then `cp assetbot.service /etc/systemd/system/`, `systemctl daemon-reload`, `systemctl enable --now assetbot`. The README does not describe installing or enabling the cleanup service and timer.
- **Process supervision.** `assetbot.service`: `Type=simple`, `User=root`, `WorkingDirectory=/root/assetbot`, `EnvironmentFile=/root/assetbot/.env`, `Environment=DISPLAY=:99`, `Environment=PYTHONUNBUFFERED=1`, `ExecStartPre=-/bin/bash -c 'pkill -9 -f assetbot.py 2>/dev/null ; sleep 2'`, `ExecStart=/usr/bin/xvfb-run -a /root/assetbot/.venv/bin/python3 /root/assetbot/assetbot.py`, `Restart=always`, `RestartSec=10`, `WantedBy=multi-user.target`.
- **Operations commands (README).** `systemctl status assetbot`, `journalctl -u assetbot -f`, `tail -f /root/assetbot/assetbot.log`, `./restart.sh` (systemd restart then status). `restart.sh` explains that systemd must own the process because a stray nohup would fight it for the Telegram long-poll connection.
- **Env management.** `.env` on the server, template in `.env.example`, both consumed by systemd `EnvironmentFile` and by `python-dotenv`. Secrets and runtime state are gitignored.
- **Logging.** Python `logging.basicConfig(level=INFO, format='%(asctime)s %(levelname)s %(message)s')` to both `assetbot.log` and stdout (journal). No rotation; three DEBUG-style lines are logged at INFO (`assetbot.py:374, 492, 493`).
- **Health and monitoring.** No health endpoint, no error tracker, no metrics. `/status` reports configuration presence only. The cleanup unit fails visibly in `systemctl --failed` if the Drive API errors, but nothing alerts on it.
- **Containers and CI.** None: no Dockerfile, no compose, no workflow files.

## Testing

None. There are no tests, fixtures, eval sets, test configuration or CI. Verification in this project is empirical against live APIs (docstrings say behaviours were "verified empirically against the live API"), plus the `/status` command. The code does contain several pure, deterministic functions that make cheap first tests: `FreepikDownloader.extract_id`, `is_video`, `EnvatoDownloader.extract_slug`, `_load_json_cookies` (with a temp file), `_extract_filename`, `_extract_page_title`, `detect_platform`, `is_allowed`, and the oc `RL` class. Foundry should ship those tests with the extracted modules.

## Conventions and rules

No CLAUDE.md or protocol files exist. The conventions below are inferred from the code and docs:

- **Why-first docstrings.** Each module and class opens with the reason for the design and the verified facts about the external system (for example `gdrive.py` lines 2-15, `gdrive_cleanup.py` lines 2-14, `FreepikDownloader` docstring). This is the project's substitute for a decision log.
- **Section banners.** `# ---` banners separate downloaders, helpers, platform detection, auth guard, handlers and entry point.
- **Env-driven config with a documented template.** Every variable appears in `.env.example` with a comment; optional integrations switch on by key presence; the bot token is fail-fast, other keys warn.
- **Secrets kept out of git.** `.env`, `cookies/*.json`, `cookies/*.txt`, `gdrive-service-account.json`, `downloads/`, `*.log` and `.venv/` are gitignored; `cookies/.gitkeep` preserves the directory.
- **Pinned runtime dependencies** in `requirements.txt` except `google-auth` (`>=2.35`).
- **Singletons constructed at import** (`_freepik`, `_envato`, `_gdrive`) and blocking work offloaded to an executor.
- **systemd owns the process**; manual restarts go through `restart.sh`.
- **Commit message style.** Imperative, specific and symptom-first (for example "Fix video detection regex missing individual item URLs like /premium-video/").
- **Type hints** use PEP 604 unions and builtin generics; no linter, formatter or type checker is configured.

## Hard-won lessons

### Recorded by the author (in docstrings, comments, README, `.env.example`, commit message)

1. Service accounts have zero Drive storage quota. A regular My Drive folder shared with a service account still fails uploads with 'Service Accounts do not have storage quota' because Drive bills the creator, not the folder owner. Use a Shared Drive, pass its ID as GDRIVE_FOLDER_ID, and add the service account as Content Manager (gdrive.py docstring lines 5-11, .env.example lines 13-18).
2. Every Drive request on a Shared Drive needs supportsAllDrives=true or items 404 or misbehave silently; this was verified empirically against the live API (gdrive.py lines 13-14; used in upload URL, permissions, metadata and cleanup calls).
3. Content Manager (fileOrganizer) can trash but not permanently delete Shared Drive files (canTrashChildren yes, canDeleteChildren no; delete needs Manager). The retention job therefore trashes, which also leaves Google's recovery window (gdrive_cleanup.py docstring lines 6-11).
4. Envato authentication is Cloudflare protected and IP-bound: cookies exported from a browser on a different network than the VPS are rejected (README lines 32-34, assetbot.py 136-140, 431-433, 290-292). Cookies also expire and downloads then fail silently, so re-export (README lines 38-39).
5. Run Chromium headful under xvfb-run, not headless, because headless is more likely to be flagged by Envato's bot detection (README lines 16-18, assetbot.py 138-140, assetbot.service ExecStart).
6. EditThisCookie exports need two fixes before Playwright add_cookies accepts them: lowercase sameSite values (lax, strict, no_restriction, unspecified) must map to Lax, Strict, None, and the id field must be removed; session cookies need expires=-1 (assetbot.py 158-203).
7. Envato markup changes, so selectors are role and text based (button named /download/i, text ^download$) rather than CSS classes; adjust _click_through_download first when the flow breaks. A licence confirmation modal commonly appears after the first click (assetbot.py 299-312).
8. Envato may deliver the file either as a native browser download or via a signed CDN URL fetched by XHR; capture both paths (download event, and a response listener for envatousercontent.com / envato-downloadable) (assetbot.py 242-285).
9. Freepik/Magnific has two endpoint families, /v1/resources/{id}/download for photos, vectors and PSDs and /v1/videos/{id}/download for stock video, chosen by URL path. The video regex must match both the /videos/ category path and item slugs such as /premium-video/...; the latest commit (9eaa17c) fixed exactly that omission (assetbot.py 59-73).
10. Magnific authentication is a single x-magnific-api-key header with no client secret, verified against docs.magnific.com/authentication (assetbot.py 46-50, 59-65).
11. Telegram bot uploads are capped at 50 MB (TG_MAX_BYTES), so larger files go to Drive and the bot replies with a link (assetbot.py 41, 525-545).
12. Only one process may long-poll a bot token. Manage the process exclusively through systemd; restart via restart.sh, never nohup, which fights systemd for the poll connection. The unit also pre-kills stale assetbot.py processes and the app starts with drop_pending_updates=True (restart.sh 2-4, assetbot.service ExecStartPre, assetbot.py 581).
13. Telegram group chat IDs are negative, and the allowlist is chat-based, not per user (assetbot.py 25-27, .env.example 6-7, README 69-70).
14. Blocking clients (requests, sync Playwright, Google upload) must run in an executor so the Telegram event loop keeps answering (assetbot.py 480-482, 516-523, 533).
15. A Drive public link uses role reader, type anyone: viewable by anyone with the link, not indexed, not editable (gdrive.py line 85 comment).
16. Gathos image generation is an async job API (submit, poll, base64 result) whose error JSON carries error and retry_after_seconds; the client polls every 3 s with a 300 s ceiling (gathos.py).
17. The oc prototype showed the browserless route to Envato: item UUID via the public items JSON, then a download.data POST per guessed itemType returning a signed envatousercontent.com URL; and a streaming size cap (MAX_FILE_MB) plus an in-memory sliding-window limiter (10 requests per hour per chat and user) and a groups-only policy (oc assetbot.py).

### Found while reviewing (not recorded by the author; verify before relying)

1. REVIEW (not author-recorded): the main bot's allowlist is fail-open and does not strip whitespace; 'a, b' locks out 'b'. Foundry's guard must fail closed and normalise input.
2. REVIEW: main has no rate limiting and no local file cleanup or size cap; oc has the limiter and the cap but is not runnable. Foundry should combine the two.
3. REVIEW: Markdown parse_mode with unescaped titles can turn a successful download into a reported failure.
4. REVIEW: is_video can misclassify a photo whose slug contains the word video (verified by running the regex), and extract_slug rejects Envato URLs with a query string or trailing slash (verified).
5. REVIEW: the cleanup timer is not covered by the README install steps, and the sweeper handles at most 100 top-level files per run.
6. REVIEW: the systemd unit runs as root and uses Chromium --no-sandbox and ignore_https_errors=True; a non-root user would remove the need for --no-sandbox.

## Module inventory

Scores: reuse 1-5 (usefulness in a different app), maturity 1-5 (battle-testedness; capped at 3 here because nothing has tests and history is one commit), coupling to this repo's domain, effort to extract and generalise (S hours, M a day, L several days). Paths are relative to `/home/user/assetbot` unless absolute (oc variant).

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| telegram-bot-skeleton-python | messaging-notifications | `assetbot.py` | 4 | 3 | medium | S |
| telegram-chat-allowlist-guard | auth-identity | `assetbot.py`, `/home/user/nikhil-furtado/oc/assetbot.py` | 4 | 2 | low | S |
| inmemory-sliding-window-rate-limiter | observability-security | `/home/user/nikhil-furtado/oc/assetbot.py` | 4 | 1 | low | S |
| downloader-registry-url-router | scraping-ingestion | `assetbot.py` | 4 | 2 | medium | S |
| freepik-magnific-api-downloader | third-party-integrations | `assetbot.py` | 2 | 3 | medium | S |
| playwright-cookie-session-downloader | scraping-ingestion | `assetbot.py` | 3 | 3 | medium | M |
| browser-cookie-export-to-playwright-converter | scraping-ingestion | `assetbot.py`, `/home/user/nikhil-furtado/oc/assetbot.py` | 3 | 3 | low | S |
| download-file-utils-and-size-routing | storage-media | `assetbot.py`, `/home/user/nikhil-furtado/oc/assetbot.py` | 4 | 3 | low | S |
| gdrive-shared-drive-resumable-uploader | storage-media | `gdrive.py` | 4 | 3 | low | S |
| gdrive-retention-cleanup-job | jobs-queues-cron | `gdrive_cleanup.py`, `assetbot-cleanup.service`, `assetbot-cleanup.timer` | 3 | 3 | low | S |
| systemd-service-and-timer-units | devops-deploy | `assetbot.service`, `assetbot-cleanup.service`, `assetbot-cleanup.timer`, `restart.sh` | 4 | 3 | low | S |
| xvfb-headful-chromium-runtime | devops-deploy | `assetbot.service`, `README.md`, `assetbot.py`, `requirements.txt` | 3 | 3 | low | S |
| env-config-optional-integrations-status | devops-deploy | `.env.example`, `.gitignore`, `assetbot.py`, `gdrive_cleanup.py`, `gathos.py` | 4 | 3 | low | S |
| gathos-async-image-job-client | ai-llm | `gathos.py` | 3 | 3 | low | S |
| envato-browserless-signed-url-download | scraping-ingestion | `/home/user/nikhil-furtado/oc/assetbot.py` | 2 | 1 | high | M |
| service-readme-runbook-template | dev-process-agents | `README.md` | 3 | 3 | low | S |

Suggested Foundry grouping: a Python "bot-and-worker kit" combining `telegram-bot-skeleton-python`, `telegram-chat-allowlist-guard`, `inmemory-sliding-window-rate-limiter`, `env-config-optional-integrations-status`, `systemd-service-and-timer-units` and `service-readme-runbook-template`; a "storage kit" with `gdrive-shared-drive-resumable-uploader`, `gdrive-retention-cleanup-job` and `download-file-utils-and-size-routing`; a "cookie-gated automation kit" with `playwright-cookie-session-downloader`, `browser-cookie-export-to-playwright-converter`, `xvfb-headful-chromium-runtime`, and `downloader-registry-url-router`; and provider recipes `freepik-magnific-api-downloader` and `gathos-async-image-job-client`. `envato-browserless-signed-url-download` is kept as a documented alternative only.

## Module notes

### telegram-bot-skeleton-python

- Name: Telegram bot skeleton (python-telegram-bot 21, long polling, status-message UX)
- Category: messaging-notifications
- Paths: `assetbot.py`
- Summary: Polling Telegram bot shell: module-level env config, dual-sink logging, Application builder, /start /help /status /generate command handlers plus one catch-all text handler, fail-fast on a missing bot token, drop_pending_updates on start. The reusable UX pattern is: reply with a placeholder status message, run blocking work in an executor, then edit the status message into the result or an error and delete it on success. Lines 1-44, 396-585 of assetbot.py.
- Interface: Application.builder().token(BOT_TOKEN).build(); app.add_handler(CommandHandler('start', cmd_start)) (also help, status, generate); app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_message)); app.run_polling(drop_pending_updates=True). Handler signature async def cmd_x(update: Update, _ctx: ContextTypes.DEFAULT_TYPE). Blocking work: await asyncio.get_event_loop().run_in_executor(None, lambda: blocking()). Replies: reply_text, reply_document(document=fh, filename, caption, parse_mode), reply_photo, status_msg.edit_text / .delete(). main() raises RuntimeError if TELEGRAM_BOT_TOKEN is empty.
- External deps and env var names: `python-telegram-bot==21.10`, `TELEGRAM_BOT_TOKEN`, `Telegram Bot API (long polling, no webhook)`
- What to parameterise: Replace the hard-coded handler wiring with a command registry (name, help text, needs_auth, handler) so /start, /help and /status are generated; move user-facing strings to constants; use asyncio.to_thread (the oc variant already does) instead of get_event_loop().run_in_executor; add app.add_error_handler; switch parse_mode to HTML or escape Markdown; offer a webhook mode behind an env flag; make concurrent_updates an explicit choice; delete the three DEBUG log lines (374, 492, 493).
- Gotchas:
  - Only one process may long-poll a bot token. Run it under systemd only; restart.sh exists because a stray nohup fights systemd for the poll connection (restart.sh lines 2-4).
  - drop_pending_updates=True silently discards anything sent while the bot was down (good, because it avoids replaying heavy download jobs, but the user gets no reply).
  - Titles are interpolated into Markdown (caption=f'*{title}*', lines 535, 552) without escaping. A title containing _ * ` or [ makes Telegram reject the message ('can't parse entities'); the except block then reports a failure even though the download succeeded. Escape or use HTML.
  - /start and /help do not call is_allowed, so /help leaks the Envato setup procedure to any chat that finds the bot; /status, /generate and the URL handler are guarded.
  - PTB 21 default is concurrent_updates=False and main() does not change it, so updates are handled one at a time: while a download is awaited in the executor the next update, including /status, waits. This is an inference from PTB defaults; confirm against the 21.10 docs before relying on it.
  - In groups a bot with Telegram privacy mode on does not see plain URL messages (only commands and mentions). The README never says to disable privacy mode in BotFather although the bot is used in groups (negative chat IDs). This is external knowledge, not stated in the repo.
  - The 50 MB limit is the cloud Bot API limit; Telegram documents a self-hosted Bot API server for larger uploads (external knowledge, not in the repo).
- Tests that exist: None.
- Evidence: Runs as a systemd service on a VPS (assetbot.service, README Operations section); commands documented in README; no tests; one commit visible (shallow clone).
- Scores: reuse 4, maturity 3, coupling medium, effort S

### telegram-chat-allowlist-guard

- Name: Telegram chat-ID allowlist guard (chat-level access control)
- Category: auth-identity
- Paths: `assetbot.py`, `/home/user/nikhil-furtado/oc/assetbot.py`
- Summary: Access control by Telegram chat ID read from the comma-separated ALLOWED_CHAT_IDS env var. Main repo: is_allowed(chat_id) returns True when the set is empty (fail-open) and replies 'Unauthorized.'. oc variant: the env var is required (fail-closed), IDs are parsed to int, private chats are ignored, and non-allowed chats get no reply at all. Merge the strict parts of both.
- Interface: Main: ALLOWED_CHAT_IDS = set(filter(None, os.environ.get('ALLOWED_CHAT_IDS','').split(','))); def is_allowed(chat_id: int) -> bool: return not ALLOWED_CHAT_IDS or str(chat_id) in ALLOWED_CHAT_IDS (assetbot.py 25-27, 401-402); called at the top of cmd_status, cmd_generate, handle_message. oc: allowed_chat_ids() -> {int(x.strip()) ...} stored in app.bot_data['allowed']; handler returns silently if chat.type == ChatType.PRIVATE or chat.id not in allowed.
- External deps and env var names: `ALLOWED_CHAT_IDS (env var name)`, `python-telegram-bot ChatType (oc)`
- What to parameterise: Default to fail-closed (empty list denies everyone, with an explicit ALLOW_ALL=1 escape hatch for dev); strip whitespace and parse ints; optional per-user allowlist and an admin role on top of chat-level allow; silent-drop vs 'Unauthorized.' as a setting; store the list in a DB table and expose /allow and /deny for admins; apply the guard through a decorator or PTB filter (filters.Chat(chat_id=...)) so no handler can forget it.
- Gotchas:
  - Main repo does not strip whitespace: 'ALLOWED_CHAT_IDS=-100111, -100222' yields ' -100222', which never equals str(chat_id), so the second group is silently locked out (verified by running the parsing logic). The oc variant strips.
  - Fail-open default: forgetting the variable lets anyone who finds the bot spend the Magnific quota and drive a Chromium on the VPS.
  - Chat-level only: every member of an allowed group is trusted equally.
  - String comparison (str(chat_id)) in main versus int comparison in oc; pick one.
  - /start and /help are not guarded in main.
- Tests that exist: None.
- Evidence: In use in the deployed bot (README documents the semantics: groups have negative IDs, chat-based not per-user); oc variant adds the stricter behaviour but its file does not parse; no tests.
- Scores: reuse 4, maturity 2, coupling low, effort S

### inmemory-sliding-window-rate-limiter

- Name: In-memory sliding-window rate limiter (per chat and user)
- Category: observability-security
- Paths: `/home/user/nikhil-furtado/oc/assetbot.py`
- Summary: Class RL(window=3600, maxhits=10) with allow(chat_id, user_id): keeps a per-key list of timestamps, prunes entries older than the window on each call, rejects when the count reaches maxhits. Wired into the oc handler, which replies 'Rate limit hit. Try again later.'. Exists only in the oc prototype; the main bot has no rate limiting.
- Interface: rl = RL(window=3600, maxhits=10); rl.allow(chat_id, user_id) -> bool; instance kept in app.bot_data['rl']. Keys are (chat_id, user_id) tuples.
- External deps and env var names: none
- What to parameterise: Make the key a callable; accept limits per action (stricter for Envato browser jobs and /generate than for cheap commands); return remaining/retry-after seconds so the reply can say when to retry; use time.monotonic(); optional Redis or SQLite backing so limits survive restarts; add a periodic purge of idle keys.
- Gotchas:
  - State is per process and lost on restart.
  - Keys are pruned only when touched, so the dict grows with distinct (chat, user) pairs (bounded in practice by the allowlist).
  - Uses time.time() (wall clock), not monotonic.
  - In the oc file the reply line is mis-indented at column 0, so the file as stored cannot run.
- Tests that exist: None.
- Evidence: Only in the oc prototype, whose file is a shell heredoc that does not parse as Python; logic is simple and self-evidently correct but never shown running; no tests.
- Scores: reuse 4, maturity 1, coupling low, effort S

### downloader-registry-url-router

- Name: Downloader contract and URL-to-platform router
- Category: scraping-ingestion
- Paths: `assetbot.py`
- Summary: The implicit plug-in contract of the bot: every source is a class with download(url, out_dir) -> (Path, title), selected by anchored regexes in detect_platform(url) ('freepik' for freepik.com and magnific.ai/.com, 'envato' for elements.envato.com), instantiated once as module singletons, dispatched by an if/else in handle_message, with the first http(s) URL pulled out of the message text. Foundry should formalise it as a registry. Lines 365-393, 499-523.
- Interface: detect_platform(url) -> 'freepik' | 'envato' | None; _freepik = FreepikDownloader(); _envato = EnvatoDownloader(); URL extraction: re.search(r'https?://\S+', text) then .rstrip('.,)>'); unsupported URL reply 'Unsupported URL. Send a Freepik or Envato Elements link.'
- External deps and env var names: none
- What to parameterise: Define a Downloader protocol (name, url_patterns, requires_credentials, download() -> DownloadResult(path, title, size, mime), status() for /status); register instances in a list; per-downloader timeout and concurrency limit (semaphore); a progress callback for status-message updates; generate the 'Supported URLs' help text from the registry.
- Gotchas:
  - Platform names are bare strings repeated in detect_platform, the status text and the dispatch branch.
  - detect_platform logs a DEBUG line for every URL (line 374).
  - Trailing punctuation stripping only handles . , ) > and misses ] " ' etc.
  - Envato URL matching in the router accepts any elements.envato.com URL but EnvatoDownloader.extract_slug then rejects URLs with a query string or trailing slash (see playwright module).
- Tests that exist: None; detect_platform, extract_id and is_video are pure and trivially unit-testable.
- Evidence: Two working implementations share the signature in production; the routing is plain if/else, not a registry; no tests.
- Scores: reuse 4, maturity 2, coupling medium, effort S

### freepik-magnific-api-downloader

- Name: Freepik / Magnific official-API downloader
- Category: third-party-integrations
- Paths: `assetbot.py`
- Summary: FreepikDownloader (lines 53-126): extract the numeric resource ID from the URL, choose the videos or resources endpoint family from the URL path, GET info for the title, GET the download endpoint (optional /{fmt} suffix) for a signed URL and filename, then stream the file to disk. Auth is a single x-magnific-api-key header, no secret.
- Interface: FreepikDownloader().download(url, out_dir, fmt=None) -> (Path, title); extract_id(url) via _ID_RE r'[_/](\d{6,})(?:\.htm)?(?:[?#&]|$)'; is_video(url) via _VIDEO_PATH_RE r'[/-]videos?(?:[/-]|$)'; get_info(id, kind) -> data dict; endpoints GET /v1/{resources|videos}/{id}, GET /v1/{kind}/{id}/download[/{fmt}] -> data.url, data.filename; then GET data.url (timeout 120, stream, redirects).
- External deps and env var names: `requests==2.32.3`, `MAGNIFIC_API_KEY`, `https://api.magnific.com/v1`
- What to parameterise: Turn base URL, header name and key env var into config so the same client shape serves any 'metadata -> download-url -> stream' provider; add retry with backoff and map 401/402/403/429 to friendly messages; expose fmt through the bot UI; sanitise the API-supplied filename with Path(filename).name.
- Gotchas:
  - is_video false-positive (verified): '/free-photo/video-editor-foo_123456.htm' matches the video regex because 'video' is bounded by '-', so a photo with 'video' as a slug word is sent to the /videos endpoint and fails.
  - Two endpoint families (resources vs videos) are decided purely by URL path text; any new Freepik URL layout breaks it silently.
  - get_info costs an extra API call per download before the download call; quota consumption is unknown.
  - The filename returned by the API is used unsanitised in out_dir / filename (line 122).
  - RuntimeError at line 116 embeds the raw API payload (dl_data) and that string is echoed to the chat by handle_message.
  - No retries, no handling of the API's rate-limit headers.
- Tests that exist: None.
- Evidence: The most recent commit (9eaa17c, 2026-08-19, 'Fix video detection regex missing individual item URLs like /premium-video/') shows live-use debugging; the docstring says the endpoints were verified against docs.magnific.com/authentication; no tests.
- Scores: reuse 2, maturity 3, coupling medium, effort S

### playwright-cookie-session-downloader

- Name: Playwright logged-in-session downloader (cookie injection, download capture, signed-URL fallback)
- Category: scraping-ingestion
- Paths: `assetbot.py`
- Summary: EnvatoDownloader (lines 134-326): launches headful Chromium with injected cookies, navigates to the item page, clicks Download through role/text selectors, clicks through the licence modal, and captures the file either as a native browser download or by intercepting the signed CDN URL that the page requests (then fetching it with requests). Raises an actionable error naming expired or IP-bound cookies when neither path yields a file.
- Interface: EnvatoDownloader().download(url, out_dir) -> (Path, title); extract_slug(url) via r'elements\.envato\.com/(?:[^/]+/)*([^/?#]+)$'; _load_json_cookies(); _click_through_download(page) -> Path | None. Launch: pw.chromium.launch(headless=False, args=['--no-sandbox','--disable-setuid-sandbox','--disable-blink-features=AutomationControlled']); context UA Chrome/120 Linux, viewport 1920x1080, ignore_https_errors=True, accept_downloads=True; init script hides navigator.webdriver; page.on('response') records the first 200 response whose URL contains 'envatousercontent.com' or 'envato-downloadable'; goto wait_until='networkidle' timeout 45000 (on timeout wait 3 s); expect_download(timeout=20000); modal buttons tried in order: Continue, I understand, Confirm, Download without a license.
- External deps and env var names: `playwright==1.50.0 (chromium via 'playwright install --with-deps chromium')`, `requests`, `xvfb`, `cookies/envato.json (secret, gitignored)`
- What to parameterise: Extract a SiteProfile (url regex, download button selectors, modal labels, CDN host substrings, cookie file, UA) so the flow serves any cookie-gated portal (vendor invoices, stock sites you own accounts on); prefer Playwright storage_state over a hand-converted cookie list; wrap the browser in try/finally; capture a screenshot and HTML on failure into a debug dir; add a login-page detector that raises 'cookies expired' explicitly; HEADLESS and timeout values from env; a one-browser-at-a-time semaphore; drop the anti-automation evasion (init script, AutomationControlled flag, ignore_https_errors) unless a specific owned-account case demands it.
- Gotchas:
  - extract_slug returns None for URLs with a query string or a trailing slash (verified by running the regex): 'https://elements.envato.com/foo-ABC123?utm_source=x' and '.../foo-ABC123/' both raise 'Could not extract slug'.
  - Envato auth is IP-bound and Cloudflare protected: cookies exported from a browser on a different network are rejected, and expired cookies fail silently (README lines 32-39). Detect and report it instead of showing a generic failure.
  - Headless Chromium is more likely to be flagged than a headful one rendering into a virtual display (README lines 16-18), hence xvfb-run.
  - The modal loop calls btn.is_visible(timeout=4000); Playwright documents the timeout argument of is_visible as ignored, so the loop probably checks instantly and skips a modal that renders late, falling through to the 20 s expect_download timeout and then the intercepted-URL path. Verify against the 1.50 docs.
  - The hard-coded UA says Chrome/120 while Playwright 1.50 bundles a newer Chromium (verify); the mismatch is itself a bot-detection signal.
  - No try/finally around the browser: on a non-timeout exception browser.close() is skipped and cleanup relies on the sync_playwright() context manager exiting.
  - downloaded_path.rename(out_path) moves from Playwright's temp directory into downloads/; across filesystems that raises EXDEV (use shutil.move).
  - Each call launches a fresh headful Chromium (heavy); concurrency is capped only by PTB's sequential update handling.
  - Automating a logged-in subscription account, including a modal label 'Download without a license', is likely against the service's terms; treat as personal-use only.
- Tests that exist: None.
- Evidence: Deployed; README and docstrings record the IP-binding, cookie-expiry and Cloudflare findings; selectors deliberately text/role-based; no tests, no screenshot or trace capture on failure.
- Scores: reuse 3, maturity 3, coupling medium, effort M

### browser-cookie-export-to-playwright-converter

- Name: Browser cookie export (EditThisCookie JSON) to Playwright cookie converter
- Category: scraping-ingestion
- Paths: `assetbot.py`, `/home/user/nikhil-furtado/oc/assetbot.py`
- Summary: EnvatoDownloader._load_json_cookies (lines 158-203) normalises a cookie export for Playwright add_cookies: maps sameSite (lax/strict/none/no_restriction/unspecified) to Lax/Strict/None, defaults path to '/', secure to True and httpOnly to False, maps expirationDate to an integer expires (-1 for session cookies), and drops the id field Playwright rejects. The oc variant instead reduces the export to a {name: value} dict for requests and opens the file with encoding utf-8-sig to tolerate a BOM.
- Interface: _load_json_cookies() -> list[dict] with keys name, value, domain, path, secure, httpOnly, sameSite, expires. _VALID_SAME_SITE = {'strict':'Strict','lax':'Lax','none':'None'} (line 43). oc: load_cookies(path) -> {name: value}.
- External deps and env var names: `cookies/envato.json path (gitignored)`, `EditThisCookie Chrome extension (export source)`
- What to parameterise: Make it a pure function convert_cookie_export(raw: list[dict]) -> list[PlaywrightCookie] with the file path supplied by the caller (currently Path('cookies') relative to the working directory); also accept Netscape cookies.txt (.gitignore already ignores cookies/*.txt, which suggests that format was considered); output Playwright storage_state; report the earliest expiry so /status can warn before cookies lapse.
- Gotchas:
  - Path('cookies') is relative to the current directory; the systemd unit sets WorkingDirectory so it works there, but running from another directory prints 'cookie file not found' and returns an empty list.
  - KeyError if an export row lacks name, value or domain; the per-cookie try/except in download() only guards add_cookies, not the conversion.
  - secure defaults to True when the field is absent, which is wrong for genuinely non-secure cookies.
  - A UTF-8 BOM (Windows editors) breaks json.load unless the file is opened as utf-8-sig, as the oc variant does.
- Tests that exist: None; pure logic, ideal for table-driven tests.
- Evidence: Docstring documents the two format problems found in practice (sameSite casing, id field); used on every Envato download; no tests.
- Scores: reuse 3, maturity 3, coupling low, effort S

### download-file-utils-and-size-routing

- Name: Download helpers and size-based delivery routing
- Category: storage-media
- Paths: `assetbot.py`, `/home/user/nikhil-furtado/oc/assetbot.py`
- Summary: Small utilities plus the delivery decision. _extract_filename parses Content-Disposition (filename= and filename*=UTF-8'') with a Content-Type to extension fallback (.jpe becomes .jpg, default .zip); _extract_page_title strips ' - Envato Elements' and Freepik suffixes from <title>; _stream_to_file writes 64 KiB chunks. handle_message then routes by size: at or under 50 MiB reply_document, over it upload to Drive and send the link, over it with no Drive print the local path. The oc variant adds a streaming hard cap MAX_FILE_MB (default 500) and deletes the temp file after sending.
- Interface: _extract_filename(resp, fallback) -> str; _extract_page_title(html) -> str | None; _stream_to_file(resp, path); TG_MAX_BYTES = 50*1024*1024; branch at assetbot.py 525-555. oc: envato_download(url, cookies_path, max_mb) streams with a running total and raises when total > limit.
- External deps and env var names: `requests`, `MAX_FILE_MB (oc env var name)`
- What to parameterise: Introduce a delivery chain (telegram -> drive -> local) with a common DeliveryResult; sanitise filenames; enforce a size cap while streaming (as oc does) and check the Content-Length header first so a 2 GB file is rejected before download; always delete the local file in a finally block; percent-decode RFC 5987 filenames; make the limit an env var.
- Gotchas:
  - The main bot never deletes downloads/ (grep finds no remove, unlink or rmtree in any .py file); only Drive has retention, so the VPS disk grows with every request.
  - The size check happens after the whole file is downloaded, so an oversized file is fully fetched before routing; the main bot has no cap (oc has MAX_FILE_MB).
  - filename*=UTF-8''... values are returned still percent-encoded.
  - The oc cap raises inside the open() block and leaves the partial file in /tmp.
  - Local-path fallback message exposes the server path to the chat.
- Tests that exist: None; pure functions.
- Evidence: Exercised by every download in the deployed bot; the three-way size branch is documented in /status text ('Google Drive fallback (>50MB)'); no tests.
- Scores: reuse 4, maturity 3, coupling low, effort S

### gdrive-shared-drive-resumable-uploader

- Name: Google Drive Shared Drive resumable uploader (service account, link sharing)
- Category: storage-media
- Paths: `gdrive.py`
- Summary: GoogleDriveUploader(key_path, folder_id).upload(path) -> webViewLink. Uses a service account via google-auth and plain requests (no google-api-python-client): opens a resumable session, PUTs 8 MiB chunks with Content-Range until 200/201, grants anyone-with-link reader permission, then reads webViewLink. Every call passes supportsAllDrives=true. Documents precisely why a Shared Drive is mandatory.
- Interface: GoogleDriveUploader(key_path: str, folder_id: str); .upload(file_path: Path) -> str. Constants: SCOPES=['https://www.googleapis.com/auth/drive'], UPLOAD_URL='https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true', CHUNK_SIZE=8*1024*1024. Steps: POST metadata {name, parents:[folder_id]} -> Location header; PUT chunks (308 continue); POST /files/{id}/permissions {role:'reader', type:'anyone'}; GET /files/{id}?fields=webViewLink.
- External deps and env var names: `google-auth>=2.35 (unpinned)`, `requests`, `GDRIVE_SERVICE_ACCOUNT_JSON`, `GDRIVE_FOLDER_ID (a Shared Drive ID)`, `Drive v3 REST and upload API`
- What to parameterise: Per-chat or per-date subfolders; env switch for public link vs domain-restricted vs private; return the file ID as well so callers can delete or audit; retry with backoff and resume via a 'Content-Range: bytes */N' status query; configurable chunk size; make the link message state the retention window; optionally add a download-from-Drive counterpart.
- Gotchas:
  - Author-recorded: service accounts have zero storage quota; a regular My Drive folder shared with the service account fails with 'Service Accounts do not have storage quota' because Drive bills the creator, so GDRIVE_FOLDER_ID must be a Shared Drive ID and the account must be a member (Content Manager).
  - Author-recorded: omit supportsAllDrives=true and Shared Drive items 404 or misbehave silently.
  - A zero-byte file never enters the chunk loop, file_id stays None and the code raises 'Drive upload did not return a file ID'.
  - No retry or resume on a transient network error; the whole upload restarts from scratch on the next user request.
  - Creates an anyone-with-link reader permission on every file; links work for anyone who sees them in Telegram until the 7-day cleanup trashes the file.
  - Blocking code; the caller correctly runs it in an executor.
  - Token refresh uses a __import__ hack (line 42) and the module imports os without using it.
- Tests that exist: None.
- Evidence: Docstring states the quota and supportsAllDrives behaviour was verified empirically against the live API; deployed behind the >50 MB branch; no tests.
- Scores: reuse 4, maturity 3, coupling low, effort S

### gdrive-retention-cleanup-job

- Name: Drive retention sweeper (trash files older than N days) with systemd timer
- Category: jobs-queues-cron
- Paths: `gdrive_cleanup.py`, `assetbot-cleanup.service`, `assetbot-cleanup.timer`
- Summary: One-shot script run daily by a systemd timer: lists files in the Shared Drive created before now minus GDRIVE_RETENTION_DAYS (default 7), PATCHes each with trashed=true, logs each result and continues past individual failures. Deliberately trashes rather than permanently deleting.
- Interface: python gdrive_cleanup.py (exit code 0 on success; an uncaught HTTP error exits non-zero and marks the unit failed). Query: "'<id>' in parents and trashed=false and createdTime < '<cutoff>'" with corpora=drive, driveId=<id>, includeItemsFromAllDrives=true, supportsAllDrives=true, pageSize=100. Timer: OnCalendar=daily, RandomizedDelaySec=1h, Persistent=true.
- External deps and env var names: `google-auth`, `requests`, `python-dotenv`, `GDRIVE_SERVICE_ACCOUNT_JSON`, `GDRIVE_FOLDER_ID`, `GDRIVE_RETENTION_DAYS`
- What to parameterise: Turn it into a provider-agnostic retention sweeper (Drive, local directory, S3 prefix) with dry-run, pagination, per-run limit and a summary notification to the admin chat; add the timer enablement to the setup docs; add an alert when the unit fails.
- Gotchas:
  - Author-recorded: the service account holds only the Content Manager role (fileOrganizer), which grants canTrashChildren but not canDeleteChildren; permanent delete needs Manager. Trash also gives a recovery window before Google auto-purges.
  - No pagination: pageSize is 100 and nextPageToken is ignored, so at most 100 files are trashed per run; a backlog drains slowly.
  - The parent filter matches only direct children of the drive root; files in subfolders are never swept (relevant once per-chat subfolders are added).
  - Retention is by createdTime, not last access.
  - README documents installing assetbot.service only; nothing tells the operator to run 'systemctl enable --now assetbot-cleanup.timer', so the sweeper may never have been enabled.
- Tests that exist: None.
- Evidence: Docstring records why trash is used (role limits and recovery window); unit and timer are complete; no tests; not documented in the README install steps.
- Scores: reuse 3, maturity 3, coupling low, effort S

### systemd-service-and-timer-units

- Name: systemd service, oneshot job and timer unit set with restart script
- Category: devops-deploy
- Paths: `assetbot.service`, `assetbot-cleanup.service`, `assetbot-cleanup.timer`, `restart.sh`
- Summary: Complete non-container deployment recipe: a long-running service (EnvironmentFile=.env, Restart=always, RestartSec=10, PYTHONUNBUFFERED=1, xvfb-run wrapper, ExecStartPre that kills stale processes), a Type=oneshot job unit plus a daily Persistent timer with randomised delay, and restart.sh that restarts through systemd and prints status.
- Interface: [Service] Type=simple, User=root, WorkingDirectory=/root/assetbot, EnvironmentFile=/root/assetbot/.env, Environment=DISPLAY=:99, Environment=PYTHONUNBUFFERED=1, ExecStartPre=-/bin/bash -c 'pkill -9 -f assetbot.py 2>/dev/null ; sleep 2', ExecStart=/usr/bin/xvfb-run -a /root/assetbot/.venv/bin/python3 /root/assetbot/assetbot.py, Restart=always, RestartSec=10; [Install] WantedBy=multi-user.target. Cleanup: Type=oneshot unit and a timer with OnCalendar=daily, RandomizedDelaySec=1h, Persistent=true. restart.sh: systemctl restart assetbot; sleep 2; systemctl status assetbot --no-pager -l.
- External deps and env var names: `systemd`, `xvfb-run`, `/root/assetbot/.env (EnvironmentFile)`, `venv at /root/assetbot/.venv`
- What to parameterise: Template variables APP_NAME, APP_DIR, RUN_USER, EXEC_CMD, ENV_FILE, SCHEDULE; add a dedicated non-root user (which also lets Chromium run without --no-sandbox), NoNewPrivileges, ProtectSystem, PrivateTmp, and network-online.target ordering; drop the redundant DISPLAY=:99 when xvfb-run -a is used; add StartLimitBurst; generate the units and README commands from one manifest.
- Gotchas:
  - Runs as root from /root; any code-execution bug in a downloaded-content path is a root compromise.
  - ExecStartPre runs bash -c 'pkill -9 -f assetbot.py ...'; the bash command line itself contains 'assetbot.py', so pkill probably kills its own wrapper (exit 137) before sleep runs. The leading '-' makes the failure harmless, and stale processes are still killed. Prefer 'systemctl stop' semantics or a PID file.
  - xvfb-run -a chooses a free display and exports DISPLAY, overriding the unit's DISPLAY=:99.
  - Logs go both to the journal (stdout) and to assetbot.log with no rotation.
  - The cleanup timer install step is missing from the README (see retention job).
- Tests that exist: None.
- Evidence: README gives the install and ops commands (cp to /etc/systemd/system, daemon-reload, enable --now, systemctl status, journalctl -u assetbot -f); the app is evidently run this way; no tests.
- Scores: reuse 4, maturity 3, coupling low, effort S

### xvfb-headful-chromium-runtime

- Name: Headful Chromium on a headless VPS (Xvfb) recipe
- Category: devops-deploy
- Paths: `assetbot.service`, `README.md`, `assetbot.py`, `requirements.txt`
- Summary: The environment recipe that makes Playwright run non-headless on a server: system install via 'playwright install --with-deps chromium', the process wrapped in xvfb-run -a, Chromium launched with headless=False and --no-sandbox because it runs as root. Rationale is recorded: Cloudflare-style bot detection flags headless browsers more often than ones rendering into a virtual display.
- Interface: playwright install --with-deps chromium; ExecStart=/usr/bin/xvfb-run -a <venv>/bin/python3 <app>; pw.chromium.launch(headless=False, args=_CHROMIUM_ARGS).
- External deps and env var names: `xvfb (README does not list the apt package; presumably pulled in by playwright install --with-deps, unverified)`, `playwright==1.50.0`, `Chromium`
- What to parameterise: Provide an equivalent Dockerfile based on the official Playwright Python image plus xvfb-run; env flag HEADLESS=0/1; move the Chromium argument list to a shared module; version-pin check that the playwright package and installed browser match.
- Gotchas:
  - Playwright pinned to 1.50.0; bumping the package without re-running 'playwright install' leaves a mismatched browser.
  - Headful Chromium per request is heavy on a small VPS; there is no memory limit or concurrency control beyond PTB's sequential updates.
  - --no-sandbox is needed only because the service runs as root.
  - Environment=DISPLAY=:99 is redundant with xvfb-run -a.
- Tests that exist: None.
- Evidence: README 'How it works' and Setup sections plus assetbot.service ExecStart; in production on the VPS; no tests.
- Scores: reuse 3, maturity 3, coupling low, effort S

### env-config-optional-integrations-status

- Name: Env-driven config, optional-integration toggles and /status capability report
- Category: devops-deploy
- Paths: `.env.example`, `.gitignore`, `assetbot.py`, `gdrive_cleanup.py`, `gathos.py`
- Summary: Configuration pattern used throughout: load_dotenv() then os.environ.get(NAME, default); optional features switched on by presence of their key (GATHOS_IMAGE_API_KEY enables /generate; GDRIVE_FOLDER_ID plus an existing key file enables the Drive fallback); .env.example documents each variable with a comment including the Shared Drive pitfall; fail-fast on the bot token, warn on the Magnific key; /status prints a checklist of what is configured without showing any value; .gitignore keeps .env, cookies/*.json|*.txt, downloads/, logs and the service-account file out of git while cookies/.gitkeep preserves the directory.
- Interface: cmd_status (assetbot.py 437-460) output lines: 'Freepik/Magnific API key: ✅|❌ not set', 'Envato cookies: ✅ (N cookies)|❌ missing cookies/envato.json', 'Gathos image generation: ✅|➖ not configured', 'Google Drive fallback (>50MB): ✅|➖ not configured'. oc helper env(name, default=None) raises RuntimeError('Missing env var: NAME') when unset and no default.
- External deps and env var names: `python-dotenv==1.0.1`, `TELEGRAM_BOT_TOKEN`, `MAGNIFIC_API_KEY`, `ALLOWED_CHAT_IDS`, `GATHOS_IMAGE_API_KEY`, `GDRIVE_SERVICE_ACCOUNT_JSON`, `GDRIVE_FOLDER_ID`, `GDRIVE_RETENTION_DAYS`, `ENVATO_COOKIES_JSON (oc)`, `MAX_FILE_MB (oc)`
- What to parameterise: Replace scattered os.environ.get with one typed settings object (pydantic-settings or a dataclass) that validates, reports missing-required and conditionally-required vars, and exposes a redacted dump; build /status from a registry of capabilities (each downloader/integration reports its own status); add a startup self-check that fails loudly instead of at first use; add cookie-expiry warnings.
- Gotchas:
  - Config is read once at import time (and load_dotenv() is called in three modules), so changes need a restart.
  - systemd EnvironmentFile and python-dotenv both read the same .env and parse quoting and comments differently; keep values simple.
  - GDRIVE_RETENTION_DAYS is parsed with int() at import in gdrive_cleanup.py; a bad value crashes the unit with a traceback.
  - Empty ALLOWED_CHAT_IDS means allow everyone in main (see allowlist module).
  - /status is itself guarded, but the capability names it prints are useful reconnaissance for an attacker if the guard is ever relaxed.
- Tests that exist: None.
- Evidence: Consistent across all four Python files; README refers to /status for config checks; .env.example kept in step with code (7 variables); no tests.
- Scores: reuse 4, maturity 3, coupling low, effort S

### gathos-async-image-job-client

- Name: Gathos image-generation client (submit job, poll, typed errors)
- Category: ai-llm
- Paths: `gathos.py`
- Summary: GathosClient wraps a bearer-token requests.Session around the Gathos async job API: submit_image_job, get_image_job, and generate_image which polls every 3 s up to 300 s and returns decoded PNG bytes. GathosError carries status_code and retry_after_seconds parsed from the error body. Wired to /generate in the bot with the prompt reused as the photo caption (truncated to 1024 chars).
- Interface: GathosClient(api_key=None, base_url='https://gathos.com/api/v1'); submit_image_job(prompt, *, width=1024, height=1024, guidance_scale=1.0, steps=8, use_prompt_enhancer=True, seed=None) -> dict with job_id; get_image_job(job_id) -> dict with status and result.image_base64; generate_image(prompt, *, poll_interval=3.0, timeout=300.0, **submit_kwargs) -> bytes. Endpoints: POST /image-generation, GET /image-generation/jobs/{job_id}. Statuses seen: 'completed', 'failed'. Raises GathosError(status_code, message, retry_after_seconds) and TimeoutError.
- External deps and env var names: `requests`, `python-dotenv`, `GATHOS_IMAGE_API_KEY`, `https://gathos.com/api/v1`
- What to parameterise: Generalise to an AsyncJobClient base class (submit, poll with backoff, timeout, cancel) and an ImageProvider protocol so Gathos, fal, OpenAI or others are interchangeable; honour retry_after_seconds with an automatic wait-and-retry; add an async (httpx) variant; add per-user daily quotas and a cost ledger; make load_dotenv explicit rather than an import side effect.
- Gotchas:
  - generate_image blocks with time.sleep for up to 300 s; the bot correctly runs it in an executor but it occupies a pool thread and, with PTB's sequential updates, delays other commands.
  - A failed job is reported as GathosError(200, ...), a fake HTTP status.
  - retry_after_seconds is only appended to the error text; it is never used to retry.
  - No retry on 429 or 5xx; unknown statuses (queued, processing) loop until the timeout.
  - /generate has no per-user limit or budget; only the chat allowlist gates spend.
  - No content or prompt moderation.
- Tests that exist: None.
- Evidence: Docstring links the provider docs; used by the deployed /generate command; clean, typed, self-contained; no tests; unclear whether the command was ever exercised in production (the key is optional).
- Scores: reuse 3, maturity 3, coupling low, effort S

### envato-browserless-signed-url-download

- Name: Browserless Envato download via internal download.data endpoint (prototype)
- Category: scraping-ingestion
- Paths: `/home/user/nikhil-furtado/oc/assetbot.py`
- Summary: The oc prototype's Envato path without a browser: look up itemUuid from https://elements.envato.com/api/v1/items/{id}.json, then POST form data itemUuid and itemType to https://app.envato.com/download.data once per candidate item type (13 guesses) with the exported cookies until a response contains an envatousercontent.com signed URL, then stream it to /tmp with a MAX_FILE_MB cap. Lighter than Playwright but depends on undocumented internal endpoints and brute-forces the item type.
- Interface: envato_item_uuid(item_id) -> str; envato_download(url, cookies_path, max_mb) -> (tmp_path, filename); ENVATO_ITEM_RE = r'https?://(?:www\.)?elements\.envato\.com/[^\s/]+-([A-Z0-9]{6,})'; candidate_types = video-templates, wordpress, graphics, presentation-templates, fonts, photos, stock-video, music, sound-effects, add-ons, web-templates, cms-templates, 3d.
- External deps and env var names: `requests==2.32.3`, `ENVATO_COOKIES_JSON`, `MAX_FILE_MB`, `TELEGRAM_BOT_TOKEN`, `ALLOWED_CHAT_IDS`
- What to parameterise: Keep only as a documented alternative strategy ('HTTP first, browser fallback'); the endpoint, form fields and type list are Envato specific. If revived, derive itemType from the item page instead of guessing, add retries, and use asyncio.to_thread as already done.
- Gotchas:
  - File is not runnable Python and the rate-limit reply line is at column 0 (SyntaxError once extracted).
  - Up to 13 sequential POSTs per request; each failure is silently skipped (status != 200 continue).
  - open(fp,'rb') passed to reply_document is never closed; cap breach leaves a partial file.
  - Relies on internal, undocumented endpoints; likely to break and likely against the provider's terms.
- Tests that exist: None.
- Evidence: Only in the oc prototype, whose assetbot.py is a shell installer (mkdir, cat > requirements.txt, cat > assetbot.py <<'PY') that is not valid Python as stored and has a mis-indented reply line; its own text says Freepik is 'not wired yet (Envato live)'; the main repo later chose Playwright instead.
- Scores: reuse 2, maturity 1, coupling high, effort M

### service-readme-runbook-template

- Name: Service README / runbook structure (setup, credentials how-to, commands table, operations)
- Category: dev-process-agents
- Paths: `README.md`
- Summary: The only documentation in the repo, and a reusable shape for any VPS-hosted bot or worker: purpose paragraph, 'How it works' per integration (official API vs browser automation and why), Setup (venv, pip install, playwright install, cp .env.example .env), a credential-acquisition section that carries its pitfalls (same network, cookie expiry), 'Running as a service' install commands, a Commands table, an Operations block (status, journalctl, tail log, restart script) and an access-control note.
- Interface: Sections: How it works, Setup, Envato cookies, Running as a service, Commands, Operations. Commands table lists /start, /help, /status, /generate <prompt>.
- External deps and env var names: none
- What to parameterise: Convert to a template with placeholders for app name, paths, commands and env vars; add Troubleshooting, Upgrade/rollback, Backup, Architecture and a Lessons section so decisions are not left only in code docstrings; generate the commands table and env var list from the code registry.
- Gotchas:
  - Documents only assetbot.service, not the cleanup timer.
  - Hard-codes /root/assetbot.
  - Does not state Python version, xvfb package or BotFather privacy-mode requirements.
  - No CLAUDE.md, AGENTS.md or task protocol files exist, so no agent-facing rules are recorded; decisions live in docstrings.
- Tests that exist: None.
- Evidence: 70-line README consistent with the code (commands, env var names, paths); misses the cleanup timer and BotFather privacy mode steps.
- Scores: reuse 3, maturity 3, coupling low, effort S

## Not reusable

- **Freepik and Magnific specifics**: the `_ID_RE` and `_VIDEO_PATH_RE` URL grammar, the `/v1/resources` versus `/v1/videos` split, the `api.magnific.com` host and header name (only the client shape is reusable).
- **Envato specifics**: the slug regex, the Download button names, the licence-modal labels (Continue, I understand, Confirm, Download without a license), the CDN host substrings, the `download.data` form fields and the 13 guessed item types. These break whenever the site changes and are likely to conflict with the service's terms of use.
- **Anti-automation evasion code** (hiding `navigator.webdriver`, `--disable-blink-features=AutomationControlled`, a spoofed Chrome UA, `ignore_https_errors=True`): do not carry into Foundry's generic module; it only makes sense for a single owned-account case.
- **User-facing copy and emoji status strings** in `cmd_start`, `cmd_help`, `cmd_status` and error messages.
- **Hard-coded paths** `/root/assetbot` in the three units, the README and `restart.sh`; template variables replace them.
- **Real-looking chat IDs** in comments (`.env.example`, `assetbot.py:26`); never copy them.
- **The oc shell-installer packaging** (heredocs creating files); it is a bootstrap shortcut, not a module.
- **`TG_MAX_BYTES` tuned to the cloud Bot API** and the "Gathos" parameter defaults tuned to one provider; both are config, not code.

## Risks and secrets hygiene

- **Committed secrets: none found.** Pattern scan (Telegram token shape, `AIza`, `sk-`, private-key markers, `-100...` chat IDs) found only two comment-level example chat IDs (identifiers, not credentials), listed in `secrets_found`.
- **Runtime secrets live outside git**: `.env` (all keys), `cookies/envato.json` (live logged-in Envato session; whoever reads it can act as the account), `gdrive-service-account.json` (service-account private key with full Drive scope on the Shared Drive). All are gitignored; the service runs as root so any file-read bug exposes them.
- **Fail-open access control** (`ALLOWED_CHAT_IDS` empty allows everyone) and whitespace-sensitive parsing; `/start` and `/help` unguarded. Fix in Foundry's guard module.
- **Cost and abuse exposure.** No rate limit or quota on Magnific calls, Envato browser runs or Gathos generations; a member of an allowed group can exhaust API quota, VPS memory or disk.
- **Disk growth.** `downloads/` is never cleaned, and files are fully downloaded before the 50 MB routing decision.
- **Public links.** Drive links are anyone-with-link; the link text does not mention the 7-day expiry.
- **Root execution and `--no-sandbox`, `ignore_https_errors=True`.** Chromium opens third-party pages as root with the sandbox disabled and TLS errors ignored.
- **Terms-of-service and licensing risk.** Driving a logged-in Envato Elements subscription from a bot, sharing results with groups, and clicking "Download without a license" are likely to conflict with provider terms and licence conditions. Treat the Envato downloader as personal-use only and do not ship it as a Foundry default.
- **Silent failure modes.** Expired or wrong-network Envato cookies, unenabled cleanup timer, partial cleanup (100-file cap) and unreported background errors have no alerting.
- **No tests, no CI, unpinned `google-auth`, one visible commit**: regressions in the fragile regexes will not be caught.
- **Logging.** Logs include chat IDs and the first 80 characters of signed download URLs; log file is unrotated.

## Coverage

Read in full: README.md, assetbot.py (585 lines, all slices), gdrive.py, gdrive_cleanup.py, gathos.py, restart.sh, assetbot.service, assetbot-cleanup.service, assetbot-cleanup.timer, requirements.txt, .env.example, .gitignore, cookies/.gitkeep (empty), and the oc variant (assetbot.py 137 lines, requirements.txt, README.md which is the 4-byte text '# OC'). That is all 13 tracked files in /home/user/assetbot and all 3 in oc. Verified by git ls-files that none of the expected doc files exist: no CLAUDE.md, AGENTS.md, gemini.md, findings.md, progress.md, task_plan.md, WORK_LOG.md, TODO.md, PRD*, PRODUCT.md, DESIGN.md, architecture/ or docs/, so hard-won lessons come only from code docstrings, comments, .env.example, the README and the single visible commit (shallow clone). Ran the required ls-files directory census (13 files, all at repository root plus cookies/.gitkeep). Executed only harmless checks: python ast.parse on the four Python modules (all parse), on the oc file (SyntaxError because it is a shell installer), regex behaviour probes for extract_slug, _ID_RE, _VIDEO_PATH_RE and the ALLOWED_CHAT_IDS split, and a masked secret-pattern grep (no credentials found). Skipped: .git internals (history is one commit per repo), no binaries, lockfiles, node_modules or build output exist. Did not run the bot, any network call or Playwright. No design or UI lens material exists (no frontend).
