// Offline advisories: advisories/<module>.json in the Foundry checkout ({module, fixed_in, severity, summary}, written by
// `foundry index` from [security] CHANGELOG entries), united with the entries derived from the module's CHANGELOG by the
// index's own reader, so a checkout that was not re-indexed still reports a new [security] entry. A file that is not a
// list of valid advisories fails closed: it becomes an open advisory of its own. No network.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { advisoriesOf } from "../../cli/src/index-cmd.mjs";
import { compareVersions, parseChangelog } from "./lib.mjs";

const DAY = 86_400_000;
export const STALE_DAYS = 14;

const valid = (a, id) => a && typeof a === "object" && a.module === id && typeof a.fixed_in === "string" && typeof a.summary === "string";

/** advisories/<id>.json as a list, or null when it exists but is not a list of valid advisories of this module. */
function listedAdvisories(home, id) {
  const file = join(home, "advisories", `${id}.json`);
  if (!existsSync(file)) return [];
  let doc = null;
  try { const text = readFileSync(file, "utf8"); doc = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text); } catch { doc = null; }
  return Array.isArray(doc) && doc.every((a) => valid(a, id)) ? doc : null;
}

/**
 * Every advisory of a module, oldest fix first, each with the release date its CHANGELOG heading gives (or null): the
 * advisories file and the CHANGELOG united (same fixed_in and summary counted once). A malformed file adds one entry
 * with malformed: true, which is always open, so status --ci and doctor --ci fail until the file is regenerated.
 */
export function advisoriesFor(home, id) {
  const changelogPath = join(home, "modules", id, "CHANGELOG.md");
  const changelog = existsSync(changelogPath) ? readFileSync(changelogPath, "utf8") : "";
  const listed = listedAdvisories(home, id);
  const dates = new Map(parseChangelog(changelog).map((s) => [s.version, s.date]));
  const seen = new Set();
  const out = [];
  for (const a of [...(listed ?? []), ...advisoriesOf(id, changelog)]) {
    const key = `${a.fixed_in}\n${a.summary}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ module: id, fixed_in: a.fixed_in, severity: typeof a.severity === "string" ? a.severity : "high", summary: a.summary, date: dates.get(a.fixed_in) ?? null });
  }
  out.sort((a, b) => compareVersions(a.fixed_in, b.fixed_in));
  if (listed === null) out.push({ module: id, fixed_in: "unknown", severity: "high", summary: `advisories/${id}.json is malformed, so it is treated as an open advisory (rerun foundry index)`, date: null, malformed: true });
  return out;
}

/** Advisories the installed version does not have yet (fixed_in greater than installed), and a malformed file. */
export function openAdvisories(home, id, installed) {
  return advisoriesFor(home, id).filter((a) => a.malformed === true || compareVersions(a.fixed_in, installed) > 0);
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
