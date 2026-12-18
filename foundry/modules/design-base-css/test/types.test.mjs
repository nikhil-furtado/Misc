// The scripts carry JSDoc types; they must type-check under the strictest checkJs settings (the pinned TypeScript,
// a dev dependency; skipped when it is not installed).
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";
import { test } from "node:test";
import { MODULE } from "./helpers/files.mjs";

let ts = null;
try {
  ts = createRequire(import.meta.url)("typescript");
} catch {
  ts = null;
}

test("the scripts type-check under strict checkJs", { skip: ts ? false : "typescript is not installed" }, () => {
  const files = ["index", "motion", "reveal", "skip-link", "viewport", "print"].map((f) => join(MODULE, "js", `${f}.js`));
  const program = ts.createProgram(files, {
    allowJs: true, checkJs: true, noEmit: true, strict: true, noUncheckedIndexedAccess: true, exactOptionalPropertyTypes: true,
    noImplicitReturns: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ["lib.es2023.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"], skipLibCheck: true, types: [],
  });
  const diagnostics = ts.getPreEmitDiagnostics(program).map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
  assert.deepEqual(diagnostics, []);
});
