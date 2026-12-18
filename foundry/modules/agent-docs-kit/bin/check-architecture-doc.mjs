#!/usr/bin/env node
// check-architecture-doc: keep the architecture contract honest.
//   node tools/agent-docs/check-architecture-doc.mjs [--dir .] [--json]
// docs/ARCHITECTURE.md: the fenced `invariants` table (id | statement | enforced_by | status) has unique ids; status is
// enforced, manual or aspirational; an enforced invariant names files that exist and mention its id; the stack table
// pins exact versions (a range or a bare major fails; the stamped "(exact version)" placeholder is a warning until it is
// filled); env-var names are unique. docs/DECISIONS.md: every D<n> entry records the requirement clause,
// what was built, why, the cost and the reversal path. docs/BUILD_CONTRACT.md (optional): ownership globs of different
// owners do not overlap and migration number ranges do not overlap.
import { join, isAbsolute, normalize } from "node:path";
import { pathToFileURL } from "node:url";
import { args, cells, fenced, finding, isFile, linesOf, main, projectDir, readIf, report, sectionNamed, sections } from "./_lib.mjs";

export const ARCH = "docs/ARCHITECTURE.md";
export const DECISIONS = "docs/DECISIONS.md";
export const CONTRACT = "docs/BUILD_CONTRACT.md";
export const STATUSES = ["enforced", "manual", "aspirational"];
export const DECISION_FIELDS = ["PRD clause", "Built", "Why", "Cost", "Reversal"];
const ID = /^[A-Z][A-Z0-9]*(?:-[A-Za-z0-9]+)*$/;
const RANGE = /[\^~*]|\bx\b|\.x\b|\blatest\b|[<>]=?|\|\|/i;
const EXACT = /^v?\d+(?:\.\d+){1,3}(?:[-+][0-9A-Za-z.-]+)?(?:\s.*)?$/;
const PLACEHOLDER_VERSION = "(exact version)";

/** True when text mentions id as a whole id: INV-1 is not mentioned by INV-10 or XINV-1. */
export const mentionsId = (text, id) => new RegExp(`(?<![A-Za-z0-9-])${id.replace(/[^\w-]/g, "\\$&")}(?![A-Za-z0-9]|-[A-Za-z0-9])`).test(text);

/** Table rows of a fenced block, header row dropped. */
const rowsOf = (block) => block.rows.map((r) => ({ c: cells(r.t), n: r.n })).filter((r) => r.c && !["id", "glob", "owner"].includes(r.c[0].toLowerCase()));

/** True when two wildcard sequences can match a common string ("*" any run, "?" one item). */
function meets(a, b, eq) {
  const memo = new Map();
  const go = (i, j) => {
    const key = i * (b.length + 1) + j;
    if (memo.has(key)) return memo.get(key);
    let r;
    if (i === a.length && j === b.length) r = true;
    else if (i < a.length && a[i] === "*") r = go(i + 1, j) || (j < b.length && go(i, j + 1));
    else if (j < b.length && b[j] === "*") r = go(i, j + 1) || (i < a.length && go(i + 1, j));
    else r = i < a.length && j < b.length && eq(a[i], b[j]) && go(i + 1, j + 1);
    memo.set(key, r);
    return r;
  };
  return go(0, 0);
}
const charEq = (x, y) => x === y || x === "?" || y === "?";
const segTokens = (s) => [...s].map((ch) => (ch === "*" ? "*" : ch));
const segEq = (x, y) => meets(segTokens(x), segTokens(y), charEq);

/** True when some path matches both globs (segments split on "/", "**" spans any number of segments). */
export function globsOverlap(g1, g2) {
  const split = (g) => g.replace(/^\.\//, "").replace(/\/+$/, "").split("/").map((s) => (s === "**" ? "*" : s === "*" ? "\u0000*" : s));
  const unstar = (s) => (s.startsWith("\u0000") ? s.slice(1) : s);
  return meets(split(g1), split(g2), (x, y) => segEq(unstar(x), unstar(y)));
}

/** Paths named in an enforced_by cell: backticked items, else comma or space separated items. */
export const pathsIn = (cell) => {
  const ticked = [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim());
  return ticked.length > 0 ? ticked : cell.split(/[,\s]+/).filter((p) => /[\w-]+\.[\w]+$|\//.test(p));
};

function invariants(dir, text, out) {
  const blocks = fenced(text, "invariants");
  if (blocks.length === 0) { out.push(finding("arch.no-invariants", ARCH, 0, "no fenced `invariants` table (id | statement | enforced_by | status)")); return; }
  const seen = new Set();
  for (const { c, n } of blocks.flatMap(rowsOf)) {
    const [id = "", statement = "", by = "", status = ""] = c;
    if (!ID.test(id)) out.push(finding("arch.id", ARCH, n, "an invariant id is upper-case words and digits joined by dashes (INV-1, I12)"));
    else if (seen.has(id)) out.push(finding("arch.duplicate-id", ARCH, n, `invariant id ${id} is used twice`));
    seen.add(id);
    if (!statement) out.push(finding("arch.no-statement", ARCH, n, `${id}: the statement is empty`));
    if (!STATUSES.includes(status)) { out.push(finding("arch.status", ARCH, n, `${id}: status is enforced, manual or aspirational (an unchecked rule must say so)`)); continue; }
    if (status === "manual" && !by) out.push(finding("arch.manual-unowned", ARCH, n, `${id}: a manual invariant names who or what reviews it`));
    if (status !== "enforced") continue;
    const paths = pathsIn(by);
    if (paths.length === 0) { out.push(finding("arch.enforced-missing", ARCH, n, `${id}: an enforced invariant names the check that enforces it`)); continue; }
    let mentioned = false;
    for (const p of paths) {
      const rel = normalize(p);
      const body = isAbsolute(p) || rel.startsWith("..") ? null : readIf(join(dir, rel));
      if (body === null) out.push(finding("arch.enforced-missing", ARCH, n, `${id}: ${p.slice(0, 80)} does not exist inside the repository`));
      else if (mentionsId(body, id)) mentioned = true;
    }
    if (!mentioned && paths.every((p) => isFile(join(dir, normalize(p))))) out.push(finding("arch.enforced-unmentioned", ARCH, n, `${id}: no enforcing file mentions ${id}, so nothing ties the check to the rule`));
  }
}

function tableIn(text, secs, name) {
  const s = sectionNamed(secs, name);
  return s ? linesOf(text, s.line + 1, s.end).map(({ t, n }) => ({ c: cells(t), n })).filter((r) => r.c && !["component", "name"].includes(r.c[0].toLowerCase())) : [];
}

function architecture(dir, out) {
  const text = readIf(join(dir, ARCH));
  if (text === null) { out.push(finding("arch.missing", ARCH, 0, `${ARCH} is missing`)); return; }
  const secs = sections(text);
  invariants(dir, text, out);
  if (!sectionNamed(secs, "Stack")) out.push(finding("arch.section-missing", ARCH, 0, 'section "Stack" is missing (pin every framework with its version)'));
  for (const { c, n } of tableIn(text, secs, "Stack")) {
    const v = (c[1] ?? "").replace(/`/g, "").trim();
    if (v === PLACEHOLDER_VERSION) out.push(finding("arch.stack-unpinned", ARCH, n, `${c[0]}: not pinned yet; write the exact version in use`, "warning"));
    else if (RANGE.test(v)) out.push(finding("arch.stack-range", ARCH, n, `${c[0]}: pin an exact version, not a range`));
    else if (!EXACT.test(v)) out.push(finding("arch.stack-version", ARCH, n, `${c[0]}: write an exact version such as 1.2.3 (a bare major or an empty cell pins nothing)`));
  }
  const names = new Set();
  for (const { c, n } of tableIn(text, secs, "Environment variables")) {
    if (!/^`?[A-Z][A-Z0-9_]*`?$/.test(c[0])) out.push(finding("arch.env-name", ARCH, n, "an env-var name is upper-case letters, digits and underscores"));
    else if (names.has(c[0])) out.push(finding("arch.env-duplicate", ARCH, n, `env var ${c[0]} is listed twice`));
    names.add(c[0]);
  }
}

function decisions(dir, out) {
  const text = readIf(join(dir, DECISIONS));
  if (text === null) { out.push(finding("arch.missing", DECISIONS, 0, `${DECISIONS} is missing`)); return; }
  const seen = new Set();
  for (const s of sections(text).filter((x) => /^D\d+\b/.test(x.title))) {
    const id = /^D\d+/.exec(s.title)[0];
    if (seen.has(id)) out.push(finding("arch.decision-duplicate", DECISIONS, s.line, `decision ${id} is used twice`));
    seen.add(id);
    const body = linesOf(text, s.line + 1, s.end).map(({ t }) => t).join("\n");
    for (const field of DECISION_FIELDS) if (!new RegExp(`^\\s*[-*]?\\s*(?:\\*\\*)?${field}:`, "mi").test(body)) out.push(finding("arch.decision-field", DECISIONS, s.line, `${id} has no "${field}:" line (a deviation records its cost and how to reverse it)`));
  }
}

function contract(dir, out) {
  const text = readIf(join(dir, CONTRACT));
  if (text === null) return;
  const own = fenced(text, "ownership").flatMap(rowsOf).map(({ c, n }) => ({ glob: (c[0] ?? "").replace(/`/g, ""), owner: c[1] ?? "", n }));
  for (let i = 0; i < own.length; i += 1) for (let j = i + 1; j < own.length; j += 1) {
    const [a, b] = [own[i], own[j]];
    if (a.owner !== b.owner && globsOverlap(a.glob, b.glob)) out.push(finding("arch.ownership-overlap", CONTRACT, b.n, `${b.glob} (${b.owner}) overlaps ${a.glob} (${a.owner}) from line ${a.n}: one owner per path`));
  }
  const ranges = fenced(text, "migrations").flatMap(rowsOf).map(({ c, n }) => ({ owner: c[0], first: Number(c[1]), last: Number(c[2]), n }));
  for (const r of ranges) if (!Number.isInteger(r.first) || !Number.isInteger(r.last) || r.first > r.last) out.push(finding("arch.migration-range", CONTRACT, r.n, `${r.owner}: a migration range is two integers, first <= last`));
  for (let i = 0; i < ranges.length; i += 1) for (let j = i + 1; j < ranges.length; j += 1) {
    const [a, b] = [ranges[i], ranges[j]];
    if (a.first <= b.last && b.first <= a.last) out.push(finding("arch.migration-overlap", CONTRACT, b.n, `migration numbers of ${b.owner} overlap ${a.owner}'s: parallel agents collide on numbers`));
  }
}

/** All findings for the architecture contract in dir. */
export function checkArchitecture(dir) {
  const out = [];
  architecture(dir, out);
  decisions(dir, out);
  contract(dir, out);
  for (const rel of [ARCH, DECISIONS, CONTRACT]) {
    const text = readIf(join(dir, rel));
    if (text !== null) for (const { t, n } of linesOf(text)) if (/\{\{\s*[\w.-]+\s*\}\}/.test(t)) out.push(finding("arch.unfilled", rel, n, "an unfilled {{placeholder}}"));
  }
  return out;
}

export async function run(argv, out = process.stdout) {
  const a = args(argv, { dir: { type: "string" } });
  if (a.help) { out.write("node check-architecture-doc.mjs [--dir .] [--json]\n"); return 0; }
  return report("check-architecture-doc", checkArchitecture(projectDir(a.dir)), { json: a.json, out });
}

if (import.meta.url === pathToFileURL(String(process.argv[1])).href) await main((argv) => run(argv));
