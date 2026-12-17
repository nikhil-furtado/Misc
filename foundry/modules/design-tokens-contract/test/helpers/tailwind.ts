// Locate the pinned Tailwind v4 compiler (a peer dependency: the app's node_modules, or the directory named by
// FOUNDRY_TAILWIND_DIR that holds node_modules/tailwindcss) and compile a stylesheet with it, offline.
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

type Compile = (css: string, opts: { base: string; loadStylesheet: (id: string, base: string) => Promise<{ path: string; base: string; content: string }> }) => Promise<{ build: (candidates: string[]) => string }>;

function packageDir(): string | null {
  const roots = [process.env["FOUNDRY_TAILWIND_DIR"], process.cwd()].filter((d): d is string => typeof d === "string" && d.length > 0);
  for (const r of roots) {
    const dir = join(resolve(r), "node_modules", "tailwindcss");
    if (existsSync(join(dir, "package.json"))) return dir;
  }
  try {
    return dirname(createRequire(import.meta.url).resolve("tailwindcss/package.json"));
  } catch {
    return null;
  }
}

/** The Tailwind major.minor.patch found, or null when it is not installed here. */
export function tailwindVersion(): string | null {
  const dir = packageDir();
  if (!dir) return null;
  const v = (JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { version?: string }).version ?? "";
  return /^4\./.test(v) ? v : null;
}

/** Compile `css` (which may `@import "tailwindcss"` and files relative to `base`) and build the given candidates. */
export async function buildTailwind(css: string, base: string, candidates: string[]): Promise<string> {
  const dir = packageDir();
  if (!dir) throw new Error("tailwindcss is not installed");
  const mod = (await import(pathToFileURL(join(dir, "dist", "lib.mjs")).href)) as { compile: Compile };
  const loadStylesheet = (id: string, from: string): Promise<{ path: string; base: string; content: string }> => {
    const path = id === "tailwindcss" ? join(dir, "index.css") : id.startsWith("tailwindcss/") ? join(dir, `${id.slice(12)}`) : resolve(from, id);
    return Promise.resolve({ path, base: dirname(path), content: readFileSync(path, "utf8") });
  };
  const compiler = await mod.compile(css, { base, loadStylesheet });
  return compiler.build(candidates);
}
