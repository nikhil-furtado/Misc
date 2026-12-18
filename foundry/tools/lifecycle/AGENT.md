# foundry-cli-lifecycle

## Use when
An app made with Foundry already exists and you need to know where it stands or move it forward: `foundry status [--ci]`, `outdated`, `diff <id>`, `upgrade`, `accept`, `eject`, `detach`, `backport`, `fleet status`, `doctor [--ci|--prod]` or `install-skills`. tools/cli dispatches each command to `src/<cmd>.mjs`; everything reads the app's `foundry.lock.json` and `.foundry/base`, which foundry-cli-apply writes.

## Not for
- Creating an app or adding and removing modules (`new`, `add`, `remove`, `wire`, `env`): foundry-cli-apply.
- Network lookups: status, outdated, doctor and fleet read the local Foundry checkout and the apps only.
- Running `npm install` or migrations: `upgrade --pins` edits package.json versions and stops; `doctor --prod` tells you to run `npm run db -- status`.
- Installing the Claude skill implicitly: `install-skills` refuses without `--print` or `--user`.

## Install
Part of the Foundry checkout, dependency-free Node 22. Imports are `node:` built-ins, sibling files, `tools/apply/src` and `tools/cli/src`; git is needed only for three-way merges (without it a needed merge is staged for a hand merge).

## Wire
```
foundry status [--ci]                        # current | behind (patch|minor|major) | SECURITY | modified | DRIFT | detached
foundry outdated                             # versions and CHANGELOG entries since the installed version
foundry diff <id> [--out FILE]               # upstream diff installed -> this checkout, with release notes
foundry upgrade <id...|theme:<id>|template:<id>|--all> [--dry-run] [--propose] [--security-only] [--major] [--no-verify]
foundry upgrade --pins [--dry-run]           # package.json versions to pins.json; never installs
foundry accept <id> [--take upstream|app]    # apply a staged upgrade once resolved (--take: binary conflicts)
foundry eject <id> | detach <id> [--undo] | backport <id> [--out FILE]
foundry fleet status [--ci]                  # every app in ~/.config/foundry/apps.json
foundry doctor [--ci] [--prod [--url URL] [--health /api/health]]
foundry install-skills --print | --user
```
Exit codes: 0 ok, 1 a check failed (FND-E050, E032), 2 usage, 3 conflict or refused (E021 drift, E030 merge, E031 needs --major), 4 environment (E090, including a held app lock).
Public API: `import { ... } from "<foundry>/tools/lifecycle/src/index.mjs"`, 25 names:
```
MUTEX_FILE, withAppLock(appDir, fn)            # "foundry.lock.json.lock", taken exclusively by every mutating command
compareVersions(a, b), parseChangelog(text)    # semver order; [{ version, date, entries: [{ text, tags }], migration }]
unifiedDiff(old, new, { oldPath, newPath })    # git-format patch text; null old/new = added/deleted file
mergeText(current, base, theirs, env) -> { text, conflicts }; hasMarkers(text)
advisoriesFor(home, id), openAdvisories(home, id, installed), isStale(advisory, now)   # 14 days, undated = stale
appStatus(home, registry, appDir, lock) -> { modules, themes, untracked }
planManaged(appDir, row, upstream), planOwned(appDir, row, upstream, { env, git, codemod }) -> { writes, removes, conflicts, notes }
selectUpgrade(ctx, lock) -> { modules, themes, template, held, notes }
OVERRIDES_FILE, gateCascade(theme, css, themeId) -> { ok, rows, problems }, gateApp(appDir, lock, themeTexts, css)
backportPatch(ctx, appDir, row), upstreamDiff(appDir, row, kit) -> { patch, files, ... }
fleetRows(home, registry, env), appFindings(ctx, appDir, lock, { ci })
BYPASS, prodFindings(model, env, { installed, appTexts, jobsText }), urlFindings(base, healthPath)
skillPlan(home, env) -> { skillPath, skill, claudePath, pointerNeeded }
```

## Gotchas
- Managed modules are replaced; a file whose hash differs from the lock is DRIFT: doctor and `status --ci` fail and `upgrade` refuses with FND-E021 naming it. Revert it, or `foundry eject <id>` to own the module.
- Owned modules merge per file against `.foundry/base/<id>` with `git merge-file`. Overlapping hunks touch nothing in the app: the module is staged in `.foundry/upgrade/<id>/files/` with markers, `UPGRADE-REPORT.md` lists them, exit 3. Resolve the staged copy (delete a staged file to keep the app's own), then `foundry accept <id>`; accept refuses while any marker line remains (`<<<<<<<`, `|||||||`, `=======`, `>>>>>>>` on its own line, LF or CRLF) or a file changed since staging. A conflict nothing could merge (no git, no base, added on both sides, deleted in the app) is staged as one whole-file marker block; a binary one needs `accept <id> --take upstream|app`. FND-E030 names the first marker line (`<file>:<line>`); a Markdown setext underline of exactly seven `=` reads as a marker (accept says so when only such lines are left): lengthen it.
- `--major` is required for a new api major or any `[breaking]` entry; the release's `MIGRATION:` text is printed, and `codemods/<from>-to-<to>.mjs` (or `<api>-to-<api>.mjs`) runs first in a child process under Node's permission model (it reads only the runner and the module's directory, and a module directory holding a symbolic link is refused because the permission model follows links; no writes, no child processes, no workers; SIGKILL after 120 s). The permission model has no network control: a codemod can reach the network, so review a release's codemod like any code you run: default export `(text, { path }) => string`, over the app's own text files and the module's current and base copies.
- `--security-only` takes patch releases with a `[security]` entry only; themes and template files are held.
- A released file under `migrations/` that a release edits, removes or renames is FND-E032: migrations are append-only. An FND-E032 raised before the rehearsal is followed by a `note:` line, because the catalogue text speaks of a temporary tree that was never made.
- Scaffold files (template zone `scaffold`, module `files.scaffold`) are updated only while untouched; an edited one gets `.foundry/proposals/<owner>/<path>.patch`. A template text with `{{app_name}}` always becomes a proposal (the name is not recorded).
- `src/styles/foundry/overrides.css` is the app's: no upgrade step or codemod rewrites an edited copy, staged or not, and accept refuses one. An upgrade or accept that changes the cascade (a theme, a theme copy, or overrides.css: a template upgrade replacing a pristine copy included) runs the contrast gate over the final cascade (theme copy plus overrides.css); a failing pair is FND-E032 before any write. The gate is conservative and reads CSS as a browser does (strings, comments, escapes, `url()`, the `i` flag; a value holding a bad string, a bad `url()`, an unmatched `)`, `]` or `}`, or a top-level `!` other than `!important` is dropped; a selector with a type or `*` after another simple selector (`[data-mode="light"]html`) drops its rule, and so does whitespace or a comment inside an attribute matcher or namespace prefix (`[lang | = "en"]`, `[* | x]`); colours are read as CSS Color 4 writes them, anything else fails closed, as do `@import`, `@namespace` and blocks nested deeper than 64 levels). The theme's own values sit in tokens.css at (0,2,0), before overrides.css, twice: on the root (`[data-theme="<id>"][data-mode="<m>"]`) and on every forced-mode island, a subtree with its own `data-mode` (`[data-theme="<id>"] [data-mode="<m>"]`). An override replaces a theme value only when it surely sets the root (a selector of `:root`, `html`, plain `[data-mode="light|dark"]`, `[data-theme="<id>"]` or `&` tests) AND every island (`[data-mode]` tests, after a descendant space below a root or `[data-theme="<id>"]` compound), top-level, outside any @-rule, with every selector in its list one a browser surely knows, and each at least (0,2,0) or `!important`. Write a repair as `[data-theme="<id>"][data-mode="light"], [data-theme="<id>"] [data-mode="light"] { --ink-1: ... }`; the first selector alone, `:root { ... !important }`, `[data-theme]` or `[data-mode]` leave the theme value in play. A role is its exact custom property: `tailwind-theme.css` is `@theme inline`, so `--color-<role>` never repairs `<role>` (its value is still gated as one that may show); `[data-mode]`, `[data-theme]`, `.dark` and `.theme-light` exclude a mode only on the subject compound (a mode test on an ancestor, or `&` inside `:not()`, excludes nothing). The mode is `[data-mode]`, never the OS preference: `@media (prefers-color-scheme: dark)` and every other @-rule (`@media`, `@supports`, `@layer`, `@scope`, `@keyframes`, `@property`) may apply in every mode. Each role's possible values in a mode are gated against every value of its partner, so rules that may apply together are judged together; a root value is dropped only when it surely loses (to `!important`, or to a later declaration of the same name and specificity). Write dark-only values as `[data-mode="dark"] { ... }` on the root, not `[data-mode="dark"] .x` or `:not([data-mode="light"])`. The pair table is AA and local to this tool.
- Every mutating command holds `foundry.lock.json.lock` (created exclusively, removed after). A held lock is FND-E090 naming the pid; delete the file only if that process is gone.
- The rehearsal (`npm run verify` in a temporary copy) runs only when package.json has a verify script and node_modules exists; a failure keeps the temporary tree and writes nothing.
- doctor fails on drift, a tampered base copy, a missing module, a stale generated file, env problems, a committed secret (rule, file and line only; in a git work tree an env file is skipped only when git does not track it and it is local (`.env.local`, `.env.*.local`) or ignored, so a tracked file counts whatever .gitignore says; outside git, local files and those the root .gitignore covers as git reads it are skipped; with a `.git` above the app but no working git, nothing is skipped) and contrast; warnings never fail. `--ci` also fails on a security advisory older than 14 days or with no release date on its CHANGELOG heading, and when the secrets scan cannot run (no tools/scanners in the checkout, or it fails to load).
- Advisories are `advisories/<id>.json` united with the module CHANGELOG's `[security]` entries; a malformed file counts as an open advisory until `foundry index` rewrites it. A detached module's advisory stays open until an upgrade records the fix: for a managed module `detach <id> --undo`, then `upgrade <id> --security-only` (no hand port: upgrade refuses an edited managed file); an owned module ports the fix by hand first, then the same two commands.
- `doctor --prod` reads the environment it runs in and prints names and reasons, never values: required variables, a postgres:// `DATABASE_URL`, development bypass flags by shape (`DEV_*`, `DUMMY_*`, `MOCK_*`, anything with `BYPASS`, an auth, CSRF, login or OTP switch that is disabled, off or skipped; any value but an explicit false, 0, off, no or empty is on; and the inverse polarity, `*_AUTH|CSRF|LOGIN|OTP_ENABLED|REQUIRED` or `REQUIRE_|VERIFY_|ENFORCE_` + one of those, set to an explicit false, 0, off or no), a registered job when jobs-scheduler is installed, and with `--url` the health route and security headers. Migrations are not checked (no driver).
- `backport` diffs the pristine copy the app started from to the app's copy and writes paths `modules/<id>/...`; apply it at the kit root with `git apply`. `--out` must stay inside the app; reads never follow a link out of the app. A managed module needs this checkout at the installed version.
- Foundry home is `FOUNDRY_HOME` or the CLI's own checkout; the lock holds no absolute path and no git history is read.

## Verify
`node --test tools/lifecycle/test` passes under TZ=UTC and TZ=Asia/Kolkata (`FOUNDRY_TEST_SHUFFLE=<n>` shuffles the file order); `test/probes.test.mjs` runs every mutation probe in `lessons.json`.
