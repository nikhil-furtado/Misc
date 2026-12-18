# Judge verdict, lens: builder feasibility and verification

Judge: feasibility panel member. Question asked: can parallel AI agents actually build and verify this in one long session, are the units independent with clear contracts, is the quality bar mechanically enforceable, is anything over-engineered or unverifiable, and does the proposal survive contact with the real cluster candidates?

## 0. Verdict

| Proposal | Score | One line |
|---|---|---|
| A (boring shelf, stack-first) | 80 | Smallest and most buildable plan, simplest copy-in mechanics, honest gates and cut line. Weaker anti-vacuity (no mutation probes) and a leaky cut line. |
| C (design-system-first, agent-ergonomic) | 72 | Strongest mechanical bar and builder tooling (probes, kit tests, brief and build-queue, alias reconciliation). Biggest scope, heaviest machinery, human gate, truncated unit table, core verticals that depend on stretch units. |
| B (capabilities and archetypes) | 63 | Best coverage ledger and honest toolchain inventory, best port-contract idea. Heaviest abstraction stack, largest integration surface, several concrete plan defects (duplicate dest, tier-A gate needs a tier-B unit, docker and git-history dependence). |

Winner on this lens: A. The final spec should be A's skeleton with C's verification and builder-orchestration mechanisms and B's provenance and port-contract ideas grafted in (section 6).

## 1. How I verified (not skimmed)

I read all three proposals end to end, then checked them against the real material with scripts (scratchpad only, nothing in the source repos or the Misc git state was touched):

1. Parsed each proposal's Appendix A unit table and mapped every absorbed candidate id against the 10 cluster JSON files (522 records, 521 unique ids; `offline-write-queue` appears in two clusters). Real priority split is P0 82, P1 274, P2 165.
2. Rebuilt a unit-level dependency graph from each candidate's `depends_on` (with the 16 unresolved dependency names mapped to their real ids) and checked it for cycles, tier-order violations (the rule enforced by `tools/check_build_plan.py`), and core-to-stretch leaks. At candidate level the graph is a clean DAG (0 cycles), so every cycle below was introduced by merging candidates into units.
3. Summed raw candidate effort per unit (S 0.5, M 1, L 1.5) and compared it with each proposal's declared unit effort. Measured primary-source line counts in the real repos for the heaviest units.
4. Checked the unit tables against `tools/check_build_plan.py` (unique ids and dest, enums, tier ordering, cycles).
5. Checked the build environment: Node 22.23, npm 10.9, pnpm 10.28, Python 3.13 with pytest 9.1, ruff present, Postgres 16 binaries at `/usr/lib/postgresql/16/bin` with a `postgres` user, redis-server, Google Chrome and Xvfb present, Playwright browsers not cached, no Flutter or Dart, 4 cores and 15 GB RAM, session runs as root, docker CLI present but no daemon running, public npm reachable through the proxy.
6. Spot-checked factual claims against the repos (Next, Tailwind, Drizzle versions; `content-machine` file sizes; the evntx Datum token names and test file).

## 2. Measured facts (claims versus reality)

| Measure | A | B | C |
|---|---|---|---|
| Units (core / total) | 101 / 132 | 141 / 156 | 151 / 194 |
| Declared agent-days | about 120 core, 157 total | 166 core, 183 total | not stated anywhere, no per-unit effort column |
| Candidates absorbed (my count) | 359 (P0 82, P1 251, P2 26) | 417 (P0 82, P1 263, P2 72) | 479 shown plus 25 hidden by "(+N)" truncation = 504 claimed |
| Matches own headline numbers | yes, but P1 and P2 totals quoted as 273 and 166 (real 274 and 165) | exactly | cannot be reproduced: table shows "first five", full lists said to be in a BUILD-PLAN.json and a `units.py` that do not exist |
| Raw absorbed effort vs declared | 325 vs 157 (2.1x) | 375 vs 183 (2.1x) | 463 vs unstated (about 2.2x) |
| Core units whose absorbed raw effort is 3 or more agent-days | 29 of 101 | 30 of 141 | about 39 of 151 |
| Core units at 4.5 or more | 13 | 10 | about 14 |
| Unit-level dependency cycles (from cluster depends_on) | 6 components, 23 units | 3 components, 21 units | 5 components, 20 units |
| Tier-order violations as `check_build_plan.py` would flag them | 2 | 5 | 1 |
| Core units that depend on stretch or tail units | 16 | 5 | 12 (two verticals and one template carry most) |
| Duplicate dest strings | none | 4 recipe units share `recipes/<17 recipe dirs>` (validator fails) | none, but tooling dests conflict with the stated layout rule (see 3.3) |
| Size cap that is mechanically enforceable | yes, src_lines per module (S 600, M 1500, L 2500) | no (only doc line limits) | yes, 40 files, 2500 lines, 40 exports (C19) |
| Handles the 16 cluster dependency names that match no candidate id (`errors-core` x26, `ui-primitives` x25, `db-postgres` x6, `ui-overlay` x5, `rate-limit` x4, `logger`, `logging-core` ...) | no | no | yes (`aliases.json`, `alias-closure` test, `ui-primitives` bundle) |

All three compress candidate effort by about a factor of two. That is plausible for merging small guards that always change together, and implausible for units such as A `shell-public` (8 candidates, raw 8.0), B `agent-and-authoring-kit` (11 candidates), B `static-ui-kit` (9 candidates, about 110k source lines), B `conformance-runner` (8 candidates), C `marketing-shell-sections` (8) and A `design-tokens-contract` (6 candidates including the L-sized `tokens-core`). None of the proposals is uniquely wrong here; the spec has to fix it (MUST_FIX 3).

## 3. Proposal A

### Strengths (with evidence)

1. **Smallest credible scope and a real cut line.** 101 core units, about 120 agent-days, with an ordered stretch list and a rule that template options backed by stretch units stay hidden until the unit is `verified` in the registry (`billing=stripe` and `ai=llm`). That is the right way to keep a half-built core from exposing broken options.
2. **Copy-in mechanics that are the easiest to make true.** Flat `modules/<id>/` copied to `src/foundry/<id>/`, imports between modules are sibling-relative (`../core-errors/index`), so the tested artifact is byte-identical in Foundry and in an app with no path aliases, no codemods, no tsconfig generation. It also sidesteps drizzle-kit and Vitest alias problems that `@foundry/x` (B) and `@fnd/x` (C) have to configure in every app. A0 includes a spike proving Next, Vitest and tsc all accept the extension-less sibling imports before Tier B starts.
3. **Only five generated files** (`env.ts`, `schema.ts`, `middleware.ts`, route stubs, `.env.example`). Far less keystone risk than B's 14 contribution points or C's 13.
4. **The upgrade story is the most mechanical.** Managed mode (security-critical modules are overwritten, never merged, drift fails `doctor`) plus owned mode (pristine copy in `.foundry/base/`, `git merge-file`), `status --ci`, `fleet status`, `propose` back-port, and an upgrade rehearsal driver that runs on every release. Pristine bases live in the app, so no dependence on Foundry git history.
5. **Gates that are cheap enough to run per module.** G8 sandbox copy-in (closure copied to a temp tree with the real layout, then tsc and tests), `.verify/` receipts keyed on module, closure, toolchain and pins hash with `--changed`, jsdom axe per specimen and real-browser axe only at the template and kitchen-sink tier. On a 4-core box with many agents that is the only plan whose per-unit verification does not start a browser or run a package install.
6. **Concrete lessons-to-tests appendix** (30 lessons with module and exact test name), including the planet-group fail-open test, the isw auth-bypass flag, X-Forwarded-For, dev OTP code, and the `NODE_ENV` trap. `specimens.tsx` mandatory per UI module makes the catalog generated rather than hand-written (it cites the 2,031-line styleguide that rotted).
7. **Environment-aware.** PGlite twin, throwaway `initdb` helper using the Postgres 16 binaries, no Docker dependency, fonts via `@fontsource` so builds are offline, `verified-partial` and `verified-offline` statuses so nothing is silently claimed.
8. Claims about source files check out (`lib_publish.py` 4,455 lines, `lib_oauth.py` 1,887 lines, both verified).

### Weaknesses (with evidence)

1. **No mutation probes.** G4 only greps for a test name in a file. An empty test with the right name passes. The only anti-vacuity measure is "an adversarial verifier on a sample before Tier C". Risk of verification theatre across about 800 core lesson rows (the absorbed candidates carry 969 lessons, 801 in core units; A makes every lesson row require a named test, including pure design lessons that are not testable).
2. **Leaky cut line.** 16 core units depend (at candidate level) on stretch units. The concrete errors: `jobs-outbox` is stretch but `int-webhooks`, `comms-notify` and `dom-workflow` depend on `outbox-core`; `ai-gateway` (core) depends on `llm-pricing`, which A put in stretch `ai-cost-controls` (also a 2-cycle); `ui-data-table` depends on `list-filter-state` (stretch `search-pg`); `app-institution-os` depends on `crm-pipeline-core`, `recurring-checklist` and `qr-svg-encoder` through the gym vertical.
3. **Unit-level cycles and two tier violations.** Examples: `sec-http-guards` <-> `sec-rate-limit` (`cron-endpoint-guard` needs `rate-limit`, `rate-limit-core` needs `client-ip-trusted-proxy`); `design-tokens-contract` <-> `design-theme-runtime` (`motion-tokens` needs `base-css`); `ui-dataviz-core` <-> `ui-dataviz-charts` (`stat-tile` needs `chart-micro-meters`); a 12-unit ring through `design-doctrine` (it absorbs `ui-conventions-contract` and `shell-conventions-and-lint`, which depend on UI units that depend on `ui-scaffold`, which depends on the doctrine). Tier A `ui-scaffold` depends on Tier B `design-doctrine`, and Tier A `module-verify` depends on Tier B `ops-deploy-kit` (`verify-all-gate` needs `ci-github-actions`).
4. **Shared-file races in the builder protocol.** "Append a line to `pins.json`" and "finish by running `foundry index`" both write shared files from parallel builders.
5. **Provenance in copied files.** Real repo names are allowed in the manifest `sources` and theme `lineage`, and the manifest travels with the copy. Step 5 of resolution references `files.include`, which is not a field in the manifest schema table. Conflicts with "no client branding in modules" unless provenance is stripped on copy.
6. **Optimistic CLI sizing** ("about 1,500 lines" for a CLI with search, show, new, add, remove, wire, env, diff, accept, eject, propose, fleet, tokens, verify, catalog). It is split over two L units plus `module-verify`, which is probably adequate, but the 1,500 figure is not credible for the whole.
7. Python is thin by design (10 modules, 2 templates), Electron and Flutter are recipes only. That is a feasibility strength and a coverage weakness; for this lens it is neutral to positive.
8. Minor factual slips: P1 and P2 totals off by one; "getfit exact pin 15.5.23" is wrong (getfit is `^15.3.0`; nitksaa and stridez are the exact pins).
9. axe in jsdom cannot evaluate colour-contrast. Contrast is covered by the token gate and the template-level browser axe, but G11 as written overstates what jsdom proves.

## 4. Proposal B

### Strengths

1. **Best coverage ledger.** Appendix A lists every absorbed id; my recount matches the headline exactly (417 absorbed: P0 82, P1 263, P2 72), and Appendix B names every parked candidate with its layer, track and effort. Easiest of the three to turn into `BUILD-PLAN.json`.
2. **Port contract tests with a mandatory in-memory adapter** for every port. This is the best idea in any proposal for making adapter-bearing modules (jobs, storage, email, payments, rate-limit stores, sessions) verifiable offline and independent of the real provider.
3. **Provenance excluded from copy-in** (`PROVENANCE.md` not copied, module code and manifests carry no repo names, scanner R08 enforces). Cleanest answer to the brand-leakage constraint.
4. **Honest toolchain inventory** (Node 22, pnpm, Python 3.13, Postgres 16, no Flutter) and explicit "PGlite is not Postgres" rule: real Postgres 16 for tenancy, integrity, concurrency and queue units.
5. Adversarial second-agent verification on every Tier B and C unit with a guard-mutation check; maturity badges (`unit`, `install`, `e2e`); offline `advisories/*.json`; an explicit fold list to cut 156 units to 150 if needed; the secret rule is spelled out in six numbered mechanisms.

### Weaknesses

1. **Heaviest abstraction stack.** A capabilities vocabulary with default providers and `--use` overrides, a generated DI container with port bindings, 14 contribution points and aggregators, `extends`-merging archetypes, recipes as verified units, two migration streams. Every module must supply `adapters/`, `contrib/`, `mounts/`, `schema/`, four test directories (unit, port, lessons, integration), a smoke script, `PROVENANCE.md`, a typed CHANGELOG and a nine-heading AGENT.md. That raises per-unit cost beyond one agent-day and puts all risk in `cli-install` and `conformance-runner`, the keystone.
2. **Largest integration surface.** 9 archetypes (8 core including Electron), 17 recipes each with a Playwright journey applied to a fixture app, 4 template units, plus the sample-app e2e. That is 30 or more e2e journeys after 115 module units, on a 4-core machine.
3. **Concrete plan defects.**
   - Four recipe units share the dest string `recipes/<17 recipe dirs>`; `check_build_plan.py` rejects duplicate dest.
   - The Tier A gate ("generates, installs, upgrades and verifies") needs upgrade, but `cli-upgrade-fleet` is a Tier B unit.
   - 5 tier violations: `conformance-runner` (A) needs four Tier B shell and deploy units via the shell-conformance and `ci-github-actions` candidates; `contrast-gate` (A) needs `e2e-playwright-kit` (B); `agent-and-authoring-kit` (A) needs `requirements-trace-kit` (B); `content-calendar-approval` and `task-checklist` (B) need `tpl-onboarding-portal` (C).
   - The "no non-tail unit hard-depends on a tail unit" claim is false at candidate level (`institution-os` needs `stock-ledger` and `task-checklist`; `tenancy-membership` needs `auth-access-keys`; `deploy-and-ci-kit` needs `quality-budget-gates`; `agent-and-authoring-kit` needs `requirements-trace-kit`).
   - Template step `pnpm db:up` assumes Docker; the daemon is not running in this environment (no `dockerd`), and no PGlite default is stated for dev.
   - The 16-unit ring (`conformance-runner`, `design-doctrine`, `ui-package-scaffold`, `app-shell-dashboard`, `page-frame-states`, `pwa-mobile-shell`, `deploy-and-ci-kit`, and the UI chain) is the same doctrine-and-shell-conformance knot seen in A and C.
4. **Upgrade base comes from git history** (`git show <foundryCommit>:modules/...`). That fails when the app was copied from an uncommitted Foundry tree (which is exactly the state during the build session), when the Foundry history is squashed, or on another machine. A and C keep the pristine base inside the app.
5. **No mechanical size cap**, so "one agent-day per unit" is not enforceable; only README and AGENT.md line limits exist.
6. Core units with large unverifiable-offline surface (Stripe billing, payments, PDF via Chromium, Electron smoke needing a downloaded Electron binary and Xvfb, `mobile-shell` with 8 Flutter candidates and no toolchain, flagged tail but still in the plan).
7. Lesson verification relies on an agent re-checking guards (R09 is vague: "referenced by a test that asserts"); not mechanical.
8. Per-module `verify module` installs the closure into a blank fixture app (2 to 6 minutes by its own estimate) times 156 units on 4 cores.

## 5. Proposal C

### Strengths

1. **The most mechanical quality bar.** 25 numbered checks, `fnd verify <id> --strict` as the single definition of done, mutation probes (C25) for security invariants, a determinism check under `TZ=Asia/Kolkata` and `UTC`, a copy-in proof (C10), a kit test suite (unique ids and dest, DAG depth at most 5, tier ordering, central pins, alias closure, FOUNDRY.md lint), and about 40 deliberately bad fixture modules so the checks themselves are tested. This is the only proposal where "make the test able to fail" is enforced by tooling.
2. **Best builder orchestration.** `fnd brief <unit>`, `fnd build-queue`, three exemplar units built first and used as templates, sample BUILD-PLAN units that conform to the real schema, acceptance lists that end in a single command, a Stop hook for the fast subset.
3. **Only proposal that reconciles the cluster id disagreements** (16 dependency names that match no candidate; 51 dependency edges use `errors-core` or `ui-primitives` alone). Seeded `aliases.json`, `alias-closure` test, `ui-primitives` as a no-code bundle.
4. **Lessons modelled realistically**: `class: defect|design`, invariants with ids that tests must cite, probes only where severity is security. Avoids forcing vacuous tests for non-testable design lessons.
5. **Finest design-system granularity** (22 core design units: color-science, tokens-core, tokens-build, contrast-gate, base-css, class-merge-cn, type-system, font-pipeline, motion-tokens, display-preferences, theme-runtime, theme-switcher, palette-solver, tone-variants, dataviz-palette, doctrine, lint, specimen, gallery, three theme packs). Token role names track the real Datum file (`signal`, `signal-edge`, `on-signal`, `viz-seq-1..4`, `viz-context-1/2`), so extraction is cheaper than A's rename to `action`.
6. **Upgrade story is as complete as A's**: base copy in the app, vendor/scaffold/generated/detached zones, `--security-only` fleet upgrades, `backport`, codemods for breaking changes, an upgrade drill that includes a deliberate conflict.
7. PGlite default in dev (no Docker, no keys), provider twins refused in production, `FOUNDRY.md` linted against the CLI help.

### Weaknesses

1. **Largest scope** (151 core units plus 43 stretch, 194 total) with no agent-day figure and no per-unit effort column. Tier A alone is 26 units across three waves before Tier B can run.
2. **Human gate in an unattended session.** Wave A0 ends with "Nikhil reviews and freezes contract v1" and the three exemplars are "reviewed by hand". In a long autonomous session this is a stall point unless replaced by an automated freeze.
3. **Unit table is not reproducible.** Appendix A shows "first five" absorbed ids per unit and defers the rest to a `BUILD-PLAN.json` generated by `units.py`; neither exists. 25 candidate mappings (including the P0 `admin-shell-layout`) are hidden. The spec author cannot rebuild the plan from the document alone.
4. **Core verticals depend on stretch units.** `vertical-institution-core` needs `membership-lifecycle`, `crm-pipeline`, `task-checklists`, `ui-qr-scan`, `entity-resolution`, `attendance-geofence`, all stretch; `vertical-events-ticketing` needs `offline-write-queue`, `ui-qr-scan`, `versioned-document`, `entity-resolution`, `google-workspace-client`; `tpl-content-engine` needs `versioned-document` and `cache-kit`. FOUNDRY.md's headline "gym CRM" demo rests on those.
5. **Cycles and one tier violation**: `auth-sessions` <-> `rbac-core`, `jobs-queue` <-> `job-runs-scheduler`, `ai-review-queue` <-> `llm-structured-output`, `marketing-shell-sections` <-> `content-pages`, and a 12-unit UI ring through `design-doctrine` (Tier A) which depends on Tier B shell units. Layout rule (tooling goes to `modules/tooling/<id>`) contradicts the stated CLI home `tools/fnd/` and the top-level `conformance/` and `schemas/` directories that several units must own.
6. **Machinery cost per unit.** 25 checks, error-code catalogue with `fnd explain`, `--json` everywhere, synonyms file, `graph.json`, `status.json`, a closed capability vocabulary, `gallery.ts` per UI module, real-browser axe on every gallery state in two themes and both modes, real Postgres for every DB module. On 4 cores with many concurrent agents, running Vite plus Chrome plus Postgres per unit is the most resource-hungry verification of the three. `fnd-conformance` (25 checks, 40 fixtures, probes) is called out by the proposal itself as likely to overrun a day.
7. **Cold-start drill is unverifiable in the build.** "15 tool calls or fewer, measured from a transcript" needs an agent CLI and is nondeterministic; it is declared a release gate while also stated not to run in plain CI.
8. Requires a theme to define every contract role (about 60) in every mode, for 14 or more themes, by hand; A and B reduce this with solver-derived roles.
9. "Runs in CI" language throughout, but the project has no CI by constraint; local equivalents are not spelled out for the 8-minute gate-sample budget.

## 6. Grafts the final spec must adopt

From A:
1. Flat module layout with sibling-relative imports and byte-identical copy-in (no alias config).
2. Managed versus owned install modes with a header, `status --ci`, `fleet status`, `propose`, upgrade rehearsal as a release driver.
3. Five generated files only; add nav, permissions and jobs registration as thin app-owned registries, not as new generator points.
4. Verify receipts keyed on module, closure, toolchain and pins; G8 sandbox copy-in; per-module `size_budget`.
5. Cut line with ordered stretch list; options hidden until their backing unit is verified.
6. Appendix B (30 lessons mapped to exact test names) as the seed of the lesson list.
7. `verified-partial` and `verified-offline` statuses.

From B:
1. `PROVENANCE.md` excluded from copy-in and a brand and secret scanner over everything that is copied.
2. Port contract tests with an in-memory adapter for modules that wrap an external system (jobs, storage, email, payments, rate-limit stores, sessions); not for every module.
3. Adversarial second-agent verification per unit, maturity badges, offline `advisories/*.json`.
4. Explicit fold list and an honest toolchain inventory in the plan.
5. Recipe-level journey tests, but only for a small number (3 to 5) rather than 17.

From C:
1. `class: defect|design` lessons, invariant ids cited in test titles, mutation probes for security-severity invariants only.
2. `aliases.json` plus an `alias-closure` kit test, and `ui-primitives` as a no-code bundle.
3. `brief` and `build-queue` commands, three exemplar units built first, and an automated (not human) contract freeze.
4. Kit tests: unique ids and dest, DAG, depth cap, tier order, central pins, core-depends-only-on-core.
5. FOUNDRY.md linted against the CLI help; 120 to 150 line cap.
6. Vendor/scaffold/generated/detached zones for template-owned files, plus `backport` and `--security-only` fleet upgrades.
7. Per-UI-module `gallery.ts` (equivalent to A's `specimens.tsx`); fixtures of bad modules to test the checks; determinism check under two time zones.
8. Finer design-unit granularity (split `design-tokens-contract` and the theme packs as C does).

## 7. MUST_FIX (unresolved in all three)

1. **Cycle-free, tier-ordered unit graph.** Merging candidates created cycles in every plan (A 6 components, B 3, C 5). Generate the unit graph from cluster `depends_on` in the plan-building script and fail on any cycle or tier violation (`check_build_plan.py` already detects both). Seams that need to move, seen in at least one proposal each:
   - `ui-conventions-contract` into `ui-package-scaffold` and `shell-conventions-and-lint` into a late shell-conformance unit (never in Tier A doctrine). This is the common root of the large UI ring in all three.
   - `llm-pricing` into the gateway unit; `chart-micro-meters` into chart core; `motion-tokens` with `base-css`; `client-ip-trusted-proxy` with the rate limiter; `cron-endpoint-guard` with signed-link auth.
   - `verify-all-gate` away from `ci-github-actions` (module-verify must not need the deploy kit); `deploy-vercel-static-hosts` away from `seo-html-audit-gate`.
   - `auth-route-wall` and `rbac-custom-roles-grants` need one owner side; `job-runs-ledger` joins the queue unit.
   - `blog-engine`, `legal-pages-kit`, `seo-jsonld`, `site-identity` need a single ordering (identity, then JSON-LD, then markdown and blog).
2. **Cut-line integrity.** Add a script check that every core unit's dependencies are core, and decide each leak explicitly: promote `jobs-outbox` (`outbox-core`) and `llm-pricing` to core in A; promote `membership-lifecycle`, `crm-pipeline-core` and QR and offline pieces, or make them optional ports, in C's verticals; handle the five tail dependencies in B.
3. **Enforced unit size.** All plans compress raw candidate effort about 2x and about 30 core units per plan absorb 3 or more agent-days of raw effort. Adopt a mechanical rule (for example at most 3 absorbed candidates or raw weight at most 3, plus a src-line budget as in A and C), pre-declare split seams in each unit brief, and define an overrun protocol (split the unit mid-run, never extend it).
4. **No shared-file writes from unit builders.** Pre-seed one pins file from the cluster `external` lists in a Tier A unit; builders append requests to a per-unit file merged by the integrator. `registry.json`, `CATALOG.md`, `catalog/` and the lock-like indexes are generated only by the integrator step, never by a unit builder (A's "finish by running `foundry index`", and B's and C's committed-catalog drift checks, would otherwise collide across 100+ parallel units).
5. **Real Postgres in this build session.** Postgres 16 binaries exist but the session is root, so `initdb` refuses to run, and no daemon backs Docker. Ship one shared fixture (run as the `postgres` user via `runuser`, a unique data directory and port per agent, automatic teardown) and list which units require it (tenancy-rls, jobs-queue, db-migrate, db-integrity, db-concurrency, search, RLS golden tests). Never let a template default to `docker compose`.
6. **Compute budget.** 4 cores and 15 GB for many agents: define a concurrency cap for heavy jobs (tsc, vitest, next build, Chrome, Postgres) and keep browser-driven checks at the integration tier, not per unit.
7. **Provenance and brand leakage.** Provenance (repo names, paths) must live outside any file that is copied into an app. Build the denylist from `secrets-report.md` and the repo list and scan the copy-set.
8. **Anti-vacuous tests.** Keep a mechanical way to prove a lesson test can fail (C's probes) for security invariants, and do not demand tests for design lessons that cannot be tested.
9. **Reproducible plan generation.** Ship a deterministic `derive_build_plan` script (unit-to-candidate map in, `BUILD-PLAN.json` and a coverage ledger out, validated by `check_build_plan.py`). C's `units.py` is missing, B has duplicate dest strings, none of the three give per-unit `depends_on`.
10. **Replace human gates with automated ones.** Contract freeze should be "toy app generates, installs, upgrades, verifies" (B's gate, with the upgrade command moved to Tier A), not a reviewed-by-hand step.
11. **Contrast verification claim.** jsdom axe does not check colour contrast; state that contrast is proven by the token gate and one real-browser axe pass per theme and mode in the kitchen-sink.
12. **Alias reconciliation** (C only today): A and B builders will meet `errors-core` and `ui-primitives` in their briefs and silently invent names.
