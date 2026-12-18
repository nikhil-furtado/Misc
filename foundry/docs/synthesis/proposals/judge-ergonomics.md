# Judge verdict: FUTURE-USE ERGONOMICS

Scenario judged: six months from now Nikhil opens an empty folder with Claude Code and wants a new app. Criteria and weights: time to first deploy (25), discoverability at low context (25), believability of the upgrade path (20), cognitive load (15), would he or an agent keep using it (15).

## Verdict

| Proposal | Deploy 25 | Discover 25 | Upgrade 20 | Load 15 | Keep 15 | Total |
|---|---|---|---|---|---|---|
| A "boring shelf" | 19 | 16 | 18 | 13 | 9 | **75** |
| B capabilities + archetypes | 14 | 19 | 13 | 8 | 11 | **65** |
| C design-system-first, agent-ergonomic | 20 | 24 | 17 | 8 | 13 | **82** |

Winner: C. A is the runner-up and the best source for simplicity. B contributes the best mental model for "add a capability to an existing app".

## What I verified against the real material

- Candidate arithmetic: 521 unique ids, P0 82 / P1 274 / P2 165 (script over the ten cluster JSONs). B and C quote this correctly. A says P1 273 / P2 166 (it counts `offline-write-queue` once at P2). Immaterial.
- Every id in each proposal's Appendix A resolves to a real cluster candidate; no id is absorbed twice (C's one apparent double, `theme-presets-app`, is a split across two theme packs). All P0 are covered by all three (C's `admin-shell-layout` sits behind a truncated "(+1)" cell). Coverage claims are honest, so coverage does not separate them.
- Only C noticed that the clusters disagree with each other: 16 `depends_on` ids resolve to no candidate (`errors-core` 26 references, `ui-primitives` 25, `db-postgres` 6, `ui-overlay` 5, `rate-limit` 4, `logging-core`, `logger`, `authz-permission-matrix`, ...). A and B never mention it. Builders reading those briefs will chase ids that do not exist; C's `aliases.json` plus an `alias-closure` kit test is the right fix.
- Toolchain claims hold on this machine: Node 22.23, npm 10, pnpm 10.28, Python 3.13, pytest, ruff, git 2.43 (so `git merge-file` works), Docker, Postgres 16 binaries, redis-server, Chrome. No Flutter or Dart (B is right that Flutter cannot be verified here).
- Railway is the dominant deploy target in the surveys (about 20 of 25 platform surveys mention it), so A's Railway-first `railway up` path and C/B deploy kits are well aimed.
- Real incidents that bear on first deploy: stridez's first managed-Postgres deploy died because the postgres-js path had never run (PGlite was the dev default); nitksaa shipped handlers nothing called (no scheduler tick). These shape the MUST_FIX list.
- Reuse counts that matter for "what will the next app need": razorpay/payment-gateway/fulfilment are in 4 repos, whatsapp-cloud in 5, static-css-controls in 6, seo-static-site-kit in 3, email-sender in 6. A puts payments, WhatsApp, static CSS and static SEO behind its cut line ("stretch", built only after core is green); B and C keep payments in the core build (C also keeps WhatsApp core).

## Proposal A: strengths

- Lowest conceptual surface: five moving parts (registry, one CLI, copy-in modules, `pins.json`, `verify`), flat `modules/`, five generated files only, six daily commands.
- Best-defined first deploy: `new` (no network, 20 s) then `npm install && npm run dev` on PGlite with zero env vars, a guarded demo seed and a dev mail sink, then `npm run verify`, then `foundry env --prod` (lists exactly the variables still missing), then `railway up` with Dockerfile, `railway.json` and RUNBOOK. Nobody else gives the pre-deploy variable checklist as a command.
- Sibling-relative imports (`../core-errors/index`) make a module byte-identical in Foundry and in the app with no alias, tsconfig-paths or vitest-alias machinery, and they survive `--dest packages/foundry/src` in a monorepo. This is the cheapest way to avoid import rewriting.
- Cleanest believable upgrade promise: security-critical modules are `managed` (overwritten cleanly, drift is a `doctor` failure, customise only through ports), UI/design/process modules are `owned` (sha256 lock, pristine base, `git merge-file`). Plus `status --ci`, `fleet status`, `diff/accept/eject/propose`, `sync --pins`, and an upgrade rehearsal in the e2e suite that tests all of it on every run.
- Kitchen-sink app doubles as catalog and e2e target; install-all driver is a real conflict gate; options backed by unverified units are hidden by the CLI.
- Lowest maintenance burden; explicit cut line and promotion rule keep it small enough to stay alive.

## Proposal A: weaknesses

- Cut line demotes what the portfolio reuses most: Razorpay/payment gateway (4 repos), WhatsApp (5), static CSS controls (6), static SEO kit (3) are all stretch. Static SEO sites (3 repos) and the content engine have no template, only a recipe document, so "new marketing site" is the slowest path. A admits this in 11.6.
- Composition automation stops at five generated files (env, schema, middleware, route stubs, `.env.example`). Nav entries, jobs, permissions, audit actions, flags and health checks are wired by hand from each module's AGENT.md, so every `foundry add` into an existing app costs agent effort.
- Discovery is thinner than it looks: BM25-lite over title/summary/tags, no synonyms, no closed vocabulary, no `--json`, no "nothing fits" guard, and the entry document is described but never drafted. No measured cold-start test.
- Guidance when a module is missing says "build it in Foundry first, then add it" (section 10). From inside a client app that is a heavy detour and invites silent forking. C's "build in the app, say so, `backport` later" is more realistic.
- The generated app `CLAUDE.md` is "kept current by `foundry wire`" with no marker block, so it can clobber Nikhil's own notes.
- Provenance leaks into apps: manifest `sources` (real repo names) and theme `lineage` are explicitly allowed, and themes are copied into the app as owned files. That conflicts with the "no domain leftovers" spirit when an app is shared with a client.
- Solver-derived tokens (author about 25 colours, derive about 75 per mode) lean on `palette-solver`, which the cluster describes as a site-role solver (a P1 candidate), not a 110-token derivation. Believable for a new theme in an hour, risky for fidelity to the surveyed languages.
- Rule 1 (`index.ts` imports no `react`) sits awkwardly with `ui` modules that export components.

## Proposal B: strengths

- Best mental model for the user: "new app = archetype, add recipes". A recipe is a capability wired end to end with a journey test (`foundry add payments-india`), which is exactly the "add X to my existing app" ergonomics A lacks. `foundry plan` prints a one-screen dry run (modules, tables, env, mounts, conflicts) before anything is written.
- Shortest and cleanest drafted entry document (about 35 lines) and a capabilities glossary naming default providers and alternates, which answers "I need X".
- Neutral theme names and `PROVENANCE.md` excluded from copy-in: the best hygiene of the three. Offline advisory files and `verify upgrade` (install the previous commit, apply a local edit, upgrade, assert) are good.
- Covers the most archetypes (9, including static marketing, city portal, desktop shell) and keeps payments in the core build.

## Proposal B: weaknesses

- Slowest, noisiest first run: the walkthrough ends at `cp .env.example .env.local; fill 4 secrets; pnpm db:up && pnpm db:migrate && pnpm dev`. That needs Docker or a local Postgres and hand-filled secrets, and with no secrets `auth-credentials` fails closed, so there is no sign-in until the person acts. `foundry new` itself installs, typechecks and runs 600+ tests. No PGlite zero-config dev path for apps, and no deploy step in the walkthrough.
- Upgrade base is read with `git show <foundryCommit>` from the local Foundry checkout. If the Misc repo is shallow, rebased or moved, every file degrades to a conflict. A and C commit a pristine base into the app instead. Archetype skeleton changes are report-only.
- Highest concept count at the user surface: modules, recipes, archetypes, capabilities, ports, bindings, 14 contribution points, two migration streams, `--with/--option/--use/--bind/--mount`, layers L0 to L5, maturity badges.
- AGENT.md allows 300 lines (A 60, C 90), which defeats low-context reading; `src/` may not import `react` (R06) while L3 UI modules are React.
- No cold-start measurement, no `--json` output, no stamped marker block for the app CLAUDE.md. 156 units and 183 agent-days is the largest plan.

## Proposal C: strengths

- Purpose-built for agent use, and it measures it: FOUNDRY.md capped at 120 lines and linted so every `fnd` command it names exists; token budgets per step; `search` at most 12 lines and `show` at most 80; `--json` and stable exit codes everywhere; `FND-Exxx` errors each with a `Fix:` line; closed capability vocabulary with synonyms; a "no module fits: build it in the app" message that stops agents forcing near-misses; a cold-start drill (empty directory to green `verify --app` in 15 tool calls or fewer) as a release gate.
- Keeps the agent on the kit: stamped `CLAUDE.md` block between markers (own notes untouched), do-not-hand-write list, and `fnd doctor` flagging re-implementations (bcrypt, jsonwebtoken, raw HMAC on a webhook route).
- Zero-config dev like A (PGlite, deterministic provider twins, auto-generated random dev secrets in a git-ignored `.env.local`), production boot refuses placeholders by variable name, and e2e step 6 proves it.
- Upgrade story is the most complete: committed `.foundry/base`, vendor/scaffold/generated/detached zones, `upgrade --propose`, `backport`, `detach`, fleet and `doctor --ci` (fails on an unapplied security advisory older than 14 days), codemods for breaking changes, and theme overrides kept in `overrides.css` with the contrast gate run over the final cascade. An upgrade drill in e2e.
- Widest practical coverage for the likely next app: 8 core templates with profiles (saas/ops, school/gym/clinic, events, content engine, fastapi, telegram, static marketing, Next marketing), payments, WhatsApp, GST and Stripe in core, and `fnd theme derive` from a seed colour. Only proposal that reconciles the cluster id mismatches.
- Most contribution points (env, boot, middleware, routes, db, nav, permissions, jobs, health, settings, css, audit, docs), so `fnd add` needs 3 lines of wiring or none.

## Proposal C: weaknesses

- Heaviest to build and maintain: 151 core + 43 stretch units, a roughly 3k-line CLI, 25 conformance checks with about 40 fixture modules, mutation probes, catalog site, component gallery. Highest risk that some of it lands half-verified. The ergonomic promise depends on the CLI and generated registries being rock solid.
- Highest cognitive load behind the entry document: 60 roles per mode per theme, four zones times policies, 13 contribution kinds, `@fnd/<id>` alias plus generated `tsconfig.fnd.json` and vitest workspace map.
- No `fnd remove` (only `detach`), so a 62-module template cannot be pruned cleanly. Pristine bases for every vendor module double the code on disk and in grep results.
- Stop hook running a full `verify --app` each turn in generated apps will be slow and will get disabled; only the kit-side hook is scoped to a fast subset.
- Cold-start drill needs an agent CLI so it is not in plain CI. FOUNDRY.md template table is hand-written and could rot if a template is demoted.
- Lock stores an absolute `home` path.

## GRAFTS the final spec must adopt

1. From C: token-budgeted CLI output, `--json`, stable exit codes, `FND-Exxx` plus `Fix:` lines; `FOUNDRY.md` at most 120 lines, linted against the CLI help; the cold-start drill as a release gate recorded in `docs/COLDSTART.md`.
2. From C: `discover` metadata with a closed capability vocabulary, keywords, `when_to_use`, `not_for`, a synonyms file, and the "no module fits: build it in the app" message.
3. From C: stamped `CLAUDE.md` block between markers, the do-not-hand-write list, `doctor` detection of re-implemented capabilities, and `.foundry/base/<id>` committed pristine copies as the merge base (not B's `git show`).
4. From C: `catalog/aliases.json` plus `alias-closure` test to reconcile the 16 unresolved cluster ids; exemplar-first builds and an A0 contract freeze.
5. From C: theme `overrides.css` preserved across upgrades with the contrast gate over the final cascade; `fnd theme derive <hex>`; `backport`, `detach`, `upgrade --propose`.
6. From A: `foundry env --prod` pre-deploy missing-variable report, and the Railway first-deploy walkthrough (`new`, `dev`, `verify`, `env --prod`, `railway up`) with Dockerfile, `railway.json` and RUNBOOK in the default saas template.
7. From A: `managed` vs `owned` install modes (security-critical modules overwrite cleanly, customise via ports; UI/design/process are owned and merged), `status --ci`, `fleet status`, `sync --pins`, `--no-tests`.
8. From A: relative-import discipline so module bytes are identical in Foundry and apps with no alias plumbing (adopt where C's `@fnd` alias is not needed; at minimum keep the alias generation to one generated file).
9. From A: the kitchen-sink app as catalog and e2e target, the install-all conflict gate, the upgrade rehearsal, options hidden until their units are verified, flat module ids with a generated one-line-per-module `CATALOG.md`.
10. From B: recipes as runnable, journey-tested units (`add recipe:payments-india`) alongside archetypes; `plan` dry-run summary; capabilities glossary naming default provider and alternates; `PROVENANCE.md` excluded from copy-in; neutral theme ids; advisories as offline JSON; `verify upgrade` from the previous commit; `foundry bootstrap`.
11. From B: the drafted 35-line entry document shape (Decide table, five-step Do, short Rules) as the starting text for FOUNDRY.md.

## MUST_FIX (unresolved in all three)

1. Zero-context bootstrap. Everything depends on a one-time install of a user-level skill or pointer that the build session must not silently write. Spec must (a) put a pointer and a paste-ready one-line prompt at the Misc repo root, (b) provide an explicit `install-skills` step with `--print` first, (c) resolve the Foundry home from `FOUNDRY_HOME` or the CLI's own location, never from an absolute path baked into the lock, and (d) be exercised by the cold-start drill.
2. First deploy runs on real Postgres for the first time. PGlite-by-default dev (A, C) repeats stridez's UNSAFE_TRANSACTION failure unless the generated-app e2e also boots once on Postgres 16 with the postgres-js driver and migration runner. Add a `doctor --prod` preflight (env, driver, migrations applied, scheduler tick wired, health) and a post-deploy checklist step ("check logs the morning after", nitksaa D11).
3. Inner-loop cost of copy-in. Apps carry tens of thousands of module lines, tests and base copies. Default `test`/`typecheck` scripts must exclude module tests and `.foundry/` (run them in `verify` and CI), and the stamped CLAUDE.md must tell agents `.foundry/base` is not source.
4. Generated-file and shared-file safety: never rewrite the whole app `CLAUDE.md` or `package.json`; use marker blocks and key-level merges; track every scaffolded template file in the lock so skeleton fixes reach existing apps (A's `template_files` plus C's proposal patch).
5. Layering contradictions for UI modules: A rule 1 and B R06 forbid `react` in `index.ts`/`src` while `ui` modules are React. State the rule per layer (C's table is closest).
6. Provenance and brand must not reach apps: strip `sources`, `absorbs`, lineage and repo names on copy (B's PROVENANCE.md exclusion or C's strip), and use neutral theme ids.
7. Payments, WhatsApp, GST invoicing, static CSS and static SEO are the most reused capabilities and must be inside the core cut, with at least a static marketing template and a content-engine template.
8. A `remove`/prune command plus a template-size warning (C lacks `remove`; A and B have it), and a rule that the entry document's template table and module counts are generated from the registry so demoted units cannot be advertised.
9. Keep any app-side Stop hook to a fast subset (lock, drift, env, token lint), and keep full verify for CI, otherwise it will be turned off.
10. Missing-capability protocol: "build it in the app, say so, backport later" (C/B), not "build it in Foundry first" (A).
