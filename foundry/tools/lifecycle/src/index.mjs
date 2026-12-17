// Public surface of the lifecycle tool: the pure helpers other tools and tests may use. Commands are loaded by the
// CLI from their own files (tools/cli/src/commands.mjs routes status, outdated, diff, upgrade, accept, eject, detach,
// backport, fleet, doctor and install-skills here).
export { MUTEX_FILE, STAGE_DIR, PROPOSALS_DIR, REPORT_FILE, BASE_DIR, parseVersion, compareVersions, behindKind, parseChangelog, sectionsBetween, withAppLock } from "./lib.mjs";
export { unifiedDiff, diffLines } from "./udiff.mjs";
export { mergeText, conflictHunks, hasMarkers, hasGit } from "./merge.mjs";
export { advisoriesFor, openAdvisories, ageDays, isStale, STALE_DAYS } from "./advisories.mjs";
export { appStatus, moduleState } from "./status.mjs";
export { outdatedList } from "./outdated.mjs";
export { planManaged, planOwned, upstreamFiles, oldUpstream, checkMigrations } from "./sync.mjs";
export { selectUpgrade, needsMajor } from "./select.mjs";
export { OVERRIDES_FILE, PAIRS, parseColor, contrast, gateCascade, gateApp } from "./contrast.mjs";
export { backportPatch } from "./backport.mjs";
export { upstreamDiff } from "./diff.mjs";
export { fleetRows } from "./fleet.mjs";
export { appFindings, REIMPLEMENTED } from "./doctor-checks.mjs";
export { prodFindings, urlFindings, DEV_BYPASSES } from "./preflight.mjs";
export { skillPlan, POINTER, SKILL_SOURCE } from "./install-skills.mjs";
