// Seeders found by convention: every <root>/<module>/seed.ts (or another file name) that exports seeders, in
// folder-name order; seedAll then orders them by dependency, so discovery order never matters.
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Seeder } from "./seed";

function isSeeder(x: unknown): x is Seeder<unknown> {
  if (x === null || typeof x !== "object") return false;
  const s = x as Partial<Seeder<unknown>>;
  return typeof s.id === "string" && Array.isArray(s.after) && typeof s.run === "function";
}

/** Import `<root>/*\/<file>` for each root and collect every exported seeder (default export, named exports, arrays). */
export async function discoverSeeders<D>(roots: readonly string[], opts: { file?: string } = {}): Promise<Seeder<D>[]> {
  const file = opts.file ?? "seed.ts";
  if (!/^[A-Za-z0-9._-]+$/.test(file)) throw new Error("discoverSeeders: file is a plain file name");
  const out: Seeder<D>[] = [];
  for (const root of roots) {
    const base = resolve(root);
    for (const name of readdirSync(base).sort()) {
      const path = join(base, name, file);
      if (!statSync(join(base, name)).isDirectory() || !existsSync(path)) continue;
      const mod = (await import(pathToFileURL(path).href)) as Record<string, unknown>;
      for (const value of Object.values(mod)) {
        for (const item of Array.isArray(value) ? value : [value]) if (isSeeder(item) && !out.includes(item as Seeder<D>)) out.push(item as Seeder<D>);
      }
    }
  }
  return out;
}
