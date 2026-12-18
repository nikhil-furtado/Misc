# expenseflow - PLATFORM lens survey

Repo: `/home/user/expenseflow` (read-only). Lens: platform (everything that is not visual design). Surveyed 2026-12-14. Every claim below was read in the code or docs unless marked `[inferred]`, `[general knowledge]` or `[not executed]`. Nothing was run; security findings are from reading the source.

## Overview

**Purpose.** A Telegram-first expense approval workflow for roughly 30 employees of one company (India, currency INR). Employees submit an expense through a Telegram Mini App form (or the `/test` dummy command in local dev), optionally attach a receipt photo, the single "boss" approves or rejects with inline buttons (a rejection needs a typed reason), the "accounts" role marks it paid with a payment reference, and a web dashboard gives full visibility. Google Sheets is a periodic mirror and, on cold start, the restore source (gemini.md lines 8, 20-46; tools/sheets_sync.py docstring lines 113-117).

**Status.** gemini.md line 3 and task_plan.md line 3 say "PRODUCTION READY". The only visible commit (shallow clone) is `9693871`, 2026-05-08, "Fix Google Sheets sync/restore file ID corruption and add elegant receipt fallback SVG", author nikhil-furtado. The project log spans 2026-05-06 (init) to 2026-05-07 (audit); no activity is visible after 2026-05-08. There are **no automated tests, no CI, no Dockerfile, no deploy config, and no README**. Several claims in findings.md and progress.md are not backed by the code (see Risks and Hard-won lessons).

**Intended users / roles.** `employee` (submits, sees own expenses), `boss` (single approver, receives every expense, manages users and settings), `accounts` (receives approved expenses, marks paid; may be a group chat id). Unregistered Telegram users get an access-request flow that the boss resolves (auth_check.py).

**Domain vocabulary.** expense, narration (free-text description), people present / attendees, approver / boss, accounts team, receipt (a Telegram `file_id`, never stored as a file), resubmission, payment reference, Mini App (Telegram Web App), access request, session token, pending login.

**Size.** 32 tracked files. 21 Python files, 2,447 lines (`app.py` 578, `bot/` 944 across 9 files, `tools/` 876 across 10 files, `run_bot.py` 18). `dashboard/index.html` 1,558 lines (CSS about 609, markup about 300, JS 636), `webapp/index.html` 241 lines, 4 Markdown protocol files 296 lines, 2 images (Logo.png 1000x1000 RGBA, login_pattern.png is actually a 1024x1024 JPEG with a .png name). One author, one visible commit.

**Deploy target.** Stated as Render.com free tier or Railway (gemini.md line 131); `.env.example` line 15 hints `https://your-app.onrender.com`. Nothing in the repo configures either. Start command is implicit: `python app.py` (uvicorn on `PORT`, app.py lines 574-578).

**Docs the hint listed that do not exist here.** There is no CLAUDE.md, AGENTS.md, README, PRD*, PRODUCT.md, DESIGN.md, WORK_LOG.md, TODO.md, `architecture/` or `docs/`. gemini.md line 14 says SOPs live in `architecture/`, but that directory is absent. task_plan.md line 40 lists `tools/telegram_bot.py`, which does not exist (the bot lives in `bot/`).

## Stack

| Layer | Choice | Version / evidence |
|---|---|---|
| Language | Python 3 | Not pinned (no `.python-version`, `runtime.txt`); code uses `list[dict]` (user_crud.py line 70) so >= 3.9 |
| Web framework | FastAPI | 0.115.0 (requirements.txt) |
| ASGI server | uvicorn[standard] | 0.32.0; run via `uvicorn.run("app:app", host="0.0.0.0", port=PORT)` |
| Bot framework | python-telegram-bot[webhooks] | 21.9, async `Application` |
| Database | SQLite, stdlib `sqlite3`, no ORM | WAL + `synchronous=NORMAL` set in `app.py _db()` lines 64-69 |
| Scheduler | APScheduler | 3.10.4, `AsyncIOScheduler` |
| Sheets | gspread 6.1.2, google-auth 2.35.0 | service-account auth |
| Config | python-dotenv 1.0.1 | `load_dotenv()` called at the top of every module |
| Static serving | Starlette `StaticFiles` | needs `aiofiles` 23.2.1 (declared, not imported) |
| HTTP client | httpx 0.27.0 declared but never imported | PTB depends on it; findings.md wrongly says it proxies receipts |
| Undeclared | `requests` | imported by tools/set_webhook.py, delete_webhook.py, test_webhook.py; arrives transitively only |
| Frontend | Vanilla HTML/CSS/JS, no build step | dashboard (single file), Mini App (single file) |
| CDN assets | Lucide `unpkg.com/lucide@latest` (unpinned, no SRI), Google Fonts Inter, `telegram.org/js/telegram-web-app.js` | dashboard line 9; webapp line 7 |
| Auth lib | none; hand-rolled opaque session tokens | app.py |
| Payments / queue / AI SDK | none | - |
| Tests | none | - |

**Monorepo layout.** Flat single-package app, no workspace. `app.py` (API + lifespan), `bot/` (PTB handlers), `tools/` (CRUD, notify, sheets, webhook scripts), `dashboard/` and `webapp/` (static pages mounted by FastAPI at `/dashboard` and `/webapp`, app.py lines 55-56).

## Architecture

gemini.md lines 12-16 define three layers: Layer 1 Architecture (SOPs in `architecture/`, absent), Layer 2 Navigation (Telegram bot + FastAPI routing), Layer 3 Tools (deterministic Python scripts in `tools/`). In practice `tools/` holds CRUD and integration helpers imported by both `bot/` and `app.py`.

```
Telegram --webhook POST /webhook--> FastAPI app (app.py)
   |                                   |- PTB Application.process_update -> bot/handlers/*
   |                                   |- REST /api/* (bearer session, role gate)
   |                                   |- StaticFiles /dashboard, /webapp
   |                                   '- APScheduler job: sync_to_sheets every N min
   |                                          |
   '--- polling (dev) via run_bot.py          v
                                      SQLite file (DATABASE_PATH) <-- restore_from_sheets() on boot
                                                    |
                                                    '--> Google Sheets (Expenses / Users / Settings tabs)
```

**Process modes.**
- Production (single process): `python app.py` with `USE_WEBHOOK=True` (exact string match, app.py line 37). Lifespan order: `init_db()`, `restore_from_sheets()` (blocking), `create_application()`, `initialize()`, `start()`, `set_webhook(url=f"{WEBAPP_URL}/webhook", allowed_updates=Update.ALL_TYPES)`, scheduler start (lines 30-46).
- Local dev (two processes sharing one SQLite file): `python app.py` (the bot can send but receives nothing) plus `python run_bot.py` (polling, `allowed_updates=["message","callback_query"]`). Telegram refuses polling while a webhook is registered, so `tools/delete_webhook.py` must be run first.
- Telegram Mini App only opens over https; with a non-https `WEBAPP_URL` the `/submit` handler shows a notice and the dev uses `/test` to create a dummy expense (submit_handler.py lines 31-47, 90-116).

**Expense lifecycle (end to end).**
1. Mini App `tg.sendData(JSON)` -> bot `web_app_data` message -> `handle_webapp_data` creates the row with `status='submitted'` and stores `context.user_data["awaiting_photo_for"]` (webapp_handler.py lines 13-59).
2. Employee sends a photo (`handle_photo`) or `/skip`; only then `notify_boss` fires with Approve/Reject buttons (lines 62-97).
3. Boss taps Approve (guard: role boss and status submitted) -> `approve_expense`, message edited, `notify_accounts` (Mark as Paid button) and `notify_employee_approved` (callback_handler.py lines 44-65). Reject sets `user_data["awaiting_rejection_for"]`, the next text message becomes the reason (lines 68-85, 107-123).
4. Accounts taps Mark as Paid (role accounts or boss, status approved), types a payment reference or `skip`, `mark_paid`, `notify_employee_paid` (lines 88-104, 126-147).
5. The dashboard offers the same approve/reject/mark-paid actions through REST (app.py lines 346-447), with different guards and different notification code (see Module notes, multi-step-approval-workflow).

## Data model

Six SQLite tables, created idempotently in `tools/db_init.py` lines 23-84. No foreign keys are declared; no ORM.

| Table | Columns | Notes |
|---|---|---|
| `users` | `user_id` TEXT PK (uuid4), `name`, `telegram_id` INTEGER UNIQUE NOT NULL, `telegram_username`, `role` DEFAULT 'employee', `created_at` | Role set is employee / boss / accounts, enforced only in code |
| `access_requests` | `telegram_id` PK, `name`, `username`, `status` (pending / approved / rejected), `requested_at` | Not synced to Sheets, so lost on cold start |
| `expenses` | `expense_id` PK like `EXP-YYYYMMDD-XXXX`, `employee_name`, `employee_telegram_id`, `employee_username`, `date`, `category`, `narration`, `amount` REAL, `currency` DEFAULT 'INR', `people_present`, `receipt_photo_file_id`, `submitted_at`, `status` (submitted / approved / rejected / paid), `rejection_reason`, `resubmission_count`, `approved_at`, `approved_by`, `paid_at`, `paid_by`, `payment_reference` | Denormalised: employee name/username copied onto each row; actors stored as display-name strings, not ids |
| `settings` | `key` PK, `value` TEXT | Seeded from env at init (db_init.py lines 90-103) |
| `sessions` | `session_token` PK, `telegram_id`, `role` (snapshot), `expires_at` | 24 h TTL |
| `pending_logins` | `token` PK, `telegram_id`, `expires_at`, `approved` INTEGER DEFAULT 0 | `approved` added by ALTER TABLE at lines 85-88 (it is not in the CREATE) |

**Indexes** (lines 81-83): `(status, submitted_at DESC)`, `(employee_telegram_id, submitted_at DESC)`, `users(telegram_id)` (redundant with the UNIQUE). findings.md line 38 claims a composite `(employee_telegram_id, status)` index; it does not exist.

**Relations.** Logical only: `expenses.employee_telegram_id` -> `users.telegram_id`; `sessions.telegram_id` and `pending_logins.telegram_id` -> `users.telegram_id`. Deleting a user leaves their expenses and live sessions in place.

**Tenancy.** Single tenant (one company). The only isolation is row-level for the employee role: API routes force `employee_telegram_id = session.telegram_id` (app.py lines 323-342) and the bot filters `/status` and `/history` by `user.id` (status_handler.py lines 37-38, 57-58).

**Migrations.** None. `CREATE TABLE IF NOT EXISTS` plus a try/except `ALTER TABLE` (db_init.py lines 85-88). `init_db()` runs at every boot of both entrypoints. Seeds: boss and accounts users are inserted with usernames literally `boss` and `accounts` (lines 105-124); the accounts "user" gets `telegram_id = ACCOUNTS_CHAT_ID`, which may be a negative group id.

**Formats worth knowing.** `expense_id` = `EXP-` + local date + 4 random hex chars (expense_crud.py lines 22-23; 65,536 values per day, no collision handling; chosen short enough for Telegram's 64-byte callback_data `[inferred]`). Timestamps mix UTC-aware ISO (`_now()`) and naive local ISO (`access_requests.requested_at`, restore fallbacks), and expiry checks compare ISO strings lexicographically (app.py line 108), which only works because every writer uses the same `+00:00` format.

**Sheets mapping.** Tab `Expenses` has 20 columns (`HEADERS`, sheets_sync.py lines 20-25), tab `Users` 6, tab `Settings` 2. The mapping is lossy: status is upper-cased, `submitted_at` truncated to minutes, `approved_at` and `paid_at` truncated to dates (lines 91, 94, 96).

## Auth and access model

**Identities.** In the bot, identity is the Telegram `effective_user.id` (trusted because updates come from Telegram, but see the unauthenticated webhook below). On the web, identity is an opaque session token tied to a `users` row.

**Dashboard login paths** (all end in a row in `sessions`):
1. Bot `/login` command (`auth_check.py` lines 310-345) or the inline "Request Login Link" / "Log In to Dashboard" buttons (`generate_login` callback, lines 183-214) create a 16-byte hex `pending_logins` row (5 min TTL) and send a button to `{WEBAPP_URL}/dashboard/?login_token=<token>`. The page posts it to `POST /api/auth/token` (app.py lines 268-318), which deletes the row (single use) and creates a 24 h session. The dashboard strips the token from the URL with `history.replaceState` (dashboard line 951).
2. Username flow: the login overlay posts `@username` to `POST /api/auth/request-link` (lines 164-211); the bot DMs that user an "Approve & Log In" button (`approve_login:{token}`, auth_check.py lines 151-181) which sets `approved=1`; the page polls `POST /api/auth/poll` every 2 s (dashboard lines 1028-1058) until approved.
3. Legacy `POST /api/auth` with `{telegram_id}` (lines 131-161) returns a session for any registered id with no proof. The dashboard does not call it; it is still routable.

**Sessions.** `uuid.uuid4().hex` (32 hex), stored in SQLite `sessions` with a role snapshot and 24 h expiry; there is no refresh, revoke, rotation or pruning (rows are deleted only when an expired token is presented, app.py lines 109-113). The client keeps the whole session object in `sessionStorage['user']` and sends `Authorization: Bearer <token>` through `authFetch`; a 401 logs out (dashboard lines 925-936). findings.md says sessions are in-memory and use `secrets.token_hex(32)`; both statements are false.

**Roles and permission matrix.**

| Surface | employee | boss | accounts | none |
|---|---|---|---|---|
| `GET /api/expenses`, `/api/expenses/{id}` | own rows only | all | all | 401 |
| `POST /api/expenses/{id}/approve` and `/reject` | 403 | yes | 403 | 401 |
| `POST /api/expenses/{id}/mark-paid` | 403 | 403 | yes | 401 |
| `GET /api/users` | 403 | yes | yes | 401 |
| `PUT /api/users/{id}/role`, `DELETE /api/users/{id}` | 403 | yes | 403 | 401 |
| `GET /api/summary`, `GET /api/sync` | 403 | yes | yes | 401 |
| `GET /api/settings` | 403 | yes | yes (sees boss and accounts ids) | 401 |
| `POST /api/settings` | 403 | yes | 403 | 401 |
| `GET /api/open-sheet?token=` | no | yes | yes | no expiry check |
| `GET /api/receipt/{file_id}`, `/health`, `/webhook`, `/api/auth*` | open | open | open | open |

Bot role checks differ from the API: the bot lets `boss` mark paid (callback_handler.py line 89), the API does not (app.py line 422).

**Bot gatekeeping.** Every command and message handler is wrapped with `authorized_only` (bot/main.py lines 53-84); callbacks go through `_wrapped_callback_handler`, which first tries `handle_auth_callback` (access-request and login callbacks) and only then `check_user_authorized`. Unregistered users see a "Request Access" button; the boss gets Approve as Employee / Approve as Accounts / Reject & Block buttons, and only the id in `BOSS_TELEGRAM_ID` may press them (auth_check.py lines 216-222). The boss id is auto-registered on first contact (lines 34-41). A rejected requester is blocked until someone edits the table by hand.

**Rate limits.** None anywhere (no limiter on `/api/auth/*`, `/webhook`, or the receipt proxy). CORS is not configured (same-origin only). CSRF is moot because auth is a bearer header.

**Verified weaknesses (details under Risks):** two unauthenticated login bypasses, an unauthenticated webhook, stored XSS in the dashboard, stale role snapshots, and missing server-side state-machine guards.

## Integrations

| Service | How | Env var names | Retries / webhooks |
|---|---|---|---|
| Telegram Bot API | python-telegram-bot 21.9 (`Application`, `bot.send_message`, `send_photo`, `get_file`) | `TELEGRAM_BOT_TOKEN`, `BOSS_TELEGRAM_ID`, `ACCOUNTS_CHAT_ID`, `WEBAPP_URL`, `USE_WEBHOOK` (read by code, absent from `.env.example` and gemini.md), `PORT` (host-provided) | Inbound webhook at `POST /webhook`, no `secret_token`; no retry on any send, failures are printed and swallowed in `_notify` (app.py lines 72-90) |
| Telegram Mini App SDK | `<script src="https://telegram.org/js/telegram-web-app.js">`, `tg.sendData` (webapp/index.html lines 7, 229) | - | One-shot: `sendData` closes the Mini App |
| Telegram file CDN | `bot.get_file(file_id)` + `download_to_memory` proxied by `GET /api/receipt/{file_id}` (app.py lines 458-475) | - | Any failure returns a fallback SVG |
| Google Sheets (+ Drive scope) | gspread 6.1.2, `Credentials.from_service_account_file` or `from_service_account_info` | `GOOGLE_SHEETS_ID`, `GOOGLE_SERVICE_ACCOUNT_JSON` (file path or inline JSON string), `SHEETS_SYNC_INTERVAL_MINUTES` | None; each failure prints and returns False. `SCOPES` include the legacy feeds scope and the full `drive` scope (sheets_sync.py lines 15-18) |
| Google Fonts, unpkg Lucide | `<link>` / `<script>` in HTML | - | Lucide is `@latest`, unpinned |
| Payments, email, SMS, OAuth providers, AI | none | - | - |

Webhook registration is done three ways with different `allowed_updates`: lifespan (`ALL_TYPES`), `tools/set_webhook.py` and `run_bot.py` (`["message","callback_query"]`).

## Background work

- **One scheduled job**: `AsyncIOScheduler().add_job(sync_to_sheets, "interval", minutes=SYNC_INTERVAL, id="sheets_sync")` inside the FastAPI lifespan (app.py lines 42-45). `SYNC_INTERVAL` comes from the env var read once at import (line 22); the `settings` table value of the same name is never consulted. The first run happens after one full interval, there is no run at startup and none on shutdown. APScheduler 3.x runs a plain (non-coroutine) function in the loop's default executor `[general knowledge]`, which is why scheduled syncs do not block the event loop.
- **Manual sync** `GET /api/sync` calls `sync_to_sheets()` directly inside an `async def` (lines 518-522), so it blocks the event loop for the duration of several gspread calls.
- **Startup restore**: `restore_from_sheets()` runs synchronously before the bot starts (line 33), blocking boot.
- **No queue, no worker, no retry.** Telegram updates are processed inline in the webhook request (`await telegram_app.process_update`, lines 122-127).
- **Conversation state** lives in PTB `context.user_data` (in memory, no persistence class configured): `awaiting_photo_for`, `awaiting_rejection_for`, `awaiting_payment_ref_for`. It is lost on every restart or free-tier spin-down.
- **No pruning** of `sessions`, `pending_logins`, or old data.

## AI and LLM usage

None in the codebase: no model SDK, no prompts, no evals, no cost controls. `gemini.md` is a project-constitution file for an AI coding agent (the maintenance log author is "System Pilot"), not application code. The only "human approval step" is the business workflow itself (boss approval, accounts payment), implemented with inline buttons. The documented guardrails are the "Do Not" rules in gemini.md lines 115-118 (never expose boss/accounts ids, never store receipts on disk, never allow role escalation via bot commands).

## Deploy and operations

- **Target**: Render.com free or Railway (gemini.md line 131). No Dockerfile, render.yaml, Procfile, railway.json, systemd unit, or CI.
- **Entrypoints**: `python app.py` (API + dashboard + webhook bot + scheduler), `python run_bot.py` (dev polling), `python -m tools.db_init`, `python tools/sheets_sync.py`, webhook utilities (`set_webhook.py`, `delete_webhook.py`, `test_webhook.py` which prints `getWebhookInfo`).
- **Env management**: `.env` via python-dotenv, `.env.example` lists 8 vars; `.gitignore` excludes `.env`, `.tmp/`, `__pycache__/`, `*.pyc`, `data/expenses.db`, `data/service_account.json`. `WEBAPP_URL` is re-normalised (scheme prefix, trailing slash) separately in start_handler.py lines 10-12, submit_handler.py lines 12-14 and auth_check.py lines 305-307.
- **Persistence on free hosting**: the SQLite file is treated as disposable; Google Sheets is the durable copy and `restore_from_sheets()` rebuilds the database on a cold start ("Allows zero-cost ephemeral hosting to act like a persistent database", sheets_sync.py lines 113-117). Any write newer than the last successful sync is lost on a restart.
- **Health**: `GET /health` returns `{"status":"ok","bot": <bool>}` (app.py lines 569-571); it does not check the database or Sheets.
- **Logging / errors / monitoring**: `print()` with emoji prefixes only; no `logging`, no error tracker, no metrics, no alerting. `db_init.py` and `test_sheets.py` re-wrap `sys.stdout` as UTF-8 with `errors='replace'` so emoji prints do not crash on a Windows console `[inferred]`.
- **Static delivery**: `StaticFiles` mounts; findings.md line 55 claims the dashboard is read once into memory at startup, which the code does not do.

## Testing

None. There is no pytest, no fixtures, no e2e, no evals, no CI. `tools/test_sheets.py` (calls `sync_to_sheets()` and prints pass/fail) and `tools/test_webhook.py` (prints `getWebhookInfo`) are manual smoke scripts that need live credentials, despite their names. progress.md line 29 says "Zero critical vulnerabilities found. All tests passing." and findings.md line 3 declares the audit COMPLETE; neither statement is supportable from the repo.

## Conventions and rules

Author-written rules (gemini.md "Behavioral Rules" and "Do Not" rules, lines 86-118):
- Approval flow: submit -> boss notified; approve -> accounts notified; reject -> reason sent to employee, who may resubmit; accounts marks paid -> employee notified.
- No deadline for approval, no amount threshold (all expenses go to the boss), currency fixed to INR, receipt optional but encouraged, SQLite as primary DB, "Excel file auto-updated on every status change" (actual: Google Sheets, every N minutes).
- Do not: expose boss or accounts Telegram ids publicly, store receipt photos on disk (use Telegram `file_id`), allow role escalation via bot commands.

Process protocol (the "constitution + plan + findings + progress" files):
- `gemini.md`: project constitution (north star, architecture layers, confirmed data schema, env vars, behavioural rules, tech stack, maintenance log). Marked "CONFIRMED" once approved by the user.
- `task_plan.md`: phased checklist with names Blueprint, Link, Architect, Stylize, Trigger preceded by Phase 0 Initialization (the repo never spells out an acronym; the initials spell BLAST `[inferred]`). Phase 2 "Link" means verify connectivity (bot token, DB, `.env`) before building.
- `findings.md`: audit register with severity-coloured items, each as Finding then Remediation.
- `progress.md`: dated log of what was done plus an "Error Log" section.
- Layering rule: deterministic work in `tools/`, routing in the bot/API layer, docs-first (the constitution is edited before code) `[inferred from gemini.md lines 12-16 and the maintenance log]`.

Code conventions observed: module docstring header (`Layer 3 Tool: name.py`), one `_conn()` helper per module (four copies), lazy imports inside functions, emoji log prefixes, never-raise notification helpers, handler decorator `authorized_only`, `callback_data` as `action|id` for expenses and `verb:arg:arg` for auth flows.

## Hard-won lessons

Tags: [author] stated in the repo's docs or code comments; [code] evidenced by code or the commit message; [REVIEW] found by this survey, not recorded by the author.

1. [author] Never redirect a browser to `https://api.telegram.org/file/bot<TOKEN>/...`: it leaks the bot token and also fails (CORS / referrer policy). Proxy the bytes server-side instead (findings.md lines 20-22; progress.md line 8). In the code the proxy uses `bot.get_file` + `download_to_memory` (app.py lines 467-472), not httpx as the docs say.
2. [author] Unauthenticated settings/users APIs allow a network-visible attacker to retarget `BOSS_TELEGRAM_ID`; require bearer sessions and role checks on every route (findings.md lines 11-18). In practice only some routes were hardened, see Risks.
3. [author] Blocking SQLite and Sheets calls on the async request path cause latency; WAL plus `synchronous=NORMAL` plus a 15 s timeout was the applied fix (findings.md lines 30-45; app.py lines 64-69). `asyncio.to_thread`, claimed in findings.md line 35, is not present anywhere.
4. [code] A free host can sleep or redeploy at any time, so SQLite is only a cache and Google Sheets must be the durable replica with a restore-on-boot path (sheets_sync.py lines 113-117, app.py line 33).
5. [code] Never overwrite the machine key column with a display formula. The Receipt File ID column had been turned into a `=HYPERLINK(...)` formula whose evaluated value ("View Receipt", "No Receipt") then corrupted restores; the fix keeps the raw id in its own column, adds a separate "Receipt Link" column, makes restore parse `api/receipt/<id>` out of a formula or URL as a fallback, and makes the receipt endpoint return a fallback SVG for marker values (HEAD commit message; sheets_sync.py lines 77, 197-221; app.py lines 450-462).
6. [code] Telegram refuses long polling while a webhook is registered; a dedicated `delete_webhook.py` exists for switching to local polling (tools/delete_webhook.py line 13 message).
7. [code] Telegram Mini Apps require an `https://` origin; local development needs an ngrok URL or a bypass command (`/test`) (submit_handler.py lines 41-47, 90-116).
8. [code] PaaS-provided public URLs may arrive without a scheme or with a trailing slash; normalise once (start_handler.py lines 10-12; auth_check.py lines 305-307).
9. [code] Hosts without persistent files cannot ship a service-account key file, so accept inline JSON in `GOOGLE_SERVICE_ACCOUNT_JSON` as well as a path (sheets_sync.py lines 34-41).
10. [author] A dashboard link to the sheet must resolve the sheet id dynamically ("self-healing" `/api/open-sheet`) to avoid empty ids and race conditions (progress.md line 22). The route takes the session token as a query parameter because a plain link cannot send an Authorization header `[inferred]`; that choice leaks the token into URLs.
11. [code] Unregistered users must be handled explicitly (request-access flow with boss approval and role choice) rather than ignored; the boss id is pre-approved so the system cannot lock itself out (auth_check.py lines 34-41, 216-262).
12. [code] Keep `callback_data` small and parseable (`approve|EXP-YYYYMMDD-XXXX`, `approve_login:<32 hex>`), and store text-reply state (`awaiting_*`) per user rather than encoding it in the callback (callback_handler.py lines 29-34, 78-79, 98).
13. [code] Messages that carry a photo must be edited with `edit_message_caption`, not `edit_message_text`, and the notification should fall back to plain text if the photo send fails (callback_handler.py lines 18-22; notify.py lines 42-50).
14. [REVIEW] The audit docs overstate. findings.md / progress.md claim in-memory sessions, `secrets.token_hex(32)` tokens, `asyncio.to_thread`, a composite `(employee_telegram_id, status)` index, startup-cached static files, an httpx receipt proxy, passing tests and zero critical vulnerabilities; the code contradicts each (Risks, section "Claims versus code"). Foundry's audit step must be executable, not narrative.
15. [REVIEW] An approval-bypass pattern: a "poll for approval" login must make the approval flag the only path to a session; here `/api/auth/token` ignores `approved` and `/api/auth/request-link` returns the token to the unauthenticated caller (app.py lines 211, 268-318).
16. [REVIEW] Legacy and "debug" endpoints survive refactors: `POST /api/auth` (telegram_id only) is unused by the UI yet grants a session (app.py lines 131-161).
17. [REVIEW] Webhook endpoints need Telegram's `secret_token` header check; `/webhook` trusts any POST body (app.py lines 122-127).
18. [REVIEW] User-supplied text must be escaped for the output context: dashboard `innerHTML` (stored XSS), Telegram legacy Markdown (about 40 lines use Markdown parse mode, no escaping, a stray `_` or `*` can make `send_message` raise), and Sheets `USER_ENTERED` (formula injection).
19. [REVIEW] Do state transitions in one function used by every entry point. The bot checks `status` before approve/reject/paid; the REST routes do not, so a boss can re-approve or mark an unapproved expense paid through the API (app.py lines 346-447 vs callback_handler.py lines 48, 72, 92).
20. [REVIEW] Do not snapshot roles into long-lived sessions without a revoke path: `update_user_role` / `delete_user` leave 24 h sessions with the old role (user_crud.py lines 77-92).
21. [REVIEW] Clear-then-append replication is not atomic: `ws.clear()` followed by `append_row(s)` (sheets_sync.py lines 71-72, 269-270, 305-306) leaves an empty tab if the process dies in between, and the next cold start then restores nothing. The backup window is also up to `SHEETS_SYNC_INTERVAL_MINUTES` (default 30).
22. [REVIEW] Conversation state in memory plus "create the row first, notify later" yields orphans: an expense stays `submitted` and invisible to the boss's chat if the employee never sends a photo or `/skip`, or if the process restarts in between (webapp_handler.py lines 38-50, 62-97).
23. [REVIEW] Settings UIs must be wired: of ten fields on the Settings page only `WEBAPP_URL` and `GOOGLE_SHEETS_ID` have any effect; `CURRENCY`, `CATEGORIES`, `MAX_RESUBMISSIONS`, `REQUIRE_RECEIPT`, `APPROVAL_REQUIRED`, `SHEETS_SYNC_INTERVAL_MINUTES`, `BOSS_TELEGRAM_ID`, `ACCOUNTS_CHAT_ID` are stored and mirrored to Sheets but the code reads the env vars (grep of `settings` usage: app.py line 536, sheets_sync.py line 65). The Mini App hard-codes categories (webapp/index.html lines 145-152).
24. [REVIEW] The advertised resubmission feature does not exist: `resubmission_count` is never incremented and `reject_expense` contains the no-op `resubmission_count+0` (expense_crud.py line 89); the rejection message tells the employee to "resubmit using /submit", which creates a new, unrelated expense.

## Module inventory

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| telegram-bot-host-fastapi | messaging-notifications | bot/main.py, run_bot.py, app.py (29-61, 121-127, 569-578) | 4 | 3 | low | M |
| telegram-access-gatekeeper | auth-identity | bot/handlers/auth_check.py (22-139, 141-291, 294-302), tools/user_crud.py | 4 | 3 | medium | M |
| telegram-dashboard-login | auth-identity | app.py (131-318), bot/handlers/auth_check.py (151-214, 305-345), tools/db_init.py (67-77, 85-88), dashboard/index.html (925-1058) | 5 | 2 | low | M |
| bearer-session-rbac | rbac-tenancy | app.py (93-118, 323-342), dashboard/index.html (925-936) | 5 | 3 | low | S |
| telegram-notification-dispatcher | messaging-notifications | tools/notify.py, app.py (72-90), bot/handlers/callback_handler.py (9-22) | 4 | 3 | medium | S |
| telegram-miniapp-form-intake | forms-validation | webapp/index.html, bot/handlers/webapp_handler.py, bot/handlers/submit_handler.py (17-47) | 4 | 2 | medium | M |
| telegram-receipt-proxy | storage-media | app.py (450-475), dashboard/index.html (780-786, 1185-1195), bot/handlers/webapp_handler.py (62-80) | 4 | 3 | low | S |
| multi-step-approval-workflow | domain-vertical | tools/expense_crud.py, bot/handlers/callback_handler.py (25-147), app.py (346-447) | 3 | 2 | medium | M |
| scheduled-jobs-fastapi-lifespan | jobs-queues-cron | app.py (29-51) | 5 | 3 | low | S |
| sheets-durable-replica | third-party-integrations | tools/sheets_sync.py (55-324), tools/test_sheets.py | 3 | 3 | medium | M |
| google-sheets-service-account-client | third-party-integrations | tools/sheets_sync.py (15-52) | 4 | 3 | low | S |
| sqlite-bootstrap-wal | database-data | tools/db_init.py, app.py (64-69) | 3 | 2 | low | S |
| runtime-settings-kv | admin-console | tools/db_init.py (63-66, 89-103), app.py (545-566), dashboard/index.html (852-896, 1515-1552) | 3 | 2 | low | S |
| user-role-admin | admin-console | tools/user_crud.py, app.py (479-507), dashboard/index.html (898-918, 1207-1273) | 4 | 2 | medium | S |
| admin-dashboard-shell-vanilla | admin-console | dashboard/index.html | 4 | 2 | medium | L |
| expense-reports-and-csv-export | analytics-reporting | tools/expense_crud.py (125-140), app.py (511-515), dashboard/index.html (789-849, 1276-1384) | 3 | 2 | medium | S |
| telegram-webhook-admin-scripts | devops-deploy | tools/set_webhook.py, tools/delete_webhook.py, tools/test_webhook.py | 4 | 3 | low | S |
| env-config-and-url-normalisation | devops-deploy | .env.example, .gitignore, bot/handlers/start_handler.py (10-12), bot/handlers/submit_handler.py (12-14), bot/handlers/auth_check.py (305-307), tools/sheets_sync.py (28-41) | 4 | 3 | low | S |
| protocol-files-constitution | dev-process-agents | gemini.md, task_plan.md, findings.md, progress.md | 5 | 2 | low | S |

## Module notes

Tests that exist: none for any module (see Testing). "Tests that exist" is therefore "none" below unless a manual smoke script is named.

### telegram-bot-host-fastapi
- **Interface.** `bot.main.create_application() -> telegram.ext.Application` (raises `ValueError` if `TELEGRAM_BOT_TOKEN` is unset; registers command handlers wrapped in `authorized_only`, a `WEB_APP_DATA` message handler, a `PHOTO` handler, a `CallbackQueryHandler(_wrapped_callback_handler)`, a TEXT router `_smart_text_handler` that dispatches on `user_data` flags, and a catch-all COMMAND handler). `app.lifespan` initialises and starts the Application, optionally calls `set_webhook`, then starts the scheduler. `POST /webhook` -> `Update.de_json` -> `process_update`. `GET /health`. `run_bot.py` is the polling runner. `__main__` runs uvicorn on `0.0.0.0:$PORT`.
- **Env.** `TELEGRAM_BOT_TOKEN`, `USE_WEBHOOK` (must equal the string `True`), `WEBAPP_URL`, `PORT`.
- **Parameterise.** Handler list as data; bot name and strings; allowed_updates; webhook path plus `set_webhook(secret_token=...)` and header verification (`X-Telegram-Bot-Api-Secret-Token`); a persistence backend for `user_data`; the role gate injected rather than hard-wired to this repo's tables.
- **Gotchas.** `/webhook` has no secret check, so anyone who knows the URL can forge updates, including callbacks that claim a boss user id. `USE_WEBHOOK` is exact-case. In dev the API process cannot receive updates. `restore_from_sheets()` blocks startup before the bot is ready. Handlers call synchronous sqlite3 directly in async functions. `webhook` awaits the full handler before returning 200, so a slow handler makes Telegram retry. No `drop_pending_updates` handling.

### telegram-access-gatekeeper
- **Interface.** `check_user_authorized(update, context) -> bool`, `authorized_only(handler)` decorator, `handle_auth_callback(update, context) -> bool` (handles `request_access`, `auth_approve:{tid}:{role}`, `auth_reject:{tid}`), tables `users` and `access_requests`. `tools.user_crud`: `upsert_user`, `get_user`, `get_role`, `list_users`, `update_user_role`, `delete_user`, `_resolve_role` (env-derived default roles).
- **Env.** `BOSS_TELEGRAM_ID`, `ACCOUNTS_CHAT_ID`, `DATABASE_PATH`.
- **Parameterise.** Role list and the buttons the approver sees; approver ids as a list from settings (currently one id read at import); copy text; where requests are stored; an unblock path for rejected users; escape user names in messages.
- **Gotchas.** Rejected users stay blocked until a manual DB edit, and because `access_requests` is not backed up they become unblocked after a cold start. User names and usernames are interpolated into legacy Markdown without escaping. `user_crud.py` line 14 uses `int(os.getenv("BOSS_TELEGRAM_ID","0"))` without the `or 0` guard that `auth_check.py` line 14 has, so an empty value crashes import. Approving converts the request via `upsert_user` (which assigns the env-derived role first), then a second UPDATE sets the chosen role. All DB access is synchronous sqlite3 in async handlers.

### telegram-dashboard-login
- **Interface.** `POST /api/auth/request-link {username}` -> `{success, token}`; `POST /api/auth/poll {token}` -> `{success, session}` | `{success:false, approved:false}` | `{expired:true}`; `POST /api/auth/token {token}` -> session; legacy `POST /api/auth {telegram_id}`. Bot side: `/login`, callbacks `generate_login` and `approve_login:{token}`. Tables `pending_logins(token, telegram_id, expires_at, approved)` and `sessions(session_token, telegram_id, role, expires_at)`. Client: `checkAuth`, `requestTelegramLogin`, `startPolling` (2 s), `sessionStorage['user']`, `?login_token=` handling.
- **Env.** `WEBAPP_URL`, `DATABASE_PATH`.
- **Parameterise.** Delivery channel (Telegram DM now; abstract so email/WhatsApp can plug in), TTLs (5 min link, 24 h session), user lookup key, token generator (use `secrets.token_urlsafe`), hash tokens at rest, add IP/user-agent binding and rate limits, prune expired rows.
- **Gotchas (verified by reading, not executed).** (1) `POST /api/auth` issues a session for any registered `telegram_id` with no proof. (2) `/api/auth/request-link` returns the pending token to the unauthenticated caller and `/api/auth/token` exchanges it without checking `approved`, so knowing a registered username is enough to log in (seeded rows use usernames `boss` and `accounts`, db_init.py lines 105-124, until `upsert_user` overwrites them with the real username). (3) `/api/auth/request-link` also sends an unsolicited Telegram prompt to the named user with no rate limit. (4) Pending rows are never pruned. Foundry should copy the shape, not the code: one exchange endpoint that requires `approved=1`, tokens separated into a public poll handle and a secret approval payload.

### bearer-session-rbac
- **Interface.** `_authenticate_request(request, required_roles=None) -> {"telegram_id", "role"}`; raises 401 (missing header, unknown token, expired) or 403 (role not allowed). Routes pass role lists explicitly (`["boss"]`, `["boss","accounts"]`, `["employee","boss","accounts"]`). Row scoping: employees get `employee_id` overwritten by the session id. Client `authFetch(url, options)` adds the bearer header and logs out on 401.
- **Env.** `DATABASE_PATH`.
- **Parameterise.** Convert to a FastAPI dependency (`Depends(require_roles("boss"))`) so a route cannot forget the call; look the role up from `users` per request (or invalidate sessions on role change); move expiry to SQL; Postgres/Redis session store.
- **Gotchas.** Role snapshot goes stale for up to 24 h after a role change or user delete. `/api/open-sheet` reads the sessions table directly and never checks expiry. Expired sessions are deleted lazily. Opens a new SQLite connection per request inside an `async def`. `GET /api/sync` mutates external state through a GET.

### telegram-notification-dispatcher
- **Interface.** `notify_boss(bot, expense)` (photo with caption and Approve/Reject buttons, falls back to text), `notify_accounts` (Mark as Paid button), `notify_employee_approved/rejected/paid`; `_notify(chat_id, text, button_text, button_url|button_data)` in app.py (HTML mode, never raises); `get_dashboard_markup()`; `_edit_message_or_caption(query, text, ...)`.
- **Env.** `BOSS_TELEGRAM_ID`, `ACCOUNTS_CHAT_ID` (read at import), `WEBAPP_URL`.
- **Parameterise.** Recipient resolution by role from the DB, one formatter with escaping (HTML mode with `html.escape` is simplest), templates per event, retry with backoff, delivery log table.
- **Gotchas.** Two parallel implementations (Markdown in `tools/notify.py`, HTML in `app.py`) with different buttons: the bot path gives accounts a Mark as Paid button, the REST path only a "Log In to Dashboard" button. 40 `parse_mode="Markdown"` uses, none escaped, so a name or narration containing `_`, `*` or a backtick can raise `BadRequest`. In the bot path only the photo send is guarded; an exception after the DB write leaves the state half-applied (the employee has already been told "Sent to approver!" in `skip_photo`, webapp_handler.py lines 96-97). Single recipient per role.

### telegram-miniapp-form-intake
- **Interface.** `webapp/index.html` (form, `tg.ready()`, `tg.expand()`, light/dark from `tg.colorScheme`, `tg.sendData(JSON)`), `handle_webapp_data` (JSON parse, required-field check, `create_expense`, sets `awaiting_photo_for`), `handle_photo`, `skip_photo`, `/submit` (ReplyKeyboardMarkup with `WebAppInfo`, https only).
- **Env.** `WEBAPP_URL`.
- **Parameterise.** Field schema shared between the form and the server validator, category list from settings, optional photo/attachment step, optional draft state kept in the DB.
- **Gotchas.** `sendData` only works from a reply-keyboard button and closes the Mini App. Server-side validation is thin: `float()` accepts `nan`, `inf` and negatives, a non-string `amount` raises `TypeError` not caught (webapp_handler.py lines 31-35), date and category are not validated, narration length is uncapped (a long text can exceed Telegram's message limit when notifying). The row is created before the photo step, and the boss is only notified after photo or `/skip`, so abandoned flows leave `submitted` rows nobody was told about. The "awaiting" state is in memory. `webapp_handler` has no role check beyond `authorized_only`, and `/submit` refuses boss and accounts.

### telegram-receipt-proxy
- **Interface.** `GET /api/receipt/{file_id}` returns `image/jpeg` bytes from `bot.get_file(...).download_to_memory`, or an inline SVG (`FALLBACK_SVG`) for empty ids, marker strings (`None`, `No Receipt`, `View Receipt`), HYPERLINK text, or any failure. The photo `file_id` (largest size, `update.message.photo[-1].file_id`) is the only stored artefact. Dashboard modal opens `/api/receipt/<id>` in an `<img>`.
- **Env.** `TELEGRAM_BOT_TOKEN` (via the Application).
- **Parameterise.** Storage backend interface (Telegram file id now; S3/R2 later), auth via short-lived HMAC-signed URL, content type detection, cache headers, size cap, allow PDF documents.
- **Gotchas.** The route is unauthenticated (an `<img>` cannot send a bearer header, and the Sheets links rely on it being open), so anyone holding a file id can fetch the image. File ids are bound to the bot; replacing the bot orphans every receipt. Media type is hard-coded `image/jpeg`. Only photos are accepted (no `filters.Document`). Each view re-downloads from Telegram.

### multi-step-approval-workflow
- **Interface.** `tools/expense_crud.py`: `create_expense`, `get_expense`, `update_expense_photo`, `approve_expense(id, approved_by)`, `reject_expense(id, reason)`, `mark_paid(id, paid_by, ref)`, `list_expenses(status, employee_telegram_id, limit)`, `get_summary_stats()`. Statuses `submitted -> approved -> paid` and `submitted -> rejected`. Entry points: bot callbacks (`approve|id`, `reject|id`, `paid|id`) and REST routes.
- **Env.** `DATABASE_PATH`.
- **Parameterise.** A declarative transition table (state, action, allowed roles, side effects), one `transition(entity, action, actor_id)` function used by bot and API, actor stored as user id not display name, an `audit_events` table, a working resubmission path (`MAX_RESUBMISSIONS`), configurable categories and currency.
- **Gotchas.** The bot enforces status guards; the REST routes do not (re-approve overwrites `approved_at`/`approved_by` and re-notifies, mark-paid works on `submitted`, reject does not clear approved fields). REST `actor_name` is taken from the request body, so the recorded approver is spoofable. `reject_expense` has the no-op `resubmission_count+0`. No transactions around read-then-update; connections are not closed on exceptions. `_expense_id` is not collision-safe. Role rules differ between bot and API (boss can pay in the bot only).

### scheduled-jobs-fastapi-lifespan
- **Interface.** In the `lifespan` context manager: `scheduler = AsyncIOScheduler(); scheduler.add_job(fn, "interval", minutes=N, id=...); scheduler.start()`; on exit `scheduler.shutdown(wait=False)`.
- **Env.** `SHEETS_SYNC_INTERVAL_MINUTES`.
- **Parameterise.** Job registry (id, trigger, callable, enabled flag) driven by config; misfire/coalesce settings; persistent job store if needed; run-on-start option.
- **Gotchas.** Interval read once at import; the settings-table value is ignored. First run only after one interval. Multiple uvicorn workers would each run the job. Sleeping free-tier hosts do not run it. Failures are printed and swallowed, with no last-run status exposed.

### sheets-durable-replica
- **Interface.** `sync_to_sheets() -> bool` (Expenses tab, 20 columns incl. a `=HYPERLINK(...)` Receipt Link, then `sync_users_to_sheets()` and `sync_settings_to_sheets()`), `restore_from_sheets() -> bool` (users when `COUNT(*) <= 2`, settings always via `INSERT OR REPLACE`, expenses only if the table is empty, with receipt-id recovery), `HEADERS`, `tools/test_sheets.py` (manual smoke run).
- **Env.** `GOOGLE_SHEETS_ID`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `DATABASE_PATH`, `WEBAPP_URL` (settings-table `WEBAPP_URL` overrides at line 65).
- **Parameterise.** Table-to-tab column map as config (the expense columns are hard-coded in two places that must stay symmetric), per-table sync registry, atomic replace (write to a scratch tab or `ws.update` a fixed range then trim), `RAW` for untrusted text, `updated_at` plus checksum, a lock against concurrent runs, sync on shutdown and on write (debounced), include `access_requests`.
- **Gotchas.** Clear-then-append is non-atomic (lesson 21). `value_input_option="USER_ENTERED"` makes Sheets evaluate cell text, so a narration or name starting with `=`, `+`, `-` or `@` runs as a formula (formula injection; `IMPORTXML`-style exfiltration is possible `[general knowledge]`). Round trip is lossy (timestamps truncated, status upper-cased, currency forced to INR on restore). `list_expenses(limit=5000)` silently caps the backup. Settings restore overwrites local settings on every boot. Restore parses ids out of formula strings with a character scan (lines 199-221). Sync runs hold no lock against the manual `/api/sync`.

### google-sheets-service-account-client
- **Interface.** `_get_worksheet(name="Expenses") -> gspread.Worksheet | None`: reads `GOOGLE_SERVICE_ACCOUNT_JSON` as inline JSON when it starts with `{`, else as a file path; opens the spreadsheet by key; creates the tab if missing (1000 rows, 20/6/2 cols by name).
- **Env.** `GOOGLE_SHEETS_ID`, `GOOGLE_SERVICE_ACCOUNT_JSON`.
- **Parameterise.** Scopes (use `https://www.googleapis.com/auth/spreadsheets` only; the repo requests the full `drive` scope and the legacy feeds scope), cached client, tab-creation schema, typed errors rather than returning None.
- **Gotchas.** Re-authorises and re-opens the spreadsheet on every call (3 calls per sync plus extra per tab), swallowing all errors into a print. The service account must be shared on the sheet by email `[general knowledge]`.

### sqlite-bootstrap-wal
- **Interface.** `tools.db_init.init_db()` (idempotent schema + ALTER migration + settings seeds + boss/accounts user seeds); `app._db()` (connection with `timeout=15`, `PRAGMA journal_mode=WAL`, `PRAGMA synchronous=NORMAL`, `row_factory=sqlite3.Row`).
- **Env.** `DATABASE_PATH` (default `./data/expenses.db`).
- **Parameterise.** Replace with the Foundry DB layer (Postgres + migrations) and keep only the patterns: WAL for single-file deployments, boot-time seed of the first admin from env, idempotent bootstrap.
- **Gotchas.** Four other `_conn()` copies (`expense_crud`, `user_crud`, `auth_check`, direct `sqlite3.connect` in `sheets_sync`) do not set WAL, busy timeout beyond the 5 s default, or close on exceptions; WAL persists once set so this mostly works. No foreign keys, no CHECK constraints for status or role. `DB_PATH` is captured at import time in every module, which complicates tests.

### runtime-settings-kv
- **Interface.** `settings(key,value)` table, `GET /api/settings` (boss, accounts), `POST /api/settings` (boss; upserts any key with `ON CONFLICT DO UPDATE`), dashboard Settings view with 10 inputs and a save button.
- **Env.** seeds from `BOSS_TELEGRAM_ID`, `ACCOUNTS_CHAT_ID`, `WEBAPP_URL`, `GOOGLE_SHEETS_ID`, `SHEETS_SYNC_INTERVAL_MINUTES`.
- **Parameterise.** A typed settings registry (key, type, default, validation, secret flag, who may edit, hot-reload), an audit trail on change, and a rule that env wins for secrets and ids.
- **Gotchas.** No key whitelist (a boss can write arbitrary keys), no validation, no change audit; accounts can read the boss and accounts ids, contradicting the "never expose ids" rule. Most keys are cosmetic (lesson 23). The Sheet mirror writes these values to a spreadsheet that may have wider sharing.

### user-role-admin
- **Interface.** `GET /api/users`, `PUT /api/users/{user_id}/role` (employee / boss / accounts), `DELETE /api/users/{user_id}`; dashboard Users table with role select and delete.
- **Env.** none beyond the DB.
- **Parameterise.** Role list from one source (currently repeated in the API line 491, the dashboard select, and `_resolve_role`), protect last admin and self-delete, revoke sessions on change, soft delete, audit.
- **Gotchas.** `u.name` and `u.telegram_username` are injected into the page with `innerHTML` (Telegram display names are attacker-controlled: stored XSS reaches the boss). No guard against demoting or deleting the only boss. Sessions outlive role changes. `conn.total_changes` is used for "found" detection, which is fine for a single statement but not robust.

### admin-dashboard-shell-vanilla
- **Interface.** One 1,558-line file: login overlay (Telegram username flow plus `?login_token=`), collapsible and mobile off-canvas sidebar, topbar with live clock, role-based navigation (`applyRoleUI`), KPI cards and totals, searchable and status-filterable table with per-role action buttons and a receipt modal, Reports view, Settings view, Users view, CSV export, print, theme toggle persisted in `localStorage`, 60 s and 30 s auto-refresh, responsive table-to-card layout under 600 px. Visual tokens and styling belong to the experience lens; this note covers behaviour.
- **Env.** none; relies on the REST API above.
- **Parameterise.** Split into modules or a component library, move strings and role map to config, replace unescaped template strings with an escaping helper or a framework, pin Lucide, drive nav and tables from a schema.
- **Gotchas.** Stored XSS: `renderTable` and `renderUsers` interpolate `employee_name`, `narration`, `category`, `people_present`, `u.name` and `receipt_photo_file_id` directly into `innerHTML` and inline `onclick` attributes (dashboard lines 1152-1173, 1226-1242); the session token lives in `sessionStorage` where such a script can read it. `/api/open-sheet?token=` puts the session token in a URL (history, logs). The settings placeholders contain a numeric id that may be a real Telegram user id (lines 861-862). CDN `lucide@latest` has no SRI. Data is capped at `limit=500`. Placeholder-only tooltips; no ARIA.

### expense-reports-and-csv-export
- **Interface.** `get_summary_stats()` (one grouped count query plus two SUMs) behind `GET /api/summary`; client-side `groupBy`, `groupByEmployee` (top 8), `groupByMonth` (last 12), `groupByStatus`, `renderBars` (pure CSS bars), `exportCSV()` (Blob download), `window.print()`.
- **Parameterise.** Move aggregation server-side with date filters, a chart component, CSV via a server endpoint with correct quoting.
- **Gotchas.** Reports aggregate only the 500 rows the table loaded, while the KPI cards are server-side totals, so they disagree beyond 500 rows. `exportCSV` quotes only the narration field; names or `people_present` with commas break columns, and cells starting with `=` are not neutralised (CSV formula injection when opened in Excel). Category labels are interpolated into HTML unescaped.

### telegram-webhook-admin-scripts
- **Interface.** `tools/set_webhook.py` (POST `setWebhook` with `{url: WEBAPP_URL/webhook, allowed_updates}`), `delete_webhook.py` (`deleteWebhook`), `test_webhook.py` (`getWebhookInfo`: url, pending count, last error date and message).
- **Env.** `TELEGRAM_BOT_TOKEN`, `WEBAPP_URL`.
- **Parameterise.** One CLI with subcommands, `secret_token` support, `drop_pending_updates` flag, merge into the lifespan code so there is one registration path.
- **Gotchas.** Import `requests`, which is not in requirements.txt. The token is placed in the request URL (standard for the Bot API, but avoid logging URLs). `allowed_updates` differs from the lifespan call.

### env-config-and-url-normalisation
- **Interface.** `.env.example` (8 documented vars), `load_dotenv()` in each module, `WEBAPP_URL.rstrip("/")` plus "https://" prefix when the scheme is missing, `WEBAPP_URL.startswith("https://")` gating the Mini App button, inline-JSON-or-path credential loading, `.gitignore` entries for the database and the service account file.
- **Parameterise.** One typed config object (pydantic-settings) validated at boot with fail-fast messages, a generated `.env.example`, no import-time side effects, an explicit `USE_WEBHOOK` boolean parser (`true/1/yes`).
- **Gotchas.** `USE_WEBHOOK` and `PORT` are not in `.env.example`; ids are parsed with `int(...)` at import, so a blank or non-numeric value crashes startup in some modules and not others; config is read at import time in every module, so changes in the `settings` table never take effect.

### protocol-files-constitution
- **Interface.** Four Markdown files at repo root: `gemini.md` (north star, three-layer architecture, confirmed schema, env vars, behavioural and "do not" rules, stack table, dated maintenance log), `task_plan.md` (Phase 0 plus five named phases with checkboxes), `findings.md` (research and audit register), `progress.md` (dated done-log and error log).
- **Parameterise.** Rename `gemini.md` to the agent-neutral constitution name Foundry uses, template the sections, add a CI check that fails when docs and code disagree (for example `.env.example` vs `os.getenv` names, listed files vs real files), and require each audit claim to point at a test.
- **Gotchas.** The docs drifted from the code almost immediately (see lesson 14): they reference `architecture/`, `tools/telegram_bot.py`, Excel updates and Supabase that do not exist, and assert tests and security properties that are not present. Treat them as intent, not evidence.

## Not reusable

- The expense schema, categories (`Travel`, `Meals & Entertainment`, `Accommodation`, `Office Supplies`, `Client Entertainment`, `Other`), INR currency, rupee formatting `en-IN`, and the "people present" field (domain vocabulary).
- All user-facing message copy and emoji in `bot/handlers/*.py` and `tools/notify.py`.
- The fixed three-role model (employee / boss / accounts) and the single-approver assumption: the idea generalises, the wiring (single `BOSS_TELEGRAM_ID`, `ACCOUNTS_CHAT_ID` possibly a group id used as a user id) does not.
- The Sheets column map and Receipt Link formula, the dashboard KPI and report definitions, `test_submit` (`/test` dummy-expense command), and the `Logo.png` and `login_pattern.png` brand assets.
- The Settings page fields that are not wired to anything.

## Risks and secrets hygiene

Severity is the surveyor's reading of the code; none of it was executed.

**Critical**
1. **Login bypass by username (approval skipped).** `POST /api/auth/request-link` returns the pending token (app.py line 211) and `POST /api/auth/token` exchanges any unexpired pending token without checking `approved` (lines 268-318). Anyone who knows a registered Telegram username gets that user's session, including the boss. The seeded boss and accounts rows have usernames `boss` and `accounts` until their owners message the bot (db_init.py lines 105-124).
2. **Login bypass by Telegram id.** `POST /api/auth {telegram_id}` returns a session for any registered id (lines 131-161). Unused by the UI.
3. **Unauthenticated webhook.** `POST /webhook` accepts any JSON as a Telegram update (lines 122-127). A forged callback with `from_user.id` equal to the boss id passes `check_user_authorized` and the role check, so the attacker needs only the webhook URL and the boss id.
4. **Stored XSS in the dashboard.** Employee-controlled text (narration, people present, category, and the Telegram display name) is placed into `innerHTML` unescaped (dashboard lines 1152-1173, 1226-1242), reaching the boss's browser where `sessionStorage['user']` holds the bearer token.

**High**
5. **No server-side state machine on REST routes** (app.py lines 346-447): re-approve, pay-before-approve, and overwrite are possible; the actor name is client-supplied.
6. **Data-loss window and non-atomic backup.** SQLite is disposable on the target host; Sheets sync is every 30 minutes by default, uses clear-then-append, caps at 5,000 rows, and omits `access_requests`.
7. **Sheets formula injection** via `USER_ENTERED` with user text (sheets_sync.py lines 102, 290, 319), and CSV formula injection in `exportCSV`.
8. **Telegram Markdown not escaped** in about 40 call sites: a crafted name or narration can break notifications (the boss never sees the expense) or inject formatting.
9. **Receipt endpoint is unauthenticated** and `/api/open-sheet` accepts the session token in the query string with no expiry check (lines 458-475, 525-542).
10. **Stale privileges.** Sessions keep a role snapshot for 24 hours and survive user deletion.
11. **No rate limiting** on login endpoints, which also lets an attacker spam any user with Telegram login prompts, and `pending_logins` / `sessions` grow without bound.

**Medium / low**
12. Unpinned `lucide@latest` from unpkg without SRI; Google Drive scope broader than needed (sheets_sync.py lines 15-18); `requests` undeclared; Python version unpinned; `print` logging only; `/health` is not a real readiness check; docs claim tests and audits that do not exist.
13. `GET /api/settings` shows accounts the boss and accounts ids, against the "never expose" rule; `POST /api/settings` accepts arbitrary keys.

**Claims versus code (findings.md / progress.md / gemini.md / task_plan.md).**

| Claim | Reality |
|---|---|
| In-memory session store, tokens from `secrets.token_hex(32)` (findings.md lines 14-15, 51) | SQLite `sessions` table, `uuid.uuid4().hex` (app.py lines 145, 303) |
| `asyncio.to_thread` for DB I/O (findings.md line 35) | Not used anywhere; handlers call sqlite3 synchronously |
| Composite index `(employee_telegram_id, status)` (line 38) | Indexes are `(status, submitted_at DESC)` and `(employee_telegram_id, submitted_at DESC)` |
| Dashboard read into memory once at startup (line 55) | `StaticFiles` mount (app.py lines 55-56) |
| httpx proxy for receipts (line 22) | `bot.get_file` + `download_to_memory` |
| "All tests passing", "Zero critical vulnerabilities" (progress.md line 29) | No tests; four critical issues above |
| Excel updated on every status change (gemini.md line 112) | Google Sheets, periodic |
| SOPs in `architecture/`; `tools/telegram_bot.py` (gemini.md line 14; task_plan.md line 40) | Neither exists |
| Resubmission flow and `MAX_RESUBMISSIONS` (gemini.md lines 102-105) | Not implemented |
| Supabase cloud option (task_plan.md line 31) | Not present |

**Secrets hygiene.** No credential values are committed: a regex scan for bot-token, Google key, PEM, `sk-`, GitHub token and `private_key` patterns across all tracked files found nothing. `.env.example` contains placeholders only (`your_bot_token_here`, `123456789`, `-100123456789`, `your_sheet_id_from_url`). `.gitignore` covers `.env`, `data/expenses.db`, `data/service_account.json`. One item to check: the dashboard Settings placeholders (dashboard/index.html lines 861-862) contain a 9-digit number labelled "e.g."; it may be a real Telegram user id (an identifier, not a credential). Its value is deliberately not repeated here. Operational secrets live only in env vars: `TELEGRAM_BOT_TOKEN`, `GOOGLE_SERVICE_ACCOUNT_JSON`, and the session tokens in the DB (stored in plain text).

## Coverage

**Read in full:** `app.py`, `run_bot.py`, `requirements.txt`, `.env.example`, `.gitignore`, all of `bot/` (`main.py` and the 6 handler modules plus 2 `__init__.py`), all of `tools/` (10 files), `gemini.md`, `findings.md`, `progress.md`, `task_plan.md`, `webapp/index.html`, and the dashboard's JavaScript (lines 921-1556), login overlay and page structure (lines 620-919), and the head and token block of the CSS (lines 1-80).

**Skimmed:** dashboard CSS lines 80-618 (selector inventory and the media-query breakpoints at 397, 401, 524, 547, 563 only; visual design is the experience lens).

**Skipped:** `dashboard/Logo.png` and `dashboard/login_pattern.png` (binary images; file type checked only). `.git` internals beyond `git log -1`, `git show --stat HEAD` and `git ls-files` (shallow clone, one commit).

**Not present in the repo:** CLAUDE.md, AGENTS.md, README, PRD*, PRODUCT.md, DESIGN.md, WORK_LOG.md, TODO.md, `architecture/`, `docs/`, tests, CI, Dockerfile, deploy config.

**Mandated listing check** (`git ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60`) returned all 32 tracked paths, each count 1; every one is covered above: root files (`app.py`, `run_bot.py`, `requirements.txt`, `.env.example`, `.gitignore`, four protocol Markdown files), `bot/main.py`, `bot/__init__.py`, `bot/handlers/*` (7 files incl. `__init__.py`), `tools/*` (10 files incl. `__init__.py`), `dashboard/index.html`, `dashboard/Logo.png`, `dashboard/login_pattern.png`, `webapp/index.html`.
