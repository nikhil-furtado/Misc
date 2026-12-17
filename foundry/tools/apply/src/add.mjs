// `foundry add <id...>`: resolve the closure, copy the new modules into the app, record hashes and base copies, merge
// npm packages at their pins and the modules' scripts, regenerate the generated files, print the registry lines.
// Every refusal is found before the first write (themes are planned before any is copied); `add theme:<id>` copies one
// theme file.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { EXIT, assertId, fail, lookup, run as runProgram } from "../../cli/src/index.mjs";
import { npmCommand } from "../../cli/src/fsx.mjs";
import { registerApp } from "./fleet.mjs";
import { applyInstall, installLines, planInstall } from "./install.mjs";
import { findApp, hashOf, readLock, writeLock } from "./lock.mjs";
import { checkTarget, destPath, inside, writeInside } from "./safe.mjs";

export const spec = {
  name: "add",
  usage: "add <id...> [--no-tests] [--install] [--dest dir]",
  summary: "Copy modules and their requires closure into the app, merge packages and scripts, regenerate the generated files",
  positionals: { min: 1, max: 64, names: ["id"] },
  flags: {
    tests: { type: "boolean", default: true, doc: "copy the modules' test directories (--no-tests leaves them out)" },
    install: { type: "boolean", doc: "run npm install afterwards (never runs otherwise)" },
    dest: { type: "string", doc: "install root for a workspace package, for example packages/foundry/src/foundry" },
    into: { type: "string", doc: "workspace package directory: same as --dest <dir>/src/foundry" },
    "with-optional": { type: "boolean", doc: "also install the modules' optional modules" },
    register: { type: "boolean", default: true, doc: "record the app in the fleet file (--no-register skips it)" },
  },
};

/** `add theme:<id>`: plan copying one theme file from the pack that provides it, if the app's template allows it. */
function planTheme(ctx, appDir, lock, theme) {
  assertId(theme, "theme id");
  if (Object.hasOwn(lock.themes, theme)) fail("FND-E022", { module: `theme:${theme}`, installed: `design/themes/${theme}.theme.json` });
  const template = ctx.registry.templates.get(lock.template.id);
  if (template && !template.manifest.themes.allowed.includes(theme)) fail("FND-E015", { theme, template: lock.template.id });
  const pack = [...ctx.registry.modules.values()].filter((m) => m.manifest.kind === "theme").sort((a, b) => (a.id < b.id ? -1 : 1))
    .find((m) => existsSync(join(m.dir, "themes", `${theme}.theme.json`)));
  if (!pack) fail("FND-E015", { theme, template: lock.template.id });
  const rel = `design/themes/${theme}.theme.json`;
  if (existsSync(inside(appDir, rel))) fail("FND-E024", { path: rel });
  checkTarget(appDir, rel);
  return { theme, rel, pack: pack.id, bytes: readFileSync(join(pack.dir, "themes", `${theme}.theme.json`)) };
}

function applyTheme(appDir, lock, t) {
  writeInside(appDir, t.rel, t.bytes);
  lock.themes[t.theme] = { pack: t.pack, sha256: hashOf(t.bytes) };
  return `theme ${t.theme} copied to ${t.rel} from ${t.pack}`;
}

export async function run(ctx) {
  const appDir = findApp(ctx.cwd);
  const lock = readLock(appDir);
  if (ctx.flags.dest && ctx.flags.into) fail("FND-E001", { detail: "use --dest or --into, not both" });
  const dest = ctx.flags.into ? destPath(`${destPath(ctx.flags.into, "--into")}/src/foundry`) : ctx.flags.dest ? destPath(ctx.flags.dest) : lock.dest;
  const themes = ctx.positionals.filter((p) => p.startsWith("theme:")).map((p) => p.slice(6));
  const names = ctx.positionals.filter((p) => !p.startsWith("theme:"));
  const ids = [];
  for (const name of names) {
    const hit = lookup(ctx.registry, name);
    if (hit.kind === "template") fail("FND-E001", { detail: `${name} is a template: use foundry new` });
    for (const id of hit.kind === "alias" ? hit.ids : [hit.id]) if (!ids.includes(id)) ids.push(id);
  }
  const lines = [];
  let plan = null;
  if (ids.length > 0) plan = planInstall({ home: ctx.home, registry: ctx.registry, appDir, lock, dest, ids, noTests: !ctx.flags.tests, withOptional: Boolean(ctx.flags["with-optional"]), addedBy: "add" });
  const themePlans = [...new Set(themes)].map((theme) => planTheme(ctx, appDir, lock, theme));
  for (const t of themePlans) lines.push(applyTheme(appDir, lock, t));
  let result = { modules: [], envNames: [], contributes: [] };
  if (plan) {
    result = applyInstall({ appDir, lock, plan });
    lines.unshift(...installLines(lock, plan, result));
  } else writeLock(appDir, lock);
  if (ctx.flags.install) {
    const [cmd, pre] = npmCommand();
    const r = runProgram(cmd, [...pre, "install"], { cwd: appDir });
    if (r.status !== 0) fail("FND-E090", { detail: `npm install exited ${r.status}; the modules are copied, rerun npm install` });
    lines.push("npm install: done");
  }
  if (ctx.flags.register) registerApp(ctx.env, appDir, lock.template.id, (m) => ctx.out.log(m));
  ctx.out.respond({ ok: true, modules: result.modules, themes, env_local: result.envNames, registry_lines: result.contributes }, lines);
  return EXIT.ok;
}
