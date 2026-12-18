#!/usr/bin/env node
// `tokens build [--theme id | --input file] [--target css|tailwind|dart|json[,...]] [--out dir] [--check] [--json]`, run
// by the app script `tokens:build` in any directory (`foundry tokens build` passes only --theme, one --target, --out). It loads this module's TypeScript on
// plain Node 22.18+ (type stripping plus an in-process resolve hook), builds a theme packaged with design-tokens-contract
// (default its reference theme) or the app's own file, gates the emitted CSS and writes only when the gate passes.
// --out defaults to src/styles/foundry; --check writes nothing and lists drift. Exit: 0 done, 1 gate failed or drift,
// 2 usage, 4 environment (no type stripping, a file that cannot be read or written).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const CONTRACT = join(HERE, "..", "..", "design-tokens-contract");
const TARGETS = { css: ["css"], tailwind: ["tailwind4"], dart: ["dart"], json: ["hex-module"] };
const USAGE = "usage: tokens build [--theme id | --input file] [--target css|tailwind|dart|json[,...]] [--out dir] [--check] [--json]";
const EXIT = { ok: 0, verify: 1, usage: 2, environment: 4 };

const say = (lines, stream = process.stdout) => stream.write(lines.map((l) => `${l}\n`).join(""));
function stop(code, message) {
  say([message], process.stderr);
  process.exit(code);
}

/** Read argv into { flags }; unknown flags, a missing value or a second command are usage errors. */
export function parseArgs(argv) {
  const [command, ...rest] = argv;
  if (command !== "build") stop(EXIT.usage, command === undefined ? USAGE : `unknown command ${JSON.stringify(command.slice(0, 40))}\n${USAGE}`);
  const flags = { json: false, check: false };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--json" || a === "--check") flags[a.slice(2)] = true;
    else if (["--theme", "--input", "--target", "--out"].includes(a)) {
      const v = rest[++i];
      if (v === undefined || v.startsWith("--") || [...v].some((c) => c.charCodeAt(0) < 32)) stop(EXIT.usage, `${a} needs a value\n${USAGE}`);
      flags[a.slice(2)] = v;
    } else stop(EXIT.usage, `unknown argument ${JSON.stringify(String(a).slice(0, 40))}\n${USAGE}`);
  }
  if (flags.theme !== undefined && flags.input !== undefined) stop(EXIT.usage, "pass --theme or --input, not both");
  if (flags.theme !== undefined && !/^[a-z0-9][a-z0-9-]{0,63}$/.test(flags.theme)) stop(EXIT.usage, "--theme must be a lower-case theme id");
  return flags;
}

/** Load the module's TypeScript entry (needs Node's type stripping, on by default from Node 22.18). */
async function loadModule() {
  if (!process.features.typescript || typeof registerHooks !== "function") stop(EXIT.environment, `tokens: Node ${process.version} cannot strip TypeScript types; use Node 22.18 or later`);
  registerHooks({
    resolve(spec, ctx, next) {
      if (/^\.\.?\//.test(spec) && !/\.[a-z]+$/i.test(spec) && ctx.parentURL?.endsWith(".ts")) {
        const url = new URL(`${spec}.ts`, ctx.parentURL);
        if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
      }
      return next(spec, ctx);
    },
    load(url, ctx, next) {
      if (url.startsWith("file:") && url.endsWith(".json")) return { format: "module", source: `export default ${JSON.stringify(JSON.parse(readFileSync(fileURLToPath(url), "utf8")))};`, shortCircuit: true };
      return next(url, url.startsWith("file:") && url.endsWith(".ts") ? { ...ctx, format: "module-typescript" } : ctx);
    },
  });
  return import(pathToFileURL(join(HERE, "..", "src", "index.ts")).href);
}

function readSource(flags, mod) {
  const file = flags.input !== undefined ? resolve(flags.input) : join(CONTRACT, "themes", `${flags.theme ?? "foundry-plain"}.theme.json`);
  if (!existsSync(file)) stop(flags.input !== undefined ? EXIT.environment : EXIT.usage, flags.input !== undefined ? `tokens: cannot read ${flags.input}` : `tokens: no packaged theme ${flags.theme}`);
  try {
    return mod.readThemeSource(readFileSync(file, "utf8"));
  } catch (e) {
    return stop(EXIT.verify, `tokens: the theme cannot be read: ${e instanceof Error ? e.message : String(e)}`);
  }
}

async function main(argv) {
  const flags = parseArgs(argv);
  const targets = flags.target === undefined ? undefined : flags.target.split(",").flatMap((t) => TARGETS[t] ?? stop(EXIT.usage, `--target must be one of ${Object.keys(TARGETS).join(", ")}`));
  const mod = await loadModule();
  const theme = readSource(flags, mod);
  const result = mod.buildTokens(theme, targets ? { targets } : {});
  const out = resolve(flags.out ?? join("src", "styles", "foundry"));
  const files = Object.keys(result.files);
  const drift = flags.check ? files.filter((f) => !existsSync(join(out, f)) || readFileSync(join(out, f), "utf8") !== result.files[f]) : [];
  if (result.gate.ok && !flags.check) {
    try {
      mkdirSync(out, { recursive: true });
      for (const f of files) writeFileSync(join(out, f), result.files[f]);
    } catch (e) {
      stop(EXIT.environment, `tokens: cannot write ${out} (${e?.code ?? "error"})`);
    }
  }
  const ok = result.gate.ok && drift.length === 0;
  if (flags.json) say([JSON.stringify({ ok, theme: theme.id, out, files: flags.check || !result.gate.ok ? [] : files, drift, problems: result.gate.problems })]);
  else {
    if (!result.gate.ok) say([`tokens: the contrast gate failed for theme ${theme.id}; nothing was written`, ...result.gate.problems.map((p) => `  ${p}`)], process.stderr);
    else if (flags.check) say(drift.length === 0 ? [`tokens: ${files.length} file(s) in ${out} match the build`] : [`tokens: ${drift.length} file(s) in ${out} are missing or differ; rebuild`, ...drift.map((d) => `  ${d}`)]);
    else say([...files.map((f) => `wrote ${join(out, f)}`), `gate: ${result.gate.pairs.length} measurements, 0 problems`]);
  }
  return ok ? EXIT.ok : EXIT.verify;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
