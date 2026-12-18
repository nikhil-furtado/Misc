# rolo (Rolodex AI) - platform survey

Lens: PLATFORM (everything that is not visual design). Repo: `/home/user/rolo` (read-only, shallow clone). Surveyed against HEAD `80cc2e4`. Everything below was read from the files; where a statement is an inference it says so.

## Overview

**Purpose.** "Rolodex AI - Your Network, Supercharged" (pubspec description; package name `rolo`). A personal contact-relationship manager for a "power networker" with 10,000+ contacts: import from the phone address book, Google Contacts, CSV, business cards and QR codes; AI "talking points" per contact; smart lists; a "1000 True Fans" fan-stage ladder and relationship health score; communication deep-links; a Notion mirror. Owner is a solo user (Nikhil Furtado); the PRD anticipates later VA/team roles and AI agents calling a REST API.

**Status: prototype, never deployed.** Evidence: version `0.1.0+1` (pubspec) and `0.1.0` (backend); `task_plan.md` Phase 10 Sprint 5 ("Trigger": deploy to Vercel, production env vars, Notion cron, final Push All test) is entirely unchecked; there is no `vercel.json`, Dockerfile, CI, `.env.example` or test directory; the Flutter client's default API base URL is the placeholder `https://api.rolo.app` and its `ApiClient` fabricates success responses when the backend is unreachable; the Android release config signs with the debug key. Work happened in dated sessions on 2026-03-03 (sessions 5-8 in `progress.md`); the PRD is dated 2026-02-25. A scratch `status.txt` shows an earlier branch named `claude/personal-rolodex-contacts-33axT`, and the PRD says it was authored with Claude.

**Size.** 479 tracked files, of which 282 are committed `android/app/.cxx` build artefacts and 21 are iOS icon assets. Real source: 48 hand-written Dart files in `lib/` (11,766 lines) plus a 3,905-line generated Drift file; 16 TS/TSX files in `backend/src` (1,491 lines); a 277-line Prisma schema; 5 Python tool scripts (214 lines); 1,321 lines of Markdown (603 are the PRD); about 20 root analyzer/build text dumps that are noise.

**Deploy target.** Backend: Vercel (Next.js) + Neon Postgres (intended, not done). Client: Flutter, Android first (builds were attempted on Windows; no log records a finished APK), iOS scaffolding present, web nominal (gemini.md priority order iOS, Android, Web; the code uses `dart:io` `Platform` and several mobile-only plugins so web would not run as written).

**Domain vocabulary.** Contact; List (static | smart | hybrid) with rule groups; Interaction (channel email|whatsapp|linkedin|twitter|instagram|sms|call|meeting, direction, type message|call|meeting|socialEngagement, sentiment); Tier 1-4 (Notion labels: 1 Inner Circle, 2 Key Contacts, 3 Active Network, 4 Casual; the PRD names them differently); Fan stage ladder stranger -> acquaintance -> active -> supporter -> trueFan -> advocate ("1000 True Fans"); Health score 0-100; Enrichment status pending|enriched|stale|failed; AI Talking Points; Special Days (birthdays/anniversaries JSON); Notion Mirror; Link / Blueprint / Architect / Stylize / Trigger (B.L.A.S.T.).

**Docs that exist.** `gemini.md` (the "Project Constitution", effectively this repo's CLAUDE.md), `task_plan.md`, `findings.md`, `progress.md`, `PRD-RolodexAI.md`, `architecture/*.md` (6 SOPs), `README.md` (a 3-line Flutter stub), `backend/README.md` (create-next-app default). There is no CLAUDE.md, AGENTS.md, WORK_LOG.md, TODO.md, PRODUCT.md, DESIGN.md or docs/ directory.

## Stack

| Layer | Technology (resolved versions from lockfiles) |
|---|---|
| Client framework | Flutter (lockfile requires Flutter >=3.38.4, Dart >=3.10.3; pubspec `sdk: ^3.6.2`) |
| State / routing | flutter_riverpod 2.6.1 (plain `Provider`/`StateProvider`/`StreamProvider`, no codegen), go_router 14.8.1 |
| Local DB | drift 2.28.2, drift_dev 2.28.0, sqlite3_flutter_libs 0.5.41, build_runner 2.5.4 |
| Networking | dio 5.9.1, http ^1.6.0, shared_preferences 2.5.4, flutter_secure_storage 10.0.0, connectivity_plus 7.0.0 |
| Google | google_sign_in 7.2.0, googleapis 16.0.0, googleapis_auth 2.0.0 (unused import) |
| AI / vision | google_generative_ai 0.4.7, google_mlkit_text_recognition 0.13.1, camera 0.11.4, mobile_scanner 7.2.0, image_picker |
| Device | flutter_contacts 1.1.9+2, url_launcher 6.3.2, share_plus 12.0.1, file_picker 10.3.10, csv 7.1.0 |
| Declared but unused | freezed 2.5.8, json_serializable 6.9.5, riverpod_generator 2.6.4, riverpod_annotation, flutter_hooks, hooks_riverpod, uuid 4.5.3, cached_network_image, emoji_picker_flutter (the gemini.md stack table also lists Retrofit and Rive, which are absent) |
| Backend runtime | Next.js 16.1.6 (App Router route handlers), React 19.2.3, TypeScript 5.9.3, ESLint 9.39.3 |
| ORM / DB | Prisma 7.4.2, @prisma/client 7.4.2, @prisma/adapter-pg 7.4.2, pg 8.19.0, Neon Postgres |
| Auth | next-auth 4.24.13, @auth/prisma-adapter 2.11.1, Google provider |
| Backend integrations | @notionhq/client 5.11.0, @google/generative-ai 0.24.1, raw `fetch` to people.googleapis.com and www.googleapis.com |
| Declared but unused (backend) | bcryptjs, jsonwebtoken, uuid, @neondatabase/serverless, @google-cloud/local-auth, googleapis; dotenv is imported by `prisma.config.ts` but not declared (transitive) |
| Android | AGP 8.9.1, Gradle 8.11.1, Kotlin plugin 2.1.0, Java 17, compileSdk/targetSdk 36, minSdk 24, R8 on |
| Tools | Python 3 scripts with python-dotenv, psycopg2, google-generativeai, requests (no requirements file) |
| Queue / cron / payments / tests / CI | none |

**Monorepo layout.** One git repo, two deployables with no shared package: the Flutter app at the root (`lib/`, `android/`, `ios/`, `web/`, `pubspec.yaml`) and the Next.js API in `backend/` (own `package.json`, `.gitignore`, `prisma/`). `tools/` (Python) and `architecture/` (SOPs) sit at the root. Shared contract is only the JSON shapes in `gemini.md`; the three data definitions (Prisma, Drift, gemini.md) drift from each other.

## Architecture

```
Flutter app (lib/)                                     Next.js backend (backend/src/app/api)
 main.dart -> ProviderScope(apiClient override)          /auth/[...nextauth]  NextAuth (Google, DB sessions)
 GoRouter ShellRoute (5 tabs) + overlays                 /auth/link, /auth/accounts  multi-Google-account
 features/<name>/{domain,presentation}                   /contacts, /contacts/[id], /contacts/batch
 Riverpod StreamProviders <- Drift (SQLite) <- repository /lists
        |  writes -> SyncQueue (SharedPreferences) ---->  /sync/google   (Google People API)
        |  ApiClient (Dio, Bearer = Google access token)  /enrich        (Gemini 2.0 flash)
        |  direct: Google People, Gemini vision (client)  /notion        (Notion mirror)
 ML Kit OCR, camera, QR, device contacts, url_launcher          |
                                                        Prisma 7 + pg adapter -> Neon Postgres
```

**Intended design (gemini.md / architecture SOPs).** Offline-first client with Drift as a cache, Neon Postgres as primary store, Last-Write-Wins sync with a queue, Google People pull sync, a Notion mirror every 15 minutes through a BullMQ-style worker, FCM to notify the app, Gemini enrichment in batches, feature-first modules with data/domain/presentation layers, Riverpod 2 with no `setState`, GoRouter everywhere.

**What actually exists.**

| Intended | Reality (verified in code) |
|---|---|
| Neon is primary, Drift is cache | Drift is the only store the UI reads or writes; cloud writes are queued best-effort and the backend was never deployed |
| Sync queue flushes on reconnect | Flush runs only on an offline-to-online edge; nothing flushes after `enqueue` or at startup |
| Notion mirror every 15 min | Manual "Mirror to Notion" button; no scheduler |
| BullMQ worker, FCM | Not present (single inline loops with `setTimeout` throttling) |
| Feature-first with data/domain/presentation | `features/*` have `domain` and `presentation` only; DB access goes through `core/database` and `core/providers` |
| No `setState`, GoRouter only | `setState` and `Navigator.push(MaterialPageRoute)` used in several screens |
| Privacy-first, no data leaves the device without consent | Business-card images go to Gemini from the client with a hard-coded key |
| PWA + Airtable + Clay + tRPC (PRD) | Flutter + Drift + Neon/Prisma + Notion + Gemini (PRD never reconciled) |

**API surface (10 route files, 9 of them call `getAuthUser`).** All return `{success:true,data}` or `{success:false,error}` via `apiSuccess/apiError` (except the 409 body). `GET/POST /api/contacts`, `GET/PUT/DELETE /api/contacts/[id]`, `POST /api/contacts/batch`, `GET/POST /api/lists`, `POST /api/enrich`, `POST /api/notion` (`action` setup|sync), `POST /api/sync/google`, `POST /api/auth/link`, `GET /api/auth/accounts`, NextAuth at `/api/auth/*`. No middleware, no CORS config, no health route, no OpenAPI (the PRD promised one), no webhooks.

## Data model

**Server (Prisma, `backend/prisma/schema.prisma`, Postgres).** Models: NextAuth `Account` (unique provider+providerAccountId), `Session`, `VerificationToken`; `User` (settings columns syncFrequency/syncDirection/theme, `notionToken` Text, `notionContactsDb`, `notionListsDb`); `Contact` (about 45 columns: identity, `allEmails`/`allPhones`/`tags` as `String[]`, professional, location, social URLs, tier Int default 4, fanStage, healthScore default 50, leadScore, source, enrichmentStatus, lastEnriched, lastInteraction, interactionCount, notes/aiTalkingPoints/aiSummary, `specialDays` Json, platform ids `googleResourceName`/`linkedinId`/`twitterId`/`notionPageId`, `customFields` Json); `ContactList` (type static|smart|hybrid, `rules` Json); `ListMember` (unique listId+contactId); `Interaction`; `SyncConfig` (unique userId+platform+accountEmail); `EnrichmentJob`. Status-like columns are free strings with the allowed values in comments (no enums).

**Relations and tenancy.** Everything hangs off `User` with `onDelete: Cascade` (Contact, ContactList, Interaction, SyncConfig, EnrichmentJob, Account, Session; ListMember cascades from list and contact). Tenancy is row-level by `userId` on every table and by `where userId = session user` in every query; there are no organisations, roles or shared records. Indexes: Contact on (userId), (userId, fullName), (userId, primaryEmail), (userId, healthScore), (userId, fanStage), (googleResourceName); Interaction on (userId, contactId) and (userId, date); SyncConfig on (userId, platform); EnrichmentJob on (userId, status) and (contactId). No unique constraint on (userId, primaryEmail).

**Migrations.** No `prisma/migrations` directory. Progress.md says the schema was pushed to Neon (db push). Prisma config exists twice (`backend/prisma.config.ts` with schema and migrations path; `backend/prisma/prisma.config.ts` a minimal stub).

**Client (Drift, `lib/core/database`).** `Contacts` (text primary key, fullName length 1-100, nullable firstName/lastName/email/phone/company/title/industry/location/timezone, tier default 4, healthScore default 0, fanStage default 'stranger', JSON-in-text columns specialDays/allEmails/allPhones/socials/tags, bio, source, createdAt/updatedAt), `ContactLists`, `Interactions` (FK contactId), `ContactListMembers` (composite key). `schemaVersion = 5`; `onUpgrade` only handles `from < 5` (adds `contact_lists.rules`). The generated `.g.dart` is committed.

**Drift versus Prisma.** The client has `socials` JSON where the server has separate URL columns, lacks leadScore/aiSummary/userId/notionPageId, and its PUT payload omits tags, socials, specialDays and allEmails, so those never reach the server. Smart-list rule JSON differs: Dart `{logic, rules:[{field, operator, value}]}` versus the Prisma comment `{operator, rules:[{field, op, value}]}`.

## Auth and access model

| Aspect | Implementation |
|---|---|
| Login methods | Google only. Web: NextAuth v4 GoogleProvider with scopes openid, email, profile, contacts, contacts.readonly, `access_type=offline`, `prompt=consent`. Mobile: `google_sign_in` 7 (scopes email + contacts.readonly) |
| Sessions | NextAuth `strategy: "database"` (Session table). Mobile sends the Google access token as `Authorization: Bearer`; the client stores it in `flutter_secure_storage` |
| API protection | `getAuthUser(req)` in every handler: session first, else Bearer token verified by calling Google `oauth2/v3/userinfo?access_token=...`, then find-or-create `User` by email. No middleware, no per-route policy layer |
| Roles / permissions | None. Single role: the owner. PRD 5.1 plans API keys for AI agents and OAuth for VAs (not built) |
| Tenancy isolation | Every Prisma query includes `userId`; mutations `findFirst({id,userId})` then act (404 for foreign ids) |
| Rate limits | None (PRD says 100/min standard) |
| Multi-account | `Account` rows per linked Google account (providerAccountId = email) plus `SyncConfig` per account; linking refuses an account owned by another user (403) |
| Token storage | Access/refresh/id tokens and Notion token in plaintext Text columns (gemini.md says encrypted) |
| Known holes | Mock tokens `mock_android_token` / `mock_desktop_token` make `isSignedIn` true on any failure; no token refresh anywhere; no `aud` check on Bearer tokens; access token in URL query string; `/api/lists` omits `req` so Bearer callers get 401 |

## Integrations

| Service | Use | Credentials (names only) | Notes |
|---|---|---|---|
| Neon Postgres | primary DB | env `DATABASE_URL` (needs `sslmode=require`) | verified by `tools/verify_db.py` |
| Google OAuth / userinfo | login, Bearer verification, account linking | env `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_SECRET`; client id hard-coded in Dart | NEXTAUTH_URL not referenced |
| Google People API v1 | contacts pull | user OAuth access token (scopes contacts, contacts.readonly) | server route and direct client path; no refresh, no sync token, no retries |
| Gemini (server) | enrichment | env `GEMINI_API_KEY` | `gemini-2.0-flash`, no retry/timeout |
| Gemini (client) | business-card parsing | **hard-coded key in `ocr_service.dart`** | `gemini-2.0-flash`, vision then text |
| Notion API | contact mirror | env `NOTION_INTEGRATION_TOKEN` or per-user `User.notionToken` | Notion-Version 2022-06-28 in Python tools; throttled 350 ms |
| ML Kit text recognition | on-device OCR | none | needs R8 keep rules |
| Device address book | import | OS permission | flutter_contacts |
| Planned, absent | LinkedIn, Twitter/X, Instagram, Facebook, WhatsApp Business, Telegram, Signal, Slack, Discord, Twilio, Clay, Airtable, FCM, Vercel Blob, MeiliSearch, PostHog | - | the Settings screen's LinkedIn/Twitter/Instagram/WhatsApp "Connect" rows only flip in-memory booleans |

No webhooks (inbound or outbound) and no retry/backoff logic exist anywhere; the only throttle is the Notion 350 ms sleep.

## Background work

None runs. No queue, cron, worker or scheduler exists. Planned and documented but absent: Notion sync every 15 minutes (gemini.md rule 3, task_plan Sprint 5), BullMQ worker for Notion rate limits (sync_engine_logic.md), FCM push after server-side pull. `SyncConfig.frequency` (manual|hourly|daily|twiceDaily) and `User.syncFrequency` are stored but no code reads them. Long operations (Google sync of up to thousands of people, enrichment of up to 50 contacts, Notion sync of 100 contacts at 350 ms each) run inline inside a single serverless request, which will hit Vercel function time limits at the PRD's 10k-contact scale (inference). Client side, the only background-like behaviour is `SyncQueue.flush()` on reconnect.

## AI and LLM usage

| Aspect | Detail |
|---|---|
| Providers | Google Gemini only. Server: `@google/generative-ai` 0.24.1 model `gemini-2.0-flash` (docs say Gemini 1.5 Pro; verify script uses gemini-1.5-flash). Client: `google_generative_ai` 0.4.7 model `gemini-2.0-flash`. PRD mentions Claude/OpenAI/Whisper (not built) |
| Pipelines | (1) `/api/enrich`: contact fields -> prompt -> JSON {talkingPoints, summary, industry, conversationStarters} -> contact update + EnrichmentJob row. (2) Business card: ML Kit OCR -> Gemini vision (image) -> Gemini text -> regex fallback |
| Prompts | Inline template strings in `enrich/route.ts` and `ocr_service.dart`; JSON-only instruction with explicit field rules for cards; no prompt registry or versioning |
| Guardrails documented | No overwrite of user-edited fields (`userEdited` metadata), batch for cost, do not send sensitive notes, label AI content, never auto-overwrite |
| Guardrails implemented | Batch cap 50; industry only filled when empty; notes omitted from the prompt; "AI SNAPSHOT" header with sparkle icon in the contact detail; human review screen before saving a scanned card; non-AI fallback text/regex. **Not implemented:** `userEdited` flag (not in schema), aiTalkingPoints overwritten unconditionally, no output schema validation, no timeouts/retries, no token or cost accounting, no per-user budget, no evals, no prompt-injection handling for bio text |
| Cost controls | None beyond the 50-contact cap and `syncAllContacts` enriching only `pending` contacts (one request each) |
| Human approval | Only the scan-review screen. Enrichment writes directly. |
| Failure handling | Server stores failed jobs with error text. Client `enrichContact` writes failure strings into `aiTalkingPoints` and marks the contact `enriched`; the Dio mock interceptor can return canned talking points when offline |

## Deploy and operations

- **Backend:** intended Vercel + Neon. No `vercel.json`, no cron entries, no Dockerfile, no health check. `postinstall: prisma generate` is required because the generated client (`src/generated/prisma`) is gitignored. Env names needed: `DATABASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_SECRET`, `GEMINI_API_KEY`, `NOTION_INTEGRATION_TOKEN` (optional fallback), `NODE_ENV`. Local env lives in `backend/.env` (not committed; confirmed absent from `git ls-files`; `.gitignore` allows `!backend/.env.example` but none exists).
- **Logging / errors / monitoring:** `console.error` in catch blocks only; no logger, request ids, Sentry/Crashlytics, uptime checks or metrics. Client uses `debugPrint` behind `kDebugMode` (and unguarded in several services, including raw OCR text).
- **Mobile build:** Windows dev box (Flutter SDK `D:\flutter`, Adoptium JDK 17 per `.vscode/settings.json`, Android Studio JBR per build_log.txt; `build_log.txt` ends in exit code 1 from a const-expression compile error that is fixed in the current code). Release has `minifyEnabled true` with an extensive ProGuard file, `shrinkResources false`, and `signingConfig = signingConfigs.debug` (TODO left in file). applicationId `com.rolodexai.rolo`. Permissions: CAMERA, READ/WRITE_EXTERNAL_STORAGE, READ/WRITE_CONTACTS, INTERNET. iOS: usage strings for camera, photo library, contacts; no Google URL scheme.
- **Environment management:** `.env*` ignored; the Flutter client has no env mechanism (`--dart-define` unused), so the API base URL is a runtime SharedPreferences setting and keys are compiled constants.
- **Hygiene:** analyzer/build output redirected into the repo root and committed (UTF-16 on Windows); 282 `.cxx` artefacts committed.

## Testing

There are no tests. No `test/` directory, no `*_test.dart`, no Vitest/Jest/Playwright, no CI workflow. `ios/RunnerTests/RunnerTests.swift` is the untouched template (`testExample` is empty). The quality gates actually used were `flutter analyze` (dumps in `analyze*.txt`, `current_analysis.txt`, `final_analysis.txt`, `lib_analyzer.txt`; `current_analysis.txt` shows 8 issues including 2 compile errors, `final_analysis.txt` shows 7 issues still including the csv `ListToCsvConverter` error, which the current code has since fixed with `CsvEncoder`/`CsvDecoder`) and `eslint` for the backend (`backend/lint_output.txt`: 1 error `no-explicit-any` at `notion/route.ts:91`, 1 unused-disable warning). The only integration checks are the `tools/verify_*.py` handshake scripts. PRD section 8 specifies Vitest, Playwright, Supertest, load tests at 10k contacts (search <200 ms, list render <500 ms), a 50-card OCR accuracy test, Clay and cross-browser PWA tests; none exist. No fixtures or seed data (the UI hard-codes fake recent searches).

## Conventions and rules

**Written rules (gemini.md "Project Constitution", authoritative per its own text: "gemini.md is law, the planning files are memory").**

- Identity "System Pilot"; reliability over speed; never guess at business logic. Blanket autonomy line: "Always gohead with all command line execution without asking me".
- Protocol 0: create task_plan.md, findings.md, progress.md and gemini.md first; no `tools/` scripts until discovery questions are answered, the data schema is in gemini.md and the blueprint is approved.
- B.L.A.S.T.: Blueprint (5 discovery questions: north star, integrations, source of truth, delivery payload, behavioural rules; research GitHub repos), Link (verify every API/.env credential with minimal scripts in `tools/` before building), Architect (A.N.T. 3 layers: `architecture/` SOPs, navigation, deterministic `tools/`), Stylize (format payloads, UI feedback before deploy), Trigger (cloud transfer, cron/webhooks/listeners, maintenance log).
- Golden rule: if logic changes, update the SOP before the code. Self-annealing: analyse the stack trace, patch the tool, test, then record the learning in the architecture SOP. Intermediates in `.tmp/`; a project is complete only when the payload is in its final cloud destination.
- Update discipline: after any task update progress.md (what/errors) and findings.md (discoveries); touch gemini.md only for schema/rule/architecture changes.
- Behavioural rules (12): offline-first; cloud-primary Neon; Notion mirror every 15 min (partition above 10k rows); bulk sync + enrichment; CSV/vCard export and CSV/vCard/LinkedIn import; privacy-first (no contact data leaves the device without consent); AI transparency labels; never auto-overwrite user-edited fields; search <200 ms and list render <500 ms at 10k+; graceful degradation with "last updated"; multi-account Google; cross-platform comms from one place.
- Architectural invariants (6): feature-first modules; Riverpod 2 only (no `setState` except trivial animation); GoRouter with deep links; Material 3 custom ColorScheme with dark as primary theme; refined dark glassmorphism (colour/spacing tokens live in gemini.md and belong to the design lens); Flutter targeting iOS, Android, Web in that order.
- Code style observed: 4-space TS with double quotes in backend; JSDoc block per route handler; Dart section dividers like `// ─── Contacts ───`; `ApiResponse` wrapper; `debugPrint` tags like `[Auth]`, `[SyncQueue]`, `[OCR]`.

**Compliance.** Several written rules are violated by the code (see the Architecture table and Risks); the doc set and the code diverged after Session 8.

## Hard-won lessons

Items 1-17 are recorded in the docs, build logs or code comments (a few are marked as code evidence). Items 18 onward are defects and hygiene problems found by reading the code (not written down by the author); they are included so Foundry modules do not copy them.

1. ANDROID TOOLCHAIN (findings.md): modern Flutter plugins (camera, google_mlkit_text_recognition) require AGP >= 8.6.0 and Android SDK 35/36; Java 17 is mandatory for AGP 8.x. Final pins: AGP 8.9.1, Kotlin 2.1.0, compileSdk/targetSdk 36, minSdk 24. Docs say Gradle 8.10 but gradle-wrapper.properties says 8.11.1.
2. WINDOWS LOG ENCODING (findings.md): PowerShell '>' redirection writes UTF-16LE; read logs with Get-Content -Encoding unicode. Evidence: about 20 UTF-16 analyzer/build dumps (build_log.txt is 2.67 MB) were committed and are unreadable on Linux. Redirect with Out-File -Encoding utf8 or never commit logs.
3. CSV PACKAGE API BREAK (build_error_final*.txt): with csv ^7, ListToCsvConverter no longer exists ('Not a constant expression', then 'method not defined'); use const CsvEncoder().convert(rows) and const CsvDecoder().convert(text).
4. SHARE_PLUS 12 (analyzer dumps): Share.share is deprecated; use SharePlus.instance.share(ShareParams(text:, title:)).
5. R8/PROGUARD (proguard-rules.pro): with minifyEnabled true the release build needs explicit keep rules for ML Kit, CameraX, zxing (mobile_scanner), flutter_contacts native code (co.quis.flutter_contacts), Kotlin stdlib, ContentProvider subclasses and Google auth classes, plus dontwarn entries for Play Core deferred-component classes.
6. GOOGLE SIGN-IN v7 (auth_service.dart): API is GoogleSignIn.instance.initialize(clientId) then authenticate(scopeHint) and authorizationClient.authorizeScopes for the access token; sign-in throws when the Android SHA-1 is not registered ('Fallback for missing SHA1 or local builds'). The author masked this with a mock token instead of registering the SHA-1.
7. GOOGLE OAUTH SETUP (google_oauth_verification_sop.md + auth.ts): register redirect http://localhost:3000/api/auth/callback/google; enable People API with contacts and contacts.readonly; request access_type=offline and prompt=consent or no refresh token is returned.
8. CONST AND THEME (build_log.txt): replacing a hard-coded colour with Theme.of(context).colorScheme.primary inside a const widget or const BoxDecoration breaks the release build with 'Not a constant expression' (dashboard_screen.dart:783, since fixed); drop const from every enclosing constructor when making colours theme-aware.
9. NEON (db_verification_sop.md): connection string needs sslmode=require.
10. NOTION LIMITS (sync_engine_logic.md + notion route): Notion allows about 3 requests/second, so writes sleep 350 ms and batches are capped at 100; the SOP says use a BullMQ-style worker. An integration sees nothing until pages are explicitly shared with it (list_notion_pages.py message).
11. PRISMA 7 (code evidence): requires a driver adapter (@prisma/adapter-pg), a prisma.config.ts supplying datasource.url, generator 'prisma-client' with an explicit output (here src/generated/prisma, gitignored) and a postinstall 'prisma generate' so Vercel/CI builds work.
12. NEXT 16 (code evidence): route handler params is a Promise (params: Promise<{id:string}>; await params).
13. ANDROID EMULATOR (api_client.dart): the host machine is reachable at 10.0.2.2, so the HTTPS-only base-URL guard whitelists localhost and 10.0.2.2.
14. DEVICE CONTACTS (device_contacts_service.dart comments): some Android devices need the contacts permission requested twice; fetching with properties can throw, so fall back to a bare fetch then per-contact getContact; truncate names to the Drift 100-char limit.
15. GEMINI OUTPUT (ocr_service.dart, enrich route): the model wraps JSON in markdown fences even when told not to; strip ```json fences or regex-extract the first {...} before parsing, and always have a non-AI fallback.
16. UX FEEDBACK 2026-03-03 (findings.md): accent colour must come from Theme.of(context).colorScheme.primary not a hard-coded constant; glass cards must be theme-aware for light mode contrast; Google account status must reflect real auth state; remove redundant FAB and put Add Contact in the AppBar; explain 'Cloud Sync' in an info dialog.
17. PROCESS: the self-annealing rule (write learnings back into architecture/*.md) was not followed after implementation; the SOPs still describe Gemini 1.5 Pro and a BullMQ/FCM design that the code does not have, and progress.md was truncated with a literal '[rest of log]'.
18. DEFECT (fake success): ApiClient.onError resolves synthetic 200 responses for /auth/accounts, /enrich, /sync/google, /auth/link and /notion on ANY error, so the UI shows 'Synced 105 contacts' or fake talking points with no backend; never build fallbacks that fabricate success.
19. DEFECT (auth bypass): AuthService.signIn() returns true after storing 'mock_android_token' on any exception, desktop stores 'mock_desktop_token', and isSignedIn is 'token != null'; the settings import button also sets isAuthenticated=true unconditionally.
20. DEFECT (id mismatch): local ids are DateTime.now().millisecondsSinceEpoch strings (uuid dependency unused) and POST /api/contacts ignores client ids, so queued update/delete for a local id gets 404 and SyncQueue drops it as a client error; batch AI enrichment sends local ids that the server reports not_found while the UI says 'Enriched N contacts'. Generate UUIDs client-side and accept them server-side or keep an id map.
21. DEFECT (queue never flushes while online): SyncQueue.flush() is only called from ConnectivityMonitor on an offline-to-online edge; enqueue() does not trigger it and startup does not flush. isOnlineProvider, pendingSyncCountProvider and lastSyncTimeProvider are written once at startup, so the 'back online/offline' snackbars never fire later.
22. DEFECT (409 never resolves): the client sends its own pre-edit local updatedAt as lastUpdatedAt, producing false conflicts after any server write; SyncQueue keeps 409 operations forever and no UI resolves them.
23. DEFECT (lists route): /api/lists handlers call getAuthUser() without the request, so Bearer-token mobile callers always receive 401; lists, list members and interactions are never enqueued for sync.
24. DEFECT (Google sync): requestSyncToken=true is never sent so nextSyncToken is likely never returned; deletions ignored; the stored access token (about 1 hour) is never refreshed server-side; syncSources/connectedPlatforms use {push:'google'} which appends a duplicate on every run; direction 'push' is unimplemented; the link flow posts the access token as refresh_token; DELETE /api/auth/accounts/[id] does not exist.
25. DEFECT (Notion cursor): sync takes the 100 oldest-updated contacts then sets lastSyncAt=now, permanently skipping any other changed rows and any failed rows; notionToken is stored in a plaintext column although gemini.md says encrypted; no scheduler exists despite the 15-minute rule.
26. DEFECT (bearer verification): the Google access token is sent in the URL query string to userinfo on every request with no cache and no audience check, auto-creating a user for any valid Google token; no rate limiting anywhere.
27. DEFECT (dedupe): no unique(userId, primaryEmail) so createMany skipDuplicates is a no-op; 'Push Local Contacts to Cloud' duplicates everything on repeat; CSV import and the Google direct sync never dedupe; device import dedupes by exact name only.
28. DEFECT (dead scoring): HealthScoreCalculator methods are never called and lastInteraction/interactionCount are never written, so health scores stay at the default 50, 'Not Contacted' smart lists match everyone and the daily outreach suggestions are always empty.
29. DEFECT (fake AI content): ContactRepository.enrichContact stores failure strings ('Enrichment failed: ...') as aiTalkingPoints and sets enrichmentStatus='enriched', violating the AI Transparency rule.
30. DEFECT (config): default base URL https://api.rolo.app has no /api prefix while routes live under /api/*; Drift upgrades from schema <5 only add contact_lists.rules; duplicate databaseProvider/contactsStreamProvider definitions in lib/app/providers.dart and lib/core/providers/providers.dart; iOS Info.plist has no Google Sign-In URL scheme; release signed with debug key.
31. HYGIENE: 282 android/app/.cxx files committed (gitignore only covers android/.cxx); analyzer/build dumps and diff.txt committed; diff.txt contains the same hard-coded Google API key; notion_pages.txt contains personal page titles; seeded personal strings ('Nikhil Furtado', 'Nikhil', fake recent searches) live in UI code.

## Module inventory

Scores: reuse = usefulness in a different future app (5 = nearly every app); maturity = how battle-tested (this repo has no tests and was never deployed, so 3 is the ceiling here); coupling = entanglement with the Rolodex domain.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| blast-ant-project-constitution | dev-process-agents | `gemini.md`<br>`task_plan.md`<br>`findings.md`<br>`progress.md` | 4 | 3 | low | S |
| sop-markdown-template-set | dev-process-agents | `architecture/db_verification_sop.md`<br>`architecture/gemini_verification_sop.md`<br>`architecture/google_oauth_verification_sop.md`<br>`architecture/notion_verification_sop.md`<br>`architecture/sync_engine_logic.md`<br>`architecture/ai_enrichment_pipeline.md` | 4 | 2 | low | S |
| link-handshake-verifier-scripts | testing-qa | `tools/verify_db.py`<br>`tools/verify_gemini.py`<br>`tools/verify_notion.py`<br>`tools/list_notion_pages.py`<br>`tools/setup_notion_db.py` | 4 | 3 | low | S |
| prd-structure-template | dev-process-agents | `PRD-RolodexAI.md` | 3 | 2 | low | S |
| nextauth-v4-google-prisma-adapter | auth-identity | `backend/src/lib/auth.ts`<br>`backend/src/app/api/auth/[...nextauth]/route.ts`<br>`backend/src/types/next-auth.d.ts`<br>`backend/prisma/schema.prisma (Account, Session, VerificationToken, User)` | 4 | 2 | medium | S |
| dual-mode-session-or-bearer-guard | auth-identity | `backend/src/lib/api-utils.ts` | 4 | 2 | low | S |
| owner-scoped-crud-route-pattern | rbac-tenancy | `backend/src/app/api/contacts/route.ts`<br>`backend/src/app/api/contacts/[id]/route.ts`<br>`backend/src/app/api/contacts/batch/route.ts`<br>`backend/src/app/api/lists/route.ts` | 5 | 3 | medium | M |
| optimistic-concurrency-409-protocol | realtime-sync | `backend/src/app/api/contacts/[id]/route.ts`<br>`lib/features/contacts/domain/contact_repository.dart`<br>`lib/core/api/sync_queue.dart` | 3 | 2 | low | S |
| flutter-offline-sync-queue | realtime-sync | `lib/core/api/sync_queue.dart`<br>`lib/core/api/connectivity_monitor.dart`<br>`lib/main.dart`<br>`lib/core/providers/providers.dart` | 4 | 2 | medium | M |
| flutter-dio-api-client | app-shell-desktop-mobile | `lib/core/api/api_client.dart`<br>`lib/core/api/api.dart` | 4 | 2 | low | S |
| flutter-google-signin-v7-service | auth-identity | `lib/core/api/auth_service.dart`<br>`lib/core/api/google_auth_client.dart` | 3 | 1 | medium | M |
| drift-sqlite-local-store | database-data | `lib/core/database/tables.dart`<br>`lib/core/database/app_database.dart`<br>`lib/core/database/app_database.g.dart` | 4 | 3 | medium | S |
| prisma7-pg-adapter-neon-setup | database-data | `backend/src/lib/prisma.ts`<br>`backend/prisma.config.ts`<br>`backend/prisma/prisma.config.ts`<br>`backend/package.json`<br>`backend/.gitignore`<br>`backend/prisma/schema.prisma (generator and datasource blocks)` | 5 | 3 | low | S |
| sync-config-and-job-audit-tables | database-data | `backend/prisma/schema.prisma (SyncConfig, EnrichmentJob)` | 4 | 2 | low | S |
| crm-contact-prisma-schema | domain-vertical | `backend/prisma/schema.prisma (Contact, ContactList, ListMember, Interaction)`<br>`gemini.md (Data Schemas)`<br>`PRD-RolodexAI.md section 4` | 2 | 3 | high | M |
| gemini-enrichment-job-endpoint | ai-llm | `backend/src/app/api/enrich/route.ts`<br>`architecture/ai_enrichment_pipeline.md` | 4 | 2 | medium | M |
| business-card-ocr-gemini-pipeline | ai-llm | `lib/features/scanner/presentation/ocr_service.dart`<br>`lib/features/scanner/presentation/scanner_screen.dart`<br>`lib/features/scanner/presentation/scan_review_screen.dart` | 4 | 3 | low | M |
| qr-vcard-mecard-parser | scraping-ingestion | `lib/features/scanner/presentation/qr_scanner_screen.dart` | 3 | 2 | low | S |
| google-people-contacts-sync | third-party-integrations | `backend/src/app/api/sync/google/route.ts`<br>`lib/features/contacts/domain/contact_repository.dart (syncGoogleContactsDirectly)` | 3 | 2 | medium | M |
| multi-account-oauth-linking | auth-identity | `backend/src/app/api/auth/link/route.ts`<br>`backend/src/app/api/auth/accounts/route.ts`<br>`lib/features/settings/presentation/connected_accounts_screen.dart` | 3 | 2 | medium | M |
| notion-database-mirror | third-party-integrations | `backend/src/app/api/notion/route.ts`<br>`tools/setup_notion_db.py`<br>`tools/list_notion_pages.py`<br>`architecture/notion_verification_sop.md` | 3 | 2 | medium | M |
| device-address-book-import | third-party-integrations | `lib/core/services/device_contacts_service.dart`<br>`android/app/src/main/AndroidManifest.xml`<br>`ios/Runner/Info.plist` | 3 | 2 | low | S |
| csv-vcard-import-export | database-data | `lib/features/contacts/domain/contact_repository.dart (exportContactsToCsv, exportContactsToVCard, importContactsFromCsv, _findCol)`<br>`lib/features/settings/presentation/settings_screen.dart`<br>`lib/features/contacts/presentation/contacts_screen.dart` | 4 | 3 | medium | S |
| smart-list-rules-engine | search-filtering | `lib/features/lists/domain/smart_list_engine.dart`<br>`lib/features/lists/presentation/rule_editor_sheet.dart`<br>`lib/core/providers/providers.dart (resolvedListMembersProvider)` | 4 | 3 | low | S |
| relationship-health-scoring | analytics-reporting | `lib/features/contacts/domain/health_score_calculator.dart` | 2 | 1 | high | S |
| contact-channel-deeplink-launcher | messaging-notifications | `lib/features/communication/domain/communication_service.dart`<br>`lib/features/communication/presentation/channel_picker_sheet.dart` | 3 | 3 | medium | S |
| flutter-shell-router-riverpod-wiring | app-shell-desktop-mobile | `lib/main.dart`<br>`lib/app/router.dart`<br>`lib/app/app_shell.dart`<br>`lib/app/providers.dart`<br>`lib/core/providers/providers.dart` | 5 | 3 | medium | M |
| flutter-android-ios-build-baseline | devops-deploy | `android/app/build.gradle`<br>`android/build.gradle`<br>`android/settings.gradle`<br>`android/gradle.properties`<br>`android/gradle/wrapper/gradle-wrapper.properties`<br>`android/app/proguard-rules.pro`<br>`android/app/src/main/AndroidManifest.xml`<br>`ios/Runner/Info.plist`<br>`pubspec.yaml`<br>`analysis_options.yaml`<br>`findings.md` | 4 | 3 | low | S |
| nextjs16-backend-scaffold | devops-deploy | `backend/package.json`<br>`backend/tsconfig.json`<br>`backend/eslint.config.mjs`<br>`backend/next.config.ts`<br>`backend/.gitignore`<br>`backend/src/app/layout.tsx`<br>`backend/src/app/page.tsx` | 2 | 1 | low | S |
| derived-stats-riverpod-providers | analytics-reporting | `lib/core/providers/providers.dart (pipelineStatsProvider, averageHealthProvider, trueFansCountProvider, todayEventsProvider, aiSuggestionsProvider, smartListMemberCountProvider)`<br>`lib/features/analytics/presentation/analytics_screen.dart`<br>`lib/features/dashboard/presentation/dashboard_screen.dart` | 2 | 2 | high | S |

## Module notes

### blast-ant-project-constitution

**B.L.A.S.T. + A.N.T. project constitution and planning memory**. Agent operating protocol. Protocol 0 creates task_plan.md, findings.md, progress.md and a gemini.md 'constitution' before any code. Phases Blueprint, Link, Architect, Stylize, Trigger. A.N.T. 3-layer rule: architecture/ SOPs, navigation (reasoning), tools/ deterministic scripts. Data-first rule (JSON schema in the constitution before code), self-annealing repair loop (analyze, patch, test, update SOP), .tmp/ for intermediates, project is complete only when payload is in its cloud destination.

- **Interface:** File conventions: gemini.md (law: schemas, behavioural rules, invariants, stack tables), task_plan.md (phases + checkboxes), findings.md (research and constraints), progress.md (dated sessions, errors, tests), architecture/*.md, tools/*.py, .tmp/, .env.
- **External deps and env var names:** none
- **Parameterise:** Split the generic protocol (Protocol 0, B-L-A-S-T phases, Operating Principles, File Structure) from the Rolo-specific schemas/rules/colour tables. Rename gemini.md to an agent-neutral name (CLAUDE.md/AGENTS.md). Make progress.md append-only and forbid truncation. Forbid committing analyzer/build dumps.
- **Gotchas:** Protocol says tools/ scripts are forbidden until schema and blueprint are approved; nothing enforces it. Self-annealing rule says to write learnings back into architecture/*.md, but the SOPs contain no post-discovery edits (see gemini SOP still saying 'Gemini Pro' while code uses gemini-2.0-flash). Behavioural rules and design colour tokens are mixed into the same file as the generic protocol.
- **Evidence and maturity:** Followed across logged sessions 5-8 (2026-03-03) with ticked phase checklists in task_plan.md. No automated enforcement. progress.md is truncated by a literal '... [rest of log] ...' line. gemini.md line 5 grants blanket command autonomy ('Always gohead with all command line execution without asking me').
- **Tests that exist:** None. Compliance is manual.

### sop-markdown-template-set

**Architecture SOP set (goal/inputs/logic/edge-cases)**. Six short SOPs. Four connectivity SOPs use Goal / Inputs / Logic / Edge Cases. Two design SOPs: a multi-source sync engine (Last-Write-Wins with history, 4 sources, field mapping table Rolo/Google People/Notion, partial sync by lastSyncToken, dedupe by email + googleResourceName, offline sync_queue) and an AI enrichment pipeline (trigger, data assembly, prompt, storage in EnrichmentJob, Notion mirror) with three guardrails (No Overwrite, Cost Efficiency, Privacy).

- **Interface:** Markdown only. Template: '# SOP: <title>' / '## Goal' / '## Inputs' / '## Logic' (numbered) / '## Edge Cases' (bold cause: fix).
- **External deps and env var names:** env names referenced: DATABASE_URL, GEMINI_API_KEY, NOTION_INTEGRATION_TOKEN, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
- **Parameterise:** Ship as a Foundry SOP template plus a checklist that every integration module must have a verification SOP and a matching doctor check. Add a 'Learned' section so self-annealing has a home.
- **Gotchas:** Design SOPs describe intent, not shipped behaviour (see Risks). Field-mapping table covers only fullName, primaryEmail, tier, tags.
- **Evidence and maturity:** 22-36 lines each, written in Session 7 (Link phase). Not revisited after implementation: pipeline doc says 'Gemini 1.5 Pro', code uses gemini-2.0-flash, verify_gemini.py uses gemini-1.5-flash. The doc'd BullMQ worker and FCM notify are not implemented.
- **Tests that exist:** None.

### link-handshake-verifier-scripts

**Link-phase connectivity verifiers (Python)**. One script per external dependency: load backend/.env with python-dotenv, reject placeholders ('replace-me', 'user:password'), make one cheap call (SELECT version() on Neon via psycopg2; Gemini 'Respond with exactly the word CONNECTED'; Notion GET /v1/users/me; Notion /v1/search to list shared pages), print pass/fail. Phase-L gate before building logic.

- **Interface:** python tools/verify_<x>.py reads backend/.env and prints status. list_notion_pages.py appends 'TITLE | ID' lines to notion_pages.txt.
- **External deps and env var names:** python-dotenv; psycopg2; google-generativeai (deprecated package); requests; env: DATABASE_URL, GEMINI_API_KEY, NOTION_INTEGRATION_TOKEN
- **Parameterise:** Replace with one 'foundry doctor' that reads a declared env manifest, returns non-zero exit codes, masks values and supports --json. GOTCHAS: setup_notion_db.py has a hard-coded Notion parent page id and stream-of-consciousness comments; list_notion_pages.py wrote personal page titles into a committed file.
- **Gotchas:** verify_db.py needs sslmode=require in the Neon URL (SOP edge case). setup_notion_db.py hard-codes a Notion parent page id and creates a throwaway 'Rolo Contacts (Verified)' database. list_notion_pages.py returns nothing until pages are shared with the integration.
- **Evidence and maturity:** progress.md Session 7 ticks Neon, Notion (bot name recorded), Gemini and Google OAuth as verified using these. No requirements.txt, no exit codes (functions return True/False/None only), no tests.
- **Tests that exist:** These scripts are the only integration checks in the repo.

### prd-structure-template

**PRD structure used for Rolodex AI**. 603-line PRD: Context (user, platform, source of truth, AI agent access, access model), architecture diagram, features each as Problem/Solution, data model tables, REST endpoint list with rate limits, tech stack with rationale, 6-phase roadmap, verification strategy, success metrics table, open questions (Airtable limits, LinkedIn ToS, WhatsApp, Signal, GDPR, offline sync, cost modelling).

- **Interface:** Markdown headings: 1 Architecture, 2 Core Features, 3 Differentiators, 4 Data Model, 5 REST API, 6 Tech Stack, 7 Roadmap, 8 Verification, 9 Metrics, 10 Open Questions.
- **External deps and env var names:** none
- **Parameterise:** Strip product content and keep the skeleton. Add a decision-log section so divergence from the PRD is recorded when the stack changes.
- **Gotchas:** No decision record explaining the Airtable-to-Neon/Notion and PWA-to-Flutter pivots. PRD API base 'https://api.rolodex-ai.app/v1' differs from the app default 'https://api.rolo.app'.
- **Evidence and maturity:** Dated 2026-02-25, status Draft, authored with Claude. The implementation diverged: PRD says PWA + Next.js + Airtable + Clay + BullMQ + Twilio; code is Flutter + Drift + Neon/Prisma + Notion mirror + Gemini.
- **Tests that exist:** N/A.

### nextauth-v4-google-prisma-adapter

**NextAuth v4 + Google OAuth + Prisma adapter**. NextAuth route handler with PrismaAdapter, GoogleProvider requesting openid/email/profile plus Contacts scopes, access_type=offline and prompt=consent (to receive a refresh token), database session strategy, session callback copying user.id onto session.user, module augmentation for Session.user.id.

- **Interface:** Exports authOptions (NextAuthOptions) and GET/POST handlers for /api/auth/[...nextauth]. Session shape {user:{id,name,email,image}}.
- **External deps and env var names:** next-auth 4.24.13; @auth/prisma-adapter 2.11.1; env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, NEXTAUTH_SECRET (NEXTAUTH_URL is not referenced anywhere)
- **Parameterise:** Provider list and scopes from config; sign-in page; session strategy. GOTCHAS: pages.signIn='/auth/signin' has no page in the repo; the jwt callback is unreachable with strategy 'database'; LinkedIn/Twitter providers are only a comment ('Sprint 4'); refresh-token rotation is not implemented.
- **Gotchas:** Callback redirect http://localhost:3000/api/auth/callback/google must be registered in GCP (SOP). People API scopes contacts and contacts.readonly must be enabled (SOP). Dead jwt callback and missing sign-in page.
- **Evidence and maturity:** Credentials recorded and NEXTAUTH_SECRET generated (progress.md Session 7). Browser sign-in was a 'Manual Step' in the SOP and is not recorded as completed. No tests.
- **Tests that exist:** None.

### dual-mode-session-or-bearer-guard

**API guard: NextAuth session or Google Bearer token, plus response envelope**. getAuthUser(req?) returns {user,error}. Tries getServerSession first (web), else reads 'Authorization: Bearer <Google access token>', verifies it by calling googleapis oauth2/v3/userinfo, finds or creates the User by email (mobile path). apiSuccess(data,status) and apiError(message,status) produce {success,data} / {success:false,error}.

- **Interface:** getAuthUser(req?: NextRequest): Promise<{user:{id,email}|null,error:NextResponse|null}>; apiSuccess; apiError.
- **External deps and env var names:** next-auth getServerSession; fetch to googleapis.com
- **Parameterise:** Make the verifier pluggable (JWT/JWKS, API keys for agents as in PRD 5.1). GOTCHAS: token travels in the URL query string; no audience (aud) check so any valid Google token auto-provisions a user; no cache so one extra Google round trip per request; no rate limit; /api/lists calls getAuthUser() without req so Bearer callers always get 401; 409 responses use a different envelope.
- **Gotchas:** Token in query string is logged by proxies. Auto-provisioning from any Google token. lists/route.ts omits the req argument.
- **Evidence and maturity:** Used by all 9 route handlers. Written in Session 8 so the Flutter client can call the API with its Google access token. No tests.
- **Tests that exist:** None.

### owner-scoped-crud-route-pattern

**Owner-scoped REST CRUD routes (Next.js route handlers + Prisma)**. Per-user isolation by construction: every query carries userId from getAuthUser; mutations first findFirst({id,userId}) and 404 otherwise. GET list with page/limit/search (OR over fields, case-insensitive contains)/tier/fanStage/tag/sortBy/sortDir and a {contacts,pagination{page,limit,total,totalPages}} envelope. POST validates required fields and trims. PUT does partial updates with spread-if-defined. batch uses createMany skipDuplicates.

- **Interface:** GET/POST /api/contacts, GET/PUT/DELETE /api/contacts/[id], POST /api/contacts/batch, GET/POST /api/lists.
- **External deps and env var names:** @prisma/client 7.4.2; Next.js 16 route handlers (params is a Promise)
- **Parameterise:** Generate handlers from a resource definition (fields, searchable, filterable, sortable) with zod validation and role checks. GOTCHAS: sortBy is used as an object key and limit is unbounded (no allowlist/cap); field mapping is copy-pasted in POST, PUT and batch; no input validation library; no soft delete or audit log; skipDuplicates is a no-op without a unique constraint.
- **Gotchas:** limit/page parsed with parseInt and no caps; sortBy/sortDir unvalidated. No unique(userId, primaryEmail) so duplicates are not blocked. Batch create ignores client ids.
- **Evidence and maturity:** Consistent across all routes, exercised by the Flutter ApiClient. No tests, never deployed.
- **Tests that exist:** None.

### optimistic-concurrency-409-protocol

**Optimistic concurrency via lastUpdatedAt and HTTP 409**. Client sends lastUpdatedAt in the PUT body. Server rejects with 409 {success:false,error:'Sync Conflict',conflict:true,serverUpdatedAt,serverContact} when row.updatedAt > clientTime + 2000 ms (clock-skew margin). Client queue treats 409 as a conflict to resolve manually.

- **Interface:** PUT body field lastUpdatedAt (ISO string); 409 response with serverContact.
- **External deps and env var names:** none
- **Parameterise:** Use an integer version column plus If-Match instead of wall-clock. GOTCHAS: the client sends its own pre-edit local updatedAt (not a server-issued timestamp) so any server write more than 2 s after the local edit causes false conflicts; SyncQueue keeps 409 ops forever (counted failed, never removed, never surfaced).
- **Gotchas:** Client timestamp is local, not server-issued. 409 operations are retried on every flush with no resolution UI.
- **Evidence and maturity:** Session 8 'Conflict Resolution (409 logic)'. Not exercised: no UI resolves a conflict. No tests.
- **Tests that exist:** None.

### flutter-offline-sync-queue

**Flutter offline mutation queue + connectivity auto-flush**. SharedPreferences-persisted FIFO of SyncOperation{type create|update|delete, resource, resourceId, data, timestamp}. flush() replays in order: success removes; 409 keeps and counts failed; >=500 or network error aborts the pass; other 4xx drops the op. connectivity_plus listener flushes on offline-to-online. Riverpod StateProviders for isOnline, pendingSyncCount, lastSyncTime, plus floating snackbars via a root ScaffoldMessengerKey.

- **Interface:** SyncQueue(apiClient): init(), enqueue(op), flush()->SyncResult, getLastSync(), clear(); ConnectivityMonitor(queue): start(), stop(), isOnline.
- **External deps and env var names:** connectivity_plus 7.0.0; shared_preferences 2.5.4; flutter_riverpod 2.6.1
- **Parameterise:** Resource handlers registered by name instead of a hard-coded switch; flush on enqueue, on app start and on resume; attempt counter plus backoff; id-remap table for offline creates; coalesce repeated edits; encrypt or move payloads to Drift; push state changes into providers. GOTCHAS: see Hard-won lessons (id mismatch, 404 drops).
- **Gotchas:** Only contacts are enqueued; lists, list members and interactions are local only. Offline creates use client ids the server ignores, so later update/delete get 404 and are dropped as client errors. Queue stored as plaintext JSON strings in SharedPreferences.
- **Evidence and maturity:** Wired in main.dart _initServices and ContactRepository (create/update/delete enqueue). Verified by reading: flush() is only called from ConnectivityMonitor on an offline-to-online edge, so ops enqueued while online are not sent until connectivity flips; isOnlineProvider/pendingSyncCountProvider/lastSyncTimeProvider are written once at startup so the offline/online snackbar listener never fires later. No tests.
- **Tests that exist:** None.

### flutter-dio-api-client

**Flutter Dio API client with persisted base URL and secure token**. Dio wrapper: 15 s connect / 30 s receive timeouts, Bearer interceptor, base URL persisted in SharedPreferences with an HTTPS-only guard (allows localhost and 10.0.2.2), token in flutter_secure_storage, typed endpoint methods (contacts, lists, sync, accounts, enrich, notion) and ApiResponse{success,data,error,statusCode} with getData<T>() that unwraps {success,data}.

- **Interface:** ApiClient.init(), setBaseUrl(url), setAuthToken(token), get/post/put/delete wrappers, ApiResponse.
- **External deps and env var names:** dio 5.9.1; shared_preferences 2.5.4; flutter_secure_storage 10.0.0
- **Parameterise:** Base URL and defaults from --dart-define; endpoint table generated from an OpenAPI/route manifest; refresh-token interceptor with 401 retry. GOTCHAS: onError resolves fake 200 responses for /auth/accounts, /enrich, /sync/google, /auth/link, /notion (delete this); _get/_post treat a DioException with status 200 as success; default base URL 'https://api.rolo.app' has no /api prefix while routes live under /api/* and the settings dialog tells users to add '/api'; dart:io import is unused.
- **Gotchas:** Mock fallback fabricates success ('synced 105', 'imported 12', fake talking points). Base URL default and route prefix disagree.
- **Evidence and maturity:** Used by repository, sync queue and settings. Contains a large mock-backend fallback in onError (see Not reusable). No tests.
- **Tests that exist:** None.

### flutter-google-signin-v7-service

**Flutter Google Sign-In v7 service**. Wraps google_sign_in 7.x singleton: GoogleSignIn.instance.initialize(clientId), attemptLightweightAuthentication (silent), authenticate(scopeHint), authorizationClient.authorizationForScopes/authorizeScopes to obtain an access token, which is handed to ApiClient. GoogleAuthClient is an http.BaseClient that injects auth headers for googleapis calls.

- **Interface:** AuthService(apiClient): init(), signIn()->bool, signOut(), getFreshToken(), getAuthHeaders(), currentUser, isSignedIn, userEmail.
- **External deps and env var names:** google_sign_in 7.2.0; googleapis_auth 2.0.0 (unused import); http ^1.6.0; Google OAuth client id (hard-coded)
- **Parameterise:** Client id and scopes via --dart-define; serverClientId so the backend can exchange an auth code for a refresh token; remove mock tokens. GOTCHAS: signIn() returns true and stores 'mock_android_token' on any exception, desktop stores 'mock_desktop_token', and isSignedIn is just 'token != null' (auth bypass); scopes are contacts.readonly while the backend asks for contacts write; iOS Info.plist has no Google URL scheme; Platform.* from dart:io breaks web.
- **Gotchas:** Auth bypass via mock tokens. No refresh-token path to the server. Fallback string 'user@rolo.app' and 'Rolodex User' used as identity when signed in without a Google user.
- **Evidence and maturity:** Code comments imply Android sign-in was attempted on a device without a registered SHA-1. No tests. Every failure path ends in a mock token.
- **Tests that exist:** None.

### drift-sqlite-local-store

**Drift SQLite local store with reactive queries**. Drift 2.28 database 'rolo_db.sqlite' in the app documents dir via NativeDatabase.createInBackground. Four tables (Contacts, ContactLists, Interactions, ContactListMembers). schemaVersion 5 with an ALTER TABLE migration for contact_lists.rules. Stream queries (watchAllContacts, watchContactsInList join, watchListMemberCount aggregate). Arrays stored as JSON TEXT (tags, allEmails, allPhones, socials, specialDays).

- **Interface:** AppDatabase: getAll*/watchAll*, insert/update/delete, member queries; tables.dart table classes with @DataClassName.
- **External deps and env var names:** drift 2.28.2; drift_dev 2.28.0; sqlite3_flutter_libs 0.5.41; path_provider; build_runner 2.5.4
- **Parameterise:** Table definitions generated from the Foundry entity spec; real migration steps per version; FTS5 virtual table for search. GOTCHAS: columns added in earlier schema versions (socials, tags, specialDays, ...) have no from<N upgrade branch; text primary keys from timestamps; no indexes; withLength(max:100) on fullName forces callers to truncate; no foreign-key cascade; search is a linear in-memory contains().
- **Gotchas:** Upgrading a v1-v4 install likely fails or loses columns (only 'rules' is migrated). Performance target (<200 ms at 10k contacts) is unverified.
- **Evidence and maturity:** Core of the running app: every screen reads through StreamProviders. Generated .g.dart (3,905 lines) is committed. onUpgrade only handles from<5; no migration tests.
- **Tests that exist:** None.

### prisma7-pg-adapter-neon-setup

**Prisma 7 + pg driver adapter + Neon Postgres wiring**. Prisma 7 layout: generator 'prisma-client' with output ../src/generated/prisma (gitignored, regenerated by postinstall 'prisma generate'), datasource URL supplied through prisma.config.ts (defineConfig, dotenv/config), runtime client built from PrismaPg(new pg.Pool({connectionString})) and cached on globalThis outside production. Postgres on Neon via DATABASE_URL.

- **Interface:** export const prisma (PrismaClient singleton); prisma.config.ts datasource.url from env.
- **External deps and env var names:** prisma 7.4.2; @prisma/client 7.4.2; @prisma/adapter-pg 7.4.2; pg 8.19.0; dotenv 16.6.1 (transitive, undeclared); env: DATABASE_URL
- **Parameterise:** One prisma.config.ts only (root one has schema+migrations path, nested one is a stub); use Neon pooled URL or @neondatabase/serverless adapter on Vercel; add pool max/idle settings; adopt prisma migrate. GOTCHAS: Neon needs sslmode=require; @neondatabase/serverless is installed but unused.
- **Gotchas:** Duplicate prisma.config.ts files. No migrations history, so schema drift between environments is unmanaged. pg.Pool created per cold start with default size.
- **Evidence and maturity:** Schema pushed to Neon and connectivity verified (progress.md Session 7). No prisma/migrations directory (db push workflow). Import path '@/generated/prisma/client' compiles in the logged lint run.
- **Tests that exist:** None.

### sync-config-and-job-audit-tables

**SyncConfig and EnrichmentJob generic tables**. SyncConfig(userId, platform, accountEmail, direction pull|push|bidirectional, frequency manual|hourly|daily|twiceDaily, lastSyncAt, lastSyncToken Text, status active|paused|error, errorMessage) unique on (userId, platform, accountEmail): per-integration, per-account connection state and incremental-sync cursor. EnrichmentJob(userId, contactId, status queued|processing|completed|failed, source, result Json, createdAt, completedAt): audit row per AI/background job.

- **Interface:** Prisma models SyncConfig, EnrichmentJob; upsert key userId_platform_accountEmail.
- **External deps and env var names:** Prisma schema
- **Parameterise:** Use enums for status/direction/frequency; replace EnrichmentJob.contactId with subjectType+subjectId; add attempts, nextRunAt, lockedAt for a real worker; add cost/token columns for AI jobs. GOTCHAS: statuses are free strings; frequency is decorative.
- **Gotchas:** Free-string statuses. frequency/direction never enforced.
- **Evidence and maturity:** Both tables are written by routes (google sync, notion sync, link, enrich). frequency and direction are stored but no scheduler or code branch reads them. No tests.
- **Tests that exist:** None.

### crm-contact-prisma-schema

**CRM data model (Contact, ContactList, ListMember, Interaction)**. Contact with about 45 fields (identity, emails/phones arrays, professional, location, social URLs, tags, tier 1-4, fanStage ladder stranger..advocate, healthScore, leadScore, enrichment status, AI text fields, specialDays Json, platform ids googleResourceName/linkedinId/twitterId/notionPageId, customFields Json). ContactList (static|smart|hybrid, rules Json). ListMember join with unique(listId, contactId). Interaction(channel, direction, type, sentiment, rawContent). Indexes on (userId), (userId, fullName), (userId, primaryEmail), (userId, healthScore), (userId, fanStage), googleResourceName.

- **Interface:** Prisma models; JSON shapes in gemini.md.
- **External deps and env var names:** Postgres text[] columns
- **Parameterise:** Reuse only the pattern (owner userId + cascade + composite indexes + external-id columns + enrichment fields). GOTCHAS: no unique(userId, primaryEmail) so no DB dedupe; googleResourceName not unique; Drift stores socials as one JSON blob while Prisma has separate URL columns; Prisma comment documents a smart-list JSON shape different from the Dart engine.
- **Gotchas:** Client and server field sets differ (tags, socials, specialDays, allEmails are not in the client update payload). Tier labels differ between PRD, gemini.md and Notion option names.
- **Evidence and maturity:** Schema pushed to Neon. Three slightly different definitions exist (Prisma, Drift tables, gemini.md JSON). No tests.
- **Tests that exist:** None.

### gemini-enrichment-job-endpoint

**Gemini contact enrichment endpoint with job audit**. POST /api/enrich {contactId | contactIds (max 50)}. Per contact: create EnrichmentJob(processing), call Gemini 'gemini-2.0-flash' with a prompt asking for JSON {talkingPoints, summary, industry, conversationStarters}, extract JSON with a greedy regex, update contact (aiTalkingPoints, aiSummary, industry only if empty, enrichmentStatus='enriched', lastEnriched), mark job completed with the result or failed with the error; fallback text when no JSON found.

- **Interface:** Request {contactId?|contactIds?}; response {success,data:{results:[{contactId,status,talkingPoints?,summary?,error?}]}}.
- **External deps and env var names:** @google/generative-ai 0.24.1; env: GEMINI_API_KEY (defaults to empty string, fails late)
- **Parameterise:** Provider adapter and model id from env; prompt registry with versions; zod-validated model output; queue + worker instead of an inline loop; per-user budget; store prompt version and token usage on the job. GOTCHAS: sequential awaits for up to 50 contacts in one request (serverless timeout); no per-call timeout/retry; prompt interpolates raw user bio (prompt injection); documented 'userEdited' guard does not exist in the schema; 'batch to cut cost' not done; no human-approval step before overwrite.
- **Gotchas:** Doc says Gemini 1.5 Pro, code uses gemini-2.0-flash, verify script uses gemini-1.5-flash. aiTalkingPoints/aiSummary are overwritten unconditionally. Notes are not sent to the model (only because the prompt omits them).
- **Evidence and maturity:** Gemini key verified by tools/verify_gemini.py (Session 7). Endpoint called from Flutter (single and batch). No evals, no tests, never deployed.
- **Tests that exist:** None. No eval set.

### business-card-ocr-gemini-pipeline

**Business-card scanner: ML Kit OCR + Gemini vision + regex fallback**. Capture (camera or gallery) then three-tier extraction. Tier 1: Gemini vision with the image bytes and a JSON-only prompt with explicit field rules (name is the person, title is the designation, organization is the company, prefer mobile number). Tier 2: Gemini text-only over ML Kit OCR text. Tier 3: regex/geometry heuristics (email, phone, URL regexes; line order org/name/title). Strips markdown fences from model JSON. ScannedContact.mergeWith fills gaps from the back of the card. User reviews and edits before save; optional enrich-on-save.

- **Interface:** OcrService.processImage(path)->ScannedContact{name,email,phone,organization,title,website,address}; dispose().
- **External deps and env var names:** google_mlkit_text_recognition 0.13.1; google_generative_ai 0.4.7; camera 0.11.4; image_picker; Gemini API key currently a hard-coded constant (secret, rotate)
- **Parameterise:** Move the Gemini call behind an authenticated, rate-limited backend endpoint (removes the client key); pluggable extraction schema (card, receipt, ID); timeouts. GOTCHAS: image/jpeg MIME assumed; image leaves the device although gemini.md says privacy-first; regex fallback relies on line order and is fragile; every call logs raw OCR text via debugPrint.
- **Gotchas:** API key embedded in the app binary. No timeout or retry on Gemini calls.
- **Evidence and maturity:** ProGuard keep rules for ML Kit/CameraX were added (suggesting release-build attempts); on-device accuracy is not recorded. Human review step exists. No fixtures; PRD's >90% extraction target and 50-card test are not implemented.
- **Tests that exist:** None.

### qr-vcard-mecard-parser

**QR scanner with vCard / MeCard / URL / text classification**. mobile_scanner controller (DetectionSpeed.noDuplicates, back camera, one-shot guard). Classifies payload: vCard (FN, EMAIL*, TEL*, ORG, TITLE, URL* line prefixes), MeCard (N, TEL, EMAIL, ORG split on ';'), http(s) URL, plain text; returns a map to the caller via Navigator.pop.

- **Interface:** Navigator result Map {type: vcard|mecard|url|text, name?, email?, phone?, company?, title?, website?, url?, text?}.
- **External deps and env var names:** mobile_scanner 7.2.0; ProGuard keep for com.google.zxing
- **Parameterise:** Extract parsers into pure functions with unit tests (vCard line unfolding, escapes, N: structured name, multiple TEL/EMAIL; MeCard 'Last,First' names). GOTCHAS: only the first matching line wins for each field; CRLF handled only by trim().
- **Gotchas:** No unfolding or escaping. MeCard N: is Last,First.
- **Evidence and maturity:** Screen is reachable from the scanner. Parsing lives inside widget state. No tests.
- **Tests that exist:** None.

### google-people-contacts-sync

**Google People contacts sync (server route and direct client path)**. Server: POST /api/sync/google {direction, accountEmail?} picks the user's Google Account row, upserts a per-account SyncConfig, pages through people/me/connections (pageSize 1000, personFields names,emailAddresses,phoneNumbers,organizations,photos,biographies,birthdays), then for each person looks up by googleResourceName OR primaryEmail and updates or creates; stores nextSyncToken. Client path: googleapis PeopleServiceApi straight into Drift, bypassing the backend.

- **Interface:** POST /api/sync/google; Dart: ContactRepository.syncGoogleContactsDirectly(authHeaders)->int (-1 on error).
- **External deps and env var names:** Google People API v1 scopes contacts + contacts.readonly; googleapis 16.0.0 (Dart); env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
- **Parameterise:** Account token refresh service; mapper from People person to canonical contact; queue the writes. GOTCHAS: requestSyncToken=true is never sent so nextSyncToken is likely never returned (full sync every time); deleted contacts (metadata.deleted) ignored; stored access_token (about 1 h life) is never refreshed so server sync fails later; syncSources/connectedPlatforms use {push:'google'} which appends a duplicate on every run; direction 'push' unimplemented; birthdays requested but unused; 2 DB queries per person (N+1); client path inserts via addNewContact with no dedupe and one cloud-create enqueue per person.
- **Gotchas:** No token refresh anywhere in the backend. Client path duplicates contacts on every run.
- **Evidence and maturity:** Both paths implemented; end-to-end result with real data not recorded in docs. Settings UI offers the client path per account. No tests.
- **Tests that exist:** None.

### multi-account-oauth-linking

**Multi-account linking (secondary Google accounts)**. POST /api/auth/link verifies a secondary account's access token via userinfo, refuses if that Google account is already linked to another user (403), upserts Account(provider, providerAccountId=email) and a SyncConfig (direction pull). GET /api/auth/accounts merges Account rows with SyncConfig status. Client signs out, authenticates a new Google account, posts tokens.

- **Interface:** POST /api/auth/link {provider, access_token, refresh_token?, expires_at?}; GET /api/auth/accounts -> [{id,provider,providerAccountId,scope,syncStatus,lastSyncAt,direction}].
- **External deps and env var names:** Google userinfo endpoint; Prisma Account model
- **Parameterise:** Use server-side auth-code exchange to obtain real refresh tokens; key accounts by provider subject id not email; encrypt tokens at rest. GOTCHAS: client sends the access token as refresh_token; DELETE /api/auth/accounts/[id] is called by the client but not implemented (a comment only); linking signs out the primary Google session; tokens stored in plaintext columns.
- **Gotchas:** Disconnect endpoint missing. providerAccountId is an email, which can change.
- **Evidence and maturity:** Session 8 deliverable ('Multi-Google-Account support'). Client comment admits the refresh token is faked. No tests.
- **Tests that exist:** None.

### notion-database-mirror

**Notion database mirror (setup + incremental push)**. POST /api/notion {action:'setup'|'sync'}. setup creates a Notion database under parentPageId with typed properties (title, email, phone, rich text, colored Select options for Tier and Fan Stage, number, multi-select, URL, date). sync pushes contacts with updatedAt > SyncConfig(notion).lastSyncAt (100 per call, 350 ms sleep between writes for Notion's 3 req/s limit), creating pages with emoji icon and callout/heading/paragraph blocks or updating properties, and stores notionPageId on the contact.

- **Interface:** POST /api/notion {action, parentPageId?}; response {synced, errors, errorDetails[], remaining}.
- **External deps and env var names:** @notionhq/client 5.11.0; env: NOTION_INTEGRATION_TOKEN (fallback), per-user User.notionToken (plaintext column)
- **Parameterise:** Property map and block template driven by the entity spec; BullMQ-style worker with checkpointing; deletion mirroring. GOTCHAS: after processing only the 100 oldest-changed rows it sets lastSyncAt=now, so changes beyond the first 100 and any failed rows are skipped permanently; token column is plaintext although gemini.md says encrypted; rich_text over Notion's 2000-char limit (AI talking points) is not chunked; docstring says /api/notion/setup but there is one route; one-way only.
- **Gotchas:** Silent data loss in the incremental cursor. No scheduler: gemini.md says every 15 min.
- **Evidence and maturity:** Session 7-8: Notion token verified (bot name logged), database creation verified. Sync never scheduled. backend/lint_output.txt records 1 eslint error (explicit any) and 1 unused-disable warning in this file. No tests.
- **Tests that exist:** None.

### device-address-book-import

**Device address-book import (flutter_contacts)**. Requests contacts permission (retries once readonly), fetches with properties and falls back to a bare fetch plus per-contact getContact, extracts first email/phone/organization, truncates names to 100 chars (Drift constraint), skips exact-name duplicates, inserts into Drift with id '<ms>_<n>' and enqueues a cloud create, returns a human-readable result string with imported/skipped/error counts.

- **Interface:** DeviceContactsService(db, apiClient, queue).importDeviceContacts() -> Future<String>.
- **External deps and env var names:** flutter_contacts 1.1.9+2; READ_CONTACTS / WRITE_CONTACTS (WRITE unused); NSContactsUsageDescription
- **Parameterise:** Dedupe by normalised phone/email, batch inserts in one transaction, progress stream, incremental import by lastModified. GOTCHAS: one DB query and one insert per contact (slow at 10k); only the first email/phone kept; dedupe by name only.
- **Gotchas:** Some devices need the permission requested twice. WRITE_CONTACTS requested but unused.
- **Evidence and maturity:** Primary 'Import Contacts & Connect' button in settings; bypasses Google Sign-In. R8 keep rules for co.quis.flutter_contacts were added (inference: stripping broke it in release). No tests.
- **Tests that exist:** None.

### csv-vcard-import-export

**CSV/vCard export and CSV import with header synonyms**. CSV export with 14 columns (name, email, company, title, phone, location, industry, tier, health, fan stage, LinkedIn, tags, notes, last interaction). vCard 3.0 export (FN, N, EMAIL, TEL, ORG, TITLE, ADR, URL;TYPE=LinkedIn, NOTE). CSV import maps headers by synonym lists (name/full name/display name, first/given, last/family/surname, email/e-mail, phone/mobile/cell, company/organization, title/job title/role) and skips rows without a name. Delivered through share_plus and file_picker.

- **Interface:** ContactRepository: exportContactsToCsv()->String, exportContactsToVCard()->String, importContactsFromCsv(String)->int.
- **External deps and env var names:** csv 7.1.0 (CsvEncoder/CsvDecoder); share_plus 12.0.1 (SharePlus.instance.share); file_picker 10.3.10
- **Parameterise:** Column map per entity; vCard import; streaming export to a file; dedupe strategy option. GOTCHAS: vCard values are not escaped or folded; import does not dedupe or read tags/notes; export shares as text rather than a file (size limits); repeated import duplicates.
- **Gotchas:** csv ^7 removed ListToCsvConverter. share_plus 12 deprecates Share.share.
- **Evidence and maturity:** Build errors for the csv package API change were fixed (build_error_final*.txt) and the feature ships in settings. No tests or sample files.
- **Tests that exist:** None.

### smart-list-rules-engine

**Smart-list rules engine (typed rules, AND/OR groups, templates)**. RuleField (12 fields), RuleOperator (equals, notEquals, contains, notContains, greaterThan, lessThan, greaterOrEqual, lessOrEqual, isNull, isNotNull, inList), SmartRule and SmartRuleGroup {logic AND|OR, rules[]} with JSON encode/decode, SmartListEngine.evaluate(contacts, group) in memory, six SmartListTemplates (VIPs, True Fans, At Risk, Not Contacted 30+, Tech Industry, Needs Enrichment), Riverpod family provider that resolves static, smart and built-in lists reactively.

- **Interface:** SmartRuleGroup.fromJson/encode/decode; SmartListEngine().evaluate(List<Contact>, SmartRuleGroup)->List<Contact>; SmartListTemplates.all.
- **External deps and env var names:** none
- **Parameterise:** Field registry (name, type, accessor) and per-type operators; nested groups and NOT; evaluate server-side in TypeScript with the same JSON for notifications. GOTCHAS: all values are strings; tags are compared as raw JSON text; daysSinceLastInteraction yields '9999' when lastInteraction is null and lastInteraction is never written by the app, so 'Not Contacted' matches everyone; the Prisma comment documents a different JSON shape ({operator, rules[{field,op,value}]}).
- **Gotchas:** PRD asks for AND/OR/NOT; only flat AND/OR exists. Templates hard-code hex colours.
- **Evidence and maturity:** Used by the Lists tab and rule editor in the running app. Typed, small, no tests. 'hybrid' list type is declared but not implemented (non-smart is treated as static).
- **Tests that exist:** None.

### relationship-health-scoring

**Relationship health score, fan stage and outreach cadence**. Weighted 0-100 score: recency 40% (step table then exponential decay after 90 days), frequency 30% (interactions per month over 90 days), channel diversity 15%, depth 15% (meeting 4, call 3, message 1, other 0.5; 20 weighted points = 100). Fan stage ladder from score + interaction count, tier from score, labels (Thriving..Cold), getNurtureList, getDailyOutreach with tier cadences 7/14/30/60 days.

- **Interface:** HealthScoreCalculator().calculateHealthScore(contact, interactions)->int and helpers.
- **External deps and env var names:** none
- **Parameterise:** Generalise into a 'decay-weighted engagement score' with configurable signals/weights; wire it to interaction writes (recompute on insert) and persist lastInteraction/interactionCount.
- **Gotchas:** Dead code in the shipped app. Two fan-stage definitions.
- **Evidence and maturity:** Verified by grep: calculateHealthScore, calculateFanStage and calculateTier are never called; contact.lastInteraction and interactionCount are never written anywhere, so getDailyOutreach (which needs lastInteraction) always returns an empty list. Weights differ from the PRD (25/20/15/15/10/15) and a second unused calculateFanStage exists in ContactRepository with different thresholds.
- **Tests that exist:** None.

### contact-channel-deeplink-launcher

**Contact channel availability and deep-link launcher**. CommChannel enum (phone, sms, email, whatsapp, linkedin, twitter, instagram, telegram) with ChannelInfo metadata; getAvailableChannels(contact) derives options from which contact fields exist; communicate(contact, channel, message?) builds tel:, sms:?body=, mailto:?body=, https://wa.me/<digits>?text=, t.me, x.com and instagram URLs, calls launchUrl(externalApplication) and logs an Interaction row on success.

- **Interface:** CommunicationService(repo).getAvailableChannels(Contact), communicate(Contact, CommChannel, {message}).
- **External deps and env var names:** url_launcher 6.3.2
- **Parameterise:** Channel registry (id, label, icon, builder, requires) and templated message variables ({first_name}); optional real provider adapters (Twilio, WhatsApp Business) behind the same interface. GOTCHAS: AndroidManifest has no <queries> entries for tel/sms/mailto/https (needed for canLaunchUrl on Android 11+); Telegram fallback t.me/<phone> is unreliable; socials JSON is read from a column the update payload never syncs.
- **Gotchas:** PRD wanted a unified inbox and real sending; this only opens other apps.
- **Evidence and maturity:** Used from contact detail and the channel picker sheet. Logs only 'initiated' (cannot confirm delivery). No tests.
- **Tests that exist:** None.

### flutter-shell-router-riverpod-wiring

**Flutter app shell: Riverpod providers, GoRouter ShellRoute, bottom-nav shell**. main(): ensureInitialized, build and init ApiClient, ProviderScope override. Root ConsumerStatefulWidget initialises auth, queue, connectivity and last-sync. MaterialApp.router with light/dark themes, ThemeMode and accent providers, root ScaffoldMessenger key. GoRouter: /splash, /onboarding, ShellRoute (5 tabs: /home, /contacts, /scan, /lists, /settings) with nested /contacts/new, /contacts/:id, /contacts/:id/edit, /lists/:id; root-navigator overlays /search and /analytics. StreamProvider over Drift plus derived Provider/Provider.family.

- **Interface:** appRouter (GoRouter), AppShell(child), providers (apiClientProvider, authServiceProvider, syncQueueProvider, databaseProvider, contactsStreamProvider, ...).
- **External deps and env var names:** flutter_riverpod 2.6.1; go_router 14.8.1
- **Parameterise:** Route table and tab list from config; auth/onboarding redirect; persisted theme/accent via SharedPreferences. GOTCHAS: databaseProvider and contactsStreamProvider are defined twice (lib/app/providers.dart and lib/core/providers/providers.dart); splash always goes to /home and onboarding is never reached; no route guards; theme/accent/profile StateProviders are not persisted; Navigator.push MaterialPageRoute is mixed with GoRouter; setState used widely despite the 'no setState' invariant.
- **Gotchas:** Duplicate providers risk two AppDatabase instances. Offline/online snackbars never fire after startup.
- **Evidence and maturity:** This is the running app skeleton; analyzer dumps show recurring infos and warnings plus transient compile errors that were later fixed. No widget tests.
- **Tests that exist:** None.

### flutter-android-ios-build-baseline

**Flutter Android/iOS build baseline (toolchain pins, R8 rules, permissions)**. Known-good pins: AGP 8.9.1, Gradle 8.11.1, Kotlin plugin 2.1.0, Java 17, compileSdk/targetSdk 36, minSdk 24, Flutter >=3.38.4 / Dart >=3.10.3 (lockfile). Release has minifyEnabled true with a long ProGuard keep list (Flutter, ML Kit, CameraX, zxing, flutter_contacts, Kotlin, ContentProvider subclasses, Google auth, Play Core dontwarn). Permissions CAMERA, READ/WRITE_EXTERNAL_STORAGE, READ/WRITE_CONTACTS, INTERNET. iOS usage strings for camera, photo library, contacts.

- **Interface:** Gradle files, proguard-rules.pro, manifests.
- **External deps and env var names:** Android Gradle Plugin 8.9.1; JDK 17; flutter_lints ^5.0.0
- **Parameterise:** applicationId, app label, permissions list from the module manifest; signing config from env; --dart-define for secrets. GOTCHAS: release is signed with the debug key (TODO in file); android.newDsl=false and enableJetifier=true are legacy flags; READ/WRITE_EXTERNAL_STORAGE are obsolete on API 33+; android/app/.cxx is committed (282 files) because .gitignore only covers android/.cxx; docs say Gradle 8.10, wrapper says 8.11.1.
- **Gotchas:** Debug-signed release. Windows-specific paths in .vscode/settings.json.
- **Evidence and maturity:** build_log.txt (flutter build apk --release --verbose, Windows, Android Studio JBR) ends with exit code 1 from a Dart 'Not a constant expression' error (Theme.of(context) inside a const decoration at dashboard_screen.dart:783, since fixed); earlier debug attempts failed on the csv API change. The committed android/app/.cxx/release tree shows the native configure step ran, but no log records a finished APK. findings.md records the AGP/JDK/SDK requirement. No CI.
- **Tests that exist:** None (ios/RunnerTests has an empty testExample).

### nextjs16-backend-scaffold

**Next.js 16 App Router backend-for-mobile scaffold**. create-next-app 16.1.6 with React 19.2.3 and TypeScript 5, '@/*' path alias, ESLint 9 flat config (next core-web-vitals + typescript), .env* ignored, generated Prisma client ignored, postinstall 'prisma generate'. API lives under src/app/api/**/route.ts.

- **Interface:** npm scripts dev/build/start/lint.
- **External deps and env var names:** next 16.1.6; react 19.2.3; typescript 5.9.3; eslint 9.39.3
- **Parameterise:** Replace with the Foundry backend template (health route, structured logger, env validation, middleware with auth and rate limit, vercel.json crons).
- **Gotchas:** Lint error recorded in backend/lint_output.txt (no-explicit-any). dotenv imported by prisma.config.ts but not declared.
- **Evidence and maturity:** Boilerplate home page and 'Create Next App' metadata untouched. No vercel.json, no health route, no middleware/CORS, no cron config, no tests. Declared but unused deps: bcryptjs, jsonwebtoken, uuid, @neondatabase/serverless, @google-cloud/local-auth, googleapis.
- **Tests that exist:** None.

### derived-stats-riverpod-providers

**Derived dashboard statistics providers**. Derived AsyncValue providers over the single contacts stream: counts per fan stage, average health, tier-1 count, built-in smart-list counts, today's special days (month/day match over JSON specialDays) and outreach suggestions; fl_chart screens render them.

- **Interface:** Providers returning AsyncValue<int|Map<String,int>|List<Contact>|List<Map>>.
- **External deps and env var names:** fl_chart 0.70.2; flutter_riverpod 2.6.1
- **Parameterise:** Server-side aggregate endpoints for larger data; configurable stage list. GOTCHAS: today's events ignore time zones and Feb 29; JSON parse errors are swallowed; suggestions depend on lastInteraction that is never set.
- **Gotchas:** Hard-coded greeting name 'Nikhil' on the dashboard.
- **Evidence and maturity:** Drives the dashboard and analytics tabs. Computed in Dart over the full list on each stream emission. No tests.
- **Tests that exist:** None.


## Not reusable

- **Fan-stage / tier / health-score domain semantics** (stranger..advocate, Inner Circle..Casual, the 40/30/15/15 weights, outreach cadences 7/14/30/60 days, "1000 True Fans"): product vocabulary of a networking CRM. Keep only the generic weighted-decay pattern (module `relationship-health-scoring`).
- **Contact/List/Interaction schemas and the 45-column Contact model**: domain-specific; extract the pattern (owner scoping, external-id columns, JSON escape hatch), not the columns.
- **Talking-points prompt, Notion property map, Notion page block template, special-days birthday logic, channel list**: Rolodex-specific content.
- **Dio mock-backend fallback in `api_client.dart`** and **mock sign-in tokens in `auth_service.dart`**: anti-patterns that fabricate success or bypass auth; do not extract.
- **Settings "Connect" rows for LinkedIn/Twitter/Instagram/WhatsApp** (in-memory booleans only), **onboarding/splash screens** (splash always routes to `/home`), **hard-coded recent searches and owner name** in the UI: placeholders.
- **PRD content** (Airtable, Clay.com, Twilio, Plasmo extension, Whisper voice memos, relationship graph, Travel Mode): roadmap for a different architecture; only the document skeleton is reusable.
- **Design tokens, GlassCard, gradient background, health ring, tier badge, bottom nav visuals** (`lib/app/theme`, `lib/core/widgets`): belong to the experience/design lens.
- **Committed noise**: `android/app/.cxx/**`, root `*.txt` analyzer/build dumps, `diff.txt`, `status.txt`, `notion_pages.txt`, `backend/lint*.txt`, `backend/public/*.svg`, default `page.tsx`/CSS.

## Risks and secrets hygiene

**Secrets and PII found in the repo (values intentionally not reproduced).**

1. `lib/features/scanner/presentation/ocr_service.dart` line 50: a Google (Gemini) API key hard-coded as `static const String _geminiApiKey` with the comment "hardcoded for now, move to .env for production". It ships in the APK and is in git history. **Rotate the key**, restrict it, and move the call behind an authenticated backend endpoint.
2. `diff.txt` (committed 129 KB diff dump) contains the same key and the OAuth client id at lines near 574 and 1716.
3. `lib/core/api/auth_service.dart` line 41: Google OAuth client id (a public identifier, not a secret) hard-coded.
4. `tools/setup_notion_db.py`: hard-coded Notion parent page id (workspace identifier).
5. `notion_pages.txt`: titles and ids of the owner's Notion pages including people's names (PII).
6. Owner's name hard-coded in `settings_screen.dart` (`userProfileProvider` default) and the dashboard greeting.
7. Not committed but worth knowing: `backend/.env` held live Notion, Neon, Gemini and Google OAuth credentials plus a generated `NEXTAUTH_SECRET` (progress.md Session 7). Absent from `git ls-files`; a pattern scan of all tracked text files found no other key, token, private key, password or connection-string values.

**Security and reliability risks.**

- Auth bypass through mock tokens; no audience check on Bearer tokens; token in URL query; auto-provisioning of users; no rate limiting; no input validation library; unvalidated `sortBy` and unbounded `limit`.
- Third-party OAuth tokens and the Notion token stored in plaintext columns; sync queue payloads (contact PII) stored unencrypted in SharedPreferences.
- Privacy rule violation: card photos and OCR text go to Gemini directly from devices.
- Data integrity: local/cloud id mismatch, silently dropped updates, duplicated imports on every repeated action, Notion cursor skipping rows, Drift upgrade gaps, duplicate provider definitions.
- Operations: nothing deployed, no health checks, logs, monitoring or CI; release APK debug-signed; serverless time limits for inline loops (inference).
- Process: documentation and code diverged; PRD never reconciled; progress log truncated.

## Coverage

Read fully: gemini.md, findings.md, progress.md, task_plan.md, README.md, PRD-RolodexAI.md, all 6 architecture SOPs, all 5 tools/*.py, every file under backend/src (16 TS/TSX files), backend/prisma schema and both prisma.config.ts, backend package/tsconfig/eslint/next config, lib/main.dart, lib/app/*.dart, lib/core/api/*, lib/core/database/tables.dart and app_database.dart, lib/core/providers/providers.dart, lib/core/services/device_contacts_service.dart, lib/features/contacts/domain/*, lib/features/lists/domain/smart_list_engine.dart, lib/features/communication/domain/communication_service.dart, lib/features/scanner/presentation/ocr_service.dart, android/ and ios/ build and permission configs, pubspec.yaml, pubspec.lock and backend/package-lock.json (versions only). Read in part: settings_screen.dart (account, cloud sync, data actions, backend URL dialog), connected_accounts_screen.dart, qr_scanner_screen.dart, scan_review_screen.dart, scanner_screen.dart, contact_form_screen.dart (save path), contact_detail_screen.dart (enrich and interaction sheets, AI snapshot), dashboard_screen.dart (sync buttons), search_screen.dart (head), splash_screen.dart. Skipped as visual design (covered by the experience lens): lib/app/theme/*, lib/core/widgets/*, presentation layout code in contact_detail, dashboard, contacts, lists, analytics, onboarding, channel_picker_sheet, list_member_picker_sheet, rule_editor_sheet. Skipped as generated or noise: lib/core/database/app_database.g.dart (3,905 generated lines; only table class names checked), android/app/.cxx (282 build artefacts), ios/Runner/Assets.xcassets (21 icons), ios boilerplate (AppDelegate, storyboards, xcodeproj), android mipmap PNGs, web/ (default Flutter manifest and icons), backend/public svgs and default CSS, root analyzer/build dumps (analyze*.txt, analyzer_output*.txt, build*.txt, build_log.txt 2.67 MB, check_aar_err.txt, current_analysis.txt, final_analysis.txt, lib_analyzer.txt, status.txt, diff.txt 129 KB; only sampled for error messages and scanned for secrets, several are UTF-16). Not present in this repo: CLAUDE.md, AGENTS.md, WORK_LOG.md, TODO.md, PRODUCT.md, DESIGN.md, docs/, test/, .github/, Dockerfile, vercel.json, .env.example. Git history is a shallow clone and was not used.
