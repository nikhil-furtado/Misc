# Foundry proposal C: design-system-first, agent-ergonomic

Architect C, "Design-system-first and agent-ergonomic". Written 2026-12-14 against the surveys in `docs/portfolio/` and the ten cluster syntheses in `docs/synthesis/clusters/` (521 candidate modules, 82 P0, 274 P1, 165 P2). Every number in this document that refers to those candidates was computed by script from the cluster JSON, not estimated (see section 11.3 and Appendix A).

---

## 0. The proposal in one page

**Thesis.** Foundry is a design system with a capability library hanging off it, wrapped in a CLI that makes the whole thing legible to an AI agent in a few hundred tokens. Nikhil's 25 repos re-solved the same six design problems by hand (token file, flash-free theme switch, accessible base layer, type and font pipeline, motion reset, contrast check) and the same 30 or so capability problems (auth, tenancy, jobs, money, email, LLM calls). The design problems are the ones that make every new app look different and cost days; the capability problems are the ones that make every new app insecure in a new way. Foundry fixes both, but it makes the design system the spine: every module that has a face (auth screens, admin panels, notification centre, reports, onboarding) is built out of the same tokens and primitives, so "new app" means "pick a theme, add modules, and the result already looks designed".

**The ten decisions.**

| # | Decision | Why |
|---|---|---|
| 1 | One token contract (`tokens-core`, about 60 required colour roles plus scales), many themes (`theme.json` files that must define every role in every mode), all CSS, Tailwind, Flutter, email and PDF outputs generated from the theme files | clinicos shipped 0 semantic token uses against 7,537 raw palette classes; a contract that is checked by a gate is the only thing that survives 25 apps |
| 2 | Themes are the surveyed design languages, de-branded: 8 app themes, 6 marketing themes in the core build, 7 expressive themes in the stretch build | the user asked for design languages he already built; 14 of them are complete enough to be gated |
| 3 | Copy-in ("you own the code") into one predictable folder per module, `src/fnd/<module-id>/`, imported as `@fnd/<module-id>` | one import path scheme for every app, monorepo or not, no registry |
| 4 | Fixes reach apps by a recorded base copy plus three-way merge (`fnd upgrade`), with security fixes flagged and a `fnd backport` for fixes made in an app | the only upgrade mechanism that works offline, for a one-person kit, with locally edited code |
| 5 | Modules contribute to the app through generated registries (env, routes, db schema, migrations, middleware, boot hooks, nav, jobs, permissions); they never patch app files by hand | this is what makes composition conflict-free and what lets 12 agents build modules in parallel |
| 6 | Every module has `module.json` (machine), `AGENT.md` (the contract an agent reads, 90 lines or fewer), tests that cite the contract's invariants by id, and a runnable smoke | an agent can find, understand, wire and verify a module reading two files |
| 7 | A single dependency-free CLI, `fnd` (about 3k lines of ESM JavaScript, Node 22, no install step), is the only interface an agent needs: `search`, `show`, `plan`, `new`, `add`, `verify`, `upgrade` | no registry, no build step, works from an empty directory |
| 8 | One entry document (`FOUNDRY.md`, 120 lines or fewer, linted against the real CLI so it cannot rot) plus a stamped `CLAUDE.md` block and a skill in every generated app | satisfies the "read one short document, pick modules, scaffold, build" constraint |
| 9 | "Definition of done" is a command, `fnd verify <id>`, not prose: 25 mechanical checks including secrets and brand scans, fail-open scans, token-only scans, axe, and invariant mutation probes | parallel builders cannot argue with a red exit code |
| 10 | 151 core units in three tiers (26 foundations, 107 parallel modules, 18 integration units), plus 43 stretch units that are scheduled but not promised | 521 cluster candidates consolidate to 151 once merged by the size of one agent-day |

**What is different from a registry-first or archetype-first plan.** The unit of reuse is not only "a capability module" but "a capability module that already speaks the design system". The design spine (tokens, themes, runtime, base CSS, primitives, patterns, shells, templates, doctrine, lint, specimen, gallery) is 22 core units on its own and every other UI-bearing unit depends on it; the catalogue is generated from the same manifests so what the agent browses is what the build verifies.

---

## 1. Principles

1. **Tokens are the only way to say a colour.** Components consume semantic roles (`bg-canvas`, `text-ink-2`, `border-line-1`, `bg-signal`) and nothing else. A rebrand, a dark mode, a per-tenant accent, a high-contrast mode and an email template all work because nothing else exists. Enforced by `design-lint` (hard rule) and the contrast gate, not by good intentions.
2. **A module is what you copy, and what you copy is what was tested.** No template engine inside modules, no install-time parameters. Behaviour is configured at runtime (factory arguments, env, props), so the verified artifact and the shipped artifact are byte-identical.
3. **Modules contribute; they never patch.** Anything that must touch a shared app file (env schema, `.env.example`, route table, DB schema index, migrations folder, middleware chain, boot hooks, nav, job registry, permission registry, `tsconfig` paths, `package.json`) is declared in `module.json` under `contributes` and emitted into `src/fnd/_generated/` by `fnd sync`. Two modules cannot collide in a file they do not share.
4. **Fail closed, by construction.** No default passwords, no `?? "dev-secret"`, no dev bypass that survives `NODE_ENV=production`. `config-env` refuses placeholder and committed-dev values in production for every declared secret; the conformance suite greps for the patterns that caused the incidents in the surveyed repos.
5. **Documentation is part of the contract and is checked like code.** Each invariant in an `AGENT.md` has an id; a test must cite it; a mutation probe proves the test can fail. `ENV.md`, the env block of `AGENT.md`, the catalogue entry and the stamped `CLAUDE.md` block are generated from `module.json`, so they cannot drift.
6. **Small surface, big defaults.** A module exports through one barrel, has at most 40 public exports, 40 files and about 2,500 lines of source (kit-checked), and ships a working default so wiring is three lines. Escape hatches are ports (interfaces) with in-memory and Postgres adapters, not options bags.
7. **Offline first.** `fnd` has zero npm dependencies. Everything the kit does (search, plan, add, sync, verify the manifest layer, upgrade, catalogue build) runs with no network. Installing an app's npm packages needs the public registry once (or a warm pnpm store); the kit itself never talks to a hosted service.
8. **The agent is a first-class user.** Every command has `--json`, stable exit codes, error codes with a remediation line (`FND-E012: ... Fix: ...`) and a trailing `next:` hint. Output is sized for context: `fnd search` prints at most 12 lines, `fnd show` at most 80.

**Measurable agent-ergonomics targets** (all checked by `tests/kit` or the cold-start drill):

| Target | Limit |
|---|---|
| `FOUNDRY.md` | 120 lines or fewer (about 1.8k tokens), every `fnd` command it names exists in the CLI help |
| `AGENT.md` per module | 90 lines or fewer (about 1.2k tokens), required headings in fixed order |
| `fnd search` / `fnd show` output | 12 / 80 lines |
| Wiring a module after `fnd add` | 3 lines or fewer in `examples/wire.ts`, or zero when it is a contribution |
| Cold start: empty directory to green `fnd verify --app` for a template profile | 15 tool calls or fewer, measured once in the integration tier and recorded in `docs/COLDSTART.md` |

---

## 2. Directory layout of `foundry/`

```
foundry/
├── FOUNDRY.md                    # THE entry document. 120 lines max. Linted against the CLI.
├── CLAUDE.md                     # Rules for a session that BUILDS or MAINTAINS Foundry itself
├── AGENTS.md                     # One-line pointer to CLAUDE.md (generated)
├── README.md                     # Human introduction, two screens
├── FRAMEWORK-SPEC.md             # Final spec (written by the spec author from the panel)
├── BUILD-PLAN.json               # Units (one directory each); validated by tools/check_build_plan.py
├── kit.json                      # kit CalVer, node/pnpm/python pins, contract versions, default providers
├── deps.json                     # CENTRAL dependency pins: one version per package for the whole kit
├── package.json  pnpm-workspace.yaml  pnpm-lock.yaml  tsconfig.base.json  vitest.workspace.ts
│                                 # root dev workspace, GENERATED by fnd-workspace from the manifests
├── .claude/
│   ├── settings.json             # Stop hook: `fnd verify --changed --fast` must be green
│   ├── skills/                   # foundry-build-module, foundry-design, foundry-upgrade-fix
│   └── commands/                 # /build-unit, /review-unit, /design-review, /catalog
│
├── schemas/                      # JSON Schemas: module, recipe, template, theme, contract, lock, catalog-row
│                                 #   + capabilities.json (closed vocabulary for discovery)
│
├── design/                       # THE SPINE. Every directory is a module (has module.json)
│   ├── README.md                 # one-page map of layers D0-D6 and how they connect
│   ├── tokens-core/              # D0  contract.json, reference theme, tokens.manifest.json, index.ts
│   ├── color-science/            # D0  OKLCH, contrast, CVD, ramps (pure TS)
│   ├── tokens-build/             # D0  theme.json -> css / tailwind4 / tailwind3 / shadcn-hsl / dart / hex / dtcg
│   ├── contrast-gate/            # D0  WCAG pair table over generated CSS, CLI + vitest suite
│   ├── base-css/                 # D1  reset, a11y, focus ring, reduced motion, safe areas, print, forced-colors
│   ├── class-merge-cn/           # D1  cn() that understands the kit's custom text sizes
│   ├── type-system/  font-pipeline/  motion-tokens/  display-preferences/      # D1
│   ├── theme-runtime/  theme-switcher/                                          # D1  SSR cookie, 1.2 KB boot script, switcher
│   ├── palette-solver/  tone-variants/  dataviz-palette/                        # D1  per-tenant accent, tones, chart palette
│   ├── design-doctrine/          # written rules + rules.json (the executable registry)
│   ├── design-lint/              # CLI enforcing rules.json
│   ├── design-specimen/          # route generator for a gated /design page in apps
│   ├── component-gallery/        # Vite app: every primitive x every state x theme x mode (visual + axe)
│   └── themes-core/  themes-ops/  themes-marketing/  [themes-expressive/]
│       └── <theme-id>/{theme.json, theme.css (generated), THEME.md}
│
├── modules/
│   ├── foundation/<id>/          # L0  pure TS, no I/O, no framework (config-env, error-model, money-core, ...)
│   ├── platform/<id>/            # L1  server capabilities behind ports (auth, db, jobs, email, llm, ...) all tracks
│   ├── ui/<id>/                  # L2-L4  React components, patterns, page templates, shells (+ static-ui-kit)
│   ├── tooling/<id>/             # dev-time only: fnd-*, test kits, ci, e2e, gates
│   ├── process/<id>/             # docs and protocols that are stamped into apps (agent rules, templates)
│   └── vertical/<id>/            # L5  domain bundles composed from platform + ui
│       └── <id>/                 # one module =
│           ├── module.json  AGENT.md  README.md  CHANGELOG.md
│           ├── src/index.ts      # the ONLY public surface (+ declared sub-entrypoints)
│           ├── src/adapters/     # port adapters: memory, drizzle-pg, redis ... (optional)
│           ├── schema/ migrations/   # DB modules only
│           ├── test/             # vitest; titles cite [INV-<id>-n]; travels with the copy
│           ├── examples/         # smoke.ts (runs offline in < 20 s), wire.ts (the 3 lines)
│           └── gallery.ts        # UI modules only: states matrix rendered by the gallery and axe
│
├── templates/<tpl-id>/           # app templates: template.json (profiles, compose list), app/ skeleton, docs
├── recipes/<pack>/               # <recipe-id>.recipe.json + <recipe-id>.md (ordered modules + manual steps)
│
├── tools/
│   ├── fnd/                      # the CLI: bin/fnd.mjs, src/*.mjs (zero deps), synonyms.json, error catalogue
│   └── check_build_plan.py       # existing plan validator (unchanged)
│
├── conformance/                  # the 25 checks (checks/*.mjs), fixtures/, denylist.json, secret-patterns.json,
│   └── vectors/                  # cross-language test vectors shared by TS and Python twins (hashes, pricing, money)
│
├── catalog/                      # GENERATED, committed, `fnd catalog build --check` fails if stale
│   ├── index.json                # one row per module/theme/template/recipe (about 40 tokens each)
│   ├── CATALOG.md  capabilities.md  graph.json  graph.md  aliases.json
│   ├── themes.json  themes/<id>.html      # static specimen per theme, pure CSS, opens from file://
│   ├── templates.md  recipes.md  design.md  LESSONS.md
│   ├── status.json               # last verify result per module per check, with kit commit
│   ├── advisories.json           # CHANGELOG entries tagged [security], by module and version
│   └── site/index.html           # offline browsable catalogue (search, filter, graph, theme gallery)
│
├── tests/
│   ├── kit/                      # kit invariants: ids unique, DAG, alias closure, central pins, FOUNDRY.md lint
│   ├── copy-in/                  # add / sync / upgrade / backport engine tests on fixture apps
│   └── e2e/                      # sample-app-e2e: generate, build, run and drive every core template
│
└── docs/                         # portfolio/ and synthesis/ (existing), LESSONS source notes, DECISIONS/ (kit ADRs)
```

**Layout rules (all mechanically checked by `tests/kit`).**

1. A module's directory name equals its `id`; the root directory follows from `layer`: `design` goes to `design/`, `template` to `templates/` (or `recipes/<pack>/` when `kind` is `recipe-pack`), and `foundation|platform|ui|tooling|process|vertical` go to `modules/<layer>/`. This is also how `dest` in `BUILD-PLAN.json` is computed, so a unit and its manifest cannot disagree.
2. Ids are unique across the whole kit (they are the import specifier `@fnd/<id>`). Renames keep the old id in `aliases`.
3. Nothing outside `design/`, `modules/`, `templates/`, `recipes/` may contain `module.json`.
4. `catalog/` is never edited by hand; `schemas/` and `conformance/` are owned by Tier A units only.
5. The root `package.json` has no module code; modules are not workspace packages (150 packages would be noise). One root install provides the union of dependencies at the central pins; `tsconfig` paths and the vitest workspace map `@fnd/<id>` to each module's `src/`.

---

## 3. The module contract

### 3.1 Kinds, layers, naming

| Field | Values | Meaning |
|---|---|---|
| `layer` | `foundation`, `platform`, `ui`, `design`, `process`, `vertical`, `template`, `tooling` | the units' layer in `BUILD-PLAN.json`; decides the directory root and the allowed imports |
| `kind` | `lib`, `ui`, `theme-pack`, `doctrine`, `template`, `recipe-pack`, `tooling`, `process` | decides required files and which checks apply |
| `track` | `ts-next`, `node`, `python`, `static`, `cross`, `flutter`, `electron` | where it runs; `node` means framework-neutral TypeScript with no React or Next import |
| `tier` | `A`, `B`, `C` | build tier; a unit may depend only on its own or an earlier tier |
| `status` | `planned`, `draft`, `beta`, `stable`, `deprecated` | `planned` modules have a stub manifest (so ids and aliases resolve) and no code; `fnd search` hides them unless `--planned` |

Naming: ids match `^[a-z][a-z0-9]*(-[a-z0-9]+)*$`, 40 characters or fewer. Family prefixes keep search tidy and ids predictable: `auth-`, `rbac-`, `tenancy-`, `db-`, `jobs-`, `ui-`, `page-`, `llm-`, `seo-`, `py-` (Python), `static-`, `tpl-` (templates), `fnd-` (the kit's own tooling). Python twins end `-py` or start `py-`. Import specifiers: TypeScript `@fnd/<id>` (+ declared sub-entrypoints such as `@fnd/auth-login-throttle/pg`), Python `fnd.<id_with_underscores>`, Dart `package:<app>/fnd/<id_with_underscores>/...`, static `assets/fnd/<id>/...`. Module-owned CSS classes outside Tailwind are prefixed `fnd-`; module-private custom properties are `--fnd-<id>-*`; token roles are unprefixed so utilities read naturally.

Database tables owned by a module are named in `provides.db.tables` and are unique across the kit (a kit test fails on a duplicate); `fnd plan` also scans the app's Drizzle schema and warns on a name clash.

**Cluster id reconciliation.** The ten cluster files assumed each other's ids and disagree in places (`errors-core` vs `error-model`, `db-postgres` vs `db-client-postgres`, `rate-limit` vs `rate-limit-core`, `ui-primitives` as a single dependency, `logger` vs `structured-logging`). `fnd-schemas` ships `catalog/aliases.json` seeded with every such pair and the kit test `alias-closure` fails if any `requires` id is neither a module nor an alias. `ui-primitives` resolves to a `bundle` manifest (no code, `requires` the primitives) so `fnd add ui-primitives` still works.

### 3.2 Required files

| File | Rule |
|---|---|
| `module.json` | validates against `schemas/module.schema.json`; `id` equals the directory name |
| `AGENT.md` | the agent contract (3.4); 90 lines or fewer; linted |
| `README.md` | human-oriented: why it exists, how it works, design rationale, what was deliberately left out. Not copied into apps |
| `CHANGELOG.md` | newest entry equals `module.json.version`; entries tagged `[security]`, `[fix]`, `[feat]`, `[breaking]`; a `[breaking]` entry needs a `MIGRATION:` paragraph |
| `src/index.ts` (or `src/<pkg>/__init__.py`, `lib/<id>.dart`, `<id>.css`) | the only public surface |
| `test/**` | at least one test file; every invariant id in `AGENT.md` is cited in a test title as `[INV-<id>-<n>]` |
| `examples/smoke.ts` | runs offline in under 20 seconds and exits 0; proves the default wiring |
| `gallery.ts` | UI modules: an array of `{id, title, render, states[], interactions[]}` rendered by the gallery and by the axe check |
| `theme.json`, `THEME.md` | theme modules: per theme; `theme.css` is generated and checked in |

`ENV.md` is generated from `module.json.env` (never written by hand). Kind-specific additions: DB modules add `schema/` and `migrations/` (immutable once released); tooling modules add a `bin/` entry and `--json` output.

### 3.3 The manifest

Fields (`*` = required): `id*`, `name*`, `version*` (semver), `status*`, `kind*`, `layer*`, `track*`, `tier*`, `summary*` (140 characters or fewer), `discover*` (capabilities from the closed vocabulary, keywords, `when_to_use`, `not_for`), `requires` (`modules` with ranges, `optional` with the reason, `capabilities`), `provides` (`entrypoints`, `ports`, `capabilities`, `exclusive`, `db.tables`, `themes`), `npm` (package names only; versions come from the central `deps.json`), `env` (see 4.4), `contributes` (see 4.5), `files` (`vendor`, `scaffold`, `dev_only`, optional `parts`), `ownership` (`vendor` or `scaffold`), `conflicts`, `invariants*`, `lessons`, `verify*`, `budget`, `sources` and `absorbs` (provenance, stripped on copy), `aliases`.

A real example, `modules/platform/auth-login-throttle/module.json` (content taken from the identity cluster's `auth-login-throttle` candidate and its lessons):

```json
{
  "$schema": "../../../../schemas/module.schema.json",
  "id": "auth-login-throttle",
  "name": "Login throttle and hash concurrency gate",
  "version": "1.0.0",
  "status": "stable",
  "kind": "lib",
  "layer": "platform",
  "track": "ts-next",
  "tier": "B",
  "summary": "Failure-only multi-bucket throttle for credential endpoints: charge before await, refund on success, memory/Postgres/Redis stores.",
  "discover": {
    "capabilities": ["identity.throttle", "security.rate-limit"],
    "keywords": ["login", "brute force", "lockout", "429", "retry-after", "scrypt", "credential stuffing", "otp guess"],
    "when_to_use": "Any endpoint where an anonymous caller can guess a password, OTP, link token or API key.",
    "not_for": "General API rate limiting (use rate-limit). Never locks the account itself, by design."
  },
  "requires": {
    "modules": { "config-env": "^1.0", "error-model": "^1.0", "client-ip-trusted-proxy": "^1.0" },
    "optional": { "db-client-postgres": "pg store adapter", "rate-limit": "redis store shares its client" },
    "capabilities": []
  },
  "provides": {
    "entrypoints": { ".": "src/index.ts", "./pg": "src/adapters/pg.ts", "./redis": "src/adapters/redis.ts", "./next": "src/next.ts" },
    "ports": ["ThrottleStore"],
    "capabilities": ["identity.throttle"],
    "exclusive": [],
    "db": { "tables": ["auth_throttle_hits"] }
  },
  "npm": { "dependencies": [], "optional": ["ioredis", "postgres"], "dev": ["vitest", "tsx"] },
  "env": [
    { "name": "AUTH_THROTTLE_STORE", "owner": true, "kind": "enum", "values": ["memory", "pg", "redis"],
      "default": "memory", "prod": "must-not-be-default", "doc": "memory is per process; production needs a shared store." },
    { "name": "TRUSTED_PROXY_HOPS", "uses": "client-ip-trusted-proxy" }
  ],
  "contributes": {
    "boot": [{ "id": "throttle-store-shared", "order": 30, "import": "@fnd/auth-login-throttle/next#assertSharedStore" }],
    "db": { "schema": ["schema/throttle.ts"], "migrations": ["migrations/0001_auth_throttle_hits.sql"] },
    "docs": ["Default buckets: email+ip 10 per 15 min, ip 30 per 10 min, email 50 per 60 min (failures only)."]
  },
  "files": { "vendor": ["src/**", "schema/**", "migrations/**", "test/**", "AGENT.md", "CHANGELOG.md", "module.json"],
             "scaffold": [], "dev_only": ["README.md", "examples/**"] },
  "ownership": "vendor",
  "conflicts": { "with": [], "env_duplicates": "error" },
  "invariants": [
    { "id": "INV-auth-login-throttle-1", "severity": "security",
      "text": "50 parallel wrong passwords for one email run at most the pair-limit number of hash executions: the slot is reserved before the first await.",
      "test": "test/concurrency.test.ts",
      "probe": { "file": "src/throttle.ts", "find": "const slot = reserve(key)", "replace": "const slot = await Promise.resolve(reserve(key))" } },
    { "id": "INV-auth-login-throttle-2", "severity": "security",
      "text": "A successful login refunds its charge; only failures count toward limits.", "test": "test/refund.test.ts" },
    { "id": "INV-auth-login-throttle-3", "severity": "security",
      "text": "The account is never locked: limits key on (email, ip), ip and email buckets only slow the attacker, not the victim.", "test": "test/no-account-lock.test.ts" },
    { "id": "INV-auth-login-throttle-4", "severity": "correctness",
      "text": "memory, pg and redis stores pass one shared contract suite; memory evicts at maxKeys without throwing.", "test": "test/store-contract.test.ts" }
  ],
  "lessons": [
    { "id": "L1", "class": "defect", "text": "Check-then-act throttles let a burst of guesses all pass; charge before the first await.", "enforced_by": "INV-auth-login-throttle-1" },
    { "id": "L2", "class": "defect", "text": "Leftmost X-Forwarded-For is client-controlled; count from the right (see client-ip-trusted-proxy).", "enforced_by": "client-ip-trusted-proxy#INV-1" },
    { "id": "L3", "class": "defect", "text": "Per-identity lockout lets a stranger lock a real user out.", "enforced_by": "INV-auth-login-throttle-3" },
    { "id": "L4", "class": "design", "text": "Per-process limiters multiply their budget by the instance count; production boot refuses the memory store.", "enforced_by": "boot hook throttle-store-shared" }
  ],
  "verify": {
    "typecheck": "tsc --noEmit -p .", "test": "vitest run", "smoke": "tsx examples/smoke.ts",
    "services": { "postgres": "pglite", "redis": "optional" }
  },
  "budget": { "max_files": 40, "max_src_loc": 2500, "max_exports": 40 },
  "sources": [
    { "repo": "cohost", "paths": ["lib/auth/login-throttle.ts"], "take": "three-bucket failure-only throttle; fixes its own open race" },
    { "repo": "web-dashboard", "paths": ["src/auth.js"], "take": "charge-before-await, refund-on-success, hash concurrency gate" },
    { "repo": "content-machine", "paths": ["tools/lib_security.py", "tools/lib_ratelimit.py"], "take": "bad-token limiter evaluated before the token check, IPv6 /64 bucketing" }
  ],
  "absorbs": ["auth-login-throttle"],
  "aliases": []
}
```

The `probe` is the mechanical proof that the test can fail: `fnd verify` copies the module to a temp directory, applies the find/replace, runs only the cited test and requires it to fail. Probes are mandatory for `severity: "security"` invariants and optional otherwise.

Theme and recipe manifests are smaller and use the same `id/version/status/summary/discover` head. A theme pack declares `provides.themes: [{id, name, modes, fonts, summary}]` and `files.parts: {"datum": ["themes/datum/**"], ...}` so `fnd theme add datum` copies one palette, not eight.

### 3.4 `AGENT.md`: the contract an agent reads

Fixed headings in fixed order, 90 lines or fewer, linted by `agent-contract-kit`. Blocks between `<!-- fnd:gen -->` markers are generated from `module.json` (so they cannot drift); the rest is authored. Full example in Appendix C. Shape:

```
# auth-login-throttle  (platform / ts-next / 1.0.0 / stable)
> one-line purpose (= module.json.summary)
## Use when / Do not use when
## Add and wire                <- fnd add command, generated contributions, the 3-line wiring snippet
## Public API                  <- every export of src/index.ts appears here (lint), with a one-line signature
## Config and env              <- generated table from module.json.env
## Invariants                  <- INV ids; each has the enforcing test path (checked) and severity
## Do not copy / gotchas       <- the lessons from the source repos that this module exists to avoid
## Extension points            <- ports and slots; what to implement to swap an adapter
## Verify                      <- exact commands; what "green" means
## Related                     <- modules commonly added next (suggests)
```

The lint (`C03`, `C04`) fails if a heading is missing, the file exceeds 90 lines, an exported name is not mentioned, an `INV` id has no citing test, a test cites an unknown id, or a command shown does not exist.

### 3.5 Layering and import rules

| Layer | May import | May not import | Notes |
|---|---|---|---|
| `foundation` | foundation | everything else | pure: no I/O, no framework, no `process.env`; time and randomness through parameters |
| `design` | foundation, design | platform, ui, template | tokens, runtime, lint; React allowed in `theme-switcher`, `design-specimen`, `component-gallery` |
| `platform` | foundation, platform | ui, design, template | server capability behind ports; the only layer that reads env, and only in `src/config.ts` |
| `ui` | foundation, design, ui | platform runtime (types only, via ports) | framework-agnostic React 19; never imports `next/*` (a `LinkProvider` seam and `*/next.ts` adapters carry the Next-specific parts) |
| `vertical` | foundation, platform, ui, design | template | domain bundles, owned tables and screens |
| `template` | anything | nothing imports a template | scaffolds an app |
| `tooling`, `process` | any | runtime code never imports them | dev-time only |

Further rules: only `src/index.ts` and declared entrypoints are importable (deep imports `@fnd/x/src/...` fail); a module may import only modules it lists in `requires.modules` or `requires.optional`; no import of app code (`@/...`); no cycles (kit test); `Math.random` is banned in `foundation` and `platform` (security: use `crypto`); `process.env` is read only in `src/config.ts` and only for names declared in the manifest; every ui module must be free of raw colours, palette classes and `dark:` variants (token scopes handle dark).

### 3.6 Env and secrets rules

- Every env var has exactly one `owner` module; other modules say `uses`. A duplicate owner is a kit error and a `fnd plan` conflict.
- A var marked `kind: "secret"` has no default in code (`C12` greps for `?? "..."`, `|| "..."`, `getenv(x, "...")` on declared secrets) and is `required` in production.
- `fnd init` writes a git-ignored `.env.local` with freshly generated random dev secrets; `.env.example` (generated) contains only `CHANGE_ME_<NAME>` placeholders. `config-env` treats every `CHANGE_ME*` value, every value in the committed-dev-secret registry (the app extends it) and any secret under its minimum length or entropy as a production error that is reported by variable name, never by value.
- Dev-only conveniences (fixed OTP code, dummy login, `AUTH_DISABLED`, trust-SSO-header) live in exactly one place (`auth-credentials`), are gated by `assertNotProduction()` and are covered by a test that proves boot fails in production with each flag set.

---
## 4. Composition: how a new app gets modules

### 4.1 The CLI (`fnd`)

One dependency-free Node 22 program (`tools/fnd/bin/fnd.mjs`, ESM, JSDoc types checked by `tsc --checkJs`). It reads the manifests straight from the kit checkout (about 150 JSON files, loads in under 100 ms), so there is no index to rebuild before searching. `fnd install-shim` writes a one-line `fnd` launcher into `~/.local/bin`; otherwise `node $FOUNDRY_HOME/tools/fnd/bin/fnd.mjs` works from anywhere.

| Command | What it does | Offline |
|---|---|---|
| `fnd search <words> [--layer --track --kind --planned --json]` | BM25 over name, summary, capabilities, keywords, `when_to_use`, with a small synonyms file ("login" matches auth, "payments" matches razorpay and stripe). 12 lines max, each row `id  layer/track  status  summary`, then `next:` | yes |
| `fnd show <id> [--full]` | The module's `AGENT.md` header, requires closure, env, contributes, verify status. 80 lines max | yes |
| `fnd plan <id\|recipe:id\|template:id ...> [--json]` | Dry run: full dependency closure, files, npm packages, env vars, contributions, DB migrations, conflicts, warnings | yes |
| `fnd new <template> <dir> [--profile p] [--theme t] [--with a,b] [--name "..."]` | Scaffold an app: skeleton, `fnd add` closure, theme, `.env.local` with generated dev secrets, `CLAUDE.md` block, `.claude/skills/foundry-use`, lock file, `git init` | yes |
| `fnd init [--track ts-next] [--theme t]` | Same, into an existing directory: lock file, alias config, generated registries | yes |
| `fnd add <id\|recipe:id\|theme:id ...> [--dry-run]` | Copy the closure into `src/fnd/<id>/`, record base copies and hashes, run `fnd sync` | yes |
| `fnd sync` | Regenerate everything derived: `tsconfig.fnd.json`, `src/fnd/_generated/*`, `package.json` dependencies (at the central pins), `.env.example`, `ENV.md`, CSS imports, the `CLAUDE.md` block | yes |
| `fnd verify [<id>] [--app] [--changed] [--fast] [--strict] [--json]` | In the kit: the 25 conformance checks for a module. In an app: lock integrity, env, token-only lint, contrast gate on the final tokens, typecheck, copied module tests | yes |
| `fnd doctor [--ci]` | App: missing env, drift, outdated modules, open `[security]` advisories, secrets scan. Kit: kit invariants | yes |
| `fnd outdated`, `fnd diff <id>`, `fnd upgrade <id\|--all> [--dry-run\|--propose\|--security-only]`, `fnd backport <id>`, `fnd detach <id>` | The upgrade story (section 5) | yes |
| `fnd theme list\|show\|add\|set\|derive\|check` | Themes: list with terminal swatches, copy a preset, switch, derive a new preset from a seed colour (`palette-solver`) and gate it | yes |
| `fnd module new <layer> <id>` | Kit-side: scaffold a conformant module skeleton (manifest, AGENT.md, test, smoke, CHANGELOG) | yes |
| `fnd brief <unit-id>` / `fnd build-queue` | Kit-side: print the builder brief from `BUILD-PLAN.json` (sources, acceptance, contract link); list units whose dependencies are verified | yes |
| `fnd catalog build [--check]` | Regenerate `catalog/` (index, markdown, graph, theme specimens, static site) | yes |
| `fnd explain FND-E012` | Long explanation and fix for an error code | yes |
| `fnd install-skills` | One-time, explicit: write the `foundry-use` skill and a pointer line to `~/.claude/` so a session in any empty directory finds the kit | yes |

Exit codes: 0 success, 1 verification failed, 2 usage error, 3 conflict that needs a human decision, 4 environment problem (Node, git, missing service). Every error prints `FND-Exxx`, one cause line and one `Fix:` line.

### 4.2 What a future session does (illustrative transcript)

User, in an empty directory: "Build a CRM for my gym. WhatsApp reminders, Razorpay, Indian GST receipts."

```
$ cat ~/Misc/foundry/FOUNDRY.md                       # 1.8k tokens, includes the template table
$ fnd search gym membership whatsapp
tpl-institution-os     template/ts-next   stable  Back-office OS for schools, gyms, clinics: people, plans, fees, attendance, approvals
vertical-institution-core vertical/ts-next stable People, enrolments, fee plans, receipts, attendance, guardian consent
whatsapp-cloud         platform/ts-next   stable  WhatsApp Cloud API: templates, opt-in ledger, 24 h window, inbound webhook
invoicing-gst          platform/ts-next   stable  GST engine, gapless numbering, double-entry ledger, receipts
next: fnd plan template:tpl-institution-os --profile gym --with whatsapp-cloud,payments-razorpay
$ fnd plan template:tpl-institution-os --profile gym --with whatsapp-cloud,payments-razorpay
62 modules, 4 recipes, 41 env vars (9 secrets), 14 DB migrations, 0 conflicts. theme: calm-blue (default)
$ fnd new tpl-institution-os ./gymos --profile gym --with whatsapp-cloud,payments-razorpay --theme arena --name "Iron Works Gym"
created ./gymos (62 modules, theme arena). next: cd gymos && pnpm install && pnpm db:migrate && pnpm dev
$ cd gymos && pnpm install && pnpm db:migrate && pnpm dev     # PGlite in dev, no Docker, no keys needed
$ fnd verify --app                                            # 0 errors, 3 warnings (set WHATSAPP_* before production)
```

The session never reads the catalogue, never reads a module it did not need, and never writes auth, tenancy, ledger or webhook code. Later, "add a public enquiry form": `fnd search enquiry form` finds `page-public-portal`; `fnd add page-public-portal` regenerates routes and env.

### 4.3 Dependency resolution

1. Resolve each requested name: module id, alias, `recipe:`, `template:` or `theme:` (a theme resolves to its pack plus the part).
2. Compute the closure over `requires.modules`. Optional requirements are not added; they appear as `suggests` in the plan with the reason.
3. For every `requires.capabilities` entry pick the provider in this order: already installed, `--provider cap=id`, `kit.json.defaults` (for example `db.client = db-client-postgres`, `queue = jobs-queue`, `storage = storage-driver`, `email.transport = email-kit`).
4. Check track compatibility: a `ts-next` app accepts `ts-next`, `node`, `cross`, `static` (for CSS only); a `python` workspace accepts `python`, `cross`.
5. Check conflicts (4.6). Any hard conflict stops with exit 3 and names both modules.
6. Topologically order, then diff against the lock (already installed at the same version: skip; older: queue an upgrade).
7. Print the plan; `fnd add` applies it atomically into a temporary tree and swaps on success, so a failed sync never leaves half an install.

### 4.4 Config and env wiring

`module.json.env[]` entries: `name`, `owner` or `uses`, `kind` (`string|url|int|bool|enum|csv|secret`), `required` (`true|false|"prod"`), `default` (never for secrets), `min_length` (secrets), `values`, `public` (client-exposed), `doc`. `fnd sync` turns the union into:

- `.env.example` (placeholders only, grouped by owner module, secrets marked),
- `ENV.md` at the app root (table: name, owner, required in prod, secret, doc),
- `src/fnd/_generated/boot.ts`: the ordered list of `contributes.boot` hooks, called once from `instrumentation.ts` (`register()`); this is where `config-env`'s production-safety check, `health-boot`'s readiness registration, `auth-login-throttle`'s shared-store assertion and every other fail-closed assertion run, for web, worker and scripts alike (the bootstrap lesson: guards only protect if they run on every entry point).

Modules never import a global env object. Each module reads its own variables in `src/config.ts` through `config-env`'s `readEnv(schemaFragment)` and exports a `check(env)` used by the boot hook. This keeps modules decoupled from the app while giving one aggregated, fail-closed startup check.

Dev ergonomics: with `DATABASE_URL` unset and `NODE_ENV!=production`, `db-client-postgres` runs PGlite (real Postgres in process, the stridez and vep pattern), so a generated app runs with no Docker, no Redis, no provider keys. Every provider module (`email-kit`, `payments-razorpay`, `whatsapp-cloud`, `llm-gateway`) ships a deterministic local twin selected when its keys are absent in dev and refused in production.

### 4.5 Contribution points and generated registries

| `contributes.*` | Generated into | Consumed by |
|---|---|---|
| `env` | `.env.example`, `ENV.md`, boot check | `config-env` |
| `boot` (ordered, with `before`/`after`) | `src/fnd/_generated/boot.ts` | `instrumentation.ts` scaffold |
| `middleware` (ordered) | `src/fnd/_generated/middleware.ts` (`composeMiddleware()`) | app `middleware.ts` scaffold |
| `routes` (`to`, `from`, shim) | one-line route files copied to `src/app/...` (scaffold zone) that re-export a handler from `@fnd/<id>/next`; the route table is checked for path collisions | Next router |
| `db.schema` | `src/fnd/_generated/db-schema.ts` (re-exports for Drizzle config) | `db-client-postgres`, drizzle-kit |
| `db.migrations` | `drizzle/fnd/<module>_<NNNN>_<name>.sql` (numbered per module, append-only) | `db-migrate-runner` (checksummed, advisory-locked) |
| `nav` (`id`, `label`, `href`, `capability`, `group`) | `src/fnd/_generated/nav.ts` | `ui-app-shell` nav registry feeds sidebar, bottom bar, palette, breadcrumbs |
| `permissions` (`<module>.<action>`, default roles) | `src/fnd/_generated/permissions.ts` | `rbac-core` capability matrix |
| `jobs` (name, handler, schedule) | `src/fnd/_generated/jobs.ts` | `jobs-queue`, `job-runs-scheduler` |
| `health` (name, check) | `src/fnd/_generated/health.ts` | `health-boot` (`/api/health`, readiness) |
| `settings` (key, type, default) | `src/fnd/_generated/settings.ts` | `entitlements-flags` typed settings store |
| `css` (token scopes, base files) | `src/styles/fnd/fnd.css` imports | app `globals.css` |
| `audit` (action names) | `src/fnd/_generated/audit-actions.ts` | `audit-log` (closed vocabulary) |
| `docs` | the generated block of `CLAUDE.md` | the next agent |

Python workspaces use the same points emitted as `fnd/_generated/{settings,routers,jobs,health}.py`; static apps get `assets/fnd/fnd.css` and an HTML include list. Generated files carry a header, are committed, and `fnd verify --app` fails if they are stale.

### 4.6 Conflict avoidance

| Conflict | How it is avoided or caught |
|---|---|
| Two modules write the same file | impossible by construction: each module owns `src/fnd/<id>/`; shared files are generated |
| Route path collision | `fnd plan` builds the route table from `contributes.routes` and the app's `src/app`; exit 3 on a clash |
| Env var defined twice | one `owner` per variable; duplicates are a kit error and a plan conflict |
| DB table clash | `provides.db.tables` unique across the kit; `fnd plan` scans the app schema |
| Migration numbering | per-module sequence in the file name; the runner orders by name and checksums every applied file; released migrations are immutable (kit test hashes them) |
| npm version drift | manifests list package names only; versions come from `deps.json`; one version of everything |
| Two providers for one capability | `provides.exclusive` groups (`db.client`, `queue`, `storage`, `email.transport`, `llm.driver`): plan refuses a second provider |
| Middleware or boot order | explicit `order` plus `before`/`after`; a cycle is a plan error; the generated file prints the resolved order |
| CSS | tokens have one owner (`tokens-core` output); components use only tokens; module-private classes are `fnd-` prefixed |
| Permission key clash | keys are namespaced by module id |
| App already has its own implementation of a capability | `fnd plan` warns when it detects a known filename or table (for example `src/lib/auth`); the agent is told to adopt, not duplicate |

### 4.7 Several tracks and monorepos

The lock file has `workspaces`: `{ "web": {"track": "ts-next", "root": "apps/web"}, "api": {"track": "python", "root": "apps/api"} }`. `fnd add --workspace api py-security-kit` writes into `apps/api/fnd/py_security_kit/`. A pnpm/turbo monorepo with several Next apps uses one alias file per workspace; shared copies can live in `packages/fnd` (`fnd add --into packages/fnd`) and are imported through the same `@fnd/<id>` alias, so module code does not change.

---

## 5. Upgrade story

**The problem.** Copy-in code diverges. The design must make a fix in Foundry reach an app that copied the module six months ago, including when the app edited the copy, with no registry and no network.

### 5.1 What is recorded at `fnd add`

`foundry.lock.json` at the app root (committed):

```json
{
  "lock": 1,
  "foundry": { "kit": "2026.12.0", "commit": "9f3c1ab", "home": "/home/nikhil/Misc/foundry" },
  "workspaces": { "web": { "track": "ts-next", "root": "." } },
  "theme": { "pack": "themes-core", "id": "calm-blue", "version": "1.0.0", "mode": "single-theme" },
  "modules": {
    "auth-login-throttle": {
      "version": "1.0.0", "zone": "vendor", "policy": "auto", "state": "tracked",
      "dest": "src/fnd/auth-login-throttle",
      "files": { "src/throttle.ts": "sha256:6c1f...", "src/adapters/pg.ts": "sha256:b04e..." },
      "contributions": ["boot:throttle-store-shared", "db.migrations:0001"]
    }
  }
}
```

and a pristine copy of every vendored module at `.foundry/base/<id>/` (text only, committed). The base is what makes a three-way merge possible without access to the kit or its git history.

### 5.2 Zones and policies

| Zone | What | Edit policy | Upgrade behaviour |
|---|---|---|---|
| `vendor` | `src/fnd/<id>/**`: the module's code, tests, AGENT.md | do not edit; customise through ports, props, env | file hash equals base: replaced silently. Edited: three-way merge |
| `scaffold` | files copied once into app-owned places: route shims, template pages, theme overrides, `middleware.ts`, `instrumentation.ts` | edit freely | never touched while edited. Untouched: updated silently. Edited: a proposal patch is written to `.foundry/proposals/<id>/` and listed in the report |
| `generated` | `src/fnd/_generated/**`, `tsconfig.fnd.json`, `.env.example`, generated CSS | never edit | regenerated by `fnd sync` every time |
| `detached` | a module the app forked on purpose (`fnd detach <id>`) | edit freely | skipped, but `fnd outdated` still shows its advisories |

### 5.3 `fnd upgrade <id>`

1. `fnd outdated` compares the lock to the kit manifests and prints versions, the CHANGELOG entries in between, and flags `[security]` and `[breaking]`.
2. Upgrade works in a temp tree: for each file in the new version, take (`current`, `base`, `theirs`) and run `git merge-file -p current base theirs`; unmodified files fast-forward; files new upstream are added; files removed upstream are removed only if unmodified (else kept and reported). Clean merges apply; conflicts leave standard markers and exit 3 with `UPGRADE-REPORT.md` listing each hunk and the relevant CHANGELOG line.
3. Dependencies are upgraded first (topological order) when the new version raises a `requires` range.
4. `fnd sync` regenerates registries, `package.json` pins and migrations: new migration files are added (never edited, never renumbered); a module that changed an already-released migration fails the kit test, so this cannot happen.
5. The module's own copied tests, the app's typecheck and `fnd verify --app` run before the swap; any failure leaves the app untouched and keeps the temp tree for inspection.
6. The base copy and hashes in the lock are updated only after success.
7. A `[breaking]` release ships `MIGRATION:` text and optionally `codemods/<from>-to-<to>.mjs` (plain Node, text transforms, run by the CLI before the merge).

### 5.4 Reverse flow and fleet

- **Fixed in the app, wanted in the kit.** `fnd backport <id>` diffs the app's copy against its base and writes a patch that applies to the module directory in the kit (paths rewritten from `src/fnd/<id>/` to `modules/<layer>/<id>/`); the session in the kit applies it, adds the invariant test and the CHANGELOG line, and bumps the patch version.
- **Fleet.** The CLI keeps `~/.config/foundry/apps.json` (local paths of apps created or initialised with it). `fnd fleet outdated` scans them offline and prints, per app, outdated modules and unapplied security advisories. `fnd upgrade --all --security-only` is safe to run across the fleet because it only takes `[security]` patch releases.
- **Doctor in CI.** `fnd doctor --ci` fails an app's pipeline when a `[security]` advisory older than 14 days is unapplied.

### 5.5 Worked example

An IPv6 bucketing bug is found in `auth-login-throttle`. In the kit: fix, add `[INV-auth-login-throttle-5]` test, probe, CHANGELOG `[fix][security] 1.0.1: IPv6 /64 bucketing`, `fnd catalog build` (advisory entry appears). In app A (unedited): `fnd upgrade auth-login-throttle` reports "1.0.1: 2 files replaced, 6 tests green". In app B, which changed `src/throttle.ts` to add a metric: three-way merge applies the bucketing hunk automatically because the hunks do not overlap; if they did, markers plus a report. In app C, which detached the module: `fnd outdated` shows "detached, advisory open", and the agent applies the patch by hand from the CHANGELOG.

### 5.6 Design-system fixes

Themes are data. `fnd upgrade theme:calm-blue` regenerates `tokens.css` from the new `theme.json`; app-specific adjustments live in `src/styles/fnd/overrides.css` (scaffold zone), so regeneration never loses them, and `fnd verify --app` runs the contrast gate over the final cascade (theme plus overrides), so an override that breaks AA is caught at upgrade and at every verify. A token contract bump is a major version of `tokens-core` with a codemod that renames roles in app CSS and component code; `design-lint`'s unknown-`var(--x)` rule finds anything the codemod missed.

---

## 6. Stack tracks

Derived from `docs/portfolio/_index/stack-matrix.md` and `repos.md` (25 repos): Tailwind 15, Next.js 13, React 13, lucide-react 13, TypeScript 11, Vitest 8, zod 7, Python 6 (assetbot, content-machine, ecom, expenseflow, gmblr API, legalflow), next-auth 5, Prisma 4, Vite 4, Playwright 4, pnpm 4, Drizzle 3 (plus 3 more spellings), Express 3, Astro 2, Electron 1 (harness), Flutter 1 (rolo). Next 15.x is the majority version (9 repos; edubuddy, cc and rolo are on 16; cohost on 14).

| Track | Status | Scope | Evidence |
|---|---|---|---|
| `ts-next` | **first-class, full coverage** | Next.js 15 App Router, React 19, TypeScript strict, Tailwind v4 (CSS-first `@theme inline`), Drizzle on Postgres with PGlite twin for dev and CI, Vitest, Playwright and axe, zod 4, Radix (unified package) plus cva plus tailwind-merge, lucide, pnpm, Node 22 | 13 of 25 repos; every top-scoring module (evntx, nitksaa, stridez, getfit, picasso, isw) is on it |
| `node` | **first-class** (framework-neutral TypeScript) | libraries with no React or Next import: config, errors, logging, redaction, SSRF fetch, rate limit, audit, encryption, health, CSV, gates; run in Next server code, workers, scripts, Express | the same repos; 26 core units |
| `python` | **first-class for services and bots** | Python 3.12, FastAPI, SQLAlchemy 2 with SQLite or Postgres, python-telegram-bot, pytest plus ruff, Docker or systemd deploy | 6 repos are Python apps (a shape distinct from the Next apps: bots, small API services, content workers); 10 core units including 2 templates |
| `static` | **first-class for design and SEO** | HTML, plain CSS custom properties (no Tailwind CDN), vanilla JS, JSON-LD and sitemap generation, Vercel, Cloudflare or VPS hosting; Astro only as a stretch template | dd, web-design, planet-group and the marketing sites around the SaaS apps |
| `cross` | docs, recipes, CI, deploy, process | language-independent | 13 core units |
| `electron` | **reference** (stretch units) | secure shell and packaging smoke test from harness; consumes the same tokens as a Vite React app | 1 repo; hardened but unique |
| `flutter` | **reference** | tokens and `ThemeExtension` emitted by `tokens-build` in Tier A (Dart emitter is a core deliverable); app shell, API client, offline queue are stretch | 1 repo; weak light mode and mock fallbacks, so only structure is kept |

**Dropped, with the reason.**

| Dropped | Why |
|---|---|
| Prisma as a primary ORM (4 repos) | Drizzle plus a checksummed SQL runner serves PGlite dual-driver and RLS post-migration SQL, which Prisma does not; `prisma-client-kit` stays as a stretch hardening note for apps that must remain on it |
| Auth.js / NextAuth (5 repos) | `auth-sessions` plus `auth-credentials`/`auth-passwordless` own the session model and its fail-closed behaviour; an Auth.js adapter is a stretch unit |
| Express/JavaScript servers, Flask/Jinja (clinicos, web-dashboard, ecom) | no template or first-class track; the hardening ideas survive in framework-neutral `node` modules; FastAPI is the Python server |
| Tailwind v3 (isw, cohost, clinicos, mrko) | `tokens-build` emits a v3 preset and shadcn HSL variables for migration, but no module is built or tested against v3 |
| Tailwind Play CDN and Google Fonts runtime fetch (dd, web-design) | breaks offline, privacy and CSP; static sites compile to plain CSS and self-host fonts via `font-pipeline` |
| recharts wrapper (4 repos) | three repos hand-built SVG charts for accessibility and token control; `ui-charts-*` follow the hand-built route with `dataviz-palette` and a table twin per chart |
| Vite SPA templates (content-machine, gmblr, clinicos) | UI modules are framework-agnostic so they run in Vite, but there is no SPA template; the Next template is the one tested path |
| WordPress and Shopify theme starters (web-design) | client work, no reuse beyond tokens; backlog |
| Socket.IO, Zustand write-through stores, mobile via Expo | superseded by SSE and server state; vep's Expo scaffold is a one-off |
| Domain one-offs (racing forecasts, AI image studio, 3D hero rigs) | no second consumer; left in `docs/portfolio` |

---
## 7. Design system architecture (the spine)

### 7.1 Layers

```
D6  Catalogue and specimen     catalog/site, catalog/themes/<id>.html, design-specimen (gated /design route), component-gallery
D5  App templates, recipes     templates/*, recipes/*                    "pick a theme, add modules, it already looks designed"
D4  Shells and page templates  ui-app-shell, page-list-detail, page-dashboard-settings, page-route-states, page-auth-screens,
                               page-onboarding-wizard, page-public-portal, marketing-shell-sections, admin-console-kit
D3  Patterns                   ui-data-table, ui-filter-bar, ui-command-keyboard, ui-charts-core/-series, ui-stat-money,
                               ui-form-field (+ rhf/zod), ui-date-time-pickers, ui-specialised-inputs, csv import wizard
D2  Primitives                 ui-actions, ui-form-controls, ui-overlays, ui-feedback, ui-table, ui-layout-nav, ui-a11y-kit
D1  Foundations                base-css, class-merge-cn, type-system, font-pipeline, motion-tokens, display-preferences,
                               theme-runtime, theme-switcher, tone-variants, palette-solver, dataviz-palette
D0  Tokens                     tokens-core (contract) <- theme.json files -> tokens-build -> css / tailwind / dart / hex / dtcg
                               color-science (maths) and contrast-gate (the gate)
 -  Doctrine (cross-cutting)   design-doctrine (prose + rules.json) -> design-lint (executable) -> checked in every verify
```

Dependency direction is strictly downward. Everything above D1 consumes tokens only through Tailwind utilities generated from the contract (`bg-canvas`, `text-ink-2`, `border-line-1`, `bg-signal`, `text-positive`, `ring-ring`), never through literals.

### 7.2 Token contract and format

**Contract** (`design/tokens-core/contract.json`, version 1): a closed list of roles. Required colour roles (about 60), every theme defines each of them in every mode it declares:

| Group | Roles |
|---|---|
| Surface | `canvas`, `surface-1`, `surface-2`, `surface-3`, `surface-sunken`, `surface-inverse`, `on-inverse`, `scrim` |
| Ink | `ink-1` (body, 7:1), `ink-2` (secondary, 4.5:1), `ink-3` (metadata, 4.5:1), `ink-4` (disabled or decorative only) |
| Line | `line-1` (hairline), `line-2` (structural), `line-3` (control edge, 3:1 for WCAG 1.4.11), `line-ink`, `ring` (focus, 3:1) |
| Signal (the one action colour) | `signal`, `signal-hover`, `signal-press`, `signal-edge`, `on-signal` (text drawn on signal), `signal-ink` (signal as text), `signal-wash` |
| State, four tones `positive`, `caution`, `critical`, `info` | each has `<tone>` (text step), `<tone>-mark` (glyphs and bars, 3:1), `<tone>-wash` (row backgrounds), `<tone>-line`; plus `on-state` |
| Dataviz | `viz-1..8` (fixed slot order), `viz-seq-1..4`, `viz-div-neg/mid/pos`, `viz-grid`, `viz-axis`, `viz-context-1/2` |

Scales (also in the contract): `radius` (sm, md, lg, pill), `shadow` (1, 2, 3, overlay), `space` (fluid 3xs to 3xl), `type` (fluid steps -2 to 5 plus three font roles `ui`, `display`, `mono`), `density` (`row-h`, `ctl-h`, `cell-x` for comfortable, compact, large), `motion` (three easings, three durations), `z` (base, sticky, overlay, modal, toast), `breakpoint`. These fill the gaps the cluster listed: spacing, z-index, breakpoint and blur scales exist nowhere in the portfolio.

The contract also holds `pairs`: the data-driven contrast table lifted from the evntx Datum test (about 40 `[foreground, background, minimum, purpose]` rows: ink on every surface, `on-signal` on `signal`, state text on its wash, `line-3` and `ring` at 3:1 on canvas and on fields, viz marks at 3:1, plus the two historic regressions: orange in viz and focus-ring layer order) and `vizRules` (minimum CIEDE2000 spacing and colour-vision-deficiency simulation for deuteranopia, protanopia, tritanopia).

**Theme file** (`design/themes-core/calm-blue/theme.json`, excerpt). One file per theme, one `{light, dark}` pair per role, so completeness and "selected, not inverted" are reviewable per role:

```json
{
  "$schema": "../../../schemas/theme.schema.json",
  "id": "calm-blue", "name": "Calm Blue", "contract": 1, "kind": "app", "status": "gated",
  "modes": { "light": { "default": true }, "dark": {} },
  "language": {
    "personality": "calm institutional, quiet, dense where it must be",
    "visitorMode": "operate", "dials": { "variance": 3, "motion": 3, "density": 6 },
    "forbidden": ["gradient-text", "glass-blur", "emoji-icons"],
    "fonts": { "ui": "Inter", "display": "Inter", "mono": "ui-monospace" }
  },
  "color": {
    "canvas":    { "light": "oklch(0.985 0.002 250)", "dark": "oklch(0.17 0.010 255)" },
    "surface-1": { "light": "oklch(1 0 0)",            "dark": "oklch(0.21 0.012 255)" },
    "ink-1":     { "light": "oklch(0.215 0.014 255)",  "dark": "oklch(0.95 0.004 250)" },
    "signal":    { "light": "oklch(0.44 0.108 258)",   "dark": "oklch(0.72 0.12 258)" }
  },
  "scale": { "radius": { "sm": "4px", "md": "6px", "lg": "10px", "pill": "9999px" }, "density": { "default": "comfortable" } }
}
```

Values may be hex, `rgb()`, `hsl()` or `oklch()`; `tokens-build` converts. Light-only themes (`utility-warm`, `warm-stone`) declare `"modes": {"light": {"default": true, "forced": true}}` and the runtime never offers dark. A theme with `status: "gated"` has passed `contrast-gate` in every mode and the colour-vision check on its viz slots; `status: "draft"` themes are hidden from `fnd theme list` by default.

### 7.3 The theme set

Drawn from the design languages enumerated in `design-tokens-themes.md` and `design-signals.md`, de-branded: ids describe the visual language, names, logos and product copy are not carried. Tier B builds `themes-core`, `themes-ops` and `themes-marketing`; `themes-expressive` is stretch.

| Id | Pack | Origin language | Modes | Character | Fonts |
|---|---|---|---|---|---|
| `calm-blue` (default) | themes-core | calm blue: nitksaa OKLCH neutrals (hue 250) and brand 258, edubuddy canvas, content-machine 3 px opaque focus ring | light, dark (solved with `palette-solver`) | quiet institutional | Inter |
| `datum` | themes-core | Datum (evntx): Swiss precision, warm paper plus one ruled plane, international-orange signal with ink text on it, hairlines, 2 px radii, no in-flow shadows | light, dark (stepped, not inverted) | the most complete, CI-enforced source | Archivo, IBM Plex Mono |
| `warm-oklch` | themes-core | picasso: warm paper and darkroom, saffron flare, teal signal for data and links only, tones as wash plus hairline plus dot | dark default, light | warm, creative-ops | Schibsted Grotesk, Bricolage Grotesque, JetBrains Mono |
| `arena` | themes-core | Akhara (getfit): slate paper `#f7f8fa`/`#0b1220`, one blue accent, scoped landing set | light, dark (axe-checked in source) | commercial, high-contrast | Inter, Anek Devanagari |
| `night-grid` | themes-ops | harness: Night Grid dark (`#070b16`, sodium orange), Blueprint Paper light, chamfered panels, motion modes | dark default, light | tool and ops console | Inter, Space Grotesk, JetBrains Mono |
| `dark-ops` | themes-ops | web-dashboard: near-black ramp `#0b0b10` to `#2a2a36`, four status pairs, light override | dark default, light | monitoring | Manrope, Geist Mono |
| `utility-warm` | themes-ops | gmblr: warm canvas `#f5f4ef`, cobalt, amber reserved for uncertainty, large-type mode | light only (glare) | outdoor, public information | Manrope |
| `turf-paper` | themes-ops | stridez Turf and Paper: paper, turf green, gold only for premium, deep pine dark, OKLCH ramps | light, dark | editorial sporting | Fraunces, Inter, Noto Sans Devanagari |
| `alabaster-gold`, `khadi-terracotta`, `quiet-luxury`, `dark-premium-aubergine`, `event-navy`, `workshop-blue` | themes-marketing (static, plain CSS) | web-design marketing families | light or dark per family | marketing and editorial sites; each carries `visitorMode`, dials and a `forbidden` list | per family |
| `violet-night`, `warm-stone`, `brisk`, `brand-not-beige`, `glass-night`, `ember`, `rust-gold` | themes-expressive (stretch) | tcktng, vep, planet-group, isw, mrko, cohost, dd | per language | distinctive, less audited | per language |

Cautionary languages are recorded in `THEME.md` of the nearest theme and not promoted: expenseflow crimson (two divergent token sets, light failures; available on request as `crimson-ledger`), rolo violet navy (the Flutter reference, weak light mode), clinicos slate (HSL variables unused). `themes-marketing` ships 6 of the 10 families in the core build; `dark-premium-slate-gold`, `dark-premium-lime`, `ops-dark` and `cyber-glass` are stretch.

### 7.4 Generation pipeline

`theme.json` + `contract.json` go through `tokens-build` (a Node CLI and library) and `color-science`. Targets:

| Target | File | Consumer |
|---|---|---|
| Plain CSS variables, one scope per mode (and per theme when multi-theme) | `fnd-tokens.css` or static `theme.css` | every web consumer, static sites, Electron |
| Tailwind v4 `@theme inline` map | same file | `bg-canvas`, `text-ink-2`, `border-line-1`, `rounded-md`, `font-ui` utilities |
| shadcn alias block (`--background`, `--foreground`, `--primary`, `--destructive`, `--border`, `--input`, `--ring`, `--radius`) | same file | any Radix or shadcn component pasted in later |
| Tailwind v3 preset and HSL variables | `tailwind.preset.cjs` | migration only |
| Dart constants plus `ThemeExtension` stub | `tokens.g.dart` | Flutter |
| Plain hex module (alpha composited) | `tokens.hex.ts` | email, PDF, OG images |
| DTCG JSON with `$extensions.foundry` (pairs, required flag) | `tokens.dtcg.json` | Figma, Style Dictionary |
| `theme-colors.json` | meta `theme-color`, PWA manifest `theme_color` and `background_color` | `theme-runtime`, `brand-assets-kit` |

Output for a Next app (`src/styles/fnd/tokens.css`, generated; the app's `globals.css` is four lines):

```css
@import "tailwindcss";
@import "./fnd/tokens.css";   /* scopes, @theme inline, shadcn alias block, @custom-variant dark */
@import "./fnd/base.css";     /* base-css: focus ring, reduced motion, coarse-pointer 44px, forced-colors, print */
@source "../fnd";             /* so Tailwind scans the copied components */
```

```css
/* tokens.css (excerpt, GENERATED from theme calm-blue 1.0.0, contract 1) */
:root, [data-mode="light"] { color-scheme: light; --canvas: #f9fafb; --ink-1: #151a20; --signal: #29528d; /* ... 60 roles */ }
[data-mode="dark"]         { color-scheme: dark;  --canvas: #0e1218; --ink-1: #f0f2f4; --signal: #6e9be0; /* ... */ }
@theme inline { --color-canvas: var(--canvas); --color-ink-1: var(--ink-1); --color-signal: var(--signal); /* ... */
                --radius-md: var(--radius-md); --font-ui: var(--font-ui); }
@custom-variant dark (&:where([data-mode=dark], [data-mode=dark] *));
```

Multi-theme apps (a theme switcher, or a tenant that picks a theme) add scopes `[data-theme="datum"][data-mode="dark"]` for each installed theme; with no JavaScript the output falls back to `prefers-color-scheme` through a media block so static pages degrade correctly. Because components use semantic tokens only, they rarely need a `dark:` variant; `design-lint` warns on `dark:` in `ui` modules, which keeps `data-mode` islands (a light card inside a dark page, a document preview) working without special cases. Dark values are authored per role, never computed by inversion; `palette-solver` proposes them against the real dark surfaces and the gate decides.

Static track: `fnd theme add datum --static` writes `assets/fnd/theme.css` (plain custom properties, no Tailwind), `assets/fnd/base.css` and `theme-boot.js` (the same 1.2 KB script, inline-able with a CSP nonce). Flutter: `fnd theme add arena --flutter` writes `lib/fnd/theme/tokens.g.dart`; the richer `ThemeData` factory is the stretch unit `flutter-theme`.

### 7.5 Runtime

- **Attributes.** `data-theme="<preset>"` and `data-mode="light|dark"` on `<html>`. A 1.2 KB inline boot script (tested in a `vm` sandbox against stubbed `document`, `localStorage`, `matchMedia` including throwing storage) resolves stored choice, then system preference, before first paint.
- **Server knows the preference.** A first-party cookie lets the root layout render the right attributes and `theme-color` meta in the first byte (the tcktng design); `theme-switcher` adopts, never decides, on first render (the stridez provider semantics), syncs across tabs, and ships an accessible segmented control.
- **Islands.** `<ForceMode mode="light">` wraps a subtree; because tokens are scoped by attribute, no component changes.
- **Preferences.** `display-preferences` (density comfortable/compact/large, text size 125 percent, motion full/reduced/static) shares one self-healing store (corrupt values reset, injectable storage) and one boot stamp.
- **Per-tenant accent.** `palette-solver.deriveAccent(hex, surfaces)` returns the five accent variables and warnings, sanitises input (`red; background:url(x)` is rejected), and the result is applied as an inline style on the tenant root; contrast is guaranteed in both modes or the accent is nudged until it is.

### 7.6 Primitives: accessible by construction

Every `ui` module must satisfy the same list; the list is the checks `C14` and `C15`, not a style guide.

1. Tokens only: no colour literals, palette classes, arbitrary pixel font sizes, or `dark:` variants (hard lint).
2. Accessible name is a type requirement (an icon button without `label` does not compile; the picasso lesson).
3. `Field` is a context: `aria-invalid`, `aria-describedby` and the `role="alert"` error are wired for every control, so a developer cannot forget them (getfit).
4. Focus ring from `ring`, `outline-style` enforced by an unlayered rule so Tailwind's `outline-none` cannot remove it (the evntx fix); focus returns to the trigger when a controlled overlay closes (the isw fix).
5. Coarse pointers: 44 px targets, 16 px inputs. Status is never colour alone (glyph or text from `tone-variants`). Errors are `role="alert"`. Content is visible without JavaScript or when animation fails.
6. Reduced motion and forced colours are handled in `base-css`/`motion-tokens`; infinite animations always have a reduced override.
7. Each module's `gallery.ts` declares the state matrix (default, hover, focus, disabled, loading, error, empty, long text, RTL-safe where relevant) and declared interactions; `C15` runs axe on every state in `calm-blue` and in the densest installed theme in both modes, and drives the declared keyboard interactions.

Primitive and pattern inventory (module, best-of-breed source recorded in the manifest): `ui-actions` (button with cva variants, icon button, toggle, copy button; picasso, evntx); `ui-form-field` (context-wired Field, rhf and zod binding, server-action result contract; getfit, evntx, nitksaa); `ui-form-controls` (Radix set; evntx); `ui-specialised-inputs` (money, phone, OTP, file drop with keyboard path, masked, password strength; evntx, picasso, cohost); `ui-date-time-pickers`; `ui-overlays` (dialog, alert dialog, sheet, drawer, popover, menus, consequence and reason dialogs; evntx, picasso, nitksaa); `ui-a11y-kit` (announcer, focus return, skip link, roving tabindex; gmblr, isw); `ui-feedback` (toast store with two live regions, empty, error, skeleton, freshness bar, banners; harness, getfit, picasso, gmblr); `ui-table` (required caption and empty state, sort logic extracted and tested) and `ui-data-table` (TanStack: sort, filter, selection, density, CSV with formula-injection escape); `ui-stat-money` (stat tile with self-explaining metric and no-data rule, bigint-safe lakh/crore money display); `ui-layout-nav` (card, panel, page header, description list, tabs, breadcrumbs, pagination, details; avatars with stable hashed hues); `ui-command-keyboard` (cmdk palette fed by the role-filtered nav, shortcut registry that is also the cheat sheet, chords); `ui-app-shell` (nav registry, sidebar rail and mobile drawer, topbar fed by page breadcrumbs, mobile bottom bar in document flow); `ui-filter-bar` (URL-state filters); `ui-charts-core`/`-series` (hand-built SVG with a table twin and headline `aria-label`, fixed slot order, palette from `dataviz-palette`).

### 7.7 Page templates (D4)

Every page template ships the same five states (loading skeleton, empty, error, forbidden, offline) and a view-model boundary (`getXViewModel()` returns plain data; pages never query inside components), enforced by `shell-conformance-tests` logic inside `e2e-playwright-a11y`: a route listed in the nav registry without a `loading` and `error` boundary fails.

| Module | Templates |
|---|---|
| `page-list-detail` | list page (URL-state filters, chips with counts, table plus mobile cards, pagination, CSV), detail page (bento profile grid, description list, timeline slot), review desk (three-pane, every row an address) |
| `page-dashboard-settings` | dashboard ordered by urgency (what needs me, what is running, trend, what changed; role-gated panels with an honest "your role cannot see this" note), settings with a live-state rail and a designed `PermissionNotice` refusal |
| `page-route-states` | not-found, error (owns its `html` for global errors), forbidden (names the role and offers destinations), offline, maintenance |
| `page-auth-screens` | sign-in, OTP, magic-link, MFA, expired-link recovery in place, enumeration-safe copy, works without JavaScript, focus returned on error |
| `page-onboarding-wizard` | deep-linked steps, labelled progress, per-step skip, checklist derived from live state, deletable sample data |
| `page-public-portal` | token-link pages (signed expiring link, shared expired state, QR as inline SVG), public intake form (honeypot, idempotency, offline and sent panels), public shell with 18 px type and 44 px targets |
| `marketing-shell-sections` | header and mobile menu that closes on route change, hero, feature, pricing, FAQ with structured data, footer, consent banner, event microsite sections |
| `admin-console-kit` | user and role management, CRUD panels, audit viewer, flag and settings panels, review queue |

### 7.8 Doctrine and its executable form

`design-doctrine` is a directory of short documents plus one machine file:

- `principles.md` (8 principles), `anti-slop.md` (table: pattern, why it reads as generated, instead, rule id; merges evntx's 14-row table with the web-design Anti-AI-Aesthetic and harness's tells ST01 to ST17), `checklist.md` (7 points, used by `/design-review`), `visitor-modes.md` (Persuade, Operate, Read, Experience), `dials.md` (variance, motion, density), `brief-template.md` (what an agent fills before touching UI), `decision-procedure.md` (visitor mode, to theme, to dials; the gap the cluster found), `contradictions.md` (Fraunces banned by one doctrine and used by `turf-paper`; cream plus terracotta banned by one and shipped as `khadi-terracotta`; gradients versus two expressive themes).
- `rules.json`: `{id, title, severity: hard|default, scope: copy|css|markup|font|token|manual, check, source}`. `design-lint` implements every `hard` rule; a rule with no implementation must be marked `manual`.
- **Contradictions are resolved as data, not argument**: doctrine defaults live in `rules.json`; each theme may carry `overrides` with a reason (`khadi-terracotta` overrides the cream-plus-terracotta ban; `glass-night` overrides the glass ban), and the lint reads the active theme.

`design-lint` rules (ids from `rules.json`; `H` = hard, fails verify): `no-raw-colour` H, `no-palette-class` H, `unknown-token-var` H, `no-px-font-size` H, `uppercase-needs-tracking` H, `no-h-screen` H, `outline-none-needs-ring` H, `infinite-animation-needs-reduced` H, `banned-font` (per theme), `min-font-size`, `hover-needs-media`, `no-dark-variant-in-ui`, `no-emoji`, `no-em-dash-copy`, `eyebrow-frequency`, `equal-card-grid`, `border-plus-shadow`, `arbitrary-z-index`. Suppression needs a reason (`/* design-lint-ignore no-raw-colour: brand SVG */`). Benchmarks in its tests: near-clean on the evntx app, thousands of findings on clinicos (the failure it exists to prevent).

Nikhil's own repos vendor third-party design skills (getfit, stridez, tcktng carry `impeccable`, `taste-skill` and others). Foundry neither depends on nor vendors them: `design-lint` is self-contained and offline. `design-doctrine/README.md` notes that such skills can be used alongside and records where their detector overlaps (colour literals, banned fonts) so an agent does not run two linters for the same rule.

### 7.9 Catalogue, specimen, gallery

- `catalog/site/index.html`: static, no server, no framework; search, filters by layer, track, capability and status; per-module card with the `AGENT.md` header, requires graph, env, verify status and last verified commit; theme gallery.
- `catalog/themes/<id>.html`: generated per theme in pure CSS (no JavaScript): swatch tables with computed contrast ratios and pass marks per pair and mode, type scale, radius, shadow and density samples, a mock panel (header, table, form, tones) so a designer can judge a theme by opening a file.
- `design-specimen` (module): for apps. `createSpecimenRoute({enabled})` renders the app's own live tokens and primitives side by side in light and dark (`ThemePair`), gated by `DESIGN_ROUTE`, `noindex`, 404 in production unless set, axe-clean.
- `component-gallery` (module, Tier C): a small Vite app that renders every `gallery.ts` entry for every installed theme and mode; the visual and axe regression surface for the kit.

---

## 8. App templates and recipes

A **template** is a scaffold-zone skeleton plus a compose list (`template.json`), with named **profiles** (data, not forks). A **recipe** is an ordered module set plus manual steps (`recipe.json` and `RECIPE.md`) added to any app with `fnd add recipe:<id>`. Templates are built from recipes; recipes never contain app code beyond scaffold shims.

### 8.1 Templates (core build)

| Template | Track | Profiles | Composes (core units) |
|---|---|---|---|
| `tpl-saas-dashboard` | ts-next | `saas` (multi-tenant, RLS, plans and billing), `ops` (single-tenant internal tool, magic-link sign-in, review queue, imports) | foundations (`config-env`, `error-model`, `request-context`, `structured-logging`, `secret-redaction`, `ids-prefixed`); data (`db-client-postgres`, `db-migrate-runner`, `db-schema-kit`); identity (`auth-primitives`, `auth-login-throttle`, `auth-sessions`, `auth-credentials`, `auth-passwordless`, `auth-mfa-passkeys`, `rbac-core`, `rbac-guards`, `entitlements-flags`, `admin-console-kit`; `tenancy-rls-postgres` for `saas`, `tenancy-app-scoped` for `ops`); ops (`security-headers-csp`, `rate-limit`, `client-ip-trusted-proxy`, `health-boot`, `audit-log`, `deploy-kit`, `ci-github-actions`); jobs (`jobs-queue`, `job-runs-scheduler`); comms (`email-kit`, `notification-dispatcher`); data tools (`csv-kit`, `metrics-reports`); design (`tokens-core`, a theme, `theme-runtime`, `theme-switcher`, `design-specimen`); all D2 to D4 modules; `e2e-playwright-a11y`, `test-rls-golden` (`saas`). Pages: sign-in, onboarding, dashboard, records list, detail and create, settings (organisation, members and roles, billing for `saas`), admin (flags, audit, users), `/api/health` |
| `tpl-institution-os` | ts-next | `school`, `gym`, `clinic` (terminology packs and sample plans as data) | `tpl-saas-dashboard` `saas` set plus `vertical-institution-core` (people and guardians, enrolments and memberships, fee plans, receipts, attendance, approvals, consent pages), `invoicing-gst`, `money-core`, `pdf-documents`, `booking-engine` (classes and slots), `workflow-engine` (approvals, escalation), `consent-dsr`, `notification-dispatcher`, `whatsapp-cloud`, `payments-razorpay`, `locale-format-kit` (lakh/crore, IST, GSTIN and PAN validators) |
| `tpl-events-ticketing` | ts-next | `public-events`, `organiser-console` | `tpl-saas-dashboard` `ops` set plus `vertical-events-ticketing` (events, ticket tiers, orders, QR tickets, door check-in), `reservable-inventory` (lock ordering, seat holds, invariant auditor), `payments-razorpay` (three-path idempotent fulfilment), `webhook-inbound`, `email-kit`, `pdf-documents` (ticket PDF), `upload-pipeline`, `seo-core`, `marketing-shell-sections` (public event pages), `csv-kit`, `consent-dsr` |
| `tpl-content-engine` | ts-next, optional `python` sidecar workspace | `brand-workspace`, `with-python-worker` | `tpl-saas-dashboard` `ops` set plus `llm-gateway`, `llm-structured-output`, `llm-usage-controls`, `ai-review-queue`, `ai-eval-harness`, `workflow-engine` (calendar approval), `seo-core`, `content-pages`, `storage-driver`, `upload-pipeline`, `jobs-queue`; sidecar: `py-runtime-kit`, `py-security-kit`, `llm-kit-py` |
| `tpl-fastapi-service` | python | `api-only`, `api-with-dashboard` | `py-runtime-kit` (safe boot, health), `py-security-kit`, `py-auth-kit` (cookie sessions, CSRF), `py-data-kit` (SQLite or Postgres, migrations), `py-ops-kit` (Docker or systemd, backup and restore with a verified restore), `py-test-kit`, and for the dashboard `static-ui-kit` plus a `static` theme |
| `tpl-telegram-bot` | python | `notifier`, `approval-bot` (access gate, commands, mini-app login) | `py-runtime-kit`, `py-security-kit`, `py-data-kit`, `telegram-bot-py` (fail-closed access gate with normalised allowlist, retrying notifier, Telegram-to-web login), `py-ops-kit`, `py-test-kit` (fake network), optional `llm-kit-py` |
| `tpl-marketing-static` | static | one per marketing theme | `static-site-kit` (SEO head, JSON-LD, sitemap, robots with named AI crawlers, `llms.txt`, safe templating), `static-ui-kit`, `themes-marketing`, `base-css`, `seo-audit` gate, `deploy-static-hosts` |
| `tpl-marketing-next` | ts-next | `lead-gen`, `blog` | `seo-core`, `content-pages` (markdown, blog, legal pages), `marketing-shell-sections`, `page-public-portal` (lead form), `email-kit`, `rate-limit`, `security-headers-csp`, optional `theme-switcher` |

Stretch templates: `tpl-desktop-electron` (secure shell, offline smoke), `tpl-mobile-flutter` (tokens, shell, offline queue), `tpl-city-portal-astro` (data-pack driven multi-tenant editorial sites).

### 8.2 Recipes (three packs, core build)

| Pack | Recipe id | Adds |
|---|---|---|
| `recipes-hardening-deploy` | `harden-for-production` | `security-headers-csp`, `rate-limit`, `health-boot`, `audit-log`, `envelope-encryption`, boot guards, backups, CI; the checklist that turns "runs" into "safe to deploy" |
| | `multi-tenant-rls` | `tenancy-rls-postgres`, `test-rls-golden`, `db-schema-kit` triggers; manual: role split |
| | `dpdp-compliance` | `consent-dsr`, retention schedule doc, DSR admin page, consent pages |
| | `deploy-railway`, `deploy-vps-systemd`, `deploy-static-vercel` | `deploy-kit` / `deploy-static-hosts` files and the manual secrets checklist |
| `recipes-integrations` | `payments-india` | `payments-razorpay`, `webhook-inbound`, `invoicing-gst`, `pdf-documents` |
| | `billing-subscriptions` | `billing-stripe`, `entitlements-flags` |
| | `messaging` | `email-kit`, `whatsapp-cloud`, `notification-dispatcher` with consent precedence and quiet hours |
| | `ai-features` | `llm-gateway`, `llm-structured-output`, `llm-usage-controls`, `ai-review-queue`, `ai-eval-harness`; manual: model id registry check |
| `recipes-app-features` | `public-intake-form`, `file-uploads`, `reports-and-exports`, `scheduled-jobs`, `search-and-filter`, `design-rebrand` (derive a theme from a seed colour, gate it, generate brand assets), `agent-ready-repo` (stamps `CLAUDE.md`, rules packs and the architecture contract) | each lists modules, wiring, and acceptance commands |

---
## 9. Quality bar and mechanical enforcement

### 9.1 Definition of done is a command

A unit is done when `fnd verify <id> --strict` exits 0 on a fresh clone of the repository. `--strict` means a check may not be skipped unless the manifest declares why (`verify.skip: {"C21": "no database"}`), and the declared reason must agree with the module's `kind` and files (a module with a `migrations/` directory cannot skip `C21`). A builder agent's brief (`fnd brief <unit>`) ends with this command, so the instruction "make it pass" needs no interpretation. Reviewers do not re-argue what the checks decide; the adversarial review (9.3) targets what mechanical checks cannot see.

### 9.2 The 25 checks (`conformance/checks/C01 ... C25`)

`F` marks the fast subset run by the Stop hook (`fnd verify --changed --fast`, under 30 seconds for one module).

| Id | Check | Applies to | Fails when | F |
|---|---|---|---|---|
| C01 | Manifest schema | all | JSON Schema violation; capability not in the closed vocabulary; `requires` or `provides` reference an unknown id or alias; version not SemVer; `summary` over 140 characters | F |
| C02 | Required files and layout | all | a required file for the module's `kind` is missing (3.2); directory name differs from `id`; a `ui` module without `gallery.ts`; a DB module without `migrations/` | F |
| C03 | `AGENT.md` lint | all | heading missing or out of order; over 90 lines; an export of `src/index.ts` is not named in Public API; a shown command does not exist in `fnd` help; a generated block differs from `module.json` | F |
| C04 | Invariant linkage | all | an `INV` id with no test citing `[INV-<id>-n]`; a test cites an unknown id; an invariant has no severity; a security invariant has no probe | F |
| C05 | Import graph | code | layer matrix broken (3.5); deep import; import of a module not in `requires`; cycle; import of app code; a `ui` module importing `next/*` | F |
| C06 | Env discipline | code | `process.env` or `os.environ` read outside `config`; undeclared variable; two owners; a secret with a default | F |
| C07 | Typecheck | code | `tsc --noEmit` strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) fails; Python type errors (`pyright` basic on the public surface); an unexplained `any` or `# type: ignore` | |
| C08 | Tests and coverage floor | code | any failing test; line coverage under 80 percent; 100 percent branch coverage of files named by a security invariant; a test with no assertion | |
| C09 | Offline smoke | code | `examples/smoke.*` fails, exceeds 20 seconds, or touches the network (run with outbound sockets blocked) | |
| C10 | Copy-in proof | code, ui | copying the module's `files.vendor` set through the real `fnd add` into a pristine fixture app, then typecheck plus the travelling tests, fails | |
| C11 | Secret scan | all | a hit against `secret-patterns.json` (provider key shapes, private-key blocks, JWTs, high-entropy strings), a committed `.env`, or a real-looking credential in fixtures; reports file and rule only, never the value | F |
| C12 | Fail-open scan | code | `?? "literal"`, `\|\| "literal"` or a getenv default on a declared secret; `Math.random` in foundation or platform code; a dev bypass flag outside `auth-credentials`; `NODE_ENV !== "production"` as the sole guard of a stub that fabricates success; a handler that swallows an error and answers 200 with an empty list (warning) | F |
| C13 | Hygiene and brand scan | all | on the copy-set only: a `denylist.json` hit (client and product names, real hostnames, personal emails and phone numbers, bank or tax identifiers), a TODO with no issue id, `console.log` in library code, committed build output; `sources`/`absorbs` outside `module.json` | F |
| C14 | Design lint | ui, design, template | any `hard` rule of `design-lint` fires (7.8), including colour literals, palette classes, unknown token variables, `outline-none` without a ring, `dark:` in a ui module | F |
| C15 | Accessibility | ui | axe finds a violation in any gallery state in `calm-blue` and in the densest installed theme, in both modes; a declared keyboard interaction (Escape closes, arrow keys rove, focus returns) fails | |
| C16 | Contrast and viz gate | design | any row of the `pairs` table under its minimum in any declared mode; a theme missing a contract role; viz slots under the CVD distance floor; a light-only theme that does not declare it | |
| C17 | Docs in sync | all | any generated block (AGENT.md env table, catalogue row, module README header, ENV fragment) differs from what `fnd sync` would write | F |
| C18 | Changelog and release discipline | all | a vendor-zone file changed since the last release tag without a version bump and a CHANGELOG entry; a `[breaking]` entry without `MIGRATION:`; a released migration or theme token value changed in place | |
| C19 | Size budgets | all | over `budget` (default 40 files, 2,500 source lines, 40 exports); a source file over 400 lines; a `ui` module over its declared gzip kilobytes | F |
| C20 | Determinism | code | tests fail under `TZ=Asia/Kolkata`, `TZ=UTC` or `LANG=C`, or fail when run twice in shuffled order | |
| C21 | Database | DB modules | migrations fail on PGlite or on real Postgres 16, are not idempotent on re-run, or drift from the schema files; RLS golden tests fail (tenancy) | |
| C22 | Lint | code | ESLint (kit flat config, `no-floating-promises`, `no-restricted-properties` for `Math.random`) or `ruff` fails; unused exports | |
| C23 | Dependencies and licences | all | an npm package not in `deps.json`; a version written in a manifest; a licence outside the allowlist (MIT, Apache-2.0, BSD, ISC; OFL for fonts); a deprecated pin | F |
| C24 | Provenance and aliases | all | a `sources` path that does not exist in the surveyed repo; an `absorbs` id unknown to the clusters; an alias collision | F |
| C25 | Mutation probes | modules with security invariants | applying the declared `probe` does not make the cited test fail | |

Check implementations are plain Node scripts in `conformance/checks/`; each prints findings as `{rule, file, line, message}` and a summary, and `--json` is the machine form. The checks are themselves tested against fixtures in `conformance/fixtures/` (a good module that passes, and about 40 deliberately bad modules, each failing exactly one check): the checks are a product with tests, not a lint config.

### 9.3 Where enforcement happens

| Point | Command | Effect |
|---|---|---|
| Every agent turn that touches a module (kit) | Stop hook: `fnd verify --changed --fast` | the agent cannot end a turn on a red fast check; it prints the finding and the remedy |
| Before a builder reports done | `fnd verify <id> --strict` | the unit's acceptance command; output pasted into the report |
| Adversarial review | `/review-unit <id>` runs a second agent that sees only the brief, the module and the verify output, and must try to break each invariant and read `AGENT.md` as a stranger would | findings go back to the builder; the reviewer may not edit |
| Merge gate (CI and local) | `pnpm verify:all` = every module in dependency order, `fnd catalog build --check`, `tests/kit`, `tests/copy-in` | a stale catalogue, a duplicate id, a broken alias or a contract drift fails the build |
| Nightly or weekly | `tests/e2e` full matrix, `fnd doctor` on the kit, dependency refresh drill (bump `deps.json`, re-verify all) | catches rot nobody touched |
| In every generated app | `fnd verify --app` in `ci-github-actions` and in the app's Stop hook | lock integrity, drift of vendor files, env, token-only lint, contrast gate on the final tokens, typecheck, copied module tests, generated files fresh |

`tests/kit` (fast, runs everywhere) asserts the invariants of the kit itself: unique ids and `dest` paths, the DAG has no cycles and a bounded depth, every `requires` id is a module or alias, tier ordering, central pins cover every npm name, no module outside the four roots has a `module.json`, every capability in a manifest is in `schemas/capabilities.json`, every command named in `FOUNDRY.md` and in skills exists, every template's compose list resolves, released migrations and released token values are byte-stable against the previous tag.

### 9.4 End-to-end test of a generated sample app (`sample-app-e2e`)

Runs from `tests/e2e/` against a temporary directory, never against the working tree of the kit. The **gate sample** is `tpl-saas-dashboard --profile saas --theme datum`; the nightly matrix adds every other core template and profile.

| Step | Action | Pass criterion |
|---|---|---|
| 1 | `fnd new ... --yes` in an empty directory | exits 0, lock file written, no secret value printed |
| 2 | `pnpm install --offline` against a warm store (or one online install in CI) | resolves at the central pins; no peer warnings |
| 3 | `fnd verify --app --strict` | zero errors; generated files fresh |
| 4 | `next build` | succeeds; sample asserts the used-class set is a subset of generated CSS (the clinicos "classes that silently generate nothing" lesson) |
| 5 | boot with `DATABASE_URL` unset | PGlite starts, migrations apply, `/api/health` is ok |
| 6 | **Production guard**: boot with `NODE_ENV=production` and placeholder secrets from `.env.example` | process exits non-zero and names the offending variables, never their values (the planet-group fail-open regression) |
| 7 | Playwright smoke | sign in; a member sees 403 on an admin route (the forbidden state, not a redirect loop); create a record; list with filter and pagination; CSV export has formula-escaped cells; audit entry exists |
| 8 | Accessibility sweep | axe on 8 routes x 2 themes x 2 modes: zero serious or critical violations; keyboard-only run of sign-in and create |
| 9 | Theme switch | change theme and mode in the UI; no flash (first-paint `data-theme` matches the cookie), `theme-color` meta follows, `fnd theme check` passes on the generated CSS |
| 10 | Multi-tenant isolation (saas profile) | `test-rls-golden`: tenant A cannot read or write tenant B through any route, with a deliberately forgotten `WHERE` |
| 11 | Python templates | `pytest`, `ruff`, `uvicorn` boot, `/health` and an authenticated route; the bot template runs against the fake Telegram network |
| 12 | Upgrade drill | see 9.5 |

Total budget for the gate sample: 8 minutes on CI. The sample app is also the source of the screenshots in `catalog/` (generated, not hand-made).

### 9.5 Upgrade drill

Generate an app at kit tag N. Make one local edit inside a vendor file (a changed button label) and one in a scaffold file. Move the kit to N+1, which carries (a) a `[security]` fix in `auth-login-throttle`, (b) a token value change in `calm-blue`, (c) a `[breaking]` change with a `MIGRATION:` note in a UI module. Run `fnd outdated`, `fnd upgrade --all`. Required outcomes: the untouched modules update by plain replace; the edited vendor file three-way merges with the local label preserved; a second, deliberately conflicting edit stops with exit 3 and a conflict list, leaving the tree unchanged; the security advisory is listed first; the app verifies green after the merge; `fnd backport` of a fix made in the app produces a patch that applies to the kit and passes `fnd verify` there.

### 9.6 Cold-start drill

`tests/e2e/coldstart.sh`: an empty directory, a non-interactive agent session given only the pointer "Foundry is at `$FOUNDRY_HOME`, read FOUNDRY.md" and one of three canned requests (a gym CRM; an events site with ticketing; a Telegram bot that pings on a webhook). Pass: green `fnd verify --app` and at most 15 tool calls counted from the transcript. Results are appended to `docs/COLDSTART.md` with the kit commit; the drill is re-run whenever `FOUNDRY.md`, a skill or the CLI help changes. It needs an agent CLI, so it runs where one is available (it is the one check that does not run in plain CI) and is a release gate for the entry document.

### 9.7 What the bar does not catch

Taste in a new theme (the contrast gate guarantees legibility, not beauty; hence the `reviewed` flag, specimens and `/design-review`); domain correctness of the verticals beyond their tests; real-provider behaviour for Razorpay, Stripe, WhatsApp and LLM vendors (each ships a deterministic twin and recorded contract fixtures; the live sandbox run is a manual step in the recipe and is labelled so); performance at scale; anything in an app that is not a Foundry module. The proposal does not hide these: the catalogue shows a `verified` badge only for what was mechanically verified and a `live-tested` badge only when Nikhil records a live run.

---

## 10. How a future Claude Code session discovers and uses Foundry

### 10.1 Progressive disclosure, with token budgets

| Step | What the session reads or runs | Tokens | Purpose |
|---|---|---|---|
| 0 | `FOUNDRY.md` (Appendix D, 120 lines max) | about 1.8k | what Foundry is, the core commands, template table, the seven rules, where things are |
| 1 | `fnd search <words>` (12 lines) | 0.3k | find modules or a template by capability, keyword or synonym |
| 2 | `fnd plan template:<id> ...` (about 10 lines) | 0.4k | what a choice would pull in; conflicts before any file is written |
| 3 | `fnd new ...` / `fnd add ...` | 0.2k | scaffold and apply; the output ends with a `next:` line |
| 4 | the stamped `CLAUDE.md` block in the new app (about 40 lines) | 0.6k | the app's own map: modules installed, theme, commands, do-not-hand-write list |
| 5 | `AGENT.md` of the one or two modules being touched, `fnd show` for others (80 lines) | 1.2k each | contracts, invariants, extension points |

A complete "gym CRM" start costs about 6k tokens of Foundry context before the first line of application code, and never requires reading module source.

### 10.2 The entry document

`FOUNDRY.md` at the repository root is the only file a session needs to be told about. It contains: three lines on what Foundry is; the tracks; the commands (`search`, `show`, `plan`, `new`, `add`, `verify`, `theme`, `upgrade`, `doctor`) with one example each; the template table (id, one line, profiles); the seven rules ("start from a template when one fits; add modules, never copy files by hand; do not hand-write auth, sessions, tenancy, money, webhooks, uploads, rate limits, CSV export, theme variables; use tokens, never colour literals; run `fnd verify --app` before saying done; if no module fits, build it in the app and say so; fixes to Foundry code go through `fnd backport`"); and the three places to look (`catalog/CATALOG.md`, `catalog/site/index.html`, `docs/DECISIONS/`). `tests/kit` lints it: 120 lines or fewer, every `fnd` subcommand named exists in the CLI help, every template id exists, every path exists. `fnd install-skills` (explicit, one time, never silent) writes a two-line pointer into `~/.claude/CLAUDE.md` and installs the skills below into `~/.claude/skills/`, so a session started anywhere on the machine finds Foundry; without it the user can paste "read `~/Misc/foundry/FOUNDRY.md`".

### 10.3 The stamped `CLAUDE.md` block in every generated app

Generated by `fnd sync` between markers; the app's own notes outside the markers are never touched.

```md
<!-- fnd:begin (generated; edit nothing between the markers) -->
## Foundry (kit 2026.12.0, theme calm-blue, track ts-next)
This app uses Foundry modules, copied into src/fnd/<id>/ and imported as @fnd/<id>. Registry: foundry.lock.json.
- Add a capability: `fnd search <words>` then `fnd add <id>`. Never copy files by hand. Never edit src/fnd/_generated/.
- Do not hand-write: auth, sessions, tenancy, money, webhooks, uploads, rate limiting, CSV export, theme variables.
- Colour and spacing come from tokens only (bg-canvas, text-ink-2, border-line-1). `fnd verify --app` runs the design lint.
- Change a module's behaviour through its documented extension points. A bug in a module: fix in place, then `fnd backport <id>`.
- Before saying done: `fnd verify --app` (lint, types, tests, contrast, drift). Upgrades: `fnd outdated`, `fnd upgrade <id>`.
Installed (62): auth-primitives 1.2.0, rbac-core 1.0.1, ... full list in foundry.lock.json. Env: ENV.md. Pages: src/app/(app)/.
<!-- fnd:end -->
```

A one-line `AGENTS.md` pointer is stamped for other tools.

### 10.4 Skills and slash commands

Skills are thin: each says "use the CLI, cite the contract" and carries no content that could rot. Nothing is copied from third-party skill packs; the doctrine records overlaps (7.8).

| Where | Name | Does |
|---|---|---|
| App and user | `foundry-use` skill | triggers on "new app", "add auth", "theme", "dashboard", "payments" and similar; tells the session to run `fnd search` and `fnd plan` before writing code, lists the do-not-hand-write set, and points at `FOUNDRY.md` |
| App | `/fnd-new <template> <dir>` | wraps `fnd plan` then `fnd new`; shows the plan and asks one question about profile and theme |
| App | `/fnd-add <words>` | `fnd search`, then `fnd plan`, then `fnd add`; ends by running `fnd verify --app` |
| App | `/fnd-theme [id]` | list swatches, apply, derive from a seed colour, run the gate |
| App | `/fnd-upgrade` | `fnd outdated`, security advisories first, `fnd upgrade --propose`, then resolve conflicts with the agent holding both sides |
| App | `/fnd-verify` | `fnd verify --app` and a plain summary |
| Kit | `/build-unit <id>` | `fnd brief`, build to the contract, run `fnd verify --strict`, report |
| Kit | `/review-unit <id>` | adversarial review (9.3) |
| Kit | `/design-review <path>` | the 7-point checklist from `design-doctrine` against a page or theme, with the lint output attached |
| Kit | `/catalog` | `fnd catalog build` and a diff summary |

### 10.5 Discovery data

Every manifest carries `discover` (capabilities from `schemas/capabilities.json`, a closed dotted vocabulary such as `identity.login`, `payments.collect`, `ui.table`; keywords; `when_to_use`; `not_for`). `catalog/index.json` holds one row per module, theme, template and recipe, about 40 tokens each:

```json
{"id":"payments-razorpay","kind":"lib","layer":"platform","track":"ts-next","status":"stable","v":"1.0.0",
 "cap":["payments.collect","payments.webhook"],"kw":["razorpay","upi","india","checkout","refund"],
 "sum":"Razorpay orders, signature verify, three-path idempotent fulfilment, refunds","needs":["webhook-inbound","money-core"],"badge":["verified"]}
```

Search is BM25 over name, summary, capabilities, keywords and `when_to_use` with a synonym file (`login` also matches identity and auth, `payments` matches razorpay and stripe, `dark mode` matches theme-runtime). A search that finds nothing prints the nearest capability names and the line "no module fits: build it in the app; do not copy a similar module", which keeps agents from forcing a near-miss. `catalog/site/index.html` is the same data for a human, with the dependency graph and the theme gallery.

### 10.6 How an agent goes wrong, and what stops it

| Failure | Stopper |
|---|---|
| Hand-writes login or a webhook handler instead of adding a module | the do-not-hand-write list in `CLAUDE.md`; `fnd doctor` flags files that look like re-implementations (known filenames, tables, imports of `bcrypt`, `jsonwebtoken`, raw `crypto.createHmac` on a webhook route) with the module to use instead |
| Edits a vendor file in place | allowed on purpose; `fnd verify --app` reports drift, `fnd diff <id>` shows it, `fnd backport <id>` offers the patch back to the kit, `fnd detach <id>` takes the module out of upgrades |
| Writes a colour literal | `design-lint` hard rule in `fnd verify --app` and in the app's Stop hook |
| Adds two modules that do the same job | `provides.exclusive` groups in `fnd plan` |
| Misses a required env var in production | `config-env` boot check, `ENV.md`, `fnd doctor` |
| Uses stale knowledge of a module | `fnd show` is generated from the installed manifest; `fnd explain` for errors |

---

## 11. Build plan shape

### 11.1 Tiers

**Tier A, foundations (26 units, serial-ish then parallel).** The tooling, the contracts and the design spine's lowest layers: everything a parallel builder needs so that 100 modules built by different agents are uniform. Wave A0 is one unit and a human gate: `fnd-schemas` (module, theme, contract, lock, recipe, template and catalogue schemas; capability vocabulary; alias seed). Nikhil reviews and freezes contract v1 here, because the token role list and the manifest schema are the two things whose churn costs the most later. Wave A1 (12 units in parallel, no mutual dependencies beyond A0): `fnd-cli-core`, `fnd-workspace`, `test-kit-node`, `vitest-pglite-kit`, `agent-contract-kit`, `color-science`, `tokens-core`, `error-model`, `ids-prefixed`, `retry-backoff`, `secret-redaction`, `input-guards`. Wave A2: `fnd-conformance`, `fnd-cli-apply`, `config-env`, `request-context`, `structured-logging`, `client-ip-trusted-proxy`, `tokens-build`, `contrast-gate`, `base-css`, `class-merge-cn`, `theme-runtime`, `design-doctrine`, `ui-package-scaffold`.

**Tier B, parallel modules (107 units).** Built in dependency order straight from `fnd build-queue` (units whose dependencies are verified). Three **exemplar** units go first and are reviewed by hand as the style reference for everyone else: `ui-actions` (UI with gallery and tokens), `auth-login-throttle` (platform lib with ports, adapters, probes) and `db-client-postgres` (DB module with the PGlite fallback). Their `AGENT.md` files are the templates the brief links to. After that the remaining units fan out; the intended maximum dependency depth inside tier B is five, asserted by a kit test so that a plan that serialises everything is rejected. The 107 units divide into design (13), UI and pages (27), identity, data and jobs (20), ops and tooling (12), integrations (12), AI (5), content and domain (6), Python (8), static (2) and process (2).

**Tier C, integration (18 units).** Templates, recipes, catalogue, the scaffolder, entry document and skills, the component gallery, two verticals and the end-to-end suite. They depend on tier B and are the first place cross-module defects surface, so they are where the e2e budget is spent: `sample-app-e2e` is built last and is the release gate for the whole kit.

### 11.2 Unit counts (computed from the plan, core build)

| Layer | A | B | C | Total |
|---|---|---|---|---|
| foundation | 9 | 2 | 0 | 11 |
| platform | 0 | 56 | 0 | 56 |
| ui | 1 | 27 | 0 | 28 |
| design | 8 | 13 | 1 | 22 |
| tooling | 7 | 7 | 3 | 17 |
| process | 1 | 2 | 1 | 4 |
| vertical | 0 | 0 | 2 | 2 |
| template (templates and recipe packs) | 0 | 0 | 11 | 11 |
| **Total core** | **26** | **107** | **18** | **151** |
| stretch (not promised) | 0 | 39 | 4 | 43 |

By track (core): `ts-next` 97, `node` 26, `cross` 13, `python` 10, `static` 5. Every unit is a directory with one `module.json`; each is sized for one agent and about a day (the largest, flagged below, carry sub-deliverables with one owner). `BUILD-PLAN.json` is generated from the manifests' skeletons by the same script that produced Appendix A, so a unit and its module cannot disagree on id, layer, track, tier or `dest`.

### 11.3 Coverage ledger (computed by script against the cluster files)

| Priority | Candidates | Covered by a core unit | Stretch only | Backlog (unmapped) |
|---|---|---|---|---|
| P0 | 82 | 82 | 0 | 0 |
| P1 | 274 | 226 | 48 | 0 |
| P2 | 165 | 63 | 85 | 17 |
| Total | 521 | 371 | 133 | 17 |

Core units absorb 371 distinct candidates; the 133 stretch-only candidates are named in stretch units; the 17 P2 candidates left in the backlog are: `tenant-data-bundle`, `rules-engine-core`, `tag-taxonomy`, `connector-runtime`, `mcp-client-hub`, `mcp-server-surface`, `contact-enrichment-waterfall`, `broadcast-sequence-engine`, `report-deck-studio`, `share-links-tracked`, `open-media-search`, `domain-registrar-clients`, `embed-widget-kit`, `seat-map-canvas`, `design-template-spec`, `workflow-dag-viewer`, `site-monitoring`. Each backlog id keeps a `planned` stub manifest so searches and aliases resolve and the next session can promote it with `fnd module new`.

### 11.4 Stretch (43 units, scheduled, not promised)

| Group | Units |
|---|---|
| Design | `surface-elevation`, `themes-expressive` (7 themes), `flutter-theme`, `brand-assets-kit` |
| UI | `ui-boards-timeline`, `ui-media`, `ui-qr-scan`, `pwa-kit` |
| Identity and data | `auth-api-keys`, `operator-break-glass`, `oauth-connect`, `cache-kit`, `realtime-sse`, `offline-write-queue`, `search-pg`, `prisma-client-kit` |
| Ops and integrations | `observability-sentry`, `http-hardening-express`, `webhook-outbound`, `telegram-bot-node`, `web-push`, `polite-scraper-ingestion`, `google-workspace-client`, `og-share-card` |
| AI and content | `llm-guardrails-grounding`, `ai-media-adapters`, `search-analytics-tools` |
| Domain | `membership-lifecycle`, `task-checklists`, `crm-pipeline`, `versioned-document`, `india-rulepacks`, `entity-resolution`, `attendance-geofence` |
| Python | `py-google-workspace`, `py-social-providers` |
| Platforms and templates | `electron-shell`, `flutter-app-kit`, `astro-site-template-parts`, `tpl-desktop-electron`, `tpl-mobile-flutter`, `tpl-city-portal-astro`, `vertical-agency-ops` |

### 11.5 What is not built

Hosted services, a package registry or any publishing pipeline; Prisma-first, Auth.js, Express and Flask templates; Tailwind v3 modules (a v3 preset is generated for migration only); a recharts wrapper (charts are hand-built SVG with table twins); WordPress and Shopify starters; Storybook and Figma sync (the gallery and DTCG export are the substitutes); GraphQL and Socket.IO; Kubernetes and multi-region deployment; payment providers other than Razorpay and Stripe; accounting integrations; ML forecasting; verticals beyond events and institutions; the harness site generator; vendored third-party design skills. The backlog ids in 11.3 are also not built.

### 11.6 Biggest risks

| Risk | Why it is real | Mitigation |
|---|---|---|
| Token contract churn after modules exist | 100 modules depend on the role names | freeze v1 at the end of A0 with Nikhil's review; later additions are additive; a rename is a codemod shipped as a migration |
| Unverified production paths | tenancy RLS, postgres-js pooling, advisory locks, migrations only prove out on real Postgres | `C21` runs real Postgres 16 in CI for every DB module; PGlite is the dev default, not the proof |
| Cluster id disagreements | the ten cluster syntheses name some modules differently | seeded `aliases.json`, the `ui-primitives` bundle, kit test `alias-closure` |
| Parallel builders diverge in style | 100 agents, no shared memory | `fnd module new` scaffold, exemplars first, `agent-contract-kit`, lint and conformance as the only arbiter |
| Three-way merge friction on upgrades | local edits to copied code | thin shims on the app side, vendor/scaffold/generated zones, `fnd detach`, `fnd upgrade --propose`, and the upgrade drill in e2e |
| Scope: 151 units | every unit is a day of verified work | the stretch list is separate; the critical path is A0, A1/A2, three exemplars, then fan-out; `fnd build-queue` always shows what can run |
| Offline npm | the kit needs a registry once | central `deps.json`, a committed `pnpm-lock.yaml`, a warm-store step in CI, `pnpm install --offline` in e2e |
| TS and Python twins drift | security logic exists in both | shared vectors in `conformance/vectors/` consumed by both test suites |
| Dark themes that pass the gate but look mediocre | WCAG pairs do not measure taste | `palette-solver` proposes, the gate decides, a `reviewed` flag and `/design-review` for a human pass; unreviewed themes are labelled in the catalogue |
| Agent-ergonomics claims untested | the premise of this proposal | the cold-start drill (9.6) is a release gate; if it needs more than 15 calls the entry document or CLI output is changed, not the target |
| Largest units may overrun a day | `fnd-conformance`, `fnd-cli-apply`, `tokens-build`, `ui-data-table`, `tpl-saas-dashboard`, `sample-app-e2e` | each has explicit sub-deliverables in `BUILD-PLAN.json` and one owner; the spec author may split any of them without changing ids of its neighbours |

---

## 12. Lessons turned into mechanisms

Every lesson below comes from the repositories' own findings (`docs/portfolio/_index/lessons.md` and `secrets-report.md`). The column on the right is where it cannot be forgotten.

| Lesson (source) | Mechanism |
|---|---|
| Hard-coded fallback admin password and session-signing secret, fail-open when env is unset (planet-group; also legalflow's fail-open auth paths) | `config-env` refuses placeholders and committed-dev secrets in production, by variable name only; `C06` forbids defaults on secrets; `C12` greps for `?? "literal"`; dev bypasses live only in `auth-credentials` behind `assertNotProduction()`; e2e step 6 boots with placeholder secrets and must fail |
| Allowlist guard that is fail-open and does not trim whitespace (assetbot) | `telegram-bot-py` fails closed on an empty list and normalises entries; a shared vector `"a, b"` is tested in both languages |
| 0 semantic token uses against 7,537 raw palette classes; a theme switch became a mass rewrite (clinicos) | components use roles only; `design-lint` hard rules; `C14`; the contrast gate runs on every theme |
| Class names from another Tailwind major generate nothing, silently (clinicos) | Tailwind 4 pinned in `deps.json`; `tokens-build` emits the utilities; e2e step 4 compares used classes with built CSS |
| 64 hand-rolled overlays, no `role=dialog`, no reduced-motion handling (clinicos) | `ui-overlays`, `ui-a11y-kit`, `base-css`; `C15` drives focus, Escape and return in the gallery |
| Row-level tenancy by `WHERE tenant_id` alone is one forgotten filter from a leak (clinicos) | `tenancy-rls-postgres` with per-request setting, `test-rls-golden` with a deliberately forgotten filter, `C21` on real Postgres, e2e step 10 |
| Service-level tests missed route-level defects (clinicos) | `test-kit-node` exercises HTTP; `C09` smoke drives the default wiring through a route; the sample app is Playwright-driven |
| Stubs that fabricate success (payment links, delivery metrics, AI output) (clinicos, cc) | provider twins are refused in production by `config-env`; `C12` warns on stubs guarded only by `NODE_ENV`; doctrine forbids fabricated trust content; `metrics-reports` has a no-data state instead of invented numbers (cc fabricated analytics with `Math.random`) |
| Migrations per file in a transaction, advisory lock, checksum, real down path; idempotent triggers (clinicos) | `db-migrate-runner`; `C21`; `C18` makes released migrations immutable |
| Login throttles must count failures only, use several buckets and charge before the first await (cohost, web-dashboard) | `auth-login-throttle` and invariants 1 to 3 with a mutation probe (`C25`) |
| Leftmost `X-Forwarded-For` is client-controlled (cohost) | `client-ip-trusted-proxy` counts hops from the right; the throttle and rate limiter depend on it |
| SSRF blocklists bypassed by IPv4-mapped IPv6, DNS rebinding and redirects (cohost) | `ssrf-safe-fetch` resolves, pins the address, re-validates every hop, caps bytes and time |
| CSV cells need formula escaping; JSON-LD needs escaping (cohost) | `csv-kit` and `ui-data-table` escape on export; `seo-core` escapes structured data; both have invariants |
| Stripe and Razorpay webhooks: raw-body HMAC, event-id idempotency, reconcile the amount, derive state from the provider (cohost, clinicos, evntx) | `webhook-inbound`, `billing-stripe`, `payments-razorpay` (three-path fulfilment); invariants with probes |
| Check-then-act races on shared rows (cohost) | `pg-concurrency-toolkit` (advisory locks, serialisable retry), `reservable-inventory` auditor |
| Server in UTC, market in IST; GST slabs depend on the date (cohost) | `locale-format-kit`, `C20` runs every suite under `Asia/Kolkata` and `UTC` |
| Prisma `where` with `undefined` deletes everything; user text becomes wildcards (cohost) | Drizzle is the primary data layer; `input-guards`; `prisma-client-kit` is stretch and carries the guards |
| Theme provider rendered nothing until mounted, so SSR HTML was blank (cc) | `theme-runtime` renders attributes from a cookie on the server and ships the boot script; `theme-switcher` adopts, never decides on first render |
| Authorisation only in the browser; 8 of 15 routes with no session check; `...updates` spread into the database (cc) | `rbac-guards` are server-side; `page-route-states` ships the forbidden state; a route listed in nav without a guard declaration fails `fnd verify --app` |
| List handlers swallow errors and answer 200 with `[]` (cc) | `error-model` and `C12` warning; route-state doctrine |
| A PRD that says Next 14 while the code is Next 16: documentation without a check drifts (cc, clinicos) | `C17`, generated env and catalogue blocks, `FOUNDRY.md` lint |
| Tailwind `outline-none` erased the focus ring (evntx) | `base-css` unlayered focus rule, hard lint rule `outline-none-needs-ring` |
| Content guards and offline fixtures keep builders honest (stridez) | `C13` copy-set denylist scanner modelled on `ci/content-guard.ts`; `DATABASE_URL` unset means PGlite |
| Contrast regressions recur unless the pair table is data (evntx) | `contrast-gate` with the Datum pair table; historic regressions are rows |
| Two divergent token sets and a theme strategy changed mid-flight (expenseflow, clinicos) | one contract, `tokens-build` as the only writer of CSS variables, `unknown-token-var` lint rule, decision recorded per theme in `THEME.md` |
| Per-process limiters and caches multiply budget by instance count (cohost) | boot hook asserts a shared store in production; the memory store is dev-only by default |
| Edge middleware cannot touch the database (cohost) | contributions declare `runtime: edge | node`; `C05` forbids a DB import from an edge-runtime contribution; e2e boots the built app |
| `NEXT_PUBLIC_*` values are inlined at build time (cohost) | `config-env` marks `public` variables; `deploy-kit` and `ENV.md` say "rebuild after changing" |

---
## Appendix A. Unit table (generated by `units.py` from the cluster files)

`absorbs` lists the cluster candidate ids a unit takes (first five shown); the full lists are in `BUILD-PLAN.json`. Core units are promised; stretch units are scheduled and not promised.

### Tier A, foundations (core) (26)

| Unit | Layer | Track | Absorbs |
|---|---|---|---|
| `client-ip-trusted-proxy` | foundation | node | `client-ip-trusted-proxy` |
| `config-env` | foundation | node | `config-env`, `secret-resolver` |
| `error-model` | foundation | node | `error-model`, `server-action-result-contract` |
| `ids-prefixed` | foundation | ts-next | `ids-ulid-prefixed`, `ports-adapters-di` |
| `input-guards` | foundation | node | `input-guards`, `request-input-guards`, `schema-validation-kit` |
| `request-context` | foundation | node | `request-context` |
| `retry-backoff` | foundation | ts-next | `retry-backoff`, `job-batch-fairness` |
| `secret-redaction` | foundation | node | `secret-redaction` |
| `structured-logging` | foundation | node | `structured-logging` |
| `base-css` | design | cross | `base-css`, `safe-area-viewport-css` |
| `class-merge-cn` | design | ts-next | `class-merge-cn` |
| `color-science` | design | ts-next | `color-science` |
| `contrast-gate` | design | node | `contrast-gate` |
| `design-doctrine` | design | cross | `design-doctrine`, `ui-conventions-contract`, `shell-conventions-and-lint` |
| `theme-runtime` | design | ts-next | `theme-runtime` |
| `tokens-build` | design | node | `tokens-build` |
| `tokens-core` | design | ts-next | `tokens-core` |
| `ui-package-scaffold` | ui | ts-next | `ui-package-scaffold` |
| `fnd-cli-apply` | tooling | node | (new: integration or tooling unit) |
| `fnd-cli-core` | tooling | node | `node-cli-conventions` |
| `fnd-conformance` | tooling | node | `ci-guard-scanners`, `repo-integrity-check`, `test-source-invariants` |
| `fnd-schemas` | tooling | node | (new: integration or tooling unit) |
| `fnd-workspace` | tooling | node | `monorepo-ts-baseline` |
| `test-kit-node` | tooling | node | `test-kit-node`, `seeded-data-rng` |
| `vitest-pglite-kit` | tooling | ts-next | `vitest-pglite-kit` |
| `agent-contract-kit` | process | cross | `skill-frontmatter-parser` |

### Tier B, parallel modules (core) (107)

| Unit | Layer | Track | Absorbs |
|---|---|---|---|
| `locale-format-kit` | foundation | ts-next | `format-locale`, `date-tz-kit`, `india-identifiers`, `core-utils`, `i18n-core` |
| `money-core` | foundation | ts-next | `money-core` |
| `dataviz-palette` | design | ts-next | `dataviz-palette`, `chart-palette-tokens` |
| `design-lint` | design | node | `design-lint`, `ui-guard-tests` |
| `design-specimen` | design | ts-next | `design-specimen` |
| `display-preferences` | design | ts-next | `display-preferences`, `ui-preferences-speech` |
| `font-pipeline` | design | node | `font-pipeline` |
| `motion-tokens` | design | ts-next | `motion-tokens`, `ui-motion-primitives` |
| `palette-solver` | design | ts-next | `palette-solver`, `tenant-accent` |
| `theme-switcher` | design | ts-next | `theme-switcher` |
| `themes-core` | design | cross | `theme-presets-app` |
| `themes-marketing` | design | static | `theme-presets-marketing`, `design-language-personalities` |
| `themes-ops` | design | cross | `theme-presets-app` |
| `tone-variants` | design | ts-next | `tone-variants`, `ui-status-tones` |
| `type-system` | design | ts-next | `type-system` |
| `ai-review-queue` | platform | ts-next | `ai-review-queue` |
| `audit-log` | platform | node | `audit-log`, `audit-hash-chain` |
| `auth-credentials` | platform | ts-next | `auth-credential-lifecycle`, `auth-bootstrap`, `auth-single-operator-gate` |
| `auth-login-throttle` | platform | ts-next | `auth-login-throttle` |
| `auth-mfa-passkeys` | platform | ts-next | `auth-mfa-totp`, `auth-passkeys` |
| `auth-passwordless` | platform | ts-next | `auth-otp-signin`, `auth-magic-link`, `auth-access-links` |
| `auth-primitives` | platform | ts-next | `auth-password-hashing`, `auth-tokens-signed`, `auth-request-guards`, `safe-redirect`, `signed-links-cron-auth` |
| `auth-sessions` | platform | ts-next | `auth-sessions`, `auth-route-wall` |
| `billing-stripe` | platform | ts-next | `stripe-billing-engine`, `billing-entitlements-lifecycle`, `usage-metering-wallet`, `recurring-mandate-billing` |
| `booking-engine` | platform | ts-next | `booking-core`, `provider-slot-scheduler`, `capacity-booking-waitlist`, `pricing-rules-quote` |
| `consent-dsr` | platform | ts-next | `consent-ledger`, `dsr-export-erasure`, `consent-precedence-rules`, `consent-attribution` |
| `csv-kit` | platform | ts-next | `csv-safe`, `zip-writer`, `csv-decode-resumable-import`, `csv-import-engine`, `csv-import-wizard-ui` (+1) |
| `db-client-postgres` | platform | ts-next | `db-client-postgres`, `data-layer-conventions` |
| `db-migrate-runner` | platform | ts-next | `db-migrate-runner`, `db-ops-guards` |
| `db-schema-kit` | platform | ts-next | `drizzle-schema-helpers`, `db-soft-delete-recycle-bin`, `db-integrity-triggers`, `db-document-numbering`, `db-least-privilege-role` |
| `deploy-kit` | platform | cross | `docker-kit-node`, `railway-deploy-kit`, `deploy-systemd-vps`, `backup-postgres-node` |
| `deploy-static-hosts` | platform | static | `deploy-vercel-static-hosts`, `media-build-pipeline` |
| `email-kit` | platform | ts-next | `email-sender`, `email-deliverability`, `email-bulk-guardrails`, `email-templates`, `message-template-editor-ui` |
| `entitlements-flags` | platform | ts-next | `feature-flags-settings`, `kill-switch-flags`, `entitlements-plans` |
| `envelope-encryption` | platform | node | `envelope-encryption`, `credential-vault-byok` |
| `health-boot` | platform | node | `health-checks`, `boot-guard-readiness`, `demo-mode-seed-guard`, `integrity-checks-self-healing` |
| `integration-kit` | platform | ts-next | `integration-kit`, `idempotency-store`, `api-operation-registry`, `signed-public-api` |
| `invoicing-gst` | platform | ts-next | `gst-tax-engine`, `invoice-engine`, `ledger-double-entry` |
| `job-runs-scheduler` | platform | ts-next | `job-runs-ledger`, `scheduler-core`, `cron-endpoint-guard`, `cron-http-tick` |
| `jobs-queue` | platform | ts-next | `jobs-queue`, `jobs-queue-bullmq` |
| `llm-gateway` | platform | ts-next | `llm-gateway`, `llm-drivers`, `llm-pricing`, `ai-feature-doctrine` |
| `llm-kit-py` | platform | python | `llm-kit-py`, `llm-cascade-router`, `ai-honesty-gate-py`, `ai-copy-critic-humanizer` |
| `llm-structured-output` | platform | ts-next | `llm-structured-output`, `llm-extraction-jobs` |
| `llm-usage-controls` | platform | ts-next | `llm-usage-ledger`, `ai-controls` |
| `metrics-reports` | platform | ts-next | `metric-registry`, `report-page-kit`, `report-delivery`, `chart-insight-engine` |
| `notification-dispatcher` | platform | ts-next | `notification-dispatcher`, `outbound-send-policy`, `in-app-notifications`, `digest-builder`, `alert-gating` |
| `outbox-dispatch` | platform | ts-next | `outbox-core`, `exactly-once-send-claim`, `due-item-dispatch` |
| `payments-razorpay` | platform | ts-next | `razorpay-client`, `payment-gateway-core`, `payment-fulfilment-idempotent` |
| `pdf-documents` | platform | ts-next | `pdf-render-chromium`, `pdf-lib-documents`, `print-css-pagination-kit`, `pdf-document-templates` |
| `pg-concurrency-toolkit` | platform | ts-next | `pg-concurrency-toolkit`, `optimistic-concurrency` |
| `py-auth-kit` | platform | python | `auth-python-session-kit` |
| `py-data-kit` | platform | python | `py-sqlalchemy-db-kit`, `py-sqlite-data-layer`, `py-pg-job-queue`, `sqlite-store-node`, `fs-atomic-json-store` (+1) |
| `py-ops-kit` | platform | python | `backup-restore-sqlite-py`, `s3-offsite-py`, `docker-kit-python`, `render-blueprint` |
| `py-runtime-kit` | platform | python | `python-health-and-safe-boot`, `py-supervised-loops`, `integration-kit-py`, `py-locale-time-kit` |
| `py-security-kit` | platform | python | `fastapi-security-kit`, `secret-redaction-py`, `ssrf-guard-py`, `python-strict-input-models`, `credentials-vault-py` |
| `rate-limit` | platform | node | `rate-limit-core`, `rate-limit-redis-lockout` |
| `rbac-core` | platform | ts-next | `rbac-core`, `rbac-custom-roles-grants`, `rbac-ui-gates` |
| `rbac-guards` | platform | ts-next | `rbac-action-guards`, `authz-testkit` |
| `reservable-inventory` | platform | ts-next | `reservable-inventory-core`, `seat-layout-document`, `waitlist-offers`, `stock-ledger` |
| `security-headers-csp` | platform | ts-next | `security-headers-csp` |
| `seo-core` | platform | ts-next | `site-identity`, `seo-jsonld`, `seo-next-kit` |
| `ssrf-safe-fetch` | platform | node | `ssrf-safe-fetch` |
| `static-site-kit` | platform | static | `seo-static-site-kit`, `public-static-pages-kit`, `safe-html-templating`, `static-editorial-kit`, `directory-monetisation-kit` (+1) |
| `storage-driver` | platform | ts-next | `storage-driver`, `storage-file-route` |
| `telegram-bot-py` | platform | python | `telegram-notify-py`, `telegram-bot-py`, `auth-telegram-access` |
| `tenancy-app-scoped` | platform | ts-next | `tenancy-app-scoped`, `tenancy-membership-invites` |
| `tenancy-rls-postgres` | platform | ts-next | `tenancy-rls-postgres`, `pg-rls-policy-kit`, `tenancy-isolation-guard` |
| `upload-pipeline` | platform | ts-next | `upload-validate-sniff`, `image-variants-sharp`, `assets-metadata-service` |
| `webhook-inbound` | platform | ts-next | `webhook-inbound` |
| `whatsapp-cloud` | platform | ts-next | `whatsapp-cloud`, `sms-gateway` |
| `workflow-engine` | platform | ts-next | `workflow-state-machine`, `approval-chain`, `rule-checks-with-override`, `escalation-sla-engine` |
| `admin-console-kit` | ui | ts-next | `admin-user-management`, `admin-crud-panels`, `admin-audit-viewer`, `admin-flag-settings-panels`, `admin-in-app-guide` (+1) |
| `content-pages` | ui | ts-next | `ui-markdown-lite`, `markdown-lite-renderer`, `blog-engine`, `legal-pages-kit`, `public-site-template` |
| `marketing-shell-sections` | ui | ts-next | `marketing-site-shell`, `marketing-sections-kit`, `ui-marketing-blocks`, `marketing-sections`, `marketing-shell-pricing` (+3) |
| `page-auth-screens` | ui | ts-next | `auth-screens-kit`, `auth-ui-screens` |
| `page-dashboard-settings` | ui | ts-next | `dashboard-page-templates`, `settings-page-template` |
| `page-list-detail` | ui | ts-next | `list-page-template`, `detail-page-template`, `view-model-layer`, `review-desk-template` |
| `page-onboarding-wizard` | ui | ts-next | `onboarding-wizard-kit`, `ui-form-wizard` |
| `page-public-portal` | ui | ts-next | `public-portal-shell`, `token-link-pages`, `public-form-kit`, `public-intake-endpoint` |
| `page-route-states` | ui | ts-next | `route-state-pages` |
| `static-ui-kit` | ui | static | `static-css-controls`, `static-css-data-display`, `static-overlay-toast-kit`, `static-forms-kit`, `static-motion-rig` (+2) |
| `ui-a11y-kit` | ui | ts-next | `ui-a11y-kit` |
| `ui-actions` | ui | ts-next | `ui-button`, `ui-small-utilities` |
| `ui-app-shell` | ui | ts-next | `nav-registry`, `app-shell-dashboard`, `shell-topbar-kit`, `mobile-bottom-nav`, `app-shell-consumer` (+2) |
| `ui-charts-core` | ui | ts-next | `dataviz-math`, `chart-frame`, `chart-micro-meters`, `ui-chart-kit-a11y` |
| `ui-charts-series` | ui | ts-next | `chart-line-area`, `chart-bars`, `chart-heatmap-grid` |
| `ui-command-keyboard` | ui | ts-next | `ui-command-palette-core`, `ui-command-palette`, `ui-keyboard-shortcuts`, `shell-keyboard-layer` |
| `ui-data-table` | ui | ts-next | `ui-data-table`, `csv-import-export` |
| `ui-date-time-pickers` | ui | ts-next | `ui-date-time-pickers`, `ui-calendar-grids` |
| `ui-feedback` | ui | ts-next | `ui-toast`, `ui-feedback-states`, `ui-query-state-freshness`, `page-skeleton-kit`, `status-banners` |
| `ui-filter-bar` | ui | ts-next | `ui-filter-bar`, `list-filter-state`, `ui-search-surface` |
| `ui-form-controls` | ui | ts-next | `ui-form-controls` |
| `ui-form-field` | ui | ts-next | `ui-form-field`, `ui-form-rhf-zod`, `ui-form-composition-patterns`, `api-client-actions` |
| `ui-layout-nav` | ui | ts-next | `ui-surface-layout`, `ui-avatar-icons-brand`, `ui-navigation-tabs`, `ui-navigation-structure`, `page-frame-primitives` |
| `ui-overlays` | ui | ts-next | `ui-overlays`, `ui-confirm-consequence-dialogs`, `ui-overlays-headless` |
| `ui-specialised-inputs` | ui | ts-next | `ui-specialised-inputs`, `ui-money-display` |
| `ui-stat-money` | ui | ts-next | `ui-stat-metric`, `stat-tile`, `calculator-registry-ui` |
| `ui-table` | ui | ts-next | `ui-table-primitives` |
| `ai-eval-harness` | tooling | ts-next | `ai-eval-harness`, `eval-harness`, `prompt-kit` |
| `ci-github-actions` | tooling | cross | `ci-github-actions`, `release-gate-runner`, `verify-all-gate`, `ci-electron-installer`, `flutter-build-baseline` |
| `e2e-playwright-a11y` | tooling | ts-next | `e2e-playwright-kit`, `a11y-gate`, `quality-budget-gates`, `shell-conformance-tests` |
| `process-gates` | tooling | node | `arch-rules-enforcer`, `requirements-trace`, `adr-kit`, `spec-driven-lint`, `evidence-claims-lint` (+1) |
| `py-test-kit` | tooling | python | `test-fake-network-py`, `pytest-ruff-dualdb-baseline` |
| `seo-audit` | tooling | node | `seo-html-parsers`, `seo-audit`, `a11y-static-audit`, `seo-html-audit-gate` |
| `test-rls-golden` | tooling | ts-next | `test-rls-golden-acceptance` |
| `agent-rules-kit` | process | cross | `agent-rules-file`, `claude-config-kit`, `project-memory-protocol` |
| `process-pack` | process | cross | `architecture-contract-template`, `parallel-agent-playbook`, `audit-and-review-protocol`, `prd-template-pack`, `engineering-doc-templates` (+2) |

### Tier C, integration (core) (18)

| Unit | Layer | Track | Absorbs |
|---|---|---|---|
| `component-gallery` | design | ts-next | `component-gallery` |
| `fnd-catalog` | tooling | node | (new: integration or tooling unit) |
| `fnd-cli-scaffold` | tooling | node | (new: integration or tooling unit) |
| `sample-app-e2e` | tooling | ts-next | (new: integration or tooling unit) |
| `fnd-entry-and-skills` | process | cross | (new: integration or tooling unit) |
| `vertical-events-ticketing` | vertical | ts-next | `vertical-events-ticketing` |
| `vertical-institution-core` | vertical | ts-next | `vertical-school-os`, `vertical-gym-studio` |
| `recipes-app-features` | template | cross | (new: integration or tooling unit) |
| `recipes-hardening-deploy` | template | cross | (new: integration or tooling unit) |
| `recipes-integrations` | template | cross | (new: integration or tooling unit) |
| `tpl-content-engine` | template | ts-next | `vertical-content-engine` |
| `tpl-events-ticketing` | template | ts-next | (new: integration or tooling unit) |
| `tpl-fastapi-service` | template | python | (new: integration or tooling unit) |
| `tpl-institution-os` | template | ts-next | (new: integration or tooling unit) |
| `tpl-marketing-next` | template | ts-next | (new: integration or tooling unit) |
| `tpl-marketing-static` | template | static | `shopify-theme-starter` |
| `tpl-saas-dashboard` | template | ts-next | (new: integration or tooling unit) |
| `tpl-telegram-bot` | template | python | `vertical-legal-matters`, `vertical-expense-approvals` |

### Stretch (not promised) (43)

| Unit | Layer | Track | Absorbs |
|---|---|---|---|
| `brand-assets-kit` | design | node | `brand-assets-kit`, `og-brand-assets` |
| `flutter-theme` | design | flutter | `flutter-theme` |
| `surface-elevation` | design | ts-next | `surface-elevation` |
| `themes-expressive` | design | cross | `theme-presets-expressive` |
| `ai-media-adapters` | platform | ts-next | `ai-media-adapters`, `agent-runtime-kit`, `intent-router`, `bm25-memory`, `outcome-learning` |
| `astro-site-template-parts` | platform | static | `astro-multi-tenant-site-template`, `directory-and-registry-pages`, `event-pages-template`, `city-portal-data-pack`, `editorial-lifecycle` (+1) |
| `attendance-geofence` | platform | ts-next | `attendance-geofence-sessions`, `trust-surfaces-ui`, `directory-marketplace-ui` |
| `auth-api-keys` | platform | ts-next | `auth-api-keys` |
| `cache-kit` | platform | ts-next | `cache-kit` |
| `crm-pipeline` | platform | ts-next | `crm-pipeline-core`, `lead-scoring-signals`, `reviews-reputation`, `inbox-two-pane` |
| `electron-shell` | platform | electron | `electron-secure-shell`, `electron-package-and-smoke` |
| `entity-resolution` | platform | ts-next | `entity-resolution-core`, `merge-ledger-reconcile`, `merge-review-ui`, `claimable-directory-pages`, `intake-review-queue` |
| `google-workspace-client` | platform | ts-next | `google-workspace-client`, `notion-sync-adapter`, `ical-sync-engine` |
| `http-hardening-express` | platform | node | `http-hardening-express`, `hardened-static-server`, `http-service-kernel` |
| `india-rulepacks` | platform | ts-next | `signed-ruleset-engine`, `india-gst-rulepack`, `india-tds-rulepack`, `invoice-receipts-collections`, `payout-orchestration` (+3) |
| `llm-guardrails-grounding` | platform | cross | `llm-guardrails`, `ai-fact-grounding`, `copy-lint`, `copy-registry` |
| `membership-lifecycle` | platform | ts-next | `membership-lifecycle`, `referral-program-rules`, `entitlement-quota-tracker` |
| `oauth-connect` | platform | ts-next | `oauth-connect-accounts`, `authjs-integration` |
| `observability-sentry` | platform | node | `observability-tracing-sentry` |
| `offline-write-queue` | platform | ts-next | `offline-write-queue`, `offline-scan-queue`, `flutter-offline-sync-queue` |
| `operator-break-glass` | platform | ts-next | `operator-identity-break-glass`, `platform-tenant-console`, `admin-broadcast-maintenance` |
| `polite-scraper-ingestion` | platform | ts-next | `polite-scraper`, `ingestion-pipeline`, `review-queue-entity-resolution` |
| `prisma-client-kit` | platform | ts-next | `prisma-client-kit` |
| `pwa-kit` | platform | ts-next | `pwa-service-worker-kit`, `pwa-install-kit`, `react-spa-runtime-kit`, `next-api-runtime-proxy` |
| `py-google-workspace` | platform | python | `google-workspace-py`, `py-gdrive-delivery`, `browser-session-downloader`, `apify-client`, `product-scraper-py` (+2) |
| `py-social-providers` | platform | python | `social-provider-contract-py`, `social-providers-linkedin-x`, `social-providers-meta-youtube`, `social-quota-budgets`, `postiz-scheduler-client` (+2) |
| `realtime-sse` | platform | ts-next | `typed-event-bus`, `sse-event-stream`, `polling-etag-hook`, `pg-event-log-cursor` |
| `search-pg` | platform | ts-next | `search-pg-trgm-fts`, `search-endpoint-registry`, `search-text-fold`, `search-ladder`, `search-bm25-rrf` (+1) |
| `task-checklists` | platform | ts-next | `task-core`, `recurring-checklist`, `field-job-checklist-portal` |
| `telegram-bot-node` | platform | node | `telegram-bot-node` |
| `versioned-document` | platform | ts-next | `versioned-document`, `client-approval-portal`, `content-calendar-approval`, `post-preview-frames` |
| `web-push` | platform | ts-next | `web-push`, `wallet-passes` |
| `webhook-outbound` | platform | ts-next | `webhook-outbound` |
| `flutter-app-kit` | ui | flutter | `flutter-app-shell`, `flutter-api-client`, `flutter-screen-templates`, `flutter-core-widgets`, `flutter-feedback-sheets-forms` (+2) |
| `og-share-card` | ui | ts-next | `og-share-card`, `markdown-safe-renderer` |
| `ui-boards-timeline` | ui | ts-next | `ui-kanban-dnd`, `ui-timeline-history`, `kanban-board-optimistic` |
| `ui-media` | ui | ts-next | `ui-media-lightbox-gallery`, `ui-carousel-scroller`, `ui-photo-credit`, `ui-asset-library` |
| `ui-qr-scan` | ui | ts-next | `ui-qr-code-scanner`, `scanner-ui`, `qr-svg-encoder`, `event-day-ui-kit` |
| `search-analytics-tools` | tooling | node | `search-analytics-tools`, `lead-magnet-tools`, `social-metrics-sync` |
| `vertical-agency-ops` | vertical | ts-next | `vertical-agency-ops`, `vertical-rental-host-ops`, `vertical-event-agency-finance`, `vertical-conference-ops` |
| `tpl-city-portal-astro` | template | static | `vertical-city-portal` |
| `tpl-desktop-electron` | template | electron | (new: integration or tooling unit) |
| `tpl-mobile-flutter` | template | flutter | (new: integration or tooling unit) |

## Appendix B. Sample `BUILD-PLAN.json` units

Two real units in the existing schema (`tools/check_build_plan.py`: keys `id, title, layer, track, dest, tier, priority, effort, summary, sources, deliverables, acceptance, depends_on`). `dest` follows the layout rule in section 2, and the acceptance list always ends with the strict verify command.

```json
{
  "id": "auth-login-throttle",
  "title": "Login throttle and hash concurrency gate",
  "layer": "platform",
  "track": "ts-next",
  "dest": "modules/platform/auth-login-throttle",
  "tier": "B",
  "priority": "P0",
  "effort": "M",
  "summary": "Failure-only, multi-bucket throttle for credential endpoints. Reserve the slot before the first await, refund on success, never lock the account. Memory, Postgres and Redis stores behind one port.",
  "sources": [
    { "repo": "cohost", "paths": ["lib/auth/login-throttle.ts", "tests/unit/auth-rate-limit.test.ts"] },
    { "repo": "web-dashboard", "paths": ["src/auth.js"] },
    { "repo": "content-machine", "paths": ["tools/lib_security.py", "tools/lib_ratelimit.py"] }
  ],
  "deliverables": [
    "module.json, AGENT.md (9 headings, 90 lines or fewer), README.md, CHANGELOG.md",
    "src/index.ts, src/throttle.ts, src/adapters/{memory,pg,redis}.ts, src/next.ts (boot hook assertSharedStore)",
    "schema/throttle.ts, migrations/0001_auth_throttle_hits.sql",
    "test/ citing INV-auth-login-throttle-1..4, a shared store contract suite, a 50-parallel-guess concurrency test",
    "examples/smoke.ts and examples/wire.ts (three lines)"
  ],
  "acceptance": [
    "fnd verify auth-login-throttle --strict exits 0",
    "mutation probe for INV-1 makes test/concurrency.test.ts fail",
    "boot with AUTH_THROTTLE_STORE unset and NODE_ENV=production exits non-zero naming the variable",
    "pg adapter passes the store contract suite on PGlite and on real Postgres 16"
  ],
  "depends_on": ["fnd-schemas", "agent-contract-kit", "test-kit-node", "vitest-pglite-kit", "config-env", "error-model", "client-ip-trusted-proxy"]
}
```

```json
{
  "id": "contrast-gate",
  "title": "Contrast and colour-vision gate for themes",
  "layer": "design",
  "track": "node",
  "dest": "design/contrast-gate",
  "tier": "A",
  "priority": "P0",
  "effort": "M",
  "summary": "Data-driven WCAG pair table (the Datum list, with its historic regressions as rows) evaluated over generated CSS for every theme and mode; colour-vision-deficiency distance check for the dataviz slots; CLI and vitest suite.",
  "sources": [
    { "repo": "evntx", "paths": ["apps/web/test/tokens.test.ts", "apps/web/src/app/globals.css"] },
    { "repo": "harness", "paths": ["shared/brandExport.ts"] }
  ],
  "deliverables": [
    "module.json, AGENT.md, README.md, CHANGELOG.md",
    "src/index.ts exporting evaluate(themeCss, pairs), cvdDistance(slots), formatReport()",
    "bin/contrast-gate.mjs with --json and exit code 1 on any failure",
    "test/ with a passing fixture theme and one failing fixture per rule class (low ink, weak line-3, orange viz mark, ring layered under surface)"
  ],
  "acceptance": [
    "fnd verify contrast-gate --strict exits 0",
    "the gate fails a fixture theme that drops any contract role in any mode",
    "reports name role, mode, ratio and minimum; no colour value is parsed from an untrusted string without validation"
  ],
  "depends_on": ["fnd-schemas", "color-science", "tokens-core", "test-kit-node"]
}
```

---

## Appendix C. A complete `AGENT.md` (auth-login-throttle)

Shape is fixed (section 3.4); blocks between `fnd:gen` markers are generated from `module.json`.

````md
# auth-login-throttle  (platform / ts-next / 1.0.0 / stable)
> Failure-only multi-bucket throttle for credential endpoints: charge before await, refund on success, memory/Postgres/Redis stores.

## Use when / Do not use when
- Use for any endpoint where an anonymous caller can guess a password, OTP, link token or API key.
- Do not use for general API rate limiting (add `rate-limit`). This module never locks an account.

## Add and wire
`fnd add auth-login-throttle` (pulls config-env, error-model, client-ip-trusted-proxy; contributes a boot check and one table).
```ts
import { createThrottle } from "@fnd/auth-login-throttle";
const throttle = createThrottle();                       // store from AUTH_THROTTLE_STORE
export async function login(req: Request) {
  const slot = await throttle.charge({ email, ip: clientIp(req) });   // throws Throttled (429 + Retry-After)
  const ok = await verifyPassword(email, password);
  if (ok) await slot.refund();                                      // success does not count
  return ok;
}
```

## Public API
<!-- fnd:gen api -->
- `createThrottle(opts?) -> Throttle`   buckets default to email+ip 10/15 min, ip 30/10 min, email 50/60 min
- `Throttle.charge(keys) -> Promise<Slot>`   reserves before the first await; throws `Throttled`
- `Slot.refund() -> Promise<void>`   idempotent
- `class Throttled extends AppError`   `.retryAfterSec`, status 429
- `interface ThrottleStore`   port; `memoryStore()`, `@fnd/auth-login-throttle/pg`, `/redis`
- `assertSharedStore(env)`   boot hook; refuses the memory store in production
<!-- /fnd:gen -->

## Config and env
<!-- fnd:gen env -->
| Name | Owner | Required | Secret | Note |
|---|---|---|---|---|
| AUTH_THROTTLE_STORE | this | no (default memory) | no | `memory`, `pg` or `redis`; production must not use the default |
| TRUSTED_PROXY_HOPS | client-ip-trusted-proxy | prod | no | hops to trust from the right of X-Forwarded-For |
<!-- /fnd:gen -->

## Invariants
<!-- fnd:gen invariants -->
- INV-auth-login-throttle-1 [security] 50 parallel wrong passwords for one email run at most the pair-limit number of hash executions (`test/concurrency.test.ts`, probe)
- INV-auth-login-throttle-2 [security] a successful login refunds its charge (`test/refund.test.ts`)
- INV-auth-login-throttle-3 [security] the account is never locked; limits key on (email, ip), ip and email buckets only slow the attacker (`test/no-account-lock.test.ts`)
- INV-auth-login-throttle-4 [correctness] memory, pg and redis stores pass one contract suite (`test/store-contract.test.ts`)
<!-- /fnd:gen -->

## Do not copy / gotchas
- Charge before the first `await`, not after: check-then-act lets a burst of guesses all pass (the source's open race).
- Leftmost `X-Forwarded-For` is client-controlled; use `clientIp()` from client-ip-trusted-proxy.
- Per-process memory multiplies the budget by the instance count; production boot refuses it.
- Do not add per-account lockout; it lets a stranger lock out a real user.

## Extension points
- Implement `ThrottleStore` (4 methods) for another store; run `@fnd/auth-login-throttle/testing#storeContract` against it.
- Bucket sizes and windows are options; new bucket keys (for example `deviceId`) are added in `opts.buckets`.

## Verify
`fnd verify auth-login-throttle --strict` (in the kit); `pnpm vitest run src/fnd/auth-login-throttle` (in an app). Green means typecheck, 4 invariants, smoke and the PGlite store contract.

## Related
`rate-limit` (general limits, shares the Redis client), `auth-credentials` (the caller), `auth-sessions`, `audit-log` (record a throttle event).
````

---

## Appendix D. Draft `FOUNDRY.md` (the entry document, under 120 lines)

````md
# Foundry

Foundry is Nikhil's reusable kit for new apps: design system, ~150 modules, app templates, one CLI.
Everything is offline. Modules are copied into your app (`src/fnd/<id>/`) so you own them; `fnd` keeps them upgradeable.
Tracks: ts-next (Next.js 15, React 19, TS strict, Tailwind 4, Drizzle), python (FastAPI, bots), static (SEO sites), node, cross.
Flutter and Electron are reference only.

## Use it
1. Find: `fnd search gym membership whatsapp`           (12 lines: id, layer/track, status, summary)
2. Plan: `fnd plan template:tpl-institution-os --profile gym --with whatsapp-cloud`   (modules, env, migrations, conflicts)
3. Create: `fnd new tpl-institution-os ./myapp --profile gym --theme arena --name "My App"`
4. Run: `cd myapp && pnpm install && pnpm db:migrate && pnpm dev`    (PGlite in dev: no Docker, no keys)
5. Extend: `fnd search <words>`, `fnd add <id>`           (never copy files by hand)
6. Check: `fnd verify --app`                              (lint, types, tests, contrast, drift) before you say "done"
7. Look inside: `fnd show <id>` (80 lines) and the module's AGENT.md. Errors: `fnd explain FND-E012`.

`$FOUNDRY_HOME` is this directory. If `fnd` is not on PATH: `node $FOUNDRY_HOME/tools/fnd/bin/fnd.mjs ...`.

## Templates (pick one when it fits)
| id | what you get | profiles |
|---|---|---|
| tpl-saas-dashboard | auth, RBAC, tenancy, records CRUD, settings, admin, audit, jobs, email | saas, ops |
| tpl-institution-os | people, plans, fees, receipts, attendance, approvals, consent | school, gym, clinic |
| tpl-events-ticketing | events, tiers, orders, QR tickets, check-in, Razorpay, public pages | public-events, organiser-console |
| tpl-content-engine | LLM drafts, review queue, calendar approval, eval harness | brand-workspace, with-python-worker |
| tpl-fastapi-service | FastAPI, safe boot, auth, SQLite/Postgres, backups | api-only, api-with-dashboard |
| tpl-telegram-bot | fail-closed access gate, commands, notifier, mini-app login | notifier, approval-bot |
| tpl-marketing-static | SEO head, JSON-LD, sitemap, llms.txt, theme, deploy | one per marketing theme |
| tpl-marketing-next | blog, legal pages, lead form, SEO | lead-gen, blog |
No template fits: `fnd init --track ts-next --theme calm-blue`, then `fnd add` what you need.

## Design
- 60 colour roles, themes are files: `fnd theme list` (calm-blue default; datum, warm-oklch, arena, night-grid, dark-ops, utility-warm, turf-paper; six marketing themes).
- `fnd theme set <id>`, `fnd theme derive <hex>` for a new brand colour (gated for contrast in both modes).
- Rules for UI work are in `design/design-doctrine/`. The short form: tokens only, one signal colour, every page has
  loading, empty, error, forbidden and offline states, 44 px touch targets, visible focus, no gradients on text, no emoji icons.

## Rules for a session using Foundry
1. Start from a template when one fits. Add modules; never copy module files by hand.
2. Do not hand-write: auth, sessions, tenancy/RLS, money, webhooks, uploads, rate limits, CSV export, theme variables.
3. Colour, spacing and type come from tokens (`bg-canvas`, `text-ink-2`, `border-line-1`). No colour literals.
4. Secrets: never a default value, never a placeholder in production. `config-env` fails the boot on both.
5. If no module fits, build it in the app and say so. Do not bend a near-miss module.
6. A bug in a module: fix it where it is, then `fnd backport <id>`. Do not fork silently (`fnd detach <id>` if you must).
7. Run `fnd verify --app` and report its result, not your impression.

## Keeping an app current
`fnd outdated` (security advisories first), `fnd upgrade <id>` (three-way merge, your edits are kept), `fnd doctor`.

## Where things are
- `catalog/CATALOG.md` all modules by layer; `catalog/site/index.html` searchable, with the theme gallery.
- `design/` tokens, themes, primitives, doctrine. `modules/` capabilities. `templates/`, `recipes/`.
- `docs/DECISIONS/` why things are the way they are. `docs/COLDSTART.md` the last measured cold start.
- Working on Foundry itself: read `CLAUDE.md`; `fnd build-queue`, `fnd brief <unit>`, `/build-unit`, `/review-unit`.
````

---

## Appendix E. The token contract: role list (contract v1)

Sixty required colour roles, each defined per mode in every theme. Utilities are generated from the names (`bg-canvas`, `text-ink-1`, `border-line-2`, `ring-ring`).

| Group | Count | Roles |
|---|---|---|
| Surface | 8 | `canvas`, `surface-1`, `surface-2`, `surface-3`, `surface-sunken`, `surface-inverse`, `on-inverse`, `scrim` |
| Ink | 4 | `ink-1`, `ink-2`, `ink-3`, `ink-4` |
| Line | 5 | `line-1`, `line-2`, `line-3`, `line-ink`, `ring` |
| Signal | 7 | `signal`, `signal-hover`, `signal-press`, `signal-edge`, `on-signal`, `signal-ink`, `signal-wash` |
| State | 17 | for each tone in `positive`, `caution`, `critical`, `info`: `<tone>`, `<tone>-mark`, `<tone>-wash`, `<tone>-line`; plus `on-state` |
| Dataviz | 19 | `viz-1` to `viz-8`, `viz-seq-1` to `viz-seq-4`, `viz-div-neg`, `viz-div-mid`, `viz-div-pos`, `viz-grid`, `viz-axis`, `viz-context-1`, `viz-context-2` |
| **Total** | **60** | |

Scales: `radius` (sm, md, lg, pill), `shadow` (1, 2, 3, overlay), `space` (3xs to 3xl, fluid), `type` (steps -2 to 5; roles `ui`, `display`, `mono`), `density` (`row-h`, `ctl-h`, `cell-x` for comfortable, compact, large), `motion` (3 easings, 3 durations), `z` (base, sticky, overlay, modal, toast), `breakpoint`. Also in the contract: `pairs` (about 40 `[foreground, background, minimum, purpose]` rows) and `vizRules` (spacing and colour-vision floors). Additions are minor versions and optional until a theme pack declares them; renames ship as a codemod with a `[breaking]` changelog entry.
