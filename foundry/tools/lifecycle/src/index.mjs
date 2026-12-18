// Public surface of the lifecycle tool: the helpers other tools and tests may use. Commands are loaded by the CLI from
// their own files (tools/cli/src/commands.mjs routes status, outdated, diff, upgrade, accept, eject, detach, backport,
// fleet, doctor and install-skills here).
export { MUTEX_FILE, compareVersions, parseChangelog, withAppLock } from "./lib.mjs";
export { unifiedDiff } from "./udiff.mjs";
export { mergeText, hasMarkers } from "./merge.mjs";
export { advisoriesFor, openAdvisories, isStale } from "./advisories.mjs";
export { appStatus } from "./status.mjs";
export { planManaged, planOwned } from "./sync.mjs";
export { selectUpgrade } from "./select.mjs";
export { OVERRIDES_FILE, gateCascade, gateApp } from "./contrast.mjs";
export { backportPatch } from "./backport.mjs";
export { upstreamDiff } from "./diff.mjs";
export { fleetRows } from "./fleet.mjs";
export { appFindings } from "./doctor-checks.mjs";
export { BYPASS, prodFindings, urlFindings } from "./preflight.mjs";
export { skillPlan } from "./install-skills.mjs";
