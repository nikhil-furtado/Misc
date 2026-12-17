// `foundry env [--check|--prod]` and the git-ignored .env.local of a new app. Names, levels and doc lines are printed;
// a value never is, whatever its source. Production readiness fails closed: unset, placeholder and short all count.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { EXIT, fail, usage } from "../../cli/src/index.mjs";
import { renderEnvExample, topoOrder, ENV_EXAMPLE } from "./generate.mjs";
import { findApp, readLock } from "./lock.mjs";
import { inside, writeInside } from "./safe.mjs";
import { appModel } from "./wire.mjs";

export const ENV_LOCAL = ".env.local";
export const GITIGNORE = ".gitignore";
const PLACEHOLDER = /^CHANGE_ME/;

export const spec = {
  name: "env",
  usage: "env [--check|--prod]",
  summary: "List the app's variables, check .env.example, or list what production still needs (names only, never values)",
  positionals: { min: 0, max: 0 },
  flags: {
    check: { type: "boolean", doc: "every used variable has an installed owner and .env.example is current (exit 1 otherwise)" },
    prod: { type: "boolean", doc: "list the variables required in production that are unset, placeholders or too short (exit 1 when any)" },
  },
};

/** Every declared variable: [{ module, name, required, secret, min_length, dev_default, doc }] in root and module order. */
export function envEntries(model) {
  const out = [];
  for (const root of model.roots) {
    for (const id of topoOrder(root.manifests)) for (const e of root.manifests.get(id).env ?? []) out.push({ module: id, ...e });
  }
  return out;
}

/** Why a production value is not ready, or null: unset, placeholder or shorter than min_length. Never returns the value. */
export function prodProblem(entry, value) {
  if (value === undefined || value === "") return "unset";
  if (PLACEHOLDER.test(value)) return "placeholder";
  if (entry.min_length && value.length < entry.min_length) return `shorter than ${entry.min_length}`;
  return null;
}

/** The variables production still needs: required entries whose value in env is not ready. */
export function prodReport(model, env) {
  return envEntries(model).filter((e) => e.required).map((e) => ({ module: e.module, name: e.name, reason: prodProblem(e, Object.hasOwn(env, e.name) ? env[e.name] : undefined), doc: e.doc }))
    .filter((r) => r.reason !== null);
}

/** env --check findings: [text]. */
export function checkReport(appDir, model) {
  const problems = [];
  const owners = new Map();
  for (const e of envEntries(model)) owners.set(e.name, [...(owners.get(e.name) ?? []), e.module]);
  for (const [name, ids] of owners) if (ids.length > 1) problems.push(`${name} is owned by ${ids.join(" and ")}`);
  for (const root of model.roots) {
    for (const [id, m] of root.manifests) for (const name of m.uses_env ?? []) if (!owners.has(name)) problems.push(`${name} used by ${id} has no installed owner`);
  }
  const path = inside(appDir, ENV_EXAMPLE);
  if (!existsSync(path)) problems.push(`${ENV_EXAMPLE} is missing`);
  else if (readFileSync(path, "utf8") !== renderEnvExample(model)) problems.push(`${ENV_EXAMPLE} differs from the declared variables`);
  return problems;
}

const quote = (v) => (/^[A-Za-z0-9_./:@+-]*$/.test(v) ? v : JSON.stringify(v));

/**
 * Append the variables .env.local lacks: a fresh random value for each secret (never derived from a literal), the
 * dev_default of the others, a commented line for a required variable without one. Existing lines are never changed.
 * Returns the names written (values are never returned).
 */
export function ensureEnvLocal(appDir, entries) {
  const abs = inside(appDir, ENV_LOCAL);
  const current = existsSync(abs) ? readFileSync(abs, "utf8") : "";
  const present = new Set([...current.matchAll(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/gm)].map((m) => m[1]));
  const lines = [];
  const names = [];
  for (const e of entries) {
    if (present.has(e.name)) continue;
    present.add(e.name);
    if (e.secret) lines.push(`${e.name}=${randomBytes(Math.max(32, e.min_length ?? 0)).toString("base64url")}`);
    else if (typeof e.dev_default === "string" && !/[\r\n\u2028\u2029]/.test(e.dev_default)) lines.push(`${e.name}=${quote(e.dev_default)}`);
    else if (e.required) lines.push(`# ${e.name}= (required by ${e.module}: set it)`);
    else continue;
    names.push(e.name);
  }
  if (lines.length === 0) return names;
  const head = current.length === 0 ? "# Development values written by foundry. Git-ignored: never commit this file.\n" : current.endsWith("\n") ? "" : "\n";
  writeInside(appDir, ENV_LOCAL, `${current}${head}${lines.join("\n")}\n`, 0o600);
  ensureIgnored(appDir);
  return names;
}

/** Make sure git ignores .env.local: append the line to .gitignore when no line covers it. */
export function ensureIgnored(appDir) {
  const abs = inside(appDir, GITIGNORE);
  const text = existsSync(abs) ? readFileSync(abs, "utf8") : "";
  if (text.split(/\r?\n/).some((l) => [ENV_LOCAL, `/${ENV_LOCAL}`, ".env*", ".env.*", ".env*.local"].includes(l.trim()))) return;
  writeInside(appDir, GITIGNORE, `${text}${text.length === 0 || text.endsWith("\n") ? "" : "\n"}${ENV_LOCAL}\n`);
}

export async function run(ctx) {
  if (ctx.flags.check && ctx.flags.prod) usage("use --check or --prod, not both");
  const appDir = findApp(ctx.cwd);
  const lock = readLock(appDir);
  const model = appModel(appDir, lock);
  if (ctx.flags.prod) {
    const missing = prodReport(model, ctx.env);
    ctx.out.respond({ ok: missing.length === 0, missing }, missing.length === 0
      ? ["env --prod: every variable required in production is set"]
      : missing.map((m) => `${m.module}  ${m.name}  ${m.reason}  ${m.doc}`));
    if (missing.length > 0) fail("FND-E040", { names: missing.map((m) => m.name).join(", ") });
    return EXIT.ok;
  }
  if (ctx.flags.check) {
    const problems = checkReport(appDir, model);
    ctx.out.respond({ ok: problems.length === 0, problems }, problems.length === 0 ? ["env --check: declarations and .env.example are current"] : problems);
    if (problems.length > 0) fail("FND-E042", { detail: problems[0] });
    return EXIT.ok;
  }
  const entries = envEntries(model);
  ctx.out.respond({ variables: entries.map(({ module, name, required, secret, min_length, doc }) => ({ module, name, required, secret, min_length: min_length ?? null, set: Object.hasOwn(ctx.env, name), doc })) },
    entries.map((e) => `${e.module}  ${e.name}  ${e.required ? "required" : "optional"}${e.secret ? " secret" : ""}  ${Object.hasOwn(ctx.env, e.name) ? "set" : "unset"}  ${e.doc}`));
  return EXIT.ok;
}
