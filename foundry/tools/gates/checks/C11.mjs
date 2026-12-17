// C11 Secrets and personal data: guard-scanners' secret and personal-data scanners over the whole directory (the
// provenance file included: a key or an address is never fine anywhere). Findings carry rule, file and line only.
import { checkMain } from "../lib/findings.mjs";
import { scannersOf } from "../lib/context.mjs";

export const meta = { id: "C11", title: "Secrets and personal data", fast: true, minScanned: 1 };

export async function check(subject, ctx) {
  const s = await scannersOf(ctx);
  if (!s) return { status: "not-installed", reason: "guard-scanners is not present in this checkout (tools/scanners)", findings: [], scanned: 0 };
  const { findings, stats } = s.runScanners([s.secretsScanner, s.piiScanner], { root: subject.dir, layer: subject.layer, kind: subject.kind, moduleId: subject.id });
  return { findings: findings.map(({ rule, file, line, message, severity }) => ({ rule, file, line, message, severity })), scanned: stats.files };
}

await checkMain(meta, import.meta.url);
