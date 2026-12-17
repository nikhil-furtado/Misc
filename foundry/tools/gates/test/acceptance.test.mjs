// The acceptance items of the brief that name a finding: C06 env discipline, C12 fail-closed, the C14 adapter, the
// escape hatches, alias and layer imports, probe linkage, and output that never carries a matched value.
import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { verifyTargets } from "../verify.mjs";
import { loadContext } from "../lib/context.mjs";
import { DENYLIST, FOUNDRY, goodModule, makeHome, manifest, resultOf, rules, write } from "./helpers.mjs";

const run = (home, ids, only) => verifyTargets(home, ids.map((i) => join(home, "modules", i)), { denylist: DENYLIST, only });
const envEntry = (name, over = {}) => ({ name, required: false, secret: false, dev_default: "plain", doc: "A setting.", ...over });

test("[INV-module-verify-10] C06 reports an env read outside src/env.ts, an undeclared variable and a secret with a default", async () => {
  const { home, cleanup } = makeHome();
  try {
    goodModule(home, "test-fxenv", {
      over: { env: [envEntry("FX_MODE"), envEntry("FX_TOKEN", { secret: true, required: true, min_length: 16, dev_default: "x".repeat(16) })] },
      files: {
        "src/extra.ts": "export const other = process.env.FX_UNKNOWN;\n",
        // A computed name is a read too, wherever it is: outside the env file and, in it, a name nobody can check.
        "src/computed.ts": `export const pass = process.env["FX_PASS" + "WORD"] ?? "x";\nexport const key = (p: string): string | undefined => process.env[\`\${p}_KEY\`];\n`,
        "src/env.ts": 'export const mode = (): string => process.env.FX_MODE ?? "plain";\nexport const token = (): string | undefined => process.env.FX_TOKEN;\nexport const any = (n: string): string | undefined => process.env[n];\n',
      },
    });
    const c06 = resultOf(await run(home, ["test-fxenv"], ["C06"]), "test-fxenv", "C06");
    assert.equal(c06.status, "fail");
    for (const rule of ["C06.env-outside-spec", "C06.undeclared", "C06.secret-default", "C06.env-computed"]) assert.ok(rules(c06).includes(rule), `${rule}: ${rules(c06)}`);
    const at = (file) => c06.findings.filter((f) => f.file === file).map((f) => `${f.rule}:${f.line}`);
    assert.deepEqual(at("src/computed.ts"), ["C06.env-computed:1", "C06.env-outside-spec:1", "C06.env-computed:2", "C06.env-outside-spec:2"]);
    assert.deepEqual(at("src/env.ts"), ["C06.env-computed:3"]);
  } finally { cleanup(); }
});

test("[INV-module-verify-10] C06 reports a variable owned twice inside one composition unless the owner table lists both owners", async () => {
  for (const listed of [false, true]) {
    const { home, cleanup } = makeHome({ envOwners: listed ? { FX_SHARED: { owners: ["test-fxa", "test-fxb"], users: [] } } : null });
    try {
      const shared = { env: [envEntry("FX_SHARED")], lessons: [] };
      goodModule(home, "test-fxa", { over: { ...shared }, files: { "src/env.ts": "export const shared = (): string | undefined => process.env.FX_SHARED;\n", "src/index.ts": 'export { shared } from "./env";\nexport const MODULE_ID = "a";\nexport function greet(n: string): string { return n; }\n' } });
      goodModule(home, "test-fxb", { over: { ...shared, requires: ["test-fxa@1"] }, files: { "src/env.ts": "export const shared = (): string | undefined => process.env.FX_SHARED;\n", "src/index.ts": 'export { shared } from "./env";\nexport const MODULE_ID = "b";\nexport function greet(n: string): string { return n; }\n' } });
      const c06 = resultOf(await run(home, ["test-fxb"], ["C06"]), "test-fxb", "C06");
      assert.equal(rules(c06).includes("C06.two-owners"), !listed, `${listed}: ${rules(c06)}`);
    } finally { cleanup(); }
  }
});

test("[INV-module-verify-9] C12 reports a secret read with a literal default, Math.random in platform code and a bypass flag outside the bypass home", async () => {
  const { home, cleanup } = makeHome();
  try {
    const files = {
      "src/env.ts": 'export const token = (): string => process.env.FX_TOKEN ?? "dev-token-literal-value";\n',
      "src/pick.ts": "export const pick = (n: number): number => Math.floor(Math.random() * n);\n",
      "src/flags.ts": `export const off = process.env.${["AUTH", "DISABLED"].join("_")} === "1";\n`,
    };
    const over = { env: [envEntry("FX_TOKEN", { secret: true, required: true, min_length: 16, dev_default: null })] };
    goodModule(home, "test-fxopen", { over, files });
    goodModule(home, "auth-bootstrap", { over, files: { "src/flags.ts": files["src/flags.ts"] } });
    goodModule(home, "test-fxui", { over: { layer: "ui" }, files: { "src/pick.ts": files["src/pick.ts"] } });
    const r = await run(home, ["test-fxopen", "auth-bootstrap", "test-fxui"], ["C12"]);
    const open = rules(resultOf(r, "test-fxopen", "C12"));
    for (const rule of ["failopen.secret-default", "failopen.math-random", "failopen.bypass-flag"]) assert.ok(open.includes(rule), `${rule}: ${open}`);
    assert.ok(!rules(resultOf(r, "auth-bootstrap", "C12")).includes("failopen.bypass-flag"), "the bypass home may hold the flag");
    assert.ok(!rules(resultOf(r, "test-fxui", "C12")).includes("failopen.math-random"), "ui code may use Math.random");
    assert.equal(loadContext(home).rules.devBypassHome, "auth-bootstrap");
  } finally { cleanup(); }
});

test("C14 records skipped: design-lint-absent until design-lint exists, then applies its rules.json", async () => {
  const { home, cleanup } = makeHome();
  try {
    goodModule(home, "test-fxpanel", { over: { layer: "design", kind: "lib" }, files: { "src/colours.ts": 'export const accent = "#ff0000";\n' } });
    const before = resultOf(await run(home, ["test-fxpanel"], ["C14"]), "test-fxpanel", "C14");
    assert.equal(before.status, "skipped");
    assert.equal(before.reason, "design-lint-absent");
    write(home, { "modules/design-lint/rules.json": { rules: [{ id: "design.raw-hex", pattern: "#[0-9a-fA-F]{6}\\b", message: "a raw colour literal" }] } });
    const after = resultOf(await run(home, ["test-fxpanel"], ["C14"]), "test-fxpanel", "C14");
    assert.equal(after.status, "fail");
    assert.deepEqual(after.findings.map((f) => `${f.rule}@${f.file}:${f.line}`), ["design.raw-hex@src/colours.ts:1"]);
  } finally { cleanup(); }
});

test("C14 refuses a malformed lintTree result from design-lint (a broken linter never reads as a clean lint)", async () => {
  const cases = { "return undefined;": "error", "return {};": "error", 'return { findings: "x" };': "error", "return { findings: [7] };": "error",
    'return { findings: [{ rule: "design.raw-hex", file: "src/colours.ts", line: 1, message: "raw" }] };': "fail", "return { findings: [] };": "pass" };
  for (const [body, status] of Object.entries(cases)) {
    const { home, cleanup } = makeHome();
    try {
      goodModule(home, "test-fxpanel", { over: { layer: "design", kind: "lib" }, files: { "src/colours.ts": 'export const accent = "#ff0000";\n' } });
      write(home, { "modules/design-lint/src/index.mjs": `export async function lintTree() { ${body} }\n` });
      const c14 = resultOf(await run(home, ["test-fxpanel"], ["C14"]), "test-fxpanel", "C14");
      assert.equal(c14.status, status, body);
      if (status === "error") assert.equal(c14.reason, "design-lint lintTree returned a malformed result");
    } finally { cleanup(); }
  }
});

test("[INV-module-verify-8] an escape hatch needs a reason, only works for allowable rules, and a hatch that allows nothing is stale", async () => {
  const { home, cleanup } = makeHome();
  try {
    goodModule(home, "test-fxa");
    const deep = 'import { mode } from "../../test-fxa/src/env";\n';
    const body = (hatch) => `${hatch}\n${deep}\nexport const MODULE_ID = "b";\n\nexport function greet(name: string): string {\n  return mode() + name;\n}\n`;
    const cases = [
      ["// C05.deep-import-allow: the fixture needs the raw reader", []],
      ["// C05.deep-import-allow: short", ["C05.deep-import", "C05.allow-without-reason"]],
      ["// C05.layer-allow: layers cannot be waived inline", ["C05.deep-import", "C05.allow-refused"]],
      // A hatch two lines above the finding is not its own or the previous line: the finding stays and the hatch is stale.
      ["// C05.deep-import-allow: the fixture needs the raw reader\n", ["C05.deep-import", "C05.allow-stale"]],
    ];
    for (const [hatch, want] of cases) {
      goodModule(home, "test-fxb", { over: { requires: ["test-fxa@1"] }, files: { "src/index.ts": body(hatch) } });
      const c05 = resultOf(await run(home, ["test-fxb"], ["C05"]), "test-fxb", "C05");
      assert.deepEqual(rules(c05).sort(), want.sort(), hatch);
    }
    goodModule(home, "test-fxc", { files: { "src/index.ts": `// C05.deep-import-allow: nothing here is deep any more\n${'import { mode } from "./env";\n\nexport const MODULE_ID = "c";\n\nexport function greet(name: string): string {\n  return mode() + name;\n}\n'}` } });
    assert.deepEqual(rules(resultOf(await run(home, ["test-fxc"], ["C05"]), "test-fxc", "C05")), ["C05.allow-stale"]);
  } finally { cleanup(); }
});

test("[INV-module-verify-7] an alias import of app code and an import against the layer direction are reported, not bypassed", async () => {
  const { home, cleanup } = makeHome();
  try {
    goodModule(home, "test-fxplat");
    const base = 'export const MODULE_ID = "f";\n\nexport function greet(name: string): string {\n  return name;\n}\n';
    goodModule(home, "core-fxbase", { over: { layer: "foundation", env: [], requires: ["test-fxplat@1"] }, files: { "src/env.ts": "export {};\n", "src/index.ts": `import { greet as g } from "../../test-fxplat/src/index";\nimport { helper } from "@/lib/helper";\n\nexport const used = [g, helper];\n${base}` } });
    const c05 = rules(resultOf(await run(home, ["core-fxbase"], ["C05"]), "core-fxbase", "C05"));
    assert.ok(c05.includes("C05.app-import"), c05.join(", "));
    assert.ok(c05.includes("C05.layer"), c05.join(", "));
  } finally { cleanup(); }
});

test("[INV-module-verify-17] a security lesson's probe must name text that occurs exactly once in an existing file", async () => {
  const { home, cleanup } = makeHome();
  try {
    const lesson = (find) => [{ ...manifest("test-fxprobe").lessons[0], severity: "security", probe: { file: "src/index.ts", find, replace: "x" } }];
    goodModule(home, "test-fxprobe", { over: { lessons: lesson('return mode() === "plain"') } });
    assert.equal(resultOf(await run(home, ["test-fxprobe"], ["C04"]), "test-fxprobe", "C04").status, "pass");
    goodModule(home, "test-fxprobe", { over: { lessons: lesson("openSecretBuffer(") } });
    assert.ok(rules(resultOf(await run(home, ["test-fxprobe"], ["C04"]), "test-fxprobe", "C04")).includes("C04.probe-find"));
  } finally { cleanup(); }
});

test("[INV-module-verify-14] a finding names rule, file and line; the matched secret never reaches stdout or stderr", () => {
  const { home, cleanup } = makeHome();
  try {
    const value = ["AK", "IA"].join("") + ["QZ7XW3PL", "2MN8R5TB"].join("");
    goodModule(home, "test-fxleak", { files: { "src/keys.ts": `export const region = "${value}";\n` } });
    for (const json of [[], ["--json"]]) {
      const r = spawnSync(process.execPath, [join(FOUNDRY, "bin", "foundry.mjs"), "verify", join(home, "modules", "test-fxleak"), "--check", "C11", ...json], { encoding: "utf8" });
      assert.equal(r.status, 1);
      assert.match(r.stdout, /secret\.aws-access-key/);
      assert.ok(!r.stdout.includes(value) && !r.stderr.includes(value));
      assert.ok(!r.stdout.includes(value.slice(4)) && !r.stderr.includes(value.slice(4)));
    }
  } finally { cleanup(); }
});
