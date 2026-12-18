# foundry-cli-core

## Use when
You need the `foundry` command: finding a module (`search`, `show`), previewing a composition (`plan`), or doing builder work (`brief`, `build-queue`, `new-module`, `pins`, `index`, `explain`, `help`). It is one dependency-free Node 22 program, `node "$FOUNDRY_HOME/bin/foundry.mjs" <command>`, and `foundry help` lists the whole command surface.
If you need an app-side or lifecycle command (`new`, `add`, `status`, `upgrade`, `verify`), the table in `foundry help` names the unit that provides it; this unit only dispatches to it.
If you are writing a new operational tool, copy `templates/tool.mjs` and read `CONVENTIONS.md`.

## Not for
- Running a module's code or installing packages into an app: `add --install` and the app-side units do that.
- Generating files by hand: `registry.json`, `CATALOG.md`, `catalog/` and `advisories/` come from `foundry index`, which only the integrator runs.
- Module-local scripts (`db`, `guard`, `seo:audit`, `deploy:check`): those are npm scripts wired by `add`, never `foundry` commands.
- Network access: only `pins install` and `pins merge` reach a package registry (through npm, at the pinned versions); every other command is offline.

## Install
Nothing to install: it is part of the Foundry checkout. Set `FOUNDRY_HOME` to the checkout (or run the file in place) and add the shell alias `alias foundry='node "$FOUNDRY_HOME/bin/foundry.mjs"'`. The CLI has no npm dependency and needs Node 22 or newer.

## Wire
```
foundry search "rate limit"            # at most 12 lines, then `next:`
foundry show sec-rate-limit            # facts, closure, env, AGENT.md header (80 lines at most)
foundry plan template:app --option billing=gateway   # dry run, writes nothing (40 lines unless --full)
foundry brief <unit>                   # what a builder reads first
foundry build-queue [--tier A|B|C]     # units whose dependencies are all verified
foundry new-module <id> --layer L --track T          # stamp modules/<id>
foundry pins add <name>@<exact> --reason R           # write modules/<id>/PINS-REQUEST.json
foundry pins install <id>              # per-module node_modules at the pinned versions
```
Public API for sibling units: `import { ... } from "<foundry>/tools/cli/src/index.mjs"`, 36 exports (a test keeps this list and the file in step). A command of another unit is a file exporting `run(ctx)` and optionally `spec`; the path of each is in `src/commands.mjs`. Rarer helpers (`parseOptions`, `mergedTemplate`, `meetsStatus`, `splitRef`, `sha256`, `fileHash`, `npmCommand`, `isFoundryHome`, `OWN_HOME`, `COMMANDS`, `commandNames`) are deep-imported from their own `src` file.
```
parseArgs(argv, spec) -> { positionals, flags }       # typed flags from a command spec; an unknown flag is FND-E002
helpFor(spec) -> string[]                             # the --help lines, generated from the same spec
createOutput({ stdout, stderr, json }) -> out         # out.text(lines, {cap}) data(obj) respond(obj, lines) log(msg) errorLines(lines)
makeLog(tool, stream?) -> { info, warn, error }       # "[tool] ..." lines on stderr only, control characters escaped
die(message, code = 1, opts?) -> never                # print on stderr and exit with a distinct code (tool scripts only)
clean(value) -> string                                # one printable line: control and bidi characters become \uXXXX
class FoundryError(code, params)                      # a catalogue error: FND-Exxx plus its parameters
fail(code, params?) -> never                          # throw FoundryError
usage(detail) -> never                                # throw FND-E001 (exit 2)
describe(err) -> { lines: [cause, fix], exit, code }  # any thrown value as one cause line and one Fix line
EXIT = { ok, verify, usage, conflict, environment }   # the exit codes 0 to 4
resolveHome({ env, ownHome }) -> dir                  # FOUNDRY_HOME or the checkout of the CLI file; invalid is FND-E093
loadRegistry(home) -> { home, modules, templates, problems, provides, capabilities, synonyms, aliases }
lookup(registry, name) -> { kind, id, entry | entries } # module, template[:id] or alias; unknown is FND-E010 with the nearest names
nearest(name, names, n = 3) -> string[]               # closest known names, substring hits first
receiptOf(home, id) -> { status, content_hash } | null # the last .verify/<id>.json receipt
loadPinsAt(home) -> { npm, pip, pub }                 # pins.json, empty tables when absent
pinned(table, name) -> version | undefined            # own-property lookup in a pins table
closure(registry, ids, { withOptional }) -> { order, conflicts } # `requires` closure in dependency order
composeTemplate(registry, entry, requested) -> { ids, selected, added, removed, hidden } # a template with its options applied
loadPlan(home) -> Map<unitId, unit>                   # BUILD-PLAN.json units
verifiedUnits(home) -> Set<unitId>                    # units whose docs/build/verdicts/<id>.json says pass
readyUnits(units, done) -> unit[]                     # unverified units whose depends_on are all done, by wave then id
buildPlan(registry, ids, { withOptional, noTests }) -> plan # the dry-run plan as data
readJson(path, home?) -> any                          # a failure names the file and never echoes its content (FND-E090)
readJsonIf(path, home?) -> any | null                 # readJson, or null when the file is absent
writeJsonAtomic(path, data, indent = 2)               # temp file, fsync, rename
writeFileAtomic(path, text)                           # the same for text; creates the directory
loadEnv(path, target = process.env) -> string[]       # KEY=VALUE lines; never overwrites a set variable; returns the keys applied
run(cmd, args = [], opts?) -> { status, stdout, stderr } # an argv array, shell forced off, never throws
walk(dir) -> string[]                                 # relative files, sorted, skipping node_modules, .verify and .git
copySet(moduleDir, manifest, { noTests }) -> string[] # what an app receives: all but PROVENANCE.md and PINS-REQUEST.json
assertId(id, what?) -> id                             # [a-z][a-z0-9-]* or a usage error: the only way an id reaches a path
isFile(path) -> boolean                               # false on any error
isDir(path) -> boolean                                # false on any error
main(argv, { env, cwd, stdout, stderr, ownHome }) -> Promise<exitCode> # one command line; never exits, never throws
```

## Gotchas
- One loader copy: `readJson`, `loadEnv`, `writeJsonAtomic` and `run` live only in `src/fsx.mjs`. Import them; never paste a second version into a command (the copies drift).
- Data on stdout, logs and errors on stderr: `--json` output stays parseable beside a warning; `build-queue` prints units on stdout and the count on stderr.
- Every error is `FND-Exxx`, one cause line, one `Fix:` line, on stderr. Exit codes: 0 ok, 1 verification failed, 2 usage, 3 conflict, 4 environment. Throw `FoundryError(code, params)`; never print an error yourself.
- Home is `FOUNDRY_HOME`, else the checkout holding the CLI file. A set but invalid value is FND-E093 (exit 4); the current directory and an app lock never decide.
- Text output is capped (search 12, show 80, plan 40 lines) and every line is escaped by `clean()`; print through `out`, not `console.log`, so control characters in manifests cannot reach the terminal.
- Programs run through `run(cmd, argv)` with the shell off. A package name or version reaches npm only after the pins schema accepts it as an exact pin.
- `plan` and `brief` write nothing. `new-module` writes only inside `modules/<id>` and refuses an existing path (FND-E024).
- A search with no fit exits 0 and prints "no module fits: build it in the app, do not bend a near-miss." Do not treat the nearest module as a match.
- `pins merge` and `index` are integrator commands; a builder uses `pins add` and `pins install` only.
- `pins merge` judges an npm package on the registry's licence: a `license` in a request is never trusted over it (`pins add --license` is for pip and pub, which merge reports as unverified). `index` allows an alias equal to a module id only when it resolves to exactly that module (the shipped `tenancy-rls`).
- Tests that need npm use a loopback registry process (`test/registry-server.mjs`): it must not run in the test process, because the CLI is started with `spawnSync`.

## Verify
`node --test tools/cli/test` passes (set `FOUNDRY_TEST_SHUFFLE=<n>` to shuffle the file order), then `node bin/foundry.mjs verify foundry-cli-core --strict` exits 0 once the verify unit exists.
