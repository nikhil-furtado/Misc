# Changelog

## 0.1.0

- [feat] `gate`: runs every step from `gate.config.json` (or the package.json typecheck, lint, test and build scripts plus the integrity check) in order, never stops at a failure, reruns a failure once (optionally with a `rerun` command) and writes `status.json` and `status.txt` with pass, pass-on-rerun, fail, unavailable and not-run per step, plus counts parsed from each log.
- [feat] `gate --only`, `--shard k/n`, `--last-failed` and `gate merge`: a narrowed run is PARTIAL, and a merge turns a step no shard ran into unavailable.
- [feat] `integrity`: fresh-clone check (ignore rules shadowing source via `git check-ignore --no-index`, untracked source files), doc scan (secret shapes, personal data, machine-local paths, truncated logs) and artefact scan, doc-path, env-name and hand-typed-count drift; findings are `{check, path, line, kind, hint}` and never carry the matched text; optional gitleaks delegation.
- [security] A step or check that cannot run is never a pass: unavailable steps block the release and an unavailable integrity check exits 4.
