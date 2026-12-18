// Public surface of tools/apply for sibling units (foundry-cli-lifecycle, module-verify, kit-conformance): the lock, the
// copy-in engine, the generated-file renderers and the shared-file editors. Commands are dispatched by tools/cli by path.
export { LOCK_FILE, DEFAULT_DEST, findApp, readLock, writeLock, roots, findInstalled, installedManifest, hashOf } from "./lock.mjs";
export { BASE_DIR, planModuleCopy, applyModuleCopy, moduleDrift } from "./copy.mjs";
export { renderAll, renderEnvExample, topoOrder, TS_HEADER, ENV_HEADER } from "./generate.mjs";
export { appModel, planWire, applyWire, checkWire } from "./wire.mjs";
export { BEGIN, END, spliceBlock, renderBlock } from "./claude-block.mjs";
export { mergePackage, addMembers, removeMembers } from "./package-merge.mjs";
export { planInstall, applyInstall } from "./install.mjs";
export { prodReport, ensureEnvLocal } from "./env.mjs";
