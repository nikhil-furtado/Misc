# Provenance: agent-docs-kit

## Sources

- edubuddy (primary): `CLAUDE.md`
- evntx (primary): `docs/ARCHITECTURE.md`
- getfit (primary): `docs/ARCHITECTURE.md`, `gemini.md`, `README.md`, `.claude/agents`, `skills-lock.json`, `.impeccable/surfaces/console.md`, `PRODUCT.md`
- harness (primary): `CLAUDE.md`, `AGENTS.md`, `gemini.md`, `task_plan.md`, `findings.md`, `progress.md`, `architecture/SOP_SERVER_CORE.md`, `architecture/SOP_DESKTOP_SHELL.md`, `docs/ARCHITECTURE.md`
- cc (secondary): `WORK_LOG.md`, `docs/WORK_LOG.md`
- cohost (secondary): `CLAUDE.md`, `TODO.md`, `FOLDER-STRUCTURE.md`
- legalflow (secondary): `gemini.md`, `task_plan.md`, `findings.md`, `progress.md`, `architecture/case_management.md`, `architecture/user_roles.md`, `architecture/deployment.md`, `tools/bot_engine.py`, `tools/db_init.py`, `tools/ecourts_sync.py`, `tools/railway_deploy.py`, `tools/reminder_engine.py`, `tools/sheets_sync.py`, `tools/sync_engine.py`
- mrko (secondary): `INSTALL.md`, `.gitignore`, `.claude/worktrees`
- nitksaa (secondary): `docs/BUILD-CONVENTIONS.md`, `docs/DECISIONS.md`, `docs/OPERATIONS.md`, `docs/ACCESSIBILITY.md`
- rolo (secondary): `gemini.md`, `task_plan.md`, `findings.md`, `progress.md`
- stridez (secondary): `docs/BUILD_CONTRACT.md`, `docs/decisions.md`, `docs/traceability.md`, `docs/deployment.md`, `.claude/README.md`, `.claude/agents`
- tcktng (secondary): `CLAUDE.md`, `TODO.md`, `.claude/skills/ui-ux-pro-max/SKILL.md`
- web-dashboard (secondary): `gemini.md`, `progress.md`, `architecture/monitoring_sop.md`, `.claude/settings.json`
- clinicos (reference): `gemini.md`, `task_plan.md`, `findings.md`, `progress.md`
- content-machine (reference): `gemini.md`, `findings.md`, `task_plan.md`, `progress.md`
- expenseflow (reference): `gemini.md`, `task_plan.md`, `findings.md`, `progress.md`
- picasso (reference): `docs/ARCHITECTURE.md`

## What was taken

- Rules file: the numbered non-negotiables with a reason per rule (edubuddy, cohost), the Read-first list and the decision-record habit (harness), the stop-and-ask list for business rules (tcktng), the AGENTS.md pointer (harness). Domain rules (money in minor units, tenant scoping, audit in the same transaction, idempotency keys, soft delete, AI drafts with human approval, fail-closed integrations) became opt-in packs with placeholders instead of domain names.
- Memory protocol: the B.L.A.S.T. files (constitution, task plan with the Protocol 0 gate, findings, progress) from the harness, legalflow, rolo, clinicos, content-machine and expenseflow families; the save-first work log (cc); the resume block idea (from the compaction loss recorded in the ledger).
- Architecture contract: invariant table with an Enforced-by column (getfit, picasso), parallel-agent ownership and migration ranges (stridez build contract, evntx), decisions with cost and reversal (stridez, nitksaa), pinned stack (getfit, evntx).
- Claude config: the skills lock with computedHash (getfit `skills-lock.json`), the settings baseline and hooks through the project-dir variable (web-dashboard settings, mrko install guide turned into a script), licence notes (stridez `.claude/README.md`; the vendored pack in tcktng has no licence file, which is why unknown licences fail).
- Not taken: any project's own rules text, schemas, client names, session links, commit trailers, absolute paths, or a vendored skill.

## Absorbed candidates


- agent-rules-file
- project-memory-protocol
- architecture-contract-template
- claude-config-kit

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| none: the cited source files are documents and configuration | not applicable | no source repository had tests for these files; every test in `test/` is new |
| rules-file checks | new test | `test/rules.test.mjs` (INV 1 to 7) |
| memory protocol lint | new test | `test/protocol.test.mjs` (INV 8 to 12, git smoke with `--base HEAD`) |
| architecture contract checks | new test | `test/architecture.test.mjs` (INV 13 to 17, fill-the-invariants smoke) |
| skills lock and settings | new test | `test/skills.test.mjs` (INV 18 to 24, local and git fixture installs) |
| init, packs, Stop hook | new test | `test/init.test.mjs` (INV 25 to 30, money and tenancy stamp smoke, snapshot) |
| verification round 2 findings | new test | `test/upgrade.test.mjs`: INV-40 (hook fails closed on a missing, unlinkable or export-less check; input read failure), INV-41 (real stamp round trip and set hold), INV-42 (legacy alias files, duplicates, per-copy append-only, `--base -p`), INV-43 (Foundry-style CLAUDE.md, using tools/apply's block writer when present), stamp.json link; `test/skills.test.mjs` INV-44 (settings minors, BOM); INV-2 extended phrasings |
| verification round 1 findings | new test | INV-36 (symlink and traversal vectors, skills.test), INV-37 (Stop hook fails closed, init.test), INV-38 (no write-capable baseline grant, skills.test), INV-39 (protocol credential and blanket scan, protocol.test); INV-22 and INV-2 extended; INV-30 now compares bare sha256 values with `test/fixtures/third-party-skill-hashes.json` (the getfit `skills-lock.json` computedHash values and the files of the vendored packs in getfit and tcktng), with a planted-file probe |

## Ledger lessons

| Lesson | Class | Where |
|---|---|---|
| L0357 | defect | INV-agent-docs-kit-1 |
| L0358 | design | INV-agent-docs-kit-31 (AGENT.md gotchas); the UNENFORCED cell is accepted by INV-1 |
| L0359 | design | INV-agent-docs-kit-32 (AGENT.md gotchas); a missing Why fails (INV-1) |
| L0360 | design | INV-agent-docs-kit-33 (AGENT.md gotchas) |
| L0361 | defect | INV-agent-docs-kit-2 (probe), INV-26 |
| L0362 | design | INV-agent-docs-kit-6 (tested) |
| L0363 | design | INV-agent-docs-kit-8, INV-11 (tested) |
| L0364 | design | INV-agent-docs-kit-35 (AGENT.md gotchas); credential shapes in protocol files INV-39 (probe), in the rules file INV-5 (probe), paths INV-7 |
| L0365 | design | INV-agent-docs-kit-7 (tested) |
| L0366 | design | INV-agent-docs-kit-12 (tested) |
| L0367 | design | INV-agent-docs-kit-12 (tested) |
| L0368 | defect | INV-agent-docs-kit-9 |
| L0369 | defect | INV-agent-docs-kit-10 |
| L0370 | design | INV-agent-docs-kit-10 (tested) |
| L0371 | design | INV-agent-docs-kit-13 (tested) |
| L0372 | design | INV-agent-docs-kit-14 (tested) |
| L0373 | defect | INV-agent-docs-kit-15 |
| L0374 | design | INV-agent-docs-kit-16 (tested) |
| L0375 | design | INV-agent-docs-kit-17 (tested) |
| L0456 | design | INV-agent-docs-kit-18 (tested, probe) |
| L0457 | defect | INV-agent-docs-kit-19, INV-24 |
| L0458 | design | INV-agent-docs-kit-34 (AGENT.md gotchas); the notice copy is asserted in the install smoke |
| L0459 | design | INV-agent-docs-kit-23 (tested) |
| L0460 | design | INV-agent-docs-kit-20, INV-25 (tested) |
| L0461 | defect | INV-agent-docs-kit-22 (probe), INV-38 (probe) |

## Deviations

- The checks are stamped into `tools/agent-docs/` in the app, one folder, instead of the plan's `scripts/`, `tools/protocol/` and `tools/skills/`; `init.mjs` stays in the kit. Reason: one place to find and update them, one Stop hook path.
- Progress lives at `docs/PROGRESS.md` in both profiles; the full profile keeps the root-level constitution, task plan, findings and work log. The lint also accepts a root `progress.md` and `gemini.md` so existing projects can adopt it: every existing name is scanned (a second copy is `protocol.duplicate`) and init does not stamp the canonical file beside a legacy one (round 2).
- In a Foundry app `foundry new`/`add` write `CLAUDE.md` first, so init appends the kit's sections in an `agent-docs` marker block after the foundry block instead of keeping the file untouched; the rules check reads that block (other marker blocks stay generated and skipped). A file that already has the five sections is still kept as it is (round 2).
- The stamped checks are one set: init updates all pristine copies or, when one was edited, none (`hold`). The Stop hook imports no check statically, so a missing or mismatched copy blocks the stop instead of failing open (round 2).
- The write-capable allow classification stays a deny list (now with destructive git subcommands after git's global options, networked and package-install tools, quoted shells, self-edit grants); the header and AGENT.md say so instead of claiming every write-capable command is caught. Claude Code's own permission engine was not run.
- The source rule packs overlapped; they were merged into seven packs whose rows are inserted into `CLAUDE.md` and `docs/ARCHITECTURE.md` instead of being copied as separate files.
- `arch-rules.json` holds gate configuration keys, not rule ids. A pack's `Enforced by:` therefore names `manual`, a gate check id (`C12`) or an `arch-rules.json` key; INV-27 checks this against the gates when the kit sits in a Foundry checkout.
- The skeleton's `requires: core-config-env@1` was dropped: nothing in the kit imports it, and the scripts must run in an app without Foundry.
- The Stop hook calls `foundry verify --app --fast` only when `FOUNDRY_HOME` is set; otherwise it says so and runs the kit's own checks.
- The rolo source was not available to this build, so nothing was taken from it directly; its protocol files belong to the same family as the sources that were read.
- Runtime checks of `foundry verify --strict` that need tools not installed here were skipped, so the best status is verified-partial.
- A freshly stamped `docs/ARCHITECTURE.md` cannot know the app's versions, so its `(exact version)` placeholder is a warning (`arch.stack-unpinned`), not an error; anything else that is not an exact version fails. This keeps "stamp, then every check exits 0" true while L0374 is no longer silently green.
- `Read(./.env.*)` also denies `.env.example` (deny wins over allow in Claude Code); variables are listed in the architecture env table instead.
- A server-wide `mcp__<server>` grant is treated as blanket (it allows every tool of that server, including writes); grant tools one by one.
- The real-path containment checks in `buildImage` are a second layer behind the per-component symbolic-link refusal; with no link on the way and no `..` they cannot fail, so they are folded into the existence condition before them (same refusal) rather than kept as separate branches no test can reach (equivalent mutants).
- The tests are split over several files; the C08 gate's per-file lcov merge keys branches by V8 block index, which differs between processes, so its security-branch floor fails although one combined coverage run shows 100% on every file a security invariant names. Reported to the gate owner, not worked around.
