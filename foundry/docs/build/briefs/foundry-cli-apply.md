# Brief: foundry-cli-apply

Foundry CLI apply: new, add, remove, wire, env, tokens

| field | value |
|---|---|
| layer | tooling |
| kind | tool |
| track | node |
| tier | A |
| wave | 2 |
| cut | core |
| priority | P0 |
| effort | L |
| weight | 0 |
| dest | tools/apply |
| size_budget | {"src_lines": 2500} |
| also_writes | [] |

Summary: Copy-in engine: copy a module closure to src/foundry/<id>, write the lock and pristine .foundry/base copies, generate the five generated files, marker-block CLAUDE.md, key-level package.json merge, scaffold templates (with template_files tracked in the lock), remove with refusal on dependants, tokens passthrough, env --prod report.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `foundry-cli-core` -> `tools/cli` (tooling/tool)

## Deliverables

- tools/apply/src/{copy,lock,wire,env,newapp,add,remove,claude-block,package-merge,tokens-cmd}.mjs
- tools/apply/test/*.test.mjs against fixture modules and a fixture app
- Generated files (only these five): src/foundry/_generated/{env.ts,schema.ts,middleware.ts}, route stubs src/app/**/route.ts, .env.example
- App-owned thin registries scaffolded once (not generated): src/foundry/registry/{nav,permissions,jobs}.ts
- Commands: new, add, remove, wire [--check], env [--check|--prod], tokens build

## Acceptance (every item must be demonstrably true; run the commands)

- node --test tools/apply/test passes
- `foundry new <fixture-template> <tmp>` then `foundry add <fixture-module>` leaves a lock whose per-file sha256 matches disk and .foundry/base/<id> byte-identical to the module
- Re-running `foundry wire` twice produces byte-identical generated files (idempotent); `foundry wire --check` exits 3 when a generated file was edited
- CLAUDE.md: the block between <!-- foundry:begin --> and <!-- foundry:end --> is replaced, text outside the markers is never touched (test with user notes above and below)
- package.json: only dependencies/devDependencies/scripts keys are merged; unrelated keys, key order and indentation are preserved
- `foundry remove <id>` refuses (exit 3) when another installed module requires it, never deletes tables, data or user-edited files without --force
- `foundry env --prod` lists exactly the variables required in production that are unset, by name only, never a value
- Module bytes copied into src/foundry/<id>/ are identical to modules/<id>/ minus dev_only files (PROVENANCE.md, README.md, specimens are kept only if declared vendor); a brand scan over the copy-set finds no repo name
- Default test and typecheck scripts written into a new app exclude src/foundry/**/test and .foundry/; `npm run verify` runs them
- `add <fixture module with a scripts map>` writes only the declared npm scripts, preserving all other package.json keys, order and indentation; a script-name clash exits 3 naming both owners

## Notes

- Never rewrite whole app files: CLAUDE.md uses marker blocks, package.json uses key-level merges, template scaffold files are tracked in lock.template_files so skeleton fixes reach existing apps through the same base/diff mechanism as owned modules.
- Imports between modules are sibling-relative (../<id>/index) so a module is byte-identical in Foundry and in every app: no alias plumbing, no codemods. App code imports modules as @/foundry/<id> through the standard Next @/* -> src/* alias that every template already has.
- Multi-package apps: lock.workspaces plus `--dest` / `--into <dir>` (for example packages/foundry/src) so evntx/isw/vep style layouts (core, db, ui, worker) are supported; each workspace has its own install root in the lock.
- Split seam if it overruns: (a) copy, lock, wire, env; (b) newapp, claude-block, package-merge, remove.
- Spec-driven unit: the behaviour is defined by FRAMEWORK-SPEC.md (sections 4.2, 5.2, 5.4, 5.5, 6.1 to 6.3 and 7.5), not by a surveyed repository. Read those sections first; where a survey sketch below names a command or file that the spec does not, the spec wins.
- `add` merges a module manifest `scripts` map (name -> command relative to src/foundry/<id>/) into the app package.json scripts key by key and never overwrites an existing script of the same name (conflict exit 3 naming both).

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)


## Absorbed candidates (0)


## Ledger lessons mapped to this unit (0)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.


## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
