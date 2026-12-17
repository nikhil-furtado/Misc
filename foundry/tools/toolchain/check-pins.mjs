#!/usr/bin/env node
// check-pins: pins.json is the only place a version is decided. This finds every other place that disagrees.
//
//   node tools/toolchain/check-pins.mjs            lock and package.json against pins.json, then `npm ls`; exit 1 on drift
//   node tools/toolchain/check-pins.mjs --pip      requirements lines (name==version) for the Python toolchain, from pins.json
//
// Drift is: a range or tag in package.json, a dependency or override that is not in pins.json or names another
// version, or any copy of a pinned package in package-lock.json (including nested copies a dependency brought
// along) at another version. `npm ls` problems of kind invalid or missing count; extraneous optional packages
// (npm lists the wasm fallbacks of an optional native package that way) are reported but are not drift.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const PYTHON_TOOLS = ["pytest", "ruff", "requests", "urllib3", "httpx", "psycopg", "psycopg-binary"];
const EXACT = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z][0-9A-Za-z.-]*)?$/;
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

export function pipRequirements(root) {
  const pins = readJson(join(root, "pins.json")).pip;
  return PYTHON_TOOLS.map((name) => {
    if (!pins[name]) throw new Error(`pins.json has no pip pin for ${name}`);
    return `${name}==${pins[name]}`;
  });
}

function packageName(path) {
  const at = path.lastIndexOf("node_modules/");
  return at < 0 ? null : path.slice(at + "node_modules/".length);
}

/** Sort the problems of an `npm ls --all --json` report: invalid and missing are drift, extraneous is only a note. */
export function npmLsFindings(report) {
  const findings = [];
  const notes = [];
  if (!report || typeof report !== "object") return { findings: ["npm ls produced no readable report (run npm ci first)"], notes };
  for (const problem of report.problems ?? []) {
    if (problem.startsWith("extraneous")) notes.push(`npm ls: ${problem.split(" /")[0]}`);
    else findings.push(`npm ls: ${problem.split(" /")[0]}`);
  }
  return { findings, notes };
}

/** `npmLsReport` replaces the real `npm ls` run (tests pass a parsed report in). */
export function checkPins({ root, runNpmLs = true, npmLsReport }) {
  const pins = readJson(join(root, "pins.json")).npm;
  const pkg = readJson(join(root, "package.json"));
  const findings = [];
  const notes = [];
  const against = (where, name, version) => {
    if (!(name in pins)) findings.push(`${where}: ${name} is not pinned in pins.json`);
    else if (!EXACT.test(version)) findings.push(`${where}: ${name} is "${version}", not an exact version`);
    else if (version !== pins[name]) findings.push(`${where}: ${name} is ${version} but pins.json says ${pins[name]}`);
  };

  for (const field of ["dependencies", "devDependencies", "optionalDependencies"]) {
    for (const [name, version] of Object.entries(pkg[field] ?? {})) against(`package.json ${field}`, name, version);
  }
  const walk = (node, trail) => {
    for (const [name, value] of Object.entries(node)) {
      if (typeof value === "string") {
        if (!value.startsWith("$")) against(`package.json overrides${trail}`, name, value);
      } else walk(value, `${trail}/${name}`);
    }
  };
  walk(pkg.overrides ?? {}, "");

  const lockFile = join(root, "package-lock.json");
  if (!existsSync(lockFile)) findings.push("package-lock.json is missing");
  else {
    const packages = readJson(lockFile).packages;
    if (!packages || typeof packages !== "object" || Object.keys(packages).length === 0) {
      findings.push("package-lock.json has no packages map (an empty or lockfileVersion 1 lock proves nothing): run npm install");
    }
    for (const [path, entry] of Object.entries(packages ?? {})) {
      const name = packageName(path);
      if (name && entry.version && name in pins && entry.version !== pins[name]) {
        findings.push(`package-lock.json ${path}: ${entry.version} but pins.json says ${pins[name]}`);
      }
    }
    if (packages && Object.keys(packages).length > 0) {
      for (const field of ["dependencies", "devDependencies"]) {
        for (const name of Object.keys(pkg[field] ?? {})) {
          if (!packages[`node_modules/${name}`]) findings.push(`package-lock.json: ${name} (package.json ${field}) has no entry in the lock`);
        }
      }
    }
  }

  if (runNpmLs || npmLsReport !== undefined) {
    let report = npmLsReport;
    if (report === undefined) {
      const ls = spawnSync("npm", ["ls", "--all", "--json"], { cwd: root, encoding: "utf8", maxBuffer: 64 << 20 });
      try {
        report = JSON.parse(ls.stdout);
      } catch {
        report = null;
      }
    }
    const sorted = npmLsFindings(report);
    findings.push(...sorted.findings);
    notes.push(...sorted.notes);
  }
  return { findings, notes };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(fileURLToPath(import.meta.url), "../../..");
  if (process.argv.includes("--pip")) {
    console.log(pipRequirements(root).join("\n"));
  } else {
    const { findings, notes } = checkPins({ root });
    for (const note of notes) console.log(`note: ${note}`);
    for (const finding of findings) console.log(`drift: ${finding}`);
    console.log(findings.length === 0 ? "pins: no drift" : `pins: ${findings.length} drift finding(s)`);
    process.exitCode = findings.length === 0 ? 0 : 1;
  }
}
