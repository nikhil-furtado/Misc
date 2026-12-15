export const meta = {
  name: 'foundry-build',
  description: 'Build Foundry units: builder agent, independent adversarial verifier, fixer loop (max 2 rounds), ledger files on disk',
  whenToUse: 'args {units:[unit ids]}. Two lanes run in parallel inside the workflow; units in a lane run in order.',
  phases: [
    { title: 'Build', detail: 'one builder per unit' },
    { title: 'Verify', detail: 'independent adversarial verifier per unit' },
    { title: 'Fix', detail: 'fixer when the verifier fails the unit' },
  ],
}

const ROOT = '/home/user/Misc/foundry'
const UNITS = (args && args.units) || []
const MAX_FIX_ROUNDS = (args && args.fixRounds) || 2
const SKIP_BUILD = new Set((args && args.skipBuild) || [])
const REPORTS = (args && args.reports) || {}

// Spec line ranges (FRAMEWORK-SPEC.md). Everything below is the contract; builders read the ranges that apply.
const SPEC = {
  layout: [206, 272, 'directory layout and ownership rules'],
  contract: [275, 584, 'module contract: manifest, files, layering, env, quality bar, AGENT.md, specimens'],
  cli: [585, 773, 'composition and the CLI (commands, resolution, what new produces, templates, missing-capability protocol)'],
  upgrade: [774, 839, 'upgrade story, zones, three-way merge'],
  stacks: [840, 902, 'stack tracks, defaults, Python layout, monorepos'],
  design: [903, 1025, 'design system: layers, token contract, themes, generation pipeline, doctrine, contrast proof'],
  templates: [1026, 1070, 'templates and recipes and process units'],
  verify: [1071, 1168, 'verification: 25 checks, lessons as tests, port contracts, real Postgres, compute, release drivers, kit tests, cold start'],
  protocol: [1169, 1227, 'build plan and the 12-line builder protocol, size and split seams'],
  agent: [1229, 1294, 'how a future session uses Foundry; stamped rules; hooks'],
  security: [1295, 1342, 'security and hygiene rules'],
  vocab: [1562, 1607, 'Appendix C: capability vocabulary and error catalogue'],
}

function specReading(u) {
  const keys = ['layout', 'contract', 'verify', 'protocol', 'security', 'vocab']
  if (u.layer === 'design' || u.layer === 'ui') keys.push('design')
  if (u.layer === 'template' || u.layer === 'process' || /^recipes?-/.test(u.id)) keys.push('templates', 'cli', 'stacks', 'agent')
  if (u.layer === 'tooling') keys.push('cli', 'upgrade', 'agent')
  if (u.track === 'python' || u.track === 'static' || u.track === 'electron' || u.track === 'flutter' || u.track === 'cross') keys.push('stacks')
  if (u.layer === 'vertical') keys.push('templates')
  const seen = new Set()
  return keys.filter(k => !seen.has(k) && seen.add(k)).map(k => `  - FRAMEWORK-SPEC.md lines ${SPEC[k][0]}-${SPEC[k][1]}: ${SPEC[k][2]}`).join('\n')
}

const REPORT = {
  type: 'object',
  properties: {
    unit: { type: 'string' },
    status: { type: 'string', enum: ['verified', 'verified-partial', 'verified-offline', 'draft', 'blocked', 'split-needed'] },
    verify_command: { type: 'string', description: 'the exact command whose output proves the status' },
    verify_exit: { type: 'integer' },
    gates_available: { type: 'string', description: 'which gates existed and were run (foundry verify, interim tsc/tests, scanners)' },
    files_written: { type: 'integer' },
    src_lines: { type: 'integer' },
    tests: { type: 'string', description: 'test counts and coverage in one line' },
    invariants: { type: 'integer', description: 'number of lessons written as invariants with tests' },
    probes: { type: 'integer', description: 'number of mutation probes that make their test fail' },
    summary: { type: 'string' },
    deviations: { type: 'array', items: { type: 'string' } },
    pins_requests: { type: 'array', items: { type: 'string' } },
    open_issues: { type: 'array', items: { type: 'string' } },
  },
  required: ['unit', 'status', 'verify_command', 'verify_exit', 'summary'],
}

const VERDICT = {
  type: 'object',
  properties: {
    unit: { type: 'string' },
    verdict: { type: 'string', enum: ['pass', 'fail'] },
    status_confirmed: { type: 'string', enum: ['verified', 'verified-partial', 'verified-offline', 'draft'] },
    commands_run: { type: 'array', items: { type: 'string' } },
    acceptance_checked: { type: 'integer' },
    acceptance_total: { type: 'integer' },
    invariants_attacked: { type: 'integer' },
    invariants_survived_attack: { type: 'integer', description: 'invariants whose guard was removed in a temp copy and a test failed as it should' },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          severity: { type: 'string', enum: ['blocker', 'major', 'minor'] },
          where: { type: 'string' },
          what: { type: 'string' },
          fix: { type: 'string' },
        },
        required: ['severity', 'where', 'what', 'fix'],
      },
    },
    notes: { type: 'string' },
  },
  required: ['unit', 'verdict', 'status_confirmed', 'commands_run', 'findings'],
}

const COMMON_RULES = `
HARD RULES (all of them apply to you):
1. Repository root: ${ROOT} (call it FOUNDRY). The 25 surveyed repositories are read-only siblings at /home/user/<repo-lowercase>. Never write there.
2. You own exactly one unit. Write only inside the unit's dest and the paths in its also_writes, plus docs/build/reports/<unit>.* and docs/build/verdicts/<unit>.* . You must NOT write: registry.json, CATALOG.md, catalog/, advisories/, tools/schema/* (frozen once kit-conformance is green; before that only foundry-schemas writes there), pins.json (only foundry-schemas, or the integrator via 'pins merge'), BUILD-PLAN.json, FRAMEWORK-SPEC.md, docs/synthesis/*, or any other unit's dest. A package you need that is not in pins.json goes in modules/<id>/PINS-REQUEST.json as {name, version, reason}.
3. Do not run git commands that modify the repository (no add, commit, stash, checkout, reset, clean, push). Read-only git is fine. The integrator commits.
4. Never print, copy or commit a secret value. Fixtures that need secret-shaped strings build them at test time (concatenate pieces). Scanners report rule, file and line only.
5. Fail closed: no secret has a default in code; a missing, placeholder or short secret refuses to boot in production and names the variable, never the value. Never use NODE_ENV alone as a guard: use APP_ENV and assertNotProduction().
6. Copy set hygiene: nothing a module ships (everything except PROVENANCE.md) may contain a repository name, a source path, a client or product name, a real hostname, a person's name, e-mail or phone number, or an id from the surveyed projects. Neutral names only. Sources, lineage and absorbed candidate ids go in PROVENANCE.md only.
7. Environment: Linux, runs as root, Node 22, npm 10, Python 3.13, Postgres 16 binaries in /usr/lib/postgresql/16/bin (initdb refuses root: use tools/pg-sandbox when it exists, runuser -u postgres otherwise, unique port and data dir under /tmp/foundry-pg/<your-unit>, always tear down), Chrome at /usr/bin/google-chrome (browser jobs only where the unit says so), no Docker daemon, 4 shared cores. The npm and PyPI registries are reachable; module tests must still run offline. When tools/toolchain/run-heavy exists, run tsc, vitest and Postgres jobs through it. Do not leave processes running. Do not bind fixed ports.
8. Your context is finite. Never cat a large file: use Read with offset and limit, grep, wc, head, and pipe noisy commands through tail -60. Keep each source file under 400 lines. Read sources only at the seam the brief names; the brief lists sizes.
9. Gates: discover what exists with: ls bin/foundry.mjs tools/gates tools/gates-runtime tools/scanners tools/toolchain tools/pg-sandbox tools/schema 2>&1 | head -40 . If bin/foundry.mjs and tools/gates exist, run: node bin/foundry.mjs verify <unit> --strict (through run-heavy when present) and fix until it is green; checks that are not installed yet (module-verify-runtime comes in wave 6) are recorded as skipped and your status is then at most verified-partial. If the gates do not exist yet, the interim acceptance (spec 11.2 'Tier A bootstrap rule') is: strict tsc --noEmit for TypeScript, your own tests green under TZ=Asia/Kolkata and TZ=UTC in shuffled order where the runner supports it, and tools/scanners over your directory when guard-scanners exists. Say in gates_available exactly what you ran. Never claim a status you did not earn: verified-partial when a needed service or gate could not run, verified-offline when provider adapters were checked against fakes and fixtures only, draft otherwise.
10. If the unit overruns its size budget or you cannot finish, stop at the split seam named in the unit notes, deliver the first part green, and report status split-needed with the seam. Never extend a unit and never ship a red tree.
11. Make real, working, tested code, not stubs. Port the best-of-breed behaviour the brief cites and port the source tests as new tests with new titles (list each in the PROVENANCE.md Ported tests table: ported with the new title, or not portable with the reason). Every defect lesson becomes an invariant with a test whose title contains [INV-<unit>-<n>]; every security-severity invariant also gets a mutation probe in module.json (a find/replace that removes the guard and makes that test fail). Design lessons map to an AGENT.md gotcha, a recipe or a backlog entry.
12. Do not invent behaviour the brief does not call for, and do not weaken an acceptance item to make it pass. If an acceptance item is wrong or impossible here, say so in deviations with the evidence and satisfy its intent in the closest checkable way.
`

function builderPrompt(u, fix) {
  const header = fix
    ? `You are the FIXER for Foundry unit "${u.id}". A previous builder delivered it and an independent verifier FAILED it. Fix every finding below at the root cause (not by weakening tests or acceptance), re-run the gates, and rewrite docs/build/reports/${u.id}.json. Findings (JSON):\n${JSON.stringify(fix, null, 1)}\n`
    : `You are the BUILDER for Foundry unit "${u.id}" (${u.title}).`
  return `${header}

Foundry is a reusable application framework assembled from 25 private projects: a library of verified source modules (copied byte-for-byte into apps), one zero-dependency CLI, a design system, templates and recipes. A future Claude Code session starts a new app from it, so your unit must be correct, tested, documented for an agent reader, and free of defects the source projects paid for.
Unit: ${u.id}   layer=${u.layer} kind=${u.kind} track=${u.track} tier=${u.tier} wave=${u.wave} effort=${u.effort}
Destination: ${ROOT}/${u.dest}   also writes: ${JSON.stringify(u.also_writes || [])}
${COMMON_RULES}
PROCEDURE
1. cd ${ROOT}. Generate and read your brief: python3 tools/unit_brief.py ${u.id}  (writes docs/build/briefs/${u.id}.md; read it with the Read tool in chunks; it holds the unit record, deliverables, acceptance, notes, sources with sizes, absorbed candidate records with interface sketches, verification items, risks and lessons, the ledger lessons mapped to this unit, and env ownership).
2. Read the contract. From FRAMEWORK-SPEC.md read these line ranges with Read (offset/limit) before writing code:
${specReading(u)}
3. Read the worked examples that exist: ls modules/ | head -80 ; for a lib module read modules/core-config-env (AGENT.md, module.json, src/env.ts, test/); for a module with tables read modules/db-client; for a ui module read modules/ui-scaffold. If they do not exist yet, follow the spec and the stamped skeleton from 'foundry new-module' when the CLI exists. Read the public surface (AGENT.md or README plus exports) of each dependency named in the brief, and import them sibling-relatively through their declared exports only.
4. Read the sources at the seam named in the brief and the absorbed candidates' interface sketches. Learn the behaviour and the tests; write clean new code to the Foundry contract (strict TypeScript, no any, tokens only for UI, ports with an in-memory adapter where the spec lists the module as adapter-bearing). Do not copy product names, domains or data.
5. Build in this order: manifest + skeleton, core code, tests (ported + invariants + probes), AGENT.md (90 lines or fewer, fixed headings in this order: Use when, Not for, Install, Wire, Gotchas, Verify), examples/usage file if the kind needs one, PROVENANCE.md (sources, absorbed candidate ids, Ported tests table, Deviations), CHANGELOG.md (0.1.0 entry). For non-module tooling units follow their deliverables list; still write a README or AGENT.md and tests with node:test.
6. Run the gates (rule 9) until green. Check your own work against EVERY acceptance item in the brief: run the command or demonstrate the property; do not assume.
7. Write docs/build/reports/${u.id}.json with your final structured report (same fields as your final answer) and finish by returning it. The report must tell the truth: a verifier will re-run everything independently and attack your invariants.
`
}

function verifierPrompt(u, report, round) {
  return `You are the INDEPENDENT ADVERSARIAL VERIFIER for Foundry unit "${u.id}" (${u.title}), round ${round}. A builder says it is done. Your job is to find out whether that is true and to try to break it. You may NOT edit anything under ${ROOT} except docs/build/verdicts/${u.id}.json. Do any experiments in copies under /tmp/fv-${u.id}-<n> (copy the module and its dependency closure preserving the modules/<id> layout; symlink the root node_modules and tsconfig when needed) and delete them when done.

Context: Foundry is a reusable app framework (verified copy-in modules, a zero-dependency CLI, a design system, templates). A future Claude session builds apps from it, so a defect here is multiplied across every app. Contract: ${ROOT}/FRAMEWORK-SPEC.md (sections 4 module contract, 10 verification and 13 security are the standard; read the line ranges that apply to this unit's layer: contract 275-584, verification 1071-1168, builder protocol 1169-1227, security 1295-1342${u.layer === 'design' || u.layer === 'ui' ? ', design system 903-1025' : ''}).
Builder's claim (treat as unverified): ${JSON.stringify({ status: report.status, verify_command: report.verify_command, verify_exit: report.verify_exit, gates: report.gates_available, tests: report.tests, summary: report.summary, deviations: report.deviations })}
${COMMON_RULES.split('\n').filter(l => /^[457]\.|^8\./.test(l)).join('\n')}
PROCEDURE
1. cd ${ROOT}. Read the brief (python3 tools/unit_brief.py ${u.id} --stdout | head -400, then the rest in pieces) so you know the acceptance items, the absorbed candidates' lessons and the ledger lessons. Form your own view of what a correct unit looks like BEFORE reading the code.
2. Run the real gates yourself (do not trust the builder's output): discover with ls bin/foundry.mjs tools/gates tools/gates-runtime tools/scanners tools/toolchain 2>&1; run node bin/foundry.mjs verify ${u.id} --strict when it exists, else strict tsc, tests under TZ=Asia/Kolkata and TZ=UTC, and the scanners. Record every command in commands_run.
3. Check EVERY acceptance item in the brief one by one by running its command or demonstrating the property (acceptance_checked / acceptance_total).
4. Attack the invariants. For each security-severity or correctness invariant: in a temp copy remove or break the guard (apply the declared probe, and think of one more mutation of your own), run the cited test, and require it to FAIL. A test that still passes is vacuous: that is a blocker. Also try inputs the tests do not: empty, huge, unicode, concurrent, malformed, hostile. Look for fail-open defaults, secrets with defaults, NODE_ENV-only guards, swallowed errors that answer success, unbounded loops or memory, SSRF-capable fetchers without an allowlist, plaintext secrets at rest, missing authorisation, time-of-check races.
5. Read AGENT.md as a stranger who has never seen this repo: could you use the module correctly from it alone? Are the headings and the 90-line limit respected, is every export named, do the install and wire lines work if you actually run them against a scratch app copy (when the CLI exists)?
6. Fidelity: compare against the candidates' best-of-breed behaviour and lessons in the brief. Is a cited lesson silently missing? Is a source test neither ported nor listed as not portable with a reason in PROVENANCE.md? Does the code look like a stub or a thin wrapper where the brief wants real behaviour?
7. Hygiene: run the scanners if they exist; otherwise grep the copy set (everything except PROVENANCE.md) for repository names, source paths, hostnames, e-mails, phone numbers, credential shapes, console.log, TODO without an id, committed build output. Check that the builder wrote nothing outside its dest and also_writes (git status --short and git diff --stat for paths outside dest: ${u.dest} and ${JSON.stringify(u.also_writes || [])}).
8. Verdict rules: 'pass' only if every acceptance item holds, the gates you ran are green, no blocker or major finding remains, and the status the builder claimed is justified (status_confirmed may be lower than claimed; say so). Any vacuous invariant test, fail-open default, secret handling flaw, escaped scope or missing acceptance item is a blocker or major. Cosmetic nits are minor and do not fail the unit. When you cannot verify something, that is a finding, not a pass. Prefer a specific, reproducible finding with the exact file, line and fix.
9. Write your verdict to docs/build/verdicts/${u.id}.json (the same object you return; do it last, always, even for fail) and return it.
`
}

async function buildUnit(id) {
  const u = PLAN[id]
  if (!u) return { unit: id, final: 'unknown-unit' }
  // Fresh-container resume: args.skipBuild lists units whose builder already ran; args.reports holds their
  // docs/build/reports/<id>.json so the builder is not re-run over existing files (see docs/build/RESUME.md).
  let report = (SKIP_BUILD.has(id) && REPORTS[id]) || null
  if (!report) report = await agent(builderPrompt(u, null), { label: `build:${id}`, phase: 'Build', schema: REPORT })
  if (!report) return { unit: id, final: 'builder-died' }
  if (report.status === 'blocked' || report.status === 'split-needed') {
    return { unit: id, final: report.status, status: report.status, summary: report.summary, open: report.open_issues || [] }
  }
  let verdict = null
  let rounds = 0
  for (let round = 1; round <= MAX_FIX_ROUNDS + 1; round++) {
    verdict = await agent(verifierPrompt(u, report, round), { label: `verify:${id}#${round}`, phase: 'Verify', schema: VERDICT })
    if (!verdict) return { unit: id, final: 'verifier-died', status: report.status }
    const hard = (verdict.findings || []).filter(f => f.severity !== 'minor')
    if (verdict.verdict === 'pass' && hard.length === 0) {
      return { unit: id, final: 'pass', status: verdict.status_confirmed, rounds: round - 1, minor: (verdict.findings || []).length, summary: report.summary }
    }
    if (round > MAX_FIX_ROUNDS) break
    rounds = round
    const fixed = await agent(builderPrompt(u, hard.length ? hard : verdict.findings), { label: `fix:${id}#${round}`, phase: 'Fix', schema: REPORT })
    if (!fixed) return { unit: id, final: 'fixer-died', status: report.status }
    report = fixed
    if (report.status === 'blocked' || report.status === 'split-needed') {
      return { unit: id, final: report.status, status: report.status, summary: report.summary, open: report.open_issues || [] }
    }
  }
  const hard = (verdict.findings || []).filter(f => f.severity !== 'minor')
  return { unit: id, final: 'fail', status: report.status, rounds, remaining: hard.map(f => `${f.severity}: ${f.where}: ${f.what}`).slice(0, 8) }
}

// plan lookup: passed in args to avoid filesystem access from the script
const PLAN = (args && args.plan) || {}
for (const id of UNITS) if (!PLAN[id]) log(`WARNING: no plan record passed for ${id}`)

// Two lanes inside this workflow (the concurrency cap is 2 agents per workflow); units in a lane run in order.
const lanes = [[], []]
UNITS.forEach((id, i) => lanes[i % 2].push(id))
log(`units: ${UNITS.join(', ')}`)
const results = await parallel(lanes.map(lane => async () => {
  const out = []
  for (const id of lane) out.push(await buildUnit(id))
  return out
}))
const flat = results.filter(Boolean).flat()
log(flat.map(r => `${r.unit}: ${r.final}${r.status ? ' (' + r.status + ')' : ''}`).join('; '))
return flat
