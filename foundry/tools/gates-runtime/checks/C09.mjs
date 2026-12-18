// C09 Offline smoke: the module's usage example (manifest verify.smoke, else examples/usage.*) runs to completion
// within 20 seconds with every outbound socket refused (lib/no-network.mjs). TypeScript examples run through Vitest's
// module runner (extensionless imports, as in the module's tests); .mjs examples run on plain node. A refused attempt
// fails the check even when the example caught the error.
import { existsSync, readdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { finding } from "../../gates/index.mjs";
import { appliesToCode, checkCli, packagesBlock, withWork } from "../lib/common.mjs";
import { NO_NETWORK, blocked, heavy, tail } from "../lib/exec.mjs";
import { mirror } from "../lib/sandbox.mjs";
import { runVitest } from "../lib/tests.mjs";

export const LIMIT_MS = 20_000;

/** The smoke file of a subject (relative), or null when it declares none and has no examples/usage.*. */
export function smokeFile(subject) {
  const declared = subject.manifest?.verify?.smoke;
  if (typeof declared === "string" && declared !== "") return declared;
  const dir = join(subject.dir, "examples");
  const hit = existsSync(dir) ? readdirSync(dir).filter((f) => /^usage\.(?:ts|tsx|mts|mjs|js|py)$/.test(f)).sort()[0] : undefined;
  return hit ? `examples/${hit}` : null;
}

export const meta = {
  id: "C09", title: "Offline smoke", fast: false, heavy: true, timeoutSec: 600, minScanned: 1,
  applies: (subject) => (appliesToCode(subject) !== true ? appliesToCode(subject) : smokeFile(subject) ? true : "no examples/usage.* and no verify.smoke"),
};

const timing = (work) => { try { return JSON.parse(readFileSync(join(work, "smoke-timing.json"), "utf8")); } catch { return null; } };

export async function check(subject, ctx) {
  const rel = smokeFile(subject);
  if (rel.includes("..") || !existsSync(join(subject.dir, rel))) return { findings: [finding("C09.missing", "module.json", 1, `the smoke file ${rel} does not exist in the module`)], scanned: 0 };
  const block = packagesBlock(ctx, subject, { dev: false });
  if (block) return blocked(block);
  if (rel.endsWith(".py")) return blocked("Python smoke files are not run here: the network guard is a Node preload");
  return withWork(ctx, subject, "smoke", (work) => {
    const { root } = mirror(ctx.home, subject, work);
    const findings = [];
    let ms;
    let network;
    if (/\.m?js$/.test(rel)) {
      const report = join(work, "network.jsonl");
      const t0 = performance.now();
      const r = heavy(ctx.home, [process.execPath, "--require", NO_NETWORK, rel], { cwd: root, timeoutSec: LIMIT_MS / 1000 + 5, env: { TZ: "UTC", APP_ENV: "test", FOUNDRY_NO_NETWORK_REPORT: report } });
      ms = performance.now() - t0;
      network = existsSync(report) ? readFileSync(report, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
      if (r.timedOut) ms = Math.max(ms, LIMIT_MS + 1);
      else if (r.status !== 0) findings.push(finding("C09.failed", rel, 0, `the example exited ${r.status}: ${tail(r.stderr, 2)}`));
    } else {
      // A generated Vitest file imports the example: the import's own time is what counts toward the limit.
      const target = pathToFileURL(join(root, rel)).href;
      writeFileSync(join(work, "smoke.test.mjs"), [
        `import { test } from "vitest";`, `import { writeFileSync } from "node:fs";`,
        `test("offline smoke", async () => {`, `  const t0 = performance.now();`, `  await import(${JSON.stringify(target)});`,
        `  writeFileSync(${JSON.stringify(join(work, "smoke-timing.json"))}, JSON.stringify({ ms: performance.now() - t0 }));`, `}, ${LIMIT_MS + 5000});`, "",
      ].join("\n"));
      const run = runVitest(ctx.home, { root: work, work, files: ["smoke.test.mjs"], tag: "smoke", timeoutSec: 240, testTimeout: LIMIT_MS + 5000, own: [join(subject.dir, "node_modules")] });
      if (!run.ran) return blocked(run.reason ?? "the smoke runner did not run");
      network = run.network;
      const bad = run.results.filter((r) => r.status !== "passed");
      const late = run.timedOut || bad.some((r) => /timed out/i.test(r.message ?? ""));
      ms = timing(work)?.ms ?? (late ? LIMIT_MS + 1 : undefined);
      if (!late && (bad.length > 0 || run.results.length === 0)) findings.push(finding("C09.failed", rel, 0, "the example threw or rejected while running"));
    }
    if (ms > LIMIT_MS) findings.push(finding("C09.slow", rel, 0, `the example ran longer than ${LIMIT_MS / 1000} seconds`));
    for (const n of network) findings.push(finding("C09.network", rel, 0, `the example reached for the network (${n.via} to ${n.host}); a smoke runs offline`));
    return { findings, scanned: 1, notes: [`${rel}: ${ms === undefined ? "no timing" : `${Math.round(ms)} ms`}`] };
  });
}

await checkCli(meta, import.meta.url);
