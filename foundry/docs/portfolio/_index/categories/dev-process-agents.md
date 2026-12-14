# dev-process-agents  (65 modules in 23 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## evntx / agent-task-brief-template  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Parallel-agent task brief template
- paths: docs/tasks/hardening.md, docs/tasks/sync.md, docs/tasks/demo.md, docs/tasks
- summary: Fourteen briefs share one template: role statement, owned paths, contract references, FR ids that tests must cite, e2e and visual QA expectations, a module doc deliverable with an FR coverage table
- interface: Markdown template; sections as listed.
- external: none
- parameterise: Replace FR ids and owned paths; keep the sections.
- evidence: All 14 modules in this repo were built from briefs and merged

## evntx / architecture-contract-doc  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Architecture contract document for agent-built monorepos
- paths: docs/ARCHITECTURE.md
- summary: One build contract: pinned stack, money rules, tenancy rules, module boundaries (only @manch/core writes tables), job and webhook conventions, security rules and a git workflow section for parallel agents.
- interface: Markdown; sections 1 to 13.
- external: none
- parameterise: Swap the stack pins and module names; keep the rule set.
- evidence: Followed by every module; most hardening fixes were contract violations found by review.

## getfit / design-doc-and-brand-rules  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: Design system doc, product brief and surface briefs
- paths: docs/DESIGN.md, PRODUCT.md, .impeccable/surfaces/console.md, .impeccable/surfaces/landing.md, gemini.md
- summary: 35KB design doc written from what shipped (tokens, WCAG ratios, rules, lessons, retired directions), plus a product brief with brand rules and per-surface design briefs. This is the template for a Foundry design-system spec.
- interface: 
- external: 
- parameterise: Replace values; keep headings (principles, tokens, components, rules, lessons).
- evidence: 

## harness / adr-decision-records  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: ADR tooling and MADR 4.0 records
- paths: docs/decisions, shared/adr.ts, server/brain/adr.ts, server/engine/adr.ts, server/engine/adrFiles.ts
- summary: MADR 4.0 decision records 0001 to 0019, each with a Confirmation section naming tests, plus code that lists and reads them in-app.
- interface: listAdrs(dir), parseAdr(text).
- external: 
- parameterise: Copy the template. GOTCHAS: none recorded.
- evidence: TESTS: tests/runtime/adr.test.ts, tests/brain/adr.test.ts, adr-docs.test.ts.

## nitksaa / ui-conventions-contract  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: UI conventions contract (docs)
- paths: docs/BUILD-CONVENTIONS.md, docs/DECISIONS.md, .prettierrc.json
- summary: A short written contract that every contributor and agent follows: use src/components/ui/*, tokens only (no raw hex or Tailwind palette), 13-14px internal and 18px/44px public, .tnum for numbers, Skeleton and EmptyState not bare spinners, copy is plain, calm, specific; client components do not import lib barrels at runtime; prettier with prettier-plugin-tailwindcss.
- interface: 
- external: 
- parameterise: 
- evidence: the repo follows it; only two hard-coded colour exceptions found

## picasso / architecture-tests-import-rules  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Architecture tests that enforce import and security rules
- paths: tests/unit/architecture.test.ts, docs/ARCHITECTURE.md
- summary: A 552-line test file asserting: domain is pure; no provider brand names outside adapters and registry; only src/lib/credentials may call decrypt entry points (3b: the names still exist) ...
- interface: vitest test file; edit the lists of allowed modules and forbidden patterns.
- external: vitest ^3.0.7, node:fs
- parameterise: Rule list, directory names and the allowlist.
- evidence: The file is the test.

## clinicos / project-memory-protocol  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Four-file project memory protocol
- paths: gemini.md, task_plan.md, findings.md, progress.md
- summary: Constitution with build rules and schemas, phased plan, numbered findings and lessons, dated progress log used to drive AI agents across sessions.
- interface: Markdown templates.
- external: 
- parameterise: Template set per new repo with a CLAUDE.md pointer; keep claims verified.
- evidence: Used throughout the build (progress.md 54 KB); some claims drifted from code (encryption, S3).

## cohost / claude-md-conventions-and-audit-protocol  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: CLAUDE.md conventions, FOLDER-STRUCTURE and the audit protocol
- paths: CLAUDE.md, FOLDER-STRUCTURE.md, TODO.md, docs/audit/open, docs/audit/fixer-risks.md, docs/audit/cross-domain-requests.md
- summary: A 213-line CLAUDE.md that records each audit round's rules with their reasons, a where-new-code-goes map, a TODO with owner decisions, and an audit protocol with typed finding ids (RV runtime verification, REV adversarial review, UI browser sweep, DOS measured DoS sweep, NEW/XD noticed by a fixer), fixer-risks and 132 cross-domain requests, plus TODO(audit...) code markers.
- interface: Conventions and checklists, not code.
- external: 
- parameterise: Replace domain terms; keep the structure (rules with reasons, open items, risks recorded by fixers).
- evidence: The files are the evidence; the same rules are enforced by tests.

## evntx / module-doc-fr-coverage-template  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Per-module note with FR coverage table, decisions and known gaps
- paths: docs/modules, docs/TRACEABILITY.md
- summary: Each module has docs/modules/<name>.md with purpose, public surface, Decisions, FR coverage table, Known gaps and Foundation fixes; TRACEABILITY.md rolls FR to code to test for 103 FRs.
- interface: Markdown structure.
- external: none
- parameterise: Replace FR ids with the new product's requirement ids.
- evidence: 26 module notes; 98 of 103 FRs implemented, 1 partial P0, 4 P2 not in scope (docs).

## evntx / design-spec-and-review-process  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Design spec with anti-slop rules and review checklist
- paths: docs/DESIGN.md, docs/modules
- summary: A 15-section design rulebook: concept, 8 principles, never/instead anti-slop table, tokens, type, space, motion, status grammar, dataviz rules, code examples, accessibility, a 7-point review checklist with grep-able rules, and a known-gaps list. Agent-friendly structure.
- interface: Markdown document, grep commands in the checklist
- external: 
- parameterise: Brand specifics; keep structure and checklist; generate API docs from code to avoid staleness.
- evidence: DESIGN.md is current with the code; docs/modules/ui.md is stale (counter-example).

## getfit / project-constitution-docs  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Constitution, invariant table and status-key documentation pattern
- paths: gemini.md, docs/ARCHITECTURE.md, README.md, docs/COMPETITIVE_COVERAGE.md, progress.md, docs/DESIGN.md
- summary: gemini.md is a constitution with 7 architectural invariants; ARCHITECTURE.md carries invariants I1-I17 each with an 'Enforced by' column pointing at a test or lint; the README holds the env-var table; COMPETITIVE_COVERAGE.md has 81 rows with Have/Partial/Not built/Skip and verification dates with build hashes. There is no CLAUDE.md or AGENTS.md.
- interface: Markdown templates
- external: 
- parameterise: Replace invariants and keep the Enforced-by discipline.
- evidence: Docs drift exists: gemini.md refers to src/ai/guardrails (real: src/modules/ai/guardrails.ts), its SQL sketch differs from drizzle/schema.ts, and ARCHITECTURE.md names a seedTestDatabase() that does not exist.

## gmblr / evidence-gated-claims-process  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Evidence-gated claims process (acceptance checklist, pricing gates, launch readiness)
- paths: docs/product/acceptance-evidence.md, docs/product/pricing-evidence.md, docs/product/launch-readiness.md, docs/product/implementation-status.md
- summary: A discipline of writing, before building, what evidence would justify each claim (requirement IDs mapped to proof, quantified gates, decision rules such as 'do not set a price while data-rights, prospective-sample and comprehension gates are open') and recording status with dates, so no demo, unit test or deployment is mistaken for a claim.
- interface: Docs: requirement table with 'Evidence needed', gate table with 'Status on <date>', decision rule, 'What only the owner can supply'
- external: none (documents)
- parameterise: Turn into a Foundry doc template and CLAUDE.md rule: no claim without its listed evidence.
- evidence: Applied throughout: advice disabled, honest in-product evidence, launch blocked by named operator inputs.

## gmblr / parallel-audit-and-mutation-review-protocol  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Parallel independent audit, file-disjoint fixes, re-check and mutation review protocol
- paths: docs/product/launch-readiness.md, docs/research/model-candidates-backtest.md
- summary: A repeatable QA protocol: independent reviewers per concern against the real build and data, fixes in file-disjoint streams each reproduced first, fresh reviewers re-testing every finding, a mutation pass that breaks the code on purpose to see if tests notice, tests proved by removing their fix, and for experiments a pre-registered split, adoption rule and spent-holdout rule.
- interface: Checklist with roles, streams, re-check, mutation pass, 'proved by removing the fix'
- external: none (process)
- parameterise: Encode as an agent workflow template in Foundry's process docs.
- evidence: Documented outcome: 129 findings, 97 fixed, 35 new found, 24 of 28 mutations caught.

## harness / agent-protocol-files-kit  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Agent protocol files kit (CLAUDE.md, AGENTS.md, A.N.T. constitution, phase memory files)
- paths: CLAUDE.md, AGENTS.md, gemini.md, task_plan.md, findings.md, progress.md, architecture/SOP_SERVER_CORE.md, architecture/SOP_DESKTOP_SHELL.md
- summary: A set of repo-root files that steer coding agents: identical CLAUDE.md and AGENTS.md (read ARCHITECTURE and PRD first, follow ADRs, code decides and models only write, MADR 4.0, every behaviour change has a test, never commit secrets), a project constitution (A.N.T. 3-layer protocol, non-negotiables, core schema), phase checklists and SOPs.
- interface: Markdown conventions only.
- external: 
- parameterise: Replace project names and rules. GOTCHAS: findings.md here contains personal data and a local path; do not copy it.
- evidence: In use across phases 0 to 12 per progress.md.

## harness / change-record-and-spec-templates  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Change records, specs and architecture ownership table
- paths: docs/changes, docs/specs, docs/research, docs/ARCHITECTURE.md, docs/TESTING.md
- summary: Per-work-package change records (The problem, What changed, Measured, Tests, Not done), research specs with verified/docs/inferred labels, a file-ownership table for parallel agents and a verification checklist, and honest 'current boundaries' sections.
- interface: Markdown templates.
- external: 
- parameterise: Copy templates. GOTCHAS: docs drift (README says about 930 tests, actual about 7,554).
- evidence: About 8.5k lines under docs/changes. Some counts in README and TESTING.md are stale.

## isw / hardening-rules-owner-decisions  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Launch-hardening engineering rules and recorded owner decisions
- paths: docs/launch-hardening-rules.md, docs/ISW-OS-PRD.md (section 16)
- summary: 88-line rules file: what an engineer may and may not change, how owner decisions (for example keeping DISABLE_AUTH) are respected and surfaced, additive-migration rule, WARN-not-throw boot checks, and the PRD section 16 non-negotiables (server-side authz on every query, append-only money and consent records, integer minor units).
- interface: Markdown rules loaded by every agent.
- external: 
- parameterise: Becomes a Foundry AGENTS.md section with project-specific owner decisions.
- evidence: Applied by parallel engineers across packages P1-P11.

## isw / adr-decision-log  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: ADR log with context, decision and consequences
- paths: docs/decisions
- summary: Sixteen short ADRs (number 0010 is used twice and 0011 three times) including superseding records (0009 ends phase discipline, 0008 corrects 0007).
- interface: Markdown template.
- external: 
- parameterise: Numbering script to avoid duplicate numbers.
- evidence: Each ADR is dated and cited from code comments.

## isw / parallel-agent-work-package-protocol  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Parallel agent work-package protocol (worktrees, failing-first specs, structured reports)
- paths: docs/launch-hardening-rules.md, docs/launch-remaining-work.md
- summary: Engineers worked in isolated git worktrees on wip/<package> branches and pushed early because the machine restarts without warning; every behaviour change needs a Playwright spec that FAILS on the old code (proved by reverting the source change); each package ends with a report using FIXED, ALREADY_OK, NOT_FIXED, OWNER_DECISION or HANDED_OFF.
- interface: Process doc.
- external: 
- parameterise: Fold into the Foundry dev-process module with prompts.
- evidence: Produced packages P1-P11 and the final review pass (40 defects found: 15 medium, 25 low).

## nitksaa / dev-process-conventions  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Build contract, deviation log, audit-with-remediation, ops runbook
- paths: docs/BUILD-CONVENTIONS.md, docs/DECISIONS.md, docs/OPERATIONS.md, docs/AUDIT.md, docs/AUDIT-2.md, docs/ACCESSIBILITY.md, README.md
- summary: A code contract (permission first, zod parse, scope inside SQL, transactions for multi-table writes, no SELECT * of 50k rows, tokens-only colours, adapters with local twins, FR-n named tests, comments explain why and cite the requirement, no any), a numbered deviation log (13 entries) recording every place the build departs from the PRD, two handover audits with severity-ranked defects and remediation boxes, and an operations runbook. No CLAUDE.md or AGENTS.md exists.
- interface: Markdown documents; the rule 'a feature not in the PRD does not get built without a conversation'.
- external: 
- parameterise: Convert BUILD-CONVENTIONS into a CLAUDE.md for every Foundry app and keep an AUDIT template with a remediation box per finding.
- evidence: AUDIT.md (83 KB, D0-D29) and AUDIT-2.md (52 KB, D1-D24) show the process working.

## picasso / ui-architecture-contract  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Design-system rules, barrel and import-boundary test
- paths: docs/ARCHITECTURE.md, src/components/ui/index.ts, tests/unit/architecture.test.ts
- summary: The written rules (never a raw colour, one display face, radius ladder, skeletons not spinners, designed empty states, motion 150-250ms, wide content scrolls inside .overflow-guard), a 248-line barrel as the only public surface of ui/, and a test that fails if a ui primitive imports any lib module other than lib/utils.
- interface: ARCHITECTURE.md section The design system; architecture.test.ts rule 6
- external: 
- parameterise: Drop the domain rules (gates, providers); keep the ui import rule.
- evidence: Test runs in CI (.github/workflows/ci.yml); comments reference it.

## stridez / dev-process-docs-contract  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Build contract, numbered decision log, traceability and compliance docs
- paths: docs/BUILD_CONTRACT.md, docs/decisions.md, docs/traceability.md, docs/compliance.md, docs/deployment.md, docs/pwa.md, docs/prd.md, .claude/README.md, .claude/agents
- summary: A frozen-contracts list (schema, enums, tokens, time, format, brand, env, flags, applied migrations), repo conventions, a decision log D1 to D25 where each entry says what failed and why, a requirement-to-code-to-proof traceability table, a compliance doc, a deployment runbook, and a PRD with numbered FRs. The .claude folder vendors third-party design skills (impeccable, taste-skill family) and four agents. There is no CLAUDE.md, AGENTS.md or task-tracking file.
- interface: Document templates; the D-number convention; FR-numbered requirements cited in code comments.
- external: 
- parameterise: Strip the product specifics and keep the structure; add a CLAUDE.md that states the contract rules.
- evidence: n/a (documents). tests/architecture/walls.test.ts enforces part of the contract.

## tcktng / dev-process-rules-and-docs  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Agent-facing rules file, TODO ids, changelog-per-push and design-doc template
- paths: CLAUDE.md, TODO.md, CHANGELOG.md, docs/designs/README.md, docs/designs/money-map.md, docs/payments-go-live.md, .claude/skills/ui-ux-pro-max/SKILL.md
- summary: A 104-line CLAUDE.md of hard rules, a TODO.md whose items have stable ids that appear in code as TODO(T-nn), a CHANGELOG [Unreleased] entry before every push, and design docs that re-check their anchors against the code before building.
- interface: Rules: add a CHANGELOG [Unreleased] entry before every push; fast-forward main to the feature branch only once typecheck, lint and build are clean; money in paise; dynamic server pages export dynamic='force-dynamic' (more: platform.md)
- external: 
- parameterise: Replace product rules; keep the shape (hard rules, stop-and-ask list, process).
- evidence: Followed throughout CHANGELOG (1012 lines, 272 KB).

## web-design / blast-protocol-and-agent-docs  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: B.L.A.S.T. agent protocol and SOP-first documentation system
- paths: gemini.md, task_plan.md, findings.md, progress.md, KNOWLEDGE_BASE.md, architecture/
- summary: Agent constitution with 5 phases (Blueprint, Link, Architect, Stylize, Trigger), 3-layer build, Protocol 0 discovery questions, protocol files and mandates (Global Scope Mutation, Git On-Demand, Dual Directory Sync, Sacred Copy, Zero Emojis).
- interface: Markdown files read by an AI coding agent; rename to CLAUDE.md or AGENTS.md.
- external: 
- parameterise: Strip client schemas (keep rules, roughly gemini.md lines 1-178).
- evidence: Used across all projects for months (progress.md about 1646 lines); gemini.md is bloated with client replication logs; Dual Directory Sync causes drift.

## edubuddy / ui-conventions-agent-rules  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: UI and chart conventions as agent-enforceable rules
- paths: CLAUDE.md, src/components/ui/index.tsx, src/components/charts/index.tsx
- summary: A short, checkable rule set: compose from the ui kit, tokens only (never raw hex or palette colours), status never by hue alone, money via formatINR/formatINRCompact (lakh/crore), dates via datetime helpers, wide content scrolls inside .scroll-x, Server Components by default; charts: no dual axis, fixed-slot series colours never cycled, ninth series folds into Other, every chart passes tableView, legend when >= 2 series, selective direct labels. File-header comments restate the rules at the point of use.
- interface: CLAUDE.md sections 'UI conventions' and 'Charts'.
- external: 
- parameterise: Lift into Foundry's design-system rules file, add lint rules (no raw hex, no arbitrary px text, no hand-rolled card) so the rules are machine-checked.
- evidence: Rules are enforced by component design rather than review (e.g. seriesColor clamps, ChartFrame requires tableView). Drift found: hand-rolled link buttons, emoji icon, raw text-white, DD/MM/YYYY claim vs screens, 40px target claim vs 32px nav.

## evntx / prd-acceptance-traceability  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: PRD with acceptance scenarios, appendices and FR traceability matrix
- paths: docs/PRD.md, docs/TRACEABILITY.md, packages/core/test/acceptance/prd-7-2.test.ts
- summary: 814-line PRD with numbered FRs, section 7.2 acceptance scenarios that are executed as tests, NFR targets (p95 under 300 ms), appendices for tax seeds, roles, validations and lifecycles
- interface: Markdown; test file mirrors section 7.2.
- external: none
- parameterise: Replace content; keep FR numbering, acceptance-as-test and appendix-driven matrices.
- evidence: prd-7-2.test.ts and the Playwright acceptance project execute the scenarios.

## getfit / traceability-requirements-check  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Requirement-to-test traceability check
- paths: scripts/traceability.js, docs/requirements.json, docs/TRACEABILITY.md
- summary: 81 functional requirements (15 areas; P0=48, P1=30, P2=3) in requirements.json; the script finds FR ids in test titles, regenerates TRACEABILITY.md and, with --check (npm run check:fr), fails if a P0 requirement has no test.
- interface: npm run check:fr; FR-<n> in test titles
- external: 
- parameterise: Requirement file path and priority rule.
- evidence: Runs in npm run verify. Five FRs currently have no test reference (FR-35, 49, 73, 74, 75); FR-74 and FR-75 are not built.

## gmblr / launch-and-ops-runbook-templates  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Launch, release, migration and race-day runbook templates
- paths: docs/runbooks/launch.md, docs/runbooks/railway-backend.md, docs/runbooks/database-migrations.md, docs/runbooks/import-meeting.md, docs/runbooks/prospective-forecasts.md, docs/product/deployment.md
- summary: Ordered, copy-pasteable runbooks that separate 'inputs only the operator can supply' from steps, say what must be verified after each step, include rollback rules that match the schema policy, and name credentials that must never be in files.
- interface: Sections 0-9: inputs, freeze and verify, environment, DB/API/web, data load, domain/TLS, smoke test, monitoring, rollback, after launch
- external: none (documents)
- parameterise: Foundry runbook skeleton with variable placeholders.
- evidence: Used to deploy staging; launch runbook written from an audit; several steps never executed.

## harness / styleguide-living-docs  [experience]  reuse=4 maturity=4 coupling=low effort=M
- name: Living styleguide page and component README
- paths: src/components/ui/Styleguide.tsx, src/components/ui/StyleguideVisual.tsx, src/components/ui/styles/styleguide.css, src/components/ui/README.md
- summary: In-app #/styleguide route that renders every primitive and token live (hero, swatches, gauges, status, overlays) plus a README inventory with rules; acts as the visual regression surface and as docs.
- interface: route #/styleguide; sections section.sg-section
- external: 
- parameterise: Generate sections from component metadata instead of a 2031-line hand-written file.
- evidence: rendered successfully standalone in dark and light for this survey (shots/*)

## picasso / requirements-traceability  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Requirement citation scanner and CI gate
- paths: scripts/trace.ts, docs/REQUIREMENTS-TRACE.md, tests/unit/traceability/
- summary: Collects FR-nnn citations across src, scripts, forge, scorer and tests and writes docs/REQUIREMENTS-TRACE.md (101 of 101 cited requirements are named in a test) ...
- interface: npm run trace; npm run trace -- --check; PRD_PATH env.
- external: tsx, PRD_PATH
- parameterise: Citation pattern and PRD location; the default PRD path points to a non-repo upload.
- evidence: tests/unit/traceability/uncovered-requirements.test.ts; CI runs npm run trace -- --check.

## stridez / vendored-design-skills  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Vendored agent design skills (impeccable, taste, frontend-design)
- paths: .claude/README.md, .claude/skills/impeccable, .claude/skills/frontend-design, .claude/skills/taste-skill, .claude/skills/redesign-skill, .claude/skills/brandkit, .claude/skills/minimalist-skill, .claude/skills/soft-skill, .claude/skills/output-skill, .claude/agents
- summary: Upstream third-party skills vendored into the repo: impeccable v4.1.2 (164 files with a detect script for UI anti-patterns and four agents), plus taste, redesign, brandkit, minimalist, soft, output and frontend-design skills that steer Claude toward non-default UI.
- interface: Claude skills and agents under .claude/.
- external: 
- parameterise: Not authored by the repo owner; carry with upstream attribution or reference by install instructions.
- evidence: Vendored upstream; the repo README documents what each does.

## tcktng / ux-spec-template  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: UX spec document template (house conventions, state tables, keyboard map)
- paths: docs/reserved-seating/ux-buyer.md, CLAUDE.md
- summary: Spec structure worth cloning: house conventions, wireframes, state table with non-colour cues, tier palette, keyboard map, performance budgets; CLAUDE.md carries design rules (theme, accent, tour, 'STOP and ask' business rules) in agent-readable form.
- interface: Markdown template.
- external: 
- parameterise: Replace seating content.
- evidence: Spec was implemented as written.

## web-dashboard / constitution-sop-process-docs  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Project constitution, SOPs and planning-file protocol
- paths: gemini.md, task_plan.md, progress.md, findings.md, architecture/monitoring_sop.md, architecture/analytics_seo_sop.md, architecture/wordpress_integration_sop.md, architecture/wordpress_audit_and_cleanup_sop.md, architecture/setup_design_systems_sop.md, architecture/agent_optimized_interface_architecture.md, architecture/wp_audit_remediation_schema.json, architecture/schema
- summary: A gemini.md constitution with data schemas, behavioural rules, security invariants and a maintenance log, a task_plan/progress/findings trio used as working memory for agents, and SOPs plus JSON schemas under architecture/.
- interface: Markdown conventions
- external: 
- parameterise: Strip WordPress and agency content; keep the document roles. The credentials section of gemini.md must stay redacted.
- evidence: Read in full or in large part; there is no CLAUDE.md or AGENTS.md.

## cc / worklog-save-first-protocol  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: WORK_LOG save-first session protocol
- paths: WORK_LOG.md, docs/WORK_LOG.md
- summary: A repo-root ledger that gives an AI agent continuity across sessions: Current Status (what is built / pending), numbered user-feedback items with status markers, per-session notes, and a 'Rules for Claude' block: (1) save user feedback to the file, commit and push BEFORE working, (2) read the file first each session, (3) update statuses after each item and commit often, (4) before ending: document all feedback, update statuses, note blockers. docs/WORK_LOG.md is the companion engineering log (features, file tree, commits, design decisions).
- interface: Markdown template: Current Status / User Feedback (numbered, DONE/pending) / Session Notes / Rules for Claude
- external: 
- parameterise: Project name, branch convention; optionally machine-checkable status markers; a CLAUDE.md pointer telling agents to read it first
- evidence: Created because a prior session lost user feedback (WORK_LOG.md 'Session: 2026-02-04'); then kept updated through 19 numbered feedback items

## edubuddy / claude-md-nonnegotiables-template  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: CLAUDE.md non-negotiables and conventions template
- paths: CLAUDE.md
- summary: 133-line agent protocol: stack line, numbered non-negotiables (integer money, derived balances, in-transaction audit, idempotency keys, dignity rules, AI drafts and humans decide, no hard deletes), layout map, data-access, UI and chart rules, testing priority order, conventional commits, pnpm verify gate, and an auto-managed Next.js agent-rules block.
- interface: Markdown document.
- external: 
- parameterise: Replace domain rules; keep the shape and separate enforced rules from conventions.
- evidence: Used by the repo; several claims are not backed by tests or files (tenancy fuzz, permission fuzz, audit append-only test, attention.ts), so a template should list only rules that are enforced.

## legalflow / project-constitution-doc  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Project constitution file (gemini.md pattern)
- paths: gemini.md (147 lines)
- summary: Single source of truth for an agent-built project: overview and roles, JSON schemas for every entity, numbered architectural invariants, integrations table with status, a 'Behavioral Rules (Do-Not Rules)' list and a dated maintenance log. Governing rule: 'Nothing is coded until it is defined here first.' Gotchas: Drifted from the code (schema marked v0.1 'Pending Discovery Answers', never bumped; status enums, delete rights, auto-sync and storage claims no longer match). Filename is agent-specific; Foundry equivalent is CLAUDE.md/AGENTS.md. Maintenance log has only 3 entries (2026-05-08 to 20…
- interface: Markdown sections: Project Overview, Data Schema, Architectural Invariants, External Integrations, Behavioral Rules, Maintenance Log
- external: none
- parameterise: Template with placeholders; add a CI check that diffs schema block against models; agent-file name per tool.
- evidence: Consistently referenced by tools (ecourts_sync.py docstring cites its rules); drift observed.

## legalflow / phased-plan-findings-progress-logs  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Phased task plan + findings + progress logs
- paths: task_plan.md, findings.md, progress.md
- summary: Three-file working memory: task_plan.md has five phases (Blueprint, Link, Architect, Stylize, Trigger) with [x]/[ ]/[/] markers; findings.md is the research log (API options table, constraints and risks, competitor gaps); progress.md is a dated log with Critical Fix entries and Current Status / Next Step. Gotchas: progress.md links to a machine-local agent artifact (a walkthrough.md under a Windows user profile, .gemini/antigravity path) that will not exist elsewhere. findings.md has an empty '## eCourts API Research' heading directly followed by another H2 (edit residue). Last entry 2026-09-…
- interface: Markdown checklists and dated log sections
- external: none
- parameterise: Phase names per project type; template generators; rule to update progress.md on every fix.
- evidence: Used throughout this repo's life (2026-05-08 to 2026-09-01).

## web-design / reusable-design-blueprints-catalog  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Reusable design blueprints catalog
- paths: architecture/reusable_design_blueprints.md, architecture/motion_and_webgl_choreography.md, architecture/tutorial_3d_scroll_effects.md, architecture/tutorial_framer_motion_scroll.md, design-systems/registry.json, design-systems/README.md
- summary: 18 documented blueprints (canvas cursor trail, magnetic CTA, spotlight cards, SVG grain, ScrollSmoother, SplitText kinetic type, Lenis, Atropos, Embla, kbar, clip-path curtain, WebGL bubble and fluid, elastic SVG menu, OffscreenCanvas worker) and a catalog of 30+ OSS libraries to clone.
- interface: Markdown snippets and registry.json (name, category, repo, local path).
- external: 
- parameterise: Turn each blueprint into a tested component.
- evidence: Outline read only; the cloned libraries are gitignored and absent from the repo.

## cc / prd-maintenance-policy-and-changelog  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: PRD as single source of truth with changelog
- paths: docs/PRD.md
- summary: PRD structure (exec summary, values, pain points with P0-P2 priority, goals, users, workflow, modules with data models, integration tiers, stack, SOP list, MVP scope, NFRs, roadmap, confirmed decisions, design system) plus a maintenance policy ('MUST be documented here before implementation', change-type process table), a dated changelog, 'Removed features' section and an approval checklist.
- interface: docs/PRD.md sections 1-17; Changelog table (Date / Change / Reason); Approval table
- external: 
- parameterise: Replace domain sections; keep the maintenance policy, changelog and decisions-confirmed table
- evidence: 853 lines; changelog has 30 entries; but the policy was not followed for stack and design changes (see lessons)

## content-machine / dev-process-docs  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Spec-first process docs and research briefs
- paths: gemini.md, findings.md, task_plan.md, progress.md, architecture, docs/plans, docs/research, docs/DEPLOY.md, tools/knowledge
- summary: gemini.md is a 'Project Constitution' with schemas and V3 invariants; docs/plans holds go-live and direct-connections briefs that list design principles, a safety-layer contract of 10 provider requirements, unverified items (Appendix B) and a test-seam list; findings.md records external research gaps; DEPLOY.md is a full operator runbook. No CLAUDE.md or AGENTS.md exists.
- interface: Document templates: constitution, brief with principles and appendix of unverified claims, SOP files, runbook.
- external: 
- parameterise: Replace product names and vocabulary; drop the Notion-era architecture/*.md.
- evidence: Tests: none (docs). Gotchas: progress.md, task_plan.md and architecture 01/02/03/05 describe Notion/GDrive-era design and are stale; gemini.md still uses outbound/inbound vocabulary from that era; direct-connections-brief.md (1,092 lines) was read in part.

## edubuddy / prd-requirement-id-template  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: PRD with requirement ids, acceptance criteria and honest status README
- paths: PRD.md, README.md
- summary: A 1,205-line PRD with ids by area (CP, AD, SIS, FEE, ATT, TT, EX, COM, HR, FIN, TR), priorities, acceptance criteria that become test names, non-goals, phased roadmap, risks and open questions, plus a README that tabulates built versus schema-only.
- interface: Markdown documents.
- external: 
- parameterise: Per-product content; consider splitting the single 107 KB file per module.
- evidence: Every module comment cites a PRD id; tests are named from acceptance criteria.

## getfit / agent-and-skill-setup  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Claude agents, vendored skills and surface notes
- paths: .claude/agents, .claude/skills, skills-lock.json, .impeccable/surfaces/console.md, .impeccable/surfaces/landing.md, PRODUCT.md
- summary: 4 impeccable-* agents, 15 skills (impeccable v4.1.2 Apache-2.0 with 163 files and 13 taste skills from Leonxlnx/taste-skill pinned by computedHash in skills-lock.json) and per-surface design notes; PRODUCT.md follows impeccable product-schema 1.
- interface: .claude/agents/*.md, .claude/skills/*/SKILL.md
- external: 
- parameterise: Pin and install by lock file rather than copying the tree.
- evidence: Vendored third-party content (about 5.4 MB); check licences before copying. Not read in depth.

## gmblr / task-plan-and-status-doc-set  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Task plan and dated status doc set (plan, implementation status, deployment record)
- paths: docs/plans/2026-09-14-gmblr.md, docs/product/implementation-status.md, docs/product/deployment.md, docs/product/proposed-design.md, PRODUCT.md, DESIGN.md
- summary: A plan format with Goal, Architecture, Tech Stack and numbered Tasks each listing Files and test-first steps ('write failing tests... implement... run'), a header naming the execution skill, plus long-form dated status docs with a 'Still required' list and an approval record.
- interface: Plan header '> Execution: use executing-plans'; Task N - Files / numbered steps
- external: none (documents)
- parameterise: Adopt as Foundry plan template; add a drift check between plan paths and the tree.
- evidence: Followed for tasks 1-3 and 6; later tasks diverge from the plan's file layout.

## gmblr / product-design-brief-docs  [experience]  reuse=3 maturity=4 coupling=low effort=S
- name: PRODUCT.md / DESIGN.md design brief pair
- paths: PRODUCT.md, DESIGN.md, docs/product/proposed-design.md
- summary: Two-page brief format that an agent can load first: product schema (platform, stack, users, purpose, constraints, brand commitments, evidence on hand, accessibility) and a one-paragraph visual system (hex values, type, density, mode rules). PRODUCT.md carries an 'impeccable:product-schema 1' marker.
- interface: markdown templates
- external: 
- parameterise: Foundry scaffold generates both files from a brand config.
- evidence: Brief values match the shipped CSS (palette, 56px controls, 20px simple text), with the exceptions listed under Inconsistencies.

## harness / spec-driven-pipeline  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Spec-driven development pipeline
- paths: server/brain/specdriven.ts, server/engine/specFiles.ts, shared/dev.ts
- summary: Pure decisions for spec-first requests (specify, clarify, plan, tasks, analyze under a constitution) with a consistency check: every rule has a task, every task serves a rule, sections present, no [needs answer] left.
- interface: specdriven.ts: plan and analyze functions (pure).
- external: 
- parameterise: Rename. GOTCHAS: none recorded.
- evidence: TESTS: tests/brain/specdriven.test.ts, tests/runtime/spec-driven.test.ts.

## isw / conformance-audit-method  [platform]  reuse=4 maturity=3 coupling=low effort=M
- name: PRD conformance audit with adversarial second pass
- paths: docs/prd-conformance.md
- summary: 833 numbered requirements classified Done, Partial, Missing or Violated by 16 independent audits, then an adversarial second pass that overturned 79 'Done' claims and found 172 missed requirements; lists assumptions, env vars, owner questions and external setup. Method to keep an LLM-built app honest against a PRD.
- interface: Markdown tables and the audit prompt pattern.
- external: 
- parameterise: Template plus a script that extracts requirements from the PRD.
- evidence: Counts: 293 Done, 64 fixed, 313 Partial, 45 Missing, 8 Violated at the time of writing.

## picasso / open-questions-and-vocabulary  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Open-questions protocol and retired-vocabulary guard
- paths: docs/OPEN-QUESTIONS.md, src/lib/vocabulary.ts, tests/unit/marketing/landing-claims.test.ts
- summary: Unknown decisions are written to OPEN-QUESTIONS.md with a seam built instead of a plausible default. vocabulary.ts holds RETIRED_TERMS that tests keep out of UI strings ...
- interface: docs convention; RETIRED_TERMS list; claim tests.
- external: vitest
- parameterise: Terms and claims.
- evidence: RETIRED_TERMS is enforced from tests/unit/architecture.test.ts; tests/unit/marketing/landing-claims.test.ts checks landing claims ...

## rolo / blast-ant-project-constitution  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: B.L.A.S.T. + A.N.T. project constitution and planning memory
- paths: gemini.md, task_plan.md, findings.md, progress.md
- summary: Agent operating protocol. Protocol 0 creates task_plan.md, findings.md, progress.md and a gemini.md 'constitution' before any code. Phases Blueprint, Link, Architect, Stylize, Trigger. A.N.T. 3-layer rule: architecture/ SOPs, navigation (reasoning), tools/ deterministic scripts. Data-first rule (JSON schema in the constitution before code), self-annealing repair loop (analyze, patch, test, update SOP), .tmp/ for intermediates, project is complete only when payload is in its cloud destination.
- interface: File conventions: gemini.md (law: schemas, behavioural rules, invariants, stack tables), task_plan.md (phases + checkboxes), findings.md (research and constraints), progress.md (dated sessions, errors, tests), architecture/*.md, tools/*.py, .tmp/, .env.
- external: 
- parameterise: Split the generic protocol (Protocol 0, B-L-A-S-T phases, Operating Principles, File Structure) from the Rolo-specific schemas/rules/colour tables. Rename gemini.md to an agent-neutral name (CLAUDE.md/AGENTS.md). Make progress.md append-only and forbid truncation. Forbid committing analyzer/build dumps.
- evidence: Followed across logged sessions 5-8 (2026-03-03) with ticked phase checklists in task_plan.md. No automated enforcement. progress.md is truncated by a literal '... [rest of log] ...' line. gemini.md line 5 grants blanket command autonomy ('Always gohead with all command line execution without askin…

## tcktng / ui-ux-pro-max-skill  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Vendored ui-ux-pro-max design skill
- paths: .claude/skills/ui-ux-pro-max/SKILL.md
- summary: Third-party agent skill with 14 CSV datasets (styles, colors, typography, charts, landing, icons, products, ux-guidelines, web-interface, react-performance, ui-reasoning plus 13 stack CSVs) and Python search/design_system scripts. License file not found; committed __pycache__ files.
- interface: SKILL.md; scripts/search.py, design_system.py.
- external: python3
- parameterise: Verify license before redistributing; strip __pycache__.
- evidence: Referenced in CLAUDE.md.

## vep / module-boundary-check  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Import-boundary linter for modular monolith
- paths: apps/api/scripts/check-module-boundaries.mjs
- summary: An ALLOWED map (module to modules it may import) enforced by regex over relative imports; shared, context and workers are exempt. This is the only 'lint' in the repo (there is no ESLint, Prettier or Biome).
- interface: node apps/api/scripts/check-module-boundaries.mjs
- external: node:fs
- parameterise: ALLOWED map and source root; consider dependency-cruiser for a maintained tool.
- evidence: wired as the api lint script in CI

## vep / requirements-traceability-and-compliance-docs  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Requirement-ID traceability, DPIA and restore-drill document set
- paths: docs/prd-traceability.md, docs/compliance/dpia.md, docs/runbooks/restore-drill.md, README.md
- summary: A convention of requirement IDs (FR-xx, EV-n, T1..T21, open questions Q-C..Q-F) that appear in code comments, test names and a traceability matrix FR to implementation to test; a draft DPIA with residual risks; a restore drill runbook (RPO 24h, RTO 4h) with an empty drill log. README test counts (57 and 42) and the matrix counts (82 and 48) are stale versus the code.
- interface: Markdown templates
- external: 
- parameterise: Replace regulation (DPDP) and product IDs; generate counts from CI rather than typing them.
- evidence: Docs only; the drill has never been run

## expenseflow / protocol-files-constitution  [platform]  reuse=5 maturity=2 coupling=low effort=S
- name: Project constitution and plan/findings/progress protocol files
- paths: gemini.md, task_plan.md, findings.md, progress.md
- summary: Four root Markdown files for an AI coding agent: a constitution (north star, three-layer architecture, confirmed schema, env vars, behavioural and do-not rules, stack, maintenance log), a phased checklist (Initialization, Blueprint, Link, Architect, Stylize, Trigger), an audit register and a dated progress log.
- interface: gemini.md sections: North Star, Architecture, Data Schema, Environment Variables, Behavioral Rules, Do Not rules, Tech Stack, Maintenance Log; task_plan.md phases 0-5; findings.md Finding/Remediation pairs; progress.md dated entries plus Error Log.
- external: 
- parameterise: Agent-neutral file names; templated sections; a CI check that fails when docs and code disagree (env var names, listed files); every audit claim must link to a test.
- evidence: Authored and followed in the live project (maintenance log 2026-05-06 and 2026-05-07), but the docs drifted from the code: they claim tests, in-memory sessions, asyncio.to_thread, an architecture/ directory and Excel updates that do not exist.

## assetbot / service-readme-runbook-template  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Service README / runbook structure (setup, credentials how-to, commands table, operations)
- paths: README.md
- summary: The only documentation in the repo, and a reusable shape for any VPS-hosted bot or worker: purpose paragraph, 'How it works' per integration (official API vs browser automation and why), Setup (venv, pip install, playwright install, cp .env.example .env), a credential-acquisition section that carries its pitfalls (same network, cookie expiry), 'Running as a service' install commands, a Commands table, an Operations block (status, journalctl, tail log, restart script) and an access-control note.
- interface: Sections: How it works, Setup, Envato cookies, Running as a service, Commands, Operations. Commands table lists /start, /help, /status, /generate <prompt>.
- external: 
- parameterise: Convert to a template with placeholders for app name, paths, commands and env vars; add Troubleshooting, Upgrade/rollback, Backup, Architecture and a Lessons section so decisions are not left only in code docstrings; generate the commands table and env var list from the code registry.
- evidence: 70-line README consistent with the code (commands, env var names, paths); misses the cleanup timer and BotFather privacy mode steps.

## cc / sop-template-library  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: SOP template and agency SOP set
- paths: docs/sops/01-client-onboarding.md, docs/sops/02-monthly-calendar-creation.md, docs/sops/03-content-approval-workflow.md, docs/sops/04-shoot-planning-execution.md, docs/sops/05-daily-execution.md, docs/sops/06-monthly-reporting.md, docs/sops/07-team-handoff-protocols.md
- summary: Seven SOPs sharing one template (Purpose, Trigger, Owner, Timeline, Checklist with checkbox steps, Quality Checkpoints table, Escalation, '<App> Integration' mapping to screens, Templates, closing manifesto line). Each SOP maps process steps to app screens and statuses, which makes the docs double as feature specs.
- interface: docs/sops/NN-name.md; PRD section 10 template (Purpose, Roles, Trigger, Steps, Checkpoints, Escalation, Tools Used, Related SOPs)
- external: 
- parameterise: Keep the template and 'App Integration' section; replace content per vertical
- evidence: 1,749 lines across 7 files; several SOP statuses (INTERNAL_REVIEW etc.) were implemented in UI

## getfit / impeccable-skill-pack  [experience]  reuse=3 maturity=3 coupling=low effort=S
- name: Vendored design-quality agent skills
- paths: .claude/skills/impeccable, .claude/agents, .claude/skills, skills-lock.json
- summary: 182 tracked files under .claude: a 163-file impeccable skill pack that critiques and polishes UI, four impeccable agents (asset-producer, documenter, finish-reviewer, manual-edit-applier) and 14 other design-taste skills (for example minimalist-ui, industrial-brutalist-ui, high-end-visual-design, frontend-design, brandkit, image-to-code). Pinned by skills-lock.json, so they are installed third-party skills, not authored here; useful as an agent-side companion to a design system.
- interface: 
- external: 
- parameterise: 
- evidence: Only file counts and names were inspected, not the content of each skill; skills-lock.json indicates they were installed from elsewhere. Check licences before redistributing.

## harness / agent-checkpoint-script  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Agent checkpoint commit script
- paths: scripts/checkpoint.sh
- summary: Commits only the given paths, retries on index.lock and push races.
- interface: scripts/checkpoint.sh <message> <paths...>
- external: 
- parameterise: Remove the hard-coded trailer containing a session URL and model name. GOTCHAS: do not copy trailer as is.
- evidence: None beyond use.

## picasso / agent-skills-loader  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Agent Skills loader with trust tiers and tightening-only directives
- paths: src/lib/learning/skills.ts, src/lib/learning/skill-frontmatter.ts, src/lib/learning/skill-directives.ts, src/lib/db/schema/craft.ts
- summary: Parses SKILL.md-style front matter, stores skills and skill_versions, assigns a trust tier (first_party, tenant_authored ...
- interface: parseFrontMatter, parseYamlSubset, parseSkillMetadata, parseSkillContents, effectiveTrustTier, installSkill, confirmSkill, listSkillMetadata ...
- external: skills, skill_versions tables
- parameterise: Directive vocabulary and what 'tighten' means in your domain.
- evidence: tests/unit/learning/skills.test.ts, tests/unit/settings/{skill-install.db,skill-manifest}.test.ts ...

## planet-group / launch-playbook-and-quality-gate-sops  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: Operator SOPs: six-phase launch playbook, data schema reference, deployment guide, CLI reference
- paths: README.md, docs/LAUNCH-PLAYBOOK.md, docs/CITY-DATA-SCHEMA.md, docs/DEPLOYMENT.md
- summary: The repo's only process docs: a six-phase launch SOP (scaffold, enrich metadata, draft, human review and logo, build preview and pass the 100/100 audit, promote to live with a dry-run first), a full data schema with an editorial lifecycle table, a deployment guide (Cloudflare Pages, Actions secrets, GSC, Railway, security checklist) and a CLI command table. Written for a human operator; no agent-instruction files exist. Gotchas: Docs mention city-os/ and a root .env while the repo root is planet-group. README claims 'tested on v22.18.0' and a 100/100 gate without CI evidence. No CLAUDE.md, AG…
- interface: Markdown SOPs with command blocks.
- external: none
- parameterise: Convert to Foundry SOP templates (new-tenant, content-launch, deploy) with checklists; add a CLAUDE.md-style rules file.
- evidence: Docs match the code on every command checked. Tests: none

## planet-group / node-cli-tool-conventions  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Shared conventions of the 17 Node tools in tools/
- paths: tools/*.mjs, package.json (scripts), .env.example
- summary: ESM .mjs run by node; root = path.resolve(import.meta.dirname, '..'); first positional arg is the tenant id (default 'goa' or env CITY); flags hand-parsed (--force, --dry-run, --publish-only, --events-only, --kind=...); log lines prefixed [tool]; exit 1 with a message on a missing tenant; tools chain through execFileSync(process.execPath, ...); optional .env loaded by a six-line loader; tools never import app code and communicate only through the filesystem; npm scripts namespaced city:* and fleet:*. Gotchas: The .env loader is copy-pasted into draft, gsc and media and ignores export syntax a…
- interface: npm run city:<verb> -- <id> [flags]; npm run fleet:<verb>.
- external: Node >=20 (22 recommended)
- parameterise: Shared lib plus commander/cac; typed config; a tenant resolver; --help.
- evidence: Consistent across all tools. Tests: none

## legalflow / three-layer-sop-architecture  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Three-layer SOP architecture (Navigation / Architecture SOPs / Tools)
- paths: architecture/case_management.md (L5-9), architecture/user_roles.md, architecture/deployment.md, tools/*.py
- summary: Layering: Navigation (an LLM interprets requests and routes to SOPs), Architecture (markdown SOPs per concern holding logic, triggers, alert levels, fallback/mock rules) and Tools (deterministic Python scripts for DB, sync, messaging, deploy). SOPs include 'Fallback & Mock Integrations' so the app boots without third-party keys. Gotchas: tools/ mixes importable libraries used by the API (ecourts_sync, sheets_sync) with CLI utilities, forcing sys.path.append hacks. SOPs contradict code in several places (see Hard-won lessons B). No SOP index; the Navigation layer is conceptual and not implemen…
- interface: architecture/<concern>.md SOP files + tools/<verb>_<noun>.py scripts
- external: none
- parameterise: SOP template (trigger, inputs, steps, failure mode, owner); script naming; shared library package instead of sys.path hacks.
- evidence: Three SOPs written; partially reflected in tools/.

## rolo / sop-markdown-template-set  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Architecture SOP set (goal/inputs/logic/edge-cases)
- paths: architecture/db_verification_sop.md, architecture/gemini_verification_sop.md, architecture/google_oauth_verification_sop.md, architecture/notion_verification_sop.md, architecture/sync_engine_logic.md, architecture/ai_enrichment_pipeline.md
- summary: Six short SOPs. Four connectivity SOPs use Goal / Inputs / Logic / Edge Cases. Two design SOPs: a multi-source sync engine (Last-Write-Wins with history, 4 sources, field mapping table Rolo/Google People/Notion, partial sync by lastSyncToken, dedupe by email + googleResourceName, offline sync_queue) and an AI enrichment pipeline (trigger, data assembly, prompt, storage in EnrichmentJob, Notion mirror) with three guardrails (No Overwrite, Cost Efficiency, Privacy).
- interface: Markdown only. Template: '# SOP: <title>' / '## Goal' / '## Inputs' / '## Logic' (numbered) / '## Edge Cases' (bold cause: fix).
- external: env names referenced: DATABASE_URL, GEMINI_API_KEY, NOTION_INTEGRATION_TOKEN, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
- parameterise: Ship as a Foundry SOP template plus a checklist that every integration module must have a verification SOP and a matching doctor check. Add a 'Learned' section so self-annealing has a home.
- evidence: 22-36 lines each, written in Session 7 (Link phase). Not revisited after implementation: pipeline doc says 'Gemini 1.5 Pro', code uses gemini-2.0-flash, verify_gemini.py uses gemini-1.5-flash. The doc'd BullMQ worker and FCM notify are not implemented. Tests: None.

## mrko / claude-code-best-practice-bootstrap  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Claude Code best-practice kit install guide
- paths: INSTALL.md, .gitignore, .claude/worktrees
- summary: INSTALL.md steps to install an external best-practice kit (agents, commands, hooks via CLAUDE_PROJECT_DIR hooks.py, skills, settings.json merge with permissions, spinnerVerbs, statusLine, attribution) into ~/.claude/; .claude/ is git-ignored.
- interface: Manual install steps in INSTALL.md.
- external: shanraisshan/claude-code-best-practice
- parameterise: Pin to an upstream commit, make settings merge idempotent.
- evidence: Only process document in the repo; a stray worktree gitlink is tracked; repo has no CLAUDE.md of its own.

## rolo / prd-structure-template  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: PRD structure used for Rolodex AI
- paths: PRD-RolodexAI.md
- summary: 603-line PRD: Context (user, platform, source of truth, AI agent access, access model), architecture diagram, features each as Problem/Solution, data model tables, REST endpoint list with rate limits, tech stack with rationale, 6-phase roadmap, verification strategy, success metrics table, open questions (Airtable limits, LinkedIn ToS, WhatsApp, Signal, GDPR, offline sync, cost modelling).
- interface: Markdown headings: 1 Architecture, 2 Core Features, 3 Differentiators, 4 Data Model, 5 REST API, 6 Tech Stack, 7 Roadmap, 8 Verification, 9 Metrics, 10 Open Questions.
- external: 
- parameterise: Strip product content and keep the skeleton. Add a decision-log section so divergence from the PRD is recorded when the stack changes.
- evidence: Dated 2026-02-25, status Draft, authored with Claude. The implementation diverged: PRD says PWA + Next.js + Airtable + Clay + BullMQ + Twilio; code is Flutter + Drift + Neon/Prisma + Notion mirror + Gemini. Tests: N/A.

## web-design / design-systems-registry-cloner  [platform]  reuse=2 maturity=3 coupling=low effort=S
- name: OSS design-systems registry cloner
- paths: tools/setup_design_systems.py, design-systems/registry.json, architecture/setup_design_systems_sop.md
- summary: Shallow-clones about 20 OSS UI repos listed in a JSON registry into gitignored folders for reference.
- interface: python tools/setup_design_systems.py.
- external: 
- parameterise: Registry entries, target dir.
- evidence: registry last_updated 2026-06-15; requires network and git.

## clinicos / verification-sop-installer-check  [platform]  reuse=2 maturity=2 coupling=low effort=S
- name: SOP plus verifier script pairing
- paths: architecture/verification_sop.md, tools/verify_installations.py
- summary: An SOP document paired with a script that verifies agent skill installs at Windows paths.
- interface: python tools/verify_installations.py
- external: Python
- parameterise: Generic doc-plus-checker pattern without Windows paths.
- evidence: Environment-specific; Windows paths.

## web-dashboard / design-plugins-and-reference-blueprints  [experience]  reuse=2 maturity=2 coupling=low effort=S
- name: Design-agent plugin config and reference snippet library
- paths: .claude/settings.json, architecture/reusable_design_blueprints.md, architecture/tech_stack_and_design_standards.md, architecture/setup_design_systems_sop.md
- summary: .claude/settings.json enables plugins impeccable@impeccable, taste-skill@taste-skill and frontend-design@claude-code-plugins; the architecture docs hold copy-paste snippets (canvas cursor, magnetic CTA, spotlight cards, film grain, ScrollSmoother) and standards (4/8px grid, CWV thresholds LCP<=2.5s INP<=200ms CLS<0.1) for a different product, none implemented in the dashboard.
- interface: settings.json enabledPlugins; markdown references
- external: Claude Code plugins impeccable, taste-skill, frontend-design
- parameterise: Distil the standards into design-system rules; treat the snippets as reference only.
- evidence: Docs only; setup_design_systems_sop.md clones Radix, Shadcn, daisyUI, Flowbite, Mantine, Motion, R3F and Magic UI via tools/setup_design_systems.py.
