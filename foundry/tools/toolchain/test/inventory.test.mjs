// TOOLCHAIN.md is an honest inventory: every row is re-checked against the machine it was written on.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { FOUNDRY_ROOT, TOOLCHAIN, read, readJson, run } from "./helpers.mjs";

const doc = read(join(TOOLCHAIN, "TOOLCHAIN.md"));
const section = (title) => doc.split(new RegExp(`^## ${title}$`, "m"))[1]?.split(/^## /m)[0] ?? "";
const rows = (text) => text.split("\n").filter((l) => l.startsWith("| ") && !l.startsWith("| ---") && !l.startsWith("| Tool")).map((l) => l.split("|").slice(1, -1).map((c) => c.trim()));

const PROBES = {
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

test("every present row of the inventory is installed and shows the version the document says", () => {
  const inventory = rows(section("Inventory"));
  assert.ok(inventory.length >= 15, "the inventory lists the tools of the brief");
  for (const [tool, status, seen] of inventory) {
    const probe = PROBES[tool];
    if (!probe) continue;
    const result = run(probe[0], probe[1]);
    if (status === "present") {
      assert.equal(result.status, 0, `${tool} is documented as present: ${result.out}`);
      const first = seen.split(" ")[0];
      if (/^\d/.test(first)) assert.ok(result.out.includes(first), `${tool}: expected ${first} in "${result.out.trim().split("\n")[0]}"`);
    } else {
      assert.notEqual(result.status, 0, `${tool} is documented as absent`);
    }
  }
});

test("the brief's absences are true and written down: no Flutter, no Dart, no Docker daemon, no Playwright browser for the pinned version", () => {
  const byTool = Object.fromEntries(rows(section("Inventory")).map(([tool, status]) => [tool, status]));
  for (const tool of ["Flutter", "Dart", "Docker daemon", "Playwright browsers"]) assert.equal(byTool[tool], "absent", tool);
  assert.equal(existsSync("/var/run/docker.sock"), false);
  for (const cache of [process.env.PLAYWRIGHT_BROWSERS_PATH, join(homedir(), ".cache", "ms-playwright")].filter(Boolean)) {
    assert.equal(existsSync(join(cache, "chromium-1259")), false, "the revision the pinned Playwright needs is not cached");
  }
  assert.match(doc, /chromium-1259|revision 1259/);
});

test("the table of installed versus pinned names the same pins that pins.json holds", () => {
  const pins = JSON.parse(read(join(TOOLCHAIN, "..", "..", "pins.json")));
  const text = section("Pinned or installed");
  const claims = { "`tsc` on PATH": pins.npm.typescript, "`eslint` on PATH": pins.npm.eslint, pytest: pins.pip.pytest, ruff: pins.pip.ruff };
  for (const [tool, pin] of Object.entries(claims)) {
    const row = text.split("\n").find((l) => l.startsWith(`| ${tool} `));
    assert.ok(row, `row for ${tool}`);
    assert.ok(row.split("|")[3].includes(pin), `${tool}: the pin column says ${pin}`);
  }
});

test("a global tsc or eslint on this host is not the pinned one, which is why run-heavy puts node_modules/.bin first", () => {
  const global = run("sh", ["-c", "command -v tsc"]);
  if (global.status !== 0) return; // nothing global to shadow the pin
  const versions = run("sh", ["-c", "tsc -v"]).stdout.trim();
  const pinned = JSON.parse(read(join(TOOLCHAIN, "..", "..", "pins.json"))).npm.typescript;
  assert.ok(versions.includes(pinned) || doc.includes(versions.replace("Version ", "")), `the global compiler (${versions}) is either the pin or written down`);
});

test("AGENT.md keeps to 90 lines and the fixed headings in order, and every command it shows exists", () => {
  const agent = read(join(TOOLCHAIN, "AGENT.md"));
  assert.ok(agent.split("\n").length <= 90);
  const headings = [...agent.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(headings, ["Use when", "Not for", "Install", "Wire", "Gotchas", "Verify"]);
  for (const script of agent.matchAll(/npm run ([\w:-]+)/g)) assert.ok(readJson(join(FOUNDRY_ROOT, "package.json")).scripts[script[1]], `npm run ${script[1]}`);
  for (const path of agent.matchAll(/(tools\/toolchain\/[\w./-]+)/g)) {
    const file = path[1].replace(/[.,)]+$/, "");
    assert.ok(existsSync(join(FOUNDRY_ROOT, file)) || /\/$/.test(file) || /spike_py|\*/.test(file), `${file} exists`);
  }
});

test("every test named in the Ported tests table of PROVENANCE.md exists", () => {
  const rows = [...read(join(TOOLCHAIN, "PROVENANCE.md")).matchAll(/\| ([\w.]+\.py)::(test_\w+) \|/g)];
  assert.ok(rows.length >= 8, "the table lists the ported tests");
  for (const [, file, name] of rows) assert.match(read(join(TOOLCHAIN, "py", "tests", file)), new RegExp(`^def ${name}\\(`, "m"), `${file}::${name}`);
  assert.match(read(join(TOOLCHAIN, "CHANGELOG.md")), /^## 0\.1\.0$/m);
});
