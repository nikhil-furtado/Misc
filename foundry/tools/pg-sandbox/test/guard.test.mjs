// stop.mjs runs as root and removes directories: it must only ever touch a marked sandbox directly under the root.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { MARKER, SANDBOX_ROOT, TOOL, sandboxRoot } from "../lib.mjs";
import { STOP, cleanEnv, runNode } from "./helpers.mjs";

const suffix = () => randomBytes(3).toString("hex");
/** @param {string} dir */
const mark = (dir) => writeFileSync(join(dir, MARKER), JSON.stringify({ tool: TOOL, version: 1 }));

test("[INV-pg-sandbox-2] stop refuses a marked directory outside the sandbox root and leaves it intact", () => {
  const outside = mkdtempSync(join(tmpdir(), "guardtest-"));
  try {
    mark(outside);
    writeFileSync(join(outside, "keep.txt"), "must survive");
    const up = relative(SANDBOX_ROOT, outside);
    for (const target of [outside, `${SANDBOX_ROOT}/${up}`, `${SANDBOX_ROOT}/x/../${up}`]) {
      const out = runNode(STOP, [target], { env: cleanEnv() });
      assert.equal(out.status, 2, `refused: ${target}`);
      assert.match(out.stderr, /^FND-E001 .*not a sandbox directory|not named like/m);
      assert.ok(existsSync(join(outside, "keep.txt")), "nothing outside the root is removed");
    }
  } finally {
    rmSync(outside, { recursive: true, force: true });
  }
});

test("[INV-pg-sandbox-2] stop refuses a link under the root that points elsewhere, and an unmarked directory", () => {
  sandboxRoot();
  const outside = mkdtempSync(join(tmpdir(), "guardtest-"));
  const link = join(SANDBOX_ROOT, `guardlink-${suffix()}`);
  const unmarked = join(SANDBOX_ROOT, `guardplain-${suffix()}`);
  try {
    mark(outside);
    writeFileSync(join(outside, "keep.txt"), "must survive");
    symlinkSync(outside, link);
    mkdirSync(unmarked);
    writeFileSync(join(unmarked, "keep.txt"), "must survive");
    const viaLink = runNode(STOP, [link], { env: cleanEnv() });
    assert.equal(viaLink.status, 2);
    assert.match(viaLink.stderr, /link or not a directory/);
    assert.ok(existsSync(join(outside, "keep.txt")));
    const plain = runNode(STOP, [unmarked], { env: cleanEnv() });
    assert.equal(plain.status, 2);
    assert.match(plain.stderr, /has no sandbox\.json/);
    assert.ok(existsSync(join(unmarked, "keep.txt")));
  } finally {
    rmSync(link, { force: true });
    rmSync(unmarked, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test("stop of a well-formed sandbox path that is already gone succeeds and does nothing", () => {
  const out = runNode(STOP, [join(SANDBOX_ROOT, `gone-${suffix()}`), "--json"], { env: cleanEnv() });
  assert.equal(out.status, 0, out.stderr);
  assert.equal(JSON.parse(out.stdout).stopped[0].stopped, false);
});

test("stop with no directory and no FOUNDRY_PG_DIR is a usage error", () => {
  const out = runNode(STOP, [], { env: cleanEnv() });
  assert.equal(out.status, 2);
  assert.match(out.stderr, /^Fix: /m);
});
