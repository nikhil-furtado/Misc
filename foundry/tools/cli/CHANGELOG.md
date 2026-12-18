# Changelog

## 0.1.0

- [feat] `foundry` command core: search, show, plan, brief, build-queue, new-module, index, pins (add, install, merge), explain, help, and dispatch to the other units' commands.
- [feat] Shared library for operational tools: parseArgs, makeLog, die, run (argv, no shell), readJson, writeJsonAtomic, loadEnv; template tool and conventions.
- [security] `pins merge` judges an npm package on the registry's licence; a declared `license` never overrides it, a disagreement is FND-E071, and `pins add --license` is refused for npm (INV-24).
- [fix] `foundry index` no longer raises FND-E083 for an alias that resolves to exactly the module of the same id (INV-23).
- [docs] The public entry exports 36 names, each with a one-line signature under Wire in AGENT.md, kept in step by a test (INV-25).
