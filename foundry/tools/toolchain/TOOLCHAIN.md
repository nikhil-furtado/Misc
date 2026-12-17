# Foundry toolchain

What the build host really has, which tools Foundry pins, the rules for package managers and script names, and the
heavy-job governor. Versions below were read on the build host. `node tools/toolchain/inventory.mjs` re-checks every
row against the machine it runs on and prints each row that changed (exit 1); it is a host check the integrator runs
when a build host changes, not part of the unit's test suite, so the suite passes or fails on the code alone. Versions
of packages that Foundry installs are in `pins.json` and nowhere else: this file never decides one.

## Inventory

`Status` is `present` or `absent`. `Seen` is what the build host printed.

| Tool | Status | Seen | Use here |
|---|---|---|---|
| Node | present | 22 (v22.23.5) | the only runtime of the CLI and the gates; `.nvmrc` says 22 |
| npm | present | 10 (10.9.9) | default package manager for Foundry and for single-package apps |
| pnpm | present | 10 (10.28.0) | allowed for monorepos only (policy below) |
| Python | present | 3.13 (3.13.18) | Python modules, the plugins in `tools/toolchain/py` |
| pytest | present | 9.1 (9.1.1) | system copy; the pin is newer, see "Pinned or installed" |
| ruff | present | 0.16 (0.16.9) | standalone binary; the pin is newer |
| uv | present | 0.11 (0.11.32) | optional, for building the pinned venv quickly |
| Postgres 16 binaries | present | 16 (16.15) | `/usr/lib/postgresql/16/bin`; `initdb` refuses root: `tools/pg-sandbox` once it lands, until then `runuser -u postgres` (recipe under "Python test harness") |
| redis-server | present | 7 (7.0.15) | only as a rate-limit store option, never a requirement |
| Google Chrome | absent | none: `/usr/bin/google-chrome` is not installed in this container (an earlier host had Chrome for Testing 158) | browser jobs cannot run here, so a unit that needs one is at most `verified-partial`; where a Chrome exists, point `FOUNDRY_CHROME` at it (browser jobs take two slots) |
| Xvfb | present | n/a | virtual display for a headed browser, once one is installed |
| flock | present | 2 (util-linux 2.39.3) | what `run-heavy` is built on |
| git | present | 2 (2.43.0) | read-only for builders; the integrator commits |
| Playwright browsers | absent | none for the pin: `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers` holds chromium revision 1243 (Playwright 1.63), the pinned `@playwright/test` needs revision 1259 | the revision folder `chromium-1259` is not there and is not downloaded by the build; where a system Chrome exists, drive it (`channel: "chrome"` or `FOUNDRY_CHROME`) |
| Flutter | absent | none | no Dart tokens are compiled here; golden strings only (`verified-offline`) |
| Dart | absent | none | as above |
| Docker daemon | absent | CLI only, no socket | the `docker` CLI exists but `/var/run/docker.sock` does not; no template defaults to `docker compose`; the dev database is PGlite and production proof is real Postgres 16 through `tools/pg-sandbox` |

The host has 4 cores and 15 GB shared by many agents: see "Heavy jobs".

## Pinned or installed

One rule: **a version is decided in `pins.json` and nowhere else.** `package.json` mirrors the npm pins exactly (no
`^`, no `~`); `package-lock.json` is the proof; `node tools/toolchain/check-pins.mjs` fails on any difference,
including a nested copy of a pinned package that a dependency brought along (the `overrides` entry for `postcss` exists
for that reason: Next bundles an older exact copy that is also the one `npm audit` flags).

| What | Installed on the host | Pinned | Consequence |
|---|---|---|---|
| `tsc` on PATH | 6.0.2 (global) | 5.9.3 | a bare `tsc` is the wrong compiler. `npm run`, `npx` and `run-heavy` put `node_modules/.bin` first; do not call a global one |
| `eslint` on PATH | 10.1.0 (global) | 10.17.0 | same |
| pytest | 9.1.1 | 9.2.0 | the suite passes on both; pinned venv below |
| ruff | 0.16.9 | 0.17.7 | `ruff check` passes on both |
| httpx, psycopg | not installed | pinned | the httpx layer of the network guard and the Postgres leg of `db_backend` need them: use the venv |

The pinned Python toolchain, when a test needs httpx or psycopg:

```
python3 -m venv .venv
node tools/toolchain/check-pins.mjs --pip > .venv/requirements.txt
.venv/bin/pip install -r .venv/requirements.txt
```

`npm ci` is the install. `npm ls` (without `--all`) exits 0. `npm ls --all` lists two extraneous packages
(`@emnapi/runtime`, `@img/sharp-wasm32`): npm installs the wasm fallbacks of Next's optional image library and then
cannot connect them to a parent. They are not version drift; `check-pins.mjs` reports them as notes, never as findings.
`npm audit` is clean with the `postcss` override.

## Package managers

| Situation | Manager | Why |
|---|---|---|
| Foundry itself | npm (`package-lock.json`) | one `npm ci`, one root toolchain |
| A generated single-package app | npm | 12 of the surveyed lockfiles were npm |
| A monorepo (workspace with several apps and packages) | pnpm 10 is allowed; npm workspaces also work | `foundry add --dest packages/foundry/src` copies modules into one workspace package |

A pnpm workspace keeps the same script names, the same `tsconfig.base.json` through `extends`, and the same pins
(the app's `package.json` lists exact versions copied from `pins.json`). Its shell is this and nothing more:

```yaml
# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"
```

plus `"packageManager": "pnpm@<the pnpm version of the day>"` in the root `package.json`, a root `tsconfig.base.json`
that each package extends, and `onlyBuiltDependencies` listing the packages that may run install scripts. Nothing
changes in how modules are copied: imports between modules stay sibling-relative.

## Standard script names (the contract with CI)

CI calls these names and nothing else, so a template, a monorepo package and Foundry's own root all define them. A
project that renames one breaks every workflow that was written for the contract.

| Script | Meaning | Foundry root runs |
|---|---|---|
| `typecheck` | strict `tsc --noEmit`, no side effects | `tsc -p tools/toolchain/tsconfig.root.json --noEmit` |
| `lint` | typed flat ESLint config | `eslint .` |
| `test` | every test of the project | `test:node`, then `test:vitest`, then `test:py` |
| `build` | the production build | `next build tools/toolchain/spike` (the kitchen-sink build joins it when it exists) |
| `lint:py` | ruff | `ruff check .` |
| `test:py` | pytest | `python3 -m pytest` |
| `check:pins` | no drift from `pins.json` | `node tools/toolchain/check-pins.mjs` |

## Import resolution (the spike)

`tools/toolchain/spike/` is a copied-module layout (`src/foundry/<id>/{src,test}`) with extension-less sibling imports,
a directory import, a sibling module reached with `../../<id>/src/index`, a TSX component and an app page that reaches
the module through the one alias an app has (`@/foundry/<id>`). It must stay green under all three consumers:

| Consumer | Command |
|---|---|
| tsc | `npx tsc -p tools/toolchain/spike --noEmit` |
| Vitest | `npx vitest run --root tools/toolchain/spike` |
| Next | `NEXT_TELEMETRY_DISABLED=1 npx next build tools/toolchain/spike` (leaves the spike `tsconfig.json` byte-identical) |

What makes that work, and what each part is for:

* `moduleResolution: "Bundler"` and no file extensions in imports. No `baseUrl`, no `paths` in `tsconfig.base.json`:
  a copied module must resolve with nothing but its own relative paths. Only an app adds `"@/*"`.
* `jsx: "preserve"` because Next requires it. Vite then does not compile JSX by itself, so `vitest.config.ts` sets
  `oxc.jsx.runtime = "automatic"`. Without that line every `.tsx` test fails to parse.
* Vite does not read tsconfig `paths` unless `resolve.tsconfigPaths` is on (it is, in the root config).
* `next build` rewrites a tsconfig it finds incomplete (it adds `incremental`). The spike carries the exact shape Next
  writes, so a build never dirties the working tree.
* `FOUNDRY_TEST_SHUFFLE=<integer>` runs Vitest files and tests in a seeded random order.

Vite prints a warning that the config uses ESM syntax in a CommonJS-typed package. It is expected: the root
`package.json` cannot say `"type": "module"` because `tools/schema/test/index.js` is CommonJS.

## Heavy jobs

`tools/toolchain/run-heavy <command>` caps concurrent heavy jobs (tsc, Vitest, `next build`, Chrome, Playwright,
Postgres) with three flock slots, `/tmp/foundry-heavy.{1,2,3}.lock`.

```
tools/toolchain/run-heavy npm run typecheck
tools/toolchain/run-heavy --postgres node tools/pg-sandbox/with-pg.mjs npx vitest run
tools/toolchain/run-heavy --chrome node tools/catalog/axe-tour.mjs
tools/toolchain/run-heavy --status
```

* One slot by default; two for `--chrome`, `--postgres`, or a program named like Chrome, Playwright or a Postgres
  binary (looked up past `env`, `npx` and `node`, so `npx playwright test` and `node .../with-pg.mjs` count);
  `--slots N` sets it (1 to 3).
* A job collects all its slots while holding a queue lock (`foundry-heavy.gate.lock`), so two two-slot jobs can never
  each hold one slot and wait for the other.
* The command is `exec`'d and inherits the slot file descriptors: the slot is free when the command and anything it
  left running have exited, and a killed job frees its slot at once. A background process a job forgets to stop keeps
  the slot busy, which is the point: `--status` shows who.
* A job started inside a governed job does not queue for new slots, so nesting cannot deadlock, and it cannot multiply
  the budget either: the parent exports `FOUNDRY_HEAVY_HELD` (its pid, weight and slots), and nested jobs take turns
  in a pool of the parent's own size (`foundry-heavy.<slot>.<n>.lock`). Six nested jobs under a one-slot parent run
  one at a time. A nested job that asks for more slots than its parent holds is refused (64) with the fix: start the
  outer job with that weight (`run-heavy --postgres node bin/foundry.mjs verify <id>` when verify starts Postgres).
  The marker counts only when the pid it names is an ancestor and it lists exactly its weight in distinct slots,
  each held open by that pid and locked; a value set in a shell, left over from an ended job, naming slot files that
  are open but unlocked, or rewritten to claim more slots than the job holds is ignored (the job queues in the
  top-level pool, where the cap of three still holds). Each governed parent has its own child pool, so the children
  of two parents running at once each use their own parent's slots. `FOUNDRY_HEAVY_ACTIVE` is only informational (the slots the command holds).
* `--wait SECONDS` (default 1800) gives up with exit 75. Exit 64 is a usage error. Otherwise the exit status is the
  command's.
* `FOUNDRY_HEAVY_DIR` moves the lock files (the tests do). A lock file that is a symlink or not a regular file is
  refused (checked before the open, so on a shared host with `fs.protected_symlinks=0` a race remains: the governor
  is fairness, not a security boundary).
* `node_modules/.bin` of the Foundry root is put first on `PATH`, so `run-heavy tsc` is the pinned compiler.

## Python test harness

`conftest.py` and `pyproject.toml` at the root serve Foundry and every `py-*` module.

* **Paths.** `conftest.py` puts every `modules/py-*/` directory and `tools/toolchain/py` on `sys.path`. Modules keep
  their code under `foundry_kit/<name>/` and `foundry_kit` has no `__init__.py` anywhere (PEP 420 namespace package),
  so modules copied side by side merge into one import root. The suite runs the same from any working directory.
* **Import mode.** `--import-mode=importlib`: two modules may each have `test/test_models.py`.
* **Plugins.** `foundry_netguard` (network guard, run sandbox, provider fakes) and `foundry_dualdb` (`db_backend`). The
  network guard also installs on its own: `pip install ./tools/toolchain/py` registers the `pytest11` entry point, and
  the root conftest then skips loading it a second time.
* **Network guard.** Four layers: sockets (connect, datagrams), DNS lookups, HTTP libraries (requests, urllib3, httpx;
  the destination host is checked before a loopback proxy is contacted), and proxy variables removed from the
  environment plus CONNECT tunnels. A refusal raises `RealNetworkBlocked`, is recorded, and fails the test at the end
  of its phase even if the code swallowed the exception. Collection is guarded too: a network call made while a test
  module or a nested conftest is imported fails that collect report and names the collection phase (the conftest
  files pytest loads before any plugin, at the rootdir and the paths on the command line, are outside it). Only a
  host and a layer are recorded, never a URL. Names count as this machine only when they are `localhost` or mapped to
  loopback in `/etc/hosts`. It does not cover subprocesses or C extensions that open their own sockets (libpq): those
  stay on loopback in tests, which `db_backend` enforces for Postgres.
  `@pytest.mark.allow_network(reason="...")` and the `netguard_exempt` ini option (`<path from rootdir> :: <reason>`)
  exempt a test, and both refuse an empty reason.
* **Forced test environment.** Before any test module is imported, `DB_PATH`, `APP_ENV=test`, `TMPDIR` and
  `FORCE_TEST_ENV=1` are assigned (never `setdefault`) inside a per-run folder that is removed when the run ends, and
  `DATABASE_URL`, every `*_DATABASE_URL` and libpq's connection variables (`PGHOST`, `PGHOSTADDR`, `PGPORT`,
  `PGDATABASE`, `PGUSER`, `PGPASSWORD`, `PGPASSFILE`, `PGSERVICE`, `PGSERVICEFILE`, `PGSYSCONFDIR`, `PGOPTIONS`) from
  the outer shell are removed, so `psycopg.connect("")` in code under test cannot reach the server the shell names. More
  can be forced from `pyproject.toml`: `foundry_force_env = ["IMAGE_QA=off", "MEDIA_DIR={run_dir}/media"]`. Each test
  also gets a fresh `tmp_data_dir` and a `DB_PATH` inside it.
* **Dual database.** `db_backend` runs a test on SQLite and on Postgres. The Postgres leg needs `FOUNDRY_PG_URL` and
  psycopg, and a UTF8 cluster (an `SQL_ASCII` cluster hands text back as bytes, so it is refused). Without them the leg
  is skipped with a visible reason; `FOUNDRY_REQUIRE_PG=1` makes that a failure. The URL must name this machine
  (loopback or a unix socket directory, also through an outer `PGHOST` or `PGHOSTADDR` or a `hostaddr`; a `service`
  entry is refused): anything else fails before psycopg connects, unless `FOUNDRY_PG_ALLOW_REMOTE` gives a reason.
  The hosts are read by libpq's own parser (`psycopg.conninfo.conninfo_to_dict`, which parses and never connects), or,
  when psycopg is missing, by a port of it that a test holds equal to libpq; so a URL whose user name hides a host
  behind `#` or `?` (libpq reads the user name up to the first `@`) is read as libpq reads it, and a conninfo libpq
  would reject is refused. Because the sandbox removes `PGPORT`, `PGUSER` and the rest, the URL carries the socket
  directory, port, user and database itself, as below.
  `tools/pg-sandbox` is a later unit; until it lands, a throwaway cluster is made by hand:

  ```
  install -d -o postgres /tmp/foundry-pg/<unit>
  runuser -u postgres -- /usr/lib/postgresql/16/bin/initdb -E UTF8 --locale=C.UTF-8 -D /tmp/foundry-pg/<unit>/data
  runuser -u postgres -- /usr/lib/postgresql/16/bin/pg_ctl -D /tmp/foundry-pg/<unit>/data -o "-p <free port> -k /tmp/foundry-pg/<unit> -c listen_addresses=''" -w start
  FOUNDRY_PG_URL="postgresql://postgres@/postgres?host=/tmp/foundry-pg/<unit>&port=<free port>" python3 -m pytest ...
  runuser -u postgres -- /usr/lib/postgresql/16/bin/pg_ctl -D /tmp/foundry-pg/<unit>/data -m fast stop   # then remove the folder
  ```
* **Fakes.** `fake_provider("http")` starts the generic loopback HTTP fake (free port, recorded requests, scripted
  failures); `register_fake(name, factory)` adds provider fakes by name.

## What the build environment cannot prove

| Claim | State |
|---|---|
| Postgres leg of `db_backend` | exercised against a throwaway Postgres 16.15 cluster while building this unit; in a normal run it is skipped unless `FOUNDRY_PG_URL` is set |
| httpx layer of the network guard | exercised in a venv from the pins; skipped with a reason on the bare system Python |
| Playwright with its own browsers | not possible with the pinned version (revision 1259 absent) |
| Any browser job | not possible in this container: Google Chrome is not installed (browser checks are `verified-partial`) |
| Flutter and Dart tokens | golden strings only |
| Docker-based deploys | not testable here; no template depends on them |
