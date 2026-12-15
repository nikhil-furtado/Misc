// `foundry pins add|install|merge`. Builders request a package (add) and test with a per-module install (install);
// the integrator merges requests into pins.json (merge, see pins-merge.mjs). Nothing here writes the shared root
// node_modules, and no package name or version reaches npm before it passed the pins schema.
import { join, resolve, sep } from "node:path";
import { realpathSync } from "node:fs";
import { EXIT, fail, usage } from "./errors.mjs";
import { assertId, isDir, isFile, npmCommand, readJson, readJsonIf, run as runProgram, writeJsonAtomic } from "./fsx.mjs";
import { loadPinsAt, pinned } from "./registry.mjs";
import { mergeRequests } from "./pins-merge.mjs";
import { readRequests, splitSpec, validPin } from "./pins-requests.mjs";

export const spec = {
  name: "pins", usage: "pins add <name>@<exact> --reason R [--module id] | pins install <id> | pins merge [--dry-run] [--allow-bump]",
  summary: "Request a package pin (add), install a module's pinned packages into modules/<id>/node_modules (install), merge requests into pins.json (merge: integrator only).",
  positionals: { min: 1, max: 2, names: ["subcommand", "argument"] },
  flags: {
    reason: { type: "string", doc: "why the package is needed (add)" },
    module: { type: "string", doc: "module the request belongs to (add; default: the module directory you are in)" },
    ecosystem: { type: "string", default: "npm", doc: "npm, pip or pub (add)" },
    license: { type: "string", doc: "SPDX licence id for a pip or pub request (add): merge cannot ask those registries and reports the value as unverified; npm requests are judged on the registry's licence, so the flag is refused for npm" },
    "dry-run": { type: "boolean", doc: "merge: validate and print, write nothing" },
    "allow-bump": { type: "boolean", doc: "merge: let a request change a version that pins.json already has" },
  },
};

function moduleFromCwd(home, cwd) {
  const root = join(realpathSync(home), "modules") + sep;
  const here = (() => { try { return realpathSync(cwd); } catch { return resolve(cwd); } })();
  return here.startsWith(root) ? here.slice(root.length).split(sep)[0] : undefined;
}

function add(ctx) {
  const { home, flags, out } = ctx;
  const { name, version } = splitSpec(ctx.positionals[1] ?? usage("missing argument <name>@<exact>"));
  const eco = flags.ecosystem;
  if (!validPin(eco, name, version)) fail("FND-E070", { package: `${name}@${version}` });
  if (flags.license !== undefined && eco === "npm") usage("--license applies to pip and pub requests only: for npm, pins merge reads the licence from the registry and a declared value is never trusted");
  const reason = (flags.reason ?? usage("--reason is required: say why the package is needed")).replace(/\s+/g, " ").trim();
  if (reason === "") usage("--reason must not be empty");
  const id = assertId(flags.module ?? moduleFromCwd(home, ctx.cwd) ?? usage("--module <id> is required outside a module directory"));
  if (!isDir(join(home, "modules", id))) fail("FND-E010", { name: id, nearest: "(create it with foundry new-module)" });
  const current = pinned(loadPinsAt(home)[eco], name);
  if (current === version) {
    out.respond({ added: false, reason: "already pinned" }, [`${name}@${version} is already in pins.json; no request needed`]);
    return EXIT.ok;
  }
  if (current) out.log(`pins.json pins ${name} at ${current}; the integrator decides on ${version}`);
  const entry = { name, version, reason, ...(eco === "npm" ? {} : { ecosystem: eco }), ...(flags.license ? { license: flags.license } : {}) };
  const requests = [...readRequests(home, id).filter((r) => !(r.name === name && (r.ecosystem ?? "npm") === eco)), entry].sort((a, b) => (a.name < b.name ? -1 : 1));
  writeJsonAtomic(join(home, "modules", id, "PINS-REQUEST.json"), requests.map(({ ecosystem, ...r }) => (ecosystem && ecosystem !== "npm" ? { ...r, ecosystem } : r)));
  out.respond({ added: true, module: id, request: entry }, [`requested ${name}@${version} for ${id} (modules/${id}/PINS-REQUEST.json); the integrator runs foundry pins merge`]);
  return EXIT.ok;
}

const installedVersion = (dir, name) => readJsonIf(join(dir, "node_modules", name, "package.json"))?.version;

function install(ctx) {
  const { home, out } = ctx;
  const id = assertId(ctx.positionals[1] ?? usage("missing argument <id>"));
  const dir = join(home, "modules", id);
  if (!isFile(join(dir, "module.json"))) fail("FND-E010", { name: id, nearest: "(no such module directory)" });
  const manifest = readJson(join(dir, "module.json"), home);
  const pins = loadPinsAt(home);
  const requested = new Map(readRequests(home, id).filter((r) => (r.ecosystem ?? "npm") === "npm").map((r) => [r.name, r.version]));
  const want = [];
  for (const name of Object.keys({ ...manifest.npm, ...manifest.npm_dev }).sort()) {
    const version = requested.get(name) ?? pinned(pins.npm, name);
    if (version === undefined) fail("FND-E073", { package: name, module: id });
    if (!validPin("npm", name, version)) fail("FND-E070", { package: `${name}@${version}` });
    want.push({ name, version });
  }
  const todo = want.filter((p) => installedVersion(dir, p.name) !== p.version);
  if (todo.length > 0) {
    const [cmd, lead] = npmCommand();
    const args = [...lead, "install", "--no-save", "--no-package-lock", "--ignore-scripts", "--no-audit", "--no-fund", "--prefix", dir, "--", ...todo.map((p) => `${p.name}@${p.version}`)];
    const result = runProgram(cmd, args, { cwd: home, timeout: 600000 });
    if (result.status !== 0) fail("FND-E090", { detail: `npm install failed for ${id}: ${result.stderr.split("\n").find((l) => l.trim()) ?? "no output"}` });
    const wrong = want.find((p) => installedVersion(dir, p.name) !== p.version);
    if (wrong) fail("FND-E090", { detail: `npm installed ${wrong.name} at ${installedVersion(dir, wrong.name) ?? "nothing"}, not the pinned ${wrong.version}` });
  }
  out.respond({ module: id, installed: todo.map((p) => `${p.name}@${p.version}`), upToDate: want.length - todo.length }, [
    todo.length === 0 ? `modules/${id}/node_modules is up to date (${want.length} packages)` : `installed ${todo.length} of ${want.length} packages into modules/${id}/node_modules`,
    ...todo.map((p) => `  ${p.name}@${p.version}`),
  ]);
  return EXIT.ok;
}

export function run(ctx) {
  const sub = ctx.positionals[0];
  if (sub === "add") return add(ctx);
  if (sub === "install") return install(ctx);
  if (sub === "merge") {
    if (ctx.positionals.length > 1) usage(`unexpected argument "${ctx.positionals[1]}"`);
    return mergeRequests(ctx);
  }
  return usage(`unknown pins subcommand "${String(sub).slice(0, 30)}" (add, install or merge)`);
}
