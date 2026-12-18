# Changelog

## 0.1.0

- [feat] First release. `init` stamps CLAUDE.md, the AGENTS.md pointer, the memory protocol (lite or full profile), the architecture contract, decisions, Claude settings with a Stop hook, an empty skills lock and seven opt-in rule packs; never overwrites, merges settings, `--dry-run`.
- [feat] Checks copied into the app at `tools/agent-docs/`: rules file, protocol lint (append-only against `--base`), architecture contract, skills install and lock verification (hash pins, licence allowlist, settings baseline), Stop hook running the fast subset.
- [security] Settings baseline: exact read-only git forms only (wildcard `git diff`/`log`/`show` could write any file with `--output` and read `.env` with `--no-index`); denies those forms, the common `rm -rf` spellings and `Read(./.env.*)`. Committed-settings check normalises case and whitespace and flags shell, interpreter and wrapper prefixes, bare write/exec/network tools, mcp wildcards, any mode but default or plan, and wildcard grants over write-capable commands.
- [security] Skills install and verify refuse symbolic links and `..` on every path they read or write (source, skillPath, skill tree, root licence, `.claude/skills`, installed tree, README), check containment on real paths, and report one failing entry without stopping the others.
- [security] The Stop hook fails closed: a crashing check blocks (exit 2, 1 when already continuing). Scripts print one line on an unexpected error.
- [security] protocol-lint scans every protocol file for credential shapes and the constitution for blanket grants; the truncation pattern is bounded (no quadratic scan).
- [fix] Exact stack versions required (the stamped placeholder warns); invariant ids matched as whole ids; broader blanket-autonomy phrasings, negated restrictions excluded; a malformed settings file is a one-line error; `skills-install --baseline`; init records stamped check hashes and updates unedited copies on re-run.
