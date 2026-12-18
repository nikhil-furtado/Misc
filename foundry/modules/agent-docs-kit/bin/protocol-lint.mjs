#!/usr/bin/env node
// protocol-lint: structural lint of the project memory files.
//   node tools/agent-docs/protocol-lint.mjs [--dir .] [--profile lite|full] [--base <git-ref>] [--json]
// Checks: required files and headings; the Protocol 0 gate (full profile); a resume block in the progress log;
// plan items carry a status; no truncation markers; no machine-local paths; ISO dates; the constitution stays law, not
// a data dump; with --base, the append-only logs only grew (every line at the base is still there, in order; only the
// resume block may be rewritten); credential shapes in every protocol file (reported by rule and line, never the value)
// and blanket-autonomy lines in the constitution. Every existing name of a file is scanned (a legacy gemini.md or root
// progress.md beside the canonical file is also a protocol.duplicate). A full secret scan belongs to the repository scanners.
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  absolutePathLines, args, blanketLines, credentialLines, finding, gitShow, linesOf, main, markerBlocks, projectDir, readIf, report, sectionNamed,
  sections, UsageError,
} from "./_lib.mjs";

/** Logical file -> accepted names (first is canonical), required headings, append-only. */
export const FILES = {
  progress: { names: ["docs/PROGRESS.md", "progress.md"], headings: ["Resume here", "Foundry gaps", "Log"], appendOnly: true },
  constitution: { names: ["CONSTITUTION.md", "gemini.md"], headings: ["Purpose", "North star", "Behavioural rules", "Invariants", "Schema", "Maintenance log"], full: true },
  plan: { names: ["task_plan.md"], headings: ["Protocol 0"], full: true },
  findings: { names: ["findings.md"], headings: ["Findings"], full: true, appendOnly: true },
  worklog: { names: ["WORK_LOG.md"], headings: ["Save first", "Requests"], full: true, appendOnly: true },
};

// Bounded spans only: an unbounded [^\]]* backtracks quadratically on a long line full of "[" with no "]".
const TRUNCATION = /\[[^\]\n]{0,20}?\b(?:rest of|remaining|truncated|omitted|snip|earlier entries)\b[^\]\n]{0,200}\]|\((?:truncated|rest omitted|remaining omitted)\)|<truncated>|\[\s*\.\.\.\s*\]|\.\.\.\s*\((?:rest|more|truncated)[^)\n]{0,200}\)/i;
const MONTH = "(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\\.?";
const NON_ISO_DATE = new RegExp(`\\b\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{4}\\b|\\b\\d{1,2}/\\d{1,2}/\\d{2}\\b|\\b${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}\\b|\\b\\d{1,2}\\s+${MONTH}\\s+\\d{4}\\b`, "i");
const STATUS_ITEM = /^\s{0,1}(?:[-*+]|\d+[.)])\s+(?!\[(?: |x|X|\/|-)\]\s)/;
const LIST_ITEM = /^\s{0,1}(?:[-*+]|\d+[.)])\s+/;

/** Which profile the directory follows: full when a constitution exists. */
export function detectProfile(dir) {
  return FILES.constitution.names.some((n) => readIf(join(dir, n)) !== null) ? "full" : "lite";
}

/** Every existing name of a logical file, canonical first: [{rel, text}]. */
function locate(dir, key) {
  return FILES[key].names.map((rel) => ({ rel, text: readIf(join(dir, rel)) })).filter((f) => f.text !== null).map((f) => ({ ...f, text: f.text.replace(/\r\n/g, "\n") }));
}

/** Text with the resume block blanked (it is the one part of a log that is rewritten). */
function withoutResume(text) {
  const b = markerBlocks(text).blocks.find((x) => x.name === "resume");
  return linesOf(text).filter(({ n }) => !b || n < b.begin || n > b.end).map(({ t }) => t.trimEnd()).filter((t) => t.trim() !== "");
}

/** Index (0-based, in base) of the first base line that is missing from now, in order; -1 when base is a subsequence. */
export function firstLost(baseLines, nowLines) {
  let j = 0;
  for (let i = 0; i < baseLines.length; i += 1) {
    while (j < nowLines.length && nowLines[j] !== baseLines[i]) j += 1;
    if (j === nowLines.length) return i;
    j += 1;
  }
  return -1;
}

function planStatus(rel, text, sec, out) {
  for (const { t, n } of linesOf(text, sec.line + 1, sec.end)) {
    if (LIST_ITEM.test(t) && STATUS_ITEM.test(t)) out.push(finding("protocol.plan-status", rel, n, "a plan item starts with a status box: [ ] todo, [/] doing, [x] done, [-] dropped"));
  }
}

/** All findings for the protocol files in dir. */
export function lintProtocol(dir, { profile = detectProfile(dir), base = null, maxConstitution = 150 } = {}) {
  const out = [];
  for (const [key, spec] of Object.entries(FILES)) {
    if (spec.full && profile !== "full") continue;
    const copies = locate(dir, key);
    if (copies.length === 0) { out.push(finding("protocol.missing", spec.names[0], 0, `${spec.names[0]} is missing (${profile} profile)`)); continue; }
    // Every copy is a committed document: the content scans and the append-only check run on each of them.
    for (const f of copies) {
      if (f !== copies[0]) out.push(finding("protocol.duplicate", f.rel, 0, `${copies[0].rel} and ${f.rel} are two copies of one file; merge them into ${copies[0].rel} and delete ${f.rel}`));
      linesOf(f.text).forEach(({ t, n }) => {
        if (TRUNCATION.test(t)) out.push(finding("protocol.truncated", f.rel, n, "a truncation marker: logs are append-only and are never shortened"));
        if (NON_ISO_DATE.test(t)) out.push(finding("protocol.date", f.rel, n, "write dates as YYYY-MM-DD"));
      });
      for (const n of absolutePathLines(f.text)) out.push(finding("protocol.absolute-path", f.rel, n, "a machine-local absolute path; use a repository-relative path"));
      for (const c of credentialLines(f.text)) out.push(finding(`protocol.credential.${c.rule}`, f.rel, c.line, "a credential-shaped string in a committed document; remove it and rotate it if it was real"));
      if (key === "constitution") for (const n of blanketLines(f.text)) out.push(finding("protocol.blanket-autonomy", f.rel, n, "blanket permission to act without asking; permissions belong in .claude/settings.json, least privilege"));
      if (base && spec.appendOnly) appendOnly(dir, base, f, spec, copies, out);
    }
    const f = copies[0];
    const secs = sections(f.text);
    for (const h of spec.headings) if (!sectionNamed(secs, h)) out.push(finding(h === "Protocol 0" ? "protocol.no-gate" : "protocol.heading-missing", f.rel, 0, h === "Protocol 0" ? "the Protocol 0 gate is missing: no tools code before discovery is answered, the schema is pointed to and the blueprint approved" : `heading "${h}" is missing`));
    if (key === "progress") {
      const resume = markerBlocks(f.text).blocks.find((b) => b.name === "resume");
      if (!resume) out.push(finding("protocol.no-resume", f.rel, 0, "the progress log needs a resume block (<!-- resume:begin --> ... <!-- resume:end -->) so a new or compacted session can recover"));
      const plan = sectionNamed(secs, "Plan");
      if (plan) planStatus(f.rel, f.text, plan, out);
    }
    if (key === "plan") for (const s of secs.filter((x) => /^(?:Phase|Protocol 0)/i.test(x.title))) planStatus(f.rel, f.text, s, out);
    if (key === "constitution") constitution(f, secs, maxConstitution, out);
  }
  return out;
}

function constitution(f, secs, max, out) {
  const count = f.text.split("\n").length - (f.text.endsWith("\n") ? 1 : 0);
  if (count > max) out.push(finding("protocol.constitution-oversize", f.rel, max + 1, `${count} lines, budget ${max}: the constitution is law, not a data dump; move detail into docs/ or code`));
  const schema = sectionNamed(secs, "Schema");
  if (!schema) return;
  const body = linesOf(f.text, schema.line + 1, schema.end).filter(({ t }) => t.trim() !== "");
  if (body.length > 15 || body.some(({ t }) => /^\s*(?:`{3}|~{3})/.test(t))) out.push(finding("protocol.schema-dump", f.rel, schema.line, "the Schema section points to the code-owned schema; it does not copy it"));
  if (!body.some(({ t }) => /`[^`\s]+\.[\w]+`/.test(t))) out.push(finding("protocol.schema-pointer", f.rel, schema.line, "the Schema section names the file that owns the schema, as `path/to/schema.ext`"));
}

/** Compare a copy with its own name at the base, or (a rename) with a name that no longer exists. */
function appendOnly(dir, base, f, spec, copies, out) {
  let before = null;
  let at = null;
  for (const rel of [f.rel, ...spec.names.filter((n) => !copies.some((c) => c.rel === n))]) {
    before = gitShow(dir, base, rel);
    if (before !== null) { at = rel; break; }
  }
  if (before === null) return;
  const baseLines = withoutResume(before.replace(/\r\n/g, "\n"));
  const lost = firstLost(baseLines, withoutResume(f.text));
  if (lost >= 0) out.push(finding("protocol.shrunk", f.rel, 0, `a line that ${at} had at ${base} is gone or changed (base line ${lost + 1} of the log body): logs are append-only`));
}

export async function run(argv, out = process.stdout) {
  const a = args(argv, { dir: { type: "string" }, profile: { type: "string" }, base: { type: "string" } });
  if (a.help) { out.write("node protocol-lint.mjs [--dir .] [--profile lite|full] [--base <git-ref>] [--json]\n"); return 0; }
  if (a.profile !== undefined && !["lite", "full"].includes(a.profile)) throw new UsageError("--profile is lite or full");
  const dir = projectDir(a.dir);
  return report("protocol-lint", lintProtocol(dir, { profile: a.profile ?? detectProfile(dir), base: a.base ?? null }), { json: a.json, out });
}

if (import.meta.url === pathToFileURL(String(process.argv[1])).href) await main((argv) => run(argv));
