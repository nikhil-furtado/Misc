// The formatter runs in server components and in the browser, so nothing src/index.ts loads at run time may need a
// Node built-in or a package. Vitest runs in Node and would never notice, so this walks the static import graph from
// the entry the way a bundler does (`import type` and `export type` are erased; anything else is an edge).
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
  const hit = [`${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")].find((p) => existsSync(p));
  if (!hit) throw new Error(`cannot resolve ${spec} from ${from}`);
  return hit;
}

function runtimeClosure(entry: string): { files: string[]; packages: string[] } {
  const files = new Set<string>();
  const packages = new Set<string>();
  const queue = [entry];
  for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
    if (files.has(file)) continue;
    files.add(file);
    const code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const m of code.matchAll(EDGE)) {
      if (m[2]) continue;
      const spec = m[3] ?? m[4] ?? m[5] ?? "";
      if (spec.startsWith(".")) queue.push(resolveLocal(file, spec));
      else packages.add(spec);
    }
  }
  return { files: [...files].map((f) => relative(join(here, "../.."), f)), packages: [...packages] };
}

describe("browser-safe entry", () => {
  it("[INV-core-money-17] nothing src/index.ts loads at run time imports a Node built-in or a package", () => {
    const { files, packages } = runtimeClosure(join(here, "../src/index.ts"));
    expect(files).toContain("core-money/src/formatter.ts");
    expect(files).toContain("core-time/src/index.ts");
    expect(packages.filter((p) => p.startsWith("node:") || BUILTIN.has(p))).toEqual([]);
    expect(packages).toEqual([]);
    expect(files.every((f) => /^core-(money|errors|time)\/src\//.test(f)), files.join(", ")).toBe(true);
  });

  it("the walker sees a Node built-in when one is reachable", () => {
    const sample = 'import "node:crypto";\nimport type { Y } from "./y";\nexport { z } from "./z";';
    const edges = [...sample.matchAll(EDGE)].map((m) => [m[3], Boolean(m[2])]);
    expect(edges).toEqual([["node:crypto", false], ["./y", true], ["./z", false]]);
  });
});
