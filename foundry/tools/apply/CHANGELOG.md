# Changelog

## 0.1.0

- [feat] `foundry new`: an app from a template, built in a staging directory, with default typecheck, test and verify scripts, registries, a theme and a lock.
- [feat] `foundry add` and `remove`: modules and themes copied in with per-file sha256 in the lock, a `.foundry/base` copy for owned modules, package.json merged member by member, and all conflicts found before the first write.
- [feat] `foundry wire [--check]`: the five generated files and the CLAUDE.md marker block; `--check` exits 3 on drift.
- [feat] `foundry env [--check|--prod]` and `foundry tokens build`.
- [security] Names only in every env listing, `CHANGE_ME` placeholders in `.env.example`, fail-closed `env --prod`, no writes through symbolic links, re-validated manifests and route paths (INV-2, 3, 4, 12, 13).
