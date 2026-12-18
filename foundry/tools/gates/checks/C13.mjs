// C13 Copy-set hygiene: what `foundry add` would copy (every file but PROVENANCE.md, PINS-REQUEST.json and the
// manifest's exclusions) names no repository, product, client, person or real host, holds no build output or
// dependency directory, no to-do without an issue id and no console output in library code. guard-scanners'
// scanCopySet does the work; secrets, personal data and fail-open findings belong to C11 and C12 and are dropped here.
// One exception to its dependency-directory rule: `foundry pins install <id>` puts a module's pinned test packages in
// modules/<id>/node_modules. add never copies a node_modules directory (tools/cli copySet walks past it), so one that
// git ignores and that holds no tracked file is an install, not part of the module; a committed or un-ignored one (or
// any outside a git checkout, where nothing can be told) stays a finding. The rule is lib/install.mjs; the verify key
// records its answer for every node_modules of the subject, so --changed notices a `git add -f` or an edited .gitignore.
import { checkMain } from "../lib/findings.mjs";
import { scannersOf } from "../lib/context.mjs";
import { ignoredInstall } from "../lib/install.mjs";

export { ignoredInstall };

export const meta = { id: "C13", title: "Copy-set hygiene", fast: true, minScanned: 1 };
const MINE = /^(?:brand|copyset|hygiene|scan)\./;

export async function check(subject, ctx) {
  const s = await scannersOf(ctx);
  if (!s) return { status: "not-installed", reason: "guard-scanners is not present in this checkout (tools/scanners)", findings: [], scanned: 0 };
  const opts = { layer: subject.layer, kind: subject.type === "unit" ? "tool" : subject.kind, moduleId: subject.id };
  if (ctx.opts?.denylist !== undefined) opts.denylist = ctx.opts.denylist;
  let r;
  try { r = s.scanCopySet(subject.dir, opts); } catch (err) {
    return { status: "error", reason: `copy-set scan refused: ${err?.name === "ScannerError" ? err.message : "scanner error"}`, findings: [], scanned: 0 };
  }
  const kept = r.findings.filter((f) => MINE.test(f.rule) && !(f.rule === "copyset.dependency-dir" && ignoredInstall(subject.dir, f.file)));
  return { findings: kept.map(({ rule, file, line, message, severity }) => ({ rule, file, line, message, severity })), scanned: r.summary.files };
}

await checkMain(meta, import.meta.url);
