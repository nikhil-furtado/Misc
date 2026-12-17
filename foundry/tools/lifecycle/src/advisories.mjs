// Offline advisories: advisories/<module>.json in the Foundry checkout ({module, fixed_in, severity, summary}, written by
// `foundry index` from [security] CHANGELOG entries). When the file is absent the same entries are derived from the
// module's CHANGELOG with the index's own reader, so a checkout that was not re-indexed still reports them. No network.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readJson } from "../../cli/src/index.mjs";
import { advisoriesOf } from "../../cli/src/index-cmd.mjs";
import { compareVersions, parseChangelog } from "./lib.mjs";

const DAY = 86_400_000;
export const STALE_DAYS = 14;

const valid = (a, id) => a && typeof a === "object" && a.module === id && typeof a.fixed_in === "string" && typeof a.summary === "string";

/** Every advisory of a module, oldest fix first, each with the release date its CHANGELOG heading gives (or null). */
export function advisoriesFor(home, id) {
  const changelogPath = join(home, "modules", id, "CHANGELOG.md");
  const changelog = existsSync(changelogPath) ? readFileSync(changelogPath, "utf8") : "";
  const file = join(home, "advisories", `${id}.json`);
  const list = existsSync(file) ? readJson(file, home) : advisoriesOf(id, changelog);
  const dates = new Map(parseChangelog(changelog).map((s) => [s.version, s.date]));
  return (Array.isArray(list) ? list : []).filter((a) => valid(a, id))
    .map((a) => ({ module: id, fixed_in: a.fixed_in, severity: typeof a.severity === "string" ? a.severity : "high", summary: a.summary, date: dates.get(a.fixed_in) ?? null }))
    .sort((a, b) => compareVersions(a.fixed_in, b.fixed_in));
}

/** Advisories the installed version does not have yet (fixed_in greater than installed). */
export function openAdvisories(home, id, installed) {
  return advisoriesFor(home, id).filter((a) => compareVersions(a.fixed_in, installed) > 0);
}

/**
 * Age of an advisory in whole days at `now`, or null when its release carries no date. doctor --ci fails closed on
 * an advisory whose age is unknown or over STALE_DAYS.
 */
export function ageDays(advisory, now) {
  if (!advisory.date) return null;
  const t = Date.parse(`${advisory.date}T00:00:00Z`);
  return Number.isNaN(t) ? null : Math.floor((now - t) / DAY);
}

export const isStale = (advisory, now) => { const age = ageDays(advisory, now); return age === null || age > STALE_DAYS; };
