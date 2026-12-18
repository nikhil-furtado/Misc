// The build ledger: BUILD-PLAN.json units and the verdicts of their last verifier. A unit is verified when
// docs/build/verdicts/<unit>.json says verdict "pass" (the same rule as tools/build_status.py).
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { readJson, readJsonIf, isDir } from "./fsx.mjs";
import { fail } from "./errors.mjs";
import { nearest } from "./registry.mjs";

export function loadPlan(home) {
  const plan = readJson(join(home, "BUILD-PLAN.json"), home);
  if (!Array.isArray(plan.units)) fail("FND-E090", { detail: "BUILD-PLAN.json has no units list" });
  return new Map(plan.units.map((u) => [u.id, u]));
}

/** Set of unit ids whose latest verdict is a pass. A missing, unreadable or failing verdict is not verified. */
export function verifiedUnits(home) {
  const dir = join(home, "docs", "build", "verdicts");
  const done = new Set();
  if (!isDir(dir)) return done;
  for (const file of readdirSync(dir)) {
    if (!file.endsWith(".json")) continue;
    let verdict;
    try { verdict = readJsonIf(join(dir, file), home); } catch { continue; }
    if (verdict && verdict.verdict === "pass") done.add(file.slice(0, -5));
  }
  return done;
}

/** Units that are not verified and whose depends_on are all verified, ordered by wave then id. */
export function readyUnits(units, done) {
  return [...units.values()].filter((u) => !done.has(u.id) && (u.depends_on ?? []).every((d) => done.has(d))).sort((a, b) => a.wave - b.wave || (a.id < b.id ? -1 : 1));
}

export function unitOrFail(units, id) {
  const unit = units.get(id);
  if (!unit) fail("FND-E010", { name: id, nearest: nearest(id, units.keys()).join(", ") || "(nothing close)" });
  return unit;
}
