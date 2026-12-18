# Changelog

## 0.1.0

- [feat] First release. `init` stamps CLAUDE.md, the AGENTS.md pointer, the memory protocol (lite or full profile), the architecture contract, decisions, Claude settings with a Stop hook, an empty skills lock and seven opt-in rule packs; never overwrites, merges settings, `--dry-run`.
- [feat] Checks copied into the app at `tools/agent-docs/`: rules file, protocol lint (append-only against `--base`), architecture contract, skills install and lock verification (hash pins, licence allowlist, settings baseline), Stop hook running the fast subset.
