# legalflow: platform survey

Lens: PLATFORM (everything that is not visual design). Repo: /home/user/legalflow (read-only shallow clone, 1 commit "fix: remove node_modules from repo, update .gitignore", 27 tracked files).

## Overview

- **Purpose.** "Legal Flow" is a multi-role Telegram Mini App (PWA) for tracking court cases in the Karnataka (India) judicial system for litigants with 20+ cases over 20+ years (gemini.md). Cases are keyed by CNR (the eCourts Case Number Record; findings.md calls it 16-digit while the gemini.md example `KA010101234562024` has 17 characters, and format validation is specified but not implemented), carry hearing history, documents and assigned lawyers, and trigger Telegram reminders and eCourts sync updates.
- **Intended users.** Three roles, all Telegram-authenticated and invite-only: `boss` (owner, sees everything, approves access, triggers eCourts sync), `lawyer` (sees only assigned cases and documents flagged shared), `employee` (data entry, CNR management, document coordination).
- **Status.** progress.md 2026-05-14: local dev "100% Functional", port 8000, bot token verified for the live bot. 2026-09-01: eCourts sync engine added. task_plan.md shows Phase 2 (public tunnel/cloud URL, Surepass key) and Phase 5 (deploy, Postgres migration, PWA verification in live Telegram) still open, so there is no evidence the app was ever deployed or used in production. Last logged activity 2026-09-01.
- **Domain vocabulary.** CNR, hearing, next date / `next_hearing_date`, purpose (Arguments, Evidence, Judgment, Orders, Framing of Issues, Mention), outcome (Adjourned, Argued, Order Passed, Stayed, Part Heard), Vakalatnama, Petition/Order/Judgment/Notice/Evidence document types, case types (Civil, Criminal, Writ, Revenue, Labour, Consumer), court levels (District, High Court, Supreme Court, Tribunal), boss/lawyer/employee, TWA (Telegram Web App), SOP.
- **Size.** 27 tracked files, about 3,860 lines: Python 1,856 (main.py 695, models.py 107, auth.py 60, database.py 24, tools/ 970), JS 829 (static/app.js), CSS 474, HTML 93, docs 475 lines (7 markdown files). 240 KB on disk without .git.
- **Deploy target.** Render Blueprint (render.yaml: python web service + free Postgres). tools/railway_deploy.py is an alternative Railway path. No Dockerfile, no CI, no tests.
- **UI in static/ (brief; design is another lens).** Dependency-free vanilla-JS SPA: auth screen (Telegram login plus a dev login button), sidebar nav (Dashboard, All Cases, Calendar, Users), case detail with hearing timeline/documents/info tabs, modal forms, toasts, Chart.js doughnut. Dark glassmorphism theme with "legal gold" accent (`--bg-base #020611`, `--accent-primary #b89855`), Inter + Outfit fonts, Phosphor icons from CDN.

## Stack

| Layer | Choice | Version evidence |
|---|---|---|
| Language | Python (type syntax `dict | None` and `list[str] | None` requires 3.10+) | render.yaml `PYTHON_VERSION: 3.10.0`; `datetime.utcnow()` used throughout (deprecated from 3.12) |
| Web framework | FastAPI + uvicorn[standard] | unpinned in requirements.txt; app title "Legal Flow API" v1.0.0 |
| Validation | pydantic (transitive; v2 would deprecate `.dict()` used throughout) | unpinned |
| ORM / DB | SQLAlchemy `declarative_base`, SQLite locally (`sqlite:///./legal_flow.db`), PostgreSQL in cloud via psycopg2-binary | unpinned |
| Auth | python-jose[cryptography] JWT HS256; Telegram initData HMAC | unpinned; `passlib[bcrypt]` listed but never imported |
| Telegram | pytelegrambotapi (`telebot`) and raw urllib to Bot API | unpinned |
| Sheets | gspread + oauth2client | unpinned |
| Unused deps | boto3, requests, passlib, watchfiles | listed in requirements.txt, no imports found |
| Config | python-dotenv + `os.getenv` scattered across modules | no settings module |
| Frontend | Vanilla JS SPA (no build step), Chart.js (unpinned jsDelivr), Phosphor Icons (unpkg), Google Fonts | no package.json (git-ignored) |
| Hosting | Render (render.yaml) or Railway (script) | no Dockerfile |
| Tests / CI | none | no test files, no .github |
| Dev tooling | Built with Google Gemini / Antigravity agent workflow | gemini.md, progress.md references |

Monorepo layout: single package at repo root. Top-level modules `main.py` (all routes), `models.py`, `database.py`, `auth.py`; `tools/` (scripts that are also imported by main.py), `static/` (SPA), `architecture/` (SOPs).

## Architecture

```
Telegram client -> Bot /start -> WebApp button -> static SPA (/static/*, served from FastAPI)
SPA --Bearer JWT--> FastAPI /api/* --SQLAlchemy--> SQLite (dev) | Postgres (prod)
Telegram Bot API --POST--> /api/telegram/webhook     (or tools/bot_engine.py long polling)
FastAPI BackgroundTasks --> tools/sheets_sync.py (Google Sheets), tools/ecourts_sync.py (Surepass / eCourts scrape)
tools/reminder_engine.py (CLI, meant for daily cron) --> Telegram sendMessage
```

Layering by the author (architecture/case_management.md): Navigation layer (LLM/admin interpreting requests), Architecture layer (`architecture/` SOPs), Tool layer (`tools/` deterministic scripts). In code the layers collapse into one `main.py` plus scripts that share `database.py` and `models.py` via a `sys.path.append` hack.

Route inventory (main.py: 24 route decorators on 23 handler functions, because `serve_frontend` carries two, plus one `@app.on_event("startup")` hook that runs `init_db()` and creates `uploads/`):

| Method + path | Access |
|---|---|
| POST /api/auth/telegram | public; verifies initData, returns JWT |
| GET /api/auth/me | any authenticated |
| POST /api/telegram/webhook | public, unverified |
| GET /api/dashboard | any; lawyer-scoped |
| GET/POST /api/cases | GET any (lawyer-scoped), POST boss/employee |
| GET/PUT/DELETE /api/cases/{case_id} | GET any (lawyer must be assigned), PUT/DELETE boss/employee (soft delete) |
| POST /api/cases/{case_id}/hearings; PUT/DELETE /api/hearings/{id} | boss/employee |
| POST /api/cases/{case_id}/documents; DELETE /api/documents/{id} | boss/employee |
| GET /api/documents/{doc_id}/download | any; header token only; lawyer needs share flag |
| GET /api/users | boss/employee |
| GET /api/users/lawyers | any authenticated |
| POST /api/users; PUT /api/users/{id}/deactivate | boss |
| POST /api/dev/seed | PUBLIC, creates 3 dev users and returns a boss JWT |
| POST /api/sync/ecourts; GET /api/sync/ecourts/status | boss |
| GET / and GET /{full_path:path} | public SPA fallback |

## Data model

Six tables (models.py), created by `Base.metadata.create_all` at startup. String UUID primary keys (`str(uuid.uuid4())`), single tenant (no org/tenant column), soft delete on cases, hearings and documents.

| Table | Key columns | Relations |
|---|---|---|
| users | user_id PK, telegram_id UNIQUE+index, username, name, role (boss/lawyer/employee, free string), is_active, created_at | referenced by created_by/updated_by/added_by/uploaded_by/assigned_by |
| cases | case_id PK, cnr_number UNIQUE nullable index, title index, case_type, court_name, court_level, filing_date (String), status default "Active", priority default "Medium", tags JSON, next_hearing_date (String, denormalised), notes Text, is_deleted, created_by, updated_by, created_at, updated_at (onupdate) | hearings, documents, assigned_lawyers (1:N) |
| case_lawyers | id PK, case_id FK, lawyer_id FK, assigned_at, assigned_by | M:N join between cases and users (no unique constraint) |
| hearings | hearing_id PK, case_id FK, hearing_date (String), hearing_time, purpose, outcome Text, next_date, judge_name, notes, is_deleted, added_by, added_at | belongs to case |
| documents | doc_id PK, case_id FK, doc_type, file_name, file_url (local path), description, uploaded_by, uploaded_at, is_shared_with_lawyer default True, is_deleted | belongs to case |
| reminders | reminder_id PK, case_id FK, hearing_id FK nullable, reminder_date (String), reminder_type ("7-day"/"3-day"/"1-day"), channel default "telegram", sent, sent_at, created_at | idempotency record for the reminder job |

- **Tenancy.** None. One owner's firm; isolation is by role plus lawyer assignment, not by tenant.
- **Migrations.** None. `create_all` only; no Alembic. The one recorded schema incident (missing `is_deleted`) was fixed by re-initialising the database (progress.md 2026-05-14).
- **Duplicate models.** tools/db_init.py holds an older hand-copied model set without `is_deleted` or `CaseLawyer`.
- **Enums.** Documented in gemini.md but not enforced in the database or pydantic models.
- **Backup.** Only a documented rule (weekly Postgres backup in deployment.md).

## Auth and access model

- **Login.** Telegram Mini App only. The SPA posts `tg.initData` to `POST /api/auth/telegram`; the server verifies the HMAC-SHA256 hash (secret `HMAC("WebAppData", bot_token)`), looks up `users.telegram_id`, and 403s with "Access not granted. Contact admin." for unknown ids. No passwords (passlib is installed but unused).
- **Dev mode (fails open).** If `TELEGRAM_BOT_TOKEN` is empty, the endpoint accepts a raw JSON object as `init_data` and logs in as any existing `telegram_id`. `POST /api/dev/seed` is always mounted and unauthenticated; it creates `dev-boss-001`, `dev-emp-001`, `dev-lawyer-001` and returns a boss token. The login screen always renders a "Dev Login (Boss)" button.
- **Session.** HS256 JWT `{sub: user_id, role, exp: +30 days}`, sent as `Authorization: Bearer`. The server reloads the user each request and requires `is_active`, so deactivating a user revokes access immediately. The `role` claim is not used for authorisation. No refresh, rotation or logout endpoint. The SPA stores token and user in localStorage (`lf_token`, `lf_user`).
- **Signing key.** `SECRET_KEY` env var with default `dev-insecure-key-change-this`. render.yaml generates `JWT_SECRET`, which no code reads.
- **Roles and permissions.** Route-level `require_role("boss", "employee")` dependency factory. Row-level: lawyers see only cases in `case_lawyers` for them, and only documents with `is_shared_with_lawyer`. Boss-only: user creation/deactivation and eCourts sync. Employees can create, edit and (contrary to architecture/case_management.md) delete cases, hearings and documents.
- **API protection.** All `/api/*` except auth, webhook, seed and the SPA require a Bearer token. No rate limiting anywhere on the API (only a 5 s sleep in the scraper). CORS is `*` with credentials allowed. The webhook does not verify Telegram's secret token header.
- **Documented do-not rules vs code.** "Do not expose lawyer contact info to employees" is violated by `GET /api/users`, which returns `telegram_id` and username.

## Integrations

| Service | Purpose | Credential env var NAMES | Status |
|---|---|---|---|
| Telegram Bot API (@valegalbot) | login (initData), /start launcher, notifications | TELEGRAM_BOT_TOKEN, WEBAPP_URL (.env.example also lists TWA_URL, unused) | Token verified; webhook never registered by code |
| Surepass eCourts API | CNR case lookup (POST kyc-api.surepass.io/api/v1/courts/court-case-details, Bearer) | SUREPASS_API_KEY (SUREPASS_BASE_URL in .env.example, unused) | Key still awaited; untested |
| Vakil Search API | alternative paid provider | VAKIL_SEARCH_API_KEY | Read but not implemented |
| eCourts public portal | free scrape fallback (services.ecourts.gov.in cnr_search/getCNRDetails) | none | findings.md says CAPTCHA-protected; unverified |
| Google Sheets (gspread) | mirror of cases | GOOGLE_SHEET_ID, GOOGLE_CREDENTIALS (service-account JSON string) | Implemented, never configured |
| AWS S3 | planned document storage | AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_S3_BUCKET, AWS_REGION | Not implemented (boto3 unused) |
| Railway GraphQL API | deploy automation | token hard-coded in tools/railway_deploy.py (should be RAILWAY_TOKEN) | Script only |
| Render | hosting + Postgres | DATABASE_URL (fromDatabase), JWT_SECRET, ADMIN_TELEGRAM_ID, PYTHON_VERSION | Blueprint authored, deploy unconfirmed |
| CDNs | Google Fonts, unpkg Phosphor Icons, jsDelivr Chart.js | none | Unpinned versions |

Webhooks: only the inbound Telegram update route. Retries: none anywhere (errors are printed or logged and dropped). Credentials are read with `os.getenv` at import time in several modules.

## Background work

- **FastAPI BackgroundTasks** (in-process, no persistence): `sync_case_to_sheet` after case create/update; `run_sync` for eCourts when a boss calls `POST /api/sync/ecourts`.
- **tools/reminder_engine.py**: CLI job intended for a daily 08:00 run (case_management.md). Scans for hearings 7, 3 and 1 days ahead, skips ones with a `Reminder(sent=True)` row, sends Telegram messages to bosses plus assigned lawyers, and records a Reminder row. Nothing schedules it: render.yaml has no cron job and no scheduler library is used.
- **tools/ecourts_sync.py**: batch sync over active cases with CNR (also CLI: `python tools/ecourts_sync.py [case_id ...]`), 5 s sleep per case.
- **tools/sync_engine.py**: legacy mock sync (+14 days); not wired to main.py.
- **tools/bot_engine.py**: long-polling bot process (alternative to the webhook).
- **No queue, worker, retry or dead-letter mechanism.** Docs conflict on whether eCourts sync is periodic (12 hours, case_management.md) or manual only (gemini.md do-not rule); code is manual only.

## AI and LLM usage

There is no LLM or AI-SDK usage in the application: no provider SDK, prompts, evals, guardrails or cost controls (searched all Python and JS). AI appears only in the development process: the repo was built with a Gemini/Antigravity agent workflow, expressed through gemini.md ("project constitution"), task_plan.md, findings.md, progress.md, and the "Navigation layer (LLM/Admin)" concept in architecture/case_management.md, which is not implemented in code. A human-approval pattern exists only as product rules (boss approves access; sync is manual because "courts data can be wrong"; never overwrite on empty/error).

## Deploy and operations

- **Render Blueprint** (render.yaml): web service `legal-flow-app` (`pip install -r requirements.txt`; `uvicorn main:app --host 0.0.0.0 --port $PORT`), free Postgres `legal-flow-db`, `DATABASE_URL` injected via `fromDatabase`, `TELEGRAM_BOT_TOKEN`/`WEBAPP_URL`/`ADMIN_TELEGRAM_ID` as `sync: false` prompts, `JWT_SECRET` as `generateValue`, `PYTHON_VERSION 3.10.0`. No health check path, no cron service, no region/plan on the web service.
- **SOP** (architecture/deployment.md): provision Postgres; tables auto-created on startup; push to GitHub; connect Blueprint; set env vars; set WEBAPP_URL after first deploy; webhook activation; verification checklist (/start button, dashboard charts, create a case); safety rules (no SQLite in prod, HTTPS, weekly backup).
- **Railway alternative**: tools/railway_deploy.py via GraphQL API.
- **Env management.** `.env` git-ignored; `.env.example` lists names. Name mismatches: SECRET_KEY (code) vs JWT_SECRET (Render); WEBAPP_URL (code) vs TWA_URL (.env.example); ADMIN_TELEGRAM_ID, ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES, SUREPASS_BASE_URL, AWS_* defined but unused.
- **Logging / monitoring / errors.** `print()` almost everywhere; `logging` only in sheets_sync.py. No error tracking, metrics, health endpoint or structured logs.
- **State on disk.** `uploads/` (ephemeral on Render free tier) and `legal_flow.db` (git-ignored).
- **Local dev.** `uvicorn` on port 8000; ngrok planned for mobile TWA testing (not done).

## Testing

None. No test files, fixtures, e2e, evals or CI configuration exist. Verification is manual: bot token check, local run on port 8000, and the post-deploy checklist in deployment.md. `tools/sheets_sync.py` has a `__main__` smoke stub. The mock sync (`sync_engine.mock_ecourts_sync`) and the local-disk upload fallback are the author's way of testing flows without third-party keys.

## Conventions and rules

- **Constitution first.** gemini.md: "Nothing is coded until it is defined here first." It holds entity schemas, numbered architectural invariants and a maintenance log.
- **Invariants (gemini.md).** CNR is the primary external key; Telegram ID identifies users; dashboard runs inside Telegram as a TWA; no data is hard-deleted (soft delete flag); eCourts sync starts manual and later uses a commercial API; PostgreSQL in production; Google Sheets as secondary store; RBAC enforced at API level.
- **Do-not rules.** No hard delete; employees cannot see other employees' data; no lawyer contact info to employees without boss approval; no auto-sync from eCourts without manual trigger; no sensitive files outside `uploads/`. (ecourts_sync.py adds: do not overwrite data when eCourts returns empty/error; always log what changed.)
- **Five-phase plan.** Blueprint, Link, Architect, Stylize, Trigger (task_plan.md; the initials read B-L-A-S-T, though the acronym is not named in the repo). Checklists use `[x]`, `[ ]`, `[/]`.
- **Three-layer separation.** Navigation / Architecture (SOP markdown) / Tools (scripts); fallback and mock integrations when keys are missing.
- **Logs.** progress.md is a dated log of fixes and status; findings.md is research and constraints; gemini.md carries the maintenance table.
- **Code style.** Single-file API, inline pydantic models, Section banners `# ─── X ───`, per-script `sys.path.append` and `load_dotenv()`, emoji headings in docs.
- **Absent.** No CLAUDE.md, AGENTS.md, PRD, README, WORK_LOG, TODO or docs/ directory.

## Hard-won lessons

### A. Recorded by the author

1. **Schema drift incident (progress.md 2026-05-14).** `sqlite3.OperationalError` for a missing `is_deleted` column was fixed by re-initialising the database. Cause visible in code: `create_all` does not alter existing tables, and tools/db_init.py still contains a second, older copy of the models (no `is_deleted`, no `CaseLawyer`). Lesson for Foundry: Alembic from day one, one model source, never a second copy of models in a tool script.
2. **No official eCourts API (findings.md 2026-05-08).** NIC has not released a developer API; the portal uses CAPTCHAs; scraping bypass risks IP bans and IT Act 2000 exposure. Recommended path: Phase 1 manual entry, Phase 2 commercial API (Surepass, Attestr, eCourtsIndia, Qlerk compared), alternative "jugaad" user-initiated extraction. Open-source `openjustice-in/ecourts` breaks when the portal UI changes.
3. **Court data is unreliable and late.** Portal data lags 24-48 hours; judges transfer often so judge name is manual. Hence the rules: manual-trigger sync, never overwrite with empty/error, log what changed.
4. **Webhook over polling for deployment (case_management.md).** Stateless webhook endpoint instead of `infinity_polling()` so the app suits serverless/stateless hosting.
5. **Mock integrations (case_management.md).** When S3 or Surepass keys are missing: store uploads in local `uploads/`, and use a deterministic mock sync (+14 days, "Adjourned") so flows work without paid accounts.
6. **Production rules (deployment.md).** Do not use SQLite in production; enforce HTTPS; back up Postgres weekly; set `WEBAPP_URL` only after the first deploy gives the real URL.
7. **Repo hygiene.** The only commit message records node_modules being removed from the repo; .gitignore now excludes node_modules, package.json, package-lock.json and list-tools.mjs. Lesson: ignore build output before the first commit.
8. **Local privacy preference (findings.md).** Client case data is confidential; local SQLite was considered safest for v1.

### B. Found by this survey (verified in code, not recorded by the author)

1. **Fail-open auth.** Missing `TELEGRAM_BOT_TOKEN` disables initData verification; `/api/dev/seed` is public and returns a boss JWT (main.py L106-135, L605-623). Dev affordances must be gated by an explicit environment flag and absent in production builds.
2. **Secret name mismatch.** render.yaml `JWT_SECRET` vs code `SECRET_KEY`: a Render deploy would sign tokens with the public default key (auth.py L10).
3. **Documented bootstrap that does not exist.** `ADMIN_TELEGRAM_ID` is in render.yaml and deployment.md but never read; the first boss can only come from the open seed endpoint or a manual insert.
4. **Telegram script missing.** static/index.html never loads `telegram-web-app.js`, so `window.Telegram.WebApp` is undefined and the Telegram login branch always says "Open this app inside Telegram".
5. **Document download broken by design.** UI opens `/api/documents/{id}/download?token=<JWT>` but `get_current_user` reads only the Authorization header: 401, and the JWT would leak in URLs/history. Use `fetch` to blob or short-lived signed URLs.
6. **PUT with defaults wipes data.** `CaseUpdate` inherits all-optional fields; the edit form omits `case_type` and `court_level`, so saving resets them to NULL; status options in the edit form omit Evidence/Arguments, silently resetting those cases to Active; `cnr_number=''` is not normalised (create does `or None`), so unique index collisions follow. Use PATCH/`exclude_unset` and normalise empty strings.
7. **Stored XSS plus token in localStorage.** No escaping helper exists; every server string goes through `innerHTML`.
8. **Service-worker staleness.** Cache-first with a fixed cache name and unversioned URLs keeps users on old JS/CSS; manifest icons are not committed.
9. **Reminders never run.** The scheduled job has no scheduler; failed sends insert duplicate unsent rows; date math uses server time rather than IST.
10. **Notification logic copied three times** with different libraries and Markdown styles; consolidate into one notifier.
11. **Docs vs code drift.** Employee delete rights, 12-hour auto sync vs manual-only, S3 storage vs local disk, "bot engine will auto set the webhook", status enums, and the "read-only fallback" Sheets claim all disagree with the code. Also gemini.md says a lawyer can "add hearing notes, upload docs", but every write route (`add_hearing`, `update_hearing`, `upload_document`, case create/update) is `require_role("boss", "employee")`, so the lawyer role is read-only in code and the UI hides the add/upload buttons for it.
12. **Dead UI handler.** The hearing "Edit" button calls `App.openEditHearingModal(...)` (static/app.js L433), which is defined nowhere in the repo (grep: single hit), so editing a hearing from the UI throws although `PUT /api/hearings/{id}` exists.
13. **Unpinned dependencies and dead packages.** Four unused packages (boto3, requests, passlib, watchfiles); unpinned versions make deploys non-reproducible.
14. **Fail-soft is not fail-open.** Skipping Sheets or Telegram when a key is missing is a sound convention, but the same shortcut applied to authentication (no bot token means no initData verification) is a security hole, and mock data written into real tables is marked only by a text suffix. Keep integrations fail-soft, security fail-closed, and tag mock rows.

## Module inventory

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| telegram-webapp-auth | auth-identity | auth.py; main.py; static/app.js; architecture/user_roles.md | 4 | 2 | low | S |
| fastapi-jwt-session | auth-identity | auth.py; main.py | 5 | 2 | low | S |
| role-guard-and-assignment-scoping | rbac-tenancy | main.py; models.py; architecture/user_roles.md; architecture/case_management.md | 4 | 2 | medium | M |
| invite-only-user-admin | admin-console | main.py; static/app.js; static/index.html | 4 | 2 | low | S |
| sqlalchemy-session-kit | database-data | database.py; requirements.txt | 5 | 3 | low | S |
| soft-delete-audit-model-pattern | database-data | models.py; main.py; gemini.md | 5 | 2 | low | S |
| fastapi-spa-host-skeleton | other | main.py; render.yaml; requirements.txt | 4 | 2 | low | S |
| local-file-upload-store | storage-media | main.py; models.py; static/app.js; architecture/case_management.md | 4 | 2 | medium | M |
| telegram-bot-webapp-launcher | messaging-notifications | tools/bot_engine.py; main.py; architecture/case_management.md | 4 | 2 | low | S |
| telegram-notifier-fanout | messaging-notifications | tools/ecourts_sync.py; tools/reminder_engine.py; tools/sync_engine.py; architecture/user_roles.md | 5 | 2 | medium | M |
| date-offset-reminder-engine | jobs-queues-cron | tools/reminder_engine.py; models.py; architecture/case_management.md | 4 | 2 | medium | M |
| manual-trigger-background-sync | jobs-queues-cron | main.py | 3 | 2 | medium | M |
| external-source-sync-engine | third-party-integrations | tools/ecourts_sync.py; tools/sync_engine.py | 3 | 2 | medium | M |
| ecourts-cnr-lookup | domain-vertical | tools/ecourts_sync.py; findings.md | 2 | 1 | high | M |
| google-sheets-mirror | third-party-integrations | tools/sheets_sync.py | 3 | 2 | low | S |
| render-blueprint-fastapi-postgres | devops-deploy | render.yaml; architecture/deployment.md; .env.example; requirements.txt | 5 | 2 | low | S |
| railway-graphql-deployer | devops-deploy | tools/railway_deploy.py | 2 | 1 | low | S |
| pwa-shell-manifest-sw | app-shell-desktop-mobile | static/manifest.json; static/sw.js; static/index.html | 5 | 2 | low | S |
| spa-api-client-session-shell | app-shell-desktop-mobile | static/app.js; static/index.html | 4 | 2 | low | S |
| role-scoped-dashboard-stats | analytics-reporting | main.py; static/app.js | 3 | 2 | medium | S |
| filterable-list-endpoint | search-filtering | main.py; static/app.js | 3 | 2 | low | S |
| case-hearing-tracker-domain | domain-vertical | models.py; main.py; static/app.js; architecture/case_management.md; gemini.md | 2 | 2 | high | L |
| project-constitution-doc | dev-process-agents | gemini.md | 5 | 3 | low | S |
| phased-plan-findings-progress-logs | dev-process-agents | task_plan.md; findings.md; progress.md | 5 | 3 | low | S |
| three-layer-sop-architecture | dev-process-agents | architecture/case_management.md; architecture/user_roles.md; architecture/deployment.md; tools/*.py | 4 | 2 | low | S |
| key-optional-integration-fallbacks | third-party-integrations | tools/sheets_sync.py; tools/sync_engine.py; tools/reminder_engine.py; tools/ecourts_sync.py; main.py; architecture/case_management.md | 4 | 2 | low | S |

Scores: reuse 1-5 (usefulness in a different future app), maturity 1-5 (battle-testedness; nothing here exceeds 3 because there are no tests and no production evidence), coupling to this repo's domain, effort S/M/L to extract and generalise.

## Module notes

### telegram-webapp-auth

Telegram Mini App initData login (invite-only). Verifies Telegram Mini App initData with the documented HMAC-SHA256 scheme (secret = HMAC('WebAppData', bot_token); hash over sorted key=value lines; hmac.compare_digest), then maps telegram_id to a pre-provisioned users row (unknown id returns 403 'Access not granted. Contact admin.') and issues a JWT. Invite-only by design.

- **Paths:** auth.py (verify_telegram_init_data L16-44); main.py (telegram_auth L106-135, get_me L138-145); static/app.js (App.telegramLogin L46-56); architecture/user_roles.md
- **Interface:** verify_telegram_init_data(init_data: str) -> dict | None; POST /api/auth/telegram {init_data} -> {token, role, name}; GET /api/auth/me -> {user_id, name, role, telegram_id}
- **External deps and env var names:** env: TELEGRAM_BOT_TOKEN; python stdlib hmac/hashlib/urllib.parse; Telegram WebApp JS (telegram-web-app.js, missing)
- **Parameterise:** Settings object for the bot token; max auth_date age; provisioning policy (invite-only vs auto-create with default role); remove or hard-gate the dev bypass behind an explicit ENV=dev; configurable role claim.
- **Gotchas:**
  - No auth_date freshness check, so a captured initData string stays valid forever.
  - parse_qsl(unquote(init_data)) double-decodes; values containing & = or + may mis-parse (inferred from code, not run).
  - Fails open: if TELEGRAM_BOT_TOKEN is unset, /api/auth/telegram skips verification and accepts raw JSON {id,name,username} to log in as ANY existing telegram_id.
  - static/index.html never loads telegram-web-app.js (grep: no match), so window.Telegram.WebApp is never defined and the real login path cannot run; only the dev-seed button works.
  - BOT_TOKEN is read at import in auth.py and again per request in main.py.
  - No tests.
- **Tests / evidence that exist:** Bot token verified for the bot (progress.md 2026-05-14); local dev 'fully functional' per progress.md; no automated tests; no production evidence.
- **Scores:** reuse 4, maturity 2, coupling low, effort S, category auth-identity

### fastapi-jwt-session

FastAPI JWT session + current-user dependency. HS256 JWT {sub, role, exp} (30 days) via python-jose. get_current_user parses the Bearer header, decodes, reloads the User row on every request and rejects inactive users, so deactivation is instant revocation; the role claim is not trusted, the DB role is.

- **Paths:** auth.py (create_access_token L47-53, decode_token L56-60); main.py (get_current_user L41-51)
- **Interface:** create_access_token(user_id, role) -> str; decode_token(token) -> dict | None; get_current_user(authorization: Header, db) -> User
- **External deps and env var names:** env: SECRET_KEY (render.yaml uses JWT_SECRET); python-jose[cryptography]
- **Parameterise:** Fail-fast on missing/default secret; configurable algorithm and TTL; access+refresh pair; swap lib to PyJWT; cookie or header transport.
- **Gotchas:**
  - SECRET_KEY falls back to the literal 'dev-insecure-key-change-this' and the app boots silently with it.
  - render.yaml generates JWT_SECRET but the code reads SECRET_KEY, so the generated secret is never used and a Render deploy would run on the insecure default.
  - ALGORITHM and ACCESS_TOKEN_EXPIRE_MINUTES in .env.example are dead; expiry is hard-coded 30 days, no refresh or rotation.
  - datetime.utcnow is deprecated on Python 3.12+; python-jose is lightly maintained (PyJWT is the usual replacement).
  - Bearer-header only, so plain browser navigations/downloads cannot authenticate.
- **Tests / evidence that exist:** Exercised in local dev only; no tests.
- **Scores:** reuse 5, maturity 2, coupling low, effort S, category auth-identity

### role-guard-and-assignment-scoping

Role guard + assignment-based row scoping. Two-layer RBAC: route-level require_role(*roles) dependency factory (boss/lawyer/employee) plus row-level scoping through an assignment join table (CaseLawyer). Lawyers only see assigned cases and only documents flagged is_shared_with_lawyer. Single-tenant: there is no org/tenant id.

- **Paths:** main.py (require_role L54-59; lawyer scoping L192-195, L248-251, L326-330, L336-338, L532-533); models.py (CaseLawyer L51-60); architecture/user_roles.md; architecture/case_management.md ('User Roles & Permissions')
- **Interface:** require_role(*roles) -> FastAPI dependency returning User; pattern: q.filter(Case.case_id.in_(assigned_ids)) for scoped roles
- **External deps and env var names:** sqlalchemy
- **Parameterise:** Role enum + permission map; generic assignment table (resource_id, user_id); a single scoped_query(user, Model) helper; per-resource visibility flags.
- **Gotchas:**
  - Scoping is hand-repeated per route (no central query filter), so it is easy to miss: download_document checks the share flag but not that the lawyer is assigned to the case.
  - GET /api/users and /api/users/lawyers return telegram_id/usernames to employees (and lawyers) despite the do-not rule about lawyer contact info.
  - Docs say employees cannot delete, but delete_case, delete_hearing and delete_document allow boss and employee.
  - Roles are free strings (UserCreate.role: str) with no enum validation; no unique constraint on (case_id, lawyer_id); PUT case deletes and recreates all CaseLawyer rows; N+1 lookups.
  - No tests.
- **Tests / evidence that exist:** Documented in architecture/user_roles.md and gemini.md invariant 8; drifts from code; no tests.
- **Scores:** reuse 4, maturity 2, coupling medium, effort M, category rbac-tenancy

### invite-only-user-admin

Invite-only team management (boss provisions users by Telegram id). Boss-only creation of users (telegram_id, name, username, role) and soft deactivation (is_active=False); users page with add-user modal and role badges; role-based nav hiding in the SPA.

- **Paths:** main.py (list_users L552-559, list_lawyers L562-565, create_user L568-586, deactivate_user L589-600); static/app.js (App.loadUsers L687-710, openAddUserModal L712-741); static/index.html (nav item with role-boss/role-employee classes)
- **Interface:** GET /api/users (boss, employee); GET /api/users/lawyers (any authed); POST /api/users (boss); PUT /api/users/{id}/deactivate (boss)
- **External deps and env var names:** env: ADMIN_TELEGRAM_ID (unused)
- **Parameterise:** Bootstrap-admin-from-env on startup; role enum; invite tokens/links; reactivation and role-change endpoints; audit entry per change.
- **Gotchas:**
  - Bootstrap gap: ADMIN_TELEGRAM_ID is documented (deployment.md) and set in render.yaml but never read by code, so the first boss can only be created through the unauthenticated /api/dev/seed or a manual DB insert.
  - No role validation, no reactivate, no role change, no guard against deactivating the last boss or yourself.
  - Employees can list all users with telegram ids.
  - No tests.
- **Tests / evidence that exist:** Used in local dev UI; no tests.
- **Scores:** reuse 4, maturity 2, coupling low, effort S, category admin-console

### sqlalchemy-session-kit

SQLAlchemy engine/session kit (SQLite dev, Postgres prod). Env-driven engine: DATABASE_URL default sqlite:///./legal_flow.db, check_same_thread=False only for SQLite, SessionLocal(autocommit=False, autoflush=False), get_db() generator dependency, init_db() = Base.metadata.create_all.

- **Paths:** database.py (24 lines); requirements.txt (sqlalchemy, psycopg2-binary)
- **Interface:** engine, SessionLocal, get_db() -> Iterator[Session], init_db()
- **External deps and env var names:** env: DATABASE_URL; sqlalchemy; psycopg2-binary
- **Parameterise:** Settings-driven URL with scheme normalisation; Alembic wiring instead of create_all; pool options; async variant.
- **Gotchas:**
  - No migrations: create_all never alters existing tables; this caused the recorded is_deleted OperationalError incident.
  - No postgres:// to postgresql:// normalisation (SQLAlchemy 1.4+ rejects the short scheme; whether Render emits it was not verified).
  - No pool_pre_ping or pool sizing; versions unpinned.
  - Postgres path never verified (task_plan.md Phase 5 unchecked).
- **Tests / evidence that exist:** Runs locally on SQLite (progress.md); imported by main.py and four tools/ scripts; no tests.
- **Scores:** reuse 5, maturity 3, coupling low, effort S, category database-data

### soft-delete-audit-model-pattern

Soft-delete + audit-column model conventions. Conventions: string UUID primary keys, created_by/updated_by FK to users plus created_at/updated_at (onupdate), is_deleted boolean filtered at query time, JSON column for tags, ISO date strings (YYYY-MM-DD) for dates.

- **Paths:** models.py (generate_uuid L8-9; columns on Case L26-48, Hearing L63-78, Document L81-94); main.py (delete_case L401-413, delete_hearing L474-484, delete_document L537-547); gemini.md (invariant 4: no data is deleted)
- **Interface:** Declarative pattern (no shared mixin yet): id, created_at, updated_at, created_by, updated_by, is_deleted
- **External deps and env var names:** sqlalchemy
- **Parameterise:** Extract BaseModelMixin + SoftDeleteMixin with a default query filter; timezone-aware timestamps; real Date columns; audit-log table.
- **Gotchas:**
  - The is_deleted filter is hand-repeated in every query (no mixin or global filter); delete endpoints do not check it and hearing/document deletes silently succeed for missing ids.
  - Dates are String columns; next_hearing_date on cases is denormalised and not recomputed when a hearing is deleted.
  - tools/db_init.py keeps a second hand-copied model set that lacks is_deleted and CaseLawyer; running it yields a broken schema (root cause of the recorded incident).
  - datetime.utcnow naive timestamps; updated_at set manually in some routes.
  - No indexes on FK columns such as hearings.case_id.
- **Tests / evidence that exist:** In use in local dev; the schema-drift incident is recorded in progress.md; no tests.
- **Scores:** reuse 5, maturity 2, coupling low, effort S, category database-data

### fastapi-spa-host-skeleton

FastAPI app + static SPA host skeleton. Single-file FastAPI app: CORSMiddleware, StaticFiles at /static, startup hook running init_db and makedirs('uploads'), all JSON under /api/*, and a catch-all GET that returns static/index.html (SPA fallback). Pydantic request models are declared inline.

- **Paths:** main.py (app setup L19-36, serve_frontend L685-694); render.yaml (startCommand); requirements.txt
- **Interface:** uvicorn main:app --host 0.0.0.0 --port $PORT; mounts /static; GET /{full_path:path} SPA fallback
- **External deps and env var names:** fastapi; uvicorn[standard]; python-multipart; pydantic (transitive)
- **Parameterise:** Routers per domain; settings module; lifespan; /healthz and /readyz; CORS origin list; API-prefix 404 instead of SPA fallback; pinned lockfile.
- **Gotchas:**
  - CORS allow_origins=['*'] combined with allow_credentials=True.
  - The catch-all returns index.html with HTTP 200 for any unknown GET including mistyped /api paths.
  - 695-line main.py with no routers; @app.on_event is deprecated (use lifespan); pydantic v2 deprecates .dict() used throughout.
  - No /health endpoint; relative paths 'static' and 'uploads' depend on the working directory.
  - requirements.txt is unpinned and lists unused packages (requests, passlib, boto3, watchfiles).
- **Tests / evidence that exist:** Runs locally on port 8000 (progress.md); deploy unverified; no tests.
- **Scores:** reuse 4, maturity 2, coupling low, effort S, category other

### local-file-upload-store

Case document upload/download (local disk, S3 planned). Multipart upload with extension allow-list {pdf, doc, docx, jpg, jpeg, png, xlsx, xls}; files stored at uploads/{case_id}/{uuid8}_{filename}; metadata row (doc_type, description, uploaded_by, is_shared_with_lawyer); authenticated download via FileResponse; soft delete leaves the file. Planned cloud key scheme cases/{case_id}/{doc_id}_{filename} was never built even though boto3 is installed.

- **Paths:** main.py (upload_document L489-522, download_document L525-534, delete_document L537-547); models.py (Document L81-94); static/app.js (renderTab documents L439-453, openUploadDocModal L654-682); architecture/case_management.md ('Data Storage Invariants', 'Fallback & Mock Integrations')
- **Interface:** POST /api/cases/{case_id}/documents (multipart: file, doc_type, description, is_shared_with_lawyer); GET /api/documents/{doc_id}/download; DELETE /api/documents/{doc_id}
- **External deps and env var names:** env (unused): AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_S3_BUCKET, AWS_REGION; python-multipart; boto3 (unused)
- **Parameterise:** StorageBackend interface (local, S3, R2) with key scheme; size and MIME allow-list; filename sanitising; short-lived signed download URLs; virus-scan hook.
- **Gotchas:**
  - Client filename is embedded in the disk path unsanitised (path-traversal risk; verify before trusting).
  - No size limit (whole file read into memory), no MIME sniffing, extension-only check; case existence and caller scope are not verified on upload.
  - file_url stores a local path; Render free-tier disk is ephemeral, so uploads vanish on redeploy (deployment.md mandates cloud storage).
  - UI opens /api/documents/{id}/download?token=<JWT> in a new tab, but the backend only reads the Authorization header, so the download returns 401 and the JWT leaks into a URL.
  - Lawyer download checks only the share flag, not case assignment.
  - No tests.
- **Tests / evidence that exist:** Used in local dev; S3 mock rule documented; no tests.
- **Scores:** reuse 4, maturity 2, coupling medium, effort M, category storage-media

### telegram-bot-webapp-launcher

Telegram bot /start launcher for a Mini App (polling + webhook). pyTelegramBotAPI bot whose /start replies with a ReplyKeyboard WebAppInfo button that opens the Mini App. Two run modes: long polling (tools/bot_engine.py, infinity_polling) and a stateless webhook route POST /api/telegram/webhook, documented as the deploy-time choice.

- **Paths:** tools/bot_engine.py (45 lines); main.py (telegram_webhook L150-181); architecture/case_management.md ('Webhook Logic')
- **Interface:** python tools/bot_engine.py (polling); POST /api/telegram/webhook (Telegram Update JSON)
- **External deps and env var names:** env: TELEGRAM_BOT_TOKEN, WEBAPP_URL (.env.example also lists TWA_URL, unused); pytelegrambotapi
- **Parameterise:** Bot username/welcome copy; setWebhook bootstrap with secret token on startup; command registry; one shared bot client.
- **Gotchas:**
  - The webhook has no secret_token (X-Telegram-Bot-Api-Secret-Token) check, so anyone can post forged updates and make the bot message arbitrary chat ids.
  - No code ever calls set_webhook although deployment.md says the bot engine 'will automatically try to set the webhook'.
  - A new TeleBot is built per request; bot_engine raises ValueError at import without a token; WEBAPP_URL falls back to https://google.com.
  - Only /start is handled in the webhook; echo handler exists only in polling mode.
  - The webhook is `async def` but calls the blocking `bot.send_message` and imports `telebot` inside the handler, so each update blocks the event loop; there is no try/except, so a Telegram API error or malformed update surfaces as HTTP 500 and Telegram will redeliver the same update (inferred from code, not run).
  - Button is a persistent reply keyboard, not a menu or inline button.
- **Tests / evidence that exist:** Token verified for the live bot and polling engine marked ready (progress.md); webhook path not live-tested; no tests.
- **Scores:** reuse 4, maturity 2, coupling low, effort S, category messaging-notifications

### telegram-notifier-fanout

Role + assignment notification fan-out via Telegram. Resolves recipients as all active bosses plus the lawyers assigned to the case, then sends a Telegram message with a deep link back to the Mini App. Implemented three times: raw urllib JSON POST to the Bot API (ecourts_sync) and telebot (reminder_engine, sync_engine). Docs define alert tiers: High immediate, Medium 7/3/1-day reminders, Low digest.

- **Paths:** tools/ecourts_sync.py (_send_telegram L170-183, notify_update L186-204); tools/reminder_engine.py (send_reminder L23-55); tools/sync_engine.py (notify_users L24-50); architecture/user_roles.md ('Notification Logic')
- **Interface:** notify_update(db, case, new_date); send_reminder(db, hearing, case, reminder_type); notify_users(db, case, date) (three separate copies)
- **External deps and env var names:** env: TELEGRAM_BOT_TOKEN, WEBAPP_URL; pytelegrambotapi or urllib
- **Parameterise:** Notifier interface per channel (telegram, email, WhatsApp); recipient resolver (role + assignment); templates with proper MarkdownV2/HTML escaping; delivery-log table; retry queue.
- **Gotchas:**
  - Markdown parse_mode with unescaped user text (titles containing _ * [ or backtick can make sendMessage fail).
  - reminder_engine and sync_engine use **bold**, which is not legacy Markdown bold (likely renders literal asterisks or errors; not run).
  - No retry or backoff, errors only printed, no per-recipient delivery record (Reminder.sent is a single flag for all recipients).
  - Sends are synchronous in loops; the Low-priority digest tier is not implemented.
  - Three divergent copies of the same recipient logic.
- **Tests / evidence that exist:** Sync notification described as implemented (progress.md 2026-09-01); no live delivery evidence beyond token verification; no tests.
- **Scores:** reuse 5, maturity 2, coupling medium, effort M, category messaging-notifications

### date-offset-reminder-engine

Date-offset reminder engine with idempotency table. Daily scan: for offsets 7, 3 and 1 days compute the target date, select events on that date, skip when a Reminder row (hearing_id, reminder_type, sent=True) already exists, send, then insert a Reminder row with sent/sent_at. The Reminder table makes re-runs safe.

- **Paths:** tools/reminder_engine.py (check_reminders L57-104); models.py (Reminder L97-107); architecture/case_management.md ('Telegram Reminders')
- **Interface:** python tools/reminder_engine.py; check_reminders(); Reminder(hearing_id, reminder_type, sent, sent_at)
- **External deps and env var names:** env: TELEGRAM_BOT_TOKEN, WEBAPP_URL, DATABASE_URL; pytelegrambotapi
- **Parameterise:** Offsets list; event query (any dated entity); timezone; channel list; scheduler binding (Render cron job, APScheduler, systemd timer); unique constraint on (event_id, reminder_type).
- **Gotchas:**
  - Not scheduled anywhere: docs say 08:00 daily but render.yaml has no cron job and there is no APScheduler or systemd timer; it only runs as 'python tools/reminder_engine.py'.
  - Uses datetime.now() (server timezone, usually UTC) instead of IST.
  - A failed send inserts a new sent=False row on every run (unbounded duplicates); no catch-up for a missed day; does not check case status.
  - bot is created at import so the module cannot be imported without env; sys.path hack to reach models.
  - No tests.
- **Tests / evidence that exist:** Designed in SOP; manual-run script only; no tests.
- **Scores:** reuse 4, maturity 2, coupling medium, effort M, category jobs-queues-cron

### manual-trigger-background-sync

Boss-only manual trigger + status for background jobs. POST endpoint queues a job through FastAPI BackgroundTasks (optionally scoped to one case_id) and returns immediately; a GET status endpoint reports readiness counts. The same BackgroundTasks mechanism mirrors cases to Google Sheets after create/update.

- **Paths:** main.py (trigger_ecourts_sync L629-655, ecourts_sync_status L658-682; BackgroundTasks use at L281, L316, L651)
- **Interface:** POST /api/sync/ecourts[?case_id=] (boss); GET /api/sync/ecourts/status (boss)
- **External deps and env var names:** fastapi BackgroundTasks
- **Parameterise:** Persisted job table (id, status, started, finished, stats); queue/worker (RQ, Arq, Celery or DB-polling); scheduler; progress endpoint.
- **Gotchas:**
  - In-process only: jobs are lost on restart, no retry, no job table, no result retrieval ('check next_hearing_date after a few seconds').
  - The job uses a blocking time.sleep(5) per case inside the worker thread.
  - Docs contradict: case_management.md specifies a 12-hour automatic sync while gemini.md says never auto-sync (code follows manual-only).
  - No tests.
- **Tests / evidence that exist:** Implemented 2026-09-01 (progress.md); no tests.
- **Scores:** reuse 3, maturity 2, coupling medium, effort M, category jobs-queues-cron

### external-source-sync-engine

Provider-chain poll, diff, history and notify engine. Tries a paid API first and a free scraper second, normalises to an internal dict, diffs against stored values, and on change writes a history row (Hearing 'Auto-synced from eCourts on <date>'), updates the denormalised next_hearing_date, notifies, and returns per-status stats {updated, no_change, error, skipped}. Rules: never overwrite on empty/error, log changes. Mock mode produces deterministic dummy updates (+14 days) so the pipeline runs without keys.

- **Paths:** tools/ecourts_sync.py (sync_case L209-273, run_sync L276-313); tools/sync_engine.py (mock_ecourts_sync L52-85)
- **Interface:** run_sync(case_ids: list[str] | None) -> dict; sync_case(db, case) -> 'updated'|'no_change'|'error'|'skipped'; CLI: python tools/ecourts_sync.py [case_id ...]
- **External deps and env var names:** env: SUREPASS_API_KEY, VAKIL_SEARCH_API_KEY (unused), TELEGRAM_BOT_TOKEN, WEBAPP_URL; urllib
- **Parameterise:** Provider interface fetch(id) -> Normalized; configurable diff rules and history writer; notifier; token-bucket rate limiter; structured logging.
- **Gotchas:**
  - sync_engine.py is effectively dead: main.py imports ecourts_sync, and sync_engine.real_ecourts_sync is a TODO that only prints, so setting a key there does nothing.
  - The 5-second sleep runs after every scrape attempt and is the only rate limiter; output uses print, not logging.
  - Only next_hearing_date and an empty court_name are ever updated.
  - `notify_update` always formats `new_date`; if only an empty `court_name` was filled in, `changed` is true while `new_date` may be `None` or unchanged, so bosses and lawyers get a "Next Hearing: None" message (inferred from code, not run).
  - `run_sync` calls `sync_case` with no per-case try/except (only the fetchers catch their own errors), so one database or logic exception aborts the rest of the batch.
  - VAKIL_SEARCH_API_KEY is read but no provider uses it.
  - sys.path.append hack and direct SessionLocal use.
  - No tests.
- **Tests / evidence that exist:** Written 2026-09-01; Surepass key still awaited per task_plan.md so the paid path is unproven; no tests.
- **Scores:** reuse 3, maturity 2, coupling medium, effort M, category third-party-integrations

### ecourts-cnr-lookup

eCourts CNR lookup (Surepass client + HTML scrape). India-specific: POST https://kyc-api.surepass.io/api/v1/courts/court-case-details with {id_number: cnr} and a Bearer key; DD-MM-YYYY/DD/MM/YYYY date normalisation; and an HTML scrape of services.ecourts.gov.in cnr_search/getCNRDetails using regex extraction.

- **Paths:** tools/ecourts_sync.py (fetch_via_surepass L41-61, _parse_surepass L64-82, scrape L85-165); findings.md (eCourts research)
- **Interface:** fetch_via_surepass(cnr) -> dict | None; fetch_via_ecourts_scrape(cnr) -> dict | None
- **External deps and env var names:** env: SUREPASS_API_KEY; services: Surepass, services.ecourts.gov.in
- **Parameterise:** Only useful for Indian court products; generalise as an 'ID lookup provider' plugin of external-source-sync-engine.
- **Gotchas:**
  - findings.md itself records the portal uses CAPTCHAs and has no official API, so the scrape fallback is unverified and probably brittle.
  - The catch-all regex >(\d{2}-\d{2}-\d{4})< can capture any date on the page and write a wrong next hearing date (the stated reason sync is manual: 'courts data can be wrong').
  - Surepass response field names (case_status, hearing_details, etc.) are untested without a key.
  - Base URL hard-coded; SUREPASS_BASE_URL in .env.example is ignored.
- **Tests / evidence that exist:** No keys, no recorded successful run; no tests.
- **Scores:** reuse 2, maturity 1, coupling high, effort M, category domain-vertical

### google-sheets-mirror

Google Sheets write-through mirror. Write-through upsert of a record to the first worksheet of a Google Sheet: service-account JSON from an env var, find the row by id in column A (sheet.find), update A:L or append, lazy gspread import, and a graceful skip with a warning when not configured. Positioned as the 'secondary read-only fallback database' (gemini.md invariant 7).

- **Paths:** tools/sheets_sync.py (89 lines)
- **Interface:** sync_case_to_sheet(case_data: dict) -> None
- **External deps and env var names:** env: GOOGLE_SHEET_ID, GOOGLE_CREDENTIALS (service-account JSON string); gspread; oauth2client
- **Parameterise:** Column map from schema; batch/queue writes; support multiple entity tabs and soft-deletes; native gspread auth.
- **Gotchas:**
  - 2-3 Sheets API calls per write (find, range, update_cells): quota and latency, run in BackgroundTasks.
  - Only cases are mirrored (no hearings, documents or deletes) and there is no read-back path, so it is a mirror, not a fallback database.
  - oauth2client is long deprecated (gspread supports service-account auth natively; general knowledge).
  - Column order hard-coded to match a manually created header row; every exception is swallowed into a log line.
- **Tests / evidence that exist:** Has a __main__ smoke test stub; credentials never supplied per task_plan.md; no automated tests.
- **Scores:** reuse 3, maturity 2, coupling low, effort S, category third-party-integrations

### render-blueprint-fastapi-postgres

Render Blueprint + deployment SOP for FastAPI/Postgres. Render Blueprint: python web service (pip install -r requirements.txt; uvicorn main:app --host 0.0.0.0 --port $PORT), free Postgres wired by fromDatabase connectionString, secrets as sync:false prompts, generateValue for the JWT secret, PYTHON_VERSION 3.10.0. SOP covers infra requirements, env vars, migration steps, webhook activation, post-deploy verification and safety rules (no SQLite in prod, HTTPS only, weekly DB backup).

- **Paths:** render.yaml; architecture/deployment.md; .env.example; requirements.txt
- **Interface:** render.yaml services[web] + databases[]; env var contract: DATABASE_URL, TELEGRAM_BOT_TOKEN, WEBAPP_URL, SECRET_KEY/JWT_SECRET, ADMIN_TELEGRAM_ID, PYTHON_VERSION
- **External deps and env var names:** Render.com; env: DATABASE_URL, TELEGRAM_BOT_TOKEN, WEBAPP_URL, JWT_SECRET, ADMIN_TELEGRAM_ID, PYTHON_VERSION
- **Parameterise:** Service/DB names, plan, health check path, cron jobs, region, one env-var name per secret shared with code (single settings module).
- **Gotchas:**
  - JWT_SECRET in the blueprint vs SECRET_KEY in the code (generated secret never used).
  - ADMIN_TELEGRAM_ID provisioned but unused; TWA_URL/ALGORITHM/ACCESS_TOKEN_EXPIRE_MINUTES in .env.example are dead.
  - No healthCheckPath, no cron job for reminders, no plan/region for the web service; deps unpinned while Python is pinned.
  - Free-tier ephemeral disk conflicts with uploads/.
  - Phase 5 deploy items are unchecked in task_plan.md, so there is no evidence it ever went live; Railway is documented as an alternative with a separate script.
- **Tests / evidence that exist:** Authored; deploy not confirmed.
- **Scores:** reuse 5, maturity 2, coupling low, effort S, category devops-deploy

### railway-graphql-deployer

Railway GraphQL deploy script. Script driving Railway's GraphQL API (backboard.railway.app/graphql/v2): verify token (me), inspect project, find or create a service, connect a GitHub repo (serviceSourceUpdate), upsert every .env var except DATABASE_URL (variableCollectionUpsert), trigger deploy with serviceInstanceRedeploy fallback.

- **Paths:** tools/railway_deploy.py (209 lines)
- **Interface:** python tools/railway_deploy.py (steps 1-6 print progress)
- **External deps and env var names:** Railway GraphQL API; env (should be): RAILWAY_TOKEN, RAILWAY_PROJECT_ID
- **Parameterise:** Token/project/repo from env or CLI; dry-run; variable allow-list; main guard.
- **Gotchas:**
  - A Railway API token and project id are hard-coded in the file (committed secret: rotate, read from env).
  - Executes at import (no __main__ guard).
  - Pushes ALL .env values (including secrets) to Railway.
  - Sends a spoofed browser User-Agent, suggesting the API rejects default clients.
  - Service match heuristic ('legal' in name) and repo hard-coded.
- **Tests / evidence that exist:** No evidence of a successful run; no tests.
- **Scores:** reuse 2, maturity 1, coupling low, effort S, category devops-deploy

### pwa-shell-manifest-sw

PWA shell (manifest + service worker + registration). Installable PWA: manifest (standalone, theme/background colours, 192/512 icons), service worker with install-time precache of ['/', style.css, app.js], activate cleanup of old caches, and a cache-first GET handler that bypasses /api/.

- **Paths:** static/manifest.json; static/sw.js (22 lines); static/index.html (L7 manifest link, L91 registration)
- **Interface:** navigator.serviceWorker.register('/static/sw.js'); manifest at /static/manifest.json
- **External deps and env var names:** browser Service Worker / Cache API
- **Parameterise:** App name/colours/icons; asset list from build manifest; versioned cache name (build hash); stale-while-revalidate for shell; offline page.
- **Gotchas:**
  - icon-192.png and icon-512.png are referenced but not in the repo (no png in git ls-files).
  - Cache-first with fixed CACHE name 'legalflow-v1' and unversioned URLs means returning users keep stale app.js, style.css and '/' until the name is bumped.
  - No offline fallback page; no Push API or IndexedDB although findings.md lists both as PWA requirements.
  - skipWaiting + clients.claim can swap code under a running page; registration errors are swallowed.
- **Tests / evidence that exist:** No tests; installability never recorded as verified (task_plan.md: 'Final PWA verification' unchecked).
- **Scores:** reuse 5, maturity 2, coupling low, effort S, category app-shell-desktop-mobile

### spa-api-client-session-shell

Vanilla-JS API client + session + navigation core. Dependency-free front-end core: API.request wrapper (Bearer token, JSON or FormData, 401 triggers logout, server detail becomes Error.message), localStorage session (lf_token, lf_user), role-based nav visibility via CSS classes, page switcher, modal and toast primitives; page loaders attached as App.loadX.

- **Paths:** static/app.js (API L2-27, App core L29-133, toast L744-751, debouncedSearch L311-314); static/index.html (screens, modal, toast container)
- **Interface:** API.get/post/put/delete/postForm; App.init/setSession/logout/showApp/navigate/openModal/closeModal; toast(msg, type)
- **External deps and env var names:** browser fetch/localStorage
- **Parameterise:** Escape helper or a template library; hash router; token storage strategy; role-to-nav map from config; retire globals.
- **Gotchas:**
  - No output escaping anywhere: server data (case titles, notes, names) is interpolated into innerHTML, giving stored XSS, and the JWT sits in localStorage.
  - Inline onclick handlers with interpolated ids; the 829-line file is four concatenated 'Part N' blocks sharing a global App.
  - No URL router or back-button support; devLogin button and Telegram login are both always rendered.
  - Duplicate id='sidebar-overlay' in index.html; Chart.js instances are not destroyed on re-render.
  - No tests.
- **Tests / evidence that exist:** Used in local dev; no tests.
- **Scores:** reuse 4, maturity 2, coupling low, effort S, category app-shell-desktop-mobile

### role-scoped-dashboard-stats

Role-scoped KPI + upcoming-list dashboard endpoint. One endpoint returns KPI counts (total, active, upcoming 30 days, high priority), a status distribution and an upcoming list, scoped by role; the frontend renders stat cards and a Chart.js doughnut (findings.md also plans bar and radar charts).

- **Paths:** main.py (dashboard L186-237); static/app.js (loadDashboard L137-217, renderDashboardCharts L219-247)
- **Interface:** GET /api/dashboard -> {stats{total_cases, active_cases, upcoming_hearings, high_priority, status_distribution}, upcoming[]}
- **External deps and env var names:** Chart.js (CDN)
- **Parameterise:** Declarative KPI definitions (entity, filter, group-by); SQL aggregation; configurable window.
- **Gotchas:**
  - Loads all cases into Python and counts in memory (fine at ~20 cases, not at scale).
  - N+1 query per upcoming hearing; status_distribution keys hard-coded; days_away uses naive local time.
  - Chart.js is loaded unpinned from jsDelivr.
  - No tests.
- **Tests / evidence that exist:** Used in local dev; no tests.
- **Scores:** reuse 3, maturity 2, coupling medium, effort S, category analytics-reporting

### filterable-list-endpoint

Searchable, filterable, role-scoped list endpoint + debounced UI. List endpoint with free-text ilike across three columns, exact filters (status, priority, case_type), role scoping and ordering by next date with nulls last; UI with 300 ms debounced search and filter selects.

- **Paths:** main.py (list_cases L242-275); static/app.js (loadCases L250-309, debouncedSearch L311-314, applyFilters L316-322)
- **Interface:** GET /api/cases?search=&status=&priority=&case_type=
- **External deps and env var names:** sqlalchemy ilike
- **Parameterise:** Generic list builder (searchable columns, filter map, sort, page/limit); FTS on Postgres.
- **Gotchas:**
  - No pagination or limit; ilike '%x%' is unindexed; LIKE wildcards in user input are not escaped.
  - case_type is supported server-side but the UI never sends it; the request URL is built by raw string interpolation (`/api/cases?search=${search}&...`), so `&`, `#` or `%` in a search term corrupt the query. A correctly encoded `qs = new URLSearchParams(params).toString()` is computed at the top of `loadCases` but never used. The search term is also interpolated unescaped into the input's `value="..."` attribute.
  - Status filter options in the UI (Stayed) differ from the dashboard distribution (Evidence, Arguments).
  - No tests.
- **Tests / evidence that exist:** Used in local dev; no tests.
- **Scores:** reuse 3, maturity 2, coupling low, effort S, category search-filtering

### case-hearing-tracker-domain

Case / hearing / lawyer-assignment tracker (legal domain). The legal-case domain: Case (unique CNR key, court, level, status, priority, tags), Hearing history that updates denormalised cases.next_hearing_date, lawyer assignment, milestone tracker and month calendar. Generalises as a 'tracked matter with dated events and assigned experts' template.

- **Paths:** models.py (Case, CaseLawyer, Hearing, Document); main.py (cases L240-413, hearings L416-484); static/app.js (case detail L326-471, forms L474-651, calendar L753-826); architecture/case_management.md; gemini.md (schemas)
- **Interface:** /api/cases CRUD, /api/cases/{id}/hearings, /api/hearings/{id}
- **External deps and env var names:** none beyond sqlalchemy/fastapi
- **Parameterise:** Rename entities (matter, event, expert); configurable status workflow and milestone stages; court list as data.
- **Gotchas:**
  - PUT /api/cases/{id} is a full replace: the edit form omits case_type and court_level, so saving an edit sets them to None (data loss); use exclude_unset/PATCH semantics.
  - The edit form sends cnr_number='' and update_case does not normalise it to None (create does), so after editing two cases that have no CNR the second save violates the unique index on cnr_number (IntegrityError, HTTP 500; inferred from code, not run).
  - Edit-form status list omits Evidence/Arguments, so editing a case in those statuses silently resets it to Active.
  - next_hearing_date is only recomputed on add/update hearing, not on delete; status vocabularies differ between gemini.md and code.
  - 'Validate CNR format' is specified in the SOP but not implemented.
  - The hearing Edit button calls App.openEditHearingModal, which is not defined anywhere (static/app.js L433), so the PUT /api/hearings/{id} route has no working UI.
  - No tests.
- **Tests / evidence that exist:** Core app of the repo, used in local dev; no tests.
- **Scores:** reuse 2, maturity 2, coupling high, effort L, category domain-vertical

### project-constitution-doc

Project constitution file (gemini.md pattern). Single source of truth for an agent-built project: overview and roles, JSON schemas for every entity, numbered architectural invariants, integrations table with status, a 'Behavioral Rules (Do-Not Rules)' list and a dated maintenance log. Governing rule: 'Nothing is coded until it is defined here first.'

- **Paths:** gemini.md (147 lines)
- **Interface:** Markdown sections: Project Overview, Data Schema, Architectural Invariants, External Integrations, Behavioral Rules, Maintenance Log
- **External deps and env var names:** none
- **Parameterise:** Template with placeholders; add a CI check that diffs schema block against models; agent-file name per tool.
- **Gotchas:**
  - Drifted from the code (schema marked v0.1 'Pending Discovery Answers', never bumped; status enums, delete rights, auto-sync and storage claims no longer match).
  - Filename is agent-specific; Foundry equivalent is CLAUDE.md/AGENTS.md.
  - Maintenance log has only 3 entries (2026-05-08 to 2026-05-15).
- **Tests / evidence that exist:** Consistently referenced by tools (ecourts_sync.py docstring cites its rules); drift observed.
- **Scores:** reuse 5, maturity 3, coupling low, effort S, category dev-process-agents

### phased-plan-findings-progress-logs

Phased task plan + findings + progress logs. Three-file working memory: task_plan.md has five phases (Blueprint, Link, Architect, Stylize, Trigger) with [x]/[ ]/[/] markers; findings.md is the research log (API options table, constraints and risks, competitor gaps); progress.md is a dated log with Critical Fix entries and Current Status / Next Step.

- **Paths:** task_plan.md; findings.md; progress.md
- **Interface:** Markdown checklists and dated log sections
- **External deps and env var names:** none
- **Parameterise:** Phase names per project type; template generators; rule to update progress.md on every fix.
- **Gotchas:**
  - progress.md links to a machine-local agent artifact (a walkthrough.md under a Windows user profile, .gemini/antigravity path) that will not exist elsewhere.
  - findings.md has an empty '## eCourts API Research' heading directly followed by another H2 (edit residue).
  - Last entry 2026-09-01; Phase 2 and Phase 5 items still open.
- **Tests / evidence that exist:** Used throughout this repo's life (2026-05-08 to 2026-09-01).
- **Scores:** reuse 5, maturity 3, coupling low, effort S, category dev-process-agents

### three-layer-sop-architecture

Three-layer SOP architecture (Navigation / Architecture SOPs / Tools). Layering: Navigation (an LLM interprets requests and routes to SOPs), Architecture (markdown SOPs per concern holding logic, triggers, alert levels, fallback/mock rules) and Tools (deterministic Python scripts for DB, sync, messaging, deploy). SOPs include 'Fallback & Mock Integrations' so the app boots without third-party keys.

- **Paths:** architecture/case_management.md (L5-9); architecture/user_roles.md; architecture/deployment.md; tools/*.py
- **Interface:** architecture/<concern>.md SOP files + tools/<verb>_<noun>.py scripts
- **External deps and env var names:** none
- **Parameterise:** SOP template (trigger, inputs, steps, failure mode, owner); script naming; shared library package instead of sys.path hacks.
- **Gotchas:**
  - tools/ mixes importable libraries used by the API (ecourts_sync, sheets_sync) with CLI utilities, forcing sys.path.append hacks.
  - SOPs contradict code in several places (see Hard-won lessons B).
  - No SOP index; the Navigation layer is conceptual and not implemented in code.
- **Tests / evidence that exist:** Three SOPs written; partially reflected in tools/.
- **Scores:** reuse 4, maturity 2, coupling low, effort S, category dev-process-agents

### key-optional-integration-fallbacks

Convention that every outbound integration degrades gracefully when its credential is absent, so the app boots and the flow can be exercised without paid accounts. Instances in code: Google Sheets sync logs a warning and returns when `GOOGLE_SHEET_ID` or `GOOGLE_CREDENTIALS` is missing and imports `gspread` lazily inside the try block (tools/sheets_sync.py L13-24); the Telegram bot object is `None` without `TELEGRAM_BOT_TOKEN` and senders return False (tools/reminder_engine.py L18-26, tools/sync_engine.py L19-26); `run_sync` picks the deterministic mock when `SUREPASS_API_KEY` is unset (tools/sync_engine.py L92-100); the eCourts engine tries Surepass first and falls back to the free scrape (tools/ecourts_sync.py L219-230); uploads fall back to local `uploads/` instead of S3. The rule is written down in architecture/case_management.md ("Fallback & Mock Integrations").

- **Paths:** tools/sheets_sync.py (L13-24); tools/sync_engine.py (mock_ecourts_sync L52-85, run_sync L92-100); tools/reminder_engine.py (L18-26); tools/ecourts_sync.py (sync_case provider order L219-230); main.py (upload to local `uploads/`); architecture/case_management.md ('Fallback & Mock Integrations')
- **Interface:** Convention, not a library: read the credential with `os.getenv`, return early with a logged reason when missing, lazy-import the vendor SDK, keep a deterministic mock provider behind the same function signature.
- **External deps and env var names:** env: GOOGLE_SHEET_ID, GOOGLE_CREDENTIALS, TELEGRAM_BOT_TOKEN, SUREPASS_API_KEY
- **Parameterise:** A provider registry with `is_configured()` and `mode` (live, mock, disabled); one startup log or `/api/health` field listing which integrations are live; mock data tagged in the database (an `is_mock` or `source` column) instead of only a text suffix; a production guard that refuses mock mode when `ENV=production`.
- **Gotchas:**
  - Fail-soft is right for outbound integrations but the repo applies the same idea to authentication (no bot token disables initData verification), which is a fail-open hole; keep the two concerns separate and make security checks fail closed.
  - The mock sync writes fake hearings into the real tables, marked only by the purpose text "Further Arguments (Mocked Sync)" and `added_by=None`, so mock rows are indistinguishable from real data once users edit them.
  - Missing credentials produce only a log line (`logger.warning` or `print`), so a misconfigured production silently stops notifications and mirroring.
  - `sync_engine.run_sync` takes the Surepass branch whenever a key is set, but `real_ecourts_sync` is a TODO that prints and does nothing, so setting the key in that script silently disables syncing (main.py uses tools/ecourts_sync.py instead).
  - No tests.
- **Tests / evidence that exist:** The pattern is documented in the SOP and visible in four scripts; no automated tests and no evidence of the live (non-mock) branches ever running.
- **Scores:** reuse 4, maturity 2, coupling low, effort S, category third-party-integrations

## Not reusable

| Item | Why it stays in this repo |
|---|---|
| Karnataka court list (static/app.js L525-538), Indian court levels, case types, hearing purposes/outcomes, document types (Vakalatnama etc.) | Indian-legal vocabulary hard-coded in the UI and gemini.md; only the "enum as data" pattern is reusable |
| CNR concept and the unique `cnr_number` key | eCourts-specific identifier; generalise as "external reference id" |
| Surepass/Vakil/eCourts scrape payloads and regexes (inside `ecourts-cnr-lookup`) | Provider-specific field names and HTML patterns, unverified; keep only the provider-chain pattern |
| Case milestone tracker (Filing, Notice, Evidence, Arguments, Judgment) and month calendar of `next_hearing_date` | Tied to the case status vocabulary; calendar is a UI component for the experience lens |
| Hearing/judge/purpose/outcome fields and "boss / lawyer / employee" role names | Domain-specific labels; the pattern lives in `role-guard-and-assignment-scoping` |
| tools/db_init.py | Stale duplicate of models.py; delete rather than extract |
| tools/sync_engine.py `real_ecourts_sync` TODO | Dead code (only the mock idea is kept in `external-source-sync-engine`) |
| `/api/dev/seed` and the Dev Login button | Anti-pattern: unauthenticated token issuer; replace with a CLI seed script |
| Dashboard status_distribution keys and stat labels | Hard-coded legal statuses |
| `@valegalbot` bot identity, Legal Flow branding strings, "Legal Gold" palette | Product identity (palette belongs to the experience lens) |

## Risks and secrets hygiene

Secrets found (path and kind only, values deliberately not copied):

- `tools/railway_deploy.py` L11: a committed Railway API token (UUID-format bearer token), and L13 a Railway project id. Rotate the token and read it from the environment. The script also uploads every `.env` value to Railway.
- `auth.py` L10: hard-coded insecure default JWT signing key literal (a development fallback, but the app runs with it silently whenever `SECRET_KEY` is unset, which is the case on Render because the blueprint sets `JWT_SECRET`).
- `.env.example`: placeholders only (checked by redacting values); `.env` is git-ignored; no `.env` is tracked. `GOOGLE_CREDENTIALS` is designed to carry a full service-account JSON in one env var.

Risk list, most severe first:

1. **Authentication bypass paths:** open `/api/dev/seed` returns a boss JWT; verification skipped when `TELEGRAM_BOT_TOKEN` is empty; default signing key (see above). Any one of these gives full access to confidential legal case data.
2. **Stored XSS with the token in localStorage:** no output escaping in static/app.js; combined with 30-day non-revocable-by-logout tokens.
3. **Authorisation gaps:** lawyer document download without assignment check; employee delete rights vs docs; user list leaking telegram ids to employees; role strings unvalidated; scoping repeated by hand per route.
4. **File handling:** unsanitised client filename in the stored path, no size cap, extension-only validation, ephemeral disk on Render free tier, download via `?token=` in the URL (which also is broken).
5. **Unauthenticated Telegram webhook** (no secret token check) that triggers `send_message` to attacker-chosen chat ids.
6. **Data integrity:** PUT with optional defaults wipes fields; empty-string CNR collisions; scrape regex can write a wrong hearing date; denormalised `next_hearing_date`; no migrations.
7. **Reliability:** reminder job unscheduled; in-process background tasks lost on restart; no retries; `print` logging; no health endpoint or error tracking.
8. **Supply chain / reproducibility:** unpinned requirements, unused packages, CDN scripts (Chart.js, Phosphor) loaded unpinned and without SRI.
9. **CORS** `*` with credentials; **catch-all SPA route** masks API 404s.
10. **Privacy / compliance:** client legal documents and case notes are the product's data; no encryption-at-rest story, audit log or backup automation beyond a documented weekly backup.

## Coverage

Read in full: static/app.js (all 829 lines), gemini.md, findings.md, progress.md, task_plan.md, architecture/user_roles.md, architecture/deployment.md, architecture/case_management.md, auth.py, database.py, models.py, main.py (all 695 lines), tools/bot_engine.py, tools/db_init.py, tools/ecourts_sync.py, tools/reminder_engine.py, tools/sheets_sync.py, tools/sync_engine.py, tools/railway_deploy.py, static/index.html, static/sw.js, static/manifest.json, requirements.txt, render.yaml, .gitignore, .env.example (variable names only; values redacted before display).

Read in part: static/style.css (474 lines: only the header, the `:root` design tokens and the `@media` rules were inspected; visual design belongs to the experience lens).

Run for verification: `git -C /home/user/legalflow ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60` listed all 27 tracked files; every one is covered above or in the module inventory (tools/*.py, static/*, architecture/*.md, root docs, auth/database/models/main, render.yaml, requirements.txt, .env.example, .gitignore). Greps run: secret patterns, dependency imports, Telegram WebApp script, escaping helpers, scheduler libraries, unused env vars.

Absent from the repo (searched): tests, CI (.github), Dockerfile, README, CLAUDE.md, AGENTS.md, PRD/PRODUCT/DESIGN docs, WORK_LOG, TODO, docs/ directory, icons (icon-192.png, icon-512.png), uploads/.gitkeep, migrations, any AI/LLM SDK usage.

Skipped: git history (shallow clone, one commit), binaries (none present), lockfiles (none). Nothing was executed: the app was not run and claims marked "inferred" or "not run" in the module notes are from code reading only. The repo was not modified; the only writes are under /home/user/Misc/foundry/docs/portfolio/legalflow/.
