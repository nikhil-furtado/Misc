// `foundry fleet status`: every app in the fleet file (~/.config/foundry/apps.json, written by new and add) with its
// counts of modules behind, SECURITY and DRIFT. Offline: the apps' locks and files and this Foundry checkout only.
import { EXIT, FoundryError, readJsonIf, usage } from "../../cli/src/index.mjs";
import { readLock } from "../../apply/src/index.mjs";
import { fleetFile } from "../../apply/src/fleet.mjs";
import { appStatus } from "./status.mjs";

export const spec = {
  name: "fleet",
  usage: "fleet status [--ci]",
  summary: "Every registered app: modules behind, SECURITY and DRIFT counts (offline)",
  positionals: { min: 1, max: 1, names: ["subcommand"] },
  flags: { ci: { type: "boolean", doc: "exit 1 when any app has SECURITY or DRIFT or cannot be read" } },
};

/** One row per registered app: { name, path, problem } or { name, path, behind, security, drift, modules }. */
export function fleetRows(home, registry, env) {
  const file = fleetFile(env);
  let doc = null;
  try { doc = readJsonIf(file); } catch { return { file, rows: [], problem: `${file} is not valid JSON`, unreadable: true }; }
  const apps = Array.isArray(doc?.apps) ? doc.apps.filter((a) => a && typeof a.path === "string") : [];
  const rows = apps.map((a) => {
    const name = typeof a.name === "string" ? a.name : a.path;
    try {
      const st = appStatus(home, registry, a.path, readLock(a.path));
      const count = (pred) => st.modules.filter(pred).length;
      return { name, path: a.path, modules: st.modules.length, behind: count((m) => m.behind !== null), security: count((m) => m.security.length > 0), drift: count((m) => m.drift.length > 0) };
    } catch (err) {
      if (!(err instanceof FoundryError) && !["ENOENT", "ENOTDIR", "EACCES"].includes(err.code)) throw err;
      return { name, path: a.path, problem: err instanceof FoundryError ? `${err.code}: no readable foundry.lock.json` : `unreadable (${err.code})` };
    }
  });
  return { file, rows, problem: doc === null ? `${file} does not exist yet (foundry new and add register apps)` : null };
}

export async function run(ctx) {
  if (ctx.positionals[0] !== "status") usage(`unknown fleet subcommand "${ctx.positionals[0]}": the only one is fleet status`);
  const { file, rows, problem, unreadable = false } = fleetRows(ctx.home, ctx.registry, ctx.env);
  const width = Math.max(4, ...rows.map((r) => r.name.length));
  const lines = rows.map((r) => (r.problem ? `${r.name.padEnd(width)}  ${r.problem}` : `${r.name.padEnd(width)}  ${r.modules} module(s), ${r.behind} behind, ${r.security} SECURITY, ${r.drift} DRIFT`));
  if (problem) lines.unshift(problem);
  else if (rows.length === 0) lines.push(`no apps registered in ${file}`);
  const bad = rows.filter((r) => r.problem || r.security > 0 || r.drift > 0);
  ctx.out.respond({ ok: bad.length === 0 && !unreadable, file, apps: rows }, lines, { cap: 120 });
  if (ctx.flags.ci && unreadable) { ctx.out.log(`fleet status --ci: ${file} cannot be read, so no app was checked`); return EXIT.verify; }
  if (ctx.flags.ci && bad.length > 0) { ctx.out.log(`fleet status --ci: ${bad.length} app(s) need attention (${bad.map((r) => r.name).join(", ")})`); return EXIT.verify; }
  return EXIT.ok;
}
