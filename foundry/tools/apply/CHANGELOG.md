# Changelog

## 0.1.1

- [fix] `add` and `remove` are all-or-nothing again: the CLAUDE.md marker check, the `.env.local`, `.gitignore`, package.json, generated-file and lock targets (no link, nothing outside the app) and the projected lock are all checked while planning, before the first write or deletion (INV-16).
- [fix] `remove` finishes a half-removed module whose directory is gone; the FND-E020 for a missing module.json names that command (INV-24).
- [fix] A module with scaffold files can be added again after `remove`: a scaffold file tracked with the module's bytes is kept (or written again when missing) instead of refused (INV-23).
- [security] Generated import specifiers are JSON strings, and middleware, db.schema and route file paths are limited to `[A-Za-z0-9_./()[\]@-]`; middleware slots and route methods are checked too (INV-25). Tests and probes now pin the middleware export check (INV-26), manifest re-validation (INV-27) and `env --json` (INV-2, INV-28).
- [fix] `env --prod` counts an empty or blank value as unset and a `change_me` placeholder in any case as a placeholder.
- [fix] A CLAUDE.md, package.json, .gitignore or .env.local that is not valid UTF-8 is refused (FND-E024) instead of rewritten with U+FFFD.
- [fix] `wire --check` prints the right fix (`run foundry wire`) above its FND-E021; broken CLAUDE.md markers say how to repair them.

## 0.1.0

- [feat] `foundry new`: an app from a template, built in a staging directory, with default typecheck, test and verify scripts, registries, a theme and a lock.
- [feat] `foundry add` and `remove`: modules and themes copied in with per-file sha256 in the lock, a `.foundry/base` copy for owned modules, package.json merged member by member, and all conflicts found before the first write.
- [feat] `foundry wire [--check]`: the five generated files and the CLAUDE.md marker block; `--check` exits 3 on drift.
- [feat] `foundry env [--check|--prod]` and `foundry tokens build`.
- [security] Names only in every env listing, `CHANGE_ME` placeholders in `.env.example`, fail-closed `env --prod`, no writes through symbolic links, re-validated manifests and route paths (INV-2, 3, 4, 12, 13).
