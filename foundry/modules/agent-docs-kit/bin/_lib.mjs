// Shared helpers for the agent-docs-kit scripts: argument parsing, findings and exit codes, markdown parsing
// (sections, tables, fenced blocks, marker blocks) and the content scans (machine-local paths, credential shapes,
// blanket-autonomy phrases). Plain ESM with JSDoc, no dependencies; stamped verbatim into apps beside the scripts.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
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

/** Run a script's main: usage errors exit 2 with one line, anything else propagates. */
export async function main(fn, argv = process.argv.slice(2)) {
  try {
    process.exitCode = await fn(argv);
  } catch (err) {
    if (!(err instanceof UsageError)) throw err;
    process.stderr.write(`usage: ${err.message}\n`);
    process.exitCode = EXIT.usage;
  }
}

export const isFile = (p) => existsSync(p) && statSync(p).isFile();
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

// Blanket permission to act without asking: permissions belong in settings, never in a rules file.
const BLANKET = [
  /\b(?:run|execute)\s+(?:all|any|every)\s+(?:shell\s+|terminal\s+)?commands?\s+without\s+(?:asking|confirmation|permission|approval)/i,
  /\bno\s+need\s+to\s+ask\s+(?:for\s+)?(?:permission|confirmation|approval|before)/i,
  /\b(?:do\s+not|don't|never)\s+ask\s+(?:for\s+)?(?:permission|confirmation|approval)\b/i,
  /\b(?:full|complete|total|unrestricted)\s+autonomy\b/i,
  /dangerously-skip-permissions|bypassPermissions|skip\s+all\s+permission/i,
  /\bauto-?approve\s+(?:all|every|any)\b/i,
];

/** Line numbers of blanket-autonomy phrases. */
export const blanketLines = (text) => linesOf(text).filter(({ t }) => BLANKET.some((re) => re.test(t))).map(({ n }) => n);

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
