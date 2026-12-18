// `foundry new <dir> --template T`: scaffold an app in a staging directory beside <dir> and move it into place only
// when every step succeeded, so a refused or failed `new` leaves nothing behind. Template files are copied once (with
// the declared placeholders filled in) and tracked in lock.template_files; modules go through the install engine.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, rmdirSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { EXIT, fail, lookup, usage, walk, run as runProgram } from "../../cli/src/index.mjs";
import { npmCommand } from "../../cli/src/fsx.mjs";
import { composeTemplate, parseOptions } from "../../cli/src/resolve.mjs";
import { CLAUDE_FILE } from "./claude-block.mjs";
import { registerApp } from "./fleet.mjs";
import { applyInstall, installLines, planInstall, PACKAGE_FILE } from "./install.mjs";
import { DEFAULT_DEST, emptyLock, hashOf, kitFacts } from "./lock.mjs";
import { addMembers, parsePackage } from "./package-merge.mjs";
import { destPath, inside, writeInside } from "./safe.mjs";

const APP_NAME = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,63}$/;
const TEXT = /\.(md|mdx|txt|json|jsonc|ts|tsx|mts|js|mjs|cjs|css|html|ya?ml|toml|env|example|gitignore|py|dart|sh)$|(^|\/)(Dockerfile|\.[a-z]+rc|\.gitignore|\.editorconfig|\.nvmrc)$/;
const REGISTRIES = {
  nav: "export type NavItem = { label: string; href: string; permission?: string };\n\nexport const nav: NavItem[] = [];\n",
  permissions: "export type Permission = { id: string; doc?: string };\n\nexport const permissions: Permission[] = [];\n",
  jobs: "export type Job = { name: string; schedule: string; run: () => Promise<void> };\n\nexport const jobs: Job[] = [];\n",
};

export const spec = {
  name: "new",
  usage: "new <dir> --template T [--theme X] [--option k=v] [--into dir]",
  summary: "Scaffold an app from a template: modules, lock, generated files, CLAUDE.md block, .env.local with dev secrets",
  positionals: { min: 1, max: 1, names: ["dir"] },
  flags: {
    template: { type: "string", doc: "template id (template:<id> also accepted)" },
    theme: { type: "string", doc: "one of the template's allowed themes (default: the template's default)" },
    option: { type: "list", doc: "template option name=value, repeatable" },
    into: { type: "string", doc: "workspace package directory: modules go to <dir>/src/foundry" },
    name: { type: "string", doc: "app name for the placeholders (default: the directory name)" },
    tests: { type: "boolean", default: true, doc: "copy the modules' test directories (--no-tests leaves them out)" },
    install: { type: "boolean", doc: "run npm install afterwards (never runs otherwise)" },
    register: { type: "boolean", default: true, doc: "record the app in the fleet file (--no-register skips it)" },
    "with-optional": { type: "boolean", doc: "also install the optional modules of the composition" },
  },
};

/** A template scaffold glob as a RegExp: ** spans directories, * and ? stay inside one segment. */
export function globRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") { re += glob[i + 2] === "/" ? "(?:.*/)?" : ".*"; i += glob[i + 2] === "/" ? 2 : 1; }
    else if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

const slugOf = (name) => { const s = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); return /^[a-z]/.test(s) ? s : `app-${s}`.replace(/-+$/, ""); };

/** Copy templates/<id>/files into the staging app, filling {{placeholder}} in text files. Returns template_files. */
function copyTemplateFiles(entry, staging, values, scaffoldGlobs) {
  const dir = join(entry.dir, "files");
  const tracked = {};
  if (!existsSync(dir)) return tracked;
  const globs = scaffoldGlobs.map(globRegExp);
  for (const rel of walk(dir)) {
    let data = readFileSync(join(dir, rel));
    if (TEXT.test(rel)) {
      let text = data.toString("utf8");
      for (const [key, value] of Object.entries(values)) text = text.split(`{{${key}}}`).join(value);
      data = Buffer.from(text, "utf8");
    }
    writeInside(staging, rel, data);
    if (rel !== PACKAGE_FILE && rel !== CLAUDE_FILE && globs.some((g) => g.test(rel))) tracked[rel] = { sha256: hashOf(data), zone: "scaffold" };
  }
  return tracked;
}

/** Defaults every new app gets unless the template already defines them: inner-loop scripts that skip module tests. */
function defaultScripts(dest) {
  return [
    ["typecheck", "tsc --noEmit -p tsconfig.typecheck.json"],
    ["test", `vitest run --exclude '${dest}/**/test/**' --exclude '.foundry/**'`],
    ["verify", "npm run typecheck && npm run test"],
  ];
}

function scaffoldOnce(staging, lock, rel, text) {
  if (existsSync(inside(staging, rel))) return;
  writeInside(staging, rel, text);
  lock.template_files[rel] = { sha256: hashOf(text), zone: "scaffold" };
}

function findThemePack(registry, theme) {
  for (const [id, { dir, manifest }] of [...registry.modules].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const file = join(dir, "themes", `${theme}.theme.json`);
    if (manifest.kind === "theme" && existsSync(file)) return { pack: id, file };
  }
  return null;
}

export async function run(ctx) {
  const appDir = resolve(ctx.cwd, ctx.positionals[0]);
  if (existsSync(appDir) && readdirSync(appDir).length > 0) fail("FND-E024", { path: ctx.positionals[0] });
  if (!ctx.flags.template) usage("--template is required");
  const name = ctx.flags.template.startsWith("template:") ? ctx.flags.template : `template:${ctx.flags.template}`;
  const { entry } = lookup(ctx.registry, name);
  const composed = composeTemplate(ctx.registry, entry, parseOptions(ctx.flags.option));
  const t = composed.template;
  const theme = ctx.flags.theme ?? t.themes.default;
  const pack = t.themes.allowed.includes(theme) ? findThemePack(ctx.registry, theme) : null;
  if (!pack) fail("FND-E015", { theme, template: t.id });
  const dest = ctx.flags.into ? destPath(`${destPath(ctx.flags.into, "--into")}/src/foundry`) : DEFAULT_DEST;
  const appName = ctx.flags.name ?? basename(appDir);
  if (!APP_NAME.test(appName)) usage("the app name may use letters, digits, space, dot, dash and underscore (64 at most); pass --name");
  const values = { app_name: appName, app_slug: slugOf(appName), default_theme: theme };
  const placeholders = Object.fromEntries(Object.entries(values).filter(([k]) => (entry.manifest.placeholders ?? []).includes(k)));

  mkdirSync(dirname(appDir), { recursive: true });
  const staging = mkdtempSync(join(dirname(appDir), ".foundry-new-"));
  try {
    const lock = emptyLock({ template: { id: t.id, version: t.version, options: composed.selected }, dest, ...kitFacts(ctx.home) });
    lock.template_files = copyTemplateFiles(entry, staging, placeholders, entry.manifest.scaffold ?? []);
    const pkgPath = inside(staging, PACKAGE_FILE);
    let pkg = existsSync(pkgPath) ? readFileSync(pkgPath, "utf8") : `${JSON.stringify({ name: values.app_slug, version: "0.1.0", private: true, type: "module" }, null, 2)}\n`;
    const have = parsePackage(pkg).scripts ?? {};
    pkg = addMembers(pkg, "scripts", defaultScripts(dest).filter(([n]) => !Object.hasOwn(have, n)));
    writeInside(staging, PACKAGE_FILE, pkg);
    scaffoldOnce(staging, lock, "tsconfig.typecheck.json", `${JSON.stringify({ extends: "./tsconfig.json", exclude: ["node_modules", ".foundry", `${dest}/**/test`] }, null, 2)}\n`);
    for (const [file, body] of Object.entries(REGISTRIES)) scaffoldOnce(staging, lock, `${dest}/registry/${file}.ts`, `// App-owned registry, scaffolded once by foundry new. \`foundry add\` prints the lines to add here.\n${body}`);
    const themeBytes = readFileSync(pack.file);
    writeInside(staging, `design/themes/${theme}.theme.json`, themeBytes);
    lock.themes[theme] = { pack: pack.pack, sha256: hashOf(themeBytes) };

    const plan = planInstall({ home: ctx.home, registry: ctx.registry, appDir: staging, lock, dest, ids: composed.ids, noTests: !ctx.flags.tests, withOptional: Boolean(ctx.flags["with-optional"]), addedBy: `tpl-${t.id}` });
    const result = applyInstall({ appDir: staging, lock, plan });
    if (existsSync(appDir)) rmdirSync(appDir);
    renameSync(staging, appDir);
    const lines = [`new: ${ctx.positionals[0]} from template ${t.id} ${t.version} (theme ${theme})`, ...installLines(lock, plan, result)];
    if (ctx.flags.install) {
      const [cmd, pre] = npmCommand();
      const r = runProgram(cmd, [...pre, "install"], { cwd: appDir });
      if (r.status !== 0) fail("FND-E090", { detail: `npm install exited ${r.status}; the app is written, rerun npm install in it` });
      lines.push("npm install: done");
    }
    if (ctx.flags.register && registerApp(ctx.env, appDir, appName, (m) => ctx.out.log(m))) lines.push("registered in the fleet file");
    for (const h of composed.hidden) lines.push(`hidden option ${h.option}: ${h.unit} is ${h.status}, needs ${h.need}`);
    lines.push(`next: cd ${ctx.positionals[0]} && npm install && npm run verify; foundry env --prod lists what production needs`);
    ctx.out.respond({ ok: true, app: appDir, template: t.id, theme, modules: result.modules, env_local: result.envNames }, lines);
    return EXIT.ok;
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}
