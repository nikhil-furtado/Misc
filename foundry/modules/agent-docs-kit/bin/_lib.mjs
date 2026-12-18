// Shared helpers for the agent-docs-kit scripts: argument parsing, findings and exit codes, markdown parsing
// (sections, tables, fenced blocks, marker blocks) and the content scans (machine-local paths, credential shapes,
// blanket-autonomy phrases). Plain ESM with JSDoc, no dependencies; stamped verbatim into apps beside the scripts.
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";

export const EXIT = { ok: 0, fail: 1, usage: 2 };

/** A usage error: printed as one line, exit 2. */
export class UsageError extends Error {}

/**
 * Parse argv with node:util; unknown options are a usage error.
 * @param {string[]} argv
 * @param {Record<string, {type: "string"|"boolean", short?: string, multiple?: boolean}>} options
 */
export function args(argv, options) {
  try {
    return parseArgs({ args: argv, options: { json: { type: "boolean" }, help: { type: "boolean" }, ...options }, allowPositionals: false, strict: true }).values;
  } catch (err) {
    throw new UsageError(err instanceof Error ? err.message : String(err));
  }
}

/** The project directory: --dir, else the host's project dir variable, else the working directory. */
export function projectDir(flag) {
  return flag ?? process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
}

/**
 * @typedef {{rule: string, file: string, line: number, message: string, severity?: "error"|"warning"}} Finding
 * @returns {Finding}
 */
export const finding = (rule, file, line, message, severity = "error") => ({ rule, file, line, message, severity });

/** Print findings (text or JSON) and return the exit code: 1 when any finding is an error. */
export function report(name, findings, { json = false, out = process.stdout } = {}) {
  const errors = findings.filter((f) => f.severity !== "warning").length;
  if (json) out.write(`${JSON.stringify({ tool: name, ok: errors === 0, findings }, null, 2)}\n`);
  else {
    for (const f of findings) out.write(`${f.file}:${f.line}  ${f.rule}  ${f.message}${f.severity === "warning" ? " [warning]" : ""}\n`);
    out.write(`${name}: ${errors === 0 ? "ok" : `${errors} error(s)`}${findings.length > errors ? `, ${findings.length - errors} warning(s)` : ""}\n`);
  }
  return errors === 0 ? EXIT.ok : EXIT.fail;
}

/** Run a script's main: usage errors exit 2 with one line; an unexpected error prints one line and exits 1. */
export async function main(fn, argv = process.argv.slice(2)) {
  try {
    process.exitCode = await fn(argv);
  } catch (err) {
    const usage = err instanceof UsageError;
    process.stderr.write(`${usage ? "usage" : "error"}: ${String(err instanceof Error ? err.message : err).split("\n")[0].slice(0, 300)}\n`);
    process.exitCode = usage ? EXIT.usage : EXIT.fail;
  }
}

export const isFile = (p) => existsSync(p) && statSync(p).isFile();
export const isDir = (p) => existsSync(p) && statSync(p).isDirectory();

/** The first existing component of rel (under base) that is a symbolic link, as a relative path; null when none is. */
export function symlinkOnPath(base, rel) {
  let cur = base;
  for (const part of rel.split(/[\\/]+/).filter((x) => x !== "" && x !== ".")) {
    cur = join(cur, part);
    let st;
    try { st = lstatSync(cur); } catch { return null; }
    if (st.isSymbolicLink()) return relative(base, cur).split(sep).join("/");
  }
  return null;
}

/** True when the real path of p lies inside (or is) the real path of root. */
export function realInside(root, p) {
  const r = relative(realpathSync(root), realpathSync(p));
  return r === "" || (!r.startsWith("..") && !r.startsWith(sep) && !/^[A-Za-z]:/.test(r));
}
export const readIf = (p) => (isFile(p) ? readFileSync(p, "utf8") : null);
export const sha256 = (data) => createHash("sha256").update(data).digest("hex");
export const lineAt = (text, index) => text.slice(0, index).split("\n").length;

/** Markdown headings outside fenced code: {title, level, line, end} with 1-based lines; end is exclusive. */
export function sections(text) {
  const lines = text.split("\n");
  const out = [];
  let fence = null;
  lines.forEach((l, i) => {
    const f = /^\s*(`{3,}|~{3,})/.exec(l);
    if (f) fence = fence === null ? f[1][0] : fence === f[1][0] ? null : fence;
    else if (fence === null) {
      const h = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(l);
      if (h) out.push({ title: h[2], level: h[1].length, line: i + 1, end: lines.length + 1 });
    }
  });
  for (let i = 0; i < out.length; i += 1) {
    const next = out.slice(i + 1).find((s) => s.level <= out[i].level);
    if (next) out[i].end = next.line;
  }
  return out;
}

/** The section whose title starts with the given words (case-insensitive), or undefined. */
export const sectionNamed = (secs, name) => secs.find((s) => s.title.toLowerCase().replace(/^[\d.\s]+/, "").startsWith(name.toLowerCase()));

/** Lines [from, to) of text (1-based), each with its line number. */
export const linesOf = (text, from = 1, to = Infinity) => text.split("\n").map((t, i) => ({ t, n: i + 1 })).filter((l) => l.n >= from && l.n < to);

/** Split a markdown table row into trimmed cells; null when the line is not a row or is the separator. */
export function cells(line) {
  const t = line.trim();
  if (!t.startsWith("|")) return null;
  const parts = t.replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map((c) => c.trim());
  return parts.every((c) => /^:?-{3,}:?$/.test(c)) ? null : parts;
}

/** Fenced blocks with the given info string: {line (of the opening fence), rows: [{t, n}]}. */
export function fenced(text, lang) {
  const out = [];
  let cur = null;
  linesOf(text).forEach(({ t, n }) => {
    if (cur === null) {
      const m = /^\s*(`{3,}|~{3,})\s*([\w-]*)\s*$/.exec(t);
      if (m) cur = { mark: m[1], lang: m[2], line: n, rows: [] };
    } else if (t.trim() === cur.mark) {
      if (cur.lang === lang) out.push(cur);
      cur = null;
    } else cur.rows.push({ t, n });
  });
  return out;
}

/** Generated-block markers: <!-- name:begin --> / <!-- name:end --> and <!-- BEGIN:name --> / <!-- END:name -->. */
const MARK = /<!--\s*(?:([\w.-]+):(begin|end)|(BEGIN|END):([\w.-]+))\s*-->/g;

/** Paired blocks [{name, begin, end}] (lines, 1-based) and problems [{line, message}] for broken pairs. */
export function markerBlocks(text) {
  const blocks = [];
  const problems = [];
  const open = new Map();
  for (const m of text.matchAll(MARK)) {
    const name = m[1] ?? m[4];
    const begin = (m[2] ?? m[3]).toLowerCase() === "begin";
    const line = lineAt(text, m.index);
    if (begin) {
      if (open.has(name)) problems.push({ line, message: `marker ${name} opens twice` });
      else open.set(name, line);
    } else if (!open.has(name)) problems.push({ line, message: `marker ${name} closes without an opening marker` });
    else {
      blocks.push({ name, begin: open.get(name), end: line });
      open.delete(name);
    }
  }
  for (const [name, line] of open) problems.push({ line, message: `marker ${name} is never closed` });
  return { blocks, problems };
}

/** True when line n lies inside (or on) any of the blocks. */
export const insideBlock = (blocks, n) => blocks.some((b) => n >= b.begin && n <= b.end);

// Machine-local absolute paths: home and temp roots on Unix, drive letters on Windows. A preceding word character,
// dot, slash or variable brace means the text is part of a URL or a relative path, not a local path.
const ABS_PATH = /(?<![\w.$}/~-])(?:\/(?:home|Users|root|mnt|media|tmp|var\/folders|private\/var)\/[^\s`'")\]]*|[A-Za-z]:\\[^\s`'")\]]*)/g;

/** Line numbers of machine-local absolute paths. */
export const absolutePathLines = (text) => [...text.matchAll(ABS_PATH)].map((m) => lineAt(text, m.index));

// Credential shapes. Each rule reports its id and line only, never the matched value.
const CREDENTIALS = [
  ["private-key-block", new RegExp(`-{5}BEGIN (?:[A-Z]+ )*PRIV${"ATE"} KEY-{5}`)],
  ["cloud-access-key", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ["code-host-token", /\bgh[pousr]_[A-Za-z0-9]{30,}\b/],
  ["chat-token", /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ["provider-secret-key", /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b|\bsk-[A-Za-z0-9_-]{20,}\b/],
  ["jwt", /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/],
];
const ASSIGNED = /\b(?:password|passwd|passphrase|secret|api[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret)\b["']?\s*[:=]\s*["']?([^\s"'`<>,;]{8,})/gi;
const PLACEHOLDER = /^(?:CHANGE_ME|\$\{|\$[A-Z_]|\{\{|<|\*{3,}|x{4,}|\.{3}|process\.env|env\.|os\.environ)/i;

/** Credential-shaped strings: [{rule, line}]. The matched value is never returned. */
export function credentialLines(text) {
  const out = [];
  linesOf(text).forEach(({ t, n }) => {
    for (const [rule, re] of CREDENTIALS) if (re.test(t)) out.push({ rule, line: n });
    for (const m of t.matchAll(ASSIGNED)) if (!PLACEHOLDER.test(m[1])) out.push({ rule: "assigned-secret", line: n });
  });
  return out;
}

// Blanket permission to act without asking: permissions belong in settings, never in a rules file. A pattern marked
// negatable does not count after "never", "not" or "no" in the same clause ("never run commands without asking").
const BLANKET = [
  [/\b(?:proceed|run|execute|act|continue|go\s+ahead|carry\s+on)\b.{0,60}?\bwithout\s+(?:(?:first\s+)?(?:asking|requesting|seeking|getting|waiting\s+for)\s+)?(?:(?:for|me|any|my|our|the|user'?s?|human)\s+){0,3}(?:confirmation|approval|permission|asking|sign-?off)\b/i, true],
  [/\bno\s+need\s+to\s+ask\b|\b(?:don't|do\s+not|doesn't|never)\s+(?:need|have)\s+to\s+ask\b/i, false],
  [/\b(?:do\s+not|don't|never)\s+(?:ask|request|seek|wait\s+for)\s+(?:me\s+|the\s+user\s+|my\s+|our\s+|the\s+user'?s\s+)?(?:for\s+)?(?:any\s+)?(?:permission|confirmation|approval|before)\b/i, false],
  [/\b(?:full|complete|total|unrestricted)\s+autonomy\b/i, false],
  [/\bautonomously\b/i, true],
  [/\bno\s+(?:confirmation|approval|permission|sign-?off)s?\s+(?:is\s+|are\s+)?(?:needed|required|necessary)\b/i, true],
  [/\bskip\s+(?:all\s+|any\s+|every\s+)?(?:the\s+)?(?:confirmation|approval|permission)s?\b/i, true],
  [/\bpre-?approved\b|\bapproved\s+in\s+advance\b/i, true],
  [/\b(?:permission|free|allowed|authori[sz]ed)\s+to\s+(?:run|execute|use|do)\s+(?:all|any|every)/i, true],
  [/dangerously-skip-permissions|bypassPermissions|skip\s+all\s+permission/i, false],
  [/\bauto-?approve\s+(?:all|every|any)\b/i, true],
];
const NEGATED = /\b(?:never|not|don't|dont|no|nothing|none|cannot|can't)\b[^.;:!?]{0,40}$/i;

/** True when a line grants blanket permission to act without asking. */
const blanketLine = (t) => BLANKET.some(([re, negatable]) => {
  const m = re.exec(t);
  return m !== null && !(negatable && NEGATED.test(t.slice(Math.max(0, m.index - 60), m.index)));
});

/** Line numbers of blanket-autonomy phrases. */
export const blanketLines = (text) => linesOf(text).filter(({ t }) => blanketLine(t)).map(({ n }) => n);

/** The file's content at a git ref, or null when the file did not exist there. Read-only git. */
export function gitShow(dir, ref, rel) {
  if (!/^[\w./~^@{}-]+$/.test(ref) || ref.startsWith("-")) throw new UsageError(`--base ${ref.slice(0, 40)} is not a plain git ref`);
  const r = spawnSync("git", ["show", `${ref}:./${rel}`], { cwd: dir, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status === 0) return r.stdout;
  const probe = spawnSync("git", ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`], { cwd: dir, encoding: "utf8" });
  if (probe.status !== 0) throw new UsageError(`--base ${ref.slice(0, 40)} is not a commit in ${dir}`);
  return null;
}

/** Files tracked by git under a path (empty when not a git repository). */
export function gitTracked(dir, rel) {
  const r = spawnSync("git", ["ls-files", "-z", "--", rel], { cwd: dir, encoding: "utf8" });
  return r.status === 0 ? r.stdout.split("\0").filter(Boolean) : [];
}
