// C14 Design lint (an adapter). Before the design-lint module exists in this checkout the check records
// `skipped: design-lint-absent` (the final kit re-run requires zero skips). Once it exists, the check uses its
// programmatic entry when it has one (src/index.mjs exporting lintTree(dir, {layer, kind}) -> {findings}) and
// otherwise applies its rules.json, read as {rules: [{id, pattern, flags?, ext?: [".tsx"], message?, severity?, layers?}]}.
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { isDir, isFile, readJson, walk } from "../../cli/src/index.mjs";
import { checkMain, finding } from "../lib/findings.mjs";
import { isTestFile, readText, stripComments } from "../lib/source.mjs";

export const meta = { id: "C14", title: "Design lint", fast: true, minScanned: 1, applies: (s) => (["ui", "design", "template"].includes(s.layer) ? true : `layer ${s.layer} is not linted for design`) };
const LINTED = /\.(?:tsx|jsx|ts|js|mjs|css|html|astro|svelte|vue)$/;

/** Validate the rules.json contract; returns the compiled rules or a reason string. */
export function compileRules(doc) {
  if (!doc || !Array.isArray(doc.rules)) return "rules.json has no rules array";
  const out = [];
  for (const r of doc.rules) {
    if (typeof r?.id !== "string" || typeof r.pattern !== "string") return "every rule needs an id and a pattern";
    let re;
    try { re = new RegExp(r.pattern, `${(r.flags ?? "").replace(/[gy]/g, "")}g`); } catch { return `rule ${r.id.slice(0, 60)} has an invalid pattern`; }
    out.push({ id: r.id, re, ext: Array.isArray(r.ext) ? r.ext : null, message: r.message ?? r.id, severity: r.severity === "warning" ? "warning" : "error", layers: Array.isArray(r.layers) ? r.layers : null });
  }
  return out;
}

export async function check(subject, ctx) {
  const home = join(ctx.home, "modules", "design-lint");
  if (!isDir(home)) return { status: "skipped", reason: "design-lint-absent", findings: [], scanned: 0 };
  const files = walk(subject.dir).filter((f) => LINTED.test(f) && !isTestFile(f));
  const api = join(home, "src", "index.mjs");
  if (isFile(api)) {
    const mod = await import(pathToFileURL(api).href);
    if (typeof mod.lintTree === "function") {
      const r = await mod.lintTree(subject.dir, { layer: subject.layer, kind: subject.kind });
      // A broken design-lint must never read as a clean lint: anything but {findings: [objects]} is an error.
      if (!r || typeof r !== "object" || !Array.isArray(r.findings) || r.findings.some((f) => !f || typeof f !== "object")) {
        return { status: "error", reason: "design-lint lintTree returned a malformed result", findings: [], scanned: 0 };
      }
      return { findings: r.findings.map((f) => finding(f.rule, f.file, f.line, f.message ?? f.rule, f.severity === "warning" ? "warning" : "error")), scanned: files.length };
    }
  }
  if (!isFile(join(home, "rules.json"))) return { status: "error", reason: "design-lint has neither lintTree() nor rules.json", findings: [], scanned: 0 };
  const rules = compileRules(readJson(join(home, "rules.json")));
  if (typeof rules === "string") return { status: "error", reason: rules, findings: [], scanned: 0 };
  const out = [];
  for (const rel of files) {
    const code = /\.(?:css|html)$/.test(rel) ? readText(join(subject.dir, rel)) : stripComments(readText(join(subject.dir, rel)), "js");
    const lines = code.split("\n");
    for (const r of rules) {
      if ((r.ext && !r.ext.some((e) => rel.endsWith(e))) || (r.layers && !r.layers.includes(subject.layer))) continue;
      lines.forEach((l, i) => { r.re.lastIndex = 0; if (r.re.test(l)) out.push(finding(r.id, rel, i + 1, r.message, r.severity)); });
    }
  }
  return { findings: out, scanned: files.length };
}

await checkMain(meta, import.meta.url);
