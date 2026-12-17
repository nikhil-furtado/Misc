// `foundry tokens build`: a passthrough to the design-tokens-build module's own command (bin/tokens.mjs), so the token
// build works in any directory (an app, a static site, a Flutter project). The app's installed copy wins over the
// Foundry checkout's; arguments are validated here and passed as an argv array, never through a shell.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { EXIT, assertId, fail, usage } from "../../cli/src/index.mjs";
import { findInstalled, LOCK_FILE, readLock } from "./lock.mjs";
import { hasControl, inside } from "./safe.mjs";

export const TOKENS_MODULE = "design-tokens-build";
export const TOKENS_BIN = "bin/tokens.mjs";
const TARGETS = ["css", "tailwind", "dart", "json"];

export const spec = {
  name: "tokens",
  usage: "tokens build [--theme x] [--target css|tailwind|dart|json] [--out dir]",
  summary: "Build design tokens through the design-tokens-build module (dependency-free, works in any directory)",
  positionals: { min: 1, max: 1, names: ["build"] },
  flags: {
    theme: { type: "string", doc: "theme id (default: the module's own default)" },
    target: { type: "string", doc: "css, tailwind, dart or json" },
    out: { type: "string", doc: "output directory, relative to the current directory" },
  },
};

/** The tokens command to run: the app's installed copy of design-tokens-build, else the checkout's module. */
export function locateTokens(cwd, home) {
  if (existsSync(join(cwd, LOCK_FILE))) {
    const lock = readLock(cwd);
    const found = findInstalled(lock, TOKENS_MODULE);
    if (found && Object.hasOwn(found.entry.files, TOKENS_BIN)) return inside(cwd, `${found.root.dest}/${TOKENS_MODULE}/${TOKENS_BIN}`);
  }
  const own = join(home, "modules", TOKENS_MODULE, TOKENS_BIN);
  if (existsSync(own)) return own;
  return fail("FND-E090", { detail: `${TOKENS_MODULE} (${TOKENS_BIN}) is not installed in this app or this Foundry checkout` });
}

export async function run(ctx) {
  if (ctx.positionals[0] !== "build") usage(`unknown tokens subcommand "${ctx.positionals[0]}": use tokens build`);
  const args = ["build"];
  if (ctx.flags.theme !== undefined) args.push("--theme", assertId(ctx.flags.theme, "theme id"));
  if (ctx.flags.target !== undefined) {
    if (!TARGETS.includes(ctx.flags.target)) usage(`--target must be one of ${TARGETS.join(", ")}`);
    args.push("--target", ctx.flags.target);
  }
  if (ctx.flags.out !== undefined) {
    if (ctx.flags.out.startsWith("-") || hasControl(ctx.flags.out)) usage("--out must be a directory path");
    args.push("--out", ctx.flags.out);
  }
  if (ctx.flags.json) args.push("--json");
  const bin = locateTokens(ctx.cwd, ctx.home);
  // spawnSync rather than the shared run(): the module's stderr is forwarded on success too. The shell stays off.
  const r = spawnSync(process.execPath, [bin, ...args], { cwd: ctx.cwd, env: ctx.env, encoding: "utf8", shell: false, maxBuffer: 16 * 1024 * 1024 });
  if (r.error) fail("FND-E090", { detail: `cannot start ${TOKENS_MODULE} (${r.error.code ?? "error"})` });
  const lines = r.stdout.split(/\r?\n/).filter((l) => l !== "");
  ctx.out.text(lines);
  for (const line of r.stderr.split(/\r?\n/).filter((l) => l !== "")) ctx.out.log(line);
  return [0, 1, 2, 3, 4].includes(r.status) ? r.status : EXIT.verify;
}
