// Temporary folders that do not outlive the test process. A suite that leaves one folder per test file and per
// helper call fills a build machine's disk within a few thousand runs. Once installed, every folder this process
// makes with mkdtemp inside the system temp directory is remembered and removed by cleanupTmp() (the setup file
// calls it after each test file) and at process exit, unless the process failed or FOUNDRY_KEEP_TMP=1 asks to keep
// them for a post-mortem. Only folders this process created, only strictly inside the temp directory.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { syncBuiltinESMExports } from "node:module";

interface TmpState {
  installed: boolean;
  hooked: boolean;
  keep: boolean;
  made: Set<string>;
}

const KEY = Symbol.for("foundry.test-world.tmp");
const g = globalThis as typeof globalThis & { [KEY]?: TmpState };
const state: TmpState = (g[KEY] ??= { installed: false, hooked: false, keep: false, made: new Set() });

function remember(dir: string): string {
  state.made.add(path.resolve(dir));
  if (!state.hooked) {
    state.hooked = true; // one exit hook per process: a clean exit removes what is left, a failed one keeps it
    process.on("exit", (code) => {
      if (code === 0) cleanupTmp();
    });
  }
  return dir;
}

/** True when `dir` is strictly inside the system temp directory (never the directory itself). */
export function insideTmp(dir: string): boolean {
  const roots = new Set([path.resolve(os.tmpdir())]);
  try {
    roots.add(fs.realpathSync(os.tmpdir()));
  } catch {
    // the temp directory itself is gone: nothing can be inside it
  }
  const d = path.resolve(dir);
  for (const root of roots) {
    const rel = path.relative(root, d);
    if (rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel)) return true;
  }
  return false;
}

/**
 * Patch fs.mkdtemp, fs.mkdtempSync and fs.promises.mkdtemp in this process to remember what they make, and remove
 * the remembered folders at exit (exit code 0 only). Idempotent. `keep` leaves everything in place.
 */
export function installTmpCleanup(opts: { keep?: boolean } = {}): void {
  state.keep = opts.keep ?? state.keep;
  if (state.installed) return;
  state.installed = true;
  const mkdtempSync = fs.mkdtempSync;
  fs.mkdtempSync = ((prefix: string, options?: unknown) => remember((mkdtempSync as (p: string, o?: unknown) => string)(prefix, options))) as typeof fs.mkdtempSync;
  const mkdtemp = fs.mkdtemp;
  fs.mkdtemp = ((prefix: string, ...rest: unknown[]) => {
    const done = rest.pop() as (e: Error | null, dir?: string) => void;
    (mkdtemp as (...a: unknown[]) => void)(prefix, ...rest, (e: Error | null, dir?: string) => {
      if (e === null && dir !== undefined) remember(dir);
      done(e, dir);
    });
  }) as typeof fs.mkdtemp;
  const mkdtempAsync = fs.promises.mkdtemp;
  fs.promises.mkdtemp = (async (prefix: string, options?: unknown) =>
    remember(await (mkdtempAsync as (p: string, o?: unknown) => Promise<string>)(prefix, options))) as typeof fs.promises.mkdtemp;
  syncBuiltinESMExports(); // `import { mkdtempSync } from "node:fs"` now reads the patched function
}

/** A new empty folder in the system temp directory, removed by cleanupTmp or at a clean exit. The prefix is one plain word. */
export function tempDir(prefix = "foundry-test-"): string {
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(prefix) || prefix.startsWith(".")) throw new Error("tempDir: the prefix must be a plain word (letters, digits, . _ -)");
  return remember(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
}

/** Remove every remembered folder now (unless keeping). Returns how many were removed. */
export function cleanupTmp(): number {
  if (state.keep) return 0;
  let removed = 0;
  for (const dir of [...state.made]) {
    state.made.delete(dir);
    if (!insideTmp(dir)) continue;
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
      removed++;
    } catch {
      // a file still held open: the operating system's temp cleanup gets it
    }
  }
  return removed;
}

/** Folders remembered and not yet removed. */
export function trackedTmpDirs(): string[] {
  return [...state.made];
}
