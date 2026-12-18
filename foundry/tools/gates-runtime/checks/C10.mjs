// C10 Copy-in proof: the module and its requires closure are copied into a scratch app through the real `foundry add`
// path (the real src/foundry/ layout, a Foundry home offering only the closure), then typechecked strictly and their
// travelling tests run there. An import that escapes the declared closure resolves inside Foundry, where every module
// sits side by side, and fails here, where only the closure was copied.
import { join } from "node:path";
import { finding } from "../../gates/index.mjs";
import { checkCli, codeOf, packagesBlock, withWork } from "../lib/common.mjs";
import { blocked, heavy, tail, toolBin } from "../lib/exec.mjs";
import { copyIn, strictTsconfig, tscDiagnostics } from "../lib/sandbox.mjs";
import { failures, runSuite, testFiles } from "../lib/tests.mjs";

export const meta = {
  id: "C10", title: "Copy-in proof (sandbox)", fast: false, heavy: true, timeoutSec: 1500, minScanned: 1,
  applies: (subject) => {
    if (subject.type !== "module") return "tooling units are not copied into apps";
    const c = codeOf(subject);
    return c.ts.length + c.js.length + c.py.length > 0 ? true : "no code to copy in";
  },
};

export async function check(subject, ctx) {
  const block = packagesBlock(ctx, subject);
  if (block) return blocked(block);
  return withWork(ctx, subject, "sandbox", (work) => {
    const box = copyIn(ctx.home, ctx, subject, work);
    if (!box.ok) return { findings: [finding("C10.add-failed", "module.json", 1, box.reason)], scanned: 0 };
    const findings = [];
    const notes = [`copied through foundry add: ${box.ids.join(", ")}`];
    let scanned = 0;
    const ts = box.ids.flatMap((id) => codeOf({ dir: join(box.dest, id) }).ts.map((f) => `${id}/${f}`));
    if (ts.length) {
      const tsc = toolBin(ctx.home, "tsc");
      if (!tsc) return blocked("typescript is not installed at the Foundry root (npm ci)");
      const cfg = strictTsconfig(ctx.home, box.app, box.ids.flatMap((id) => ["ts", "tsx", "mts", "cts"].map((e) => join(box.dest, id, `**/*.${e}`))));
      const r = heavy(ctx.home, [tsc, "-p", cfg, "--noEmit", "--pretty", "false"], { cwd: box.app, timeoutSec: 600 });
      if (r.timedOut) return { status: "error", reason: "tsc timed out in the sandbox", findings, scanned: ts.length };
      const diags = tscDiagnostics(r.stdout, box.dest);
      for (const d of diags) findings.push(finding("C10.typecheck", `sandbox:${d.file}`, d.line, `${d.code} ${d.message}`));
      if (r.status !== 0 && diags.length === 0) findings.push(finding("C10.typecheck", "sandbox", 0, `tsc exited ${r.status}: ${tail(r.stdout + r.stderr)}`));
      scanned += ts.length;
      notes.push(`sandbox typecheck: ${ts.length} file(s), ${diags.length} error(s)`);
    }
    for (const id of box.ids) {
      const root = join(box.dest, id);
      const files = testFiles(root);
      if (files.ts.length + files.mjs.length + files.py.length === 0) continue;
      const run = runSuite(ctx.home, { root, work, files, tag: `sb-${id}`, timeoutSec: 900, own: [join(ctx.modules.get(id).dir, "node_modules")] });
      if (!run.ran) { findings.push(finding("C10.tests-not-run", `sandbox:${id}/test`, 0, `the travelling tests did not run: ${run.reasons.join("; ").slice(0, 200)}`)); continue; }
      for (const f of failures(run.results)) findings.push(finding("C10.test-failed", `sandbox:${id}/${f.file}`, 0, `fails in the sandbox: ${f.fullName ?? f.title}`));
      for (const n of run.network) findings.push(finding("C10.network", `sandbox:${id}/test`, 0, `a test reached for the network (${n.via} to ${n.host})`));
      scanned += run.results.length;
      notes.push(`sandbox tests of ${id}: ${run.results.length}, ${failures(run.results).length} failed`);
    }
    return { findings, scanned, notes };
  });
}

await checkCli(meta, import.meta.url);
