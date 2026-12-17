// Public surface of module-verify for code (the command line is `foundry verify`). Every export is named in AGENT.md.
export { verifyTargets, runOneCheck, discoverChecks, statusOf, targetLines, STATIC_CHECKS, RUNTIME_CHECKS } from "./verify.mjs";
export { verifyApp, appLines } from "./lib/app.mjs";
export { stripComments, importsOf, envReadsOf, exportsOf } from "./lib/source.mjs";
export { finding, applyAllows } from "./lib/findings.mjs";
export { envTable } from "./checks/C17.mjs";
export { licenceAllowed } from "./checks/C23.mjs";
