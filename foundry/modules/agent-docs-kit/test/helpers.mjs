// Test helpers: temporary projects, stamping, git in a temporary repository (never the kit's own), and strings that
// scanners would flag, built at run time so none is committed.
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { init } from "../bin/init.mjs";

export const KIT = join(dirname(fileURLToPath(import.meta.url)), "..");

/** A fresh temporary directory, removed after the test. */
export function tempDir(t, prefix = "adk-") {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** A temporary project stamped with the kit. */
export function stamped(t, opts = {}) {
  const dir = tempDir(t);
  init(dir, { name: "Sample app", ...opts });
  return dir;
}

export const read = (dir, rel) => readFileSync(join(dir, rel), "utf8");
export function write(dir, rel, text) {
  mkdirSync(dirname(join(dir, rel)), { recursive: true });
  writeFileSync(join(dir, rel), text);
}

/** Run git in a temporary directory with a fixed identity; throws on failure. */
export function git(dir, ...argv) {
  const r = spawnSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "-c", "init.defaultBranch=main", ...argv], { cwd: dir, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${argv[0]}: ${r.stderr}`);
  return r.stdout.trim();
}

/** Run a kit script as a child process. */
export function node(script, argv, opts = {}) {
  return spawnSync(process.execPath, [join(KIT, "bin", script), ...argv], { encoding: "utf8", ...opts });
}

/** A writable sink that collects text. */
export function sink() {
  const s = { text: "", write(chunk) { s.text += chunk; return true; } };
  return s;
}

/** A machine-local path, built so the source holds none. */
export const localPath = (...parts) => ["", "ho" + "me", "someone", ...parts].join("/");

/** A credential-shaped value, built at run time. */
export const fakeCloudKey = () => ["AK", "IA", "Q".repeat(4), "7".repeat(12)].join("");
export const fakeHostToken = () => ["gh", "p_", "Zq8".repeat(12)].join("");
export const fakeAssigned = () => ["api", "_key = ", "Vb7", "Kd2", "Ty9", "Pq4"].join("");

/** Licence texts recognised by the classifier (first lines only). */
export const MIT_TEXT = "MIT License\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software.\n";
