export const meta = {
  name: 'foundry-survey',
  description: 'Survey portfolio repos through platform and experience lenses; write module and design reports into the Foundry knowledge base',
  phases: [{ title: 'Survey', detail: 'one agent per repo and lens writes a markdown report plus a JSON inventory' }],
}

const OUT = '/home/user/Misc/foundry/docs/portfolio'

const CATEGORIES = [
  'auth-identity', 'rbac-tenancy', 'database-data', 'jobs-queues-cron', 'ai-llm', 'payments-billing',
  'messaging-notifications', 'storage-media', 'third-party-integrations', 'scraping-ingestion',
  'documents-pdf-export', 'analytics-reporting', 'admin-console', 'observability-security', 'devops-deploy',
  'testing-qa', 'forms-validation', 'search-filtering', 'realtime-sync', 'app-shell-desktop-mobile',
  'content-seo-marketing', 'domain-vertical', 'dev-process-agents', 'ui-component', 'design-tokens-theme',
  'layout-page-template', 'other',
]

const STR_LIST = { type: 'array', items: { type: 'string' } }

const MODULE = {
  type: 'object',
  properties: {
    id: { type: 'string', description: 'kebab-case id, unique within this repo and lens' },
    name: { type: 'string' },
    category: { type: 'string', enum: CATEGORIES },
    paths: STR_LIST,
    summary: { type: 'string' },
    interface: { type: 'string', description: 'main exports, routes, CLI or config surface' },
    external: { ...STR_LIST, description: 'npm/pip deps, env var NAMES, external services' },
    coupling: { type: 'string', enum: ['low', 'medium', 'high'] },
    parameterize: { type: 'string', description: 'what must change to make it generic' },
    maturity: { type: 'integer', minimum: 1, maximum: 5 },
    reuse: { type: 'integer', minimum: 1, maximum: 5 },
    effort: { type: 'string', enum: ['S', 'M', 'L'] },
    evidence: { type: 'string', description: 'tests, production use, docs that back the maturity score' },
  },
  required: ['id', 'name', 'category', 'paths', 'summary', 'coupling', 'maturity', 'reuse', 'effort'],
}

const SURVEY = {
  type: 'object',
  properties: {
    repo: { type: 'string' },
    lens: { type: 'string' },
    report_path: { type: 'string' },
    json_path: { type: 'string' },
    one_liner: { type: 'string' },
    stack: STR_LIST,
    modules: { type: 'array', items: MODULE },
    design: {
      type: 'object',
      properties: {
        language: { type: 'string' },
        palette: STR_LIST,
        fonts: STR_LIST,
        theming: { type: 'string' },
        ui_libs: STR_LIST,
        dark_mode: { type: 'string' },
      },
    },
    lessons: STR_LIST,
    secrets_found: {
      type: 'array',
      items: { type: 'object', properties: { path: { type: 'string' }, kind: { type: 'string' } }, required: ['path', 'kind'] },
    },
    coverage: { type: 'string' },
  },
  required: ['repo', 'lens', 'report_path', 'json_path', 'one_liner', 'stack', 'modules', 'lessons', 'secrets_found', 'coverage'],
}

function preamble(r, lens) {
  return [
    'You are one member of a team surveying Nikhil\'s own private projects. The goal: turn everything he has built into a reusable framework called Foundry (a library of pre-built, documented, tested modules plus a design system) so that his next app is assembled from proven parts instead of written from scratch. You survey ONE repo through ONE lens. Downstream agents will build Foundry modules directly from your report, so precision beats prose: cite real file paths, real identifiers, real versions, and never invent anything you did not see.',
    '',
    'Repo: ' + r.name + ' at ' + r.dir + (r.extra ? ' (also: ' + r.extra + ')' : '') + '. It is read-only: do not modify it.',
    'Orientation hint from a quick scout (verify, do not trust blindly): ' + r.hint,
    '',
    'Practicalities:',
    '- It is a shallow clone, so git history is not useful. The docs are: CLAUDE.md, AGENTS.md, gemini.md, findings.md, progress.md, task_plan.md, WORK_LOG.md, TODO.md, PRD*.md, PRODUCT.md, DESIGN.md, README, architecture/, docs/. They hold the decisions and hard-won lessons, so read them FIRST.',
    '- Use Glob, Grep and Read for exploration and Bash only for listings and counts (git ls-files, wc -l, du). Skip binaries, images, lockfiles, node_modules and build output. Read big files in slices with offset and limit.',
    '- NEVER print or copy a secret value (keys, tokens, passwords, cookies, .env contents, connection strings, private keys). If you find committed secrets or credentials, record only the path and the kind in secrets_found.',
    '- Do not run any git command that changes the Misc repo and do not touch files outside ' + OUT + '/' + r.name + '/. Create that directory with mkdir -p.',
    '- Be exhaustive within the lens. Before you finish, run: git -C ' + r.dir + ' ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60 and make sure every significant directory or package is either covered in your inventory or named under Coverage with the reason it was skipped.',
    '',
    'Fixed category vocabulary for every module you list (use these exact strings): ' + CATEGORIES.join(', ') + '.',
    'Scoring: reuse 1-5 = how useful the unit would be in a future, different app (5 = needed in nearly every app). maturity 1-5 = how battle-tested it looks (5 = tests plus evidence of production use plus documented lessons). coupling = how entangled it is with this repo\'s domain. effort = S (hours), M (a day), L (several days) to extract and generalise.',
  ].join('\n')
}

function platformBody(r) {
  return [
    'LENS = PLATFORM. Everything that is not visual design. Investigate with evidence:',
    '1. Purpose, status, intended users, domain vocabulary, size of the codebase, deploy target.',
    '2. Stack and versions (framework, language, ORM, DB, auth lib, payment lib, queue, AI SDKs, test tools). Monorepo layout and package boundaries.',
    '3. Data model: entities, relations, tenancy model, migrations approach.',
    '4. Auth and access model: login methods, sessions or JWT, roles, permissions, tenancy isolation, API protection, rate limits.',
    '5. Integrations: every third-party API or service, how credentials are configured (env var NAMES only), webhooks, retries.',
    '6. Background work: queues, cron, workers, schedulers, long-running pipelines.',
    '7. AI and LLM usage: providers, prompts, pipelines, guardrails, evals, cost controls, human approval steps.',
    '8. Deploy and operations: Dockerfile, railway/render/vercel configs, systemd, env management, health checks, logging, error tracking, monitoring.',
    '9. Testing: unit, e2e, evals, fixtures, CI configuration.',
    '10. Project conventions and rules the author wrote down (CLAUDE.md style rules, protocol files such as gemini.md, task_plan.md, findings.md, progress.md, architecture SOPs, tools/ scripts). These form the "dev-process-agents" modules.',
    '11. Hard-won lessons: bugs, outages, rewrites and fixes recorded in the docs. These are gold: capture them precisely.',
    '12. Then identify EVERY cohesive reusable unit (auth flow, billing integration, job runner, admin console, PDF generator, Telegram bot skeleton, scraper framework, audit log, feature flags, notification dispatcher, etc.) and score it.',
    '',
    'Write two files:',
    '(a) ' + OUT + '/' + r.name + '/platform.md with exactly these H2 sections in this order: Overview, Stack, Architecture, Data model, Auth and access model, Integrations, Background work, AI and LLM usage, Deploy and operations, Testing, Conventions and rules, Hard-won lessons, Module inventory (a table: id | category | paths | reuse | maturity | coupling | effort), Module notes (per module: interface, external deps and env var names, what to parameterise, gotchas, tests that exist), Not reusable (domain-specific parts and why), Risks and secrets hygiene, Coverage (what you read, what you skipped).',
    '(b) ' + OUT + '/' + r.name + '/platform.json containing exactly the same data as your final structured answer. Check that it parses with: python3 -c "import json,sys; json.load(open(sys.argv[1]))" <path>.',
    'Set lens to "platform" and repo to "' + r.name + '" in the answer. Then return the structured answer.',
  ].join('\n')
}

function experienceBody(r) {
  return [
    'LENS = EXPERIENCE. The visual and interaction layer: how the product looks, feels and reads. Investigate with evidence (read the CSS, Tailwind config, theme files and components). If the repo has static HTML or a runnable front end you may render it and take screenshots with Playwright (require("playwright") works, chromium is preinstalled, launch with no options) to see what it really looks like; save at most 6 screenshots, each under about 400KB, only under ' + OUT + '/' + r.name + '/shots/.',
    '1. Design language and personality, target audience, localisation (languages, scripts), brand rules.',
    '2. Design tokens with exact values and where they are defined (file paths): colours (hex or HSL, with semantic role: background, surface, text, muted, border, primary, accent, success, warning, danger, info, chart series), typography (families, weights, size scale, line heights, numerals), spacing scale, radius, shadows and elevation, borders, motion (durations, easing, reduced-motion handling), breakpoints, density, dark mode and the theme-switching mechanism (CSS variables, Tailwind theme, next-themes, data attributes).',
    '3. Component inventory: every reusable component. Primitives (button, input, select, dialog, tabs, tooltip, toast...) and composites (data table, stat card, form wizard, calendar, kanban, chart wrappers, empty state, command palette, nav shells...). For each: path, props and variants, states, accessibility handling, dependencies (radix, cva, framer-motion, recharts...), generality 1-5.',
    '4. Layouts and page templates: app shells (sidebar, topbar, bottom nav), auth screens, onboarding, dashboards, list and detail pages, settings, billing, admin consoles, public landing and marketing sections (hero, pricing, FAQ, testimonials, footer), error, empty and loading states.',
    '5. UX patterns and interaction rules: form and validation UX, optimistic updates, skeletons, toasts, destructive-action confirmation, keyboard shortcuts, mobile patterns (bottom nav, drawers, large touch targets), accessibility measures, performance (font and image loading).',
    '6. Content and copy: tone of voice, microcopy rules, terminology, banned words, number, date and currency formats, i18n mechanism.',
    '7. Weaknesses and inconsistencies that a shared design system should fix.',
    '8. Then list every reusable visual unit as a module (categories ui-component, design-tokens-theme, layout-page-template, content-seo-marketing, app-shell-desktop-mobile, forms-validation, analytics-reporting for charts) and score it.',
    '',
    'Write two files:',
    '(a) ' + OUT + '/' + r.name + '/experience.md with exactly these H2 sections in this order: Design language, Tokens (tables with exact values), Theming mechanism, Component inventory (a table), Layouts and page templates, UX patterns, Content and copy, Localisation, Inconsistencies, Module inventory (a table: id | category | paths | reuse | maturity | coupling | effort), Module notes, Coverage.',
    '(b) ' + OUT + '/' + r.name + '/experience.json containing exactly the same data as your final structured answer. Check that it parses with: python3 -c "import json,sys; json.load(open(sys.argv[1]))" <path>.',
    'Fill the design object in the answer. Set lens to "experience" and repo to "' + r.name + '". Then return the structured answer.',
  ].join('\n')
}

async function survey(r, lens) {
  const prompt = preamble(r, lens) + '\n\n' + (lens === 'platform' ? platformBody(r) : experienceBody(r))
  const opts = { label: r.name + ':' + lens, phase: 'Survey', schema: SURVEY }
  let out = await agent(prompt, opts)
  if (!out) {
    log('retrying ' + r.name + ':' + lens)
    out = await agent(prompt, opts)
  }
  return out
}

phase('Survey')
const repos = args.repos
log('surveying ' + repos.length + ' repos: ' + repos.map(r => r.name).join(', '))

const results = await pipeline(repos, async (r) => {
  const outs = await parallel(r.lenses.map(l => () => survey(r, l)))
  return { repo: r.name, outs }
})

const digest = []
const failed = []
for (const item of results) {
  if (!item) continue
  r_loop: for (let i = 0; i < item.outs.length; i++) {
    const o = item.outs[i]
    if (!o) { failed.push(item.repo + ':lens#' + i); continue r_loop }
    digest.push({
      repo: o.repo, lens: o.lens, report: o.report_path, one_liner: o.one_liner,
      modules: o.modules.length,
      top_modules: o.modules.filter(m => m.reuse >= 4).map(m => m.category + '/' + m.id).slice(0, 12),
      secrets: o.secrets_found.map(s => s.path + ' [' + s.kind + ']'),
    })
  }
}
const missingRepos = repos.filter(r => !results.some(x => x && x.repo === r.name)).map(r => r.name)
return { digest, failed, missingRepos }
