# Changelog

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
