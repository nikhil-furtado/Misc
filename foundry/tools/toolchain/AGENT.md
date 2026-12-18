# toolchain-root

The root toolchain of a Foundry checkout or a generated app: pinned TypeScript, Vitest, ESLint and Next, a Python test harness (pytest, ruff, a network guard, a dual-database fixture), and `run-heavy`, the governor that keeps parallel agents from starving each other.

## Use when

You are building, testing or linting anything under this tree, or starting an app that must test the way Foundry does. Run `tsc`, `vitest`, `eslint`, `next build`, Chrome and Postgres through `tools/toolchain/run-heavy`; copy `foundry_netguard` and `foundry_dualdb` into an app that needs Python tests that cannot reach the network or touch a development database.

- If you need to know what the machine can and cannot run, read `TOOLCHAIN.md` (an honest inventory) and run `node tools/toolchain/inventory.mjs` on a new host: it prints every row that changed.
- If a test calls an outside service, use `fake_provider(name)` and `netguard`, never the real host.

## Not for

- Choosing versions: `pins.json` decides, `npm run check:pins` proves the root agrees. A package that is not pinned goes in a `PINS-REQUEST.json`.
- Docker, Flutter, Dart or iOS builds: this environment has none of them (see `TOOLCHAIN.md`); a unit that needs one is verified offline or partially.
- Browser end-to-end runs for the pinned Playwright: the browser build cached here is another revision.
- Monorepo templates and app scaffolds: the template units own those; the policy is in `TOOLCHAIN.md`.

## Install

Root files only, nothing to add: `package.json`, `tsconfig.base.json`, `vitest.config.ts`, `eslint.config.mjs`, `pyproject.toml`, `conftest.py`, `.nvmrc` (22). Then `npm ci` (npm is the default; pnpm only for a monorepo with workspaces). For Python: `python3 -m venv .venv`, then `pip install $(node tools/toolchain/check-pins.mjs --pip)`. No env names are added; the harness owns `DB_PATH` and forces `APP_ENV=test`.

## Wire

```
tools/toolchain/run-heavy tsc -p tools/toolchain/spike --noEmit      # one slot; Chrome and Postgres take two
tools/toolchain/run-heavy --status                                    # who holds which slot
npm run typecheck && npm run lint && npm test && npm run build        # the standard script names (L1074)
```

The Python harness loads itself: the root `conftest.py` puts every `modules/py-*` directory and `tools/toolchain/py` on `sys.path` and registers the `foundry_netguard` plugin and the `db_backend` fixture. A module's tests use `netguard`, `fake_provider(name)`, `tmp_data_dir` (automatic) and `db_backend`. Exemptions: `@pytest.mark.allow_network(reason="...")` or `netguard_exempt = ["file :: reason"]` in the ini file; a reason is mandatory.

Standard script names are the CI contract (L1074): `typecheck`, `lint`, `lint:py`, `test`, `test:py`, `build`. A module or app may add scripts, never rename these.

## Gotchas

- A global `tsc` or `eslint` can be another major version. `run-heavy` puts `node_modules/.bin` first on PATH; outside it, call `npx` or the `.bin` path.
- Imports between files of a module have no extension: `from "./format"`, `from "./nested"` (index). Apps reach a copied module as `@/foundry/<id>/src/...` and the app tsconfig carries `paths`; the base config has none on purpose.
- `jsx: preserve` is what Next needs, so Vitest compiles JSX through `oxc.jsx.runtime: automatic` in `vitest.config.ts`. Do not set `jsx: react-jsx` in a Next app tsconfig: `next build` rewrites it.
- `next build` adds `incremental` to a tsconfig that lacks it. The spike's tsconfig already has Next's settings, so a build leaves it untouched; a template tsconfig should do the same.
- pytest runs with `--import-mode=importlib`: two test files with the same name in different folders are fine, but tests cannot import each other. `foundry_kit` is a PEP 420 namespace package spread over several `modules/py-*` directories; do not add an `__init__.py` to it.
- The network guard patches this process only. A subprocess, a C library (libpq) or a raw file descriptor opened elsewhere is outside it; keep such tests behind a fake server on `127.0.0.1` (`FakeHttpServer` refuses any other bind). It is armed during collection too (a module-level client fails the collect report), but not while pytest loads the rootdir conftest, before any plugin exists.
- The guard records host and layer, never a URL: a URL can carry a token. Do not extend a report to print one.
- Real network use fails the test at the end of its phase even if the code swallowed the exception, and the refusal is also listed in the run summary (L1082). A swallowed `RealNetworkBlocked` is not a pass.
- Test configuration is forced by assignment (`DB_PATH`, `APP_ENV=test`, `TMPDIR`, `FORCE_TEST_ENV=1`) and `DATABASE_URL`, every `*_DATABASE_URL` and libpq's `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD` (and the other `PG*` connection variables) from the outer shell are removed, so none can point a test at a development database (L1083); force one into the run folder with `foundry_force_env`. `FOUNDRY_PG_URL` must therefore carry host or socket directory, port, user and database, and must be loopback or a unix socket directory: `db_backend` reads it with libpq's own parser and refuses any other host before connecting (`FOUNDRY_PG_ALLOW_REMOTE=<reason>` is the deliberate exception). Use `APP_ENV` and `assertNotProduction()`, never `NODE_ENV` alone.
- The Postgres leg of `db_backend` is skipped with a printed reason when `FOUNDRY_PG_URL` is unset. `FOUNDRY_REQUIRE_PG=1` makes that a failure: set it wherever "every supported database" must really mean both (L1105). `tools/pg-sandbox` is not installed yet: `TOOLCHAIN.md` has the `runuser -u postgres` initdb recipe.
- A throwaway cluster must be `initdb -E UTF8 --locale=C.UTF-8`; an SQL_ASCII cluster returns bytes from psycopg and the fixture refuses it with that message.
- `run-heavy` is advisory fairness, not a security boundary: a job that exits while a child lives on keeps its slot until the child exits. Never wrap it around a command that daemonises.
- Jobs nested in a governed job share the parent's slots and take turns; a nested job that needs more slots than its parent is refused (64). Give the outer job the largest weight inside it: `run-heavy --postgres node bin/foundry.mjs verify <id> --strict` when verify starts Postgres.
- Vite warns that `vitest.config.ts` is ESM syntax in a file loaded as CommonJS: the root `package.json` has no `type: module` on purpose (`tools/schema/test/index.js` is CommonJS). It is harmless; `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` silences it.
- Caches go to the root `node_modules/.cache` (Vite, Vitest, the spike's tsbuildinfo) and pytest writes no bytecode, so a test run leaves the copy set clean. A `.next` left by an interrupted `next build` of the spike is build output: delete it before a copy-set scan.

## Verify

```
npm ci && npx tsc -p tools/toolchain/spike --noEmit && npx vitest run --root tools/toolchain/spike
python3 -m pytest tools/toolchain/spike_py -q && ruff check tools/toolchain/spike_py
node --test "tools/toolchain/test/*.test.mjs"      # run-heavy, lint rules, config, spike build, probes (no host checks)
python3 -m pytest tools/toolchain/py/tests          # the plugin, the guard layers, the fakes, the fixture
node tools/toolchain/check-pins.mjs                 # exit 0 means no drift from pins.json
```

Green means exit 0 for every line, under `TZ=Asia/Kolkata` and `TZ=UTC`, with `FOUNDRY_TEST_SHUFFLE=<n>` for a shuffled Vitest order. With httpx and psycopg missing from the Python environment, those tests skip with a reason; with `FOUNDRY_PG_URL` unset the Postgres leg is skipped and said so in the summary.
