# Changelog

## 0.1.3

- The verify key covers the brand denylist C13 applies: with no denylist passed, the list the scanners' `resolveDenylist(undefined)` rebuilds from the survey index and `FOUNDRY_DENYLIST_EXTRA` is hashed once per run (a given denylist is hashed as given), so surveying one more repository re-verifies every subject under `--changed` (INV-46).
- C06 sees the process module imported or required: `import { env } from "node:process"`, namespace and default imports, `require("process").env`, `const { env } = require("node:process")`, `const p = require("node:process")`, `(await import("node:process")).env`, `(process as T).env`, `(process).env` and a nested pattern under the env key (`const { env: { NAME = "x" } } = process`).

## 0.1.2

- Fail closed (verifier round 2): only a rerun whose status is exactly `pass` becomes `pass-on-rerun`; a rerun that did not run keeps the first failure. A check id defined in both check directories (or a runtime id among the static checks) is that check's error and never replaces the static check.
- C13's git rule moved to `lib/install.mjs`: git gets `./<dir>` and `--literal-pathspecs` for ls-files, and a directory whose name starts with `:` is never an install; the verify key records its answer for every `node_modules`, so `--changed` re-runs after `git add -f` or an edited `.gitignore`.
- C23 licence exceptions must name the ecosystem, the package, the exact licence and a reason (the postgres entry is bound to npm). C14 refuses a malformed `lintTree` result. C06 sees `process["env"]`, split member chains, destructured `env` and `Reflect.get(process, "env")`.
- New tests: declared partial gives verified-partial; editing tools/scanners or moving a survey repository's commit defeats `--changed`.

## 0.1.1

- Fail closed (verifier round 1): a heavy check's result is only the nonce-marked line of a child that exited 0 in time; an in-process check has a deadline; a check that throws, returns a malformed result, or whose file does not load is `error`; any error finding wins over a declared status; any severity but warning/info is an error; `skipped` (and `blocked`) counts as not run: at most verified-partial, and `--strict` fails on it.
- `--changed` keys on the full tree of the subject and its closure, every external input a check reads and a wider toolchain (cli, apply, toolchain added); `content_hash` is still the index formula.
- `--all` / `--changed` list every directory under `modules/` and every built plan unit; path targets write `.verify/paths/<id>-<hash>.json`.
- `--app`: A05 is judged like a check (with a deadline), A02 looks only under `<dest>/<id>/` and fails a vacuous lock; `--fast` leaves A05 out.
- C06 reports computed env names; C13 accepts a git-ignored, untracked `node_modules` (`foundry pins install`); C17 reports unpaired or misspelled markers; C23 honours `licenceExceptions` (postgres, Unlicense) against the pins evidence too; imports with `from` on its own line are read.
- `node --test tools/gates/test` works on Node 22 (`test/index.js`).

## 0.1.0

- The `foundry verify` engine: discovers the static checks here and the runtime checks of module-verify-runtime, runs every check of every target, reruns a failing heavy check once (pass-on-rerun), runs heavy checks under run-heavy, writes `.verify/<id>.json` receipts, `--changed`, `--fast`, `--strict`, `--check`, `--all` and `--app`.
- Static checks C01-C06, C11-C14, C17, C19, C23, C24, each runnable on its own.
- Rule data: `arch-rules.json`, `layers.json`, `areas.json`.
