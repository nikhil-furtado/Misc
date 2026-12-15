// `foundry new-module <id> --layer L --track T`: stamp the module skeleton (FRAMEWORK-SPEC 4.3) so every module
// begins identical. Writes only inside modules/<id>, never over an existing directory.
import { join } from "node:path";
import { validateDocument, formatErrors } from "./contract.mjs";
import { EXIT, fail, usage } from "./errors.mjs";
import { assertId, isDir, isFile, writeFileAtomic } from "./fsx.mjs";
import { loadPlan } from "./units.mjs";

export const spec = {
  name: "new-module", usage: "new-module <id> --layer L --track T [--kind K] [--dry-run]",
  summary: "Stamp modules/<id>: manifest, AGENT.md, PROVENANCE.md, CHANGELOG.md, source and test skeleton for the kind.",
  positionals: { min: 1, max: 1, names: ["id"] },
  flags: {
    layer: { type: "string", doc: "foundation|platform|design|ui|vertical|tooling|process (from BUILD-PLAN.json when the unit exists)" },
    track: { type: "string", doc: "ts-next|node|python|static|electron|flutter|cross" },
    kind: { type: "string", doc: "lib|ui|theme|doctrine|tool|static|py|process|flutter|electron" },
    tier: { type: "string", doc: "A|B|C (default B)" },
    cut: { type: "string", doc: "core|stretch (default core)" },
    install: { type: "string", doc: "managed|owned (default by layer)" },
    size: { type: "string", doc: "S|M|L size budget: 600, 1500, 2500 lines (default M)" },
    title: { type: "string", doc: "manifest title" },
    summary: { type: "string", doc: "manifest summary, 140 characters at most" },
    requires: { type: "list", doc: "required module ids (id or id@api)" },
    "dry-run": { type: "boolean", doc: "print the file list and write nothing" },
  },
};

const LAYERS = ["foundation", "platform", "design", "ui", "vertical", "tooling", "process"];
const KINDS = ["lib", "ui", "theme", "doctrine", "tool", "static", "py", "process", "flutter", "electron"];
const TRACKS = ["ts-next", "node", "python", "static", "electron", "flutter", "cross"];
const BUDGET = { S: 600, M: 1500, L: 2500 };
const ENTRY = { lib: "src/index.ts", electron: "src/index.ts", ui: "src/index.ts", theme: "themes/index.json", doctrine: "rules.json", static: "css/index.css", tool: "src/index.mjs", process: "templates/index.json" };

function pick(name, value, allowed) {
  if (!allowed.includes(value)) usage(`--${name} "${String(value).slice(0, 30)}" is not one of ${allowed.join(", ")}`);
  return value;
}

function defaultKind(layer, track) {
  if (track === "python") return "py";
  return { ui: "ui", tooling: "tool", process: "process" }[layer] ?? (["static", "electron", "flutter"].includes(track) ? track : "lib");
}

/** Resolve every manifest decision: the plan unit supplies defaults, flags may not contradict it. */
export function decide(id, flags, unit, units) {
  const layer = pick("layer", flags.layer ?? unit?.layer ?? usage("--layer is required (no unit in BUILD-PLAN.json has this id as its dest)"), LAYERS);
  const track = pick("track", flags.track ?? unit?.track ?? usage("--track is required (no unit in BUILD-PLAN.json has this id as its dest)"), TRACKS);
  if (unit && (unit.layer !== layer || unit.track !== track)) usage(`BUILD-PLAN.json says ${id} is ${unit.layer}/${unit.track}`);
  const kind = pick("kind", flags.kind ?? (unit && KINDS.includes(unit.kind) ? unit.kind : defaultKind(layer, track)), KINDS);
  if (kind === "py" && !id.startsWith("py-")) usage("a python module id starts with py-");
  if (id.startsWith("py-") && kind !== "py") usage("an id starting with py- must be a py module");
  const requires = (flags.requires ?? (unit?.depends_on ?? []).filter((d) => units?.get(d)?.dest === `modules/${d}`)).map((r) => (r.includes("@") ? r : `${r}@1`));
  for (const r of requires) if (!/^[a-z][a-z0-9-]*@[1-9][0-9]*$/.test(r)) usage(`requires entry "${r.slice(0, 40)}" must look like id or id@api`);
  const words = id.split("-").join(" ");
  return {
    layer, track, kind, requires, unit,
    tier: pick("tier", flags.tier ?? unit?.tier ?? "B", ["A", "B", "C"]),
    cut: pick("cut", flags.cut ?? unit?.cut ?? "core", ["core", "stretch"]),
    install: pick("install", flags.install ?? (["foundation", "platform", "tooling"].includes(layer) ? "managed" : "owned"), ["managed", "owned"]),
    budget: unit?.size_budget?.src_lines ?? BUDGET[pick("size", flags.size ?? "M", Object.keys(BUDGET))],
    title: flags.title ?? unit?.title ?? `${words[0].toUpperCase()}${words.slice(1)}`,
    summary: (flags.summary ?? unit?.summary ?? "FILL: one sentence, 140 characters at most.").replace(/\s+/g, " ").slice(0, 140),
    pyName: id.replace(/^py-/, "").replaceAll("-", "_"),
  };
}

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

export function manifest(id, d) {
  const exports = { ".": d.kind === "py" ? `foundry_kit/${d.pyName}/__init__.py` : d.kind === "flutter" ? `lib/${id}.dart` : ENTRY[d.kind] };
  return {
    $schema: "../../tools/schema/module.schema.json", id, title: d.title, summary: d.summary, version: "0.1.0", api: 1,
    layer: d.layer, kind: d.kind, track: d.track, tier: d.tier, cut: d.cut, install: d.install, status: "draft",
    requires: d.requires, exports, size_budget: { src_lines: d.budget }, lessons: [],
    files: { exclude: ["PROVENANCE.md", "PINS-REQUEST.json"], scaffold: [] },
    discover: { capabilities: [], keywords: id.split("-"), when_to_use: "FILL: the situation in which an app needs this module.", not_for: [] },
  };
}

const AGENT = (id) => `# ${id}

## Use when
FILL: one paragraph, then two lines "if you need X use this".

## Not for
FILL: near-misses and what to use instead, so nobody bends this module.

## Install
\`foundry add ${id}\`

## Wire
FILL: the three-line wiring snippet and a one-line signature for every export of the entry file.

## Gotchas
FILL: lessons that have no mechanical test, and "do not copy" lines (written without repository names).

## Verify
\`foundry verify ${id} --strict\` exits 0.
`;

function provenance(id, d) {
  const sources = (d.unit?.sources ?? []).map((s) => `- ${s.repo} (${s.role ?? "source"}): ${(s.paths ?? []).map((p) => `\`${p}\``).join(", ")}`);
  const rows = (d.unit?.absorbs ?? []).map((a) => `- ${a}`);
  return `# Provenance: ${id}\n\n## Sources\n\n${sources.join("\n") || "FILL: repository and path of every source read."}\n\n## Absorbed candidates\n\n${rows.join("\n") || "none"}\n\n## Ported tests\n\n| Source test | Status | New test title or reason |\n|---|---|---|\n\n## Deviations\n\nnone\n`;
}

const nodeTest = (id) => `import test from "node:test";\nimport assert from "node:assert/strict";\n\ntest("${id} skeleton is present", () => {\n  assert.equal(typeof "${id}", "string");\n});\n`;

/** Relative path -> content for every file of the skeleton. */
export function files(id, d) {
  const out = {
    "module.json": json(manifest(id, d)), "AGENT.md": AGENT(id), "PROVENANCE.md": provenance(id, d),
    "CHANGELOG.md": `# Changelog\n\n## 0.1.0\n\n- [feat] Initial skeleton stamped by foundry new-module.\n`,
  };
  const ts = `import { describe, expect, it } from "vitest";\nimport { MODULE_ID } from "../src/index";\n\ndescribe("${id}", () => {\n  it("exports its module id", () => {\n    expect(MODULE_ID).toBe("${id}");\n  });\n});\n`;
  const entry = `export const MODULE_ID = "${id}";\n`;
  const kinds = {
    lib: () => ({ "src/index.ts": entry, [`test/${id}.test.ts`]: ts, "examples/usage.ts": `import { MODULE_ID } from "../src/index";\n\nexport const usage: string = MODULE_ID;\n` }),
    ui: () => ({ "src/index.ts": entry, "specimens.tsx": "export const specimens = {} as const;\n", [`test/${id}.test.tsx`]: ts, "examples/usage.ts": `import { MODULE_ID } from "../src/index";\n\nexport const usage: string = MODULE_ID;\n` }),
    theme: () => ({ "themes/index.json": json({ themes: [] }), "test/contrast.test.mjs": nodeTest(id) }),
    doctrine: () => ({ "doctrine/overview.md": `# ${d.title}\n`, "rules.json": json({ rules: [] }), "test/rules.test.mjs": nodeTest(id) }),
    static: () => ({ "css/index.css": "/* classes of this kit use the fd- prefix */\n", "js/index.js": "export {};\n", "specimens.html": `<!doctype html>\n<title>${id}</title>\n`, "test/index.test.mjs": nodeTest(id) }),
    py: () => ({ [`foundry_kit/${d.pyName}/__init__.py`]: `"""${d.title}."""\n\n__all__: list[str] = []\n`, [`test/test_${d.pyName}.py`]: `import foundry_kit.${d.pyName} as module\n\n\ndef test_skeleton_imports() -> None:\n    assert module.__all__ == []\n` }),
    tool: () => ({ "src/index.mjs": entry, "test/index.test.mjs": nodeTest(id) }),
    process: () => ({ "templates/index.json": json({ stamp: [] }), "test/index.test.mjs": nodeTest(id) }),
    flutter: () => ({ [`lib/${id}.dart`]: "library;\n", "test/golden-strings.test.mjs": nodeTest(id) }),
  };
  return { ...out, ...(d.kind === "electron" ? kinds.lib() : kinds[d.kind]()) };
}

export function run(ctx) {
  const { out, flags, home } = ctx;
  const id = assertId(ctx.positionals[0]);
  const plan = isFile(join(home, "BUILD-PLAN.json")) ? loadPlan(home) : null;
  const unit = plan?.get(id)?.dest === `modules/${id}` ? plan.get(id) : null;
  const d = decide(id, flags, unit, plan);
  const dir = join(home, "modules", id);
  if (isDir(dir) || isFile(dir)) fail("FND-E024", { path: `modules/${id}` });
  const tree = files(id, d);
  const check = validateDocument("module", JSON.parse(tree["module.json"]));
  if (!check.valid) fail("FND-E090", { detail: `the stamped manifest is invalid: ${formatErrors(check.errors)[0]}` });
  const names = Object.keys(tree).sort();
  if (!flags["dry-run"]) for (const rel of names) writeFileAtomic(join(dir, rel), tree[rel]);
  out.respond({ id, dir: `modules/${id}`, written: !flags["dry-run"], files: names, from_plan: Boolean(unit) }, [
    `${flags["dry-run"] ? "would create" : "created"} modules/${id} (${d.layer}/${d.kind}/${d.track}, tier ${d.tier} ${d.cut}, ${d.budget} source lines, ${names.length} files)${unit ? " from BUILD-PLAN.json" : ""}`,
    ...names.map((n) => `  ${n}`),
    `next: replace every FILL: marker, then \`foundry verify ${id} --strict\``,
  ]);
  return EXIT.ok;
}
