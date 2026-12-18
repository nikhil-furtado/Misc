// usage: node tools/workflows/gen-prompt.mjs <builder|fixer|verifier> <unit> <round> > prompt.txt
import fs from 'node:fs'
const ROOTP = '/home/user/Misc/foundry'
const src = fs.readFileSync(ROOTP + '/tools/workflows/foundry-build.js', 'utf8')
const cut = src.indexOf('async function buildUnit')
let body = src.slice(0, cut).replace('export const meta', 'const meta')
const [mode, unit, round] = process.argv.slice(2)
const plan = JSON.parse(fs.readFileSync(ROOTP + '/BUILD-PLAN.json', 'utf8'))
const units = plan.units || plan
const u = (Array.isArray(units) ? units : Object.values(units)).find(x => x.id === unit)
if (!u) { console.error('no unit'); process.exit(2) }
const fn = new Function('args', body + '\nreturn {builderPrompt, verifierPrompt}')
const { builderPrompt, verifierPrompt } = fn({ units: [unit] })
const EXTRA = `
SESSION NOTES (from the integrator, override nothing above except where stated):
- Do not call any mcp__hearthbot__ tool. Do not run git commands that modify the repository.
- Do not install anything (no npm install/ci, no pip install, no 'foundry pins install') unless the line INSTALLS_ALLOWED=yes appears here. INSTALLS_ALLOWED=${process.env.INSTALLS_ALLOWED || 'no'}. If a gate cannot run because a package is missing, record it as not run and say which package; do not count that against the unit unless the unit itself is responsible for the gap.
- Source repository rolo is not available in this container (access to it was not granted); the other 24 are under /home/user/<repo>. If a source you need is missing, say so in open_issues / notes rather than guessing.
- Chrome is not installed in this container.
- Your final answer must be ONLY the JSON object (report or verdict), and you must also write it to the docs/build file named above.
`
let out
if (mode === 'verifier') {
  const rep = JSON.parse(fs.readFileSync(`${ROOTP}/docs/build/reports/${unit}.json`, 'utf8'))
  out = verifierPrompt(u, rep, Number(round || 1))
} else if (mode === 'fixer') {
  const v = JSON.parse(fs.readFileSync(`${ROOTP}/docs/build/verdicts/${unit}.json`, 'utf8'))
  const hard = (v.findings || []).filter(f => f.severity !== 'minor')
  out = builderPrompt(u, hard.length ? hard : v.findings)
} else out = builderPrompt(u, null)
process.stdout.write(out + EXTRA)
