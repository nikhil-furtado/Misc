import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import fs from "node:fs";
import os from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { cleanupTmp, insideTmp, installTmpCleanup, tempDir, trackedTmpDirs } from "../src/server";

const TMP_MODULE = fileURLToPath(new URL("../src/tmp.ts", import.meta.url));

function child(code: number, env: Record<string, string> = {}): string[] {
  const script = [
    `import { mkdtempSync } from "node:fs";`,
    `import os from "node:os";`,
    `import { join } from "node:path";`,
    `const { installTmpCleanup } = await import(${JSON.stringify(TMP_MODULE)});`,
    `installTmpCleanup({ keep: process.env.KEEP === "1" });`,
    `const a = mkdtempSync(join(os.tmpdir(), "tvp-child-"));`,
    `const b = mkdtempSync(join(os.tmpdir(), "tvp-child-"));`,
    `process.stdout.write(JSON.stringify([a, b]));`,
    `process.exitCode = ${code};`,
  ].join("\n");
  const run = spawnSync(process.execPath, ["--input-type=module", "-e", script], { encoding: "utf8", env: { ...process.env, ...env } });
  return JSON.parse(run.stdout) as string[];
}

describe("temporary folders", () => {
  it("[INV-test-vitest-pglite-4] folders made with mkdtemp inside the temp directory are removed at a clean exit, kept after a failure or on request", () => {
    const clean = child(0);
    expect(clean.some((d) => existsSync(d))).toBe(false);
    const failed = child(1);
    const kept = child(0, { KEEP: "1" });
    try {
      expect(failed.every((d) => existsSync(d))).toBe(true);
      expect(kept.every((d) => existsSync(d))).toBe(true);
    } finally {
      for (const d of [...failed, ...kept]) rmSync(d, { recursive: true, force: true });
    }
  });

  it("[INV-test-vitest-pglite-4] cleanupTmp removes every folder this process made (sync, callback and promise mkdtemp), and only those, and only inside the temp directory", async () => {
    installTmpCleanup();
    const root = tempDir("tvp-root-");
    mkdirSync(join(root, "inner"));
    const foreign = join(root, "inner", "foreign");
    mkdirSync(foreign); // made by mkdir, not mkdtemp: not ours to remove
    vi.stubEnv("TMPDIR", join(root, "inner")); // the temp directory is now root/inner
    try {
      const a = tempDir("tvp-a-");
      const b = mkdtempSync(join(os.tmpdir(), "tvp-b-"));
      const c = await mkdtemp(join(os.tmpdir(), "tvp-c-"));
      const d = await new Promise<string>((resolve, reject) => fs.mkdtemp(join(os.tmpdir(), "tvp-d-"), (e, dir) => (e ? reject(e) : resolve(dir))));
      writeFileSync(join(a, "f.txt"), "x");
      const outside = mkdtempSync(join(root, "made-")); // ours, but not inside the temp directory
      expect(trackedTmpDirs()).toEqual(expect.arrayContaining([a, b, c, d, outside]));
      expect(a.startsWith(join(root, "inner"))).toBe(true);
      expect(cleanupTmp()).toBe(4);
      for (const dir of [a, b, c, d]) expect(existsSync(dir)).toBe(false);
      expect(existsSync(outside)).toBe(true);
      expect(existsSync(foreign)).toBe(true);
      expect(trackedTmpDirs()).toEqual([]);
    } finally {
      vi.unstubAllEnvs();
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("insideTmp is strict and tempDir refuses a prefix that could leave the temp directory", () => {
    expect(insideTmp(os.tmpdir())).toBe(false);
    expect(insideTmp(join(os.tmpdir(), "x"))).toBe(true);
    expect(insideTmp(join(os.tmpdir(), "..", "etc"))).toBe(false);
    expect(insideTmp("/")).toBe(false);
    for (const bad of ["../x", "a/b", "", ".hidden", "x".repeat(65)]) expect(() => tempDir(bad)).toThrow(/plain word/);
    const d = tempDir();
    expect(d.startsWith(join(os.tmpdir(), "foundry-test-"))).toBe(true);
    cleanupTmp();
    expect(existsSync(d)).toBe(false);
  });
});
