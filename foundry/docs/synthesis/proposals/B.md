# Proposal B: Foundry organised by capabilities and archetypes

Architect B ("Capability and archetype driven"). Author: Foundry design panel, architect B.
Status: proposal for the judge panel. Nothing in this document has been built; every count below is derived from the working unit plan in Appendix A, which was mechanically checked against the 10 cluster JSONs (no unknown ids, no candidate absorbed twice).

---

## 0. Thesis

**New app = pick an archetype, add recipes.** Modules are the parts. Recipes are capabilities wired end to end. Archetypes are the product.

Nikhil's 25 projects are not 25 different things. They are about eight shapes (SaaS dashboard, institution OS, events and ticketing, content engine, bot, marketing or directory site, desktop shell, mobile shell) built again and again, each time re-solving auth, RBAC, audit, jobs, email, payments, PDF, SEO and a design language from scratch. The expensive part of the next app is not any single module. It is the wiring: which parts, in what order, with which env vars, tables, routes, nav entries and tests. A module catalogue alone leaves that wiring to the person (or agent) building the app, every time. This proposal makes the wiring a first-class, versioned, tested artefact.

### 0.1 The three levels

| Level | What it is | Lives in | Count (wave 1) | Verified by |
|---|---|---|---|---|
| **Module** | One buildable part with one contract (`module.json`), one owner directory, ports in front of every side effect, in-memory adapters for tests, lessons encoded as negative tests | `modules/<family>/<id>/`, `design/<kind>/<id>/` | about 130 module-shaped units (incl. 4 theme packs, 5 template modules) | `foundry check module`, `foundry verify module` (install into a blank fixture app) |
| **Recipe** | A capability wired end to end: which modules, port bindings, route mounts, nav entries, permissions, env, seed data, plus one journey test. Applies to a new app or to an existing Foundry app (`foundry add recipe`) | `recipes/<id>/` | 17 | `foundry verify recipe`: apply onto a fixture app, run the journey |
| **Archetype** | A product starter: a recipe of `kind: "archetype"` with `extends`, typed `options`, a skeleton (layout, home, config), seeds and journeys | `archetypes/<id>/` | 9 (8 core, 1 experimental tail) | `foundry verify sample <id>`: generate, install, typecheck, test, build, boot, run Playwright journeys |

"Capability" is the vocabulary, not a fourth heavy layer. A capability is a dotted name (`auth.session`, `payments.charge`, `search.fts`, `ai.llm`) that modules `provide` and `require`. `capabilities/` is a short glossary that says what each name means, which module is the default provider, and which alternates exist. It is what a future session uses to answer "I need X".

### 0.2 The archetype-pull principle (how this stays buildable)

Build only what an archetype, a recipe, or a foundation (toolchain, design, quality) pulls. Everything else goes to the backlog with its candidate id and a stated reason. This is how 521 unique candidates (82 P0, 274 P1, 165 P2) become 156 units: 417 candidates are absorbed (all 82 P0, 263 of 274 P1, 72 of 165 P2) and 104 are parked. A part nobody pulls is a part nobody has verified in a composed app, and an unverified module is worse than none: it looks reusable and is not.

### 0.3 What this proposal optimises, and what it gives up

Optimises: speed of the next app (one command to a green, themed, tested, deployable skeleton); correctness of wiring (aggregators are generated, not hand-merged); security defaults that cannot regress (planet-group lesson is a failing test, not a comment); a design system that is one contract with many themes.

Gives up: breadth (104 candidates parked, wave-2 archetypes designed but not built); independent module releases (copy-in plus a lock file replaces a registry); a monorepo scaffolder (single package apps); framework neutrality (the ts-next track is deliberately opinionated: Next 15, React 19, Tailwind v4, Drizzle on Postgres).

---

## 1. Directory layout (checklist item 1)

```
foundry/
├── FOUNDRY.md                    entry document for a future Claude Code session (<= 100 lines)
├── CLAUDE.md                     rules for sessions that BUILD Foundry (not for apps)
├── FRAMEWORK-SPEC.md             the binding spec (written after the panel)
├── BUILD-PLAN.json               units for the build session
├── foundry.config.json           registry roots, stack profile pointer, sample-app list
├── package.json  pnpm-workspace.yaml  pnpm-lock.yaml   single root package, one pinned lockfile
├── tsconfig.base.json  tsconfig.paths.json (generated: @foundry/<id> -> module src)
│
├── catalog/                      GENERATED, never hand-edited (CI fails on drift)
│   ├── catalog.json              machine index: id, family, layer, track, tier, tags, provides, requires, maturity
│   ├── CATALOG.md                human index grouped by capability, with maturity badges
│   └── matrix.md                 archetype x module matrix
├── capabilities/                 glossary: auth.session.md, payments.charge.md ... (default + alternates)
├── archetypes/                   PRODUCT STARTERS
│   └── saas-dashboard/ { archetype.json  README.md  AGENT.md  skeleton/  seeds/  journeys/ }
│       institution-os/  events-ticketing/  content-engine/  marketing-site/  city-portal/
│       telegram-bot/  desktop-shell/  mobile-shell/
├── recipes/                      CAPABILITIES WIRED END TO END (17)
│   └── staff-auth/ { recipe.json  README.md  files/  seeds/  journey.spec.ts }
│
├── modules/                      THE PARTS (non-visual). One dir per module.
│   ├── kernel/      kernel-core config-env logging-redaction money-core locale-kit ports-container
│   ├── identity/    auth-primitives http-guards rate-limit auth-sessions auth-credentials auth-passwordless
│   │                auth-mfa-passkeys auth-access-keys rbac-core rbac-enforcement tenancy-rls tenancy-membership
│   │                entitlements-flags admin-users
│   ├── data/        db-postgres db-integrity pg-concurrency-resilience jobs-queue jobs-runtime reliable-delivery
│   │                realtime-offline storage-driver media-pipeline search-pg csv-safe-export csv-import
│   ├── integrations/ integration-kit webhooks email notifications whatsapp-cloud payments-core stripe-billing
│   │                gst-tax-engine invoicing ledger-double-entry pdf-kit scraping-ingestion
│   ├── ai/          llm-core ai-controls-ledger llm-guardrails ai-eval-review
│   ├── content/     seo-next-kit seo-static-kit i18n-core consent-privacy
│   ├── analytics/   reporting-kit
│   ├── ops/         security-headers-csp health-checks audit-log envelope-encryption ssrf-fetch
│   │                deploy-and-ci-kit backup-postgres observability-tracing
│   ├── domain/      workflow-kit reservable-inventory door-scanning booking-capacity membership-lifecycle
│   │                crm-pipeline content-calendar-approval task-checklist stock-ledger
│   ├── shells/      spa-runtime pwa-mobile-shell electron-shell
│   ├── py/          py-core py-security-kit py-data-runtime py-backup-deploy auth-python-kit telegram-py llm-kit-py
│   └── dev/         test-db-world e2e-playwright-kit a11y-gate tenancy-test-kit seo-audit quality-budget-gates
│                    requirements-trace-kit        (dev-time modules installed into apps' test/CI)
│
├── design/                       THE DESIGN SYSTEM (first class; same module contract)
│   ├── tokens/      color-science tokens-core tokens-build contrast-gate base-css type-and-fonts
│   │                motion-and-elevation dataviz-palette tenant-theming theme-runtime design-lint
│   ├── themes/      themes-app-a themes-app-b themes-marketing themes-expressive   (theme packs: JSON only)
│   ├── ui/          ui-package-scaffold ui-button-field ui-form-controls ui-date-time ui-overlays ui-feedback
│   │                ui-status-metrics ui-data-table ui-surfaces-nav ui-command-keyboard ui-form-flows
│   │                ui-boards-timeline chart-core chart-kit static-ui-kit static-search-kit
│   ├── patterns/    app-shell-dashboard page-frame-states admin-shell-panels auth-screens
│   │                legal-identity blog-markdown
│   ├── templates/   tpl-page-templates tpl-onboarding-portal tpl-marketing tpl-event-pages astro-site-template
│   ├── doctrine/    design-doctrine   (written doctrine + machine-readable rule registry)
│   └── specimen/    specimen-catalog  (browsable catalog app: every theme x mode x component + contrast report)
│
├── stack/                        what a new app is built on, per track
│   ├── stack.json                SINGLE source of third-party version pins (next, react, tailwind, drizzle, vitest...)
│   ├── ts-next/  python/  static/   each: module.json (kind "stack"), blank app, scripts, CI template
│
├── process/                      authoring kit and entry material
│   ├── authoring/                module template, AGENT.md template, lesson-test template, ADR/doc templates, rules files
│   └── foundry-entry/            FOUNDRY.md source, install-claude skill + slash commands, app CLAUDE.md generator
│
├── advisories/                   offline security/bug advisories: 2026-001-session-fixation.json ...
├── tools/                        the Foundry CLI and its internals (dependency-free Node ESM)
│   ├── cli/ { foundry.mjs  commands/  lib/ }   cli-install/  schemas/ (module, archetype, recipe, lock, advisory)
│   ├── conformance/  verify/  upgrade/
├── tests/
│   ├── kit/                      tests of the CLI and generators, with toy fixture modules
│   └── sample-apps/              end-to-end: generate each wave-1 archetype, build it, run its journeys, upgrade it
└── docs/                         portfolio survey, synthesis (this proposal), BACKLOG.md
```

Rules that keep the tree honest:

1. **One owner directory per unit.** A build agent writes only inside its unit's directory (plus its own tests). Shared files (catalog, tsconfig paths, `tools/schemas`) are generated or owned by exactly one Tier A unit. This is what makes parallel agents safe.
2. **Everything installable has `module.json`**, wherever it sits (`modules/`, `design/`). The registry roots in `foundry.config.json` are `modules/*/*`, `design/*/*`, `stack/*`, `archetypes/*`, `recipes/*`. One loader, one schema family.
3. **`catalog/` is generated** by `foundry catalog build`; `--check` runs in CI and in `foundry check --all`.
4. **No provenance in modules.** Which repo a module was distilled from lives only in `PROVENANCE.md` inside the module (excluded from copy-in) and in `docs/`. Module code, tests, docs and manifests carry no repo names, client brands, domains or product names. A scanner enforces this (rule R08).

---

## 2. Module contract (checklist item 2)

### 2.1 Anatomy

```
modules/identity/auth-sessions/
├── module.json            the contract (below)
├── README.md              one screen: what, when to use, 10-line example
├── AGENT.md               the agent contract: how to wire, what never to do, lessons (required headings)
├── CHANGELOG.md           typed entries: security | fix | feat | breaking | migration
├── PROVENANCE.md          source repos and what was taken (EXCLUDED from copy-in)
├── src/                   pure logic (core). No next, react, fs, process.env, no adapters import
│   └── index.ts           the public surface; everything exported is listed in module.json "exports"
├── adapters/              one dir per adapter: drizzle-pg/  memory/  (memory adapter is mandatory for every port)
├── contrib/               contribution files: middleware.ts container.ts purge-job.ts
├── mounts/                thin route handlers: logout.ts sessions.ts  (exports listed in manifest)
├── schema/                drizzle.ts + migrations/0001_auth_session.sql + migrations.lock
├── tests/
│   ├── unit/              pure logic against the memory adapter
│   ├── port/              port contract tests, run against EVERY declared adapter
│   ├── lessons/           one negative test per lesson id (fails if the guard is removed)
│   └── integration/       real Postgres 16 (or PGlite where equivalent); marked in manifest
└── examples/smoke/        offline smoke script (EXCLUDED from copy-in)
```

### 2.2 `module.json` (real example: `auth-sessions`)

```json
{
  "$schema": "../../../tools/schemas/module.schema.json",
  "id": "auth-sessions",
  "version": "1.0.0",
  "status": "stable",
  "family": "identity",
  "layer": "L2",
  "track": "ts-next",
  "tier": "B",
  "summary": "Opaque 256-bit session tokens stored as SHA-256 only; sliding idle plus absolute expiry; rotation on privilege change; single-statement revoke-all; step-up freshness; stateless signed-cookie mode for single-operator apps.",
  "tags": ["auth", "session", "cookie", "bearer", "step-up", "device-list"],

  "capabilities": {
    "provides": ["auth.session"],
    "requires": ["config.env", "errors.result", "http.guards"]
  },
  "requires": {
    "modules": {
      "kernel-core": "^1.0.0",
      "config-env": "^1.0.0",
      "auth-primitives": "^1.0.0",
      "http-guards": "^1.0.0"
    },
    "optional": { "rate-limit": "^1.0.0", "audit-log": "^1.0.0" }
  },

  "ports": {
    "needs": [
      { "name": "SessionStore",  "contract": "tests/port/session-store.contract.ts",  "adapters": ["drizzle-pg", "memory"], "default": "drizzle-pg" },
      { "name": "UserDirectory", "contract": "tests/port/user-directory.contract.ts", "adapters": ["app", "memory"],        "default": "app" }
    ],
    "offers": [
      { "name": "SessionManager", "factory": "contrib/container.ts#createSessionManager" }
    ]
  },

  "exports": {
    ".": "src/index.ts",
    "./testing": "src/testing.ts",
    "./drizzle": "adapters/drizzle-pg/schema.ts",
    "./mounts/logout": "mounts/logout.ts",
    "./mounts/sessions": "mounts/sessions.ts"
  },

  "npm": { "dependencies": { "drizzle-orm": "stack" }, "devDependencies": {} },

  "env": [
    { "name": "SESSION_COOKIE_NAME",   "type": "string", "default": "fnd_session" },
    { "name": "SESSION_IDLE_TTL_SEC",  "type": "int",    "default": "1209600", "min": 900 },
    { "name": "SESSION_ABSOLUTE_TTL_SEC", "type": "int", "default": "5184000" },
    { "name": "SESSION_TOUCH_EVERY_MS", "type": "int",   "default": "300000" },
    { "name": "SESSION_MODE",          "type": "enum",   "values": ["table", "signed"], "default": "table" },
    { "name": "SESSION_SIGNING_SECRET", "type": "string", "secret": true, "minLength": 32,
      "requiredWhen": "SESSION_MODE=signed", "requiredIn": ["production"] }
  ],

  "db": {
    "tables": ["fnd_auth_session"],
    "schema": "schema/drizzle.ts",
    "migrations": ["schema/migrations/0001_auth_session.sql"],
    "extensions": [],
    "rls": "exempt"
  },

  "mounts": [
    { "id": "auth.logout",       "kind": "route", "method": "POST", "path": "/api/auth/logout",   "handler": "./mounts/logout" },
    { "id": "auth.sessions.list", "kind": "route", "method": "GET",  "path": "/api/auth/sessions", "handler": "./mounts/sessions" }
  ],

  "contributes": {
    "middleware": [{ "id": "session-resolve", "phase": "authn", "order": 20, "file": "contrib/middleware.ts" }],
    "container":  [{ "port": "SessionManager", "file": "contrib/container.ts" }],
    "jobs":       [{ "id": "auth-session-purge", "schedule": "17 3 * * *", "file": "contrib/purge-job.ts" }],
    "audit":      ["auth.session.rotated", "auth.session.revoked_all", "auth.session.step_up"],
    "docs":       ["AGENT.md"]
  },

  "conformance": {
    "portContracts": ["SessionStore", "UserDirectory"],
    "needs": ["postgres"],
    "network": "none",
    "a11y": false
  },
  "scripts": { "smoke": "examples/smoke/run.ts" },

  "lessons": [
    { "id": "AS-1", "text": "Store a hash of the token, never the token.",
      "enforcedBy": "tests/lessons/token-hash-only.test.ts" },
    { "id": "AS-2", "text": "Rotate the session on every privilege change (login, MFA, role change); revoke other sessions on password change.",
      "enforcedBy": "tests/lessons/rotate-on-privilege-change.test.ts" },
    { "id": "AS-3", "text": "Throttle sliding-window writes; a touch per request hammers the database.",
      "enforcedBy": "tests/lessons/touch-is-throttled.test.ts" },
    { "id": "AS-4", "text": "Look the user up on every request so deactivation is immediate; edge middleware may only check cookie presence, the authoritative check runs on Node.",
      "enforcedBy": "tests/lessons/suspended-user-resolves-null.test.ts" },
    { "id": "AS-5", "text": "An ephemeral secret fallback silently logs everyone out on restart: refuse to boot in production without a signing secret.",
      "enforcedBy": "tests/lessons/signed-mode-refuses-missing-secret.test.ts" },
    { "id": "AS-6", "text": "Revoke-all is one statement and must also hand derived credentials to an onRevoke hook (share links, access keys).",
      "enforcedBy": "tests/integration/revoke-all-single-statement.test.ts" },
    { "id": "AS-7", "text": "An auth library that re-stamps iat breaks freshness checks; keep our own authTimeMs claim.",
      "enforcedBy": "tests/lessons/step-up-uses-own-auth-time.test.ts" }
  ]
}
```

### 2.3 Field reference

| Field | Rule |
|---|---|
| `id` | kebab-case, equals directory name and import specifier `@foundry/<id>` (Python: `foundry_py.<id_snake>`). Globally unique. |
| `version`, `status` | semver; `status` is `experimental`, `beta` or `stable`. `stable` requires maturity badge `install` or `e2e`. |
| `family`, `layer`, `track`, `tier` | Registry placement. `layer` is L0 to L5 (2.5). `track` is one of ts-next, python, static, node, electron, flutter, cross. |
| `capabilities` | `provides` and `requires` are dotted names that must exist in `capabilities/`. Requires are satisfied through the container (ports), not imports. |
| `requires.modules` | Hard imports. Every `@foundry/x` imported anywhere in the module must be listed here (R04). Semver ranges against the single version in the checkout. |
| `ports.needs` | Ports the module consumes. Each names a contract test and the adapters it ships. A `memory` adapter is mandatory; the contract test runs against all of them. |
| `ports.offers` | Services other modules may resolve from the container. |
| `exports` | The only importable surface. Deep imports of anything not listed fail the boundary check. Mounts appear here because route re-exports must import them. |
| `npm` | Third-party deps. Versions are never written here: `"stack"` means "use the pin from `stack/stack.json`". A module may not introduce a dependency that the stack does not pin (R04b). |
| `env` | Fragment merged into the app's generated env schema. `secret: true` has no default, ever (R07). `requiredIn: ["production"]` feeds the boot guard. `shared: true` lets two modules declare the same variable if type and meaning are identical. |
| `db` | Tables (must start with `fnd_`), drizzle schema file, append-only migrations, required Postgres extensions, `rls` posture (`tenant`, `exempt`, `none`). |
| `mounts` | Routes (or pages, jobs entrypoints) the module can be mounted at. Materialised as one-line app-owned files by `foundry add`. |
| `contributes` | Contribution points (3.5). The module never edits app files; it declares what it adds to generated aggregators. |
| `conformance` | What `foundry check` must run: which ports have contract tests, which infra it needs (`postgres`, `redis`, `none`), network policy, whether axe tests apply. |
| `lessons` | Every hard-won lesson as `{id, text, enforcedBy}`. `enforcedBy` must be an existing test file that fails when the guard is removed (R09). |

### 2.4 Required files

| File | Rule (mechanical) |
|---|---|
| `module.json` | Validates against `tools/schemas/module.schema.json`. |
| `README.md` | At most 40 lines; contains a fenced usage example that typechecks (extracted and compiled in `check`). |
| `AGENT.md` | Required H2 headings, in order: Purpose and boundary; Install and wire; Public API; Ports and adapters; Env and secrets; Hard-won lessons (encoded); Never do; What an app may edit; Verification. Copied into the app next to the code so the app's Claude session reads it. |
| `CHANGELOG.md` | Top entry version equals `module.json` version; `breaking` entries link an `UPGRADE.md` anchor; `security` entries carry an advisory id. |
| `src/`, `tests/`, `examples/smoke/` | Present; tests include `port/` for every declared port and `lessons/` for every lesson. |
| `PROVENANCE.md` | Present, excluded from copy-in; the only place source repos are named. |

### 2.5 Naming and layering rules

Layers (a module's layer is the highest layer any of its code lives in; modules may depend only on the same or a lower layer):

| Layer | Content | May import |
|---|---|---|
| L0 kernel | Errors and results, ids, config, money, locale, logging, ports container. Pure TypeScript. | L0 |
| L1 core | Capability logic behind ports (rbac-core, rate-limit core, workflow-kit, gst-tax-engine, ledger). No framework, no DB driver. | L0, L1 |
| L2 adapters and services | Binds L1 to infrastructure (drizzle-pg, redis, s3, stripe, smtp) and to Next route handlers. | L0 to L2 |
| L3 ui | React primitives and components, token-driven. | L0, L1 types, L3 |
| L4 patterns and templates | Shells, form flows, admin panels, auth screens, page templates. | L0 to L4 |
| L5 archetype | Product starters and recipes. | everything |

Inside a module: `src/**` may not import `adapters/**`, `mounts/**`, `next/*`, `react`, `fs`, or read `process.env` (R05, R06). `adapters/**` and `mounts/**` may import `src/**`. Only `config-env` reads `process.env`. No default exports; no barrel files outside `src/index.ts`; no deep imports.

Naming: modules kebab-case; component modules `ui-*`; templates `tpl-*`; Python `py-*`; tables `fnd_<name>`; env names UPPER_SNAKE (module-owned names carry a clear prefix, shared names are marked `shared`); ports PascalCase; capabilities `domain.verb-or-noun`; migrations `NNNN_name.sql`, append-only.

### 2.6 The secret rule (planet-group finding, encoded)

The planet-group finding was a fail-open fallback: a default admin password and a default signing secret that let a mis-configured production deploy come up wide open. The contract makes that impossible by construction:

1. A manifest `env` entry with `secret: true` may not have a `default`. The schema rejects it.
2. `config-env` (L0) is the only reader of `process.env`; code that reads it elsewhere or uses `process.env.X ?? "literal"` for any name matching `SECRET|PASSWORD|TOKEN|KEY|HASH` fails R07.
3. `assertProductionReady()` (module `config-env`, wired into app boot and `/api/health/ready`) refuses to start when a `requiredIn: ["production"]` variable is missing, shorter than `minLength`, or equals a known placeholder (`changeme`, `password`, `admin`, `secret`, `dev`, empty). Dev and test may use generated ephemeral values, never literals.
4. `auth-credentials` takes the operator password only as a hash (`ADMIN_PASSWORD_HASH`), refuses a plaintext variable, and fails closed when unset: no operator can sign in, the app still boots read-only.
5. Lesson tests (`config-env/tests/lessons/no-fail-open.test.ts`, `auth-credentials/tests/lessons/no-default-password.test.ts`) boot the module with each secret missing in `NODE_ENV=production` and assert refusal.
6. `foundry env sync` writes `.env.example` with a generation hint for each secret (`openssl rand -hex 32`) and never a value.

### 2.7 Hard-won lessons live in two places

- In **code**: guards implemented once in the module that owns them (hash-only tokens, CSV formula escaping, SSRF-safe fetch, redaction, exactly-once claims).
- In **docs and tests**: the `lessons` array in the manifest, the AGENT.md section "Hard-won lessons (encoded)", and one negative test per lesson. `foundry check` fails a module whose lesson has no existing, non-empty `enforcedBy` test, and the adversarial verifier in the build (section 8.6) spot-checks that removing the guard makes the test fail.

---

## 3. Composition (checklist item 3)

### 3.1 Resolution and vocabulary

- The checkout holds exactly one version of every module, so resolution is a closure and a provider choice, not a SAT solve.
- **Closure:** requested archetype, recipes and modules expand through `requires.modules` (hard imports) and through `capabilities.requires` (each resolved to the default provider in `capabilities/`, overridable with `--use auth.session=signed-cookie-session`).
- **Order:** topological by layer then id; deterministic output so `foundry plan` is diffable.
- **Selection of adapters** is per port in `foundry.config.json` (`bindings`): `StorageDriver: local | s3`, `PaymentGateway: razorpay | stripe`, `EmailTransport: smtp | resend-compatible | log`.
- **Failure modes are explicit:** missing provider, two providers for one capability without a binding, version range not satisfied, layer inversion, track mismatch (a python module in a ts-next app).

### 3.2 CLI (dependency-free Node ESM, stdlib only; `node tools/cli/foundry.mjs`, shim `foundry`)

| Command | Purpose |
|---|---|
| `foundry list [--family f] [--track t] [--layer L2] [--capability c]` | Browse the catalog. |
| `foundry search "otp login"` | Tag/summary search over `catalog.json` (small BM25, no deps). |
| `foundry show <id>` | Manifest summary, AGENT.md path, lessons, ports, env, tables, maturity. |
| `foundry plan <archetype\|recipe\|module...> [--option k=v]` | Dry run: closure, bindings, tables, env, mounts, conflicts. Writes nothing. |
| `foundry new <dir> --archetype <id> [--with r1,r2] [--theme t] [--option k=v] [--no-install]` | Scaffold an app, install the closure, generate aggregators, install deps, typecheck. |
| `foundry add <module\|recipe>... [--mount id=path] [--bind Port=adapter] [--link] [--allow-dirty]` | Add to an existing app. Transactional; refuses a dirty git tree unless `--allow-dirty`. |
| `foundry remove <id>` | Remove an unmodified module and its contributions; refuses if anything depends on it. |
| `foundry env sync` / `env check` | Regenerate `_generated/env.ts` and `.env.example`; validate a local env file without printing values. |
| `foundry db collect` / `db migrate` / `db status` | Build the foundry migration stream; apply both streams. |
| `foundry theme list \| use <t> \| add <t>` / `foundry tokens build [--check]` | Select themes; emit CSS, Tailwind, Dart, hex; `--check` fails on drift. |
| `foundry doctor` | Lock consistency, generated-file drift, env gaps, unresolved conflict markers, advisory matches. |
| `foundry status` / `diff <id>` / `upgrade [<id>] [--security] [--dry-run]` / `eject <id>` / `vendor <id>` | Upgrade story (section 4). |
| `foundry fleet scan <dir...>` | Find Foundry apps on disk; behind and modified matrix; advisory exposure. |
| `foundry check module <id> \| --all \| app` | Static rules plus typecheck, tests, offline smoke. |
| `foundry verify module <id> \| recipe <id> \| sample <archetype> \| upgrade <id>` | Install-test and end-to-end. |
| `foundry catalog build [--check]` | Regenerate `catalog/`. |
| `foundry install-claude [--print\|--write]` | Install the `foundry` skill, slash commands and a CLAUDE.md pointer into `~/.claude`. |
| `foundry bootstrap` | One-time: warm the pnpm store, check Node, pnpm, Postgres binaries, Playwright browsers. |

### 3.3 Worked session (intended output shape, illustrative numbers)

```
$ foundry plan saas-dashboard --with staff-auth,rbac-audit-admin,email-and-notifications,payments-india \
      --option tenancy=app --theme swiss-signal
archetype  saas-dashboard@1.0.0 (ts-next)   options: tenancy=app billing=none ai=false
recipes    staff-auth rbac-audit-admin email-and-notifications payments-india ops-hardening(default)
modules    58 total (18 L0/L1, 22 L2, 18 L3/L4)    npm adds: 21 (all pinned by stack.json)
bindings   SessionStore=drizzle-pg  EmailTransport=smtp  PaymentGateway=razorpay  JobQueue=pg
tables     19 (fnd_*)    migrations 24 (foundry stream)
env        11 required (4 secret, none defaulted)   31 optional
mounts     34 routes, 3 pages, 2 jobs entrypoints
conflicts  none

$ foundry new acme-ops --archetype saas-dashboard --with staff-auth,rbac-audit-admin,email-and-notifications,payments-india \
      --option tenancy=app --theme swiss-signal
  copy 58 modules -> src/foundry/        generate src/foundry/_generated/{env,schema,migrations,middleware,container,nav,jobs,permissions,audit-actions,flags}.ts
  write skeleton (layout, home, settings, config), 34 mount files, foundry.config.json, foundry.lock.json, CLAUDE.md
  tokens build: swiss-signal light+dark  contrast gate 214/214 pairs ok
  pnpm install --prefer-offline ... ok   tsc --noEmit ... ok   vitest (module tests copied in) 612 passed
  next: cp .env.example .env.local ; fill 4 secrets ; pnpm db:up && pnpm db:migrate && pnpm dev
```

### 3.4 Contribution points (how modules compose without patching app files)

Modules never edit app source. They declare contributions; `foundry add` regenerates one aggregator file per point under `src/foundry/_generated/` (app-uneditable, regenerated on every add, remove, upgrade). The app owns only thin wiring files that call the aggregators once.

| Point | Declared in manifest | Aggregator | App wiring (app-owned, written once) |
|---|---|---|---|
| env | `env[]` | `_generated/env.ts` (zod schema composed from fragments, typed `env`), `.env.example` | `import { env } from "@/foundry/_generated/env"` |
| schema | `db.schema` | `_generated/schema.ts` re-exports every module table | `drizzle(client, { schema: { ...appSchema, ...foundrySchema } })` |
| migrations | `db.migrations` | `_generated/migrations.json` ordered by dependency | `pnpm db:migrate` runs the foundry stream, then the app stream |
| middleware | `contributes.middleware` (`phase`, `order`) | `_generated/middleware.ts` ordered chain | `middleware.ts`: `export default runChain` |
| container | `contributes.container` | `_generated/container.ts`: `createContainer(env, bindings)` | `getContainer()` |
| mounts | `mounts[]` | none: one-line re-export files `src/app/api/.../route.ts` | app-owned after scaffold |
| nav | `contributes.nav` (`id,label,href,permission,group,order`) | `_generated/nav.ts` | shell reads the nav registry |
| jobs | `contributes.jobs` | `_generated/jobs.ts` | `src/worker.ts`: `registerAll(container)` |
| permissions | `contributes.permissions` | `_generated/permissions.ts` | rbac-core registry |
| audit actions | `contributes.audit` | `_generated/audit-actions.ts` | audit-log types action names |
| flags | `contributes.flags` | `_generated/flags.ts` | entitlements-flags |
| theme CSS | design modules | `_generated/design/*.css` | `globals.css` imports one file |
| seeds | `contributes.seeds` | `_generated/seeds.ts` | `pnpm seed` |
| docs | `AGENT.md` | `docs/foundry/<id>.md` plus the module table in the app `CLAUDE.md` | none |

Process layout is a single package with three entrypoints: `web` (Next), `worker` (job runtime), `cron` (tick). No monorepo scaffolder.

### 3.5 Config and env wiring

- One read point: `config-env` parses `process.env` once through the generated schema; every module takes typed config by injection.
- `foundry env sync` composes the manifest fragments, so adding a module adds its variables to `.env.example` with required/optional/secret annotations. `foundry env check .env.local` reports missing and weak values by name only.
- Production boot: `assertProductionReady()` runs at process start and in `/api/health/ready` (section 2.6).
- Bindings and options live in `foundry.config.json`; no module reads another module's env.

### 3.6 Database wiring (two migration streams)

Module tables are prefixed `fnd_`. Foundry migrations are collected into a **foundry stream** in dependency order and tracked in `fnd_migrations(module, file, sha256, applied_at)`; the app's own drizzle migrations are a second stream applied after. This keeps drizzle-kit's journal out of the way: the app's `drizzle.config.ts` sets `tablesFilter: ["!fnd_*"]` so `drizzle-kit generate` never tries to own foundry tables. Released module migrations are append-only (hash in `schema/migrations.lock`, R12). Tenancy: modules declare `rls: tenant|exempt|none`; `tenancy-rls` plus `tenancy-test-kit` assert that every `tenant` table has a policy and that a cross-tenant read returns zero rows.

### 3.7 Conflict avoidance (checked in `plan` and again in `add`)

| Conflict | Detection | Resolution |
|---|---|---|
| Route path or mount id collision | Mount table across installed modules plus app route tree scan | `--mount id=/other/path`; otherwise error. |
| Table name collision | `fnd_` prefix plus scan of the app schema | Error naming both owners. |
| Env name collision | Same name with different type or meaning | Allowed only when both declare `shared: true` with identical definition. |
| Two providers for one capability | Capability resolution | Pick with `--use` or `--bind`; the choice is recorded in the config. |
| Port binding ambiguity | Container generation | Binding required when more than one adapter is installed. |
| Layer or track violation | Manifest check | Error. |
| Dirty working tree | `git status --porcelain` | Refuse unless `--allow-dirty`; the add is transactional (staged in a temp dir, applied atomically, rolled back on failure). |
| Local edits to module files | Hash vs lock | `add` never overwrites; `upgrade` three-way merges (section 4). |

### 3.8 `archetype.json` and `recipe.json` (shape)

```json
{
  "id": "saas-dashboard", "kind": "archetype", "version": "1.0.0", "track": "ts-next",
  "summary": "Authenticated multi-page dashboard with RBAC, audit, settings and a themed shell.",
  "extends": null,
  "options": {
    "tenancy": { "enum": ["none", "app", "rls"], "default": "none" },
    "billing": { "enum": ["none", "stripe", "razorpay"], "default": "none" },
    "ai":      { "type": "boolean", "default": false },
    "preset":  { "enum": ["standard", "internal-tool"], "default": "standard" }
  },
  "recipes": ["staff-auth", "rbac-audit-admin", "ops-hardening"],
  "recipesWhen": { "tenancy=app": ["multi-tenancy"], "tenancy=rls": ["multi-tenancy"], "billing=stripe": ["subscriptions"], "ai=true": ["ai-assistant"] },
  "modules": ["app-shell-dashboard", "page-frame-states", "tpl-page-templates", "ui-data-table", "ui-form-flows", "theme-runtime", "test-db-world", "e2e-playwright-kit", "a11y-gate"],
  "theme": { "default": "swiss-signal", "supported": ["swiss-signal", "paper-blue", "night-grid", "calm-blue", "dark-ops"] },
  "skeleton": "skeleton/", "seeds": "seeds/", "journeys": ["journeys/sign-in-crud-audit.spec.ts"]
}
```

```json
{
  "id": "staff-auth", "kind": "recipe", "version": "1.0.0",
  "summary": "Staff sign-in: credentials or passwordless, sessions, throttling, lockout, screens.",
  "appliesTo": { "tracks": ["ts-next"], "archetypes": ["saas-dashboard", "institution-os", "events-ticketing", "content-engine", "desktop-shell"] },
  "modules": ["auth-primitives", "http-guards", "rate-limit", "auth-sessions", "auth-credentials", "auth-passwordless", "auth-screens"],
  "options": { "passwordless": { "type": "boolean", "default": false }, "mfa": { "type": "boolean", "default": false } },
  "bindings": { "SessionStore": "drizzle-pg", "RateLimitStore": "pg" },
  "mounts": { "auth.login": "/login", "auth.logout": "/api/auth/logout" },
  "nav": [], "seeds": ["seeds/dev-operator.ts"],
  "conflictsWith": ["authjs-recipe"],
  "journey": "journey.spec.ts"
}
```

`extends` merges parent options, recipes and modules (child wins). `institution-os` extends `saas-dashboard` with `domain: studio|school`.

---

## 4. Upgrade story (checklist item 4)

Copy-in is the default because an app that must build without a registry should own its code and see every line. The price is drift; the upgrade system exists to make that price small and visible.

### 4.1 How a module is installed

`foundry add auth-sessions` copies the module directory (everything except `PROVENANCE.md`, `examples/`) verbatim to `src/foundry/auth-sessions/`. The import specifier is `@foundry/auth-sessions` both inside the Foundry checkout (generated `tsconfig.paths.json`) and inside the app (generated `tsconfig` paths), so **no codemods and no import rewriting**: what was tested in Foundry is byte-identical in the app. UI code lives under `src/`, so Tailwind v4's automatic source scanning sees it. Python modules copy to `foundry_py/<id>/` (a namespace package) with the same rule.

### 4.2 `foundry.lock.json` (per app, committed)

```json
{
  "foundryVersion": "0.9.0", "foundryCommit": "a1b2c3d4", "track": "ts-next",
  "archetype": { "id": "saas-dashboard", "version": "1.0.0", "options": { "tenancy": "app" } },
  "recipes": [{ "id": "staff-auth", "version": "1.0.0" }],
  "theme": { "default": "swiss-signal", "enabled": ["swiss-signal", "night-grid"] },
  "modules": {
    "auth-sessions": {
      "version": "1.0.0", "commit": "a1b2c3d4", "mode": "copy",
      "bindings": { "SessionStore": "drizzle-pg" },
      "mounts": { "auth.logout": "src/app/api/auth/logout/route.ts" },
      "files": { "src/foundry/auth-sessions/src/index.ts": "sha256:9f2c...e1", "src/foundry/auth-sessions/adapters/drizzle-pg/store.ts": "sha256:41ab...07" }
    }
  }
}
```

The lock holds, per module: version, the Foundry commit it was copied from, mode (`copy`, `link`, `ejected`), bindings, mount files, and a sha256 per copied file of the **pristine upstream** content.

### 4.3 Commands

| Command | Behaviour |
|---|---|
| `foundry status` | Per module: current, behind (`1.0.0 -> 1.2.1`), modified (local hash differs), conflicted (markers present), ejected, security-behind. Exit non-zero if security-behind or conflicted. |
| `foundry diff <id>` | Local edits against pristine upstream; upstream changes since the locked commit. |
| `foundry upgrade [<id>] [--security] [--dry-run]` | For each file: unmodified, replace; modified, three-way merge (below); new upstream file, add; upstream-deleted but locally modified, report. Regenerates aggregators, collects new migrations, runs typecheck and the module tests. `--security` upgrades only modules with an open advisory. Transactional like `add`. |
| `foundry eject <id>` | Mark app-owned: removed from future upgrades, a header comment is added, `status` shows it as ejected. For modules the app has rewritten. |
| `foundry vendor <id>` | Convert a `--link` module (workspace link, used when developing Foundry and an app together) to a copy. |
| `foundry fleet scan <dirs...>` | Finds every `foundry.lock.json` under the given directories; prints an app by module matrix (behind, modified, security-behind). |

### 4.4 Three-way merge

Base is the pristine upstream file at the locked commit, read with `git show <foundryCommit>:modules/<family>/<id>/<path>` from the local Foundry checkout (always available because the checkout is the source of the copy). Ours is the app file. Theirs is the current Foundry file. `git merge-file -p` produces the merge; conflicts leave markers and are listed by `status` and `doctor` (a build step fails while markers exist). If the base commit is missing (shallow clone), the file is treated as a conflict with an empty base so nothing is silently overwritten. Hash check first: unmodified files never go through merge.

### 4.5 What reaches already-copied apps, and how

| Change | Mechanism |
|---|---|
| Bug fix in a module | Patch version, `CHANGELOG` `fix`; `foundry status` shows behind; `foundry upgrade <id>`. |
| Security fix | `CHANGELOG` `security` plus an `advisories/<id>.json` (`{id, modules, fixedIn, severity, summary, detect}`). `foundry status` and `fleet scan` compare locks to advisories offline; `foundry upgrade --security` applies only those. |
| New migration | Appended to the foundry stream; `db collect` picks it up; never edits released migrations (R12). Destructive steps are marked `-- foundry:breaking` and require `UPGRADE.md`. |
| Breaking change | Major version; `CHANGELOG` `breaking` entry links an `UPGRADE.md` section with the manual steps; `upgrade` refuses to cross a major without `--major` and prints those steps. |
| New env var | `env sync` after upgrade adds it to `.env.example`; boot guard flags it if required. |
| Aggregators | Regenerated every time; the app never edits them, so they never conflict. |
| Mount files | One-line, app-owned; upgrade adds new mounts and reports removed ones; never overwrites a modified mount. |
| Archetype skeleton and recipe `files/` | Report-only: `status` lists upstream skeleton changes as a diff the person (or Claude) applies by hand. Skeletons are the app's own code from minute one. |
| Design themes and tokens | Theme packs are JSON modules; `foundry tokens build` regenerates CSS. Token contract changes are majors on `tokens-core`. |

### 4.6 Testing the upgrade path

`foundry verify upgrade <id>` installs the previous released commit of a module into a fixture app, applies a synthetic local edit to one file, upgrades to HEAD, and asserts: the edit survives, a conflicting edit produces markers, aggregators regenerate, migrations append, typecheck and tests pass. The sample-app end-to-end (section 8.4) includes one upgrade step on every Foundry change.

---

## 5. Stack tracks (checklist item 5)

The build session has Node 22, pnpm, Python 3.13 with pytest, Postgres 16 binaries, docker, redis-server, Chrome and Playwright. Flutter and Dart are not installed. Tracks are ranked by what can actually be verified there.

| Track | Standing | Baseline (pinned in `stack/stack.json`) | Verified by | Why |
|---|---|---|---|---|
| **ts-next** | First class, 110 units | Next 15.5 App Router, React 19, TypeScript strict, Tailwind v4, Drizzle on Postgres 16 (PGlite twin for fast unit tests, real Postgres for RLS, triggers, concurrency), Zod, Vitest, Playwright, pnpm, single-package app with `web`, `worker`, `cron` entrypoints | Full sample-app e2e (generate, install, typecheck, test, build, boot, journeys, upgrade) | Next 15 is in about 9 of the 25 repos, React 19 and TS strict are near universal, Tailwind v4 in about 9, Drizzle in 7, Vitest in 8. Next 16 (two repos) runs as a non-gating canary job; Next 14 (two repos) and Tailwind v3 (four repos) are migration targets, not supported baselines. |
| **python** | First class, 9 units | FastAPI service or bot, SQLAlchemy plus SQLite/Postgres, pytest, ruff, venv; copy-in to `foundry_py/<id>/` | Sample bot e2e with a fake-network transport; pytest and ruff per module; install-test into a clean venv | Six repos have Python backends or bots; the content-machine, expense and legal flows hold real lessons (strict input models, SSRF guard, honesty gate, backup/restore, supervised loops). Flask is folded into FastAPI. |
| **static** | First class, 8 units | Astro or plain static HTML, `tokens.css`, vanilla CSS/JS kit, JSON-LD, hardened static server, HTML audit gate | Sample marketing site: build, HTML audit (canonical, sitemap, JSON-LD, links, a11y static checks), headless Chrome screenshot per theme | SEO and marketing sites are the cheapest apps to repeat; three repos prove the pattern. |
| **node** | Second class, 11 units | TypeScript libraries and CLIs with no framework: the Foundry CLI, tokens-build, design-lint, conformance, Electron main process | Vitest and tsc; consumed by the other tracks | Shared cores and tools. |
| **electron** | Second class, 2 units | Secure Electron shell loading the React SPA runtime; packaging and smoke | Unit plus a headless smoke run; installer packaging verified only to the extent the environment allows | One app proves the pattern; kept thin and secure-by-default. |
| **flutter** | Experimental, 1 unit (tail) | Token Dart output, theme, app shell, API client, offline queue | Spec-level only: token golden files, Dart syntax of generated files; no `flutter test` is possible in this environment | One untested app; no toolchain here. The token pipeline already emits `tokens.dart`, so a future session can build on it. |
| **cross** | 15 units | Doctrine, token contract, base CSS, theme packs, templates of process | Schema validation | Shared contracts. |

**Dropped, with reasons.**

| Dropped | Reason |
|---|---|
| WordPress/PHP, Shopify Liquid, WooCommerce | Platform-bound, no portable module value, cannot be verified in this toolchain. The static kit plus a headless CMS-free approach covers the use cases. |
| Flask and Jinja as a track | FastAPI is the Python track; Flask apps' lessons are kept in `py-*` modules as framework-neutral logic. |
| Prisma as default | Drizzle is in 7 repos and keeps SQL visible; `db-postgres` sits behind ports. Prisma hardening (singleton, text safety, pool, LIKE escape) is `prisma-client-kit` in the backlog; apps that use Prisma keep their own client. |
| Tailwind v3 authoring | Output only: `tokens-build` emits a v3 preset for apps that cannot upgrade; no module is authored for v3. |
| Auth.js as default | Own sessions are simpler to test and fully offline; Auth.js re-stamps `iat`, which broke freshness checks once. An `authjs` recipe is backlog (`authjs-integration`); the lesson lives in `auth-sessions`. |
| Socket.IO and WebRTC | SSE plus polling covers the portfolio's real-time needs (`realtime-offline`); sockets add a stateful server tier. |
| Monorepo scaffolder (pnpm/turbo) | A single package with three entrypoints is enough and removes workspace-version drift, the most common source of breakage across the monorepo apps. |
| Hand-rolled OIDC provider | Large security surface, no archetype needs it. |

---

## 6. Design system architecture (checklist item 6)

The design system is the same contract as everything else (modules with `module.json`, tests, AGENT.md) plus a doctrine and a specimen. It is Tier A for the contract and Tier B for the library, because every archetype needs themed, accessible UI on day one.

### 6.1 Principles (the doctrine, written once in `design/doctrine/design-doctrine`)

1. One token contract; themes are data, never code.
2. Roles, not colours: components reference semantic roles (`canvas`, `ink-1`, `signal`, `state-critical-wash`), never hex, never a ramp step.
3. Dark mode is a selected palette, not an inversion.
4. Contrast is a build gate, not a review comment.
5. Status is never colour-only (mark, wash, line and ink, plus icon or text).
6. Density and radius are tokens; components do not hard-code spacing.
7. Motion respects reduced motion by default; elevation is a token ladder.
8. Every interactive primitive passes keyboard and axe tests before it ships.
9. Charts use the dataviz palette and carry a table or text alternative.
10. Product voice lives in `copy` modules and a lint, not in components.

The doctrine ships as markdown plus a machine-readable rule registry (`rules.json`) that `design-lint` and `contrast-gate` read, so the written rule and the enforced rule cannot diverge.

### 6.2 Token contract and format

One DTCG-style JSON contract, three layers:

| Layer | Content | Authored by |
|---|---|---|
| Raw | OKLCH ramps (neutral, accent, status), type scale, space, radius, shadow, motion primitives | `color-science` (OKLCH/APCA/WCAG math, ramp solver), `tokens-core` base |
| Semantic roles (the contract) | `canvas`, `surface-1/2/3`, `ink-1/2/3/inverse`, `line`, `signal`, `signal-ink`, `ring`; state roles `positive caution critical info`, each with `mark`, `wash`, `line`, `ink`; data-viz `viz-1..8` plus sequential and diverging ramps; `radius`, `density` | Every theme must define all of them for light and dark; the schema rejects an incomplete theme |
| Alias | shadcn names (`--background`, `--foreground`, `--primary`...), Tailwind names | Generated |

A theme file (`design/themes/themes-app-a/swiss-signal.theme.json`) declares: `$extends` the base, the neutral and accent ramps, which ramp steps feed each role in `light` and `dark`, `density`, `radius`, type pairing (from `type-and-fonts`), motion personality, and optional marketing overrides. A **contrast pair table** lives next to the contract (for example `ink-1 on canvas >= 7`, `ink-2 on surface-1 >= 4.5`, `signal-ink on signal >= 4.5`, each state `ink on wash >= 4.5`); `contrast-gate` evaluates every pair for every theme and mode and fails the build on any miss. Measured failures in the source palettes (documented in the design-tokens cluster) are fixed at port time; a theme with a failing pair cannot be merged.

### 6.3 Generation (`tokens-build`, dependency-free Node)

`foundry tokens build` reads the app's enabled themes and emits into `src/foundry/_generated/design/`:

| Output | Consumer |
|---|---|
| `tokens.css`: `:root[data-theme="swiss-signal"][data-mode="dark"] { --canvas: ...; }` per theme and mode | Next apps, static sites, Electron |
| `tailwind-theme.css`: Tailwind v4 `@theme inline { --color-canvas: var(--canvas); ... }` | Tailwind v4 apps (the default) |
| `tailwind-v3.preset.cjs` | Compatibility only |
| `shadcn.css` (HSL aliases) | Components copied from shadcn conventions |
| `tokens.json` and `tokens.hex.ts` / `tokens.hex.py` | Email, PDF, OG-image rendering; Python services |
| `tokens.dart` | Flutter (experimental) |
| `theme-color.json` | `<meta name="theme-color">` per theme and mode |

`--check` regenerates in memory and diffs against disk; it runs in `foundry check app` and in CI. `design-lint` forbids raw colour literals, ramp-step references and arbitrary Tailwind colour values in `src/`, so a theme change really changes everything.

### 6.4 Theme runtime

`theme-runtime`: SSR reads a cookie so the first paint is correct, a 1.2 KB inline pre-paint script sets `data-theme`, `data-mode` and `color-scheme` before hydration, `prefers-color-scheme` is the default, and a switcher component writes the cookie. `tenant-theming` lets a tenant supply one accent colour: `palette-solver` derives the ramp in OKLCH and clamps it until `contrast-gate` passes at runtime, so a client's brand colour can never produce an inaccessible UI.

### 6.5 Named themes

Names are neutral, never product-bound; the source mapping lives in `PROVENANCE.md` and here. All themes are JSON packs; an app enables the few it needs.

| Pack | Theme id | Character | Source of the design language |
|---|---|---|---|
| themes-app-a | **swiss-signal** | Swiss precision, signal-orange accent, dense tables | evntx |
| | **paper-blue** | Paper canvas, blue ink, calm and editorial | getfit (product-bound name retired) |
| | **night-grid** | Dark instrument-panel palette | harness |
| | **blueprint-paper** | Light twin of night-grid | harness |
| | **turf-paper** | Warm paper with turf-green signal | stridez |
| themes-app-b | **calm-blue** | Neutral calm blue for institutional apps | nitksaa, edubuddy, content-machine |
| | **warm-flare** | Warm OKLCH palette with a flare accent | picasso |
| | **dark-ops** | Operations dark theme | web-dashboard, dd directory |
| | **utility-warm** | Utilitarian warm neutral | gmblr |
| themes-marketing | **alabaster-gold**, **khadi-terracotta**, **dark-premium** (3 variants), **ops-dark**, **workshop-blue**, **cyber-glass**, **event-navy**, **quiet-luxury** | Marketing and landing languages built across the static and Next sites | marketing sites in the portfolio |
| themes-expressive (tail) | **violet-night**, **warm-stone**, **brisk-brutal**, **brand-not-beige**, **glass-night**, **ember**, **rust-gold** | Personality-heavy languages; each carries a written personality note (what it is for, what it is not) | tcktng, vep, planet-group, isw, mrko, cohost, dd |
| tokens-core | **foundry-plain** | Neutral baseline used by fixtures, docs and as the default when no theme is chosen | new |

Cautionary and not promoted: expenseflow crimson and clinicos slate (measured contrast or role gaps), rolo navy and violet (kept only as the Flutter reference palette). Core themes: 18 ids (5 + 4 + 8 marketing, where dark-premium has three variants, plus foundry-plain); 7 more in the tail pack, 25 in total.

### 6.6 Component layers (what `foundry add` installs)

| Layer | Modules | Notes |
|---|---|---|
| L3 primitives | `ui-package-scaffold` (class merge, a11y kit, test harness), `ui-button-field`, `ui-form-controls`, `ui-date-time`, `ui-overlays`, `ui-feedback`, `ui-status-metrics`, `ui-surfaces-nav` | Token-driven; no raw colours; each ships keyboard and axe tests. Where a source used a headless library the dependency is pinned in `stack.json` and recorded in the module's AGENT.md; hand-rolled overlays keep their focus-trap and return-focus tests. |
| L3 components | `ui-data-table`, `ui-command-keyboard`, `ui-form-flows`, `ui-boards-timeline` (tail), `chart-core`, `chart-kit` | Charts use `dataviz-palette`, have a data-table fallback, and respect reduced motion. |
| L4 patterns | `app-shell-dashboard`, `page-frame-states`, `admin-shell-panels`, `auth-screens`, `legal-identity`, `blog-markdown` | Compose L3 with registries (nav, permissions). |
| L4 templates | `tpl-page-templates`, `tpl-onboarding-portal`, `tpl-marketing`, `tpl-event-pages`, `astro-site-template` | Page-level, copy-in as app-owned files after scaffold. |
| Static equivalents | `static-ui-kit` (vanilla CSS controls, data display, editorial kit, safe HTML templating, forms), `static-search-kit` (tail) | Same tokens, no framework. |

### 6.7 Consumers

| Consumer | How it consumes |
|---|---|
| Next apps | `globals.css` imports `_generated/design/tokens.css` and `tailwind-theme.css`; `theme-runtime` in the root layout. |
| Static and Astro sites | Link `tokens.css`; a 1 KB script handles mode; `static-ui-kit` classes. No build-time framework dependency. |
| Electron | Same SPA bundle as Next-less React runtime (`spa-runtime`), same CSS. |
| Python services (PDF, email) | `tokens.hex.py` for brand colours in generated documents. |
| Flutter | `tokens.dart` plus a theme builder; golden-file verified only. |

### 6.8 Catalog and specimen

`design/specimen/specimen-catalog` builds a browsable app (static export, deployable anywhere): every theme by mode, every component and pattern in its states, the contrast table with pass/fail per pair, the type scale, the dataviz palettes, motion and elevation ladders, and the doctrine rules with links to their lint rule. It doubles as the visual regression baseline (Playwright screenshots per theme and mode are the only golden files). `foundry catalog build` also emits `catalog/CATALOG.md` for modules, so the design catalog and the module catalog are one navigation.

---

## 7. Archetypes, recipes and templates (checklist item 7)

### 7.1 Wave-1 archetypes

| Archetype | Track | Options | Default recipes | Distinctive modules | Journey (acceptance) |
|---|---|---|---|---|---|
| **saas-dashboard** | ts-next | `tenancy` none/app/rls; `billing` none/stripe/razorpay; `ai`; `preset` standard/internal-tool | staff-auth, rbac-audit-admin, ops-hardening (+ multi-tenancy, subscriptions, ai-assistant by option) | app-shell-dashboard, page-frame-states, tpl-page-templates, ui-data-table, ui-form-flows, theme-runtime, test-db-world, e2e-playwright-kit, a11y-gate | Sign in, create/edit/delete an entity through list and detail templates, see the audit entry, switch theme, sign out |
| **institution-os** (extends saas-dashboard) | ts-next | `domain` studio/school | + email-and-notifications, reports-and-import, payments-india, privacy-consent | membership-lifecycle, booking-capacity, workflow-kit, csv-import, reporting-kit, invoicing, gst-tax-engine, notifications | Enrol a member, book a class or session with capacity and waitlist, take payment, issue GST invoice, monthly report |
| **events-ticketing** | ts-next | `scanning` online/offline; `seatMaps` off | staff-auth, rbac-audit-admin, payments-india, email-and-notifications, realtime-offline | reservable-inventory, door-scanning, booking-capacity, tpl-event-pages, pdf-kit (tickets), seo-next-kit | Publish event, buy ticket (webhook replayed twice, one fulfilment), receive ticket PDF with QR, scan at door offline then sync |
| **content-engine** | ts-next | `social` none (providers deferred) | staff-auth, background-jobs, files-and-media, ai-assistant, seo-geo | content-calendar-approval, llm-core, llm-guardrails, ai-controls-ledger, ai-eval-review, jobs-queue, media-pipeline, blog-markdown | Draft with AI under budget, guardrails and honesty gate, approve, schedule, publish to the site feed |
| **marketing-site** | static | `variant` 8 marketing themes; `locale` | seo-geo | static-ui-kit, astro-site-template, seo-static-kit, themes-marketing, design-lint | Build, HTML audit, screenshots per theme, Lighthouse-equivalent static checks |
| **city-portal** (extends marketing-site) | static | `directory` data pack | seo-geo | directory-and-registry pages, data pack, monetisation blocks | Build with a sample registry, listing and detail pages, JSON-LD valid |
| **telegram-bot** | python | `expenseApprovals` | (python recipe set) | py-core, py-security-kit, py-data-runtime, telegram-py, auth-python-kit, py-backup-deploy, llm-kit-py | Message in (fake network), allow-list check, approval flow, backup and restore round trip |
| **desktop-shell** | electron | none | staff-auth (local) | electron-shell, spa-runtime, app-shell-dashboard, tokens | Packaged smoke: window opens, IPC allow-list, no remote content |
| **mobile-shell** (tail, experimental) | flutter | none | none | token Dart output, app shell, API client, offline queue | Token goldens and generated-file syntax only |

Wave 2, designed in the spec as `archetype.json` stubs but not built: **agency-ops**, **rental-host-ops**, **event-agency-finance**, **conference-ops**, **legal-matters**, and a **seat-maps** add-on for events-ticketing. Their unmet candidates sit in the backlog (versioned documents, provider slot scheduling, SLA escalation, Google Workspace clients).

### 7.2 Recipes (17), grouped into four build units

| Group (unit) | Recipe | Capability | Modules composed | Journey |
|---|---|---|---|---|
| recipes-identity | **staff-auth** | auth.session, auth.credentials, auth.passwordless | auth-primitives, http-guards, rate-limit, auth-sessions, auth-credentials, auth-passwordless, auth-screens (opt: auth-mfa-passkeys) | Sign in, `/me`, lockout after N failures, sign out; secret missing in production refuses boot |
| | **rbac-audit-admin** | rbac, audit.log, admin | rbac-core, rbac-enforcement, audit-log, admin-shell-panels, entitlements-flags (opt: admin-users) | Role without permission gets 403; the action appears in the audit viewer; hash chain verifies |
| | **multi-tenancy** | tenancy.app / tenancy.rls | tenancy-membership or tenancy-rls, tenancy-test-kit, tenant-theming | Two tenants, cross-tenant read returns zero rows, invite and switch tenant |
| | **privacy-consent** | consent, dsr | consent-privacy, legal-identity | Consent recorded, precedence honoured, data export and erasure |
| recipes-platform | **background-jobs** | jobs | jobs-queue, jobs-runtime, reliable-delivery, health-checks | Enqueue, worker run, retry, exactly-once effect under a double claim |
| | **files-and-media** | storage.blob, media.image | storage-driver, media-pipeline | Upload with type sniffing, variants, signed download |
| | **realtime-offline** | realtime, offline | realtime-offline, pwa-mobile-shell (opt) | Offline write queued, replayed on reconnect, conflict surfaced |
| | **search** | search.fts | search-pg, ui-command-keyboard, ui-data-table filters | Ranked results, filter state in the URL |
| | **ops-hardening** | security.headers, backup, health | security-headers-csp, health-checks, envelope-encryption, ssrf-fetch, db-integrity, pg-concurrency-resilience, backup-postgres, deploy-and-ci-kit, logging-redaction (opt: observability-tracing) | Headers present, ready check fails without secrets, backup then restore round trip |
| recipes-comms-money | **email-and-notifications** | email.send, notify | email, notifications, reliable-delivery | Event triggers email (log transport) and in-app notice; consent precedence respected |
| | **messaging-channels** | messaging.telegram, messaging.whatsapp | telegram-py (python track), whatsapp-cloud (tail), webhooks | Inbound webhook verified and deduplicated; outbound send gated |
| | **payments-india** | payments.charge, tax.gst, invoice | payments-core (razorpay adapter), gst-tax-engine, invoicing, ledger-double-entry, pdf-kit, webhooks | Order, signed webhook delivered twice, single fulfilment, GST invoice PDF |
| | **subscriptions** | billing.subscription | stripe-billing, entitlements-flags, payments-core, webhooks | Checkout completes via webhook, plan entitlement applies, downgrade enforced |
| recipes-ai-content | **ai-assistant** | ai.llm, ai.guardrails, ai.eval | llm-core, ai-controls-ledger, llm-guardrails, ai-eval-review | Structured output validated, usage ledger row, budget stop, refusal path |
| | **seo-geo** | seo | seo-next-kit or seo-static-kit, legal-identity, blog-markdown (opt: seo-audit) | Build, JSON-LD, sitemap, OG cards, audit passes |
| | **reports-and-import** | import.csv, export.csv, report | csv-import, csv-safe-export, reporting-kit, chart-kit, pdf-kit | Import with row errors and resume, formula-safe export, scheduled report |
| | **india-locale** | locale.in, i18n | locale-kit (INR, lakh grouping, IST, PAN/GSTIN validators), i18n-core, gst-tax-engine | Formatting snapshots, identifier validators |

### 7.3 Page templates (copy-in, app-owned after scaffold)

| Template unit | Templates | Composes |
|---|---|---|
| tpl-page-templates | list page, detail page, settings page, review desk, billing and pricing pages | ui-data-table, ui-form-flows, page-frame-states, app-shell-dashboard |
| tpl-onboarding-portal | onboarding wizard, client approval portal, token-link pages, public portal shell | ui-form-flows, workflow-kit (opt: auth-access-keys) |
| tpl-marketing | landing, sections, pricing, public shell | static-ui-kit tokens, seo-next-kit |
| tpl-event-pages | event page, ticket and event-day UI | reservable-inventory, door-scanning |
| astro-site-template | multi-tenant static site, directory and registry pages, editorial lifecycle | static-ui-kit, seo-static-kit |
| (saas-dashboard archetype) | dashboard home | chart-kit, ui-status-metrics |

---

## 8. Quality bar and verification (checklist item 8)

### 8.1 Per-module gates

| Command | Contents | Time budget |
|---|---|---|
| `foundry check module <id>` | Static rules R01 to R14, then typecheck (strict), unit, port-contract tests against every adapter, lesson tests, integration tests (needs Postgres 16, PGlite where equivalent), offline smoke under a network guard | 1 to 3 minutes |
| `foundry verify module <id>` | Install-test: copy only the module's `requires` closure into a blank fixture app of its track; install, typecheck, run the copied tests, run the smoke, boot with a generated env | 2 to 6 minutes |
| `foundry verify upgrade <id>` | Previous commit installed, local edit applied, upgrade, assertions (4.6) | 1 minute |
| `foundry check --all` | Every module plus `catalog build --check`, `tokens build --check`, `contrast-gate`, `design-lint` | CI |

### 8.2 Mechanical rules (R01 to R14, in `tools/conformance`)

| Rule | Check |
|---|---|
| R01 | `module.json` validates against the schema; `id` equals directory; version is semver |
| R02 | Required files exist; AGENT.md has the required H2 headings in order |
| R03 | CHANGELOG top entry equals version; `breaking` entries link `UPGRADE.md`; `security` entries carry an advisory id |
| R04 | Import graph (TypeScript compiler API; Python `ast`): every `@foundry/x` imported is in `requires.modules`; no deep imports outside `exports`; no cycles; every npm import is in `npm` and pinned by `stack.json` |
| R05 | Layer direction: only same-or-lower layer dependencies; `src/` never imports `adapters/`, `mounts/` |
| R06 | `src/` does not import `next`, `react`, `fs`, or touch `process.env` |
| R07 | Env rule: `secret: true` has no default; every env name used in code is declared; only `config-env` reads `process.env`; no `process.env.X ?? "literal"` for sensitive names |
| R08 | Secret, brand and domain scan: generated denylist (all 25 repo names, client brands, product names, personal domains, key prefixes, high-entropy strings) over module files except `PROVENANCE.md` |
| R09 | Every `lessons[].enforcedBy` exists, is non-empty, and is referenced by a test that asserts |
| R10 | The package surface equals `exports`; no export missing from the manifest |
| R11 | UI modules: no raw colour literals or ramp steps (`design-lint`); every interactive primitive has a keyboard test and an axe test |
| R12 | DB: `fnd_` prefix; migrations append-only (`migrations.lock` hash); destructive statements need `-- foundry:breaking`; `tenant` tables have policies |
| R13 | Docs limits: README at most 40 lines, its example compiles; AGENT.md at most 300 lines |
| R14 | Tests run with the network guard (`FOUNDRY_NO_NETWORK=1` patches `fetch`, `http`, `net`, and Python sockets to throw); only adapters marked `network: external` may be skipped, never run |

### 8.3 Lessons as tests

Each lesson has a negative test: it constructs the unsafe situation and asserts the guard fires (secret missing in production refuses boot; CSV cell starting with `=` is neutralised; SSRF fetch rejects private and metadata addresses and DNS rebinding; a webhook delivered twice produces one fulfilment; revoke-all is one statement; redaction removes tokens from log output; cron endpoints require a signed link). The adversarial verifier (8.6) checks that deleting the guard fails the test.

### 8.4 End-to-end test of a generated app (`tests/sample-apps`)

On every Foundry change that touches a module, a recipe or an archetype:

1. `foundry new` generates each wave-1 sample into a temp dir: `saas-dashboard` with `--with email-and-notifications,payments-india,reports-and-import --option tenancy=rls --option ai=true`, a `marketing-site`, a `telegram-bot`, a `desktop-shell`.
2. `pnpm install --frozen-lockfile` (or `pip install` into a fresh venv), typecheck, lint, `design-lint`, `tokens build --check`, unit tests copied with the modules.
3. Build (`next build`, `astro build`), boot against real Postgres 16, `foundry doctor` clean, `foundry env check` clean.
4. Playwright journeys from the archetype and recipes (sign in, CRUD, audit, tenant isolation, payment webhook replay, import, report, theme switch); axe on key pages; screenshots per theme compared to the specimen baseline.
5. `foundry status` reports all current; then the upgrade step: bump a patch in two modules, `foundry upgrade`, rerun journeys.
6. The Python sample runs pytest and ruff against a fake Telegram transport; Electron runs the headless smoke.

### 8.5 Maturity badges (shown in `CATALOG.md`)

`unit` (check passes), `install` (verify passes in a blank fixture), `e2e` (used by a passing sample app). A module cannot be `stable` below `install`. Tail units may ship at `unit` only and say so.

### 8.6 Adversarial verification in the build

Every Tier B and C unit is checked by a second agent that did not write it: it re-runs the gates from a clean checkout, mutates one lesson guard to confirm the lesson test fails, scans for hidden coupling (an import that only works inside Foundry), and checks AGENT.md against reality. Findings block the unit.

---

## 9. Discovery by a future Claude Code session (checklist item 9)

An empty directory, a prompt like "build me a booking app with payments and an admin panel":

1. The user-scope `foundry` skill (installed once by `foundry install-claude`) loads: it knows `FOUNDRY_HOME` and says "read FOUNDRY.md, then run `foundry plan`". If it is not installed, the user's CLAUDE.md pointer or an explicit "use Foundry" does the same; `foundry install-claude --print` shows exactly what would be written before anything changes.
2. Claude reads `FOUNDRY.md` (at most 100 lines, below), runs `foundry list --archetypes`, picks `institution-os` (domain studio), runs `foundry plan ... --with payments-india,email-and-notifications`, reads the conflicts and env summary aloud, then `foundry new`.
3. The generated app has a `CLAUDE.md` with a synced table of installed modules (id, version, one line, AGENT.md path), the rules ("never edit `_generated/`, never read `process.env`, add capability with `foundry add`, check with `foundry doctor`"), and each module's AGENT.md copied beside its code, so the next session in that app needs no Foundry checkout to understand it.
4. When the need is not in the catalog, `foundry search` says so; the session checks `docs/synthesis/BACKLOG.md`, then writes an app-local module following `process/authoring` (which `foundry check module` can validate in place) and proposes upstreaming it.

Draft of the entry document:

```markdown
# Foundry (read this first)

Foundry is Nikhil's reusable app framework. New app = pick an archetype, add recipes.
Everything works offline from this repo. Run commands with `foundry` (or `node tools/cli/foundry.mjs`).

## Decide
| You want | Use |
|---|---|
| Authenticated dashboard / admin | archetype saas-dashboard |
| Studio, school, membership, bookings | archetype institution-os |
| Events, tickets, door scanning | archetype events-ticketing |
| AI-assisted content, scheduling, publishing | archetype content-engine |
| Marketing or SEO site; city directory | archetype marketing-site; city-portal |
| Telegram bot / Python service | archetype telegram-bot |
| Desktop app | archetype desktop-shell |
| One capability on an existing app | `foundry add <recipe>` (17 recipes: `foundry list --recipes`) |

## Do
1. `foundry search "<need>"` then `foundry show <id>`
2. `foundry plan <archetype> --with <recipes> --option k=v --theme <t>`   (writes nothing)
3. `foundry new <dir> --archetype <id> --with <recipes> --theme <t>`
4. `cp .env.example .env.local`, fill secrets (never invent defaults), `pnpm db:up && pnpm db:migrate && pnpm dev`
5. Later: `foundry add <recipe|module>`, `foundry status`, `foundry upgrade`

## Rules
- Modules are copied to `src/foundry/<id>/`; import as `@foundry/<id>`. Edit them if you must; `foundry status` tracks it.
- Never edit `src/foundry/_generated/`. Never read `process.env` outside config. Secrets have no defaults.
- Colours come from tokens only (`design-lint` enforces). Themes: `foundry theme list`.
- Every module has AGENT.md: read it before using the module.
- Not in the catalog? Check docs/synthesis/BACKLOG.md, then write an app-local module per process/authoring.

## Where things are
catalog/CATALOG.md  capabilities/  archetypes/  recipes/  modules/  design/  stack/  advisories/  docs/
```

Generated aids: `catalog/catalog.json` for programmatic search, `catalog/CATALOG.md` for reading, slash commands `/foundry-new`, `/foundry-add`, `/foundry-upgrade` (thin wrappers that tell Claude which CLI calls to make).

---

## 10. Build plan shape (checklist item 10)

### 10.1 Counts

156 units, estimated 183 agent-days (M counted as 1 day, L as 1.5, S as 0.5; 100 M, 55 L, 1 S). Each L unit declares in its brief the seam where it splits in two if it overruns a day (for example `llm-core` splits at drivers and gateway versus structured output; `pdf-kit` at document-lib versus Chromium renderer; `email` at sender versus templates and deliverability), so the one-agent-one-day constraint is kept by contract, not by hope.

| Tier | Units | Layers (units) | What it is |
|---|---|---|---|
| **A: kernel, toolchain, design contract** | 22 | tooling 9, foundation 7, design 2, process 2, platform 1, ui 1 | Everything the rest depends on. Gate: a toy archetype of 3 kernel modules, 1 ui module and one theme generates, installs, upgrades and verifies. |
| **B: modules, design library, patterns** | 115 | platform 69, ui 22, tooling 10, design 8, foundation 4, vertical 1, template 1 | The parts. Four dependency waves: (B1) identity and data cores; (B2) integrations, AI, ops; (B3) UI library, shells, domain, themes; (B4) python and static families. |
| **C: archetypes, templates, recipes, integration** | 19 | template 12, vertical 5, process 1, tooling 1 | The products: 9 archetypes, 4 page-template units, 4 recipe units (17 recipes), `foundry-entry`, `sample-app-e2e`. Gate: all sample apps green, upgrade step green. |

By layer across tiers: platform 70, ui 23, tooling 20, template 13, foundation 11, design 10, vertical 6, process 3. By track: ts-next 110, cross 15, node 11, python 9, static 8, electron 2, flutter 1.

By deliverable class: about 131 module-shaped directories (87 under `modules/`, 44 under `design/`), 9 archetypes, 17 recipes (4 units), 6 tool units, 3 stack profiles, 2 process units, 1 test unit.

### 10.2 Tier A detail (22 units, three waves)

- A1 (parallel, no dependencies): `foundry-schemas`, `stack-ts`, `kernel-core`, `color-science`, `tokens-core`.
- A2: `cli-core`, `cli-install`, `ports-container`, `config-env`, `logging-redaction`, `money-core`, `locale-kit`, `tokens-build`, `base-css`, `theme-runtime`, `ui-package-scaffold`, `conformance-runner`.
- A3: `verify-harness`, `contrast-gate`, `design-doctrine`, `test-db-world`, `agent-and-authoring-kit`.

### 10.3 Unit template (so the spec author can generate units uniformly)

Every module unit has `dest` = its directory, `deliverables` = the files in 2.1, `acceptance` = "`foundry check module <id>` and `foundry verify module <id>` exit 0; every manifest lesson has an enforcing test; CHANGELOG has the 1.0.0 entry; AGENT.md headings present; PROVENANCE.md lists the sources", `sources` = repos and paths from the candidate records (`take` states what to extract), and `depends_on` = same-or-earlier-tier units from `requires.modules`.

### 10.4 Cut line

Core build = 141 units (156 minus 15 tail). Tail units are flagged and deferrable without breaking any core unit (no non-tail unit hard-depends on a tail unit; recipes reference them as options):

`auth-mfa-passkeys`, `admin-users`, `auth-access-keys`, `whatsapp-cloud`, `seo-audit`, `observability-tracing`, `quality-budget-gates`, `task-checklist`, `stock-ledger`, `themes-expressive`, `ui-boards-timeline`, `static-search-kit`, `requirements-trace-kit`, `mobile-shell`, `scraping-ingestion`.

If the spec author must reach 150 or below: fold `themes-app-b` into `themes-app-a`, `ui-date-time` into `ui-form-controls`, `reliable-delivery` into `jobs-runtime`, `db-integrity` into `db-postgres`, `cli-install` into `cli-core`, and `tpl-event-pages` into `events-ticketing`; each fold loses only a seam, not a capability.

### 10.5 Coverage (mechanically derived)

| Priority | Candidates (unique ids) | Absorbed | Parked |
|---|---|---|---|
| P0 | 82 | 82 | 0 |
| P1 | 274 | 263 | 11 |
| P2 | 165 | 72 | 93 |
| Total | 521 | 417 | 104 |

Why the 11 P1 candidates are parked (full list in Appendix B): `authjs-integration` (alternative to the default; backlog recipe), `prisma-client-kit` (Prisma is not a baseline; hardening kit later), `py-storage-driver` (no Python archetype needs blobs yet), `api-operation-registry` (no wave-1 archetype exposes a public API), `telegram-bot-node` (Python is the bot track), `web-push` (hand-rolled push crypto needs RFC 8291 test vectors and an archetype that sends push), `google-workspace-client` and `google-workspace-py` (agency-product specific; wave 2), `escalation-sla-engine`, `versioned-document`, `provider-slot-scheduler` (wave-2 archetypes: legal-matters, rental-host-ops and agency-ops). Each returns to the plan the moment an archetype pulls it.

### 10.6 Deliberately NOT built

- Wave-2 archetypes (agency-ops, rental-host-ops, event-agency-finance, conference-ops, legal-matters, seat-maps); only stubs are specified.
- Prisma kit, Auth.js recipe, OIDC provider, Socket.IO, WebRTC.
- WordPress, PHP, Shopify, WooCommerce, Flask, Jinja tracks.
- Scraping and ingestion beyond a tail unit (source-rights and terms-of-service risk), web push, Google Workspace clients, Telegram for Node.
- Flutter beyond a token-and-shell experiment (no toolchain here).
- A monorepo scaffolder; a hosted registry, publishing pipeline or telemetry; multi-version resolution; a visual builder; a plugin system for third-party modules; Storybook (the specimen replaces it).
- 93 P2 candidates and 11 P1 candidates (Appendix B).

### 10.7 Main risks and mitigations

| Risk | Why it matters | Mitigation |
|---|---|---|
| The contribution-point and aggregator machinery (`cli-core`, `conformance-runner`) is the keystone | A bug there corrupts every composition | Tier A gate with a toy archetype before any Tier B starts; kit-level tests with fixture modules; `foundry doctor` detects drift |
| Hollow modules: extracted code looks reusable but never ran outside its source repo | The most likely way this plan fails silently | Ports with in-memory adapters, install-test into a blank fixture, maturity badges, the sample-app e2e as the real exam |
| Agent verification theatre (tests that assert nothing) | Quality bar becomes self-reported | Negative lesson tests, R09, mutation check by the adversarial verifier, independent re-run from a clean checkout |
| 183 agent-days against shared files | Merge contention and cross-unit drift | One owner directory per unit, generated shared files, port contract tests defined before consumers; spec author orders waves by `depends_on` |
| Port-contract drift between modules | Composition breaks while each unit passes | Contracts live with the offering module; consumers import them from `/testing`; `verify recipe` composes real modules |
| PGlite is not Postgres | RLS, triggers and advisory locks behave differently | Real Postgres 16 for tenancy, integrity, concurrency and queue units; PGlite only for fast unit tests |
| Third-party drift (Next 15 vs 16, Tailwind, Drizzle) | Apps break on upgrade | One pin file, `foundry stack check`, non-gating Next 16 canary |
| Copy-in drift in apps | Fixes never reach apps | Lock, three-way merge, advisories, fleet scan; aggregators generated so they never conflict |
| Security regression of the planet-group kind | A default secret reappears | R07 plus boot guard plus lesson tests; scanner R08; AGENT.md "Never do" |
| Flutter and Electron fidelity | Unverified claims | Flutter explicitly experimental and spec-level; Electron smoke only; maturity badges say so |
| Over-scope of tail units | Time spent on low-pull work | Cut line; no non-tail unit depends on a tail unit |

### 10.8 What this proposal asks the spec author to preserve

1. Archetypes and recipes as units with journeys, not as docs.
2. The module contract (manifest, AGENT.md headings, lessons as tests) as the single quality surface.
3. Generated aggregators and thin app-owned wiring; no text-patching of app files.
4. The lock file plus three-way merge as the answer to "how do fixes reach copied apps".
5. The secret rule and the planet-group test.
6. The token contract, contrast gate, themes as JSON packs, specimen as the catalog.

---

## Appendix A. Unit consolidation map (generated from the working plan)

Every unit owns exactly one destination directory. `Absorbs` lists the candidate ids from the 10 cluster JSONs that the unit covers. Units flagged `tail` are below the cut line (see section 10.4). Effort: M is at most 1 agent-day, L is at most 1.5 agent-days with pre-declared split seams.

### Tier A: kernel, toolchain, design contract (22 units)

| Unit | Layer | Track | Eff | Tail | Destination | Absorbs (candidate ids) |
|---|---|---|---|---|---|---|
| foundry-schemas | tooling | node | M |  | `tools/schemas` | (new: Foundry-native, no source candidate) |
| cli-core | tooling | node | L |  | `tools/cli` | node-cli-conventions |
| cli-install | tooling | node | L |  | `tools/cli-install` | (new: Foundry-native, no source candidate) |
| conformance-runner | tooling | node | L |  | `tools/conformance` | arch-rules-enforcer, ci-guard-scanners, release-gate-runner, repo-integrity-check, shell-conformance-tests, shell-conventions-and-lint, test-source-invariants, verify-all-gate |
| verify-harness | tooling | node | M |  | `tools/verify` | offline-smoke-harness, test-kit-node |
| stack-ts | tooling | ts-next | M |  | `stack/ts-next` | monorepo-ts-baseline |
| test-db-world | tooling | ts-next | L |  | `modules/dev/test-db-world` | demo-mode-seed-guard, seeded-data-rng, vitest-pglite-kit |
| kernel-core | foundation | ts-next | M |  | `modules/kernel/kernel-core` | data-layer-conventions, drizzle-schema-helpers, error-model, ids-ulid-prefixed, server-action-result-contract |
| config-env | foundation | ts-next | L |  | `modules/kernel/config-env` | boot-guard-readiness, config-env, secret-resolver |
| logging-redaction | foundation | ts-next | M |  | `modules/kernel/logging-redaction` | request-context, secret-redaction, structured-logging |
| money-core | foundation | ts-next | M |  | `modules/kernel/money-core` | money-core |
| locale-kit | foundation | ts-next | L |  | `modules/kernel/locale-kit` | core-utils, date-tz-kit, format-locale, india-identifiers |
| ports-container | foundation | ts-next | M |  | `modules/kernel/ports-container` | ports-adapters-di, typed-event-bus |
| color-science | foundation | ts-next | M |  | `design/tokens/color-science` | color-science |
| tokens-core | design | cross | L |  | `design/tokens/tokens-core` | tokens-core |
| tokens-build | tooling | node | M |  | `design/tokens/tokens-build` | tokens-build |
| contrast-gate | tooling | node | M |  | `design/tokens/contrast-gate` | contrast-gate, ui-guard-tests |
| base-css | design | cross | M |  | `design/tokens/base-css` | base-css |
| theme-runtime | platform | ts-next | M |  | `design/tokens/theme-runtime` | display-preferences, theme-runtime, theme-switcher |
| design-doctrine | process | cross | M |  | `design/doctrine/design-doctrine` | design-doc-and-brief-templates, design-doctrine, ui-conventions-contract |
| ui-package-scaffold | ui | ts-next | M |  | `design/ui/ui-package-scaffold` | class-merge-cn, ui-a11y-kit, ui-package-scaffold |
| agent-and-authoring-kit | process | cross | L |  | `process/authoring` | adr-kit, agent-rules-file, architecture-contract-template, audit-and-review-protocol, claude-config-kit, engineering-doc-templates, parallel-agent-playbook, prd-template-pack, project-memory-protocol, skill-frontmatter-parser, sop-runbook-templates |

### Tier B: modules, design library, patterns (115 units)

| Unit | Layer | Track | Eff | Tail | Destination | Absorbs (candidate ids) |
|---|---|---|---|---|---|---|
| auth-primitives | platform | ts-next | M |  | `modules/identity/auth-primitives` | auth-password-hashing, auth-tokens-signed, cron-endpoint-guard, signed-links-cron-auth |
| http-guards | platform | ts-next | M |  | `modules/identity/http-guards` | auth-request-guards, input-guards, request-input-guards, safe-redirect, schema-validation-kit |
| rate-limit | platform | ts-next | M |  | `modules/identity/rate-limit` | auth-login-throttle, client-ip-trusted-proxy, rate-limit-core, rate-limit-redis-lockout |
| auth-sessions | platform | ts-next | M |  | `modules/identity/auth-sessions` | auth-sessions |
| auth-credentials | platform | ts-next | M |  | `modules/identity/auth-credentials` | auth-bootstrap, auth-credential-lifecycle, auth-single-operator-gate |
| auth-passwordless | platform | ts-next | M |  | `modules/identity/auth-passwordless` | auth-magic-link, auth-otp-signin |
| auth-mfa-passkeys | platform | ts-next | L | tail | `modules/identity/auth-mfa-passkeys` | auth-mfa-totp, auth-passkeys |
| auth-screens | ui | ts-next | M |  | `design/patterns/auth-screens` | auth-screens-kit, auth-ui-screens |
| auth-python-kit | platform | python | M |  | `modules/py/auth-python-kit` | auth-python-session-kit, auth-telegram-access |
| rbac-core | platform | ts-next | M |  | `modules/identity/rbac-core` | rbac-core, rbac-custom-roles-grants |
| rbac-enforcement | platform | ts-next | M |  | `modules/identity/rbac-enforcement` | auth-route-wall, authz-testkit, rbac-action-guards, rbac-ui-gates |
| tenancy-rls | platform | ts-next | L |  | `modules/identity/tenancy-rls` | db-least-privilege-role, pg-rls-policy-kit, tenancy-rls-postgres |
| tenancy-test-kit | tooling | ts-next | M |  | `modules/dev/tenancy-test-kit` | tenancy-isolation-guard, test-rls-golden-acceptance |
| tenancy-membership | platform | ts-next | M |  | `modules/identity/tenancy-membership` | tenancy-app-scoped, tenancy-membership-invites |
| entitlements-flags | platform | ts-next | M |  | `modules/identity/entitlements-flags` | entitlements-plans, feature-flags-settings, kill-switch-flags |
| admin-users | platform | ts-next | M | tail | `modules/identity/admin-users` | admin-broadcast-maintenance, admin-user-management, operator-identity-break-glass |
| auth-access-keys | platform | ts-next | M | tail | `modules/identity/auth-access-keys` | auth-access-links, auth-api-keys, signed-public-api |
| db-postgres | foundation | ts-next | M |  | `modules/data/db-postgres` | db-client-postgres, db-migrate-runner, db-ops-guards |
| db-integrity | platform | ts-next | M |  | `modules/data/db-integrity` | db-document-numbering, db-integrity-triggers, db-soft-delete-recycle-bin |
| pg-concurrency-resilience | platform | ts-next | M |  | `modules/data/pg-concurrency-resilience` | cache-kit, pg-concurrency-toolkit, retry-backoff |
| jobs-queue | platform | ts-next | L |  | `modules/data/jobs-queue` | jobs-queue |
| jobs-runtime | platform | ts-next | M |  | `modules/data/jobs-runtime` | cron-http-tick, job-batch-fairness, job-runs-ledger, scheduler-core |
| reliable-delivery | platform | ts-next | M |  | `modules/data/reliable-delivery` | due-item-dispatch, exactly-once-send-claim, outbox-core |
| realtime-offline | platform | ts-next | L |  | `modules/data/realtime-offline` | offline-write-queue, optimistic-concurrency, pg-event-log-cursor, polling-etag-hook, sse-event-stream |
| storage-driver | platform | ts-next | L |  | `modules/data/storage-driver` | storage-driver, storage-file-route |
| media-pipeline | platform | ts-next | M |  | `modules/data/media-pipeline` | assets-metadata-service, image-variants-sharp, upload-validate-sniff |
| search-pg | platform | ts-next | M |  | `modules/data/search-pg` | list-filter-state, search-endpoint-registry, search-pg-trgm-fts |
| csv-safe-export | platform | ts-next | M |  | `modules/data/csv-safe-export` | csv-export, csv-import-export, csv-safe |
| csv-import | platform | ts-next | L |  | `modules/data/csv-import` | csv-decode-resumable-import, csv-import-engine, csv-import-wizard-ui |
| py-data-runtime | platform | python | L |  | `modules/py/py-data-runtime` | py-pg-job-queue, py-sqlalchemy-db-kit, py-sqlite-data-layer, py-supervised-loops |
| integration-kit | foundation | ts-next | M |  | `modules/integrations/integration-kit` | idempotency-store, integration-kit |
| webhooks | platform | ts-next | L |  | `modules/integrations/webhooks` | webhook-inbound, webhook-outbound |
| email | platform | ts-next | L |  | `modules/integrations/email` | email-bulk-guardrails, email-deliverability, email-sender, email-templates |
| notifications | platform | ts-next | L |  | `modules/integrations/notifications` | alert-gating, consent-precedence-rules, digest-builder, in-app-notifications, message-template-editor-ui, notification-dispatcher, outbound-send-policy |
| whatsapp-cloud | platform | ts-next | L | tail | `modules/integrations/whatsapp-cloud` | sms-gateway, whatsapp-cloud |
| telegram-py | platform | python | L |  | `modules/py/telegram-py` | telegram-bot-py, telegram-notify-py |
| payments-core | platform | ts-next | L |  | `modules/integrations/payments-core` | payment-fulfilment-idempotent, payment-gateway-core, razorpay-client |
| stripe-billing | platform | ts-next | L |  | `modules/integrations/stripe-billing` | billing-entitlements-lifecycle, stripe-billing-engine, usage-metering-wallet |
| gst-tax-engine | vertical | ts-next | M |  | `modules/integrations/gst-tax-engine` | gst-tax-engine |
| invoicing | platform | ts-next | M |  | `modules/integrations/invoicing` | invoice-engine, invoice-receipts-collections |
| ledger-double-entry | platform | ts-next | M |  | `modules/integrations/ledger-double-entry` | ledger-double-entry |
| pdf-kit | platform | ts-next | L |  | `modules/integrations/pdf-kit` | pdf-document-templates, pdf-lib-documents, pdf-render-chromium, print-css-pagination-kit, zip-writer |
| llm-core | platform | ts-next | L |  | `modules/ai/llm-core` | llm-drivers, llm-gateway, llm-pricing, llm-structured-output |
| ai-controls-ledger | platform | ts-next | M |  | `modules/ai/ai-controls-ledger` | ai-controls, llm-usage-ledger |
| llm-guardrails | platform | cross | M |  | `modules/ai/llm-guardrails` | ai-fact-grounding, ai-feature-doctrine, llm-guardrails |
| ai-eval-review | platform | ts-next | L |  | `modules/ai/ai-eval-review` | ai-eval-harness, ai-review-queue, eval-harness |
| llm-kit-py | platform | python | L |  | `modules/py/llm-kit-py` | ai-honesty-gate-py, llm-kit-py |
| legal-identity | ui | ts-next | M |  | `design/patterns/legal-identity` | legal-pages-kit, public-static-pages-kit, site-identity |
| seo-next-kit | platform | ts-next | M |  | `modules/content/seo-next-kit` | brand-assets-kit, og-brand-assets, og-share-card, seo-jsonld, seo-next-kit |
| seo-static-kit | platform | static | M |  | `modules/content/seo-static-kit` | deploy-vercel-static-hosts, seo-html-audit-gate, seo-static-site-kit |
| seo-audit | tooling | node | M | tail | `modules/dev/seo-audit` | a11y-static-audit, seo-audit, seo-html-parsers |
| blog-markdown | ui | ts-next | M |  | `design/patterns/blog-markdown` | blog-engine, markdown-lite-renderer, markdown-safe-renderer, ui-markdown-lite |
| i18n-core | foundation | ts-next | M |  | `modules/content/i18n-core` | i18n-core |
| consent-privacy | platform | ts-next | L |  | `modules/content/consent-privacy` | consent-and-cookie-ui, consent-attribution, consent-ledger, dsr-export-erasure |
| chart-core | ui | ts-next | M |  | `design/ui/chart-core` | chart-frame, dataviz-math, ui-chart-kit-a11y |
| chart-kit | ui | ts-next | M |  | `design/ui/chart-kit` | chart-bars, chart-heatmap-grid, chart-line-area, chart-micro-meters |
| reporting-kit | platform | ts-next | M |  | `modules/analytics/reporting-kit` | metric-registry, report-delivery, report-page-kit |
| security-headers-csp | platform | ts-next | M |  | `modules/ops/security-headers-csp` | security-headers-csp |
| health-checks | platform | ts-next | M |  | `modules/ops/health-checks` | health-checks, status-banners |
| audit-log | platform | ts-next | M |  | `modules/ops/audit-log` | audit-hash-chain, audit-log |
| envelope-encryption | platform | ts-next | M |  | `modules/ops/envelope-encryption` | credential-vault-byok, envelope-encryption |
| ssrf-fetch | platform | ts-next | L |  | `modules/ops/ssrf-fetch` | ssrf-safe-fetch |
| deploy-and-ci-kit | platform | ts-next | L |  | `modules/ops/deploy-and-ci-kit` | ci-github-actions, docker-kit-node, hardened-static-server, http-hardening-express, railway-deploy-kit |
| backup-postgres | platform | ts-next | M |  | `modules/ops/backup-postgres` | backup-postgres-node |
| e2e-playwright-kit | tooling | ts-next | L |  | `modules/dev/e2e-playwright-kit` | e2e-playwright-kit |
| a11y-gate | tooling | ts-next | M |  | `modules/dev/a11y-gate` | a11y-gate |
| observability-tracing | platform | ts-next | M | tail | `modules/ops/observability-tracing` | observability-tracing-sentry |
| quality-budget-gates | tooling | ts-next | M | tail | `modules/dev/quality-budget-gates` | quality-budget-gates |
| stack-python | tooling | python | M |  | `stack/python` | pytest-ruff-dualdb-baseline, test-fake-network-py |
| py-core | foundation | python | M |  | `modules/py/py-core` | integration-kit-py, py-locale-time-kit, python-strict-input-models, secret-redaction-py |
| py-security-kit | platform | python | L |  | `modules/py/py-security-kit` | fastapi-security-kit, python-health-and-safe-boot, ssrf-guard-py |
| py-backup-deploy | platform | python | M |  | `modules/py/py-backup-deploy` | backup-restore-sqlite-py, credentials-vault-py, deploy-systemd-vps, docker-kit-python, render-blueprint, s3-offsite-py |
| stack-static | tooling | static | M |  | `stack/static` | (new: Foundry-native, no source candidate) |
| workflow-kit | platform | ts-next | L |  | `modules/domain/workflow-kit` | approval-chain, intake-review-queue, rule-checks-with-override, workflow-state-machine |
| reservable-inventory | platform | ts-next | L |  | `modules/domain/reservable-inventory` | reservable-inventory-core, waitlist-offers |
| door-scanning | platform | ts-next | M |  | `modules/domain/door-scanning` | offline-scan-queue, qr-svg-encoder, scanner-ui, ui-qr-code-scanner |
| booking-capacity | platform | ts-next | M |  | `modules/domain/booking-capacity` | booking-core, capacity-booking-waitlist, pricing-rules-quote |
| membership-lifecycle | platform | ts-next | M |  | `modules/domain/membership-lifecycle` | membership-lifecycle, referral-program-rules |
| crm-pipeline | platform | ts-next | M |  | `modules/domain/crm-pipeline` | crm-pipeline-core, lead-scoring-signals |
| content-calendar-approval | platform | ts-next | L |  | `modules/domain/content-calendar-approval` | content-calendar-approval, post-preview-frames |
| task-checklist | platform | ts-next | M | tail | `modules/domain/task-checklist` | field-job-checklist-portal, recurring-checklist, task-core |
| stock-ledger | platform | ts-next | M | tail | `modules/domain/stock-ledger` | stock-ledger |
| type-and-fonts | design | cross | M |  | `design/tokens/type-and-fonts` | font-pipeline, type-system |
| motion-and-elevation | design | ts-next | M |  | `design/tokens/motion-and-elevation` | motion-tokens, surface-elevation, ui-motion-primitives |
| dataviz-palette | design | ts-next | M |  | `design/tokens/dataviz-palette` | chart-palette-tokens, dataviz-palette |
| tenant-theming | design | ts-next | M |  | `design/tokens/tenant-theming` | palette-solver, tenant-accent |
| themes-app-a | design | cross | M |  | `design/themes/themes-app-a` | theme-presets-app |
| themes-app-b | design | cross | M |  | `design/themes/themes-app-b` | (new: Foundry-native, no source candidate) |
| themes-marketing | design | static | M |  | `design/themes/themes-marketing` | theme-presets-marketing |
| themes-expressive | design | cross | M | tail | `design/themes/themes-expressive` | design-language-personalities, theme-presets-expressive |
| design-lint | tooling | node | L |  | `design/tokens/design-lint` | copy-lint, copy-registry, design-lint |
| specimen-catalog | ui | ts-next | L |  | `design/specimen/specimen-catalog` | component-gallery, design-specimen |
| ui-button-field | ui | ts-next | M |  | `design/ui/ui-button-field` | ui-button, ui-form-field |
| ui-form-controls | ui | ts-next | L |  | `design/ui/ui-form-controls` | ui-form-controls, ui-form-rhf-zod, ui-specialised-inputs |
| ui-date-time | ui | ts-next | M |  | `design/ui/ui-date-time` | ui-calendar-grids, ui-date-time-pickers |
| ui-overlays | ui | ts-next | M |  | `design/ui/ui-overlays` | ui-confirm-consequence-dialogs, ui-overlays, ui-overlays-headless |
| ui-feedback | ui | ts-next | M |  | `design/ui/ui-feedback` | page-skeleton-kit, ui-feedback-states, ui-query-state-freshness, ui-toast |
| ui-status-metrics | ui | ts-next | M |  | `design/ui/ui-status-metrics` | stat-tile, tone-variants, ui-money-display, ui-stat-metric, ui-status-tones |
| ui-data-table | ui | ts-next | L |  | `design/ui/ui-data-table` | ui-data-table, ui-filter-bar, ui-table-primitives |
| ui-surfaces-nav | ui | ts-next | M |  | `design/ui/ui-surfaces-nav` | ui-avatar-icons-brand, ui-navigation-structure, ui-navigation-tabs, ui-small-utilities, ui-surface-layout |
| ui-command-keyboard | ui | ts-next | M |  | `design/ui/ui-command-keyboard` | shell-keyboard-layer, ui-command-palette, ui-command-palette-core, ui-keyboard-shortcuts |
| ui-form-flows | ui | ts-next | M |  | `design/ui/ui-form-flows` | public-form-kit, public-intake-endpoint, ui-form-composition-patterns, ui-form-wizard |
| ui-boards-timeline | ui | ts-next | M | tail | `design/ui/ui-boards-timeline` | kanban-board-optimistic, ui-kanban-dnd, ui-timeline-history |
| app-shell-dashboard | ui | ts-next | M |  | `design/patterns/app-shell-dashboard` | app-shell-dashboard, nav-registry, shell-topbar-kit, ui-app-shell-sidebar |
| pwa-mobile-shell | platform | ts-next | L |  | `modules/shells/pwa-mobile-shell` | app-shell-consumer, mobile-bottom-nav, pwa-install-kit, pwa-service-worker-kit, safe-area-viewport-css |
| page-frame-states | ui | ts-next | M |  | `design/patterns/page-frame-states` | page-frame-primitives, route-state-pages |
| spa-runtime | platform | ts-next | M |  | `modules/shells/spa-runtime` | api-client-actions, next-api-runtime-proxy, react-spa-runtime-kit, view-model-layer |
| electron-shell | platform | electron | L |  | `modules/shells/electron-shell` | ci-electron-installer, electron-package-and-smoke, electron-secure-shell |
| admin-shell-panels | ui | ts-next | L |  | `design/patterns/admin-shell-panels` | admin-audit-viewer, admin-crud-panels, admin-flag-settings-panels, admin-in-app-guide, admin-shell-layout |
| static-ui-kit | ui | static | L |  | `design/ui/static-ui-kit` | app-shell-vanilla, safe-html-templating, static-css-controls, static-css-data-display, static-editorial-kit, static-forms-kit, static-motion-rig, static-overlay-toast-kit, ui-carousel-scroller |
| static-search-kit | ui | static | M | tail | `design/ui/static-search-kit` | static-filter-toolbar, static-search-palette |
| astro-site-template | template | static | L |  | `design/templates/astro-site-template` | astro-multi-tenant-site-template, directory-and-registry-pages, editorial-lifecycle |
| cli-upgrade-fleet | tooling | node | L |  | `tools/upgrade` | (new: Foundry-native, no source candidate) |
| requirements-trace-kit | tooling | node | S | tail | `modules/dev/requirements-trace-kit` | evidence-claims-lint, requirements-trace, spec-driven-lint |
| scraping-ingestion | platform | ts-next | L | tail | `modules/integrations/scraping-ingestion` | ingestion-pipeline, polite-scraper, source-rights-register |

### Tier C: archetypes, templates, recipes, integration (19 units)

| Unit | Layer | Track | Eff | Tail | Destination | Absorbs (candidate ids) |
|---|---|---|---|---|---|---|
| saas-dashboard | template | ts-next | L |  | `archetypes/saas-dashboard` | dashboard-page-templates |
| institution-os | vertical | ts-next | L |  | `archetypes/institution-os` | vertical-gym-studio, vertical-school-os |
| events-ticketing | vertical | ts-next | L |  | `archetypes/events-ticketing` | vertical-events-ticketing |
| content-engine | vertical | ts-next | L |  | `archetypes/content-engine` | vertical-content-engine |
| marketing-site | template | static | L |  | `archetypes/marketing-site` | marketing-sections |
| city-portal | vertical | static | M |  | `archetypes/city-portal` | city-portal-data-pack, directory-monetisation-kit, vertical-city-portal |
| telegram-bot | vertical | python | L |  | `archetypes/telegram-bot` | vertical-expense-approvals |
| desktop-shell | template | electron | M |  | `archetypes/desktop-shell` | (new: Foundry-native, no source candidate) |
| mobile-shell | template | flutter | L | tail | `archetypes/mobile-shell` | flutter-api-client, flutter-app-shell, flutter-build-baseline, flutter-core-widgets, flutter-feedback-sheets-forms, flutter-offline-sync-queue, flutter-screen-templates, flutter-theme |
| tpl-page-templates | template | ts-next | L |  | `design/templates/tpl-page-templates` | billing-pricing-pages, detail-page-template, list-page-template, review-desk-template, settings-page-template |
| tpl-onboarding-portal | template | ts-next | M |  | `design/templates/tpl-onboarding-portal` | client-approval-portal, onboarding-wizard-kit, public-portal-shell, token-link-pages |
| tpl-marketing | template | ts-next | L |  | `design/templates/tpl-marketing` | marketing-page-templates, marketing-sections-kit, marketing-shell-pricing, marketing-site-shell, public-site-template, ui-marketing-blocks |
| tpl-event-pages | template | ts-next | M |  | `design/templates/tpl-event-pages` | event-day-ui-kit, event-pages-template |
| recipes-identity | template | cross | M |  | `recipes/<17 recipe dirs>` | (new: Foundry-native, no source candidate) |
| recipes-platform | template | cross | M |  | `recipes/<17 recipe dirs>` | (new: Foundry-native, no source candidate) |
| recipes-comms-money | template | cross | M |  | `recipes/<17 recipe dirs>` | (new: Foundry-native, no source candidate) |
| recipes-ai-content | template | cross | M |  | `recipes/<17 recipe dirs>` | (new: Foundry-native, no source candidate) |
| foundry-entry | process | cross | M |  | `process/foundry-entry` | (new: Foundry-native, no source candidate) |
| sample-app-e2e | tooling | cross | L |  | `tests/sample-apps` | (new: Foundry-native, no source candidate) |

## Appendix B. Backlog: candidates not absorbed by any unit

104 of 521 candidates are deliberately not built in this plan. Each is parked in `docs/synthesis/BACKLOG.md` with its id. Rule for pulling one back in: an archetype, recipe or foundation unit needs it, then it becomes a unit with its cluster record as the brief.

### P1 backlog (11)

| id | name | layer | track | effort |
|---|---|---|---|---|
| api-operation-registry | Declarative API operation registry | platform | ts-next | L |
| authjs-integration | Auth.js (NextAuth) integration with Foundry guardrails | platform | ts-next | M |
| escalation-sla-engine | Escalation with SLA and structural audience exclusion | platform | ts-next | M |
| google-workspace-client | Google client for Node | platform | ts-next | M |
| google-workspace-py | Google Sheets and Drive for Python | platform | python | M |
| prisma-client-kit | Prisma client kit (singleton, text safety, pool, LIKE escape) | platform | ts-next | M |
| provider-slot-scheduler | Provider slot generation and appointment booking | platform | ts-next | M |
| py-storage-driver | Python storage driver and token-safe file proxy | platform | python | M |
| telegram-bot-node | Telegram bot for Node | platform | node | M |
| versioned-document | Versioned, lockable documents (quotations, estimates, finalised records) | platform | ts-next | L |
| web-push | Web Push | platform | ts-next | M |

### P2 backlog (93)

| id | name | layer | track | effort |
|---|---|---|---|---|
| design-template-spec | Data-only social design template catalogue and renderer | design | cross | L |
| http-service-kernel | Node HTTP service kernel (Fastify with Express fallback notes) | foundation | node | S |
| admin-review-queue | Review and approval queue with sampling | platform | ts-next | M |
| ai-copy-critic-humanizer | Copy critic and AI-tell humanizer (Python) | platform | python | M |
| ai-media-adapters | Image/video generation adapters with async job polling | platform | ts-next | M |
| apify-client | Apify actor client | platform | cross | S |
| attendance-geofence-sessions | Attendance sessions with QR and geofence | platform | ts-next | M |
| bm25-memory | BM25 memory with privacy gate | platform | ts-next | M |
| broadcast-sequence-engine | Broadcast and drip engine | platform | ts-next | L |
| chart-insight-engine | Chart selection and no-model insight headlines | platform | node | L |
| claimable-directory-pages | Claimable public directory pages | platform | ts-next | M |
| connector-runtime | API connector runtime | platform | node | M |
| contact-enrichment-waterfall | Contact verification and paid enrichment waterfall | platform | ts-next | M |
| domain-registrar-clients | Domain expiry (RDAP) and registrar API clients | platform | ts-next | M |
| entitlement-quota-tracker | Entitlements, quotas and credits | platform | ts-next | M |
| entity-resolution-core | Entity resolution: normalise, block, score, three-band decision | platform | ts-next | L |
| esign-providers | E-signature providers (Zoho Sign, DocuSign) | platform | ts-next | M |
| evidence-fetch-cache | Paced fetcher with content-hashed evidence cache | platform | python | M |
| flutter-smart-list-rules | Flutter smart lists, rule builder and search screens | platform | flutter | M |
| forecast-scoring-py | Probabilistic forecast scoring and calibration (Python) | platform | python | S |
| fs-atomic-json-store | Atomic JSON file store and JSONL history | platform | node | M |
| ical-sync-engine | iCal two-way sync engine with fake-DB test harness | platform | ts-next | M |
| india-gst-rulepack | India GST rule pack (outward, inward, place of supply) | platform | ts-next | L |
| india-tds-rulepack | India TDS rule pack and bill capture validation | platform | ts-next | M |
| integrity-checks-self-healing | Named integrity checks with safe auto-repair | platform | node | M |
| intent-router | Deterministic multilingual intent router | platform | ts-next | S |
| jobs-queue-bullmq | BullMQ driver (Redis) | platform | ts-next | M |
| kb-articles | Knowledge base articles with search | platform | ts-next | M |
| llm-cascade-router | Cost-tiered LLM cascade and semantic cache (Python service) | platform | python | M |
| llm-extraction-jobs | URL/text/image to structured fields (extraction jobs) | platform | ts-next | M |
| mcp-client-hub | MCP client hub with approval-by-hash | platform | node | L |
| mcp-server-surface | MCP server and REST mirror | platform | node | M |
| merge-ledger-reconcile | Reversible merge log and reconciliation | platform | ts-next | M |
| notion-sync-adapter | Notion sync adapter | platform | ts-next | M |
| oauth-connect-accounts | OAuth account connect and linking engine | platform | ts-next | M |
| open-media-search | Open media search | platform | ts-next | S |
| outcome-learning | Outcome learning: holdout lift, bandit selection and explainable scores | platform | node | M |
| payout-orchestration | Payout orchestration | platform | ts-next | M |
| postiz-scheduler-client | Postiz scheduler client (API-only) | platform | python | M |
| product-scraper-py | Product scrapers (Python) | platform | python | L |
| prompt-kit | Prompt registry, templating and token economy | platform | ts-next | M |
| py-gdrive-delivery | Google Drive delivery (resumable upload, size routing, retention sweep) | platform | python | M |
| report-deck-studio | Report and deck studio | platform | node | L |
| review-queue-entity-resolution | Human review queue and entity resolution | platform | ts-next | L |
| reviews-reputation | Review collection and reputation | platform | ts-next | S |
| rules-engine-core | Rules engine (trigger, condition, action, run log) | platform | ts-next | M |
| search-bm25-rrf | BM25 and reciprocal-rank-fusion recall | platform | ts-next | M |
| search-ladder | Multi-stage search ladder and index builder | platform | ts-next | M |
| search-text-fold | Search text folding (transliteration, phonetic keys, bounded edit distance) | platform | ts-next | M |
| seat-layout-document | Seat layout document: validate, diff, materialise | platform | ts-next | M |
| share-links-tracked | Tokenised public share links | platform | ts-next | S |
| signed-ruleset-engine | Signed, versioned ruleset engine with golden publish gate | platform | ts-next | M |
| site-monitoring | Site monitoring: probes, TLS/DNS/web-vitals collectors, issue reconcile | platform | node | M |
| social-metrics-sync | Metrics sync with NULL-versus-zero merge rule | platform | python | M |
| social-provider-contract-py | Social publish provider contract | platform | python | M |
| social-providers-linkedin-x | LinkedIn and X social providers | platform | python | M |
| social-providers-meta-youtube | Meta and YouTube social providers | platform | python | M |
| social-quota-budgets | Per-network quota and budget counters | platform | python | S |
| sqlite-store-node | Node SQLite entity store with migration ladder | platform | node | M |
| tag-taxonomy | Tag taxonomy manager | platform | ts-next | M |
| tenant-data-bundle | Tenant data export/import bundle and backup preview | platform | ts-next | M |
| vector-retrieval-pgvector | pgvector retrieval and ingest | platform | ts-next | M |
| wallet-passes | Wallet passes | platform | ts-next | L |
| shopify-theme-starter | Shopify OS 2.0 theme starter | template | static | L |
| agent-runtime-kit | CLI agent runner, env stripping and skill safety scan | tooling | node | M |
| browser-session-downloader | Logged-in browser session downloader | tooling | python | S |
| media-build-pipeline | Build-time media pipeline (responsive ladder, harvester, manifests) | tooling | node | L |
| search-analytics-tools | GA4 tag enforcement and Search Console sync | tooling | node | S |
| static-article-generator | Data-driven SEO article generator (Python) | tooling | python | M |
| calculator-registry-ui | Calculator registry and tabbed calculator drawer | ui | ts-next | S |
| directory-marketplace-ui | Directory and marketplace listing UI | ui | ts-next | S |
| embed-widget-kit | Embeddable booking button and iframe route | ui | ts-next | S |
| flutter-dataviz-kit | Flutter stat card and charts | ui | flutter | M |
| inbox-two-pane | Two-pane inbox: conversation list and thread | ui | ts-next | M |
| lead-magnet-tools | Calculators, ROI estimator and readiness quiz | ui | ts-next | M |
| merge-review-ui | Side-by-side compare and evidence review UI | ui | ts-next | M |
| platform-tenant-console | Platform operator console: tenants, plans, usage and revenue | ui | ts-next | M |
| seat-map-canvas | Seat map canvas: pan/zoom picker with live availability | ui | ts-next | M |
| trust-surfaces-ui | Trust surfaces: explain-why drawer and honest record display | ui | ts-next | M |
| ui-asset-library | Asset library UI (grid, upload dialog, detail panel, public upload) | ui | ts-next | M |
| ui-media-lightbox-gallery | Lightbox, gallery and image facades | ui | ts-next | M |
| ui-photo-credit | Responsive photo component with mandatory credit | ui | ts-next | M |
| ui-preferences-speech | User preferences: simple/expert density, language chooser and speech readout | ui | ts-next | S |
| ui-search-surface | Search surface (form, live status, grouped results, highlight) | ui | ts-next | M |
| workflow-dag-viewer | Workflow DAG viewer and progression stepper | ui | ts-next | M |
| accounting-export-tally-einvoice | Accounting exports | vertical | ts-next | L |
| identity-verification-india | Identity verification | vertical | ts-next | S |
| recurring-mandate-billing | Recurring mandate billing run | vertical | ts-next | M |
| vertical-agency-ops | Vertical starter: creative agency operations | vertical | ts-next | L |
| vertical-conference-ops | Vertical starter: conference, awards and sponsorship operations | vertical | ts-next | M |
| vertical-event-agency-finance | Vertical starter: event agency estimating, procurement and finance | vertical | ts-next | L |
| vertical-legal-matters | Vertical starter: matter and hearing tracker | vertical | python | M |
| vertical-rental-host-ops | Vertical starter: short-stay rental host operations | vertical | ts-next | M |

