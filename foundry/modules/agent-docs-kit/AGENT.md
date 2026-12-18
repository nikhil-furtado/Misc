# agent-docs-kit

The documents agents work from, stamped into an app and kept true by checks: the rules file, the memory protocol, the architecture contract and the Claude Code settings. Plain Node 22 scripts, no dependencies.

## Use when

An app will be built or maintained by coding agents. `npm run agent-docs:init` stamps `CLAUDE.md` (rules with a reason and an enforcing check per row), `AGENTS.md` (a generated pointer), `docs/PROGRESS.md` (append-only log with a resume block), `docs/ARCHITECTURE.md` (pinned stack, invariants with status and owner check, env table), `docs/DECISIONS.md` (deviations with cost and reversal), `.claude/settings.json` (least-privilege baseline plus a Stop hook) and an empty `.claude/skills.lock.json`. The checks are copied to `tools/agent-docs/` so the app runs them without Foundry.
If you need "agents keep finding the same rules and the log survives compaction", stamp the lite profile. If several agents work in parallel, stamp `--profile full` (constitution, task plan with the Protocol 0 gate, save-first work log, build contract with path ownership and migration ranges).

## Not for

- Linting application code: the module gates and the app's own tests do that. These checks read documents and settings only.
- A full repository secret and brand scan: guard-scanners. These checks flag credential shapes and machine paths in the agent documents only.
- Decision records traced to requirements and tests: adr-trace-kit. Permissions on a developer's own machine: `.claude/settings.local.json`, which stays untracked.

## Install

`foundry add agent-docs-kit`, then `npm run agent-docs:init -- --name "<project>" [--profile lite|full] [--packs money,tenancy] [--trailer "<line>"] [--verify-command "<cmd>"] [--dry-run]`.
Env: `CLAUDE_PROJECT_DIR` (optional; Claude Code sets it for hooks). Every check reads `--dir`, else `CLAUDE_PROJECT_DIR`, else the current directory. No packages.
<!-- foundry:generated:env -->
| Variable | Required | Secret | Dev default | Purpose |
| --- | --- | --- | --- | --- |
| `CLAUDE_PROJECT_DIR` | no | no | none | Project root the checks and the Stop hook read; set by Claude Code for hooks. Unset means --dir or the current directory. |
<!-- /foundry:generated:env -->

Packs: money, tenancy, audit-log, idempotency, soft-delete, ai-drafts, integrations. Each adds rule rows to `CLAUDE.md` and invariant rows to `docs/ARCHITECTURE.md`.

## Wire

```
npm run agent-docs:rules            # CLAUDE.md + AGENTS.md: sections, Why and Enforced-by per row, size, paths, credential shapes, blanket grants
npm run agent-docs:protocol -- --base origin/main   # append-only logs lost no line since that ref; truncation markers; resume block
npm run agent-docs:architecture     # invariant ids/status/paths, pinned stack, env names, decisions, ownership and migration overlaps
npm run agent-docs:skills-install -- --baseline     # install skills from the lock (hash + licence), merge the kit settings baseline
npm run agent-docs:skills-verify    # installed trees match their pins; committed settings grant nothing blanket
```

Every check takes `--json` and `--dir`; exit 0 clean, 1 findings, 2 usage. In the app the same scripts run as `node tools/agent-docs/<name>.mjs`.
The Stop hook (`.claude/settings.json`): `node "$CLAUDE_PROJECT_DIR/tools/agent-docs/stop-hook.mjs"`. It runs the checks above in-process and, when `FOUNDRY_HOME` is set, `foundry verify --app --fast`.
Skill lock entry: `{ name, source, sourceType: "local"|"git", ref (40-hex commit for git), skillPath, computedHash, license, licenseVerified }`. An empty `computedHash` is pinned on the first install.
The entry file `templates/index.json` is the stamp list: params, profiles, packs, and each file's source, target and mode (text, copy, merge-json, lines).

## Gotchas

- init never overwrites: an existing `CLAUDE.md` that lacks the kit's sections (the one `foundry new`/`add` writes) gets them appended once in a `<!-- agent-docs:begin -->` block after the foundry block, which the rules check reads like the rest of the file; one that has them is kept. `.claude/settings.json` is merged (your keys win, hooks are not duplicated), `.gitignore` only gains lines. Only `--force-pointer` rewrites `AGENTS.md`. A settings file that is not JSON stops init with nothing written.
- Adopting a project with a legacy `gemini.md` or root `progress.md`: init does not stamp `CONSTITUTION.md` or `docs/PROGRESS.md` beside it, and protocol-lint scans every name; two copies of one file are `protocol.duplicate` (merge into the canonical name).
- A rule nobody checks says `UNENFORCED` in its Enforced-by cell. Do not imply a guarantee; replace it with a path once a test or lint exists. A path that does not exist fails.
- Write the reason with every rule (the Why column), so an agent can handle cases the rule did not foresee.
- Blanket "run anything without asking" lines do not belong in `CLAUDE.md` or the constitution: permissions live in settings. Committed settings fail on a wildcard or bare tool grant (`Bash`, `Edit`, `Read`, `WebFetch`, `mcp__*`), a shell, interpreter or wrapper prefix (`Bash(node:*)`, `Bash(npx:*)`, `Bash(env:*)`, `Bash(sudo:*)`), any mode but `default` or `plan`, or a machine-local path.
- The baseline allows exact read-only forms only (`Bash(git diff)`, `Bash(git diff --stat)`): `git diff`, `log` and `show` write any file with `--output` and read a denied `.env` with `--no-index`, so a wildcard over them, over destructive git subcommands (also after `-C`, `-P`, `--git-dir=`), over gh, docker, kubectl, psql, package installs, find, sed, curl or rm is flagged; the list is a deny list, so review any other wildcard yourself. An Edit/Write grant covering `.claude/` or `tools/agent-docs/`, `enableAllProjectMcpServers` and an additional directory outside the project fail too. `Read(**/.env.*)` also denies `.env.example`, because deny wins; list variables in the architecture env table.
- The commit trailer is a parameter (`--trailer`); without it no trailer line is stamped. Session links never go in the rules file.
- Cite work by its backlog or issue id and update the changelog before every push; the stamped Conventions section says where.
- Generated blocks between `<!-- foundry:begin -->` and `<!-- foundry:end -->` (or a framework's BEGIN/END markers) are left alone by the checks; an unpaired marker fails.
- Protocol files are committed documents: protocol-lint and the Stop hook scan every one for credential shapes and machine paths, and the constitution for blanket grants. A finding names the rule and line, never the value. The full repository scan is guard-scanners.
- `--base <ref>` needs git and a commit to compare with. Without `--base` the append-only rule cannot be checked; run it in CI against the target branch.
- The constitution points to the code-owned schema (a backticked path); a copied schema (a code fence or more than 15 lines) fails.
- Permissive skill licences still require their notices: an install keeps the upstream licence beside the copy (`UPSTREAM-LICENSE`) and lists it in `.claude/README.md`. Prefer the lock over vendoring; a vendored tree with an unknown licence fails.
- A changed upstream skill is refused until you review it and clear `computedHash` to re-pin. Git sources must be pinned to a commit, not a branch.
- Nothing is fetched from or written through a symbolic link: a linked skill path, local source, licence file, `.claude/skills`, installed tree or README is a finding, and a local source or skillPath with `..` is refused.
- After a kit upgrade, run init again: the checks in `tools/agent-docs/` import each other, so they move as one set. Copies that still match their hash in `tools/agent-docs/stamp.json` are updated; when any copy was edited, nothing in the set moves (`hold`) until you reconcile that copy with the kit.
- A fresh `docs/ARCHITECTURE.md` warns that the stack is not pinned; a range, a bare major or an empty cell fails. An enforcing file must name the invariant id as a whole id.
- The Stop hook exits 2 to make the agent fix findings, and 1 (shown, not blocking) when the host says it is already continuing because of the hook, so it cannot loop. A check that crashes, or a stamped check that is missing or does not load, blocks too (fail closed). It never runs the full verify.

## Verify

`foundry verify agent-docs-kit --strict` exits 0. In the app: `npm run agent-docs:rules && npm run agent-docs:protocol && npm run agent-docs:architecture && npm run agent-docs:skills-verify`.
