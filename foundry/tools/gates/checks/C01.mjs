// C01 Manifest schema: the manifest validates against tools/schema/module.schema.json; capabilities are in the
// closed vocabulary; requires and provides name known ids (not aliases) at the right api major; requires stay inside
// the unit's plan closure. A tooling unit's lessons.json is held to the manifest `lessons` shape.
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { formatErrors, loadCapabilities, resolveAlias, validateDocument } from "../../schema/src/index.mjs";
import { isFile } from "../../cli/src/index.mjs";
import { checkMain, finding, lineOf } from "../lib/findings.mjs";
import { planClosure, splitRef } from "../lib/context.mjs";

export const meta = { id: "C01", title: "Manifest schema", fast: true, minScanned: 1 };

const pointerKey = (path) => String(path ?? "").split("/").filter(Boolean).find((seg) => !/^\d+$/.test(seg)) ?? "";

function schemaFindings(doc, file, text, keep = () => true) {
  const { valid, errors } = validateDocument("module", doc);
  if (valid) return [];
  const lines = formatErrors(errors);
  return errors.map((e, i) => ({ e, line: lines[i] })).filter(({ e }) => keep(e.path ?? "")).map(({ e, line }) => finding("C01.schema", file, lineOf(text, `"${pointerKey(e.path)}"`), line ?? `${e.path} ${e.keyword}`));
}

function unitCheck(subject) {
  const file = "lessons.json";
  if (subject.manifestError) return { findings: [finding("C01.lessons-json", file, 1, subject.manifestError)], scanned: 1 };
  if (!subject.lessonsDoc) return { findings: [], scanned: 1, notes: ["no lessons.json (C02 reports it)"] };
  const text = readFileSync(join(subject.dir, file), "utf8");
  const findings = [];
  if (!Array.isArray(subject.lessonsDoc.lessons)) findings.push(finding("C01.lessons-json", file, 1, "lessons.json must hold a lessons array"));
  // The unit has no module.json: a minimal valid manifest carries its lessons through the module schema.
  const probe = { id: subject.id, title: "unit", summary: "unit", version: "0.1.0", api: 1, layer: "tooling", kind: "tool", track: "node", tier: "A", cut: "core", install: "managed", status: "draft", requires: [], exports: { ".": "src/index.mjs" }, size_budget: { src_lines: 2500 }, lessons: subject.lessons, discover: { capabilities: [], keywords: ["unit"], when_to_use: "unit", not_for: [] } };
  findings.push(...schemaFindings(probe, file, text, (path) => path.startsWith("/lessons")));
  for (const l of subject.lessons) if (typeof l?.id === "string" && !l.id.startsWith(`INV-${subject.id}-`)) findings.push(finding("C01.lesson-id", file, lineOf(text, l.id), `lesson ${l.id} must be named INV-${subject.id}-<n>`));
  return { findings, scanned: 1 + subject.lessons.length };
}

export function check(subject, ctx) {
  if (subject.type === "unit") return unitCheck(subject);
  const file = "module.json";
  if (!subject.manifest) return { findings: [finding("C01.manifest-json", file, 1, subject.manifestError ?? "module.json missing")], scanned: 1 };
  const m = subject.manifest;
  const text = isFile(join(subject.dir, file)) ? readFileSync(join(subject.dir, file), "utf8") : "";
  const findings = schemaFindings(m, file, text);
  if (m.id !== subject.id) findings.push(finding("C01.id-mismatch", file, lineOf(text, '"id"'), `id "${String(m.id).slice(0, 60)}" differs from the directory name ${subject.id}`));
  const caps = loadCapabilities();
  for (const cap of [...(m.provides ?? []), ...(m.exclusive ?? []), ...(m.discover?.capabilities ?? [])]) {
    if (typeof cap === "string" && !Object.hasOwn(caps, cap)) findings.push(finding("C01.capability-unknown", file, lineOf(text, `"${cap}"`), `capability ${cap} is not in tools/schema/capabilities.json`));
  }
  for (const cap of m.exclusive ?? []) if (!(m.provides ?? []).includes(cap)) findings.push(finding("C01.exclusive-not-provided", file, lineOf(text, `"${cap}"`), `exclusive capability ${cap} is not in provides`));
  const allowed = subject.unit ? planClosure(ctx, subject.id) : null;
  for (const [field, refs] of [["requires", m.requires ?? []], ["optional", m.optional ?? []]]) {
    for (const ref of refs) {
      if (typeof ref !== "string") continue;
      const { id, api } = splitRef(ref);
      const line = lineOf(text, `"${ref}"`);
      const target = ctx.modules.get(id);
      const planned = ctx.plan.get(id)?.dest === `modules/${id}`;
      if (!target && !planned) {
        const alias = resolveAlias(id);
        findings.push(alias ? finding("C01.requires-alias", file, line, `${field} names alias ${id}; name ${alias.ids.join(" or ")} instead`) : finding("C01.requires-unknown", file, line, `${field} names ${id}, which is neither a module nor a planned module`));
        continue;
      }
      if (target && target.manifest.api !== api) findings.push(finding("C01.requires-api", file, line, `${field} wants ${id}@${api} but ${id} is api ${target.manifest.api}`));
      if (field === "requires" && allowed && !allowed.has(id)) findings.push(finding("C01.requires-outside-plan", file, line, `${id} is outside the plan closure of ${subject.id} (BUILD-PLAN.json depends_on)`));
    }
  }
  if (!subject.unit) findings.push(finding("C01.no-plan-unit", file, 1, `${subject.id} has no BUILD-PLAN.json unit; the plan-closure rule was not checked`, "warning"));
  return { findings, scanned: 1 + (m.requires?.length ?? 0) + (m.provides?.length ?? 0) };
}

await checkMain(meta, import.meta.url);
