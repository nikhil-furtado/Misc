# Changelog

## 0.1.0

- [feat] `gate`: runs every step from `gate.config.json` (or the package.json typecheck, lint, test and build scripts plus the integrity check) in order, never stops at a failure, reruns a failure once (optionally with a `rerun` command) and writes `status.json` and `status.txt` with pass, pass-on-rerun, fail, unavailable and not-run per step, plus counts parsed from each log.
- [feat] `gate --only`, `--shard k/n`, `--last-failed` and `gate merge`: a narrowed run is PARTIAL, and a merge turns a step no shard ran into unavailable.
- [feat] `integrity`: fresh-clone check (ignore rules shadowing source via `git check-ignore --no-index`, untracked source files), doc scan (secret shapes, personal data, machine-local paths, truncated logs) and artefact scan, doc-path, env-name and hand-typed-count drift; findings are `{check, path, line, kind, hint}` and never carry the matched text; optional gitleaks delegation.
- [security] A step or check that cannot run is never a pass: unavailable steps block the release and an unavailable integrity check exits 4.
- [security] A blocking step that exits 0 while its runner reports failures fails; shell-string steps run with `bash -o pipefail` when bash exists; counts come from the last summary, with `firstCounts`, `rerunCounts` and `rerunCommand` per step.
- [security] `gate merge` validates every shard record (own keys, known status, schema types); prototype-key statuses are refused, and a step some shard files do not list is unavailable.
- [security] Doc, drift and log patterns run in linear time on hostile input; long lines are scanned in windows; files over `maxFileBytes` are not read; tracked symlinks out of the root and config paths outside it are refused.
- [security] Allow entries need a kind; no wildcard may cover secret kinds; a secret entry needs its exact path and line.
- [fix] A step's process group is killed when it exits (no leaked background processes); printed paths escape control characters; `.git/info/exclude` and global excludes are named without a machine path; `sourceDirs` accept one-level globs (defaults add `apps/*/src`, `apps/*/app`, `packages/*/src`); `--gitleaks` scans tracked files only.
- [security] Built-in secret rules read whole lines (only a repository's `secretPatterns` are windowed), so a long JWT on a minified line is never split at a window edge; a window no larger than its overlap is refused.
- [security] The secret rules read every tracked text file whatever `docs`, `docsExclude` or `maxFileBytes` say; `checks.scan` reports files read (`scanned`), `docs`, `excluded` (secret rules only) and `binary`; a text file over 64 MB is `secret:unscanned`, which no allow entry covers.
- [feat] Personal-data findings carry a value `fingerprint`; an allow entry may pin it, so a new value on the same line is reported.
- [security] `gate merge` refuses records whose attempts or exit code no run of that status writes (a pass with exit 1 or 0 attempts), and status files with no steps.
- [fix] Shell steps use `/bin/sh -o pipefail` when bash is absent and sh accepts it; runs of globstars are collapsed; assignment values that are code (calls, regex literals, `{name}` placeholders, slugs) are not secrets.

