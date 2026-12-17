# Changelog

## 0.1.0

- [feat] `foundry status [--ci]`, `outdated`, `diff <id>` and `fleet status`: where each app stands against the local checkout, offline.
- [feat] `foundry upgrade`: managed modules replaced, owned modules merged three-way against `.foundry/base` with `git merge-file`, conflicts staged with `UPGRADE-REPORT.md` and the tree unchanged (exit 3); `--dry-run`, `--propose`, `--security-only`, `--major` with release codemods, `--pins`; themes and template files with proposal patches for edited scaffold files.
- [feat] `foundry accept`, `eject`, `detach` and `backport` (a patch `git apply` accepts at the kit root).
- [feat] `foundry doctor [--ci|--prod [--url]]`: lock integrity, drift, generated set, env, advisories, unused modules, re-implemented capabilities, secrets scan, contrast over the final cascade, and the first-deploy preflight.
- [feat] `foundry install-skills --print|--user`, never implicit.
- [security] Drift refuses upgrades, released migrations are append-only, values and secrets are never printed, development bypasses fail `doctor --prod`, and every mutating command holds an exclusive app lock (INV-1, 2, 3, 5, 17 to 21).
