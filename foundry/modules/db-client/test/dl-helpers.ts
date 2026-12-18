// Shared helpers for the data-layer checker tests: run the bin as a process against repositories built in temp dirs.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { MODULE_ROOT, tempDir } from "./helpers";

export const BIN = join(MODULE_ROOT, "bin/check-data-layer.mjs");
export const run = (...args: string[]) => {
  const r = spawnSync(process.execPath, [BIN, ...args], { encoding: "utf8", timeout: 30_000 });
  return { code: r.status, out: r.stdout, err: r.stderr };
};
export type Report = { scanned: number; guards: string[]; findings: { id: string; file: string; line: number }[] };
export const report = (root: string): Report => JSON.parse(run(root, "--json").out) as Report;
export const ids = (r: Report) => r.findings.map((f) => `${f.id} ${f.file}:${f.line}`);
export function repo(files: Record<string, string>): string {
  const root = tempDir("repo");
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), text);
  }
  return root;
}
/** An app with db-client installed the way `foundry add` copies it: every shipped folder under src/foundry/db-client. */
export function installed(files: Record<string, string>): string {
  const root = repo(files);
  for (const dir of ["bin", "src", "scripts", "examples", "migrations"]) cpSync(join(MODULE_ROOT, dir), join(root, "src/foundry/db-client", dir), { recursive: true });
  return root;
}

export const URL_NAME = ["DATABASE", "URL"].join("_");
export const PGLITE = 'import { PGlite } from "@electric-sql/pglite";';
export const unguarded = [PGLITE, `const url = process.env.${URL_NAME};`, 'export const db = url ? connect(url) : new PGlite(".data/db");', "declare function connect(u: string): unknown;"].join("\n");
