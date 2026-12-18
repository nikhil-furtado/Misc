# Provenance: foundry-cli-core

## Sources

The unit is specification-driven: the behaviour is defined by FRAMEWORK-SPEC.md sections 5.1 to 5.3, 11.3 and 12, not by a surveyed repository. One repository was read for conventions only (read-only, nothing copied).

- planet-group (primary): `tools/validate.mjs` (206 lines, read in full), `tools/*.mjs` (17 operational tools, read for structure: first positional as tenant id, hand-parsed flags, `[tool]` log prefix, exit 1 on failure, `execFileSync` with argv arrays, the six-line `.env` loader duplicated in the draft, gsc and media tools), `package.json` (scripts and `engines`), `.env.example` (variable names only).

## Absorbed candidates

- node-cli-conventions: parseArgs with generated `--help`, loadEnv that never overrides, makeLog, die, run with an argv array and no shell, readJson, writeJsonAtomic, the template tool (`templates/tool.mjs`) and the conventions document (`CONVENTIONS.md`).

## Ledger lessons

| Lesson | Class | Where it lives |
|---|---|---|
| L0466 | design | `INV-foundry-cli-core-1`, mapped to `AGENT.md#gotchas`; test `lib.test.mjs` asserts one loader copy |
| L0467 | defect | `INV-foundry-cli-core-2` (probe: shell forced off in `run`) |
| L0468 | defect | `INV-foundry-cli-core-3` (every import is a `node:` built-in or a relative path; no package.json) |
| L0469 | design | `INV-foundry-cli-core-5`, mapped to `AGENT.md#gotchas`; `cli.test.mjs` checks stdout and stderr |
| L0470 | defect | `INV-foundry-cli-core-6` (exit codes 0 to 4 are distinct) |

Invariants 7 to 22 come from the specification and the unit's acceptance list. Invariants 23 to 25 come from the independent verifier's first round: 23 the identity alias `tenancy-rls -> [tenancy-rls]` that made `index` fail with FND-E083, 24 the fail-open licence gate of `pins merge` (a declared `license` outranked the registry), 25 the public entry exporting 47 names of which AGENT.md named 19. Each security invariant has a mutation probe in `lessons.json`, run by `test/probes.test.mjs`.

## Ported tests

The source repository ships no test files (a search for `*.test.*` and `*.spec.*` finds none), so no test is ported one to one. The candidate's own verification list is covered by new tests:

| Source test | Status | New test title or reason |
|---|---|---|
| (none: `tools/validate.mjs` is a city-data validator with no tests) | not portable | The validator checks one product's data folders and parses front matter with an npm package; nothing in it is a CLI convention. |
| candidate verification: unit test of parseArgs | new test | `args.test.mjs`: "parses positionals, typed flags, defaults and --flag=value" and four more |
| candidate verification: unit test of loadEnv | new test | `lib.test.mjs`: "loadEnv reads KEY=VALUE lines and never overrides a variable that already exists" |
| candidate verification: unit test of writeJsonAtomic crash-safe | new test | `lib.test.mjs`: "writeJsonAtomic leaves the old file when serialisation fails and no temp file behind" |
| candidate verification: unit test of run with no shell injection | new test | `lib.test.mjs`: "[INV-foundry-cli-core-2] run passes arguments as an argv array and never through a shell" |
| candidate verification: smoke of the template tool | new test | `template.test.mjs`: help exits 0, a bad flag exits 2, valid input exits 0 (four tests) |

## Deviations

- The `pins install` and `pins merge` tests use a loopback HTTP registry run as a child process (`test/registry-server.mjs`), not the `file:` registry the acceptance line names. Evidence: `npm view left-pad --registry=file:///...` prints `npm warn invalid config registry=... Must be full url with "http://"` and falls back to the default registry, so a `file:` registry cannot serve a package to npm 10.
- `PINS-REQUEST.json` holds an array of requests (a module can need several packages); the brief's `{name, version, reason}` shape is each element, and a single object is still read.
- `foundry search` decides "no module fits" when there are no results, or when the query is at most three groups long and one group is a word the corpus has never seen. The specification gives no threshold; the rule and its fixtures are in `src/search.mjs` and `test/find.test.mjs`.
- `build-queue` lists units that are not yet verified and whose `depends_on` are all verified (the brief's wording, "exactly the units whose depends_on are all verified", is read as excluding finished units, as `tools/build_status.py --ready` does).
- `brief` finds the survey repositories under `FOUNDRY_SURVEY_ROOT`, default two levels above the checkout; the variable exists so the tests can point at a fixture.
- `theme list|check|derive` (spec 5.1: "lives beside" `tokens`) is not dispatched: it is not a row of the table and `foundry help` lists only the table. It is for the unit that provides `tokens` to expose through that command.
- The receipt `.verify/<id>.json` fields (`status`, `content_hash`), the advisories array shape and the `tools/catalog/generate.mjs` hook arguments are this unit's reading of spec 10 and 11; they are written down in `README.md` for the units that produce or consume them.
- `foundry verify`, the scanners and `tools/toolchain/run-heavy` did not exist when this unit was built, so acceptance is the unit's own test run (both time zones, shuffled), not `verify --strict`.
- `pins merge` licence rule (verifier round 1): for npm the registry's licence is the only one judged; a `license` in a request is used only when `npm view` itself fails (reported as a note) and is refused when it disagrees with an acceptable registry answer; `pins add --license` is a usage error for npm. FND-E071's cause line is the frozen catalogue text ("... which is not on the allowlist"), so a disagreement carries both values in its `license` field.
- `src/index.mjs` exports 36 names (cap 40, C19); `parseOptions`, `mergedTemplate`, `meetsStatus`, `splitRef`, `sha256`, `fileHash`, `npmCommand`, `isFoundryHome`, `OWN_HOME`, `COMMANDS` and `commandNames` are deep-imported from their own `src` file and listed as such in AGENT.md.
