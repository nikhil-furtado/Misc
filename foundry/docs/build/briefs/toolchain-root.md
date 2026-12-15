# Brief: toolchain-root

Root toolchain, heavy-job governor and pnpm/npm policy

| field | value |
|---|---|
| layer | tooling |
| kind | tool |
| track | node |
| tier | A |
| wave | 1 |
| cut | core |
| priority | P0 |
| effort | M |
| weight | 3.0 |
| dest | tools/toolchain |
| size_budget | {"src_lines": 1500} |
| also_writes | ["package.json", "package-lock.json", "tsconfig.base.json", "vitest.config.ts", "eslint.config.mjs", "pyproject.toml", "conftest.py", ".gitignore", ".nvmrc", ".editorconfig"] |

Summary: Root package.json, tsconfig.base (strict, noUncheckedIndexedAccess, extension-less sibling imports), vitest config, pyproject with pytest and ruff, Python namespace-package conftest, and run-heavy: a flock-based governor capping concurrent heavy jobs.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `foundry-schemas` -> `tools/schema` (tooling/tool)

## Deliverables

- package.json, package-lock.json (npm default for Foundry itself and generated single-package apps; npm run allowed for monorepos), tsconfig.base.json, vitest.config.ts, eslint.config.mjs (typed flat config, typescript-eslint pinned: no-floating-promises, no-misused-promises, restricted Math.random; the gate is tsc strict + eslint kit rules + arch tests), root .gitignore (node_modules, modules/*/node_modules, .verify, catalog output, denylist.json, *.log), .nvmrc (22) and .editorconfig
- pyproject.toml, conftest.py (puts modules/py-*/ on sys.path; foundry_kit is a PEP 420 namespace package)
- tools/toolchain/run-heavy (flock slots /tmp/foundry-heavy.{1,2,3}.lock; Chrome and Postgres jobs take 2 slots)
- tools/toolchain/spike/ (proof that a copied module with extension-less sibling imports typechecks and tests under tsc, Vitest and next build)
- tools/toolchain/TOOLCHAIN.md (honest inventory: Node 22, npm 10, pnpm 10, Python 3.13, pytest, ruff, Postgres 16 binaries, redis-server, Google Chrome, Xvfb; no Flutter or Dart, no Docker daemon, Playwright browsers not cached)

## Acceptance (every item must be demonstrably true; run the commands)

- npm ci && npx tsc -p tools/toolchain/spike --noEmit && npx vitest run --root tools/toolchain/spike exits 0
- python3 -m pytest tools/toolchain/spike_py -q and ruff check tools/toolchain/spike_py exit 0
- Launching 6 run-heavy jobs concurrently never runs more than 3 at once (test with sleep jobs)
- pins.json (from foundry-schemas) is the only place versions appear; `npm ls` shows no version drift from it

## Notes

- Build session facts: 4 cores and 15 GB RAM shared by many agents; session is root so initdb refuses to run directly (see pg-sandbox); Playwright browsers are not cached, use the system Chrome via channel 'chrome' or FOUNDRY_CHROME.
- Never default a template to docker compose (no Docker daemon). Dev database is PGlite; production proof is real Postgres 16 (pg-sandbox).
- Absorbs candidates: monorepo-ts-baseline, pytest-ruff-dualdb-baseline, test-fake-network-py.
- Interface sketches: [monorepo-ts-baseline] templates/monorepo/{pnpm-workspace.yaml,tsconfig.base.json,package.json scripts}; templates/vite-react-ts; the monorepo recipe (FRAMEWORK-SPEC 7.5; not a command). || [pytest-ruff-dualdb-baseline] pyproject.toml template; conftest db_backend fixture parametrised (sqlite|postgres); CI matrix. || [test-fake-network-py] pytest plugin foundry_netguard: fixture netguard, netguard.expect_blocked(), fake_provider(name) registry, tmp_data_dir autouse; markers allow_network; env FORCE_TEST_ENV.
- Lesson L1074 [monorepo-ts-baseline]: Standard script names are the contract with CI.
- Lesson L1105 [pytest-ruff-dualdb-baseline]: Run the suite on every supported DB, or dialect bugs ship.
- Lesson L1082 [test-fake-network-py]: Make real network use a failing test, recorded and reported at the end of the phase.
- Lesson L1083 [test-fake-network-py]: Force test config via env in conftest so a dev DB can never be touched.
- Externals (pin each in pins.json, never in the unit): eslint, pnpm, psycopg, pytest, ruff, typescript, vite
- Split seam if it overruns: (a) monorepo-ts-baseline, pytest-ruff-dualdb-baseline; (b) test-fake-network-py. (b) uses only (a)'s exported types.
- Env ownership (docs/synthesis/ENV-OWNERS.json): owns DB_PATH.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **content-machine** (primary): [test-fake-network-py] tools/conftest.py: per-run tmp dir, forced DB_PATH/GENERATED_MEDIA_DIR, slow/paid features off, 4-layer NetworkGuard recording RealNetworkBlocked and failing at phase end
  - `/home/user/content-machine/tools/conftest.py`  [364 lines]
  - `/home/user/content-machine/tools/fake_postiz.py`  [382 lines]
- **gmblr** (primary): [monorepo-ts-baseline] Strict tsc noEmit then vite build, manifest on, ESLint flat config with react-hooks, Prettier, Vitest | [pytest-ruff-dualdb-baseline] python-ruff-pytest-baseline and dual-database-pytest-matrix.
  - `/home/user/gmblr/package.json`  [62 lines]
  - `/home/user/gmblr/pyproject.toml`  [15 lines]
  - `/home/user/gmblr/requirements.txt`  [31 lines]
- **isw** (primary): [monorepo-ts-baseline] pnpm 10 workspaces, Node 22, TS strict with noUncheckedIndexedAccess and Bundler resolution, shamefully-hoist for Prisma, ESLint 9 flat configs, no-restricted-syntax rule for server actions.
  - `/home/user/isw/package.json`  [40 lines]
  - `/home/user/isw/pnpm-workspace.yaml`  [3 lines]

## Absorbed candidates (3)

### monorepo-ts-baseline: TypeScript monorepo and Vite/React toolchain baselines  [P1/M]

pnpm workspace shell (tsconfig bases, scripts, lint/format, changesets-free versioning) and a Vite + React + TS baseline with strict settings.

**best_of_breed_reason**:
isw's shell is used daily across apps; gmblr contributes the Vite variant.

**interface**:
templates/monorepo/{pnpm-workspace.yaml,tsconfig.base.json,package.json scripts}; templates/vite-react-ts; foundry init:monorepo.

**generalization**:
- Strict TS (noUncheckedIndexedAccess), eslint flat config, prettier, node engines.
- Standard script names consumed by ci-github-actions.

**verification**:
- fresh generate then pnpm install && typecheck && lint && test && build

**lessons**:
- Standard script names are the contract with CI.

**external**: ["pnpm", "typescript", "eslint", "vite"]

### pytest-ruff-dualdb-baseline: Python pytest + ruff baseline with dual-database matrix  [P1/M]

pyproject baseline (ruff, pytest, coverage) and a fixture running the same tests against SQLite and Postgres.

**best_of_breed_reason**:
Only repo with the dual-DB matrix.

**interface**:
pyproject.toml template; conftest db_backend fixture parametrised (sqlite|postgres); CI matrix.

**generalization**:
- Postgres via service container; skip with reason when unavailable (visible in report).

**verification**:
- pytest on sample app in both backends
- ruff check

**lessons**:
- Run the suite on every supported DB, or dialect bugs ship.

**external**: ["pytest", "ruff", "psycopg"]

### test-fake-network-py: Python test harness: NetworkGuard and per-run sandbox  [P1/M]

pytest harness that blocks real network at four layers (socket, requests/urllib3, httpx, DNS), records and fails on any attempt at phase end, provides fakes for providers

**best_of_breed_reason**:
Only repo that makes real network use a test failure rather than a flake; covers four layers so a library cannot sneak around.

**interface**:
pytest plugin foundry_netguard: fixture netguard, netguard.expect_blocked(), fake_provider(name) registry, tmp_data_dir autouse; markers allow_network; env FORCE_TEST_ENV.

**generalization**:
- Plugin form with entry point; exemption list must be explicit and reasoned.
- Fakes registered by name with fixtures; ship generic HTTP fake server.

**verification**:
- pytest self-tests: each layer blocked, expect_blocked passes only when attempted, tmp dir cleaned
- ruff

**lessons**:
- Make real network use a failing test, recorded and reported at the end of the phase.
- Force test config via env in conftest so a dev DB can never be touched.

**external**: ["pytest", "env: DB_PATH, GENERATED_MEDIA_DIR"]


## Ledger lessons mapped to this unit (4)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L1074 [design] (monorepo-ts-baseline): Standard script names are the contract with CI.
- L1082 [design] (test-fake-network-py): Make real network use a failing test, recorded and reported at the end of the phase.
- L1083 [defect] (test-fake-network-py): Force test config via env in conftest so a dev DB can never be touched.
- L1105 [design] (pytest-ruff-dualdb-baseline): Run the suite on every supported DB, or dialect bugs ship.

## Environment variables

Owned by this unit: DB_PATH
Used (declare `uses_env`, do not own): none
Names the sources read (plan): ["DB_PATH"]
