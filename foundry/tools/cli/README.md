# tools/cli: the foundry command

The contracts other units rely on. Behaviour for a person or an agent is in `AGENT.md`; the command list is generated into `HELP.txt` (`node bin/foundry.mjs help > tools/cli/HELP.txt`, compared byte for byte by `test/help.test.mjs`).

## Layout

| Path | Role |
|---|---|
| `bin/foundry.mjs` | Entry. Sets the exit code from `main()`, treats a closed pipe as success. |
| `src/commands.mjs` | The command table (the 28 rows of the FRAMEWORK-SPEC 5.1 table) and dispatch. |
| `src/args.mjs`, `output.mjs`, `errors.mjs`, `fsx.mjs`, `home.mjs` | Argument parsing, output rules, FND errors, file and process helpers, Foundry home. |
| `src/registry.mjs`, `resolve.mjs` | Manifests read straight from the checkout; closure, conflicts, template options. |
| `src/search.mjs`, `show.mjs`, `plan.mjs` | Find and preview. |
| `src/brief.mjs`, `units.mjs`, `build-queue.mjs`, `new-module.mjs`, `pins*.mjs`, `index-cmd.mjs`, `explain.mjs`, `help.mjs` | Builder side. |
| `src/contract.mjs` | The only file importing `tools/schema` (validators, error catalogue, aliases, synonyms). |
| `templates/tool.mjs` | Template for an operational tool. |
| `lessons.json`, `test/` | Invariants, mutation probes, fixtures (`test/fixtures`). |

## Command providers

A command of another unit is a module exporting `run(ctx)` (and optionally `spec`) at the path in `COMMANDS`:
`tools/apply/src/{newapp,add,remove,wire,env,tokens-cmd}.mjs`, `tools/lifecycle/src/{status,outdated,diff,upgrade,accept,eject,detach,backport,fleet,doctor,install-skills}.mjs`, `tools/gates/verify.mjs`. A provider that is not installed is FND-E090 naming the unit and the path; `foundry <command> --help` still prints the table row.

`ctx` is `{ home, cwd, env, out, args, flags, positionals, command, registry }` (`registry` loads on first use). `spec` is `{ name, usage, summary, positionals: { min, max, names }, flags: { name: { type: boolean|string|number|list, doc, default } } }`; `--json` and `--help` are always accepted. `run` returns the exit code and throws `FoundryError` for failures.

## Files this unit reads or writes outside tools/cli

| File | Contract |
|---|---|
| `.verify/<id>.json` | Receipt written by `foundry verify`: `{ status, content_hash }`. `index` copies `content_hash` to `verified_hash` only when `status` starts with `verified` and the hash is `sha256:` plus 64 hex digits. |
| `docs/build/verdicts/<unit>.json` | A unit is verified when this is valid JSON with `verdict` exactly `"pass"`. |
| `modules/<id>/PINS-REQUEST.json` | Array of `{ name, version, reason, ecosystem?, license? }`; a single object is also read. Never copied into an app. `license` is read for pip and pub only (merge cannot ask those registries and reports the value as unverified); for npm `pins merge` judges the registry's licence and refuses a request whose declared value disagrees with it. |
| `advisories/<module>.json` | Array of `{ module, fixed_in, severity, summary }` from `[security]` or `[security:low|medium|high|critical]` bullets under a version heading of the module CHANGELOG. |
| `tools/catalog/generate.mjs` | Optional hook run by `index` as `node generate.mjs --home <home> [--check]`; exit 0 when `catalog/` is current. |

## Environment

`FOUNDRY_HOME` (checkout), `FOUNDRY_SURVEY_ROOT` (directory holding the read-only source repositories for `brief`; default two levels above the checkout), `FOUNDRY_TEST_SHUFFLE=<integer>` (shuffle the order test files load in).

## Search

BM25 over id, title, summary, keywords, capabilities, `when_to_use` and facets, with a light stemmer and the groups of `tools/schema/synonyms.json` (an expansion term weighs half an original word). A result that matches only through one expansion term is dropped. When nothing matches, or a short query has a word the corpus has never seen, the answer is the no-match block instead of a near-miss.
