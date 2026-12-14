# Judge verdict: COVERAGE AND FIDELITY TO WHAT EXISTS

Lens: does the architecture hold everything valuable that the surveys and cluster syntheses found (strongest modules, distinct design languages, domain verticals, hard-won lessons, the author's own process protocols), does it lose or distort anything, does it respect the real stack mix, and is it free of bias toward one repo.

## Verdict

| Proposal | Score | One line |
|---|---|---|
| A "boring shelf" | **54** | Best lesson ledger and best evidence-to-decision table, but the narrowest hold on the portfolio: biased toward the Next/Drizzle SaaS repos, 6 of 25 themes committed, verticals reduced to documents, static and payments pushed behind a cut line. |
| B capabilities and archetypes | **73** | Most even coverage across repos and stacks, all 25 design languages named, verticals as runnable archetypes, best provenance hygiene. Thin on doctrine, lessons and process protocols, and drops monorepos on an unsupported claim. |
| C design-system-first | **82** | Closest to the source material in design doctrine, token vocabulary, process protocols and lessons, the only one that reconciles the cluster id mismatches and supports workspaces. Held back by a truncated unit table, a large stretch tier and a few small distortions. |

Winner on this lens: C. The final spec should be C's skeleton for design, process and discovery with B's theme set, archetype coverage and provenance rules and A's lesson ledger and evidence tables grafted in.

## How I verified

1. Parsed every Appendix A unit table (A 132 units, B 156, C 194) and mapped each absorbed id against the 10 cluster JSONs (522 records, 521 unique ids; real split P0 82, P1 274, P2 165). No proposal invents an unknown id and none absorbs a candidate twice (C's one apparent double, `theme-presets-app`, is a deliberate split across two theme packs).
2. Cross-tabulated coverage by repo (using each candidate's `sources`, both "primary" role and any role), by stack track and by layer, separating core from stretch/tail.
3. Compared each proposal's theme list with the 25 preset ids the design cluster actually defines (8 app, 7 expressive, 10 marketing).
4. Compared each proposal's treatment of the dev-process cluster, the domain-verticals cluster, `lessons.md`, `secrets-report.md`, `stack-matrix.md`, `repos.md` and `top-modules.md`.
5. Checked stack claims against the repos (Next, Tailwind, Drizzle/Prisma versions, lockfile type, monorepo layout).

Measured results:

| Measure | A | B | C |
|---|---|---|---|
| Candidates absorbed (shown in tables) | 359 | 417 | 479 shown, about 25 more hidden by "(+N)", so about 504 |
| P0 absorbed | 82 of 82 (all core) | 82 of 82 (one, `admin-user-management`, sits in a tail unit) | all but a few visible; `admin-shell-layout` is only reachable through a truncated "(+N)" list |
| P1 absorbed, in committed core | 251, 183 core (67 percent of 274) | 263, 241 core (88 percent) | 265 shown, about 218 to 226 core (80 percent) |
| P2 absorbed (core) | 26 (19) | 72 (55) | 133 shown (about 63 core; 85 stretch) |
| Not built at all | 162 | 104 | 17 named backlog (each keeps a `planned` stub manifest) |
| Static-track candidates (21) in core | 3 | 18 | 14 (3 more hidden) |
| Python-track candidates (41) in core | 19 | 24 | 27 (plus 10 stretch) |
| Design languages named, of the 25 the cluster defines | 14 named, 6 in the committed build | all 25 plus a neutral baseline, about 18 committed | all 25, 14 committed (8 app and 6 marketing), 11 stretch |
| Verticals runnable (of 11 vertical starters) | 2 templates (one is stretch), rest are documents | 5 archetypes, 5 wave-2 stubs | 4 templates core plus a 4-in-1 stretch unit |

Per-repo core coverage (any-source basis; share of a repo's candidates that land in the committed core build):

| Repo | A | B | C |
|---|---|---|---|
| evntx (Next, Drizzle, monorepo) | 78 | 83 | 88 |
| getfit | 73 | 86 | 83 |
| nitksaa | 77 | 90 | 87 |
| edubuddy | 80 | 91 | 93 |
| harness (Electron, Express, Vite; top-scoring modules) | 53 | 71 | 69 |
| web-dashboard (Express) | 54 | 74 | 82 |
| content-machine (Python) | 53 | 80 | 75 |
| planet-group (Astro, static, workspaces) | 42 | 73 | 66 |
| web-design (static) | 46 | 75 | 78 |
| dd (static) | 44 | 77 | 55 |
| ecom | 33 | 75 | 66 |
| rolo (Flutter) | 44 | 36 | 52 |

Spread between best-served and worst-served mainstream repo (excluding rolo): A 80 versus 33, B 91 versus 71, C 93 versus 55. C's figures count only ids visible in its tables, so the hidden "(+N)" ids can only raise them; stretch ids are not counted as core.

## Proposal A: strengths

- The clearest evidence-to-decision table of the three (Section 1): every stack decision cites repo counts from the stack matrix and the repo list (Next in 13 repos, Tailwind in 15, Drizzle in 7 versus Prisma in 5, Railway as the dominant deploy target). The package-manager choice (npm) matches the lockfiles (12 repos on npm, 4 on pnpm), which B and C do not.
- The only proposal with a concrete lesson ledger: Appendix B maps 30 incidents (planet-group fail-open credential, isw `DISABLE_AUTH`, `NODE_ENV` forced by the platform, the `000000` OTP, stridez migration-runner defects, JSON-LD U+2028 breakout, SSRF rebinding and others) to a module and a named test. The planet-group finding is encoded as a test title, not just a rule.
- Honest, itemised not-built appendix (162 ids with a reason class, 23 P1 each with a reason) and a promotion rule that keeps the knowledge without building it.
- Stamps the memory protocol (`docs/PROGRESS.md`, `ARCHITECTURE.md`, `DECISIONS.md`) into every generated app, and records the "defects not to copy" for the repos that are reference-only (rolo, clinicos, expenseflow) as recipes.
- All 82 P0 in the committed build; the six small guards merge sensibly into one unit.

## Proposal A: weaknesses

- Narrowest hold on the portfolio: 183 of 274 P1 in core, 19 of 165 P2; 162 of 521 candidates not built (of which 23 are P1). Payments (Razorpay appears in 8 repos, Stripe in 7), WhatsApp (16), `jobs-outbox`, `doc-pdf`, `py-llm-kit`, `py-backup` (two of content-machine's top-scoring modules, `llm-gateway-failover` and `backup-restore-offsite`), `seo-static` and `static-css-kit` are all stretch.
- Bias toward the Next/Drizzle SaaS repos. Core share is 77 to 80 percent for evntx, nitksaa, edubuddy and expenseflow but 42 percent for planet-group, 44 for dd, 46 for web-design, 53 for harness and content-machine. harness and web-dashboard are two of the three richest sources of top-scoring modules after evntx, and A leaves roughly half of harness's candidates outside the committed build.
- Static SEO sites (3 repos plus the SEO tooling that is genuinely reusable) have no template: only 3 of 21 static candidates are in core, the static track is "kit level" and a marketing template exists only for Next. The stack mix actually found includes Astro and plain static HTML.
- Design languages: 14 named of 25, only 6 in the committed build (`datum`, `paper-cobalt`, `night-grid`, `turf-paper`, `darkroom`, `violet-night`). `calm-blue` and `utility-warm`, the two languages for institutional and public apps, are stretch. It explicitly does not promote `dark-ops` (web-dashboard), `ember` (cohost) or `rust-gold` (dd), although the design cluster lists dark-ops among its eight app presets, and drops 8 of the 10 marketing families and `design-language-personalities`.
- Fidelity to the source palettes is weakened by the "author about 25 colours, solver derives about 75" model. The surveyed languages are hand-picked per role and per mode; derived values will not reproduce them, and the cluster's `palette-solver` is a site-role solver, not a 110-token derivation.
- Verticals are documents. 9 of 11 vertical starters become recipes with no code; only `institution-os` (core) and `events-ticketing` (stretch) are runnable. Reasonable for scope, but the domain kits (`dom-crm-tasks`, `dom-events-inventory`) are stretch too, so most vertical knowledge is prose.
- Drops the author's executable process tools `spec-driven-lint` and `evidence-claims-lint` (P2), `design-language-personalities`, `offline-smoke-harness`, `a11y-static-audit`.
- "Only 3 of 25 are monorepos" undercounts: clinicos (npm workspaces), planet-group (apps/*), cc (two apps) and the three pnpm repos make at least six multi-package layouts. Monorepos are reduced to `--dest` plus one recipe.
- Provenance leaks: manifests and theme files keep real repo names (`lineage`, `sources`) and the copied theme files and manifests travel into apps.
- It keeps the product-bound id `datum`, which the design cluster says to rename.

## Proposal B: strengths

- Most even coverage across repos and stacks: 417 absorbed, 241 of 274 P1 in committed core, only 11 P1 parked and each has a stated reason, every one of the 104 unbuilt candidates listed with layer, track and effort (Appendix B) and a BACKLOG.md. Per-repo core share 71 to 90 percent for every mainstream repo, including harness, web-dashboard, content-machine, planet-group, web-design and dd.
- Names all 25 surveyed design languages with neutral, de-branded ids (`swiss-signal`, `paper-blue`, `warm-flare`, `turf-paper`, `brisk-brutal` and so on), builds about 18 of them in the core build including all 10 marketing families, adds `foundry-plain` as a neutral baseline, keeps `design-language-personalities` in the tail pack, and requires every theme to define every role in both modes (the schema rejects an incomplete theme).
- Stack mix is honoured in outcome: static is first-class (8 units: `stack-static`, `static-ui-kit`, `seo-static-kit`, `astro-site-template` and others), Electron gets a real module and archetype with a headless smoke, Python is first-class, Flutter is honestly "experimental, spec-level" because the build machine has no Flutter toolchain.
- Verticals as runnable archetypes: institution-os (studio or school), events-ticketing, content-engine, city-portal, telegram-bot, desktop-shell, plus wave-2 stubs for agency-ops, rental-host-ops, event-agency-finance, conference-ops, legal-matters. Recipes (17) are wired capabilities with journey tests, which hold the portfolio's cross-cutting capabilities (payments-india, staff-auth, reports-and-import) better than prose.
- Best provenance hygiene: `PROVENANCE.md` excluded from copy-in, no repo names in module code, R08 denylist, neutral theme names.
- Honest coverage arithmetic (every figure reproduces exactly from the appendix).

## Proposal B: weaknesses

- Lessons are asserted, not enumerated. The contract (`lessons[]` with `enforcedBy`, AGENT.md section, R09) is good and the planet-group rule is specific, but only one module's lessons are worked out. There is no ledger of what the portfolio taught, so completeness is not checkable. Compared with A's 30-row ledger and C's mechanism table, B proves the least.
- Doctrine is thin: ten principles and `rules.json`, but no anti-slop table, no visitor modes or dials, no decision procedure, no recorded contradictions (Fraunces, cream plus terracotta). The design cluster names these as the strongest design assets and as its largest doctrine gap.
- Non-colour dimensions of the languages are mostly lost: personality, forbidden list, visitor mode, dials are mentioned only for the expressive pack.
- Process protocols: `agent-and-authoring-kit` swallows 11 dev-process candidates in a single L unit, and nothing stamps the memory protocol, architecture contract or briefs into generated apps (the app gets a `CLAUDE.md` and per-module docs). `requirements-trace-kit` (with `spec-driven-lint`, `evidence-claims-lint`) is tail.
- Distortions: the P0 `admin-user-management` is in a tail unit; the monorepo scaffolder is dropped on the claim that workspace drift is "the most common source of breakage across the monorepo apps", which the lessons index does not support (only one planet-group hoisting lesson), while evntx, isw and vep, three of the strongest sources, are monorepos with `core`, `db` and `ui` packages; Python loses 17 candidates (social providers, scrapers, Drive delivery); `google-workspace-*` is parked so the assetbot Shared Drive lessons are not carried anywhere; rule R06 forbids `react` in module `src/` while 22 units are React UI.
- Ignores the 16 cluster `depends_on` ids that resolve to no candidate (`errors-core` x26, `ui-primitives` x25, `db-postgres` x6, `ui-overlay` x5, `rate-limit` x4, `logger`, `logging-core`, and so on).
- `mobile-shell` (tail) absorbs 8 Flutter candidates and `static-ui-kit` 9 in one unit each, which strains the one-agent-day rule; stack figures use "about 9" where the matrix gives exact counts.

## Proposal C: strengths

- Closest to the source design material. A 60-role contract whose vocabulary is the Datum vocabulary the design cluster extracted (`canvas`, `surface-1..3`, `ink-1..4`, `line-1..3`, `signal`, `signal-ink`, `signal-wash`, four state tones with `mark`, `wash`, `line`, viz slots, `ring`), a data-driven `pairs` table taken from the evntx contrast test including its two historic regressions as rows, and CVD rules for the viz slots. Every theme declares `language` (personality, visitor mode, dials, forbidden list) and optional `overrides`, so what makes each language distinct travels with it. The Dart emitter is a core deliverable, so the Flutter app's problem is addressed at the token level.
- Doctrine fidelity: `principles`, `anti-slop`, `checklist`, `visitor-modes`, `dials`, `brief-template`, `decision-procedure` (the gap the design cluster names), `contradictions.md`, and `rules.json` where contradictions (Fraunces, cream plus terracotta, gradients) are resolved as per-theme data overrides, not argument. `design-language-personalities` is absorbed into the core marketing pack.
- Process protocols are the best held: `agent-rules-kit` (rules file, claude config kit, memory protocol), `process-pack` (architecture contract, parallel-agent playbook, audit protocol, PRD, engineering docs), `process-gates` (arch enforcer, requirements trace, ADR kit, `spec-driven-lint`, `evidence-claims-lint`), `agent-contract-kit`, the `agent-ready-repo` recipe, and builder tooling (`fnd brief`, `fnd build-queue`, exemplar units first) that operationalises the parallel-agent task-brief and file-ownership pattern the author used on evntx.
- The only proposal that reconciles the cluster id mismatches (`catalog/aliases.json`, the `ui-primitives` bundle, kit test `alias-closure`), and that supports multi-workspace apps (`workspaces` in the lock, `--into packages/fnd`, python plus ts in one repo), which fits the evntx, isw, vep, clinicos, planet-group and cc layouts.
- Lessons: a 27-row lesson-to-mechanism table (fail-open credentials, 0 versus 7,537 semantic classes, overlay roles, Tailwind silent no-op classes, Prisma undefined `where`, NEXT_PUBLIC inlining, edge middleware, per-process limiters, stubs that fabricate success) plus per-module invariants with mutation probes for security items.
- Broad coverage with nothing silently lost: about 504 candidates absorbed, the 17 remaining P2 named, every backlog id kept as a `planned` stub manifest. Content-machine's Python modules (`llm-kit-py`, ops kit, supervised loops, safe boot), web-dashboard and harness are well represented (69 to 82 percent core).
- Provenance (`sources`, `absorbs`) is stripped on copy and a hygiene check scans the copy set.

## Proposal C: weaknesses

- Appendix A shows only the first five absorbed ids per unit, so about 25 candidates (including P0 `admin-shell-layout`) cannot be traced from the document, and its full coverage numbers depend on a `units.py` and `BUILD-PLAN.json` that do not exist yet. The ledger is claimed, not shown.
- Large stretch tier (43 units, 133 candidates stretch-only) is "scheduled, not promised". Committed P1 coverage (about 80 percent) is below B's, and some core verticals lean on stretch units (`membership-lifecycle`, `crm-pipeline`, `versioned-document`, `search-pg`).
- Smaller distortions: states that "every top-scoring module" is on ts-next, which ignores content-machine, harness, gmblr and web-dashboard (four of the strongest sources, none Next); an `institution-os` `clinic` profile although the verticals cluster says clinic management is reference-only because defects dominate; `vertical-agency-ops` bundles four starters (agency, rental host, event-agency finance, conference) into one stretch unit; city-portal, Electron and Flutter templates are stretch; the theme named `arena` and the kept id `datum` are borderline against the cluster's rename guidance; pnpm is chosen although 12 repos ship an npm lockfile.
- Themes: 14 of 25 are committed (the 4 other marketing families, `ops-dark`, `cyber-glass`, two dark-premium variants, and all 7 expressive languages are stretch); dark values for `calm-blue` are "solved", not authored, which is a mild fidelity loss.
- Lesson table names mechanisms but, unlike A, not test titles for every row.

## GRAFTS the final spec must adopt

1. From C: the token contract (60 roles using the Datum vocabulary, `pairs` table including historic regressions, `vizRules`, scales for space, z, breakpoint, density, motion), theme files that carry `language` metadata (personality, visitor mode, dials, forbidden list) and per-theme `overrides`, and contrast gating over the final cascade including `overrides.css`.
2. From C: the full doctrine file set (anti-slop table, principles, checklist, visitor modes, dials, brief template, decision procedure, contradictions resolved as data) and `design-language-personalities` in the core marketing pack.
3. From B: build all 25 surveyed languages, with B's neutral de-branded ids (rename `datum` and `arena` to descriptive ids as the cluster instructs), a `foundry-plain` baseline, and all 10 marketing families in the committed build; keep the 7 expressive languages as a tail pack with personality notes.
4. From C: `catalog/aliases.json` with the 16 dangling cluster ids seeded, the `ui-primitives` bundle, kit test `alias-closure`; plus a machine-generated, complete unit-to-candidate ledger (no "(+N)" truncation) with a coverage check.
5. From C: process protocols as first-class units (`agent-rules-kit`, `process-pack`, `process-gates` with `spec-driven-lint` and `evidence-claims-lint`, `agent-contract-kit`, `agent-ready-repo` recipe), `fnd brief` and `build-queue`, exemplar-first builds; from A: stamp `PROGRESS.md`, `ARCHITECTURE.md`, `DECISIONS.md` into every generated app by default (lite profile).
6. From A: Appendix B (30 lessons mapped to module and test title) as the seed of a full lesson ledger, and A's explicit evidence-to-decision table style for the stack section; from C: the 27-row lesson-to-mechanism table, per-module invariants with probes and the planned-stub manifests for every unbuilt candidate.
7. From B: runnable archetypes for events-ticketing, institution-os, content-engine, city-portal, telegram-bot, desktop-shell, with wave-2 archetype stubs for agency-ops, rental-host-ops, event-agency-finance, conference-ops, legal-matters; B's recipes as journey-tested units; the static track as first-class (`stack-static`, `static-ui-kit`, `seo-static-kit`, `astro-site-template`); `electron-shell` as a core module.
8. From B: `PROVENANCE.md` excluded from copy-in, no repo names in module code or themes, an R08-style denylist generated from the repo list and `secrets-report.md`.
9. From C (and A): workspace-aware lock for multi-package apps plus A's `--dest` option, a monorepo template or recipe covering evntx, isw and vep layouts; keep npm as the default package manager for generated single-package apps (matches 12 repos) and allow pnpm for monorepos.
10. From A: recipes (documents) for reference-only sources with "defects not to copy" (clinicos, rolo, expenseflow, cc, mrko) and the promotion rule for P2 families.
11. From B: the full per-id backlog table (layer, track, effort, reason) as `BACKLOG.json`; from A: reason classes per not-built id.

## MUST_FIX (unresolved in all three)

1. No lesson-completeness check. The 522 candidate records carry 1,183 lessons and each also carries a `verification` list. Every proposal requires lessons that exist in a manifest to have a test, but none requires that every cluster lesson be carried into a manifest `lessons` entry, an AGENT.md "do not copy" line, a recipe or a backlog entry, nor that each unit's acceptance includes all `verification[]` bullets of the candidates it absorbs. Add a `lessons.json` ledger generated from the clusters and a kit test that fails if any cluster lesson or verification item is unmapped.
2. Lessons from unbuilt candidates disappear. A (162 ids), B (104) and C (17 plus hidden) park candidates whose lessons exist nowhere else in the kit (for example the assetbot Shared Drive service-account quota and `supportsAllDrives` findings, the planet-group preview/live noindex gate and SVG og:image findings). Backlog stubs must carry the candidate's lessons and risks verbatim, not just an id.
3. Port fidelity is unverified. The strongest modules were written for stacks the kit drops (cohost auth core and 2,229 unit tests on Prisma, isw on Prisma 6 and Tailwind 3, tcktng fulfilment on Prisma, cc on Auth.js). No proposal requires the source repo's tests for the extracted behaviour to be ported with the module and listed in the unit's acceptance, so a Drizzle port can silently lose behaviour. Require "ported tests" per unit and record which source tests were not portable and why.
4. No per-repo disposition table. Nothing says, repo by repo, which modules are quarried, which repos are lessons-only (clinicos, rolo, expenseflow, cc, mrko, ecom, assetbot, legalflow) and which candidates remain from each. Add `docs/DISPOSITION.md` generated from the ledger, and report per-repo core coverage as a quality gate so bias toward the Next/Drizzle repos is visible (A's 42 percent for planet-group versus 78 for evntx is the failure to avoid).
5. Dangling cluster ids (`errors-core` 26, `ui-primitives` 25, `db-postgres` 6, `ui-overlay` 5, `rate-limit` 4, `logging-core`, `logger`, `authz-permission-matrix`, others) mean builder briefs derived from the cluster JSON point at ids that do not exist; only C handles them, and its unit table is truncated.
6. UI layering contradicts the source material. A rule 1 and B rule R06 forbid `react` in module entry or `src` while the portfolio's strongest UI assets (evntx, getfit, picasso, stridez, nitksaa) are React components. State the import rule per layer (C's matrix is nearest).
7. Themes must not be solver-synthesised for existing languages. For the surveyed languages, author the real per-role per-mode values, fix the measured contrast failures the cluster lists (edubuddy ink-3, picasso dark ink-3, dd muted and gold, kicker pink), and use the solver only for new or derived themes. Commit to the full set of surveyed languages in the committed build, not a subset chosen by repo familiarity.
8. Domain-specific and client residue in generated material: placeholder names, sample copy (for example a gym name in an e2e transcript), terminology packs and seed rows must be generic and scanned, and the theme and module files copied into apps must not carry repo names (A's `lineage` and `sources`). Provenance belongs in `docs/` and stripped manifests only.
9. Payments, WhatsApp, static SEO, content-engine and city-portal templates were found in several repos and must be in the committed build (A pushes all of them to stretch; C keeps city-portal, Electron and Flutter in stretch). Decide a minimum committed set per stack in the spec, based on repo counts, and check that no core template depends on a stretch unit.
10. Monorepo and multi-app layouts are undercounted (A "3 of 25") or dismissed on an unsupported claim (B). The spec must treat evntx, isw and vep layouts (`core`, `db`, `ui`, `worker`) as a supported shape, not a recipe footnote.
