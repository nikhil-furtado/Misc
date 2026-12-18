// `foundry pins merge` (integrator only): validate every modules/*/PINS-REQUEST.json, then write pins.json, the
// root package.json and the lockfile together or not at all. A range, a licence outside the allowlist, or two
// versions of one package stops the merge and each offender is listed by name; nothing is written until all pass.
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { formatFndError, validateDocument } from "./contract.mjs";
import { EXIT, fail } from "./errors.mjs";
import { isFile, npmCommand, readJson, run as runProgram, writeFileAtomic } from "./fsx.mjs";
import { loadPinsAt, pinned } from "./registry.mjs";
import { readRequests, requestFiles, validPin } from "./pins-requests.mjs";

const ALLOWED = [/^MIT$/i, /^Apache-2\.0$/i, /^BSD(-[0-9]-Clause)?$/i, /^ISC$/i, /^OFL(-1\.1)?$/i];

/** SPDX expression check: OR needs one allowed alternative, AND needs every part allowed. Unknown is never allowed. */
export function licenseAllowed(expression) {
  if (typeof expression !== "string") return false;
  const text = expression.replace(/[()]/g, " ").trim();
  if (text === "" || /^(unknown|unlicensed|see license)/i.test(text)) return false;
  return text.split(/\s+OR\s+/i).some((alt) => alt.split(/\s+AND\s+/i).every((part) => ALLOWED.some((re) => re.test(part.trim()))));
}

function lookupLicense(home, name, version) {
  const [cmd, lead] = npmCommand();
  const r = runProgram(cmd, [...lead, "view", `${name}@${version}`, "license", "--json"], { cwd: home, timeout: 120000 });
  if (r.status !== 0) return undefined;
  try {
    const value = JSON.parse(r.stdout);
    return typeof value === "string" ? value : value?.type ?? "";
  } catch {
    return "";
  }
}

const norm = (text) => text.replace(/[()]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Which licence the merge judges. npm: the registry's answer is the only trusted one; a declared value is used only when
 * the lookup itself failed (registry === undefined) and must agree with the registry whenever it answered. pip and pub
 * have no lookup, so the declared value is judged and reported as unverified. Returns { license, source } with source
 * "registry", "declared" (no registry to ask) or "fallback" (npm lookup failed); { refuse } for a clash; { problem: "lookup" }
 * when nothing can be judged.
 */
export function decideLicense(eco, declared, registry) {
  const claims = [...new Set(declared.filter((d) => typeof d === "string").map((d) => d.trim()))];
  if (claims.length > 1) return { refuse: `requests declare different licences (${claims.join(" vs ")})` };
  const [claim] = claims;
  if (eco !== "npm") return { license: claim ?? "", source: "declared" };
  if (registry === undefined) return claim === undefined ? { problem: "lookup" } : { license: claim, source: "fallback" };
  // The registry's own licence is judged as it is; a declared value that disagrees with an acceptable registry value is
  // refused too (a request must not claim a licence the registry does not show).
  if (claim !== undefined && norm(claim) !== norm(registry) && licenseAllowed(registry)) return { refuse: `${registry} in the registry but ${claim} in the request; the two must agree` };
  return { license: registry, source: "registry" };
}

const PRIORITY = ["FND-E072", "FND-E070", "FND-E071", "FND-E090"];

function evaluate(home, requests, pins, allowBump) {
  const problems = [];
  const accepted = [];
  const notes = [];
  const groups = new Map();
  for (const r of requests) {
    if (!validPin(r.eco, r.name, r.version)) { problems.push({ name: String(r.name), code: "FND-E070", params: { package: `${r.name}@${r.version}` } }); continue; }
    const key = `${r.eco}:${r.name}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  for (const [, list] of [...groups].sort()) {
    const { eco, name } = list[0];
    const versions = [...new Set(list.map((r) => r.version))];
    const where = (v) => `${v} (${list.filter((r) => r.version === v).map((r) => r.module).join(", ")})`;
    if (versions.length > 1) { problems.push({ name, code: "FND-E072", params: { package: name, versions: versions.sort().map(where).join(" vs ") } }); continue; }
    const [version] = versions;
    const current = pinned(pins[eco], name);
    if (current === version) continue;
    if (current !== undefined && !allowBump) { problems.push({ name, code: "FND-E072", params: { package: name, versions: `${current} (pins.json) vs ${where(version)}` } }); continue; }
    const decision = decideLicense(eco, list.map((r) => r.license), eco === "npm" ? lookupLicense(home, name, version) : undefined);
    if (decision.problem) { problems.push({ name, code: "FND-E090", params: { detail: `could not look up the licence of ${name}@${version} and the request declares none; fix the registry or declare license in the request` } }); continue; }
    if (decision.refuse) { problems.push({ name, code: "FND-E071", params: { package: `${name}@${version}`, license: decision.refuse } }); continue; }
    if (!licenseAllowed(decision.license)) { problems.push({ name, code: "FND-E071", params: { package: `${name}@${version}`, license: decision.license === "" ? "UNKNOWN" : decision.license } }); continue; }
    if (decision.source !== "registry") notes.push(decision.source === "declared" ? `licence of ${name}@${version} (${eco}) is as declared in the request: no registry lookup exists for ${eco}` : `licence of ${name}@${version} is as declared in the request: the registry lookup failed`);
    accepted.push({ eco, name, version, modules: list.map((r) => r.module) });
  }
  problems.sort((a, b) => PRIORITY.indexOf(a.code) - PRIORITY.indexOf(b.code) || (a.name < b.name ? -1 : 1));
  return { problems, accepted, notes };
}

const sortedKeys = (obj) => Object.fromEntries(Object.entries(obj).sort(([a], [b]) => (a < b ? -1 : 1)));

export function mergeRequests(ctx) {
  const { home, out, flags } = ctx;
  const pins = loadPinsAt(home);
  const requests = requestFiles(home).flatMap((module) => readRequests(home, module).map((r) => ({ ...r, module, eco: r.ecosystem ?? "npm" })));
  if (requests.length === 0) {
    out.respond({ merged: [], problems: [] }, ["no PINS-REQUEST.json files: nothing to merge"]);
    return EXIT.ok;
  }
  const { problems, accepted, notes } = evaluate(home, requests, pins, flags["allow-bump"]);
  if (problems.length > 0) {
    const blocks = problems.map((p) => formatFndError(p.code, p.params));
    if (out.json) out.data({ merged: [], problems: problems.map((p, i) => ({ code: p.code, package: p.name, lines: blocks[i].lines })) });
    for (const b of blocks) out.errorLines(b.lines);
    return formatFndError(problems[0].code, problems[0].params).exit;
  }
  const summary = accepted.map((a) => `${a.name}@${a.version}`);
  if (flags["dry-run"]) {
    out.respond({ merged: summary, dryRun: true, notes }, [`dry run: ${accepted.length} packages would be merged`, ...summary.map((s) => `  ${s}`), ...notes.map((n) => `note: ${n}`)]);
    return EXIT.ok;
  }
  const next = structuredClone(pins);
  for (const a of accepted) next[a.eco][a.name] = a.version;
  for (const eco of Object.keys(next)) next[eco] = sortedKeys(next[eco]);
  if (!validateDocument("pins", next).valid) fail("FND-E090", { detail: "the merged pins.json would not validate" });
  const npm = accepted.filter((a) => a.eco === "npm");
  const files = ["pins.json", "package.json", "package-lock.json"].map((name) => ({ path: join(home, name), name }));
  const before = new Map(files.map((f) => [f.name, isFile(f.path) ? readFileSync(f.path, "utf8") : null]));
  try {
    writeFileAtomic(join(home, "pins.json"), `${JSON.stringify(next, null, 2)}\n`);
    if (npm.length > 0) {
      const pkgText = before.get("package.json") ?? fail("FND-E090", { detail: "the root package.json is missing; toolchain-root writes it" });
      const pkg = readJson(join(home, "package.json"), home);
      const indent = /^( +|\t)"/m.exec(pkgText)?.[1] ?? "  ";
      for (const a of npm) {
        const key = pkg.dependencies && Object.hasOwn(pkg.dependencies, a.name) ? "dependencies" : "devDependencies";
        pkg[key] = sortedKeys({ ...(pkg[key] ?? {}), [a.name]: a.version });
      }
      writeFileAtomic(join(home, "package.json"), `${JSON.stringify(pkg, null, indent)}\n`);
      const [cmd, lead] = npmCommand();
      const lock = runProgram(cmd, [...lead, "install", "--package-lock-only", "--ignore-scripts", "--no-audit", "--no-fund"], { cwd: home, timeout: 600000 });
      if (lock.status !== 0) fail("FND-E090", { detail: `npm could not write the lockfile: ${lock.stderr.split("\n").find((l) => l.trim()) ?? "no output"}` });
    }
  } catch (err) {
    for (const f of files) {
      if (before.get(f.name) === null) rmSync(f.path, { force: true });
      else writeFileAtomic(f.path, before.get(f.name));
    }
    throw err;
  }
  for (const id of new Set(requests.map((r) => r.module))) rmSync(join(home, "modules", id, "PINS-REQUEST.json"), { force: true });
  out.respond({ merged: summary, files: ["pins.json", ...(npm.length > 0 ? ["package.json", "package-lock.json"] : [])], notes }, [
    `merged ${accepted.length} package${accepted.length === 1 ? "" : "s"} into pins.json${npm.length > 0 ? ", package.json and package-lock.json" : ""}`,
    ...summary.map((s) => `  ${s}`),
    ...notes.map((n) => `note: ${n}`),
  ]);
  return EXIT.ok;
}
