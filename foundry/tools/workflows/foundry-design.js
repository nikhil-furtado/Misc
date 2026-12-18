export const meta = {
  name: 'foundry-design',
  description: 'Judge panel: three architects propose the Foundry architecture, three judges score it, a spec author writes FRAMEWORK-SPEC.md and a validated BUILD-PLAN.json',
  phases: [
    { title: 'Propose', detail: 'three architects with different philosophies' },
    { title: 'Judge', detail: 'three judges with different lenses score all proposals' },
    { title: 'Specify', detail: 'spec author writes the final spec and build plan, validated by script' },
    { title: 'Critique', detail: 'adversarial plan critic checks coverage and builder-ability' },
  ],
}

const ROOT = '/home/user/Misc/foundry'
const DOCS = ROOT + '/docs'
const SYN = DOCS + '/synthesis'

const CONTEXT = [
  'Foundry is the reusable framework being built from Nikhil\'s 25 private projects (Next.js SaaS apps, Python services and bots, static SEO sites, pnpm/turbo monorepos, a Flutter app, an Electron desktop app). The goal he stated: "go through everything, compartmentalise it and build frameworks out of it so that in the future, if I want to build anything, I can build upon this: a design system or framework where each module is already defined, designed and kept ready, so my next app is faster and takes less effort."',
  '',
  'What exists on disk (read what you need, do not skim):',
  '- Per-repo surveys: ' + DOCS + '/portfolio/<repo>/{platform,experience}.{md,json} and cross-repo indexes in ' + DOCS + '/portfolio/_index/ (repos.md, stack-matrix.md, top-modules.md, by-category.md, categories/, design-signals.md, lessons.md, secrets-report.md).',
  '- Cluster syntheses (canonical, best-of-breed module candidates per capability family): ' + SYN + '/clusters/<cluster>.{md,json}. These JSON files hold the candidate list the build plan will be derived from.',
  '- The source repos at /home/user/<repo> (read-only).',
  '- Output location for Foundry itself: ' + ROOT + '/ (inside the Misc git repo).',
  '',
  'Hard constraints for ANY proposal:',
  '- It will be built by parallel AI agents in one long session and later used by Nikhil with Claude Code. Every module must be small enough for one agent to build and verify in about a day and must be independently verifiable (typecheck, tests, smoke run).',
  '- It must work offline from the repo itself: no private npm registry, no publishing pipeline, no hosted service. Copy-in ("you own the code", shadcn style) and workspace-package approaches are both allowed, but the proposal must say how bug fixes made later in Foundry reach apps that already copied a module.',
  '- A future Claude Code session in an empty directory must be able to read one short entry document, pick modules, scaffold an app and have it build, without reading the whole kit.',
  '- No secrets, no client branding, no domain-specific leftovers in modules. Hard-won lessons from the source repos must be encoded in module docs or code (for example the fail-open default-password finding in planet-group must not be reproduced).',
  '- Design system is first-class: tokens (single contract), multiple themes drawn from the design languages Nikhil already built, accessible primitives, patterns, page templates, written doctrine and a browsable catalog.',
].join('\n')

const CHECKLIST = [
  'Your proposal must answer ALL of these concretely (no hand-waving):',
  '1. Directory layout of foundry/ as a tree, with where docs, modules, design system, templates, recipes, tools and tests live.',
  '2. The module contract: the manifest schema (give a real JSON example), required files per module (README, AGENT.md or similar, tests, env docs), naming and layering rules.',
  '3. Composition: how a new app gets modules (CLI commands with examples), how dependencies between modules resolve, how config and env vars are wired, how conflicts are avoided.',
  '4. Upgrade story: how a fix made in Foundry reaches an app that already uses a module.',
  '5. Supported stack tracks and which are first-class (derive from the stack matrix, say what is dropped and why).',
  '6. Design system architecture: token contract and format, theme set (name the themes from the surveyed design languages), component layers, how Tailwind/CSS variables are generated, how static, Next.js and Flutter consumers get the tokens, the catalog.',
  '7. App templates and recipes: list them (for example SaaS dashboard, institution OS, events and ticketing, content engine, Telegram bot, marketing site) with the modules each composes.',
  '8. Quality bar and verification: what every module must pass, how this is enforced mechanically, how a generated sample app is end-to-end tested.',
  '9. How a future Claude Code session discovers and uses Foundry (entry doc, CLAUDE.md, skills or slash commands, catalog).',
  '10. Build plan shape: tiers (A foundations, B modules in parallel, C templates and integration), approximate unit counts by layer, what is deliberately NOT built, main risks.',
].join('\n')

const MANDATES = {
  A: {
    name: 'Stack-first pragmatist',
    brief: 'Optimise for speed to first deploy and the lowest maintenance burden. Prefer the fewest moving parts: a registry file, a tiny dependency-free CLI, copy-in modules, one or two first-class stack tracks (the ones the stack matrix says Nikhil actually uses most) and everything else as reference recipes. Be ruthless about scope.',
  },
  B: {
    name: 'Capability and archetype driven',
    brief: 'Organise by what apps need (capabilities) and by what Nikhil keeps building (archetypes: SaaS dashboard, institution OS, events and ticketing, content engine, bot, marketing site, mobile or desktop shell). Make recipes and domain vertical starters the headline: "new app = pick an archetype, add capabilities". Modules are the parts, archetypes are the product.',
  },
  C: {
    name: 'Design-system-first and agent-ergonomic',
    brief: 'Make the design system the spine (tokens, themes, primitives, patterns, templates, doctrine, catalog) and make every module trivially usable by an AI agent: an AGENT.md contract per module, machine-readable manifests, conformance tests, a discoverable catalog. Optimise for how a future Claude Code session finds, understands and composes modules with minimal context.',
  },
}

const PROPOSAL = {
  type: 'object',
  properties: {
    key: { type: 'string' },
    name: { type: 'string' },
    thesis: { type: 'string' },
    layout_tree: { type: 'string' },
    manifest_example: { type: 'string' },
    composition: { type: 'string' },
    upgrade_story: { type: 'string' },
    tracks: { type: 'array', items: { type: 'string' } },
    themes: { type: 'array', items: { type: 'string' } },
    templates: { type: 'array', items: { type: 'string' } },
    est_units: { type: 'integer' },
    biggest_risks: { type: 'array', items: { type: 'string' } },
    not_built: { type: 'array', items: { type: 'string' } },
    md_path: { type: 'string' },
  },
  required: ['key', 'name', 'thesis', 'layout_tree', 'manifest_example', 'composition', 'upgrade_story', 'tracks', 'themes', 'templates', 'est_units', 'biggest_risks', 'not_built', 'md_path'],
}

const VERDICT = {
  type: 'object',
  properties: {
    lens: { type: 'string' },
    scores: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          proposal: { type: 'string', enum: ['A', 'B', 'C'] },
          total: { type: 'integer', minimum: 0, maximum: 100 },
          strengths: { type: 'array', items: { type: 'string' } },
          weaknesses: { type: 'array', items: { type: 'string' } },
        },
        required: ['proposal', 'total', 'strengths', 'weaknesses'],
      },
    },
    winner: { type: 'string', enum: ['A', 'B', 'C'] },
    grafts: { type: 'array', items: { type: 'string' }, description: 'specific ideas from any proposal that the final spec must adopt' },
    must_fix: { type: 'array', items: { type: 'string' }, description: 'problems the final spec must resolve' },
    md_path: { type: 'string' },
  },
  required: ['lens', 'scores', 'winner', 'grafts', 'must_fix', 'md_path'],
}

const JUDGES = {
  feasibility: 'BUILDER FEASIBILITY AND VERIFICATION. Can parallel AI agents actually build and verify this in one long session? Are units independent with clear contracts? Is the quality bar mechanically enforceable? Is anything over-engineered or unverifiable? Check the proposal against real cluster candidates (sizes, dependencies).',
  ergonomics: 'FUTURE-USE ERGONOMICS. Six months from now Nikhil opens an empty folder with Claude Code and wants a new app. How fast is time to first deploy? How discoverable and low-context is it? Is the upgrade path believable? Is the cognitive load low? Would he or an agent actually keep using it?',
  fidelity: 'COVERAGE AND FIDELITY TO WHAT EXISTS. Does the architecture hold everything valuable that was found: the strongest modules, the distinct design languages, the domain verticals, the hard-won lessons, the author\'s own process protocols? Does it lose or distort anything? Does it respect the stack mix actually found (use the stack matrix)? Does it avoid bias toward one repo?',
}

const COMMON_RULES = 'Never print secret values. Do not modify the source repos. Do not run git commands that modify the Misc repo. mkdir -p before writing files.'

// ---------------- Propose ----------------
phase('Propose')
const keys = ['A', 'B', 'C']
const proposals = await parallel(keys.map(k => async () => {
  const m = MANDATES[k]
  const p = [
    'You are architect ' + k + ' on the Foundry design panel: "' + m.name + '".',
    CONTEXT, '',
    'Mandate: ' + m.brief, '',
    'Before designing, read: ' + DOCS + '/portfolio/_index/repos.md, stack-matrix.md, top-modules.md, design-signals.md, and ALL ten cluster files in ' + SYN + '/clusters/ (the .md narratives, and skim the .json candidate lists so your plan is grounded in real modules). Then read enough of two or three strong source repos to see how they are actually structured.', '',
    CHECKLIST, '',
    'Write the full proposal (this is the document judges will read, make it complete and concrete) to ' + SYN + '/proposals/' + k + '.md. ' + COMMON_RULES + ' Then return the structured summary with key "' + k + '".',
  ].join('\n')
  const opts = { label: 'architect:' + k, phase: 'Propose', schema: PROPOSAL }
  let out = await agent(p, opts)
  if (!out) out = await agent(p, opts)
  return out
}))
const good = proposals.filter(Boolean)
log('proposals received: ' + good.map(p => p.key).join(', '))
if (good.length < 2) throw new Error('need at least two proposals, got ' + good.length)

// ---------------- Judge ----------------
phase('Judge')
const judgeKeys = Object.keys(JUDGES)
const verdicts = await parallel(judgeKeys.map(j => async () => {
  const p = [
    'You are a judge on the Foundry design panel. Your lens: ' + JUDGES[j], '',
    CONTEXT, '',
    'Read ALL proposals in full: ' + good.map(x => SYN + '/proposals/' + x.key + '.md').join(', ') + '. Verify their claims against the real material (cluster candidate JSON in ' + SYN + '/clusters/, the indexes in ' + DOCS + '/portfolio/_index/, and the source repos). A proposal that sounds good but cannot be built or does not fit the real modules must lose points.', '',
    'Score each proposal 0-100 on your lens only. Be discriminating: do not give near-identical scores. Name concrete strengths and weaknesses. Pick a winner, but the final spec will be a synthesis, so also list GRAFTS (specific ideas from any proposal, including losers, that the final spec must adopt) and MUST_FIX items (problems every proposal leaves unresolved). Write your reasoning to ' + SYN + '/proposals/judge-' + j + '.md. ' + COMMON_RULES + ' Return the structured verdict with lens "' + j + '".',
  ].join('\n')
  const opts = { label: 'judge:' + j, phase: 'Judge', schema: VERDICT }
  let out = await agent(p, opts)
  if (!out) out = await agent(p, opts)
  return out
}))
const judged = verdicts.filter(Boolean)
log('verdicts: ' + judged.map(v => v.lens + '->' + v.winner).join(', '))

// ---------------- Specify ----------------
phase('Specify')
const spec = await agent([
  'You are the Foundry spec author. Three architects proposed designs and three judges scored them. Your job is to write the FINAL architecture and the build plan that parallel builder agents will execute.',
  CONTEXT, '',
  'Read: ' + good.map(x => SYN + '/proposals/' + x.key + '.md').join(', ') + ' and the judge write-ups ' + judgeKeys.map(j => SYN + '/proposals/judge-' + j + '.md').join(', ') + '.',
  'Judge verdicts (structured): ' + JSON.stringify(judged.map(v => ({ lens: v.lens, winner: v.winner, scores: v.scores.map(s => s.proposal + '=' + s.total), grafts: v.grafts, must_fix: v.must_fix }))),
  'Proposal summaries: ' + JSON.stringify(good.map(p => ({ key: p.key, name: p.name, thesis: p.thesis, tracks: p.tracks, themes: p.themes, templates: p.templates, est_units: p.est_units, not_built: p.not_built }))), '',
  'Deliverables:',
  '1. ' + ROOT + '/FRAMEWORK-SPEC.md: the final architecture. Start from the winning design, adopt every graft, resolve every must_fix, and say explicitly where you overrode a judge and why. Sections: Purpose and principles; Directory layout (tree); Module contract (manifest JSON schema with a real example, required files, naming, layering, quality bar); Composition and the CLI (commands with examples); Upgrade story; Stack tracks; Design system (token contract, themes, component layers, generation of CSS/Tailwind/Flutter outputs, catalog); Templates and recipes (each with the units it composes); Verification (per-module checks, the generated sample-app end-to-end test); How a future Claude Code session uses Foundry; Security and hygiene rules (including the findings in ' + DOCS + '/portfolio/_index/secrets-report.md and what the kit must do differently); What is deliberately not built; Risks.',
  '2. ' + ROOT + '/BUILD-PLAN.json: {"version":1,"units":[...]} where each unit is one directory a builder completes in about a day. Unit keys (all required): id (kebab, unique), title, layer (foundation|platform|ui|design|process|vertical|template|tooling), track (ts-next|python|static|cross|flutter|electron|node), dest (path under foundry/, unique), tier (A foundations everything else depends on; B modules that can be built in parallel once A exists; C templates, recipes, CLI integration, catalog), priority (P0|P1|P2), effort (S|M|L), summary, sources (array of {repo, paths, take}; paths must be EXACT existing paths in /home/user/<repo>, taken from the cluster candidate JSON), deliverables (array of files or directories the builder must produce), acceptance (array of concrete checks, ideally runnable commands), depends_on (array of unit ids; a unit may only depend on same-tier or earlier-tier units), and optionally env (env var NAMES), notes (lessons and gotchas to encode, taken from the candidate lessons).',
  '   Derive units from the cluster candidate JSON in ' + SYN + '/clusters/. The cluster analysts produced several hundred candidates and their priorities are inflated, so DO NOT make one unit per candidate. Consolidate: merge small, closely related candidates into one coherent module directory (for example a set of tiny security guards becomes one "http-guards" module), keep large ones separate, and re-rank honestly. Target ' + (args && args.targetUnits ? args.targetUnits : '100 to 150') + ' units in total, with every genuinely P0 and P1 capability covered either as a unit or as part of a merged unit (record in each unit\'s notes which candidate ids it absorbs), and P2 candidates only when cheap or needed by a template; everything else goes to ' + ROOT + '/docs/synthesis/BACKLOG.md with the reason and the candidate id so nothing is silently dropped. Add units for the foundations and tooling the cluster analysts flagged as gaps (module manifest tooling, CLI, token generator, catalog generator, conformance test runner, sample app generator, env and config module). Merge or split candidates where needed so units are the right size. Do not invent sources: every non-foundation unit must cite real paths.',
  '3. Validate the plan with: python3 ' + ROOT + '/tools/check_build_plan.py (already written: it checks the schema, unique ids and dests, dependency cycles, tier ordering and that every source path exists). Iterate until it exits 0. Do not edit the checker to make it pass.',
  COMMON_RULES,
  'Return the structured summary.',
].join('\n'), {
  label: 'spec-author', phase: 'Specify',
  schema: {
    type: 'object',
    properties: {
      spec_path: { type: 'string' }, plan_path: { type: 'string' },
      units: { type: 'integer' },
      by_tier: { type: 'object', properties: { A: { type: 'integer' }, B: { type: 'integer' }, C: { type: 'integer' } } },
      by_layer: { type: 'object', additionalProperties: { type: 'integer' } },
      winner_basis: { type: 'string' },
      overrides: { type: 'array', items: { type: 'string' } },
      checker_exit_zero: { type: 'boolean' },
    },
    required: ['spec_path', 'plan_path', 'units', 'by_tier', 'by_layer', 'winner_basis', 'overrides', 'checker_exit_zero'],
  },
})

// ---------------- Critique ----------------
phase('Critique')
const critic = await agent([
  'You are the adversarial plan critic for Foundry. The spec author produced ' + ROOT + '/FRAMEWORK-SPEC.md and ' + ROOT + '/BUILD-PLAN.json. Your job is to find what is wrong with them BEFORE a large, expensive build starts, and fix it in place.',
  CONTEXT, '',
  'Check, with evidence:',
  '1. COVERAGE: load every cluster JSON in ' + SYN + '/clusters/ and the strongest modules in ' + DOCS + '/portfolio/_index/top-modules.md. Every P0 candidate and every survey module with reuse>=4 and maturity>=3 must be covered by a unit (directly, or recorded as absorbed in a merged unit\'s notes) or listed in ' + SYN + '/BACKLOG.md with a real reason; P1 candidates should be covered or backlogged the same way, but merging is expected and priority inflation by the analysts is a known issue, so judge by genuine usefulness. Report and fix omissions (add units or backlog entries).',
  '2. BUILDER-ABILITY: open at least 15 units chosen across layers (all the big ones, every foundation unit, the design-system units). For each, read its source paths in the repos and judge: is the unit the right size, are the sources sufficient and correctly chosen, are the acceptance checks real and runnable, are dependencies right? Fix the unit in BUILD-PLAN.json (split, merge, re-source, tighten acceptance).',
  '3. HOLES: what does every app need that no unit provides (config and env validation, error model, logging, migrations workflow, seed data, CI template, license and docs)? Add units.',
  '4. HYGIENE: does the plan or spec bake in anything unsafe (default passwords, fail-open auth, secrets, SSRF-prone fetchers, committed PII stores) or client-specific? Fix or flag.',
  '5. SPEC CONSISTENCY: does FRAMEWORK-SPEC.md match BUILD-PLAN.json (layout paths, manifest schema, CLI commands, template list)? Fix contradictions in the spec.',
  'After every edit to BUILD-PLAN.json re-run python3 ' + ROOT + '/tools/check_build_plan.py until it exits 0. Do not weaken the checker. ' + COMMON_RULES + ' Write your findings to ' + SYN + '/PLAN-CRITIQUE.md. Return the structured result.',
].join('\n'), {
  label: 'plan-critic', phase: 'Critique',
  schema: {
    type: 'object',
    properties: {
      verdict: { type: 'string', enum: ['ready', 'ready-with-fixes-applied', 'not-ready'] },
      units_before: { type: 'integer' }, units_after: { type: 'integer' },
      coverage_gaps_fixed: { type: 'array', items: { type: 'string' } },
      units_reworked: { type: 'array', items: { type: 'string' } },
      holes_added: { type: 'array', items: { type: 'string' } },
      hygiene_flags: { type: 'array', items: { type: 'string' } },
      spec_fixes: { type: 'array', items: { type: 'string' } },
      remaining_concerns: { type: 'array', items: { type: 'string' } },
      checker_exit_zero: { type: 'boolean' },
    },
    required: ['verdict', 'units_before', 'units_after', 'coverage_gaps_fixed', 'units_reworked', 'holes_added', 'hygiene_flags', 'spec_fixes', 'remaining_concerns', 'checker_exit_zero'],
  },
})

return { proposals: good.map(p => ({ key: p.key, name: p.name, thesis: p.thesis, est_units: p.est_units })), verdicts: judged.map(v => ({ lens: v.lens, winner: v.winner, scores: v.scores.map(s => s.proposal + '=' + s.total) })), spec, critic }
