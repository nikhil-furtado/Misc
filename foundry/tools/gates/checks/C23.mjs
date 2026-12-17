// C23 Dependencies and licences: every npm, npm_dev and pip package is in pins.json (the manifest writes "pin",
// never a version); no open PINS-REQUEST.json; no version range in a package.json or requirements file; every
// licence is on the allowlist of arch-rules.json (from the pins resolution evidence, else the installed package);
// no deprecated pin. A tooling unit is held to the same rules for the packages its code imports.
import { builtinModules } from "node:module";
import { join } from "node:path";
import { isFile, pinned, readJsonIf, walk } from "../../cli/src/index.mjs";
import { checkMain, finding, lineOf } from "../lib/findings.mjs";
import { codeFiles, importsOf, isTestFile, readText } from "../lib/source.mjs";

export const meta = { id: "C23", title: "Dependencies and licences", fast: true };
const RANGE = /^(?:[\^~<>=*]|.*(?:\s-\s|\|\||\bx\b|\.x$|\.\*$)|latest$|next$)/;
const packageOf = (spec) => (spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0]);

/**
 * Does an owner exception cover this package? Only one that names the ecosystem, the package and the exact licence it
 * was accepted under, and gives a reason; an exception missing any of them covers nothing.
 */
const exceptionCovers = (e, expr, name, eco) => e?.ecosystem === eco && e.package === name && typeof e.licence === "string" && e.licence !== "" && e.licence === expr
  && typeof e.reason === "string" && e.reason.trim() !== "";

/** Is an SPDX expression allowed by the allowlist (OR: any side; AND: every side; BSD-* matches BSD), or by an exception for (eco, name)? */
export function licenceAllowed(expr, allow, exceptions = [], name = "", eco = "npm") {
  if ((exceptions ?? []).some((e) => exceptionCovers(e, expr, name, eco))) return true;
  if (typeof expr !== "string" || expr.trim() === "") return false;
  const ok = (id) => allow.includes(id) || (id.startsWith("BSD-") && allow.includes("BSD"));
  const atoms = (s) => s.replace(/[()]/g, " ").trim();
  return expr.split(/\s+OR\s+/).some((alt) => atoms(alt).split(/\s+AND\s+/).every((id) => ok(id.trim())));
}

function licenceFinding(ctx, eco, name, file, line) {
  const ev = ctx.pinsEvidence?.[eco]?.[name];
  if (ev?.deprecated) return finding("C23.deprecated", file, line, `${name} is pinned to a deprecated release`);
  const pkg = eco === "npm" ? readJsonIf(join(ctx.home, "node_modules", name, "package.json"), ctx.home) : null;
  const installed = typeof pkg?.license === "string" ? pkg.license : null;
  // An owner exception (arch-rules.json licenceExceptions) names the ecosystem, the package, the licence it was accepted
  // under and a reason; it
  // holds only while the recorded licence (evidence first, else the installed package) is still that one.
  const recorded = typeof ev?.licence === "string" ? ev.licence : installed;
  if (recorded && licenceAllowed(recorded, [], ctx.rules.licenceExceptions, name, eco)) return null;
  if (ev && ev.licence_ok === false) return finding("C23.licence", file, line, `${name} has a licence outside the allowlist`);
  if (ev?.licence_ok) return null;
  const lic = installed;
  if (lic && licenceAllowed(lic, ctx.rules.licenceAllowlist, ctx.rules.licenceExceptions, name, eco)) return null;
  if (lic) return finding("C23.licence", file, line, `${name} has a licence outside the allowlist`);
  return finding("C23.licence-unknown", file, line, `the licence of ${name} is not recorded in the pins evidence`, "warning");
}

export function check(subject, ctx) {
  const out = [];
  let scanned = 0;
  const m = subject.manifest;
  const manifestText = isFile(join(subject.dir, "module.json")) ? readText(join(subject.dir, "module.json")) : "";
  const want = [];
  for (const [field, eco] of [["npm", "npm"], ["npm_dev", "npm"], ["pip", "pip"]]) {
    for (const [name, v] of Object.entries(m[field] ?? {})) want.push({ eco, name, field, versioned: v !== "pin", file: "module.json", line: lineOf(manifestText, `"${name}"`) });
  }
  if (subject.type === "unit") {
    const seen = new Set();
    for (const rel of codeFiles(subject.dir).filter((f) => /\.m?[jt]sx?$/.test(f))) {
      for (const i of importsOf(readText(join(subject.dir, rel)))) {
        if (/^(?:\.|\/|node:|[@~]\/)/.test(i.spec) || builtinModules.includes(i.spec) || seen.has(packageOf(i.spec))) continue;
        seen.add(packageOf(i.spec));
        want.push({ eco: "npm", name: packageOf(i.spec), field: isTestFile(rel) ? "npm_dev" : "npm", versioned: false, file: rel, line: i.line });
      }
    }
  }
  for (const w of want) {
    scanned += 1;
    if (w.versioned) out.push(finding("C23.version-in-manifest", w.file, w.line, `${w.name} carries a version in ${w.field}; write "pin" (versions live in pins.json)`));
    if (pinned(ctx.pins[w.eco], w.name) === undefined) out.push(finding("C23.unpinned", w.file, w.line, `${w.name} is not in pins.json (${w.eco}); file a PINS-REQUEST`));
    else { const l = licenceFinding(ctx, w.eco, w.name, w.file, w.line); if (l) out.push(l); }
  }
  if (isFile(join(subject.dir, "PINS-REQUEST.json"))) out.push(finding("C23.pins-request-open", "PINS-REQUEST.json", 1, "a pins request is still open; it must be merged into pins.json before verification"));
  for (const rel of walk(subject.dir).filter((f) => /(?:^|\/)package\.json$/.test(f) && !isTestFile(f))) {
    scanned += 1;
    const text = readText(join(subject.dir, rel));
    let pkg;
    try { pkg = JSON.parse(text); } catch { out.push(finding("C23.package-json", rel, 1, "package.json is not valid JSON")); continue; }
    for (const field of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
      for (const [name, v] of Object.entries(pkg[field] ?? {})) {
        if (typeof v !== "string" || RANGE.test(v.trim())) out.push(finding("C23.range", rel, lineOf(text, `"${name}"`), `${name} is a range; write the exact pinned version`));
        else if (pinned(ctx.pins.npm, name) !== undefined && pinned(ctx.pins.npm, name) !== v.trim() && field !== "peerDependencies") out.push(finding("C23.pin-mismatch", rel, lineOf(text, `"${name}"`), `${name} differs from pins.json`));
      }
    }
  }
  for (const rel of walk(subject.dir).filter((f) => /(?:^|\/)requirements[^/]*\.txt$/.test(f) && !isTestFile(f))) {
    scanned += 1;
    readText(join(subject.dir, rel)).split("\n").forEach((l, i) => {
      const t = l.replace(/#.*/, "").trim();
      if (t && !t.startsWith("-") && !/^[A-Za-z0-9_.[\]-]+==[^=<>~!*,]+$/.test(t)) out.push(finding("C23.range", rel, i + 1, "a requirement without an exact == version"));
    });
  }
  return { findings: out, scanned, notes: scanned === 0 ? ["no dependencies"] : [] };
}

await checkMain(meta, import.meta.url);
