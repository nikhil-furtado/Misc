// C12 Fail-closed: guard-scanners' fail-open rules. A secret read with a literal default, a dev bypass flag (auth
// disabled, a fixed OTP, a dummy login) outside the one bypass home named in arch-rules.json (devBypassHome), a
// NODE_ENV-only guard, a swallowed error, and Math.random in the layers arch-rules.json names (mathRandomLayers).
import { checkMain } from "../lib/findings.mjs";
import { scannersOf } from "../lib/context.mjs";

export const meta = { id: "C12", title: "Fail-closed", fast: true, minScanned: 1 };

export async function check(subject, ctx) {
  const s = await scannersOf(ctx);
  if (!s) return { status: "not-installed", reason: "guard-scanners is not present in this checkout (tools/scanners)", findings: [], scanned: 0 };
  const { devBypassHome, mathRandomLayers } = ctx.rules;
  const { findings, stats } = s.runScanners([s.failopenScanner], { root: subject.dir, layer: subject.layer, kind: subject.kind, moduleId: subject.id, devBypassHome });
  const kept = findings.filter((f) => f.rule !== "failopen.math-random" || mathRandomLayers.includes(subject.layer));
  return { findings: kept.map(({ rule, file, line, message, severity }) => ({ rule, file, line, message, severity })), scanned: stats.files, notes: [`bypass home: ${devBypassHome}`] };
}

await checkMain(meta, import.meta.url);
