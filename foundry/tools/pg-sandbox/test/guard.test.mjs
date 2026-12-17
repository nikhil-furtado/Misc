// stop.mjs runs as root and removes directories: it must only ever touch a marked sandbox directly under the root.
import assert from "node:assert/strict";
import { chmodSync, chownSync, existsSync, lstatSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { MARKER, SANDBOX_ROOT, SandboxError, TOOL, isLeftOver, isSameProcess, rootProblem, sandboxRoot, startTime } from "../lib.mjs";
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

test("the sandbox root must be a real directory of this user or root that no group or other user can write", () => {
  const base = mkdtempSync(join(tmpdir(), "rootcheck-"));
  const uid = process.getuid?.() ?? 0;
  /** @param {number} mode */
  const withMode = (mode) => {
    chmodSync(base, mode);
    return rootProblem(lstatSync(base), uid);
  };
  try {
    assert.equal(withMode(0o755), null);
    assert.equal(withMode(0o700), null);
    assert.match(withMode(0o777) ?? "", /writable by group or others \(mode 777\)/);
    assert.match(withMode(0o1777) ?? "", /writable by group or others \(mode 1777\)/, "the sticky bit does not make a shared root safe");
    assert.match(withMode(0o775) ?? "", /writable by group or others/);
    assert.match(withMode(0o757) ?? "", /writable by group or others/);
    chmodSync(base, 0o755);
    const link = join(base, "link");
    symlinkSync(base, link);
    assert.match(rootProblem(lstatSync(link), uid) ?? "", /not a directory owned/, "a link is refused");
    const file = join(base, "file");
    writeFileSync(file, "");
    assert.match(rootProblem(lstatSync(file), uid) ?? "", /not a directory owned/, "a file is refused");
    const foreign = join(base, "foreign");
    mkdirSync(foreign, { mode: 0o755 });
    if (uid === 0) chownSync(foreign, 65534, 65534);
    assert.match(rootProblem(lstatSync(foreign), uid === 0 ? 0 : uid + 1) ?? "", /not a directory owned/, "another user's directory is refused");
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("sandboxRoot creates a missing root and refuses one that group or others can write, naming it, without changing it", () => {
  const base = mkdtempSync(join(tmpdir(), "rootcheck-"));
  try {
    const fresh = join(base, "fresh");
    assert.equal(sandboxRoot(fresh), fresh);
    assert.equal(lstatSync(fresh).mode & 0o022, 0, "a created root is writable by its owner only");
    const shared = join(base, "shared");
    mkdirSync(shared);
    chmodSync(shared, 0o777);
    assert.throws(() => sandboxRoot(shared), (error) => error instanceof SandboxError && error.code === "FND-E060" && error.exit === 4
      && error.message === `${shared} is writable by group or others (mode 777)` && error.fix.startsWith(`chmod 755 ${shared}`));
    assert.equal(lstatSync(shared).mode & 0o7777, 0o777, "the refused root is left as it was");
    const link = join(base, "link");
    symlinkSync(fresh, link);
    assert.throws(() => sandboxRoot(link), /not a directory owned/, "a link to a good directory is still refused");
    chmodSync(shared, 0o755);
    assert.equal(sandboxRoot(shared), shared, "the same directory at 755 is accepted");
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("a live pid whose start time cannot be read is kept (cannot tell), a dead one is not", () => {
  const me = startTime(process.pid);
  const unreadable = () => null;
  assert.equal(isSameProcess(process.pid, me, unreadable), true, "alive, start time unreadable: keep");
  assert.equal(isSameProcess(process.pid, 12345, unreadable), true);
  assert.equal(isSameProcess(process.pid, me, () => me), true);
  assert.equal(isSameProcess(process.pid, me, () => (me ?? 0) + 1), false, "a readable, different start time is a reused pid");
  assert.equal(isSameProcess(0, me, unreadable), false, "a pid that is not alive is gone whatever the reader says");
});

test("a pid names the same process only with its start time, so a reused owner or starter pid keeps no sandbox", () => {
  const me = startTime(process.pid);
  assert.ok(typeof me === "number" && Number.isSafeInteger(me), "the start time is read from /proc/<pid>/stat");
  assert.equal(isSameProcess(process.pid, me), true);
  assert.equal(isSameProcess(process.pid, me + 1), false, "the same pid with another start time is a reused pid");
  assert.equal(isSameProcess(process.pid, null), true, "a marker without start times falls back to liveness");
  assert.equal(isSameProcess(0, null), false);
  const dir = join(SANDBOX_ROOT, "none-abcdef");
  const noServer = () => false;
  const server = () => true;
  assert.equal(isLeftOver({ owner_pid: null, starter_pid: process.pid, starter_start: me }, dir, noServer), false, "its starting process still runs");
  assert.equal(isLeftOver({ owner_pid: null, starter_pid: process.pid, starter_start: me + 1 }, dir, noServer), true, "a reused starter pid");
  assert.equal(isLeftOver({ owner_pid: process.pid, owner_start: me }, dir, server), false, "its owner still runs");
  assert.equal(isLeftOver({ owner_pid: process.pid, owner_start: me + 1 }, dir, server), true, "a reused owner pid");
  assert.equal(isLeftOver({ owner_pid: null }, dir, server), false, "an ownerless sandbox lives while its server runs");
  assert.equal(isLeftOver({ owner_pid: null }, dir, noServer), true, "an ownerless sandbox whose server is dead is left over");
});
