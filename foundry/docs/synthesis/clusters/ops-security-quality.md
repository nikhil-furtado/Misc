# Cluster synthesis: ops-security-quality

Observability, security hardening, deploy and testing. Source: per-repo surveys in `docs/portfolio/` (216 modules in the three categories, 211 with reuse >= 3), cross-checked against the source repositories.

## Narrative

The portfolio holds a deep, but uneven, stock of ops, security and quality code: 211 surveyed modules with reuse of 3 or more, collapsing into 64 canonical candidates (two of them, request-context and s3-offsite-py, are carved out of larger modules rather than absorbing a whole one). Security is strongest: harness has the most correct SSRF gate, picasso the best structural redaction engine (fused with harness's learned-secret registry), evntx the best CSP/RLS/audit/encryption work, and nitksaa the safest trusted-proxy client IP logic. Observability and deploy are thinner: logging, health and config exist in many shapes, but only picasso, content-machine and isw combine honesty (truthful health, refuse-to-boot guards, pure rules engines) with testability; most Docker and CI kits were never built or run, so the plan makes building them in CI the verification. Testing is rich in ideas rather than code: PGlite worlds, source-reading invariants with sanity counts, auto-discovering RLS tests, four-layer network guards, a11y measurement beyond axe, three-outcome eval gates and budget gates with self-checking counters. Python (content-machine, gmblr) supplies the only implementations of backups with real restores, SigV4 off-site upload, preflight/safe-boot, CSRF/session middleware and the dual-database matrix, so the plan carries a parallel Python track rather than porting everything. Where several repos implement the same capability (SSRF in six repos, rate limiting in ten, audit logs in eight, security headers in five, CI pipelines in seven or more) each candidate names one primary source, the specific variants fused in, and the inferior variants to leave behind (mrko SSRF, cc debug endpoint, clinicos health and logging, edubuddy chain without retry, vep chain race). Priority P0 is deliberately short (16): request-context, error-model, structured-logging, secret-redaction, config-env, boot-guard-readiness, health-checks, rate-limit-core, client-ip-trusted-proxy, security-headers-csp, docker-kit-node, railway-deploy-kit, ci-github-actions, vitest-pglite-kit, e2e-playwright-kit and a11y-gate. Important gaps remain: metrics/alerting, key rotation, supply-chain gates, Postgres restore drills, migration safety, CSRF for Node, webhook contract tests and a Node network guard, all listed as new work rather than extraction.

## Candidates

64 candidates. Sorted by priority then id. Per-candidate detail (sources, interface, generalisation, verification, lessons) follows the table; the JSON file next to this one carries the same data in compacted form.

| id | layer | primary source | priority | effort | why this source |
|---|---|---|---|---|---|
| a11y-gate | tooling | nitksaa: tests/a11y/measure.ts | P0 | M | nitksaa's measurements find what axe cannot (target size, painted contrast, zoom); stridez's allowance discipline stops allowlists rotting; together they define the gate. |
| boot-guard-readiness | platform | isw: apps/web/lib/config/rules.ts | P0 | M | isw has the richest rule set and the pure-function shape shared across boot, health and CLI; evntx adds the dev-secret denylist (strongest guard against shipping a committed default); vep's posture vocabulary is the cleanest output. |
| ci-github-actions | tooling | stridez: .github/workflows/ci.yml | P0 | M | stridez's CI is the best-organised and was run in anger; nitksaa's fresh-clone check and three-outcome eval job and picasso's nightly drift/evidence upload are the best additions. isw and gmblr CI never executed. |
| client-ip-trusted-proxy | foundation | nitksaa: src/lib/net/client-address.ts | P0 | S | nitksaa fails closed on a short chain; evntx falls back to the attacker-controlled left-most entry, isw to a fixed default of 1 that is wrong behind two proxies. |
| config-env | foundation | picasso: src/lib/config/env.ts | P0 | M | picasso's never-throw collector is the most testable core; nitksaa's drift test and stridez's has.* map are the two features every app needs; assetbot's status registry powers the admin integrations page. |
| docker-kit-node | platform | edubuddy: Dockerfile | P0 | M | edubuddy's standalone image is the one that is known to build and deploy (healthcheck and preDeploy included); nitksaa's one-image-many-processes and web-dashboard's volume chown entrypoint add what the others need |
| e2e-playwright-kit | tooling | evntx: apps/web/playwright.config.ts | P0 | L | evntx's multi-role sessions and stridez's console/network guards combine into the standard; gmblr's disposable stack and picasso's degraded mode add reproducibility and honesty checks. |
| error-model | foundation | stridez: src/lib/errors.ts | P0 | S | stridez has the cleanest typed taxonomy with a user-message split; cohost contributes the boundary rule and web-dashboard the reference-id convention. clinicos mixes errors with console logging and echoes messages. |
| health-checks | platform | picasso: src/app/api/health/route.ts | P0 | M | picasso's honest per-dependency model plus content-machine's three-state semantics and cached expensive probes make the strongest synthesis; cc and clinicos are cautionary (env leak; optional dependency failing the deploy). |
| railway-deploy-kit | platform | isw: docs/runbook.md | P0 | M | isw's runbook is the most complete operational document; edubuddy/nitksaa/picasso provide verified config shapes; clinicos/planet-group the monorepo and signal-handling details |
| rate-limit-core | platform | isw: apps/web/lib/rate-limit.ts | P0 | M | isw's limiter has the bounded memory (LRU cap, sweep) and globalThis sharing that dev reload needs; stridez's store seam makes Redis a drop-in; tcktng's chain gives the narrow-to-wide pattern. getfit and assetbot lack bounds. |
| request-context | foundation | evntx: packages/core/src/request-context.ts | P0 | S | Only evntx has a real ALS context that the audit writer consumes inside the same transaction; web-dashboard adds the validated inbound-id rule. Others thread requestId by hand or not at all. |
| secret-redaction | foundation | picasso: src/lib/crypto/redaction.ts | P0 | M | picasso's structural walker and key-word logic is the most correct (it does not blank gate_key or model_key); harness adds the by-value registry that catches secrets of unknown shape. Fused, they cover both failure modes. |
| security-headers-csp | platform | evntx: apps/web/src/middleware.ts | P0 | M | evntx's nonce + strict-dynamic with a tested middleware and a Playwright spec is the only strong CSP; tcktng's embed pattern and isw's Report-Only staging add what real products need. stridez/edubuddy ship no CSP. |
| structured-logging | foundation | picasso: src/lib/observability/logger.ts | P0 | M | picasso is the only TS logger that redacts at the emit boundary and is testable through a sink; gmblr's hygiene rules and harness's problem ring fill the operational gaps. clinicos' winston setup leaks raw error objects. |
| vitest-pglite-kit | tooling | stridez: tests/helpers/db.ts | P0 | M | stridez's helper has the safety guard and is used by the whole suite; vep's world factories and nitksaa's real-DB variant fill the dialect gaps. |
| audit-hash-chain | platform | harness: server/control/audit.ts | P1 | M | harness is the only chain with a retention anchor, 0600 files and redaction-before-hash, and it is tested; edubuddy supplies the DB variant but needs the missing retry. vep races. |
| audit-log | platform | evntx: packages/core/src/audit.ts | P1 | M | evntx's in-transaction writer with a validated action registry is the most robust; vep's trigger and query API plus nitksaa's ON DELETE SET NULL carve-out are the two pieces that make immutability real |
| backup-postgres-node | platform | isw: packages/db/scripts/nightly-backup.mjs | P1 | M | isw has the only Postgres dump job and encodes the exit-code lesson (a pipeline can succeed on a short stream); content-machine contributes manifest/verify/retention. |
| backup-restore-sqlite-py | platform | content-machine: tools/lib_backup.py | P1 | L | Only repo with a backup that has been restored for real; its restore-moves-data-aside and 'pause publishing after restore' are lessons paid for in an incident. |
| ci-guard-scanners | tooling | stridez: ci/content-guard.ts | P1 | M | Combined they cover string denylists, architectural boundaries, secrets and money correctness; each is a few hundred lines. |
| consent-ledger | platform | stridez: src/lib/accounts/consent.ts | P1 | M | stridez's 'notices as data' makes the privacy page generated and testable; getfit's monotonic sequence fixes the same-millisecond ordering bug; edubuddy adds the access log. |
| db-least-privilege-role | platform | gmblr: scripts/provision_railway_api.py | P1 | S | Only repo that proves privilege limits mechanically; closes the 'TRUNCATE is not blocked by triggers' gap in audit-log. |
| demo-mode-seed-guard | process | tcktng: src/instrumentation.ts | P1 | M | tcktng's interlock refuses to seed in production; cohost's env-derived password avoids committed demo credentials. |
| deploy-vercel-static-hosts | platform | web-design: websites/mysore-yoga/vercel.json | P1 | M | web-design and planet-group each deploy real sites; combined they cover Vercel, shared hosting and Cloudflare Pages with a verified clean-URL strategy. |
| docker-kit-python | platform | content-machine: Dockerfile | P1 | M | content-machine's is deployed for real with volume and tini; web-design's is a thinner variant. |
| dsr-export-erasure | platform | vep: apps/api/src/modules/consent/service.ts | P1 | M | vep's inversion rule with the completeness test is the one that prevents forgotten tables; stridez adds versioned export, receipts and the no-penalty guard; evntx the breach register. |
| envelope-encryption | platform | evntx: packages/core/src/crypto/aead.ts | P1 | M | evntx has the cleanest format and provider seam with tests; picasso's HKDF per-tenant KEK is a good local driver; web-dashboard contributes the password-hash verification and fingerprint, but its key derivation is weak. |
| eval-harness | tooling | nitksaa: evals/run-evals.ts | P1 | M | nitksaa's exit-code contract and validation are the cleanest; vep's thresholds as data and picasso's required-case and unavailable semantics complete it. |
| fastapi-security-kit | platform | content-machine: tools/lib_security.py | P1 | M | Only Python implementation; battle-tested in production behind Railway with real login traffic. |
| hardened-static-server | platform | gmblr: server.mjs | P1 | M | gmblr's hardening plus planet-group's multi-host mapping. |
| http-hardening-express | platform | web-dashboard: server.js | P1 | M | web-dashboard's server wiring is the more defensive and was exercised by a large smoke suite; clinicos shows the standard order but with the polling-limiter mistake. |
| input-guards | foundation | cohost: lib/http/body.ts | P1 | S | cohost's reader is thorough but not yet used by any route (TODO HIGH): packaging it with adapters is the fix; planet-group's traversal logic is right but duplicated. |
| kill-switch-flags | platform | picasso: src/lib/flags/flags.ts | P1 | S | Only repo with a layered resolver; fits any app that spends money or sends messages. |
| monorepo-ts-baseline | tooling | isw: package.json | P1 | M | isw's shell is used daily across apps; gmblr contributes the Vite variant. |
| observability-tracing-sentry | platform | picasso: src/lib/observability/trace.ts | P1 | M | picasso is the only repo with its own trace + OTLP path testable offline; stridez's typed events and evntx's provider metrics fit on top; isw's scrub rules are the best beforeSend implementation. |
| pytest-ruff-dualdb-baseline | tooling | gmblr: pyproject.toml | P1 | M | Only repo with the dual-DB matrix. |
| python-health-and-safe-boot | platform | content-machine: tools/lib_preflight.py | P1 | M | Only repo with a battle-tested refuse-to-boot path including the restart-loop pause; born from a deploy that wrote to an ephemeral disk and lost data. |
| quality-budget-gates | tooling | vep: apps/web/scripts/check-bundle-budget.mjs | P1 | M | vep is the only repo with real budgets and the query-count idea with a lesson about a vacuous counter. |
| rate-limit-redis-lockout | platform | evntx: packages/core/src/infra/rate-limit.ts | P1 | M | evntx's atomic Redis window is correct under concurrency; harness's escalation schedule is tested with a manual clock; cohost's failure-only buckets avoid locking out legitimate users. |
| s3-offsite-py | platform | content-machine: tools/lib_backup.py | P1 | S | Only dependency-free implementation; has a fake S3 server for tests. |
| safe-html-templating | platform | web-dashboard: dashboard/app.js | P1 | S | Only repo with an escape-by-default template helper; avoids innerHTML XSS in static dashboards. |
| secret-redaction-py | foundation | content-machine: tools/lib_redact.py | P1 | M | Only Python implementation; battle-tested with real leaks (an earlier regex was ReDoS-prone) and the only one that scrubs stdout/stderr, which is where tracebacks and subprocess output leak. |
| secret-resolver | platform | getfit: src/lib/link-secret.ts | P1 | S | getfit's policy encodes the failure semantics (what to do when a secret is missing) that nobody else wrote down; web-dashboard supplies the only vault-backed resolver. |
| seeded-data-rng | tooling | stridez: src/lib/seed/rand.ts | P1 | M | stridez's named streams are the correct RNG design; edubuddy's orchestrator and evntx's through-services rule make the data valid. |
| seo-html-audit-gate | tooling | planet-group: tools/validate.mjs | P1 | M | planet-group's gate has been run on every build; web-design's browser checks are additive. |
| signed-links-cron-auth | foundation | tcktng: src/lib/tokens.ts | P1 | S | Only repo with both; tiny and reusable. |
| ssrf-guard-py | platform | content-machine: tools/lib_ssrf_guard.py | P1 | M | Only Python implementation; the peer-IP recheck after connect closes the DNS-rebinding window that resolve-then-connect leaves open, and an earlier shared-super() bug was fixed in the tests. |
| ssrf-safe-fetch | platform | harness: server/net/gate.ts | P1 | L | harness has the only gate that is correct on all axes (own parser, pinned dial, per-hop policy, byte+time caps, secret-free attribution) and the strongest tests with fake DNS fixtures |
| test-fake-network-py | tooling | content-machine: tools/conftest.py | P1 | M | Only repo that makes real network use a test failure rather than a flake; covers four layers so a library cannot sneak around. |
| test-kit-node | tooling | harness: tests/tmp-cleanup.ts | P1 | M | harness's infra solves real problems (disk fill, clock control); tcktng's in-process route harness is the pattern for Next route tests; cc/clinicos are inferior. |
| test-rls-golden-acceptance | tooling | evntx: packages/db/test/rls.test.ts | P1 | L | Only repo with auto-discovering RLS tests; new tables are covered without anyone remembering to add a test. |
| test-source-invariants | tooling | getfit: src/modules/tenancy/call-sites.test.ts | P1 | M | getfit's sanity-count rule prevents vacuous passes (the most common failure of this test type); isw's ratchet makes legacy exceptions shrinkable. |
| ui-guard-tests | design | evntx: apps/web/test/tokens.test.ts | P1 | M | evntx's token-level contrast test catches regressions at the source; harness's theme CSS parser covers shipped CSS; the guard specs encode brand rules. |
| verify-all-gate | tooling | isw: scripts/verify-all.sh | P1 | M | isw's runner is what makes CI-less repos safe (isw CI never ran); picasso's semantics prevent silent passes. |
| ci-electron-installer | tooling | harness: .github/workflows/ci.yml | P2 | M | Only repo with installer CI. |
| credentials-vault-py | platform | content-machine: tools/lib_credentials.py | P2 | S | Only Python implementation; its locked-state handling is the notable idea (shared with envelope-encryption). |
| deploy-systemd-vps | platform | assetbot: assetbot.service | P2 | S | Only repo targeting a VPS. |
| flutter-build-baseline | tooling | rolo: android/app/build.gradle | P2 | S | Only Flutter repo. |
| integrity-checks-self-healing | platform | isw: apps/web/lib/health | P2 | M | Both express the same pattern (checks as data, results persisted); isw adds repair and no-scheduler throttling. |
| offline-smoke-harness | tooling | web-dashboard: scripts/smoke-test.js | P2 | M | Both prove the product works without outside services; web-dashboard's structure should be split, not copied. |
| render-blueprint | platform | legalflow: render.yaml | P2 | S | legalflow's blueprint is the only complete Render example; ecom's multi-target config adds comparisons. |
| site-monitoring | platform | web-dashboard: src/issues.js | P2 | M | web-dashboard's collectors are confirmation-based, handle WAF pages and know when the monitor itself is blind; its reconcile semantics are the only careful ones. web-design's checker disables TLS verification. |
| status-banners | ui | content-machine: dashboard/src/app/ConnectionBanner.jsx | P2 | S | Only repo with the pattern. |

## Candidate details

Full-fidelity notes per candidate (the JSON file carries a compacted form of the same data: fewer paths, shorter text). Sorted by priority then id.

### a11y-gate - Accessibility gate: axe plus measured metrics

P0 / M / layer tooling / track ts-next / category testing-qa / present in 7 repos

axe-core WCAG 2.2 AA scans per page with written-reason allowances (and dead-allowance reporting), plus numeric measurements (44 px targets, 18 px text, contrast via painted pixel, 200% zoom) written to a JSON report and an assertion that rules actually ran.

Sources:
- primary - nitksaa (`tests/a11y/measure.ts`, `tests/a11y/public-surfaces.spec.ts`, `tests/a11y/internal-screens.spec.ts`, `tests/a11y/keyboard.spec.ts`, `tests/e2e/fixtures/a11y.ts`): tests/a11y/measure.ts (490 lines): typography 18px/1.5, 44x44 targets, contrast via painted pixel, zoom; JSON report.
- secondary - stridez (`e2e/helpers/a11y.ts`, `e2e/a11y.spec.ts`, `e2e/perf.spec.ts`, `scripts/a11y-check.mjs`, `scripts/hero-contrast.mjs`): e2e/helpers/a11y.ts: axe WCAG 2.2 AA tags, allowances need a written reason >= 15 chars, unused allowances reported as dead, formatViolations; perf/a11y gate tooling.
- secondary - gmblr (`scripts/verify-browser.mjs`, `scripts/verify-research.mjs`, `package.json`): Viewport matrix measurement and axe harness.
- secondary - evntx (`apps/web/e2e/hardening.spec.ts`, `apps/web/e2e/support`, `apps/web/e2e/screenshots.ts`): axe e2e spec.
- secondary - isw (`apps/site/e2e/a11y.spec.ts`, `apps/site/e2e/helpers.ts`, `apps/web/playwright.a11y.config.ts`, `apps/web/tests/e2e/a11y-public-forms.spec.ts`): axe e2e harness.
- reference - getfit (`playwright.config.ts`, `e2e/accessibility.spec.ts`, `e2e/design-system.spec.ts`, `e2e/permissions.spec.ts`, `e2e/auth.spec.ts`): Playwright axe suite.
- secondary - vep (`apps/web/scripts/check-a11y.mjs`): axe-core through playwright-core that skips cleanly without a browser; first audit found 335 failing nodes.

Why this source: nitksaa's measurements find what axe cannot (target size, painted contrast, zoom); stridez's allowance discipline stops allowlists rotting; together they define the gate.

Absorbs: `evntx/a11y-axe-e2e`, `getfit/playwright-e2e-axe-suite`, `gmblr/a11y-measurement-and-axe-test-harness`, `isw/a11y-axe-e2e-harness`, `nitksaa/a11y-measurement-harness`, `stridez/a11y-perf-gate-tooling`, `vep/axe-wcag-gate`

Interface: expectNoA11yViolations(page, {allow:[{rule, selector, reason}], tags}); measurePage(page, {minTarget:44, minFont:18, zoom:2}) -> report; a11y.config.ts lists pages and viewports; asserts rulesRun > 0.

Generalisation:
- Parameterise thresholds (some products need 44px/18px low-literacy rules, defaults WCAG AA).
- Both light and dark schemes scanned.
- Allowance unused => fail.
- Report JSON consumed by CI summary.

Depends on: `e2e-playwright-kit`

External: @axe-core/playwright

Verification:
- tsc --noEmit
- fixture pages with known violations: detected; allowance with short reason rejected; unused allowance reported
- runs on example app in CI

Lessons to encode:
- Assert rules passed (rulesRun > 0), not just 'no violations'.
- Allowances need written reasons and die when unused.
- Axe does not measure target size or painted contrast: measure it.

### boot-guard-readiness - Production boot guard and readiness posture report

P0 / M / layer platform / track node / category observability-security / present in 3 repos

A pure rules engine that evaluates configuration into blocker/warning/ok findings with remediation text, reused by the boot log, the health endpoint and a launch:check CLI; refuses to boot in production on committed dev secrets, placeholders, weak secrets or unsafe URLs.

Sources:
- primary - isw (`apps/web/lib/config/rules.ts`, `apps/web/lib/config/boot.ts`, `apps/web/lib/config/health.ts`, `apps/web/lib/config/base-url.ts`, `apps/web/lib/boot-warnings.ts`): apps/web/lib/config/rules.ts: pure evaluateConfig to pass/warn/fail with remediation, PLACEHOLDER_PATTERNS, MIN_SECRET_LENGTH 32, isProductionEnvironment via RAILWAY_ENVIRONMENT_NAME; launch:check CLI.
- secondary - evntx (`packages/core/src/infra/production-safety.ts`, `apps/web/src/instrumentation-node.ts`, `apps/worker/src/observability.ts`): COMMITTED_DEV_SECRETS denylist (values committed in .env.example/dev scripts) and UnsafeProductionConfigError thrown at boot.
- secondary - vep (`apps/api/src/modules/ops/readiness.ts`, `apps/api/test/readiness.test.ts`): readiness.ts: blocker/warning/ok findings and logReadiness at boot.

Why this source: isw has the richest rule set and the pure-function shape shared across boot, health and CLI; evntx adds the dev-secret denylist (strongest guard against shipping a committed default); vep's posture vocabulary is the cleanest output.

Absorbs: `isw/config-rules-preflight-health`, `evntx/production-boot-guard`, `vep/readiness-posture-report`

Interface: defineRules(rules[]); evaluate(env, {production}): ReadinessReport{findings[{id, level:'blocker'|'warning'|'ok', message, remediation}]}; enforceBoot(report, {mode:'refuse'|'log', pauseMs}); rule packs: secretStrength(names,{min:32}), noPlaceholders, noDevDefaults(deniedValues), httpsPublicUrl, corsNotWildcard, cookieSecure, databaseUrlSane, volumeRequired; bootPostureSummary(report) for health; CLI foundry launch:check.

Generalisation:
- Make rules data (id, severity, predicate over env source) so apps add their own; remove isw-specific club/site rules.
- Denylist is populated automatically from .env.example values and a committed dev-defaults file, compared by value; reports names only.
- In production refuse to boot (exit 78 + pause) when any blocker exists; elsewhere log.
- Single source file, imported by app and CLI (isw shipped byte-identical copies that drifted).

Depends on: `config-env`, `structured-logging`

Verification:
- tsc --noEmit
- vitest: every rule has pass and fail cases; dev-secret denylist catches values copied from .env.example; report never contains values
- smoke: launch:check CLI exit codes with a prod-like env

Lessons to encode:
- Secret strength rule: at least 32 chars and not a placeholder.
- Report names and remediation, never values.
- Refusing to boot loops under a restart policy unless you pause.
- Keep one copy of the rules; copies drift.

Risks:
- A too-strict guard blocks emergency boots; support an explicit audited override env (BOOT_GUARD_OVERRIDE) that logs loudly.

### ci-github-actions - GitHub Actions workflow templates (verify, db, evals, build, e2e, nightly)

P0 / M / layer tooling / track cross / category devops-deploy / present in 8 repos

Composable workflow templates: content-guard first, typecheck/lint/test, a Postgres service job, three-outcome eval job, build with bundle budget, e2e with evidence upload, nightly drift/RLS/golden runs, gitleaks and SBOM, with concurrency cancel.

Sources:
- primary - stridez (`.github/workflows/ci.yml`, `.nvmrc`, `.npmrc`): .github/workflows/ci.yml: 7 jobs (content-guard first, typecheck, lint, test, postgres service driver job, ai-evals, build+bundle budget, e2e), concurrency cancel, PGlite env.
- secondary - picasso (`.github/workflows/ci.yml`, `railway.json`, `railpack.json`, `scripts/start.sh`, `docker-compose.yml`): pgvector service, db:setup, golden, trace --check, playwright, degraded e2e, nightly drift schedule job, upload evidence on failure.
- secondary - nitksaa (`.github/workflows/ci.yml`, `scripts/check-tracked-tree.mjs`, `playwright.config.ts`, `vitest.config.ts`): Fresh-clone tree check first, verify with Postgres, perf at PERF_COUNT=50000, evals job with three outcomes (real/waived/fail) and AI_GATES_WAIVED step summary.
- secondary - evntx (`.github/workflows/ci.yml`, `turbo.json`, `pnpm-workspace.yaml`, `package.json`): Drift and RLS gates.
- secondary - vep (`.github/workflows/ci.yml`, `turbo.json`, `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`): SBOM and boundary jobs.
- reference - isw (`.github/workflows/ci.yml`): CI that never ran (billing); keep job ideas only.
- reference - gmblr (`.github/workflows/verify.yml`): Verify pipeline; never ran.
- reference - planet-group (`.github/workflows/city-os-deploy.yml`): Tenant matrix workflow.

Why this source: stridez's CI is the best-organised and was run in anger; nitksaa's fresh-clone check and three-outcome eval job and picasso's nightly drift/evidence upload are the best additions. isw and gmblr CI never executed.

Absorbs: `evntx/ci-github-actions-pipeline`, `gmblr/github-actions-verify-pipeline`, `isw/ci-github-actions`, `nitksaa/ci-pipeline-github-actions`, `stridez/ci-github-actions-pipeline`, `vep/ci-pipeline-template`

Interface: templates/workflows/{ci.yml,nightly.yml,security.yml,static-deploy.yml}; reusable jobs: guard, static, unit, db, evals, build, e2e, a11y; inputs: node version, package manager, db kind (pglite|postgres), has-evals, has-e2e; foundry ci:init.

Generalisation:
- Jobs call package scripts by fixed names (typecheck, lint, test, test:db, evals, build, test:e2e) so they are portable.
- Concurrency group cancels superseded runs; permissions read-only by default.
- Eval job outcomes: real (ran), waived (explicit AI_GATES_WAIVED with warning in summary), fail.
- Nightly: drift, RLS, golden, perf with upload-artifact on failure.
- Security: gitleaks, npm audit, SBOM (cyclonedx), dependency review.
- Fresh-clone tree check (git ls-files vs required files).

Depends on: `ci-guard-scanners`, `vitest-pglite-kit`, `e2e-playwright-kit`, `eval-harness`, `quality-budget-gates`

External: GitHub Actions; gitleaks-action; cyclonedx

Verification:
- actionlint on all templates
- act or a scratch GitHub repo dry run of ci.yml on the example app (must go green)
- workflow for a Postgres job proves service container wiring

Lessons to encode:
- A pipeline that never ran is not CI: run it on the example app.
- Make 'green but never gated' impossible: required jobs list in the repo docs.
- Three-outcome eval job: never silently skip.

Risks:
- Template drift per runner/ecosystem version; pin action versions by SHA.

### client-ip-trusted-proxy - Trusted-proxy client IP resolution

P0 / S / layer foundation / track node / category observability-security / present in 3 repos

Resolve the real client address from X-Forwarded-For by counting trusted hops from the right; a chain shorter than the hop count means 'unknown', never a spoofable left-most value.

Sources:
- primary - nitksaa (`src/lib/net/client-address.ts`, `src/lib/assets/rate-limit.ts`, `src/server/actions/public.ts`, `src/app/api/assets/upload/`, `tests/unit/net/`): client-address.ts: chain shorter than TRUSTED_PROXY_HOPS yields a shared 'unknown' bucket; hops<1 yields unknown; port/IPv6 normalisation; X-Real-IP honoured only when a proxy is present.
- secondary - evntx (`packages/core/src/infra/rate-limit.ts`, `packages/core/src/infra/client-ip.ts`, `packages/core/src/infra/redis.ts`, `packages/core/src/infra/config.ts`): client-ip.ts: hops 0 ignores headers entirely (weaker fallback to left-most is the thing not to copy).
- secondary - isw (`apps/web/lib/rate-limit.ts`, `apps/web/lib/api/rate-limit.ts`, `apps/club/src/lib/rate-limit.ts`, `apps/club/src/lib/throttle.ts`): clientIpFromHeaders reading the right-most hop, TRUSTED_PROXY_HOPS default 1, UNKNOWN_IP falls back to email-only keys.

Why this source: nitksaa fails closed on a short chain; evntx falls back to the attacker-controlled left-most entry, isw to a fixed default of 1 that is wrong behind two proxies.

Absorbs: `nitksaa/public-rate-limit-client-ip`

Interface: clientIp(headers, {trustedHops = envInt('TRUSTED_PROXY_HOPS', 1), cloudflare = false}): {ip: string, trusted: boolean}; normalizeIp(raw); UNKNOWN_IP; ipBucket(ip) (IPv6 /64).

Generalisation:
- Hop count from TRUSTED_PROXY_HOPS; Cloudflare CF-Connecting-IP only when TRUST_CLOUDFLARE_HEADERS=1.
- Return a trusted flag so callers can decline IP-keyed decisions (keep account-keyed ones).
- Document Railway (1 hop), Vercel (1), Cloudflare in front of Railway (2).

Depends on: (none)

External: env: TRUSTED_PROXY_HOPS, TRUST_CLOUDFLARE_HEADERS

Verification:
- tsc --noEmit
- vitest: table of chains x hops incl. spoofed left entries, IPv6, ports, short chain, hops 0
- smoke: Express example behind a fake proxy

Lessons to encode:
- Count from the right; a short chain is unknown, not left-most.
- hops 0 means ignore all headers.

### config-env - Typed environment configuration and capability map

P0 / M / layer foundation / track node / category observability-security / present in 5 repos

A pure, testable env reader that collects problems instead of throwing, exposes capability flags for optional integrations, reports integration status without values, normalises public URLs, and has a drift test tying .env.example to what the code reads.

Sources:
- primary - picasso (`src/lib/config/env.ts`, `src/lib/config/problems.ts`, `src/lib/config/index.ts`, `src/instrumentation.ts`, `.env.example`): config/env.ts + problems.ts: EnvReader collects EnvProblem{key,severity,message}, never throws, readEnv(source) is pure, assertEnvValid only at migration/boot, boolean spellings, base64Key, postgresUrl.
- secondary - nitksaa (`src/lib/env.ts`, `.env.example`, `tests/unit/config/`): ENV_KEYS test that diffs process.env reads in source against .env.example; absent-means-local convention.
- secondary - stridez (`src/lib/env.ts`, `src/instrumentation.ts`, `src/app/api/health/route.ts`, `.env.example`, `tests/deployment/startup.test.ts`): has.* capability flags and register() startup guard with a test removing each var in turn.
- secondary - assetbot (`.env.example`, `.gitignore`, `assetbot.py`, `gdrive_cleanup.py`, `gathos.py`): Integration status registry: each optional integration lists the env names it needs and reports configured/partial/off.
- secondary - expenseflow (`.env.example`, `.gitignore`, `bot/handlers/start_handler.py`, `bot/handlers/submit_handler.py`, `bot/handlers/auth_check.py`): URL normalisation (bare host to https, trailing slash, scheme checks) for public base URLs.

Why this source: picasso's never-throw collector is the most testable core; nitksaa's drift test and stridez's has.* map are the two features every app needs; assetbot's status registry powers the admin integrations page.

Absorbs: `picasso/typed-env-config`, `nitksaa/env-config-zod`, `stridez/env-config-startup-guard`, `assetbot/env-config-optional-integrations-status`, `expenseflow/env-config-and-url-normalisation`

Interface: defineEnv(schema) -> {read(source=process.env): {value, problems}, assert(), has, status(), names}; field builders str/int/bool/url/postgresUrl/base64Key/enum/secret({minLength}); required: true|'production'|false; integrations({stripe:['STRIPE_SECRET_KEY',...]}) -> status(); normalizeBaseUrl(raw); envExampleCoversReads({root, example}) test helper; CLI foundry env:check.

Generalisation:
- Replace the app-specific key list with the schema object; keep the reader pure (source injected).
- Offer an optional zod adapter without making zod a hard dependency.
- Boolean spellings true/1/yes/on and false/0/no/off, anything else is a problem.
- Status output lists names and states only; never values or lengths of secrets.
- isProduction() from RAILWAY_ENVIRONMENT_NAME || VERCEL_ENV || NODE_ENV in that order.

Depends on: (none)

External: zod (optional)

Verification:
- tsc --noEmit
- vitest: each required var removed in turn yields exactly one problem; booleans; URL normalisation table; drift test fails when a read is missing from .env.example
- smoke: foundry env:check against example app exits 0 and 1

Lessons to encode:
- Keep ONE secret name end-to-end and test that .env.example covers every env read.
- Absent means local: never default a production secret.
- NEXT_PUBLIC_* values are inlined at build time; document the build/run split.
- Never throw from a module-level read; collect and report.

### docker-kit-node - Docker kit for Node apps (Next standalone, API, worker)

P0 / M / layer platform / track node / category devops-deploy / present in 7 repos

Multi-stage Dockerfile templates for Next standalone, a Node API/worker (tsx runtime) and an Express/static app, all non-root with HEALTHCHECK, a volume-aware entrypoint, an allowlist .dockerignore and an optional compose dev stack.

Sources:
- primary - edubuddy (`Dockerfile`, `railway.toml`, `next.config.ts`, `DEPLOYMENT.md`, `.env.example`): Dockerfile + railway.toml: node:22-alpine, corepack pnpm, Next standalone output, non-root uid 1001, HEALTHCHECK node fetch /api/health, preDeployCommand tsx migrate.
- secondary - nitksaa (`Dockerfile`, `docker-compose.yml`, `railway.json`, `railway.worker.json`, `railway.cron.json`): Three-stage bookworm-slim image reused by web, worker and cron processes via different start commands; tsx as a runtime dependency; curl healthcheck.
- secondary - web-dashboard (`Dockerfile`, `docker-entrypoint.sh`, `railway.json`, `docker-compose.monitor.yml`, `.dockerignore`): docker-entrypoint.sh: chown the mounted volume as root then drop to su-exec node; honours RAILWAY_VOLUME_MOUNT_PATH; HEALTHCHECK.
- secondary - evntx (`docker-compose.yml`, `apps/web/Dockerfile`, `apps/worker/Dockerfile`, `.dockerignore`): Worker image with Debian chromium and compose file (Postgres/Redis) for local dev; never built in CI.
- reference - vep (`apps/api/Dockerfile`, `apps/web/Dockerfile`, `apps/ai-gateway/Dockerfile`, `apps/api/railway.json`, `apps/web/railway.json`): API image kit; unbuilt.
- reference - cc (`Dockerfile`, `Dockerfile.dev`, `docker-compose.yml`, `.env.example`, `.gitignore`): Simple multi-stage with healthcheck; the minimal baseline.
- reference - gmblr (`.dockerignore`): Allowlist-style .dockerignore (exclude everything, include only what ships) lives in railway-docker-release-kit.

Why this source: edubuddy's standalone image is the one that is known to build and deploy (healthcheck and preDeploy included); nitksaa's one-image-many-processes and web-dashboard's volume chown entrypoint add what the others need; evntx/vep/cc kits were never verified in CI.

Absorbs: `cc/node-docker-multistage-healthcheck`, `edubuddy/railway-standalone-docker-deploy`, `evntx/docker-compose-dockerfiles`, `nitksaa/docker-railway-deploy-kit`, `vep/railway-docker-deploy-kit`, `web-dashboard/container-deploy-docker-railway`

Interface: templates/docker/{next-standalone,node-service,express-static}.Dockerfile, docker-entrypoint.sh, .dockerignore, compose.dev.yml (postgres, redis, mailpit); foundry deploy docker:init --kind next|api|worker; HEALTHCHECK uses the health-checks live route.

Generalisation:
- Parameterise node version, package manager (pnpm via corepack), port, health path; ARG for standalone vs full.
- Always non-root (uid 1001), tini or --init, and exec form CMD.
- Build must not touch the database; migrations only in preDeploy/start.
- Allowlist .dockerignore: ignore everything then re-include sources.
- Entrypoint chowns DATA_DIR when mounted and drops privileges with su-exec; honours RAILWAY_VOLUME_MOUNT_PATH.
- CI builds each template image (the gap in most sources).

Depends on: `health-checks`

External: docker; hadolint (CI)

Verification:
- docker build of each template against the example app in CI
- container smoke: HEALTHCHECK turns healthy; docker run with no DATABASE_URL exits via boot-guard
- hadolint on templates

Lessons to encode:
- Build must not need the database; migrations run at deploy.
- Run as non-root and chown the volume at start: mounted volumes arrive root-owned.
- Keep HEALTHCHECK on a cheap route that does a real dependency check.
- An unbuilt Dockerfile is a guess: build it in CI.

Risks:
- Most source images were never built in CI; verification is the main work.

### e2e-playwright-kit - Playwright e2e kit: config, fixtures, guards, roles, disposable stack

P0 / L / layer tooling / track ts-next / category testing-qa / present in 7 repos

Playwright setup with console-error and failed-request guards, multi-role storage-state login, disposable stack boot (server + DB seed on random ports), degraded-mode runs, golden-path smoke and a viewport overflow audit.

Sources:
- primary - evntx (`apps/web/playwright.config.ts`, `apps/web/e2e/global-setup.ts`, `apps/web/e2e/auth.setup.ts`, `apps/web/e2e/support`): Multi-role e2e: saved sessions per role, role matrices.
- secondary - isw (`apps/web/playwright.config.ts`, `apps/web/playwright.a11y.config.ts`, `apps/web/playwright.gateway.config.ts`, `apps/web/playwright.prod.config.ts`, `apps/web/playwright.signin.config.ts`): Playwright harness config and helpers.
- secondary - stridez (`playwright.config.ts`, `e2e`, `scripts/a11y-check.mjs`, `scripts/hero-contrast.mjs`, `scripts/check-bundle-budget.mjs`): e2e quality gates helpers.
- secondary - harness (`scripts/e2e.mjs`, `scripts/aha.mjs`, `scripts/service-auth.mjs`, `scripts/perf.mjs`): Golden-path harness.
- secondary - gmblr (`scripts/verify-research.mjs`, `scripts/verify-browser.mjs`, `scripts/verify-hosted.mjs`, `api/tests/serve_browser_fixture.py`): Disposable stack: boots server and DB on random ports per run.
- secondary - picasso (`tests/e2e/fixtures.ts`, `tests/e2e/degradation.spec.ts`, `tests/e2e/kill-switch.spec.ts`, `tests/e2e/isolation.spec.ts`, `tests/e2e/surfaces.spec.ts`): Degraded-mode e2e: run the app with providers off and assert honest degraded UI.
- reference - web-dashboard (`scripts/ui-test.js`, `scripts/seed-demo.js`, `scripts/proposal-fixtures.js`, `scripts/test-clock.js`, `.github/workflows/ci.yml`): Browser UI test and demo seed.

Why this source: evntx's multi-role sessions and stridez's console/network guards combine into the standard; gmblr's disposable stack and picasso's degraded mode add reproducibility and honesty checks.

Absorbs: `evntx/playwright-multi-role-e2e`, `isw/playwright-e2e-harness`, `stridez/e2e-playwright-quality-gates`, `harness/e2e-playwright-golden-path-harness`, `gmblr/playwright-disposable-stack-e2e`, `picasso/degraded-mode-e2e`, `web-dashboard/browser-ui-test-and-demo-seed`, `web-dashboard/ui-e2e-and-demo-seed`

Interface: playwright.config via definePlaywright({webServer, projects}); test fixtures: guards (fails on console errors and 4xx/5xx except allowlisted), asRole('admin'|'member'), seeded(); startDisposableStack(); scripts: e2e, e2e:degraded.

Generalisation:
- Roles declared once; global setup logs in each role and saves storage state.
- Guards allowlist requires a written reason.
- Disposable stack uses PGlite or docker postgres on random ports and seeds with seeded-data-rng.
- Degraded project flips provider flags off and asserts the UI says so.

Depends on: `vitest-pglite-kit`, `seeded-data-rng`

External: @playwright/test

Verification:
- example app: e2e green headless in CI, deliberately failing console error is caught
- trace/video upload on failure

Lessons to encode:
- Fail tests on console errors and unexpected network failures.
- Test degraded modes: the product must say honestly what is off.
- Random ports, disposable data.

Risks:
- Slow in CI: shard and cache browsers.

### error-model - Application error taxonomy and safe HTTP errors

P0 / S / layer foundation / track node / category observability-security / present in 4 repos

A closed set of error codes with HTTP status mapping, a split between internal message and user-facing message, a public-bounds rule so internals never reach clients, and one opaque reference id so support can find the log line.

Sources:
- primary - stridez (`src/lib/errors.ts`): AppError with a 13-value code enum, default HTTP status per code, safe userMessage separate from the internal message, subclasses (NotFound, Entitlement, Immutable, Validation, SourceUnavailable) and toAppError() normaliser for unknown throws.
- secondary - cohost (`lib/guest/safe-error.ts`, `lib/airbnb/safe-error.ts`, `lib/host-input/response-error.ts`, `lib/public-site/listing-limits.ts`, `lib/public-site/safe-keys.ts`): Conventions as helpers: never store or show exception text (provider and DB messages leaked into host-visible log rows), cap every public listing query, ownValue/Map lookups for user-typed keys so '__proto__' cannot crash a page, single-flight stale-on-error TTL cache for public reads.
- secondary - web-dashboard (`server.js`, `src/compress.js`): Unknown errors answer a generic body with a short hex reference that is also logged; JSON parse and too-large errors have dedicated handlers.
- reference - clinicos (`backend/src/middleware/errorHandler.js`, `backend/src/config/logger.js`): Postgres error-code mapping (unique violation, FK, invalid text representation) to 409/422/400; the winston logging half is inferior and not taken.

Why this source: stridez has the cleanest typed taxonomy with a user-message split; cohost contributes the boundary rule and web-dashboard the reference-id convention. clinicos mixes errors with console logging and echoes messages.

Absorbs: `stridez/app-error-taxonomy`, `cohost/safe-error-and-public-bounds`

Interface: class AppError(code: ErrorCode, message, {userMessage?, status?, details?, cause?}); ErrorCode union (validation, unauthenticated, forbidden, not_found, conflict, rate_limited, payload_too_large, unavailable, upstream_failed, misconfigured, precondition_failed, unprocessable, internal); toAppError(e); toErrorResponse(err, {requestId}): {status, body:{error:{code,message,reference}}}; withErrorHandling(handler) for Next route handlers; expressErrorHandler(); mapPgError(e).

Generalisation:
- Keep codes generic (drop domain-specific ones) and let apps extend via a registered map without widening the union silently.
- Unknown errors: log full error through structured-logging with a 8-hex reference, return only the reference and a generic message.
- Add mapPgError for 23505/23503/22P02/23514 and make it opt-in so the module has no pg dependency.
- Carry cohost helpers: capList(limit), ownValue(map, key) (prototype-safe lookups) and a single-flight stale-on-error cache wrapper for public reads.
- Include a zod-error adapter (field paths only, never the submitted values).

Depends on: `request-context`

External: zod (optional adapter)

Verification:
- tsc --noEmit
- vitest: each code maps to its status; AppError.message never appears in a response body for status>=500; unknown thrown strings/objects normalise
- smoke: a route that throws returns a body with reference and the same reference appears in the captured log

Lessons to encode:
- Never echo err.message from 5xx or from unknown throwables; the reference id is the only handle.
- Parse errors and oversize bodies need dedicated handlers or they surface as 500s.

### health-checks - Truthful health and readiness endpoints

P0 / M / layer platform / track node / category observability-security / present in 6 repos

Liveness/readiness split with pluggable per-dependency probes: honest statuses, 503 only when the service cannot do its job, DB round-trip with timeout, and no values or paths in the body.

Sources:
- primary - picasso (`src/app/api/health/route.ts`, `src/lib/observability/logger.ts`, `src/lib/observability/trace.ts`, `src/lib/observability/otlp.ts`, `src/lib/observability/recent.ts`): Per-dependency checks with statuses ok|degraded|unavailable|not_configured|enabled|disabled; 200 only when the database is ok; unavailable never reports ok; no aggregate boolean.
- secondary - content-machine (`tools/lib_health.py`): Three-state healthy/degraded/unhealthy with 503 only on unhealthy, probe registry (set_probe), volume probe (mount, writable, free MB cached 20 s), redacted error text.
- secondary - edubuddy (`src/app/api/health/route.ts`): db-health: select 1 round trip used by the container HEALTHCHECK.
- secondary - web-dashboard (`server.js`): Health plus graceful shutdown and operational counters.
- reference - clinicos (`backend/src/routes/health.js`, `backend/src/routes/superadmin.js`): Health route that fails when optional Redis is down, which breaks deploy healthchecks; the lesson, not the code.
- reference - cc (`src/app.ts`, `Dockerfile`, `docker-compose.yml`, `agencyos/src/app/api/debug/route.ts`): Unauthenticated /api/debug exposing env detail; the anti-pattern to forbid.

Why this source: picasso's honest per-dependency model plus content-machine's three-state semantics and cached expensive probes make the strongest synthesis; cc and clinicos are cautionary (env leak; optional dependency failing the deploy).

Absorbs: `cc/health-and-env-diagnostics`, `clinicos/health-check-endpoint`, `edubuddy/db-health-endpoint`, `web-dashboard/health-shutdown-ops-telemetry`

Interface: createHealth({service, version, startedAt, probes}); Probe {name, critical, timeoutMs, check(): ProbeResult}; ProbeResult {status: ok|degraded|unavailable|not_configured|disabled, latencyMs, note?}; dbProbe(runSelect1), redisProbe(ping), volumeProbe(path), httpProbe(url, {guard}); GET /api/health/live (always 200 while process runs), GET /api/health/ready (503 if a critical probe is unavailable or draining), GET /api/health (summary); markDraining(); statusFor(report).

Generalisation:
- Strip product-specific probes (loops, pulse); keep probe interface and the four stock probes.
- Optional dependencies (Redis, search) are non-critical: degraded, never 503.
- Cache expensive probes 20 s; run probes in parallel with per-probe timeouts; never include connection strings, hostnames, paths or error text beyond redacted class names.
- Flip readiness to 503 on SIGTERM via markDraining() so load balancers stop sending traffic before the drain.
- Emit the same report to the boot log and the diagnostics report.

Depends on: `config-env`, `structured-logging`, `secret-redaction`

Verification:
- tsc --noEmit
- vitest: critical down gives 503, optional down gives 200+degraded, timeout gives unavailable, body contains no env values
- smoke: docker HEALTHCHECK against the example app exits 0 healthy and non-zero with DB stopped

Lessons to encode:
- A health check that cannot fail is theatre; do a real DB round trip.
- Optional dependency down must not fail the deploy healthcheck.
- Never expose env values or counts of secrets on a public endpoint.
- Keep liveness separate from readiness or the platform restarts a healthy process during a DB blip.

Risks:
- Public health body can fingerprint infrastructure; keep the detailed view behind an internal token.

### railway-deploy-kit - Railway deploy kit: config, runbook, migrations contract

P0 / M / layer platform / track cross / category devops-deploy / present in 10 repos

railway.json/toml recipes (healthcheck, restart policy, watchPatterns, one config per service, preDeployCommand migrations, private networking, DATABASE_SSL) plus a runbook, a deploy contract for DB schema changes and a redeploy helper that never embeds tokens.

Sources:
- primary - isw (`docs/runbook.md`, `docs/launch-config.md`, `docs/launch-checklist.md`, `docs/launch-remaining-work.md`): railway-deploy-runbook: service layout, variable list, scheduled jobs, rollback.
- secondary - edubuddy (`railway.toml`, `Dockerfile`, `next.config.ts`, `DEPLOYMENT.md`, `.env.example`): railway.toml with preDeployCommand and DATABASE_SSL note.
- secondary - nitksaa (`railway.json`, `railway.worker.json`, `railway.cron.json`, `Dockerfile`, `docker-compose.yml`): railway.json + railway.worker.json + railway.cron.json: one config file per service.
- secondary - clinicos (`railway.toml`, `package.json`, `backend/package.json`): Monorepo deploy: watchPatterns including /packages/**.
- secondary - cohost (`package.json`, `nixpacks.toml`, `next.config.js`, `tests/test_deploy_config.py`, `scripts/smoke-middleware.mjs`): db-push deploy contract: how schema changes ride a deploy.
- secondary - stridez (`railway.json`, `scripts/deploy-prepare.ts`, `scripts/bootstrap.ts`, `scripts/seed.ts`, `docs/deployment.md`): deploy prepare/bootstrap scripts.
- secondary - tcktng (`railway.toml`, `.github/workflows/ci.yml`, `.nvmrc`, `package.json`, `.env.example`): railway deploy and CI wiring.
- secondary - planet-group (`railway.json`, `tools/start-server.mjs`, `.nvmrc`, `apps/dashboard/next.config.mjs`, `apps/dashboard/src/app/api/health/route.ts`): RAILPACK builder, healthcheckPath /api/health, restart ON_FAILURE max 5, start-server wrapper forwarding signals.
- secondary - gmblr (`Dockerfile`, `infrastructure/api/Dockerfile`, `railway.toml`, `infrastructure/api/railway.toml`, `.dockerignore`): Release kit.
- secondary - picasso (`railway.json`, `scripts/start.sh`, `.github/workflows/ci.yml`, `railpack.json`, `docker-compose.yml`): RAILPACK config, scripts/start.sh (migrate, SEED_ON_BOOT, exec next start), railpack.json.

Why this source: isw's runbook is the most complete operational document; edubuddy/nitksaa/picasso provide verified config shapes; clinicos/planet-group the monorepo and signal-handling details. Several repos hard-coded tokens in redeploy scripts: those parts are rewritten to read tokens from env only.

Absorbs: `clinicos/railway-monorepo-deploy`, `cohost/railway-db-push-deploy-contract`, `gmblr/railway-docker-release-kit`, `isw/railway-deploy-runbook`, `picasso/ci-railway-deploy`, `planet-group/railway-dashboard-runtime`, `stridez/deploy-railway-prepare-bootstrap`, `tcktng/railway-deploy-and-ci`

Interface: templates/railway/{web,worker,cron}.json, railway.toml for Docker, RUNBOOK.md template, scripts/predeploy.mjs (migrate with advisory lock), scripts/start.sh (migrate, optional seed, exec), foundry deploy railway:check (validates config vs expectations).

Generalisation:
- One config file per service; healthcheckPath, timeout 120-300 s, restart ON_FAILURE max 5.
- watchPatterns include shared packages.
- Migrations in preDeployCommand, never in build; document DATABASE_SSL for private network.
- Redeploy/variables helpers read RAILWAY_API_TOKEN from env or stdin; never from files or arguments.
- SQLite on volume implies numReplicas=1; Postgres apps scale freely if rate limits use Redis.
- RUNBOOK covers rollback, restore, scheduled jobs and the variable table (names only).

Depends on: `docker-kit-node`, `boot-guard-readiness`, `health-checks`

External: env: RAILWAY_API_TOKEN, RAILWAY_ENVIRONMENT_NAME, RAILWAY_VOLUME_MOUNT_PATH, DATABASE_SSL

Verification:
- foundry deploy railway:check against fixtures: fails on missing healthcheck, build-time DB access, hard-coded token
- dry-run of predeploy script against PGlite
- doc lint: runbook lists every env name from config-env

Lessons to encode:
- Keep deploy migrations out of build.
- Never commit tokens; getfit/legalflow Railway scripts embedded one, not copied here.
- One railway config per service.
- Per-process state means numReplicas=1.

Risks:
- Config templates change with Railway's builders (Railpack vs Dockerfile); pin and test.

### rate-limit-core - Rate limiters: sliding window, token bucket, chain

P0 / M / layer platform / track node / category observability-security / present in 5 repos

In-process limiters behind one store interface: sliding window with LRU cap and sweep, token bucket with an injected clock, a chain evaluated narrowest-bucket-first, standard RateLimit/Retry-After headers, and key helpers (IPv6 /64 bucketing, port stripping).

Sources:
- primary - isw (`apps/web/lib/rate-limit.ts`, `apps/web/lib/api/rate-limit.ts`, `apps/club/src/lib/rate-limit.ts`, `apps/club/src/lib/throttle.ts`): lib/rate-limit.ts: SlidingWindowLimiter allow/blocked/record/sweep with LRU eviction, sharedLimiter on globalThis, keyPart, ipBucket (IPv6 /64, port stripping), publicReadRouteKey.
- secondary - stridez (`src/lib/accounts/rate-limit.ts`): RateLimitStore seam and token bucket with explicit clock.
- secondary - tcktng (`src/lib/rate-limit.ts`, `scripts/test-rate-limit-hops.ts`, `scripts/test-abuse-guards.ts`): rateLimitChain: apply buckets narrowest first and return the first denial.
- reference - getfit (`src/server/auth/rate-limit.ts`, `src/app/g/_lib/rate-store.ts`, `src/server/auth/rules.test.ts`): Sliding window variant; same shape, fewer features.
- reference - assetbot (`/home/user/nikhil-furtado/oc/assetbot.py`): In-memory sliding window; simplest, no cap or sweep.

Why this source: isw's limiter has the bounded memory (LRU cap, sweep) and globalThis sharing that dev reload needs; stridez's store seam makes Redis a drop-in; tcktng's chain gives the narrow-to-wide pattern. getfit and assetbot lack bounds.

Absorbs: `assetbot/inmemory-sliding-window-rate-limiter`, `getfit/sliding-window-rate-limiter`, `stridez/rate-limit-token-bucket`, `tcktng/rate-limit-and-client-ip`, `isw/rate-limiter-client-ip`

Interface: interface RateLimitStore {hit(key, rule): Promise<Decision>; peek; reset}; slidingWindow({limit, windowMs, maxKeys, now?}); tokenBucket({capacity, refillPerSec, now?}); rateLimitChain([{name, key, rule}]) -> Decision; Decision {allowed, remaining, resetAt, retryAfterSec, policy}; applyHeaders(res, decision) emits RateLimit-Policy, RateLimit, Retry-After; keyParts(...parts); ipBucket(ip).

Generalisation:
- Store interface first; memory implementation here, Redis in rate-limit-redis-lockout.
- Document per-process limits do not span replicas; expose a startup warning when numReplicas>1 and the memory store is selected.
- Cap keys (default 10,000) with LRU eviction and a sweep timer that unrefs.
- Clock injection everywhere; tests never use real time.

Depends on: `client-ip-trusted-proxy`

Verification:
- tsc --noEmit
- vitest: window boundaries with fake clock, LRU eviction, chain ordering, header output, IPv6 /64 bucketing
- smoke: Express and Next route examples return 429 with Retry-After on the (limit+1)th call

Lessons to encode:
- Per-process limiters do not span replicas.
- Global per-IP limits break polling UIs: scope limits per route class.
- Key by narrowest identity first (account) then IP, so one account cannot starve a NAT'd office.

Risks:
- Memory store is only safe for single-replica deployments.

### request-context - Request context (AsyncLocalStorage)

P0 / S / layer foundation / track node / category observability-security / present in 2 repos

One AsyncLocalStorage carrying requestId, actor, tenant, client IP and user agent through a request so logs, audit rows, traces and error references all correlate without threading arguments.

Sources:
- primary - evntx (`packages/core/src/request-context.ts`, `packages/core/src/audit.ts`, `packages/core/src/identity/security-audit.ts`, `packages/core/src/admin/audit-log.ts`): runWithRequestContext/currentRequestContext, randomUUID request id, UA capped at 400 chars; the shape audit rows and logs read from.
- secondary - web-dashboard (`server.js`, `src/compress.js`): Inbound X-Request-ID is accepted only if it matches a strict charset/length pattern, otherwise a fresh id is generated and echoed on the response.

Why this source: Only evntx has a real ALS context that the audit writer consumes inside the same transaction; web-dashboard adds the validated inbound-id rule. Others thread requestId by hand or not at all.

Absorbs: (none; carved out of larger modules)

Interface: runWithRequestContext(ctx, fn); currentRequestContext(): RequestContext | undefined; requireRequestContext(); requestContextFromHeaders(headers, {trustedProxyHops}): RequestContext; withRequestContext(handler) adapters for Next route handlers and Express/Hono middleware; getRequestId(). RequestContext = {requestId, actorId?, tenantId?, ip?, userAgent?, route?}.

Generalisation:
- Strip tenant/actor specifics: make actor and tenant optional string ids set via setActor() after auth resolves.
- Accept inbound x-request-id only if /^[A-Za-z0-9._-]{8,64}$/; always echo it on the response and in error bodies.
- Take client IP from client-ip-trusted-proxy rather than a raw header; cap UA at 400 chars; never store cookies or auth headers.
- Ship a no-ALS fallback (returns undefined) so edge-runtime middleware can import the types safely.

Depends on: (none)

Verification:
- tsc --noEmit strict
- vitest: nested async fns and Promise.all branches see the same context; two concurrent requests never leak into each other; undefined outside a run
- smoke: Express and Next route example echo x-request-id and a malformed inbound id is replaced

Lessons to encode:
- ALS is Node-only: Next middleware (edge) cannot use it, so set the id as a request header there (x-nonce / x-request-id) and read it in the node handler.
- Audit rows written inside the request transaction must read the context from ALS, not re-derive IP/UA, or they drift from the access log.

Risks:
- Edge runtime has no AsyncLocalStorage; document the header-handoff pattern.

### secret-redaction - Secret redaction engine (shapes, keys, learned values)

P0 / M / layer foundation / track node / category observability-security / present in 2 repos

One redaction engine used by logs, error reports, Sentry scrubbing, audit diffs and API responses: ordered shape detectors, word-based sensitive-key detection, a structural walker, and a registry that learns every secret by exact value.

Sources:
- primary - picasso (`src/lib/crypto/redaction.ts`, `src/lib/observability/redaction.ts`, `src/lib/credentials/leak-guard.ts`): redaction.ts: ordered DETECTORS (url query credentials, labelled credentials keeping the label, JWT/bearer/provider shapes), idempotent [redacted:Nchars] placeholder, isSensitiveKey with SECRET_WORDS vs AMBIGUOUS_WORDS + CREDENTIAL_QUALIFIERS, Error/Map/Set/circular/depth-limited walk, containsCredentialShape.
- secondary - harness (`server/redact.ts`, `server/secrets.ts`, `electron/main.cjs`): Learned-secret registry (rememberSecret/trackSecrets/redactKnown): every secret loaded from the secret store is redacted by exact value wherever it appears, which shape matching alone cannot guarantee; PERSONAL mode for emails/phones.

Why this source: picasso's structural walker and key-word logic is the most correct (it does not blank gate_key or model_key); harness adds the by-value registry that catches secrets of unknown shape. Fused, they cover both failure modes.

Absorbs: `picasso/secret-redaction-leak-guard`, `harness/secret-store-and-redactor`

Interface: redactText(s, opts?): string; redactDeep<T>(v, opts?): T; rememberSecret(value, {label?}); forgetSecret(value); clearSecrets(); isSensitiveKey(key): boolean; containsCredentialShape(s): boolean; assertNoLeak(output, secrets[]) test helper; createRedactor({detectors, extraKeys, personal}).

Generalisation:
- Keep placeholder format [redacted:Nchars] (idempotent: redacting twice is a no-op, and it reveals only length class).
- Take the harness registry with a cap and minimum length (short values would redact common words) and an env-secret loader by name regex (KEY|TOKEN|SECRET|PASSWORD|DSN).
- Provider shape table is data, not code, so apps add their own shapes; ship generic ones (JWT, Bearer, PEM, AWS, Stripe sk_/pk_, GitHub ghp_, Slack xox, Google ya29., 1// and GOCSPX, Meta EAA, Telegram bot token).
- Ship ReDoS tests: every detector runs against a 200 KB adversarial string in under 50 ms; cut long inputs before scanning.

Depends on: (none)

Verification:
- tsc --noEmit
- vitest: table-driven leak tests for each shape, nested Error.cause, Map/Set, circular refs, idempotence redact(redact(x))==redact(x), gate_key/model_key not blanked, learned value redacted in any position
- bench: ReDoS guard test passes on adversarial input

Lessons to encode:
- Shape matching alone misses unknown shapes; learn secrets by value too.
- Idempotence matters because logs get redacted again by the transport.
- Word-based key detection beats substring: 'author_key' and 'monkey' must not be blanked.
- Redact at the transport boundary (logger, Sentry beforeSend, API serialiser), not per call site.

Risks:
- False positives blank legitimate fields; keep an allowlist hook.

### security-headers-csp - Security headers and nonce CSP for Next

P0 / M / layer platform / track ts-next / category observability-security / present in 6 repos

Strict nonce-based CSP with strict-dynamic generated in middleware, HSTS in production only, COOP/CORP, frame-ancestors, an embed exemption, and a staged Report-Only rollout.

Sources:
- primary - evntx (`apps/web/src/middleware.ts`, `apps/web/src/lib/security-headers.ts`, `apps/web/next.config.ts`, `apps/web/e2e/hardening.spec.ts`): security-headers.ts (contentSecurityPolicy/securityHeaders/originsFromEnv: nonce + strict-dynamic, unsafe-eval only in dev, HSTS prod, frame-ancestors self, COOP/CORP) + middleware.ts nonce via btoa(randomUUID), x-nonce request header, matcher; e2e hardening.spec.ts.
- secondary - tcktng (`next.config.ts`, `src/middleware.ts`, `src/lib/image-hosts.ts`, `scripts/test-embed-headers.ts`, `scripts/test-download-csp.ts`): Embed exemption using a negative-lookahead header source so /embed/* may be framed while everything else sends X-Frame-Options; cache headers.
- secondary - isw (`apps/web/lib/config/sentry-scrub.ts`, `apps/web/instrumentation.ts`, `apps/web/sentry.client.config.ts`, `apps/web/sentry.server.config.ts`, `apps/web/sentry.edge.config.ts`): Staged rollout: enforced CSP for frame-ancestors, base-uri and object-src while the full CSP ships as Report-Only; HSTS, nosniff, X-Frame-Options, Permissions-Policy (camera only on the scanner page), COOP.
- reference - stridez (`next.config.ts`, `tsconfig.json`, `eslint.config.mjs`): HSTS, nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy, poweredByHeader off in next.config; no CSP.
- reference - edubuddy (`next.config.ts`): Global nosniff, strict-origin-when-cross-origin, X-Frame-Options DENY, restrictive Permissions-Policy, one path relaxed to SAMEORIGIN, poweredByHeader off; no CSP.
- reference - gmblr (`server.mjs`): Hash-based style CSP computed from served HTML for static servers; belongs to hardened-static-server.

Why this source: evntx's nonce + strict-dynamic with a tested middleware and a Playwright spec is the only strong CSP; tcktng's embed pattern and isw's Report-Only staging add what real products need. stridez/edubuddy ship no CSP.

Absorbs: `evntx/security-headers-csp-nonce`, `stridez/security-headers-next-config`, `tcktng/next-security-headers-and-middleware`, `edubuddy/security-headers-policy`

Interface: buildCsp({nonce, dev, connectSrc[], imgSrc[], frameAncestors, reportUri, reportOnly}); securityHeaders({production}); createSecurityMiddleware({matcher, embedPaths, reportOnly}); nextConfigHeaders({embedPaths}); originsFromEnv(names).

Generalisation:
- Parameterise connect/img/font origins; auto-add Sentry/analytics origins from config-env when set.
- Reporting endpoint and Report-Only toggle by env CSP_MODE=report|enforce.
- HSTS only when production (never on localhost); includeSubDomains opt-in.
- Provide a CSP e2e spec template asserting nonce on scripts and absence of unsafe-inline/unsafe-eval.

Depends on: `config-env`

External: env: CSP_MODE, CSP_REPORT_URI, APP_ORIGIN

Verification:
- tsc --noEmit
- vitest: header snapshot for dev/prod/report-only, embed route framed, others not
- Playwright: no CSP violation console errors on the example app pages

Lessons to encode:
- Nonces need dynamic rendering: static pages cannot carry them.
- unsafe-eval only in dev.
- Stage with Report-Only first.
- Embed exemption needs a negative-lookahead source or the global frame-deny wins.

Risks:
- Third-party scripts break under strict-dynamic until nonced.

### structured-logging - Structured JSON logging with redaction at emit

P0 / M / layer foundation / track node / category observability-security / present in 4 repos

A small JSON-line logger (scoped children, level control, redaction at the emit boundary, swappable sink for tests) plus process lifecycle helpers (uncaughtException, graceful SIGTERM drain) and a secret-free recent-problems ring for support diagnostics.

Sources:
- primary - picasso (`src/lib/observability/logger.ts`, `src/lib/observability/trace.ts`, `src/lib/observability/otlp.ts`, `src/lib/observability/recent.ts`, `src/lib/observability/types.ts`): logger.ts: JSON-line output, scoped child loggers, redaction applied at emit, setLogSink for tests, LOG_LEVEL; instrumentation register() that logs env problems at boot.
- secondary - gmblr (`server.mjs`, `scripts/verify-server.mjs`): Log hygiene: only error.name, never query strings or bodies; SIGTERM drains with a 10 s force-exit; uncaughtException exits 1.
- secondary - harness (`server/problems.ts`, `server/engine/diagnostics.ts`, `server/engine/diagnosticsUsage.ts`, `server/quiet.ts`): Bounded in-memory problem ring (200 entries) and a diagnostics report that is safe to paste into a support ticket.
- reference - clinicos (`backend/src/middleware/errorHandler.js`, `backend/src/config/logger.js`): winston console logger with per-request id; inferior because error objects are logged raw and nothing is redacted.

Why this source: picasso is the only TS logger that redacts at the emit boundary and is testable through a sink; gmblr's hygiene rules and harness's problem ring fill the operational gaps. clinicos' winston setup leaks raw error objects.

Absorbs: `gmblr/redacted-json-logging-graceful-shutdown`, `clinicos/error-handling-and-logging`, `harness/diagnostics-report-and-problem-ring`

Interface: createLogger({service, level?, sink?, redact?}): Logger; logger.child({scope}); log.debug|info|warn|error(msg, fields?) / log.error(msg, err, fields); setLogSink(fn)/captureLogs() for tests; installProcessHandlers({logger, exitOnFatal}); gracefulShutdown(server, {timeoutMs: 10000, onDrain}); problemRing.record()/recent(); buildDiagnosticsReport({version, startedAt, health, envPresence}).

Generalisation:
- Pull request id/actor/tenant automatically from request-context; every line carries service, level, ts, requestId.
- Default redactor is secret-redaction's redactDeep; errors serialise as {name, message(redacted), stack only when LOG_STACKS=1}.
- Never log URL query strings, bodies, headers; log route templates not raw paths.
- Diagnostics report lists env var NAMES with present/absent only, versions, uptime, recent problems; no values, no paths outside the app root.

Depends on: `secret-redaction`, `request-context`

External: env: LOG_LEVEL, LOG_STACKS, SERVICE_NAME

Verification:
- tsc --noEmit
- vitest: secrets in message, fields, nested objects and Error causes never reach the sink; child scopes compose; levels filter
- smoke: node script sends SIGTERM to an http server with an in-flight request and asserts drain then exit 0, and a hung request is force-exited after the timeout

Lessons to encode:
- Redact at the sink boundary, not at call sites: call-site discipline always fails.
- Log error.name and a reference, not the message of an arbitrary upstream error.
- Exit non-zero on uncaughtException so the platform restarts a clean process.
- Cap in-memory rings so a noisy failure cannot exhaust memory.

### vitest-pglite-kit - Vitest + PGlite/real-Postgres test world

P0 / M / layer tooling / track ts-next / category testing-qa / present in 5 repos

A test database harness: in-process PGlite per worker (or a real Postgres via env) with migrations applied, table-order truncation between tests, a refuse-to-reset-non-test-DB guard, world factories, and a vitest config with coverage thresholds and a server-only stub.

Sources:
- primary - stridez (`tests/helpers/db.ts`, `vitest.config.ts`, `tests/setup.ts`, `tests/stubs/server-only.ts`, `tests/architecture/walls.test.ts`): tests/helpers/db.ts (PGlite shared per worker, ALL_TABLES truncate order, assertTestDatabase refuses a non-test DB: born from an incident that truncated a dev DB) + vitest.config.ts (fileParallelism false, maxWorkers 1, coverage thresholds 55/55/65/55, server-only stub alias).
- secondary - vep (`packages/db/src/testing.ts`, `apps/api/test/helpers.ts`, `apps/api/vitest.config.ts`): makeWorld/pglite-test-world factories: tenants, users and fixtures wired through real services.
- secondary - edubuddy (`vitest.config.mts`, `src/test/global-setup.ts`, `src/test/fixtures.ts`): vitest-pglite harness fixture style.
- secondary - nitksaa (`vitest.config.ts`, `tests/unit/setup.ts`, `tests/unit/global-setup.ts`, `tests/unit/helpers.ts`, `tests/unit/stubs/`): Real-DB harness (Postgres service) for features PGlite lacks.
- secondary - getfit (`vitest.config.ts`, `test/server-only-stub.ts`, `eslint.config.mjs`, `tsconfig.json`, `package.json`): vitest quality-gate config.

Why this source: stridez's helper has the safety guard and is used by the whole suite; vep's world factories and nitksaa's real-DB variant fill the dialect gaps.

Absorbs: `edubuddy/vitest-pglite-harness`, `getfit/vitest-quality-gate-config`, `nitksaa/test-harness-real-db`, `stridez/testing-pglite-harness`, `vep/pglite-test-world`

Interface: createTestDb({mode:'pglite'|'postgres', migrationsDir, tables}) -> {db, reset(), close()}; assertTestDatabase(url); defineWorld(factories) -> makeWorld(overrides); vitestBase({coverage}) config; DB_MODE env.

Generalisation:
- Auto-discover table truncation order via FK graph instead of ALL_TABLES literal.
- reset() refuses unless URL/db name matches test pattern.
- Same API for PGlite and real Postgres so tests run in both.
- Server-only and next/* stubs shipped.

Depends on: `config-env`

External: vitest; @electric-sql/pglite; drizzle-orm (adapter optional)

Verification:
- tsc --noEmit
- self-test suite: reset isolates tests, refuses a non-test URL, truncation order handles FKs
- CI runs the example app's tests in both modes

Lessons to encode:
- Refuse to reset a database that is not named like a test one.
- PGlite lacks some extensions/locking: keep a real-Postgres mode.
- One DB per worker, run serially when sharing.

### audit-hash-chain - Tamper-evident hash chain for audit logs

P1 / M / layer platform / track node / category observability-security / present in 4 repos

Hash-chained append for audit or ledger rows (database per tenant, or JSONL files) with canonical JSON, verification, concurrency-safe append and retention anchors.

Sources:
- primary - harness (`server/control/audit.ts`): control/audit.ts: JSONL monthly files 0600, h = sha256(prevH + line), head file, gzip of past months, 12-month/50 MB retention with an anchor so verification survives pruning, redact before hashing.
- secondary - edubuddy (`src/server/audit/index.ts`, `src/db/schema/core.ts`): recordAudit appends a SHA-256 chained row (seq, prevHash, before/after, reason, actorIsAgent) in the caller's transaction with sorted-key canonical JSON and UNIQUE(school_id, seq); verifyAuditChain re-walks it, but the promised retry on seq collision is not implemented and verify is untested.
- secondary - getfit (`src/server/db/store.ts`, `src/server/db/types.ts`, `drizzle/schema.ts`): store.audit() appends an event with hash and previousHash, verifyAuditChain detects tampering or gaps, unique index on hash; auth events carry only a keyed HMAC address tag, never the raw address.
- reference - vep (`apps/api/src/modules/pilot/integrity-log.ts`, `packages/db/src/schema/pilot.ts`, `apps/api/test/integrity-log.test.ts`): Integrity log; races under concurrent append (no lock).

Why this source: harness is the only chain with a retention anchor, 0600 files and redaction-before-hash, and it is tested; edubuddy supplies the DB variant but needs the missing retry. vep races.

Absorbs: `harness/hash-chained-audit-log`, `edubuddy/audit-hash-chain`, `getfit/audit-hash-chain-log`, `vep/hash-chained-integrity-log`

Interface: canonicalJson(v); link(prevHash, payload): hash; createJsonlChain({dir, retentionMonths, maxBytes}) {append, verify, head, prune}; createDbChain({tx, table, scope}) {append (advisory lock + retry on UNIQUE(scope,seq)), verify(scope, range)}; verifyChain(rows) -> {ok, brokenAt}.

Generalisation:
- Extract chain primitives; two adapters (JSONL, Postgres).
- Postgres adapter takes pg_advisory_xact_lock(scope) and retries on unique violation; add the missing tests for verify.
- HMAC-tag IPs and personal fields so the chain does not carry raw PII.
- Retention writes an anchor record so verification still passes after pruning.

Depends on: `audit-log`, `secret-redaction`

Verification:
- tsc --noEmit
- vitest: tampering with any row/line is detected at the right index; concurrent appends (Promise.all x 50) produce a gap-free chain; prune then verify passes
- smoke: CLI verify over a sample chain

Lessons to encode:
- Concurrent appends must serialise (advisory lock or unique+retry).
- Hash a canonical form; JSON key order must not matter.
- Pruning without an anchor breaks verification.

Risks:
- A chain proves order and integrity, not that the DB owner did not rewrite everything: pair with an off-site head copy.

### audit-log - Append-only audit log with request context

P1 / M / layer platform / track node / category observability-security / present in 9 repos

Audit trail written in the same transaction as the change, with an action-name registry, reason-required actions, redacted before/after diffs, immutability enforced by DB triggers, and a faceted query API with a row cap.

Sources:
- primary - evntx (`packages/core/src/audit.ts`, `packages/core/src/request-context.ts`, `packages/core/src/identity/security-audit.ts`, `packages/core/src/admin/audit-log.ts`): audit.ts: ACTION_RE subject.verb, in-transaction insert through ctx.tx, platformAudit, changedFields diff, bigint-safe JSON; request-context integration.
- secondary - vep (`packages/db/src/schema/identity.ts`, `packages/db/migrations/0001_audit_append_only.sql`, `apps/api/src/modules/identity/audit.ts`, `apps/api/src/modules/identity/audit-query.ts`, `apps/web/src/components/audit-trail.tsx`): Migration 0001 reject_audit_mutation trigger and the audit-query module (facets, 500-row cap).
- secondary - nitksaa (`src/db/schema/org.ts`, `src/db/schema/content.ts`, `src/db/migrations/0003_submission_event_immutable.sql`, `src/db/migrations/0001_trigram_and_constraints.sql`): Migration 0003 BEFORE UPDATE OR DELETE trigger raising restrict_violation with one carve-out for ON DELETE SET NULL on actor_id; FK changed to RESTRICT; documents that TRUNCATE is not blocked and a table owner can disable the trigger.
- secondary - picasso (`src/lib/audit/log.ts`, `src/lib/audit/diff.ts`, `src/lib/db/schema/governance.ts`): Redact before/after with the shared redactor, diffState, no update/delete exported.
- secondary - isw (`apps/web/lib/audit.ts`, `apps/club/src/lib/audit.ts`, `packages/db/prisma/schema.prisma`): recordAudit takes a Prisma transaction client so the audit row commits atomically with the change; actorType USER/SYSTEM/AI; the erasure workflow scrubs personal data out of old snapshots.
- secondary - stridez (`src/lib/canon/audit.ts`, `src/lib/canon/provenance.ts`, `src/lib/content/audit.ts`, `src/lib/db/schema.ts`): writeAudit/auditFor/recentAudit over one append-only table shared by two action vocabularies; recordProvenance stamps ingested facts with source, method, trust and a content checksum.
- secondary - edubuddy (`src/server/audit/index.ts`, `src/db/schema/core.ts`): Reason enforced for 13 sensitive actions and written in the caller's transaction; no delete function exists by design.
- reference - tcktng (`src/lib/audit.ts`, `src/app/api/webhooks/razorpay/route.ts`, `prisma/schema.prisma`, `scripts/test-admin-make-admin-audit.ts`): One logging function for admin/system actions that never throws, label sanitiser, idempotency checks for system events.
- reference - clinicos (`backend/src/middleware/audit.js`, `backend/migrations/006_communication_audit.sql`, `backend/migrations/028_superadmin_audit_logs.sql`, `backend/src/routes/superadmin.js`, `frontend/src/pages/superadmin/SuperAdminAuditLogs.jsx`): Middleware wraps res.json and audits 2xx responses; append-only via Postgres RULEs that silently ignore UPDATE/DELETE (a trigger that raises is better); not transactional with the change.

Why this source: evntx's in-transaction writer with a validated action registry is the most robust; vep's trigger and query API plus nitksaa's ON DELETE SET NULL carve-out are the two pieces that make immutability real; picasso's redacted diff avoids leaking secrets into audit rows.

Absorbs: `evntx/audit-log-request-context`, `picasso/audit-log`, `vep/append-only-audit-log`, `nitksaa/immutable-audit-trail`, `isw/audit-log-append-only`, `stridez/audit-log-provenance`, `tcktng/audit-log`, `clinicos/request-audit-log`, `clinicos/superadmin-audit-log`

Interface: defineActions({'invoice.void': {reasonRequired: true}}); audit(tx, {action, entity, entityId, actorId, tenantId, before, after, reason?, provenance?}); platformAudit(...); queryAudit({tenantId, action?, actor?, entity?, from?, to?, cursor, limit<=500}) -> {rows, facets, nextCursor}; SQL migration installing reject_audit_mutation triggers and a restricted app role.

Generalisation:
- Drizzle/Postgres first; SQL migration shipped separately so Prisma users can run it.
- Diff + redaction through secret-redaction; store before/after jsonb with size cap.
- Trigger blocks UPDATE/DELETE except the actor FK SET NULL carve-out; add a REVOKE TRUNCATE note and grants-restricted role from db-least-privilege-role.
- Action names validated at build time against the registry (typo-proof).

Depends on: `request-context`, `secret-redaction`, `db-least-privilege-role`

Verification:
- tsc --noEmit
- vitest on PGlite/real Postgres: insert in tx rolls back with the change, UPDATE/DELETE rejected, FK SET NULL carve-out works, reason-required enforced, redaction applied
- smoke: query API facets and cap

Lessons to encode:
- Audit rows must be written in the same transaction as the change.
- Triggers do not stop TRUNCATE and the table owner can disable them: revoke TRUNCATE and run the app as a non-owner role.
- Redact before storing, or the audit log becomes the leak.
- Reason-required actions need a typed registry.

Risks:
- Drizzle-specific transaction handle; keep an adapter interface for Prisma.

### backup-postgres-node - Scheduled Postgres logical backup to S3-compatible storage

P1 / M / layer platform / track node / category devops-deploy / present in 2 repos

pg_dump streamed through gzip to local scratch and uploaded to an S3-compatible bucket by a scheduled job, with exit-code verification, graceful degradation when storage is unconfigured, and a restore drill script.

Sources:
- primary - isw (`packages/db/scripts/nightly-backup.mjs`, `docs/runbook.md`): packages/db/scripts/nightly-backup.mjs: spawn pg_dump, gzip pipeline, exit code check, discard on failure, upload via @aws-sdk/client-s3 when credentials exist; runbook section.
- secondary - content-machine (`tools/lib_backup.py`): Manifest, retention and verify concepts to fuse.

Why this source: isw has the only Postgres dump job and encodes the exit-code lesson (a pipeline can succeed on a short stream); content-machine contributes manifest/verify/retention.

Absorbs: `isw/db-backup-script`

Interface: backup-postgres.mjs (env DATABASE_URL, BACKUP_*): dump -> gzip -> sha256 manifest -> upload -> prune; restore-drill.mjs (restore into scratch DB and run sanity query); runs as Railway scheduled job.

Generalisation:
- Add sha256 manifest and size sanity (reject tiny dumps).
- Add retention pruning and a restore-drill script (gap).
- Support Railway scheduled job and GitHub Actions cron.

Depends on: `config-env`

External: @aws-sdk/client-s3; pg_dump (postgresql-client); env: DATABASE_URL, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET

Verification:
- integration: backup a PGlite/real Postgres to a fake S3 and restore into scratch DB
- unit: failing pg_dump exit code discards file

Lessons to encode:
- The exit code, not the stream finishing, signals a complete dump.
- No scheduled backup counts until a restore has been rehearsed.

### backup-restore-sqlite-py - Backup, verify and restore for SQLite + media

P1 / L / layer platform / track python / category devops-deploy / present in 1 repos

One tar.gz holding a consistent online SQLite copy (integrity-checked), media and state folders, with manifest, sha256s, rotation, verify, staged restore applied at next boot, and restore that moves old data aside.

Sources:
- primary - content-machine (`tools/lib_backup.py`, `tools/api_backups.py`, `tools/fake_s3.py`, `dashboard/src/api/client.js`): lib_backup.py (1500 lines): online backup API snapshot + integrity_check, manifest.json, rotation, room check, inspect_archive, staged restore applied before anything opens the DB, hold_publishing_after_restore hook, CLI backup/list/verify/restore/clean/offsite-test.

Why this source: Only repo with a backup that has been restored for real; its restore-moves-data-aside and 'pause publishing after restore' are lessons paid for in an incident.

Absorbs: `content-machine/backup-restore-offsite`

Interface: create_backup(reason) -> Backup; list_backups(); verify_backup(path); restore(path, force=False); stage_restore(path)/apply_pending_restore(); prune(); run_if_due(); CLI python -m foundry_backup {backup,list,verify,restore,clean}; hooks: after_restore(db_file, backup_created_at).

Generalisation:
- Replace hard-coded content_machine names with parameters (DB name, media dir, state dirs).
- Move app-specific carry_over_what_went_out into an after_restore hook interface.
- Off-site upload delegated to s3-offsite-py.
- Reasons enumerated; status file for the UI.

Depends on: `s3-offsite-py`, `python-health-and-safe-boot`

Verification:
- pytest: snapshot is consistent under concurrent writes, corrupt archive fails verify, restore moves old data aside, rotation keeps N scheduled
- restore drill in CI: backup, wipe, restore, diff
- ruff

Lessons to encode:
- Copying a live SQLite file can tear it: use the online backup API.
- Restore must move existing data aside, never delete it.
- A restore drill is the only proof a backup works.
- After restore, pause outbound side effects until a human confirms.

Risks:
- 1500 lines in the source: split core vs CLI to stay inside a day.

### ci-guard-scanners - CI guard scanners: content guard, forbidden patterns, secrets scan, lint rules

P1 / M / layer tooling / track node / category observability-security / present in 5 repos

Repo scanners run first in CI: a denylist content guard (strings that must never ship), a boundary scanner (forbidden import/call patterns by path), gitleaks wiring, and an AST/regex lint pack (for example no floating-point money).

Sources:
- primary - stridez (`ci/content-guard.ts`, `ci/denylist.ts`, `tests/content-guard.test.ts`): content-guard denylist job run before everything else.
- secondary - vep (`scripts/check-model-boundary.mjs`, `scripts/check-secrets.mjs`): Forbidden-pattern boundary scanner and ci-secrets-scan.
- secondary - web-dashboard (`.github/workflows/ci.yml`, `eslint.config.js`): Lint + gitleaks workflow.
- secondary - getfit (`scripts/check-zero-float.js`, `package.json`): zero-float-money lint.
- secondary - clinicos (`scratch/audit-api-routes.js`, `scratch/api-audit-report.json`, `scratch/audit-jsx-icons.js`): Scripts cross-checking front-end API calls against server routes and detecting JSX components used without an import.

Why this source: Combined they cover string denylists, architectural boundaries, secrets and money correctness; each is a few hundred lines.

Absorbs: `stridez/content-guard-denylist-ci`, `vep/ci-forbidden-pattern-boundary-scanner`, `vep/ci-secrets-scan`, `web-dashboard/ci-lint-gitleaks-workflow`, `getfit/zero-float-money-lint`, `clinicos/frontend-backend-contract-audit`, `clinicos/jsx-missing-import-audit`

Interface: foundry-guard run [--rules guard.config.ts]; rule types: denylist(strings, globs), boundary(from, notImportFrom), pattern(regex, message); gitleaks.toml template; rule packs money-no-float, contract-audit (client calls vs server routes), jsx-imports.

Generalisation:
- Rules as config; fail with file:line and fix hint.
- Self-test: each rule must have a fixture it flags.

Depends on: (none)

Verification:
- node:test: every rule flags its fixture and ignores clean fixtures; run on example app

Lessons to encode:
- Run guards first, they are cheap.
- A scanner must prove it finds what it guards.

### consent-ledger - Consent ledger with notices as data

P1 / M / layer platform / track ts-next / category observability-security / present in 3 repos

Append-only consent ledger (sequence-ordered, latest entry wins), purposes and versioned notices defined as data, and a generated privacy page so policy text cannot drift from behaviour; withdrawal effects declared per purpose.

Sources:
- primary - stridez (`src/lib/accounts/consent.ts`, `src/app/api/privacy/consent/route.ts`, `src/app/`, `tests/accounts/consent.test.ts`): consents table append-only by trigger, five purposes, CONSENT_NOTICES as data with CONSENT_NOTICE_VERSION, record/read/test helpers, privacy page generated from CONSENT_NOTICES and RETENTION_SCHEDULE.
- secondary - getfit (`src/modules/consent/ledger.ts`, `src/modules/consent/purposes.ts`, `src/modules/consent/notices.ts`, `src/modules/consent/degradation.ts`, `src/modules/consent/enforcement.ts`): Per-member ledger with monotonic sequence (several writes can share a millisecond), purpose registry listing withdrawal effects, notices immutable per language, withdrawal cessation window.
- secondary - edubuddy (`src/db/schema/compliance.ts`): 12 purposes, versioning by supersede, verification method, data_access_log of who viewed what and why.

Why this source: stridez's 'notices as data' makes the privacy page generated and testable; getfit's monotonic sequence fixes the same-millisecond ordering bug; edubuddy adds the access log.

Absorbs: `stridez/consent-ledger-notices-as-data`, `getfit/consent-ledger`, `edubuddy/consent-vault-access-log`

Interface: definePurposes({marketing_email:{required:false, withdrawalEffects:[...]}}); defineNotices({version, byLanguage}); recordConsent(tx, {subjectId, purpose, granted, noticeVersion, method}); currentConsent(subjectId, purpose); renderPrivacyPage(notices, retention); SQL migration with append-only trigger.

Generalisation:
- Subject = user or member (generic subject id).
- Require a published notice version to record a grant.
- Sequence column, not timestamp, defines order.
- Withdrawal effects run through an event hook (revoke tokens, stop sends).

Depends on: `audit-log`

Verification:
- tsc --noEmit
- vitest on PGlite: append-only trigger, ordering within one ms, withdrawal triggers hook, page renders every notice
- smoke: privacy page example

Lessons to encode:
- Order by sequence, not timestamp.
- Policy text generated from the same data as behaviour.
- Consent needs a published notice.

Risks:
- Legal text is jurisdiction-specific (DPDP/GDPR); module supplies mechanism only.

### db-least-privilege-role - Least-privilege database serving role

P1 / S / layer platform / track cross / category observability-security / present in 1 repos

SQL and a script that create a serving role with only the grants the app needs (INSERT/SELECT on archive tables, no CREATE, no TRUNCATE), prove it with has_*_privilege asserts, and wire DATABASE_URL without printing secrets.

Sources:
- primary - gmblr (`scripts/provision_railway_api.py`, `scripts/verify_railway_postgres.py`, `docs/runbooks/railway-backend.md`): provision_railway_api.py and verify_railway_postgres.py: temp TCP proxy migrate, serving role grants, has_*_privilege assertions, secrets written via stdin with --skip-deploys, PG integration tests in a random schema.

Why this source: Only repo that proves privilege limits mechanically; closes the 'TRUNCATE is not blocked by triggers' gap in audit-log.

Absorbs: `gmblr/scoped-db-role-provisioning`

Interface: provisionRole({admin_url, role, tables:{append_only:[...], mutable:[...]}}) -> prints statements; verifyRole(url, expectations); SQL templates for append-only tables.

Generalisation:
- Provider-neutral SQL core; Railway CLI wrapper optional.
- Never echo connection strings; read from env or stdin.
- Expectations file generated from the table lists.

Depends on: `config-env`

External: psycopg or pg

Verification:
- pytest/vitest against Postgres: role cannot UPDATE append-only, cannot TRUNCATE, cannot CREATE in schema
- smoke: dry-run prints SQL only

Lessons to encode:
- Triggers do not stop TRUNCATE; grants do.
- Prove privileges with assertions, not belief.

Risks:
- Railway-specific parts must be kept optional.

### demo-mode-seed-guard - Guarded demo mode and demo account seeding

P1 / M / layer process / track node / category devops-deploy / present in 2 repos

Demo data/accounts that can only be created when demo mode is explicitly on, with interlocks so production cannot ship demo credentials.

Sources:
- primary - tcktng (`src/instrumentation.ts`, `src/lib/auto-seed.ts`, `src/lib/seed-demo.ts`, `src/lib/seed-festival.ts`, `src/app/api/seed/route.ts`): Demo mode safe to ship: boot warnings when demo auth or mock payments are on in production, auto-seed only on an empty database under a Postgres advisory lock, seed route needs admin plus an explicit flag.
- secondary - cohost (`lib/demo/seed.ts`, `lib/demo/password.ts`, `scripts/seed-demo.ts`, `app/api/admin/reseed-demo/route.ts`): seedDemoAccount creates or resets a demo host; password from DEMO_ACCOUNT_PASSWORD or generated (20 random chars); reseed is an admin or cron-secret route.

Why this source: tcktng's interlock refuses to seed in production; cohost's env-derived password avoids committed demo credentials.

Absorbs: `tcktng/guarded-demo-mode-and-seed`, `cohost/demo-account-seeding`

Interface: isDemoMode(); assertDemoAllowed(); seedDemoAccount({password: env DEMO_ACCOUNT_PASSWORD or generated}); boot-guard rule noDemoInProduction.

Generalisation:
- Interlock with boot-guard-readiness: demo auth or mock payments on in production is a blocker.
- Auto-seed only on an empty database under an advisory lock; no default demo password.

Depends on: `boot-guard-readiness`, `seeded-data-rng`

External: env: DEMO_MODE, DEMO_ACCOUNT_PASSWORD

Verification:
- vitest: seed refused in production env
- smoke: seed and sign in on example app

Lessons to encode:
- Demo credentials must never be committed or default.

### deploy-vercel-static-hosts - Static and Vercel hosting recipes with clean URLs

P1 / M / layer platform / track static / category devops-deploy / present in 3 repos

Deployment recipes for static sites and Next on Vercel: vercel.json (cleanUrls, headers), Hostinger .htaccess, Cloudflare Pages via wrangler, a clean-URL migrator and verifier, and a build-validate-audit-deploy pipeline with a per-tenant matrix.

Sources:
- primary - web-design (`websites/mysore-yoga/vercel.json`, `vercel.json`, `websites/HOR/vercel.json`, `.htaccess`, `tools/fix_clean_urls.py`): vercel.json (cleanUrls, trailingSlash false, security headers, long asset cache); Hostinger .htaccess (force HTTPS, no-cache index, gzip/expires); clean-URL migrator rewriting canonicals, og:url, JSON-LD, sitemap and links, plus a verifier emulating Vercel cleanUrls.
- secondary - planet-group (`tools/build.mjs`, `tools/build-all.mjs`, `tools/deploy.mjs`, `apps/site/package.json`, `package.json`): Per tenant: assets, validate, build, audit; deploy.mjs always builds publish-only first, supports --dry-run, requires CLOUDFLARE_API_TOKEN and runs wrangler pages deploy; tenant matrix workflow.
- secondary - cc (`agencyos/vercel.json`, `agencyos/package.json`, `agencyos/.env.example`, `agencyos/next.config.ts`, `agencyos/tsconfig.json`): Next + Vercel + Prisma deploy (postinstall prisma generate, build command).

Why this source: web-design and planet-group each deploy real sites; combined they cover Vercel, shared hosting and Cloudflare Pages with a verified clean-URL strategy.

Absorbs: `web-design/vercel-static-deploy-config`, `web-design/hostinger-htaccess-static-hosting`, `web-design/clean-urls-migrator-verifier`, `planet-group/build-validate-audit-deploy-pipeline`, `planet-group/github-actions-tenant-matrix-workflow`, `cc/nextjs-vercel-prisma-deploy`

Interface: templates/static/{vercel.json,.htaccess,wrangler.toml,_headers,_redirects}; scripts/clean-urls.mjs migrate|verify; workflows/static-deploy.yml (matrix over sites); foundry deploy static:check.

Generalisation:
- Headers (CSP hash-based) generated once and emitted per host format.
- Verifier crawls built output and a deployed URL: every legacy .html URL redirects to the clean URL.
- Vercel Root Directory documented; Prisma generate in postinstall for Next.
- Cloudflare tokens only via GitHub secrets.

Depends on: `seo-html-audit-gate`

External: wrangler; env: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, VERCEL_TOKEN

Verification:
- unit: header generators per host
- clean-url verifier against fixture site
- CI dry-run of the matrix workflow

Lessons to encode:
- Set Vercel Root Directory for monorepos.
- Verify redirects after migration; do not trust the config.

### docker-kit-python - Docker kit for Python services (with optional Node build stage)

P1 / M / layer platform / track python / category devops-deploy / present in 2 repos

Two-stage image (Node dashboard build then Python runtime) with tini as PID 1, HEALTHCHECK, DATA_DIR volume, restart policy and a launcher that exec()s uvicorn.

Sources:
- primary - content-machine (`Dockerfile`, `railway.toml`, `.dockerignore`, `.env.template`, `docs/DEPLOY.md`): Dockerfile + railway.toml: node build stage then python runtime, tini ENTRYPOINT, HEALTHCHECK, DATA_DIR volume, REQUIRE_VOLUME/REQUIRE_APP_PASSWORD, restartPolicyType ALWAYS, numReplicas=1. Flaw: pipes a remote install script into sh, unpinned.
- reference - web-design (`Dockerfile`, `railway.json`, `requirements.txt`, `package.json`): Docker/Railway for a Node+Python site.

Why this source: content-machine's is deployed for real with volume and tini; web-design's is a thinner variant.

Absorbs: `content-machine/docker-railway-deploy-template`, `web-design/railway-docker-node-python-deploy`

Interface: templates/docker/python-service.Dockerfile (+ optional node-build stage), railway.toml for Python, entrypoint using serve.py (exec).

Generalisation:
- Remove remote-script installs; pin versions and digests.
- Parameterise app module, port, data dir.
- Non-root user with volume chown entrypoint shared with docker-kit-node.

Depends on: `python-health-and-safe-boot`

External: docker

Verification:
- docker build + run in CI; HEALTHCHECK healthy
- pytest in the image

Lessons to encode:
- tini as PID 1 and exec into the server so SIGTERM arrives.
- numReplicas=1 when state is SQLite on a volume.
- Never pipe a remote script to sh.

### dsr-export-erasure - Data-subject requests: export, erasure, retention

P1 / M / layer platform / track ts-next / category observability-security / present in 6 repos

Request register with response clocks, export by the inversion rule (every table keyed to the person unless explicitly excluded), erasure by tombstone with an explicit keep-list and reason, retention schedule as data, and a completeness test.

Sources:
- primary - vep (`apps/api/src/modules/consent/service.ts`, `packages/db/src/schema/identity.ts`, `apps/api/test/dsr-completeness.test.ts`, `docs/compliance/dpia.md`): requestDsr (7-day due), fulfilExport by inversion rule with categories/notIncluded in the response, fulfilErasure tombstoning with keep-list and reason, runRetentionJob, dsr-completeness test (first version exported 7 of 27 tables, which produced the rule).
- secondary - stridez (`src/lib/accounts/rights.ts`, `src/app/api/privacy/export/route.ts`, `src/app/api/privacy/erasure/route.ts`, `tests/accounts/rights.test.ts`): RETENTION_SCHEDULE as data, export format versioned (stridez.dpdp.export/1), erase receipt, assertNotPaymentDriven guard.
- secondary - evntx (`packages/core/src/privacy/export.ts`, `packages/core/src/privacy/requests.ts`, `packages/core/src/privacy/register.ts`, `packages/core/src/privacy/retention.ts`): Breach register with 72 h overdue flag, tenant export zip, termination purge after 30-day grace.
- secondary - getfit (`src/modules/consent/rights.ts`, `src/modules/consent/rights.test.ts`): 30-day response and 7-day grievance clocks, honest statement of what must be retained.
- secondary - isw (`apps/web/lib/actions/data-protection.ts`, `packages/db/src/data-protection.ts`, `apps/web/lib/queries/data-protection.ts`, `apps/web/app/`, `apps/web/components/admin/data-requests-queue.tsx`): Staff queue, anonymisation across entities, scrubbing audit snapshots, record of erased vs kept.
- reference - tcktng (`src/lib/account-deletion.ts`, `src/app/api/me/export/route.ts`, `src/app/api/me/route.ts`, `src/app/api/account/`, `scripts/test-account-deletion.ts`): Anonymise-not-erase deletion in one transaction plus self-service export.

Why this source: vep's inversion rule with the completeness test is the one that prevents forgotten tables; stridez adds versioned export, receipts and the no-penalty guard; evntx the breach register.

Absorbs: `tcktng/account-deletion-and-data-export`, `vep/dsr-export-erasure-retention`, `stridez/data-rights-export-erasure-retention`, `getfit/data-rights-requests`, `evntx/dpdp-privacy-ops`, `isw/dpdp-erasure-workflow`

Interface: requestDsr(tx, {subjectId, kind:'export'|'erasure'|'correction', now}); fulfilExport(subjectId) -> {format, data, categories, notIncluded}; fulfilErasure(subjectId, {keep:{table:reason}}) -> receipt; runRetentionJob(schedule); breach register API; schema map: defineSubjectTables({users:'id', orders:'user_id'}).

Generalisation:
- Schema introspection to list every table with a subject-key column; excluded tables must be named with a reason.
- Clocks configurable per regime (DPDP 30/7, GDPR 30).
- Receipts stored in audit-log without personal data.
- Erase must never be conditioned on payment status.

Depends on: `audit-log`, `consent-ledger`

Verification:
- tsc --noEmit
- vitest on PGlite: completeness test fails when a new subject table is neither exported nor excluded, erasure keeps only listed tables, retention job purges past schedule
- smoke: export zip opens

Lessons to encode:
- Invert the rule: export everything unless excluded, or tables get forgotten.
- Tombstone, do not delete, rows that financial or audit history depends on.
- Nothing is withheld because of non-payment.

Risks:
- Regulatory content must be reviewed by counsel per product.

### envelope-encryption - Field encryption: envelope AES-256-GCM, KMS seam, password hashing

P1 / M / layer platform / track node / category observability-security / present in 3 repos

Versioned field encryption (enc:v1 with AAD binding tenant and field), per-tenant data keys wrapped by a key-provider (local HKDF or KMS), blind indexes for lookups, scrypt password hashing with strict verification and key fingerprints.

Sources:
- primary - evntx (`packages/core/src/crypto/aead.ts`, `packages/core/src/crypto/key-provider.ts`, `packages/core/src/crypto/keys.ts`, `packages/core/src/crypto/mask.ts`): AES-256-GCM field format enc:v1:<keyVersion>:<iv>:<ct>:<tag> with AAD tenant:<id>|<field>; KeyProvider interface (local master key or AWS KMS) wrapping per-tenant data keys; blind index.
- secondary - picasso (`src/lib/crypto/kms.ts`, `src/lib/crypto/envelope.ts`, `src/lib/crypto/errors.ts`, `src/lib/crypto/index.ts`): LocalKmsDriver deriving a per-tenant KEK by HKDF-SHA256 from KMS_LOCAL_ROOT_KEY (tenant id as salt) wrapping DEKs with AAD tenantId|kekId; AWS driver is unimplemented.
- secondary - web-dashboard (`src/secrets.js`): scrypt hashing with strict well-formedness check (64-byte digest, canonical base64url), redact() reporting configured plus hint, key fingerprint for backups; single-env-secret key is unsalted sha256 with no rotation (do not copy that part).

Why this source: evntx has the cleanest format and provider seam with tests; picasso's HKDF per-tenant KEK is a good local driver; web-dashboard contributes the password-hash verification and fingerprint, but its key derivation is weak.

Absorbs: `evntx/envelope-field-encryption`, `picasso/envelope-encryption-kms`, `web-dashboard/secrets-at-rest-and-password-hash`

Interface: createCrypto({keyProvider, keyVersion}) -> {encryptField(tenantId, field, plaintext), decryptField(...), blindIndex(tenantId, field, value), rewrap(...)}; KeyProvider {wrap(tenantId, dek), unwrap(...)}; LocalKeyProvider(rootKey); hashPassword(pw)/verifyPassword(pw, stored) (scrypt); keyFingerprint(key).

Generalisation:
- Format string versioned; decrypt supports old versions, encrypt always latest.
- AAD includes tenant and field so ciphertexts cannot be swapped between rows.
- Add key id + re-encrypt migration utility (rotation gap in all sources).
- KMS driver for AWS implemented against the interface; locked-state semantics when the key is missing (never return ciphertext as plaintext, never crash the app).

Depends on: `secret-redaction`, `config-env`

External: env: ENCRYPTION_MASTER_KEY, KMS_LOCAL_ROOT_KEY, AWS_KMS_KEY_ID

Verification:
- tsc --noEmit
- vitest: round trip, tamper detection (flip tag, swap AAD), wrong key gives locked state, blind index stable, scrypt verify rejects malformed hashes
- smoke: rotate keys on sample table

Lessons to encode:
- Bind ciphertext to tenant and field with AAD.
- Wrong or missing key is a 'locked' state, not an exception storm.
- Rotation needs a key id in the format from day one.

Risks:
- Rotation tooling does not exist in any source; treat as new work.

### eval-harness - Eval harness with threshold gates and honest outcomes

P1 / M / layer tooling / track node / category testing-qa / present in 3 repos

Golden-set evaluation runner for AI features with thresholds, validation of the golden files before scoring, exit codes 0 pass/skip, 1 gate failed, 2 untrustworthy, unavailable-never-pass semantics and required-case checks.

Sources:
- primary - nitksaa (`evals/run-evals.ts`, `evals/suites.ts`, `evals/scoring.ts`, `evals/load.ts`, `evals/types.ts`): ai-eval-gates harness: golden sets (extraction F1 0.90, merge precision 0.95 with recall guard, draft copy 100% no invented facts), load.ts validation, exit codes 0/1/2, MAX_UNAVAILABLE_SHARE, CI job with three outcomes.
- secondary - vep (`apps/ai-gateway/evals/run.py`, `apps/ai-gateway/evals/thresholds.py`, `apps/ai-gateway/evals/golden.py`, `apps/ai-gateway/prompts/registry.json`, `apps/ai-gateway/tests/test_evals_harness.py`): 11 numbered evals with EVAL_THRESHOLDS, slices, kappa and rollback rules.
- secondary - picasso (`scripts/golden.ts`, `tests/golden/harness.ts`, `tests/golden/db.ts`, `tests/golden/types.ts`, `tests/golden/index.ts`): Golden-set harness with required cases (missingRequiredCases) and quality-gate runner turning throw/missing input into 'unavailable', never pass.

Why this source: nitksaa's exit-code contract and validation are the cleanest; vep's thresholds as data and picasso's required-case and unavailable semantics complete it.

Absorbs: `nitksaa/ai-eval-gates-harness`, `vep/llm-eval-harness-ci-gate`, `picasso/golden-set-harness`

Interface: defineEval({id, golden, score(item, output) -> number, threshold, slices?}); runEvals({providers, maxUnavailableShare}) -> exit 0/1/2; requiredCases([...]); report JSON; waive via explicit env with step summary.

Generalisation:
- Provider is an interface; a deterministic fake provider ships for CI.
- Golden files validated (schema, counts) before scoring.
- Unavailable never counts as pass.

Depends on: `config-env`

Verification:
- tsc --noEmit
- self-tests: threshold failure exit 1, unavailable share exit 2, missing required case fails
- CI eval job example

Lessons to encode:
- Unavailable must never pass.
- Validate golden data before scoring it.

### fastapi-security-kit - FastAPI security kit: headers, CSRF/session, rate limit

P1 / M / layer platform / track python / category observability-security / present in 1 repos

ASGI middleware set for Python apps: security headers on every response including 401s, CORS allowlist, CSRF double-check (header plus Origin), hashed server-side sessions with HttpOnly SameSite=Strict cookies, secret-safe JSON responses, and named rate limiters honouring a trusted-proxy CIDR allowlist.

Sources:
- primary - content-machine (`tools/lib_security.py`, `tools/lib_ratelimit.py`, `tools/api_server.py`): http-security-middleware stack in api_server, lib_security.py (session cookie, CSRF, hashed sessions in DB, constant-time compare, per-IP login failure counts), lib_ratelimit.py (named limiters, TRUSTED_PROXY_IPS CIDR allowlist).

Why this source: Only Python implementation; battle-tested in production behind Railway with real login traffic.

Absorbs: `content-machine/http-security-middleware`, `content-machine/sliding-window-rate-limiter`

Interface: install_security(app, settings) adds SecurityHeadersMiddleware, CorsMiddleware(allow_origins), CsrfMiddleware, SecretSafeJSONResponse; SessionStore(db).create/validate/revoke; limiter('login', 5, 900).check(ip, key); client_ip(request, trusted_cidrs).

Generalisation:
- Move CSP and headers into data with the same defaults as security-headers-csp.
- Sessions stored as sha256(token); expire and rotate on privilege change.
- Parameterise cookie name, TTLs; drop dashboard cache/gzip behaviour (app specific).

Depends on: `secret-redaction-py`

External: fastapi; starlette; env: CORS_ORIGINS, TRUSTED_PROXY_IPS, SESSION_COOKIE_NAME

Verification:
- pytest: headers present on 401/404/500, CSRF rejects missing header and cross-origin, rate limiter windows, proxy CIDR trust
- ruff check
- smoke: uvicorn example app via httpx

Lessons to encode:
- Apply security headers to error responses too.
- Hash session tokens at rest; compare in constant time.

### hardened-static-server - Hardened Node static server with optional read-only API proxy

P1 / M / layer platform / track node / category devops-deploy / present in 2 repos

Zero-dependency static/SPA server with hash-based style CSP computed from served HTML, refusal of encoded slashes/dots/NUL, hidden-dotfile guard, multi-host routing and signal handling.

Sources:
- primary - gmblr (`server.mjs`, `Dockerfile`, `railway.toml`, `scripts/verify-server.mjs`): Single-file server: per-content ETags/304, immutable caching only for hashed assets, brotli/gzip once per content off the event loop, CSP allowing inline style only by sha256, HSTS/nosniff/Permissions-Policy, path-traversal and dotfile guards.
- secondary - planet-group (`tools/serve-site.mjs`): Zero-dependency server resolving the tenant by path prefix, Host header domain map, query and cookie; per-tenant health listing.
- secondary - gmblr (`server.mjs`, `scripts/verify-server.mjs`): Read-only API proxy in the same server: forwards only GETs on an allowlisted prefix and query, refuses encoded slash/dot/NUL, never forwards cookies or client headers, coalesces identical concurrent reads for 1.5 s, caps uncached reads at 8 (503 + Retry-After).

Why this source: gmblr's hardening plus planet-group's multi-host mapping.

Absorbs: `gmblr/hardened-node-static-server`, `planet-group/multi-host-static-server`, `gmblr/read-only-api-proxy-coalescing`

Interface: createStaticServer({roots | hosts:{host:dir}, headers, spaFallback, csp:{hashStyles:true}, port, readProxy?:{upstream, routes:[{prefix, query}], coalesceMs:1500, maxUncached:8}}).

Generalisation:
- Extract from the 702-line server; the read-only API proxy becomes an optional module.
- Uses input-guards for path safety.

Depends on: `input-guards`

Verification:
- node:test: traversal variants refused, dotfiles hidden, CSP hashes match inline styles, host routing

Lessons to encode:
- Compute CSP style hashes from the served HTML at startup.

### http-hardening-express - Express/Node HTTP hardening baseline

P1 / M / layer platform / track node / category observability-security / present in 2 repos

Express baseline: trust proxy as a hop count, validated request id, webhooks mounted before the JSON parser, size-capped JSON with dedicated errors, blocked-path patterns, baseline headers and a generic error handler with hex reference.

Sources:
- primary - web-dashboard (`server.js`, `src/compress.js`): server.js hardening: trust proxy hop count (default false), X-Request-ID validation, operational counters, raw-body webhooks before express.json, 256 kb JSON limit with parse/too-large handler, BLOCKED_PATHS regex list (e.g. /inventory.json), baseline headers, errorHandler with hex reference.
- secondary - clinicos (`backend/src/app.js`, `backend/src/routes/index.js`): Express API bootstrap order (helmet, cors, json, routes, error); inferior: a global per-IP limiter that broke polling clients.

Why this source: web-dashboard's server wiring is the more defensive and was exercised by a large smoke suite; clinicos shows the standard order but with the polling-limiter mistake.

Absorbs: `clinicos/express-api-bootstrap`, `web-dashboard/http-hardening-and-error-reference`

Interface: createHardenedApp({trustProxyHops, jsonLimit:'256kb', blockedPaths, cors:{origins}, health, rateLimits, onWebhooks(app)}): Express; blockedPaths([...]) regexes; requestId middleware; errorHandler (uses error-model).

Generalisation:
- Compose from error-model, request-context, rate-limit-core, security headers; no business routes.
- Hono/Fastify adapters are follow-ups; interface stays framework-neutral where possible.
- Raw-body webhook registration helper that guarantees ordering.

Depends on: `error-model`, `request-context`, `rate-limit-core`, `client-ip-trusted-proxy`, `input-guards`

External: express; helmet (optional); cors

Verification:
- tsc --noEmit
- vitest + supertest: blocked paths 404, oversize body 413 JSON, bad JSON 400, error handler hides messages, webhook signature sees raw body
- smoke: boot example and curl /health

Lessons to encode:
- Webhooks must be mounted before the JSON parser.
- trust proxy is a hop count, not true.
- Per-route-class limits, not a global per-IP limiter.

### input-guards - Request input guards: body caps and path-safe ids

P1 / S / layer foundation / track node / category observability-security / present in 2 repos

Bounded body readers (declared and streaming size caps, bracket-flood guard) and path-safe id/traversal helpers used before touching the filesystem or spawning processes.

Sources:
- primary - cohost (`lib/http/body.ts`, `lib/cleaning/body.ts`, `lib/payments/raw-body.ts`, `lib/guest/request-limits.ts`, `scripts/codemod-request-bodies.mjs`): lib/http/body.ts: DEFAULT_JSON_LIMIT 256 KB, WEBHOOK_LIMIT 1 MB, declared Content-Length refusal, streaming abort, MAX_JSON_BRACKETS 10,000 flood guard, readJsonOrNull.
- secondary - planet-group (`apps/dashboard/src/lib/cities.ts`, `apps/dashboard/src/app/api/preview/[id]/[[...slug]]/route.ts`, `apps/dashboard/src/app/api/cities/[id]/media/route.ts`, `tools/serve-site.mjs`): Path helpers: id regex ^[a-z0-9-]+$, resolve then startsWith(root + sep) check; duplicated in four places; no realpath.

Why this source: cohost's reader is thorough but not yet used by any route (TODO HIGH): packaging it with adapters is the fix; planet-group's traversal logic is right but duplicated.

Absorbs: `cohost/bounded-request-body-readers`, `planet-group/path-safe-id-and-traversal-guards`

Interface: readBodyCapped(req, {limit}); readJson(req, {limit, maxBrackets}) -> unknown | throws AppError(payload_too_large|validation); readJsonOrNull; assertSafeId(id, re?); resolveInside(root, ...parts) -> string (realpath-aware, rejects symlinks escaping root); safeSpawn(cmd, argv[]) argv-only.

Generalisation:
- Fetch API (Request) and Node IncomingMessage adapters.
- Add realpath containment (the gap in planet-group).
- argv-only spawn helper that rejects shell strings.

Depends on: `error-model`

Verification:
- tsc --noEmit
- vitest: content-length lie, chunked oversize abort, 10k-bracket flood, ../ and encoded variants, symlink escape, NUL
- smoke: Next route handler example

Lessons to encode:
- Declared length alone is not enough; abort while streaming.
- Bracket flood is a cheap CPU DoS on JSON.parse.
- Resolve then startsWith(root+sep), not includes('..').

### kill-switch-flags - Kill switches and module flags

P1 / S / layer platform / track node / category observability-security / present in 1 repos

Operational on/off switches resolved from environment and a per-tenant jsonb map with 'more restrictive wins', used to disable expensive or risky modules instantly.

Sources:
- primary - picasso (`src/lib/flags/flags.ts`, `src/lib/flags/tenant.ts`, `src/lib/flags/capabilities.ts`, `src/lib/flags/errors.ts`, `src/lib/adapters/guard.ts`): flags.ts / tenant.ts / capabilities.ts: five modules resolved from env layer (INFERENCE_ENABLED, MODULE_*) and per-tenant kill_switches; the restrictive value wins.

Why this source: Only repo with a layered resolver; fits any app that spends money or sends messages.

Absorbs: `picasso/kill-switch-flags`

Interface: defineFlags({inference:{env:'INFERENCE_ENABLED', default:true}}); resolveFlag(name, {tenantSwitches}) -> {enabled, reason}; assertEnabled(name); capabilitiesFor(tenant); admin setter writes via audit-log.

Generalisation:
- Generic flag registry; drop the five picasso modules.
- Reason string for UI ('disabled by env' vs 'disabled for tenant').

Depends on: `config-env`, `audit-log`

Verification:
- tsc --noEmit
- vitest: env off beats tenant on; tenant off beats env on; unknown flag throws

Lessons to encode:
- The more restrictive layer wins, always.

### monorepo-ts-baseline - TypeScript monorepo and Vite/React toolchain baselines

P1 / M / layer tooling / track node / category devops-deploy / present in 2 repos

pnpm workspace shell (tsconfig bases, scripts, lint/format, changesets-free versioning) and a Vite + React + TS baseline with strict settings.

Sources:
- primary - isw (`package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.npmrc`, `.nvmrc`): pnpm 10 workspaces, Node 22, TS strict with noUncheckedIndexedAccess and Bundler resolution, shamefully-hoist for Prisma, ESLint 9 flat configs, no-restricted-syntax rule for server actions.
- secondary - gmblr (`package.json`, `tsconfig.json`, `vite.config.js`, `eslint.config.js`, `.prettierignore`): Strict tsc noEmit then vite build, manifest on, ESLint flat config with react-hooks, Prettier, Vitest, Node engines pin.

Why this source: isw's shell is used daily across apps; gmblr contributes the Vite variant.

Absorbs: `isw/monorepo-pnpm-ts-shell`, `gmblr/vite-react-ts-toolchain-baseline`

Interface: templates/monorepo/{pnpm-workspace.yaml,tsconfig.base.json,package.json scripts}; templates/vite-react-ts; foundry init:monorepo.

Generalisation:
- Strict TS (noUncheckedIndexedAccess), eslint flat config, prettier, node engines.
- Standard script names consumed by ci-github-actions.

Depends on: (none)

External: pnpm; typescript; eslint; vite

Verification:
- fresh generate then pnpm install && typecheck && lint && test && build

Lessons to encode:
- Standard script names are the contract with CI.

### observability-tracing-sentry - Tracing, event metrics and Sentry/OTel wiring

P1 / M / layer platform / track node / category observability-security / present in 6 repos

Span helper with an in-memory recent buffer and optional OTLP/HTTP export, typed product-event emitter, provider-call metrics, and Sentry initialisation whose beforeSend scrubs through the redaction engine. Everything is a no-op when no DSN/endpoint is set.

Sources:
- primary - picasso (`src/lib/observability/trace.ts`, `src/lib/observability/logger.ts`, `src/lib/observability/otlp.ts`, `src/lib/observability/recent.ts`, `src/lib/observability/types.ts`): Trace spans, recent-trace buffer and OTLP exporter; instrumentation register().
- secondary - stridez (`src/lib/observability/index.ts`): span(name, attrs, fn) over the OpenTelemetry API, Sentry loaded lazily only when SENTRY_DSN is set (sendDefaultPii false, tracesSampleRate 0.1), captureError/captureMessage routing to Sentry or stderr, emit(DomainEvent) one JSON line for 18 named domain events, timer().
- secondary - evntx (`packages/core/src/observability/index.ts`, `packages/core/src/admin/integrations.ts`, `apps/web/src/instrumentation.ts`, `apps/web/src/instrumentation-node.ts`): instrumentProviderCall: per-provider success/error counts in hourly Redis buckets (26 h TTL) feeding an integration_health view (down at 20 percent errors, degraded at 2 percent or any dead letter).
- secondary - isw (`apps/web/lib/config/sentry-scrub.ts`, `apps/web/instrumentation.ts`, `apps/web/sentry.client.config.ts`, `apps/web/sentry.server.config.ts`, `apps/web/sentry.edge.config.ts`): Sentry scrub function applied in all six Sentry.init calls, 5% trace sampling by default, unset DSN is a no-op.
- secondary - vep (`apps/ai-gateway/gateway/tracing.py`, `packages/db/src/schema/ops.ts`, `apps/api/src/modules/pilot/turn.ts`): Trace objects per LLM call, CostMeter (blended cost per turn, limit 0.15 and alert 0.20 INR), JSON-line TraceSink and model_calls table; Langfuse/Loki only mentioned in comments.
- reference - nitksaa (`instrumentation.ts`, `next.config.ts`, `src/app/robots.ts`): Sentry initialised only when SENTRY_DSN is set (traces 0.1, sendDefaultPii false, node and edge, onRequestError).

Why this source: picasso is the only repo with its own trace + OTLP path testable offline; stridez's typed events and evntx's provider metrics fit on top; isw's scrub rules are the best beforeSend implementation.

Absorbs: `picasso/observability-tracing-logging-health`, `stridez/observability-otel-sentry-events`, `evntx/provider-metrics-sentry-otel`, `isw/sentry-scrub-and-security-headers`, `nitksaa/sentry-and-security-headers`, `vep/llm-trace-cost-meter`

Interface: startSpan(name, attrs, fn); recentTraces(); createOtlpExporter({endpoint, headers}); initSentry({dsn, environment, release, sampleRate}); scrubSentryEvent(event); defineEvents({...}) -> emit(name, props); instrumentProvider(name, fn, {store}) with integrationHealth(); traceLlmCall({model, inputTokens, outputTokens, ms, ok}) + CostMeter({pricing, limits}) (down at 20 percent errors, degraded at 2 percent); captureError(err, ctx).

Generalisation:
- Optional peer deps: @sentry/nextjs and @opentelemetry/api loaded lazily so apps without DSN pay nothing.
- beforeSend and beforeBreadcrumb call redactDeep; drop request.cookies, headers.authorization, query strings, and user email unless PERSONAL mode is on.
- Event names registered as data, validated in tests against a docs table (no ad-hoc names).
- Sampling and environment come from config-env, never from literals.
- LLM call tracing/cost meter takes pricing as data with currency and thresholds from config-env.
- Provider-call counters sit behind a MetricsStore interface (memory, Redis hourly buckets) so Redis stays optional.

Depends on: `secret-redaction`, `structured-logging`, `config-env`, `request-context`

External: @sentry/nextjs (optional); @opentelemetry/api (optional); env: SENTRY_DSN, NEXT_PUBLIC_SENTRY_DSN, SENTRY_ENVIRONMENT, SENTRY_RELEASE, OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_EXPORTER_OTLP_HEADERS

Verification:
- tsc --noEmit
- vitest: scrubSentryEvent removes cookies/auth/query and learned secrets; exporter disabled without endpoint; span nesting and error status
- smoke: local OTLP collector stub receives one span batch

Lessons to encode:
- Sentry events leak query strings and cookies by default.
- Observability must fail open: an exporter error never breaks a request.

### pytest-ruff-dualdb-baseline - Python pytest + ruff baseline with dual-database matrix

P1 / M / layer tooling / track python / category testing-qa / present in 1 repos

pyproject baseline (ruff, pytest, coverage) and a fixture running the same tests against SQLite and Postgres.

Sources:
- primary - gmblr (`pyproject.toml`, `requirements.txt`, `requirements-decision-models.txt`, `api/tests/conftest.py`, `api/tests/test_postgres.py`): python-ruff-pytest-baseline and dual-database-pytest-matrix.

Why this source: Only repo with the dual-DB matrix.

Absorbs: `gmblr/python-ruff-pytest-baseline`, `gmblr/dual-database-pytest-matrix`

Interface: pyproject.toml template; conftest db_backend fixture parametrised (sqlite|postgres); CI matrix.

Generalisation:
- Postgres via service container; skip with reason when unavailable (visible in report).

Depends on: (none)

External: pytest; ruff; psycopg

Verification:
- pytest on sample app in both backends
- ruff check

Lessons to encode:
- Run the suite on every supported DB, or dialect bugs ship.

### python-health-and-safe-boot - Python safe-boot preflight and truthful health

P1 / M / layer platform / track python / category devops-deploy / present in 1 repos

Boot-time preflight that refuses to start on an unsafe or unmounted data volume (exit 78, then a pause so the platform does not loop), a three-state health module with probes, and a launcher that exec()s into the server so SIGTERM arrives.

Sources:
- primary - content-machine (`tools/lib_preflight.py`, `tools/lib_health.py`, `tools/serve.py`, `tools/lib_paths.py`): lib_preflight.py (env_flag, is_loopback, is_public_https, public_base_url, is_mount, probe_writable, SQLite quick_check tolerant of harmless unused pages, tidy_unused_pages) and lib_health.py; serve.py execvp into uvicorn and sets TRUSTED_PROXY_IPS on Railway.

Why this source: Only repo with a battle-tested refuse-to-boot path including the restart-loop pause; born from a deploy that wrote to an ephemeral disk and lost data.

Absorbs: `content-machine/safe-boot-preflight`, `content-machine/health-endpoint-probes`

Interface: preflight.run(checks, *, pause_seconds=10) -> exit(78) on failure; checks: volume_mounted(path), writable(path), sqlite_ok(path), public_https(url), secret_strength(name); health.snapshot(); health.set_probe(name, fn); serve.main() (execvp).

Generalisation:
- Extract the hard-coded app paths into parameters (DATA_DIR default /data).
- Make REQUIRE_VOLUME / REQUIRE_APP_PASSWORD style guards a generic require_env_when(prod, names) rule list.
- Keep the 10 s pause before a non-zero exit so restart policies do not spin.
- Share the rule vocabulary (blocker/warning/ok) with boot-guard-readiness.

Depends on: (none)

External: pytest; env: DATA_DIR, REQUIRE_VOLUME, PUBLIC_BASE_URL, TRUSTED_PROXY_IPS

Verification:
- pytest: unmounted volume refuses, loopback public URL refused in prod, quick_check tolerant of unused pages
- ruff check
- smoke: docker run with no volume exits 78 after the pause

Lessons to encode:
- exec into the server (os.execvp) so SIGTERM reaches it; run under tini as PID 1.
- Production is detected by RAILWAY_ENVIRONMENT_NAME; NODE_ENV is unreliable there.
- A restart loop hides the real error; pause then exit.

### quality-budget-gates - Budget gates: bundle size, query counts, Core Web Vitals

P1 / M / layer tooling / track ts-next / category testing-qa / present in 2 repos

Numeric budgets that fail CI: first-load JS per page from the Next manifest, SQL statement counts per operation (counter verified to count), and CWV/Lighthouse thresholds, with a standards pack as the rationale.

Sources:
- primary - vep (`apps/web/scripts/check-bundle-budget.mjs`, `.github/workflows/ci.yml`, `apps/api/test/performance.test.ts`, `apps/api/src/modules/maestro/dashboards.ts`, `apps/api/src/modules/erp/service.ts`): check-bundle-budget (250 KB gzip first-load per page), query-count budget harness (counts via prepareQuery patch; earlier hook counted zero so every budget passed vacuously), check-a11y bundling.
- secondary - web-design (`architecture/agent_optimized_interface_architecture.md`, `architecture/core_web_vitals_mobile_spec.md`, `architecture/prettyu_luxury_beauty_portfolio_sop.md`, `architecture/mobile_first_interactive_seo_aeo.md`): UX/a11y/CWV standards pack giving the thresholds.

Why this source: vep is the only repo with real budgets and the query-count idea with a lesson about a vacuous counter.

Absorbs: `vep/bundle-budget-gate`, `vep/query-count-budget-test-harness`, `vep/web-quality-gates`, `web-design/ux-a11y-cwv-standards-pack`

Interface: checkBundleBudget({manifest, kb:250}); withQueryCounter(db, fn) -> {count, statements}; expectQueries(fn).toBeLessThanOrEqual(n); lighthouse budget file; standards.md.

Generalisation:
- Budgets in one config file; counters pluggable per ORM.
- Counter self-test: a known query must count 1.

Depends on: `vitest-pglite-kit`

Verification:
- tsc --noEmit
- counter sanity test, bundle gate against fixture manifest

Lessons to encode:
- Verify the counter counts, or every budget passes vacuously.
- Budget in numbers the product team picked for its device class.

### rate-limit-redis-lockout - Redis rate limit store, escalating lockout and login throttle

P1 / M / layer platform / track node / category observability-security / present in 3 repos

Replica-safe store (atomic fixed window in MULTI), escalating lockout for repeated failures, and the failure-only login throttle with pair/IP/email buckets.

Sources:
- primary - evntx (`packages/core/src/infra/rate-limit.ts`, `packages/core/src/infra/client-ip.ts`, `packages/core/src/infra/redis.ts`, `packages/core/src/infra/config.ts`): hitRateLimit (MULTI INCR + EXPIRE NX + TTL), peek, clear, setLockout/lockoutRemaining over a Redis client.
- secondary - harness (`server/control/limits.ts`, `server/integrations/api/ratelimit.ts`): Escalating lockout: 10 failures/min leads to 60 s doubling to 15 min, quiet reset after 10 min, MAX_SOURCES 1000; per-install ceiling.
- secondary - cohost (`lib/rate-limit.ts`, `lib/auth/login-throttle.ts`, `tests/unit/auth-rate-limit.test.ts`): Failure-only login throttle: buckets 10/15 min per (account,IP) pair, 30/10 min per IP, 50/60 min per email; counts failures only.

Why this source: evntx's atomic Redis window is correct under concurrency; harness's escalation schedule is tested with a manual clock; cohost's failure-only buckets avoid locking out legitimate users.

Absorbs: `evntx/redis-rate-limit-lockout-client-ip`, `harness/rate-limit-and-lockout`, `cohost/login-throttle-and-rate-limiter`

Interface: createRedisStore(client, {prefix}): RateLimitStore; lockout({base:60, factor:2, max:900, quietReset:600}) with record(key,fail)/status(key)/clear(key); loginThrottle({pair, ip, email}) -> {check(ctx), recordFailure(ctx), recordSuccess(ctx)}.

Generalisation:
- Client is an interface (ioredis, node-redis, Upstash REST adapters).
- Fail open or fail closed is a policy flag per limiter (login: closed; public reads: open), logged on error.
- Lockout state keyed by hashed identifier, never the raw email.

Depends on: `rate-limit-core`, `client-ip-trusted-proxy`

External: ioredis or redis (peer); env: REDIS_URL

Verification:
- tsc --noEmit
- vitest with redis-memory stub: atomic window, TTL, lockout escalation and quiet reset with fake clock, success clears pair bucket
- smoke: against a real Redis in docker compose

Lessons to encode:
- Count failures only on login, or normal use locks users out.
- Atomic INCR+EXPIRE NX in MULTI; separate calls leave immortal keys.
- Hash identifiers in keys.

### s3-offsite-py - S3-compatible off-site upload (hand-rolled SigV4)

P1 / S / layer platform / track python / category devops-deploy / present in 1 repos

Dependency-free SigV4 client for S3-compatible buckets (R2, B2, S3, Railway buckets): upload, list, prune, connectivity test.

Sources:
- primary - content-machine (`tools/lib_backup.py`): lib_backup.py sigv4_headers, _s3_request, upload_offsite, list_offsite, _prune_offsite, test_offsite; fake_s3 for tests.

Why this source: Only dependency-free implementation; has a fake S3 server for tests.

Absorbs: (none; carved out of larger modules)

Interface: S3Config.from_env('BACKUP_S3_'); put_object(path, key); list_objects(prefix); delete_old(prefix, keep); test_offsite().

Generalisation:
- Extract from lib_backup; streaming upload with unsigned payload only over HTTPS.
- Fake S3 server fixture shipped.

Depends on: (none)

External: env: BACKUP_S3_ENDPOINT, BACKUP_S3_BUCKET, BACKUP_S3_ACCESS_KEY, BACKUP_S3_SECRET_KEY, BACKUP_S3_REGION

Verification:
- pytest against fake S3: signing test vector, upload, list, prune
- ruff

Lessons to encode:
- Test the signature against published SigV4 vectors.

### safe-html-templating - Escape-by-default HTML templating for vanilla front ends

P1 / S / layer platform / track static / category observability-security / present in 1 repos

An html tagged template that escapes every interpolation, raw() for trusted markup, safeLink allowing http/https only, zero dependencies and compatible with script-src 'self'.

Sources:
- primary - web-dashboard (`dashboard/app.js`): dashboard/app.js html``, raw, setHtml, escapeHtml, safeLink.

Why this source: Only repo with an escape-by-default template helper; avoids innerHTML XSS in static dashboards.

Absorbs: `web-dashboard/safe-html-templating`

Interface: html`...${v}...`; raw(s); setHtml(el, tpl); escapeHtml(s); safeLink(url).

Generalisation:
- Separate file, ES module, no globals.
- Tests for attribute and URL contexts.

Depends on: (none)

Verification:
- vitest/jsdom: injection payloads escape in text/attr/href; javascript: refused

Lessons to encode:
- Escape by default; raw() must be rare and reviewed.

### secret-redaction-py - Secret redaction and JSON logging for Python services

P1 / M / layer foundation / track python / category observability-security / present in 1 repos

Python counterpart: regex shape table plus by-value registry, installed on the logging record factory and on stdout/stderr so even stray prints are scrubbed, with JSON logs and retention.

Sources:
- primary - content-machine (`tools/lib_redact.py`, `tools/lib_logger.py`): lib_redact.py: env secret values found by name regex, by-value registry (512 cap), provider shape patterns, ReDoS lookbehind fix, snippet() cuts before scan, install() on LogRecordFactory plus RedactingStream, forget/uninstall for tests. lib_logger.py: JSON logs with 7-day retention.

Why this source: Only Python implementation; battle-tested with real leaks (an earlier regex was ReDoS-prone) and the only one that scrubs stdout/stderr, which is where tracebacks and subprocess output leak.

Absorbs: `content-machine/secret-redaction-logging`

Interface: redact(text) -> str; snippet(text, n=200) -> str; register_secret(value); load_env_secrets(); install(); uninstall(); get_logger(name) -> logging.Logger (JSON); RedactingStream; pytest fixture redaction_clean.

Generalisation:
- Pull shape patterns into a data table shared (as JSON) with the TS engine so both stay in sync.
- Make install() idempotent and callable from subprocess entrypoints (subprocesses do not inherit the hooks).
- Parameterise log directory and retention days; default to stderr-only JSON when no volume is set.
- Drop app-specific patterns into an optional extras module.

Depends on: (none)

External: env: LOG_DIR, LOG_RETENTION_DAYS, LOG_LEVEL

Verification:
- pytest: shapes, registry cap, idempotence, ReDoS timing test, record factory scrubs exception text
- ruff check
- smoke: python -c that prints a registered secret to stdout and a logging.exception and asserts neither contains it

Lessons to encode:
- Subprocesses must call install() themselves.
- Cut input before scanning: bounds regex cost.
- Replace, never delete, so offsets and structure stay readable.

### secret-resolver - Secret resolution policy and credential resolver

P1 / S / layer platform / track node / category observability-security / present in 2 repos

Layered secret lookup (env, then vault such as OpenBao, then decrypted stored value) with a production policy for missing or short secrets: derive-and-warn or refuse, never fall back to a published dev default; API responses only ever return redacted shapes.

Sources:
- primary - getfit (`src/lib/link-secret.ts`, `src/server/auth/secret.ts`, `src/modules/access/snapshot-secret.ts`, `src/server/auth/startup.ts`, `src/instrumentation.ts`): Secret-resolution policy: in production a missing or <32-char secret becomes a per-process random key with a boot warning (sessions die on restart); optional-signature secrets are left unsigned rather than faked; retired public dev defaults rejected.
- secondary - web-dashboard (`src/openbao.js`, `src/store.js`): Credential resolver: AppRole login to an HTTPS-only OpenBao KV v2 mount, per-group field allowlist, 5-minute cache, precedence env then vault then stored, redacted return shapes.

Why this source: getfit's policy encodes the failure semantics (what to do when a secret is missing) that nobody else wrote down; web-dashboard supplies the only vault-backed resolver.

Absorbs: `getfit/secret-resolution-policy`, `web-dashboard/credential-resolver-openbao`

Interface: resolveSecret(name, {policy:'require'|'derive'|'optional', minLength:32, sources:[env(), vault(), stored()]}); createVaultSource({url, roleId, secretId, mount, allowFields}); redactedShape(value) -> {configured:boolean, hint}; boot warnings via boot-guard-readiness.

Generalisation:
- Vault source is an interface; OpenBao/HashiCorp implementation is one driver, AWS/GCP secret managers are follow-ups.
- Per-process random derivation logs a warning once per name and marks the name as ephemeral in health.
- Cache TTL and field allowlists are configuration, not literals.

Depends on: `config-env`, `secret-redaction`

External: env: OPENBAO_ADDR, OPENBAO_ROLE_ID, OPENBAO_SECRET_ID, OPENBAO_MOUNT

Verification:
- tsc --noEmit
- vitest: precedence order, short secret in production derives with warning, retired default rejected, vault failure falls through per policy, shapes never include values
- smoke: against a stub KV v2 server

Lessons to encode:
- A random per-process secret silently invalidates sessions on every restart; warn loudly.
- Never fall back to a development default in production.

Risks:
- Vault driver only exercised against OpenBao; keep interface thin.

### seeded-data-rng - Deterministic seeded data: RNG streams and demo worlds

P1 / M / layer tooling / track node / category testing-qa / present in 4 repos

Named-stream seeded RNG (adding a row never reshuffles the dataset), relative dates, chunked inserts, a seeder orchestrator in dependency order, and a rule to create demo data through real services so it is consistent with ledger and audit.

Sources:
- primary - stridez (`src/lib/seed/rand.ts`, `src/lib/seed/config.ts`, `src/lib/seed/demo-users.ts`, `src/lib/seed/write.ts`, `scripts/seed.ts`): makeRand(...parts): independent streams per named purpose (int, float, pick, weighted, shuffle, sample, gauss clamped to 3 sigma, fork); byte-identical seeding per SEED; demo accounts only through seedDemoUsers.
- secondary - edubuddy (`src/db/seed/context.ts`, `src/db/seed/index.ts`, `src/db/seed/core.ts`, `src/server/ledger/seed.ts`): Mulberry32, insertChunked, orchestrator that truncates and auto-discovers module seed files in dependency order, shared latent variable, raises real charges through recipes then runs invariant checks.
- secondary - getfit (`src/server/seed.ts`, `src/server/seed-daily.ts`, `src/server/db/seed-catalogue.ts`, `src/server/seed.test.ts`, `src/server/seed-daily.test.ts`): seedDatabase(handle, now) with dates relative to now so demos, unit tests and e2e share one world with no Postgres.
- secondary - evntx (`packages/core/src/seed`, `packages/core/src/demo`, `packages/core/src/portal/demo.ts`, `packages/core/src/sync/demo.ts`): Scenario engine runs a story through the real services.

Why this source: stridez's named streams are the correct RNG design; edubuddy's orchestrator and evntx's through-services rule make the data valid.

Absorbs: `edubuddy/deterministic-seed-framework`, `evntx/demo-seed-scenario-engine`, `getfit/seeded-demo-dataset-generator`, `stridez/seed-deterministic-rng-demo-data`

Interface: makeRand(seed, ...parts) -> Rand; rand.fork(name); daysAgo(n, now); seedAll({modules, seed, now}); defineSeeder({id, after:[...], run(ctx)}); insertChunked.

Generalisation:
- Dates relative to a passed 'now'.
- Seeders discover by convention (seed.ts) and sort by dependency.
- Seeded data must pass invariant checks.

Depends on: `vitest-pglite-kit`

Verification:
- tsc --noEmit
- determinism test: two runs byte-identical; adding a stream does not change others

Lessons to encode:
- Named streams keep data stable when schemas grow.
- Seed through real services so ledger and audit rows are valid.

### seo-html-audit-gate - Static site content validation and post-build SEO audit gate

P1 / M / layer tooling / track static / category testing-qa / present in 2 repos

Pre-build content validation (schemas, slugs, frontmatter, emoji policy) and post-build crawl of dist: required endpoints/assets, one h1, titles/descriptions/canonical/og, JSON-LD validity, broken links/images, scoring and exit codes, plus mobile overflow/console checks.

Sources:
- primary - planet-group (`tools/validate.mjs`, `tools/audit.mjs`): content-validation-gate, editorial-quality-gates (validate.mjs/audit.mjs, score = 100 - 10*issues - 2*warnings), post-build-seo-audit-gate (11 required endpoints/assets, per-page assertions).
- secondary - web-design (`tools/verify_seo_geo_sxo.py`, `tools/optimize_seo_geo_sxo.py`): SEO/GEO/SXO audit with Playwright checks at 390x844 and 1280x800 and an optimiser.

Why this source: planet-group's gate has been run on every build; web-design's browser checks are additive.

Absorbs: `planet-group/content-validation-gate`, `planet-group/editorial-quality-gates`, `planet-group/post-build-seo-audit-gate`, `web-design/seo-geo-sxo-audit-gate`

Interface: foundry-audit validate --config site.config.json; foundry-audit crawl dist --required [...]; rules as data; JSON report; exit 1 on issues.

Generalisation:
- Required file list configurable (llms.txt, rss.xml, sitemap.xml).
- Emoji rule configurable.
- Optional Playwright layer.

Depends on: (none)

External: gray-matter; playwright (optional)

Verification:
- fixture site with known issues: each rule reports
- runs in CI on the example static site

Lessons to encode:
- Crawl the built output, not the source.
- Required assets: 404.html, _headers, sitemap, robots.

### signed-links-cron-auth - Purpose-bound signed links and cron route auth

P1 / S / layer foundation / track node / category observability-security / present in 1 repos

HMAC-signed, purpose-bound, expiring tokens for one-click links, and a constant-time shared-secret check for externally triggered cron routes.

Sources:
- primary - tcktng (`src/lib/tokens.ts`, `src/lib/cron-auth.ts`, `src/app/api/cron/`): tokens.ts purpose-bound HMAC signing; cron-auth.ts shared-secret check for /api/cron/*.

Why this source: Only repo with both; tiny and reusable.

Absorbs: `tcktng/signed-tokens-and-cron-auth`

Interface: signToken({purpose, subject, ttlSec}, secret) / verifyToken(token, {purpose, secret}); requireCronAuth(req, {header:'authorization', secretName:'CRON_SECRET'}) -> void|403.

Generalisation:
- Version the token format and include key id for rotation.
- timingSafeEqual with length check.
- Cron routes return 404-ish generic on failure.

Depends on: `config-env`

External: env: CRON_SECRET, SIGNING_SECRET

Verification:
- tsc --noEmit
- vitest: tamper, expiry, wrong purpose, wrong secret, constant-time path

Lessons to encode:
- Bind tokens to a purpose or they can be replayed across endpoints.

### ssrf-guard-py - SSRF guard for Python services

P1 / M / layer platform / track python / category observability-security / present in 1 repos

Python counterpart: public-host test, peer-IP recheck after connect through urllib3 connection subclasses, bounded redirects and a snippet cap so upstream bodies never reach logs.

Sources:
- primary - content-machine (`tools/lib_ssrf_guard.py`): lib_ssrf_guard.py: check_url, is_public_host (is_global belt for CGNAT), _PeerChecked._new_conn peer check, safe_request with MAX_REDIRECTS=5, redact_response_snippet (200 chars); tests include rebinding cases.

Why this source: Only Python implementation; the peer-IP recheck after connect closes the DNS-rebinding window that resolve-then-connect leaves open, and an earlier shared-super() bug was fixed in the tests.

Absorbs: `content-machine/ssrf-guard`

Interface: check_url(url, policy) -> None|raises SsrfBlocked; safe_request(method, url, *, policy, max_bytes, timeout) -> Response; is_public_host(host); SsrfPolicy dataclass mirroring the TS NetPolicy; snippet(body, 200).

Generalisation:
- Mirror the TS NetPolicy field names and error codes so one conformance table drives both.
- Replace requests/urllib3 monkeypatching with an adapter mounted on a Session so it is opt-in.
- Add the metadata-address blocks and userinfo/port policy from the TS gate.

Depends on: `secret-redaction-py`

External: requests; urllib3

Verification:
- pytest: shared conformance table, rebinding stub, redirect-to-private, oversize body
- ruff check
- smoke: safe_request against a local server with allow_private flag

Lessons to encode:
- Recheck the peer IP after connect (rebinding), not just before.
- Cap and redact response snippets before logging.

### ssrf-safe-fetch - SSRF-safe outbound fetch gate (TypeScript)

P1 / L / layer platform / track node / category observability-security / present in 5 repos

One choke point for every server-side fetch of a user- or tenant-supplied URL: resolve all addresses, reject if any is non-public, pin the dialled IP, re-validate every redirect hop, cap bytes and time while streaming, and keep a secret-free attribution ring.

Sources:
- primary - harness (`server/net/gate.ts`, `server/net/cidr.ts`, `server/control/ssrf.ts`): server/net/gate.ts + cidr.ts: createGate(deps) with check/request/stream/fetchFor/recent; NetPolicy (allowPrivate, allowHttp, ports, hostAllow/hostDeny, maxBytes, overflow, timeoutMs, redirects none|same-origin); strict own IP parser (rejects octal like 010), embedded IPv4 (mapped, 6to4, Teredo, NAT64), classification public/loopback/private/cgnat/metadata/linklocal/reserved; pinned lookup; injectable resolve/now/dial.
- secondary - cohost (`lib/net/safe-fetch.ts`, `tests/unit/safe-fetch.test.ts`, `tests/unit/safe-fetch-predicate.test.ts`, `tests/unit/misc-import-safe-fetch.test.ts`): isUrlAllowed predicate evaluated per hop in addition to address checks, lexicalUrlError, BLOCKED_SUFFIXES, and the documented net.BlockList pitfall (do not add a blanket ::ffff:0:0/96 rule).
- secondary - web-dashboard (`src/net.js`): stripSensitiveRequestHeaders on cross-origin redirect, readCapped with declared-length refusal, detectRefusal/detectChallenge (401/403/405/429 and 503 challenge pages), test-only ALLOW_PRIVATE_TARGETS switch.
- secondary - tcktng (`src/lib/ssrf-agent.ts`, `src/lib/event-extraction.ts`, `src/lib/push.ts`, `scripts/test-ssrf-guard.ts`, `scripts/test-ssrf-pinning.ts`): NAT64 and ::ffff hex-form private IP handling plus an undici agent wrapper.
- reference - mrko (`agency-os/src/app/api/kb/fetch-link/route.ts`): Link-preview guard: inferior (no IPv6, no 0.0.0.0, no rebinding defence, no redirect re-validation).

Why this source: harness has the only gate that is correct on all axes (own parser, pinned dial, per-hop policy, byte+time caps, secret-free attribution) and the strongest tests with fake DNS fixtures; cohost's per-hop predicate and web-dashboard's header stripping/challenge detection close the remaining gaps. mrko's version is bypassable.

Absorbs: `harness/ssrf-safe-net-gate`, `cohost/ssrf-safe-fetch`, `web-dashboard/ssrf-safe-fetch`, `tcktng/ssrf-safe-outbound-fetch`, `mrko/ssrf-guarded-link-preview`

Interface: createGate({resolve?, dial?, now?}) -> {check(url, policy), request(url, init, policy), stream(url, init, policy), fetchFor(policy): typeof fetch, recent()}; NetPolicy {allowPrivate, allowHttp, ports, hostAllow, hostDeny, isUrlAllowed?, maxBytes, overflow:'truncate'|'error', maxRequestBytes, timeoutMs, redirects:'none'|'same-origin'|'public', maxRedirects}; NetError {code, host?}; classifyIp(ip); safeFetch(url, opts) convenience with default public-only policy.

Generalisation:
- Remove harness control-plane coupling (secret-store and audit) behind two optional callbacks: onBlocked(record), headersFor(host).
- Default policy: https only, ports 443, redirects 'public' with a 5-hop cap, 2 MB cap, 10 s timeout; allowPrivate only via explicit option (never env in production).
- Reject URLs with userinfo, non-numeric/octal IPv4 forms, IPv6 zone ids; treat metadata IPs 169.254.169.254, 100.100.100.200, 168.63.129.16 and fd00:ec2::254 as non-negotiable blocks.
- Strip Authorization/Cookie/Proxy-Authorization on cross-origin redirects; detect WAF/challenge pages and report 'refused' instead of parsing them.
- Ship fake-dns test fixtures and a conformance table of ~120 hostile URLs shared with ssrf-guard-py.

Depends on: `secret-redaction`

External: env: NET_ALLOW_PRIVATE_TARGETS (test only)

Verification:
- tsc --noEmit strict
- vitest: conformance table (mapped, NAT64, 6to4, Teredo, octal, hex, decimal IPs, rebinding via second A record, redirect to metadata, redirect to private, oversize stream, slow-loris timeout)
- smoke: gate against a local http server with public-only default blocks 127.0.0.1 and allows with allowPrivate

Lessons to encode:
- Resolve ALL A/AAAA answers and reject if ANY is non-public; pin the dialled address and keep original Host/SNI.
- Re-validate every redirect hop, not just the first URL.
- Enforce byte and time caps while streaming, not after buffering.
- Do not add a blanket ::ffff:0:0/96 rule to net.BlockList: it blocks legitimate resolutions and still misses forms.
- Never put response bodies or request headers into attribution records.

Risks:
- Large surface (gate.ts is 931 lines): split into cidr.ts, policy.ts, gate.ts, fetch.ts to stay reviewable.

### test-fake-network-py - Python test harness: NetworkGuard and per-run sandbox

P1 / M / layer tooling / track python / category testing-qa / present in 1 repos

pytest harness that blocks real network at four layers (socket, requests/urllib3, httpx, DNS), records and fails on any attempt at phase end, provides fakes for providers, and gives each run a tmp data dir removed at the end.

Sources:
- primary - content-machine (`tools/conftest.py`, `tools/fake_postiz.py`, `tools/fake_telegram.py`, `tools/fake_oauth.py`, `tools/fake_google.py`): tools/conftest.py: per-run tmp dir, forced DB_PATH/GENERATED_MEDIA_DIR, slow/paid features off, 4-layer NetworkGuard recording RealNetworkBlocked and failing at phase end, NETGUARD_EXEMPT_FILES empty, netguard.expect_blocked(); fake network fakes.

Why this source: Only repo that makes real network use a test failure rather than a flake; covers four layers so a library cannot sneak around.

Absorbs: `content-machine/fake-network-test-harness`

Interface: pytest plugin foundry_netguard: fixture netguard, netguard.expect_blocked(), fake_provider(name) registry, tmp_data_dir autouse; markers allow_network; env FORCE_TEST_ENV.

Generalisation:
- Plugin form with entry point; exemption list must be explicit and reasoned.
- Fakes registered by name with fixtures; ship generic HTTP fake server.

Depends on: (none)

External: pytest; env: DB_PATH, GENERATED_MEDIA_DIR

Verification:
- pytest self-tests: each layer blocked, expect_blocked passes only when attempted, tmp dir cleaned
- ruff

Lessons to encode:
- Make real network use a failing test, recorded and reported at the end of the phase.
- Force test config via env in conftest so a dev DB can never be touched.

### test-kit-node - Node test kit: node:test runner, tmp cleanup, fake clock, route harness

P1 / M / layer tooling / track node / category testing-qa / present in 6 repos

Test utilities for node:test or tsx scripts: a preload that deletes mkdtemp folders at exit, ManualClock, tempDir, fake long-running adapters, fake HTTP services, an in-process route-calling harness with cookie jar, supertest-style helpers and a runner that repeats timezone-sensitive suites.

Sources:
- primary - harness (`tests/tmp-cleanup.ts`, `tests/runtime/helpers.ts`, `tests/brain/fixtures.ts`, `tests/runtime/fixtures`, `tests/runtime/control-fixture.ts`): test-infra fixtures: preload deleting mkdtemp folders at process end (the suite once filled a disk), ManualClock, tempDir, fake services (dns, api, mcp http/stdio, wordpress, shopify, ...), recorded fixtures.
- secondary - tcktng (`scripts/run-tests.mjs`, `scripts/lib/route-harness.ts`, `scripts/lib/gateway-stub.ts`, `scripts/lib/hardening-harness.ts`, `scripts/lib/hardening-fixtures.ts`): tsx route test harness: call route handlers in-process with a cookie jar and stubbed Razorpay; runner counts results and repeats timezone suites under other TZs.
- secondary - cohost (`tests/unit`, `tests/unit/ical-sync-engine`, `tests/test_deploy_config.py`, `scripts/smoke-middleware.mjs`): node --test methodology (200 files): logic in pure modules without @/ imports, explicit .ts import paths, injected clocks/random/limiters/ports, source tripwire tests that read route files, drift-guard tests.
- reference - clinicos (`scratch/run-all-tests.js`): Integration test runner script.
- reference - cc (`jest.config.js`, `src/__tests__/app.test.ts`, `src/__tests__/users.test.ts`): ts-jest + supertest; heavier and slower, no new ideas.
- secondary - gmblr (`scripts/verify-server.mjs`): Zero-dependency verification suite for a Node server and service worker.

Why this source: harness's infra solves real problems (disk fill, clock control); tcktng's in-process route harness is the pattern for Next route tests; cc/clinicos are inferior.

Absorbs: `cc/ts-jest-supertest-harness`, `clinicos/integration-test-runner`, `cohost/node-test-runner-methodology`, `harness/test-infra-fixtures-and-cleanup`, `tcktng/tsx-route-test-harness`, `gmblr/node-server-sw-verification-suite`

Interface: installTmpCleanup(); tempDir(prefix); ManualClock(now).tick(ms); callRoute(handler, {method, url, headers, body, cookies}) -> Response; CookieJar; runWithTz(['UTC','Asia/Kolkata'], suite); startFakeHttp(routes).

Generalisation:
- Split the generic tools from harness-specific fake services (keep dns/http/mcp fakes only).
- Route harness works with Fetch-API Request/Response so Next route handlers run unchanged.

Depends on: (none)

External: tsx

Verification:
- tsc --noEmit
- self-tests: tmp dirs removed at exit, clock ticks, cookie persistence, TZ repetition
- example app route tests use it

Lessons to encode:
- Clean temp dirs at process end or CI disks fill.
- Inject the clock; never sleep in tests.

### test-rls-golden-acceptance - RLS auto-discovery, golden and acceptance harness

P1 / L / layer tooling / track ts-next / category testing-qa / present in 1 repos

Row-level-security tests that auto-discover every tenant-scoped table (enabled and forced, policy shape, cross-tenant read/insert/update/delete denied, append-only tables), plus golden-file, acceptance (requirement-cited) and property/perf budget suites.

Sources:
- primary - evntx (`packages/db/test/rls.test.ts`, `packages/db/test`, `packages/domain/tax/test`, `packages/core/test/acceptance/prd-7-2.test.ts`, `packages/core/test/acceptance/global-setup.ts`): packages/db/test/rls.test.ts: information_schema discovery of tenant_id tables, asserts RLS enabled+forced, policy regex, cross-tenant denials, append-only checks, asTenantA rollback pattern, sanity tables.length > 60; golden/acceptance/fast-check/perf suites.

Why this source: Only repo with auto-discovering RLS tests; new tables are covered without anyone remembering to add a test.

Absorbs: `evntx/testing-rls-golden-acceptance-harness`

Interface: rlsSuite({db, tenantColumn:'tenant_id', appendOnly:[...], exempt:{table:reason}}); goldenFile(name, produce) with --update; acceptance(requirementId, fn) registry check that every requirement id has a test.

Generalisation:
- Parameterise tenant column and session variable (set_config).
- Exemptions require a written reason.
- Sanity assertion: discovered table count above a floor.

Depends on: `vitest-pglite-kit`

External: fast-check (optional)

Verification:
- tsc --noEmit
- self-test: a table without RLS makes the suite fail
- runs against real Postgres in CI (PGlite RLS limits noted)

Lessons to encode:
- Auto-discover tables, assert it finds them.
- Test with a non-superuser role: superusers bypass RLS.

Risks:
- RLS semantics under PGlite differ in places; run the suite on real Postgres in CI.

### test-source-invariants - Source-reading invariant and ratchet tests

P1 / M / layer tooling / track node / category testing-qa / present in 4 repos

Tests that read source files to enforce architecture and security invariants (call sites, authz guards on every route, no raw SQL outside the data layer, claims in docs match code), each with a sanity count proving it still finds the code it guards, plus ratchets that only allow offenders to go down.

Sources:
- primary - getfit (`src/modules/tenancy/call-sites.test.ts`, `src/modules/portability/export.test.ts`, `src/modules/tenancy/gates.test.ts`, `src/components/shell/nav-pages.test.ts`, `src/components/shell/shell-access.test.tsx`): call-sites.test.ts: walk src, assert offenders [] AND 'finds the code it guards' sanity counts.
- secondary - isw (`apps/web/e2e/authz-page-guards.spec.ts`, `apps/web/e2e/search-access.spec.ts`, `apps/web/e2e/saved-view-digest-authz.spec.ts`): Authz guard ratchet specs: every route must call an authz helper, list of allowed exceptions can only shrink.
- secondary - tcktng (`scripts/test-copy-claims.ts`, `scripts/test-client-bundle-safety.ts`, `scripts/test-legal-pages.ts`, `scripts/test-route-gates.ts`, `scripts/test-upload-body-cap.ts`): Invariant guard suites.
- secondary - gmblr (`scripts/verify-server.mjs`, `src/copy.ts`, `public/about.html`): Source-truth claims test: statements in docs must match code.

Why this source: getfit's sanity-count rule prevents vacuous passes (the most common failure of this test type); isw's ratchet makes legacy exceptions shrinkable.

Absorbs: `getfit/source-reading-invariant-tests`, `isw/authz-guard-ratchet-specs`, `tcktng/invariant-guard-suites`, `gmblr/source-truth-claims-test`

Interface: defineInvariant({id, glob, find: regex|ast, expectAtLeast, forbid?, allow:[...]}); runInvariants(); ratchet({id, current, baseline file}); claimsMatchCode(docFile, claims).

Generalisation:
- Invariants as config objects.
- Ratchet baseline file committed, only decreases.
- AST helpers via ts-morph optional.

Depends on: (none)

Verification:
- vitest/node:test self-tests: a missing guard is reported, a vacuous invariant (finds 0) fails, ratchet fails on increase

Lessons to encode:
- A source-reading test must assert it found the code it guards.
- Ratchet exceptions: they may only shrink.

### ui-guard-tests - Design token contrast, copy and layout guard tests

P1 / M / layer design / track ts-next / category testing-qa / present in 6 repos

Fast unit tests that enforce design rules without a browser: token and theme contrast ratios, forbidden copy (emoji, banned words, hype), layout and design assertions, and mobile overflow checks.

Sources:
- primary - evntx (`apps/web/test/tokens.test.ts`): Vitest reads globals.css as text, resolves token pairs per theme and asserts WCAG ratios (body 7:1, text 4.5:1, state colours on washes, primary label on signal, focus ring); no browser.
- secondary - harness (`tests/pages/theme-css.test.ts`, `scripts/e2e.mjs`, `scripts/aha.mjs`, `.github/workflows/ci.yml`): theme-css-contrast-tests: parses theme CSS and checks pairs per theme.
- secondary - getfit (`e2e/design-system.spec.ts`, `e2e/accessibility.spec.ts`, `playwright.config.ts`): Asserts computed styles instead of screenshots: type scale, typefaces, row pitch, measure, two themes, 44px touch targets, heading outline, focus ring, print, empty state.
- secondary - tcktng (`scripts/test-theme.ts`, `scripts/test-accent.ts`, `scripts/test-copy-claims.ts`, `scripts/test-tour.ts`): test-theme (fails when the generated theme CSS is stale), test-accent (computes WCAG contrast from real tokens and greps rules such as CTAs stay one colour), test-copy-claims (banned claims across pages, components and structured data).
- secondary - isw (`apps/site/e2e/founder-resources.spec.ts`, `apps/site/e2e/site-pages.spec.ts`, `apps/site/e2e/mock-api`, `apps/site/scripts/dev-mock.mjs`, `apps/site/scripts/screenshots.mjs`): Content policy as assertions (no em dash, no email address on public pages, no horizontal scroll at 390px) plus a mock API server so the site can run without the backend.
- secondary - web-design (`tools/verify_full_site_mobile.py`, `tools/test_mobile_pages.py`, `tools/verify_full_site_http.py`): Playwright mobile overflow audit at 390x844.

Why this source: evntx's token-level contrast test catches regressions at the source; harness's theme CSS parser covers shipped CSS; the guard specs encode brand rules.

Absorbs: `evntx/token-contrast-test`, `getfit/design-e2e-assertion-suite`, `harness/theme-css-contrast-tests`, `isw/copy-and-layout-guard-specs`, `tcktng/design-guard-tests`, `web-design/playwright-mobile-overflow-audit`

Interface: contrastPairs(tokens, pairs[], {min}); themeCssContrast(cssFiles); copyGuard({denylist, emojiPolicy}); layoutGuard(rules); overflowAudit(pages, viewports).

Generalisation:
- Pairs and rules from the design-system token file (tokens-core).
- Copy rules configurable per brand.

Depends on: `tokens-core`, `e2e-playwright-kit`

Verification:
- tsc --noEmit
- self-tests with failing token pair, banned copy, overflowing fixture page

Lessons to encode:
- Contrast regression tests on tokens catch the cheapest failures first.

### verify-all-gate - Local verify-all gate and quality-gate runner

P1 / M / layer tooling / track node / category testing-qa / present in 2 repos

One command that runs every check sequentially or sharded without stopping at the first failure, reruns failures once, and writes a PASS / PASS-ON-RERUN / FAIL status per step; gates that cannot run are 'unavailable', never pass.

Sources:
- primary - isw (`scripts/verify-all.sh`, `scripts/e2e-db.sh`): local-verify-all-gate: typecheck, lint, builds, web suite in six shards, a11y, etc., --last-failed rerun, status.txt.
- secondary - picasso (`src/lib/gates/runner.ts`, `src/lib/gates/result.ts`, `src/lib/gates/thresholds.ts`, `src/lib/gates/types.ts`, `src/lib/gates/applicable.ts`): Quality gate runner: re-stamps blocking from one definition, throws become unavailable.

Why this source: isw's runner is what makes CI-less repos safe (isw CI never ran); picasso's semantics prevent silent passes.

Absorbs: `isw/local-verify-all-gate`, `picasso/quality-gate-runner`

Interface: foundry verify [--only a,b] [--shard 3/6]; verify.config.ts steps: [{id, cmd, blocking, retry}]; output status.json + status.txt.

Generalisation:
- Steps are data; CI calls the same runner.
- Status file machine readable.

Depends on: `ci-github-actions`

Verification:
- self-tests with passing, failing, flaky and unavailable steps
- run on example app

Lessons to encode:
- Never stop at the first failure; report all.
- A gate that cannot run is not a pass.

### ci-electron-installer - Electron installer CI pipeline

P2 / M / layer tooling / track electron / category devops-deploy / present in 1 repos

Cross-platform build/sign/notarise/release workflow for an Electron app.

Sources:
- primary - harness (`.github/workflows/ci.yml`, `.github/workflows/windows-installer.yml`, `.github/workflows/macos-installer.yml`, `package.json`, `.gitattributes`): Verify CI (format, Playwright, tests, build, e2e, Electron smoke under xvfb) plus installer workflows: unsigned NSIS and macOS arm64 DMG/ZIP, ad-hoc signed unless signing secrets are set.

Why this source: Only repo with installer CI.

Absorbs: `harness/installer-ci-pipeline`

Interface: templates/workflows/electron-release.yml; scripts for version stamping and smoke install.

Generalisation:
- Parameterise product name/appId; secrets via GitHub environments.

Depends on: `ci-github-actions`

Verification:
- actionlint
- dry-run on example electron shell without signing

Lessons to encode:
- Never commit signing material.

### credentials-vault-py - Optional at-rest encryption for stored credentials (Python)

P2 / S / layer platform / track python / category observability-security / present in 1 repos

Fernet-based enc:v1 storage for credentials in a settings table: plain when no key (flagged), encrypted when CREDENTIALS_KEY is set, 'locked' (never exposed) when the key is wrong or missing.

Sources:
- primary - content-machine (`tools/lib_credentials.py`, `tools/db.py`): lib_credentials.py: lazy cryptography import, enc:v1: prefix, locked state, secret keys in app_settings.

Why this source: Only Python implementation; its locked-state handling is the notable idea (shared with envelope-encryption).

Absorbs: `content-machine/credentials-at-rest-encryption`

Interface: encrypt(value) -> 'enc:v1:...'; decrypt(stored) -> Value|Locked; status() -> {encrypted:int, plain:int, locked:int}; migrate_to_encrypted(table).

Generalisation:
- Same envelope version prefix as envelope-encryption; add key id.
- Parameterise table/column names.

Depends on: `secret-redaction-py`

External: cryptography; env: CREDENTIALS_KEY

Verification:
- pytest: round trip, wrong key locked, no key plain and flagged
- ruff check

Lessons to encode:
- Import cryptography lazily so keyless installs work.

### deploy-systemd-vps - systemd units, timers and headful browser runtime for a VPS

P2 / S / layer platform / track cross / category devops-deploy / present in 1 repos

Service and timer unit templates with hardening options and an Xvfb recipe for headful Chromium on a server.

Sources:
- primary - assetbot (`assetbot.service`, `assetbot-cleanup.service`, `assetbot-cleanup.timer`, `restart.sh`, `README.md`): Long-running service (EnvironmentFile, Restart=always, xvfb-run wrapper, ExecStartPre killing stale processes), oneshot job unit plus daily Persistent timer with randomised delay, restart.sh via systemd.

Why this source: Only repo targeting a VPS.

Absorbs: `assetbot/systemd-service-and-timer-units`, `assetbot/xvfb-headful-chromium-runtime`

Interface: templates/systemd/{app.service,job.service,job.timer}; foundry deploy systemd:render; xvfb-run wrapper script.

Generalisation:
- Add NoNewPrivileges, ProtectSystem, PrivateTmp, Restart=on-failure, EnvironmentFile with 0600.
- Parameterise user, paths, schedule.

Depends on: `boot-guard-readiness`

Verification:
- systemd-analyze verify on rendered units in CI
- systemd-analyze security score threshold

Lessons to encode:
- Hardening flags and a locked-down EnvironmentFile.

### flutter-build-baseline - Flutter Android/iOS build baseline

P2 / S / layer tooling / track flutter / category devops-deploy / present in 1 repos

Build configuration and scripts for Flutter apps (Android/iOS signing placeholders, flavors, CI build).

Sources:
- primary - rolo (`android/app/build.gradle`, `android/build.gradle`, `android/settings.gradle`, `android/gradle.properties`, `android/gradle/wrapper/gradle-wrapper.properties`): Known-good pins (AGP 8.9.1, Gradle 8.11.1, Kotlin 2.1.0, Java 17, compileSdk 36, minSdk 24, Flutter 3.38+) and release minify with a long ProGuard keep list.

Why this source: Only Flutter repo.

Absorbs: `rolo/flutter-android-ios-build-baseline`

Interface: templates/flutter/{android,ios gradle/xcconfig snippets}, scripts/build.sh, workflow template.

Generalisation:
- Signing via CI secrets only; flavors parameterised.

Depends on: `ci-github-actions`

External: flutter

Verification:
- flutter build apk --debug on the template in CI

Lessons to encode:
- Never commit keystores.

### integrity-checks-self-healing - Named integrity checks with safe auto-repair

P2 / M / layer platform / track node / category observability-security / present in 2 repos

A registry of named, independently reported integrity checks (per tenant, with drift amounts persisted) plus optional safe auto-repairs run lazily in-request with a throttled atomic slot claim when no scheduler exists.

Sources:
- primary - isw (`apps/web/lib/health`, `apps/web/lib/actions/system-health.ts`, `apps/web/app/`, `apps/web/app/api/internal/health-report`): 16 stuck-state checks, 6 safe repairs, atomic slot claim in a settings row with 5-minute throttle, advisory-lock repairs, HEALTH_AUTO_HEAL flag; lazy in-request pass.
- secondary - edubuddy (`src/server/ledger/invariants.ts`, `src/db/schema/fees.ts`): Eight named ledger invariants run per tenant and persisted with drift amounts.

Why this source: Both express the same pattern (checks as data, results persisted); isw adds repair and no-scheduler throttling.

Absorbs: `isw/system-health-self-healing`, `edubuddy/ledger-invariant-checks`

Interface: defineCheck({id, scope, run(ctx) -> {ok, drift?, detail}, repair?(ctx)}); runChecks({scope}); persistRun(); autoHealIfDue({throttleSec:300, slotKey}); admin API list/run/repair.

Generalisation:
- Product checks removed; keep registry, runner, storage, throttle.
- Repairs idempotent and gated by HEALTH_AUTO_HEAL.
- Results never include personal data.

Depends on: `audit-log`, `health-checks`

External: env: HEALTH_AUTO_HEAL

Verification:
- tsc --noEmit
- vitest on PGlite: throttle claims one slot under concurrency, repair idempotent, drift persisted

Lessons to encode:
- Without a scheduler, claim an atomic slot so only one request heals.

### offline-smoke-harness - Offline smoke harness with simulated providers

P2 / M / layer tooling / track node / category testing-qa / present in 2 repos

Boot the real app under a hostile network (any non-loopback request fails) with simulated providers and a seeded workspace, then walk key routes; guard fails if the process exits before all tests ran.

Sources:
- primary - web-dashboard (`scripts/smoke-test.js`, `scripts/test-clock.js`, `scripts/list-routes.js`): Single 53k-line smoke file with registered test cases, TEST_ONLY filter, exit guard, temp DATA_DIR, in-process stand-in servers via overridable base URLs, Date shifter.
- secondary - harness (`scripts/desktop-smoke.cjs`, `server/adapters/simulated.ts`, `server/adapters/simulated`, `server/engine/demo.ts`, `server/seed`): Electron offline smoke test (xvfb, fails on non-loopback request, verifies preload bridge) and simulated provider demo workspace.

Why this source: Both prove the product works without outside services; web-dashboard's structure should be split, not copied.

Absorbs: `web-dashboard/offline-smoke-test-harness`, `harness/desktop-offline-smoke-test`, `harness/simulated-provider-demo-workspace`

Interface: defineSmoke({name, run}); runSmoke({only}); startStubServers({telegram, google}); withDateShift(date); assertNoExternalRequests().

Generalisation:
- Split by feature; shared harness only.
- Base URLs overridable by env for stubs.

Depends on: `test-kit-node`

Verification:
- self-test: external request fails; exit guard trips when a case is skipped

Lessons to encode:
- Make unexpected external requests fail the run.
- Guard against the process exiting before all tests ran.

### render-blueprint - Render blueprint for FastAPI + Postgres

P2 / S / layer platform / track python / category devops-deploy / present in 2 repos

render.yaml blueprint recipes for a Python web service with managed Postgres, health check, env wiring and a Docker variant.

Sources:
- primary - legalflow (`render.yaml`, `architecture/deployment.md`, `.env.example`, `requirements.txt`): Python web service on uvicorn, free Postgres wired by fromDatabase connectionString, secrets as sync:false, generateValue for the JWT secret, Python version pin.
- secondary - ecom (`Dockerfile`, `Procfile`, `railway.toml`, `render.yaml`, `runtime.txt`): Same gunicorn command across Procfile, Dockerfile and render.yaml; Railway Dockerfile builder with on_failure restarts and a /login healthcheck.

Why this source: legalflow's blueprint is the only complete Render example; ecom's multi-target config adds comparisons.

Absorbs: `legalflow/render-blueprint-fastapi-postgres`, `ecom/deploy-config-render-railway-docker`

Interface: templates/render/render.yaml (+docker variant); foundry deploy render:check.

Generalisation:
- Parameterise service names/regions/plans; secrets as sync:false only.
- Healthcheck path and migration command.

Depends on: `python-health-and-safe-boot`

Verification:
- yaml schema validation in CI
- doc check: required env names match config-env

Lessons to encode:
- Secrets must be sync:false; never inline.

### site-monitoring - Site monitoring: probes, TLS/DNS/web-vitals collectors, issue reconcile

P2 / M / layer platform / track node / category observability-security / present in 2 repos

Probe collectors (uptime with 3-probe confirmation, TLS expiry, DNS, PageSpeed field data), maintenance windows, a self-check that discards a sweep when the monitor itself is blind, and an issue reconcile engine with stable keys, ageing, tier escalation and auto-resolve only for evaluated input.

Sources:
- primary - web-dashboard (`src/issues.js`, `src/collectors/uptime.js`, `src/collectors/ssl.js`, `src/collectors/dns.js`, `src/collectors/vitals.js`): collectors: uptime confirmation with 3 probes and WAF challenge as refusal, TLS expiry (14-day warning on auto-renewing hosts), DNS records, PageSpeed field-data-first CWV; monitor-self-check (monitor_blind issue), maintenance windows (max 72 h); issues.js reconcile keyed siteId:rule that escalates tiers and reopens acknowledged issues, auto-resolves only when the input was evaluated.
- reference - web-design (`tools/check_uptime.py`, `architecture/monitoring_sop.md`): Simple uptime + SSL checker with Telegram alerts on change; inferior because it disables certificate verification (verify=False / CERT_NONE).

Why this source: web-dashboard's collectors are confirmation-based, handle WAF pages and know when the monitor itself is blind; its reconcile semantics are the only careful ones. web-design's checker disables TLS verification.

Absorbs: `web-dashboard/site-health-collectors`, `web-dashboard/monitor-self-check-and-maintenance-windows`, `web-dashboard/issue-reconcile-engine`, `web-design/uptime-ssl-monitor`

Interface: probeUptime(url, {confirm:3}); tlsExpiry(host); dnsRecords(host); pageSpeed(url, key); selfCheck(referenceHosts) -> blind?; maintenanceWindows.isPlanned(scope, now); reconcile({existing, results, evaluatedRules, now}) -> {open, resolved, reopened}; alert transport interface.

Generalisation:
- Fetches go through ssrf-safe-fetch; alert transport (Telegram/email/webhook) and history store are interfaces.
- Rules and scopes are data; retired rules and removed scopes are dropped on reconcile.
- Unreadable provider holds account-scope issues open; unevaluated input never resolves an issue.

Depends on: `ssrf-safe-fetch`

External: env: PAGESPEED_API_KEY

Verification:
- tsc --noEmit
- vitest with fake network: confirmation logic, challenge page, blind sweep discarded, maintenance windows mark planned, tier escalation reopens acked issues
- smoke: one sweep against a local stub server

Lessons to encode:
- Confirm failures with multiple probes before alerting.
- A monitor that cannot reach the internet must not report every site down.
- Auto-resolve only what was actually evaluated.
- Never disable TLS verification in a monitor.

### status-banners - System-mode and connection banners

P2 / S / layer ui / track ts-next / category observability-security / present in 1 repos

React banners for connection loss (probe and invalidate on recovery) and operating modes (paused, off, test, live) with confirm-gated resume.

Sources:
- primary - content-machine (`dashboard/src/app/ConnectionBanner.jsx`, `dashboard/src/app/PublishingBanner.jsx`): ConnectionBanner (probes every 4 s when unreachable, invalidates queries on recovery) and PublishingBanner.

Why this source: Only repo with the pattern.

Absorbs: `content-machine/cm-global-status-banners`

Interface: <ConnectionBanner probeUrl intervalMs onRecover/>; <ModeBanner mode onResume/>.

Generalisation:
- Replace app queries with callbacks.
- Token-based styling via tokens-core.

Depends on: `tokens-core`, `health-checks`

Verification:
- vitest + testing-library: banner shows on failure and hides on recovery

Lessons to encode:
- Tell the user when the server is unreachable; do not show stale data silently.

## Deferred modules

- `edubuddy/sensitive-case-register`: Vertical schema for school safeguarding incidents (committee ownership, statutory due dates, sealed parties, anonymous reports). Its reusable ideas (access log with purpose, hashed claim token) are covered by consent-ledger and audit-log; the register itself belongs to an education vertical.
- `harness/exposure-tunnel-guard`: Specific to a local-first desktop control plane that may be exposed through a tunnel (public-tunnel suffix list, 127.0.0.1 listener). Revisit in an Electron/local-agent cluster; the tightening-limits-when-exposed idea can be added to rate-limit-core later.
- `harness/hosting-publish-vercel-railway`: Product feature (publish a generated site to Vercel or Railway through their APIs with a stored token). Not an ops module for Foundry apps; revisit if Foundry gains one-click publishing, reusing secret-resolver for tokens.
- `expenseflow/telegram-webhook-admin-scripts`: Telegram webhook set/info/delete admin scripts belong to a messaging/bots cluster; the only generic part (webhook admin CLI) is a few dozen lines.
- `web-dashboard/hack-integrity-cloaking-detector`: WordPress/agency vertical (detects injected content and cloaking on client sites). Not a general ops capability; belongs to a web-agency vertical.
- `web-design/wp-audit-remediation-sop`: WordPress remediation standard operating procedure; vertical process document for the agency product.
- `web-design/wp-theme-bootstrap-kit`: WordPress theme bootstrap; vertical template for the agency product, not part of the shared ops/security/quality layer.
- `gmblr/low-literacy-usability-study-protocol`: Research protocol document for a specific audience; belongs to a design-research/process cluster, not to testing infrastructure (the measurable parts are in a11y-gate).
- `rolo/link-handshake-verifier-scripts`: Verifier scripts specific to one Flutter app and its Next backend pairing; the generic idea (client calls vs server routes) is covered by the contract-audit rule pack in ci-guard-scanners.

## Gaps (needed by every new app, not implemented well anywhere)

- No shared, production-grade metrics layer: counters/histograms with a Prometheus or OTLP endpoint, SLO definitions and alert rules; every repo has at most ad-hoc counters or Sentry events.
- No uptime/alerting and incident runbook templates for Foundry apps themselves (only agency-style site monitors exist); no paging integration or status page.
- No secret/key rotation tooling: envelope encryption has no rotate/re-encrypt migration, signed tokens have no key id, session secrets rotate only by restarting.
- No supply-chain gates: SBOM, npm audit/pip-audit policy, dependency review, Dependabot/Renovate config, pinned base-image digests, image scanning (Trivy/Grype). Only vep has an SBOM job.
- No CSRF/session-cookie hardening module for Next/Node (only the Python content-machine implementation exists); no generic origin check middleware for route handlers.
- No verified Postgres restore drill: backups exist (pg_dump to S3) but nothing schedules a restore into a scratch database and verifies it; SQLite restore is only drilled in one repo.
- No migration safety tooling: expand/contract checklist, lock-timeout guard, dry-run on a production-sized copy, rollback plan generator.
- No distributed idempotency/queue-safe locking primitive shared across replicas (rate limits and health auto-heal are per-process or ad hoc advisory locks).
- No visual regression testing, Lighthouse CI wiring, DAST/ZAP baseline or security-header scanner in CI.
- No contract tests for inbound/outbound webhooks (signature verification fixtures, replay protection, retry semantics) as a reusable kit.
- No load/soak test harness (k6/autocannon scripts with budgets) beyond one repo's PERF_COUNT seed-size perf job.
- No log retention/shipping story (Railway logs are short-lived): no drain config, no log-based alert, no PII-retention policy on logs.
- No Node-side equivalent of the Python NetworkGuard (fail tests on any real network use) and no shared HTTP mock server contract for provider fakes.
- No production-readiness checklist generator that reads the actual app (env names, routes, DB tables) and emits the filled-in runbook, DSR table map and RLS exemptions.
- No generic feature-flag service (percentage rollouts, per-tenant overrides with audit) beyond the kill-switch resolver.
- No Docker image verification in CI in any repo: Dockerfiles exist for most apps, but the evntx, web-dashboard, nitksaa and vep images were never built in CI; only the edubuddy and content-machine images are known to deploy.
