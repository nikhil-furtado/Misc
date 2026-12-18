# Plan critique: FRAMEWORK-SPEC.md and BUILD-PLAN.json

Adversarial review done before the build. Every finding below was fixed in place, except the items under "Remaining concerns".

How the fixes were made. `BUILD-PLAN.json` is generated, so it was not edited by hand. The hand-authored source is `tools/unit_map.json` and the generator is `tools/derive_build_plan.py`. Both were changed, the plan and the ledgers were regenerated, and `tools/check_build_plan.py` was re-run until it exited 0 (the checker was not weakened). The spec was patched with assert-checked exact replacements, and `tools/render_spec_tables.py --check` now fails if the spec's stated numbers or Appendix A ids drift from the plan.

Before: 124 units (Tier A 25, B 82, C 17). After: 129 units (A 26, B 86, C 17). Checker: `units=129 by_tier={'A': 26, 'B': 86, 'C': 17} problems=0`, exit 0. Derive `--check` exits 0. Spec check: `spec-plan-consistency: 0 problem(s)`. Backups of the originals are kept outside the repo by the reviewer; nothing was committed.

## 1. Coverage

| Check | Result | Fix |
|---|---|---|
| All 82 P0 candidates sit in a unit | pass | none |
| P1 candidates not in a unit | 56 backlog entries reviewed; reasons are real (low-reuse, p2-defer, stack decision, needs a human) | one promoted: `envelope-encryption` became unit `sec-field-crypto` because `dom-crm-tasks`, `jobs-outbox` and webhook secrets already assumed encrypted fields; `skill-frontmatter-parser` was moved to the backlog (low reuse) |
| Survey modules with reuse 4 or more and maturity 3 or more that no candidate absorbed | 34 found, none recorded anywhere | each is now a recorded source of a unit (getfit tenant-scoped store, expenseflow telegram webhook admin scripts, vep consent ledger guardian) or a `BACKLOG.md` entry in a new section with a reason class (13 low-reuse, 14 p2-defer, 2 needs-human-decision, 2 stack-decision, 3 merged) |
| BACKLOG claim "merged duplicates are still read by the surviving unit" | false for 4 of 6 (eval-harness, csv-export, csv-import-export, tone-variants): the duplicate's sources were not on the unit | `derive_build_plan.py` now adds a merged duplicate's sources to the target unit, tagged "merged duplicate" |
| Disposition | 1942 of 2766 survey paths land in core units (70%), unchanged | none |

## 2. Builder-ability

More than 36 units were opened and read in full (core-config-env, core-errors, core-observability, core-ids-utils, auth-credentials, auth-sessions, tenancy-app-scoped, tenancy-rls, dom-booking, db-client, db-migrate, toolchain-root, module-verify, kit-conformance, release-gates, the three CLI units, foundry-schemas, agent-docs-kit, test-vitest-pglite, ui-scaffold, design-tokens-contract, guard-scanners, pg-sandbox, vertical-content-engine, all nine templates, ops-deploy-kit and others); the rest were reviewed through scans of sources, acceptance and edges.

| Unit | Problem | Fix |
|---|---|---|
| `module-verify` | One L unit owned the engine, all 25 checks, a sandbox, a probe runner, Postgres and the kit lint config: not one agent-day, and it blocked every Tier A unit | split: `module-verify` keeps the engine and the static checks C01-C06, C11-C14, C17, C19, C23, C24; new `module-verify-runtime` (`tools/gates-runtime`) owns C07-C10, C15, C16, C18, C20-C22, C25, the sandbox, the no-network preload, the probe runner and the kit ESLint config |
| Tier A bootstrap | Foundation units were accepted by "verify --strict exits 0" before `verify` exists | first acceptance item of each Tier A unit says: strict tsc, unit tests and guard-scanners until the gates exist; `kit-conformance` re-runs `verify --strict` on every Tier A module |
| `auth-sessions` | absorbed sessions, credential lifecycle, bootstrap and the operator gate (weight 4, 50 sources) | `auth-bootstrap` split out (first admin, single-operator gate, the single home of `AUTH_DISABLED`, `devIdentity` and `bootProblems`); `auth-sessions` is now sessions plus credential lifecycle |
| `release-gates` | also carried ADR and requirements trace | `adr-trace-kit` split out |
| `dom-booking` | contained React calendar sources | moved to `vertical-institution-os` |
| `foundry-cli-core`, `foundry-cli-apply` | acceptance named commands that are not in spec 5.1, `pins` had no builder workflow, `add` had no way to wire module scripts | `pins add`, `pins install <id>` (isolated per module, `npm install --no-save --no-package-lock --prefix`) and integrator-only `pins merge`; manifest `scripts` map merged by `add`; `foundry-cli-apply` is spec-driven (no sources) |
| `db-client`, `tenancy-*`, `dom-crm-tasks`, `dom-client-portal`, `vertical-institution-os` | domain units depended on `tenancy-rls` while the template default is `tenancy-app-scoped` (exclusive capability) | `db-client` exports the neutral `TenantRunner` contract with a shared contract test; both tenancy modules implement it; the domain units depend on `db-client` only; `tenancy-app-scoped` gained the getfit store sources |
| Sizes of sources | vertical-content-engine and tpl-content-engine cited 184k lines of `content-machine/tools`; agent-docs-kit cited 85k lines of third-party skills; test-vitest-pglite cited a whole unit-test directory | the over-large paths were dropped (with a note); every unit with a single file of 3000 or more lines, a directory of 8000 or more, or 60 or more files and 3000 or more lines now carries an automatic "Large sources: build from the interface, read the source only at the seam" note |
| Non-mechanical acceptance | "Review ..." items in ui-scaffold, agent-docs-kit, design-doctrine, process-pack; visual-regression, snapshot and Lighthouse items in 12 units | rewritten as node:test or scan checks; the rest carry a note that the browser leg runs in the integration tier only (spec 10.5) and that pixel snapshots are never committed |
| Container wording | "testcontainers", "docker compose", `act` in acceptance, but the build machine has no container daemon | rewritten to `pg-sandbox`, the system `redis-server`, fakes, or "verified-partial"; the `ops-deploy-kit` GitHub check is a static YAML check |
| Command names | survey sketches used `foundry-db`, `foundry-audit`, `foundry deploy`, `foundry propose`, `foundry-contrast`, `pnpm create foundry-app`, `foundry new <template> /path`, `--profile` | generator rewrites them to the spec 5.1 commands or to module-local npm scripts; `pnpm` became `npm`/`npx` (the repo is one npm workspace) |
| Spurious Tier A edges | CLI, ids-utils, release-gates, agent-docs-kit and four Python units depended on `core-config-env`; `ops-deploy-kit` on the AI stack | removed; Tier A critical path 9 to 8 waves, Tier B now starts at wave 8, total 0 to 17 |
| Python units | could be read as requiring TypeScript modules | note on each; spec 4.7 states a `py-*` manifest never lists a TypeScript module in `requires` |

Files and directories written by more than their `dest` (root config, `bin/foundry.mjs`, `pins.json`, `tests/contract/**`, generated advisories, skill file) are now listed per unit in `also_writes`, and the spec's "writes only inside its dest" rule says so.

## 3. Holes

| Concern | State before | Fix |
|---|---|---|
| Config and env validation | `core-config-env` derived a short secret with a warning in production; shared variables had several owners | a short or missing secret refuses to boot in production; the KV driver is removed (an interface remains); `docs/synthesis/ENV-OWNERS.json` is generated and the generator fails when a shared variable has no owner; each module exports `bootProblems(env)` and `core-config-env` aggregates them; kit test `env-owners-consistent` |
| Error model, logging | present (`core-errors`, `core-observability`) | acceptance sharpened; `server-actions` and `ui-atoms` now depend on the right foundation units instead of config |
| Migrations workflow | `db-migrate` had migrate and verify only | adds `npm run db -- migrate\|status\|verify\|guard\|seed\|reset` |
| Seed data | no owner | `db-migrate` `src/seed.ts`: idempotent, prints a random demo password once, refuses under `APP_ENV=production`; reset also needs `--yes`; the saas template acceptance no longer seeds a fixed admin password |
| CI template | `ops-deploy-kit` | kept; verified by a static YAML check instead of `act`; every template also checks `doctor --ci` and `status --ci` |
| License, README, ignore rules, editor config, node version, pre-commit hook, third-party notices | no owner at all | new unit `app-baseline` (composed by all nine templates): README, LICENSE (proprietary placeholder with a holder parameter, or MIT), `.gitignore`, `.editorconfig`, `.nvmrc`, `.gitattributes`, `.githooks/pre-commit`, and `npm run notices` with a licence allowlist |
| Docs | `agent-docs-kit` | review-style acceptance made mechanical; `adr-trace-kit` gives ADR and requirements trace their own unit |
| Field encryption | backlogged although P0 units assumed it | `sec-field-crypto` (AES-256-GCM, key provider seam, blind index, rotation); password hashing stays in `auth-credentials` |
| Lint | "eslint-free gate" | `toolchain-root` ships a typed ESLint flat config (typescript-eslint, `no-floating-promises`, restricted `Math.random`), root `.gitignore`, `.nvmrc`, `.editorconfig` |
| Dependency intake by parallel builders | undefined; parallel `npm install` into one root would race | `foundry pins install <id>` per module, `PINS-REQUEST.json`, integrator-only `pins merge` (spec 11.3) |

## 4. Hygiene

| Finding | Where | Fix |
|---|---|---|
| Fail-open default (the planet-group lesson): "derive with warning" for short secrets in production | `core-config-env` | refuse boot; acceptance requires a test that a missing or short secret in production exits non-zero |
| `NODE_ENV !== 'production'` as a guard in acceptance (fail-open when `NODE_ENV` is unset) | auth and db units | `assertNotProduction()` reading `APP_ENV` and platform signals, never `NODE_ENV` alone; acceptance text rewritten globally |
| `AUTH_DISABLED` owned twice (core-config-env and rbac), dev bypass home contradicted between spec and plan | spec 4.5, C12, plan | single home `auth-bootstrap`; C12 names it (`devBypassHome`); fixed OTP and dummy login are not shipped |
| A fixed seeded admin password in the saas template | `tpl-saas-dashboard` | random password printed once; seed and reset refuse in production |
| SSRF-prone fetchers | outbound webhooks, PDF rendering, AI provider base URLs, the mrko portfolio ingester | acceptance on `jobs-outbox`, `doc-pdf`, `ai-gateway` and `guard-scanners` requires an allowlist or blocked private and link-local ranges with a test; the ingester stays in the backlog as needs-human-decision with this reason |
| Committed PII or database files | scanners | `guard-scanners` acceptance adds a scan for tracked `.db`, `.sqlite`, dumps and personal-data patterns |
| Client branding, domain leftovers | sources | already enforced by the brand scanner and `PROVENANCE.md` never copied; third-party skill packs (getfit `.claude/skills`, 85k lines) and a WordPress theme scaffold are excluded and backlogged with reasons |
| Secrets in docs and plans | whole of `docs/` | no values printed during the review; `secrets-report.md` findings remain referenced by name only |
| `session secret` derivation, env variables listed by three modules (`TRUSTED_PROXY_HOPS`) | env maps | every shared variable has exactly one owner in `ENV-OWNERS.json`; cross-track Python and TypeScript twins are an explicit, listed exception |

## 5. Spec consistency

FRAMEWORK-SPEC.md and BUILD-PLAN.json disagreed in these places; each was fixed in the spec (and in the plan where the plan was the one in error):

| Item | Fix |
|---|---|
| Headline numbers (units, tiers, layers, tracks, cut, priority, effort, waves, weights, compose size, module counts) | updated; `tools/render_spec_tables.py --write` regenerates Appendix A (now with an "also writes" column) and `--check` fails on drift (exit 0 now) |
| Layout paths | added `tools/gates-runtime`, `tools/entry/skill/SKILL.md` (it was shown under `lifecycle`), root `eslint.config.mjs`, `.gitignore`, `.nvmrc`, `.editorconfig`, `render_spec_tables.py`, `ENV-OWNERS.json`, `PLAN-CRITIQUE.md`; every non-module `dest` in the plan appears in the spec |
| Ownership rule | "writes only inside its dest" became "dest plus `also_writes`" in section 3 and 11.3 |
| Manifest schema (4.2) | `scripts` property added (pattern `node bin/<file>.mjs ...`, no shell), `exports` pattern widened beyond `src/` (no `..`), example manifest corrected (it provided `auth.bootstrap` and owned the operator-gate invariant that now live in `auth-bootstrap`); the example validates against the schema in the spec, a shell script and a `..` export are rejected |
| Per-kind required files (4.3) | table for lib, ui, theme, doctrine, static, py, tool, process, electron, flutter; the single tree no longer implies `src/index.ts` for every kind |
| CLI commands (5.1) | `pins add\|install\|merge`, `--dest` and `--into`; stated that the table is the whole command surface and module scripts are npm scripts; plan examples use `--option profile=...` and 55 composed units; a check that every `foundry <word>` in plan acceptance is a table command found only prose false positives |
| Template list | all nine templates in the plan are in 9.1 (names and compose lists); `app-baseline` added to every template, `auth-bootstrap` to the saas dashboard (53 to 55) |
| Check ownership (10.1) | static checks in `tools/gates/checks`, runtime checks in `tools/gates-runtime/checks`; C06 owner table, C12 bypass home, C14 skipped until `design-lint` exists, C22 typed ESLint config; kit tests `env-owners-consistent` and `spec-plan-consistency` added |
| Capability vocabulary (Appendix C) | `auth.bootstrap` provider, `crypto.field`, `app.baseline`, `process.adr-trace`, `verify.static` and `verify.runtime` |
| Section 14 and decision records | envelope encryption removed from the low-reuse list; survey backlog (34) described; O6, O9 and R1 numbers corrected |
| New section 2.5 | summarises this critique inside the spec |

## Final numbers

Units 129 (A 26, B 86, C 17; core 124, stretch 5; P0 78, P1 46, P2 5; S 12, M 64, L 53). Under `modules/`: 102 (platform 46, ui 25, design 11, foundation 7, tooling 6, vertical 4, process 3). Layers: tooling 19, foundation 7, platform 46, design 11, process 8, ui 25, vertical 4, template 9. Tracks: node 53, ts-next 44, cross 15, static 7, python 7, electron 2, flutter 1. Waves 0 to 17 (Tier A 0-7, B 8-14, C 11-17). Total raw weight 285.5 (mean 2.2); 73 units above 2.0; 16 at 4.0. Backlog 208 candidates plus 34 survey entries. Saas composition 55 units.

## Remaining concerns (not fixed; owners should watch them)

1. Sixteen units are at weight 4.0, above the one-agent-day budget the task asks for (risk R1). Each names a split seam; the overrun protocol is split, never extend. Tier A is still made of large units and its chain is 8 waves long, so the first two waves are the schedule risk.
2. Units that mostly adapt very large sources carry the automatic "Large sources" note but are still big: `vertical-institution-os` (about 58k lines), `dom-membership` (29k), `page-dashboards` (32k), `process-pack` (41k), `recipes-verticals` (50k), and the web-dashboard `dashboard/app.js` (25,622 lines) cited by six units. Builders must read at the seam only.
3. Not opened individually (reviewed through scans only): `design-theme-runtime`, `themes-core`, `design-lint`, `ui-data-views`, `page-dashboards`, `rbac`, `jobs-outbox` beyond its SSRF items, `seo-kit`, `py-security`, `process-pack`, `catalog-site`, the e2e unit and the recipe packs. A second pass on these is worthwhile after Tier A.
4. The nine template units are L with three to five generated checks each; expect them to be the slowest Tier C units.
5. C14 (design lint) runs as `skipped` until `design-lint` exists in Tier B; the final kit re-run must require zero skips.
6. Playwright, visual and Lighthouse acceptance items outside the 12 rewritten units are only annotated; the browser leg runs in the integration tier. Docker-dependent smoke checks (container image builds) cannot run here and are to be recorded `verified-partial`.
7. A few units still cite many sources (`auth-sessions` about 50); builders must treat the interface sketch as the contract, not the source count.
8. `search-pg-trgm-fts` (four repositories) stays in the backlog as p2-defer; the first app that needs search should promote it by the 11.5 rule.
9. Nothing was committed. The integrator commits after regenerating with `python3 tools/derive_build_plan.py` and running `check_build_plan.py` and `render_spec_tables.py --check`.
