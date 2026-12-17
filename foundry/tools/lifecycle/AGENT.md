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
foundry accept <id>                          # apply a staged upgrade once its markers are resolved
foundry eject <id> | detach <id> | backport <id> [--out FILE]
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
OVERRIDES_FILE, gateCascade(theme, css) -> { ok, rows }, gateApp(appDir, lock, themeTexts)
backportPatch(ctx, appDir, row), upstreamDiff(appDir, row, kit) -> { patch, files, ... }
fleetRows(home, registry, env), appFindings(ctx, appDir, lock, { ci })
BYPASS, prodFindings(model, env, { installed, appTexts, jobsText }), urlFindings(base, healthPath)
skillPlan(home, env) -> { skillPath, skill, claudePath, pointerNeeded }
```

## Gotchas
- Managed modules are replaced; a file whose hash differs from the lock is DRIFT: doctor and `status --ci` fail and `upgrade` refuses with FND-E021 naming it. Revert it, or `foundry eject <id>` to own the module.
- Owned modules merge per file against `.foundry/base/<id>` with `git merge-file`. Overlapping hunks touch nothing in the app: the module is staged in `.foundry/upgrade/<id>/files/` with markers, `UPGRADE-REPORT.md` lists them, exit 3. Resolve the staged copy (delete a staged file to keep the app's own), then `foundry accept <id>`; accept refuses while a marker remains or a file changed since staging.
- `--major` is required for a new api major or any `[breaking]` entry; the release's `MIGRATION:` text is printed, and `codemods/<from>-to-<to>.mjs` (or `<api>-to-<api>.mjs`) runs first in a child process: default export `(text, { path }) => string`, over the app's own text files and the module's current and base copies.
- `--security-only` takes patch releases with a `[security]` entry only; themes and template files are held.
- A released file under `migrations/` that a release edits or removes is FND-E032: migrations are append-only.
- Scaffold files (template zone `scaffold`, module `files.scaffold`) are updated only while untouched; an edited one gets `.foundry/proposals/<owner>/<path>.patch`. A template text with `{{app_name}}` always becomes a proposal (the name is not recorded).
- `src/styles/foundry/overrides.css` is the app's: no upgrade step or codemod rewrites an edited copy. Theme upgrades run the contrast gate over the final cascade (theme copy plus overrides.css); a failing pair is FND-E032 before any write. The pair table is AA and local to this tool.
- Every mutating command holds `foundry.lock.json.lock` (created exclusively, removed after). A held lock is FND-E090 naming the pid; delete the file only if that process is gone.
- The rehearsal (`npm run verify` in a temporary copy) runs only when package.json has a verify script and node_modules exists; a failure keeps the temporary tree and writes nothing.
- doctor fails on drift, a tampered base copy, a missing module, a stale generated file, env problems, a committed secret (rule, file and line only) and contrast; warnings never fail. `--ci` also fails on a security advisory older than 14 days or with no release date on its CHANGELOG heading.
- `doctor --prod` reads the environment it runs in and prints names and reasons, never values: required variables, a postgres:// `DATABASE_URL`, development bypass flags by shape (`DEV_*`, anything with `BYPASS`, an auth, CSRF, login or OTP switch that is disabled, off or skipped), a registered job when jobs-scheduler is installed, and with `--url` the health route and security headers. Migrations are not checked (no driver).
- `backport` diffs the pristine copy the app started from to the app's copy and writes paths `modules/<id>/...`; apply it at the kit root with `git apply`. A managed module needs this checkout at the installed version.
- Foundry home is `FOUNDRY_HOME` or the CLI's own checkout; the lock holds no absolute path and no git history is read.

## Verify
`node --test tools/lifecycle/test` passes under TZ=UTC and TZ=Asia/Kolkata (`FOUNDRY_TEST_SHUFFLE=<n>` shuffles the file order); `test/probes.test.mjs` runs every mutation probe in `lessons.json`.
