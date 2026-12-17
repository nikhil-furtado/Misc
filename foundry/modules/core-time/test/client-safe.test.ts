// The entry is used in browser code (jsonStore, datetime-local helpers, relativeLabel), so nothing it loads at run time
// may need a Node built-in: a bundler for the browser fails on node:crypto. Vitest runs in Node and would never notice,
// so this walks the static import graph from src/index.ts the way a bundler does. Only `import type` / `export type`
// statements are erased; `import { type X } from` is kept as a value edge because verbatimModuleSyntax keeps it.
import { existsSync, readFileSync } from "node:fs";
import { builtinModules } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const EDGE = /\b(import|export)\s+(type\s+)?(?:[\w$*{}\s,]+?\s+from\s*)?["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)|\brequire\s*\(\s*["']([^"']+)["']\s*\)/g;
const BUILTIN = new Set(builtinModules.flatMap((m) => [m, `node:${m}`]));

function resolveLocal(from: string, spec: string): string {
  const base = join(dirname(from), spec);
  const hit = [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")].find((p) => /\.tsx?$/.test(p) && existsSync(p));
  if (!hit) throw new Error(`cannot resolve ${spec} from ${from}`);
  return hit;
}

/** Every file and every non-relative specifier reached at run time from an entry. */
function runtimeClosure(entry: string): { files: string[]; packages: string[] } {
  const files = new Set<string>();
  const packages = new Set<string>();
  const queue = [entry];
  for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
    if (files.has(file)) continue;
    files.add(file);
    const code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const m of code.matchAll(EDGE)) {
      if (m[2]) continue; // import type / export type: erased before bundling
      const spec = m[3] ?? m[4] ?? m[5] ?? "";
      if (spec.startsWith(".")) queue.push(resolveLocal(file, spec));
      else packages.add(spec);
    }
  }
  return { files: [...files].map((f) => relative(join(here, "../.."), f)), packages: [...packages] };
}

describe("browser-safe entry", () => {
  it("[INV-core-time-16] nothing src/index.ts loads at run time imports a Node built-in, so a client bundle builds", () => {
    const { files, packages } = runtimeClosure(join(here, "../src/index.ts"));
    expect(files).toContain("core-time/src/zone.ts"); // the walk really followed the entry's re-exports
    expect(packages.filter((p) => p.startsWith("node:") || BUILTIN.has(p))).toEqual([]);
    expect(packages).toEqual([]); // no package at all: the module is pure TypeScript
    expect(files.every((f) => f.startsWith("core-time/src/")), files.join(", ")).toBe(true);
  });

  it("the walker sees a Node built-in when one is reachable, and keeps `import { type X }` as a value edge", () => {
    const ids = runtimeClosure(join(here, "../../core-ids-utils/src/index.ts"));
    expect(ids.packages).toContain("node:crypto");
    const sample = 'import { type Clock } from "./x";\nimport type { Y } from "./y";\nexport type { Z } from "./z";';
    const edges = [...sample.matchAll(EDGE)].map((m) => [m[3], Boolean(m[2])]);
    expect(edges).toEqual([["./x", false], ["./y", true], ["./z", true]]);
  });
});
