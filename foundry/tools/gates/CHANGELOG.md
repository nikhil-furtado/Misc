# Changelog

## 0.1.0

- The `foundry verify` engine: discovers the static checks here and the runtime checks of module-verify-runtime, runs every check of every target, reruns a failing heavy check once (pass-on-rerun), runs heavy checks under run-heavy, writes `.verify/<id>.json` receipts, `--changed`, `--fast`, `--strict`, `--check`, `--all` and `--app`.
- Static checks C01-C06, C11-C14, C17, C19, C23, C24, each runnable on its own.
- Rule data: `arch-rules.json`, `layers.json`, `areas.json`.
