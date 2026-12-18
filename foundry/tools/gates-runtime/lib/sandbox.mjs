// Two scratch trees for the runtime checks, both under <home>/.verify/sandbox/ and removed when the check ends.
// mirror(): a copy of the subject at its own relative place in a tree whose every other entry links back to the
// checkout, so relative imports to siblings (../core-errors/src) and ../../cli still resolve while the subject itself
// can be run, covered or mutated without touching the original. copyIn(): an app built the way a user's app is,
// through the real `foundry add` path of foundry-cli-apply, with only the module's requires closure on offer, so an
// import that escapes the closure fails there even though it resolves inside Foundry.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, relative, resolve, sep } from "node:path";
import { extraNodePaths, heavy, overlayNodeModules, tail } from "./exec.mjs";

const NOT_MIRRORED = new Set([".verify", ".git", "node_modules"]);
const copyFilter = (src) => !src.split(sep).some((p) => p === "node_modules" || p === ".verify" || p === ".git");

/** The requires closure of a module id over ctx.modules (itself first, then breadth-first); unknown ids left out. */
export function closureOf(ctx, id) {
  const seen = [];
  const queue = [id];
  while (queue.length > 0) {
    const next = queue.shift();
    if (seen.includes(next)) continue;
    seen.push(next);
    for (const ref of ctx.modules.get(next)?.manifest?.requires ?? []) {
      const dep = String(ref).slice(0, String(ref).lastIndexOf("@"));
      if (ctx.modules.has(dep)) queue.push(dep);
    }
  }
  return seen;
}

/**
 * Mirror the checkout into work with a real copy of subject.dir. Returns { root: copy of the subject, top: work }.
 * <work>/node_modules is an overlay: the subject's own installs, FOUNDRY_VERIFY_NODE_PATH, then the root's packages.
 */
export function mirror(home, subject, work) {
  const abs = resolve(subject.dir);
  const inside = abs.startsWith(resolve(home) + sep);
  // A subject outside the checkout (a kit fixture root) is mirrored under work/external/<its root's name>.
  const [base, rel] = inside ? [resolve(home), relative(home, abs)] : [dirname(dirname(abs)), relative(dirname(dirname(abs)), abs)];
  const chain = rel.split(sep);
  const top = inside ? work : join(work, "external");
  if (inside) for (const e of readdirSync(home)) if (!NOT_MIRRORED.has(e) && e !== chain[0]) symlinkSync(join(home, e), join(work, e));
  for (let i = 0; i < chain.length - 1; i += 1) {
    const real = join(base, ...chain.slice(0, i + 1));
    const into = join(top, ...chain.slice(0, i + 1));
    mkdirSync(into, { recursive: true });
    for (const e of readdirSync(real)) if (e !== chain[i + 1] && !NOT_MIRRORED.has(e)) symlinkSync(join(real, e), join(into, e));
  }
  const root = join(top, ...chain);
  cpSync(abs, root, { recursive: true, filter: copyFilter });
  overlayNodeModules(work, [join(abs, "node_modules"), ...extraNodePaths(), join(home, "node_modules")]);
  return { root, top: work };
}

const sha = (data) => createHash("sha256").update(data).digest("hex");

/**
 * Build <work>/app through `foundry add <id>` with a private Foundry home that offers only the closure modules (copied,
 * never linked: the registry reads real directories) and links this checkout's tools. Returns
 * { ok, app, dest, ids, reason }.
 */
export function copyIn(home, ctx, subject, work) {
  const ids = closureOf(ctx, subject.id);
  const shome = join(work, "home");
  mkdirSync(join(shome, "modules"), { recursive: true });
  mkdirSync(join(shome, "tools"), { recursive: true });
  for (const t of readdirSync(join(home, "tools"))) symlinkSync(join(home, "tools", t), join(shome, "tools", t));
  for (const f of ["pins.json", "package.json", "tsconfig.base.json"]) if (existsSync(join(home, f))) cpSync(join(home, f), join(shome, f));
  for (const id of ids) cpSync(ctx.modules.get(id).dir, join(shome, "modules", id), { recursive: true, filter: copyFilter });
  const app = join(work, "app");
  mkdirSync(app, { recursive: true });
  const pins = existsSync(join(home, "pins.json")) ? readFileSync(join(home, "pins.json")) : Buffer.from("{}");
  const lock = { foundry: { schema: 1, kit: "0.0.0" }, template: { id: "sandbox", version: "0.0.0", options: {} }, dest: "src/foundry", themes: {}, pins_hash: `sha256:${sha(pins)}`,
    modules: {}, template_files: {}, generated: {}, detached: [], workspaces: {} };
  writeFileSync(join(app, "foundry.lock.json"), `${JSON.stringify(lock, null, 2)}\n`);
  writeFileSync(join(app, "package.json"), `${JSON.stringify({ name: "verify-sandbox", private: true }, null, 2)}\n`);
  const user = join(work, "user");
  mkdirSync(user, { recursive: true });
  const r = heavy(home, [process.execPath, join(home, "bin", "foundry.mjs"), "add", subject.id, "--no-register"], {
    cwd: app, governed: false, timeoutSec: 120, env: { FOUNDRY_HOME: shome, HOME: user, XDG_CONFIG_HOME: join(user, "cfg") },
  });
  const dest = join(app, "src", "foundry");
  if (r.status !== 0) return { ok: false, app, dest, ids, reason: `foundry add ${subject.id} failed in the sandbox (exit ${r.status}): ${tail(r.stderr || r.stdout)}` };
  const missing = ids.filter((id) => !existsSync(join(dest, id, "module.json")));
  if (missing.length) return { ok: false, app, dest, ids, reason: `foundry add did not copy ${missing.join(", ")}` };
  overlayNodeModules(app, [...ids.map((id) => join(ctx.modules.get(id).dir, "node_modules")), ...extraNodePaths(), join(home, "node_modules")]);
  return { ok: true, app, dest, ids, reason: null };
}

/** A strict tsconfig for `include` (absolute globs), written to dir; the strict flags are forced, never inherited. */
export function strictTsconfig(home, dir, include, { exclude = [] } = {}) {
  const file = join(dir, "tsconfig.verify.json");
  const doc = {
    extends: join(home, "tsconfig.base.json"),
    compilerOptions: { strict: true, noUncheckedIndexedAccess: true, exactOptionalPropertyTypes: true, noEmit: true, skipLibCheck: true, allowJs: false, incremental: false },
    include, exclude: ["**/node_modules/**", "**/test/fixtures/**", ...exclude],
  };
  if (!existsSync(doc.extends)) delete doc.extends;
  writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`);
  return file;
}

/** TypeScript diagnostics of `tsc --noEmit` output: [{ file (relative to base), line, code, message }]. */
export function tscDiagnostics(text, base) {
  const out = [];
  for (const m of String(text).matchAll(/^(.+?)\((\d+),\d+\): error (TS\d+): (.+)$/gm)) {
    const abs = resolve(base, m[1]);
    out.push({ file: relative(base, abs).split(sep).join("/"), line: Number(m[2]), code: m[3], message: m[4].slice(0, 200) });
  }
  for (const m of String(text).matchAll(/^error (TS\d+): (.+)$/gm)) out.push({ file: ".", line: 0, code: m[1], message: m[2].slice(0, 200) });
  return out;
}

