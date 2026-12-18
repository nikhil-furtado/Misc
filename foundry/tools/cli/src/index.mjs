// Public surface of tools/cli for other units: argument parsing, output rules, errors, registry, resolution and the
// shared file helpers. One copy of each; import from here instead of writing a second loader. At most 40 exports (C19),
// each with a one-line signature in AGENT.md (C03): rarer helpers (parseOptions, mergedTemplate, meetsStatus, splitRef,
// sha256, fileHash, npmCommand, isFoundryHome, OWN_HOME, COMMANDS, commandNames) are deep-imported from their own file.
export { parseArgs, helpFor } from "./args.mjs";
export { createOutput, makeLog, die, clean } from "./output.mjs";
export { FoundryError, fail, usage, describe, EXIT } from "./errors.mjs";
export { resolveHome } from "./home.mjs";
export { loadRegistry, lookup, nearest, receiptOf, loadPinsAt, pinned } from "./registry.mjs";
export { closure, composeTemplate } from "./resolve.mjs";
export { loadPlan, verifiedUnits, readyUnits } from "./units.mjs";
export { buildPlan } from "./plan.mjs";
export { readJson, readJsonIf, writeJsonAtomic, writeFileAtomic, loadEnv, run, walk, copySet, assertId, isFile, isDir } from "./fsx.mjs";
export { main } from "./commands.mjs";
