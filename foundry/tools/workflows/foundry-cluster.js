export const meta = {
  name: 'foundry-cluster',
  description: 'Merge duplicate implementations across repos into canonical, best-of-breed Foundry module candidates, one analyst per capability cluster',
  phases: [{ title: 'Cluster', detail: 'one analyst per capability cluster writes candidates JSON plus a narrative' }],
}

const ROOT = '/home/user/Misc/foundry'
const IDX = ROOT + '/docs/portfolio/_index'
const OUT = ROOT + '/docs/synthesis/clusters'

const ALL = {
  'identity-access': {
    title: 'Identity, access, tenancy and admin consoles',
    cats: ['auth-identity', 'rbac-tenancy', 'admin-console'],
    also: 'Also cover the security-relevant slices of observability-security: sessions, CSRF, rate limiting, impersonation, audit logs, password policy, secret handling.',
  },
  'data-jobs-storage': {
    title: 'Data layer, background jobs, realtime, storage and search',
    cats: ['database-data', 'jobs-queues-cron', 'realtime-sync', 'storage-media', 'search-filtering'],
    also: 'Cover ORMs and migrations (drizzle, prisma, SQLite), job runners (pg-boss, supervised loops, cron), file and media storage, search and filtering.',
  },
  'integrations-comms-money': {
    title: 'Integrations, messaging, scraping, payments and documents',
    cats: ['third-party-integrations', 'messaging-notifications', 'scraping-ingestion', 'payments-billing', 'documents-pdf-export'],
    also: 'Cover email, push, Telegram, WhatsApp, Stripe, Razorpay, wallet passes, PDF and export generation, Google Sheets and Drive, social APIs, scrapers.',
  },
  'ai-content-analytics': {
    title: 'AI and LLM, content and SEO, analytics and reporting',
    cats: ['ai-llm', 'content-seo-marketing', 'analytics-reporting'],
    also: 'Cover LLM gateways, prompt pipelines, critics and humanizers, guardrails, evals, SEO and GEO toolchains, structured data, feeds, analytics dashboards and KPI tiles.',
  },
  'ops-security-quality': {
    title: 'Observability, security hardening, deploy and testing',
    cats: ['observability-security', 'devops-deploy', 'testing-qa'],
    also: 'Cover logging and redaction, health checks, SSRF and traversal guards, rate limits, Dockerfiles, railway, render, vercel and systemd recipes, safe boot, backups, unit, e2e and eval harnesses, CI.',
  },
  'dev-process': {
    title: 'Development process, agent protocols and project conventions',
    cats: ['dev-process-agents'],
    also: 'Also read the "Conventions and rules" and "Hard-won lessons" sections of EVERY repo platform.md and ' + IDX + '/lessons.md. Capture the author\'s own operating system: CLAUDE.md patterns, gemini.md / task_plan.md / findings.md / progress.md protocol, PRD templates, architecture SOPs, tools/ scripts, review and verification rituals.',
  },
  'design-tokens-themes': {
    title: 'Design tokens, themes and design doctrine',
    cats: ['design-tokens-theme'],
    also: 'Also read ' + IDX + '/design-signals.md and the Tokens, Theming mechanism and Design language sections of EVERY repo experience.md. Identify the distinct design languages, their exact token values, which can become themes of one token contract, and the written doctrine (for example the Anti-AI design rules in web-design).',
  },
  'ui-components': {
    title: 'UI primitives, composite components and forms',
    cats: ['ui-component', 'forms-validation'],
    also: 'Compare implementations of the same component across repos (button, dialog, data table, toast, command palette, stat tile, form fields...) and pick the most accessible and general one. Note stack: radix + cva + tailwind (shadcn style), hand-written CSS, Flutter widgets.',
  },
  'layouts-shells-templates': {
    title: 'App shells, layouts and page templates',
    cats: ['layout-page-template', 'app-shell-desktop-mobile'],
    also: 'Cover dashboards shells (sidebar, topbar, bottom dock), auth and onboarding pages, list and detail templates, settings and billing pages, marketing sections, desktop (Electron) and mobile (Flutter) shells.',
  },
  'domain-verticals': {
    title: 'Domain verticals and everything uncategorised',
    cats: ['domain-vertical', 'other'],
    also: 'Identify the distinct product domains already built (events and ticketing, school OS, clinic management, fitness, expenses, legal workflow, content engine, city portals, site monitoring, racing analytics, contact manager...) and what a vertical starter for each would contain: schema, workflows, screens, seed data. Decide which are reusable as starters and which are one-offs.',
  },
}

const STR_LIST = { type: 'array', items: { type: 'string' } }

const CANDIDATE = {
  type: 'object',
  properties: {
    id: { type: 'string', description: 'canonical kebab-case id, unique across Foundry' },
    name: { type: 'string' },
    layer: { type: 'string', enum: ['foundation', 'platform', 'ui', 'design', 'process', 'vertical', 'template', 'tooling'] },
    track: { type: 'string', enum: ['ts-next', 'python', 'static', 'cross', 'flutter', 'electron', 'node'] },
    category: { type: 'string' },
    summary: { type: 'string' },
    sources: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          repo: { type: 'string' },
          paths: STR_LIST,
          role: { type: 'string', enum: ['primary', 'secondary', 'reference'] },
          take: { type: 'string', description: 'what exactly to take from this source' },
        },
        required: ['repo', 'paths', 'role', 'take'],
      },
    },
    best_of_breed_reason: { type: 'string' },
    absorbs: { ...STR_LIST, description: 'survey module ids folded into this candidate, as repo/module-id' },
    repos_with_it: { type: 'integer' },
    interface: { type: 'string', description: 'the public surface the generalised module will expose' },
    generalization: STR_LIST,
    depends_on: { ...STR_LIST, description: 'other candidate ids' },
    external: { ...STR_LIST, description: 'npm or pip dependencies, env var NAMES, services' },
    verification: STR_LIST,
    effort: { type: 'string', enum: ['S', 'M', 'L'] },
    priority: { type: 'string', enum: ['P0', 'P1', 'P2'] },
    risks: STR_LIST,
    lessons: { ...STR_LIST, description: 'hard-won lessons from the source repos that the module must encode' },
  },
  required: ['id', 'name', 'layer', 'track', 'category', 'summary', 'sources', 'best_of_breed_reason', 'absorbs', 'interface', 'generalization', 'depends_on', 'verification', 'effort', 'priority'],
}

const RESULT = {
  type: 'object',
  properties: {
    cluster: { type: 'string' },
    narrative: { type: 'string', description: 'five to ten sentences: what exists, what is strongest, what is missing' },
    candidates: { type: 'array', items: CANDIDATE },
    deferred: {
      type: 'array',
      items: { type: 'object', properties: { module: { type: 'string' }, reason: { type: 'string' } }, required: ['module', 'reason'] },
    },
    gaps: { ...STR_LIST, description: 'capabilities every new app needs that no repo implements well' },
    json_path: { type: 'string' },
    md_path: { type: 'string' },
  },
  required: ['cluster', 'narrative', 'candidates', 'deferred', 'gaps', 'json_path', 'md_path'],
}

function prompt(id, c) {
  const catFiles = c.cats.map(k => IDX + '/categories/' + k + '.md').join(', ')
  return [
    'You are a cluster analyst on the Foundry design team. Foundry is the reusable framework being built from Nikhil\'s 25 private projects: a library of pre-built, documented, tested modules plus a design system, so that a new app is assembled from proven parts. The per-repo surveys are finished. Your job is the cross-repo synthesis for ONE capability cluster: ' + c.title + '.',
    '',
    'Inputs (all on disk):',
    '- Per-repo survey reports: ' + ROOT + '/docs/portfolio/<repo>/platform.md and experience.md (plus .json). The "Module notes" sections hold interfaces, env vars, gotchas.',
    '- Cross-repo indexes: ' + IDX + '/repos.md, stack-matrix.md, top-modules.md, lessons.md, secrets-report.md, design-signals.md.',
    '- YOUR category slices (open them all, fully): ' + catFiles + '.',
    '- The source repositories themselves at /home/user/<repo> (read-only). Open the actual code of every serious candidate: do not judge from summaries alone.',
    c.also,
    '',
    'What to do:',
    '1. Group the surveyed modules into CANONICAL candidates. When several repos implement the same capability, read the competing implementations and choose the best-of-breed primary source. Record exactly why (correctness, security, tests, ergonomics, battle-testing). Say what the other variants add that should be fused in, and which are inferior.',
    '2. Granularity: one candidate is one directory that a single builder can finish and verify in about a day (roughly up to 1500 lines after generalisation). Split anything larger, merge anything trivial.',
    '3. For each candidate define: the public interface the generalised module will expose, the generalisation steps (what domain specifics to strip or parameterise), dependencies on other candidates (use canonical ids, for example config-env, tokens-core), external npm or pip packages, env var NAMES, how to verify it (typecheck, unit tests, a smoke run), and the hard-won lessons from the repos that the module must encode (bugs fixed, outages, security fixes).',
    '4. layer: foundation (config, env, errors, logging, result types), platform (server-side capability), ui (components), design (tokens, themes, doctrine), process (conventions, protocols, templates), vertical (a domain starter), template (an app template), tooling (CLIs and scripts). track: ts-next (TypeScript, Next.js or React), python, static (HTML, Astro, SEO), cross (language neutral docs or specs), flutter, electron, node.',
    '5. priority: P0 = needed by most new apps or a foundation others build on; P1 = needed by many apps; P2 = situational or niche. Be honest: P0 should be a short list.',
    '6. COMPLETENESS RULE: every surveyed module in your categories with reuse >= 3 must appear either in some candidate\'s "absorbs" (written repo/module-id) or in "deferred" with a reason. Verify this mechanically before you finish by running this and fixing every omission it reports:',
    '   python3 - <<"PY"',
    '   import json',
    '   cats=' + JSON.stringify(c.cats),
    '   mods=[m for m in json.load(open("' + IDX + '/modules.json")) if m["category"] in cats and (m.get("reuse") or 0)>=3]',
    '   cand=json.load(open("' + OUT + '/' + id + '.json"))',
    '   seen={a for c in cand["candidates"] for a in c["absorbs"]}|{d["module"] for d in cand["deferred"]}',
    '   missing=[m["repo"]+"/"+m["id"] for m in mods if m["repo"]+"/"+m["id"] not in seen]',
    '   print(len(mods),"modules,",len(missing),"unaccounted:",missing)',
    '   PY',
    '7. Name gaps: capabilities every new app needs that none of the repos implements well, so the build plan can add them.',
    '',
    'Output: mkdir -p ' + OUT + ' then write (a) ' + OUT + '/' + id + '.md: a readable narrative plus one table of candidates (id | layer | primary source | priority | effort | why this source) and the gaps; (b) ' + OUT + '/' + id + '.json: exactly your structured answer. Validate the JSON with python3 -c "import json,sys; json.load(open(sys.argv[1]))". Never print secret values. Do not modify the source repos and do not run git commands that modify the Misc repo. Return the structured answer with cluster set to "' + id + '".',
  ].join('\n')
}

phase('Cluster')
const ids = args.clusters
log('analysing clusters: ' + ids.join(', '))
const results = await parallel(ids.map(id => async () => {
  const p = prompt(id, ALL[id])
  const opts = { label: 'cluster:' + id, phase: 'Cluster', schema: RESULT }
  let out = await agent(p, opts)
  if (!out) { log('retrying ' + id); out = await agent(p, opts) }
  return out
}))

const digest = []
const failed = []
results.forEach((r, i) => {
  if (!r) { failed.push(ids[i]); return }
  const byPrio = { P0: 0, P1: 0, P2: 0 }
  r.candidates.forEach(c => { byPrio[c.priority] = (byPrio[c.priority] || 0) + 1 })
  digest.push({ cluster: r.cluster, candidates: r.candidates.length, byPrio, deferred: r.deferred.length, gaps: r.gaps, p0: r.candidates.filter(c => c.priority === 'P0').map(c => c.id) })
})
return { digest, failed }
