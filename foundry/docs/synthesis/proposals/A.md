# Proposal A: "Foundry as a boring shelf" (stack-first pragmatist)

Architect A, Foundry design panel. Mandate: speed to first deploy, lowest maintenance burden, fewest moving parts, one or two first-class stack tracks, everything else a reference recipe, ruthless scope.

## 0. Thesis and headline numbers

Foundry is a shelf of small, verified, copy-in modules plus a theme library and a handful of app templates. Five moving parts and no more:

1. `registry.json`: one generated index of every module, template and theme (built from the manifests, never hand-edited, staleness is a failing check).
2. `bin/foundry.mjs`: a zero-dependency Node CLI (Node 22 built-ins only, about 1,500 lines split over ten small files) that scaffolds, adds, wires, diagnoses and upgrades.
3. Copy-in modules that live at `src/foundry/<id>/` in every app and import each other only through sibling-relative paths (`../core-errors/index`). A module is therefore byte-identical in Foundry and in every app that uses it, with no alias rewriting, no workspace linking, no registry and no publishing.
4. `pins.json`: the single authority for every npm and pip version (exact versions), so 130 modules cannot disagree about React or Drizzle.
5. `foundry verify`: one command that is the whole quality bar (contract, typecheck, tests, sandboxed copy-in simulation, scans).

Two first-class stack tracks, chosen from what the portfolio actually contains: **`next`** (TypeScript, Next.js 15.5 App Router, React 19, Tailwind v4, Drizzle on Postgres with a PGlite twin, Vitest, Playwright, Railway) and **`python`** (FastAPI or plain asyncio services and Telegram bots, SQLite first, pytest, ruff). Static SEO sites get kit-level support (tokens CSS, SEO scripts, CSS-only controls), Flutter and Electron get a recipe each, and everything else is dropped with a stated reason (section 6).

| Fact | Number |
|---|---|
| Cluster candidates (10 clusters, 521 unique ids) | 82 P0, 273 P1, 166 P2 |
| Units in this plan | 132 (Tier A 18, Tier B 98, Tier C 16) |
| Of which "core" (needed by a template, built first) | 101; the other 31 are "stretch" behind an explicit cut line |
| Estimated agent-days | about 157 total, about 120 core (M = 1 day, L = 1.5, S = 0.5) |
| P0 candidates covered by units | 82 of 82 (all in core) |
| P1 candidates covered | 250 of 273 (183 in core); 23 deliberately not built (Appendix C) |
| P2 candidates covered | 27 of 166 (the rest are backlog or dropped) |
| Candidates not built | 162 (139 P2, 23 P1), each with a reason class |
| First-class app templates (e2e tested) | 6 plus one internal kitchen-sink |
| Reference recipes (documents, no code) | 15 |
| Themes | 14 (6 core with light and dark, 6 extra, 2 marketing) |

What Nikhil maintains afterwards: one CLI, one pins file, one verify command, and modules that each fit in one agent's context (hard size budget).

---

## 1. What the portfolio says, and the decisions it forces

Derived from `stack-matrix.md`, the per-repo `platform.json` stack lines, and the cluster candidate tracks (ts-next 354, node 64, python 41, cross 28, static 21, flutter 10, electron 3).

| Evidence | Decision |
|---|---|
| Next.js in 13 of 25 repos (14 counting rolo's backend). Versions: 15.5.x in nine (evntx, getfit, isw, nitksaa, picasso, planet-group, stridez, tcktng, vep), 16 in three (cc, edubuddy, rolo), 14 in two. Three repos run the exact pin 15.5.23 (getfit, nitksaa, stridez). | First-class track `next`, pinned to Next 15.5.23. Next 16 is a planned "pin bump" proven by the kitchen-sink e2e, not a parallel track. |
| Tailwind v4 CSS-first with `@theme inline` in eight repos (edubuddy, evntx, getfit, nitksaa, picasso, stridez, tcktng, vep); v3 in five (clinicos, cohost, isw, mrko, web-design) | Tailwind v4 only. The v3 repos' ideas survive as tokens. No v3 preset is built. |
| Drizzle in seven (edubuddy, evntx, getfit, nitksaa, picasso, stridez, vep), Prisma in five (cc, cohost, isw, rolo, tcktng). Cohost's `$use` middleware is removed in newer Prisma majors. PGlite is how stridez, vep and edubuddy test without a server. | Drizzle plus Postgres, PGlite as the dev and CI twin. Prisma is not shipped. |
| Vitest in eight repos; Playwright plus axe in six; Railway is the deploy target in at least 14 of 25 (Vercel 3, Render 3, Cloudflare Pages 1, systemd 1) | Vitest, Playwright and axe are the only test tools. One deploy kit: Railway plus Docker. |
| Python is primary in six repos (assetbot, content-machine, ecom, expenseflow, gmblr, legalflow) plus sidecars in vep and web-design. Telegram is the interface in four. | Second first-class track `python`, deliberately thin (10 modules plus 2 templates). |
| Only 3 of 25 are pnpm/turbo monorepos (evntx, isw, vep); most apps are single-package | Templates are single-package. A monorepo is supported by `--dest packages/foundry/src` plus one recipe. |
| One Flutter app (rolo, untested, zero tests), one Electron app (harness, hardened but unique), static/Astro in three (dd, web-design, planet-group), WordPress/Shopify in one | Flutter and Electron: recipe plus token export only. Static: kit-level. WordPress/Shopify: dropped. |
| Fourteen distinct design languages already exist and nearly all are semantic-token systems (evntx Datum, getfit Akhara, harness Night Grid, stridez Turf, picasso Darkroom, tcktng Violet, nitksaa Calm...). Clinicos shipped 0 semantic token uses against 7,537 raw palette classes. | Design system is a first-class track: one token contract, 14 themes as small JSON files, and a lint that makes raw colour literals fail from day one. |
| Hard-won lessons are scattered (isw DISABLE_AUTH left on, planet-group fail-open default admin password, stridez migration runner defects, Next redacting server-action errors in production, etc.) | Lessons are data in the manifest and each points at a named test. `foundry verify` fails if the test is missing (section 3.5, Appendix B). |

---

## 2. Directory layout of `foundry/`

```
foundry/
├── FOUNDRY.md                    THE entry document. Hand-written, hard cap 150 lines, never grows.
├── CATALOG.md                    GENERATED one line per module, grouped by area (foundry index). Never hand-edited.
├── CLAUDE.md                     Rules for sessions working ON Foundry (builders): the builder protocol, 10 lines.
├── README.md                     8 lines pointing at FOUNDRY.md.
├── registry.json                 GENERATED index: modules, templates, themes, capabilities, advisories, verify status.
├── pins.json                     Every npm and pip version, exact. Append-only, one key per line, sorted.
├── package.json  package-lock.json  tsconfig.base.json  vitest.config.ts     One root toolchain, one `npm ci`.
├── pyproject.toml  conftest.py   pytest + ruff for python modules (conftest adds modules/py-*/ to sys.path).
├── bin/
│   └── foundry.mjs               CLI entry (parseArgs, dispatch). Zero dependencies.
├── tools/
│   ├── cli/                      unit foundry-cli-core: args.mjs resolve.mjs copy.mjs lock.mjs wire.mjs search.mjs
│   │                             newapp.mjs add.mjs remove.mjs index.mjs newmodule.mjs (each under 300 lines, each unit-tested)
│   ├── lifecycle/                unit foundry-cli-lifecycle: status.mjs doctor.mjs sync.mjs merge.mjs diff.mjs accept.mjs
│   │                             eject.mjs propose.mjs fleet.mjs install-skill.mjs
│   ├── gates/                    unit module-verify: verify.mjs and the gate implementations G1..G13, areas.json,
│   │                             arch-rules.json, brand-denylist.txt, secret-patterns.json
│   ├── schema/                   (owned by module-verify) module.schema.json template.schema.json lock.schema.json tokens.contract.json
│   ├── scanners/                 unit guard-scanners: secrets, PII, brand and domain, raw-colour and trace scanners (also shipped into apps)
│   ├── toolchain/                unit toolchain-root: sources of the root tsconfig, vitest config, pyproject, conftest
│   ├── catalog/                  unit catalog-site: generator for catalog/ (module browser plus specimen export)
│   ├── final/                    unit final-scan-and-docs: repo-wide hygiene sweep, writes FOUNDRY.md and CATALOG.md
│   └── workflows/                (existing survey / cluster / design workflow scripts)
├── modules/                      FLAT. One directory per module, id = directory name. ~120 dirs. py-* are python.
│   ├── auth-sessions/
│   │   ├── foundry.module.json   the manifest (only machine-read file)
│   │   ├── README.md             for humans, 7 fixed sections
│   │   ├── AGENT.md              for agents, 60 lines max, 9 fixed sections
│   │   ├── CHANGELOG.md          semver, tagged [security] [fix] [feat] [breaking]
│   │   ├── index.ts              public entry, framework-free (no next/react imports)
│   │   ├── server.ts  client.ts  next.ts   optional entry points (server-only / "use client" / Next adapters)
│   │   ├── src/                  internals; nothing outside the module may import from here
│   │   ├── schema.ts  migrations/0001_*.sql   only if the module owns tables
│   │   ├── routes/  components/  specimens.tsx   only where applicable (specimens.tsx is mandatory for layer=ui)
│   │   ├── examples/usage.ts     the one wired usage snippet; type-checked
│   │   ├── tests/*.test.ts       module tests; they travel with the copy
│   │   └── fixtures/             synthetic data only
│   └── py-telegram/              same files; code under foundry_kit/py_telegram/ (section 3.6)
├── design/
│   ├── doctrine/                 DOCTRINE.md (200 lines), rules.json (checkable rule registry), choose-a-theme.md
│   ├── themes/{core,extra,marketing}/*.json    14 theme inputs (about 25 chosen colours per mode)
│   └── fonts.json                theme font stacks mapped to pinned @fontsource packages (no network at build)
├── templates/
│   ├── saas/  institution-os/  events-ticketing/  marketing-site/  py-api/  telegram-bot/  kitchen-sink/
│   │   ├── template.json         options, module sets per option, themes, scripts
│   │   ├── files/                glue only: layouts, pages, middleware stub, next.config, railway.json, vitest config
│   │   └── e2e/                  Playwright + smoke specs run against the generated app
├── recipes/
│   ├── platforms/                flutter-app.md  electron-desktop.md  astro-static-seo-site.md  monorepo-web-worker.md
│   ├── verticals-a/ verticals-b/ school-os.md clinic-management.md agency-ops.md rental-host-ops.md gym-club-membership.md ...
├── .claude/
│   ├── skills/foundry/SKILL.md   the discovery skill (section 10)
│   └── commands/                 foundry-new.md foundry-add.md foundry-status.md foundry-upgrade.md
├── catalog/                      GENERATED static HTML module browser + kitchen-sink specimen export (gitignored build output)
├── tests/
│   ├── cli/                      node:test suites for the CLI against fixture modules (tests/fixtures/modules/)
│   └── e2e/                      generate-and-build, install-all, upgrade-rehearsal drivers
├── .verify/                      GENERATED per-module verify receipts (hash, result, duration), gitignored
└── docs/                         provenance only (portfolio/, synthesis/); agents never need it to use Foundry
```

Why flat `modules/`: the CLI finds a module with one path join, ids are globally unique, and `CATALOG.md` provides the grouped view. Ids follow `<area>-<name>` from the fixed list in `tools/gates/areas.json` (auth, rbac, tenancy, db, jobs, storage, search, ai, seo, content, pay, comms, int, sec, ops, test, ui, shell, design, dom, data, doc, net, core, admin, py). Python modules are prefixed `py-`.

---

## 3. The module contract

### 3.1 Manifest (real example, `modules/auth-sessions/foundry.module.json`)

Sources and lessons below come from the identity-access cluster candidate `auth-sessions` (primary evntx, with stridez, picasso, getfit).

```json
{
  "$schema": "../../tools/schema/module.schema.json",
  "id": "auth-sessions",
  "title": "Opaque server-side sessions with rotation, step-up and revoke-all",
  "version": "1.0.0",
  "api": 1,
  "layer": "platform",
  "track": "ts-next",
  "area": "auth",
  "install": "managed",
  "status": "verified",
  "tags": ["auth", "sessions", "cookies", "security"],
  "summary": "SessionManager over a SessionStore port: random token stored only as a hash, sliding and absolute TTL, rotation on privilege change, MFA freshness window, one-statement revoke-all, throttled last-seen writes. Drizzle/Postgres store included.",
  "requires": ["core-config-env@1", "core-errors@1", "core-observability@1", "db-client@1", "auth-tokens@1", "sec-http-guards@1"],
  "optional": { "sec-audit-log@1": "writes session.issued and session.revoked audit rows when installed" },
  "provides": ["cap:session-manager"],
  "exclusive": [],
  "npm": { "dependencies": { "drizzle-orm": "pin" }, "devDependencies": {} },
  "env": [
    { "name": "AUTH_SIGNING_SECRETS", "required": "always", "secret": true, "min_length": 32, "dev_default": null,
      "doc": "Comma list, newest first. Older entries only verify. Rotation means prepend a new secret." },
    { "name": "SESSION_COOKIE_NAME", "required": false, "default": "sid", "doc": "Use the __Host- prefix in production." }
  ],
  "db": { "prefix": "ses_", "tables": ["ses_session"], "schema": "schema.ts", "migrations": ["migrations/0001_session.sql"] },
  "exports": { ".": "index.ts", "./server": "server.ts", "./next": "next.ts" },
  "routes": [
    { "path": "/api/auth/logout", "file": "next/routes/logout.ts", "methods": ["POST"] },
    { "path": "/api/auth/sessions", "file": "next/routes/sessions.ts", "methods": ["GET", "DELETE"] }
  ],
  "middleware": [],
  "ports": ["SessionStore (default Drizzle store in src/drizzle-store.ts)", "UserDirectory (app implements; 8-line example in examples/usage.ts)"],
  "size_budget": { "src_lines": 1500 },
  "lessons": [
    { "id": "L-auth-sessions-1", "rule": "Store a hash of the token, never the token", "test": "tests/session.test.ts#never persists the raw token" },
    { "id": "L-auth-sessions-2", "rule": "Throttle last-seen writes: at most one per touchEveryMs", "test": "tests/session.test.ts#touch writes are throttled under 100 rapid resolves" },
    { "id": "L-auth-sessions-3", "rule": "An ephemeral secret fallback logs everyone out on restart; refuse it in production", "test": "tests/config.test.ts#refuses a missing signing secret when APP_ENV=production" }
  ],
  "verify": { "typecheck": true, "tests": "vitest", "needs": ["pglite"], "smoke": "tests/smoke.test.ts" },
  "sources": [
    { "repo": "evntx", "paths": ["packages/core/src/identity/sessions.ts"], "role": "primary" },
    { "repo": "stridez", "paths": ["src/lib/accounts/auth.ts"], "role": "secondary" },
    { "repo": "picasso", "paths": ["src/lib/auth/session.ts"], "role": "secondary" },
    { "repo": "getfit", "paths": ["src/server/auth/sessions.ts"], "role": "secondary" }
  ]
}
```

### 3.2 Field reference

| Field | Required | Meaning and rule |
|---|---|---|
| `id`, `version`, `api` | yes | `id` equals the directory name. `version` is semver. `api` is an integer major; `requires` pins only the api major (`x@1`), so there are no semver ranges to resolve. |
| `layer`, `track` | yes | `layer` in {foundation, platform, ui, design, process, vertical, template, tooling}; `track` in {ts-next, node, python, static, cross, flutter, electron} (same enums as `tools/check_build_plan.py`). `node` means framework-free TypeScript that also runs in Next route handlers. |
| `install` | yes | `managed` or `owned` (section 5). Default by layer: foundation, platform, tooling are managed; ui, design, template, process are owned. |
| `status` | yes | `draft`, `verified`, `verified-partial` (needs a service the verifier could not start, e.g. real Postgres), `deprecated`. `foundry add` refuses `draft` without `--allow-draft`. |
| `requires` / `optional` | yes / no | Hard dependencies (transitively installed) and soft ones (used only if present; code must feature-detect through a port). |
| `provides` / `exclusive` | no | Capability tags (`cap:tenant-scope`). A capability listed in `exclusive` may have one provider per app (`tenancy-app-scoped` and `tenancy-rls` both provide `cap:tenant-scope`). |
| `npm` | yes | Dependencies as `"pin"` (version from `pins.json`) or an explicit exact version that `verify` insists be in `pins.json`. |
| `env` | if it reads env | Every variable the module reads: `required` is `always`, `prod`, or false; `secret`; `dev_default` (null means no default in any environment); `doc`. Only `env.ts` may touch `process.env` (arch rule); `verify` checks parity both directions. |
| `db` | if it owns tables | Unique table `prefix` (CLI refuses two modules with the same prefix), table list, drizzle schema file, hand-written SQL migrations (append-only). |
| `routes`, `middleware` | no | Route stubs the CLI generates (section 4.4) and middleware slots with an `order` and `edge` flag. |
| `lessons` | yes (may be empty only for process modules) | `{id, rule, test}`; `test` is `file#test name`. `verify` greps the test file for that name and fails if it is missing. |
| `size_budget` | yes | `src_lines` cap (S 600, M 1,500, L 2,500). Over budget means split the module. This is what keeps a module "one agent-day". |
| `sources` | yes for non-foundation | Repo, paths, role. Real repo names are allowed here and in theme `lineage` only (the brand scan allows them nowhere else). |
| `notice` | if third-party text | Pointer to `NOTICE.md` for attributions (for example the MIT-attributed humanizer rules); `verify` fails if a vendored licence is missing. |

### 3.3 Required files per module (checked mechanically)

`foundry.module.json`, `README.md`, `AGENT.md`, `CHANGELOG.md`, `index.ts` (or `foundry_kit/<name>/__init__.py`), `tests/` with at least one test file, `examples/usage.ts`, and `specimens.tsx` when `layer` is `ui`. If the manifest declares `env`, an `env.ts` exporting `envSpec`; if it declares `db`, a `schema.ts` and the migration files.

`AGENT.md` (60 lines max) has nine fixed headings so an agent can read any module in the same order:
`Use when / do not use when`, `Public API` (one line per export), `Invariants` (must stay true), `Config` (env, ports to implement), `Wiring` (what `foundry wire` generates for it), `Test it` (the exact command), `Lessons encoded` (id list from the manifest), `Pitfalls`, `Extending`.

`README.md` has seven fixed sections: Purpose, Install (`foundry add <id>`), Usage (the same snippet as `examples/usage.ts`), Config, Ports and adapters, Failure modes, Provenance. `verify` checks the headings and the line caps; the usage snippet in README must equal `examples/usage.ts` so docs cannot drift from compiling code.

### 3.4 Naming and layering

Layers are strictly ordered, and imports may only point downward:

```
foundation (pure TS/Python, no framework, no I/O except injected ports)   e.g. core-errors, core-money, design-color-science
   ^
platform   (server capabilities: auth, db, jobs, email, payments; may use drizzle/pg/fetch; ports for everything external)
   ^
ui         (React components; may import foundation + design tokens; never db, never server-only code)
   ^
vertical   (domain kits composed from the layers below; schema + workflows; used by templates)
template   (app glue; not a module, lives in templates/)
tooling / process: never imported by app runtime code; installed to scripts/foundry/ and docs/
```

Rules enforced by `arch-rules.json` through the `module-verify` unit (a port of picasso's `architecture.test.ts` and getfit's source-reading invariants, with picasso's "check the checks" companion tests):

1. `index.ts` imports no `next`, `react`, `server-only` or `client-only`. Framework glue lives in `next.ts`, `server.ts`, `client.ts`, `components/`.
2. A module imports another module only as `../<id>/index`, `../<id>/server`, `../<id>/client` or `../<id>/next`, and only if that id is in its `requires` or `optional`. No deep imports into another module's `src/`.
3. Layer order is respected (a foundation module cannot import a platform module).
4. `process.env` appears only in `env.ts`. `Date.now()` and `Math.random()` appear only behind an injectable clock or rng (the harness and cohost lesson that makes tests deterministic).
5. No `console.*` in module source (use `core-observability`'s logger, which redacts at the emit boundary).
6. No hard-coded host names, ports, product names or secrets (brand and secret scan, section 9).
7. Every exported symbol of `index.ts` is named in at least one test file (public API coverage; cheap and catches dead exports).

### 3.5 Lessons are tests

The cluster files carry dozens of incident-derived lessons per module. The contract makes each one a row in `lessons` with a pointer to a named test, so a lesson cannot silently disappear. Appendix B lists 30 of them mapped to modules and test names, including the planet-group fail-open default admin password (`auth-route-wall`: test `denies every request when no operator hash is configured, in every APP_ENV`), isw's DISABLE_AUTH left on in production (`ops-health-boot`), and stridez's migration runner defects (`db-migrate`).

### 3.6 Python modules

Same manifest and files. Code lives under `foundry_kit/<py_name>/` inside the module, where `foundry_kit` is a PEP 420 namespace package (no `__init__.py` at the root). In Foundry, `conftest.py` puts every `modules/py-*` directory on `sys.path`; in an app the CLI copies `modules/py-x/foundry_kit/py_x/` to `<app>/foundry_kit/py_x/`. Imports are `from foundry_kit.py_config_boot import Settings` in both places, which keeps the same "identical in Foundry and in the app" property as the TS sibling-relative rule.

### 3.7 Versioning and changelog

Semver per module. Patch = fix, minor = additive, major = API break (bump `api`). Every `CHANGELOG.md` entry carries a tag; a `[security]` entry is mirrored into `registry.json` under the module's `advisories` with `fixed_in`, which is what `foundry status` uses to flag stale apps (section 5).

---

## 4. Composition

### 4.1 CLI (zero dependencies, offline, never executes module code)

Daily commands are the first six. Everything else is lifecycle or Foundry-side.

| Command | What it does |
|---|---|
| `foundry search "rate limit"` | BM25-lite over `registry.json` (title, summary, tags). Prints id, track, layer, one line. |
| `foundry show auth-sessions` | Summary, the requires closure, env vars, ports, then the module's `AGENT.md`. |
| `foundry new ~/code/acme --template saas --theme datum --option tenancy=app --option auth=otp` | Scaffold (section 4.6). |
| `foundry add comms-email ui-data-table` | Resolve closure, copy, merge npm deps, regenerate wiring, print next steps. |
| `foundry status` / `foundry doctor [--prod]` | Version and advisory report; health diagnostics (section 5, 9). |
| `foundry sync [id... or --all] [--dry-run]` | Upgrade (section 5). |
| `foundry remove <id>` | Refuses if another installed module requires it. Leaves tables and data alone. |
| `foundry wire [--check]`, `foundry env [--check or --prod]` | Regenerate (or verify) the five generated files and `.env.example`. |
| `foundry diff <id>`, `foundry accept <id>`, `foundry eject <id>`, `foundry propose <id>` | Merge, rebase, ownership and back-port tools (section 5). |
| `foundry fleet status` | One table across every app registered in `~/.foundry/apps.json`. |
| `foundry tokens build [--theme x] [--target css or dart or json] [--out dir]` | Runs the dependency-free token build in any directory (static sites, Astro, Flutter). |
| Foundry-side: `foundry new-module <id> --layer platform --track ts-next`, `foundry verify <id or --all or --changed>`, `foundry index [--check]`, `foundry catalog`, `foundry pins add <pkg>` | Builder tools. `new-module` stamps the skeleton so 130 modules start identical. |
| `foundry install-skill [--user]` | Copies the discovery skill to `~/.claude/skills/foundry/` with the absolute Foundry path baked in. Opt-in. |

`foundry add` never runs `npm install` unless `--install` is passed, never runs a module's code, and never touches the network.

### 4.2 Dependency resolution

1. Start from the requested ids plus, for `new`, the template's module set after applying `--option` rules.
2. Take the transitive closure over `requires` (`id@api`). A required id missing from the registry or at a different `api` major is an error that names both sides. `optional` entries are added only when the template option or `--with-optional` asks.
3. Capability check: two chosen modules providing the same `exclusive` capability is an error that names them and the template option that picks one.
4. Sort topologically with ties broken by id, so every output (wiring, migration order, `.env.example`) is deterministic. Cycles are impossible by the layer rule and are also rejected by `foundry index`.
5. Copy files per the manifest `files.include`, record sha256 per file in the lock, store a pristine copy under `.foundry/base/<id>/` for owned modules.

### 4.3 Generated files (the only magic)

`foundry wire` regenerates exactly these, fully overwritten, each with a `GENERATED by foundry wire, do not edit` header and covered by `wire --check` in CI:

| File | Content |
|---|---|
| `src/foundry/_generated/env.ts` | Imports every installed module's `envSpec` and exports `env` plus `envProblems` through `core-config-env.composeEnv` (never throws; collects problems). |
| `src/foundry/_generated/schema.ts` | `export * from "../<id>/schema"` for each module with tables. The app's `drizzle.config.ts` imports a generated `tablesFilter` that excludes module prefixes, so `drizzle-kit generate` only ever touches the app's own tables. |
| `src/foundry/_generated/middleware.ts` | Ordered chain from manifest `middleware[]` (order slots: 10 request-context, 20 security headers, 30 rate limit, 40 route wall). `src/middleware.ts` in the template is a 6-line file that runs the chain. |
| `src/app/**/route.ts` stubs | One `export * from "@/foundry/<id>/next/routes/<file>"` per manifest route. The CLI refuses to overwrite a non-generated file at the same path and prints the collision. |
| `.env.example` | Built from all `env` entries: placeholders only (`CHANGE_ME_*`), grouped by module, required level shown. |

Everything else a module adds is inside its own `src/foundry/<id>/` directory.

### 4.4 Config and env

Each module declares env in its manifest and `env.ts`; the generated `env.ts` composes them. `core-config-env` (P0 candidate `config-env`: picasso's never-throw collector, nitksaa's drift test, stridez's capability map) enforces:

* One explicit `APP_ENV` (`development|test|staging|production`). `isProduction()` never trusts `NODE_ENV` alone (isw lesson: Railway forces `NODE_ENV=production` during build and start). It falls back to platform signals such as `RAILWAY_ENVIRONMENT_NAME`.
* `dev_default: null` for every secret. In production a missing required value, a `CHANGE_ME_*` placeholder, or a value matching the dev-secret denylist (evntx lesson) is a boot refusal, not a warning. Missing config only warns in `/api/health`, which returns 503 only when the database is down (isw lesson).
* `foundry env --prod` prints the exact list of variables still missing before first deploy, per module, with the doc string.

### 4.5 Database

Modules own tables through hand-written, append-only SQL migrations (`migrations/0001_*.sql`), applied by `db-migrate` (stridez's checksummed runner with the three fixes: sha256 not 32-bit FNV, an advisory lock, the ledger insert inside the migration transaction; evntx's idempotent post-SQL directory; isw's destructive-migration guard). The runner applies, in order, every installed module's migrations (topological order) and then the app's own `drizzle/` migrations, recording `(source, file, checksum)` in one ledger. There is no `db push`, ever. A schema fix in Foundry therefore ships as a new numbered migration file and flows through `foundry sync`. A parity test per module builds a PGlite database from its SQL and compares tables and columns with `schema.ts`.

### 4.6 Conflict avoidance (eight mechanisms)

1. **Namespaced directories**: a module writes only under `src/foundry/<id>/`.
2. **Generated files are the only shared files** (table in 4.3); builders and humans never hand-merge them.
3. **Route collisions** are detected at wire time, never silently overwritten.
4. **DB prefixes** are unique per module and recorded in the registry; `tablesFilter` keeps drizzle-kit away from them.
5. **Env names** have one owning module (`DATABASE_URL`, `APP_URL`, `APP_ENV` are owned by `core-config-env`; others declare `uses_env`). A duplicate declaration with a different spec fails `foundry index`.
6. **npm versions** come only from `pins.json`; a module asking for a different exact version fails verify.
7. **Exclusive capabilities** (tenant scope, session manager, email transport) allow one provider per app.
8. **No module ships global CSS.** Components use Tailwind utilities over token names; the static kit prefixes its classes `fd-`.

### 4.7 What a generated app looks like

```
acme/
├── CLAUDE.md                  generated: stack, commands, installed-module table with AGENT.md paths, 10 rules, Foundry path
├── foundry.lock.json          installed modules, versions, per-file sha256, install mode, template and options, pins hash
├── .foundry/base/<id>/        pristine copies of owned modules (for 3-way merge)
├── package.json               scripts: dev build start typecheck test e2e verify db:migrate db:seed tokens foundry:status foundry:doctor
├── design/themes/*.json       owned copies of the chosen themes (edit your accent here)
├── src/foundry/<id>/...       modules (index.ts, src/, tests/, AGENT.md, ...)
├── src/foundry/_generated/    env.ts schema.ts middleware.ts
├── src/styles/foundry/        tokens.css tailwind-theme.css tokens.json theme-boot.ts contrast-report.md  (generated by `npm run tokens`)
├── src/app/                   template glue + generated route stubs
├── src/db/                    app-owned schema + seed
├── drizzle/                   app-owned migrations
├── scripts/foundry/           tooling modules (verify gate, scanners) installed here
├── docs/                      ARCHITECTURE.md (contract template), DECISIONS.md, PROGRESS.md (memory protocol)
├── railway.json  Dockerfile   from ops-deploy-kit
└── vitest.config.ts  playwright.config.ts  tests/
```

`foundry.lock.json` (real shape):

```json
{
  "foundry": { "schema": 1, "cli": "1.0.0", "home_hint": "../foundry" },
  "template": { "id": "saas", "version": "1.0.0", "options": { "tenancy": "app", "auth": "otp" } },
  "dest": "src/foundry",
  "themes": ["datum", "calm-blue"],
  "pins_hash": "sha256:5c1e...",
  "modules": {
    "auth-sessions": { "version": "1.0.0", "install": "managed", "added_by": "saas",
                       "files": { "index.ts": "sha256:9f2c...", "src/manager.ts": "sha256:41ab..." } },
    "ui-data-table": { "version": "1.1.0", "install": "owned", "added_by": "saas", "files": { "index.ts": "sha256:77d0..." } }
  },
  "template_files": { "src/app/layout.tsx": "sha256:0b9e..." },
  "generated": { "src/foundry/_generated/env.ts": "sha256:e4f1..." }
}
```

### 4.8 Template manifest (`templates/saas/template.json`)

```json
{
  "id": "saas", "version": "1.0.0", "title": "Multi-user SaaS app with admin console", "track": "ts-next",
  "options": {
    "tenancy": { "values": ["none", "app", "rls"], "default": "app" },
    "auth":    { "values": ["otp", "magic-link", "password"], "default": "otp" },
    "billing": { "values": ["none", "stripe", "razorpay"], "default": "none" },
    "ai":      { "values": ["none", "llm"], "default": "none" }
  },
  "modules": {
    "always": ["core-config-env", "core-errors", "core-observability", "db-client", "db-migrate",
               "sec-http-guards", "sec-headers-csp", "sec-rate-limit", "sec-audit-log", "ops-health-boot", "ops-flags", "ops-demo-seed",
               "auth-password", "auth-tokens", "auth-throttle", "auth-sessions", "auth-credentials", "auth-route-wall",
               "rbac-core", "rbac-testkit", "jobs-queue", "jobs-scheduler", "comms-email", "comms-email-templates", "int-kit",
               "design-color-science", "design-tokens-contract", "design-theme-runtime", "design-lint", "themes-core",
               "ui-scaffold", "ui-actions-forms", "ui-feedback", "ui-overlays", "ui-surfaces-nav", "ui-data-table",
               "ui-command-palette", "ui-dataviz-core", "ui-dataviz-charts", "shell-app", "shell-pages", "ui-page-templates", "admin-console",
               "test-vitest-pglite", "test-e2e-a11y", "guard-scanners", "ops-deploy-kit", "agent-docs-kit"],
    "when": [
      { "option": "tenancy=app",    "add": ["tenancy-app-scoped"] },
      { "option": "tenancy=rls",    "add": ["tenancy-rls", "db-integrity"], "needs_status": "verified" },
      { "option": "auth=otp",       "add": ["auth-otp-magic"] },
      { "option": "auth=password",  "add": [] },
      { "option": "billing=stripe", "add": ["pay-stripe"] },
      { "option": "billing=razorpay", "add": ["pay-gateway", "int-webhooks"] },
      { "option": "ai=llm",         "add": ["ai-gateway", "ai-cost-controls", "ai-guardrails-eval"] }
    ]
  },
  "themes": { "default": "datum", "allowed": ["datum", "paper-cobalt", "calm-blue", "night-grid", "darkroom", "warm-stone", "utility-warm"] },
  "files": "files/",
  "placeholders": ["app_name", "app_slug", "default_theme"],
  "e2e": "e2e/"
}
```

Template glue files are tracked in the lock as `template_files` and upgraded by the same base/diff mechanism as owned modules.

### 4.9 Time to first deploy (the walk-through this design is optimised for)

```
node /home/user/Misc/foundry/bin/foundry.mjs new ~/code/acme --template saas --theme datum   # 20 s, no network
cd ~/code/acme && npm install && npm run dev        # runs on PGlite with a guarded demo seed, zero env vars required in dev
npm run verify                                       # typecheck, unit tests, scans, wire --check
foundry env --prod                                   # lists the 6 variables still needed (DATABASE_URL, AUTH_SIGNING_SECRETS, ...)
railway up                                           # ops-deploy-kit: railway.json + Dockerfile + RUNBOOK.md (preDeploy runs db-migrate)
```

Target: an empty directory to a deployed, authenticated, themed dashboard in under an hour of wall time, most of it waiting on npm and Railway.

---

## 5. Upgrade story: how a Foundry fix reaches apps that already copied a module

Two install modes make the upgrade path mechanical instead of a merge lottery.

**Managed (default for security-critical logic: auth, sessions, throttling, SSRF, redaction, money, idempotency, migrations, csrf, headers).** Files carry a `// @foundry-managed` header. Customisation happens through ports, config and app-side adapters, never by editing the module. `foundry doctor` fails if a managed file's hash differs from the lock. `foundry sync` overwrites managed modules cleanly, including newly added migration files, after which the app's own tests and the module's copied tests run. There is nothing to merge.

**Owned (default for ui, design, process, templates: things you customise).** You may edit freely. The lock keeps the as-installed hash per file and `.foundry/base/<id>/` keeps the pristine copy.

| Situation | `foundry sync` behaviour |
|---|---|
| Owned file unchanged since install (hash equals lock) | Overwritten with the new upstream version. |
| Owned file modified locally and changed upstream | Three-way merge with `git merge-file` (base = `.foundry/base`, ours = app file, theirs = new upstream). Clean merge is applied. Conflicts leave standard markers, exit code is non-zero, and the module is listed as "needs accept". After resolving, `foundry accept <id>` re-hashes and refreshes the base. |
| Owned file modified locally, unchanged upstream | Left alone. |
| File added or removed upstream | Added; removal is reported and applied only if the local file is unmodified. |
| New `api` major | Never auto-applied. `sync` prints the CHANGELOG `[breaking]` notes and the list of required follow-ups; the app opts in with `foundry sync <id> --major`. |
| Needs `git` | Only for conflicts. Without it, the new version is written to `<file>.foundry-new` with a unified diff. |

Supporting commands:

* `foundry status [--ci]`: per module `current`, `behind (patch|minor|major)`, `SECURITY` (a `[security]` advisory with `fixed_in` greater than the installed version), `modified (owned)`, `DRIFT (managed file edited)`. `--ci` exits non-zero on SECURITY or DRIFT, so a one-line CI step or a pre-deploy hook keeps apps honest.
* `foundry fleet status`: apps register themselves in `~/.foundry/apps.json` on `new` and `add`; one table shows every app's stale and SECURITY modules. This is the answer to "I fixed something in Foundry, which of my apps need it".
* `foundry diff <id>`: the upstream changes since the installed version (computed from the base copy and the current module), for review before syncing.
* `foundry eject <id>`: converts managed to owned when an app genuinely needs to diverge; from then on it is merged like any owned module.
* `foundry propose <id>`: the reverse path. Emits a `git apply`-able patch from an owned module's local edits (app copy versus base) against `modules/<id>/`, so a local improvement can be promoted into Foundry instead of forking silently.
* Pin bumps (Next, React, Tailwind, Drizzle) happen once in `pins.json` after the kitchen-sink and template e2e pass; apps adopt them with `foundry sync --pins`, which edits only the versions in `package.json` and prints the diff. It never runs install.

Fix workflow (rule recorded in `CLAUDE.md`): a bug found in an app is fixed in Foundry first (add a regression test named after the bug, bump the patch, add a CHANGELOG line, run `foundry verify`), then `foundry sync` in each app. The upgrade rehearsal (section 9) exercises exactly this on a generated app in CI.

---

## 6. Stack tracks

| Track | Status | What it contains | Evidence |
|---|---|---|---|
| `next` (TS, Next 15.5.23, React 19, Tailwind 4, Drizzle, Vitest, Playwright, Railway) | **First-class.** Six e2e-tested templates. | 99 node and ts-next module units plus 5 Next templates (design, ui, platform, ops, domain kits) | 13-14 of 25 repos; 354 of 521 candidates are ts-next and 64 more are framework-free TS (`node`) usable inside it |
| `python` (3.12, FastAPI or asyncio, SQLite first, python-telegram-bot, pytest, ruff) | **First-class but deliberately thin.** Two e2e-tested templates. | 10 modules plus 2 templates | 6 Python-primary repos; 41 python candidates of which 22 are built and 18 dropped (social-provider clients, scrapers, Drive delivery, forecasting) |
| `static` (HTML, CSS, Astro) | **Kit level.** No framework template. | `foundry tokens build` for plain CSS, `static-css-kit` (CSS-only controls and a few DOM helpers), `seo-static` (sitemap, robots, llms.txt, JSON-LD, audit gate), recipe `astro-static-seo-site`, and `app-marketing-site` for the Next static-export case | 3 repos plus the SEO tooling that is genuinely reusable |
| `flutter` | **Recipe plus token export only.** | `foundry tokens build --target dart` generates `ThemeData` factories and a `ThemeExtension`; recipe `flutter-app` records rolo's architecture and its defects (mock-success fallback in the Dio client, light mode half applied, no tests) | 1 repo, zero tests, maturity 1 to 3 |
| `electron` | **Recipe only.** | Recipe `electron-desktop` with harness's hardening checklist (sandbox, origin-validated IPC, safeStorage, no-egress smoke test) | 1 repo |

Dropped, with the reason:

| Dropped | Why |
|---|---|
| Next 14 and Tailwind v3 presets | 2 and 5 repos respectively, all legacy; v4 is where the tested code is. |
| Prisma (`prisma-client-kit`) | Drizzle is used by 7 repos against 5, has PGlite parity and hand-written SQL; `$use` is removed in newer Prisma. One ORM means one migration story. |
| Auth.js integration | Beta dependency in 5 repos with per-repo workarounds (cohost's `iat` re-stamp, edge versus node split). Foundry's own opaque sessions are smaller and already the best-tested design in the portfolio. |
| BullMQ and Redis | Two repos. `jobs-queue` is pg-boss with an inline fallback, so first deploy needs only Postgres. |
| Vite SPA kits, Express and Flask servers, vanilla-JS dashboards | clinicos, content-machine, gmblr, harness, web-dashboard, ecom. Their security patterns survive as framework-free cores (`sec-http-guards`, `sec-headers-csp`, `sec-ssrf-fetch`) usable from Next route handlers. |
| WordPress and Shopify themes | One repo, outside every other track. |
| Monorepo scaffolding | Supported by `--dest` and one recipe, not by a template. |
| ESLint and Prettier in the gate | Six repos use ESLint, each with its own config, and none of them is the reason their bugs were caught. The rules that matter are enforced by `tsc --strict`, arch tests and scanners. Prettier may be added per app. |

`pins.json` (illustrative, builders fix exact values): `node >=22.12`, `typescript ~5.9`, `next 15.5.23`, `react ^19.2`, `tailwindcss ^4.3` with `@tailwindcss/postcss`, `drizzle-orm ~0.45`, `@electric-sql/pglite`, `postgres`, `vitest ^4`, `@playwright/test`, `@axe-core/playwright`, `zod ^4`, `radix-ui`, `class-variance-authority`, `tailwind-merge ^3`, `lucide-react`, `fastapi`, `python-telegram-bot`, `pytest`, `ruff`, and the `@fontsource-variable/*` packages the themes need. Fonts are never fetched from Google at build time (`next/font/google` needs network; the offline constraint forbids it).

---

## 7. Design system architecture

The design system is not a side library. It is three Tier A units (`design-color-science`, `design-tokens-contract`, `design-theme-runtime`, plus the `ui-scaffold` primitive base), seven design units and 18 UI and shell units in Tier B, and the kitchen-sink app that doubles as the catalog.

### 7.1 Token contract

One contract file, `tools/schema/tokens.contract.json`, names about 110 tokens in nine groups. Components consume these names only (through Tailwind utilities such as `bg-canvas`, `text-ink-2`, `border-line-1`, `bg-positive-wash`, `rounded-card`). A theme is the data that fills the contract; of the roughly 75 per-mode colour tokens a theme author chooses about 25, the solver derives the rest, and the contrast gate validates all of them.

| Group | Tokens |
|---|---|
| Surfaces | `canvas`, `surface-1`, `surface-2`, `surface-3`, `surface-sunken`, `surface-inverse`, `on-inverse` |
| Ink | `ink-1`, `ink-2`, `ink-3` (all at least 4.5:1 on every surface), `ink-4` (decorative and disabled only) |
| Lines | `line-1` hairline, `line-2` structural, `line-3` control edge (at least 3:1), `line-ink` datum rule |
| Action | `action`, `action-hover`, `action-press`, `on-action`, `action-ink` (as text), `action-wash`, `ring` |
| States | for each of `positive`, `caution`, `critical`, `info`: `ink`, `mark`, `wash`, `line` (a state is never colour alone: the contract requires a glyph and a word, enforced in `ui-feedback` tests) |
| Dataviz | `viz-1..8` categorical, `viz-seq-1..7` sequential, `viz-div-neg/mid/pos`, `viz-grid`, `viz-axis` |
| Shape and depth | `radius-control/card/overlay/pill`, `elev-0..3` |
| Type, space, density | `font-sans/display/mono`, fluid steps `-2..5` plus `display-l/xl` (Utopia clamp from harness's generator), `space-3xs..3xl`, density row heights compact/default/comfortable |
| Motion and layers | `dur-fast/base/slow`, `ease-standard/emphasis`, reduced-motion contract, `z-*`, breakpoints |

Format: DTCG-flavoured JSON (`$value`, `$type`, aliases) because harness's `brandExport.ts` already proves an alias resolver with depth guard and slug-collision protection. Theme excerpt (`design/themes/core/datum.json`; values from the Datum language in evntx's `DESIGN.md`; omitted keys are solver-derived and gated):

```json
{
  "id": "datum",
  "lineage": { "repo": "evntx", "doc": "docs/DESIGN.md", "language": "Datum" },
  "personality": ["swiss precision", "warm paper", "one signal colour"],
  "modes": ["light", "dark"],
  "light": {
    "canvas": "#f7f7f4", "surface-1": "#ffffff", "ink-1": "#0e0e0d", "ink-2": "#45443f", "ink-3": "#64635c",
    "line-1": "#e4e3dd", "line-2": "#d3d2cb", "action": "#ff4f00", "on-action": "#0e0e0d",
    "positive": "#1f7a3a", "caution": "#8a5a00", "critical": "#c4182f", "info": "#2b54c8",
    "viz": ["#2f5bd9", "#b27d00", "#d54c8c", "#7d8a00", "#9b3d8a", "#2f8a2f", "#6a4bd0", "#12a086"]
  },
  "dark": {
    "canvas": "#111110", "ink-1": "#edede8", "ink-2": "#b9b8af", "ink-3": "#8f8e86", "line-1": "#252523", "line-2": "#33332f",
    "action": "#ff5a1f", "positive": "#4cc274", "caution": "#f2b53a", "critical": "#ff6b78", "info": "#7c9dff"
  },
  "shape": { "radius-control": "2px", "radius-card": "2px", "radius-overlay": "4px", "elevation": "none-in-flow" },
  "density": { "compact": 28, "default": 32, "comfortable": 40 },
  "type": { "sans": "Archivo", "mono": "IBM Plex Mono", "fontsource": ["@fontsource-variable/archivo", "@fontsource/ibm-plex-mono"] },
  "doctrine_exceptions": []
}
```

### 7.2 Theme set (14, drawn from the surveyed languages)

| Band | Theme id | Source language (lineage) | Modes | Notes |
|---|---|---|---|---|
| Core (full light and dark, contrast-gated, specimen-tested) | `datum` | evntx Datum | light, dark | Swiss precision, signal orange, density modes. Default for ops and finance tools. |
| | `paper-cobalt` | getfit Akhara | light, dark | Paper and cobalt, hand-picked slate dark, axe-tested in both themes in its source. |
| | `night-grid` | harness Night Grid and Blueprint Paper | dark default, light | Developer-tool feel, `data-motion` modes, chamfered panels kept as an optional shape set. |
| | `turf-paper` | stridez Turf and Paper | light, dark | Editorial serif display on warm paper, gold reserved for premium. |
| | `darkroom` | picasso warm OKLCH | dark default, light | Saffron flare plus teal signal for data only. |
| | `violet-night` | tcktng violet night | dark default, light | Consumer and events. Accent orange never on buttons. |
| Extra (preset bands, light mode gate mandatory) | `calm-blue` | nitksaa, edubuddy, content-machine | light plus derived dark | OKLCH neutrals, institutional calm. |
| | `warm-stone` | vep | light | Brand red, graph-paper grid, no pink or purple. |
| | `utility-warm` | gmblr | light only | Glare-proof outdoor, cobalt primary, amber only for uncertainty. |
| | `brisk` | planet-group neo-editorial | light | Hard offset shadows, 2px ink outlines. |
| | `navy-orange` | isw "brand not beige" | light | Navy, orange, paper; tricolour rule as optional ornament. |
| | `glass-night` | mrko | dark, light | Rebuilt light mode (source used `!important` remaps). Flagged expressive. |
| Marketing (stretch) | `alabaster-gold` | web-design luxury family | light | Editorial serif, tracked uppercase labels. |
| | `khadi` | web-design Mysore khadi | light | Terracotta on parchment. |

Not promoted (recorded in `design/themes/README.md`): expenseflow crimson (divergent token sets, light failures), rolo violet-on-navy (kept as the Flutter reference), clinicos slate (HSL variables never used), dd rust and gold, web-dashboard dark ops. Because a theme is about 120 lines of JSON, any of them can be authored in an hour when needed.

Choosing: `design/doctrine/choose-a-theme.md` is a table from product mode to theme (dense ops and finance to `datum`; calm institutional to `calm-blue` or `warm-stone`; consumer events to `violet-night`; editorial and sports to `turf-paper`; creative tools to `darkroom`; developer tools to `night-grid`; outdoor field use to `utility-warm`). This fills the "decision procedure" gap the design cluster named.

### 7.3 Generation pipeline (`foundry tokens build`, zero dependencies)

Input: `design/themes/*.json` in the app (owned copies). Output in `src/styles/foundry/`:

| Output | Consumer |
|---|---|
| `tokens.css` | `:root` and `[data-theme="<id>"][data-mode="light|dark"]` blocks with `color-scheme`. Two orthogonal attributes on `<html>` (`data-theme` palette, `data-mode`), plus any subtree can force a mode (evntx's `.theme-light` idea). |
| `tailwind-theme.css` | Tailwind v4 `@theme inline { --color-canvas: var(--canvas); ... }` plus `@custom-variant dark ([data-mode="dark"] &)`. This is exactly the pattern eight repos already run. |
| `tokens.json` | Resolved flat values for email (`comms-email-templates`), PDF (`doc-pdf`), OG images, PWA manifest and theme-color. |
| `tokens.dart` (`--target dart`) | `AppTokens` consts, `ThemeData light(accent)/dark(accent)` factories and a `ThemeExtension` for state and viz colours. Flutter apps copy it to `lib/theme/`. |
| `theme-boot.ts` | The 1.2 KB pre-paint inline script (storage key, default theme, `meta theme-color` sync) from tcktng's tested boot script, exported as a string for the root layout (CSP nonce aware). |
| `contrast-report.md` | Every pair, both modes, with ratio and pass or fail. Committed so reviews can read it. |
| `fonts.css` | Imports for the theme's pinned `@fontsource` packages. |

Per-tenant accent: `design-dataviz-palette` carries cohost's bisection solver and isw's role-set output; `applyAccent(hex)` sets `--action*` on a subtree with AA guaranteed, covering the "runtime per-tenant theming" gap safely for the accent only (density, radius and font are theme-level, not runtime).

### 7.4 Who gets tokens

| Consumer | How |
|---|---|
| Next.js | Template `globals.css` imports `tokens.css` and `tailwind-theme.css`; root layout inlines `theme-boot`; `design-theme-runtime` ships the provider, switcher (stridez provider semantics, tcktng accessible control) and `display-preferences` (theme, density, text size, motion with cross-tab sync). |
| Static HTML and Astro | `foundry tokens build --target css --out public/css/` then link `tokens.css`; `static-css-kit` supplies `fd-btn`, `fd-field`, `fd-table` classes over the same variables. |
| Flutter | `--target dart`, recipe `flutter-app`. Gate: golden-string test on the generated file for all themes, plus `dart analyze` when the SDK is present (not required in the default gate). |
| Email, PDF, OG | `tokens.json` via helper functions in `design-tokens-contract/src/email.ts`. |
| Per-tenant | `applyAccent`, above. |

### 7.5 Component layers

| Layer | Content | Units |
|---|---|---|
| L0 tokens | contract, themes, base CSS (a11y base layer: focus-visible, 16px inputs under 768px, reduced motion), fluid type, motion tokens | `design-tokens-contract`, `design-theme-runtime` |
| L1 primitives (Radix, cva, tailwind-merge, token utilities only) | button, field (aria wiring through context so a dev cannot forget `aria-invalid`), form controls, tones and status badges, alerts, empty states, skeletons, toast with two live regions, dialogs, sheets, popovers, menus, tabs, tooltips | `ui-scaffold` (cn that survives custom classes, link seam, a11y kit), `ui-actions-forms`, `ui-feedback`, `ui-overlays`, `ui-surfaces-nav` |
| L2 patterns | data table (TanStack) plus URL-driven filter bar, command palette and shortcuts, advanced inputs and form wizard, stat tiles and accessible charts with table twin, kanban, timeline, shell (sidebar, topbar, bottom nav, safe-area CSS), page frame | `ui-data-table`, `ui-command-palette`, `ui-forms-advanced`, `ui-dataviz-core`, `ui-dataviz-charts`, `ui-motion-kanban`, `shell-app` |
| L3 page templates | list, detail, settings, dashboard, onboarding, auth screens (enumeration-safe copy, works without JS), error, empty and forbidden pages, public portal, marketing sections | `ui-page-templates`, `shell-pages`, `shell-public` |
| L4 app templates | whole apps | `templates/*` |

### 7.6 Doctrine, lint and catalog

* **Doctrine**: `design/doctrine/DOCTRINE.md` (200 lines) merges evntx's anti-slop table and review checklist, web-design's Anti-AI-Aesthetic, getfit's brand rules and stridez's tokens-only contract. `rules.json` makes each rule checkable: `{id, rule, why, severity, check: lint|axe|e2e|review, source}`. Recorded contradictions (web-design bans Fraunces, `turf-paper` uses it; harness bans cream-plus-terracotta, `khadi` ships it) are resolved by a mechanism, not prose: a theme may declare `doctrine_exceptions: [rule-id]` with a reason, and the specimen page prints them.
* **Lint** (`design-lint`, from tcktng's scanner, harness's weighted-rule architecture and clinicos's cautionary 7,537-raw-classes): fails app code on raw hex and `rgb()` literals, Tailwind palette classes (`bg-slate-100`), arbitrary pixel font sizes outside an allowlist, and missing alt or label patterns it can see statically. It runs in `npm run verify` from the first commit.
* **Catalog** (two parts, both generated, both offline): (1) `catalog/index.html`, a self-contained module browser built from `registry.json` (search, filter by layer, track, area, status; requires graph; env table; AGENT.md excerpt; theme swatches from `tokens.json`); (2) the `kitchen-sink` app, whose component pages are generated from the `specimens.tsx` every `ui` module must ship (harness's lesson: a 2,031-line hand-written styleguide rots; a registry does not). It renders every component state in every theme and mode with a theme switcher, and doubles as the e2e axe target. `foundry catalog` builds both into `catalog/`; `npm run catalog:serve` opens it on localhost. No hosting involved.

---

## 8. App templates and recipes

### 8.1 Templates (first-class, e2e-tested)

Module lists are by unit id (Appendix A). "Core" templates are built in the core cut; `events-ticketing` is stretch.

| Template | Track | Composes (beyond the shared foundation: core-config-env, core-errors, core-observability, db-client, db-migrate, design-*, ui-scaffold, test-vitest-pglite, ops-deploy-kit, agent-docs-kit) |
|---|---|---|
| `saas` (SaaS dashboard and internal ops tool; options tenancy, auth, billing, ai) | next | sec-http-guards, sec-headers-csp, sec-rate-limit, sec-audit-log, ops-health-boot, ops-flags, ops-demo-seed, auth-password, auth-tokens, auth-throttle, auth-sessions, auth-credentials, auth-otp-magic, auth-route-wall, rbac-core, rbac-testkit, tenancy-app-scoped (or tenancy-rls), jobs-queue, jobs-scheduler, comms-email, comms-email-templates, int-kit, ui-actions-forms, ui-feedback, ui-overlays, ui-surfaces-nav, ui-data-table, ui-command-palette, ui-dataviz-core, ui-dataviz-charts, shell-app, shell-pages, ui-page-templates, admin-console, test-e2e-a11y, guard-scanners. About 55 modules after the `requires` closure. |
| `institution-os` (school, gym, club, clinic spine; `profile=generic|school|gym` are two small data packs of labels and seed rows, not code) | next | saas with `tenancy=rls`, plus db-integrity, db-concurrency, sec-consent-dsr, core-money, core-format-time, pay-invoice (invoice engine, GST, double-entry ledger), dom-workflow (state machine, approval chain, intake queue), dom-membership-booking (membership lifecycle, booking, waitlist, stock ledger, pricing quote), data-csv-safe, data-csv-import, comms-notify, storage-driver, ui-forms-advanced. About 70 modules after the closure. |
| `events-ticketing` (stretch) | next | saas plus pay-gateway (Razorpay, three-path idempotent fulfilment), int-webhooks, dom-events-inventory (reservable inventory with lock order, QR encoder), offline-queue (door scan queue), storage-uploads, shell-public, doc-pdf for tickets. |
| `marketing-site` (output `static` or `server`) | next | seo-core (JSON-LD serialiser, site identity and legal pages, sitemap, robots with named AI crawlers, OG assets), content-blog-markdown, shell-public (marketing shell, sections, public portal), ui-forms-advanced (public form kit with honeypot and no-JS path, consent notice), sec-http-guards, sec-rate-limit, sec-headers-csp; optional i18n-core, seo-static, copy-lint. |
| `py-api` | python | py-config-boot (safe-boot preflight, truthful health), py-http-security (headers, CSRF and hashed sessions, throttle), py-redaction-logging (JSON logs, SSRF guard), py-data-sqlite (additive migrations, WAL), py-testkit (fake-network harness), py-docker-deploy; optional py-backup, py-llm-kit, py-supervised-loops. |
| `telegram-bot` | python | py-telegram (bot library, notifier, fail-closed allow-list and request/approve access), py-supervised-loops, py-config-boot, py-redaction-logging, py-data-sqlite, py-testkit, py-docker-deploy (Docker, systemd, Railway); optional py-llm-kit. |
| `kitchen-sink` (internal) | next | Every ts-next UI and design module plus all 14 themes. It is the catalog's specimen app and the e2e target. |

Template options replace what would otherwise be five separate templates (internal ops tool, SaaS, club app, billing variants); one template with four options is one e2e matrix and one thing to maintain. Options backed by a stretch unit (`billing=stripe|razorpay`, `ai=llm`) are hidden by the CLI until that unit is `verified` in `registry.json`, so a half-built core never exposes a broken option. The `themes.allowed` list is likewise filtered to the theme bands actually present.

### 8.2 Recipes (documents, no code, 150 lines max)

Each recipe has: fits when, compose (template plus options plus extra module ids), a domain sketch (tables and workflows), pitfalls with source paths, what it does not cover, and the **promotion rule**: when a second app needs the same domain code, extract it as a module (`foundry new-module`) instead of copying it a second time. This keeps scope small without losing the knowledge.

| Recipe | Lineage | Composes |
|---|---|---|
| `content-engine` | content-machine | `py-api` plus py-llm-kit, py-supervised-loops, py-backup; plan, approve, publish with the exactly-once send claim and UNCONFIRMED state; social providers are listed as backlog |
| `school-os` | edubuddy, vep | `institution-os --profile school`; household and guardian model; DPDP consent workflows |
| `gym-club-membership` | getfit, isw club | `institution-os --profile gym` |
| `clinic-management` | clinicos | reference only: defects (slot and stock races, fake seeded reviews, no overlay roles) are listed instead of copied |
| `agency-ops` | cc, mrko, web-dashboard | `saas` plus dom-crm-tasks, client approval portal |
| `rental-host-ops` | cohost | `saas` plus booking and pricing from dom-membership-booking, iCal sync noted as backlog |
| `conference-ops`, `event-agency-finance` | isw, evntx | `institution-os` plus pay-invoice reversal rows; signed rulesets and GST/TDS rulepacks named as backlog |
| `legal-matters` | legalflow | `telegram-bot` plus `py-api` plus assignment-scoped access |
| `city-portal-factory`, `astro-static-seo-site` | planet-group, web-design | data-pack driven static sites using `foundry tokens build`, `seo-static`, `static-css-kit` |
| `telegram-expense-approvals` | expenseflow | `telegram-bot` plus approval-chain port; lists the bypass and XSS defects not to copy |
| `monorepo-web-worker` | isw, evntx, vep | any template with `--dest packages/foundry/src` and a worker app |
| `flutter-app` | rolo | token export plus Riverpod, go_router and Drift conventions, with the defects to delete |
| `electron-desktop` | harness | secure-shell checklist and smoke test recipe |

---

## 9. Quality bar and mechanical verification

### 9.1 What every module must pass (`foundry verify <id>`, in this order, fail-fast with a receipt)

| Gate | Check |
|---|---|
| G1 Contract | Manifest validates against `module.schema.json`; required files present; README and AGENT.md headings and line caps; README usage snippet equals `examples/usage.ts`. |
| G2 Layering | Arch rules of section 3.4 (picasso-style source-reading tests, with sanity counts so a test cannot pass vacuously, and companion tests that check the checks). |
| G3 Env parity | Every variable read in `env.ts` is in the manifest and vice versa; no `process.env` elsewhere; no default for any secret. |
| G4 Lessons | Every `lessons[].test` exists by name in the named file. |
| G5 Typecheck | `tsc --noEmit` strict with `noUncheckedIndexedAccess` against the module plus its requires closure (python: `ruff check` and `ruff format --check`). |
| G6 Tests | Vitest (python: pytest) offline and deterministic. A global guard makes any non-localhost `fetch` or socket a test failure (content-machine's four-layer network guard, ported to Node). Public API coverage (3.4 rule 7) and a line-coverage floor of 80% for managed modules. |
| G7 DB parity | If the module owns tables: PGlite database built from its SQL matches `schema.ts`; migration checksums are stable. Real-Postgres suites (RLS, advisory locks) run when `FOUNDRY_PG` points at a server and otherwise mark the module `verified-partial` (never a silent pass). Postgres 16 binaries exist on the build machine, so `test-vitest-pglite` also ships a throwaway `initdb` cluster helper. |
| G8 Sandbox copy-in | The module and its closure are copied to a temp directory with the real `src/foundry/` layout and G5 plus G6 run there. This proves independence and catches imports that escape the closure. |
| G9 Hygiene scan | Secret patterns (reports path, line and kind, never the value), PII patterns, and the brand and domain denylist (repo names, product names, client and city names, hostnames and chat ids found in `secrets-report.md`). Allowed only in manifest `sources`, theme `lineage` and `docs/`. Placeholder-only `.env.example` values. |
| G10 Size | Source lines within `size_budget`. |
| G11 UI extras (layer=ui) | `specimens.tsx` covers every exported component; axe (jsdom) passes for every specimen state; keyboard path tests for overlays; token usage lint passes. |
| G12 Smoke | `examples/usage.ts` runs, or the module's `smoke` test passes. |

`foundry verify --changed` hashes the module, its closure, the toolchain and `pins.json` and skips unchanged modules (receipts in `.verify/`). `foundry verify --all` is the release gate and it never stops at the first failing module: it runs everything, retries a failure once, and reports pass, fail or flaky (isw's `verify-all.sh` semantics, which is how CI-less repos stayed safe). `registry.json` records the last verify hash per module, so the catalog and `foundry add` can show whether a module is verified at the current content.

Enforcement without hosted CI: the gate is local and mechanical; a pre-commit hook runs `foundry verify --changed --fast` (G1, G2, G3, G4, G9) and a GitHub Actions workflow template exists but nothing depends on it (two surveyed repos lost hosted CI to billing failures for weeks).

Foundry's own tests: `tests/cli/` covers the CLI with fixture modules (resolver cycles and conflicts, lock and hash drift, managed versus owned sync, three-way merge conflict path, `wire` idempotence, `remove` safety, `propose` patches).

### 9.2 End-to-end test of a generated sample app (`tests/e2e/`, the `e2e-generated-apps` unit)

For each template, on a fresh temp directory with no network after `npm ci`:

1. `foundry new` with default options and again with each option value in a small matrix.
2. `npm ci` against the template's committed lockfile (refreshed only when pins change).
3. `foundry doctor` clean; `foundry wire --check` clean; `foundry env --check` clean.
4. `tsc --noEmit`; `vitest run` (app tests plus every copied module's tests).
5. `next build` (or `uvicorn` import check for python); fail on any warning from the arch and token lints.
6. Start the app on PGlite with the guarded demo seed. Playwright: public pages return 200; login flow works for each `auth` option (the OTP is read from the dev mail sink, and the test asserts that no fixed code works); an unauthorised request to every route in the route table is denied (default-deny walk, from web-dashboard's route-walk test); CSP header present with a nonce; `/api/health` is truthful; no console errors; all non-localhost requests are aborted and counted as failures.
7. axe on the template's main routes across theme x mode (`datum` and `calm-blue` x light and dark), plus the contrast report check.
8. Python templates: venv, `pip install` from pins, `pytest`, start the service, hit `/health`; the bot runs its loop against a fake Telegram server, receives an update from a non-allow-listed user (expects silence) and from an allowed user (expects the reply).

Two more drivers guard the architecture itself:

* **Install-all**: generate `kitchen-sink`, add every ts-next module, run wire, tsc and `next build`. This is the conflict gate (route collisions, prefix collisions, env spec clashes, pin conflicts) and means stretch modules that no template pulls still get composed and typechecked.
* **Upgrade rehearsal**: generate `saas`, bump a managed module's patch in a temp copy of Foundry (including a new migration), run `foundry status` (must report it), `foundry sync`, rebuild and rerun the smoke. Then edit an owned file, change the same file upstream, and assert the three-way merge result and the conflict exit code. This tests section 5 on every run instead of trusting it.

### 9.3 What verification honestly does not prove

Provider drivers (email, WhatsApp, Razorpay, Stripe, Telegram) are verified against fakes and recorded fixtures with signature test vectors (RFC vectors for any hand-rolled crypto), and are marked `verified-offline` in the registry until someone runs the live checklist in the module README. No cluster author ran a driver against a live key; Foundry does not pretend otherwise.

---

## 10. How a future Claude Code session discovers and uses Foundry

1. **One entry document**: `FOUNDRY.md`, at most 150 lines, hand-written, never contains the catalog. It has: what Foundry is (5 lines); the six daily commands; a decision table "I want to build X, start from template Y"; module picking rules (prefer a template, add only what the template lacks, read only `AGENT.md` of modules you touch); the 12 conventions every app obeys (tokens only, `foundry.lock.json` is truth, managed modules are never edited, one `env.ts` per module, hand-written SQL migrations, default-deny routes, and so on); where to look next (`CATALOG.md`, `design/doctrine/`, `recipes/`); and "if a capability is missing, build it in Foundry first (`foundry new-module`), then add it".
2. **A skill** at `.claude/skills/foundry/SKILL.md` (about 40 lines): triggered by "new app", "scaffold", "add auth/billing/email", "design system", "theme", "upgrade foundry". It says: run `node <FOUNDRY_HOME>/bin/foundry.mjs search ...`, read `FOUNDRY.md`, then `new` or `add`. `foundry install-skill --user` copies it to `~/.claude/skills/foundry/` with `FOUNDRY_HOME` baked in, so a session in an empty directory finds it with no prior context. It also prints, and does not apply, a one-line suggestion for the user's own `CLAUDE.md`. Installing into `~/.claude` is opt-in because it changes user-level configuration.
3. **Slash commands** (`.claude/commands/`): `/foundry-new`, `/foundry-add`, `/foundry-status`, `/foundry-upgrade`, each a short prompt wrapper around the CLI so Nikhil can type intent instead of flags.
4. **The generated app's own `CLAUDE.md`** (written by `foundry new`, kept current by `foundry wire`): stack, exact commands, a table of installed modules with the path of each `AGENT.md`, the ten rules, the Foundry location, and the upgrade procedure. A session inside an app never needs to open the Foundry repo to do routine work.
5. **Search instead of reading**: `foundry search` and `foundry show` return one-liners and one `AGENT.md`; `CATALOG.md` is about 140 lines (one per module) and `catalog/index.html` is the visual browser.
6. **No ambient permissions**: the skill and CLAUDE.md templates contain no blanket "run everything without asking" line (a defect recorded in the dev-process cluster) and no hard-coded commit trailer or session URL; trailer text is a parameter.

**Builder protocol** for sessions working on Foundry itself (`CLAUDE.md` in the repo, 10 lines): one agent owns one `modules/<id>/`; start with `foundry new-module`; read the cluster candidate JSON for the ids listed in the plan unit; only touch your own directory plus `pins.json` (append a line) ; run `foundry verify <id>` until green; never edit generated files; write deviations to `modules/<id>/NOTES.md`; fix one lesson per test; finish by running `foundry index`.

---

## 11. Build plan shape

### 11.1 From 521 candidates to 132 units

The clusters produced 521 unique candidate ids with inflated priorities, so units are consolidations. Rules used: merge candidates that always change together (the six small guards `input-guards`, `request-input-guards`, `client-ip-trusted-proxy`, `auth-request-guards`, `safe-redirect`, `cron-endpoint-guard` become one `sec-http-guards`); keep large independent capabilities separate (`jobs-queue`, `storage-driver`, `tenancy-rls`, `sec-ssrf-fetch`); cap a unit at 2,500 source lines. Coverage:

| | Total | In units | Core units | Not built |
|---|---|---|---|---|
| P0 | 82 | 82 | 82 | 0 |
| P1 | 273 | 250 | 183 | 23 (Appendix C) |
| P2 | 166 | 27 (incl. recipes) | n/a | 139 |

By layer: platform 70, ui 19, tooling 15, design 10, template 7, foundation 6, process 5. By track: node 77, ts-next 22, cross 20, python 12, static 1. By size: L 52, M 78, S 2 (merging produced few small units on purpose). Appendix A lists every unit with the candidate ids it absorbs, so the spec author can build `BUILD-PLAN.json` from it (`dest` is the Primary dest column: `modules/<id>`, `templates/<id>`, `design/themes/<band>`, `recipes/<group>` or a `tools/` directory).

### 11.2 Tiers

| Tier | Units | Content | Notes |
|---|---|---|---|
| **A foundations** | 18 | foundry-cli-core, foundry-cli-lifecycle, module-verify, guard-scanners, toolchain-root; design-color-science, design-tokens-contract, design-theme-runtime; core-config-env, core-errors, core-observability, core-ids-utils, core-format-time, core-money; db-client, db-migrate; ui-scaffold; agent-docs-kit | Serial start: A0 is toolchain-root, then foundry-cli-core and module-verify's manifest schema and `new-module` skeleton (half a day of contract freeze), so builders can start. The remaining A units run in parallel with B units that depend only on already-landed A units. |
| **B modules** | 98 (68 core, 30 stretch) | Parallel, ordered by `depends_on` into about five waves: B1 (depends only on A): sec-*, auth-password, auth-tokens, themes-core, ui-actions-forms, py-config-boot, py-redaction-logging; B2: auth-sessions, auth-throttle, rbac-core, jobs-queue, ui-feedback, ui-overlays; B3: auth-credentials, auth-route-wall, tenancy-*, admin-console, shell-app, ui-data-table; B4: shell-pages, ui-page-templates, comms-*, pay-*, dom-*; B5: test-e2e-a11y, ops-deploy-kit and the python deploy kit | Each unit is one directory, one builder, verified by `foundry verify <id>` alone. No two units touch the same file. |
| **C templates and integration** | 16 | app-saas, app-institution-os, app-marketing-site, app-py-api, app-telegram-bot, app-kitchen-sink, app-events-ticketing (stretch); catalog-site, e2e-generated-apps, upgrade-rehearsal, claude-skill-commands, three recipe units (15 recipes), process-templates (ADR kit, PRD pack, SOP and runbook templates, parallel-agent playbook, audit protocol), final-scan-and-docs (hygiene sweep, FOUNDRY.md, CATALOG.md) | C depends on B being green; app templates are the integration tests of everything below them. |

### 11.3 Cut line

Core (101 units, about 120 agent-days) is what the six first-class templates and the design system need. Stretch (31 units) is built only after core is green, in this order of expected value: pay-stripe, pay-gateway (its dependency int-webhooks is already core), app-events-ticketing, ai-cost-controls, ai-guardrails-eval, auth-mfa-totp, auth-api-keys, comms-whatsapp, doc-pdf, storage-uploads, seo-static, i18n-core, shell-pwa, themes-extra and themes-marketing, jobs-outbox, offline-queue, realtime-events, search-pg, dom-events-inventory, dom-crm-tasks, ops-observability, ops-backup-pg, sec-envelope-encryption, net-polite-scraper, static-css-kit, ui-motion-kanban, copy-lint, design-fonts-assets, py-llm-kit, py-backup. Each stretch module still meets the same G1 to G12 bar and is exercised by the install-all driver.

### 11.4 Deliberately NOT built (162 candidates)

* **Not built at all** (dropped with reason, section 6): Prisma kit, Auth.js integration, BullMQ queue, Redis limiter store beyond the `ThrottleStore` port, Tailwind v3 preset, Vite SPA runtime kit, Express and static-server hardening kits, Node Telegram bot, WordPress and Shopify, vanilla app shell, schema-validation kit (zod is the choice), headless overlays (Radix is the choice).
* **Backlog, built when a second app needs them (promotion rule)**: passkeys, operator identity with break-glass, tenant console, API operation registry, MCP client and server, agent runtime kit, prompt kit, BM25 and vector retrieval, search ladder and text fold, web push, wallet passes, SMS beyond the WhatsApp-adjacent gateway, e-sign, payouts, recurring mandates, TDS and GST rulepacks beyond the GST engine, signed rulesets, versioned documents, entity resolution and merge review, seat layout and seat map, waitlist offers, scanner UI, ingestion pipeline, Google Workspace clients, Notion and iCal sync, referral rules, review and reputation, KB, inbox, lead scoring, directory and marketplace UIs, calendars, lightbox, carousel, social providers (LinkedIn, X, Meta, YouTube, Postiz), social metrics and quota budgets, forecasting, outcome learning, report decks, site monitoring, self-healing integrity checks, spec-driven and evidence-claims lint, design personalities, media build pipeline.
* **Recipe or reference only**: Flutter widgets, screens, offline sync and dataviz (token export is built), Electron shell and installer CI, Astro multi-tenant site template, all vertical starters (they are recipes composed from modules).

### 11.5 Main risks and mitigations

| Risk | Mitigation |
|---|---|
| **Extraction fidelity at scale**: 132 units from code with different import styles, large single files (content-machine `lib_publish` is 4,455 lines, `lib_oauth` 1,887, nitksaa imports 1,342, stridez fanout 929) | Size budget forces splits; the sibling-relative rule matches the style stridez already uses (`../errors`, `../db/client`); G8 sandbox copy-in catches escaped imports; adversarial verifier pass over a sample of modules before Tier C. |
| **The CLI is a single point of failure** (a resolver or merge bug damages apps) | Zero dependencies, about 1,500 lines, fixture-driven tests, `--dry-run` everywhere, never deletes user files, upgrade rehearsal runs on every release. |
| **Copy-in drift** | Managed mode, `status --ci`, `fleet status`, advisories, `propose`. The honest residual: owned UI modules will diverge and need manual accepts. |
| **App size and reading cost** (about 48 modules, tens of thousands of lines in `src/foundry` for a SaaS app, plus tests) | Agents read `AGENT.md` only; `--no-tests` flag; `doctor` warns on unused modules; budgets per module. |
| **Pin drift and upstream churn** (Next 16, React, Tailwind, Drizzle move monthly) | One `pins.json`, exact versions, template lockfiles, kitchen-sink and template e2e as the pin-bump test; bumps are explicit units of work, never ambient. |
| **Unverifiable integrations** (no driver was ever run live) | Fakes and fixtures, `verified-offline` status shown in catalog, live checklist per module; fail-closed defaults (webhooks reject when the secret is unset, allow-lists deny when empty). |
| **Real-Postgres coverage** (RLS, advisory locks, SKIP LOCKED) cannot run in PGlite | `FOUNDRY_PG` throwaway cluster helper using `initdb` and `pg_ctl` (binaries present at `/usr/lib/postgresql/16/bin`); modules that could not be verified there are `verified-partial` and the `tenancy=rls` option is hidden unless `tenancy-rls` is fully verified. |
| **Type stripping and extension-less imports** differ between Vitest, tsc and Next bundlers | Decision: Vitest everywhere with extension-less imports (matches existing source); spike in A0 proves a copied module imports cleanly in Next, Vitest and tsc before B starts. |
| **Python track is thinner and slower to polish** | Kept to 10 modules and 2 templates; namespace-package layout proven in A0 with one module; no Python-specific tooling beyond ruff and pytest. |
| **Scope creep** (522 candidates, 82 of them P0) | The cut line, the promotion rule, and the not-built list in this document are the scope contract. A builder who wants more writes it to `NOTES.md`. |
| **Hygiene regressions** (default credentials, PII stores, client names, session URLs in trailers) | G9 on every module, the final-scan unit across the whole repo, `CHANGE_ME_*` plus production boot refusal, and the specific bans listed in Appendix B. |

### 11.6 Where this proposal is deliberately weak (so the spec author can graft)

* It is stack-first: **archetype-level starters beyond the six templates are recipes**, so a proposal that makes vertical starters first-class (events, school OS, content engine as runnable apps) will beat it on "pick an archetype" ergonomics. Graft candidate: promote `school-os` and `content-engine` recipes to templates after core is green.
* Manifests are rich but **machine-readable semantics for agents** (capability graphs, per-export docs) stop at `provides`, `requires` and `AGENT.md`; a richer agent API could be added to the registry without changing modules.
* The catalog is a static module browser plus specimens, not an interactive playground.
* Flutter and Electron get no runnable code.

---

## Appendix A: unit list (input for BUILD-PLAN.json)

One row per unit (132 rows; 101 core, 31 stretch). Columns: unit id; layer and track (same enums as `tools/check_build_plan.py`); effort (S under half a day, M about a day, L a long day with a pre-declared split seam); cut (`core` or `stretch`, section 11.3); primary destination (the single directory the unit owns, unique across the plan; units also generate files into shared places such as `registry.json` only through the CLI); and the cluster candidate ids it absorbs. Recipe units absorb the vertical, Flutter, Electron and Astro candidates as documents. Rows marked "(new glue, no cluster source)" are Foundry-native (the CLI lifecycle, catalog, e2e drivers). Tier means build order: B units depend only on A and on earlier B waves, C units depend on B being green. Python modules put code under `foundry_kit/<name>/` inside their directory (section 3.6).

### Tier A (kernel, toolchain, design contract) (18)

| Unit | Layer | Track | Eff | Cut | Primary dest | Absorbs (cluster candidate ids) |
|---|---|---|---|---|---|---|
| `foundry-cli-core` | tooling | cross | L | core | `tools/cli` | node-cli-conventions |
| `foundry-cli-lifecycle` | tooling | cross | L | core | `tools/lifecycle` | (new glue, no cluster source) |
| `module-verify` | tooling | cross | L | core | `tools/gates` | arch-rules-enforcer, test-source-invariants, verify-all-gate, release-gate-runner, repo-integrity-check |
| `guard-scanners` | tooling | cross | M | core | `tools/scanners` | ci-guard-scanners, requirements-trace |
| `toolchain-root` | tooling | cross | M | core | `tools/toolchain` | monorepo-ts-baseline, pytest-ruff-dualdb-baseline |
| `design-color-science` | design | node | M | core | `modules/design-color-science` | color-science, palette-solver |
| `design-tokens-contract` | design | node | L | core | `modules/design-tokens-contract` | tokens-core, tokens-build, contrast-gate, type-system, motion-tokens, surface-elevation |
| `design-theme-runtime` | design | ts-next | M | core | `modules/design-theme-runtime` | theme-runtime, theme-switcher, display-preferences, base-css |
| `core-config-env` | foundation | node | M | core | `modules/core-config-env` | config-env, secret-resolver |
| `core-errors` | foundation | node | S | core | `modules/core-errors` | error-model |
| `core-observability` | foundation | node | M | core | `modules/core-observability` | request-context, structured-logging, secret-redaction |
| `core-ids-utils` | foundation | node | M | core | `modules/core-ids-utils` | ids-ulid-prefixed, core-utils, retry-backoff, ports-adapters-di, cache-kit |
| `core-format-time` | foundation | node | M | core | `modules/core-format-time` | format-locale, date-tz-kit, india-identifiers |
| `core-money` | foundation | node | M | core | `modules/core-money` | money-core |
| `db-client` | platform | node | M | core | `modules/db-client` | db-client-postgres, drizzle-schema-helpers, data-layer-conventions |
| `db-migrate` | platform | node | M | core | `modules/db-migrate` | db-migrate-runner, db-ops-guards |
| `ui-scaffold` | ui | ts-next | M | core | `modules/ui-scaffold` | ui-package-scaffold, class-merge-cn, ui-a11y-kit |
| `agent-docs-kit` | process | cross | M | core | `modules/agent-docs-kit` | agent-rules-file, project-memory-protocol, architecture-contract-template, claude-config-kit |

### Tier B: security, ops, quality, database (17)

| Unit | Layer | Track | Eff | Cut | Primary dest | Absorbs (cluster candidate ids) |
|---|---|---|---|---|---|---|
| `sec-http-guards` | platform | node | M | core | `modules/sec-http-guards` | input-guards, request-input-guards, client-ip-trusted-proxy, auth-request-guards, safe-redirect, cron-endpoint-guard |
| `sec-headers-csp` | platform | node | M | core | `modules/sec-headers-csp` | security-headers-csp |
| `sec-rate-limit` | platform | node | M | core | `modules/sec-rate-limit` | rate-limit-core, rate-limit-redis-lockout |
| `sec-ssrf-fetch` | platform | node | L | core | `modules/sec-ssrf-fetch` | ssrf-safe-fetch |
| `sec-envelope-encryption` | platform | node | M | stretch | `modules/sec-envelope-encryption` | envelope-encryption, credential-vault-byok |
| `sec-audit-log` | platform | node | M | core | `modules/sec-audit-log` | audit-log, audit-hash-chain |
| `sec-consent-dsr` | platform | node | M | core | `modules/sec-consent-dsr` | consent-ledger, dsr-export-erasure, consent-precedence-rules |
| `ops-health-boot` | platform | node | M | core | `modules/ops-health-boot` | health-checks, boot-guard-readiness |
| `ops-observability` | platform | node | M | stretch | `modules/ops-observability` | observability-tracing-sentry |
| `ops-flags` | platform | node | M | core | `modules/ops-flags` | feature-flags-settings, kill-switch-flags |
| `ops-demo-seed` | platform | node | M | core | `modules/ops-demo-seed` | demo-mode-seed-guard, seeded-data-rng |
| `ops-backup-pg` | platform | node | M | stretch | `modules/ops-backup-pg` | backup-postgres-node |
| `db-integrity` | platform | node | M | core | `modules/db-integrity` | db-integrity-triggers, db-soft-delete-recycle-bin, db-least-privilege-role |
| `db-concurrency` | platform | node | M | core | `modules/db-concurrency` | pg-concurrency-toolkit, optimistic-concurrency, db-document-numbering |
| `test-vitest-pglite` | tooling | node | M | core | `modules/test-vitest-pglite` | vitest-pglite-kit, test-kit-node |
| `test-e2e-a11y` | tooling | ts-next | L | core | `modules/test-e2e-a11y` | e2e-playwright-kit, a11y-gate, quality-budget-gates |
| `ops-deploy-kit` | tooling | node | L | core | `modules/ops-deploy-kit` | docker-kit-node, railway-deploy-kit, ci-github-actions, deploy-vercel-static-hosts |

### Tier B: identity and access (13)

| Unit | Layer | Track | Eff | Cut | Primary dest | Absorbs (cluster candidate ids) |
|---|---|---|---|---|---|---|
| `auth-password` | platform | node | S | core | `modules/auth-password` | auth-password-hashing |
| `auth-tokens` | platform | node | M | core | `modules/auth-tokens` | auth-tokens-signed, signed-links-cron-auth |
| `auth-throttle` | platform | node | M | core | `modules/auth-throttle` | auth-login-throttle |
| `auth-sessions` | platform | node | M | core | `modules/auth-sessions` | auth-sessions |
| `auth-credentials` | platform | node | M | core | `modules/auth-credentials` | auth-credential-lifecycle, auth-bootstrap |
| `auth-otp-magic` | platform | node | M | core | `modules/auth-otp-magic` | auth-otp-signin, auth-magic-link |
| `auth-mfa-totp` | platform | node | M | stretch | `modules/auth-mfa-totp` | auth-mfa-totp |
| `auth-api-keys` | platform | node | M | stretch | `modules/auth-api-keys` | auth-api-keys, auth-access-links |
| `auth-route-wall` | platform | ts-next | M | core | `modules/auth-route-wall` | auth-route-wall, auth-single-operator-gate |
| `rbac-core` | platform | node | L | core | `modules/rbac-core` | rbac-core, rbac-action-guards, rbac-custom-roles-grants |
| `rbac-testkit` | platform | node | M | core | `modules/rbac-testkit` | authz-testkit, rbac-ui-gates |
| `tenancy-rls` | platform | node | L | core | `modules/tenancy-rls` | tenancy-rls-postgres, tenancy-isolation-guard, pg-rls-policy-kit, test-rls-golden-acceptance |
| `tenancy-app-scoped` | platform | node | M | core | `modules/tenancy-app-scoped` | tenancy-app-scoped, tenancy-membership-invites, entitlements-plans |

### Tier B: data, jobs, storage (10)

| Unit | Layer | Track | Eff | Cut | Primary dest | Absorbs (cluster candidate ids) |
|---|---|---|---|---|---|---|
| `jobs-queue` | platform | node | L | core | `modules/jobs-queue` | jobs-queue, job-runs-ledger |
| `jobs-scheduler` | platform | node | M | core | `modules/jobs-scheduler` | scheduler-core, cron-http-tick |
| `jobs-outbox` | platform | node | M | stretch | `modules/jobs-outbox` | outbox-core, exactly-once-send-claim, due-item-dispatch, job-batch-fairness |
| `storage-driver` | platform | node | L | core | `modules/storage-driver` | storage-driver, storage-file-route |
| `storage-uploads` | platform | node | M | stretch | `modules/storage-uploads` | upload-validate-sniff, image-variants-sharp |
| `realtime-events` | platform | node | M | stretch | `modules/realtime-events` | sse-event-stream, polling-etag-hook, typed-event-bus |
| `offline-queue` | platform | node | M | stretch | `modules/offline-queue` | offline-write-queue, offline-scan-queue |
| `search-pg` | platform | node | M | stretch | `modules/search-pg` | search-pg-trgm-fts, list-filter-state, search-endpoint-registry |
| `data-csv-safe` | platform | node | M | core | `modules/data-csv-safe` | csv-safe, csv-import-export |
| `data-csv-import` | platform | node | L | core | `modules/data-csv-import` | csv-import-engine, csv-decode-resumable-import, csv-import-wizard-ui |

### Tier B: integrations, comms, money (11)

| Unit | Layer | Track | Eff | Cut | Primary dest | Absorbs (cluster candidate ids) |
|---|---|---|---|---|---|---|
| `int-kit` | platform | node | M | core | `modules/int-kit` | integration-kit, idempotency-store, api-client-actions |
| `int-webhooks` | platform | node | M | core | `modules/int-webhooks` | webhook-inbound, webhook-outbound |
| `comms-email` | platform | node | L | core | `modules/comms-email` | email-sender, email-bulk-guardrails, email-deliverability, outbound-send-policy |
| `comms-email-templates` | platform | node | M | core | `modules/comms-email-templates` | email-templates |
| `comms-notify` | platform | node | L | core | `modules/comms-notify` | notification-dispatcher, in-app-notifications, alert-gating |
| `comms-whatsapp` | platform | node | L | stretch | `modules/comms-whatsapp` | whatsapp-cloud, sms-gateway |
| `pay-gateway` | platform | node | L | stretch | `modules/pay-gateway` | payment-gateway-core, razorpay-client, payment-fulfilment-idempotent |
| `pay-stripe` | platform | node | L | stretch | `modules/pay-stripe` | stripe-billing-engine, billing-entitlements-lifecycle, usage-metering-wallet |
| `pay-invoice` | platform | node | L | core | `modules/pay-invoice` | invoice-engine, gst-tax-engine, ledger-double-entry |
| `doc-pdf` | platform | node | L | stretch | `modules/doc-pdf` | pdf-render-chromium, pdf-lib-documents, print-css-pagination-kit, zip-writer |
| `net-polite-scraper` | platform | node | M | stretch | `modules/net-polite-scraper` | polite-scraper, source-rights-register |

### Tier B: ai, content, seo, i18n (8)

| Unit | Layer | Track | Eff | Cut | Primary dest | Absorbs (cluster candidate ids) |
|---|---|---|---|---|---|---|
| `ai-gateway` | platform | node | L | core | `modules/ai-gateway` | llm-gateway, llm-drivers, llm-structured-output |
| `ai-cost-controls` | platform | node | M | stretch | `modules/ai-cost-controls` | llm-pricing, llm-usage-ledger, ai-controls |
| `ai-guardrails-eval` | platform | node | L | stretch | `modules/ai-guardrails-eval` | llm-guardrails, ai-fact-grounding, ai-eval-harness, eval-harness, ai-review-queue, ai-feature-doctrine |
| `seo-core` | platform | node | L | core | `modules/seo-core` | seo-jsonld, site-identity, seo-next-kit, og-brand-assets, legal-pages-kit |
| `seo-static` | platform | node | L | stretch | `modules/seo-static` | seo-static-site-kit, seo-html-parsers, seo-audit, seo-html-audit-gate |
| `content-blog-markdown` | platform | node | M | core | `modules/content-blog-markdown` | blog-engine, markdown-lite-renderer, ui-markdown-lite, copy-registry |
| `i18n-core` | platform | node | M | stretch | `modules/i18n-core` | i18n-core |
| `copy-lint` | platform | node | M | stretch | `modules/copy-lint` | copy-lint |

### Tier B: domain kits (4)

| Unit | Layer | Track | Eff | Cut | Primary dest | Absorbs (cluster candidate ids) |
|---|---|---|---|---|---|---|
| `dom-workflow` | platform | node | L | core | `modules/dom-workflow` | workflow-state-machine, approval-chain, rule-checks-with-override, intake-review-queue |
| `dom-membership-booking` | platform | node | L | core | `modules/dom-membership-booking` | membership-lifecycle, booking-core, capacity-booking-waitlist, stock-ledger, pricing-rules-quote |
| `dom-crm-tasks` | platform | node | L | stretch | `modules/dom-crm-tasks` | crm-pipeline-core, task-core, client-approval-portal, recurring-checklist |
| `dom-events-inventory` | platform | node | L | stretch | `modules/dom-events-inventory` | vertical-events-ticketing, reservable-inventory-core, qr-svg-encoder |

### Tier B: design (7)

| Unit | Layer | Track | Eff | Cut | Primary dest | Absorbs (cluster candidate ids) |
|---|---|---|---|---|---|---|
| `design-dataviz-palette` | design | ts-next | M | core | `modules/design-dataviz-palette` | dataviz-palette, chart-palette-tokens, tone-variants, tenant-accent |
| `design-lint` | design | node | M | core | `modules/design-lint` | design-lint, ui-guard-tests, design-specimen |
| `design-fonts-assets` | design | node | M | stretch | `modules/design-fonts-assets` | font-pipeline, brand-assets-kit |
| `design-doctrine` | design | node | M | core | `design/doctrine` | design-doctrine, design-doc-and-brief-templates, ui-conventions-contract, shell-conventions-and-lint |
| `themes-core` | design | node | L | core | `design/themes/core` | theme-presets-app |
| `themes-extra` | design | node | M | stretch | `design/themes/extra` | theme-presets-expressive |
| `themes-marketing` | design | node | M | stretch | `design/themes/marketing` | theme-presets-marketing |

### Tier B: ui and shells (18)

| Unit | Layer | Track | Eff | Cut | Primary dest | Absorbs (cluster candidate ids) |
|---|---|---|---|---|---|---|
| `ui-actions-forms` | ui | ts-next | L | core | `modules/ui-actions-forms` | ui-button, ui-form-field, ui-form-controls, ui-form-rhf-zod, server-action-result-contract |
| `ui-feedback` | ui | ts-next | L | core | `modules/ui-feedback` | ui-status-tones, ui-feedback-states, ui-toast, page-skeleton-kit, ui-query-state-freshness, status-banners |
| `ui-overlays` | ui | ts-next | M | core | `modules/ui-overlays` | ui-overlays, ui-confirm-consequence-dialogs, ui-small-utilities |
| `ui-surfaces-nav` | ui | ts-next | M | core | `modules/ui-surfaces-nav` | ui-surface-layout, ui-avatar-icons-brand, ui-navigation-tabs, ui-navigation-structure, ui-timeline-history |
| `ui-data-table` | ui | ts-next | L | core | `modules/ui-data-table` | ui-table-primitives, ui-data-table, ui-filter-bar |
| `ui-command-palette` | ui | ts-next | M | core | `modules/ui-command-palette` | ui-command-palette-core, ui-command-palette, ui-keyboard-shortcuts, shell-keyboard-layer |
| `ui-forms-advanced` | ui | ts-next | L | core | `modules/ui-forms-advanced` | ui-specialised-inputs, ui-date-time-pickers, ui-form-wizard, public-form-kit, public-intake-endpoint, consent-and-cookie-ui, consent-attribution |
| `ui-dataviz-core` | ui | ts-next | L | core | `modules/ui-dataviz-core` | dataviz-math, chart-frame, stat-tile, ui-stat-metric, ui-money-display, ui-chart-kit-a11y |
| `ui-dataviz-charts` | ui | ts-next | L | core | `modules/ui-dataviz-charts` | chart-line-area, chart-bars, chart-micro-meters, metric-registry, report-page-kit, csv-export |
| `ui-motion-kanban` | ui | ts-next | M | stretch | `modules/ui-motion-kanban` | ui-motion-primitives, ui-kanban-dnd, kanban-board-optimistic |
| `shell-app` | ui | ts-next | L | core | `modules/shell-app` | nav-registry, app-shell-dashboard, ui-app-shell-sidebar, shell-topbar-kit, mobile-bottom-nav, safe-area-viewport-css |
| `shell-pages` | ui | ts-next | L | core | `modules/shell-pages` | page-frame-primitives, route-state-pages, auth-screens-kit, auth-ui-screens |
| `shell-public` | ui | ts-next | L | core | `modules/shell-public` | public-portal-shell, token-link-pages, app-shell-consumer, marketing-site-shell, marketing-sections-kit, marketing-sections, marketing-shell-pricing, ui-marketing-blocks |
| `shell-pwa` | ui | ts-next | M | stretch | `modules/shell-pwa` | pwa-service-worker-kit, pwa-install-kit |
| `ui-page-templates` | ui | ts-next | L | core | `modules/ui-page-templates` | list-page-template, settings-page-template, dashboard-page-templates, onboarding-wizard-kit, detail-page-template |
| `admin-console` | ui | ts-next | L | core | `modules/admin-console` | admin-shell-layout, admin-user-management, admin-flag-settings-panels, admin-audit-viewer, admin-crud-panels |
| `static-css-kit` | ui | static | L | stretch | `modules/static-css-kit` | static-css-controls, static-css-data-display, static-overlay-toast-kit, safe-html-templating, static-editorial-kit |
| `shell-conformance` | ui | ts-next | M | core | `modules/shell-conformance` | shell-conformance-tests |

### Tier B: python track (10)

| Unit | Layer | Track | Eff | Cut | Primary dest | Absorbs (cluster candidate ids) |
|---|---|---|---|---|---|---|
| `py-config-boot` | platform | python | M | core | `modules/py-config-boot` | python-health-and-safe-boot, integration-kit-py, py-locale-time-kit |
| `py-http-security` | platform | python | L | core | `modules/py-http-security` | fastapi-security-kit, auth-python-session-kit, python-strict-input-models |
| `py-redaction-logging` | platform | python | M | core | `modules/py-redaction-logging` | secret-redaction-py, ssrf-guard-py |
| `py-data-sqlite` | platform | python | L | core | `modules/py-data-sqlite` | py-sqlite-data-layer, py-sqlalchemy-db-kit |
| `py-supervised-loops` | platform | python | M | core | `modules/py-supervised-loops` | py-supervised-loops |
| `py-telegram` | platform | python | L | core | `modules/py-telegram` | telegram-bot-py, telegram-notify-py, auth-telegram-access |
| `py-llm-kit` | platform | python | L | stretch | `modules/py-llm-kit` | llm-kit-py, ai-honesty-gate-py |
| `py-backup` | platform | python | L | stretch | `modules/py-backup` | backup-restore-sqlite-py, s3-offsite-py |
| `py-testkit` | tooling | python | M | core | `modules/py-testkit` | test-fake-network-py |
| `py-docker-deploy` | tooling | python | M | core | `modules/py-docker-deploy` | docker-kit-python, render-blueprint, deploy-systemd-vps |

### Tier C (templates, recipes, integration) (16)

| Unit | Layer | Track | Eff | Cut | Primary dest | Absorbs (cluster candidate ids) |
|---|---|---|---|---|---|---|
| `app-saas` | template | cross | L | core | `templates/saas` | (new glue, no cluster source) |
| `app-institution-os` | template | cross | L | core | `templates/institution-os` | vertical-gym-studio |
| `app-events-ticketing` | template | cross | L | stretch | `templates/events-ticketing` | (new glue, no cluster source) |
| `app-marketing-site` | template | cross | L | core | `templates/marketing-site` | public-site-template |
| `app-py-api` | template | python | L | core | `templates/py-api` | (new glue, no cluster source) |
| `app-telegram-bot` | template | python | L | core | `templates/telegram-bot` | vertical-expense-approvals |
| `app-kitchen-sink` | template | cross | L | core | `templates/kitchen-sink` | component-gallery |
| `catalog-site` | tooling | cross | M | core | `tools/catalog` | (new glue, no cluster source) |
| `e2e-generated-apps` | tooling | cross | M | core | `tests/e2e` | (new glue, no cluster source) |
| `upgrade-rehearsal` | tooling | cross | M | core | `tests/upgrade` | (new glue, no cluster source) |
| `claude-skill-commands` | tooling | cross | M | core | `.claude` | skill-frontmatter-parser |
| `recipes-verticals-a` | process | cross | M | core | `recipes/verticals-a` | vertical-school-os, vertical-agency-ops, vertical-rental-host-ops |
| `recipes-verticals-b` | process | cross | M | core | `recipes/verticals-b` | vertical-conference-ops, vertical-event-agency-finance, vertical-legal-matters, vertical-content-engine, vertical-city-portal |
| `recipes-platforms` | process | cross | M | core | `recipes/platforms` | electron-secure-shell, electron-package-and-smoke, flutter-app-shell, flutter-theme, astro-multi-tenant-site-template |
| `process-templates` | process | cross | M | core | `modules/process-templates` | adr-kit, prd-template-pack, engineering-doc-templates, sop-runbook-templates, parallel-agent-playbook, audit-and-review-protocol |
| `final-scan-and-docs` | tooling | cross | M | core | `tools/final` | (new glue, no cluster source) |

---

## Appendix B: hard-won lessons and the module and test that keep them

Each row is a `lessons[]` entry in the named module's manifest. `foundry verify` (gate G4) fails when the named test does not exist in the module's test files, so a lesson cannot silently disappear in a later edit. Source repos are named in provenance only; no secret value from any repo is reproduced anywhere in Foundry.

| # | Lesson (where it was learned) | Module | Test name (in `tests/`) |
|---|---|---|---|
| 1 | A hard-coded fallback admin password and session-signing secret were used whenever the env vars were unset, so an unconfigured deploy was open (planet-group). Fail-open is the default to design out. | `auth-route-wall`, `auth-credentials` | `denies every request when no operator hash is configured, in every APP_ENV`; `no code path derives a credential from a literal` |
| 2 | An auth-bypass flag left on in a deployed environment (isw `DISABLE_AUTH`). | `ops-health-boot`, `core-config-env` | `refuses to boot in production when any auth-bypass flag is set` |
| 3 | The platform forces `NODE_ENV=production` during build and start, so it says nothing about the environment (isw). | `core-config-env` | `isProduction ignores NODE_ENV alone and honours APP_ENV and platform signals` |
| 4 | A health endpoint that returns 503 on config warnings takes the whole service down for a cosmetic problem (isw). | `ops-health-boot` | `health stays 200 with config warnings and returns 503 only when the database is down` |
| 5 | The leftmost `X-Forwarded-For` entry is attacker-controlled; trusting it defeats every rate limit. | `sec-http-guards` | `client ip fails closed on a chain shorter than the configured proxy count` |
| 6 | A fixed development OTP code accepted outside tests (evntx `000000`). | `auth-otp-magic` | `no fixed code is accepted in any environment`; `dev mail sink is the only dev delivery path` |
| 7 | Per-identity lockout lets a stranger lock a real user out. | `auth-otp-magic`, `auth-throttle` | `lockout keys on identity plus client so a stranger cannot lock the owner out` |
| 8 | pg-boss `singletonKey` does not dedupe the way it reads (jobs ran twice). | `jobs-queue` | `duplicate enqueue is absorbed by a deterministic job id` |
| 9 | Migration runner defects: a 32-bit FNV checksum, no advisory lock, the ledger insert outside the migration transaction (stridez). | `db-migrate` | `checksum is sha256`; `concurrent runners serialise on an advisory lock`; `ledger row commits atomically with its migration` |
| 10 | A migration that drops data ran unattended (isw destructive-migration incident). | `db-migrate` | `destructive statements require an explicit allow marker` |
| 11 | Next.js redacts thrown server-action messages in production, so users saw a generic error. | `ui-actions-forms` | `actions return a typed result union and never throw user-facing errors` |
| 12 | `tailwind-merge` silently drops custom token classes unless told about them. | `ui-scaffold` | `cn keeps custom token utilities via extendTailwindMerge` |
| 13 | JSON-LD injected as raw JSON allows `</script>` breakout and breaks on U+2028. | `seo-core` | `serialiser escapes script-closing sequences and line separators` |
| 14 | CSV export formula injection (cells starting with `=`, `+`, `-`, `@`, tab, CR). | `data-csv-safe` | `formula-leading cells are neutralised on export and import` |
| 15 | Floating-point money; GST rounding drift. India-first apps hold amounts as integer minor units (paise). | `core-money` | `amounts are bigint minor units and non-integer input is rejected` |
| 16 | Hand-rolled overlays without `role=dialog`, label, focus trap or Escape (clinicos). | `ui-overlays` | `every overlay specimen has a dialog role, accessible name, focus trap and Escape handling` |
| 17 | A Telegram allow-list that fails open when empty, and compares ids loosely (expenseflow, legalflow). | `py-telegram` | `empty allow-list denies everyone`; `ids are parsed strictly and whitespace is not trusted` |
| 18 | Webhook signature verification that passes when the secret is unset. | `int-webhooks` | `an unset secret rejects the request`; `a bad signature is 401 without parsing the body` |
| 19 | Development secrets committed in `.env.example` (evntx, others). | `core-config-env`, `guard-scanners` | `placeholders are CHANGE_ME_* only`; `dev-secret denylist values are rejected in production` |
| 20 | Edge middleware cannot reach the database, so session checks that need a DB lookup silently disable in the edge runtime. | `auth-route-wall` | `edge check verifies the cookie signature only and never imports the db client` |
| 21 | An ephemeral secret fallback logs every user out on each restart. | `auth-sessions` | `refuses a missing signing secret when APP_ENV=production` |
| 22 | Session tokens stored raw let a database read become account takeover. | `auth-sessions` | `never persists the raw token` |
| 23 | `next/font/google` needs the network at build; offline builds fail. | `design-fonts-assets` | `no remote font url appears in generated css and fonts resolve from fontsource` |
| 24 | Search endpoints that enumerate other tenants' records (isw). | `search-pg` | `results are tenant-scoped before ranking and an empty query returns nothing` |
| 25 | Demo seed data reachable in production. | `ops-demo-seed` | `seed refuses to run when the environment is production` |
| 26 | Raw colour literals and palette classes everywhere (clinicos: 7,537 palette-class uses and zero semantic-token uses). | `design-lint` | `raw hex, rgb() and palette utility classes fail the lint` |
| 27 | A hard-coded commit trailer and session URL, and a blanket "run every command without asking" line, in agent instruction files (harness, isw). | `agent-docs-kit` | `generated CLAUDE.md contains no permission blanket and the trailer is a parameter` |
| 28 | Money-touching handlers that are not idempotent (payment fulfilment across webhook, redirect and poll paths). | `pay-gateway` | `three fulfilment paths converge on one ledger entry` |
| 29 | Outbound sends that can fire twice after a crash between send and record. | `jobs-outbox` | `a claimed send is never re-sent and an unconfirmed send is flagged UNCONFIRMED` |
| 30 | SSRF through redirects and DNS rebinding in server-side fetch. | `sec-ssrf-fetch` | `private, link-local and metadata addresses are refused after every redirect and resolution` |

Lessons recorded in recipes instead of code (no module exists): rolo's mock-success fallback in the Flutter API client and its half-applied light mode (`flutter-app`), harness's Electron IPC origin validation and no-egress smoke test (`electron-desktop`), and the expenseflow approval-bypass and XSS defects (`telegram-expense-approvals`).

## Appendix C: what is not built (162 candidates)

Totals: 521 unique candidates; 346 are absorbed into modules and templates, 13 more are covered by recipes only, 162 are not built (23 P1, 139 P2). Rule for pulling one back in: a template or recipe needs it, or a second app asks for it (the promotion rule), and then it becomes a unit with its cluster record as the brief.

### C.1 The 23 P1 candidates not built, with reasons

| Candidate | Name | Why not |
|---|---|---|
| `api-operation-registry` | Declarative API operation registry | Backlog: single repo, large, and the cost of copying it exceeds its reuse today. |
| `auth-passkeys` | WebAuthn passkeys (primary or second factor) | Backlog: after `auth-mfa-totp` proves the second-factor seam; no repo ships it in production. |
| `authjs-integration` | Auth.js (NextAuth) integration with Foundry guardrails | Dropped: beta dependency with per-repo workarounds; own `auth-sessions` is smaller and better tested. |
| `content-calendar-approval` | Content calendar with two-gate approval | Recipe: vertical-specific; documented in `content-engine`. |
| `escalation-sla-engine` | Escalation with SLA and structural audience exclusion | Recipe: vertical-specific, composed from `jobs-scheduler` plus `dom-workflow`. |
| `google-workspace-client` | Google client for Node | Backlog: needs live OAuth; unverifiable offline beyond fakes. |
| `google-workspace-py` | Google Sheets and Drive for Python | Backlog: same reason; Python Drive delivery is a P2 family. |
| `hardened-static-server` | Hardened Node static server with optional read-only API proxy | Dropped: same reason; static sites deploy to a static host. |
| `http-hardening-express` | Express/Node HTTP hardening baseline | Dropped: the Express track is not built; its headers and guards live in `sec-headers-csp` and `sec-http-guards`. |
| `ingestion-pipeline` | Ingestion pipeline | Backlog: single repo, vertical in nature. |
| `next-api-runtime-proxy` | Next.js runtime API proxy | Dropped: a rewrite in `next.config` does the job in five lines. |
| `operator-identity-break-glass` | Platform operator identity, break-glass and safe impersonation | Backlog: only platform consoles need it; one repo. |
| `prisma-client-kit` | Prisma client kit (singleton, text safety, pool, LIKE escape) | Dropped: Drizzle is the one ORM (7 repos against 5, PGlite parity, no middleware API churn). |
| `provider-slot-scheduler` | Provider slot generation and appointment booking | Recipe: vertical-specific; `dom-membership-booking` covers the common slot and capacity case. |
| `py-storage-driver` | Python storage driver and token-safe file proxy | Backlog: Python SigV4 off-site storage lives in `py-backup`; a general driver waits for a second Python app. |
| `react-spa-runtime-kit` | React SPA runtime kit (API client, routing, error boundaries) | Dropped: the Vite SPA track is not built; Next covers the same needs. |
| `schema-validation-kit` | Typed API contract, strict response parsers and enum single source of truth | Dropped: zod 4 is the choice; the single-source enum idea is a pattern in `core-errors` and the contract docs. |
| `static-filter-toolbar` | Static-site filter toolbar | Backlog: same. |
| `static-search-palette` | Static-site search palette (prebuilt index, no backend) | Backlog: static track is kit-level; revisit when a second static site needs client search. |
| `telegram-bot-node` | Telegram bot for Node | Dropped: the Telegram track is Python (`py-telegram`); two bot stacks would double the verification. |
| `ui-overlays-headless` | Dependency-free overlay hooks and components (modal layer, sheet, popover, menu, native dialog) | Dropped: Radix is the choice; `ui-overlays` wraps it. |
| `versioned-document` | Versioned, lockable documents (quotations, estimates, finalised records) | Recipe: vertical-specific (quotes, estimates); sketched in `event-agency-finance`. |
| `web-push` | Web Push | Backlog: single repo; needs live push services that cannot be verified offline. |

### C.2 Covered by recipes only (13 candidates)

The Flutter shell and theme candidates (`flutter-app-shell`, `flutter-theme`), the Electron candidates (`electron-secure-shell`, `electron-package-and-smoke`), the Astro multi-tenant site (`astro-multi-tenant-site-template`) and the eight vertical starters (`vertical-school-os`, `vertical-agency-ops`, `vertical-rental-host-ops`, `vertical-conference-ops`, `vertical-event-agency-finance`, `vertical-legal-matters`, `vertical-content-engine`, `vertical-city-portal`) are written up in `recipes/` with the modules they compose, the domain sketch and the defects not to copy. Nothing else from them is built.

### C.3 The 139 P2 candidates not built, by cluster

Families: social-network providers and metrics, forecasting and outcome learning, report and deck studios, MCP client and server surfaces, vector and BM25 retrieval, entity resolution and merge review, seat maps and seat layouts, payouts and mandates, e-sign providers, tax rule packs beyond the GST engine, directory and marketplace UIs, media lightbox and galleries, Flutter widgets, Shopify theme, site monitoring, accounting exports. They are real and useful; none is needed by a first-class template, and each is single-repo.

| Cluster | Count | Candidate ids |
|---|---|---|
| integrations-comms-money | 33 | `accounting-export-tally-einvoice`, `apify-client`, `broadcast-sequence-engine`, `browser-session-downloader`, `connector-runtime`, `contact-enrichment-waterfall`, `digest-builder`, `domain-registrar-clients`, `esign-providers`, `evidence-fetch-cache`, `ical-sync-engine`, `identity-verification-india`, `markdown-safe-renderer`, `mcp-client-hub`, `mcp-server-surface`, `message-template-editor-ui`, `notion-sync-adapter`, `og-share-card`, `open-media-search`, `payout-orchestration`, `pdf-document-templates`, `postiz-scheduler-client`, `product-scraper-py`, `recurring-mandate-billing`, `report-deck-studio`, `review-queue-entity-resolution`, `share-links-tracked`, `signed-public-api`, `social-provider-contract-py`, `social-providers-linkedin-x`, `social-providers-meta-youtube`, `social-quota-budgets`, `wallet-passes` |
| domain-verticals | 31 | `attendance-geofence-sessions`, `calculator-registry-ui`, `city-portal-data-pack`, `claimable-directory-pages`, `design-template-spec`, `directory-marketplace-ui`, `embed-widget-kit`, `entitlement-quota-tracker`, `entity-resolution-core`, `event-day-ui-kit`, `field-job-checklist-portal`, `http-service-kernel`, `inbox-two-pane`, `india-gst-rulepack`, `india-tds-rulepack`, `invoice-receipts-collections`, `kb-articles`, `lead-scoring-signals`, `merge-ledger-reconcile`, `merge-review-ui`, `post-preview-frames`, `referral-program-rules`, `reviews-reputation`, `scanner-ui`, `seat-layout-document`, `seat-map-canvas`, `shopify-theme-starter`, `signed-ruleset-engine`, `trust-surfaces-ui`, `waitlist-offers`, `workflow-dag-viewer` |
| ai-content-analytics | 23 | `a11y-static-audit`, `agent-runtime-kit`, `ai-copy-critic-humanizer`, `ai-media-adapters`, `bm25-memory`, `chart-heatmap-grid`, `chart-insight-engine`, `directory-monetisation-kit`, `editorial-lifecycle`, `flutter-dataviz-kit`, `forecast-scoring-py`, `intent-router`, `lead-magnet-tools`, `llm-cascade-router`, `llm-extraction-jobs`, `marketing-page-templates`, `outcome-learning`, `prompt-kit`, `public-static-pages-kit`, `report-delivery`, `search-analytics-tools`, `social-metrics-sync`, `static-article-generator` |
| data-jobs-storage | 20 | `assets-metadata-service`, `flutter-offline-sync-queue`, `flutter-smart-list-rules`, `fs-atomic-json-store`, `jobs-queue-bullmq`, `media-build-pipeline`, `pg-event-log-cursor`, `py-gdrive-delivery`, `py-pg-job-queue`, `rules-engine-core`, `search-bm25-rrf`, `search-ladder`, `search-text-fold`, `sqlite-store-node`, `tag-taxonomy`, `tenant-data-bundle`, `ui-asset-library`, `ui-photo-credit`, `ui-search-surface`, `vector-retrieval-pgvector` |
| ui-components | 10 | `flutter-core-widgets`, `flutter-feedback-sheets-forms`, `static-forms-kit`, `static-motion-rig`, `ui-calendar-grids`, `ui-carousel-scroller`, `ui-form-composition-patterns`, `ui-media-lightbox-gallery`, `ui-preferences-speech`, `ui-qr-code-scanner` |
| layouts-shells-templates | 8 | `app-shell-vanilla`, `billing-pricing-pages`, `directory-and-registry-pages`, `event-pages-template`, `flutter-api-client`, `flutter-screen-templates`, `review-desk-template`, `view-model-layer` |
| ops-security-quality | 6 | `ci-electron-installer`, `credentials-vault-py`, `flutter-build-baseline`, `integrity-checks-self-healing`, `offline-smoke-harness`, `site-monitoring` |
| identity-access | 5 | `admin-broadcast-maintenance`, `admin-in-app-guide`, `admin-review-queue`, `oauth-connect-accounts`, `platform-tenant-console` |
| dev-process | 2 | `evidence-claims-lint`, `spec-driven-lint` |
| design-tokens-themes | 1 | `design-language-personalities` |
