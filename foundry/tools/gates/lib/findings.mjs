// The shape every check speaks: findings {rule, file, line, message, severity}, a result per check, inline escape
// hatches that must carry a reason and must still be needed, and the command line each check file exposes.
import { pathToFileURL } from "node:url";
import { clean, createOutput, describe, helpFor, parseArgs, EXIT } from "../../cli/src/index.mjs";
import { readText, stripComments, codeFiles } from "./source.mjs";

/** One finding. A message is static text plus names (file, rule, variable, module id), never file content. */
export const finding = (rule, file, line, message, severity = "error") => ({ rule, file, line: line ?? 0, message: clean(message), severity });

/** Line of the first occurrence of a needle in a text (1 when absent), for findings about manifests and documents. */
export const lineOf = (text, needle) => { const at = text.indexOf(needle); return at === -1 ? 1 : text.slice(0, at).split("\n").length; };

const ALLOW = /([A-Za-z][\w.-]*?)-allow:[ \t]*([^\n]*)/g;

/**
 * Inline escape hatches for this check's rules: `// <rule>-allow: <reason>` on the finding's line or the line above.
 * A hatch without a reason of at least 8 characters, or one that no longer suppresses anything, is itself a finding,
 * so exceptions stay reviewable and cannot rot (an allowlist nobody prunes is a list of unchecked places).
 */
export function applyAllows(checkId, findings, dir, { allowable = [] } = {}) {
  const hatches = [];
  for (const rel of codeFiles(dir)) {
    const raw = readText(`${dir}/${rel}`);
    const lines = raw.split("\n");
    const code = stripComments(raw, rel.endsWith(".py") ? "py" : "js").split("\n");
    lines.forEach((line, i) => {
      // The marker must sit in a comment, not in code or a string: keep only the characters the lexer blanked.
      const comment = line.split("").map((ch, k) => (code[i]?.[k] !== ch ? ch : " ")).join("");
      for (const m of comment.matchAll(ALLOW)) if (m[1].startsWith(`${checkId}.`)) hatches.push({ rule: m[1], reason: m[2].trim(), file: rel, line: i + 1, used: false });
    });
  }
  const kept = findings.filter((f) => {
    const hatch = hatches.find((h) => h.rule === f.rule && h.file === f.file && (h.line === f.line || h.line === f.line - 1));
    if (!hatch || hatch.reason.length < 8 || !allowable.includes(f.rule)) return true;
    hatch.used = true;
    return false;
  });
  for (const h of hatches) {
    if (!allowable.includes(h.rule)) kept.push(finding(`${checkId}.allow-refused`, h.file, h.line, `${h.rule} cannot be allowed inline; fix the code`));
    else if (h.reason.length < 8) kept.push(finding(`${checkId}.allow-without-reason`, h.file, h.line, `${h.rule}-allow needs a reason of at least 8 characters`));
    else if (!h.used) kept.push(finding(`${checkId}.allow-stale`, h.file, h.line, `${h.rule}-allow suppresses nothing here any more; delete it`));
  }
  return kept;
}

// What a check may say about itself. Anything else, or a result that is not an object with an array of findings, is
// malformed: the engine reports it as status error, never as a pass (a check that cannot be read proved nothing).
export const DECLARED_STATUSES = Object.freeze(["pass", "fail", "error", "skipped", "partial", "offline", "not-applicable", "not-installed", "blocked"]);
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/**
 * Normalise what a check returned into { findings, scanned, status?, reason?, notes } with sorted findings, or
 * { malformed: <why> } when the result cannot be trusted. Only "warning" and "info" are non-failing severities: a
 * finding with no severity, "ERROR" or "critical" counts as an error.
 */
export function normalise(raw) {
  if (!isObject(raw)) return { malformed: "the result is not an object" };
  if (!Array.isArray(raw.findings)) return { malformed: "findings is not an array" };
  if (raw.findings.some((f) => !isObject(f))) return { malformed: "a finding is not an object" };
  if (raw.scanned !== undefined && !(typeof raw.scanned === "number" && Number.isFinite(raw.scanned) && raw.scanned >= 0)) return { malformed: "scanned is not a count" };
  if (raw.status !== undefined && !DECLARED_STATUSES.includes(raw.status)) return { malformed: "unknown status" };
  const findings = raw.findings.map((f) => ({
    rule: clean(f.rule ?? "unnamed"), file: clean(f.file ?? "."), line: Number.isInteger(f.line) && f.line >= 0 ? f.line : 0, message: clean(f.message ?? ""),
    severity: f.severity === "warning" || f.severity === "info" ? f.severity : "error",
  })).sort((a, b) => (a.file === b.file ? a.line - b.line || (a.rule < b.rule ? -1 : 1) : a.file < b.file ? -1 : 1));
  return { findings, scanned: raw.scanned ?? 0, status: raw.status, reason: typeof raw.reason === "string" ? clean(raw.reason) : undefined, notes: Array.isArray(raw.notes) ? raw.notes.map(clean) : [] };
}

/**
 * The status of one check result: malformed is error; any error finding wins over whatever the check declared
 * (a check cannot drop its own findings by calling itself skipped, not-applicable or partial); otherwise the declared
 * status, else pass. Returns { findings, scanned, status, reason?, notes }.
 */
export function judge(raw) {
  const r = normalise(raw);
  if (r.malformed) return { findings: [], scanned: 0, notes: [], status: "error", reason: `malformed result: ${r.malformed}` };
  const errors = r.findings.filter((f) => f.severity === "error").length;
  const status = errors > 0 ? (r.status === "error" ? "error" : "fail") : r.status && r.status !== "pass" ? r.status : "pass";
  return { ...r, status };
}

/** Text lines for one check result. */
export function resultLines(r) {
  const head = `${r.id} ${r.title}: ${r.status}${r.reason ? ` (${r.reason})` : ""}${r.findings.length ? `, ${r.findings.length} finding(s)` : ""}${r.scanned ? `, ${r.scanned} scanned` : ""}`;
  return [head, ...r.findings.map((f) => `  ${f.file}:${f.line}  ${f.rule}  ${f.message}${f.severity === "error" ? "" : ` [${f.severity}]`}`)];
}

/**
 * Make a check file runnable on its own: `node tools/gates/checks/C05.mjs <id|path> [--home H] [--json]`.
 * Exit 0 when the check passes or does not apply, 1 on findings of severity error, 2 usage, 4 environment.
 */
export async function checkMain(meta, importMetaUrl, argv = process.argv) {
  if (!argv[1] || pathToFileURL(argv[1]).href !== importMetaUrl) return;
  const spec = { name: meta.id, usage: `${meta.id} <id|path> [--home dir] [--json]`, summary: meta.title, positionals: { min: 1, max: 1, names: ["target"] }, flags: { home: { type: "string", doc: "Foundry home (default FOUNDRY_HOME or this checkout)" } } };
  try {
    const { positionals, flags } = parseArgs(argv.slice(2), spec);
    const out = createOutput({ stdout: process.stdout, stderr: process.stderr, json: Boolean(flags.json) });
    if (flags.help) { out.text(helpFor(spec)); return; }
    const { runOneCheck } = await import("../verify.mjs");
    const result = await runOneCheck(meta.id, positionals[0], { home: flags.home });
    out.respond(result, resultLines(result));
    process.exitCode = ["fail", "error"].includes(result.status) ? EXIT.verify : EXIT.ok;
  } catch (err) {
    const { lines, exit } = describe(err);
    process.stderr.write(`${lines.map(clean).join("\n")}\n`);
    process.exitCode = exit;
  }
}
