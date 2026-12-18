# Committed secrets and hygiene findings

Paths and kinds only. No values are recorded anywhere in this knowledge base.

## assetbot (platform)
- `.env.example`: two real-looking Telegram supergroup chat IDs in a comment (identifiers, not credentials; do not copy into Foundry templates); no token, key or password present
- `assetbot.py`: one real-looking Telegram supergroup chat ID in a comment on line 26 (identifier, not a credential)

## cc (platform)
- `agencyos/src/lib/auth.ts`: hard-coded fallback Auth.js signing secret literal (line 21, a publicly guessable demo value used when AUTH_SECRET and NEXTAUTH_SECRET are unset); not a live credential but makes session JWTs forgeable if the env is missing
- `agencyos/src/app/api/debug/route.ts`: unauthenticated endpoint that echoes the first 30 characters of DATABASE_URL and the first 20 of GOOGLE_CLIENT_ID plus raw Prisma errors (secret-leak endpoint, no stored secret)

## clinicos (platform)
- `backend/scripts/seed-all-modules.js`: hardcoded fallback production Postgres proxy connection string with embedded password (around line 552)
- `backend/scripts/migrate_direct.js`: hardcoded local Postgres connection string with credentials
- `backend/migrations/012_superadmin_schema.sql`: default superadmin account with known bcrypt hash and plaintext password documented in a SQL comment
- `backend/scratch/test-billion-dollar-upgrade.js`: hardcoded seeded-user password
- `scratch/test-tele-invites.js`: hardcoded seeded-user password

## cohost (platform)
- `CLAUDE.md`: infrastructure identifier (Railway project id and production hostname on lines 36-37); not a credential, but the id should not be copied into Foundry templates
- `.env.example`: placeholder connection string only (user:pass@host); no real secret
- `scripts/smoke-middleware.mjs`: throwaway smoke-test connection string and auth secret literal; not a real credential

## ecom (platform)
- `.env.example`: placeholder values only (SECRET_KEY=change-me, DATABASE_URL with user:password at localhost); no real credential committed

## evntx (platform)
- `.env.example`: committed dev-only keys (MANCH_MASTER_KEY, MANCH_SESSION_SECRET, MANCH_RULESET_SIGNING_KEY) and sandbox webhook secret, labelled DEV VALUES ONLY
- `.env.docker.example`: compose-stack key variables with committed dev or placeholder values (MANCH_MASTER_KEY, MANCH_SESSION_SECRET, MANCH_RULESET_SIGNING_KEY, SANDBOX_WEBHOOK_SECRET)
- `packages/core/src/infra/production-safety.ts`: dev key literals duplicated as a COMMITTED_DEV_SECRETS denylist
- `packages/integrations/src/payouts/sandbox.ts`: public default sandbox webhook secret constant (DEFAULT_SANDBOX_WEBHOOK_SECRET; also referenced in paymentlinks and esign sandboxes, registry.ts and apps/web/src/server/webhooks.ts)
- `scripts/db-bootstrap.sh`: default dev database role passwords
- `docker-compose.yml`: default dev database passwords and connection strings with embedded dev passwords
- `packages/integrations/src/accounting/zoho-sandbox.ts`: mock Zoho access token string for the offline sandbox

## expenseflow (platform)
- `dashboard/index.html`: possible real Telegram numeric user id in Settings placeholder text, lines 861-862 (identifier, not a credential; value not recorded)

## expenseflow (experience)
- `.env.example`: real-looking Telegram numeric IDs (BOSS_TELEGRAM_ID user id and ACCOUNTS_CHAT_ID negative group chat id); identifiers rather than credentials, values not reproduced
- `dashboard/index.html`: real-looking Telegram numeric ID used as input placeholder text (lines 861-862); identifier rather than credential, value not reproduced

## getfit (platform)
- `scripts/trigger-deploy.js`: hardcoded Railway API token (36-character literal) plus Railway project/service/environment ids; rotate and purge from history
- `scripts/check-deploy-status.js`: hardcoded Railway API token (36-character literal) plus Railway ids; rotate and purge from history
- `scripts/poll-status.js`: hardcoded Railway API token (36-character literal) plus Railway ids; rotate and purge from history
- `scripts/fetch-build-log.js`: hardcoded Railway API token (36-character literal) plus Railway ids; rotate and purge from history
- `scripts/manage-getfit.js`: hardcoded Railway API token (36-character literal) plus Railway ids; rotate and purge from history
- `scripts/test-railway.js`: hardcoded Railway API token (36-character literal) plus Railway ids; rotate and purge from history
- `e2e/accessibility.spec.ts`: member-portal link signed with the development secret (low risk, not a production secret)
- `.env.example`: default local Postgres connection string with default credentials (non-secret development default; the other env values are empty)
- `README.md`: default local Postgres connection string with default credentials (non-secret development default)
- `drizzle.config.ts`: default local Postgres connection string fallback with default credentials (non-secret development default)

## getfit (experience)
- `src/modules/payments/razorpay.test.ts`: test fixture with a Razorpay test-key-prefix literal (rzp_test), not a live credential; value not copied

## gmblr (platform)
- `.github/workflows/verify.yml`: hard-coded ephemeral CI PostgreSQL password and derived test connection URL for a service container (placeholder, not a real credential)
- `api/tests/conftest.py`: hard-coded test-only operator bearer token literal (not a real credential)
- `api/tests/test_api.py`: same test-only operator bearer token literal
- `api/tests/test_postgres.py`: same test-only operator bearer token literal
- `api/tests/test_import_meeting.py`: same test-only operator bearer token literal
- `api/tests/serve_browser_fixture.py`: same test-only operator bearer token literal (loopback fixture API)
- `scripts/verify-research.mjs`: same test-only operator bearer token literal (disposable loopback API)
- `docs/product/source-register.md`: operator business e-mail address in prose (personal data, not a credential; value deliberately not copied here)
- `docs/runbooks/railway-backend.md`: Railway project, environment, service and TCP-proxy UUIDs (infrastructure identifiers, not credentials)
- `docs/product/deployment.md`: Railway project, environment and service UUIDs (infrastructure identifiers, not credentials)

## gmblr (experience)
- `.github/workflows/verify.yml`: literal Postgres password inside the CI service container and test database URL (ephemeral, non-production; lines 29-52); value not recorded here

## harness (platform)
- `findings.md`: personal data: a git user email, a Google account email and a local Windows username path (values not copied)
- `tests/runtime/connector-youtube.test.ts`: fake Google-style API key prefix used as a test fixture (not a real key)
- `tests/runtime/fixtures/fake-youtube.ts`: fake Google-style API key prefix used as a test fixture (not a real key)
- `tests/runtime/hindsight.test.ts`: documented AWS example access key id used as a redaction fixture (not a real key)
- `tests/brain/control.test.ts`: fake sk-ant style string used as a test fixture (not a real key)
- `installers/Taskmith-Setup.exe`: git-LFS pointer to a 106 MB unsigned installer binary (not a secret; binary absent from the clone)

## isw (platform)
- `.github/workflows/ci.yml`: throwaway CI-only Postgres password and AUTH_SECRET placeholder (not real secrets)
- `scripts/e2e-db.sh`: local dev Postgres role password literal in a throwaway-database script (not a real secret)
- `apps/web/e2e/env.ts`: dev-only test secret defaults marked do-not-use-in-prod (placeholders)
- `apps/web/e2e/object-storage.spec.ts`: AWS documentation example access key used to test the SigV4 signer (public example, not a secret)
- `packages/db/prisma/schema.prisma`: design risk: WebhookEndpoint.secret stored in a plaintext column (no value present in the repo)
- `docs/runbook.md`: owner email address and production Railway hostnames (PII and project-identifying, not credentials)
- `docs/launch-checklist.md`: configuration risk: DISABLE_AUTH documented as ON in the live demo (no secret value)

## legalflow (platform)
- `tools/railway_deploy.py`: hard-coded Railway API bearer token (line 11) and Railway project id (line 13); rotate and read from env
- `auth.py`: hard-coded insecure default JWT signing key literal used when SECRET_KEY is unset (line 10)

## nitksaa (platform)
- `src/lib/env.ts`: hard-coded dev-default database URL with throwaway credentials (placeholder, not a real secret)
- `src/db/migrate.ts`: hard-coded dev-default database URL fallback (placeholder)
- `drizzle.config.ts`: hard-coded dev-default database URL fallback (placeholder)
- `docker-compose.yml`: dev default POSTGRES_PASSWORD interpolation fallback (placeholder)
- `.github/workflows/ci.yml`: throwaway CI database credentials and test CRON_SECRET (non-secret test placeholders)
- `playwright.config.ts`: throwaway test CRON_SECRET for e2e server (non-secret test placeholder)
- `tests/unit/setup.ts`: throwaway test CRON_SECRET and SESSION_SECRET (non-secret test placeholders)
- `.env.example`: placeholder values only (no real credentials)

## nitksaa (experience)
- `.env.example`: local-dev placeholder database role and password inside an example connection string (value not recorded; same placeholder is referenced in README.md and playwright.config.ts defaults); not a live secret, all provider key variables are empty

## picasso (platform)
- `scripts/seed-data/brands.ts`: demo owner password literal in seed data
- `tests/e2e/fixtures.ts`: demo owner password literal in e2e login helper
- `scripts/seed.ts`: fallback DEMO_PASSWORD constant, printed on seed
- `.github/workflows/ci.yml`: dummy KMS_LOCAL_ROOT_KEY and AUTH_SECRET values, CI only
- `tests/unit/security/redaction.test.ts`: fake credential-shaped fixtures, not real
- `tests/unit/platform/sigv4.test.ts`: public AWS docs example key pair used as SigV4 test vector
- `tenants.settings.webhooks[].secret (runtime data)`: webhook signing secrets stored plaintext in jsonb, not envelope-encrypted
- `probe.mjs`: hard-coded production Railway hostname (identifier, not a secret)

## planet-group (platform)
- `apps/dashboard/src/lib/auth.ts`: hard-coded fallback admin password and fallback session-signing secret (dev defaults used when env vars are unset; fail-open)
- `README.md`: documents the fallback admin password in plain text (around line 89)
- `.env.example`: weak placeholder session-secret string (template value, not a live secret)
- `cities/_network/network.json`: hard-coded production Railway hostnames (dashboardUrl, siteUrl, leadApiUrl; infrastructure disclosure, not a credential)
- `tools/new-city.mjs`: hard-coded production Railway hostname used as default lead API URL (around line 297)
- `apps/site/src/lib/city.ts`: hard-coded production Railway hostnames as fallbacks (around lines 166 and 173)
- `cities/_network/leads.json`: PII store (lead emails/phones) committed to git by design; currently an empty array
- `cities/_network/subscribers.json`: PII store (subscriber emails) committed to git by design; currently an empty array

## planet-group (experience)
- `apps/dashboard/src/lib/auth.ts`: hard-coded default admin password fallback in source (dev fallback when env var missing)
- `apps/dashboard/src/lib/auth.ts`: hard-coded default session signing secret fallback in source
- `README.md`: default admin password documented in plaintext
- `.env.example`: example values populated for DASHBOARD_PASSWORD and SESSION_SECRET (placeholders, other keys empty)

## rolo (platform)
- `lib/features/scanner/presentation/ocr_service.dart`: Google (Gemini) API key hard-coded in static const _geminiApiKey (AIza-prefixed); ships inside the app binary; rotate and move behind a backend proxy
- `diff.txt`: Committed git diff dump containing the same Google API key and the Google OAuth client id
- `lib/core/api/auth_service.dart`: Google OAuth client id hard-coded in GoogleSignIn.initialize (public identifier, not a secret, but should be a build-time define)
- `tools/setup_notion_db.py`: Hard-coded Notion parent page id (workspace identifier, not a credential)
- `notion_pages.txt`: PII: titles and ids of the owner's Notion pages, including personal contact names
- `lib/features/settings/presentation/settings_screen.dart`: Owner's full name hard-coded as default profile value (PII/brand)
- `lib/features/dashboard/presentation/dashboard_screen.dart`: Owner's first name hard-coded in the greeting (PII/brand)

## rolo (experience)
- `lib/features/scanner/presentation/ocr_service.dart`: Google/Gemini API key (AIza-prefixed) hard-coded as a Dart string constant
- `diff.txt`: Google/Gemini API key (AIza-prefixed) inside a committed diff output file

## stridez (platform)
- `src/lib/seed/demo-users.ts`: committed plaintext demo-account passwords (four demo accounts including an ops-role and an editor-role user; documented as demonstration only)
- `src/lib/env.ts`: hard-coded development-only fallback auth secret string, rejected in production by authSecret()

## tcktng (platform)
- `src/lib/tokens.ts`: dev-only hardcoded signing-secret fallback constant (public string, used outside production only; not a leaked credential)
- `scripts/lib/gateway-stub.ts`: fake Razorpay test key id/secret strings (rzp_test_suite, suite_secret) in a test stub
- `scripts/test-razorpay-setup.ts`: fake-looking rzp_test_/rzp_live_ key ids and placeholder secrets used as fixtures for paymentsStatus (values not copied; verify they are placeholders)
- `src/lib/seed-demo.ts`: demo seed accounts: sample phone numbers and demo logins for non-production data

## vep (platform)
- `.env.example`: local-dev placeholder DB connection string with embedded credentials (not a live secret)
- `apps/api/test/`: throwaway admin-key literals used as test fixtures (not live secrets); a repo-wide scan for private keys, AWS keys and sk-ant keys found nothing

## web-dashboard (platform)
- `gemini.md`: infrastructure identifiers (SSH host, port, usernames) and a note that plaintext admin, application and SSH passwords were previously committed; values redacted in HEAD but recoverable from git history, rotation recorded as outstanding
- `MONITORING.md`: hosting account username reference and a credential-rotation to-do list (no password values)
- `inventory.json`: historical plaintext SSH password (file no longer tracked, gitignored and blocked from serving; store.init still migrates it if present)

## web-dashboard (experience)
- `gemini.md`: plaintext WordPress admin password, application password and Hostinger SSH password committed in earlier git revisions per gemini.md and progress.md; redacted in the current file, rotation still outstanding per task_plan.md
- `inventory.json`: plaintext Hostinger SSH password in earlier git history per progress.md (served unauthenticated by the old dashboard); file no longer tracked

## web-design (platform)
- `inventory.json`: SSH password plus SSH host, port and user for Hostinger hosting committed in plaintext (3 sites); also served over HTTP by server.js express.static and returned by GET /api/inventory
- `docker-compose.yml`: Hard-coded MySQL root and WordPress database passwords (dev defaults)
- `tools/setup_wordpress.py`: Hard-coded default WordPress admin username and password for local dev
- `.tmp/scraped_lp.html`: Embedded third-party page token in scraped HTML (low risk); .tmp/ is gitignored but committed

## web-design (experience)
- `inventory.json`: Plaintext SSH passwords (ssh_password, with ssh_host, ssh_port, ssh_user) for 3 hosted sites committed to git; values not copied
