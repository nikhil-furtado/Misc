// C07 Typecheck: `tsc --noEmit` over the module's TypeScript (src, tests, examples, specimens) with the strict flags
// forced (strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes), on a mirror so the module is never written;
// an explicit `any`, `@ts-ignore` or a reasonless `@ts-expect-error` / `# type: ignore` is a finding of its own.
// Python modules are parsed; no Python type checker is pinned, so that leg is reported partial, never passed.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { finding, stripComments } from "../../gates/index.mjs";
import { appliesToCode, checkCli, codeOf, withWork } from "../lib/common.mjs";
import { blocked, heavy, tail, toolBin } from "../lib/exec.mjs";
import { mirror, strictTsconfig, tscDiagnostics } from "../lib/sandbox.mjs";

export const meta = {
  id: "C07", title: "Typecheck", fast: false, heavy: true, rerunOnFail: false, timeoutSec: 900, minScanned: 1,
  applies: (subject) => { const c = codeOf(subject); return appliesToCode(subject) === true && c.ts.length + c.py.length > 0 ? true : "no TypeScript or Python source"; },
};

// An explicit any in a type position: `: any`, `as any`, `<any>`, `any[]`, `Array<any>`, `| any`. A comment `any:`
// with a reason of 8+ characters on the same line or the line above explains it.
const ANY = /(?::\s*any\b|\bas\s+any\b|<\s*any\s*[,>]|\bany\s*\[\]|[|&]\s*any\b|,\s*any\s*>)/g;
const EXPLAINED = /\bany:\s*\S.{7,}/;

/** Unexplained escapes from the type system in one file's text. */
export function escapes(rel, text) {
  const out = [];
  const lines = text.split("\n");
  const explained = (i) => EXPLAINED.test(lines[i] ?? "") || EXPLAINED.test(lines[i - 1] ?? "");
  if (rel.endsWith(".py")) {
    lines.forEach((l, i) => { if (/#\s*type:\s*ignore(?!\[[^\]]+\]\s*#\s*\S.{7,})/.test(l)) out.push(finding("C07.type-ignore", rel, i + 1, "# type: ignore needs an error code and a reason (# type: ignore[code]  # why)")); });
    return out;
  }
  lines.forEach((l, i) => {
    if (/@ts-ignore\b/.test(l)) out.push(finding("C07.ts-ignore", rel, i + 1, "@ts-ignore hides every error on the next line; fix the type or use a reasoned @ts-expect-error"));
    const m = /@ts-expect-error\b(.*)$/.exec(l);
    if (m && m[1].replace(/^[\s:-]+/, "").length < 8) out.push(finding("C07.ts-expect-error-reason", rel, i + 1, "@ts-expect-error needs a reason of at least 8 characters after it"));
  });
  const code = stripComments(text, "js", { strings: true }).split("\n");
  code.forEach((l, i) => { if (l.match(ANY) && !explained(i)) out.push(finding("C07.any", rel, i + 1, "an explicit any; type it, or explain it with an `any: <reason>` comment")); });
  return out;
}

export async function check(subject, ctx) {
  const { ts, py } = codeOf(subject);
  const findings = [];
  const notes = [];
  for (const rel of [...ts, ...py]) findings.push(...escapes(rel, readFileSync(join(subject.dir, rel), "utf8")));
  let status;
  if (ts.length) {
    const tsc = toolBin(ctx.home, "tsc");
    if (!tsc) return blocked("typescript is not installed at the Foundry root (npm ci)");
    const r = await withWork(ctx, subject, "tsc", (work) => {
      const { root } = mirror(ctx.home, subject, work);
      const cfg = strictTsconfig(ctx.home, work, ["**/*.ts", "**/*.tsx", "**/*.mts", "**/*.cts"].map((g) => join(root, g)));
      const run = heavy(ctx.home, [tsc, "-p", cfg, "--noEmit", "--pretty", "false"], { cwd: root, timeoutSec: 600 });
      return { run, diags: tscDiagnostics(run.stdout, root) };
    });
    if (r.run.timedOut) return { status: "error", reason: "tsc timed out after 600s", findings, scanned: ts.length };
    for (const d of r.diags) findings.push(finding("C07.tsc", d.file, d.line, `${d.code} ${d.message}`));
    if (r.run.status !== 0 && r.diags.length === 0) findings.push(finding("C07.tsc-failed", ".", 0, `tsc exited ${r.run.status} without diagnostics: ${tail(r.run.stdout + r.run.stderr)}`));
    notes.push(`tsc strict over ${ts.length} TypeScript file(s): ${r.diags.length} error(s)`);
  }
  if (py.length) {
    // A parse of every file (nothing written: no bytecode cache in the module).
    const r = heavy(ctx.home, ["python3", "-I", "-c", "import ast,sys\nfor f in sys.argv[1:]: ast.parse(open(f, encoding='utf-8').read(), f)", ...py], { cwd: subject.dir, timeoutSec: 300 });
    if (r.status !== 0) findings.push(finding("C07.py-syntax", ".", 0, `a Python file does not parse: ${tail(r.stderr, 1)}`));
    status = "partial";
    notes.push("Python: parsed only; no Python type checker is pinned, so the public-surface type leg did not run");
  }
  return { findings, scanned: ts.length + py.length, notes, ...(status ? { status, reason: "the Python type leg did not run (no pinned type checker)" } : {}) };
}

await checkCli(meta, import.meta.url);
