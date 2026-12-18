// Entry point that lets `node --test tools/lifecycle/test` work on Node 22, where a directory argument is resolved as a
// module instead of being searched for test files. It imports every *.test.mjs of this directory into one run.
// Set FOUNDRY_TEST_SHUFFLE=<integer> to import them in a seeded random order and expose order dependence.
const { readdirSync } = require("node:fs");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");

const files = readdirSync(__dirname).filter((f) => f.endsWith(".test.mjs")).sort();
const seed = process.env.FOUNDRY_TEST_SHUFFLE;
if (seed !== undefined && /^\d+$/.test(seed)) {
  let s = Number(seed) >>> 0 || 1;
  const next = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  for (let i = files.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [files[i], files[j]] = [files[j], files[i]]; }
}
(async () => {
  for (const f of files) await import(pathToFileURL(join(__dirname, f)).href);
})();
