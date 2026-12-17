# Provenance: foundry-cli-lifecycle

## Sources

The unit is specification-driven: the behaviour comes from FRAMEWORK-SPEC.md sections 5.1 (the command table), 5.7 (the first-deploy preflight), 6 (install modes, zones, the upgrade story, `--pins`, `--security-only`, `--major`, backport and fleet), 12 (the CLAUDE.md block and the skill) and 13 (security and hygiene), and from the unit's brief and acceptance list. No survey repository was read and nothing was copied. The lock, module, theme and error shapes are those of `tools/schema/`. The fixture kit and app under `test/fixtures/` were written for these tests.

## Absorbed candidates

None. The unit builds on foundry-cli-apply (`tools/apply/src`) and foundry-cli-core (`tools/cli/src`) by import, not by copy; the secrets scan loads `tools/scanners` at run time when the checkout has it.

## Ledger lessons

The unit has no ledger lessons of its own. Invariants 1 to 23 (`lessons.json`, class defect) come from the specification and the acceptance list. Every security invariant (1, 2, 3, 17, 18, 19, 20, 21) and the correctness invariants 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 22 and 23 have a mutation probe run by `test/probes.test.mjs`.

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| (none) | not applicable | No source repository; every test is new and lives in `test/`. |

## Deviations

- On a conflict the merged files with markers are staged in `.foundry/upgrade/<id>/files/` and `UPGRADE-REPORT.md` is written at the app root; the app's source, lock and base stay unchanged. `foundry accept <id>` applies the staged plan. Without git the upstream file is staged for a hand merge (no `<file>.foundry-new` in the tree).
- `--major` is required for a new api major or any `[breaking]` entry; codemods run in a child process with the contract `(text, { path }) => string`.
- `--security-only` takes patch releases only (same major.minor) with a `[security]` entry.
- The contrast gate uses an AA pair table local to this tool until design-tokens-build or design-tokens-contract exports the authoritative one.
- `doctor --ci` fails closed on an advisory whose release heading carries no date.
- `doctor --prod` does not check that migrations are applied (the CLI has no database driver); it says so and names `npm run db -- status`. A registered job is a non-empty `jobs` array in `<dest>/registry/jobs.ts` or a `defineJob(` / `registerJob(` call in app code.
- Re-implemented capabilities are found by a small pattern table (session table, password hashing, rate limiting, security headers, migrations table) in app-owned code files; they warn when the covering module is installed and are informational otherwise. The catalogue has no code for them, so they print without one.
- `status --ci` and `doctor` failures use FND-E050 (the catalogue's verification failure), whose Fix line speaks of `foundry verify`; the printed findings above it say what to do.
- A template file that uses `{{app_name}}` is always offered as a proposal, because the lock does not record the app name.
- tools/gates runs the static checks only; runtime checks are not installed on this host, so the status is capped at verified-partial.
