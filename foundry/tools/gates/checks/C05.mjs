// C05 Import graph (FRAMEWORK-SPEC 4.4, G8 static half): every import shape of every code file, comments blanked.
// A module imports only modules of its requires closure, only through their declared exports, only along the layer
// directions; the pure entry graph carries no framework surface its column forbids; no app code (@/...), no cycle,
// no undeclared package. A tooling unit may reach only the units of its plan closure.
import { builtinModules } from "node:module";
import { join, relative, resolve, sep } from "node:path";
import { readJsonIf } from "../../cli/src/index.mjs";
import { applyAllows, checkMain, finding } from "../lib/findings.mjs";
import { codeFiles, importsOf, isTestFile, readText, resolveRelative } from "../lib/source.mjs";
import { homeRel, moduleClosure, planClosure, unitOwning } from "../lib/context.mjs";

export const meta = { id: "C05", title: "Import graph", fast: true, minScanned: 1, applies: (s) => (codeFiles(s.dir).length > 0 || ["lib", "ui", "electron", "tool", "py"].includes(s.kind) ? true : "no code files") };

const BUILTIN = new Set(builtinModules.map((b) => b.replace(/^node:/, "")));
const pkgName = (spec) => (spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0]);
const isBuiltin = (spec) => spec.startsWith("node:") || BUILTIN.has(spec) || BUILTIN.has(spec.split("/")[0]);
const noExt = (p) => p.replace(/\.(?:d\.)?(?:ts|tsx|mts|cts|mjs|js|jsx|cjs)$/, "").replace(/\/index$/, "");
const kindOf = (rel) => (rel.endsWith(".py") ? "py" : "js");
const inside = (abs, dir) => resolve(abs).startsWith(resolve(dir) + sep);

/** Files reachable from the given roots through relative value imports inside the module. */
function reachable(dir, roots) {
  const seen = new Set();
  const queue = roots.filter(Boolean);
  while (queue.length > 0) {
    const rel = queue.shift();
    if (seen.has(rel)) continue;
    seen.add(rel);
    let text;
    try { text = readText(join(dir, rel)); } catch { continue; }
    for (const imp of importsOf(text, kindOf(rel))) {
      if (!imp.spec.startsWith(".") || imp.typeOnly) continue;
      const abs = resolveRelative(join(dir, rel), imp.spec);
      if (inside(abs, dir)) queue.push(relative(dir, abs).split(sep).join("/"));
    }
  }
  return seen;
}

function columnOf(subject, layers) {
  const [name, col] = Object.entries(layers.columns).find(([, c]) => (c.kinds ?? []).includes(subject.kind)) ?? Object.entries(layers.columns).find(([, c]) => c.layers.includes(subject.layer)) ?? [];
  return name ? { name, ...col } : null;
}

function moduleImport(ctx, subject, rel, imp, role, out) {
  const m = subject.manifest;
  const layers = ctx.layers;
  const at = (rule, message, severity) => out.push(finding(rule, rel, imp.line, message, severity));
  const test = role === "test";
  if (layers.appCodePrefixes.some((p) => imp.spec.startsWith(p))) return at("C05.app-import", `import of app code "${imp.spec.slice(0, 60)}": a module never imports its host app`);
  if (imp.spec.startsWith(".")) {
    const abs = resolveRelative(join(subject.dir, rel), imp.spec);
    if (inside(abs, subject.dir)) return undefined;
    if (!inside(abs, subject.root)) return at("C05.outside-tree", `"${imp.spec.slice(0, 60)}" leaves the module tree`);
    const [target, ...rest] = relative(subject.root, abs).split(sep);
    const entry = ctx.modules.get(target);
    if (!entry) return at("C05.unknown-module", `"${imp.spec.slice(0, 60)}" reaches ${target}, which is not a module`);
    if (!moduleClosure(ctx, subject.id).includes(target)) return at("C05.outside-closure", `${target} is imported but is not in the requires closure of ${subject.id}`);
    const declared = Object.values(entry.manifest.exports ?? {}).map((f) => noExt(String(f)));
    if (!declared.includes(noExt(rest.join("/")))) at("C05.deep-import", `"${imp.spec.slice(0, 60)}" is not a declared export of ${target}`);
    if (moduleClosure(ctx, target).includes(subject.id)) at("C05.cycle", `${subject.id} and ${target} require each other`);
    if (test) return undefined;
    const allowed = layers.direction[m.layer] ?? [];
    const tl = entry.manifest.layer;
    if (layers.neverImported.includes(tl)) at("C05.layer", `${target} is a ${tl}; nothing imports a ${tl}`);
    else if (!allowed.includes("*") && !allowed.includes(tl)) at("C05.layer", `a ${m.layer} module may not import ${target} (${tl})`);
    else if (layers.runtimeNeverImports.includes(tl) && !["tooling", "process", "template"].includes(m.layer)) at("C05.layer", `runtime code never imports a ${tl} module (${target})`);
    const col = columnOf(subject, layers);
    if (role === "pure" && col && !col.platformValueImportsInPure && tl === "platform" && !imp.typeOnly) at("C05.platform-value-in-pure", `the pure entry graph imports ${target} (platform) by value; use import type, or move it to a glue entry`);
    return undefined;
  }
  if (isBuiltin(imp.spec)) {
    const base = imp.spec.replace(/^node:/, "");
    if (!test && m.layer === "foundation" && layers.foundationBannedBuiltins.includes(base)) at("C05.foundation-io", `foundation code imports node:${base}; foundation is pure (no I/O)`);
    return undefined;
  }
  if (subject.kind === "py" || rel.endsWith(".py")) return pyImport(ctx, subject, rel, imp, at);
  const pkg = pkgName(imp.spec);
  const col = columnOf(subject, layers);
  if (role === "pure" && col && !imp.typeOnly && col.pureBannedPackages.includes(pkg)) at("C05.framework-in-pure", `${pkg} in the pure entry graph of a ${col.name} module; framework glue lives in server.ts, client.ts or next.ts`);
  const declared = new Set([...Object.keys(m.npm ?? {}), ...layers.appProvided, ...(test ? [...Object.keys(m.npm_dev ?? {}), ...ctx.rootDev] : [])]);
  if (!declared.has(pkg)) at("C05.undeclared-package", `package ${pkg} is not declared in the manifest${test ? " (npm or npm_dev)" : " npm map"}`);
  return undefined;
}

function pyImport(ctx, subject, rel, imp, at) {
  const m = /^foundry_kit\.([a-z0-9_]+)/.exec(imp.spec);
  if (!m) return undefined;
  const target = `py-${m[1].replace(/_/g, "-")}`;
  if (target !== subject.id && !moduleClosure(ctx, subject.id).includes(target)) at("C05.outside-closure", `${target} is imported but is not in the requires closure of ${subject.id}`);
  return undefined;
}

function unitImport(ctx, subject, rel, imp, out) {
  const at = (rule, message, severity) => out.push(finding(rule, rel, imp.line, message, severity));
  // A tool holds fixture apps (a spike, a test home) whose path aliases are their own; only paths and packages are judged.
  if (ctx.layers.appCodePrefixes.some((p) => imp.spec.startsWith(p))) return undefined;
  if (imp.spec.startsWith(".")) {
    const abs = resolveRelative(join(subject.dir, rel), imp.spec);
    if (inside(abs, subject.dir)) return undefined;
    if (!inside(abs, ctx.home)) return at("C05.outside-tree", `"${imp.spec.slice(0, 60)}" leaves the Foundry checkout`);
    const owner = unitOwning(ctx, homeRel(ctx, abs));
    if (owner !== subject.id && !planClosure(ctx, subject.id).has(owner)) at("C05.outside-closure", `"${imp.spec.slice(0, 60)}" reaches ${owner ?? "a path no unit owns"}, outside the plan closure of ${subject.id}${isTestFile(rel) ? " (a test: it must skip when that unit is absent)" : ""}`, isTestFile(rel) ? "warning" : "error");
    return undefined;
  }
  if (isBuiltin(imp.spec) || rel.endsWith(".py")) return undefined;
  if (!ctx.rootDev.includes(pkgName(imp.spec))) at("C05.undeclared-package", `package ${pkgName(imp.spec)} is not in the root package.json`);
  return undefined;
}

export function check(subject, ctx) {
  const pkg = readJsonIf(join(ctx.home, "package.json"));
  ctx.rootDev = Object.keys({ ...(pkg?.dependencies ?? {}), ...(pkg?.devDependencies ?? {}) });
  const files = codeFiles(subject.dir);
  const out = [];
  const main = subject.manifest?.exports?.["."];
  const pure = subject.type === "module" ? reachable(subject.dir, [typeof main === "string" && /\.(?:ts|tsx|mjs|js)$/.test(main) ? main : null]) : new Set();
  const glue = ctx.layers.roles.glue;
  for (const rel of files) {
    const role = isTestFile(rel) ? "test" : pure.has(rel) ? "pure" : glue.some((g) => rel === g || (g.endsWith("/") && rel.startsWith(g))) ? "glue" : "other";
    for (const imp of importsOf(readText(join(subject.dir, rel)), kindOf(rel))) {
      if (subject.type === "unit") unitImport(ctx, subject, rel, imp, out);
      else moduleImport(ctx, subject, rel, imp, role, out);
    }
  }
  return { findings: applyAllows("C05", out, subject.dir, { allowable: ctx.rules.allowable }), scanned: files.length };
}

await checkMain(meta, import.meta.url);
