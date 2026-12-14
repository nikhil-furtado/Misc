# Foundry: framework specification

Status: FINAL architecture and build contract. Written 2026-12-14. This document is the single design authority for the build; `BUILD-PLAN.json` (129 units) is its machine-readable work breakdown and `docs/synthesis/BACKLOG.md` lists everything that is deliberately not built.

Foundry is a reusable application framework assembled from 25 private projects (Next.js SaaS apps, Python services and bots, static SEO sites, pnpm/turbo monorepos, a Flutter app, an Electron app). The owner's goal, in one sentence: compartmentalise everything that was built before, so that the next app starts from modules that are already defined, designed, tested and ready, and takes a fraction of the effort.

How to read this document:

| You are | Read |
|---|---|
| A builder agent given one unit | section 4 (module contract), section 10 (verification), section 11 (builder protocol), then your unit's entry in `BUILD-PLAN.json` |
| A future Claude Code session starting an app | not this file: read `FOUNDRY.md` (section 12 explains why) |
| The owner reviewing the architecture | sections 0, 1, 2, 14 and 15 |
| The integrator closing the build | sections 10, 11 and 13 |

Contents: 0 Summary; 1 Purpose and principles; 2 Decision record; 3 Directory layout; 4 Module contract; 5 Composition and the CLI; 6 Upgrade story; 7 Stack tracks; 8 Design system; 9 Templates and recipes; 10 Verification; 11 Build plan and builder protocol; 12 How a future Claude Code session uses Foundry; 13 Security and hygiene rules; 14 What is deliberately not built; 15 Risks; Appendices A to D.

---

## 0. Summary

Foundry is a directory of verified source modules plus one zero-dependency CLI. A module is copied into an app as plain source, byte for byte, under `src/foundry/<id>/`; there is no package registry, no publishing pipeline and no hosted service, so everything works offline. The apps that were built before Foundry become the evidence base: every module cites the repositories it was distilled from (in `PROVENANCE.md`, which never leaves Foundry), and every lesson those repositories paid for is either a test, a gotcha line, a recipe or a backlog entry.

What exists after the build:

| Part | Count | What it is |
|---|---|---|
| Modules | 102 units under `modules/` (platform 46, ui 25, design 11, foundation 7, tooling 6, vertical 4, process 3) | Source, tests, `AGENT.md`, manifest. Each independently verifiable with `foundry verify <id> --strict`. |
| Templates | 9 | Whole apps composed from modules: SaaS dashboard (two profiles), institution OS, content engine, FastAPI service, Telegram bot, static marketing site, Next marketing site, city portal, desktop Electron app. |
| Recipes | 34 recipes in 4 packs | Short documents: add Razorpay, add Stripe, add WhatsApp, production checklist, "defects not to copy" for the reference-only repositories, and so on. |
| Design system | 1 token contract, 26 themes, 25 UI-layer units, doctrine, lint, catalog | Tokens as one contract; themes as data; accessible primitives; patterns; page templates; a browsable catalog with a kitchen-sink app. |
| Tooling | 19 tooling-layer units (13 live outside `modules/`: schemas, CLI, gates, runtime gates, scanners, toolchain, Postgres sandbox, conformance, catalog, end-to-end, final scan; 6 are installable modules) | The CLI (3 units), verification gates (2 units: static and runtime), kit conformance suite, scanners, toolchain, Postgres sandbox, test harnesses, release gates, ADR and requirements trace, catalog site, end-to-end drivers, final scan. |

Headline numbers of the plan (computed by `tools/derive_build_plan.py`, validated by `tools/check_build_plan.py`):

| Measure | Value |
|---|---|
| Candidates surveyed | 521 unique ids (82 P0, 274 P1, 165 P2) in 10 cluster files |
| Absorbed into units | 313 |
| Not built (backlog, with reason and lessons) | 208 candidates, plus 34 strong survey modules that no candidate absorbed (each a recorded source or backlog entry in `docs/synthesis/BACKLOG.md`) |
| Units | 129: Tier A 26, Tier B 86, Tier C 17 |
| By layer | platform 46, ui 25, tooling 19, design 11, foundation 7, template 9, process 8, vertical 4 |
| By track | node 53, ts-next 44, cross 15, static 7, python 7, electron 2, flutter 1 |
| Cut | core 124, stretch 5 |
| Priority | P0 78, P1 46, P2 5 |
| Effort | S 12, M 64, L 53 |
| Dependency depth | waves 0 to 17; chain depth Tier A 8 (waves 0 to 7), Tier B 7 (waves 8 to 14), Tier C 4 (a Tier C unit starts when its own dependencies verify, from wave 11) |
| Lessons ledgered | 1,178, each mapped to a unit or a backlog entry (`docs/synthesis/LESSONS-LEDGER.json`) |
| External dependencies listed | 377 entries in `docs/synthesis/EXTERNALS.json` (packages, services, env names); every npm and pip package among them is pinned exactly in `pins.json` by `foundry-schemas` |
| Cited source paths landing in core units | 1,942 of 2,766 (70%) across all 25 repositories (`docs/synthesis/DISPOSITION.md`) |

---

## 1. Purpose and principles

### 1.1 Purpose

1. Make the next app faster. Starting from an empty directory, an agent should reach a running, themed, authenticated, verified app in minutes, and a deployed one in under an hour of wall time, most of it waiting on npm and the host.
2. Keep what was learnt. The 25 projects contain hard-won lessons (fail-open defaults, races, contrast regressions, first-deploy failures). Foundry encodes them as tests and gotchas so they are not paid for twice.
3. Make the design system a product, not a by-product. Tokens, themes, accessible primitives, patterns, page templates and doctrine are first-class modules with a browsable catalog.
4. Stay small enough to maintain. One person owns this. Everything not worth maintaining is in the backlog with a reason, and a promotion rule says when it comes back.

### 1.2 Hard design constraints

| Constraint | Consequence in this design |
|---|---|
| Built by parallel AI agents in one long session | Units are independent directories with a contract; builders never write shared files; generated indexes are produced only by the integrator (section 11). |
| Each module is about one agent-day and independently verifiable | Size budgets per module (S 600, M 1,500, L 2,500 source lines), pre-declared split seams, `foundry verify <id> --strict` as the only definition of done. See the deviation in section 15 (risk R1). |
| Works offline | No private registry. The CLI never touches the network. Fonts are `@fontsource` packages; no `next/font/google`. The Postgres twin for tests is PGlite plus a throwaway real Postgres 16. |
| Bug fixes must reach apps that already copied a module | Managed and owned install modes, a lock with per-file hashes, a pristine base copy for three-way merges, offline advisories, `status --ci`, `fleet status`, `backport` (section 6). |
| A future Claude Code session in an empty directory reads one short entry document and scaffolds a building app | `FOUNDRY.md` (at most 120 lines, linted against the CLI help), a paste-ready one-line prompt, explicit opt-in `install-skills` (section 12). |
| No secrets, client branding or domain residue in modules | A scanner suite over the exact copy set, a denylist generated from the repo list and the secrets report, provenance kept in a file that is never copied (section 13). |
| Lessons encoded; the fail-open default-password finding must not be reproduced | Lessons are tests with invariant ids; security invariants carry mutation probes; the production-boot refusal is exercised by the generated-app end-to-end test (sections 10 and 13). |
| Design system first-class | Section 8. |

### 1.3 Principles

1. **Copy-in, byte-identical.** A module is the same bytes in Foundry and in the app. Imports between modules are sibling-relative (`../core-errors/src/index`), so no alias plumbing exists to break, and the layout survives monorepos (`--dest packages/foundry/src`).
2. **One answer per concern.** Drizzle and Postgres, Vitest, Tailwind v4, Radix, zod 4, Next 15 App Router, Railway. A second ORM, second auth library or second UI runtime is a second maintenance burden; those candidates are in the backlog as stack decisions (section 14).
3. **Defects are tests.** A lesson with a mechanical failure mode becomes an invariant with a named test (and a mutation probe if it is security-severity). A design lesson with no mechanical form becomes an `AGENT.md` gotcha, a recipe line or a backlog stub. Nothing is silently dropped (a kit test fails if any ledgered lesson is unmapped).
4. **Fail closed.** No secret has a default in code. A missing, placeholder or committed-example secret refuses to boot in production and names the variable, never the value. Allow-lists deny when empty. Webhooks reject when the secret is unset.
5. **Managed where security lives, owned where taste lives.** Auth, sessions, throttling, SSRF, redaction, money, idempotency, migrations, CSRF and headers are managed (overwritten cleanly on upgrade, drift is a doctor failure, customised through ports). UI, design, process and templates are owned (edited freely, merged three-way).
6. **Honest status.** `draft`, `verified`, `verified-partial` (a needed service could not run), `verified-offline` (provider checked against fakes and fixtures only), `deprecated`. The catalog shows the status; options backed by an unverified module are hidden.
7. **Tokens only.** Components use token names, never colour literals or palette classes. A lint enforces it from the first commit. Contrast is proven by a data-driven pair table on the token contract.
8. **Provenance stays home.** Repo names, source paths, lineage and absorbed candidate ids live in `PROVENANCE.md` and in `docs/`; the copy set carries none of them.
9. **Few generated files, thin registries.** Exactly five generated outputs; everything else a module contributes lives under its own directory or a thin app-owned registry file.
10. **Progressive disclosure with budgets.** `search` prints at most 12 lines, `show` at most 80, `plan` at most 40 unless `--json` or `--full`. An agent reads `AGENT.md` of the modules it touches and nothing else.
11. **Mechanical gates over reviews.** The contract freeze, the lesson ledger check, the brand scan, the upgrade rehearsal and the generated-app end-to-end test run without a human. Adversarial second-agent verification supplements them; it does not replace them.
12. **Build it in the app, say so, backport later.** When nothing fits, an agent builds the capability in the app, records it, and `foundry backport` carries it home when a second app needs it (the promotion rule). It never bends a near-miss module to fit.

---

## 2. Decision record

### 2.1 What won

| Lens (judge) | A "boring shelf" | B "capabilities and archetypes" | C "design-system-first, agent-ergonomic" |
|---|---|---|---|
| Feasibility | **80** | 63 | 72 |
| Ergonomics | 75 | 65 | **82** |
| Fidelity | 54 | 73 | **82** |
| Sum | 209 | 201 | **236** |

`winner_basis`: C wins two of three lenses and the total, A wins the one lens that decides whether the build can happen at all. The final design therefore uses A's skeleton and lifecycle (flat copy-in modules, sibling-relative imports, five generated files, managed versus owned modes, three-way merge, `status --ci`, `fleet status`, verify receipts, upgrade rehearsal) and grafts C's token contract, discovery metadata, doctrine, 25 conformance checks, builder tooling and design granularity, with B's provenance rule, port-contract suites, neutral theme ids and recipe journeys. Every judge graft and every judge must-fix is resolved below.

### 2.2 Where this spec overrides a judge or a proposal

| # | Override | Why |
|---|---|---|
| O1 | Flat `modules/<id>/` (A) instead of C's `modules/<layer>/<id>/`. | One path join finds a module; ids are globally unique; the generated `CATALOG.md` provides the grouped view. Layer is a manifest field, not a directory. |
| O2 | Sibling-relative imports (A) instead of C's `@fnd/<id>` alias. | Byte-identical copies and zero alias configuration. The only alias is Next's standard `@/*` for app code importing `@/foundry/<id>`. Ergonomics judge graft 8 allowed this. |
| O3 | The CLI is `foundry` (A's name), not `fnd`. | One name, no collision with shell habits; a shell alias is the only shim. C's `FND-Exxx` error codes keep their prefix because they are an error catalogue, not a command. |
| O4 | Manifest file is `module.json`, not A's `foundry.module.json`. | Shorter; the build plan's deliverables already say `module.json`. |
| O5 | Missing-capability protocol: build it in the app, record it, backport later (B, C) instead of A's "build it in Foundry first". | A session in an app must not detour into the kit mid-task; ergonomics must-fix 10. |
| O6 | Core versus stretch re-cut. Promoted to core: static CSS and static SEO, content engine, city portal, Electron shell, payments (Razorpay and Stripe), WhatsApp, Python LLM kit, outbox, LLM pricing, backup (as part of the Python data module). Moved to stretch or backlog: events ticketing, the Flutter widget kit (the token export stays core), MFA, search, PWA, realtime, offline queue, kanban, i18n, print, scraper, inventory (envelope encryption was promoted back as `sec-field-crypto` by the plan critique, 2.5). | Fidelity must-fix 9 and ergonomics must-fix 7: the capabilities found in several repositories belong in the committed build. A's cut pushed them behind a line; C kept city portal, Electron and Flutter in stretch. |
| O7 | Stack-decision drops: Prisma, Auth.js, BullMQ, the Express hardening kit, the Node Telegram bot, the Vite SPA kit, Tailwind v3 and Next 14 presets, WordPress and Shopify. | One answer per concern. Their lessons stay in the ledger and in the backlog stubs. |
| O8 | Reference-only repositories: clinicos, rolo, expenseflow, cc and mrko feed lessons, tests and "defects not to copy" recipes; their code is not copied wholesale into modules (a few of their candidates remain as secondary sources inside units). | Their code carries the defects the kit exists to avoid; their good ideas that other repositories also have are already in modules. |
| O9 | The unit size cap is raw weight 4.0 (S 0.5, M 1.0, L 1.5 summed over absorbed candidates) with pre-declared split seams above 2.0, instead of A's and C's one-agent-day cap. | A strict one-day cap gave 160 to 190 units, too many for the integration surface; 124 units was the best trade (129 after the plan critique added five, section 2.5). The cost is recorded as risk R1 with its mitigation. |
| O10 | Feasibility judge preferred A's smaller unit count; this spec keeps A's count discipline but takes C's finer design units (tokens contract, tokens build, base CSS, colour science, brand assets, theme packs) because fidelity must-fix 7 requires authored themes and the design system is first-class. | Fidelity and the owner's stated goal outweigh a handful of extra design units. |
| O11 | Themes: the surveyed languages are authored, not solver-synthesised (fidelity must-fix 7). The palette solver is used only to derive new themes. | The solver would erase the measured, hand-fixed contrast results. |
| O12 | `contract-freeze-gate` and `verify-conformance-suite` are one unit, `kit-conformance`, which is the Tier A exit gate and runs a toy end-to-end contract test instead of a human review. | Feasibility must-fix 10. |

### 2.3 Grafts adopted (every graft the three judges listed)

| Source | Graft | Where it lives in this spec |
|---|---|---|
| A | Flat layout, sibling-relative imports, byte-identical copy-in | 3, 4.4 |
| A | Managed versus owned, `status --ci`, `fleet status`, upgrade rehearsal | 6, 10.6 |
| A | Five generated files only; thin app-owned registries for nav, permissions and jobs | 5.4 |
| A | Verify receipts keyed on module, closure, toolchain and pins; sandbox copy-in; size budgets | 10.1, 10.2 |
| A | Cut line with ordered stretch list; options hidden until verified | 11.5, 9.1 |
| A | `verified-partial` and `verified-offline` statuses; lesson table seed | 4.6, Appendix B |
| A | `foundry env --prod`, the Railway first-deploy walkthrough, `--no-tests`, `upgrade --pins` | 5.7, 6.4 |
| B | `PROVENANCE.md` excluded from copy-in; brand and secret scanner on the copy set | 4.3, 13 |
| B | Port-contract suites with an in-memory adapter (12 adapter-bearing modules) | 10.3 |
| B | Adversarial second-agent verification; maturity badges; offline `advisories/*.json` | 10.8, 6.5 |
| B | Neutral theme ids; recipes as journey-tested units (a small number); `plan` dry run; capability glossary; `verify upgrade` | 8.3, 9.2, 5.1 |
| B | The 35-line entry document shape (decide table, five-step do, short rules) | Appendix D |
| C | Token budgets, `--json`, stable exit codes, `FND-Exxx` plus `Fix:` lines | 5.1 |
| C | `FOUNDRY.md` at most 120 lines, linted against CLI help; cold-start drill | 12.1, 10.9 |
| C | `discover` metadata, closed capability vocabulary, synonyms, no-match message | 4.2, 5.6 |
| C | Stamped `CLAUDE.md` block with markers; do-not-hand-write list; `doctor` detects re-implementation; `.foundry/base/<id>` | 5.4, 6.2, 12.3 |
| C | `aliases.json` and the `alias-closure` kit test; exemplar-first builds; automated contract freeze | 11.2, 11.3 |
| C | Theme `overrides.css` preserved across upgrades with the contrast gate over the final cascade; `theme derive`; `backport`, `detach`, `upgrade --propose`, `--security-only` | 6, 8.3 |
| C | `class: defect|design` lessons, invariant ids in test titles, mutation probes for security invariants only | 10.2 |
| C | The token contract (about 60 roles, pairs table, vizRules, scales), theme `language` metadata and per-theme overrides | 8.1, 8.2 |
| C | Doctrine file set and the design-language personalities pack | 8.5 |
| C | `brief`, `build-queue`, kit tests, workspace-aware lock | 11.3, 7.5 |
| C | Vendor, scaffold, generated and detached zones; fixtures of bad modules; determinism under two time zones | 6.2, 10.2 |
| Fidelity | Complete lesson ledger, per-repo disposition table, full backlog with lessons verbatim, process protocols as units | 10.7, 11.6, 14 |

### 2.4 Judge must-fix items and their resolution

| ID | Must-fix (short) | Resolution |
|---|---|---|
| ERG-1 | Zero-context bootstrap without silent user-level writes | A pointer and paste-ready prompt at the Misc repo root; `install-skills --print` first, `--user` explicit; Foundry home from `FOUNDRY_HOME` or the CLI's own location, never baked into the lock; exercised by the cold-start drill (12.1, 12.2) |
| ERG-2 | First deploy hits real Postgres for the first time | The end-to-end test boots each Postgres-backed template once on Postgres 16 with the postgres-js driver and the migration runner; `doctor --prod` preflight; a morning-after checklist (10.4, 5.7) |
| ERG-3 | Inner-loop cost of copy-in | App `test` and `typecheck` scripts exclude `src/foundry/**/test` and `.foundry/`; module tests run in `verify` and CI; the stamped CLAUDE.md says `.foundry/base` is not source (5.4, 12.3) |
| ERG-4 | Generated and shared file safety | Marker blocks in `CLAUDE.md`, key-level `package.json` merge, `template_files` tracked in the lock, proposals for edited scaffold files (5.4, 6.2) |
| ERG-5 | Layering contradiction for UI modules | Layering is stated per layer and per file role (4.4) |
| ERG-6 | Provenance and brand must not reach apps | `PROVENANCE.md` excluded; `sources`, `absorbs`, `lineage` stripped from the copied manifest; neutral theme ids (4.3, 13) |
| ERG-7 | Payments, WhatsApp, GST, static CSS and SEO in the core cut; static marketing and content-engine templates | All in core; templates 9.1 |
| ERG-8 | `remove`/prune command; generated template table | `foundry remove`; `doctor` warns on unused modules; FOUNDRY.md tables generated from `registry.json` (5.1, 12.1) |
| ERG-9 | Fast Stop hook only | `verify --app --fast` (lock, drift, env, token lint) is the hook; full verify is CI (12.5) |
| ERG-10 | Missing-capability protocol | Build in the app, record, backport (5.6) |
| FEA-1 | Cycle-free, tier-ordered graph | Generated by `derive_build_plan.py` from candidate `depends_on` and the alias table; the checker and `kit-conformance` fail on cycles and tier violations (11.1) |
| FEA-2 | Core depends only on core | Script check in the derive step and a kit test (11.1) |
| FEA-3 | Enforced unit size | Raw weight cap 4.0, source-line budgets, pre-declared split seams, overrun protocol (11.4) |
| FEA-4 | No shared-file writes by builders | `pins.json` pre-seeded; `PINS-REQUEST.json` per unit; only the integrator runs `foundry index` (11.3) |
| FEA-5 | Real Postgres in a root session | `tools/pg-sandbox` via `runuser -u postgres`, unique port and data dir, automatic teardown; the 26 units that need it are listed (10.4) |
| FEA-6 | Compute budget | `tools/toolchain/run-heavy` governor with three slots; browsers only at the integration tier (10.5) |
| FEA-7 | Provenance and brand leakage | Denylist generated from the repo list and secrets report; scan of the exact copy set (13) |
| FEA-8 | Anti-vacuous tests | Test titles cite invariant ids; mutation probes for security invariants (C25) (10.2) |
| FEA-9 | Reproducible plan generation | `tools/derive_build_plan.py` reads `tools/unit_map.json` and the clusters; writes plan, coverage, ledgers (11.1) |
| FEA-10 | Replace human gates | `kit-conformance` toy end-to-end contract test (10.6) |
| FEA-11 | Contrast claim | Token pair gate plus one real-browser axe pass per theme and mode (8.6) |
| FEA-12 | Alias reconciliation | `tools/schema/aliases.json` seeded with the 16 dangling ids; `alias-closure` kit test (11.2) |
| FID-1 | Lesson completeness | `LESSONS-LEDGER.json` and the `lessons-ledger-complete` kit test; every candidate verification item is carried into the unit's acceptance (10.7) |
| FID-2 | Lessons from unbuilt candidates | Backlog entries carry lessons and risks verbatim (14) |
| FID-3 | Port fidelity | Each unit's `PROVENANCE.md` has a Ported tests table (ported with new title, or not portable with reason), checked by C24 (10.2) |
| FID-4 | Per-repo disposition | `docs/synthesis/DISPOSITION.md`, with per-repo core coverage reported (11.6) |
| FID-5 | Dangling cluster ids | See FEA-12 |
| FID-6 | UI layering | See ERG-5 |
| FID-7 | Authored themes | 26 themes authored; solver only for new ones (8.3) |
| FID-8 | Domain residue in generated material | Generic seed packs, scanned copy set (13) |
| FID-9 | Minimum committed set per stack | Section 7 table; no core template depends on a stretch unit (11.1 check) |
| FID-10 | Monorepo shapes | Supported shape in the lock (`workspaces`) and `--dest`; recipe and template guidance (7.5) |

### 2.5 Plan critique amendments (applied before the build)

An adversarial review of this spec and `BUILD-PLAN.json` (full findings and evidence: `docs/synthesis/PLAN-CRITIQUE.md`) took the plan from 124 to 129 units and corrected the contradictions below. Where this section and an older sentence disagree, this section wins; the older sentences were corrected in place.

| Change | Why |
|---|---|
| `module-verify` split: the engine and the static checks stay; the runtime checks become `module-verify-runtime` (`tools/gates-runtime`) | One L unit owned 25 checks, the receipts engine, a sandbox, a probe runner and Postgres: too much for one agent |
| New `auth-bootstrap` (split out of `auth-sessions`): first admin, single-operator gate and the one home of every dev-only bypass | The spec put bypasses in `auth-credentials`, the plan in `auth-sessions`; one small module with its own probes is the safest single home |
| New `sec-field-crypto` (the previously backlogged `envelope-encryption`) | `dom-crm-tasks`, `jobs-outbox` and webhook secrets already assumed encrypted fields and blind indexes |
| New `app-baseline` | No unit owned README, LICENSE, `.gitignore`, `.editorconfig`, `.nvmrc`, a pre-commit hook or third-party notices |
| New `adr-trace-kit` (split out of `release-gates`) | Tier A keeps only the gate and the integrity check |
| `db-migrate` gains seed and reset; `db-client` gains the neutral `TenantRunner` contract | Seed data had no owner; three domain modules depended on `tenancy-rls` while the template default is `tenancy-app-scoped` (an exclusive capability) |
| 34 strong survey modules that no candidate absorbed now have a source or a backlog entry; merged duplicates' sources are really cited by the surviving unit | Coverage audit |
| Spurious Tier A edges removed (CLI, ids-utils, release-gates, agent-docs-kit to `core-config-env`; `ops-deploy-kit` to the AI stack; Python units to TypeScript config) | They inflated the critical path and the saas P0 closure |
| `docs/synthesis/ENV-OWNERS.json`, the manifest `scripts` field, per-kind required files (4.3), the `also_writes` list per unit, `pins install` | Contradictions found in 4.2, 4.3, 4.5, 5.1 and 11.3 |

---
## 3. Directory layout

The tree below is the target after the build. Items marked (exists) are already in the repository; everything else is produced by the named unit. Directory names are fixed: unit `dest` values in `BUILD-PLAN.json` are unique across the plan, and a unit writes only inside its own `dest` plus the root-level paths in its `also_writes` list (Appendix A); no path is written by two units.

```
/home/user/Misc/                            the Misc repository; the 25 surveyed repositories are siblings and read-only
├── README.md  CLAUDE.md                    (foundry-entry) three-line pointers at foundry/FOUNDRY.md plus the paste-ready prompt
└── foundry/
    ├── FOUNDRY.md                          (foundry-entry) THE entry document, at most 120 lines, linted against the CLI help
    ├── FRAMEWORK-SPEC.md                   (exists) this document
    ├── BUILD-PLAN.json                     (exists) 129 units, generated by tools/derive_build_plan.py
    ├── CLAUDE.md                           (foundry-schemas) 12-line builder protocol for sessions working on Foundry
    ├── CATALOG.md                          GENERATED by `foundry index`: one line per module, grouped by area. Never hand-edited.
    ├── registry.json                       GENERATED by `foundry index`: modules, templates, themes, recipes, capabilities, status, verify hashes
    ├── pins.json                           (foundry-schemas) every npm and pip version, exact, seeded from docs/synthesis/EXTERNALS.json
    ├── package.json  package-lock.json  tsconfig.base.json  vitest.config.ts  eslint.config.mjs   (toolchain-root) one root toolchain, one `npm ci`
    ├── .gitignore  .nvmrc  .editorconfig   (toolchain-root) Foundry's own ignore rules (apps get theirs from app-baseline)
    ├── pyproject.toml  conftest.py         (toolchain-root) pytest and ruff; foundry_kit is a PEP 420 namespace package
    ├── bin/foundry.mjs                     (foundry-cli-core) CLI entry; zero dependencies; resolves Foundry home from FOUNDRY_HOME or its own location
    ├── advisories/*.json                   GENERATED offline advisories from CHANGELOG [security] entries
    ├── tools/
    │   ├── derive_build_plan.py  check_build_plan.py  render_spec_tables.py  unit_map.json   (exist) plan generation, its validator and the spec table renderer
    │   ├── schema/                         (foundry-schemas) module, theme, template, recipe, lock, registry schemas; capabilities.json;
    │   │                                   aliases.json; synonyms.json; errors.json (FND-Exxx catalogue); README (additive-only after freeze)
    │   ├── cli/                            (foundry-cli-core) search show plan brief build-queue new-module index pins explain help
    │   ├── apply/                          (foundry-cli-apply) new add remove wire env tokens; copy, lock, claude-block, package-merge
    │   ├── lifecycle/                      (foundry-cli-lifecycle) status outdated diff upgrade accept eject detach backport fleet doctor install-skills
    │   ├── gates/                          (module-verify) verify.mjs engine, receipts, checks/ C01-C06 C11-C14 C17 C19 C23 C24, areas.json, layers.json, arch-rules.json
    │   ├── gates-runtime/                  (module-verify-runtime) checks/ C07-C10 C15 C16 C18 C20-C22 C25, sandbox, probe-runner, no-network preload, kit ESLint config
    │   ├── entry/skill/SKILL.md            (foundry-entry) the opt-in discovery skill (printed by `install-skills --print`, never auto-written)
    │   ├── scanners/                       (guard-scanners) secrets, pii, brand, failopen, content-guard, copy-set, build-denylist
    │   ├── toolchain/                      (toolchain-root) run-heavy governor, spike/, TOOLCHAIN.md (honest inventory)
    │   ├── pg-sandbox/                     (pg-sandbox) start, stop, with-pg; REQUIRED-BY.md
    │   ├── catalog/                        (catalog-site) generator for catalog/ and the axe tour
    │   └── final/                          (final-scan-and-docs) repo-wide sweep, count and table generation for FOUNDRY.md
    ├── modules/                            FLAT. One directory per module, id = directory name. 102 directories (section 4)
    │   └── <id>/                           module.json AGENT.md PROVENANCE.md CHANGELOG.md src/ test/ migrations/ specimens.tsx ...
    ├── templates/                          9 templates: saas-dashboard institution-os content-engine fastapi-service telegram-bot
    │   └── <id>/                           marketing-static marketing-next city-portal desktop-electron
    │       ├── template.json               options, profiles, compose list, scaffold zones, themes
    │       ├── files/                      glue only: layouts, pages, config, registries, Dockerfile, railway.json, RUNBOOK
    │       ├── AGENT.md                    under 90 lines: how to add a page, a table, a permission, a job
    │       └── test/                       generator unit tests against fixture modules
    ├── recipes/                            34 recipe documents in 4 packs: hardening/ integrations/ features/ verticals/
    ├── apps/kitchen-sink/                  (catalog-site) Next app rendering every specimens.tsx in every theme and mode; the axe target
    ├── catalog/                            GENERATED static module browser and specimen export (gitignored build output)
    ├── tests/
    │   ├── kit/                            (kit-conformance) kit tests, fixtures/good and fixtures/bad/<check>-*, probe-runner test
    │   ├── contract/                       (kit-conformance) toy app contract test and FREEZE.md
    │   └── e2e/                            (e2e-generated-apps) generate-all, journeys, upgrade rehearsal, Postgres leg
    ├── .verify/                            GENERATED per-module verify receipts (gitignored)
    └── docs/
        ├── portfolio/                      (exists) the survey of the 25 repositories, including _index/secrets-report.md
        ├── synthesis/                      (exists) clusters, proposals, judge verdicts, BACKLOG.md/json, COVERAGE.json,
        │                                   LESSONS-LEDGER.json, DISPOSITION.md, EXTERNALS.json, ENV-OWNERS.json, aliases.seed.json, PLAN-CRITIQUE.md
        ├── PASTE-PROMPT.md                 (foundry-entry) the one-line prompt
        └── COLDSTART.md                    (e2e-generated-apps) advisory cold-start drill record
```

Rules of the layout:

1. **Flat modules.** The CLI finds a module with one path join (`modules/<id>`). Ids are globally unique; the area prefix groups them (`core-`, `db-`, `sec-`, `auth-`, `rbac`, `tenancy-`, `jobs-`, `storage-`, `int-`, `comms-`, `pay-`, `ai-`, `ops-`, `seo-`, `content-`, `design-`, `themes-`, `ui-`, `shell-`, `page-`, `static-`, `electron-`, `dom-`, `vertical-`, `city-`, `py-`, `test-`, `process-`). `CATALOG.md` is the grouped view.
2. **One owner per path.** A unit builder writes only inside its `dest` and the root-level paths listed in its `also_writes` (for example `bin/foundry.mjs`, `pins.json`, `package.json`, `tests/contract/**`). The only files written by more than one actor are generated and written by one actor (section 11.3).
3. **Provenance is outside the copy set.** `docs/` and each module's `PROVENANCE.md` carry repository names and source paths; nothing in `docs/` is read by the CLI at app-creation time.
4. **Foundry's own tests live outside modules** (`tests/`), so module directories contain only what travels.
5. **Python modules** use the same files; code lives under `foundry_kit/<py_name>/` inside the module directory (section 4.7).

---

## 4. Module contract

A module is the unit of reuse, verification and upgrade: one directory under `modules/`, one manifest, one `AGENT.md`, source plus tests that travel with it.

### 4.1 Kinds, layers, naming, versioning

| Field | Values |
|---|---|
| `layer` | `foundation` (pure libraries), `platform` (server capabilities behind ports), `design` (tokens, themes, lint, doctrine), `ui` (React components, shells, page templates, static UI kits), `vertical` (domain bundles with tables and screens), `template` (apps), `tooling`, `process` |
| `kind` | `lib`, `ui`, `theme`, `doctrine`, `tool`, `static`, `py`, `process`, `flutter`, `electron`, `template`, `recipe` |
| `track` | `ts-next`, `node`, `python`, `static`, `electron`, `flutter`, `cross` |
| `install` | `managed` or `owned` (section 6.1) |
| `status` | `draft`, `verified`, `verified-partial`, `verified-offline`, `deprecated` |

Naming: the module `id` is `[a-z][a-z0-9-]*`, equals its directory name and never changes (a rename is a new id plus an `aliases.json` entry). Python modules are prefixed `py-`; their import package is `foundry_kit.<id minus "py-", dashes to underscores>`. Versions are SemVer. `api` is an integer major that changes only when an export is removed or changed incompatibly; `requires` entries are `id@api`. Capability names are dotted lower-case words from the closed vocabulary in `tools/schema/capabilities.json`.

### 4.2 The manifest (`modules/<id>/module.json`)

The manifest is the only machine-read file. Everything the CLI needs to resolve, copy, wire, verify, search and upgrade is in it. Unknown keys are an error. The schema is `tools/schema/module.schema.json` (built by `foundry-schemas`, additive-only after the contract freeze).

| Field | Req | Meaning |
|---|---|---|
| `id`, `title`, `summary` | yes | `summary` is at most 140 characters; search and catalog show it |
| `version`, `api` | yes | SemVer; integer major |
| `layer`, `kind`, `track`, `tier`, `cut` | yes | See 4.1. `tier` is the build tier (A, B, C), `cut` is `core` or `stretch` |
| `install`, `status` | yes | `managed` or `owned`; verification status. A new module is `draft` until `verify --strict` writes `verified` |
| `requires` | yes (may be `[]`) | `id@api` list. The closure is what `add` copies. Must be inside the unit's plan `depends_on` closure |
| `optional` | no | Modules the app may add; reached only through ports or app-side registration, never imported |
| `provides`, `exclusive` | no | Capabilities offered; `exclusive` capabilities allow one provider per app (session manager, tenant scope, email transport) |
| `npm`, `npm_dev`, `pip` | no | Package name to `"pin"`. The exact version comes from `pins.json`; a literal version in a manifest fails C23 |
| `env` | no | Entries `{name, required, secret, min_length, dev_default, doc}`. A secret has `dev_default: null`. This module owns each name; others use `uses_env` |
| `db` | no | `{prefix, tables, schema, migrations}`. The prefix is unique per module and recorded in the registry |
| `exports` | yes | Entry points: `"."` and optional `"./server"`, `"./client"`, `"./next"`, `"./actions"` mapped to files inside the module directory (`src/` for lib, ui and electron modules; the per-kind table in 4.3 gives the others) |
| `routes`, `middleware` | no | Route handler files to expose as generated stubs; middleware chain entries with an order slot (10 request-context, 20 security headers, 30 rate limit, 40 route wall) |
| `ports` | no | `{name, file, contract_test, adapters[]}` for modules wrapping an external system (12 adapter-bearing modules, section 10.3) |
| `contributes` | no | Descriptors for the thin app registries: nav items, permissions, jobs. `add` prints the registry lines; nothing is generated |
| `size_budget` | yes | `{src_lines}`: S 600, M 1,500, L 2,500 |
| `lessons` | yes | `{id, class, severity, rule, test, probe}`. `class` is `defect` or `design`. A defect lesson names a test by file and exact title and cites its invariant id; a security-severity lesson also carries a `probe`; a design lesson names `mapped_to` (an `AGENT.md` anchor, a recipe or a backlog entry) instead of a test |
| `verify` | no | `{needs: [postgres16, chrome, redis], smoke, fast}` so the verifier knows what to start and whether an offline smoke exists |
| `scripts` | no | Module-local commands: name to `node bin/<file>.mjs [args]`. `add` merges them into the app's `package.json` scripts key by key, rewriting the path to `src/foundry/<id>/bin/...`, and never overwrites an existing script of the same name (exit 3 naming both). This is the only way a module gets a command: there are no extra top-level `foundry` subcommands (5.1). |
| `files` | no | `{exclude, scaffold}`. `exclude` always contains `PROVENANCE.md`; `scaffold` lists files copied once into app-owned places (route shims, registries) and tracked as scaffold zone |
| `discover` | yes | `{capabilities[], keywords[], when_to_use, not_for[], suggests[]}`; the closed vocabulary lets `search` match intent without reading code |

The schema (`tools/schema/module.schema.json`, draft 2020-12) in full, minus the closed capability list and the area registry that `foundry-schemas` fills in. It is tested against the example below and against deliberately bad manifests (a security lesson without a probe, a secret with a default, a literal version, an uncited test title, an unknown key, a missing `PROVENANCE.md` exclusion):

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "foundry/module.schema.json",
  "type": "object",
  "additionalProperties": false,
  "required": ["id", "title", "summary", "version", "api", "layer", "kind", "track", "tier", "cut", "install", "status",
               "requires", "exports", "size_budget", "lessons", "discover"],
  "$defs": {
    "idref": { "type": "string", "pattern": "^[a-z][a-z0-9-]*@[1-9][0-9]*$" },
    "capability": { "type": "string", "pattern": "^[a-z][a-z0-9-]*(\\.[a-z][a-z0-9-]*)+$" },
    "probe": { "type": "object", "additionalProperties": false, "required": ["file", "find", "replace"],
               "properties": { "file": { "type": "string" }, "find": { "type": "string", "minLength": 1 }, "replace": { "type": "string" } } }
  },
  "properties": {
    "$schema": { "type": "string" },
    "id": { "type": "string", "pattern": "^[a-z][a-z0-9-]*$" },
    "title": { "type": "string", "minLength": 3 },
    "summary": { "type": "string", "maxLength": 140 },
    "version": { "type": "string", "pattern": "^\\d+\\.\\d+\\.\\d+(-[0-9A-Za-z.-]+)?$" },
    "api": { "type": "integer", "minimum": 1 },
    "layer": { "enum": ["foundation", "platform", "design", "ui", "vertical", "template", "tooling", "process"] },
    "kind": { "enum": ["lib", "ui", "theme", "doctrine", "tool", "static", "py", "process", "flutter", "electron", "template", "recipe"] },
    "track": { "enum": ["ts-next", "node", "python", "static", "electron", "flutter", "cross"] },
    "tier": { "enum": ["A", "B", "C"] },
    "cut": { "enum": ["core", "stretch"] },
    "install": { "enum": ["managed", "owned"] },
    "status": { "enum": ["draft", "verified", "verified-partial", "verified-offline", "deprecated"] },
    "requires": { "type": "array", "items": { "$ref": "#/$defs/idref" }, "uniqueItems": true },
    "optional": { "type": "array", "items": { "$ref": "#/$defs/idref" }, "uniqueItems": true },
    "provides": { "type": "array", "items": { "$ref": "#/$defs/capability" } },
    "exclusive": { "type": "array", "items": { "$ref": "#/$defs/capability" } },
    "npm": { "type": "object", "additionalProperties": { "const": "pin" } },
    "npm_dev": { "type": "object", "additionalProperties": { "const": "pin" } },
    "pip": { "type": "object", "additionalProperties": { "const": "pin" } },
    "env": { "type": "array", "items": {
      "type": "object", "additionalProperties": false, "required": ["name", "required", "secret", "dev_default", "doc"],
      "properties": { "name": { "type": "string", "pattern": "^[A-Z][A-Z0-9_]*$" }, "required": { "type": "boolean" },
                      "secret": { "type": "boolean" }, "min_length": { "type": "integer", "minimum": 1 },
                      "dev_default": { "type": ["string", "null"] }, "doc": { "type": "string" } },
      "if": { "properties": { "secret": { "const": true } } }, "then": { "properties": { "dev_default": { "const": null } } } } },
    "uses_env": { "type": "array", "items": { "type": "string", "pattern": "^[A-Z][A-Z0-9_]*$" } },
    "db": { "type": "object", "additionalProperties": false, "required": ["prefix", "tables", "schema", "migrations"],
            "properties": { "prefix": { "type": "string", "pattern": "^[a-z][a-z0-9]*_$" },
                            "tables": { "type": "array", "items": { "type": "string" } },
                            "schema": { "type": "string" }, "migrations": { "type": "string" } } },
    "exports": { "type": "object", "required": ["."], "propertyNames": { "enum": [".", "./server", "./client", "./next", "./actions"] },
                 "additionalProperties": { "type": "string", "pattern": "^(?!.*\\.\\.)[A-Za-z0-9_./-]+\\.(ts|tsx|mjs|js|css|json|py|dart)$" } },
    "scripts": { "type": "object", "propertyNames": { "pattern": "^[a-z][a-z0-9:-]*$" },
                 "additionalProperties": { "type": "string", "pattern": "^node bin/[A-Za-z0-9_./-]+\\.mjs( .*)?$" } },
    "routes": { "type": "array", "items": { "type": "object", "required": ["path", "file", "methods"], "additionalProperties": false,
                "properties": { "path": { "type": "string" }, "file": { "type": "string" },
                                "methods": { "type": "array", "items": { "enum": ["GET", "POST", "PUT", "PATCH", "DELETE"] } } } } },
    "middleware": { "type": "array", "items": { "type": "object", "required": ["slot", "file", "export"], "additionalProperties": false,
                    "properties": { "slot": { "enum": [10, 20, 30, 40] }, "file": { "type": "string" }, "export": { "type": "string" } } } },
    "ports": { "type": "array", "items": { "type": "object", "required": ["name", "file", "contract_test", "adapters"], "additionalProperties": false,
               "properties": { "name": { "type": "string" }, "file": { "type": "string" }, "contract_test": { "type": "string" },
                               "adapters": { "type": "array", "minItems": 1, "items": { "type": "string" } } } } },
    "contributes": { "type": "object", "propertyNames": { "enum": ["nav", "permissions", "jobs"] }, "additionalProperties": { "type": "array" } },
    "size_budget": { "type": "object", "additionalProperties": false, "required": ["src_lines"],
                     "properties": { "src_lines": { "enum": [600, 1500, 2500] } } },
    "lessons": { "type": "array", "items": { "oneOf": [
      { "type": "object", "additionalProperties": false, "required": ["id", "class", "severity", "rule", "test"],
        "properties": { "id": { "type": "string", "pattern": "^INV-[a-z0-9-]+-[0-9]+$" }, "class": { "const": "defect" },
                        "severity": { "enum": ["security", "correctness", "ux"] }, "rule": { "type": "string" },
                        "test": { "type": "string", "pattern": "^.+::\\[INV-[a-z0-9-]+-[0-9]+\\] .+$" }, "probe": { "$ref": "#/$defs/probe" } },
        "if": { "properties": { "severity": { "const": "security" } } }, "then": { "required": ["probe"] } },
      { "type": "object", "additionalProperties": false, "required": ["id", "class", "severity", "rule", "mapped_to"],
        "properties": { "id": { "type": "string", "pattern": "^INV-[a-z0-9-]+-[0-9]+$" }, "class": { "const": "design" },
                        "severity": { "enum": ["correctness", "ux"] }, "rule": { "type": "string" }, "mapped_to": { "type": "string" } } } ] } },
    "verify": { "type": "object", "additionalProperties": false,
                "properties": { "needs": { "type": "array", "items": { "enum": ["postgres16", "chrome", "redis"] } },
                                "smoke": { "type": "string" }, "fast": { "type": "boolean" } } },
    "files": { "type": "object", "additionalProperties": false,
               "properties": { "exclude": { "type": "array", "items": { "type": "string" }, "contains": { "const": "PROVENANCE.md" } },
                               "scaffold": { "type": "array", "items": { "type": "string" } } } },
    "discover": { "type": "object", "additionalProperties": false, "required": ["capabilities", "keywords", "when_to_use", "not_for"],
                  "properties": { "capabilities": { "type": "array", "items": { "$ref": "#/$defs/capability" } },
                                  "keywords": { "type": "array", "minItems": 1, "items": { "type": "string" } },
                                  "when_to_use": { "type": "string" }, "not_for": { "type": "array", "items": { "type": "string" } },
                                  "suggests": { "type": "array", "items": { "type": "string" } } } }
  }
}
```

A real manifest (the shape every builder follows; field values for versions are the initial ones):

```json
{
  "$schema": "../../tools/schema/module.schema.json",
  "id": "auth-sessions",
  "title": "Hashed server-side sessions",
  "summary": "Hashed server-side sessions with rotation, revocation and a credential reset lifecycle.",
  "version": "0.1.0",
  "api": 1,
  "layer": "platform",
  "kind": "lib",
  "track": "node",
  "tier": "B",
  "cut": "core",
  "install": "managed",
  "status": "draft",
  "requires": ["core-errors@1", "core-config-env@1", "sec-http-guards@1", "auth-credentials@1", "db-client@1"],
  "optional": ["sec-audit-log@1"],
  "provides": ["auth.session", "auth.reset-lifecycle"],
  "exclusive": ["auth.session"],
  "npm": { "drizzle-orm": "pin", "postgres": "pin" },
  "npm_dev": {},
  "env": [
    { "name": "SESSION_SECRET", "required": true, "secret": true, "min_length": 32, "dev_default": null,
      "doc": "Signs the session cookie envelope. No default anywhere; `foundry new` writes a random value to the git-ignored .env.local." }
  ],
  "db": { "prefix": "auth_", "tables": ["auth_sessions", "auth_reset_tokens"], "schema": "src/schema.ts", "migrations": "migrations" },
  "exports": { ".": "src/index.ts", "./server": "src/server.ts", "./next": "src/next.ts" },
  "ports": [
    { "name": "SessionStore", "file": "src/ports.ts", "contract_test": "test/port-contract.ts", "adapters": ["memory", "drizzle"] }
  ],
  "contributes": {
    "jobs": [ { "name": "auth.purge-expired-sessions", "schedule": "17 3 * * *", "export": "purgeExpired" } ]
  },
  "size_budget": { "src_lines": 1500 },
  "lessons": [
    { "id": "INV-auth-sessions-1", "class": "defect", "severity": "security",
      "rule": "The raw session token is never persisted or logged; only its SHA-256 hash is stored.",
      "test": "test/session.test.ts::[INV-auth-sessions-1] stores only the token hash",
      "probe": { "file": "src/manager.ts", "find": "tokenHash: sha256(token)", "replace": "tokenHash: token" } },
    { "id": "INV-auth-sessions-2", "class": "defect", "severity": "security",
      "rule": "A cookie signed with a retired or missing secret is rejected and never silently re-signed.",
      "test": "test/cookie.test.ts::[INV-auth-sessions-2] rejects a cookie signed with a retired secret",
      "probe": { "file": "src/cookie.ts", "find": "if (!verifySignature(value, secret)) return null", "replace": "if (false) return null" } },
    { "id": "INV-auth-sessions-3", "class": "defect", "severity": "security",
      "rule": "Password change and role change rotate the session; revokeAll invalidates every other session of the user in one statement.",
      "test": "test/rotation.test.ts::[INV-auth-sessions-3] revokeAll keeps only the excepted session",
      "probe": { "file": "src/manager.ts", "find": "WHERE user_id = ${userId} AND id <> ${exceptId}", "replace": "WHERE id = ${exceptId}" } },
    { "id": "INV-auth-sessions-4", "class": "design", "severity": "ux",
      "rule": "Touch writes are throttled to one per touch interval so a busy page does not turn every read into a write.",
      "mapped_to": "AGENT.md#gotchas" }
  ],
  "verify": { "needs": ["postgres16"], "smoke": "examples/usage.ts", "fast": true },
  "files": { "exclude": ["PROVENANCE.md"], "scaffold": [] },
  "discover": {
    "capabilities": ["auth.session"],
    "keywords": ["login", "session", "cookie", "logout", "password reset"],
    "when_to_use": "The app has signed-in users and needs server-side sessions that can be revoked.",
    "not_for": ["stateless JWT-only designs", "API keys for machine clients"],
    "suggests": ["rbac", "auth-ui"]
  }
}
```

### 4.3 Required files and the copy set

```
modules/<id>/
  module.json            manifest (copied)
  AGENT.md               for agents; 90 lines or fewer; fixed headings (4.8) (copied)
  PROVENANCE.md          sources, absorbed candidate ids, Ported tests table (NEVER copied)
  CHANGELOG.md           SemVer; entries tagged [security] [fix] [feat] [breaking]; [breaking] carries a MIGRATION: block (copied)
  src/index.ts           public entry (copied)
  src/server.ts src/client.ts src/next.ts src/actions.ts      glue entries, only where framework APIs are needed
  src/env.ts             typed env spec (`envSpec`), the only place env names are read (briefs call it "env.spec")
  src/schema.ts          Drizzle tables, only if the module owns tables
  migrations/NNNN_*.sql  hand-written, append-only, sha256-checksummed by db-migrate
  routes/*.ts            route handler bodies exposed through generated stubs
  specimens.tsx          mandatory for ui modules: every export in every state (4.9)
  examples/usage.ts      the one type-checked usage snippet; doubles as the offline smoke
  test/*.test.ts         travels with the copy; titles cite invariant ids
  test/pg/*.test.ts      real Postgres 16 leg through pg-sandbox (modules with tables)
  test/port-contract.ts  shared contract suite for modules with ports
  fixtures/              synthetic data only
```

The tree above is the `lib` and `ui` shape. Other kinds have their own required files; C02 checks the row for the module's `kind`, and `exports["."]` points at the file in the second column:

| kind | Required files (besides module.json, AGENT.md, PROVENANCE.md, CHANGELOG.md) | `exports["."]` |
|---|---|---|
| `lib`, `electron` | `src/index.ts`, `test/*.test.ts` (`src/env.ts` when the module reads env; `src/schema.ts` and `migrations/` when it owns tables) | `src/index.ts` |
| `ui` | `src/index.ts`, `specimens.tsx`, `test/*.test.tsx` | `src/index.ts` |
| `theme` | `themes/<theme-id>.theme.json` per declared theme, `themes/index.json`, `test/contrast.test.mjs` | `themes/index.json` |
| `doctrine` | `doctrine/*.md`, `rules.json`, `test/*.test.mjs` | `rules.json` |
| `static` | `css/*.css`, `js/*.js`, `specimens.html`, `test/*.test.mjs` | `css/index.css` |
| `py` | `foundry_kit/<py_name>/__init__.py`, `test/test_*.py` | `foundry_kit/<py_name>/__init__.py` |
| `tool` | `bin/*.mjs` or `src/*.mjs`, `test/*.test.mjs`; `scripts` in the manifest when it exposes commands | `src/index.mjs` or the bin file |
| `process` | `templates/**` and `templates/index.json` (the stamp list) | `templates/index.json` |
| `flutter` | `lib/**/*.dart`, `test/golden-strings.test.mjs` | `lib/<id>.dart` |

The copy set is everything except `PROVENANCE.md`. The manifest is copied unchanged because it carries no provenance: `sources`, `absorbs`, lineage and repository names are not manifest fields at all, and `lessons[].rule` text is written without repository names. The check `C13` (hygiene and brand scan on the copy set) fails if a repository name or a source path appears in any copied file; `no-provenance-in-copy-set` is also a kit test. `C24` checks the `PROVENANCE.md` itself (source paths exist, absorbed ids are known, the Ported tests table is complete). `AGENT.md` is copied because an agent working inside the app reads it there.

### 4.4 Layering and import rules

Two independent rules, both mechanical (check C05, driven by `tools/gates/layers.json`).

**Rule L1: direction.** A module may import only modules in its own `requires` closure, and only along the permitted layer directions. Imports between modules are sibling-relative and go through declared `exports`: `import { AppError } from "../core-errors/src"` for the public entry, `"../auth-sessions/src/server"` for a glue entry. A deep import into another module's internals fails. Cycles are impossible by the unit graph and are also rejected.

| Layer | May depend on | Notes |
|---|---|---|
| `foundation` | foundation, design, tooling | pure: no I/O, no framework; time comes in through parameters; randomness only through `crypto` (`Math.random` is banned) |
| `design` | foundation, design | tokens, themes, lint, doctrine, brand assets |
| `platform` | foundation, platform, design | server capabilities behind ports; the only layer that reads env, and only in `src/env.ts` through `core-config-env` |
| `ui` | foundation, design, ui, platform | platform modules reached only from glue entries, or by `import type` in pure entries |
| `vertical` | foundation, platform, ui, design, vertical | domain bundles that own tables and screens |
| `template`, `tooling`, `process` | anything | nothing imports a template; runtime code never imports tooling or process modules |

Layer is checked against the whole plan: the derive step reports any unit whose `depends_on` breaks the table, and five units were re-layered for that reason (`data-csv`, `int-webhooks`, `seo-static-kit`, `dom-client-portal`, `design-theme-runtime`).

**Rule L2: framework surface per file role.** This is what resolves the old contradiction between "no react in module source" and React UI modules.

| File role | `foundation`, `platform`, `design` (non-UI) | `ui` and UI parts of `design` |
|---|---|---|
| Pure entry: `src/index.ts` and everything it imports | no `react`, no `next/*`, no `server-only`, no `node:` I/O in foundation | `react` allowed; never `next/*`, never `server-only`; links go through a `LinkProvider` seam; `import type` from platform modules only |
| Glue entries: `src/server.ts`, `src/client.ts`, `src/next.ts`, `src/actions.ts`, `routes/**` | `next/*` and `server-only` allowed; value imports of platform modules allowed | the same, plus value imports of platform modules (this is how `admin-console` and `auth-ui` reach `rbac` and `auth-sessions`) |
| Tests and `specimens.tsx` | anything the module's own toolchain provides | anything |

Further rules enforced by C05 to C06 and C12: no import of app code (`@/...`); `process.env` is read only in `src/env.ts`; no `console.log` in library code; a `ui` module uses token classes only and never `dark:` variants (modes are data, section 8). Each rule has a deliberately bad fixture and a "sanity count" so a check cannot pass vacuously on an empty scan.

### 4.5 Env, database, routes, ports

* **Env.** Each variable has one owning module inside one app composition; `DATABASE_URL`, `APP_URL`, `APP_ENV` belong to `core-config-env`; others declare `uses_env`. `docs/synthesis/ENV-OWNERS.json` (generated from the plan) is the owner table: the plan's per-unit `env` lists are the names a unit's sources read, and the builder turns every name the table gives to another module into `uses_env`. A Python module may own a name its TypeScript twin also owns (`APP_ENV`, `DATABASE_URL`, `SESSION_SECRET`) because the two never share an app; `PUBLIC_ORIGIN` of the survey is `APP_URL` here. The kit test `env-owners-consistent` checks every manifest against the table. `APP_ENV` (`development|test|staging|production`) is explicit; `NODE_ENV` is never trusted alone (a host forces it to `production` during build). A secret has no default in code: C12 greps for `?? "literal"`, `|| "literal"` and `getenv(x, "literal")` on any declared secret. In production a missing required value, a `CHANGE_ME_*` placeholder, a value on the committed-dev-secret denylist or a value shorter than `min_length` is a boot refusal that names the variable, never the value. Dev conveniences (`AUTH_DISABLED` and its dev identity) live in exactly one place (`auth-bootstrap`; `tools/gates/arch-rules.json` names it as `devBypassHome` and C12 enforces it), are gated by `assertNotProduction()` (which reads `APP_ENV` and platform signals, never `NODE_ENV` alone) and each has a test proving boot fails in production with the flag set. A module that owns a dev-only flag exports `bootProblems(env)` returning variable names; the aggregate boot check in `core-config-env` calls every installed module's hook, so the foundation never needs to know an auth flag. Fixed OTP codes and dummy-login routes are not shipped at all.
* **Database.** Modules own tables through hand-written, append-only SQL under a unique table prefix. `db-migrate` applies every installed module's migrations in dependency order with sha256 checksums, an advisory lock and the ledger insert inside the migration transaction; a destructive migration is refused unless explicitly acknowledged. `drizzle.config.ts` imports a generated filter that excludes module prefixes so `drizzle-kit generate` never touches module tables. Every module with tables has a real-Postgres leg (10.4).
* **Routes.** A module's handlers live in `routes/`; `wire` generates one stub per route (`export * from "@/foundry/<id>/routes/<file>"`) and refuses to overwrite a non-generated file at the same path.
* **Ports.** A module that wraps an external system (sessions store, rate-limit store, queue driver, storage driver, email transport, payment gateway, LLM provider, notification transport) declares a port with an in-memory adapter and a contract suite that every shipped adapter must pass. Customisation of managed modules happens by supplying an adapter, never by editing the module.

### 4.6 Quality bar (definition of done)

A module is done when `foundry verify <id> --strict` exits 0. In order, the checks are (details in section 10):

1. The manifest validates; required files exist; `AGENT.md` has its headings and at most 90 lines.
2. Every lesson is mapped: defect lessons to a test whose title cites the invariant id, security lessons also to a mutation probe, design lessons to a gotcha, recipe or backlog entry.
3. Layering and env rules hold; no secret has a default; no fail-open pattern.
4. `tsc --noEmit` strict (`noUncheckedIndexedAccess`) or `ruff` passes.
5. Tests pass offline with a network guard, deterministically under `TZ=Asia/Kolkata` and `TZ=UTC` in shuffled order, with at least 80 percent line coverage and every export referenced by a test.
6. The module and its closure, copied into a sandbox with the real `src/foundry/` layout, typecheck and pass their tests there (proves independence and catches imports that escape the closure).
7. Tables: migrations build the same schema as `schema.ts` on PGlite and on real Postgres 16 (`verified-partial` if the real leg could not run).
8. Ports: the contract suite passes for every adapter (`verified-offline` for provider adapters checked against fixtures only).
9. Hygiene scans pass on the copy set: no secret shapes, PII, brand or domain residue, no provenance.
10. Source lines are within `size_budget`.
11. UI modules: `specimens.tsx` covers every export, axe (jsdom) passes for every state, overlays have keyboard tests, the token lint passes.
12. `PROVENANCE.md` lists every source test as ported or not portable with a reason.

Status values the verifier writes to the receipt and the registry: `verified` (all of the above, including real-Postgres where required), `verified-partial` (a needed service or toolchain could not run here), `verified-offline` (provider adapters verified against fakes and recorded fixtures only), `draft` (anything else). `deprecated` is set by hand with a replacement id.

### 4.7 Python modules

Python modules follow the same files and the same manifest. Code lives under `modules/py-<name>/foundry_kit/<py_name>/` and tests under `modules/py-<name>/test/`; `foundry_kit` is a PEP 420 namespace package (no `__init__.py` at the namespace level), so several modules contribute to one import root once copied into an app's `foundry_kit/` directory. `pytest` and `ruff` replace `vitest` and `tsc`; the root `conftest.py` puts `modules/py-*/` on `sys.path`. Config is read through the `py-runtime` equivalent of `core-config-env`; the same no-default-for-secrets rule applies, a `py-*` manifest never lists a TypeScript module in `requires` (plan `depends_on` edges from Python units to TypeScript units are build-order only; semantics are shared through JSON fixtures that both runtimes test against, for example `pricing.json` from `ai-gateway`), and C12 has Python patterns (`os.environ.get("X", "literal")`, `os.getenv`).

### 4.8 `AGENT.md`: the contract an agent reads

At most 90 lines, fixed headings in this order, linted by C03:

| Heading | Content |
|---|---|
| Use when | One paragraph and a two-line "if you need X use this" |
| Not for | Near-misses and what to use instead (so an agent does not bend the module) |
| Install | The exact `foundry add <id>` line and the env names it adds |
| Wire | The three-line wiring snippet, registry lines from `contributes`, route stubs generated |
| Gotchas | The lessons that have no mechanical test, plus "do not copy" lines for defects seen in the sources (written without repository names) |
| Verify | The exact commands and what "green" means |

Every export of `src/index.ts` appears under Wire or Gotchas with a one-line signature (lint). Commands shown must exist in `foundry help` (lint).

### 4.9 UI modules and specimens

`specimens.tsx` is mandatory for the `ui` layer (and for design modules that render). It exports a registry of every public component in every state (empty, error, loading, disabled, long text, dense). The kitchen-sink app is generated from these files, so the specimen page cannot rot: a hand-written 2,000-line style guide was one of the surveyed repositories' mistakes. Specimens are also the axe target (jsdom per state; one real-browser pass per theme and mode in the kitchen-sink for contrast, section 8.6).

---
## 5. Composition and the CLI

### 5.1 The CLI

One dependency-free Node 22 program, `bin/foundry.mjs`, split across three tooling units (`foundry-cli-core`, `foundry-cli-apply`, `foundry-cli-lifecycle`) plus `module-verify`. It reads manifests straight from the Foundry checkout (about 200 small JSON files; no index to rebuild before searching), never runs a module's code, never installs packages unless `--install` is passed, and never touches the network. Invocation is `node "$FOUNDRY_HOME/bin/foundry.mjs" <command>`; a shell alias `foundry` is the only shim, and no command creates one. Foundry's home is resolved from `FOUNDRY_HOME`, else from the CLI file's own location; the app's lock never stores an absolute path.

Output rules (token budget for an agent): `search` prints at most 12 lines, `show` at most 80, `plan` at most 40 unless `--full` or `--json`; every command has `--json`; every error prints a stable `FND-Exxx` code, one cause line and one `Fix:` line (`foundry explain FND-E012` prints the long form from `tools/schema/errors.json`).

Exit codes: `0` ok, `1` verification failed, `2` usage error, `3` conflict that needs a human decision, `4` environment problem (Node, git, a missing service).

| Command | What it does |
|---|---|
| `foundry search "rate limit"` | BM25-lite over name, summary, `discover` fields and a synonyms file ("login" matches auth, "payments" matches Razorpay and Stripe, "dark mode" matches theme runtime). Prints `id  layer/track  status  summary`, then `next:`. |
| `foundry show auth-sessions` | Summary, requires closure, env, ports, status, then the module's `AGENT.md` header sections. |
| `foundry plan template:saas-dashboard --option tenancy=app` | Dry run: closure, files, npm packages, env vars, registry lines, migrations, conflicts, warnings. Writes nothing. |
| `foundry new ~/code/acme --template saas-dashboard --theme calm-blue --option profile=saas [--into packages/foundry]` | Scaffold an app (5.4). Writes the lock, `.env.local` with fresh random dev secrets, the `CLAUDE.md` block, the three thin registries; registers the app in the fleet file unless `--no-register`. |
| `foundry add comms-email ui-data-views [--no-tests] [--install] [--dest packages/foundry/src]` | Resolve the closure, copy modules, record hashes and base copies, merge npm deps at the pins, regenerate the five generated files, print next steps. `--no-tests` leaves the modules' test directories out of the copy (they still run in Foundry). `add theme:warm-paper` copies one theme file. |
| `foundry remove <id>` | Refuses while another installed module requires it; deletes the module directory and lock entry; leaves tables, data and migrations alone and says so. |
| `foundry wire [--check]` | Regenerates (or verifies) the five generated files. Idempotent: running it twice produces no diff. |
| `foundry env [--check\|--prod]` | `--check`: every required variable is declared and `.env.example` is current. `--prod`: the exact list of variables still missing for production, per module, with the doc string. |
| `foundry tokens build [--theme x] [--target css\|tailwind\|dart\|json] [--out dir]` | Dependency-free token build; works in any directory (static sites, Flutter). `foundry theme list\|check\|derive <hex>` lives beside it. |
| `foundry status [--ci]` | Per module: `current`, `behind (patch\|minor\|major)`, `SECURITY`, `modified (owned)`, `DRIFT (managed file edited)`. `--ci` exits non-zero on SECURITY or DRIFT. |
| `foundry outdated`, `foundry diff <id>` | Versions and CHANGELOG entries since the installed version; the upstream diff for review. |
| `foundry upgrade <id\|--all> [--dry-run] [--propose] [--security-only] [--major] [--pins]` | Section 6. |
| `foundry accept <id>`, `foundry eject <id>`, `foundry detach <id>`, `foundry backport <id>` | Resolve a merge; convert managed to owned; stop upgrading a module; emit a patch for Foundry from local edits. |
| `foundry fleet status` | One table across every registered app (`~/.config/foundry/apps.json`, local paths only): stale modules and unapplied advisories. |
| `foundry doctor [--ci\|--prod [--url U]]` | App diagnostics: lock integrity, drift, missing env, outdated, open advisories, unused modules, re-implemented capabilities, secrets scan. `--prod`: the first-deploy preflight (5.7). |
| `foundry verify <id\|--all\|--changed\|--app> [--strict] [--fast] [--json]` | In Foundry: the 25 conformance checks (section 10). In an app: `--app` runs lock integrity, drift, env, token lint, contrast gate over the final cascade, typecheck and copied module tests; `--app --fast` is the Stop-hook subset. |
| `foundry install-skills [--print\|--user]` | Prints exactly what would be written to `~/.claude/` and writes nothing; `--user` writes it. Never run implicitly. |
| Builder side: `foundry brief <unit>`, `build-queue`, `new-module <id>`, `index [--check]`, `pins add\|install\|merge`, `explain`, `help` | Section 11. `index` and `pins merge` are run by the integrator only; `pins install <id>` gives a builder a per-module dependency tree (11.3). |

The table is the whole command surface. Commands that survey sketches or unit notes invent (a `foundry-db`, `foundry deploy`, `foundry-audit` or `pnpm create foundry-app` style name) are module-local scripts instead: a module ships `bin/<name>.mjs`, declares it in the manifest `scripts` map (4.2), and `add` wires it as an npm script, for example `npm run db -- migrate|status|verify|seed|reset` (`db-migrate`), `npm run seo:audit` (`seo-kit`), `npm run fonts -- check` (`design-brand-assets`), `npm run design:lint` (`design-lint`), `npm run guard` (`guard-scanners`), `npm run deploy:check -- railway` (`ops-deploy-targets`), `npm run notices` (`app-baseline`). The plan generator rewrites such names in the unit briefs; `foundry help` lists only the table above (a kit test compares them).

Examples (output is illustrative; counts and statuses are placeholders until the build):

```
$ foundry search "rate limit"
sec-rate-limit      platform/node     draft   Fixed-window limiter with trusted-proxy IP, Redis or memory store, per-route budgets
sec-http-guards     platform/node     draft   Input guards, safe redirect, client IP, request validation, cron endpoint guard
next: foundry show sec-rate-limit

$ foundry plan template:saas-dashboard --option billing=razorpay
template saas-dashboard 0.1.0  track ts-next  profile saas
modules: the 55 composed units plus 3 added by billing=razorpay (pay-gateway, int-webhooks, jobs-outbox), then the requires closure
npm +41   env 17 (8 required in production)   migrations 14   conflicts none
hidden options: billing=stripe (pay-billing is not verified-offline yet)
next: foundry new <dir> --template saas-dashboard --option billing=razorpay
```

### 5.2 Dependency resolution

1. Start from the requested ids plus, for `new`, the template's compose list after applying `--option` rules (a profile is an option: `--option profile=gym`).
2. Take the transitive closure over `requires` (`id@api`). An id missing from the registry or at a different `api` major is an error naming both sides. `optional` entries are added only when an option or `--with-optional` asks.
3. Capability check: two modules providing the same `exclusive` capability is an error naming both and the option that chooses one.
4. Topological order with ties broken by id, so every output (wiring, migration order, `.env.example`) is deterministic.
5. Copy the module's copy set, record sha256 per file in the lock, and for owned modules store the pristine copy under `.foundry/base/<id>/` (committed, because it is the merge base).
6. `foundry plan` performs steps 1 to 4 and prints the result; `add` and `new` perform all five.

### 5.3 Discovery data and aliases

`discover` blocks and `tools/schema/synonyms.json` drive `search`. The capability vocabulary is closed (`tools/schema/capabilities.json`, one entry per capability with its default provider and alternates) so an agent can say "I need `rate.limit`" and get one module. `tools/schema/aliases.json` is seeded from `docs/synthesis/aliases.seed.json` with the 16 ids that cluster files use but no candidate defines (`errors-core` to `core-errors`, `ui-primitives` to the UI bundle, `db-postgres` to `db-client`, `rate-limit` to `sec-rate-limit`, and so on). A builder who meets one of them in a brief uses the alias target; the kit test `alias-closure` fails if any `depends_on` id in the clusters resolves to nothing.

### 5.4 What `new` produces, and the five generated files

```
acme/
├── CLAUDE.md                  stack, commands, rules; the Foundry block sits between <!-- foundry:begin --> and <!-- foundry:end -->
├── foundry.lock.json          template, options, modules, per-file sha256, install modes, zones, generated files, pins hash
├── .foundry/base/<id>/        pristine copies of owned modules (committed; NOT source, never edit, excluded from tests)
├── .foundry/proposals/        patches written by `upgrade --propose` for edited scaffold files
├── .env.example               GENERATED: placeholders only (CHANGE_ME_*), grouped by module, required level shown
├── .env.local                 git-ignored; random dev secrets written by `new`
├── package.json               key-level merge: scripts and dependencies added; nothing else rewritten
├── design/themes/*.json       owned copies of the chosen themes (tweak accents in overrides.css)
├── src/foundry/<id>/          the modules (src, test, AGENT.md, module.json)
├── src/foundry/_generated/    env.ts  schema.ts  middleware.ts
├── src/foundry/registry/      nav.ts  permissions.ts  jobs.ts      app-owned thin registries, scaffolded once
├── src/styles/foundry/        tokens.css tailwind-theme.css tokens.json theme-boot.ts contrast-report.md overrides.css  (`npm run tokens`)
├── src/app/                   template glue plus generated route stubs
├── src/db/  drizzle/          app-owned schema, seed, migrations
├── docs/                      ARCHITECTURE.md  DECISIONS.md  PROGRESS.md (memory protocol; includes "Foundry gaps")
├── Dockerfile  railway.json  RUNBOOK.md        from ops-deploy-kit (Railway first-deploy walkthrough)
└── vitest.config.ts  playwright.config.ts  tests/
```

`wire` regenerates exactly these, fully overwritten, each carrying a `GENERATED by foundry wire, do not edit` header and covered by `wire --check`:

| File | Content |
|---|---|
| `src/foundry/_generated/env.ts` | Imports every installed module's `envSpec`; exports `env` and `envProblems` through `core-config-env.composeEnv` (never throws; collects problems) |
| `src/foundry/_generated/schema.ts` | `export * from "../<id>/src/schema"` for each module with tables, plus the table-filter list that keeps `drizzle-kit generate` away from module tables |
| `src/foundry/_generated/middleware.ts` | The ordered chain from the manifests' `middleware[]` slots; `src/middleware.ts` in the template is a six-line file that runs it |
| `src/app/**/route.ts` | One stub per manifest route. The CLI refuses to overwrite a non-generated file at the same path and prints the collision |
| `.env.example` | Built from all `env` entries; placeholders only |

Everything else a module adds lives in its own directory. Navigation items, permissions and scheduled jobs go through the three thin registries (`src/foundry/registry/{nav,permissions,jobs}.ts`): plain TypeScript the app owns, each a list of imports and a two-line array entry that `add` prints; they are scaffolded once and never regenerated, so there are no further generator points to collide on. The lock tracks every scaffolded template file (`template_files`) with its zone so skeleton fixes reach existing apps (6.2).

Shared-file safety: `CLAUDE.md` is never rewritten as a whole (only the marker block); `package.json` is merged key by key (scripts, dependencies, devDependencies, workspaces) and never reformatted; the generated app's default `test` and `typecheck` scripts exclude `src/foundry/**/test` and `.foundry/` so the inner loop stays fast (module tests run in `verify` and in CI).

`foundry.lock.json` (real shape):

```json
{
  "foundry": { "schema": 1, "kit": "0.1.0" },
  "template": { "id": "saas-dashboard", "version": "0.1.0", "options": { "profile": "saas", "tenancy": "app", "billing": "none", "ai": "none" } },
  "dest": "src/foundry",
  "themes": { "calm-blue": { "pack": "themes-core", "sha256": "sha256:5c1e..." } },
  "pins_hash": "sha256:9d02...",
  "modules": {
    "auth-sessions": { "version": "0.1.0", "api": 1, "install": "managed", "added_by": "tpl-saas-dashboard",
                       "files": { "src/index.ts": "sha256:9f2c...", "src/manager.ts": "sha256:41ab..." } },
    "ui-data-views": { "version": "0.1.0", "api": 1, "install": "owned", "added_by": "tpl-saas-dashboard",
                       "files": { "src/index.ts": "sha256:77d0..." } }
  },
  "template_files": { "src/app/layout.tsx": { "sha256": "sha256:0b9e...", "zone": "scaffold" } },
  "generated": { "src/foundry/_generated/env.ts": "sha256:e4f1..." },
  "detached": [],
  "workspaces": {}
}
```

### 5.5 Template manifest (`templates/saas-dashboard/template.json`)

```json
{
  "id": "saas-dashboard", "version": "0.1.0", "track": "ts-next",
  "title": "Multi-user app with admin console (profiles saas and ops)",
  "options": {
    "profile": { "values": ["saas", "ops"], "default": "saas" },
    "tenancy": { "values": ["none", "app", "rls"], "default": "app" },
    "billing": { "values": ["none", "razorpay", "stripe"], "default": "none" },
    "ai":      { "values": ["none", "llm"], "default": "none" }
  },
  "compose": { "always": ["core-config-env", "core-errors", "db-client", "db-migrate", "sec-http-guards", "auth-sessions", "rbac", "admin-console", "shell-app", "..."],
               "when": [
    { "option": "profile=ops",      "remove": ["tenancy-app-scoped", "comms-email", "ui-notices"] },
    { "option": "tenancy=rls",      "add": ["tenancy-rls"], "needs_status": "verified" },
    { "option": "billing=razorpay", "add": ["pay-gateway", "int-webhooks", "jobs-outbox"], "needs_status": "verified-offline" },
    { "option": "billing=stripe",   "add": ["pay-billing"], "needs_status": "verified-offline" },
    { "option": "ai=llm",           "add": ["ai-gateway", "ai-structured-output", "ai-controls"] }
  ] },
  "themes": { "default": "calm-blue", "allowed": ["calm-blue", "signal-ledger", "warm-paper", "clay-arena", "night-grid", "dark-ops", "utility-warm", "turf-paper", "foundry-plain"] },
  "scaffold": ["src/app/**", "src/foundry/registry/*.ts", "next.config.mjs", "Dockerfile", "railway.json", "RUNBOOK.md"],
  "placeholders": ["app_name", "app_slug", "default_theme"]
}
```

Options backed by a unit that is not yet `verified` (or `verified-offline` where the manifest says offline is enough) are hidden by the CLI, so a half-built unit never exposes a broken option; `themes.allowed` is filtered the same way. `...` stands for the full 53-unit compose list in section 9.1.

### 5.6 The missing-capability protocol

When `search` finds nothing, the CLI says so and says what to do. It never suggests the nearest module as a fit.

```
$ foundry search "gantt chart"
no module fits "gantt chart".
nearest capabilities: ui.chart (ui-charts), ui.kanban (ui-motion-kanban, stretch, draft)
Do not bend a near-miss. Build it in the app, then add one line to docs/PROGRESS.md under "Foundry gaps" naming
what you built and where. When a second app needs it, run `foundry backport` and promote it to a module.
```

`doctor` supports this: it flags a module's capability re-implemented in the app (for example a hand-written session table next to `auth-sessions`) with `FND-Exxx` and the module id that already covers it. The promotion rule closes the loop: a backlog candidate becomes a unit only when a second app needs it.

### 5.7 Time to first deploy

```
node "$FOUNDRY_HOME/bin/foundry.mjs" new ~/code/acme --template saas-dashboard --theme calm-blue   # offline, under a minute
cd ~/code/acme && npm install && npm run dev      # PGlite, guarded demo seed, dev mail sink, zero env vars to set
npm run verify                                     # typecheck, unit tests, scans, wire --check, token lint
foundry env --prod                                 # lists exactly the variables still needed for production
foundry doctor --prod --url https://<host>         # preflight after deploy (see below)
railway up                                         # Dockerfile + railway.json + RUNBOOK; preDeploy runs db-migrate
```

`doctor --prod` checks, in order: every required variable present and none a placeholder or on the dev-secret denylist; the driver is the real Postgres driver (not PGlite) and `DATABASE_URL` is set; migrations are applied and checksums match; the scheduler tick is wired (a registered job exists and the cron secret is set); `AUTH_DISABLED` and every dev bypass are off; with `--url`, the health route answers truthfully (200 only when the database is up) and the security headers and CSP nonce are present. The runbook ends with the **morning-after checklist**: read the logs the morning after first deploy and confirm that the first scheduled tick ran, no handler is dead, and no 5xx cluster exists. This exists because the first managed-Postgres deploy of one surveyed app died on a driver path that had never run, and another shipped handlers nothing called.

### 5.8 Conflict avoidance (eight mechanisms)

1. **Namespaced directories**: a module writes only under `src/foundry/<id>/`.
2. **Generated files are the only shared files** (5.4); nobody hand-merges them.
3. **Route collisions** are detected at wire time and reported, never overwritten.
4. **Table prefixes** are unique per module (recorded in the registry); the table filter keeps `drizzle-kit` away from module tables.
5. **Env names** have one owning module; a duplicate declaration with a different spec fails `foundry index`.
6. **npm versions** come only from `pins.json`; a module asking for a different exact version fails verify.
7. **Exclusive capabilities** allow one provider per app.
8. **No module ships global CSS.** Components use token utilities; the static kit prefixes its classes `fd-`.

---

## 6. Upgrade story: how a fix reaches apps that already copied a module

Nothing is published and nothing is installed from a registry, so the upgrade story has to be mechanical and local. It rests on four facts recorded at `add` time: the module version, the install mode, the sha256 of every file as installed, and (for owned modules) a pristine copy under `.foundry/base/<id>/`.

### 6.1 Two install modes

| | Managed | Owned |
|---|---|---|
| Default for | `foundation` and `platform` layers: configuration, errors, ids, money, time, database client and migrations, security guards, rate limits, SSRF and headers, redaction, audit, auth credentials and sessions, RBAC, tenancy, jobs, webhooks, payments, storage, notifications, AI gateway and controls, the Python runtime, security and data modules | `ui`, `design`, `vertical`, `process` layers and tooling modules the app tweaks: components, shells, page templates, themes, doctrine, deploy kit, agent docs |
| Header | Every file starts with `// @foundry-managed` (Python: `# @foundry-managed`) | none |
| Customisation | Through ports, config and app-side adapters. Never by editing the module. | Edit freely |
| `foundry doctor` | Fails if a managed file's hash differs from the lock (`DRIFT`) | Reports `modified` |
| `foundry upgrade` | Overwrites cleanly, including new migrations | Three-way merge against `.foundry/base/<id>/` |
| Escape hatch | `foundry eject <id>` converts to owned; from then on it is merged like any owned module | `foundry detach <id>` stops upgrades entirely (advisories are still shown) |

The manifest's `install` field is authoritative; the defaults above are what the builders set.

### 6.2 Zones and what upgrade does in each

| Zone | What | Edit policy | Upgrade behaviour |
|---|---|---|---|
| `vendor` | `src/foundry/<id>/**`: module code, tests, `AGENT.md` | managed: do not edit. owned: edit freely | Hash equals lock: replaced silently. Edited (owned): three-way merge |
| `scaffold` | Files copied once into app-owned places: route shims, template pages, registries, `middleware.ts`, config, `overrides.css` | edit freely | Untouched: updated silently. Edited: never overwritten; a proposal patch is written to `.foundry/proposals/<id>/` and listed in the report |
| `generated` | `src/foundry/_generated/**`, `.env.example`, generated CSS | never edit | Regenerated every time by `wire` and `tokens build` |
| `detached` | A module the app forked on purpose | edit freely | Skipped; `outdated` still shows its advisories |

### 6.3 How `foundry upgrade <id|--all>` works

1. `outdated` compares the lock to the Foundry manifests and prints versions, the CHANGELOG entries in between, and flags `[security]` and `[breaking]`.
2. The upgrade works in a temporary tree. For each file of the new version it takes `current` (the app's file), `base` (`.foundry/base`) and `theirs` (the new upstream file) and applies the table below. Dependencies upgrade first, in topological order, when the new version raises a `requires` range.
3. New migrations are added and never edited or renumbered; a module that changed an already-released migration fails the kit test, so this cannot happen.
4. The module's copied tests, the app's typecheck and `verify --app` run in the temporary tree; any failure leaves the app untouched and keeps the tree for inspection.
5. Only after success are the files, the lock hashes and the base copies updated.

| Situation | Behaviour |
|---|---|
| Owned file unchanged since install (hash equals lock) | Overwritten with the new upstream file |
| Owned file modified locally and changed upstream | `git merge-file -p current base theirs`. Clean merge: applied. Conflict: standard markers, `UPGRADE-REPORT.md` listing each hunk with the CHANGELOG line, exit code 3, tree unchanged. After resolving, `foundry accept <id>` re-hashes and refreshes the base |
| Owned file modified locally, unchanged upstream | Left alone |
| File added upstream | Added |
| File removed upstream | Removed only if the local file is unmodified; otherwise kept and reported |
| New `api` major | Never auto-applied. The CLI prints the `[breaking]` notes and the `MIGRATION:` block; the app opts in with `--major`. A release may ship `codemods/<from>-to-<to>.mjs` (plain Node text transforms) run before the merge |
| Managed module | Replaced; if the app has a drifted file the CLI refuses and names it (`eject` or revert) |
| No `git` binary | The new version is written to `<file>.foundry-new` with a unified diff |

### 6.4 Supporting mechanisms

* **`status --ci`**: exit non-zero on `SECURITY` (an advisory with `fixed_in` greater than the installed version) or `DRIFT`. A one-line CI or pre-deploy step keeps apps honest; `doctor --ci` additionally fails when an advisory older than 14 days is unapplied.
* **Advisories are offline files.** `foundry index` turns every `[security]` CHANGELOG entry into `advisories/<module>.json` (`{module, fixed_in, severity, summary}`); `status` reads them from the local checkout. No network, no service.
* **`fleet status`** reads `~/.config/foundry/apps.json` (written by `new` and `add`; local paths only) and prints one table across all apps: this answers "I fixed something in Foundry, which apps need it". `upgrade --all --security-only` takes only `[security]` patch releases and is safe to run across the fleet.
* **`backport <id>`**: diffs the app's copy against its base and writes a patch that applies to `modules/<id>/` (paths rewritten from `src/foundry/<id>/`), so a fix made under pressure in an app is promoted instead of forking silently. A session in Foundry applies it, adds the invariant test and the CHANGELOG line, and bumps the patch version.
* **`upgrade --propose`**: for edited scaffold files, writes patches to `.foundry/proposals/` and changes nothing.
* **`upgrade --pins`**: after a pin bump passes the kitchen-sink and template end-to-end tests, apps adopt it by editing only the versions in `package.json`; it prints the diff and never runs install.
* **Themes**: `foundry upgrade theme:calm-blue` regenerates the tokens from the new theme file; app adjustments live in `overrides.css` (scaffold zone) so regeneration never loses them, and `verify --app` runs the contrast gate over the final cascade, so an override that breaks AA is caught at upgrade and at every verify. A token contract bump is a major version of `design-tokens-contract` with a codemod that renames roles in app CSS and component code.

### 6.5 The fix workflow (recorded in the generated `CLAUDE.md`)

A bug found in an app is fixed in Foundry (regression test named after the bug, patch bump, CHANGELOG line tagged `[fix]` or `[security]`, `foundry verify <id> --strict`), then `foundry index` regenerates the advisory, `foundry fleet status` lists the apps behind, and `foundry upgrade <id>` runs in each. If the fix had to be made in the app first, `foundry backport` carries it home. The upgrade rehearsal (10.6) exercises exactly this on a generated app on every release, so the promise is tested, not trusted.

Illustration (hypothetical). A limiter bug is found: IPv6 clients are bucketed by full address, so one /64 can rotate through the budget. In Foundry the fix lands in `sec-rate-limit` with `[INV-sec-rate-limit-5]` and a probe, CHANGELOG `[fix][security] 0.1.1: bucket IPv6 by /64`. App A (unedited, managed module) gets two files replaced and its tests re-run. App B edited `src/limiter.ts` to add a metric (the module is owned there after `eject`): the three-way merge applies the bucketing hunk automatically because the hunks do not overlap; if they did, markers and exit 3 would stop the upgrade with the tree unchanged.

### 6.6 What the story honestly does not promise

Owned UI modules will diverge and need manual `accept` after a conflicting upgrade. Apps not registered in the fleet file are invisible to `fleet status`. Foundry must be present locally (a git checkout; the CLI is the only thing that needs it). An upstream pin bump is never ambient: it happens as an explicit unit of work after the end-to-end tests pass.

---
## 7. Stack tracks

### 7.1 Tracks and their status

| Track | Status | Contents | Evidence from the survey |
|---|---|---|---|
| `ts-next` | First-class. Four e2e-tested templates plus the kitchen-sink | Next 15.5 App Router, React 19, Tailwind v4, Drizzle on Postgres with a PGlite twin, Vitest, Playwright with axe, zod 4, Radix with cva, fontsource, Railway. 44 units | 13 to 14 of the 25 repositories; the strongest assets (auth, tenancy, jobs, UI) are Next/Drizzle |
| `node` | First-class. Framework-free TypeScript usable inside Next, workers and scripts | Security guards, config, errors, money, time, jobs, storage, AI gateway, domain engines. 49 units | 64 of the candidates are framework-free TypeScript |
| `python` | First-class. Two templates | FastAPI service, supervised Telegram bot, SQLite with additive migrations and WAL, hashed sessions and CSRF, LLM kit, backup. 7 units | Several repositories ship Python services and bots; reuse of the bot library and the fake-network harness is high |
| `static` | First-class. Two templates | No-build HTML and CSS on the token CSS, `fd-` classes, SEO/GEO head, JSON-LD, sitemap, robots, `llms.txt`, no-JS forms; Astro for the city portal. 7 units | Six repositories reuse static CSS controls; three reuse a static SEO kit |
| `electron` | Core module and one template | Sandboxed renderer, origin-checked IPC allow-list, no remote content, safeStorage, packaging config. 2 units | One repository, with a clear secure-shell checklist worth keeping |
| `flutter` | Tokens core; widget kit stretch | `tokens build --target dart` emits `tokens.g.dart` and theme factories (core); `flutter-app-kit` (stretch) is verified-offline by golden strings only | One repository (defects documented as a recipe) |
| `cross` | Docs, process and tooling | Agent docs, process pack, recipes, schemas, e2e drivers. 14 units | Process protocols found in several repositories |

### 7.2 Defaults (one answer per concern)

| Concern | Decision | Dropped, and why |
|---|---|---|
| Language | TypeScript strict with `noUncheckedIndexedAccess`; Python 3.13 with ruff and pytest | JavaScript sources are ported, not kept |
| Web framework | Next 15 App Router | Vite SPA kit (second UI runtime with its own auth and routing story); Next 14 and Tailwind v3 presets (stack churn) |
| Data | Drizzle with hand-written SQL migrations; Postgres in production, PGlite in dev and unit tests | Prisma (a second ORM and migration story) |
| Auth | Foundry sessions (`auth-credentials`, `auth-sessions`, `rbac`, `auth-access`): hashed server-side sessions | Auth.js (ties session shape to a library release; a beta line in four surveyed repositories) |
| Queue | Postgres `SKIP LOCKED` queue with a scheduler tick (`jobs-queue`, `jobs-scheduler`, `jobs-outbox`) | BullMQ (needs Redis in production; Redis stays a rate-limit store option only) |
| Validation | zod 4 at every boundary | A separate schema-validation kit |
| UI | Radix primitives with cva and tailwind-merge | Hand-rolled overlays (nine repositories re-implemented them; one shipped 64 without dialog roles) |
| Styling | Tailwind v4 over tokens (`@theme inline`); plain CSS `fd-` classes for static | Tailwind CDN, per-app palettes |
| Fonts | `@fontsource` self-hosted, subsetted | `next/font/google` (needs the network at build; fails offline) |
| Tests | Vitest everywhere with extension-less imports; Playwright with system Chrome and axe | A second test runner |
| Package manager | npm for Foundry and for single-package apps (12 of the surveyed lockfiles); pnpm allowed for monorepos | |
| Deploy | Railway first (Dockerfile, `railway.json`, RUNBOOK) with static-host configs; no Docker daemon is assumed in the build environment | `docker compose` defaults in templates |
| Dates and money | Integer paise and basis points, `Asia/Kolkata` aware helpers, INR lakh/crore display, GST engine | Floating-point money |

Pins: `pins.json` holds one exact version per npm or pip package, seeded by `foundry-schemas` from the survey's external list (377 entries including services and env names; a package with no resolvable exact version is listed in `tools/schema/PINS-TODO.md`, never guessed). Builders never write it; a builder that needs a new package writes `modules/<id>/PINS-REQUEST.json`; the integrator merges (`foundry pins merge`). A literal version in a manifest, or a `^`/`~` range anywhere, fails C23. Bumps are explicit units of work validated by the kitchen-sink and template end-to-end tests, then adopted by apps with `upgrade --pins`.

### 7.3 Minimum committed set per stack

Core (built unconditionally; no core unit depends on a stretch unit, enforced by the derive script and a kit test):

| Stack | Core units | Template |
|---|---|---|
| Next, app | Everything in section 9.1 for `saas-dashboard`, plus the institution, content-engine and marketing groups | `saas-dashboard`, `institution-os`, `content-engine`, `marketing-next` |
| Python | `py-runtime`, `py-security`, `py-data`, `py-telegram`, `py-llm-kit`, `ops-deploy-targets`, `toolchain-root` (fake-network harness) | `fastapi-service`, `telegram-bot` |
| Static | `static-ui-kit`, `seo-static-kit`, `themes-marketing`, `design-tokens-build`, `design-base-css`, `city-portal-kit` | `marketing-static`, `city-portal` |
| Desktop | `electron-shell` | `desktop-electron` |
| Mobile | `design-tokens-build` (Dart target) | none; `flutter-app-kit` is stretch |

Stretch (built only after the core is green, in this order of expected value): `ops-observability`, `themes-expressive`, `ui-motion-kanban`, `shell-pwa`, `flutter-app-kit`. Each still meets the same quality bar and is exercised by the install-all driver.

### 7.4 Python layout

`foundry_kit/` is a PEP 420 namespace package: `modules/py-security/foundry_kit/security/`, `modules/py-data/foundry_kit/data/` and so on. Copied into an app they merge into one `foundry_kit/` tree. Deploy configuration (Dockerfile, systemd unit, Railway) comes from `ops-deploy-targets`. The fake-network harness (a four-layer guard that makes any real socket a test failure) is part of `toolchain-root` and used by every Python module and the bot template.

### 7.5 Monorepos

Three surveyed repositories use pnpm/turbo layouts (`core`, `db`, `ui`, `worker` packages). Foundry supports the shape without a second mechanism:

* `foundry add --dest packages/foundry/src` (and `new --into packages/foundry`) copies modules into a shared workspace package. Sibling-relative imports keep working unchanged; the CLI writes a `package.json` `exports` map (`"./*": "./src/*/src/index.ts"` and the glue entries) so apps import `@acme/foundry/<id>` without a path alias.
* The lock's `workspaces` map records one install root per workspace (`dest`, modules, hashes), so `status`, `upgrade` and `doctor` operate on the whole repository from its root.
* The end-to-end driver has a monorepo leg (`tests/e2e/monorepo.test.mjs`): modules generated into `packages/foundry/src` of a fixture workspace with a web app and a worker; `wire --check`, `status` and typecheck of both apps must pass.
* pnpm is allowed in monorepos; the pins file and the lock are unaffected.

---

## 8. Design system

The design system is first-class: tokens are one contract, themes are data, primitives are accessible by construction, patterns and page templates are modules, doctrine is executable, and the catalog is generated from the modules so it cannot rot. It is built by 11 `design` and 25 `ui` units (plus templates that use them).

### 8.1 Layers

| Layer | Content | Units |
|---|---|---|
| L0 tokens | Contract (roles, scales, contrast pairs, reference theme), colour science, token build and contrast gate, accessible base CSS and motion tokens, theme runtime, dataviz palette and tenant accent, fonts and brand assets | `design-tokens-contract`, `design-color-science`, `design-tokens-build`, `design-base-css`, `design-theme-runtime`, `design-dataviz-palette`, `design-brand-assets` |
| Themes | Authored language packs | `themes-core`, `themes-ops`, `themes-marketing`, `themes-expressive` (stretch); `foundry-plain` baseline lives in the contract |
| L1 primitives | React 19 base (`cn`, link seam, a11y kit, live regions, focus return, roving tabindex); buttons, tones, status vocabulary, avatars, icons; form fields wired to `aria-*`, form controls and specialised inputs; empty, error and toast states; overlays on Radix, date and time pickers | `ui-scaffold`, `ui-atoms`, `ui-forms`, `ui-feedback`, `ui-overlays`, `ui-notices` |
| L2 patterns | Navigation registry, surfaces, tabs, pagination, breadcrumbs, timeline; data table and URL-driven filters; command palette and shortcut registry; wizard, line-item and public intake forms; chart maths, frame, stat tile and micro charts; accessible SVG charts with table twins; app shell (sidebar, top bar, page frame, route-state pages); public shell; admin console; auth screens | `ui-layout-nav`, `ui-data-views`, `ui-command`, `ui-form-flows`, `ui-dataviz-core`, `ui-charts`, `shell-app`, `shell-public`, `admin-console`, `auth-ui` |
| L3 page templates | List, detail and settings pages; dashboard, report parts and onboarding; marketing sections; markdown blog and legal pages; the specimen route | `page-templates-core`, `page-dashboards`, `marketing-ui`, `content-blog`, `design-theme-runtime` |
| Static | The same tokens for no-build sites: `fd-` classes, vanilla overlay and toast, SEO head and forms | `static-ui-kit`, `seo-static-kit` |
| L4 app templates | Whole apps | `templates/*` (section 9) |
| Stretch | Safe motion and kanban; PWA; Flutter kit | `ui-motion-kanban`, `shell-pwa`, `flutter-app-kit` |

### 8.2 The token contract

`design-tokens-contract` (Tier A, so every UI and theme unit builds against a frozen contract) holds one machine-readable contract, version 1: a closed list of roles that every theme must define in every mode it declares. The schema rejects an incomplete theme.

| Group | Roles (about 60 colour roles) |
|---|---|
| Surface | `canvas`, `surface-1`, `surface-2`, `surface-3`, `surface-sunken`, `surface-inverse`, `on-inverse`, `scrim` |
| Ink | `ink-1` (body, 7:1), `ink-2` (secondary, 4.5:1), `ink-3` (metadata, 4.5:1), `ink-4` (disabled or decorative only) |
| Line | `line-1` (hairline), `line-2` (structural), `line-3` (control edge, 3:1), `line-ink`, `ring` (focus, 3:1) |
| Signal (the one action colour) | `signal`, `signal-hover`, `signal-press`, `signal-edge`, `on-signal`, `signal-ink`, `signal-wash` |
| State: `positive`, `caution`, `critical`, `info` | each has `<tone>` (text step), `<tone>-mark` (glyphs and bars, 3:1), `<tone>-wash`, `<tone>-line`; plus `on-state`. A state is never colour alone: a glyph and a word accompany it |
| Dataviz | `viz-1` to `viz-8` (fixed slot order), `viz-seq-1..4`, `viz-div-neg/mid/pos`, `viz-grid`, `viz-axis`, `viz-context-1/2` |

Scales (also in the contract): `space` (fluid `3xs` to `3xl`), `type` (fluid steps `-2` to `5` plus `display-l/xl`, with three font roles `ui`, `display`, `mono`), `radius` (sm, md, lg, pill, plus `control`, `card`, `overlay`), `shadow` (none-in-flow, 1, 2, 3, overlay), `density` (`row-h`, `ctl-h`, `cell-x` for compact, default, comfortable), `motion` (durations fast, base, slow; easings standard, emphasis; the reduced-motion contract), `z` (base, sticky, overlay, modal, toast), `breakpoint`. These fill the gaps the survey named: spacing, z-index and breakpoints had no source.

Two data tables ride on the contract:

* `pairs`: about 40 rows `[foreground, background, minimum, purpose]`: ink on every surface, `on-signal` on `signal`, state text on its wash, `line-3` and `ring` at 3:1 on canvas and on fields, viz marks at 3:1, plus the two historic regressions as named rows (an orange used in dataviz that failed against a surface, and a focus ring hidden by layer order).
* `vizRules`: minimum perceptual distance between viz slots (CIEDE2000) under colour-vision-deficiency simulation, a fixed slot order, and "no more than N series without direct labels".

Format: DTCG-flavoured JSON (`$value`, `$type`, aliases) with an alias resolver that has a depth guard (depth over 8 is a typed error) and slug-collision protection. A theme file (excerpt; values are the authored ones from the surveyed language, hex shown for light mode only):

```json
{
  "$schema": "../../tools/schema/theme.schema.json",
  "id": "signal-ledger", "contract": 1, "kind": "app", "status": "gated",
  "modes": { "light": { "default": true }, "dark": {} },
  "language": {
    "personality": ["swiss precision", "warm paper", "one signal colour"],
    "visitorMode": "operate", "dials": { "variance": 2, "motion": 2, "density": 7 },
    "forbidden": ["gradient-text", "glass-blur", "emoji-icons", "in-flow-shadows"],
    "fonts": { "ui": "Archivo", "display": "Archivo", "mono": "IBM Plex Mono" },
    "fontsource": ["@fontsource-variable/archivo", "@fontsource/ibm-plex-mono"]
  },
  "color": {
    "canvas":   { "light": "#f7f7f4", "dark": "#111110" },
    "surface-1": { "light": "#ffffff", "dark": "#191918" },
    "ink-1":    { "light": "#0e0e0d", "dark": "#edede8" },
    "ink-2":    { "light": "#45443f", "dark": "#b9b8af" },
    "ink-3":    { "light": "#64635c", "dark": "#8f8e86" },
    "line-1":   { "light": "#e4e3dd", "dark": "#252523" },
    "signal":   { "light": "#ff4f00", "dark": "#ff5a1f" },
    "on-signal": { "light": "#0e0e0d", "dark": "#0e0e0d" }
  },
  "scale": { "radius": { "control": "2px", "card": "2px", "overlay": "4px" }, "density": { "compact": 28, "default": 32, "comfortable": 40 } },
  "overrides": { "doctrine_exceptions": [] }
}
```

(The excerpt lists 8 of the roughly 60 roles; a real file defines all of them in every declared mode and the schema enforces that.) Values may be hex, `rgb()`, `hsl()` or `oklch()`; the build converts. A light-only theme declares `"modes": {"light": {"default": true, "forced": true}}`; the runtime never offers dark and the contrast gate runs for light only. `status: gated` means the theme passed the pair gate in every declared mode and the colour-vision check on its viz slots; `draft` themes are hidden from `theme list` by default.

### 8.3 The theme set (26 authored)

Surveyed languages are authored by hand, with the measured contrast failures fixed (a muted ink at 3.97:1, a dark-mode muted ink, a muted and a gold in another language, a kicker pink); the palette solver in `design-color-science` is used only to derive new themes (`foundry theme derive <hex>`) and its output still has to pass the gate. Ids are neutral; product names and logos are not carried; origins are recorded in each pack's `PROVENANCE.md`.

| Pack (unit) | Theme ids | Origin language (provenance only) | Modes |
|---|---|---|---|
| `design-tokens-contract` | `foundry-plain` | neutral reference | light, dark |
| `themes-core` (core, split seam after the first two) | `signal-ledger` | Swiss-precision ledger language: warm paper, one ruled plane, international-orange signal with ink text on it, hairlines, 2px radii | light, dark (stepped, not inverted) |
| | `calm-blue` (default) | institutional calm: OKLCH neutrals, blue brand, 3px opaque focus ring | light, dark |
| | `warm-paper` | warm OKLCH paper and darkroom, saffron flare, teal signal for data and links only | dark default, light |
| | `clay-arena` | slate paper, one blue accent, scoped landing set; axe-checked in both modes in its source | light, dark |
| `themes-ops` | `night-grid` | developer-tool language: near-black with a sodium accent, blueprint-paper light, optional chamfered panels, motion modes | dark default, light |
| | `dark-ops` | monitoring language: near-black ramp, four status pairs | dark default, light |
| | `utility-warm` | outdoor, glare-proof: warm canvas, cobalt, amber reserved for uncertainty, large-type mode | light only |
| | `turf-paper` | editorial sporting: serif display on warm paper, gold only for premium, deep pine dark | light, dark |
| `themes-marketing` (static, plain CSS) | `alabaster-gold`, `khadi-terracotta`, `dark-premium-aubergine`, `dark-premium-slate-gold`, `dark-premium-lime`, `ops-dark`, `workshop-blue`, `cyber-glass`, `event-navy`, `quiet-luxury` | the ten surveyed marketing families; each carries personality, visitor mode, dials and a forbidden list; the 12 site and 10 deck design-language personalities ship as data | per family |
| `themes-expressive` (stretch) | `violet-night`, `warm-stone`, `brisk-brutal`, `brand-not-beige`, `glass-night` (light mode built properly instead of `!important` remaps), `ember`, `rust-gold` | the seven expressive product languages | per theme |

Not promoted (recorded in the pack READMEs and the backlog): a crimson language with two divergent token sets and light failures, a violet-on-navy language kept as the Flutter reference, a slate language whose HSL variables were never used. A theme is about 120 lines of data; any of them can be authored in an hour when a real app needs it.

Choosing: `design-doctrine` ships a decision procedure from product mode to theme (dense ops and finance to `signal-ledger` or `dark-ops`; calm institutional to `calm-blue`; creative tools to `warm-paper`; developer tools to `night-grid`; outdoor field use to `utility-warm`; editorial and sports to `turf-paper`), which fills the "no decision procedure" gap the survey named.

### 8.4 Generation pipeline (`foundry tokens build`, zero dependencies)

| Output (in `src/styles/foundry/`) | Consumer |
|---|---|
| `tokens.css` | `:root` and `[data-theme="<id>"][data-mode="light\|dark"]` blocks with `color-scheme`. Two orthogonal attributes on `<html>`; any subtree can force a mode |
| `tailwind-theme.css` | Tailwind v4 `@theme inline { --color-canvas: var(--canvas); ... }` plus `@custom-variant dark ([data-mode="dark"] &)`; also a shadcn alias block |
| `tokens.json` (and a hex module) | Resolved flat values for email (`comms-email`), PDF (`doc-pdf`), OG images and the PWA manifest and theme-color |
| `tokens.g.dart` (`--target dart`) | `AppTokens` consts, `ThemeData` factories and a `ThemeExtension` for state and viz colours; Flutter apps copy it to `lib/theme/` |
| `theme-boot.ts` | The 1.2 KB pre-paint inline script (storage key, default theme, `meta theme-color` sync), CSP-nonce aware, tested in a sandbox with throwing storage |
| `contrast-report.md` | Every pair, both modes, ratio and pass or fail; committed so reviews can read it |
| `fonts.css` | Imports for the theme's pinned `@fontsource` packages (offline) |
| `overrides.css` | App-owned adjustments (scaffold zone); preserved across upgrades; part of the gated cascade |
| DTCG JSON, Tailwind v3 preset | Interchange and legacy migration only; no Foundry module targets Tailwind 3 |

Who gets tokens: Next apps import `tokens.css` and `tailwind-theme.css` in `globals.css` and inline `theme-boot` in the root layout; static sites run `foundry tokens build --target css --out public/css/` and link the same variables through `static-ui-kit`; Flutter uses `--target dart` (gate: golden-string test on the generated file for every theme; `dart analyze` only when the SDK is present, so the Flutter path is `verified-offline`); email, PDF and OG use `tokens.json`; per-tenant accent uses `applyAccent(hex)` (bisection solver, AA guaranteed in both modes, accent only: density, radius and font are theme-level).

### 8.5 Doctrine, lint, catalog

* **Doctrine** (`design-doctrine`, a `cross` unit): principles, the anti-slop table, the review checklist, visitor modes, dials, a design brief template, the theme decision procedure, and an executable `rules.json` (`{id, rule, why, severity, check: lint|axe|e2e|review}`). Recorded contradictions (one source bans a typeface another theme uses; one bans cream with terracotta that a marketing family ships) are resolved by data, not prose: a theme declares `doctrine_exceptions: [{rule, reason}]` and the specimen page prints them.
* **Lint** (`design-lint`, a `tooling` module installed in apps): `rules.json`-driven; fails app code on raw hex and `rgb()` literals, Tailwind palette classes, unknown token variables, arbitrary pixel font sizes outside an allowlist, `outline-none` without a ring and `dark:` in a ui module; a copy lint flags banned phrases and AI tells. It runs in `npm run verify` from the first commit. Calibration test: it must find thousands of findings on a fixture shaped like one surveyed app that had 7,537 raw palette classes and no semantic tokens, and near zero on a tokenised fixture.
* **Catalog** (`catalog-site`, built by the integrator, offline): (1) `catalog/index.html`, a self-contained module browser built from `registry.json` (search, filter by layer, track, area and status; requires graph; env table; `AGENT.md` excerpt; theme swatches); (2) the `apps/kitchen-sink` Next app whose component pages are generated from every `specimens.tsx`, rendering every state in every theme and mode with a switcher. It doubles as the axe target. `foundry index` regenerates both; `npm run catalog:serve` opens it on localhost. Nothing is hosted.

### 8.6 How contrast and accessibility are proven (and what is not)

| Claim | Proof |
|---|---|
| Every text and control pair meets its ratio in every declared mode | The data-driven `pairs` gate over the resolved theme (and, in apps, over the final cascade including `overrides.css`) |
| Chart series are distinguishable | `vizRules` under colour-vision-deficiency simulation; every chart has a table twin and spoken summary |
| Components are accessible | Per-module jsdom axe for every specimen state; keyboard tests for overlays, tabs, menus, palette; names, roles and focus return asserted |
| Rendered colour is right | One real-browser axe pass per theme and mode in the kitchen-sink (`tools/catalog/axe-tour.mjs`, system Chrome through `FOUNDRY_CHROME`). jsdom axe cannot check colour contrast, so it is not claimed to |
| Taste | Not proven. Specimens, the doctrine checklist and a human `reviewed` flag exist for it; the gate guarantees legibility, not beauty |

---
## 9. Templates and recipes

### 9.1 Templates (first-class, end-to-end tested)

Nine templates, all core. A template is data plus glue: `template.json` (options, profiles, compose list, scaffold zones, allowed themes), `files/` (layouts, pages, config, thin registries, deploy files), an `AGENT.md` under 90 lines, and generator tests against fixture modules. Templates depend only on core units. Every template is generated and exercised by `e2e-generated-apps` (section 10.6).

**`saas-dashboard`** (unit `tpl-saas-dashboard`, track ts-next). Next 15 with React 19, Tailwind v4, Drizzle on Postgres, sign-in, RBAC, admin console, app shell, list, detail, settings and dashboard pages, jobs, uploads, CSV, themes, all five generated files, agent docs and local verification. It is the P0 closure: every unit it composes is P0. Profiles: `saas` (adds tenancy, email and the notification centre) and `ops` (single-tenant with an operator console; removes `tenancy-app-scoped`, `comms-email` and `ui-notices`). Options: `tenancy` none, app or rls (rls requires `tenancy-rls` verified), `billing` none, razorpay or stripe, `ai` none or llm. Composes (55 units): `core-config-env`, `core-errors`, `core-observability`, `core-ids-utils`, `core-money`, `core-time`, `db-client`, `db-migrate`, `test-vitest-pglite`, `ui-scaffold`, `design-tokens-contract`, `design-tokens-build`, `design-base-css`, `design-theme-runtime`, `themes-core`, `design-brand-assets`, `design-lint`, `design-doctrine`, `sec-http-guards`, `sec-rate-limit`, `sec-headers-ssrf`, `sec-audit-log`, `ops-runtime`, `db-integrity`, `auth-credentials`, `auth-sessions`, `rbac`, `admin-console`, `auth-ui`, `jobs-queue`, `jobs-scheduler`, `storage-kit`, `data-csv`, `ui-forms`, `server-actions`, `ui-feedback`, `ui-overlays`, `ui-layout-nav`, `ui-data-views`, `ui-command`, `ui-form-flows`, `ui-dataviz-core`, `ui-charts`, `shell-app`, `page-templates-core`, `page-dashboards`, `agent-docs-kit`, `release-gates`, `test-browser`, `ops-deploy-kit`, `tenancy-app-scoped`, `comms-email`, `ui-notices`, `auth-bootstrap`, `app-baseline`.

**`institution-os`** (unit `tpl-institution-os`, ts-next). Extends `saas-dashboard`: people and guardians, enrolments and memberships, fee plans and receipts, attendance with QR check-in, class booking with waitlist, approvals, payments through Razorpay and WhatsApp reminders. Profiles `generic`, `school`, `gym` are data packs (labels, seed rows, terminology), not code; seed data and copy are generic and scanned. Adds: `dom-membership`, `dom-booking`, `dom-workflow`, `vertical-institution-os`, `pay-gateway`, `comms-notify`, `doc-pdf`, `int-webhooks`.

**`content-engine`** (unit `tpl-content-engine`, ts-next). Extends `saas-dashboard`: brand workspaces, a content calendar with two approval gates, AI drafts through the gateway with a kill switch and a spend cap, a human review queue and exactly-once publish with an `UNCONFIRMED` state. Adds: `vertical-content-engine`, `ai-gateway`, `ai-structured-output`, `ai-controls`, `ai-eval-review`, `comms-notify`, `jobs-outbox`, `int-webhooks`.

**`fastapi-service`** (unit `tpl-fastapi-service`, python). FastAPI service on the Python runtime: safe-boot preflight with truthful health, JSON logs with redaction, hashed sessions and CSRF, throttling, SQLite with additive migrations and WAL, pytest with the fake-network harness, Dockerfile and Railway or systemd config. Composes: `py-runtime`, `py-security`, `py-data`, `ops-deploy-targets`, `agent-docs-kit`, `toolchain-root`.

**`telegram-bot`** (unit `tpl-telegram-bot`, python). Supervised polling loop, fail-closed allow-list and request-and-approve access, retrying notifier, SQLite state, backup, optional LLM extraction; profile `approvals` (expense and request approvals with audit; the approval rules live in one service, never per entry point). Composes: `py-runtime`, `py-security`, `py-data`, `py-telegram`, `py-llm-kit`, `ops-deploy-targets`, `agent-docs-kit`, `toolchain-root`.

**`marketing-static`** (unit `tpl-marketing-static`, static). No-build site on the token CSS with a marketing theme family, SEO and GEO head, JSON-LD, sitemap, robots, `llms.txt`, a no-JS lead form that works with the host's form handling, and static-host deploy config. Composes: `design-tokens-contract`, `design-tokens-build`, `design-base-css`, `themes-marketing`, `static-ui-kit`, `seo-static-kit`, `ops-deploy-targets`, `agent-docs-kit`, `design-lint`.

**`marketing-next`** (unit `tpl-marketing-next`, ts-next; absorbs the public-site template). Next marketing site: marketing shell and sections, markdown blog, legal pages, SEO head and structured data, public lead forms with honeypot, consent notice, theme runtime. Composes: `marketing-ui`, `seo-kit`, `content-blog`, `ui-notices`, `ui-form-flows`, `design-theme-runtime`, `themes-marketing`, `design-brand-assets`, `ui-scaffold`, `design-tokens-contract`, `design-tokens-build`, `design-base-css`, `core-config-env`, `core-errors`, `core-observability`, `sec-http-guards`, `sec-headers-ssrf`, `sec-rate-limit`, `ops-runtime`, `comms-email`, `agent-docs-kit`, `test-browser`, `ops-deploy-kit`, `design-lint`.

**`city-portal`** (unit `tpl-city-portal`, static). Data-pack-driven multi-tenant editorial portal on Astro with a pack scaffolder and validator, SEO and GEO head, a preview versus live `noindex` gate and static-host deploy config. Astro is pinned in `pins.json`; if its packages cannot be resolved offline the template is `verified-partial`. Composes: `city-portal-kit`, `seo-static-kit`, `static-ui-kit`, `themes-marketing`, `design-tokens-build`, `design-base-css`, `ops-deploy-targets`, `agent-docs-kit`.

**`desktop-electron`** (unit `tpl-desktop-electron`, electron). Hardened Electron shell with a React renderer on the design system: sandboxed renderer, origin-checked IPC allow-list, no remote content, `safeStorage`, offline-first local store, packaging config. There is no Electron binary in the build environment, so the template is verified by a static security-config test and a headless renderer build; the packaged smoke is `verified-partial`. Composes: `electron-shell`, `ui-scaffold`, `design-tokens-contract`, `design-tokens-build`, `design-base-css`, `design-theme-runtime`, `themes-core`, `ui-forms`, `ui-feedback`, `ui-layout-nav`, `shell-app`, `core-config-env`, `core-errors`, `core-observability`, `agent-docs-kit`.

Every template also composes `app-baseline` (README, LICENSE placeholder, `.gitignore`, `.editorconfig`, `.nvmrc`, pre-commit hook, `npm run notices`). Every template ships the Railway first-deploy path (Dockerfile, `railway.json`, RUNBOOK, `preDeploy` migration) or a static-host config, and stamps `PROGRESS.md`, `ARCHITECTURE.md` and `DECISIONS.md` into the app by default (the lite protocol from `agent-docs-kit`). Template options replace what would otherwise be five more templates: one template with four options is one end-to-end matrix and one thing to maintain.

### 9.2 Recipes (documents, 34 in four packs)

A recipe is a short document (at most 150 lines) with: fits when, compose (template plus options plus module ids and the exact `foundry add` line), a domain sketch (tables, workflows), pitfalls, what it does not cover, and the **promotion rule**: when a second app needs the same domain code, extract it as a module with `foundry new-module` instead of copying it a second time. Recipes carry the knowledge of the 208 backlog candidates and the reference-only repositories without carrying their code. Three recipes are journey-tested by the end-to-end driver against fakes (`add-razorpay-payments`, `add-inbound-webhook`, `add-llm-feature`); the others are reviewed documents.

| Pack (unit, dest) | Recipes | Composes |
|---|---|---|
| Hardening and deploy (`recipes-hardening-deploy`, `recipes/hardening`) | `production-checklist`, `morning-after-checklist`, `deploy-railway`, `deploy-static-host`, `backup-and-restore-drill`, `secrets-and-env-hygiene`, `incident-fail-open-defaults`, `incident-unattended-destructive-migration`, `rate-limit-tuning` | `ops-runtime`, `ops-deploy-kit`, `ops-deploy-targets`, `sec-rate-limit`, `sec-http-guards`, `sec-headers-ssrf`, `db-migrate`, `core-config-env`, `release-gates` |
| Integrations (`recipes-integrations`, `recipes/integrations`) | `add-razorpay-payments` (three-path idempotent fulfilment, signed webhooks, RFC-style test vectors, live checklist), `add-stripe-billing`, `add-whatsapp`, `add-email-provider`, `add-llm-feature` (gateway, kill switch, spend cap), `add-inbound-webhook`, `add-object-storage`, `unbuilt-integrations-index` (passkeys, MCP, Google Workspace, calendars, e-sign and the rest, each with its lessons) | `pay-gateway`, `pay-billing`, `comms-email`, `comms-notify`, `ai-gateway`, `ai-controls`, `int-webhooks`, `storage-kit` |
| App features (`recipes-app-features`, `recipes/features`) | `add-tenant-scoped-search`, `add-soft-delete`, `add-demo-mode`, `add-i18n`, `add-printable-documents`, `add-offline-mode`, `add-import-wizard`, `add-kanban-board`, `add-new-module-to-foundry` (the promotion rule in practice) | `db-integrity`, `ui-forms`, `ui-form-flows`, `ui-data-views`, `data-csv`, `doc-pdf`, `ui-notices`, `process-pack`, `foundry-cli-lifecycle` |
| Verticals and references (`recipes-verticals`, `recipes/verticals`) | `vertical-events-ticketing` (reservable inventory with lock order, QR, door-scan queue), `vertical-reservable-inventory`, `reference-clinic-management`, `reference-rolo`, `reference-expense-flow`, `reference-cc`, `reference-mrko`, `new-vertical-from-modules` | `vertical-institution-os`, `dom-booking`, `dom-membership`, `dom-workflow`, `dom-client-portal`, `dom-crm-tasks` |

The `reference-*` recipes are "defects not to copy" lists: for example the clinic reference lists slot and stock races, fake seeded reviews and overlays without dialog roles; the Flutter reference lists a mock-success fallback in the API client and a half-applied light mode; the expense-approvals reference lists an approval bypass and an XSS in a dashboard; the agency references list a debug endpoint that echoes configuration. Each defect names the module that does it correctly.

### 9.3 Process units

`agent-docs-kit` (Tier A) is stamped into every app by default: `CLAUDE.md` and `AGENTS.md` templates with parameters instead of hard-coded values, the memory protocol files (`PROGRESS.md`, `ARCHITECTURE.md`, `DECISIONS.md`), a settings baseline with the fast-subset Stop hook, and a skills lockfile. `process-pack` ships the parallel-agent playbook (task briefs and file ownership), the audit protocol, a PRD template with requirement ids, module docs and change-request, SOP, runbook and playbook templates. `release-gates` (Tier A, an installable tooling module independent of the deploy kit) runs `foundry verify --all` as the release gate (never stops at the first failure, retries once, reports pass, fail or flaky) plus fresh-clone integrity and protocol-file checks. `adr-trace-kit` (Tier B) adds decision records (`new`, `lint`, `supersede`) and the requirements-to-test trace; `app-baseline` stamps the files every app needs before its first commit. No template contains a blanket "run everything without asking" permission line and no hard-coded commit trailer or session URL: trailer text is a parameter.

---

## 10. Verification

### 10.1 What every module must pass (`foundry verify <id> --strict`)

25 checks, implemented as plain Node scripts: the static group (C01-C06, C11-C14, C17, C19, C23, C24: they only read files) in `tools/gates/checks` (unit `module-verify`, with the engine, receipts and `--changed`) and the runtime group (C07-C10, C15, C16, C18, C20-C22, C25: they execute code) in `tools/gates-runtime/checks` (unit `module-verify-runtime`; the engine discovers both directories, and `--strict` fails when the runtime group is not installed), each printing findings as `{rule, file, line, message}` and a summary (`--json` is the machine form). The checks are themselves a product with tests: `tests/kit/fixtures/good/*` passes and about 40 deliberately bad fixture modules each fail exactly one check. `F` marks the fast subset used by `verify --changed --fast` (under 30 seconds for one module).

| Id | Check | Applies to | Fails when | F |
|---|---|---|---|---|
| C01 | Manifest schema | all | JSON Schema violation; a capability not in the closed vocabulary; `requires` or `provides` naming an unknown id or alias; a `requires` outside the unit's plan closure; version not SemVer; `summary` over 140 characters | F |
| C02 | Required files and layout | all | a required file for the module's `kind` is missing (4.3); directory differs from `id`; a `ui` module without `specimens.tsx`; a module with tables without `migrations/` | F |
| C03 | `AGENT.md` lint | all | heading missing or out of order; over 90 lines; an export of `src/index.ts` not named; a shown command that is not in `foundry help`; a generated block that differs from `module.json` | F |
| C04 | Invariant linkage | all | an invariant id with no test citing `[INV-<id>-n]`; a test citing an unknown id; a lesson with no `class` or severity; a security-severity lesson with no probe | F |
| C05 | Import graph | code | layer direction or file-role rule broken (4.4); deep import; import of a module not in `requires`; cycle; import of app code; `next/*` in a ui module | F |
| C06 | Env discipline | code | `process.env` or `os.environ` read outside `src/env.ts`; an undeclared variable; two owners; a secret with a default; a variable owned by two modules inside one composition (owner table `docs/synthesis/ENV-OWNERS.json`) | F |
| C07 | Typecheck | code | `tsc --noEmit` strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) fails; Python type errors on the public surface; an unexplained `any` or `# type: ignore` | |
| C08 | Tests and coverage floor | code | any failing test; line coverage under 80 percent; branch coverage under 100 percent on files named by a security invariant; an export no test references; a test with no assertion | |
| C09 | Offline smoke | code | `examples/usage.*` fails, exceeds 20 seconds, or opens a non-local socket (run with outbound sockets blocked) | |
| C10 | Copy-in proof (sandbox) | code, ui | the module and its closure, copied into a temporary tree with the real `src/foundry/` layout through the real `add` path, fail typecheck or their travelling tests there | |
| C11 | Secret scan | all | a hit against the secret-shape patterns (provider key shapes, private-key blocks, JWTs, long high-entropy strings), a committed `.env`, or a real-looking credential in fixtures. Reports file, line and rule only, never the value | F |
| C12 | Fail-open scan | code | `?? "literal"`, `\|\| "literal"` or a getenv default on a declared secret; `Math.random` in foundation or platform code; a dev bypass flag (`AUTH_DISABLED`, fixed OTP, dummy login) outside the module named by `devBypassHome` (`auth-bootstrap`); `NODE_ENV !== "production"` as the sole guard of a stub that fabricates success; a handler that swallows an error and answers 200 with an empty list (warning) | F |
| C13 | Hygiene and brand scan | all | on the copy set only: a denylist hit (repository, product, client and city names, real hostnames, personal emails and phone numbers, bank or tax identifiers, chat ids), a TODO with no issue id, `console.log` in library code, committed build output, a repository name or source path in any copied file | F |
| C14 | Design lint | ui, design, template | any hard rule of `design-lint` fires: colour literals, palette classes, unknown token variables, `outline-none` without a ring, `dark:` in a ui module (an adapter: before `design-lint` exists it records `skipped`, and the final kit re-run requires zero skips) | F |
| C15 | Accessibility | ui | axe finds a violation in any specimen state in two themes and both modes; a declared keyboard interaction (Escape closes, arrows rove, focus returns) fails | |
| C16 | Contrast and viz gate | design | any `pairs` row under its minimum in any declared mode; a theme missing a contract role; viz slots under the colour-vision distance floor; a light-only theme that does not declare it | |
| C17 | Docs in sync | all | any generated block (`AGENT.md` env table, catalog row) differs from what `foundry index` would write | F |
| C18 | Changelog and release discipline | all | a file changed since the last release without a version bump and a CHANGELOG entry; a `[breaking]` entry without `MIGRATION:`; a released migration or theme value changed in place | |
| C19 | Size budget | all | source lines over `size_budget`; a source file over 400 lines; more than 40 exports | F |
| C20 | Determinism | code | tests fail under `TZ=Asia/Kolkata` or `TZ=UTC`, or fail when run twice in shuffled order | |
| C21 | Database | modules with tables | migrations fail on PGlite or on real Postgres 16, are not idempotent on re-run, or drift from `schema.ts`; ledger checksums unstable; row-level-security golden tests fail (tenancy) | |
| C22 | Lint | code | the kit ESLint flat config (typescript-eslint, pinned; `no-floating-promises`, `no-misused-promises`, restricted `Math.random`) or `ruff` fails; unused exports | |
| C23 | Dependencies and licences | all | an npm or pip package not in `pins.json`; a version written in a manifest or a range anywhere; a licence outside the allowlist (MIT, Apache-2.0, BSD, ISC; OFL for fonts); a deprecated pin | F |
| C24 | Provenance and aliases | all | a `PROVENANCE.md` source path that does not exist in the surveyed repository; an absorbed id unknown to the clusters; an alias collision; a source test file missing from the Ported tests table | F |
| C25 | Mutation probes | modules with security invariants | applying the declared `probe` does not make the cited test fail (the test was vacuous) | |

### 10.2 Lessons are tests, with anti-vacuity

* **Invariants.** Every defect-class lesson has an id `INV-<module>-<n>`, a test whose title contains `[INV-<module>-<n>]`, and (if security-severity) a probe: a `{file, find, replace}` edit that removes the guard. `tests/kit/probe-runner.mjs` copies the module to a temporary directory, applies the probe, runs only the cited test and requires it to fail. A test that cannot fail is reported (C25). Probes are mandatory for security invariants only; design-class lessons need no test, only a mapped place (a gotcha line, a recipe, a backlog entry).
* **Ledger completeness.** `docs/synthesis/LESSONS-LEDGER.json` (1,178 lessons from the cluster files) maps each lesson to a unit and a class hint. The kit test `lessons-ledger-complete` fails if any lesson is unmapped and `backlog-ledger-complete` fails if any backlog entry lost its lessons or risks; the test itself is tested by deleting a mapping and watching it fail. Every verification item of every absorbed candidate is carried into the unit's acceptance in `BUILD-PLAN.json` (no truncation).
* **Ported tests.** Several of the strongest sources were written for stacks Foundry drops (an auth core with thousands of unit tests on Prisma, a billing module on Prisma 6 and Tailwind 3). Each unit's `PROVENANCE.md` carries a Ported tests table listing every source test as ported (with the new test title) or not portable (with the reason), so a Drizzle port cannot silently lose behaviour; C24 checks the table is complete.

### 10.3 Port contracts

Twelve modules wrap an external system and ship a port with an in-memory adapter: `sec-rate-limit`, `auth-credentials`, `auth-sessions`, `jobs-queue`, `jobs-outbox`, `storage-kit`, `int-webhooks`, `comms-email`, `comms-notify`, `pay-gateway`, `pay-billing`, `ai-gateway`. `test/port-contract.ts` is one suite run against the in-memory adapter and every shipped adapter (same behaviour, same error mapping, same idempotency), so a customisation supplies an adapter and the contract tells the author what it must satisfy. Provider adapters (email, WhatsApp, Razorpay, Stripe, LLM vendors, Telegram) are checked against fakes and recorded fixtures with signature test vectors (the published vectors for any hand-rolled crypto, such as request signing) and are marked `verified-offline` until someone runs the live checklist in the recipe. No survey author ran a driver against a live key and Foundry does not pretend otherwise.

### 10.4 Real Postgres in this build environment

PGlite is the default for dev and unit tests. Real Postgres 16 binaries exist on the build machine (`/usr/lib/postgresql/16/bin`), but the build session runs as root and `initdb` refuses to run as root. `tools/pg-sandbox` therefore starts a throwaway cluster through `runuser -u postgres`, with a unique port and data directory per agent (`/tmp/foundry-pg/<agent-id>`) and automatic teardown; `with-pg.mjs <command>` wraps a command with `FOUNDRY_PG_URL` set. Twenty-six units declare `needs: postgres16` (db-client, db-migrate, db-integrity, tenancy-rls, tenancy-app-scoped, jobs-queue, jobs-scheduler, jobs-outbox, auth-sessions, sec-audit-log, sec-consent-dsr, ops-runtime, data-csv, int-webhooks, comms-notify, pay-gateway, pay-billing, ai-structured-output, the five domain units, the two verticals, and the PGlite harness); their `test/pg/` legs run the postgres-js driver path, advisory locks, `SKIP LOCKED`, row-level security and concurrency races that PGlite cannot exercise. If the binaries or a free port are unavailable the module is `verified-partial`, never a silent pass, and the `tenancy=rls` option stays hidden. There is no Docker daemon: no template defaults to `docker compose`, and verification text that mentions Docker is rewritten to the system binaries or fakes. The end-to-end test boots every Postgres-backed template once on Postgres 16 with the postgres-js driver and the migration runner, because the first managed-Postgres deploy of one surveyed app failed on a driver path that had never run.

### 10.5 Compute budget

The build host has 4 cores and 15 GB shared by many agents. `tools/toolchain/run-heavy <command>` is a flock-based governor with three slots (`/tmp/foundry-heavy.{1,2,3}.lock`); Chrome and Postgres jobs take two slots. `tsc`, `vitest`, `next build`, Chrome, Playwright and Postgres run through it. Browser-driven checks run at the integration tier (kitchen-sink axe tour, generated-app journeys), not per unit; per-unit verification is jsdom axe, Vitest and `tsc`. Playwright's own browser download is not cached here, so browser jobs use the system Chrome through `FOUNDRY_CHROME`.

### 10.6 Release drivers

Generated-app end-to-end test (`tests/e2e/`, unit `e2e-generated-apps`). For each template, in a temporary directory, no network after `npm ci`:

1. `foundry new` with defaults, then once per option value in a small matrix.
2. `npm ci` against the committed lockfile (refreshed only when pins change); Python templates create a venv and install from pins.
3. `foundry doctor` clean; `wire --check` clean; `env --check` clean; `verify --app` clean.
4. `tsc --noEmit`; `vitest run` (app tests plus every copied module's tests); `next build` (or the `uvicorn` import check) with zero warnings from the arch and token lints.
5. Boot on PGlite with the guarded demo seed. Playwright through system Chrome: public pages return 200; sign-in works for each auth option (the one-time code is read from the dev mail sink and the test asserts no fixed code works); an unauthorised request to every route in the route table is denied (default-deny walk); CSP header present with a nonce; `/api/health` is truthful; no console errors; every non-localhost request is aborted and counted as a failure.
6. **Production guard (the fail-open regression).** Boot with `APP_ENV=production` and the placeholder secrets from `.env.example`: the process must exit non-zero and name the offending variables, never their values. Repeat with each dev bypass flag set.
7. **Postgres leg.** The same app boots against the pg-sandbox cluster with the postgres-js driver; migrations apply; the scheduler tick fires a registered job; health is honest.
8. axe on the main routes across `calm-blue` and `signal-ledger` in light and dark, plus the contrast-report check.
9. Python templates: venv, `pytest`, start the service, hit `/health`; the bot runs its loop against a fake Telegram server, receives an update from a non-allow-listed user (expects silence) and from an allowed user (expects the reply).
10. Monorepo leg and the three journey-tested recipes (9.2).

Two more drivers guard the architecture:

* **Install-all.** Generate the kitchen-sink app, add every ts-next module including stretch, run `wire`, `tsc` and `next build`. This is the conflict gate (route and table-prefix collisions, env-spec clashes, pin conflicts); stretch modules no template pulls still get composed and typechecked.
* **Upgrade rehearsal.** Generate `saas-dashboard` at version N. Make one local edit in an owned file and one in a scaffold file. In a temporary copy of Foundry move to N+1, which carries a `[security]` fix in a managed module (with a new migration), a token change in a theme and a `[breaking]` change with `MIGRATION:` in a UI module. Run `status` (must report SECURITY), `upgrade --all`, rebuild and rerun the smoke. Assert: untouched modules replace cleanly; the managed module is overwritten; the owned file edited on both sides merges, or on a deliberately overlapping hunk exits 3 with markers, `UPGRADE-REPORT.md` and an unchanged tree; the scaffold file produces a proposal; `overrides.css` survives; `--major` is required for the breaking module.

The **contract freeze** is `kit-conformance`, the Tier A exit gate, and it is automated: a toy app is generated, a module installed, `wire --check` and `verify --app` run, a managed module is bumped with a new migration and upgraded, and merge outcomes and the conflict exit code are asserted. It writes `tests/contract/FREEZE.md` (contract version, sha256 of `tools/schema/*.json`, hash of the token role list); afterwards schema changes are additive only and the kit test fails if the hashes change without a contract version bump. No step needs a human review.

### 10.7 Kit tests (`tests/kit`)

Fast tests of Foundry itself, run by everyone: unique ids and `dest` paths; the unit graph is a DAG with a depth cap of 8 inside each tier (measured 8 in Tier A, 7 in Tier B at plan time); tier order (a unit depends only on the same or an earlier tier); every core unit depends only on core units; `pins.json` covers every npm and pip name; `alias-closure`; `lessons-ledger-complete`; `backlog-ledger-complete`; `foundry-md-lint` (at most 120 lines, every command named exists in `foundry help`, every template and module count equals `registry.json`); `no-provenance-in-copy-set`; `env-owners-consistent` (the owner table against every manifest); `spec-plan-consistency` (headline counts, Appendix A ids and the section 5.1 command table of this document against `BUILD-PLAN.json` and `foundry help`; `python3 tools/render_spec_tables.py --check` is the same check); `specimens-rendered` (every ui module's specimens appear in the kitchen-sink); every capability in a manifest is in `capabilities.json`; no module outside `modules/` has a `module.json`. `python3 tools/check_build_plan.py` is shelled out by the kit test, so the plan and the repository cannot drift.

### 10.8 Enforcement points and adversarial verification

| Point | Command | Effect |
|---|---|---|
| Every agent turn touching a module (Foundry) | Stop hook: `foundry verify --changed --fast` | the agent cannot end a turn on a red fast check; it prints the finding and the remedy |
| Before a builder reports done | `foundry verify <id> --strict` | the unit's acceptance command; output pasted into the report |
| After a builder reports done | Adversarial second agent | sees only the brief, the module and the verify output; must try to break each invariant and read `AGENT.md` as a stranger would; may not edit; findings go back to the builder |
| Merge gate (local; a workflow template exists but nothing depends on it) | `foundry verify --all`, `tests/kit`, `foundry index --check` | never stops at the first failing module; retries a failure once and reports pass, fail or flaky; a stale catalog, duplicate id, broken alias or contract drift fails the gate |
| Receipts | `.verify/<id>.json` keyed on sha256 of the module, its requires closure, the toolchain versions and `pins.json` | `--changed` skips unchanged modules; `registry.json` records the last verified hash so the catalog shows whether a module is verified at its current content |
| In every generated app | `foundry verify --app --fast` as the Stop hook (lock, drift, env, token lint); `verify --app` full in CI | fast subset only in the hook, because a slow hook gets turned off |

Hosted CI is not required: two surveyed repositories lost hosted CI to billing failures for weeks and stayed safe only because their gates were local.

### 10.9 Cold-start drill and what verification does not prove

The cold-start drill (advisory, recorded in `docs/COLDSTART.md` with the kit commit) starts an empty directory and a non-interactive agent session given only the paste-ready prompt and one of three canned requests (a gym CRM, an events site, a Telegram bot); the pass condition is a green `verify --app` in at most 15 tool calls. It is a record, not a gate, because it depends on a model session.

Verification does not prove: taste in a theme (legibility is gated, beauty is not); domain correctness of the verticals beyond their tests; real-provider behaviour (fakes and fixtures only; `verified-offline`); behaviour of Flutter and Electron on real devices (no SDK or binary here; `verified-partial` or golden-string only); performance at scale. The catalog shows the status of every module so nobody has to guess.

---
## 11. Build plan and builder protocol

### 11.1 How the plan is made, and why it can be trusted

`BUILD-PLAN.json` (`{"version": 1, "units": [...]}`) is not hand-written. `tools/unit_map.json` is the authored input (which candidates each unit absorbs, tier, cut, layer, compose lists, explicit deliverables for the Tier A and C units, notes, split seams). `python3 tools/derive_build_plan.py` reads it with the 10 cluster files and:

* verifies the partition: each of the 521 candidates is absorbed by exactly one unit, or is in the backlog with a reason class (the only deliberate split is `theme-presets-app`, divided between two theme packs); the 16 dangling `depends_on` ids resolve through the alias table;
* verifies the graph: no cycles, a unit depends only on the same or an earlier tier, every core unit depends only on core units, unit weight within the cap, every cited source path exists (globs expanded, annotations cleaned), the layer direction table of 4.4;
* computes `depends_on` (candidate dependencies plus implicit ones: ui to `ui-scaffold` and the token contract, themes to the contract and build, static to base CSS, Python to the toolchain, Postgres units to `pg-sandbox` and `test-vitest-pglite`, every Tier B unit to `kit-conformance`), effort, `size_budget`, wave, priority, deliverables and acceptance (every verification item of every absorbed candidate, with Docker wording rewritten for an environment without a daemon), and notes (lessons, risks, interface sketches, externals, "dependencies deliberately not built");
* writes `BUILD-PLAN.json`, `docs/synthesis/COVERAGE.json`, `LESSONS-LEDGER.json`, `BACKLOG.md` and `BACKLOG.json`, `DISPOSITION.md`, `aliases.seed.json` and `EXTERNALS.json`, then `tools/check_build_plan.py` validates the plan (unique ids and `dest`, enums, same-or-earlier-tier dependencies, no cycles, source paths exist).

A unit has: `id, title, layer, track, dest, tier, priority, effort, summary, sources[], deliverables[], acceptance[], depends_on[], notes[], cut, kind, weight, size_budget, wave`. Changing the plan means changing `unit_map.json` and re-running the script; the kit test shells out to the checker so the plan and the repository cannot drift.

### 11.2 Tiers, waves and the critical path

| Tier | Units | Content | Waves |
|---|---|---|---|
| A: kernel, toolchain, contracts | 26 | `foundry-schemas`, `toolchain-root`, `pg-sandbox`, `guard-scanners`, `foundry-cli-core`, `foundry-cli-apply`, `foundry-cli-lifecycle`, `module-verify`, `module-verify-runtime`, `kit-conformance`, `release-gates`, `agent-docs-kit`; foundation `core-errors`, `core-observability`, `core-config-env`, `core-ids-utils` (with the QR encoder), `core-time`, `core-money` (with the GST engine), `test-vitest-pglite` (with the seeded-data RNG); data `db-client`, `db-migrate`; design `design-color-science`, `design-tokens-contract`, `design-tokens-build`, `design-base-css`; `ui-scaffold` | 0 to 7 (narrow: 1 to 8 units per wave) |
| B: parallel modules | 86 (81 core, 5 stretch) | security, ops and test; identity and tenancy; data and jobs; integrations and money; AI; SEO and content; design; UI; domain; Python; process | 8 to 14 (the widest waves have 12 to 23 units) |
| C: templates, recipes, integration | 17 | nine templates, four recipe packs, `catalog-site`, `e2e-generated-apps`, `foundry-entry`, `final-scan-and-docs` | 11 to 17 |

Chain depth is 8 in Tier A, 7 in Tier B and 4 in Tier C; the critical path is 18 waves (0 to 17). Every Tier B unit depends on `kit-conformance`, so Tier B starts when Tier A's exit gate is green; B briefs are prepared and the three exemplar units are read in the meantime. A Tier C unit starts as soon as its own dependencies are verified, not at the end of Tier B.

**Tier A bootstrap rule.** `foundry verify` does not exist while the first Tier A units are built (`module-verify` lands in wave 2, `module-verify-runtime` in wave 6). Until then a Tier A module is accepted on strict `tsc`, its own tests under `TZ=Asia/Kolkata` and UTC, and `guard-scanners` over its directory; `kit-conformance` then re-runs `foundry verify --strict` over every Tier A module and a failure sends the unit back to its owner. The exemplar order in 11.3 is therefore advisory for the first two waves: the exemplars are re-verified, not first-verified, by the gates.

### 11.3 Builder protocol

The 12-line protocol (`foundry/CLAUDE.md`, written by `foundry-schemas`) for every session that builds a unit:

1. One agent owns one unit and writes only inside the unit's `dest` and its `also_writes` paths. Read the unit with `foundry brief <unit>`; `foundry build-queue` lists units whose dependencies are verified.
2. Start from `foundry new-module <id> --layer ... --track ...`, which stamps the skeleton so 102 modules begin identical.
3. Read the candidate records named in the unit's `absorbs` (cluster JSON) and the unit's `sources`; do not read the whole survey. Source repositories are read-only.
4. Never write shared files: `pins.json`, `registry.json`, `CATALOG.md`, `catalog/`, `advisories/`, `tools/schema/*` (frozen after Tier A). `pins.json` is pre-seeded; a needed package not yet pinned goes in `modules/<id>/PINS-REQUEST.json` `{name, version, reason}` (`foundry pins add`), and the builder tests with `foundry pins install <id>`, which installs exactly the pinned or requested versions into `modules/<id>/node_modules` (`npm install --no-save --no-package-lock --prefix`, gitignored, never copied) so parallel builders never write the shared root `node_modules`; the integrator merges requests with `foundry pins merge`, which validates exact versions and licences and writes `pins.json`, the root `package.json` and the lockfile in one commit.
5. Run `foundry verify <id> --strict` (through `tools/toolchain/run-heavy`) until green. Test titles cite invariant ids; every security invariant gets a probe.
6. Deviations from the brief are written to the `Deviations` section of `PROVENANCE.md` (never copied into apps), not to a new file.
7. Never print a secret value; scanners report rule, file and line only. Fixtures that need secret-shaped strings build them at test time.
8. Do not run git commands that modify the repository; the integrator commits.
9. If the unit overruns its size budget or the time estimate, stop and split at the pre-declared seam named in the unit's notes (for example `rbac`: (a) core and action guards, (b) route wall and test kit, where (b) uses only (a)'s exported types). Never extend a unit.
10. Report: the exact `verify --strict` output, the module's final status (`verified`, `verified-partial`, `verified-offline`), and the Ported tests table.
11. A second agent then attacks the module (10.8); findings come back to the builder.
12. Only the integrator runs `foundry index` (regenerates `registry.json`, `CATALOG.md`, `catalog/`, `advisories/`) and `foundry pins merge`. This is what makes 100 parallel builders safe: no generated file has two writers.

**Exemplar-first.** Three Tier A units are built first and become the reading material for every Tier B builder: `core-config-env` (a library with env discipline, probes and the production-refusal tests), `db-client` (a platform module with tables, ports, a real-Postgres leg), and `ui-scaffold` (a ui module with specimens). Their `AGENT.md`, tests and probes are the worked examples the brief points at.

### 11.4 Unit size, split seams, overrun protocol

All three proposals compressed raw candidate effort about two-fold when merging, and about 30 core units absorbed three or more agent-days. The enforced rule:

* Raw weight = the sum over absorbed candidates of S 0.5, M 1.0, L 1.5. The plan caps a unit at 4.0 (derive-time failure above it); effort is S up to 1.5, M up to 3.0, L above; `size_budget.src_lines` is 600, 1,500 or 2,500 accordingly (C19 fails above it).
* The total raw weight is 285.5 across 129 units (mean 2.2); 73 units are above 2.0 and 16 are at 4.0. Every unit above 2.0 names a **split seam** in its notes (two groups of absorbed candidates where the second uses only the first's exported types), and the overrun protocol is to split there.
* The deviation from "one agent-day per module" is deliberate and recorded as risk R1.

### 11.5 Cut line, promotion rule, disposition

* **Core** (124 units) is what the nine templates and the design system need, and no core unit depends on a stretch unit. **Stretch** (5 units, built only after core is green, in this order): `ops-observability`, `themes-expressive`, `ui-motion-kanban`, `shell-pwa`, `flutter-app-kit`.
* **Promotion rule.** A backlog candidate becomes a unit when a second app needs it: the first app builds it in place and records it in `docs/PROGRESS.md` under "Foundry gaps"; the second triggers `foundry backport` and a new unit (a `unit_map.json` entry and a re-derive).
* **Disposition** (`docs/synthesis/DISPOSITION.md`, generated): per repository, how many cited source paths land in a unit and in a core unit. Overall 1,942 of 2,766 paths (70%) land in core units. Low coverage is by design for small or lessons-only repositories (assetbot 29%, rolo 29%, ecom 33%, dd 38%); two large repositories whose strength is a product language rather than reusable modules (tcktng 51%, harness 50%) are covered through themes, doctrine and recipes. Per-repository core coverage is reported at the end of the build so any bias toward the Next and Drizzle repositories is visible.

---

## 12. How a future Claude Code session uses Foundry

### 12.1 One entry document

`FOUNDRY.md` (unit `foundry-entry`) is at most 120 lines, hand-written for its prose and generated from `registry.json` for its tables, so demoted units can never be advertised and counts can never drift (kit test `foundry-md-lint`: at most 120 lines, every command named exists in `foundry help`, every template and module count equals the registry). It never contains the catalog. Content: what Foundry is (5 lines); the six daily commands; a decision table ("I want to build X, start from template Y"); module-picking rules (prefer a template, add only what the template lacks, read only the `AGENT.md` of modules you touch); the conventions every app obeys (12.4); the missing-capability protocol; where to look next (`CATALOG.md`, `catalog/index.html`, `recipes/`, the doctrine). A draft shape is in Appendix D.

### 12.2 Zero-context bootstrap (no silent writes)

1. At the Misc repository root `README.md` and `CLAUDE.md` each carry three lines: where Foundry lives and the paste-ready prompt.
2. `foundry/docs/PASTE-PROMPT.md` is one line: `Foundry is at <path to the foundry directory>. Read FOUNDRY.md there, then build: <idea>.` The owner fills in the path once.
3. A session in an empty directory with only that prompt reads `FOUNDRY.md`, then runs `search`, `plan` and `new`. The CLI finds Foundry from its own location; no environment setup is needed, and generated entry text contains no absolute path other than `FOUNDRY_HOME`.
4. To make this ambient, `foundry install-skills --print` shows exactly what would be written to `~/.claude/` (a skill of about 40 lines plus a one-line suggestion for the owner's own `CLAUDE.md`) and writes nothing; `foundry install-skills --user` writes it. It is never run implicitly, and build sessions never write user-level files.
5. The cold-start drill (10.9) exercises this path and records the result.

### 12.3 The generated app's own `CLAUDE.md` block

Written by `foundry new` between markers and refreshed by `wire`: stack and exact commands; a table of installed modules with the path of each `AGENT.md`; the rules in 12.4; the Foundry location (by `FOUNDRY_HOME` name, not a baked path); the upgrade procedure (6.5); the do-not-hand-write list; the line that `.foundry/base/` is not source and must not be read, searched or edited; and the "Foundry gaps" convention. A session inside an app never needs to open the Foundry repository for routine work.

### 12.4 Rules every generated app obeys (the stamped list)

1. Tokens only: no colour literals or palette classes; modes and themes are data.
2. `foundry.lock.json` is the truth about what is installed; never edit it by hand.
3. Managed modules are never edited; customise through ports and config.
4. Config is read only through the module's `env.ts`; no `process.env` elsewhere; no default for a secret.
5. SQL migrations are hand-written, append-only and numbered; never edit a released one.
6. Every route is default-deny; add it to the route table and the permission registry.
7. Errors go through `core-errors`; server actions return result unions and never throw user-facing errors.
8. Money is integer minor units with the `core-money` helpers; time goes through `core-time`.
9. Webhooks, sessions, password hashing, rate limiting, CSRF and headers, SSRF-safe fetching, audit logging and migrations are never hand-written: use the module.
10. If no module fits, build it in the app, record it under "Foundry gaps", and backport later.

`doctor` detects a hand-written re-implementation of an installed capability (for example a session table beside `auth-sessions`) and says which module covers it.

### 12.5 Hooks and permissions

The stamped settings baseline installs one Stop hook: `foundry verify --app --fast` (lock integrity, managed drift, env, token lint), kept fast so it stays enabled; the full `verify --app` belongs to CI and pre-deploy. In Foundry itself the builder hook is `verify --changed --fast`. The baseline contains no blanket allow-everything permission and no hard-coded commit trailer or session URL (both were defects in a surveyed process pack).

### 12.6 What a session looks like (illustrative)

```
user:  Build a gym CRM with member billing and WhatsApp reminders.
agent: reads FOUNDRY.md; runs `foundry search "gym membership billing whatsapp"`
       -> template institution-os (profile gym), modules pay-gateway, comms-notify
agent: `foundry plan template:institution-os --option billing=razorpay --option profile=gym`
agent: `foundry new ~/code/gymcrm --template institution-os --option profile=gym --theme warm-paper`
agent: reads AGENT.md of the three modules it will touch; edits only app-owned files
agent: `npm run dev` (PGlite, demo seed) ... `npm run verify` ... `foundry env --prod` ... `foundry doctor --prod`
agent: needs a tournament bracket: `foundry search "bracket"` -> "no module fits"; builds it in the app;
       adds a "Foundry gaps" line to docs/PROGRESS.md
```

### 12.7 How an agent goes wrong, and what stops it

| Failure | Stopped by |
|---|---|
| Hand-writes auth, sessions or rate limiting | The do-not-hand-write rule; `doctor` re-implementation detection; the search result for "login" returns the module |
| Bends a near-miss module | The "no module fits" output; `Not for` in `AGENT.md` |
| Edits a managed file | `@foundry-managed` header; `DRIFT` in `status`, `doctor` and the Stop hook |
| Invents a module name | `foundry plan` fails with `FND-Exxx` and the nearest ids |
| Reads the whole catalog | `search` is capped at 12 lines, `show` at 80; `FOUNDRY.md` has no catalog |
| Ships a placeholder secret | Production boot refusal; `env --prod`; e2e production guard |
| Runs heavy jobs and starves the host | `run-heavy` governor (Foundry builders) and `--no-tests` for apps |
| Forgets to wire a scheduled job | `doctor --prod` checks a registered job and the cron secret; the morning-after checklist |

---

## 13. Security and hygiene rules

### 13.1 What the survey found (`docs/portfolio/_index/secrets-report.md`), and what the kit does differently

The report records paths and kinds only; this section records classes and counts of repositories, never values.

| Finding class | Seen in | What Foundry does differently |
|---|---|---|
| **Fail-open fallbacks: a literal default password or signing secret used when the environment variable is unset, documented in a README** | the planet-group dashboard (fallback admin password and fallback session-signing secret, also in its README); a JWT signing-key default in a legal-workflow service; a literal fallback Auth.js secret in an agency app; development-only fallback constants in two others | No secret has a default in code (C06, C12). Absent operator configuration denies every request in every `APP_ENV` (`INV-auth-sessions-2`, mandatory with a probe). Production boot refuses missing, placeholder, short or committed-example secrets and names the variable. The e2e production guard (10.6 step 6) is the regression test. A dev ephemeral secret is generated into the git-ignored `.env.local`, never into source. |
| Real API tokens committed in scripts | six deploy scripts in one app and one deploy tool in another (hosting-provider tokens plus project ids); an API key compiled into a mobile app and also in a committed diff file | The secret scanner finds provider key shapes in any file (C11); deploy tooling in templates reads tokens from the environment only; a client-side secret rule in the Flutter reference (secrets go behind a backend proxy); scanner reports never include the value. |
| Plaintext SSH and admin passwords in a tracked inventory file that a static server also served over HTTP | two web projects | Tracked files holding credentials are a C11 finding; no template serves the repository root statically; the hardened static server unit is in the backlog with that lesson; rotation is the owner's action (13.5). |
| Default privileged accounts in migrations and seeds (a superadmin with a known hash and a documented password; demo passwords in seed files and e2e fixtures) | several apps | Seeds are guarded demo seeds: refuse in production, generate random passwords at seed time and print them once to the dev console; first-admin creation is bootstrap-token only (`ADMIN_BOOTSTRAP_TOKEN`, minimum length, one use, fingerprint-only audit). |
| Committed development keys in `.env.example` that were then reused | an event-finance app (dev master key, session secret, ruleset signing key, a public default sandbox webhook secret) | `.env.example` is generated and holds `CHANGE_ME_*` only; `config-env` keeps a committed-dev-secret denylist (apps extend it) and treats any listed value as a production error. |
| Infrastructure identifiers and hostnames in code and docs (project ids, production hostnames, SSH hosts, chat ids) | several repositories | The brand and domain denylist (C13) is generated from the repository list and the identifier classes in the report; URLs come from env; chat and user ids in examples are placeholders. |
| Personal data in tracked files (emails, local usernames, owner names in UI defaults, lead and subscriber stores committed by design) | several repositories | PII shapes are scanned (C11, C13); seeds and fixtures are synthetic; no module stores PII in tracked data files; consent and erasure are modules (`sec-consent-dsr`). |
| A debug endpoint that echoed the start of the database URL and an OAuth client id; `DISABLE_AUTH` documented as ON in a live demo | an agency app; a conference app | Health endpoints return booleans only (`ops-runtime`, with a test that no env value appears in any response); `AUTH_DISABLED` and every dev bypass live in one module (`auth-bootstrap`), are refused in production and have a boot-failure test per flag. |
| Webhook signing secrets stored in plaintext columns | two apps | `jobs-outbox` and `int-webhooks` never store a signing secret in a plaintext column: endpoint secrets come from the environment or an app-supplied provider, and per-endpoint stored secrets go through `sec-field-crypto` (AES-256-GCM with tenant and field bound as AAD) when the app composes it. Inbound webhooks reject when the secret is unset. |
| Credential-shaped test fixtures (fake provider keys, documented example keys) | many | Allowed only in test files and only for the published example shapes; scanners have an allowlist for those exact documented examples; new fixtures build secret-shaped strings at test time and never commit them. |

### 13.2 Rules for modules and templates

1. No secret literal, no default for a secret, no real hostname, chat id, email, phone number or personal name in any module, template, theme, doc or fixture.
2. `.env.example` is generated and contains placeholders only (`CHANGE_ME_*`); required level is shown, values never.
3. Provenance (repository names, source paths, lineage) lives only in `PROVENANCE.md` and `docs/`; copied manifests, themes, specimens and `AGENT.md` carry none.
4. Allow-lists deny when empty; webhooks reject when the secret is unset; verification endpoints do not enumerate accounts (identical bodies and comparable timing).
5. Sessions store a hash of the token, never the token; rotate on privilege change; revoke on password change.
6. Default-deny routes with a route table; the forbidden state is rendered, not a redirect loop.
7. Output encoding by default: markdown renders never emit raw HTML; CSV export escapes formula cells; SVG `og:image` inputs are validated.
8. SSRF-safe fetching for any user-supplied URL; redirects validated against a safe-redirect helper; rate limits keyed with trusted-proxy IP logic (a hop count, never `true`).
9. Logging redacts by key shape and learned secret values at the emit boundary; no `console.*` in library code.
10. Money in integer minor units; destructive migrations are refused unless acknowledged.
11. Demo and seed data are generic, guarded (refuse in production) and deletable.
12. Dev conveniences exist in exactly one module (`auth-bootstrap`), behind `assertNotProduction()`, each with a boot-failure test; fixed OTP codes and dummy logins do not exist.

### 13.3 Rules for the build

Never print secret values; scanners report rule, file and line. Never modify the surveyed repositories. Never run git commands that modify the Misc repository from a builder (the integrator commits, with the standard trailers). Create temp files only in the session scratchpad. The final scan (`final-scan-and-docs`) runs the secret, PII, brand, fail-open and provenance scanners over the whole repository and over the exact copy set of every module and template, and generates the counts in `FOUNDRY.md`.

### 13.4 Scanner design

`guard-scanners` ships `secrets`, `pii`, `brand`, `failopen`, `content-guard` and `copy-set` scanners with pattern files, and `build-denylist.mjs`, which generates `denylist.json` from the 25 repository names, client, product and city names and the identifier classes in the report (hostnames, chat-id shapes, owner names). The generated denylist is gitignored: it is itself identifying and is rebuilt at verify time. Short repository names that are also common words (`cc`, `dd`, `vep`, `isw`, `ecom`) match only as whole tokens in project spelling. Scanners are also shipped into apps (token-lint and secret-shape subsets). Their tests plant fake secrets built at test time and assert the planted value never appears in stdout, stderr or the JSON report.

### 13.5 What is outside Foundry's reach

The surveyed repositories are read-only to this build. Tokens and passwords found in them (hosting-provider tokens in deploy scripts, a mobile API key, SSH passwords in history) remain valid until the owner rotates them and purges history; `docs/portfolio/_index/secrets-report.md` lists the paths. Foundry's responsibility is to make sure none of them reaches a module, a template or a recipe.

---

## 14. What is deliberately not built

208 of the 521 candidates are not units. Each has an entry in `docs/synthesis/BACKLOG.md` (and `BACKLOG.json`) with a reason class, its priority, effort, repository count, its lessons and risks verbatim, and its cluster; the clusters' own `deferred` lists and `gaps` are carried verbatim at the end. A kit test fails if a backlog entry loses its lessons. A second section of `BACKLOG.md` lists the 34 strong survey modules (reuse 4 or more, maturity 3 or more) that no candidate absorbed: 3 are merged into a unit as extra sources, the rest are low-reuse, P2, stack-decision or needs-human-decision with a stated reason (for example a third-party skill pack, a WordPress theme scaffold and an SSRF-prone portfolio ingester are not built).

| Class | Count | Meaning | Examples |
|---|---|---|---|
| Dropped by stack decision | 8 | Foundry has one answer per concern | Auth.js integration, Prisma client kit, BullMQ queue, Express hardening kit, Node Telegram bot, Vite SPA runtime kit, Node HTTP service kernel, Shopify theme starter |
| Needs a human decision | 30 | Product, legal or account decisions the kit cannot make for the owner | scraper and enrichment tooling, OAuth account connection, MCP client and server, agent runtime kit, payouts and recurring mandates, e-sign providers, identity verification, GST and TDS rulepacks, Google Workspace and Notion clients, social-provider clients, domain registrars, wallet passes, web push |
| Low reuse | 34 | Seen in one or two repositories, or behind the cut | MFA and passkeys, credential vault (its primitive is now `sec-field-crypto`), Postgres backup, events ticketing and reservable inventory, image variants, usage metering, signed-link cron auth, custom role grants, RLS policy kit, soft delete, CSV import wizard |
| Merged duplicate | 6 | Absorbed by a surviving unit (listed with the unit) | CSV export, tone variants, headless overlays, eval harness, shell conventions |
| P2 deferred | 130 | Low priority, single-repository or speculative | search ladders, i18n, offline write queue, realtime events, print kit, kanban, many vertical starters, report decks, site monitoring, forecasting |

Most of these return as recipes (the integrations index, the verticals and features packs) with their lessons, so the knowledge is kept without the maintenance. The promotion rule (11.5) is how any of them become units. Reference-only repositories (a clinic system, a Flutter app, an expense bot, an agency suite, a creative-tools app) are used for lessons and "defects not to copy" recipes rather than copied as modules.

---

## 15. Risks

| ID | Risk | Mitigation |
|---|---|---|
| R1 | **Unit size.** The cap is raw weight 4.0, not one agent-day: 73 units are above 2.0 and 16 are at 4.0 (for example `rbac`, `db-integrity`, `tenancy-rls`, `jobs-outbox`, `comms-notify`, `seo-kit`, `design-theme-runtime`, `shell-app`, `admin-console`, `ui-data-views`, `ui-command`, `ui-form-flows`, `page-templates-core`, `page-dashboards`, `py-security`, `process-pack`). | Source-line budgets enforced by C19; pre-declared split seams; the overrun protocol (split, never extend); exemplar-first builds; adversarial verification; wave planning that starts the heaviest units first within a wave. |
| R2 | **Critical path.** About 19 waves; Tier A is narrow (1 to 5 units per wave) and gates all of Tier B through `kit-conformance`. | Start the three exemplar units immediately after the schemas; prepare B briefs during Tier A; start each Tier C unit when its own dependencies are green. |
| R3 | **The CLI is a single point of failure.** A resolver or merge bug damages apps. | Zero dependencies; three units with fixture-driven tests; `--dry-run` everywhere; never deletes user files; upgrade changes only a temporary tree until verification passes; the upgrade rehearsal runs on every release. |
| R4 | **Copy-in drift.** Owned UI modules will diverge. | Managed mode for security modules, `status --ci`, `fleet status`, advisories, `backport`; the residue (manual `accept`) is stated in 6.6. |
| R5 | **App size and reading cost.** A SaaS app carries about 55 modules and tens of thousands of lines under `src/foundry`. | Agents read `AGENT.md` only; inner-loop scripts exclude module tests and `.foundry/`; `remove`; `doctor` warns on unused modules; `new` prints the line count; `--no-tests` flag. |
| R6 | **Pin drift and upstream churn** (Next, React, Tailwind, Drizzle move monthly). | One `pins.json`, exact versions, committed template lockfiles; bumps are explicit units validated by the kitchen-sink and template end-to-end tests. |
| R7 | **Unverifiable integrations.** No driver was ever run against a live key. | Fakes and recorded fixtures with signature vectors; status `verified-offline` shown in the catalog; per-recipe live checklist; fail-closed defaults. |
| R8 | **Real-Postgres coverage** (row-level security, advisory locks, `SKIP LOCKED`) cannot run in PGlite. | `pg-sandbox` via `runuser -u postgres`; 26 units with a Postgres leg; `verified-partial` when it cannot run; `tenancy=rls` hidden unless `tenancy-rls` is fully verified; the end-to-end Postgres leg. |
| R9 | **Import resolution differs** across Vitest, `tsc` and the Next bundler for extension-less and directory imports. | A spike in `toolchain-root` (`tools/toolchain/spike/`) proves a copied module imports cleanly in all three before Tier B starts; `moduleResolution: bundler` fixed in the base config. |
| R10 | **Python track is thinner** (7 units, 2 templates). | Namespace-package layout proven with one module in Tier B wave 9; only `ruff` and `pytest` as Python tooling. |
| R11 | **No Flutter, Dart, Docker daemon or Electron binary here.** | `verified-offline` by golden strings for the Dart tokens; `verified-partial` for Electron packaging; no template depends on Docker; recorded in `TOOLCHAIN.md`. |
| R12 | **Compute contention** (4 cores, 15 GB, many agents). | `run-heavy` governor; Chrome and Postgres take two slots; browser checks only at the integration tier. |
| R13 | **Port fidelity.** Strong modules came from stacks Foundry drops; behaviour could be lost in the port. | The Ported tests table per unit (C24); acceptance carries every candidate verification item; probes for security invariants. |
| R14 | **Bias toward the Next and Drizzle repositories.** | Per-repository core coverage is reported (11.5); Python, static, Electron and Flutter tracks have committed units; reference-only repositories feed recipes. |
| R15 | **The plan is generated from a hand-written map; a wrong grouping propagates.** | The derive script checks partition, graph, layers and sources; `kit-conformance` rechecks; the integrator can re-derive after any change. |
| R16 | **Scope creep** (521 candidates, 82 of them P0). | The cut line, the backlog and the promotion rule are the scope contract. A builder who wants more writes it under Deviations in `PROVENANCE.md`. |
| R17 | **Hygiene regressions** (default credentials, PII stores, client names, session URLs in trailers). | C11 to C13 on every module, the final scan over the whole repository, `CHANGE_ME_*` plus production boot refusal, the explicit bans in section 13. |
| R18 | **Model-dependent evidence.** The cold-start drill depends on a model session. | It is advisory and recorded; the gating checks are mechanical. |
| R19 | **Secrets still live in the surveyed repositories.** | Out of Foundry's reach; flagged to the owner in 13.5. |

---
## Appendix A: the 129 units

Generated from `BUILD-PLAN.json` (columns: id, layer, track, tier, cut, effort, priority, wave, destination). Every row's absorbed candidates, sources, deliverables and acceptance are in the plan; units not in `modules/` write to the destination shown.

| id | layer | track | tier | cut | effort | pri | wave | destination | also writes |
|---|---|---|---|---|---|---|---|---|---|
| `foundry-schemas` | tooling | cross | A | core | L | P0 | 0 | `tools/schema` | `pins.json`, `CLAUDE.md` |
| `foundry-cli-core` | tooling | node | A | core | L | P0 | 1 | `tools/cli` | `bin/foundry.mjs` |
| `foundry-cli-apply` | tooling | node | A | core | L | P0 | 2 | `tools/apply` |  |
| `foundry-cli-lifecycle` | tooling | node | A | core | L | P0 | 3 | `tools/lifecycle` | `advisories/*.json` |
| `guard-scanners` | tooling | node | A | core | M | P0 | 1 | `tools/scanners` |  |
| `toolchain-root` | tooling | node | A | core | M | P0 | 1 | `tools/toolchain` | `package.json`, `package-lock.json`, `tsconfig.base.json`, `vitest.config.ts`, `eslint.config.mjs`, `pyproject.toml`, `conftest.py`, `.gitignore`, `.nvmrc`, `.editorconfig` |
| `module-verify` | tooling | node | A | core | L | P0 | 2 | `tools/gates` |  |
| `pg-sandbox` | tooling | node | A | core | M | P0 | 2 | `tools/pg-sandbox` |  |
| `core-errors` | foundation | node | A | core | S | P0 | 2 | `modules/core-errors` |  |
| `core-observability` | foundation | node | A | core | M | P0 | 3 | `modules/core-observability` |  |
| `core-config-env` | foundation | node | A | core | S | P0 | 4 | `modules/core-config-env` |  |
| `test-vitest-pglite` | tooling | node | A | core | M | P0 | 5 | `modules/test-vitest-pglite` |  |
| `core-ids-utils` | foundation | node | A | core | M | P0 | 2 | `modules/core-ids-utils` |  |
| `core-time` | foundation | node | A | core | S | P0 | 3 | `modules/core-time` |  |
| `core-money` | foundation | node | A | core | L | P0 | 4 | `modules/core-money` |  |
| `db-client` | platform | node | A | core | M | P0 | 5 | `modules/db-client` |  |
| `db-migrate` | platform | node | A | core | M | P0 | 6 | `modules/db-migrate` |  |
| `design-color-science` | design | ts-next | A | core | M | P0 | 2 | `modules/design-color-science` |  |
| `design-tokens-contract` | design | ts-next | A | core | L | P0 | 2 | `modules/design-tokens-contract` |  |
| `ui-scaffold` | foundation | ts-next | A | core | M | P0 | 3 | `modules/ui-scaffold` |  |
| `design-tokens-build` | design | node | A | core | L | P0 | 3 | `modules/design-tokens-build` |  |
| `module-verify-runtime` | tooling | node | A | core | L | P0 | 6 | `tools/gates-runtime` |  |
| `design-base-css` | design | static | A | core | M | P0 | 4 | `modules/design-base-css` |  |
| `agent-docs-kit` | process | cross | A | core | M | P0 | 5 | `modules/agent-docs-kit` |  |
| `release-gates` | tooling | node | A | core | M | P0 | 2 | `modules/release-gates` |  |
| `kit-conformance` | tooling | node | A | core | L | P0 | 7 | `tests/kit` | `tests/contract/**` |
| `adr-trace-kit` | tooling | node | B | core | S | P1 | 8 | `modules/adr-trace-kit` |  |
| `app-baseline` | process | cross | B | core | S | P0 | 8 | `modules/app-baseline` |  |
| `sec-http-guards` | platform | node | B | core | M | P0 | 8 | `modules/sec-http-guards` |  |
| `sec-rate-limit` | platform | node | B | core | M | P0 | 8 | `modules/sec-rate-limit` |  |
| `sec-headers-ssrf` | platform | ts-next | B | core | M | P0 | 8 | `modules/sec-headers-ssrf` |  |
| `sec-field-crypto` | platform | node | B | core | S | P0 | 8 | `modules/sec-field-crypto` |  |
| `ops-observability` | platform | node | B | stretch | S | P2 | 8 | `modules/ops-observability` |  |
| `db-integrity` | platform | node | B | core | L | P0 | 8 | `modules/db-integrity` |  |
| `sec-audit-log` | platform | node | B | core | M | P0 | 9 | `modules/sec-audit-log` |  |
| `sec-consent-dsr` | platform | ts-next | B | core | M | P0 | 10 | `modules/sec-consent-dsr` |  |
| `ops-runtime` | platform | node | B | core | L | P0 | 10 | `modules/ops-runtime` |  |
| `test-browser` | tooling | ts-next | B | core | L | P0 | 8 | `modules/test-browser` |  |
| `ops-deploy-kit` | platform | cross | B | core | M | P0 | 11 | `modules/ops-deploy-kit` |  |
| `auth-credentials` | platform | node | B | core | M | P0 | 8 | `modules/auth-credentials` |  |
| `auth-sessions` | platform | node | B | core | M | P0 | 9 | `modules/auth-sessions` |  |
| `auth-bootstrap` | platform | node | B | core | S | P0 | 10 | `modules/auth-bootstrap` |  |
| `rbac` | platform | node | B | core | L | P0 | 10 | `modules/rbac` |  |
| `auth-access` | platform | node | B | core | L | P0 | 11 | `modules/auth-access` |  |
| `tenancy-rls` | platform | node | B | core | L | P1 | 10 | `modules/tenancy-rls` |  |
| `tenancy-app-scoped` | platform | node | B | core | M | P0 | 12 | `modules/tenancy-app-scoped` |  |
| `jobs-queue` | platform | node | B | core | M | P0 | 8 | `modules/jobs-queue` |  |
| `jobs-scheduler` | platform | node | B | core | M | P0 | 9 | `modules/jobs-scheduler` |  |
| `storage-kit` | platform | node | B | core | M | P0 | 11 | `modules/storage-kit` |  |
| `data-csv` | platform | node | B | core | M | P0 | 9 | `modules/data-csv` |  |
| `int-webhooks` | platform | node | B | core | M | P0 | 9 | `modules/int-webhooks` |  |
| `jobs-outbox` | platform | node | B | core | L | P0 | 10 | `modules/jobs-outbox` |  |
| `comms-email` | platform | ts-next | B | core | L | P0 | 11 | `modules/comms-email` |  |
| `comms-notify` | platform | node | B | core | L | P0 | 12 | `modules/comms-notify` |  |
| `pay-gateway` | platform | node | B | core | L | P1 | 11 | `modules/pay-gateway` |  |
| `pay-billing` | platform | node | B | core | L | P1 | 13 | `modules/pay-billing` |  |
| `doc-pdf` | platform | node | B | core | M | P1 | 9 | `modules/doc-pdf` |  |
| `ai-gateway` | platform | node | B | core | M | P1 | 9 | `modules/ai-gateway` |  |
| `ai-structured-output` | platform | node | B | core | M | P1 | 10 | `modules/ai-structured-output` |  |
| `ai-controls` | platform | cross | B | core | M | P1 | 11 | `modules/ai-controls` |  |
| `ai-eval-review` | tooling | ts-next | B | core | M | P1 | 12 | `modules/ai-eval-review` |  |
| `py-llm-kit` | platform | python | B | core | S | P1 | 10 | `modules/py-llm-kit` |  |
| `seo-kit` | platform | ts-next | B | core | L | P1 | 9 | `modules/seo-kit` |  |
| `design-dataviz-palette` | design | ts-next | B | core | M | P0 | 8 | `modules/design-dataviz-palette` |  |
| `design-brand-assets` | design | ts-next | B | core | M | P0 | 8 | `modules/design-brand-assets` |  |
| `design-doctrine` | design | cross | B | core | S | P0 | 8 | `modules/design-doctrine` |  |
| `design-lint` | tooling | node | B | core | M | P0 | 9 | `modules/design-lint` |  |
| `content-blog` | ui | ts-next | B | core | L | P1 | 10 | `modules/content-blog` |  |
| `themes-core` | design | ts-next | B | core | L | P0 | 9 | `modules/themes-core` |  |
| `themes-ops` | design | ts-next | B | core | M | P1 | 8 | `modules/themes-ops` |  |
| `themes-marketing` | design | static | B | core | L | P1 | 9 | `modules/themes-marketing` |  |
| `themes-expressive` | design | ts-next | B | stretch | S | P2 | 8 | `modules/themes-expressive` |  |
| `flutter-app-kit` | ui | flutter | B | stretch | M | P2 | 8 | `modules/flutter-app-kit` |  |
| `ui-atoms` | ui | ts-next | B | core | M | P0 | 8 | `modules/ui-atoms` |  |
| `design-theme-runtime` | ui | ts-next | B | core | L | P0 | 9 | `modules/design-theme-runtime` |  |
| `server-actions` | platform | ts-next | B | core | M | P0 | 8 | `modules/server-actions` |  |
| `ui-forms` | ui | ts-next | B | core | L | P0 | 9 | `modules/ui-forms` |  |
| `ui-feedback` | ui | ts-next | B | core | M | P0 | 9 | `modules/ui-feedback` |  |
| `ui-overlays` | ui | ts-next | B | core | M | P0 | 10 | `modules/ui-overlays` |  |
| `ui-notices` | ui | ts-next | B | core | S | P0 | 13 | `modules/ui-notices` |  |
| `ui-layout-nav` | ui | ts-next | B | core | L | P0 | 9 | `modules/ui-layout-nav` |  |
| `marketing-ui` | ui | ts-next | B | core | M | P1 | 11 | `modules/marketing-ui` |  |
| `shell-app` | ui | ts-next | B | core | L | P0 | 11 | `modules/shell-app` |  |
| `auth-ui` | ui | ts-next | B | core | M | P0 | 12 | `modules/auth-ui` |  |
| `admin-console` | ui | ts-next | B | core | L | P0 | 13 | `modules/admin-console` |  |
| `shell-public` | ui | ts-next | B | core | L | P1 | 12 | `modules/shell-public` |  |
| `ui-data-views` | ui | ts-next | B | core | L | P0 | 11 | `modules/ui-data-views` |  |
| `ui-command` | ui | ts-next | B | core | L | P0 | 12 | `modules/ui-command` |  |
| `ui-form-flows` | ui | ts-next | B | core | L | P0 | 10 | `modules/ui-form-flows` |  |
| `ui-dataviz-core` | ui | ts-next | B | core | L | P0 | 9 | `modules/ui-dataviz-core` |  |
| `ui-charts` | ui | ts-next | B | core | L | P0 | 12 | `modules/ui-charts` |  |
| `page-templates-core` | ui | ts-next | B | core | L | P0 | 12 | `modules/page-templates-core` |  |
| `shell-pwa` | ui | ts-next | B | stretch | M | P2 | 10 | `modules/shell-pwa` |  |
| `page-dashboards` | ui | ts-next | B | core | L | P0 | 13 | `modules/page-dashboards` |  |
| `static-ui-kit` | ui | static | B | core | M | P1 | 8 | `modules/static-ui-kit` |  |
| `seo-static-kit` | ui | static | B | core | M | P1 | 11 | `modules/seo-static-kit` |  |
| `electron-shell` | platform | electron | B | core | M | P1 | 8 | `modules/electron-shell` |  |
| `dom-workflow` | platform | node | B | core | L | P1 | 11 | `modules/dom-workflow` |  |
| `dom-membership` | platform | node | B | core | M | P1 | 12 | `modules/dom-membership` |  |
| `dom-booking` | platform | node | B | core | M | P1 | 12 | `modules/dom-booking` |  |
| `dom-crm-tasks` | platform | node | B | core | M | P1 | 12 | `modules/dom-crm-tasks` |  |
| `ui-motion-kanban` | ui | ts-next | B | stretch | M | P2 | 13 | `modules/ui-motion-kanban` |  |
| `dom-client-portal` | vertical | node | B | core | M | P1 | 13 | `modules/dom-client-portal` |  |
| `vertical-institution-os` | vertical | ts-next | B | core | M | P1 | 13 | `modules/vertical-institution-os` |  |
| `city-portal-kit` | vertical | static | B | core | M | P1 | 12 | `modules/city-portal-kit` |  |
| `py-runtime` | platform | python | B | core | M | P1 | 8 | `modules/py-runtime` |  |
| `ops-deploy-targets` | platform | cross | B | core | M | P1 | 10 | `modules/ops-deploy-targets` |  |
| `vertical-content-engine` | vertical | ts-next | B | core | M | P1 | 14 | `modules/vertical-content-engine` |  |
| `py-security` | platform | python | B | core | L | P1 | 8 | `modules/py-security` |  |
| `py-data` | platform | python | B | core | L | P1 | 9 | `modules/py-data` |  |
| `py-telegram` | platform | python | B | core | M | P1 | 9 | `modules/py-telegram` |  |
| `process-pack` | process | cross | B | core | L | P1 | 9 | `modules/process-pack` |  |
| `tpl-saas-dashboard` | template | ts-next | C | core | L | P0 | 14 | `templates/saas-dashboard` |  |
| `tpl-institution-os` | template | ts-next | C | core | L | P1 | 15 | `templates/institution-os` |  |
| `tpl-content-engine` | template | ts-next | C | core | L | P1 | 15 | `templates/content-engine` |  |
| `tpl-fastapi-service` | template | python | C | core | L | P1 | 11 | `templates/fastapi-service` |  |
| `tpl-telegram-bot` | template | python | C | core | L | P1 | 13 | `templates/telegram-bot` |  |
| `tpl-marketing-static` | template | static | C | core | L | P1 | 12 | `templates/marketing-static` |  |
| `tpl-marketing-next` | template | ts-next | C | core | L | P1 | 14 | `templates/marketing-next` |  |
| `tpl-city-portal` | template | static | C | core | L | P1 | 13 | `templates/city-portal` |  |
| `tpl-desktop-electron` | template | electron | C | core | L | P1 | 12 | `templates/desktop-electron` |  |
| `recipes-hardening-deploy` | process | cross | C | core | M | P1 | 12 | `recipes/hardening` |  |
| `recipes-integrations` | process | cross | C | core | M | P1 | 14 | `recipes/integrations` |  |
| `recipes-app-features` | process | cross | C | core | M | P1 | 14 | `recipes/features` |  |
| `recipes-verticals` | process | cross | C | core | M | P1 | 14 | `recipes/verticals` |  |
| `catalog-site` | tooling | ts-next | C | core | L | P1 | 14 | `tools/catalog` | `apps/kitchen-sink/**`, `CATALOG.md` |
| `e2e-generated-apps` | tooling | cross | C | core | L | P0 | 16 | `tests/e2e` | `docs/COLDSTART.md` |
| `foundry-entry` | process | cross | C | core | M | P0 | 15 | `FOUNDRY.md` | `README.md`, `CLAUDE.md`, `docs/PASTE-PROMPT.md`, `tools/entry/skill/SKILL.md` |
| `final-scan-and-docs` | tooling | cross | C | core | M | P0 | 17 | `tools/final` | `STATUS.md`, `README.md` |

---

## Appendix B: lessons and the mechanism that keeps them

A seed of the lesson ledger (the full ledger of 1,178 lessons is `docs/synthesis/LESSONS-LEDGER.json`). Each row names the unit and the kind of mechanism; test titles follow `[INV-<module>-<n>] <sentence>`.

| Lesson (paid for in a surveyed app) | Unit | Mechanism |
|---|---|---|
| A fallback admin password and fallback session-signing secret applied when env vars were unset, and the README documented it | `auth-sessions`, `auth-credentials`, `core-config-env` | Tests "denies every request when no operator hash is configured, in every APP_ENV" and "no code path derives a credential from a literal", both with probes; C12 fail-open scan; e2e production guard |
| The first managed-Postgres deploy died because multi-statement migration files need the postgres-js simple-query path that PGlite's exec path hides | `db-migrate`, `e2e-generated-apps`, `ops-deploy-kit` | Real-Postgres leg for `db-migrate` and the generated-app Postgres leg; `doctor --prod`; RUNBOOK morning-after checklist |
| Handlers existed that nothing ever called (no scheduler tick) | `jobs-scheduler`, `ops-deploy-kit` | `doctor --prod` requires a registered job and the cron secret; morning-after checklist |
| The migration runner used a 32-bit checksum, no lock, and recorded the ledger outside the transaction | `db-migrate` | sha256 checksums, advisory lock, ledger insert in the migration transaction (tests with probes); destructive-migration refusal |
| A host forces `NODE_ENV=production` during build, so "is production" checks misfired | `core-config-env` | Explicit `APP_ENV`; `isProduction()` never trusts `NODE_ENV` alone |
| Committed development keys in an example env file were reused in production | `core-config-env` | Generated `.env.example` with `CHANGE_ME_*`; committed-dev-secret denylist; production boot refusal naming the variable |
| `AUTH_DISABLED` documented as on in a live demo | `auth-bootstrap`, `core-config-env` | One home for dev bypasses behind `assertNotProduction()`; boot-failure test per flag |
| A debug route echoed the start of the database URL | `ops-runtime` | Health returns booleans only; test that no env value appears in any response |
| A health check that cannot fail; optional dependency down failed the deploy healthcheck | `ops-runtime` | Real database round trip; optional dependencies reported but not failing readiness; test that a down database yields 503 |
| Placeholders copied from `.env.example` were deployed as real secrets; a production signing key was derived from the database URL when no secret was set | `core-config-env`, `auth-credentials` | Placeholder counts as unset; no derived keys; refuse to boot naming the variable (probes) |
| `setInterval` turned a rejected promise into a process crash; a slow job started again; replicas ran every job N times | `jobs-scheduler` | Catch-all wrapper, in-flight tracking and lease tests; `NEXT_PHASE` guard so builds never run jobs |
| Session token stored raw; privilege change did not rotate | `auth-sessions` | `[INV-auth-sessions-1]` hash only (probe); rotation and `revokeAll` tests |
| Account enumeration through different registration and reset responses | `auth-credentials` | Byte-identical bodies and comparable timing test with a mocked clock |
| 64 hand-rolled overlays with no dialog role, 146 native `alert`/`confirm` calls, focus lost on close | `ui-overlays` | Radix primitives; specimen per overlay with role, accessible name, focus trap, Escape and focus-return tests; C15 |
| 7,537 raw palette classes and no semantic token use in one app | `design-lint`, `design-tokens-contract` | Lint with thousands of findings on a calibration fixture and near zero on a tokenised one; C14 |
| Muted ink at 3.97:1; a dark-mode muted ink; a gold and a muted that failed; a kicker pink | `themes-core`, `themes-ops`, `themes-marketing` | Authored fixes and the data-driven `pairs` gate over every theme and mode (C16); the two historic regressions are named rows |
| Orange used in a chart failed against its surface; a focus ring hidden by layer order | `design-tokens-contract`, `design-base-css` | Named `pairs` rows; unlayered focus ring that `outline-none` cannot remove |
| jsdom axe cannot check colour contrast | `catalog-site` | Real-browser axe pass per theme and mode in the kitchen-sink; claim limited accordingly |
| `next/font/google` needs the network at build | `design-brand-assets` | Self-hosted `@fontsource` subsets; test that no remote font URL appears in generated CSS |
| A 2,031-line hand-written style guide rotted | `catalog-site`, `design-theme-runtime` | Specimen route and gallery generated from every `specimens.tsx` |
| Slot and stock races in booking; double-spent capacity | `dom-booking`, `db-integrity` | Advisory locks and `SKIP LOCKED`, optimistic concurrency with 409; concurrency tests on real Postgres |
| The browser redirect was treated as proof of payment; the intent was not written before redirecting the payer | `pay-gateway`, `jobs-outbox` | Server-to-server verification with amount and currency match; three-path idempotent fulfilment tests (redirect, webhook, poll); exactly-once send claim with an `UNCONFIRMED` state |
| A webhook route that fell back to a public sandbox secret and had no rate limit | `int-webhooks`, `sec-rate-limit` | Reject when the secret is unset; rate-limited route test |
| The left-most `X-Forwarded-For` value is client-controlled; `trust proxy: true` trusted it | `sec-http-guards`, `sec-rate-limit`, `auth-credentials` | Count from the right using the number of proxies operated; hops 0 ignores all headers; a short chain is unknown, not left-most; tests with probes |
| Approval rules enforced per entry point and bypassed from a second one | `dom-workflow`, `tpl-telegram-bot` | One approval service; test that every entry point calls it |
| Markdown renderer emitted raw HTML; CSV export executed formulas | `content-blog`, `data-csv` | Linear-time renderer that never emits raw HTML; formula-cell escaping test |
| A mock-success fallback in an API client hid a failing backend | `recipes-verticals` (reference-rolo), `ui-feedback` | Defects-not-to-copy recipe; tri-state fetch contract with honest error states |
| Tokens and passwords committed in deploy scripts and inventory files | `guard-scanners` | C11 secret-shape scan; reports never include values; templates read tokens from the environment only |
| Client names, hostnames and chat ids in code and examples | `guard-scanners` | C13 denylist generated from the repository list and the identifier classes in the secrets report |
| Cron and webhook endpoints callable without a secret | `jobs-scheduler`, `int-webhooks` | Cron endpoint guard test; reject-when-unset tests |
| Hosted CI lost for weeks to billing failures | `release-gates` | Local gate is authoritative; workflow templates optional |

---

## Appendix C: seed capability vocabulary and error catalogue

`tools/schema/capabilities.json` (built by `foundry-schemas`) is the authoritative closed vocabulary; this excerpt shows the naming style and the default provider per capability, derived from the plan. A module's `provides` and `discover.capabilities` may use only names in that file; an unknown name fails C01.

| Capability | Default provider | Alternates or notes |
|---|---|---|
| `config.env` | `core-config-env` | |
| `error.model` | `core-errors` | |
| `log.structured` | `core-observability` | `ops-observability` (stretch) for tracing |
| `id.generate`, `money.minor-units`, `time.zone` | `core-ids-utils`, `core-money`, `core-time` | |
| `db.client`, `db.migrate` | `db-client`, `db-migrate` | |
| `db.integrity`, `db.concurrency` | `db-integrity` | |
| `security.http-guards`, `security.headers`, `security.ssrf` | `sec-http-guards`, `sec-headers-ssrf` | |
| `rate.limit` | `sec-rate-limit` | memory store; Redis store |
| `audit.log` | `sec-audit-log` | |
| `privacy.consent` | `sec-consent-dsr` | |
| `auth.credentials`, `auth.session`, `auth.bootstrap` | `auth-credentials`, `auth-sessions`, `auth-bootstrap` | exclusive: `auth.session` |
| `crypto.field` | `sec-field-crypto` | local HKDF key provider; a KMS adapter is a recipe |
| `app.baseline` | `app-baseline` | README, LICENSE, ignore rules, notices |
| `process.adr-trace` | `adr-trace-kit` | |
| `authz.rbac`, `authz.route-wall` | `rbac`, `auth-access` | |
| `tenant.scope` | `tenancy-app-scoped` | `tenancy-rls` (exclusive with the first) |
| `jobs.queue`, `jobs.schedule`, `jobs.outbox` | `jobs-queue`, `jobs-scheduler`, `jobs-outbox` | |
| `storage.object` | `storage-kit` | memory, local, S3-compatible drivers |
| `webhook.inbound`, `webhook.outbound` | `int-webhooks`, `jobs-outbox` | |
| `email.send` | `comms-email` | SMTP or API driver |
| `notify.channel`, `notify.whatsapp` | `comms-notify` | |
| `pay.gateway`, `pay.billing` | `pay-gateway` (Razorpay), `pay-billing` (Stripe) | `verified-offline` |
| `doc.pdf` | `doc-pdf` | |
| `data.csv` | `data-csv` | |
| `ai.gateway`, `ai.structured`, `ai.controls`, `ai.eval` | `ai-gateway`, `ai-structured-output`, `ai-controls`, `ai-eval-review` | |
| `seo.head`, `seo.static` | `seo-kit`, `seo-static-kit` | |
| `content.markdown`, `content.legal` | `content-blog` | |
| `design.tokens`, `design.themes`, `design.runtime`, `design.lint`, `design.doctrine` | `design-tokens-contract`, `themes-*`, `design-theme-runtime`, `design-lint`, `design-doctrine` | |
| `ui.primitives`, `ui.forms`, `ui.overlays`, `ui.feedback`, `ui.table`, `ui.command`, `ui.chart` | `ui-atoms`, `ui-forms`, `ui-overlays`, `ui-feedback`, `ui-data-views`, `ui-command`, `ui-charts` | alias `ui-primitives` resolves to the primitives bundle |
| `ui.shell.app`, `ui.shell.public`, `ui.page.list-detail-settings`, `ui.page.dashboard` | `shell-app`, `shell-public`, `page-templates-core`, `page-dashboards` | |
| `desktop.shell` | `electron-shell` | |
| `py.runtime`, `py.security`, `py.data`, `py.telegram`, `py.llm` | the `py-*` modules | |
| `test.world`, `test.browser` | `test-vitest-pglite`, `test-browser` | |
| `process.agent-docs`, `process.release-gates` | `agent-docs-kit`, `release-gates` | |
| `verify.static`, `verify.runtime` | `module-verify`, `module-verify-runtime` | tooling, not copied into apps |

Error catalogue seed (`tools/schema/errors.json`; each entry has a cause line and a `Fix:` line): `FND-E001` usage error; `FND-E010` unknown module or alias (prints the nearest ids); `FND-E011` required id missing or at a different `api` major; `FND-E012` capability conflict (two providers of an exclusive capability); `FND-E020` lock missing or schema mismatch; `FND-E021` managed file drifted; `FND-E030` merge conflict (exit 3, `UPGRADE-REPORT.md` written); `FND-E031` `--major` required; `FND-E040` required env missing or placeholder in production; `FND-E041` secret shorter than `min_length`; `FND-E050` verification failed (names the check); `FND-E051` probe did not break its test; `FND-E060` Postgres sandbox unavailable (module becomes `verified-partial`); `FND-E090` environment problem (Node, git, port). Exit codes are 0, 1, 2, 3 and 4 as in 5.1.

---

## Appendix D: draft of `FOUNDRY.md` (starting text for `foundry-entry`)

The tables are generated from `registry.json`; the numbers in this draft are placeholders. The finished file is at most 120 lines and is linted against `foundry help`.

```
# Foundry
Reusable modules, templates and a design system for new apps. Source is copied into your app; nothing is published.
Run: node "$FOUNDRY_HOME/bin/foundry.mjs" <command>   (alias it to `foundry`; FOUNDRY_HOME is this directory)

## Decide (generated from registry.json)
| I want to build                          | Start from                                             |
| Dashboard, internal tool, SaaS           | foundry new <dir> --template saas-dashboard            |
| School, gym, club, clinic spine          | foundry new <dir> --template institution-os --option profile=gym|school|generic |
| Content and social ops with AI drafts    | foundry new <dir> --template content-engine            |
| Python API or service                    | foundry new <dir> --template fastapi-service           |
| Telegram bot, approvals                  | foundry new <dir> --template telegram-bot              |
| Marketing site (no build / Next)         | --template marketing-static | marketing-next           |
| City or directory portal                 | --template city-portal                                 |
| Desktop app                              | --template desktop-electron                            |
| Mobile (Flutter)                         | foundry tokens build --target dart  + recipes/verticals/reference-rolo |
| Something else                           | foundry search "<words>"; no match -> build it in the app and say so   |

## Do
1. foundry search "<need>"          find modules; foundry show <id> reads its AGENT.md
2. foundry plan template:<t> [--option k=v]    dry run: modules, env, migrations, conflicts
3. foundry new <dir> --template <t> --theme <id>   scaffold (offline, under a minute)
4. foundry add <id...>              add modules to an existing app; foundry remove <id>
5. npm run dev, then npm run verify, then foundry env --prod, then foundry doctor --prod, then deploy

## Rules
- Read only the AGENT.md of modules you touch. Never read .foundry/base or the catalog.
- Managed modules are never edited. Owned modules may be edited; foundry upgrade merges.
- Tokens only. Config only through each module's env.ts. No secret has a default.
- Do not hand-write sessions, hashing, rate limiting, webhooks, money math, migrations, audit logs.
- If nothing fits: build it in the app, add a line to docs/PROGRESS.md under "Foundry gaps".
- Fixes: fix in Foundry with a test, then foundry fleet status and foundry upgrade in each app.

## More
CATALOG.md (one line per module)  catalog/index.html (browser)  recipes/  tools/schema/errors.json (foundry explain FND-Exxx)
Status words: verified, verified-partial, verified-offline, draft. Counts: <N> modules, <N> templates, <N> recipes, <N> themes.
```

---

End of specification.
