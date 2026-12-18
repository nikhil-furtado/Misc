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

/**
 * Generated-block markers that do not pair up: an opening marker without its closing one (or the reverse), or a
 * comment that looks like a marker but is misspelled. Such a block is compared with nothing, so it is a finding.
 */
export function strayMarkers(text) {
  const out = [];
  const lineAt = (i) => text.slice(0, i).split("\n").length;
  const paired = new Set();
  for (const m of text.matchAll(/<!-- foundry:generated:([a-z-]+) -->\n([\s\S]*?)\n?<!-- \/foundry:generated:\1 -->/g)) {
    paired.add(m.index);
    paired.add(m.index + m[0].lastIndexOf("<!--"));
  }
  for (const m of text.matchAll(/<!--\s*\/?\s*foundry[:\s-]*gener[a-z]*[^>]*-->/gi)) {
    if (paired.has(m.index) || text[m.index - 1] === "`") continue; // a marker quoted in a code span is prose
    const exact = /^<!-- (\/?)foundry:generated:[a-z-]+ -->$/.exec(m[0]);
    out.push({ rule: exact ? (exact[1] ? "C17.block-unopened" : "C17.block-unclosed") : "C17.marker-malformed", line: lineAt(m.index) });
  }
  return out;
}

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
    const text = readText(file);
    for (const s of strayMarkers(text)) {
      scanned += 1;
      out.push(finding(s.rule, doc, s.line, s.rule === "C17.marker-malformed" ? "a comment looks like a generated-block marker but is not one; spell it <!-- foundry:generated:<name> -->" : "a generated-block marker has no partner; the block is compared with nothing"));
    }
    if (doc === "AGENT.md" && (subject.manifest?.env ?? []).length > 0 && !generatedBlocks(text).some((b) => b.name === "env")) {
      out.push(finding("C17.env-block-missing", doc, 1, "the manifest declares env variables but AGENT.md has no generated env block; add one so the table cannot drift", "warning"));
    }
    for (const b of generatedBlocks(text)) {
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
