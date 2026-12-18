// C24 Provenance and aliases. PROVENANCE.md: every source path cited under Sources exists in its surveyed
// repository (a repository that is not on this machine is a warning, never a pass of the paths); every absorbed
// candidate id is known to the clusters and every candidate the plan absorbs is named; every source test file is a
// row of the Ported tests table with a status (ported, changed, merged, not portable, new) and a title or reason;
// no FILL marker. The module id is not an alias of another id.
import { join } from "node:path";
import { isDir, isFile } from "../../cli/src/index.mjs";
import { resolveAlias } from "../../schema/src/index.mjs";
import { checkMain, finding } from "../lib/findings.mjs";
import { candidateIds, surveyRepos } from "../lib/context.mjs";
import { readText } from "../lib/source.mjs";
import { sections } from "./C03.mjs";

export const meta = { id: "C24", title: "Provenance and aliases", fast: true, minScanned: 1 };
const STATUSES = ["ported", "changed", "merged", "not portable", "not applicable", "new", "new test"];
const PATHISH = /^[\w@.-]+(?:\/[\w@.*[\]-]+)*\/?$/;
const FILE_EXT = /\.(?:[cm]?[jt]sx?|json|md|py|toml|ya?ml|sh|sql|txt|css|html|dart|lock|cfg|ini|example|astro|vue|svelte)$/i;
const looksLikePath = (s) => PATHISH.test(s) && (s.includes("/") || (FILE_EXT.test(s) && !s.startsWith("."))) && !/^\d/.test(s);
/** The part of a Sources entry that names source files: a table row's first cell, a bullet's text before "Taken". */
const citedPart = (l) => (l.startsWith("|") ? l.split(/(?<!\\)\|/)[1] ?? "" : l.split(/\b(?:Not taken|Taken)\b/)[0]);
const SOURCE_LINE = /^(?:-|\|)\s*(?:\*\*|`)?([a-z0-9][\w.-]*)/i;
const isSourceTest = (p) => /\.(?:test|spec|e2e)\.[a-z]+$|(?:^|\/)test_[^/]*\.py$|_test\.(?:py|go|dart)$/.test(p);

function exists(repoDir, path) {
  if (!path.includes("*")) return isFile(join(repoDir, path)) || isDir(join(repoDir, path));
  return isDir(join(repoDir, path.slice(0, path.indexOf("*")).replace(/[^/]*$/, "")));
}

export function check(subject, ctx) {
  const file = "PROVENANCE.md";
  if (!isFile(join(subject.dir, file))) return { findings: [finding("C24.missing", file, 0, "PROVENANCE.md is missing")], scanned: 1 };
  const text = readText(join(subject.dir, file));
  const lines = text.split("\n");
  const secs = sections(text);
  const find = (name) => secs.find((s) => s.title.toLowerCase().startsWith(name));
  const body = (s) => (s ? s.body.replace(/\n$/, "").split("\n") : []);
  const at = (s, k) => (s?.line ?? 0) + k + 1;
  const out = [];
  let scanned = 0;
  lines.forEach((l, i) => { if (/FILL:/.test(l)) out.push(finding("C24.unfilled", file, i + 1, "a FILL marker is left")); });
  const repos = new Set([...surveyRepos(ctx), ...(subject.unit?.sources ?? []).map((s) => s.repo)]);
  const sources = find("sources");
  if (!sources) out.push(finding("C24.no-sources", file, 0, "no Sources section"));
  const unavailable = new Set();
  body(sources).forEach((l, k) => {
    const m = SOURCE_LINE.exec(l);
    if (!m || !repos.has(m[1])) return;
    const repoDir = join(ctx.surveyRoot, m[1].toLowerCase());
    for (const p of [...citedPart(l).matchAll(/`([^`]+)`/g)].map((x) => x[1]).filter(looksLikePath)) {
      scanned += 1;
      if (!isDir(repoDir)) { if (!unavailable.has(m[1])) out.push(finding("C24.repo-unavailable", file, at(sources, k), `repository ${m[1]} is not on this machine; its paths are unchecked`, "warning")); unavailable.add(m[1]); continue; }
      if (!exists(repoDir, p)) out.push(finding("C24.source-path", file, at(sources, k), `${p} does not exist in ${m[1]}`));
    }
  });
  for (const s of subject.unit?.sources ?? []) if (!body(sources).some((l) => SOURCE_LINE.exec(l)?.[1] === s.repo)) out.push(finding("C24.source-unnamed", file, sources?.line ?? 0, `the plan names source ${s.repo}; list it under Sources`, "warning"));
  const absorbed = find("absorbed");
  const named = body(absorbed).map((l) => /^- `?([a-z0-9][a-z0-9-]*)`?/.exec(l)?.[1]).filter(Boolean);
  const known = candidateIds(ctx);
  body(absorbed).forEach((l, k) => {
    const id = /^- `?([a-z0-9][a-z0-9-]*)`?/.exec(l)?.[1];
    if (!id) return;
    scanned += 1;
    if (known && !known.has(id)) out.push(finding("C24.absorbed-unknown", file, at(absorbed, k), `${id} is not a candidate of the clusters`));
  });
  for (const id of subject.unit?.absorbs ?? []) if (!named.includes(id)) out.push(finding("C24.absorbed-missing", file, absorbed?.line ?? 0, `the plan absorbs ${id}; name it under Absorbed candidates`));
  const ported = find("ported tests");
  const table = body(ported).filter((l) => /^\|/.test(l) && !/^\|[\s:|-]*$/.test(l));
  const cellsOf = (l) => l.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim());
  const statusCol = table.length ? cellsOf(table[0]).findIndex((c) => /^status$/i.test(c)) : -1;
  for (const l of table.slice(1)) {
    const cells = cellsOf(l);
    const k = lines.indexOf(l) + 1;
    scanned += 1;
    if (cells.length < 2 || cells.filter((c) => c.length >= 2).length < 2) out.push(finding("C24.ported-row", file, k, "a Ported tests row needs the source test and what became of it"));
    else if (statusCol >= 0 && !STATUSES.some((st) => cells[statusCol].toLowerCase().startsWith(st))) out.push(finding("C24.ported-status", file, k, `status must start with one of ${STATUSES.join(", ")}`));
    else if (statusCol >= 0 && (cells[statusCol + 1] ?? "").length < 3) out.push(finding("C24.ported-reason", file, k, "give the new test title or the reason it is not portable"));
  }
  const portedText = body(ported).join("\n");
  const testFiles = new Set([...(subject.unit?.sources ?? []).flatMap((s) => (s.paths ?? []).filter(isSourceTest).map((p) => `${s.repo}\0${p}`))]);
  body(sources).forEach((l) => { const repo = SOURCE_LINE.exec(l)?.[1]; if (repo && repos.has(repo)) for (const p of [...citedPart(l).matchAll(/`([^`]+)`/g)].map((x) => x[1]).filter((p) => looksLikePath(p) && isSourceTest(p))) testFiles.add(`${repo}\0${p}`); });
  for (const key of testFiles) {
    const p = key.split("\0")[1];
    if (!portedText.includes(p) && !portedText.includes(p.split("/").pop())) out.push(finding("C24.test-unlisted", file, ported?.line ?? 0, `source test ${p} is not listed in the Ported tests table`));
  }
  if (!ported && testFiles.size) out.push(finding("C24.no-ported-table", file, 0, "source tests exist but there is no Ported tests section"));
  const alias = resolveAlias(subject.id);
  if (alias && !alias.ids.includes(subject.id)) out.push(finding("C24.alias-collision", "module.json", 1, `${subject.id} is an alias of ${alias.ids.join(", ")}`));
  return { findings: out, scanned: scanned + 1 };
}

await checkMain(meta, import.meta.url);
