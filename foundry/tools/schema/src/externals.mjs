// Classification of docs/synthesis/EXTERNALS.json keys, used to prove every npm and pip package named there
// is pinned (or listed in PINS-TODO.md). Environment names are classified by rule, other keys by externals-map.json:
// an exact key in `entries`, else the first matching regular expression in `patterns`.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ENV_KEY = /^env[ :]/;

/** { kind: "env" | "pkg" | "tool" | "none" | "todo", npm?, pip?, pub?, note?, why? } or null when the key is unclassified. */
export function classifyExternal(key, map) {
  if (ENV_KEY.test(key)) return { kind: "env" };
  if (Object.hasOwn(map.entries, key)) return map.entries[key];
  const hit = (map.patterns ?? []).find((p) => new RegExp(p.pattern, "u").test(key));
  return hit ?? null;
}

/** The parsed externals-map.json: { entries, patterns }. */
export function loadExternalsMap(schemaDir) {
  const data = JSON.parse(readFileSync(join(schemaDir, "externals-map.json"), "utf8"));
  return { entries: data.entries, patterns: data.patterns ?? [] };
}

/** The sorted package names per ecosystem that the given EXTERNALS keys name. */
export function externalPackages(keys, map) {
  const out = { npm: new Set(), pip: new Set(), pub: new Set() };
  for (const key of keys) {
    const c = classifyExternal(key, map);
    if (c?.kind !== "pkg") continue;
    for (const eco of Object.keys(out)) for (const name of c[eco] ?? []) out[eco].add(name);
  }
  return { npm: [...out.npm].sort(), pip: [...out.pip].sort(), pub: [...out.pub].sort() };
}
