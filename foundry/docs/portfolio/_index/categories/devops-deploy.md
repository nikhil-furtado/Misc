# devops-deploy  (57 modules in 23 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## content-machine / safe-boot-preflight  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Safe boot preflight and data-path authority
- paths: tools/serve.py, tools/lib_preflight.py, tools/lib_paths.py
- summary: Refuses to start when it would be unsafe: no APP_PASSWORD on a public bind, no mounted volume, unwritable data dir, a damaged SQLite file (quick_check), or DB/media outside the data dir. Prints a 'CONTENT MACHINE WILL NOT START' banner, exits 78 and pauses 10s so the platform does not restart-loop. serve.py then os.execvp's into uvicorn so the server itself receives SIGTERM; lib_paths is the single source of DATA_DIR/DB_PATH/GENERATED_MEDIA_DIR.
- interface: python -m tools.serve (entrypoint); lib_preflight checks run before bind, exit code 78, banner text; lib_paths exposes the resolved data/db/media/backup paths; serve.py auto-sets TRUSTED_PROXY_IPS to Railway's 100.64.0.0/10,fd12::/16 when on Railway.
- external: env: DATA_DIR, DB_PATH, GENERATED_MEDIA_DIR, BACKUP_DIR, REQUIRE_VOLUME, REQUIRE_APP_PASSWORD, ALLOW_OPEN_ACCESS, BIND_HOST, PORT, TRUSTED_PROXY_IPS, STARTUP_REFUSAL_PAUSE_SECONDS, uvicorn
- parameterise: Product name in the banner; volume mount path; which checks are fatal (a flag per check); move the Railway CIDR constants into config; replace the uvicorn target 'tools.api_server:app'; serve.py also applies a staged restore (lib_backup) before it starts uvicorn.
- evidence: Tests: test_hosting_start, test_hosting_state, test_api_startup. Gotchas: exists because docs/plans/golive-brief.md found state written outside the volume was wiped on every deploy and PID 1 was sh so SIGTERM never reached the app; the 10s refusal pause is deliberate to stop a restart loop; tools/ …

## content-machine / backup-restore-offsite  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Online SQLite backup, verified restore, optional S3 offsite
- paths: tools/lib_backup.py, tools/api_backups.py, tools/fake_s3.py, dashboard/src/api/client.js
- summary: Uses the SQLite online backup API, runs an integrity check, adds a media tarball and a sha256 manifest, rotates old sets, and uploads to any S3-compatible bucket with a hand-rolled SigV4 (no boto). Restores are staged and applied at the next start; after a restore publishing is paused and carry_over_what_went_out preserves the record of what was already sent so posts are not duplicated. run_if_due is driven by a server loop.
- interface: CLI: python -m tools.lib_backup backup/list/verify/restore/clean/offsite-test; REST router api_backups.py; run_if_due(); health probe for 'backup is late'.
- external: env: BACKUP_ENABLED, BACKUP_INTERVAL_HOURS, BACKUP_KEEP, BACKUP_DIR, BACKUP_S3_ENDPOINT, BACKUP_S3_BUCKET, BACKUP_S3_ACCESS_KEY, BACKUP_S3_SECRET_KEY, BACKUP_S3_REGION, BACKUP_S3_PREFIX, BACKUP_S3_KEEP, BACKUP_S3_ADDRESSING, MAX_RESTORE_UPLOAD_MB
- parameterise: The carry-over step is specific to the jobs/publish_log tables; make it a hook. Table list for the media tarball.
- evidence: Tests: test_backup with fake_s3. Gotchas: a restore once could re-send posts, hence 'publishing paused after restore'; a volume and the S3 offsite bucket are the only durable stores; body of the 1,500-line file read by docstring and outline only.

## picasso / typed-env-config  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Zod-validated env reader with consistency problems
- paths: src/lib/config/env.ts, src/lib/config/problems.ts, src/lib/config/index.ts, src/instrumentation.ts, .env.example
- summary: EnvReader parses with zod and never throws; it collects EnvProblem{key, severity, message}. readEnv(source) is pure and testable. Cross-field checks: s3 needs bucket and keys, local KMS needs a root key ...
- interface: readEnv(source) -> EnvSnapshot (pure), getEnv(), envProblems(), envErrors(), envIsValid(), resetEnvCache(), assertEnvValid(), EnvironmentError ...
- external: zod ^3.24.2, all env names in .env.example
- parameterise: Replace the schema; keep problems.ts severity model and the secret-by-length rule.
- evidence: tests/unit/platform/env.test.ts.

## picasso / ci-railway-deploy  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: CI pipeline, Railway deploy and boot script
- paths: .github/workflows/ci.yml, railway.json, railpack.json, scripts/start.sh, docker-compose.yml, next.config.ts, docs/DEPLOY.md, probe.mjs
- summary: GitHub Actions check job with a pgvector service (npm ci, db:setup, typecheck, test, craft:verify, golden, trace --check, playwright install, build, test:e2e, test:e2e:degraded, lint last ...
- interface: ci.yml jobs: check, python, drift; scripts/start.sh; railway.json.
- external: GitHub Actions, Railway, pgvector/pgvector:pg16, PORT, SEED_ON_BOOT
- parameterise: Names of npm scripts; pgvector requirement; fonts; remove probe.mjs hard-coded hostname.
- evidence: CI itself.

## stridez / ci-github-actions-pipeline  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Seven-job GitHub Actions pipeline including a real Postgres driver job
- paths: .github/workflows/ci.yml, .nvmrc, .npmrc
- summary: Jobs: content-guard (runs first and alone), typecheck, lint, test (migrate plus coverage), postgres (a postgres:16 service running tests/db/postgres-driver.test.ts and npm run bootstrap through the real driver), ai-evals, build (plus the bundle budget) and e2e (build, seed, Playwright). Concurrency cancels superseded runs; PGLITE_DATA_DIR and TZ are set at workflow level.
- interface: Workflow file; npm scripts guard, typecheck, lint, test, test:cov, evals, build, e2e.
- external: env: PGLITE_DATA_DIR, TZ, TEST_POSTGRES_URL (CI-only)
- parameterise: Template the job list; split a reusable workflow for the postgres job.
- evidence: This is the CI config itself; runs are not in the repo.

## cohost / railway-db-push-deploy-contract  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Railway deploy contract: build without schema push, start with prisma db push
- paths: package.json, nixpacks.toml, next.config.js, tests/test_deploy_config.py, scripts/smoke-middleware.mjs, .env.example
- summary: Build is prisma generate && next build and never touches the database; start is prisma db push && next start -p $PORT, never with --accept-data-loss. A Python unittest pins that contract, a smoke script builds and probes Edge middleware, next.config.js sets security headers (HSTS, nosniff, SAMEORIGIN with /embed/* framable) and WebP-only remote images.
- interface: npm scripts build, start, test, smoke; next.config.js headers(); .env.example as the env contract.
- external: Railway, env PORT, env DATABASE_URL
- parameterise: Host platform commands, header policy, image remotePatterns.
- evidence: tests/test_deploy_config.py and scripts/smoke-middleware.mjs; production on Railway.

## content-machine / docker-railway-deploy-template  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Docker + Railway deploy template and runbook
- paths: Dockerfile, railway.toml, .dockerignore, .env.template, docs/DEPLOY.md
- summary: Two-stage image (node:22-alpine builds the Vite dashboard, python:3.11-slim runs the API and serves the built dist), tini as ENTRYPOINT, HEALTHCHECK curl /api/health, fonts for Latin and Devanagari, data-dir ENV defaults, and a 16-section Railway runbook (volume, env tables, CREDENTIALS_KEY, Telegram, backups and restore, staged go-live, direct connections, cost model).
- interface: railway.toml: healthcheckPath=/api/health, healthcheckTimeout=120, restartPolicyType=ALWAYS, numReplicas=1. Dockerfile ENV: DATA_DIR=/app/data, REQUIRE_VOLUME=true, REQUIRE_APP_PASSWORD=true; CMD python -m tools.serve.
- external: Railway, node:22-alpine, python:3.11-slim, apt: gcc, libffi-dev, libssl-dev, curl, fonts-dejavu-core, fonts-liberation, fonts-noto-core, tini
- parameterise: Remove the Codex CLI install step and codex-auth symlink for apps that do not use it; swap font packages; replace cm.gruworks.com examples in DEPLOY.md and .env.template; make the dashboard build stage optional.
- evidence: Tests: test_ui_dist builds dist and fails rather than skips; no CI config exists (no .github). Gotchas: numReplicas must stay 1 because SQLite and the in-process loops and rate limiter are single-process; the Dockerfile pipes https://chatgpt.com/codex/install.sh into sh, an unpinned remote script; …

## evntx / ci-github-actions-pipeline  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Monorepo CI: typecheck, lint, no-drift, fresh migrate, golden, RLS, tests, build, e2e, supply chain
- paths: .github/workflows/ci.yml, turbo.json, pnpm-workspace.yaml, package.json
- summary: Jobs: checks (typecheck, lint, drizzle no-drift, fresh migrate, golden, RLS, turbo run test --concurrency=1), build, e2e (needs checks, one retry)
- interface: pnpm test / typecheck / lint / build / e2e / test:golden / test:rls; turbo.json pipeline.
- external: GitHub Actions, pnpm 10.33.0, turbo ^2.5.8, Postgres 16 and Redis 7 service containers
- parameterise: Job names, service images, the list of gate steps (golden, RLS) per project.
- evidence: Workflow is the live pipeline; docs/DEPLOY.md and SECURITY.md describe the audit exception (GHSA-vfj7-8cjw-p6xm through braces/eslint).

## gmblr / hardened-node-static-server  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: Zero-dependency hardened Node static server with health, ready and graceful shutdown
- paths: server.mjs, Dockerfile, railway.toml, scripts/verify-server.mjs
- summary: A single-file Node server that serves a Vite dist/ with per-content ETags and Last-Modified (304s), immutable caching only for hashed /assets, brotli/gzip compression done once per content off the event loop, a CSP that allows inline <style> only by sha256, HSTS, nosniff, Permissions-Policy and cross-origin policies, path-traversal and dotfile guards, a custom 404/405, /health (free) and /ready (asks the API), and SIGTERM drain with a 10 s force exit.
- interface: node server.mjs; GET /health, /ready; static routes with aliases / and /about; env API_ORIGIN, CONTACT_EMAIL, PUBLIC_ORIGIN, PORT
- external: node >=22.12 <23 (built-ins only), env: PORT, API_ORIGIN, CONTACT_EMAIL, PUBLIC_ORIGIN
- parameterise: Split into modules (static, headers, compression, proxy, pages); read allowed routes, CSP sources and aliases from config; keep Brotli level 9 and compress-once design.
- evidence: 35 checks in verify-server.mjs including a real-Chromium part; audited by seven reviewers and re-checked; deployed to Railway staging; never in production.

## gmblr / vite-react-ts-toolchain-baseline  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Vite + React + TypeScript + Vitest + ESLint + Prettier baseline
- paths: package.json, tsconfig.json, vite.config.js, eslint.config.js, .prettierignore, index.html, scripts/render-icons.mjs
- summary: Strict TypeScript noEmit with 'tsc && vite build', Vite manifest on, ESLint flat config with react-hooks rules, Prettier, Vitest, an icon/share-image renderer using the installed Chromium, engines pin for Node, private package.
- interface: npm run dev / build / test / lint / format / icons / start
- external: react ^19.3.0, vite ^8.3.0, typescript ^6.0.2, vitest ^5.0.0, eslint ^10.10.0
- parameterise: Adopt as the Foundry web baseline; drop lucide-react or fonts as needed.
- evidence: Used by every build and check in the repo; Node minor pinned in Dockerfile and asserted by verify-server.

## isw / config-rules-preflight-health  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: One rules engine for boot log, /api/health and the launch preflight CLI
- paths: apps/web/lib/config/rules.ts, apps/web/lib/config/boot.ts, apps/web/lib/config/health.ts, apps/web/lib/config/base-url.ts, apps/web/lib/boot-warnings.ts, apps/web/app/api/health, apps/club/src/lib/config, scripts/launch-check.ts, docs/launch-config.md
- summary: evaluateConfig(env, app) is a pure function returning PASS/WARN/FAIL results with an exact remediation. The same rules drive the [boot] log (SECURITY WARNING for the dangerous ones, never throws), GET /api/health (503 only when the DB does not answer; detail view needs x-internal-jobs-secret) and pnpm launch:check (flags --service, --env-file, --database-url, --no-db, --strict, --json; exit 1 on FAIL; read-only DB look at migrations, a real Super Admin, demo data, awards indexes and connection budget). Secrets are never printed. The strength rule: at least 32 characters and not a placeholder.
- interface: evaluateConfig(env, app) -> CheckResult[]; configProblems; boot logger; /api/health; CLI pnpm launch:check.
- external: RAILWAY_ENVIRONMENT_NAME, every *_PROVIDER variable, INTERNAL_JOBS_SECRET, APP_BASE_URL, DATABASE_URL
- parameterise: Turn the rule list into a registry of rule objects (variables, predicate, severity, remediation) that each Foundry module contributes; keep the engine and CLI generic.
- evidence: config-launch.spec.ts (web and club), launch-check-script.spec.ts, health-endpoint.spec.ts, platform-boot.spec.ts; docs/launch-config.md (489 lines) lists every rule. rules.ts is 856 lines and the Club copy is byte-identical (enforced by hand).

## isw / monorepo-pnpm-ts-shell  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: pnpm workspace, strict TypeScript and shared lint config
- paths: package.json, pnpm-workspace.yaml, tsconfig.base.json, .npmrc, .nvmrc, .editorconfig, apps/web/eslint.config.mjs, packages/ui/eslint.config.mjs
- summary: pnpm 10 workspaces (apps/*, packages/*), Node 22, TypeScript strict with noUncheckedIndexedAccess and Bundler resolution, shamefully-hoist for Prisma, root scripts for launch:check, launch:reset, db:deploy, postinstall prisma generate, ESLint 9 flat configs, and the no-restricted-syntax rule for server actions.
- interface: root scripts.
- external: pnpm@10.33.0, node >=20, typescript ^5.7.3, eslint ^9.17
- parameterise: Scope name (@isw) and app list.
- evidence: Used by all 8 workspaces daily.

## nitksaa / env-config-zod  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Typed env config with absent-means-local semantics
- paths: src/lib/env.ts, .env.example, tests/unit/config/
- summary: A single zod schema parses process.env into a memoised env(), exports ENV_KEYS so a test can diff every process.env read against .env.example, treats blank values as absent, and makes every external dependency optional so the app boots with zero credentials.
- interface: env(), resetEnvCache(), ENV_KEYS, isProd().
- external: DATABASE_URL, APP_URL, NODE_ENV, AUTH_DISABLED, JOBS_DRIVER, CRON_SECRET, TRUSTED_PROXY_HOPS, INTAKE_PAUSED
- parameterise: Replace the schema keys. Add the two missing guards this repo lacks: refuse AUTH_DISABLED when NODE_ENV=production at boot, and put every process.env read (SES_TOPIC_ARN, INTAKE_PAUSED, AUTH_DISABLED in middleware) inside the schema or an explicit allow-list test.
- evidence: tests/unit/config (2 files); AUDIT D26/D27 fixed drift between code and .env.example; resetEnvCache() used by tests.

## nitksaa / ci-pipeline-github-actions  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: GitHub Actions pipeline: fresh-clone tree check, verify, evals, e2e, perf
- paths: .github/workflows/ci.yml, scripts/check-tracked-tree.mjs, playwright.config.ts, vitest.config.ts
- summary: Five jobs: fresh-clone (check:tree: git check-ignore --no-index across src/tests/evals/scripts/docs/.github plus on-disk-vs-tracked), verify (postgres:16 service, npm ci, create test DB, db:migrate x2, db:seed x2, format:check, typecheck, lint, vitest, test:perf at PERF_COUNT=50000, build), evals (3 outcomes), e2e (Playwright chromium against a production build, uploads report and a11y measurements).
- interface: npm run check:tree, typecheck, lint, format:check, test, test:perf, test:e2e, build.
- external: GitHub secrets AWS_ACCESS_KEY_ID, SARVAM_API_KEY, GitHub variable AI_GATES_WAIVED
- parameterise: Drop the evals job if no AI; keep fresh-clone first, it catches unanchored .gitignore patterns that swallow source.
- evidence: Each step exists because an audit found its absence (D0 ignored src/lib/storage; perf suites never ran; format:check missing).

## tcktng / railway-deploy-and-ci  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Railway deploy config, GitHub Actions CI and env-contract convention
- paths: railway.toml, .github/workflows/ci.yml, .nvmrc, package.json, .env.example, .mcp.json, eslint.config.mjs, tsconfig.json
- summary: Nixpacks Railway service that migrates on start with a healthcheck, a CI workflow on Postgres 16 that migrates, seeds, typechecks, lints, runs every suite and builds, and .env.example as the single env-var contract.
- interface: railway.toml: builder nixpacks (nodejs_20), buildCommand 'npm install && npx prisma generate && npm run build', startCommand 'npx prisma migrate deploy && npm run start', healthcheckPath '/', healthcheckTimeout 300, restartPolicy on_failure max 3 (more: platform.md)
- external: DATABASE_URL, RAILWAY_API_TOKEN (name referenced in .mcp.json)
- parameterise: App name, healthcheck path (a dedicated /api/health route is better than '/'), start command.
- evidence: Railway deploys main itself after CI. No Dockerfile. Observability is console logs only.

## vep / railway-docker-deploy-kit  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Railway three-service deploy kit with runbook
- paths: apps/api/Dockerfile, apps/web/Dockerfile, apps/ai-gateway/Dockerfile, apps/api/railway.json, apps/web/railway.json, apps/ai-gateway/railway.json, docs/deploy-railway.md
- summary: Per-service Dockerfiles (node:22-alpine with corepack pnpm and --frozen-lockfile --filter, python:3.11-slim), railway.json with DOCKERFILE builder, healthcheck path, timeout 120 and ON_FAILURE restart max 5, plus a runbook listing env var names and hard-won lessons (watchPatterns must include /packages/**, force redeploy via the serviceInstanceRedeploy mutation, IPv6 private network vs IPv4 gateway bind). The watchPatterns fix is not in the committed railway.json. No .dockerignore, no HEALTHCHECK, containers run as root.
- interface: Dockerfiles, railway.json, deploy doc env var table
- external: Railway, env DATABASE_URL, env AI_GATEWAY_URL, env API_URL, env PORT
- parameterise: Service names and ports; add watchPatterns to the committed config; pin base image digests; non-root user; .dockerignore.
- evidence: Live Railway deployment verified per docs/prd-traceability.md; deploy doc lessons

## web-dashboard / health-shutdown-ops-telemetry  [platform]  reuse=5 maturity=4 coupling=medium effort=S
- name: Health check, graceful shutdown and operations counters
- paths: server.js
- summary: /health verifies store writability and scheduler armed and returns 503 when degraded (detail only for signed-in sessions), GET /api/operations exposes admin-only counters, boot order is store, auth, token, session reaper, listen, scheduler, bot, and SIGTERM/SIGINT flush the store with a forced exit after SHUTDOWN_GRACE_MS.
- interface: GET /health, GET /api/operations, main(), shutdown handler
- external: SHUTDOWN_GRACE_MS, PORT
- parameterise: Add checks for the new app's dependencies.
- evidence: Docker HEALTHCHECK and railway.json healthcheck use /health.

## web-dashboard / ci-lint-gitleaks-workflow  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: CI: check, lint, UI test and gitleaks
- paths: .github/workflows/ci.yml, eslint.config.js
- summary: GitHub Actions jobs check (Node 22.12.x and 22.x matrix, npm run check plus node --check dashboard/*.js), lint (eslint --max-warnings 0), ui (Playwright chromium) and secrets (gitleaks-action v2 with full history); flat ESLint config with require-atomic-updates, no-return-await and no-async-promise-executor.
- interface: Workflow file and eslint.config.js
- external: gitleaks/gitleaks-action@v2, playwright 1.64.1, eslint 9.39.5
- parameterise: Script names and globals.
- evidence: Present in repo; no run history visible in the shallow clone.

## web-design / vercel-static-deploy-config  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Vercel static deploy config pattern
- paths: websites/mysore-yoga/vercel.json, vercel.json, websites/HOR/vercel.json
- summary: vercel.json with cleanUrls, trailingSlash false, nosniff, X-Frame-Options SAMEORIGIN, Referrer-Policy, /admin rewrite and long asset cache.
- interface: vercel.json keys cleanUrls, trailingSlash, headers, rewrites.
- external: 
- parameterise: Cache lifetime, add CSP, fingerprint assets.
- evidence: Live; immutable cache on non-fingerprinted app.js/styles.css is a stale-asset risk; Root Directory incident 2026-11-20.

## harness / installer-ci-pipeline  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Installer CI/CD: verify workflow, Windows and macOS installers, Release publishing
- paths: .github/workflows/ci.yml, .github/workflows/windows-installer.yml, .github/workflows/macos-installer.yml, package.json, .gitattributes, docs/decisions/0019-apple-silicon-installers-are-built-and-tested-on-macos.md
- summary: Verify Taskmith CI (format check, Playwright install, tests, build, e2e, e2e:aha, Electron smoke under xvfb with chrome-sandbox setuid); installer workflows build NSIS (unsigned, one-click, per-user) and macOS arm64 DMG and ZIP on a macos-15 runner (ad-hoc signed unless MAC_CSC_LINK, MAC_CSC_KEY_PASSWORD, APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID are set) and publish to an installer-<branch> GitHub Release.
- interface: npm run dist scripts; workflow_dispatch triggers.
- external: GitHub Actions, electron-builder, git-lfs, secrets MAC_CSC_LINK, MAC_CSC_KEY_PASSWORD, APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID (names only)
- parameterise: Parameterise app name and branch naming. GOTCHAS: Actions artifact quota filled up so installers go to a Release; a DMG can only be built and tested on a macOS runner; installers/Taskmith-Setup.exe is a git-LFS pointer.
- evidence: TESTS: the workflows are the tests. Documented in ADR-0019 and docs/TESTING.md.

## isw / railway-deploy-runbook  [platform]  reuse=4 maturity=4 coupling=low effort=M
- name: Railway deploy, rollback, key rotation and event-day runbook for a non-technical owner
- paths: docs/runbook.md, docs/launch-config.md, docs/launch-checklist.md, docs/launch-remaining-work.md
- summary: 1,196-line runbook (local trial, deploy and rollback, env vars, integration turn-on steps, roles and expiry, migrations, backups, event-day scale and incident handling, key rotation table, jobs table, health, learning, erasure, legal pages, storage, PDF, public API, consent, member card), plus a launch config reference, a launch checklist and a remaining-work log. No railway.json or Dockerfile is committed on purpose: all service config lives in the dashboard.
- interface: Markdown documents.
- external: Railway services web, club, worker, site, Postgres, Redis, RAILWAY_ENVIRONMENT_NAME
- parameterise: Template with app-specific sections generated from module manifests.
- evidence: Authored alongside the launch-hardening packages and used as the owner's operating guide; the lessons in it come from real incidents.

## stridez / deploy-railway-prepare-bootstrap  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Railway deployment with a prepare step, seed interlock and bootstrap pipeline
- paths: railway.json, scripts/deploy-prepare.ts, scripts/bootstrap.ts, scripts/seed.ts, docs/deployment.md, tests/deployment/seed-demo.test.ts
- summary: railway.json: NIXPACKS build, npm run build, npm run start, preDeployCommand npm run deploy:prepare, healthcheck /api/health with a 120 s timeout, restart ON_FAILURE up to 3, one replica. deploy-prepare runs migrations and, only when STRIDEZ_SEED_DEMO=1 and the database is entirely empty (users, meetings and invoices all zero), seeds demo data. bootstrap runs the ordered pipeline (migrate, seed, rating method, standards, pipeline, search index, previews, settle selections, demo credentials) with --fresh and --minimal and dynamic imports that skip modules not yet built.
- interface: npm run deploy:prepare; npm run bootstrap -- [--fresh/--minimal]; railway.json fields; /api/health.
- external: env: DATABASE_URL, AUTH_SECRET, APP_URL, STRIDEZ_SEED_DEMO, STRIDEZ_ALLOW_UNCONFIGURED
- parameterise: Add a Dockerfile (none exists) and a second platform recipe; replace the rating-specific bootstrap steps with a registry each module contributes to.
- evidence: tests/deployment/seed-demo.test.ts (3), startup (6), health (4).

## tcktng / guarded-demo-mode-and-seed  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: Gated demo mode: boot warnings, guarded auto-seed and protected seed route
- paths: src/instrumentation.ts, src/lib/auto-seed.ts, src/lib/seed-demo.ts, src/lib/seed-festival.ts, src/app/api/seed/route.ts, prisma/seed.ts, prisma/seed-festival.ts, prisma/seed-promoter-demo.ts, scripts/test-auto-seed.ts
- summary: Demo mode that is safe to ship: boot-time warnings when demo auth or mock payments are on in production, an auto-seed that only runs on an empty database in a production demo with no gateway, under a Postgres advisory lock, and a seed route that needs admin plus an explicit flag.
- interface: instrumentation.ts: demoModeWarnings({nodeEnv, demoAuth, mockPayments, gatewayConfigured}) returns warning lines; register() sets TZ, logs warnings, starts the scheduler, calls autoSeedDemoIfEmpty (more: platform.md)
- external: AUTO_SEED_DEMO, ALLOW_SEED, DUMMY_AUTH, ALLOW_MOCK_PAYMENTS
- parameterise: seed-demo.ts (990 lines) is the sample catalogue and is domain content; keep the guard logic only.
- evidence: Suite test-auto-seed, test-prod-config. POST /api/seed was once unauthenticated and wiped data.

## web-design / clean-urls-migrator-verifier  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: Clean-URL migrator and local verifier
- paths: tools/fix_clean_urls.py, tools/verify_clean_urls.py
- summary: Rewrites canonicals, og:url, JSON-LD, sitemap, search-index, llms and internal links to extensionless URLs and verifies with a local http.server subclass emulating Vercel cleanUrls.
- interface: python tools/fix_clean_urls.py; python tools/verify_clean_urls.py.
- external: Python stdlib http.server
- parameterise: Site dir, domain, trailing-slash policy.
- evidence: Run on 101 pages 2026-12-03 after the 308 redirect finding; CleanUrlHandler tested locally.

## cc / nextjs-vercel-prisma-deploy  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Next.js + Prisma + Vercel deploy baseline
- paths: agencyos/vercel.json, agencyos/package.json, agencyos/.env.example, agencyos/next.config.ts, agencyos/tsconfig.json, agencyos/eslint.config.mjs, agencyos/postcss.config.mjs, agencyos/.gitignore
- summary: Vercel project config (framework nextjs, region bom1) plus the scripts that make Prisma work on Vercel: `postinstall: prisma generate` and `build: prisma generate && next build`; db:push/db:seed/db:reset scripts; path alias @/* -> src/*; ESLint 9 flat config with eslint-config-next.
- interface: npm run dev/build/start/lint/db:push/db:seed/db:reset; vercel.json {framework, regions}; .env.example lists DATABASE_URL, NEXTAUTH_URL, NEXTAUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
- external: next 16.1.6, react 19.2.3, prisma/@prisma/client 5.22.0, tsx ^4.21.0 (seed runner), eslint ^9 + eslint-config-next 16.1.6, tailwindcss ^4 + @tailwindcss/postcss, env: DATABASE_URL, NEXTAUTH_URL, NEXTAUTH_SECRET/AUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
- parameterise: regions (bom1 = Mumbai) per app, project name, env var set per generated app, add engines/node version and CI
- evidence: Verified in a scratch copy: `npm ci`, `prisma generate`, `tsc --noEmit` (clean) and `next build` (Next 16.1.6 Turbopack, 33 routes) all succeed; deployed to Vercel per WORK_LOG (PR #18 'add-live-data-pages')

## edubuddy / railway-standalone-docker-deploy  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Railway Docker standalone deploy recipe
- paths: Dockerfile, railway.toml, next.config.ts, DEPLOYMENT.md, .env.example
- summary: Multi-stage node:22-alpine build with pnpm via corepack, Next standalone output, non-root runner, migration tooling copied into the runner, Docker HEALTHCHECK, and railway.toml with a Dockerfile builder, healthcheck path, restart policy and preDeployCommand running migrations.
- interface: railway.toml: builder DOCKERFILE, startCommand node server.js, healthcheckPath /api/health, healthcheckTimeout 120, restart ON_FAILURE max 3, preDeployCommand node_modules/.bin/tsx src/db/migrate.ts.
- external: Railway, env: DATABASE_URL, DATABASE_SSL, DATABASE_POOL_MAX, NODE_ENV, PORT, HOSTNAME, NEXT_TELEMETRY_DISABLED
- parameterise: App name, migration command, extra runtime packages copied into the runner (tsx, drizzle-orm, pg), pnpm version pin (add packageManager), health path. Do not add a Nixpacks build command; the build must not touch the database.
- evidence: Documented with a checklist and lessons; no evidence in the repo it was ever deployed; Docker build and Railway flow not verified by this survey.

## nitksaa / docker-railway-deploy-kit  [platform]  reuse=5 maturity=3 coupling=low effort=M
- name: Docker, compose and Railway three-service deploy kit
- paths: Dockerfile, docker-compose.yml, railway.json, railway.worker.json, railway.cron.json, .dockerignore, docs/OPERATIONS.md
- summary: 3-stage node:22-bookworm-slim image (deps, builder, runner; npm prune --omit=dev; non-root uid 1001; HEALTHCHECK curl /robots.txt; tsx kept as runtime dep); compose with db (postgres:16), one-shot migrate, web, worker, cron; Railway: one config file per service (web has preDeployCommand npm run db:setup so migrations run once per deploy, worker and cron are start-command-only with ON_FAILURE restart), healthcheckPath /robots.txt, timeout 300.
- interface: npm run start, worker, cron, db:setup.
- external: PORT, DATABASE_URL, CRON_SECRET, APP_URL, POSTGRES_PASSWORD (compose, dev default)
- parameterise: next start must not pin -p 3000 (Railway assigns PORT); compose default POSTGRES_PASSWORD is a dev placeholder; a repo-root railway.json applies to every service built from it hence three files; managed Postgres must allow CREATE EXTENSION; local storage is ephemeral.
- evidence: The Docker image build could not be verified in the original sandbox (Docker Hub rate limit, npm 'Exit handler never called'); Railway notes in OPERATIONS.md come from actual deploy attempts.

## vep / ci-pipeline-template  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: GitHub Actions pipeline with boundary, SBOM, TS, Python and web-vitals jobs
- paths: .github/workflows/ci.yml, turbo.json, package.json, pnpm-workspace.yaml, tsconfig.base.json
- summary: Five jobs: boundary (model boundary and secrets), sbom (cdxgen), typescript (typecheck, lint, test), ai-gateway (pytest plus blocking evals), web-vitals (next build plus bundle budget). Turbo pipeline with build/typecheck/test depending on ^build; shared strict tsconfig.base. Missing: dependabot, Playwright e2e, ESLint or Prettier, docker-compose, husky.
- interface: workflow jobs; turbo tasks build, typecheck, lint, test
- external: GitHub Actions, pnpm, turbo, cdxgen
- parameterise: Job list and Node and Python versions; add real lint and format; web lint and test are echo stubs today.
- evidence: runs on every push

## web-dashboard / container-deploy-docker-railway  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Docker, Railway and compose deployment recipe
- paths: Dockerfile, docker-entrypoint.sh, railway.json, docker-compose.monitor.yml, .dockerignore, .env.example
- summary: node:22-alpine image with chromium, ssh client and su-exec, npm ci --omit=dev, an entrypoint that chowns the mounted volume then drops to the node user (honours RAILWAY_VOLUME_MOUNT_PATH), HEALTHCHECK on /health, railway.json with restart ON_FAILURE x5, compose with a named volume and required secrets, and an env example with placeholders only.
- interface: Dockerfile, docker-entrypoint.sh, railway.json, docker-compose.monitor.yml
- external: PORT, DATA_DIR, RAILWAY_VOLUME_MOUNT_PATH, PUPPETEER_EXECUTABLE_PATH, DASHBOARD_SECRET, DASHBOARD_PASSWORD_HASH, TRUST_PROXY
- parameterise: Drop apk packages the app does not need (chromium, sshpass); the volume at /app/data is mandatory.
- evidence: MONITORING.md states the Dockerfile and entrypoint were never build-tested by the author, so treat as unverified.

## assetbot / systemd-service-and-timer-units  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: systemd service, oneshot job and timer unit set with restart script
- paths: assetbot.service, assetbot-cleanup.service, assetbot-cleanup.timer, restart.sh
- summary: Complete non-container deployment recipe: a long-running service (EnvironmentFile=.env, Restart=always, RestartSec=10, PYTHONUNBUFFERED=1, xvfb-run wrapper, ExecStartPre that kills stale processes), a Type=oneshot job unit plus a daily Persistent timer with randomised delay, and restart.sh that restarts through systemd and prints status.
- interface: [Service] Type=simple, User=root, WorkingDirectory=/root/assetbot, EnvironmentFile=/root/assetbot/.env, Environment=DISPLAY=:99, Environment=PYTHONUNBUFFERED=1, ExecStartPre=-/bin/bash -c 'pkill -9 -f assetbot.py 2>/dev/null ; sleep 2', ExecStart=/usr/bin/xvfb-run -a /root/assetbot/.venv/bin/python3 /root/assetbot/assetbot.py, Restart=always, RestartSec=10; [Install] WantedBy=multi-user.target. C…
- external: systemd, xvfb-run, /root/assetbot/.env (EnvironmentFile), venv at /root/assetbot/.venv
- parameterise: Template variables APP_NAME, APP_DIR, RUN_USER, EXEC_CMD, ENV_FILE, SCHEDULE; add a dedicated non-root user (which also lets Chromium run without --no-sandbox), NoNewPrivileges, ProtectSystem, PrivateTmp, and network-online.target ordering; drop the redundant DISPLAY=:99 when xvfb-run -a is used; add StartLimitBurst; generate the units and README commands from one manifest.
- evidence: README gives the install and ops commands (cp to /etc/systemd/system, daemon-reload, enable --now, systemctl status, journalctl -u assetbot -f); the app is evidently run this way; no tests.

## assetbot / env-config-optional-integrations-status  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Env-driven config, optional-integration toggles and /status capability report
- paths: .env.example, .gitignore, assetbot.py, gdrive_cleanup.py, gathos.py
- summary: Configuration pattern used throughout: load_dotenv() then os.environ.get(NAME, default); optional features switched on by presence of their key (GATHOS_IMAGE_API_KEY enables /generate; GDRIVE_FOLDER_ID plus an existing key file enables the Drive fallback); .env.example documents each variable with a comment including the Shared Drive pitfall; fail-fast on the bot token, warn on the Magnific key; /status prints a checklist of what is configured without showing any value; .gitignore keeps .env, cookies/*.json/*.txt, downloads/, logs and the service-account file out of git while cookies/.gitkeep…
- interface: cmd_status (assetbot.py 437-460) output lines: 'Freepik/Magnific API key: ✅/❌ not set', 'Envato cookies: ✅ (N cookies)/❌ missing cookies/envato.json', 'Gathos image generation: ✅/➖ not configured', 'Google Drive fallback (>50MB): ✅/➖ not configured'. oc helper env(name, default=None) raises RuntimeError('Missing env var: NAME') when unset and no default.
- external: python-dotenv==1.0.1, TELEGRAM_BOT_TOKEN, MAGNIFIC_API_KEY, ALLOWED_CHAT_IDS, GATHOS_IMAGE_API_KEY, GDRIVE_SERVICE_ACCOUNT_JSON, GDRIVE_FOLDER_ID, GDRIVE_RETENTION_DAYS, ENVATO_COOKIES_JSON (oc), MAX_FILE_MB (oc)
- parameterise: Replace scattered os.environ.get with one typed settings object (pydantic-settings or a dataclass) that validates, reports missing-required and conditionally-required vars, and exposes a redacted dump; build /status from a registry of capabilities (each downloader/integration reports its own status); add a startup self-check that fails loudly instead of at first use; add cookie-expiry warnings.
- evidence: Consistent across all four Python files; README refers to /status for config checks; .env.example kept in step with code (7 variables); no tests.

## clinicos / health-check-endpoint  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Health and readiness endpoints
- paths: backend/src/routes/health.js, backend/src/routes/superadmin.js
- summary: GET /api/health pings Postgres and Redis; returns 503 degraded if Redis is down even though Redis is optional; superadmin system health and db-stats.
- interface: GET /api/health, GET /api/superadmin/system/health, /system/db-stats.
- external: pg, ioredis
- parameterise: Separate liveness and readiness; treat Redis as optional.
- evidence: Railway healthcheck target; Redis coupling can fail deploys (verified by reading).

## clinicos / railway-monorepo-deploy  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Railway monorepo deploy config
- paths: railway.toml, package.json, backend/package.json
- summary: NIXPACKS build of frontend then backend install, start runs migrations then the Express app serving the SPA; healthcheck /api/health; restart ON_FAILURE x10.
- interface: railway.toml build, start and healthcheck settings.
- external: Railway, NIXPACKS
- parameterise: Use npm ci, move migrations to a pre-deploy step, add advisory lock.
- evidence: Live deployment documented in progress.md; build command deletes lockfiles (non-reproducible); no CI or Docker.

## ecom / deploy-config-render-railway-docker  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Render blueprint, Railway config, Dockerfile and Procfile for a web + optional worker app
- paths: Dockerfile, Procfile, railway.toml, render.yaml, runtime.txt, requirements.txt, .env.example, .gitignore
- summary: Same gunicorn gevent command across Procfile, Dockerfile and render.yaml; render.yaml wires a free Postgres via fromDatabase, generateValue SECRET_KEY, sync:false secrets and a commented worker service; Railway uses a Dockerfile builder with on_failure restarts and a /login healthcheck.
- interface: Config files; env names PORT, PLAYWRIGHT_BROWSERS_PATH, INLINE_WORKER and the app env list
- external: Render, Railway, Docker base image mcr.microsoft.com/playwright/python:v1.44.0-jammy
- parameterise: Service/db names, region/plan, Playwright pin, health path (add /healthz liveness vs readiness), non-root USER, lockfile, .dockerignore, complete .env.example
- evidence: Deploy descriptors for two platforms plus a commit fixing gunicorn[gevent]; no HEALTHCHECK, runs as root, .env.example lacks Stripe/Resend/FROM_EMAIL/ADMIN_USER_IDS names.

## evntx / docker-compose-dockerfiles  [platform]  reuse=4 maturity=3 coupling=low effort=M
- name: Docker images, compose stack and AWS deploy runbook
- paths: apps/web/Dockerfile, apps/worker/Dockerfile, docker-compose.yml, .dockerignore
- summary: Two Dockerfiles on node:22-bookworm-slim using pnpm fetch plus frozen offline install, non-root user and a web healthcheck on /login; the worker image adds Debian chromium and runs tsx
- interface: docker compose up; profiles; images @manch/web and @manch/worker; env tables in DEPLOY.md.
- external: Docker, AWS (documented, not provisioned by code), env: all runtime variables in .env.example
- parameterise: Image names, regions, resource sizes; add infrastructure as code, none exists in the repo.
- evidence: DEPLOY.md says the images were never built in the dev container (no Docker daemon)

## expenseflow / telegram-webhook-admin-scripts  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Telegram webhook set, delete and inspect scripts
- paths: tools/set_webhook.py, tools/delete_webhook.py, tools/test_webhook.py
- summary: Three tiny CLI scripts that call setWebhook, deleteWebhook (needed before local polling) and getWebhookInfo (url, pending count, last error).
- interface: python tools/set_webhook.py; python tools/delete_webhook.py; python tools/test_webhook.py.
- external: requests (undeclared), env: TELEGRAM_BOT_TOKEN, WEBAPP_URL
- parameterise: Single CLI with subcommands; secret_token and drop_pending_updates options; share one registration code path with the app lifespan; declare the dependency.
- evidence: Written to solve real deploy and local-dev switching; no tests; import requests which is not in requirements.txt; allowed_updates differs from the lifespan call.

## expenseflow / env-config-and-url-normalisation  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Env-driven config conventions and public-URL normalisation
- paths: .env.example, .gitignore, bot/handlers/start_handler.py, bot/handlers/submit_handler.py, bot/handlers/auth_check.py, tools/sheets_sync.py
- summary: dotenv config with a documented .env.example, WEBAPP_URL trailing-slash and scheme normalisation (copied into three handlers), https-gating of the Mini App button, and credentials accepted as either a file path or inline JSON; .gitignore keeps the database and key file out of git.
- interface: .env.example lines 1-15; WEBAPP_URL normalisation at start_handler.py lines 10-12, submit_handler.py lines 12-14, auth_check.py lines 305-307; credentials loader sheets_sync.py lines 34-41.
- external: python-dotenv==1.0.1, env: TELEGRAM_BOT_TOKEN, BOSS_TELEGRAM_ID, ACCOUNTS_CHAT_ID, DATABASE_PATH, GOOGLE_SHEETS_ID, GOOGLE_SERVICE_ACCOUNT_JSON, SHEETS_SYNC_INTERVAL_MINUTES, WEBAPP_URL, USE_WEBHOOK, PORT
- parameterise: One typed config object validated at boot (pydantic-settings), generated .env.example, no import-time side effects, strict boolean parsing.
- evidence: Live config; no tests; USE_WEBHOOK and PORT missing from .env.example; ids parsed with int() at import so blank values crash some modules.

## gmblr / railway-docker-release-kit  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Railway/Docker release kit (two-stage images, allowlist ignore files, API bundle script)
- paths: Dockerfile, infrastructure/api/Dockerfile, railway.toml, infrastructure/api/railway.toml, .dockerignore, .railwayignore, scripts/package_api.py, docs/runbooks/railway-backend.md, docs/product/deployment.md
- summary: A web image (node:22.22-alpine two-stage, non-root, dist only) and an API image (python:3.13-slim, non-root uid 10001, allowlisted source only) with Railway TOMLs (Dockerfile builder, /health check 120 s, restart on failure), deny-all .dockerignore with an allowlist, and package_api.py that copies only non-test API/engine/migrations source into a unique .deploy folder for 'railway up --path-as-root'.
- interface: railway up <dir> --path-as-root --no-gitignore --project <p> --environment <e> --service <s> --detach -m <msg>; python scripts/package_api.py
- external: Railway CLI, Docker, env: PORT, API_ORIGIN, RAILWAY_DEPLOYMENT_DRAINING_SECONDS
- parameterise: Parameterise service names/ids, image tags and ignore allowlists; add digest-pinned bases and a docker-build CI step.
- evidence: Web image built and served every route with a real Docker daemon on 12 Oct 2026; API image never built; staging deployed from local source.

## planet-group / build-validate-audit-deploy-pipeline  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Ordered per-tenant build, audit and Cloudflare Pages deploy scripts
- paths: tools/build.mjs, tools/build-all.mjs, tools/deploy.mjs, apps/site/package.json (build script), package.json (scripts)
- summary: Per tenant: assets -> validate -> astro build with CITY and PUBLISH_ONLY env -> audit. build-all discovers tenants then builds the Next dashboard with CITY_OS_ROOT. deploy.mjs always builds --publish-only first, supports --dry-run, requires CLOUDFLARE_API_TOKEN, then runs npx wrangler pages deploy dist/<id> --project-name <cloudflareProject>. Windows-aware npm/npx and shell flags. Gotchas: Railway's build runs every tenant build serially before the dashboard (linear growth; about 160 pages total today). wrangler is not a dependency (npx fetches the latest at deploy time, unpinned). deploy.mjs…
- interface: npm run city:build/city:deploy -- <id> [--publish-only/--dry-run]; npm run build (all tenants plus dashboard).
- external: env:CITY, env:PUBLISH_ONLY, env:CITY_OS_ROOT, env:CLOUDFLARE_API_TOKEN, env:CLOUDFLARE_ACCOUNT_ID, wrangler via npx
- parameterise: Step list from config; parallel matrix; pinned wrangler; status guard; upload artifacts instead of building on the host.
- evidence: Used for six tenants and on Railway. Tests: none

## planet-group / railway-dashboard-runtime  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Railway config, signal-forwarding Next start wrapper and health endpoint
- paths: railway.json, .nvmrc, tools/start-server.mjs, apps/dashboard/next.config.mjs, apps/dashboard/src/app/api/health/route.ts, docs/DEPLOYMENT.md
- summary: railway.json: builder RAILPACK, buildCommand npm run build, startCommand npm run start, healthcheckPath /api/health (120 s), restartPolicyType ON_FAILURE max 5; .nvmrc 22. start-server.mjs spawns next start -H 0.0.0.0 -p $PORT (default 3100) with CITY_OS_ROOT and forwards SIGINT/SIGTERM. next.config sets poweredByHeader false and outputFileTracingRoot to the monorepo root. /api/health (force-dynamic, public) returns {ok, status, cities, timestamp}. Gotchas: The dashboard writes data into the container filesystem so edits vanish on redeploy unless a Railway Volume is attached or changes are co…
- interface: railway.json; npm run start; GET /api/health.
- external: Railway, env:PORT, env:DASHBOARD_PASSWORD, env:SESSION_SECRET, env:CITY_OS_ROOT (set by start-server)
- parameterise: Separate DATA_DIR (volume) from code; boot preflight; cheap health that does not scan data; add a Dockerfile.
- evidence: Production Railway URLs recorded in cities/_network/network.json (dashboardUrl, siteUrl); step-by-step in DEPLOYMENT.md section 4. Tests: none

## rolo / flutter-android-ios-build-baseline  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Flutter Android/iOS build baseline (toolchain pins, R8 rules, permissions)
- paths: android/app/build.gradle, android/build.gradle, android/settings.gradle, android/gradle.properties, android/gradle/wrapper/gradle-wrapper.properties, android/app/proguard-rules.pro, android/app/src/main/AndroidManifest.xml, ios/Runner/Info.plist, pubspec.yaml, analysis_options.yaml, findings.md
- summary: Known-good pins: AGP 8.9.1, Gradle 8.11.1, Kotlin plugin 2.1.0, Java 17, compileSdk/targetSdk 36, minSdk 24, Flutter >=3.38.4 / Dart >=3.10.3 (lockfile). Release has minifyEnabled true with a long ProGuard keep list (Flutter, ML Kit, CameraX, zxing, flutter_contacts, Kotlin, ContentProvider subclasses, Google auth, Play Core dontwarn). Permissions CAMERA, READ/WRITE_EXTERNAL_STORAGE, READ/WRITE_CONTACTS, INTERNET. iOS usage strings for camera, photo library, contacts.
- interface: Gradle files, proguard-rules.pro, manifests.
- external: Android Gradle Plugin 8.9.1, JDK 17, flutter_lints ^5.0.0
- parameterise: applicationId, app label, permissions list from the module manifest; signing config from env; --dart-define for secrets. GOTCHAS: release is signed with the debug key (TODO in file); android.newDsl=false and enableJetifier=true are legacy flags; READ/WRITE_EXTERNAL_STORAGE are obsolete on API 33+; android/app/.cxx is committed (282 files) because .gitignore only covers android/.cxx; docs say Grad…
- evidence: build_log.txt (flutter build apk --release --verbose, Windows, Android Studio JBR) ends with exit code 1 from a Dart 'Not a constant expression' error (Theme.of(context) inside a const decoration at dashboard_screen.dart:783, since fixed); earlier debug attempts failed on the csv API change. The co…

## web-design / railway-docker-node-python-deploy  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Railway Docker image for Node plus Python tools
- paths: Dockerfile, railway.json, requirements.txt, package.json
- summary: node:20-alpine image with python3 venv, /health healthcheck and ON_FAILURE restart (max 5) on Railway.
- interface: Dockerfile builder; healthcheckPath /health.
- external: PORT, Railway volume /app/data (optional)
- parameterise: Package name (aiui-forex-wealth-landing), entrypoint, non-root user, lockfile.
- evidence: Deployed on Railway; no env wiring, no lockfile, runs as root.

## isw / db-backup-script  [platform]  reuse=5 maturity=2 coupling=low effort=S
- name: Nightly pg_dump to S3-compatible storage script
- paths: packages/db/scripts/nightly-backup.mjs, docs/runbook.md (Backups and restore test)
- summary: pg_dump piped through gzip and uploaded to an S3-compatible bucket with @aws-sdk/client-s3, with a documented restore test. It is not scheduled anywhere yet.
- interface: node packages/db/scripts/nightly-backup.mjs.
- external: @aws-sdk/client-s3, pg_dump binary, DATABASE_URL, BACKUP_DIR, S3_* or R2_* bucket variables
- parameterise: Retention, prefix and bucket from config; add a verify-by-restore job.
- evidence: Documented restore steps in docs/runbook.md; no spec; not on a schedule (Railway cron not configured).

## legalflow / render-blueprint-fastapi-postgres  [platform]  reuse=5 maturity=2 coupling=low effort=S
- name: Render Blueprint + deployment SOP for FastAPI/Postgres
- paths: render.yaml, architecture/deployment.md, .env.example, requirements.txt
- summary: Render Blueprint: python web service (pip install -r requirements.txt; uvicorn main:app --host 0.0.0.0 --port $PORT), free Postgres wired by fromDatabase connectionString, secrets as sync:false prompts, generateValue for the JWT secret, PYTHON_VERSION 3.10.0. SOP covers infra requirements, env vars, migration steps, webhook activation, post-deploy verification and safety rules (no SQLite in prod, HTTPS only, weekly DB backup). Gotchas: JWT_SECRET in the blueprint vs SECRET_KEY in the code (generated secret never used). ADMIN_TELEGRAM_ID provisioned but unused; TWA_URL/ALGORITHM/ACCESS_TOKEN_E…
- interface: render.yaml services[web] + databases[]; env var contract: DATABASE_URL, TELEGRAM_BOT_TOKEN, WEBAPP_URL, SECRET_KEY/JWT_SECRET, ADMIN_TELEGRAM_ID, PYTHON_VERSION
- external: Render.com, env: DATABASE_URL, TELEGRAM_BOT_TOKEN, WEBAPP_URL, JWT_SECRET, ADMIN_TELEGRAM_ID, PYTHON_VERSION
- parameterise: Service/DB names, plan, health check path, cron jobs, region, one env-var name per secret shared with code (single settings module).
- evidence: Authored; deploy not confirmed.

## assetbot / xvfb-headful-chromium-runtime  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Headful Chromium on a headless VPS (Xvfb) recipe
- paths: assetbot.service, README.md, assetbot.py, requirements.txt
- summary: The environment recipe that makes Playwright run non-headless on a server: system install via 'playwright install --with-deps chromium', the process wrapped in xvfb-run -a, Chromium launched with headless=False and --no-sandbox because it runs as root. Rationale is recorded: Cloudflare-style bot detection flags headless browsers more often than ones rendering into a virtual display.
- interface: playwright install --with-deps chromium; ExecStart=/usr/bin/xvfb-run -a <venv>/bin/python3 <app>; pw.chromium.launch(headless=False, args=_CHROMIUM_ARGS).
- external: xvfb (README does not list the apt package; presumably pulled in by playwright install --with-deps, unverified), playwright==1.50.0, Chromium
- parameterise: Provide an equivalent Dockerfile based on the official Playwright Python image plus xvfb-run; env flag HEADLESS=0/1; move the Chromium argument list to a shared module; version-pin check that the playwright package and installed browser match.
- evidence: README 'How it works' and Setup sections plus assetbot.service ExecStart; in production on the VPS; no tests.

## cohost / demo-account-seeding  [platform]  reuse=3 maturity=3 coupling=high effort=M
- name: Demo account seeding with env-or-random password
- paths: lib/demo/seed.ts, lib/demo/password.ts, scripts/seed-demo.ts, app/api/admin/reseed-demo/route.ts
- summary: seedDemoAccount creates or resets a fully populated demo host; the password comes from DEMO_ACCOUNT_PASSWORD or is generated (20 random chars); reseed is an admin or cron-secret route.
- interface: seedDemoAccount(), resolveDemoPassword(), generateDemoPassword().
- external: env DEMO_ACCOUNT_PASSWORD
- parameterise: Seed content and the demo identity (demo@hostivate.com is hard-coded in seed.ts and public-site/demo-listing.ts).
- evidence: Tests: auth-demo-password, public-demo-listing.

## harness / hosting-publish-vercel-railway  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: One-click publish to Vercel and Railway
- paths: server/engine/hosting.ts, server/engine/siteApi.ts
- summary: Publishes a generated static site to Vercel (REST v13) or Railway using a token kept as hosting:<target> in the secret store; Railway has a 90,000 base64-character limit handled in code.
- interface: publish(target, files) returning URL or error.
- external: Vercel REST v13, Railway API, secret key hosting:<target>
- parameterise: Add a target per provider. GOTCHAS: Railway payload limit; tokens must not appear in problem reports.
- evidence: TESTS: tests/runtime/hosting.test.ts, site-publish.test.ts. Only exercised against fakes.

## planet-group / multi-host-static-server  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Host-header virtual-hosting static server for built tenants
- paths: tools/serve-site.mjs
- summary: Zero-dependency Node http server for dist/<tenant>: resolves the tenant by (1) /c/<id>/ path prefix, (2) Host header via a domain map (domain, www.domain, <id>.localhost), (3) ?city= query plus cookie, (4) planet_city cookie, else default CITY; /switch/<id> sets the cookie and redirects; /_network/health lists configured and built tenants; traversal-safe file resolution with directory index and .html fallback, per-tenant 404.html, no-cache for HTML and 1 h otherwise, nosniff and X-Planet-City headers. Builds the default tenant at boot if dist is missing. Gotchas: The tenant route map is rebui…
- interface: env PORT (default 4321), CITY; routes /_network/health, /switch/<id>, /c/<id>/*.
- external: node:http, no deps
- parameterise: Config-driven host map; compression and cache headers by extension; ETag.
- evidence: network.json records a Railway siteUrl service; docs/DEPLOYMENT.md section 5 describes virtual hosting. Tests: none

## web-design / wp-theme-bootstrap-kit  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: WordPress theme build, package and local-dev kit
- paths: tools/build_theme.py, tools/build_brev_theme.py, tools/zip_theme.py, tools/setup_wordpress.py, tools/start_docker.py, docker-compose.yml, entrypoint.sh
- summary: Tailwind theme build, zip packaging, docker-compose WordPress + MySQL stack, wp-cli bootstrap through docker exec and Apache rewrite setup.
- interface: python tools/build_theme.py, zip_theme.py, setup_wordpress.py, start_docker.py.
- external: Docker, tailwindcss ^3.4.1, wp-cli.phar, WORDPRESS_DB_PASSWORD, MYSQL_ROOT_PASSWORD
- parameterise: Theme slug, container name, credentials from env, pinned image tags.
- evidence: Used to ship brev and restaurant themes; hard-coded dev passwords and unpinned wordpress:latest; container name restaurant_wp_site hard-coded.

## web-design / hostinger-htaccess-static-hosting  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Hostinger/LiteSpeed .htaccess pattern
- paths: .htaccess
- summary: Force HTTPS, no-cache for index.html, gzip and expires headers for Apache/LiteSpeed static hosting.
- interface: 
- external: 
- parameterise: 
- evidence: In use on Hostinger; no tests.

## cc / node-docker-multistage-healthcheck  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Node multi-stage Dockerfile + compose with healthcheck
- paths: Dockerfile, Dockerfile.dev, docker-compose.yml, .env.example, .gitignore
- summary: node:20-alpine two-stage build (npm ci + tsc, then prod-only deps), non-root user nodejs:1001, HEALTHCHECK via wget on /health, docker-compose with `app` (prod) and `dev` (bind mount + hot reload) services and a ${PORT:-3000} mapping.
- interface: docker build -t cc-app .; docker-compose up app / dev; HEALTHCHECK GET http://localhost:3000/health
- external: node:20-alpine, env: NODE_ENV, PORT
- parameterise: Commit a lockfile (npm ci needs it), replace deprecated `npm ci --only=production` with `--omit=dev`, parameterise the port in HEALTHCHECK/EXPOSE, add .dockerignore, drop obsolete compose `version: '3.8'`
- evidence: No evidence it was ever built: the repo has no root lockfile so `npm ci` in the builder stage cannot succeed

## gmblr / github-actions-verify-pipeline  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: GitHub Actions verify workflow with PostgreSQL service job
- paths: .github/workflows/verify.yml
- summary: Two jobs on push and pull_request: verify (npm ci, lint, vitest, build, ruff, pytest, Playwright install, test:research) and postgres (postgres:17-alpine service, PG integration tests, then the whole API suite with GMBLR_TEST_ALL_ON_POSTGRES=1).
- interface: on: [push, pull_request]; jobs verify, postgres
- external: actions/checkout@v4, actions/setup-node@v4, actions/setup-python@v5, postgres:17-alpine
- parameterise: Add docker build for both images, test:server, cache keys, matrix over Node/Python versions, and a status check that fails loudly on billing blocks.
- evidence: Blocked since 24 Sep 2026 by account billing; never observed green in the docs; does not run test:server or build either Docker image.

## isw / ci-github-actions  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: GitHub Actions pipeline (lint, typecheck, e2e matrix, build, audit)
- paths: .github/workflows/ci.yml
- summary: Jobs: lint-and-typecheck, e2e-web, e2e-club, a11y-web, build (production builds of web, club and site plus worker typecheck), e2e-extra (matrix of 8), e2e-site and a non-blocking pnpm audit --prod --audit-level=high. Postgres service container, Node 22, all providers on dev so no real credentials are needed.
- interface: workflow file.
- external: GitHub Actions, postgres service image, throwaway CI-only DB and auth placeholders (kind only)
- parameterise: Matrix from workspace list; cache keys; env block from a shared template.
- evidence: Never actually ran (billing blocked); no check ever gated a merge. Treat as an unverified template.

## planet-group / github-actions-tenant-matrix-workflow  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Scheduled GitHub Actions matrix: discover tenants, refresh data, build, optional GSC sync and deploy
- paths: .github/workflows/city-os-deploy.yml
- summary: Two jobs. discover lists tenant folders containing city.json (optionally filtered by workflow_dispatch input city) and emits a JSON array; build-and-deploy runs a fail-fast:false matrix with Node 22 and npm cache, npm ci, refreshes events, event media, newsletter and assets, runs city:build --publish-only, optional GSC sync, reads status and cloudflareProject from city.json and deploys with wrangler only when status=live and the token is present. Cron 30 2 * * * (08:00 IST). Gotchas: Step-level env is used in the same step's if: (env.GSC_SERVICE_ACCOUNT_JSON != '' and env.CLOUDFLARE_API_TOKEN…
- interface: workflow_dispatch input city; secrets CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GSC_SERVICE_ACCOUNT_JSON.
- external: actions/checkout@v4, actions/setup-node@v4, Cloudflare Pages, secrets: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GSC_SERVICE_ACCOUNT_JSON
- parameterise: Pass inputs through env; job-level env for conditions; add a pull_request job running validate+audit; commit-back or artifact step; GitHub environments.
- evidence: Present in repo; all tenants are status preview so the deploy branch has never had a reason to run. Tests: none

## getfit / railway-deploy-api-scripts  [platform]  reuse=2 maturity=2 coupling=medium effort=S
- name: Railway GraphQL deploy helper scripts
- paths: scripts/trigger-deploy.js, scripts/check-deploy-status.js, scripts/poll-status.js, scripts/fetch-build-log.js, scripts/manage-getfit.js, scripts/test-railway.js
- summary: Six Node scripts calling the Railway GraphQL v2 API (serviceInstanceRedeploy, deployments, buildLogs, serviceDomainCreate, a projects/services/domains probe). Each duplicates its own sendGraphQL and each hardcodes a Railway API token and project/service/environment identifiers (see secrets).
- interface: node scripts/<name>.js
- external: Railway GraphQL v2 (backboard.railway.com/graphql/v2)
- parameterise: Token, project, service and environment ids must come from env vars; share one client.
- evidence: No tests; committed credential. Rewrite as one script reading the token from an env var.

## legalflow / railway-graphql-deployer  [platform]  reuse=2 maturity=1 coupling=low effort=S
- name: Railway GraphQL deploy script
- paths: tools/railway_deploy.py (209 lines)
- summary: Script driving Railway's GraphQL API (backboard.railway.app/graphql/v2): verify token (me), inspect project, find or create a service, connect a GitHub repo (serviceSourceUpdate), upsert every .env var except DATABASE_URL (variableCollectionUpsert), trigger deploy with serviceInstanceRedeploy fallback. Gotchas: A Railway API token and project id are hard-coded in the file (committed secret: rotate, read from env). Executes at import (no __main__ guard). Pushes ALL .env values (including secrets) to Railway.
- interface: python tools/railway_deploy.py (steps 1-6 print progress)
- external: Railway GraphQL API, env (should be): RAILWAY_TOKEN, RAILWAY_PROJECT_ID
- parameterise: Token/project/repo from env or CLI; dry-run; variable allow-list; main guard.
- evidence: No evidence of a successful run; no tests.

## rolo / nextjs16-backend-scaffold  [platform]  reuse=2 maturity=1 coupling=low effort=S
- name: Next.js 16 App Router backend-for-mobile scaffold
- paths: backend/package.json, backend/tsconfig.json, backend/eslint.config.mjs, backend/next.config.ts, backend/.gitignore, backend/src/app/layout.tsx, backend/src/app/page.tsx
- summary: create-next-app 16.1.6 with React 19.2.3 and TypeScript 5, '@/*' path alias, ESLint 9 flat config (next core-web-vitals + typescript), .env* ignored, generated Prisma client ignored, postinstall 'prisma generate'. API lives under src/app/api/**/route.ts.
- interface: npm scripts dev/build/start/lint.
- external: next 16.1.6, react 19.2.3, typescript 5.9.3, eslint 9.39.3
- parameterise: Replace with the Foundry backend template (health route, structured logger, env validation, middleware with auth and rate limit, vercel.json crons).
- evidence: Boilerplate home page and 'Create Next App' metadata untouched. No vercel.json, no health route, no middleware/CORS, no cron config, no tests. Declared but unused deps: bcryptjs, jsonwebtoken, uuid, @neondatabase/serverless, @google-cloud/local-auth, googleapis. Tests: None.
