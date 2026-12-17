// The root configuration files: package.json scripts, tsconfig.base.json, .gitignore, .nvmrc, .editorconfig,
// pyproject.toml, and the rule that pins.json is the only place a version is decided.
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { BIN, FOUNDRY_ROOT, TOOLCHAIN, heavy, read, readJson, run } from "./helpers.mjs";
import { checkPins, pipRequirements } from "../check-pins.mjs";

const pkg = readJson(join(FOUNDRY_ROOT, "package.json"));
const pins = readJson(join(FOUNDRY_ROOT, "pins.json"));
const doc = read(join(TOOLCHAIN, "TOOLCHAIN.md"));
const scratch = (t) => {
  const dir = mkdtempSync(join(tmpdir(), "toolchain-config-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test("standard script names are the contract with CI: Foundry's root defines them and TOOLCHAIN.md lists them (L1074)", () => {
  const contract = ["typecheck", "lint", "test", "build", "lint:py", "test:py"];
  for (const name of contract) {
    assert.ok(pkg.scripts[name], `package.json defines ${name}`);
    assert.match(doc, new RegExp(`\\| \`${name}\` \\|`), `TOOLCHAIN.md lists ${name}`);
  }
  assert.match(pkg.scripts.typecheck, /tsc .*--noEmit/);
  assert.match(pkg.scripts.lint, /^eslint /);
  assert.match(pkg.scripts.test, /test:node/);
  assert.match(pkg.scripts.test, /test:vitest/);
  assert.match(pkg.scripts.test, /test:py/);
  assert.match(pkg.scripts["lint:py"], /^ruff check/);
  assert.match(pkg.scripts["test:py"], /pytest/);
  for (const [name, command] of Object.entries(pkg.scripts)) assert.ok(!/run-heavy/.test(command), `${name}: CI has no governor; builders wrap the call`);
});

test("package.json is a private npm root with the engines of .nvmrc, no type field, and every dependency exact", () => {
  assert.equal(pkg.private, true);
  assert.equal(pkg.type, undefined, "tools/schema/test/index.js is CommonJS, so the root package cannot be type: module");
  assert.match(pkg.engines.node, /^>=22\.\d+ <23$/);
  assert.equal(read(join(FOUNDRY_ROOT, ".nvmrc")), "22\n");
  assert.equal(pkg.workspaces, undefined, "modules are flat directories, not workspaces");
  for (const field of ["dependencies", "devDependencies"]) {
    for (const [name, version] of Object.entries(pkg[field] ?? {})) assert.match(version, /^\d+\.\d+\.\d+$/, `${name} is pinned exactly`);
  }
});

test("pins.json is the only place versions are decided: package.json, the overrides and package-lock.json agree with it", () => {
  const { findings } = checkPins({ root: FOUNDRY_ROOT, runNpmLs: false });
  assert.deepEqual(findings, []);
  for (const name of ["typescript", "vitest", "eslint", "typescript-eslint", "vite", "next"]) assert.ok(pkg.devDependencies[name], `${name} is installed at the root`);
  const npmLs = run("npm", ["ls", "--all", "--json"], { cwd: FOUNDRY_ROOT });
  const problems = (JSON.parse(npmLs.stdout).problems ?? []).filter((p) => !p.startsWith("extraneous"));
  assert.deepEqual(problems, [], "npm ls shows no invalid or missing package");
});

test("[INV-toolchain-root-18] a range, an unpinned package, another version or a nested copy at another version is drift", (t) => {
  const mutate = (change) => {
    const dir = scratch(t);
    cpSync(join(FOUNDRY_ROOT, "pins.json"), join(dir, "pins.json"));
    const copy = { pkg: structuredClone(pkg), lock: readJson(join(FOUNDRY_ROOT, "package-lock.json")) };
    change(copy);
    writeFileSync(join(dir, "package.json"), JSON.stringify(copy.pkg));
    writeFileSync(join(dir, "package-lock.json"), JSON.stringify(copy.lock));
    return checkPins({ root: dir, runNpmLs: false }).findings.join("\n");
  };
  assert.match(mutate((c) => (c.pkg.devDependencies.typescript = "^5.9.3")), /typescript is "\^5\.9\.3", not an exact version/);
  assert.match(mutate((c) => (c.pkg.devDependencies.typescript = "5.9.2")), /typescript is 5\.9\.2 but pins\.json says 5\.9\.3/);
  assert.match(mutate((c) => (c.pkg.devDependencies["left-pad"] = "1.3.0")), /left-pad is not pinned/);
  assert.match(mutate((c) => (c.pkg.overrides.postcss = "8.4.31")), /overrides: postcss is 8\.4\.31 but pins\.json says/);
  assert.match(mutate((c) => (c.lock.packages["node_modules/next/node_modules/postcss"] = { version: "8.4.31" })), /node_modules\/next\/node_modules\/postcss: 8\.4\.31 but pins\.json says/);
  assert.match(mutate((c) => delete c.lock.packages), /has no packages map/, "an empty or lockfileVersion 1 lock proves nothing");
  assert.match(mutate((c) => delete c.lock.packages["node_modules/typescript"]), /typescript \(package\.json devDependencies\) has no entry in the lock/);
  assert.match(mutate((c) => c.pkg.overrides = { next: { postcss: "8.4.31" } }), /postcss is 8\.4\.31/);
});

test("[INV-toolchain-root-18] npm ls: invalid and missing packages are drift, extraneous ones are only notes", () => {
  const report = { problems: ["invalid: typescript@5.9.2 /x/node_modules/typescript", "missing: vitest@4.0.0, required by root", "extraneous: @img/sharp-wasm32@0.34.5 /x/node_modules/@img/sharp-wasm32"] };
  const { findings, notes } = checkPins({ root: FOUNDRY_ROOT, runNpmLs: false, npmLsReport: report });
  assert.deepEqual(findings, ["npm ls: invalid: typescript@5.9.2", "npm ls: missing: vitest@4.0.0, required by root"]);
  assert.deepEqual(notes, ["npm ls: extraneous: @img/sharp-wasm32@0.34.5"]);
  assert.deepEqual(checkPins({ root: FOUNDRY_ROOT, runNpmLs: false, npmLsReport: null }).findings, ["npm ls produced no readable report (run npm ci first)"]);
});

test("ruff excludes exactly the orchestrator scripts that sit directly in tools/, so `ruff check .` stays green when one is added", () => {
  const listed = [...read(join(FOUNDRY_ROOT, "pyproject.toml")).matchAll(/^\s*"(tools\/[\w-]+\.py)",$/gm)].map((m) => m[1]).sort();
  const present = readdirSync(join(FOUNDRY_ROOT, "tools")).filter((name) => name.endsWith(".py")).map((name) => `tools/${name}`).sort();
  assert.deepEqual(listed, present, "add the new script to extend-exclude in pyproject.toml (or move the scripts under one folder)");
});

test("the pip requirements for the Python toolchain come from pins.json, one exact version each", () => {
  const lines = pipRequirements(FOUNDRY_ROOT);
  for (const name of ["pytest", "ruff", "requests", "urllib3", "httpx", "psycopg", "psycopg-binary"]) assert.ok(lines.includes(`${name}==${pins.pip[name]}`), name);
  const cli = run("node", [join(TOOLCHAIN, "check-pins.mjs"), "--pip"]);
  assert.equal(cli.stdout.trim().split("\n").join(","), lines.join(","));
});

test("[INV-toolchain-root-16] tsconfig.base.json is strict with noUncheckedIndexedAccess and exactOptionalPropertyTypes, and an unchecked index read or an explicit undefined in an optional property fails tsc", (t) => {
  const base = readJson(join(FOUNDRY_ROOT, "tsconfig.base.json")).compilerOptions;
  assert.equal(base.strict, true);
  assert.equal(base.noUncheckedIndexedAccess, true);
  assert.equal(base.exactOptionalPropertyTypes, true, "check C07 compiles every module with it: the local typecheck must agree");
  assert.equal(base.moduleResolution, "Bundler");
  assert.equal(base.paths, undefined, "a copied module resolves with relative paths only: an app adds @/*");
  assert.equal(base.baseUrl, undefined);
  assert.equal(base.jsx, "preserve");
  assert.equal(base.noEmit, true);
  assert.equal(base.isolatedModules, true);
  const dir = scratch(t);
  writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({ extends: join(FOUNDRY_ROOT, "tsconfig.base.json"), include: ["*.ts"], compilerOptions: { types: [] } }));
  writeFileSync(join(dir, "sibling.ts"), "export const items: string[] = [];\n");
  writeFileSync(join(dir, "ok.ts"), 'import { items } from "./sibling";\nexport const first: string | undefined = items[0];\n');
  assert.equal(heavy(join(BIN, "tsc"), ["-p", dir, "--noEmit"]).status, 0, "extension-less sibling import and a checked index read compile");
  writeFileSync(join(dir, "bad.ts"), 'import { items } from "./sibling";\nexport const first: string = items[0];\n');
  const failed = heavy(join(BIN, "tsc"), ["-p", dir, "--noEmit"]);
  assert.equal(failed.status, 2, failed.out);
  assert.match(failed.out, /bad\.ts\(2,14\): error TS2322/);
  rmSync(join(dir, "bad.ts"));
  writeFileSync(join(dir, "optional.ts"), "export function label(value: string | undefined): { label?: string } {\n  return { label: value };\n}\n");
  const optional = heavy(join(BIN, "tsc"), ["-p", dir, "--noEmit"]);
  assert.equal(optional.status, 2, optional.out);
  assert.match(optional.out, /optional\.ts\(2,3\): error TS2375/);
});

test("[INV-toolchain-root-17] .gitignore hides build output and generated files but never a source directory of the tree", (t) => {
  const dir = scratch(t);
  assert.equal(run("git", ["init", "-q", dir]).status, 0);
  cpSync(join(FOUNDRY_ROOT, ".gitignore"), join(dir, ".gitignore"));
  const check = (paths) => run("git", ["check-ignore", "--no-index", ...paths], { cwd: dir }).stdout.split("\n").filter(Boolean);
  const ignored = ["node_modules/x/index.js", "modules/core-x/node_modules/y/z.js", ".verify/core-x.json", "catalog/index.html", "denylist.json",
    "tools/scanners/denylist.json", "run.log", "tools/toolchain/spike/.next/BUILD_ID", "tools/toolchain/spike/tsconfig.tsbuildinfo", ".venv/bin/python",
    "tools/a/__pycache__/x.pyc", ".pytest_cache/v", ".env", ".env.local"];
  assert.deepEqual(check(ignored), ignored);
  const tracked = ["tools/catalog/generate.mjs", "tools/catalog/axe-tour.mjs", "modules/core-x/module.json", "modules/core-x/src/index.ts", "tools/scanners/build-denylist.mjs",
    "tools/gates/verify.mjs", "apps/kitchen-sink/package.json", "catalog.md", "pins.json", "package-lock.json", ".env.example", "docs/build/reports/toolchain-root.json"];
  assert.deepEqual(check(tracked), [], "none of these may be ignored");
});

test(".editorconfig, .nvmrc and pyproject.toml carry the settings the rest of the tree relies on", () => {
  const editorconfig = read(join(FOUNDRY_ROOT, ".editorconfig"));
  for (const line of ["root = true", "charset = utf-8", "end_of_line = lf", "indent_style = space", "indent_size = 2", "insert_final_newline = true", "trim_trailing_whitespace = true"]) {
    assert.ok(editorconfig.includes(line), line);
  }
  const pyproject = read(join(FOUNDRY_ROOT, "pyproject.toml"));
  assert.match(pyproject, /target-version = "py313"/);
  assert.match(pyproject, /--import-mode=importlib/);
  assert.match(pyproject, /"-ra"/);
  assert.match(pyproject, /filterwarnings = \["error"\]/);
  assert.ok(!/\d+\.\d+\.\d+/.test(pyproject), "no package version appears in pyproject.toml: pins.json decides");
  assert.ok(!/(?:==|>=|<=|~=)\s*\d/.test(pyproject));
  assert.match(read(join(FOUNDRY_ROOT, "conftest.py")), /foundry_kit/);
});

test("the root vitest config compiles JSX, resolves tsconfig paths and can shuffle with a seed", async () => {
  const source = read(join(FOUNDRY_ROOT, "vitest.config.ts"));
  assert.match(source, /oxc: \{ jsx: \{ runtime: "automatic" \} \}/);
  assert.match(source, /tsconfigPaths: true/);
  assert.match(source, /FOUNDRY_TEST_SHUFFLE/);
  mkdirSync(join(tmpdir()), { recursive: true });
  assert.ok(readFileSync(join(FOUNDRY_ROOT, "vitest.config.ts"), "utf8").includes("modules/*/test/**/*.test.{ts,tsx}"));
});
