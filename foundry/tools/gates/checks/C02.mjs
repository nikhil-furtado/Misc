// C02 Required files and layout: the files FRAMEWORK-SPEC 4.3 requires for the module's kind, the directory name,
// a known area prefix, the entry file of exports["."], and every file the manifest names (exports, ports, routes,
// schema, migrations, smoke). A tooling unit needs its docs, lessons.json, code and node:test files.
import { join } from "node:path";
import { isDir, isFile, walk } from "../../cli/src/index.mjs";
import { checkMain, finding } from "../lib/findings.mjs";

export const meta = { id: "C02", title: "Required files and layout", fast: true, minScanned: 1 };

const COMMON = ["module.json", "AGENT.md", "PROVENANCE.md", "CHANGELOG.md"];
const pyName = (id) => id.replace(/^py-/, "").replace(/-/g, "_");
/** kind -> [[rule, description, test(files)]] and the expected exports["."]. */
const KINDS = {
  lib: { entry: "src/index.ts", need: [["src/index.ts", (f) => f.includes("src/index.ts")], ["test/*.test.ts", (f) => f.some((x) => /^test\/.+\.test\.ts$/.test(x))]] },
  electron: { entry: "src/index.ts", need: [["src/index.ts", (f) => f.includes("src/index.ts")], ["test/*.test.ts", (f) => f.some((x) => /^test\/.+\.test\.ts$/.test(x))]] },
  ui: { entry: "src/index.ts", need: [["src/index.ts", (f) => f.includes("src/index.ts")], ["specimens.tsx", (f) => f.includes("specimens.tsx")], ["test/*.test.tsx", (f) => f.some((x) => /^test\/.+\.test\.tsx$/.test(x))]] },
  theme: { entry: "themes/index.json", need: [["themes/*.theme.json", (f) => f.some((x) => /^themes\/[^/]+\.theme\.json$/.test(x))], ["themes/index.json", (f) => f.includes("themes/index.json")], ["test/contrast.test.mjs", (f) => f.includes("test/contrast.test.mjs")]] },
  doctrine: { entry: "rules.json", need: [["doctrine/*.md", (f) => f.some((x) => /^doctrine\/[^/]+\.md$/.test(x))], ["rules.json", (f) => f.includes("rules.json")], ["test/*.test.mjs", (f) => f.some((x) => /^test\/.+\.test\.mjs$/.test(x))]] },
  static: { entry: "css/index.css", need: [["css/*.css", (f) => f.some((x) => /^css\/[^/]+\.css$/.test(x))], ["js/*.js", (f) => f.some((x) => /^js\/[^/]+\.js$/.test(x))], ["specimens.html", (f) => f.includes("specimens.html")], ["test/*.test.mjs", (f) => f.some((x) => /^test\/.+\.test\.mjs$/.test(x))]] },
  py: { entry: (id) => `foundry_kit/${pyName(id)}/__init__.py`, need: [["foundry_kit/<py_name>/__init__.py", (f, id) => f.includes(`foundry_kit/${pyName(id)}/__init__.py`)], ["test/test_*.py", (f) => f.some((x) => /^test\/test_[^/]+\.py$/.test(x))]] },
  tool: { entry: null, need: [["bin/*.mjs or src/*.mjs", (f) => f.some((x) => /^(?:bin|src)\/[^/]+\.mjs$/.test(x))], ["test/*.test.mjs", (f) => f.some((x) => /^test\/.+\.test\.mjs$/.test(x))]] },
  process: { entry: "templates/index.json", need: [["templates/index.json", (f) => f.includes("templates/index.json")]] },
  flutter: { entry: (id) => `lib/${id}.dart`, need: [["lib/**/*.dart", (f) => f.some((x) => /^lib\/.+\.dart$/.test(x))], ["test/golden-strings.test.mjs", (f) => f.includes("test/golden-strings.test.mjs")]] },
};

function unitCheck(subject, files) {
  const findings = [];
  const need = [
    ["AGENT.md or README.md", files.includes("AGENT.md") || files.includes("README.md")],
    ["PROVENANCE.md", files.includes("PROVENANCE.md")], ["CHANGELOG.md", files.includes("CHANGELOG.md")], ["lessons.json", files.includes("lessons.json")],
    ["code (*.mjs, *.js, *.py)", files.some((f) => /\.(?:mjs|js|py)$/.test(f) && !/(^|\/)test\//.test(f))],
    ["test/*.test.mjs or test/test_*.py", files.some((f) => /^test\/.+\.test\.mjs$/.test(f) || /^test\/(?:.+\/)?test_[^/]+\.py$/.test(f))],
  ];
  for (const [what, ok] of need) if (!ok) findings.push(finding("C02.missing", what.split(" ")[0], 0, `${subject.id} needs ${what}`));
  return { findings, scanned: need.length };
}

export function check(subject, ctx) {
  const files = isDir(subject.dir) ? walk(subject.dir) : [];
  if (subject.type === "unit") return unitCheck(subject, files);
  const m = subject.manifest ?? {};
  const findings = [];
  let scanned = 0;
  const need = (ok, file, message, rule = "C02.missing") => { scanned += 1; if (!ok) findings.push(finding(rule, file, 0, message)); };
  for (const f of COMMON) need(files.includes(f), f, `${f} is required for every module`);
  if (!subject.manifest) return { findings, scanned };
  need(m.id === subject.id, "module.json", `the directory name ${subject.id} must equal the manifest id`, "C02.directory-name");
  const area = subject.id.split("-")[0];
  need(Object.hasOwn(ctx.areas.areas, area), "module.json", `area "${area}" of ${subject.id} is not in tools/gates/areas.json`, "C02.area-unknown");
  const kind = KINDS[m.kind];
  if (!kind) need(false, "module.json", `kind ${String(m.kind).slice(0, 20)} is not a module kind with a layout (4.3)`, "C02.kind");
  else {
    for (const [what, test] of kind.need) need(test(files, subject.id), what, `a ${m.kind} module needs ${what}`);
    const entry = typeof kind.entry === "function" ? kind.entry(subject.id) : kind.entry;
    const main = m.exports?.["."];
    if (entry) need(main === entry, "module.json", `exports["."] must be ${entry} for a ${m.kind} module`, "C02.entry");
    else need(typeof main === "string" && (/^src\/[^/]+\.mjs$/.test(main) || /^bin\/[^/]+\.mjs$/.test(main)), "module.json", 'exports["."] of a tool must be src/<name>.mjs or a bin file', "C02.entry");
  }
  for (const [name, file] of Object.entries(m.exports ?? {})) need(isFile(join(subject.dir, String(file))), String(file), `exports["${name}"] names a file that does not exist`, "C02.export-missing");
  if ((m.env ?? []).length > 0 && ["lib", "ui", "electron"].includes(m.kind)) need(files.includes("src/env.ts"), "src/env.ts", "a module that owns env names needs src/env.ts");
  if (m.db) {
    need(isFile(join(subject.dir, m.db.schema ?? "")), String(m.db.schema), "db.schema names a file that does not exist");
    need(isDir(join(subject.dir, m.db.migrations ?? "")) && files.some((f) => f.startsWith(`${m.db.migrations}/`) && f.endsWith(".sql")), String(m.db.migrations), "a module with tables needs migrations/ with at least one .sql file");
  }
  for (const p of m.ports ?? []) {
    need(isFile(join(subject.dir, p.file)), p.file, `port ${p.name} names a file that does not exist`);
    need(isFile(join(subject.dir, p.contract_test)), p.contract_test, `port ${p.name} names a contract test that does not exist`);
  }
  for (const r of m.routes ?? []) need(isFile(join(subject.dir, r.file)), r.file, `route ${r.path} names a file that does not exist`);
  for (const mw of m.middleware ?? []) need(isFile(join(subject.dir, mw.file)), mw.file, "a middleware entry names a file that does not exist");
  if (m.verify?.smoke) need(isFile(join(subject.dir, m.verify.smoke)), m.verify.smoke, "verify.smoke names a file that does not exist");
  return { findings, scanned };
}

await checkMain(meta, import.meta.url);
