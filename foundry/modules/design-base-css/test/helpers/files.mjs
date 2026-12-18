// Paths of this module and of its two dependencies (installed beside it), a TypeScript loader so the tests can call
// the token build and gate directly, and the pinned Tailwind v4 compiler (a dev dependency: the app's node_modules or
// the directory FOUNDRY_TAILWIND_DIR names). Nothing here touches the network.
import { existsSync, readFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const MODULE = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const MODULES = dirname(MODULE);
export const CONTRACT = join(MODULES, "design-tokens-contract");
export const BUILD = join(MODULES, "design-tokens-build");

/** The stylesheets of css/index.css in import order (tailwind.css is Tailwind-only and not among them). */
export const PARTS = ["base.css", "safe-area.css", "a11y.css", "motion.css", "forced-colors.css", "print.css", "focus.css"];

export const read = (rel) => readFileSync(join(MODULE, rel), "utf8");
export const source = (rel) => ({ name: rel, text: read(rel) });
/** index.css with its @import lines replaced by the files, in order: what a bundler hands the browser. */
export const bundle = () => [source("css/index.css"), ...PARTS.map((p) => source(`css/${p}`))];
export const contractTokensCss = () => ({ name: "contract-tokens.css", text: readFileSync(join(CONTRACT, "css", "tokens.css"), "utf8") });

let hooked = false;
/** Load a dependency's TypeScript entry (Node 22+ strips types; the hook adds the .ts extension and JSON modules). */
export async function importTs(path) {
  if (!hooked) {
    hooked = true;
    registerHooks({
      resolve(spec, ctx, next) {
        if (/^\.\.?\//.test(spec) && !/\.[a-z]+$/i.test(spec) && ctx.parentURL?.endsWith(".ts")) {
          const url = new URL(`${spec}.ts`, ctx.parentURL);
          if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
        }
        return next(spec, ctx);
      },
      load(url, ctx, next) {
        if (url.startsWith("file:") && url.endsWith(".json")) {
          return { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")};`, shortCircuit: true };
        }
        return next(url, url.startsWith("file:") && url.endsWith(".ts") ? { ...ctx, format: "module-typescript" } : ctx);
      },
    });
  }
  return import(pathToFileURL(path).href);
}

/** The built plain theme: tokens.css (colour scopes) and the gate manifest, from design-tokens-build. */
export async function builtTheme() {
  const build = await importTs(join(BUILD, "src", "index.ts"));
  const theme = build.readThemeSource(readFileSync(join(CONTRACT, "themes", "foundry-plain.theme.json"), "utf8"));
  const out = build.buildTokens(theme, { targets: ["css", "manifest"] });
  return { build, css: out.files["tokens.css"], manifest: JSON.parse(out.files["tokens.manifest.json"]) };
}

function tailwindDir() {
  const roots = [process.env.FOUNDRY_TAILWIND_DIR, process.cwd()].filter((d) => typeof d === "string" && d.length > 0);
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

/** The Tailwind v4 version found, or null (the Tailwind tests skip with that reason). */
export function tailwindVersion() {
  const dir = tailwindDir();
  if (!dir) return null;
  const v = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).version ?? "";
  return /^4\./.test(v) ? v : null;
}

/** Compile `css` (it may @import "tailwindcss" and this module's files) and build the candidate class names. */
export async function buildTailwind(css, candidates) {
  const dir = tailwindDir();
  if (!dir) throw new Error("tailwindcss is not installed");
  const { compile } = await import(pathToFileURL(join(dir, "dist", "lib.mjs")).href);
  const loadStylesheet = (id, from) => {
    const path = id === "tailwindcss" ? join(dir, "index.css") : id.startsWith("tailwindcss/") ? join(dir, id.slice(12)) : resolve(from, id);
    return Promise.resolve({ path, base: dirname(path), content: readFileSync(path, "utf8") });
  };
  const compiler = await compile(css, { base: join(MODULE, "css"), loadStylesheet });
  return compiler.build(candidates);
}
