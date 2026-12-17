// C17 Docs in sync: every generated block must equal what Foundry would write. Blocks are delimited by
// <!-- foundry:generated:<name> --> and <!-- /foundry:generated:<name> -->; `env` renders the manifest's env table
// (envTable below is the one renderer). The module's CATALOG.md row must equal the row `foundry index` writes.
import { join } from "node:path";
import { isFile } from "../../cli/src/index.mjs";
import { buildRegistry, catalogText } from "../../cli/src/index-cmd.mjs";
import { checkMain, finding } from "../lib/findings.mjs";
import { readText } from "../lib/source.mjs";

export const meta = { id: "C17", title: "Docs in sync", fast: true };

const cell = (v) => String(v).replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
/** The env table of a manifest, as written between the env markers of AGENT.md. */
export function envTable(manifest) {
  const rows = (manifest.env ?? []).map((e) => `| \`${e.name}\` | ${e.required ? "yes" : "no"} | ${e.secret ? `yes (min ${e.min_length})` : "no"} | ${e.dev_default === null || e.dev_default === undefined ? "none" : `\`${cell(e.dev_default)}\``} | ${cell(e.doc)} |`);
  const used = (manifest.uses_env ?? []).length ? ["", `Reads, owned elsewhere: ${manifest.uses_env.map((n) => `\`${n}\``).join(", ")}.`] : [];
  return ["| Variable | Required | Secret | Dev default | Purpose |", "| --- | --- | --- | --- | --- |", ...rows, ...used].join("\n");
}
export const GENERATORS = { env: envTable };

/** Generated blocks of a document: [{name, body, line}]. */
export function generatedBlocks(text) {
  const out = [];
  const re = /<!-- foundry:generated:([a-z-]+) -->\n([\s\S]*?)\n?<!-- \/foundry:generated:\1 -->/g;
  for (const m of text.matchAll(re)) out.push({ name: m[1], body: m[2].trim(), line: text.slice(0, m.index).split("\n").length });
  return out;
}

function catalogRow(ctx, id) {
  if (ctx.catalogRows === undefined) {
    const lines = catalogText(buildRegistry({ ...ctx.registry, modules: ctx.registry.modules }, ctx.home)).split("\n");
    ctx.catalogRows = new Map(lines.filter((l) => l.startsWith("- `")).map((l) => [l.slice(3, l.indexOf("`", 3)), l]));
  }
  return ctx.catalogRows.get(id);
}

export function check(subject, ctx) {
  const out = [];
  let scanned = 0;
  for (const doc of ["AGENT.md", "README.md"]) {
    const file = join(subject.dir, doc);
    if (!isFile(file)) continue;
    for (const b of generatedBlocks(readText(file))) {
      scanned += 1;
      const gen = GENERATORS[b.name];
      if (!gen) out.push(finding("C17.block-unknown", doc, b.line, `no generator named ${b.name}; known: ${Object.keys(GENERATORS).join(", ")}`));
      else if (gen(subject.manifest).trim() !== b.body) out.push(finding("C17.block-stale", doc, b.line, `the generated ${b.name} block differs from the manifest; regenerate it`));
    }
  }
  const catalog = join(ctx.home, "CATALOG.md");
  if (subject.type === "module" && ctx.registry.modules.has(subject.id) && ctx.modules.get(subject.id)?.dir === subject.dir && isFile(catalog)) {
    scanned += 1;
    const want = catalogRow(ctx, subject.id);
    const have = readText(catalog).split("\n").find((l) => l.startsWith(`- \`${subject.id}\` `));
    if (want && have !== want) out.push(finding(have ? "C17.catalog-stale" : "C17.catalog-missing", "CATALOG.md", 0, `the catalog row of ${subject.id} differs from what foundry index writes; run foundry index`));
  }
  return { findings: out, scanned, notes: scanned === 0 ? ["no generated blocks"] : [] };
}

await checkMain(meta, import.meta.url);
