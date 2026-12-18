// TOOLCHAIN.md is an honest inventory. What the host has is checked by inventory.mjs (a host check the integrator
// runs), not here: these tests hold the document's structure and the comparison logic, so they pass or fail on the
// code alone, on any machine.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { FOUNDRY_ROOT, TOOLCHAIN, read, readJson } from "./helpers.mjs";
import { PROBES, compareInventory, section as sectionOf, tableRows } from "../inventory.mjs";

const doc = read(join(TOOLCHAIN, "TOOLCHAIN.md"));
const section = (title) => sectionOf(doc, title);
const rows = tableRows;

test("the inventory lists every tool of the brief with a status, and every tool it lists has a probe in inventory.mjs", () => {
  const inventory = rows(section("Inventory"));
  assert.ok(inventory.length >= 15, "the inventory lists the tools of the brief");
  for (const [tool, status] of inventory) {
    assert.ok(["present", "absent"].includes(status), `${tool}: status is present or absent`);
    assert.ok(tool in PROBES || ["Docker daemon", "Playwright browsers"].includes(tool), `${tool}: inventory.mjs knows how to check it`);
  }
  for (const tool of Object.keys(PROBES)) assert.ok(inventory.some(([name]) => name === tool), `${tool} has a row`);
});

test("the brief's absences are written down: no Flutter, no Dart, no Docker daemon, no Playwright browser for the pinned version", () => {
  const byTool = Object.fromEntries(rows(section("Inventory")).map(([tool, status]) => [tool, status]));
  for (const tool of ["Flutter", "Dart", "Docker daemon", "Playwright browsers"]) assert.equal(byTool[tool], "absent", tool);
  assert.match(doc, /chromium-1259|revision 1259/);
});

test("inventory.mjs reports a row the host no longer agrees with, and nothing when every row holds", () => {
  const sample = [
    "## Inventory", "", "| Tool | Status | Seen | Use here |", "|---|---|---|---|",
    "| Node | present | 22 (v22.1.0) | x |", "| Google Chrome | present | 158 (x) | x |", "| Flutter | absent | none | x |",
    "| Docker daemon | absent | none | x |", "", "## Pinned or installed", "", "| What | Installed on the host | Pinned | Consequence |",
    "|---|---|---|---|", "| `tsc` on PATH | 6.0.2 (global) | 5.9.3 | x |", "",
  ].join("\n");
  const host = (answers) => (command) => answers[command] ?? { status: 127, out: "" };
  const agrees = { node: { status: 0, out: "v22.1.0" }, "/usr/bin/google-chrome": { status: 0, out: "Chrome 158.0" }, sh: { status: 0, out: "Version 6.0.2" } };
  const flutterProbe = PROBES.Flutter;
  const truthful = host({ ...agrees, sh: { status: 0, out: "Version 6.0.2" } });
  const probe = (command, args) => (command === flutterProbe[0] && args.join(" ") === flutterProbe[1].join(" ") ? { status: 1, out: "" } : truthful(command));
  assert.deepEqual(compareInventory(sample, { probe, fact: () => false }), []);
  const noChrome = (command, args) => (command === "/usr/bin/google-chrome" ? { status: 127, out: "" } : probe(command, args));
  assert.deepEqual(compareInventory(sample, { probe: noChrome, fact: () => false }), ["Google Chrome: documented as present, but it is not installed here"]);
  const otherNode = (command, args) => (command === "node" ? { status: 0, out: "v24.0.0" } : probe(command, args));
  assert.match(compareInventory(sample, { probe: otherNode, fact: () => false }).join("\n"), /Node: documented as 22, this host shows "v24\.0\.0"/);
  assert.match(compareInventory(sample, { probe, fact: () => true }).join("\n"), /Docker daemon: documented as absent, but it is present here/);
  const flutterHere = (command, args) => (command === flutterProbe[0] && args.join(" ") === flutterProbe[1].join(" ") ? { status: 0, out: "/usr/bin/flutter" } : truthful(command));
  assert.match(compareInventory(sample, { probe: flutterHere, fact: () => false }).join("\n"), /Flutter: documented as absent, but it is installed here/);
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
