// What every runtime check shares: the command line of a check file, the code files of a subject, and a scratch
// directory that is removed whatever happens.
import { pathToFileURL } from "node:url";
import { EXIT, clean, createOutput, describe, helpFor, parseArgs, walk } from "../../cli/src/index.mjs";
import { runOneCheck } from "../../gates/index.mjs";
import { join } from "node:path";
import { extraNodePaths, missingPackages, workDir } from "./exec.mjs";
import { closureOf } from "./sandbox.mjs";

const FIXTURE = /(?:^|\/)(?:node_modules|fixtures)\//;

/** Code files of a subject by language: { ts, js, py } (relative; test fixtures and installs left out). */
export function codeOf(subject) {
  const files = walk(subject.dir).filter((f) => !FIXTURE.test(f));
  return { ts: files.filter((f) => /\.(?:ts|tsx|mts|cts)$/.test(f)), js: files.filter((f) => /\.(?:mjs|js|cjs)$/.test(f)), py: files.filter((f) => /\.py$/.test(f)) };
}

/** Does the subject hold code a runtime check can execute? (applies() helper: true or the reason it does not apply) */
export function appliesToCode(subject) {
  const c = codeOf(subject);
  return c.ts.length + c.js.length + c.py.length > 0 ? true : "no TypeScript, JavaScript or Python code";
}

/**
 * Packages the subject and its requires closure declare (npm, and npm_dev with dev) that cannot be resolved from the
 * subject, its own install or FOUNDRY_VERIFY_NODE_PATH. A check that would run code is blocked while any is missing.
 */
export function missingDeclared(ctx, subject, { dev = true } = {}) {
  const ids = subject.type === "module" ? closureOf(ctx, subject.id) : [];
  const manifests = [subject.manifest, ...ids.slice(1).map((id) => ctx.modules.get(id)?.manifest)].filter(Boolean);
  const names = [...new Set(manifests.flatMap((m) => [...Object.keys(m.npm ?? {}), ...(dev ? Object.keys(m.npm_dev ?? {}) : [])]))].sort();
  return missingPackages(subject.dir, names, [join(subject.dir, "node_modules"), ...extraNodePaths()]);
}

/** The blocked reason for missing packages, or null when every declared package resolves. */
export function packagesBlock(ctx, subject, opts) {
  const missing = missingDeclared(ctx, subject, opts);
  return missing.length ? `declared packages are not installed: ${missing.join(", ")} (foundry pins install ${subject.id}, or FOUNDRY_VERIFY_NODE_PATH)` : null;
}

/** Run fn(dir) in a fresh <home>/.verify/sandbox directory that is always removed afterwards. */
export async function withWork(ctx, subject, tag, fn) {
  const w = workDir(ctx.home, subject.id, tag);
  try { return await fn(w.dir); } finally { w.cleanup(); }
}

const line = (r) => `${r.id ?? ""} ${r.title ?? ""}: ${r.status}${r.reason ? ` (${r.reason})` : ""}${r.findings?.length ? `, ${r.findings.length} finding(s)` : ""}${r.scanned ? `, ${r.scanned} scanned` : ""}`;

/**
 * `node tools/gates-runtime/checks/Cnn.mjs <id|path> [--home dir] [--json]`: run one check through the engine and
 * print each finding as file:line rule message, then the summary; --json prints the result object. Exit 0 pass or
 * not applicable, 1 fail or error, 4 when the check could not run here (blocked, skipped, not installed).
 */
export async function checkCli(meta, importMetaUrl, argv = process.argv) {
  if (!argv[1] || pathToFileURL(argv[1]).href !== importMetaUrl) return;
  const spec = { name: meta.id, usage: `${meta.id} <id|path> [--home dir] [--json]`, summary: meta.title, positionals: { min: 1, max: 1, names: ["target"] }, flags: { home: { type: "string", doc: "Foundry home (default FOUNDRY_HOME or this checkout)" } } };
  try {
    const { positionals, flags } = parseArgs(argv.slice(2), spec);
    const out = createOutput({ stdout: process.stdout, stderr: process.stderr, json: Boolean(flags.json) });
    if (flags.help) { out.text(helpFor(spec)); return; }
    const r = await runOneCheck(meta.id, positionals[0], { home: flags.home });
    const notes = (r.notes ?? []).map((n) => `  note: ${n}`);
    out.respond(r, [...r.findings.map((f) => `${f.file}:${f.line}  ${f.rule}  ${f.message}${f.severity === "error" ? "" : ` [${f.severity}]`}`), ...notes, line({ ...r, title: meta.title })]);
    process.exitCode = ["fail", "error"].includes(r.status) ? EXIT.verify : ["blocked", "skipped", "not-installed"].includes(r.status) ? EXIT.environment : EXIT.ok;
  } catch (err) {
    const { lines, exit } = describe(err);
    process.stderr.write(`${lines.map(clean).join("\n")}\n`);
    process.exitCode = exit;
  }
}
