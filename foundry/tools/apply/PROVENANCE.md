# Provenance: foundry-cli-apply

## Sources

The unit is specification-driven: the behaviour comes from FRAMEWORK-SPEC.md sections 4 (module contract and copy set), 5.1 and 5.4 (the commands, what `new` produces and the five generated files), 6.1 and 6.2 (install modes and zones, which the lock records), 8.4 (`tokens build`), 12.3 (the CLAUDE.md block) and 13 (security and hygiene), and from the unit's brief and acceptance list. No survey repository was read and nothing was copied. The lock and module shapes are those of `tools/schema/lock.schema.json` and `tools/schema/module.schema.json`.

## Absorbed candidates

None. The unit builds on foundry-cli-core's shared library (`tools/cli/src`) by import, not by copy.

## Ledger lessons

The unit has no ledger lessons of its own. Invariants 1 to 20 (`lessons.json`, class defect) come from the specification and the acceptance list; every security invariant (2, 3, 4, 8, 10, 12, 13, 14, 15, 20) and the correctness invariants 1, 5, 6, 7, 11 and 17 have a mutation probe run by `test/probes.test.mjs`. Invariants 21 and 22 are design lessons mapped to `AGENT.md#gotchas`.

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| (none) | not applicable | No source repository; every test is new and lives in `test/`. |

## Deviations

- Spec 4.3 wins over the acceptance wording "byte-identical minus dev_only": the copy is the module minus PROVENANCE.md, PINS-REQUEST.json and the manifest's `files.exclude`, so README and specimens travel unless excluded.
- `new` and `add` append missing names to `.env.local` (random secrets, mode 0600) and add `.env.local` to `.gitignore`; the brief lists neither file.
- The package.json merge touches dependencies, devDependencies and scripts only (acceptance item 5), so a workspace root is not added to a `workspaces` key; npm dependencies and scripts of a workspace module go to the app's root package.json.
- The default `verify` script is `npm run typecheck && npm run test`; it does not run `foundry wire --check`, which needs FOUNDRY_HOME.
- `wire --check` reports a difference as FND-E021 (exit 3), the catalogue's hand-edit conflict.
- Route stubs are always written under the app's `src/app`, whatever the dest.
- Only template files that match the template's scaffold globs are tracked in `template_files` (zone scaffold).
- Managed modules keep no `.foundry/base` copy; owned modules do.
- `tokens build` runs `bin/tokens.mjs build ...` of design-tokens-build, from the app copy first, then the kit.
- `foundry theme` is not implemented here; `add theme:<id>` installs a theme pack's theme.
- A module's `files.scaffold` entries must start with `scaffold/`; the path after it is the app path.
- tools/gates did not exist, so acceptance is the unit's own suite under both time zones, shuffled, plus tools/scanners over the directory.
- Fix round 1: the error catalogue (tools/schema/errors.json, frozen) has no code for generated-file drift or for broken CLAUDE.md markers, and `describe()` in tools/cli cannot override a Fix line. `wire --check` keeps FND-E021 (exit 3, acceptance item 3) and prints a `fix:` line naming `foundry wire` above it; broken markers keep FND-E024 with the repair in the cause text. Two catalogue codes are requested in the report's open issues.
- Fix round 1: a re-added module's scaffold file that the lock tracks with exactly the module file's bytes is kept as the app has it (edited or not) and written again only when missing, rather than skipped in every case as the verdict suggested; a deleted page coming back with the module is what a fresh add gives.
