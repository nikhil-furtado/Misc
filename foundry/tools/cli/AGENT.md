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
Public API for sibling units: `import { ... } from "<foundry>/tools/cli/src/index.mjs"` exports `parseArgs`, `helpFor`, `createOutput`, `makeLog`, `die`, `describe`, `FoundryError`, `loadRegistry`, `lookup`, `closure`, `composeTemplate`, `readJson`, `writeJsonAtomic`, `loadEnv`, `run`. A command of another unit is a file exporting `run(ctx)` and optionally `spec`; the path of each is in `src/commands.mjs`.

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
- Tests that need npm use a loopback registry process (`test/registry-server.mjs`): it must not run in the test process, because the CLI is started with `spawnSync`.

## Verify
`node --test tools/cli/test` passes (set `FOUNDRY_TEST_SHUFFLE=<n>` to shuffle the file order), then `node bin/foundry.mjs verify foundry-cli-core --strict` exits 0 once the verify unit exists.
