# Provenance: foundry-cli-lifecycle

## Sources

The unit is specification-driven: the behaviour comes from FRAMEWORK-SPEC.md sections 5.1 (the command table), 5.7 (the first-deploy preflight), 6 (install modes, zones, the upgrade story, `--pins`, `--security-only`, `--major`, backport and fleet), 12 (the CLAUDE.md block and the skill) and 13 (security and hygiene), and from the unit's brief and acceptance list. No survey repository was read and nothing was copied. The lock, module, theme and error shapes are those of `tools/schema/`. The fixture kit and app under `test/fixtures/` were written for these tests.

## Absorbed candidates

None. The unit builds on foundry-cli-apply (`tools/apply/src`) and foundry-cli-core (`tools/cli/src`) by import, not by copy; the secrets scan loads `tools/scanners` at run time when the checkout has it.

## Ledger lessons

The unit has no ledger lessons of its own. Invariants 1 to 23 (`lessons.json`, class defect) come from the specification and the acceptance list; 24 to 29 come from the round 1 verdict (removed or renamed migrations, marker-less conflicts, advisories united and failing closed, ignored env files only, the codemod sandbox). Every security invariant (1, 2, 3, 17 to 21, 24, 26 to 29) and the correctness invariants 4 to 8, 10 to 15, 22, 23 and 25 have a mutation probe run by `test/probes.test.mjs`.

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| (none) | not applicable | No source repository; every test is new and lives in `test/`. |

## Deviations

- On a conflict the merged files with markers are staged in `.foundry/upgrade/<id>/files/` and `UPGRADE-REPORT.md` is written at the app root; the app's source, lock and base stay unchanged. `foundry accept <id>` applies the staged plan. Without git (and for any conflict nothing could merge) the file is staged as one whole-file marker block, app above and upstream below, instead of `<file>.foundry-new` in the tree, so accept cannot pass without a decision; a binary conflict is decided with `accept --take upstream|app`.
- `--major` is required for a new api major or any `[breaking]` entry; codemods run in a child process with the contract `(text, { path }) => string`.
- `--security-only` takes patch releases only (same major.minor) with a `[security]` entry.
- The contrast gate uses an AA pair table local to this tool until design-tokens-build or design-tokens-contract exports the authoritative one.
- `doctor --ci` fails closed on an advisory whose release heading carries no date.
- `doctor --prod` does not check that migrations are applied (the CLI has no database driver); it says so and names `npm run db -- status`. A registered job is a non-empty `jobs` array in `<dest>/registry/jobs.ts` or a `defineJob(` / `registerJob(` call in app code.
- Re-implemented capabilities are found by a small pattern table (session table, password hashing, rate limiting, security headers, migrations table) in app-owned code files; they warn when the covering module is installed and are informational otherwise. The catalogue has no code for them, so they print without one.
- `status --ci` and `doctor` failures use FND-E050 (the catalogue's verification failure), whose Fix line speaks of `foundry verify`; the printed findings above it say what to do.
- A template file that uses `{{app_name}}` is always offered as a proposal, because the lock does not record the app name.
- tools/gates runs the static checks only; runtime checks are not installed on this host, so the status is capped at verified-partial.
- An FND-E032 raised before the rehearsal (a refused migration, a codemod, the contrast gate) keeps the catalogue's text, which speaks of a temporary tree, and is followed by a `note:` line that says none was made; a catalogue entry without that wording is a request for foundry-schemas.
- `detach <id> --undo` re-attaches a module so `upgrade --security-only` can record the fix (for an owned module after a hand port; a managed module takes the release's files); the lock schema has no field for acknowledging an advisory.
- The contrast gate over-approximates: a rule that may apply in a mode is checked there even when the cascade would not pick it (`:not([data-mode="dark"])`, a mode test on an ancestor, any @-rule, `prefers-color-scheme` included, since the mode is the `[data-mode]` attribute), and every value a role may take is paired with every value of its partner; it judges two elements per mode, the page root, where the theme copy's value comes from tokens.css's `[data-theme="<id>"][data-mode="<m>"]` block, and a forced-mode island `<x data-mode="<m>">` below it, which tokens.css themes through `[data-theme="<id>"] [data-mode="<m>"]` (FRAMEWORK-SPEC 8.4: any subtree can force a mode; both at (0,2,0), earlier than overrides.css), so an override replaces the theme value only when it surely sets both outside every @-rule, each with `!important` or at least (0,2,0) (other island forms the token build may emit, `.dark` or `.theme-light`, are not modelled: such an island keeps the theme value only if no rule beats it, which the gate does not credit); `--color-<role>` is never the role (tailwind-theme.css is `@theme inline`), its value is only gated as one that may show. The gate does not read the app's tokens.css itself (the lock's theme copy is the source of the theme values and an upgrade gates the new copy before tokens are rebuilt); it assumes overrides.css is imported unlayered after tokens.css, the cascade order FRAMEWORK-SPEC 8.4 and design-tokens-build's gate use. Scope mode values with a plain `[data-mode="light|dark"]` rule, and write a repair of a theme value as `[data-theme="<id>"][data-mode="<m>"], [data-theme="<id>"] [data-mode="<m>"]`.
- Node's permission model has no network control, so a codemod can reach the network; a module directory holding a symbolic link is refused rather than followed.
