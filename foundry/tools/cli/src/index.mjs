// Public surface of tools/cli for other units: argument parsing, output rules, errors, registry, resolution and the
// shared file helpers. One copy of each; import from here instead of writing a second loader.
export { parseArgs, helpFor } from "./args.mjs";
export { createOutput, makeLog, die, clean } from "./output.mjs";
export { FoundryError, fail, usage, describe, EXIT } from "./errors.mjs";
export { resolveHome, isFoundryHome, OWN_HOME } from "./home.mjs";
export { loadRegistry, lookup, nearest, receiptOf, loadPinsAt, pinned, meetsStatus, splitRef } from "./registry.mjs";
export { closure, composeTemplate, mergedTemplate, parseOptions } from "./resolve.mjs";
export { loadPlan, verifiedUnits, readyUnits } from "./units.mjs";
export { buildPlan } from "./plan.mjs";
export { readJson, readJsonIf, writeJsonAtomic, writeFileAtomic, loadEnv, run, walk, copySet, sha256, fileHash, assertId, isFile, isDir, npmCommand } from "./fsx.mjs";
export { COMMANDS, commandNames, main } from "./commands.mjs";
