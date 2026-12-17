// Test fixtures for module-verify: a throw-away Foundry home with modules written here, never copied from the
// repository. Strings shaped like secrets or names are assembled at run time from pieces, never committed whole.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { envTable } from "../checks/C17.mjs";

export const GATES = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const FOUNDRY = resolve(GATES, "..", "..");
/** A neutral denylist for copy-set scans, so a test never depends on the survey index. */
export const DENYLIST = { version: 1, terms: [{ term: ["zor", "blax"].join(""), kind: "client", mode: "token" }] };

export function write(root, files) {
  for (const [rel, text] of Object.entries(files)) {
    const path = join(root, rel);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, typeof text === "string" ? text : `${JSON.stringify(text, null, 2)}\n`);
  }
}

/** A temp home: modules/, pins.json, the real scanners (linked, read-only), optional runtime check stubs. */
export function makeHome({ runtime = false, envOwners = null } = {}) {
  const home = mkdtempSync(join(tmpdir(), "mv-home-"));
  write(home, { "pins.json": { npm: {}, pip: {}, pub: {} }, "modules/.keep": "" });
  mkdirSync(join(home, "tools"), { recursive: true });
  symlinkSync(join(FOUNDRY, "tools", "scanners"), join(home, "tools", "scanners"));
  if (envOwners) write(join(home, "docs", "synthesis"), { "ENV-OWNERS.json": { version: 1, env: envOwners } });
  if (runtime) stubRuntime(home);
  return { home, cleanup: () => rmSync(home, { recursive: true, force: true }) };
}

const RUNTIME = ["C07", "C08", "C09", "C10", "C15", "C16", "C18", "C20", "C21", "C22", "C25"];
/** Stand-ins for module-verify-runtime: each passes, unless a body is given for its id. */
export function stubRuntime(home, bodies = {}) {
  for (const id of RUNTIME) {
    const body = bodies[id] ?? "export function check() { return { findings: [], scanned: 1 }; }";
    const meta = body.includes("export const meta") ? "" : `export const meta = { id: "${id}", title: "stub ${id}", fast: false };\n`;
    write(home, { [`tools/gates-runtime/checks/${id}.mjs`]: `${meta}${body}\n` });
  }
}

/** The manifest of a fixture module; override any field. */
export function manifest(id, over = {}) {
  return {
    id, title: "Fixture module", summary: "A small module used to exercise the conformance checks.", version: "0.1.0", api: 1,
    layer: "platform", kind: "lib", track: "node", tier: "A", cut: "core", install: "managed", status: "draft",
    requires: [], provides: [], exports: { ".": "src/index.ts" }, size_budget: { src_lines: 600 },
    env: [{ name: "FX_MODE", required: false, secret: false, dev_default: "plain", doc: "Greeting style." }], uses_env: [],
    lessons: [{ id: `INV-${id}-1`, class: "defect", severity: "correctness", rule: "A greeting names the person.", test: `test/greet.test.ts::[INV-${id}-1] a greeting names the person` }],
    verify: { smoke: "examples/usage.ts", fast: true }, files: { exclude: ["PROVENANCE.md", "PINS-REQUEST.json"], scaffold: [] },
    discover: { capabilities: [], keywords: ["greeting"], when_to_use: "Tests of the conformance checks.", not_for: ["anything real"], suggests: [] },
    ...over,
  };
}

export function agentMd(m, { extra = "" } = {}) {
  const env = (m.env ?? []).map((e) => e.name).join(", ");
  return [`# ${m.id}`, "", "A fixture.", "", "## Use when", "", "- Testing the checks.", "", "## Not for", "", "- Real work.", "", "## Install", "",
    "```", `foundry add ${m.id}`, "```", "", env ? `Adds ${env} to the env declarations.` : "", "", "## Wire", "", "- `greet(name)` returns a greeting; `MODULE_ID` names the module.", "",
    "<!-- foundry:generated:env -->", envTable(m), "<!-- /foundry:generated:env -->", "", "## Gotchas", "", "- None worth noting.", extra, "", "## Verify", "", "```", `foundry verify ${m.id}`, "```", ""].join("\n");
}

export const PROVENANCE = "# Provenance\n\n## Sources\n\n- Written for the tests; no surveyed source.\n\n## Absorbed candidates\n\n- None.\n\n## Ported tests\n\n| Source test | Status | New test title or reason |\n|---|---|---|\n| (none) | not applicable | Every test is new. |\n";

/** Write a module that passes every static check; `files` adds or replaces files, `over` changes the manifest. */
export function goodModule(home, id, { over = {}, files = {}, agentExtra = "" } = {}) {
  const m = manifest(id, over);
  const dir = join(home, "modules", id);
  write(dir, {
    "module.json": m, "AGENT.md": agentMd(m, { extra: agentExtra }), "PROVENANCE.md": PROVENANCE, "CHANGELOG.md": "# Changelog\n\n## 0.1.0\n\n- First version.\n",
    "src/env.ts": 'export const mode = (): string => process.env.FX_MODE ?? "plain";\n',
    "src/index.ts": 'import { mode } from "./env";\n\nexport const MODULE_ID = "fixture";\n\nexport function greet(name: string): string {\n  return mode() === "plain" ? `Hello ${name}` : `Hi ${name}`;\n}\n',
    "test/greet.test.ts": `import { test } from "node:test";\nimport { greet } from "../src/index";\n\ntest("[INV-${id}-1] a greeting names the person", () => {\n  if (!greet("reader").includes("reader")) throw new Error("no name");\n});\n`,
    "examples/usage.ts": 'import { greet } from "../src/index";\n\ngreet("visitor");\n',
    ...files,
  });
  return dir;
}

export const read = (path) => readFileSync(path, "utf8");
/** The result of one check in a verifyTargets result. */
export const resultOf = (result, id, check) => result.targets.find((t) => t.id === id).checks.find((c) => c.id === check);
export const rules = (r) => r.findings.map((f) => f.rule);
