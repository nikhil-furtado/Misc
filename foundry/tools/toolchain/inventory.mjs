#!/usr/bin/env node
// inventory: re-checks the Inventory table of TOOLCHAIN.md (and the host column of "Pinned or installed") against the
// machine it runs on, and prints every row that no longer says what the machine says.
//
//   node tools/toolchain/inventory.mjs        exit 0 when every row holds, 1 when a row changed (each one is printed)
//
// This is a check of the host, not of the code: it is not part of the unit's test suite, so a re-verification on
// another machine does not pass or fail on what that machine has installed. Run it when a build host changes, and
// correct TOOLCHAIN.md (and the status of the units it affects) when it reports a row.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** How each tool of the Inventory table is probed: a command whose exit status says present, and whose output holds the version. */
export const PROBES = {
  Node: ["node", ["-v"]],
  npm: ["npm", ["-v"]],
  pnpm: ["pnpm", ["-v"]],
  Python: ["python3", ["--version"]],
  pytest: ["python3", ["-m", "pytest", "--version"]],
  ruff: ["ruff", ["--version"]],
  uv: ["uv", ["--version"]],
  "Postgres 16 binaries": ["/usr/lib/postgresql/16/bin/postgres", ["--version"]],
  "redis-server": ["redis-server", ["--version"]],
  "Google Chrome": ["/usr/bin/google-chrome", ["--version"]],
  Xvfb: ["sh", ["-c", "command -v Xvfb"]],
  flock: ["flock", ["--version"]],
  git: ["git", ["--version"]],
  Flutter: ["sh", ["-c", "command -v flutter"]],
  Dart: ["sh", ["-c", "command -v dart"]],
};

/** Rows whose presence is a fact of the file system rather than a command. */
export const FILE_FACTS = {
  "Docker daemon": () => existsSync("/var/run/docker.sock"),
  "Playwright browsers": () =>
    [process.env.PLAYWRIGHT_BROWSERS_PATH, join(homedir(), ".cache", "ms-playwright")].filter(Boolean).some((cache) => existsSync(join(cache, "chromium-1259"))),
};

/** Host column of "Pinned or installed": the command that shows the globally installed version. */
export const HOST_VERSIONS = { "`tsc` on PATH": ["sh", ["-c", "tsc -v"]], "`eslint` on PATH": ["sh", ["-c", "eslint -v"]] };

export const section = (doc, title) => doc.split(new RegExp(`^## ${title}$`, "m"))[1]?.split(/^## /m)[0] ?? "";
export const tableRows = (text) =>
  text.split("\n").filter((l) => l.startsWith("| ") && !l.startsWith("| ---") && !/^\| (Tool|What) \|/.test(l)).map((l) => l.split("|").slice(1, -1).map((c) => c.trim()));

/**
 * Compare the documented rows with what `probe(command, args)` reports ({ status, out }) and `fact(name)` says.
 * Returns one line per row that changed; an empty list means the document is true of this machine.
 */
export function compareInventory(doc, { probe, fact = (name) => FILE_FACTS[name]?.() }) {
  const changed = [];
  for (const [tool, status, seen] of tableRows(section(doc, "Inventory"))) {
    const command = PROBES[tool];
    if (command) {
      const result = probe(command[0], command[1]);
      const first = (seen ?? "").split(" ")[0] ?? "";
      if (status === "present" && result.status !== 0) changed.push(`${tool}: documented as present, but it is not installed here`);
      else if (status === "present" && /^\d/.test(first) && !result.out.includes(first)) changed.push(`${tool}: documented as ${first}, this host shows "${result.out.trim().split("\n")[0]}"`);
      else if (status === "absent" && result.status === 0) changed.push(`${tool}: documented as absent, but it is installed here`);
    } else if (tool in FILE_FACTS || fact(tool) !== undefined) {
      const present = fact(tool);
      if ((status === "present") !== present) changed.push(`${tool}: documented as ${status}, but it is ${present ? "present" : "absent"} here`);
    }
  }
  for (const [what, installed] of tableRows(section(doc, "Pinned or installed"))) {
    const command = HOST_VERSIONS[what];
    const version = /\d+\.\d+\.\d+/.exec(installed ?? "")?.[0];
    if (!command || !version) continue;
    const result = probe(command[0], command[1]);
    if (result.status !== 0) changed.push(`${what}: documented as ${version} installed globally, but none is installed here`);
    else if (!result.out.includes(version)) changed.push(`${what}: documented as ${version}, this host shows "${result.out.trim()}"`);
  }
  return changed;
}

function hostProbe(command, args) {
  const result = spawnSync(command, args, { encoding: "utf8" });
  return { status: result.error ? 127 : result.status, out: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const doc = readFileSync(resolve(fileURLToPath(import.meta.url), "../TOOLCHAIN.md"), "utf8");
  const changed = compareInventory(doc, { probe: hostProbe });
  for (const line of changed) console.log(`changed: ${line}`);
  console.log(changed.length === 0 ? "inventory: every row holds on this host" : `inventory: ${changed.length} row(s) changed on this host`);
  process.exitCode = changed.length === 0 ? 0 : 1;
}
