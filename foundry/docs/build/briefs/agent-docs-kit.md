# Brief: agent-docs-kit

Agent rules, memory protocol, architecture contract, Claude config

| field | value |
|---|---|
| layer | process |
| kind | process |
| track | cross |
| tier | A |
| wave | 5 |
| cut | core |
| priority | P0 |
| effort | M |
| weight | 3.0 |
| dest | modules/agent-docs-kit |
| size_budget | {"src_lines": 1500} |
| also_writes | [] |

Summary: Stamped into every generated app by default: CLAUDE.md/AGENTS.md, PROGRESS.md, ARCHITECTURE.md, DECISIONS.md (B.L.A.S.T. memory protocol), settings baseline with a fast-subset Stop hook, skills lockfile.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `core-config-env` -> `modules/core-config-env` (foundation/lib)
- `foundry-schemas` -> `tools/schema` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- modules/agent-docs-kit/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)
- modules/agent-docs-kit/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)
- modules/agent-docs-kit/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)
- modules/agent-docs-kit/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)
- modules/agent-docs-kit/templates/** (stamped into apps on demand, parameters not hard-coded values)

## Acceptance (every item must be demonstrably true; run the commands)

- foundry verify agent-docs-kit --strict exits 0 (manifest, layering, env parity, invariant linkage, typecheck, tests, determinism under TZ=Asia/Kolkata and UTC, sandbox copy-in, hygiene scans, size budget)
- PROVENANCE.md lists every source test file of this unit as ported or not portable with a reason (check C24); every candidate verification item below maps to a test, a manifest lesson, an AGENT.md gotcha or a recorded not-testable reason
- node:test unit tests for check-rules-file: rule without Why fails, Enforced-by pointing at a missing path fails, AGENTS.md drift fails, oversize file fails.
- Smoke: stamp the template into a temp directory with the money and tenancy packs, then run the lint and expect exit 0.
- Snapshot test that the stamped CLAUDE.md contains no absolute paths or secret-shaped strings.
- node:test: init is idempotent, refuses to overwrite, supports --dry-run; lint fixtures for truncation marker, absolute path, missing gate, shrunken append-only log.
- Smoke: init into a temp git repo, commit, append to progress.md, lint with --base HEAD exits 0; delete a line and expect exit 1.
- Typecheck is not applicable (plain ESM .mjs with JSDoc); run `node --check` on every script.
- node:test on the checker with fixtures: duplicate id, enforced invariant with missing path, overlapping ownership globs.
- Smoke: stamp the template, fill the example invariants, run the checker and expect exit 0.
- node:test: every packs/*.md snippet contains an `Enforced by:` line naming an existing rule id from arch-rules.json or the word `manual`
- node:test: hash verification on a fixture skill, tamper detection, unknown-licence failure, installer run twice leaves identical output, settings merge preserves existing keys.
- Smoke: install into a temp project from a local fixture source, then verify-lock exits 0.
- Scan test: nothing under modules/agent-docs-kit carries third-party SKILL.md front matter or matches a hash listed in a skills lockfile; only the lockfile format and the installer ship
- src line count is within the size budget for effort M

## Notes

- No blanket 'run every command without asking' line and no hard-coded commit trailer or session URL in any template (defect found in dev-process cluster): the trailer is a parameter.
- App-side Stop hook runs only the fast subset (lock, drift, env, token lint). Full verify is for CI and explicit runs or it will be disabled.
- Absorbs candidates: agent-rules-file, project-memory-protocol, architecture-contract-template, claude-config-kit.
- Interface sketches: [agent-rules-file] Stamped files: CLAUDE.md (sections: Read first, Non-negotiables N1..Nn each as 'rule | why | enforced by <path or UNENFORCED>', Stop-and-ask, Commands, Conventions, Generated blocks), AGENTS.md (pointer only), rule-packs/*.md (money, tenancy, audit-log, idempotency, soft-delete, ai-drafts), scripts/check-rules-file.mj… || [project-memory-protocol] Layout stamped by `node tools/protocol/init.mjs [--dir .] [--name <project>] [--profile full|lite] [--dry-run]` (idempotent, never overwrites an existing file): CONSTITUTION.md (alias gemini.md accepted), task_plan.md, findings.md, progress.md, WORK_LOG.md, architecture/ (SOP layer, template included), tools/ (determi… || [architecture-contract-template] docs/ARCHITECTURE.md (template with fenced `invariants` table: id | statement | enforced_by | status = enforced|manual|aspirational), docs/DECISIONS.md (deviation-log template), docs/BUILD_CONTRACT.md (frozen contracts and an ownership table of path globs to owner), optional pack snippets under packs/ (money-minor-uni… || [claude-config-kit] .claude/settings.json baseline; .claude/skills.lock.json entries `{name, source, sourceType, ref, skillPath, computedHash, license (SPDX), licenseVerified}`; tools/skills/verify-lock.mjs (recompute hashes; fail on drift, unknown licence or a tracked vendored tree with a non-permissive or unknown licence); tools/skills…
- Lesson L0357 [agent-rules-file]: A rule counts only if it names its enforcing check: picasso rule 3 grepped for openSecret( while the code used openSecretBuffer(, so it could never fail.
- Lesson L0358 [agent-rules-file]: Prose rules drift without checks: 'tokens only' and 'no emoji' rules coexisted with raw hex and 366 emoji; mark unenforced rules as UNENFORCED rather than implying a guarantee.
- Lesson L0359 [agent-rules-file]: Write the reason with the rule (cohost) so agents can handle cases the rule did not foresee.
- Lesson L0360 [agent-rules-file]: Update CHANGELOG [Unreleased] before every push and cite work by TODO id.
- Lesson L0361 [agent-rules-file]: Never put blanket permission to run commands in the rules file; permissions belong in settings (see claude-config-kit).
- Lesson L0362 [agent-rules-file]: Framework-injected blocks (Next agent rules) need BEGIN/END markers that the lint and any regeneration leave alone.
- Lesson L0363 [project-memory-protocol]: rolo's progress.md was truncated with a literal '[rest of log]': logs must be append-only and linted for truncation markers.
- Lesson L0364 [project-memory-protocol]: Protocol files leaked secrets and personal data (web-dashboard gemini.md, harness findings.md); they are committed documents and must be scanned like code.
- Lesson L0365 [project-memory-protocol]: Machine-local paths and OS-specific commands in progress.md (legalflow, clinicos) rot immediately; use repo-relative paths.
- Lesson L0366 [project-memory-protocol]: web-design's gemini.md reached 4103 lines of client schemas; the constitution is law, not a data dump.
- Lesson L0367 [project-memory-protocol]: Constitution schemas drift from the code in almost every repo; point to the code-owned schema and let the drift check diff them.
- Lesson L0368 [project-memory-protocol]: A PRD was lost to context compaction (isw ADR 0007 and 0008): requirements and decisions must live in files, and the log needs a resume block.
- Lesson L0369 [project-memory-protocol]: cc created 'Save First, Work Second' after a session lost user feedback: write the request to the log before acting.
- Lesson L0370 [project-memory-protocol]: Protocol 0 works: no tools code before discovery answered, schema in the constitution, blueprint approved.
- Lesson L0371 [architecture-contract-template]: getfit's Enforced-by column is what made I1-I17 real; an invariant with no named check drifts.
- Lesson L0372 [architecture-contract-template]: evntx parallel agents collided on migration numbers; the contract fixes number ranges per agent.
- Lesson L0373 [architecture-contract-template]: Record deviations from the PRD with cost and reversal path (stridez decisions D1-D25, nitksaa DECISIONS); several repos documented pieces that were never built.
- Lesson L0374 [architecture-contract-template]: Pin the stack with versions in the contract; frameworks changed under agents mid-project.
- Lesson L0375 [architecture-contract-template]: A contract section nobody can check (aspirational) must say so, not read as a guarantee.
- Lesson L0456 [claude-config-kit]: A computedHash pin detects silent upstream changes to a skill pack (getfit).
- Lesson L0457 [claude-config-kit]: Vendored packs with an unknown licence (ui-ux-pro-max has no licence file) cannot be redistributed; check before depending.
- Lesson L0458 [claude-config-kit]: Apache-2.0 and MIT packs still require their notices to be kept; reference instead of vendoring.
- Lesson L0459 [claude-config-kit]: Hooks must use the project-dir variable rather than absolute paths (mrko).
- Lesson L0460 [claude-config-kit]: A manual install guide is non-idempotent and goes stale; ship a script.
- Lesson L0461 [claude-config-kit]: Local permission grants belong in the untracked local settings file, never in committed settings.
- Risk [agent-rules-file]: Different agents expect different file names; the pointer approach covers CLAUDE.md and AGENTS.md only.
- Risk [agent-rules-file]: Rule packs can bloat the file; the size budget is the control.
- Risk [project-memory-protocol]: Ceremony cost on tiny apps; the lite profile exists for that.
- Risk [project-memory-protocol]: Agents ignoring the files; the read-first list in agent-rules-file is the mitigation.
- Risk [architecture-contract-template]: The doc goes stale unless the checker and drift check run in the gate.
- Risk [architecture-contract-template]: Heavy for small apps; offer a short profile with only stack, invariants and env table.
- Risk [claude-config-kit]: Network fetch at install time; pin by commit and cache. Upstream licence changes need a re-verify step.
- Externals (pin each in pins.json, never in the unit): git, node >= 20
- Split seam if it overruns: (a) agent-rules-file, project-memory-protocol; (b) architecture-contract-template, claude-config-kit. (b) uses only (a)'s exported types.
- Tier A bootstrap: `foundry verify` does not exist yet when this unit is built. Accept on strict tsc, the unit's own tests (TZ=Asia/Kolkata and UTC) and guard-scanners over the unit directory; the unit is verified for real when kit-conformance re-runs `foundry verify --strict` over every Tier A module.
- getfit's .claude/skills (178 files, third-party skill content) is deliberately not a cited source and must never be copied: read only skills-lock.json and the skill names to design the lockfile and installer. web-design's architecture dir and gemini.md (about 10,000 lines) were dropped as sources: the stamped templates are written from the rule patterns in the primary sources.
- Env ownership (docs/synthesis/ENV-OWNERS.json): owns CLAUDE_PROJECT_DIR.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **edubuddy** (primary): [agent-rules-file] Numbered non-negotiables structure (integer paise money, derived balances, same-transaction audit, idempotency keys, AI drafts and humans decide, no hard deletes) and the auto-managed framework agent-rules block with BEGIN/END markers.
  - `/home/user/edubuddy/CLAUDE.md`  [133 lines]
- **evntx** (primary): [architecture-contract-template] The 13-section structure (stack pinned, layout, money, tenancy, module boundaries, tax, auth, integrations, UI, testing, env vars, deviations, git workflow for agents).
  - `/home/user/evntx/docs/ARCHITECTURE.md`  [209 lines]
- **getfit** (primary): [architecture-contract-template] Invariants table I1-I17 with an 'Enforced by' column naming the check or test. | [claude-config-kit] skills-lock.json entries {source, sourceType, skillPath, computedHash}; agent definitions under .claude/agents.
  - `/home/user/getfit/docs/ARCHITECTURE.md`  [427 lines]
  - `/home/user/getfit/gemini.md`  [210 lines]
  - `/home/user/getfit/README.md`  [329 lines]
  - `/home/user/getfit/.claude/agents`  [dir, 4 files, 211 lines]
  - `/home/user/getfit/skills-lock.json`  [83 lines]
  - `/home/user/getfit/.impeccable/surfaces/console.md`  [104 lines]
  - `/home/user/getfit/PRODUCT.md`  [216 lines]
- **harness** (primary): [agent-rules-file] Read ARCHITECTURE, PRD and ADRs first; the principle 'code decides, models only write'; AGENTS.md as a thin pointer. | [project-memory-protocol] The 30-line A.N.T. constitution, the three protocol logs and per-layer SOPs. Do NOT copy harness/findings.md: it contains personal data and a local path. | [architecture-contract-template] Section 5 file-ownership table and section 6 verification checklist.
  - `/home/user/harness/CLAUDE.md`  [18 lines]
  - `/home/user/harness/AGENTS.md`  [18 lines]
  - `/home/user/harness/gemini.md`  [30 lines]
  - `/home/user/harness/task_plan.md`  [61 lines]
  - `/home/user/harness/findings.md`  [106 lines]
  - `/home/user/harness/progress.md`  [153 lines]
  - `/home/user/harness/architecture/SOP_SERVER_CORE.md`  [29 lines]
  - `/home/user/harness/architecture/SOP_DESKTOP_SHELL.md`  [23 lines]
  - `/home/user/harness/docs/ARCHITECTURE.md`  [976 lines]
- **cc** (secondary): [project-memory-protocol] 'Save First, Work Second': write the user's request and feedback to the log before acting (created after a session lost feedback).
  - `/home/user/cc/WORK_LOG.md`  [200 lines]
  - `/home/user/cc/docs/WORK_LOG.md`  [215 lines]
- **cohost** (secondary): [agent-rules-file] Each rule is written with its reason and the audit round that produced it; folder-structure map; TODO format.
  - `/home/user/cohost/CLAUDE.md`  [212 lines]
  - `/home/user/cohost/TODO.md`  [97 lines]
  - `/home/user/cohost/FOLDER-STRUCTURE.md`  [120 lines]
- **legalflow** (secondary): [project-memory-protocol] Phased plan with checkboxes, three-layer SOP-to-tools architecture, constitution of about 147 lines as a size reference.
  - `/home/user/legalflow/gemini.md`  [147 lines]
  - `/home/user/legalflow/task_plan.md`  [33 lines]
  - `/home/user/legalflow/findings.md`  [100 lines]
  - `/home/user/legalflow/progress.md`  [27 lines]
  - `/home/user/legalflow/architecture/case_management.md`  [73 lines]
  - `/home/user/legalflow/architecture/user_roles.md`  [47 lines]
  - `/home/user/legalflow/architecture/deployment.md`  [48 lines]
  - `/home/user/legalflow/tools/bot_engine.py`  [45 lines]
  - `/home/user/legalflow/tools/db_init.py`  [94 lines]
  - `/home/user/legalflow/tools/ecourts_sync.py`  [319 lines]
  - `/home/user/legalflow/tools/railway_deploy.py`  [209 lines]
  - `/home/user/legalflow/tools/reminder_engine.py`  [109 lines]
  - `/home/user/legalflow/tools/sheets_sync.py`  [89 lines]
  - `/home/user/legalflow/tools/sync_engine.py`  [105 lines]
- **mrko** (secondary): [claude-config-kit] Global kit install: hooks.py invoked through ${CLAUDE_PROJECT_DIR}, settings merge, worktrees directory ignored. Currently a manual, non-idempotent procedure; convert to a script.
  - `/home/user/mrko/INSTALL.md`  [21 lines]
  - `/home/user/mrko/.gitignore`  [2 lines]
  - `/home/user/mrko/.claude/worktrees`  [dir, 0 files, 0 lines]
- **nitksaa** (secondary): [architecture-contract-template] Deviation log (PRD clause, built, why, preserved or lost) and operations/accessibility conventions.
  - `/home/user/nitksaa/docs/BUILD-CONVENTIONS.md`  [163 lines]
  - `/home/user/nitksaa/docs/DECISIONS.md`  [340 lines]
  - `/home/user/nitksaa/docs/OPERATIONS.md`  [342 lines]
  - `/home/user/nitksaa/docs/ACCESSIBILITY.md`  [391 lines]
- **rolo** (secondary): [project-memory-protocol] Protocol 0 gate, B.L.A.S.T. phases, data-first rule, self-annealing loop (analyze, patch, test, update the SOP), '.tmp/' intermediates. Omit the blanket-autonomy line.
  - `/home/user/rolo/gemini.md`  [MISSING]
  - `/home/user/rolo/task_plan.md`  [MISSING]
  - `/home/user/rolo/findings.md`  [MISSING]
  - `/home/user/rolo/progress.md`  [MISSING]
- **stridez** (secondary): [architecture-contract-template] Frozen contracts and directory ownership; decisions D1-D25 recording what failed, why, cost and reversal. | [claude-config-kit] Documents the upstream licence of each vendored skill; the pattern to automate as a generated licence table.
  - `/home/user/stridez/docs/BUILD_CONTRACT.md`  [341 lines]
  - `/home/user/stridez/docs/decisions.md`  [544 lines]
  - `/home/user/stridez/docs/traceability.md`  [115 lines]
  - `/home/user/stridez/docs/deployment.md`  [249 lines]
  - `/home/user/stridez/.claude/README.md`  [20 lines]
  - `/home/user/stridez/.claude/agents`  [dir, 4 files, 211 lines]
- **tcktng** (secondary): [agent-rules-file] Stop-and-ask list, CHANGELOG [Unreleased] updated before every push, TODO(T-nn) ids so work can be cited, design docs whose step 0 re-checks code anchors. Take the shape only: the 35KB length is a defect. | [claude-config-kit] Negative example: third-party skill with no licence file and committed __pycache__.
  - `/home/user/tcktng/CLAUDE.md`  [103 lines]
  - `/home/user/tcktng/TODO.md`  [190 lines]
  - `/home/user/tcktng/.claude/skills/ui-ux-pro-max/SKILL.md`  [377 lines]
- **web-dashboard** (secondary): [project-memory-protocol] SOP examples; negative example of credentials in a protocol file. | [claude-config-kit] enabledPlugins pinned in project settings.
  - `/home/user/web-dashboard/gemini.md`  [257 lines]
  - `/home/user/web-dashboard/progress.md`  [71 lines]
  - `/home/user/web-dashboard/architecture/monitoring_sop.md`  [54 lines]
  - `/home/user/web-dashboard/.claude/settings.json`  [7 lines]
- **clinicos** (reference): [project-memory-protocol] Same kit; negative example of Windows paths in progress.md.
  - `/home/user/clinicos/gemini.md`  [361 lines]
  - `/home/user/clinicos/task_plan.md`  [52 lines]
  - `/home/user/clinicos/findings.md`  [65 lines]
  - `/home/user/clinicos/progress.md`  [234 lines]
- **content-machine** (reference): [project-memory-protocol] Same kit with a docs/plans layer on top (feeds engineering-doc-templates).
  - `/home/user/content-machine/gemini.md`  [78 lines]
  - `/home/user/content-machine/findings.md`  [172 lines]
  - `/home/user/content-machine/task_plan.md`  [77 lines]
  - `/home/user/content-machine/progress.md`  [34 lines]
- **expenseflow** (reference): [project-memory-protocol] Same kit; negative example of a 'fully audited' claim that was narrative not executable.
  - `/home/user/expenseflow/gemini.md`  [141 lines]
  - `/home/user/expenseflow/task_plan.md`  [63 lines]
  - `/home/user/expenseflow/findings.md`  [63 lines]
  - `/home/user/expenseflow/progress.md`  [29 lines]
- **picasso** (reference): [architecture-contract-template] Rules written to be mirrored one-to-one by architecture tests.
  - `/home/user/picasso/docs/ARCHITECTURE.md`  [253 lines]

## Absorbed candidates (4)

### agent-rules-file: Agent rules file kit (CLAUDE.md and AGENTS.md)  [P0/S]

A single source-of-truth rules file for coding agents: read-first document list, numbered non-negotiables where every rule carries its reason and the check that enforces it, a stop-and-ask list, a verify command, and commit/CHANGELOG/TODO-id conventions. AGENTS.md is generated as a pointer to CLAUDE.md. Optional rule packs (money in integer minor units, tenancy, same-transaction audit, idempotency keys, no hard deletes, AI drafts and humans decide) are stamped in only when the product needs them.

**best_of_breed_reason**:
edubuddy has the clearest numbered, testable non-negotiables; cohost is the only repo that records why each rule exists (which lets an agent judge edge cases); tcktng has the most complete operational conventions but is far too long (35KB) so only its list shapes are taken. The inferior variants (rolo, web-design, clinicos gemini.md) mix rules with schemas and carry a blanket 'run all commands without asking' line that must not be copied.

**interface**:
Stamped files: CLAUDE.md (sections: Read first, Non-negotiables N1..Nn each as 'rule | why | enforced by <path or UNENFORCED>', Stop-and-ask, Commands, Conventions, Generated blocks), AGENTS.md (pointer only), rule-packs/*.md (money, tenancy, audit-log, idempotency, soft-delete, ai-drafts), scripts/check-rules-file.mjs. Lint (exit 1 on failure): every rule has Why and Enforced-by; every Enforced-by path exists; AGENTS.md matches CLAUDE.md pointer; file under a size budget (default 400 lines); no machine-local absolute paths; no credentials; no blanket-autonomy phrases; generated-block markers untouched.

**generalization**:
- Replace domain specifics (paise, students, fee ledgers, FR ids) with placeholders; move each domain rule group into an opt-in rule pack.
- Name files agent-neutrally: CLAUDE.md canonical, AGENTS.md generated pointer; do not generate GEMINI.md.
- Turn the 'Enforced by' column into a checkable path reference and let the lint verify the path exists.
- Strip the blanket-autonomy line, Windows/local paths, credentials sections and emoji from every source.
- Add a size budget with detail pushed into docs/, since long rules files are truncated in agent context.

**verification**:
- node:test unit tests for check-rules-file: rule without Why fails, Enforced-by pointing at a missing path fails, AGENTS.md drift fails, oversize file fails.
- Smoke: stamp the template into a temp directory with the money and tenancy packs, then run the lint and expect exit 0.
- Snapshot test that the stamped CLAUDE.md contains no absolute paths or secret-shaped strings.

**risks**:
- Different agents expect different file names; the pointer approach covers CLAUDE.md and AGENTS.md only.
- Rule packs can bloat the file; the size budget is the control.

**lessons**:
- A rule counts only if it names its enforcing check: picasso rule 3 grepped for openSecret( while the code used openSecretBuffer(, so it could never fail.
- Prose rules drift without checks: 'tokens only' and 'no emoji' rules coexisted with raw hex and 366 emoji; mark unenforced rules as UNENFORCED rather than implying a guarantee.
- Write the reason with the rule (cohost) so agents can handle cases the rule did not foresee.
- Update CHANGELOG [Unreleased] before every push and cite work by TODO id.
- Never put blanket permission to run commands in the rules file; permissions belong in settings (see claude-config-kit).
- Framework-injected blocks (Next agent rules) need BEGIN/END markers that the lint and any regeneration leave alone.

### project-memory-protocol: Project memory protocol (constitution, plan, findings, progress, work log)  [P0/M]

The file set an agent reads at session start and appends to at session end: a short CONSTITUTION.md (law: purpose, schema pointer, behavioural rules, invariants, maintenance log), task_plan.md, findings.md, progress.md and a WORK_LOG with the save-first rule. Encodes B.L.A.S.T. phases (Blueprint, Link, Architect, Stylize, Trigger) behind a Protocol 0 gate (no tools code until discovery questions are answered, the schema is in the constitution and the blueprint is approved), the A.N.T. three-layer layout (architecture SOPs, navigation, deterministic tools), the data-first rule, a self-annealing repair loop and the definition of done (deliverable is in its destination). Ships an idempotent init script and a structural lint.

**best_of_breed_reason**:
Nine repos carry near-identical copies of this kit, so the choice is about which copy is smallest and cleanest. harness keeps the constitution to about 30 lines and adds per-layer SOPs; rolo has the clearest phase and gate wording; legalflow has the best plan format; web-design is the cautionary tale (4103-line constitution). The fused kit adds what none of them have: append-only logs with a lint, a resume-here block, and an idempotent installer.

**interface**:
Layout stamped by `node tools/protocol/init.mjs [--dir .] [--name <project>] [--profile full|lite] [--dry-run]` (idempotent, never overwrites an existing file): CONSTITUTION.md (alias gemini.md accepted), task_plan.md, findings.md, progress.md, WORK_LOG.md, architecture/ (SOP layer, template included), tools/ (deterministic scripts), .tmp/ (gitignored). `node tools/protocol/lint.mjs [--base <git-ref>]` checks: required files and headings; Protocol 0 gate section present in full profile; progress.md and findings.md only grew relative to --base (append-only); no truncation markers such as '[rest of log]'; no machine-local absolute paths; plan items carry a status; dates are ISO; constitution under a size budget.

**generalization**:
- Rename gemini.md to CONSTITUTION.md and keep gemini.md as an accepted alias so existing repos adopt without renames.
- Constitution template holds only purpose, north star, behavioural rules, invariants, pointer to the code-owned schema, and a maintenance log; client or product schemas live in docs/ or in code.
- Make the phase list configurable: B.L.A.S.T. full profile and a two-phase lite profile for small projects.
- progress.md template carries a 'Resume here' block updated at the end of each session so a compacted or new session recovers state.
- Strip Windows and machine-local paths, credentials sections, emoji, the blanket-autonomy line and the Dual Directory Sync rule.
- Do not include a secret/PII scan here; repo-integrity-check scans these files, and this lint stays structural.

**verification**:
- node:test: init is idempotent, refuses to overwrite, supports --dry-run; lint fixtures for truncation marker, absolute path, missing gate, shrunken append-only log.
- Smoke: init into a temp git repo, commit, append to progress.md, lint with --base HEAD exits 0; delete a line and expect exit 1.
- Typecheck is not applicable (plain ESM .mjs with JSDoc); run `node --check` on every script.

**risks**:
- Ceremony cost on tiny apps; the lite profile exists for that.
- Agents ignoring the files; the read-first list in agent-rules-file is the mitigation.

**lessons**:
- rolo's progress.md was truncated with a literal '[rest of log]': logs must be append-only and linted for truncation markers.
- Protocol files leaked secrets and personal data (web-dashboard gemini.md, harness findings.md); they are committed documents and must be scanned like code.
- Machine-local paths and OS-specific commands in progress.md (legalflow, clinicos) rot immediately; use repo-relative paths.
- web-design's gemini.md reached 4103 lines of client schemas; the constitution is law, not a data dump.
- Constitution schemas drift from the code in almost every repo; point to the code-owned schema and let the drift check diff them.
- A PRD was lost to context compaction (isw ADR 0007 and 0008): requirements and decisions must live in files, and the log needs a resume block.
- cc created 'Save First, Work Second' after a session lost user feedback: write the request to the log before acting.
- Protocol 0 works: no tools code before discovery answered, schema in the constitution, blueprint approved.

### architecture-contract-template: Architecture contract template (invariants, ownership, deviations)  [P0/M]

An ARCHITECTURE.md template an agent team builds against: pinned stack table, layout, module-boundary map, a machine-readable invariants table (id, statement, enforced-by, status), optional packs (money, tenancy, auth, integrations, tax), testing policy, env-var table, a deviation log (PRD clause, what was built, why, what is preserved or lost), frozen contracts with directory ownership, and the agent git workflow. A small checker keeps the table honest so arch-rules-enforcer and the drift check have one place to read rules from.

**best_of_breed_reason**:
evntx's contract is the most complete and was used by 14 parallel agents, so it is the skeleton. getfit's Enforced-by column is the single most valuable idea in the cluster and is fused into the invariants section. stridez and nitksaa are honest about deviations, which no other repo is; their logs are fused in. harness contributes the ownership table; picasso shows how to pair rules with tests.

**interface**:
docs/ARCHITECTURE.md (template with fenced `invariants` table: id | statement | enforced_by | status = enforced|manual|aspirational), docs/DECISIONS.md (deviation-log template), docs/BUILD_CONTRACT.md (frozen contracts and an ownership table of path globs to owner), optional pack snippets under packs/ (money-minor-units, tenancy, integrations). scripts/check-architecture-doc.mjs: invariant ids unique; an `enforced` invariant must name an existing path that mentions the id; ownership globs do not overlap; env-var table names are unique.

**generalization**:
- Parameterise the stack table (framework, db, orm, test runner, versions) and drop product names, currencies and tax rules into optional packs.
- Make the invariants table machine-readable so other tools can consume it, and generate the rules summary in README from it.
- Express ownership as path globs so parallel-agent-playbook can check diffs against it.
- Add a change protocol for frozen contracts: additive edits only, version bump, owner named.
- Keep the env-var table in the shape config-env expects so the two cannot diverge.

**verification**:
- node:test on the checker with fixtures: duplicate id, enforced invariant with missing path, overlapping ownership globs.
- Smoke: stamp the template, fill the example invariants, run the checker and expect exit 0.
- Review: every packs/ snippet states which rule in arch-rules-enforcer enforces it (or says manual).

**risks**:
- The doc goes stale unless the checker and drift check run in the gate.
- Heavy for small apps; offer a short profile with only stack, invariants and env table.

**lessons**:
- getfit's Enforced-by column is what made I1-I17 real; an invariant with no named check drifts.
- evntx parallel agents collided on migration numbers; the contract fixes number ranges per agent.
- Record deviations from the PRD with cost and reversal path (stridez decisions D1-D25, nitksaa DECISIONS); several repos documented pieces that were never built.
- Pin the stack with versions in the contract; frameworks changed under agents mid-project.
- A contract section nobody can check (aspirational) must say so, not read as a guarantee.

### claude-config-kit: Claude config kit (settings baseline, skills lock, idempotent installer)  [P1/S]

The repository-side configuration for coding agents: a .claude/settings.json baseline (least-privilege permission allowlist, hooks via the project-dir variable, enabled plugins), a skills lock file pinning each referenced skill pack by source, commit and computed hash with its licence, a verifier that fails on hash drift or unknown licences, and an idempotent installer that fetches pinned skills into an untracked directory. Third-party packs are referenced through the lock, never vendored.

**best_of_breed_reason**:
getfit's lock file with a computed hash is the only integrity mechanism in the portfolio; mrko's installer is the only attempt at repeatable setup but is manual; stridez documents licences by hand. Fused, they give a pinned, licence-checked, idempotent setup. The vendored copies in stridez, getfit and tcktng are the inferior approach: Apache-2.0 requires notices to be retained, MIT requires the copyright notice, and one pack has no licence file at all.

**interface**:
.claude/settings.json baseline; .claude/skills.lock.json entries `{name, source, sourceType, ref, skillPath, computedHash, license (SPDX), licenseVerified}`; tools/skills/verify-lock.mjs (recompute hashes; fail on drift, unknown licence or a tracked vendored tree with a non-permissive or unknown licence); tools/skills/install.mjs (idempotent fetch of pinned refs into an ignored .claude/skills/ directory; merge settings without duplicating hooks); generated .claude/README.md licence table. Provided by the host: CLAUDE_PROJECT_DIR.

**generalization**:
- Reference rather than vendor third-party packs (impeccable under Apache-2.0, taste-skill under MIT, frontend-design, ui-ux-pro-max with no licence file found): pinned lock entries only, licences verified before use.
- Make the installer idempotent and mergeable (running twice changes nothing; user keys in settings are preserved).
- Baseline permissions are read-only commands allowed, destructive commands denied; no blanket autonomy; local overrides stay in untracked settings.local.json.
- Use ${CLAUDE_PROJECT_DIR} in hooks, never absolute paths.

**verification**:
- node:test: hash verification on a fixture skill, tamper detection, unknown-licence failure, installer run twice leaves identical output, settings merge preserves existing keys.
- Smoke: install into a temp project from a local fixture source, then verify-lock exits 0.
- Review that no third-party skill content is committed in the repository.

**risks**:
- Network fetch at install time; pin by commit and cache. Upstream licence changes need a re-verify step.

**lessons**:
- A computedHash pin detects silent upstream changes to a skill pack (getfit).
- Vendored packs with an unknown licence (ui-ux-pro-max has no licence file) cannot be redistributed; check before depending.
- Apache-2.0 and MIT packs still require their notices to be kept; reference instead of vendoring.
- Hooks must use the project-dir variable rather than absolute paths (mrko).
- A manual install guide is non-idempotent and goes stale; ship a script.
- Local permission grants belong in the untracked local settings file, never in committed settings.

**external**: ["node >= 20", "git", "env: CLAUDE_PROJECT_DIR (provided by host)"]


## Ledger lessons mapped to this unit (25)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L0357 [defect] (agent-rules-file): A rule counts only if it names its enforcing check: picasso rule 3 grepped for openSecret( while the code used openSecretBuffer(, so it could never fail.
- L0358 [design] (agent-rules-file): Prose rules drift without checks: 'tokens only' and 'no emoji' rules coexisted with raw hex and 366 emoji; mark unenforced rules as UNENFORCED rather than implying a guarantee.
- L0359 [design] (agent-rules-file): Write the reason with the rule (cohost) so agents can handle cases the rule did not foresee.
- L0360 [design] (agent-rules-file): Update CHANGELOG [Unreleased] before every push and cite work by TODO id.
- L0361 [defect] (agent-rules-file): Never put blanket permission to run commands in the rules file; permissions belong in settings (see claude-config-kit).
- L0362 [design] (agent-rules-file): Framework-injected blocks (Next agent rules) need BEGIN/END markers that the lint and any regeneration leave alone.
- L0363 [design] (project-memory-protocol): rolo's progress.md was truncated with a literal '[rest of log]': logs must be append-only and linted for truncation markers.
- L0364 [design] (project-memory-protocol): Protocol files leaked secrets and personal data (web-dashboard gemini.md, harness findings.md); they are committed documents and must be scanned like code.
- L0365 [design] (project-memory-protocol): Machine-local paths and OS-specific commands in progress.md (legalflow, clinicos) rot immediately; use repo-relative paths.
- L0366 [design] (project-memory-protocol): web-design's gemini.md reached 4103 lines of client schemas; the constitution is law, not a data dump.
- L0367 [design] (project-memory-protocol): Constitution schemas drift from the code in almost every repo; point to the code-owned schema and let the drift check diff them.
- L0368 [defect] (project-memory-protocol): A PRD was lost to context compaction (isw ADR 0007 and 0008): requirements and decisions must live in files, and the log needs a resume block.
- L0369 [defect] (project-memory-protocol): cc created 'Save First, Work Second' after a session lost user feedback: write the request to the log before acting.
- L0370 [design] (project-memory-protocol): Protocol 0 works: no tools code before discovery answered, schema in the constitution, blueprint approved.
- L0371 [design] (architecture-contract-template): getfit's Enforced-by column is what made I1-I17 real; an invariant with no named check drifts.
- L0372 [design] (architecture-contract-template): evntx parallel agents collided on migration numbers; the contract fixes number ranges per agent.
- L0373 [defect] (architecture-contract-template): Record deviations from the PRD with cost and reversal path (stridez decisions D1-D25, nitksaa DECISIONS); several repos documented pieces that were never built.
- L0374 [design] (architecture-contract-template): Pin the stack with versions in the contract; frameworks changed under agents mid-project.
- L0375 [design] (architecture-contract-template): A contract section nobody can check (aspirational) must say so, not read as a guarantee.
- L0456 [design] (claude-config-kit): A computedHash pin detects silent upstream changes to a skill pack (getfit).
- L0457 [defect] (claude-config-kit): Vendored packs with an unknown licence (ui-ux-pro-max has no licence file) cannot be redistributed; check before depending.
- L0458 [design] (claude-config-kit): Apache-2.0 and MIT packs still require their notices to be kept; reference instead of vendoring.
- L0459 [design] (claude-config-kit): Hooks must use the project-dir variable rather than absolute paths (mrko).
- L0460 [design] (claude-config-kit): A manual install guide is non-idempotent and goes stale; ship a script.
- L0461 [defect] (claude-config-kit): Local permission grants belong in the untracked local settings file, never in committed settings.

## Environment variables

Owned by this unit: CLAUDE_PROJECT_DIR
Used (declare `uses_env`, do not own): none
Names the sources read (plan): ["CLAUDE_PROJECT_DIR"]
