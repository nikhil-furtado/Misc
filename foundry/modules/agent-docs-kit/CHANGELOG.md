# Changelog

## 0.1.0

- [feat] First release. `init` stamps CLAUDE.md, the AGENTS.md pointer, the memory protocol (lite or full profile), the architecture contract, decisions, Claude settings with a Stop hook, an empty skills lock and seven opt-in rule packs; never overwrites, merges settings, `--dry-run`.
- [feat] Checks copied into the app at `tools/agent-docs/`: rules file, protocol lint (append-only against `--base`), architecture contract, skills install and lock verification (hash pins, licence allowlist, settings baseline), Stop hook running the fast subset.
- [security] Settings baseline: exact read-only git forms only (wildcard `git diff`/`log`/`show` could write any file with `--output` and read `.env` with `--no-index`); denies those forms, the common `rm -rf` spellings and `Read(./.env.*)`. Committed-settings check normalises case and whitespace and flags shell, interpreter and wrapper prefixes, bare write/exec/network tools, mcp wildcards, any mode but default or plan, and wildcard grants over write-capable commands.
- [security] Skills install and verify refuse symbolic links and `..` on every path they read or write (source, skillPath, skill tree, root licence, `.claude/skills`, installed tree, README), check containment on real paths, and report one failing entry without stopping the others.
- [security] The Stop hook fails closed: a crashing check blocks (exit 2, 1 when already continuing). Scripts print one line on an unexpected error.
- [security] protocol-lint scans every protocol file for credential shapes and the constitution for blanket grants; the truncation pattern is bounded (no quadratic scan).
- [fix] Exact stack versions required (the stamped placeholder warns); invariant ids matched as whole ids; broader blanket-autonomy phrasings, negated restrictions excluded; a malformed settings file is a one-line error; `skills-install --baseline`; init records stamped check hashes and updates unedited copies on re-run.
- [security] Round 2: the Stop hook loads the checks with import() inside its guard, so a missing or mismatched stamped check blocks (exit 2) instead of failing open; init updates the stamped checks as one set (an edited copy holds the rest) and refuses a linked stamp.json.
- [security] Round 2: protocol-lint scans every existing name of a protocol file (legacy gemini.md, root progress.md) and reports a second copy as protocol.duplicate; init does not stamp a canonical file beside a legacy one.
- [fix] Round 2: in a Foundry app init appends the kit's sections in an agent-docs block after the foundry block, and the rules check reads it, so the Verify line and the Stop hook pass.
- [security] Round 2: settings check flags destructive git subcommands (after git global options), networked and package-install wildcards, quoted shells, Edit/Write grants over .claude/ or tools/agent-docs/, enableAllProjectMcpServers and outside additionalDirectories; the baseline denies nested .env files; more blanket phrasings.
