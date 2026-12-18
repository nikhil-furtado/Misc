# Brief: foundry-cli-core

Foundry CLI core: registry, search, show, plan, brief, build-queue, new-module

| field | value |
|---|---|
| layer | tooling |
| kind | tool |
| track | node |
| tier | A |
| wave | 1 |
| cut | core |
| priority | P0 |
| effort | L |
| weight | 0.5 |
| dest | tools/cli |
| size_budget | {"src_lines": 2500} |
| also_writes | ["bin/foundry.mjs"] |

Summary: Zero-dependency Node 22 CLI skeleton (bin/foundry.mjs): arg parsing, token-budgeted output, --json, stable exit codes, FND-Exxx errors, registry loading, search (BM25 + synonyms), show, plan dry-run, brief and build-queue for builders, new-module skeleton generator.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `foundry-schemas` -> `tools/schema` (tooling/tool)

## Deliverables

- bin/foundry.mjs (entry; resolves Foundry home from FOUNDRY_HOME or its own location, never from the app lock)
- tools/cli/src/{args,output,errors,registry,resolve,search,show,plan,brief,build-queue,new-module}.mjs (each under 300 lines)
- tools/cli/test/*.test.mjs (node:test; fixture modules under tools/cli/test/fixtures)
- tools/cli/HELP.txt (generated help; FOUNDRY.md is linted against it)
- Commands: search, show, plan, brief, build-queue, new-module, index (integrator only), pins, explain, help
- tools/cli/src/pins.mjs (`pins add <name>@<exact> --reason` writes modules/<id>/PINS-REQUEST.json; `pins install <id>` per-module isolated install; `pins merge` is integrator-only: validates exact versions and licences, writes pins.json and the root package.json and lockfile in one commit)

## Acceptance (every item must be demonstrably true; run the commands)

- node --test tools/cli/test passes
- node bin/foundry.mjs search 'rate limit' --json exits 0 and prints at most 12 result lines in text mode
- node bin/foundry.mjs show <fixture-id> prints at most 80 lines
- node bin/foundry.mjs plan <fixture-id> writes nothing (assert directory listing unchanged) and prints modules, env, tables, conflicts
- node bin/foundry.mjs brief <unit-id> prints sources, acceptance and the verify command for any unit in BUILD-PLAN.json
- node bin/foundry.mjs build-queue prints exactly the units whose depends_on are all verified
- Every error path prints FND-Exxx, one cause line and one Fix: line; exit codes 0 ok, 1 verify failed, 2 usage, 3 conflict, 4 environment
- No npm dependency: tools/cli has no package.json dependencies and `node bin/foundry.mjs help` works from an empty directory with FOUNDRY_HOME set
- `foundry pins install <fixture-module>` creates modules/<id>/node_modules with exactly the pinned versions, leaves the root node_modules and package-lock.json byte-identical, and a second run is a no-op (test with a local file: registry fixture)
- `foundry pins merge` refuses a range (^ or ~), an unpinned licence, or two requests for different versions of one package, and lists them by name
- `foundry help` lists exactly the commands of the FRAMEWORK-SPEC section 5.1 table; module-local scripts (db, seo:audit, fonts, guard, design:lint, deploy:*) are npm scripts wired by `add` from a module manifest `scripts` map and are never top-level foundry commands

## Notes

- No-match protocol: `foundry search` with no hit prints the nearest capability names and the line 'no module fits: build it in the app, do not bend a near-miss' (build-in-app-then-backport, not build-in-Foundry-first).
- Only the integrator step runs `foundry index` (writes registry.json, CATALOG.md, catalog/). Unit builders must never run it; `foundry verify <id>` writes only the per-module receipt .verify/<id>.json (gitignored).
- Split seam if it overruns: (a) args, output, errors, registry, resolve; (b) search, show, plan, brief, build-queue, new-module.
- Absorbs candidates: node-cli-conventions.
- Interface sketches: [node-cli-conventions] `tools/lib/cli.mjs`: `parseArgs(argv, spec)` (unknown flag errors, generated --help), `loadEnv(path?)` (no overwrite of existing env), `makeLog(toolName)` (prefixed logger), `die(message, code = 1)`, `run(cmd, args, opts)` (execFileSync, no shell), `readJson`, `writeJsonAtomic`; template tools/_TEMPLATE.mjs; conventio…
- Lesson L0466 [node-cli-conventions]: Duplicated loader code drifted across the draft, gsc and media tools; share one copy.
- Lesson L0467 [node-cli-conventions]: Use execFile with argv arrays, never a shell string, so arguments cannot inject commands.
- Lesson L0468 [node-cli-conventions]: Relying on workspace hoisting for dependencies breaks single-package installs; declare them.
- Lesson L0469 [node-cli-conventions]: Log to stderr and data to stdout so tools compose in pipelines.
- Lesson L0470 [node-cli-conventions]: Distinct exit codes for usage errors versus runtime failure help scripts and agents.
- Risk [node-cli-conventions]: Little value for apps with no operational CLIs; P2.
- Externals (pin each in pins.json, never in the unit): node >= 20
- Spec-driven unit: the behaviour is defined by FRAMEWORK-SPEC.md (sections 5.1 to 5.3, 11.3 and 12), not by a surveyed repository. Read those sections first; where a survey sketch below names a command or file that the spec does not, the spec wins.
- Builder-side `foundry pins install <id>` installs exactly the pinned versions of a module's npm packages into modules/<id>/node_modules (npm install --no-save --no-package-lock --prefix modules/<id>; gitignored, never in the copy set) so a builder can typecheck and test a module before the integrator merges its PINS-REQUEST.json. It never writes the shared root node_modules, so parallel builders cannot corrupt one another's tree.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **planet-group** (primary): (* glob tools/*.mjs) | [node-cli-conventions] 17 tools with the first positional as tenant id, hand-parsed flags, '[tool]' log prefix, exit 1 on failure, execFileSync with argv arrays. Note the six-line .env loader duplicated in the draft, gsc and media tools, and dependencies resolve…
  - `/home/user/planet-group/tools/validate.mjs`  [206 lines]
  - `/home/user/planet-group/tools/*`  [glob]
  - `/home/user/planet-group/package.json`  [33 lines]
  - `/home/user/planet-group/.env.example`  [18 lines]

## Absorbed candidates (1)

### node-cli-conventions: Node CLI tool conventions and shared mini-library  [P2/S]

Conventions and a zero-dependency helper library for repo-local operational CLIs: first positional argument names the tenant or target, hand-validated flags with generated --help, a single .env loader that never overrides existing variables, consistent log prefix, exit codes (0 ok, 1 failure, 2 usage), stdout for data and stderr for logs, argv-array process execution with no shell, and atomic JSON writes. Includes a template tool.

**best_of_breed_reason**:
Single source, but the consistency of 17 tools makes the conventions worth codifying. The duplicated loader and undeclared hoisted dependencies are the defects the shared library and a dependency check remove.

**interface**:
`tools/lib/cli.mjs`: `parseArgs(argv, spec)` (unknown flag errors, generated --help), `loadEnv(path?)` (no overwrite of existing env), `makeLog(toolName)` (prefixed logger), `die(message, code = 1)`, `run(cmd, args, opts)` (execFileSync, no shell), `readJson`, `writeJsonAtomic`; template tools/_TEMPLATE.mjs; conventions in docs/CLI-CONVENTIONS.md.

**generalization**:
- Remove the tenant-specific positional; make the first positional's name and validation configurable.
- Replace the three duplicated .env loaders with one; align with config-env's schema so tools validate the same variables.
- Declare dependencies in each package instead of relying on hoisting.
- Work on Windows (no shell assumptions, path.join everywhere).

**verification**:
- node:test for parseArgs, loadEnv (does not override), writeJsonAtomic (crash-safe), run (no shell injection with hostile arguments).
- Smoke: run the template tool with --help, with a bad flag (exit 2) and with valid input (exit 0).

**risks**:
- Little value for apps with no operational CLIs; P2.

**lessons**:
- Duplicated loader code drifted across the draft, gsc and media tools; share one copy.
- Use execFile with argv arrays, never a shell string, so arguments cannot inject commands.
- Relying on workspace hoisting for dependencies breaks single-package installs; declare them.
- Log to stderr and data to stdout so tools compose in pipelines.
- Distinct exit codes for usage errors versus runtime failure help scripts and agents.

**external**: ["node >= 20"]


## Ledger lessons mapped to this unit (5)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L0466 [design] (node-cli-conventions): Duplicated loader code drifted across the draft, gsc and media tools; share one copy.
- L0467 [defect] (node-cli-conventions): Use execFile with argv arrays, never a shell string, so arguments cannot inject commands.
- L0468 [defect] (node-cli-conventions): Relying on workspace hoisting for dependencies breaks single-package installs; declare them.
- L0469 [design] (node-cli-conventions): Log to stderr and data to stdout so tools compose in pipelines.
- L0470 [defect] (node-cli-conventions): Distinct exit codes for usage errors versus runtime failure help scripts and agents.

## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
