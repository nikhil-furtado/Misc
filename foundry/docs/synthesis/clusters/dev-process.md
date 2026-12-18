# Cluster synthesis: development process, agent protocols and project conventions

Cluster id: `dev-process` (category `dev-process-agents`). Generated 2026-12-14 from the per-repo surveys in docs/portfolio and spot reads of the source repositories. Structured twin: `dev-process.json`.

## Narrative

Twenty-three repos carry development-process material, and the same four ideas recur in nearly all of them: an agent rules file, a plan-findings-progress memory kit, a traceable PRD with requirement ids, and a set of prose conventions that the code later drifts away from. The strongest assets are executable rather than prose: picasso's architecture tests (with companion and staleness checks that stop rules from becoming unfalsifiable), getfit's traceability registry with a P0-needs-a-test gate, harness's pure ADR, spec and evidence-claims libraries, isw's never-stop-at-first-failure verify gate, and nitksaa's fresh-clone check that catches .gitignore patterns swallowing source. The strongest process assets are evntx's task briefs and architecture contract (run by 14 parallel agents), getfit's invariants table with an Enforced-by column, gmblr's evidence-gated claims, mutation-reviewed fixes and operator-first runbooks, and isw's adversarial conformance audit, which overturned 79 'Done' claims. The weakest areas are the memory protocol files, which are copied almost verbatim into nine repos and have drifted, leaked secrets or personal data, grown to 4103 lines, been truncated, or contain machine-local paths and a blanket-autonomy line; the synthesis therefore proposes one small, linted, append-only kit instead of a ninth copy. Foundry should ship 21 candidates in three groups: the protocol and template packs (agent rules, project memory, architecture contract, PRD, engineering docs, SOP and runbooks, design docs, parallel-agent playbook, audit protocol), the enforcement tooling (architecture rules enforcer, release gate runner, repo integrity check, requirements trace, ADR kit, spec lint, evidence lint, Claude config kit, CLI conventions) and a small UI and platform tail (UI conventions contract, component gallery, skill parser). Five candidates are P0 because every new app needs them or others build on them: agent-rules-file, project-memory-protocol, architecture-contract-template, arch-rules-enforcer and release-gate-runner. Four modules are deferred: two are third-party or reference-data (an unlicensed skill pack, a design-system cloner), one is a Windows-specific installer check, and one is a UI snippet catalogue that belongs in the ui and motion clusters. The largest gaps are docs-versus-code drift detection, CI health monitoring, a project scaffolder that stamps all of this in one step, Python-side equivalents of every enforcement tool, and repeatable mutation testing.

## Candidates

Dependencies marked `config-env` and `tokens-core` are foreign ids owned by other clusters; every other dependency is inside this cluster.

| id | layer | primary source | priority | effort | why this source |
|---|---|---|---|---|---|
| `agent-rules-file` | process | edubuddy: CLAUDE.md | P0 | S | edubuddy for rule content and shape, cohost for rule-plus-reason discipline, tcktng for the stop-and-ask and changelog conventions. |
| `project-memory-protocol` | process | harness: gemini.md | P0 | M | harness has the cleanest, smallest kit with per-layer SOPs; rolo and legalflow supply the phase protocol and plan format; cc supplies save-first. |
| `architecture-contract-template` | process | evntx: docs/ARCHITECTURE.md | P0 | M | evntx gives the most complete section set; getfit's invariants table with an Enforced-by column is what makes rules real; stridez and nitksaa add contracts and the deviation log. |
| `arch-rules-enforcer` | tooling | picasso: tests/unit/architecture.test.ts | P0 | M | picasso's architecture.test.ts is the most thorough and the only one that checks its own checks (companion and staleness tests). |
| `release-gate-runner` | tooling | isw: scripts/verify-all.sh | P0 | S | isw's verify-all.sh has the right semantics (never stops at first failure, rerun once, tri-state status); tcktng and getfit add TZ variants and the composite verify script. |
| `repo-integrity-check` | tooling | nitksaa: scripts/check-tracked-tree.mjs | P1 | M | nitksaa's check-tracked-tree.mjs is the only fresh-clone check; the drift and scan parts are new work built from lessons that appear in most repos. |
| `requirements-trace` | tooling | getfit: scripts/traceability.js | P1 | S | getfit has the registry and the P0-needs-a-test gate; picasso adds PRD extraction and an uncovered-citation check; evntx maps PRD clauses to acceptance tests. |
| `adr-kit` | tooling | harness: shared/adr.ts | P1 | M | harness has a tested pure ADR core with safe file handling and 19 well-formed MADR records; isw's log is the cautionary example (duplicate numbers). |
| `spec-driven-lint` | tooling | harness: server/brain/specdriven.ts | P2 | S | harness's analyzeSpec is the only deterministic coverage check between spec, plan and tasks. |
| `evidence-claims-lint` | tooling | harness: server/brain/discipline.ts | P2 | M | harness's discipline.ts is the only mechanical check that 'tests pass' claims are backed by a command that ran; gmblr supplies the evidence-doc process. |
| `parallel-agent-playbook` | process | evntx: docs/tasks/hardening.md | P1 | M | evntx ran 14 parallel briefs and has the most complete brief template; isw adds the engineering rules; harness supplies the ownership table and the checkpoint script. |
| `audit-and-review-protocol` | process | gmblr: docs/product/launch-readiness.md | P1 | M | gmblr has the most rigorous review rituals (mutation pass, fresh re-check); isw's conformance method with an adversarial second pass is the only one with measured impact. |
| `prd-template-pack` | process | edubuddy: PRD.md | P1 | S | edubuddy's PRD has requirement ids built for traceability; cc supplies the maintenance policy; picasso supplies the open-questions protocol. |
| `engineering-doc-templates` | process | evntx: docs/modules | P1 | M | evntx's module docs with FR coverage and harness's change records are the best-structured; gmblr adds honest dated status; content-machine adds the unverified-claims register. |
| `sop-runbook-templates` | process | gmblr: docs/runbooks/launch.md | P1 | S | gmblr's launch runbook has the best operator discipline (inputs only the operator can supply, verify per step, rollback up front); vep adds the restore drill; cc and rolo give two SOP shapes. |
| `design-doc-and-brief-templates` | design | getfit: PRODUCT.md | P1 | S | getfit's PRODUCT.md plus DESIGN.md plus per-surface contexts is the most complete design-context set; tcktng and evntx supply the UX spec and review process. |
| `ui-conventions-contract` | design | picasso: docs/ARCHITECTURE.md | P1 | M | picasso's UI contract is the only one paired with tests; nitksaa and edubuddy supply the rule content and conventions. |
| `component-gallery` | ui | harness: src/components/ui/Styleguide.tsx | P2 | M | harness's styleguide shows what to cover, but its 2031-line hand-written file is the pattern to replace with a registry. |
| `claude-config-kit` | tooling | getfit: .claude/agents | P1 | S | getfit has the lock-file pattern; mrko has the installer ideas that need to become idempotent; stridez shows how to document licences. |
| `skill-frontmatter-parser` | platform | picasso: src/lib/learning/skill-frontmatter.ts | P2 | S | picasso's parser is a strict, tested subset parser with a safe security posture; no other repo parses skills. |
| `node-cli-conventions` | tooling | planet-group: tools/validate.mjs | P2 | S | planet-group's 17 tools share one convention; the duplicated env loader and hand-parsed flags are what a small shared library fixes. |

## Build order

- Wave 1 (P0, no in-cluster dependencies except where noted): `agent-rules-file`, `project-memory-protocol`, `architecture-contract-template` (needs `config-env`), `arch-rules-enforcer`, `release-gate-runner`.
- Wave 2 (P1 tooling and templates): `repo-integrity-check`, `requirements-trace`, `adr-kit`, `claude-config-kit`, `prd-template-pack`, `sop-runbook-templates`, `parallel-agent-playbook`.
- Wave 3 (P1 documents that consume wave 2): `engineering-doc-templates`, `audit-and-review-protocol`, `design-doc-and-brief-templates` (needs `tokens-core`), `ui-conventions-contract` (needs `tokens-core`).
- Wave 4 (P2): `spec-driven-lint`, `evidence-claims-lint`, `component-gallery`, `skill-frontmatter-parser`, `node-cli-conventions`.

## What each candidate fuses

- `agent-rules-file`: primary edubuddy, plus cohost, harness, tcktng. Absorbs: edubuddy/claude-md-nonnegotiables-template, cohost/claude-md-conventions-and-audit-protocol, tcktng/dev-process-rules-and-docs.
- `project-memory-protocol`: primary harness, plus cc, clinicos, content-machine, expenseflow, legalflow, rolo, web-dashboard, web-design. Absorbs: harness/agent-protocol-files-kit, legalflow/project-constitution-doc, legalflow/phased-plan-findings-progress-logs, legalflow/three-layer-sop-architecture, rolo/blast-ant-project-constitution, web-design/blast-protocol-and-agent-docs, expenseflow/protocol-files-constitution, web-dashboard/constitution-sop-process-docs, clinicos/project-memory-protocol, cc/worklog-save-first-protocol, content-machine/dev-process-docs.
- `architecture-contract-template`: primary evntx, plus getfit, harness, nitksaa, picasso, stridez. Absorbs: evntx/architecture-contract-doc, getfit/project-constitution-docs, stridez/dev-process-docs-contract, nitksaa/dev-process-conventions.
- `arch-rules-enforcer`: primary picasso, plus getfit, stridez, vep. Absorbs: picasso/architecture-tests-import-rules, vep/module-boundary-check.
- `release-gate-runner`: primary isw, plus getfit, gmblr, tcktng, vep. Absorbs: no surveyed module in this category (new composition from lessons and non-category sources).
- `repo-integrity-check`: primary nitksaa, plus harness, isw, picasso. Absorbs: no surveyed module in this category (new composition from lessons and non-category sources).
- `requirements-trace`: primary getfit, plus evntx, picasso, vep. Absorbs: getfit/traceability-requirements-check, picasso/requirements-traceability, evntx/prd-acceptance-traceability, vep/requirements-traceability-and-compliance-docs.
- `adr-kit`: primary harness, plus isw. Absorbs: harness/adr-decision-records, isw/adr-decision-log.
- `spec-driven-lint`: primary harness, plus gmblr. Absorbs: harness/spec-driven-pipeline.
- `evidence-claims-lint`: primary harness, plus gmblr. Absorbs: gmblr/evidence-gated-claims-process.
- `parallel-agent-playbook`: primary evntx, plus harness, isw. Absorbs: evntx/agent-task-brief-template, isw/parallel-agent-work-package-protocol, harness/agent-checkpoint-script.
- `audit-and-review-protocol`: primary gmblr, plus cohost, isw, nitksaa. Absorbs: gmblr/parallel-audit-and-mutation-review-protocol, isw/conformance-audit-method, isw/hardening-rules-owner-decisions.
- `prd-template-pack`: primary edubuddy, plus cc, evntx, picasso, rolo. Absorbs: edubuddy/prd-requirement-id-template, cc/prd-maintenance-policy-and-changelog, rolo/prd-structure-template, picasso/open-questions-and-vocabulary.
- `engineering-doc-templates`: primary evntx, plus content-machine, gmblr, harness, tcktng. Absorbs: evntx/module-doc-fr-coverage-template, harness/change-record-and-spec-templates, gmblr/task-plan-and-status-doc-set.
- `sop-runbook-templates`: primary gmblr, plus assetbot, cc, planet-group, rolo, vep. Absorbs: gmblr/launch-and-ops-runbook-templates, cc/sop-template-library, rolo/sop-markdown-template-set, planet-group/launch-playbook-and-quality-gate-sops, assetbot/service-readme-runbook-template.
- `design-doc-and-brief-templates`: primary getfit, plus evntx, gmblr, tcktng. Absorbs: getfit/design-doc-and-brand-rules, gmblr/product-design-brief-docs, tcktng/ux-spec-template, evntx/design-spec-and-review-process.
- `ui-conventions-contract`: primary picasso, plus edubuddy, nitksaa. Absorbs: picasso/ui-architecture-contract, nitksaa/ui-conventions-contract, edubuddy/ui-conventions-agent-rules.
- `component-gallery`: primary harness. Absorbs: harness/styleguide-living-docs.
- `claude-config-kit`: primary getfit, plus mrko, stridez, tcktng, web-dashboard. Absorbs: getfit/agent-and-skill-setup, mrko/claude-code-best-practice-bootstrap, stridez/vendored-design-skills, getfit/impeccable-skill-pack, web-dashboard/design-plugins-and-reference-blueprints.
- `skill-frontmatter-parser`: primary picasso. Absorbs: picasso/agent-skills-loader.
- `node-cli-conventions`: primary planet-group. Absorbs: planet-group/node-cli-tool-conventions.

## Security and licensing notes for builders

- Do not copy the hard-coded commit trailer in harness `scripts/checkpoint.sh` or in isw `docs/launch-hardening-rules.md`; they contain a session URL and a model name. Trailer text becomes a parameter.
- Do not copy harness `findings.md`; it contains personal data and a machine-local path.
- Do not copy the blanket 'run all commands without asking' line from the gemini.md files; permissions belong in settings.
- Third-party skill packs (impeccable under Apache-2.0, taste-skill under MIT, frontend-design, and ui-ux-pro-max with no licence file found) are referenced through a pinned lock with licences checked; they are not vendored.
- No secret values are reproduced here; the integrity check reports path, line and kind only.

## Deferred modules

- `clinicos/verification-sop-installer-check`: Reuse 2. Windows-specific installer verification script for one product's dependencies; the verify-before-proceeding pattern is already covered by sop-runbook-templates and release-gate-runner.
- `tcktng/ui-ux-pro-max-skill`: Third-party skill pack with no licence file found and a committed __pycache__; it must not be vendored. If it is wanted, reference it through claude-config-kit's lock once its licence is verified.
- `web-design/design-systems-registry-cloner`: Reuse 2. Script that clones third-party open-source design-system repositories (network access and per-repo licensing); the registry belongs to the design cluster as reference data, not to development process.
- `web-design/reusable-design-blueprints-catalog`: Reuse 5 but it is a catalogue of about 18 UI and motion snippets and tutorials in markdown, not process. It should become tested components in the ui and motion clusters; the process rule 'read the blueprint catalogue before building UI' is covered by agent-rules-file.

## Gaps (needed by every new app, not implemented well anywhere)

- Docs-versus-code drift detection in CI: partly built in repo-integrity-check, but nothing diffs a constitution's schema against the actual models, or generated tables (rules, env vars, module inventory) against hand-written prose; almost every surveyed repo has a stale gemini.md or README.
- CI health and dead-CI detection: two repos lost hosted CI to billing failures for weeks without notice; no repo checks that CI ran, passed and covers the same steps as the local gate.
- Session resume and compaction-safe memory: isw lost its PRD to context compaction; no repo has a tested resume protocol beyond append-only logs (the resume-here block in project-memory-protocol is a first cut).
- Executable audits: audits are narrative (expenseflow claimed 'fully audited'); only isw measured outcomes. A tool that turns each finding into a failing test or gate step does not exist.
- Mutation testing tooling: gmblr ran a manual mutation pass; no repo has a repeatable mutation-testing setup (for example Stryker for TypeScript, mutmut for Python).
- Python-side equivalents: all enforcement code is TypeScript or Node. Python repos (assetbot, content-machine, rolo, clinicos, legalflow) have no architecture tests (import-linter or pytest-based layer checks), no gate runner config and no traceability scanner.
- Scaffolding and generator: no `foundry new` that stamps the agent rules file, memory protocol, gate config, architecture contract and wiring in one idempotent step with a profile (lite, full); today adoption means copying files by hand and every repo diverged.
- Pre-commit and secret hygiene: no repo runs a pre-commit secret and personal-data scan; leaks happened in protocol files and committed inventories.
- Module maturity registry: stridez and edubuddy docs describe pieces that were never built; there is no per-module status file (real, seam, planned) generated from tests and checked against documentation.
- Parameterised process documents: brand and product prefixes are baked into SOPs and briefs (client names, city names, product names); no repo parameterises them for reuse across clients or locales.

## Overlap flags for the cross-cluster merge

- `release-gate-runner` may overlap a CI/CD or tooling candidate; keep one local entry point.
- `component-gallery`, `ui-conventions-contract` and `design-doc-and-brief-templates` may overlap the ui and design clusters; merge by id and keep the enforcement rule pack here.
- `repo-integrity-check` and `architecture-contract-template` read the environment-variable table that `config-env` defines; keep one schema.
