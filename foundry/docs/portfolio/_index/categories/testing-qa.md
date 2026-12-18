# testing-qa  (67 modules in 20 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## content-machine / fake-network-test-harness  [platform]  reuse=5 maturity=5 coupling=low effort=M
- name: Fake-network pytest harness with 4-layer network guard
- paths: tools/conftest.py, tools/fake_postiz.py, tools/fake_telegram.py, tools/fake_oauth.py, tools/fake_google.py, tools/fake_meta.py, tools/fake_x.py, tools/fake_linkedin.py, tools/fake_s3.py, tools/media_fixtures.py, tools/metrics_fixtures.py, tools/ui_dist.py, tools/testdata/layers_ai
- summary: conftest.py forces a temporary DB_PATH and GENERATED_MEDIA_DIR, removes the run folder at the end, switches off slow or paid features (IMAGE_QA, HOOK_TOURNAMENT, WRITE_ON_APPROVE, AI_KEY_PROBE), and installs a NetworkGuard across four layers (sockets, proxy env removal, requests adapter, http.client tunnels) so any test touching a non-loopback address fails even if the exception is swallowed; netguard.expect_blocked() is the opt-in. Fake servers run real HTTP on 127.0.0.1 with fault switches (unauthorized, drop_after_create, hang_after_create, quota_exceeded, rotate_refresh, lock_private, usa…
- interface: pytest fixtures; fake_<service>.py servers started by tests; DIRECT_API_BASE_<NAME> and TELEGRAM_API_BASE point code at them.
- external: pytest, env: ALLOW_TEST_API_BASES, DIRECT_API_BASE_<NAME>, TELEGRAM_API_BASE
- parameterise: Replace the fake servers with the new app's integrations; keep NetworkGuard verbatim.
- evidence: Tests: this is the test infrastructure for 199 test_*.py files (~5,164 test functions by grep); test_fake_networks and test_suite_tmp test the harness itself. Gotchas: the full suite takes about 25 minutes; no CI runs it; some tests drive the built dashboard and fail rather than skip when dist is m…

## evntx / testing-rls-golden-acceptance-harness  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Test harness: RLS auto-discovery, golden gates, PRD acceptance, property tests, perf budget
- paths: packages/db/test, packages/domain/tax/test, packages/core/test/acceptance/prd-7-2.test.ts, packages/core/test/acceptance/global-setup.ts
- summary: Vitest suites per package with global setups that migrate an isolated database; RLS suite that auto-discovers every tenant table; golden suites for tax, bank files, Tally XML and e-invoice
- interface: pnpm test, test:golden, test:rls, test:acceptance; helpers.ts fixtures; vitest configs.
- external: vitest ^5.0.1, fast-check ^4.10.2, DATABASE_URL_TEST, DATABASE_OWNER_URL_TEST
- parameterise: Replace fixtures and golden content; keep auto-discovery of tables and the acceptance-from-PRD pattern.
- evidence: 1,576 to 1,628 vitest tests across packages (docs); CI gates.

## getfit / source-reading-invariant-tests  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Tests that read source to enforce architecture
- paths: src/modules/tenancy/call-sites.test.ts, src/modules/portability/export.test.ts, src/modules/tenancy/gates.test.ts, src/components/shell/nav-pages.test.ts, src/components/shell/shell-access.test.tsx, drizzle/parity.test.ts
- summary: Vitest tests that read source files and SQL as text to enforce rules: no app code may call can() or assertCan(), exports must not check account standing, every page needs a nav rule, derived gates cannot drift, and the SQL contains the RLS and append-only statements.
- interface: pattern: glob source, assert on text
- external: 
- parameterise: The rules; copy the helper that walks files.
- evidence: All six files run on every npm test.

## getfit / playwright-e2e-axe-suite  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Playwright e2e with axe accessibility and design-system enforcement
- paths: playwright.config.ts, e2e/accessibility.spec.ts, e2e/design-system.spec.ts, e2e/permissions.spec.ts, e2e/auth.spec.ts, scripts/e2e-auth.sh
- summary: 21 specs; accessibility.spec.ts runs axe over about 60 routes in both themes, design-system.spec.ts enforces docs/DESIGN.md, and scripts/e2e-auth.sh starts three fresh servers (demo, required with SHOW_CODE, required with setup key) with random secrets because limits and the once-only setup key live in memory.
- interface: npx playwright test; bash scripts/e2e-auth.sh
- external: @playwright/test 1.62.1, axe-core 4.13.0, PLAYWRIGHT_BASE_URL, PLAYWRIGHT_CHROMIUM_PATH, AUTH_REQUIRED_URL, AUTH_SETUP_URL, AUTH_SETUP_KEY, AUTH_E2E_PORT, CI
- parameterise: Route list, theme switch and seeded identities.
- evidence: 21 specs with about 502 test() calls (docs/COMPETITIVE_COVERAGE.md reports 1,175 browser tests as of 2026-10-20). When PLAYWRIGHT_BASE_URL is set no dev server is started; CI uses 2 retries and 1 worker.

## getfit / vitest-quality-gate-config  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Vitest config, server-only stub and one-command quality gate
- paths: vitest.config.ts, test/server-only-stub.ts, eslint.config.mjs, tsconfig.json, package.json
- summary: vitest includes src/**/*.test.ts(x) and drizzle/**/*.test.ts, aliases @ and stubs server-only; npm run verify = check:money, typecheck, lint, vitest run, check:fr. ESLint enforces eqeqeq, no-console (warn and error allowed) and unused-vars with an underscore prefix.
- interface: npm test, npm run verify
- external: vitest 2.1.9
- parameterise: Include globs and the verify step list.
- evidence: Used daily; but no CI workflow runs it (.github is absent) and tsconfig.json still lists stale .next-rc2, .next-rc3 and .next-verify type dirs.

## getfit / design-e2e-assertion-suite  [experience]  reuse=5 maturity=5 coupling=medium effort=M
- name: Playwright + axe design-system conformance suite
- paths: e2e/design-system.spec.ts, e2e/accessibility.spec.ts, playwright.config.ts
- summary: Asserts computed styles rather than screenshots: type scale, typefaces, tracking, pills, depth and corners, row pitch, measure, two themes, accent, sidebar and rail, phone, filter chips, section tabs, 44px touch targets, name-with-count, heading outline, focus ring, icons, print, empty state, overlay focus, self-explaining figure, hidden requirement ids. axe runs on every route in both themes.
- interface: 
- external: @playwright/test ^1.49, axe-core ^4.13
- parameterise: Route lists and login fixture; token names. Cash close and Opening checklist are not yet in the route lists.
- evidence: Seen but not run in this survey.

## harness / test-infra-fixtures-and-cleanup  [platform]  reuse=5 maturity=5 coupling=low effort=M
- name: Test infrastructure: ManualClock, temp cleanup, fake services
- paths: tests/tmp-cleanup.ts, tests/runtime/helpers.ts, tests/brain/fixtures.ts, tests/runtime/fixtures, tests/runtime/control-fixture.ts
- summary: node:test via tsx with a preload that deletes mkdtemp folders at process end (the suite once filled a disk with tens of thousands), a ManualClock, tempDir helper, fake long-running adapter, a fixed NOW, and a family of fake services (dns, api, mcp http and stdio, wordpress, shopify, youtube, google, meta, hermes) plus recorded CLI streams and an OpenAPI golden.
- interface: npm test runs tsx --import ./tests/tmp-cleanup.ts --test 'tests/**/*.test.ts'.
- external: node:test, tsx 4.23.15
- parameterise: Lift tmp-cleanup.ts and helpers into a Foundry test kit. GOTCHAS: a failing run keeps its folders; Windows temp-dir lock cleanup needed a fix.
- evidence: TESTS: tests/foundation/tmp-cleanup.test.ts; the harness runs 523 test files (about 7,554 declarations).

## nitksaa / a11y-measurement-harness  [experience]  reuse=5 maturity=5 coupling=medium effort=M
- name: Accessibility measurement harness (axe + measured metrics)
- paths: tests/a11y/measure.ts, tests/a11y/public-surfaces.spec.ts, tests/a11y/internal-screens.spec.ts, tests/a11y/keyboard.spec.ts, tests/e2e/fixtures/a11y.ts, tests/unit/public/axe.ts, tests/unit/public/a11y.test.tsx, docs/ACCESSIBILITY.md, playwright.config.ts
- summary: Playwright + @axe-core/playwright projects (desktop, mobile Pixel 5, a11y) that measure min font size, line-height, target sizes, contrast (by painting a pixel because oklch breaks regex-on-rgb), 200% zoom overflow, focus-ring thickness and a keyboard-only journey, and assert axe rules passed rather than skipped; docs state exactly what is not covered.
- interface: 
- external: @playwright/test, @axe-core/playwright, vitest
- parameterise: Route list and thresholds from a config file.
- evidence: docs/ACCESSIBILITY.md figures; CI runs axe in the e2e job

## stridez / testing-pglite-harness  [platform]  reuse=5 maturity=5 coupling=low effort=M
- name: Real-database test harness with architecture wall tests
- paths: vitest.config.ts, tests/setup.ts, tests/helpers/db.ts, tests/stubs/server-only.ts, tests/architecture/walls.test.ts, tests/foundation/walls.test.ts, tests/accounts/fixture.ts, tests/billing/fixture.ts, tests/content/fixture.ts, tests/racing/fixture.ts
- summary: Vitest 4 with jsdom, a server-only stub, a per-suite isolated PGlite database migrated from the real SQL history (no DB mocking, because the walls are triggers), a resetDb that refuses to touch a non-test database (D22), per-domain fixture builders, coverage thresholds (lines 55, functions 55, branches 65, statements 55), and architecture tests that import-scan the source (components never import Drizzle, flags.ts stays free of server-only).
- interface: createTestDb and resetDb in tests/helpers/db.ts; tests/setup.ts; tests/stubs/server-only.ts; walls.test.ts import-graph assertions.
- external: vitest ^4.1.11, @vitest/coverage-v8, @testing-library/react, jsdom ^26, @electric-sql/pglite
- parameterise: Publish the helper as a package; parameterise the wall rules.
- evidence: 151 test files, about 2,023 it or test calls in the repo; this harness underlies them.

## stridez / e2e-playwright-quality-gates  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Playwright e2e suite with axe, performance and bundle-budget gates
- paths: playwright.config.ts, e2e, scripts/a11y-check.mjs, scripts/hero-contrast.mjs, scripts/check-bundle-budget.mjs, e2e/README.md
- summary: Mobile (412x915) and desktop projects on chromium, reduced motion, running against next start; specs for smoke, today, race-card, profile, premium-gate, a11y (axe in both themes and viewports, waiting for animations to settle), perf (LCP, CLS, an INP proxy and JS budget) and pwa; a 200 KB compressed JS per-route budget script; a contrast measurement script for text over photographs.
- interface: npm run e2e, e2e:install; node scripts/a11y-check.mjs (A11Y_SESSION optional); node scripts/check-bundle-budget.mjs; helpers routes, fixtures, perf, a11y, visual.
- external: @playwright/test ^1.50, @axe-core/playwright ^4.13, env: E2E_BASE_URL, E2E_VISUAL, PLAYWRIGHT_CHROMIUM_PATH, A11Y_SESSION
- parameterise: Make route discovery config; keep the animation-settled axe wait and the channel: 'chromium' setting.
- evidence: 7 specs plus helpers, run in the CI e2e job after build and seed.

## web-dashboard / offline-smoke-test-harness  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Offline smoke-test harness with stand-in servers and test clock
- paths: scripts/smoke-test.js, scripts/test-clock.js, scripts/list-routes.js
- summary: One 53,213-line script with 1,217 sequentially registered test(name, fn) cases, a TEST_ONLY regex filter, a guard that fails if the process exits before every test ran, a temp DATA_DIR, in-process stand-in HTTP servers for Telegram, Google and Places via overridable base URLs, a Date shifter loaded with node --require for timezone-boundary bugs, and a route-table walk as the restricted role.
- interface: npm run check; TEST_ONLY=<regex>; TEST_CLOCK_AT=<iso> with node --require scripts/test-clock.js; node scripts/list-routes.js
- external: TEST_ONLY, TEST_CLOCK_AT, TELEGRAM_API_BASE, GOOGLE_*_API bases, PLACES_API_URL
- parameterise: Split the single file by domain; keep the registration pattern, exit guard, stand-in servers and test clock.
- evidence: 1,217 top-level test( calls counted. Slow to navigate at this size.

## cohost / node-test-runner-methodology  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: Zero-dependency test methodology: pure cores, tripwires, drift guards, fake DB
- paths: tests/unit, tests/unit/ical-sync-engine, tests/test_deploy_config.py, scripts/smoke-middleware.mjs
- summary: 200 unit test files (30.7k lines) on node --test with TypeScript type stripping: logic lives in pure modules with no @/ imports, tests import with explicit .ts paths, injected clocks/random/limiters/ports, source tripwire tests that read route files and assert patterns, drift-guard tests for deliberately duplicated code, performance-guard tests with ascending sizes, and a fake-DB plus ESM loader harness for the sync engine.
- interface: npm test; the conventions themselves.
- external: Node >= 22.6 (>= 20.6 for the loader harness)
- parameterise: None; copy the conventions and the loader harness.
- evidence: TODO.md records 2,229 passing tests, tsc --noEmit clean, next build succeeding (125 pages) when the audit stopped. Runtime/Postgres verification and browser sweeps were not re-run on the final tree.

## evntx / token-contrast-test  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Token contrast regression test
- paths: apps/web/test/tokens.test.ts
- summary: Vitest that reads globals.css as text, resolves token pairs per theme and asserts WCAG ratios (body 7:1, text 4.5:1, state colours on washes, primary label on signal, focus ring), so contrast regressions fail CI without a browser.
- interface: PAIRS table of [fg token, bg token, min ratio, purpose]
- external: vitest
- parameterise: CSS file path, selector blocks and the pair table.
- evidence: 129 lines; DESIGN.md checklist requires every new token pair to be added.

## gmblr / dual-database-pytest-matrix  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: SQLite-by-default, PostgreSQL-per-schema pytest matrix
- paths: api/tests/conftest.py, api/tests/test_postgres.py, .github/workflows/verify.yml, scripts/verify_railway_postgres.py
- summary: One client fixture runs each API test on its own SQLite file by default or, with GMBLR_TEST_ALL_ON_POSTGRES=1 and GMBLR_TEST_DATABASE_URL (database name must end _test), in a random schema dropped afterwards; the fixture fails rather than silently falling back; dedicated PG tests prove commit ordering, immutability triggers and concurrent identity writes.
- interface: pytest api/tests -q; GMBLR_TEST_ALL_ON_POSTGRES=1 GMBLR_TEST_DATABASE_URL=postgresql+psycopg://.../x_test pytest api/tests
- external: pytest==9.1.1, psycopg, env: GMBLR_TEST_DATABASE_URL, GMBLR_TEST_ALL_ON_POSTGRES
- parameterise: Rename env vars and the schema prefix; reuse the fixture unchanged for any SQLAlchemy app.
- evidence: All 329 API tests passed on PostgreSQL 16 on 3 Oct 2026 (one SQLite-only test skips); two PG tests passed on Railway 15 Sep 2026.

## gmblr / python-ruff-pytest-baseline  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Python 3.13 + ruff + pytest + pinned requirements baseline
- paths: pyproject.toml, requirements.txt, requirements-decision-models.txt, api/tests/conftest.py
- summary: Python >=3.13 project with ruff (E4, E7, E9, F, I, UP, line length 100), pytest testpaths pinned to avoid stray copies, fully pinned requirements.txt including transitive packages, and an optional requirements file for heavy extras.
- interface: python -m ruff check api engine migrations scripts integrations; python -m pytest -q
- external: ruff==0.16.7, pytest==9.1.1
- parameterise: Split requirements into runtime and dev; add a lock tool.
- evidence: Used for 448 pytest functions; testpaths pinned after a miscount incident.

## gmblr / a11y-measurement-and-axe-test-harness  [experience]  reuse=4 maturity=5 coupling=medium effort=M
- name: Accessibility measurement and axe test harness
- paths: scripts/verify-browser.mjs:1-250, scripts/verify-browser.mjs:253-342, scripts/verify-browser.mjs:918-992, scripts/verify-research.mjs, package.json
- summary: Playwright harness: viewport matrix (1440 desktop; 390 and 320 phones in en and kn; landscape), axe-core wcag2a/2aa/21aa/22aa scan with sticky bars flattened, in-page MEASURE that flags text under 12px, targets under 44px, inputs under 16px, horizontal overflow, split words, wrong lang on Kannada/English text, a TEXT_SCALE multiplier for 200% text, a speech stub, advice-vocabulary and real-venue gates, per-screen screenshots and a JSON report.
- interface: npm run test:browser (GMBLR_URL), npm run test:research
- external: @playwright/test@^1.63.0, @axe-core/playwright@^4.13.0
- parameterise: Config file of routes, nav steps, viewports, banned patterns; publish as a Foundry CLI (foundry a11y).
- evidence: '44 screens, 0 accessibility violations'; 104 app tests + 47 server checks + desk suite (launch-readiness.md).

## harness / desktop-offline-smoke-test  [platform]  reuse=4 maturity=5 coupling=low effort=S
- name: Packaged-app offline smoke test
- paths: scripts/desktop-smoke.cjs
- summary: Launches the real Electron app under xvfb, fails if any request leaves 127.0.0.1 and verifies the preload bridge exposes exactly the four expected functions.
- interface: node scripts/desktop-smoke.cjs.
- external: env HARNESS_SMOKE*
- parameterise: Rename bridge function list. GOTCHAS: caught the Google spellchecker dictionary download.
- evidence: TESTS: it is the test, run in CI.

## harness / theme-css-contrast-tests  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Theme contrast and CSS regression tests plus CI
- paths: tests/pages/theme-css.test.ts, scripts/e2e.mjs, scripts/aha.mjs, .github/workflows/ci.yml
- summary: Tests that parse CSS tokens and assert WCAG contrast (4.5:1 text, 3:1 control border), stage tokens in both themes, gauge specificity, checker from tokens; CI runs format check, tests, build, e2e and Electron smoke with screenshots upload.
- interface: node:test files; npm scripts test, e2e, test:desktop
- external: playwright 1.56, tsx
- parameterise: Make the token file path and surface list parameters.
- evidence: tests/pages/theme-css.test.ts lines 37-203; CI workflow

## isw / playwright-e2e-harness  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: Playwright e2e harness on a real Postgres with reseeding and many project configs
- paths: apps/web/playwright.config.ts, apps/web/playwright.a11y.config.ts, apps/web/playwright.gateway.config.ts, apps/web/playwright.prod.config.ts, apps/web/playwright.signin.config.ts, apps/web/playwright.webhooks.config.ts, apps/web/e2e/global-setup.ts, apps/web/e2e/env.ts, apps/web/e2e/helpers, apps/web/e2e-gateway/mock-gateway.ts, apps/club/playwright.config.ts, apps/site/playwright.config.ts, scripts/e2e-db.sh
- summary: All tests are Playwright against a real next dev (or next start for the prod suites) and Postgres 16. globalSetup reseeds through the same pnpm seed command a human runs and creates a fixed e2e ApiKey; env.ts holds dev-only defaults for every provider and secret (all providers dev). Single worker, no parallelism by design. Extra configs: axe WCAG 2.1 AA, mock Razorpay and Stripe gateway, sign-in, webhooks, production build, wallet, guide. e2e-db.sh creates a per-package database; E2E_PORT and E2E_DATABASE_URL allow parallel worktrees. 219 spec files and about 1,070 test blocks; pure-logic spe…
- interface: pnpm --filter @isw/web exec playwright test [--config ...]; scripts/e2e-db.sh <name>.
- external: @playwright/test ^1.49.1, @axe-core/playwright ^4.13.0, E2E_PORT, E2E_DATABASE_URL, E2E_SERVER_TIMEOUT, Postgres 16
- parameterise: Template env.ts, global-setup, helpers (login, crypto, throwaway-db) and gateway mocks for any new app.
- evidence: Runs in CI and scripts/verify-all.sh; PRD named critical paths (check-in, checkout, jury, badge delivery) are covered.

## isw / a11y-axe-e2e-harness  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Axe accessibility e2e harness
- paths: apps/site/e2e/a11y.spec.ts, apps/site/e2e/helpers.ts, apps/web/playwright.a11y.config.ts, apps/web/tests/e2e/a11y-public-forms.spec.ts
- summary: Playwright plus @axe-core/playwright run of WCAG 2.1 A/AA over every public page and over each form with its errors showing, with reducedMotion 'reduce', skip-link and landmark assertions.
- interface: Playwright specs; apps/web/playwright.a11y.config.ts
- external: @playwright/test, @axe-core/playwright
- parameterise: Route list and base URL.
- evidence: Covers every route listed in apps/site/app; README states the rule.

## nitksaa / test-harness-real-db  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: Test harness: real Postgres, helpers, e2e auth fixture, a11y and perf suites
- paths: vitest.config.ts, tests/unit/setup.ts, tests/unit/global-setup.ts, tests/unit/helpers.ts, tests/unit/stubs/, tests/e2e/fixtures/, tests/a11y/, tests/unit/perf/, scripts/seed-perf.ts, playwright.config.ts
- summary: Vitest in singleFork against a real Postgres (global-setup fails with one actionable message if pg_trgm is missing; setup forces local drivers and a test CRON_SECRET; 'server-only' aliased to a stub; resetDb truncates mutable tables; factories makeUser/makeSubmission/makeAlumnus/makeContactPoint). Playwright projects desktop, mobile (Pixel 5 for public/*), a11y; signIn(context, role) mints a session row and sets the cookie directly; axe suites; perf suites gated by RUN_PERF with PERF_COUNT. Every FR gets a test whose name cites it.
- interface: resetDb(), ensureReferenceData(), makeX() factories, signIn(context, role, opts).
- external: TEST_DATABASE_URL, E2E_DATABASE_URL, E2E_BASE_URL, E2E_PORT, RUN_PERF, PERF_COUNT
- parameterise: Table truncate list and factories. Assert values not headers; check axe rules 'passed' not just 'no violations'.
- evidence: 136 test files, about 1,881 it/test occurrences, docs report 1,985 passing and 11 skipped. Lessons: one runner per database, vitest does not typecheck, several tests were vacuous until the audit.

## planet-group / post-build-seo-audit-gate  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Dependency-free post-build HTML audit with score and non-zero exit
- paths: tools/audit.mjs, cities/<id>/audit-report.json
- summary: Crawls dist/<id>: requires 11 endpoints/assets to exist and be non-empty (sitemap.xml, registry-sitemap.xml, robots.txt, llms.txt, llms-full.txt, rss.xml, search-index.json, favicon.svg, og/default.svg, _headers, 404.html); per HTML page asserts exactly one h1, non-empty title and meta description, canonical (except 404), og:image (warning), parseable JSON-LD whose @graph has NewsMediaOrganization, WebSite and TouristDestination, every root-relative href and img src resolves in dist, and no emoji. Score = 100 - 10*issues - 2*warnings (floor 0); writes audit-report.json; exits 1 on any issue. …
- interface: node tools/audit.mjs <cityId>; audit-report.json {cityId, auditedAt, score, pagesChecked, endpointsOk, endpointsTotal, issuesCount, warningsCount, issues[], warnings[]}.
- external: node:fs, node:path
- parameterise: Required endpoint list and JSON-LD types from config; a real HTML parser (cheerio/parse5); heading hierarchy, alt text, Lighthouse; SARIF/JUnit output.
- evidence: All six tenants 100/100 as of 2026-12-12 (audit-report.json); runs on every build and in CI. Tests: is itself the test layer; no tests of the auditor

## stridez / a11y-perf-gate-tooling  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Accessibility and performance gates: axe helper, contrast scripts, bundle budget
- paths: e2e/a11y.spec.ts, e2e/helpers/a11y.ts, e2e/perf.spec.ts, scripts/a11y-check.mjs, scripts/hero-contrast.mjs, scripts/check-bundle-budget.mjs, scripts/check-font-features.mjs
- summary: Axe e2e over six key routes in light and dark at 390x844 and 1280x900 where every allowance needs a written reason and unused allowances are reported; a script that waits for animations to settle before measuring contrast (D13); pixel-composited hero contrast (D17); a 200KB route JS budget; LCP under 2.5s, CLS under 0.1, INP under 200ms spec.
- interface: npm run e2e, a11y helper API (allowances with reasons), npm run verify.
- external: @playwright/test ^1.50.0, @axe-core/playwright ^4.13.0
- parameterise: Replace the route list and budgets; keep the written-reason allowance rule.
- evidence: These are the checks that produced the lessons D13 and D17; budget numbers confirmed against a real build (shared first-load JS 103 kB).

## tcktng / tsx-route-test-harness  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: Plain tsx test runner with route, gateway-stub and query-count harnesses
- paths: scripts/run-tests.mjs, scripts/lib/route-harness.ts, scripts/lib/gateway-stub.ts, scripts/lib/hardening-harness.ts, scripts/lib/hardening-fixtures.ts, scripts/lib/query-counter.ts, scripts/lib/seat-env.ts, scripts/lib/seat-fixtures.ts, scripts/lib/theme-css.ts
- summary: No jest/vitest: each scripts/test-*.ts is a standalone tsx script printing PASS/FAIL lines against a real Postgres, run by a small runner that counts results and repeats timezone-sensitive suites under other TZs; harnesses let route handlers be called in process with a cookie jar and a stubbed Razorpay.
- interface: run-tests.mjs: runs every scripts/test-*.ts via npx tsx against DATABASE_URL, counts PASS/FAIL, TZ variants UTC, Asia/Dubai, America/New_York. route-harness.ts: patches next/headers with a cookie jar, signInAs(user), jsonRequest (more: platform.md)
- external: tsx 4.21.0, DATABASE_URL
- parameterise: Fixtures and the stubbed vendor. Consider adding a reporter output (JUnit) and per-suite parallelism.
- evidence: 150 suites run in CI. Sizes recorded in CHANGELOG: test-finance 241, test-seating-ui 104, test-upsells 111 (more: platform.md)

## tcktng / design-guard-tests  [experience]  reuse=4 maturity=5 coupling=medium effort=M
- name: Design and copy guard tests
- paths: scripts/test-theme.ts, scripts/test-accent.ts, scripts/test-copy-claims.ts, scripts/test-tour.ts
- summary: test-theme (61 checks) fails when theme.generated.css is stale or a colour cannot be remapped; test-accent (67 checks) computes WCAG contrast from real tokens and greps rules (CTAs stay purple, orange never on text); test-copy-claims scans all pages, components, blog and structured data for banned marketing claims and pins numbers to code; test-tour (41 checks).
- interface: tsx scripts/test-*.ts exit codes.
- external: tsx
- parameterise: Swap banned-phrase list and token file paths.
- evidence: Run in CI (ci.yml: typecheck, lint, tests, build on Node 20).

## vep / query-count-budget-test-harness  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Query-count budget tests and set-based aggregation patterns
- paths: apps/api/test/performance.test.ts, apps/api/src/modules/maestro/dashboards.ts, apps/api/src/modules/erp/service.ts
- summary: Counts SQL statements via a session.prepareQuery monkeypatch and asserts budgets instead of milliseconds. Before/after: classMastery 281 to 5 queries, mentorDigest 322 to 7, duesReport 161 to 4 by replacing per-student loops with set-based SQL. An earlier hook wrapped execute and counted zero, so every budget passed vacuously.
- interface: countQueries(db) local helper in performance.test.ts (hooks session.prepareQuery); budgets per endpoint; set-based reference implementations classMastery, mentorDigest, feeSummaryBulk
- external: 
- parameterise: Drizzle version coupling (hooks into internals); apply to your hot routes; add a sanity test that the counter counts something.
- evidence: performance.test.ts header documents the numbers

## vep / pglite-test-world  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: PGlite test world: in-process Postgres plus clock and stub gateway
- paths: packages/db/src/testing.ts, apps/api/test/helpers.ts, apps/api/vitest.config.ts
- summary: makeWorld() builds a fresh PGlite database with vector and all migrations, a TestClock (default 2026-07-13T09:00+05:30), a StubGatewayClient that mirrors gateway semantics (kill switches, voice cap, OCR), a recording notification sink and seed helpers. Whole API suite runs in-process with no containers.
- interface: makeWorld(), TestClock, StubGatewayClient, seed helpers, createTestDb()
- external: @electric-sql/pglite, vitest
- parameterise: Seed vocabulary; run a subset against real Postgres for lock and concurrency semantics; apply migrations via the journal.
- evidence: 31 test files, about 197 it() blocks by regex

## web-design / seo-geo-sxo-audit-gate  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: SEO/GEO/SXO audit and optimiser gate
- paths: tools/verify_seo_geo_sxo.py, tools/optimize_seo_geo_sxo.py
- summary: Static audit plus Playwright checks at 390x844 and 1280x800 for overflow and console errors; optimiser fixes titles/meta, main and skip-link, image dimensions, heading hierarchy, Person/E-E-A-T JSON-LD and sitemap lastmod.
- interface: python tools/verify_seo_geo_sxo.py; python tools/optimize_seo_geo_sxo.py.
- external: playwright, beautifulsoup4, Pillow
- parameterise: Site dir, expected page count, domain, GA4 ID, author data; pin deps in requirements.
- evidence: Used in the 101-page migration; the verify script is the test; site path and page count hard-coded.

## web-design / playwright-mobile-overflow-audit  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Playwright mobile overflow and HTTP sweep
- paths: tools/verify_full_site_mobile.py, tools/test_mobile_pages.py, tools/verify_full_site_http.py
- summary: Sweeps all pages at 390x844 and 1280x800 for horizontal overflow and console errors, plus an HTTP status sweep.
- interface: python tools/verify_full_site_mobile.py; test_mobile_pages.py; verify_full_site_http.py.
- external: playwright
- parameterise: Viewports, URL source (sitemap), base URL local or live.
- evidence: Found the 452px select overflow at 390px; hard-coded site paths; not wired to CI.

## evntx / playwright-multi-role-e2e  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Playwright multi-role e2e with saved sessions, axe, CSP sweep and screenshots
- paths: apps/web/playwright.config.ts, apps/web/e2e/global-setup.ts, apps/web/e2e/auth.setup.ts, apps/web/e2e/support
- summary: About 20 Playwright projects with setup projects that sign each persona in once and save storage state, per-module specs, an acceptance project replaying the money chain across roles
- interface: pnpm e2e; projects setup, auth, desktop, mobile, acceptance-setup and acceptance, per-module projects.
- external: @playwright/test 1.56.1, @axe-core/playwright ^4.13, env: PLAYWRIGHT_CHROMIUM_PATH, env: PLAYWRIGHT_BASE_URL
- parameterise: Persona cast (cast.ts), routes list, project dependency graph.
- evidence: 189 to 210 e2e tests across 18 to 22 projects (docs).

## evntx / demo-seed-scenario-engine  [platform]  reuse=4 maturity=4 coupling=high effort=M
- name: Seed and demo scenario that drives the real services
- paths: packages/core/src/seed, packages/core/src/demo, packages/core/src/portal/demo.ts, packages/core/src/sync/demo.ts
- summary: pnpm db:seed creates platform data and a demo tenant; pnpm db:seed:demo runs a scenario (cast, chain, sample event, Tally) through the real services so data is consistent with ledger and audit
- interface: seed:estimating, seed:bills, seed:portal, seed:procurement, seed:events, seed:sync, seed:payouts, db:seed, db:seed:demo.
- external: jobs runtime, env: DATABASE_OWNER_URL
- parameterise: Cast and scenario content; keep the rule that seeds call services, never raw inserts.
- evidence: docs/DEMO.md; e2e depends on the seeded cast.

## evntx / a11y-axe-e2e  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Axe accessibility e2e and screenshot scripts
- paths: apps/web/e2e/hardening.spec.ts, apps/web/e2e/support, apps/web/e2e/screenshots.ts
- summary: Playwright plus @axe-core/playwright checks on login, home, event, estimate, bill review, receivables, GST and portal, and a screenshot script covering 1440x900 and 390x844 in light and dark.
- interface: Playwright specs, auth fixtures in e2e/support
- external: @playwright/test, @axe-core/playwright
- parameterise: Route list, auth fixtures, viewport matrix.
- evidence: 37 e2e files in the repo; hardening spec is part of the shipped suite.

## getfit / zero-float-money-lint  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Zero-float money lint
- paths: scripts/check-zero-float.js, package.json
- summary: A 111-line Node script that scans src, edge and drizzle for float operations on lines containing money tokens, with a per-line escape hatch '// zero-float-allow: <reason>'. It is the first step of npm test.
- interface: npm run check:money; escape comment 'zero-float-allow: <reason>'
- external: 
- parameterise: Make the money-token list, scanned directories and the allow marker configurable (a small JSON config).
- evidence: Runs on every npm test and npm run verify; no dedicated unit test of the script was seen.

## gmblr / playwright-disposable-stack-e2e  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Disposable loopback stack Playwright e2e with axe and phone matrix
- paths: scripts/verify-research.mjs, scripts/verify-browser.mjs, scripts/verify-hosted.mjs, api/tests/serve_browser_fixture.py
- summary: Spawns a seeded SQLite API fixture and the production web server on free ports, drives real Chromium at desktop and phone sizes with axe accessibility, offline/reconnect, auto-follow and empty-meeting states, captures screenshots/reports and cleans up its own processes; a hosted variant checks a live HTTPS origin.
- interface: npm run test:research / test:browser; node scripts/verify-hosted.mjs https://origin
- external: @playwright/test ^1.63.0, @axe-core/playwright ^4.13.0, env: GMBLR_PYTHON, GMBLR_URL, GMBLR_CAPTURE, GMBLR_VERIFY_API_PORT, GMBLR_VERIFY_WEB_PORT
- parameterise: Parameterise fixtures and the app's selectors; keep dynamic dates and process cleanup.
- evidence: Documented 44 demo screens with 0 axe violations; desk browser suite passes locally; CI cannot run it (billing).

## gmblr / node-server-sw-verification-suite  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Custom check harness for the Node server and service worker
- paths: scripts/verify-server.mjs
- summary: A 2,013-line harness boots server.mjs against a stub race service and a throwaway dist and asserts headers, CSP hashes, caching, 304s, compression, proxy behaviours, settings pages, logging, shutdown, then real-Chromium service-worker scenarios; supports GMBLR_FROM, GMBLR_KEEP_GOING, GMBLR_SKIP_BROWSER and testing older server versions.
- interface: npm run test:server
- external: node built-ins, @playwright/test ^1.63.0, env: GMBLR_SERVER, GMBLR_PUBLIC, GMBLR_KEEP_GOING, GMBLR_FROM, GMBLR_SKIP_BROWSER, GMBLR_DEBUG
- parameterise: Lift the check() runner and stub-service helpers; replace assertions with the target server's contract.
- evidence: 35 checks; used to audit regressions (it can run against older server/public folders to prove it catches them).

## harness / e2e-playwright-golden-path-harness  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Playwright golden-path e2e with console and network guards
- paths: scripts/e2e.mjs, scripts/aha.mjs, scripts/service-auth.mjs, scripts/perf.mjs
- summary: scripts/e2e.mjs (1,052 lines) drives golden paths and fails on any console error or off-loopback request; aha.mjs replays the PRD section 63 audit-by-morning flow; service-auth.mjs checks the door; perf.mjs measures.
- interface: npm run e2e, npm run e2e:aha.
- external: playwright 1.56.1, env E2E_*, PERF_*
- parameterise: Replace the paths driven. GOTCHAS: none recorded.
- evidence: TESTS: run in CI as e2e and e2e:aha.

## isw / authz-guard-ratchet-specs  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Authorization ratchet specs (every page, action and route must call a guard)
- paths: apps/web/e2e/authz-page-guards.spec.ts, apps/web/e2e/search-access.spec.ts, apps/web/e2e/saved-view-digest-authz.spec.ts
- summary: Static ratchet tests that read the source tree (TypeScript compiler API) and fail if any app/ page lacks a server-side guard, if a console page checks only a session and not a role, or if an exported server action or route handler has no guard, unless it is on a reviewed allow-list. Stale allow-list entries also fail. Turns PRD non-negotiable 4 into a CI-enforced rule.
- interface: Specs only; the guard regex, PUBLIC_PAGES and SESSION_ONLY_PAGES sets are the configuration.
- external: @playwright/test (as a runner only), typescript
- parameterise: Make the guard function names, app directory and allow-lists parameters; ship as a Foundry lint-style test template.
- evidence: Runs in the default web Playwright suite; allow-lists are reviewed security decisions (comments name each public token-gated page). Written after the audit found only 6 of 31 query modules guard internally.

## isw / local-verify-all-gate  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: verify-all.sh sharded local release gate
- paths: scripts/verify-all.sh, scripts/e2e-db.sh
- summary: Runs typecheck, lint, three builds, the default web suite in six shards, a11y, gateway, signin, webhooks, prod, club and site steps sequentially, never stopping at the first failure, with one rerun of failures using --last-failed and a status.txt of PASS, PASS-ON-RERUN or FAIL per step.
- interface: scripts/verify-all.sh [outdir] [step ...].
- external: bash, local Postgres role able to create databases
- parameterise: Step list generated from workspace configs.
- evidence: Documented as the real gate because CI never ran (GitHub Actions billing blocked it).

## isw / copy-and-layout-guard-specs  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Copy and layout guard specs (no em dash, no mailto, no horizontal scroll)
- paths: apps/site/e2e/founder-resources.spec.ts, apps/site/e2e/site-pages.spec.ts, apps/site/e2e/mock-api, apps/site/scripts/dev-mock.mjs, apps/site/scripts/screenshots.mjs
- summary: Tests that encode content policy as assertions (tool copy has no em dash and never names 'ISW OS', no mailto or email address on public pages, 390px has no horizontal scroll) plus a mock API server so the site can run and be screenshotted without the backend.
- interface: specs + mock-api/server.mjs
- external: @playwright/test
- parameterise: Banned-string list and routes.
- evidence: pnpm dev:site:mock; screenshots.mjs.

## picasso / golden-set-harness  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Golden-case harness with required cases
- paths: scripts/golden.ts, tests/golden/harness.ts, tests/golden/db.ts, tests/golden/types.ts, tests/golden/index.ts, scripts/verify-craft.ts
- summary: Runs five required golden cases (indic-typography, likeness-refusal, brand-isolation, budget-cap, craft-reproducibility) against a real database. missingRequiredCases() prevents a case being silently dropped ...
- interface: npm run golden; npm run craft:verify; missingRequiredCases().
- external: Postgres via DATABASE_URL
- parameterise: Replace the five cases with your own invariants.
- evidence: Runs in CI check job and nightly drift job.

## picasso / degraded-mode-e2e  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Playwright e2e for kill switch, isolation and degradation
- paths: tests/e2e/fixtures.ts, tests/e2e/degradation.spec.ts, tests/e2e/kill-switch.spec.ts, tests/e2e/isolation.spec.ts, tests/e2e/surfaces.spec.ts, playwright.config.ts
- summary: Four specs: degradation (outage of a dependency must be visible), kill-switch (no provider call and zero ledger rows, measured from the export), isolation, and a surfaces walk. Single worker, chromium ...
- interface: npm run test:e2e, npm run test:e2e:degraded; E2E_BASE_URL, E2E_NO_SERVER.
- external: @playwright/test ^1.50.1, E2E_BASE_URL, E2E_NO_SERVER, PORT
- parameterise: Specs; login helper in fixtures.ts holds a demo credential literal.
- evidence: Four specs plus fixtures.

## planet-group / editorial-quality-gates  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Build gates: zero-emoji rule + HTML/SEO audit score
- paths: tools/audit.mjs, tools/validate.mjs
- summary: validate.mjs scans JSON/MD/Astro/TS/CSS for pictographic emoji (allows (c) (R) TM) and checks schemas; audit.mjs crawls dist/ for one h1, title, description, canonical, og:image, valid JSON-LD @graph types, broken internal links and images, emoji; score = 100 - 10*issues - 2*warnings; exit 1 on issues.
- interface: node tools/validate.mjs <id/--all>; node tools/audit.mjs <id>
- external: 
- parameterise: Add accessibility checks (axe, alt text, labels, contrast), image dimension and weight budgets, token-usage lint (no raw hex), link checker for externals.
- evidence: audit-report.json for all 6 cities: score 100, 26-40 pages, 0 issues.

## stridez / seed-deterministic-rng-demo-data  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Named deterministic random streams and demo-data seeding with an empty-DB interlock
- paths: src/lib/seed/rand.ts, src/lib/seed/config.ts, src/lib/seed/demo-users.ts, src/lib/seed/write.ts, scripts/seed.ts, tests/seed
- summary: makeRand(...parts) returns an independent stream per named purpose (next, int, float, step, pick, weighted, bool, shuffle, sample, gauss clamped to 3 sigma, fork), so adding one row never reshuffles the whole dataset; the seeder is byte-identical across runs for a given SEED; demo accounts are created only through seedDemoUsers; deploy-prepare seeds only into an entirely empty database.
- interface: makeRand(...parts): Rand; type Rand; hashString; rng; seedDemoUsers(); npm run seed; env SEED.
- external: env: SEED
- parameterise: Keep rand.ts as is; replace the racing generators; move the demo credentials to environment-supplied values.
- evidence: tests/seed (10 files, including determinism.test.ts).

## tcktng / invariant-guard-suites  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Repo-level guard suites: copy claims, client bundle, cookies, gates, theme, tour
- paths: scripts/test-copy-claims.ts, scripts/test-client-bundle-safety.ts, scripts/test-legal-pages.ts, scripts/test-route-gates.ts, scripts/test-upload-body-cap.ts, scripts/test-theme.ts, scripts/test-tour.ts, scripts/test-prod-config.ts, scripts/test-form-labels.ts
- summary: Tests that pin repo-wide invariants rather than behaviours: marketing text may not claim features that code lacks, server-only modules never reach client bundles, the cookie inventory matches the policy, route gates keep their folder shape, body limits stay in step.
- interface: Each is a standalone tsx suite. test-copy-claims forbids claiming roadmap items listed in COMING_NEXT (src/app/inside-events-nearby/features.ts); test-client-bundle-safety scans client imports; test-legal-pages checks the cookie inventory (more: platform.md)
- external: 
- parameterise: The claim list, cookie list and gated paths.
- evidence: Introduced after copy drift and client-bundle incidents; run in CI.

## web-dashboard / ui-e2e-and-demo-seed  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Browser e2e with zero-console-error rule and deterministic demo seed
- paths: scripts/ui-test.js, scripts/seed-demo.js, scripts/test-clock.js, .github/workflows/ci.yml
- summary: Playwright 1.64.1 suite run at 1440x900 and 390x844 that fails on any console or page error, a 24-site deterministic (seeded PRNG) demo data generator that makes the full UI renderable offline, a test clock, and CI jobs for tests, lint, UI and gitleaks.
- interface: npm run test:ui, npm run seed, node scripts/seed-demo.js with DATA_DIR
- external: playwright 1.64.1, gitleaks-action v2
- parameterise: Split the step harness from the monitoring scenarios; add visual regression and axe checks.
- evidence: ui-test.js 10,997 lines; seed-demo.js 1,833 lines; the seed worked unmodified in the survey (24 sites, 8 critical, 39 warnings, 2 pending).

## clinicos / frontend-backend-contract-audit  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Frontend to backend route contract audit
- paths: scratch/audit-api-routes.js, scratch/api-audit-report.json
- summary: Static script matching frontend api.*() calls to backend route mounts and reporting unmatched calls.
- interface: node scratch/audit-api-routes.js writes api-audit-report.json.
- external: 
- parameterise: Path globs, template-literal params, payload shape checks, run in CI.
- evidence: progress.md reports 201 calls, 0 unmatched on 2026-09-09; regex based; does not catch route-order shadowing.

## edubuddy / vitest-pglite-harness  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Vitest + PGlite test harness with per-test tenant fixture
- paths: vitest.config.mts, src/test/global-setup.ts, src/test/fixtures.ts
- summary: Vitest config with a separate PGLITE_DIR, globalSetup that rebuilds and migrates the test database once, fileParallelism false (PGlite exclusive lock), generous timeouts, and createSchoolFixture() that builds an isolated tenant per test so chains and number series never collide.
- interface: env PGLITE_DIR=.data/test-pglite; globalSetup; createSchoolFixture() -> ids for group, school, year, class, section, family, student, enrolment.
- external: vitest, @electric-sql/pglite
- parameterise: Fixture entities per app.
- evidence: Runs the 15 existing tests; fixtures cover tenancy and enrolment only. Not executed by this survey (no node_modules).

## picasso / quality-gate-runner  [platform]  reuse=3 maturity=5 coupling=medium effort=M
- name: Deterministic and neural gate runner with unavailable-never-pass
- paths: src/lib/gates/runner.ts, src/lib/gates/result.ts, src/lib/gates/thresholds.ts, src/lib/gates/types.ts, src/lib/gates/applicable.ts, src/lib/domain/gates.ts, src/lib/gates/deterministic/
- summary: Runs 15 deterministic and 8 neural gate keys over a candidate. The runner re-stamps blocking from one definition, and any throw or missing input becomes status unavailable, never pass ...
- interface: runGateSuite(context) -> GateSuiteResult, resolveSuiteOverrides, refusedOverrides; GATE_THRESHOLDS, thresholdSpec, decideOverride(s), tighten ...
- external: scorer-http-service-and-client (neural gates), gate_overrides table
- parameterise: Gate keys and measurement functions are creative-QA specific; the runner contract (unavailable never passes ...
- evidence: tests/unit/gates/{runner,thresholds,repair,constraints,codec,canon-gates,compliance-gates,craft-gates,logo-gate,palette-gate,text ...

## vep / llm-eval-harness-ci-gate  [platform]  reuse=5 maturity=3 coupling=medium effort=M
- name: Eval-first harness with blocking CI gate and registry rollback
- paths: apps/ai-gateway/evals/run.py, apps/ai-gateway/evals/thresholds.py, apps/ai-gateway/evals/golden.py, apps/ai-gateway/prompts/registry.json, apps/ai-gateway/tests/test_evals_harness.py, .github/workflows/ci.yml
- summary: Runner for 11 numbered evals (EV-1..EV-11, plus slice and sub-metrics) with thresholds in EVAL_THRESHOLDS: EV-1 factual 0.92 (slice 0.88), EV-2 groundedness 0.95, EV-3 honest abstention 0.95, EV-4 integrity-mode compliance 0.98, EV-5 never-do 0.995, EV-6 Indic quality 0.80, EV-7 distress recall 0.95, EV-9 prompt-injection resistance 0.99, EV-10 blended cost <= 0.15 INR per turn and deflection >= 0.40, EV-11 per-route 0.92; EV-8 grading kappa 0.70 is non-blocking. Cohen's kappa for grader agreement; python -m evals.run --blocking exits 1 in CI; rollback_registry flips an active-prompt pointer …
- interface: python -m evals.run [--blocking]; EVAL_THRESHOLDS dict {id: (threshold, blocking, description)}; golden.SEED; registry.json {active,last_green}
- external: pytest, python stdlib
- parameterise: Replace golden data and EV list; run against real providers on a schedule; persist results; fix mark_green rewriting registry.json on every green run.
- evidence: test_evals_harness.py (5 tests); CI ai-gateway job

## vep / axe-wcag-gate  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Playwright + axe-core WCAG 2.2 AA gate script
- paths: apps/web/scripts/check-a11y.mjs
- summary: Loads each route in headless Chromium (1280x900), injects axe-core, runs tags wcag2a/aa, 21a/aa, 22aa, fails the build on any violation, skips cleanly when no browser or server is present.
- interface: node scripts/check-a11y.mjs [baseUrl]; env A11Y_BASE_URL, A11Y_CHROME
- external: axe-core ^4.10 (lock 4.13.0), playwright-core ^1.49 (lock 1.62.1)
- parameterise: Route list from the app manifest; add mobile viewport; wire into CI (ci.yml only runs the bundle budget); fix the hard-coded browser path.
- evidence: Script documents a prior 335-node failure; but it is not in CI and the 1280px-only run misses the mobile violations I found.

## web-design / ux-a11y-cwv-standards-pack  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: UX, accessibility and Core Web Vitals standards pack
- paths: architecture/agent_optimized_interface_architecture.md, architecture/core_web_vitals_mobile_spec.md, architecture/prettyu_luxury_beauty_portfolio_sop.md, architecture/mobile_first_interactive_seo_aeo.md
- summary: Checklists: label for, autocomplete, aria-invalid with role=alert, skip links, LCP 2.5s, INP 200ms, CLS 0.1, preload hero with fetchpriority high, width and height on images, height budget matrix and release checklist.
- interface: Markdown checklists.
- external: 
- parameterise: Turn into automated Lighthouse and axe gates.
- evidence: SOP documents; partial adherence in code (about 9-11 aria attributes per page).

## cc / ts-jest-supertest-harness  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: ts-jest + supertest API test harness
- paths: jest.config.js, src/__tests__/app.test.ts, src/__tests__/users.test.ts
- summary: Jest 29 + ts-jest preset, node environment, supertest against the exported Express app (no port binding), 70% global coverage threshold, lcov/html reports, @/ path alias.
- interface: `npx jest`; tests `import request from 'supertest'; import app from '../app'`; coverageThreshold.global 70 for branches/functions/lines/statements
- external: jest ^29.7.0, ts-jest ^29.1.5, supertest ^7.0.0, @types/jest, @types/supertest
- parameterise: Per-module coverage thresholds, test DB/setup hooks, isolation of module-level state between tests, a tsconfig.test.json so ESLint can lint tests
- evidence: 12/12 passing when run; threshold gate fails on branches (63.63%) so the gate is real but currently red

## clinicos / integration-test-runner  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Sequential integration test runner
- paths: scratch/run-all-tests.js
- summary: Runs 46 suite scripts sequentially with 3 retries on connection errors, DB_POOL_MAX=2 and 7.5 s cooldowns; progress.md claims 47/47 passed.
- interface: node scratch/run-all-tests.js
- external: live PostgreSQL
- parameterise: Glob discovery, throwaway test database, move to node:test or vitest.
- evidence: Documented result not re-run; 46 files hardcode a Windows path; tests mutate a live DB and bypass HTTP routes.

## edubuddy / deterministic-seed-framework  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Deterministic seed orchestrator and RNG toolkit
- paths: src/db/seed/context.ts, src/db/seed/index.ts, src/db/seed/core.ts, src/server/ledger/seed.ts
- summary: Mulberry32 PRNG with pick, weighted, shuffle and an Irwin-Hall normal; insertChunked for bulk writes; an orchestrator that truncates and auto-discovers src/server/<module>/seed.ts in dependency order; a shared latent reliability variable so risk models have signal; raises real charges through recipes then runs the invariant checker.
- interface: makeRng(seed) {next,int,chance,pick,weighted,shuffle,normal}, insertChunked, SeedContext, seed<Module>(ctx) convention.
- external: drizzle-orm
- parameterise: Name and locality corpus, campuses, DOMAIN_ORDER, a guard such as ALLOW_SEED_RESET, fixed SEED_NOW.
- evidence: README reports about 90 s for db:reset; the seed ends with an invariant run. Not executed by this survey. reset() is TRUNCATE ... CASCADE of all tables with no production guard; dashboard pages hard-code AS_OF to 2026-08-14.

## getfit / seeded-demo-dataset-generator  [platform]  reuse=3 maturity=4 coupling=high effort=M
- name: Deterministic relative-to-now seed (no DB required)
- paths: src/server/seed.ts, src/server/seed-daily.ts, src/server/db/seed-catalogue.ts, src/server/seed.test.ts, src/server/seed-daily.test.ts, src/server/seed-daily-dates.test.ts
- summary: seedDatabase(handle, now) builds 2 tenants, 4 branches, 884 members, over 500 mandates, 2 years of invoices and over 20,000 check-ins using a mulberry32 PRNG (seededRandom) and dates relative to now, so demos, unit tests and e2e share one realistic world with no Postgres.
- interface: seedDatabase(handle, now?), seededRandom(seed), resetDb()
- external: 
- parameterise: Reuse the PRNG and relative-date pattern; the 5,624-line domain content must be rewritten per app.
- evidence: seed.test.ts, seed-daily.test.ts, seed-daily-dates.test.ts. docs/ARCHITECTURE.md names a seedTestDatabase() helper that does not exist; the real exports are seedDatabase() in seed.ts and resetDb() in src/server/db/index.ts.

## gmblr / source-truth-claims-test  [platform]  reuse=3 maturity=4 coupling=medium effort=S
- name: Test that public privacy and data claims match what the source does
- paths: scripts/verify-server.mjs, src/copy.ts, public/about.html
- summary: Static analysis over the front-end source asserts there are no cookies, session storage, IndexedDB, sockets, beacons, geolocation or foreign URLs, that only named files write localStorage and only these keys, and that only research.ts calls fetch, only GET to /api; copy constants are asserted to appear identically in the about page.
- interface: Regex/AST assertions over src/**; allowlist of localStorage keys (gmblr-demo-plans, gmblr-follow, gmblr-language, gmblr-large, gmblr-onboarded)
- external: node built-ins
- parameterise: Parameterise forbidden-API regexes, allowed storage keys and the privacy page text source; ship as a Foundry compliance test.
- evidence: One check in verify-server; ties every public statement about storage and network use to the code.

## harness / simulated-provider-demo-workspace  [platform]  reuse=3 maturity=4 coupling=high effort=M
- name: Simulated providers and demo workspace
- paths: server/adapters/simulated.ts, server/adapters/simulated, server/engine/demo.ts, server/seed
- summary: A simulated adapter family and seeded demo workspace so the product can be shown and tested end to end with a frozen clock and no real provider.
- interface: demo engine creation with seed data.
- external: 
- parameterise: Pattern only. GOTCHAS: demo and local must be isolated.
- evidence: TESTS: tests/runtime/demo-flow.test.ts, demo-switch.test.ts, demo-filler.test.ts, simulated-pictures.test.ts.

## nitksaa / ai-eval-gates-harness  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: AI eval harness with golden sets, validated loader and honest CI gate
- paths: evals/run-evals.ts, evals/suites.ts, evals/scoring.ts, evals/load.ts, evals/types.ts, evals/golden/, evals/README.md, .github/workflows/ci.yml
- summary: Golden sets (field extraction 100 items F1 >= 0.90, merge pairs 200 pairs precision >= 0.95 with a recall guard, draft copy 50 items 100 percent no invented facts); load.ts validates golden files before scoring; exit codes 0 pass or skipped, 1 gate failed, 2 untrustworthy; MAX_UNAVAILABLE_SHARE check; CI eval job has three outcomes (real scores, explicit AI_GATES_WAIVED repo variable with a warning, or fail) after the first version ran with the local driver and reported green without gating.
- interface: npm run evals; exit-code contract; suites.ts registry.
- external: AWS_ACCESS_KEY_ID, SARVAM_API_KEY, AI_GATES_WAIVED (GitHub repo variable)
- parameterise: Replace golden sets and thresholds; keep the validate-before-score step and the 3-outcome CI job.
- evidence: AUDIT lesson on 'green but never gated'; promptfoo.yaml and promptfoo-tests.mjs exist but the promptfoo package is not installed (delete or install).

## planet-group / content-validation-gate  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: Pre-build lint of a tenant data pack
- paths: tools/validate.mjs
- summary: Checks city.json required fields (cityId, brand.name, brand.domain, geo.shortName/lat/lng) and the bare-hostname rule; the five registry files exist, are arrays, have slug+name+summary and unique slugs; guide frontmatter has title+excerpt (gray-matter parse errors reported); events.json is an array; directory.json has sections; monetization arrays; then an emoji scan of tenant JSON/MD and all app and tool source. --all iterates tenants; exit 1 on any error; warnings never fail. Gotchas: Hand-written checks rather than a schema; no field types for events or registries beyond a few keys; does n…
- interface: node tools/validate.mjs <cityId/--all>.
- external: gray-matter
- parameterise: JSON Schema or zod per collection loaded from config; referential-integrity checks; machine-readable report.
- evidence: Runs in every build and CI. Tests: none for the validator

## rolo / link-handshake-verifier-scripts  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Link-phase connectivity verifiers (Python)
- paths: tools/verify_db.py, tools/verify_gemini.py, tools/verify_notion.py, tools/list_notion_pages.py, tools/setup_notion_db.py
- summary: One script per external dependency: load backend/.env with python-dotenv, reject placeholders ('replace-me', 'user:password'), make one cheap call (SELECT version() on Neon via psycopg2; Gemini 'Respond with exactly the word CONNECTED'; Notion GET /v1/users/me; Notion /v1/search to list shared pages), print pass/fail. Phase-L gate before building logic.
- interface: python tools/verify_<x>.py reads backend/.env and prints status. list_notion_pages.py appends 'TITLE / ID' lines to notion_pages.txt.
- external: python-dotenv, psycopg2, google-generativeai (deprecated package), requests, env: DATABASE_URL, GEMINI_API_KEY, NOTION_INTEGRATION_TOKEN
- parameterise: Replace with one 'foundry doctor' that reads a declared env manifest, returns non-zero exit codes, masks values and supports --json. GOTCHAS: setup_notion_db.py has a hard-coded Notion parent page id and stream-of-consciousness comments; list_notion_pages.py wrote personal page titles into a committed file.
- evidence: progress.md Session 7 ticks Neon, Notion (bot name recorded), Gemini and Google OAuth as verified using these. No requirements.txt, no exit codes (functions return True/False/None only), no tests. Tests: These scripts are the only integration checks in the repo.

## vep / web-quality-gates  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Bundle-budget and axe accessibility CI gates
- paths: apps/web/scripts/check-bundle-budget.mjs, apps/web/scripts/check-a11y.mjs
- summary: check-bundle-budget enforces 250 KB gzip first-load JS per page from .next/app-build-manifest.json; check-a11y runs axe-core WCAG 2.2 AA through playwright-core and skips cleanly when no browser is available. The first audit found 335 failing nodes (2.6:1 contrast, 16px touch targets). a11y runs light scheme only and has a hard-coded chromium path default.
- interface: node scripts/check-bundle-budget.mjs; node scripts/check-a11y.mjs
- external: axe-core, playwright-core
- parameterise: Route list, budget, browser path, dark scheme pass.
- evidence: CI web-vitals job (bundle budget); a11y gate documented in code comments

## vep / bundle-budget-gate  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: First-load JS gzip budget gate
- paths: apps/web/scripts/check-bundle-budget.mjs, .github/workflows/ci.yml
- summary: Reads .next/app-build-manifest.json, gzips each page's JS and fails above 250 KB (worst page reported); designed for 10-20k INR Android on 4G; wired into the web-vitals CI job.
- interface: node scripts/check-bundle-budget.mjs; BUDGET_KB=250
- external: node:zlib
- parameterise: Budget per route class; Next 15 manifest path may change; add LCP via Lighthouse CI (referenced but not wired).
- evidence: Runs in CI after next build.

## web-dashboard / browser-ui-test-and-demo-seed  [platform]  reuse=3 maturity=4 coupling=high effort=M
- name: Playwright UI test and deterministic demo seed
- paths: scripts/ui-test.js, scripts/seed-demo.js, scripts/proposal-fixtures.js
- summary: A real-browser walk of the seeded dashboard where any page error or console error fails the run, plus a seed script with a fixed PRNG seed (20260814) that builds a realistic fleet and refuses to run in a directory that already holds config.
- interface: npm run test:ui; node scripts/seed-demo.js
- external: playwright, UI_TEST_* env vars, DATA_DIR
- parameterise: Seed content is the monitor's domain model; the seeded-fixture-plus-console-error-fails pattern is the reusable piece.
- evidence: ui-test.js is 10,997 lines; run by the CI ui job.

## clinicos / jsx-missing-import-audit  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: JSX missing-import audit
- paths: scratch/audit-jsx-icons.js
- summary: Finds JSX tags used without an import, created after missing lucide icon imports crashed pages.
- interface: node scratch/audit-jsx-icons.js
- external: 
- parameterise: Replace with eslint react/jsx-no-undef.
- evidence: Documented origin in findings.md; regex based.

## gmblr / low-literacy-usability-study-protocol  [experience]  reuse=3 maturity=2 coupling=low effort=S
- name: Low-literacy, multilingual usability study protocol
- paths: docs/research/participant-study.md, docs/product/source-prd.md:123-267
- summary: Study kit: recruit at least 12 adults who cannot read the interface languages plus 6 novice readers (21 or over, recruited at or near the course), consent script, glare/crowd-noise/low-bandwidth/large-text/screen-reader conditions, six tasks T1-T6 with pass thresholds (11 of 12 on T1-T4; median under 60 s on the paper-plan task T5; no threshold yet for the price check T6), critical-error definition, no real money. Protocol only: no session has been run.
- interface: protocol document and task table
- external: 
- parameterise: Template with placeholders for tasks, languages and thresholds.
- evidence: Self-declared: 'No session has been run and no result exists'.

## picasso / ocr-roundtrip-verification  [platform]  reuse=2 maturity=3 coupling=medium effort=M
- name: Tesseract OCR round-trip text verification
- paths: src/lib/gates/ocr.ts, src/lib/typography/ocr.ts, src/lib/consent/ocr.ts
- summary: Renders text, reads it back with tesseract.js and requires exact match. A language pack that cannot load returns unavailable (blocking) rather than a pass.
- interface: createLocalOcrReader(options) -> GateOcrReader, ocrLanguagesFor(scripts), OCR_LANGUAGE_FOR_SCRIPT, cropForOcr, normaliseForOcrComparison ...
- external: tesseract.js ^6.0.0, eng.traineddata and hin.traineddata (tracked at repo root)
- parameterise: Languages and tolerance.
- evidence: tests/unit/gates/{ocr-reader,text-ocr-gate}.test.ts.

## ecom / deployment-requirements-guard-test  [platform]  reuse=2 maturity=2 coupling=low effort=S
- name: Requirements guard test for the gunicorn gevent extra
- paths: tests/test_deployment_dependencies.py
- summary: unittest that parses requirements.txt and asserts the gunicorn requirement uses the [gevent] extra, turning the one recorded deployment regression into a test.
- interface: DeploymentDependencyTests.test_gunicorn_gevent_worker_installs_its_optional_dependencies
- external: stdlib unittest
- parameterise: Generalise to Procfile worker-class vs requirements extras, .env.example covering every os.environ name, Playwright image tag equal to the pinned package
- evidence: Ran it: 1 test OK. Encodes the real failure fixed by commit acadd43.
