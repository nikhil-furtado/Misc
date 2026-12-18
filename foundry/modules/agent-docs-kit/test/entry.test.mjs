// The command-line entry of each check runs when the script is the main module. Tested in-process: this file imports
// none of these scripts statically, points process.argv[1] at each one and then imports it for the first time.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { init } from "../bin/init.mjs";

const BIN = join(dirname(fileURLToPath(import.meta.url)), "..", "bin");

test("protocol-lint, skills-verify-lock and the stop hook run their command when they are the main script", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "adk-entry-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  init(dir, { name: "Sample app" });
  const saved = { argv: process.argv[1], exit: process.exitCode, project: process.env.CLAUDE_PROJECT_DIR, home: process.env.FOUNDRY_HOME, tty: process.stdin.isTTY };
  const out = { stdout: "", stderr: "" };
  const writes = { stdout: process.stdout.write, stderr: process.stderr.write };
  process.env.CLAUDE_PROJECT_DIR = dir;
  process.env.FOUNDRY_HOME = "";
  Object.defineProperty(process.stdin, "isTTY", { value: true, configurable: true });
  const codes = {};
  try {
    process.stdout.write = (c) => { out.stdout += c; return true; };
    process.stderr.write = (c) => { out.stderr += c; return true; };
    for (const script of ["protocol-lint.mjs", "skills-verify-lock.mjs", "stop-hook.mjs"]) {
      process.argv[1] = join(BIN, script);
      process.exitCode = 9;
      await import(pathToFileURL(join(BIN, script)).href);
      codes[script] = process.exitCode;
    }
  } finally {
    Object.assign(process.stdout, { write: writes.stdout });
    Object.assign(process.stderr, { write: writes.stderr });
    process.argv[1] = saved.argv;
    process.exitCode = saved.exit;
    for (const [k, v] of [["CLAUDE_PROJECT_DIR", saved.project], ["FOUNDRY_HOME", saved.home]]) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    Object.defineProperty(process.stdin, "isTTY", { value: saved.tty, configurable: true });
  }
  assert.deepEqual(codes, { "protocol-lint.mjs": 0, "skills-verify-lock.mjs": 0, "stop-hook.mjs": 0 }, out.stdout + out.stderr);
  assert.match(out.stdout, /protocol-lint: ok/);
  assert.match(out.stdout, /skills-verify-lock: ok/);
  assert.match(out.stderr, /FOUNDRY_HOME is not set/);
});
