// Check the checks: the good fixture passes every static check, and each deliberately bad fixture fails the check it
// was made for (FRAMEWORK-SPEC 10.1). Every bad fixture is the good one with one defect.
import { test } from "node:test";
import assert from "node:assert/strict";
import { rmSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { STATIC_CHECKS, verifyTargets } from "../verify.mjs";
import { ignoredInstall } from "../checks/C13.mjs";
import { DENYLIST, PROVENANCE, goodModule, makeHome, manifest, resultOf, rules, write } from "./helpers.mjs";

const key = () => ["AK", "IA"].join("") + ["QZ7XW3PL", "2MN8R5TB"].join("");
const id = "test-fxbad";
const BAD = {
  C01: { make: (h) => goodModule(h, id, { over: { summary: "s".repeat(150) } }), rule: "C01.schema" },
  C02: { make: (h) => rmSync(join(goodModule(h, id), "CHANGELOG.md")), rule: "C02.missing" },
  C03: { make: (h) => goodModule(h, id, { agentExtra: "\n```\nfoundry frobnicate\n```" }), rule: "C03.command-unknown" },
  C04: { make: (h) => goodModule(h, id, { over: { lessons: [{ ...manifest(id).lessons[0], test: `test/greet.test.ts::[INV-${id}-1] a title the file does not hold` }] } }), rule: "C04.test-title-missing" },
  C05: { make: (h) => goodModule(h, id, { files: { "src/pad.ts": 'import pad from "zz-left-pad";\n\nexport const padded = pad;\n' } }), rule: "C05.undeclared-package" },
  C06: { make: (h) => goodModule(h, id, { files: { "src/extra.ts": "export const other = process.env.FX_MODE;\n" } }), rule: "C06.env-outside-spec" },
  C11: { make: (h) => goodModule(h, id, { files: { "src/keys.ts": `export const region = "${key()}";\n` } }), rule: "secret.aws-access-key" },
  C12: {
    make: (h) => goodModule(h, id, { over: { env: [{ name: "FX_TOKEN", required: true, secret: true, min_length: 16, dev_default: null, doc: "Token." }] },
      files: { "src/env.ts": 'export const token = (): string => process.env.FX_TOKEN ?? "dev-token-literal-value";\n', "src/index.ts": 'import { token } from "./env";\n\nexport const MODULE_ID = "fixture";\n\nexport function greet(name: string): string {\n  return token() ? `Hello ${name}` : name;\n}\n' } }),
    rule: "failopen.secret-default",
  },
  C13: { make: (h) => goodModule(h, id, { files: { "src/log.ts": "export function trace(x: string): void {\n  console.log(x);\n}\n" } }), rule: "hygiene.console-output" },
  C17: { make: (h) => { const dir = goodModule(h, id); write(dir, { "AGENT.md": readFileSync(join(dir, "AGENT.md"), "utf8").replace("| Greeting style. |", "| An older description. |") }); }, rule: "C17.block-stale" },
  C19: { make: (h) => goodModule(h, id, { files: { "src/big.ts": Array.from({ length: 640 }, (_, i) => `export const v${i} = ${i};`).join("\n") } }), rule: "C19.over-budget" },
  C23: { make: (h) => goodModule(h, id, { over: { npm: { "zz-left-pad": "pin" } } }), rule: "C23.unpinned" },
  C24: { make: (h) => goodModule(h, id, { files: { "PROVENANCE.md": PROVENANCE.replace("- None.", ["- FI", "LL: name the candidates"].join("")) } }), rule: "C24.unfilled" },
};

test("[INV-module-verify-13] the good fixture passes every static check (C14 is not applicable to its layer)", async () => {
  const { home, cleanup } = makeHome();
  try {
    goodModule(home, "test-fxgood");
    const r = await verifyTargets(home, ["test-fxgood"], { denylist: DENYLIST, only: STATIC_CHECKS });
    for (const c of r.targets[0].checks) {
      assert.ok(["pass", "not-applicable"].includes(c.status), `${c.id} ${c.status} ${JSON.stringify(c.findings)}`);
      assert.equal(c.findings.filter((f) => f.severity === "error").length, 0, c.id);
    }
    assert.equal(r.targets[0].checks.length, STATIC_CHECKS.length);
  } finally { cleanup(); }
});

for (const [check, bad] of Object.entries(BAD)) {
  test(`[INV-module-verify-13] ${check} fails its deliberately bad fixture with ${bad.rule}`, async () => {
    const { home, cleanup } = makeHome();
    try {
      bad.make(home);
      const r = await verifyTargets(home, [join(home, "modules", id)], { denylist: DENYLIST, only: STATIC_CHECKS });
      const c = resultOf(r, id, check);
      assert.equal(c.status, "fail", `${check}: ${c.status} ${c.reason ?? ""}`);
      assert.ok(rules(c).includes(bad.rule), `${check}: ${rules(c).join(", ")}`);
      const others = r.targets[0].checks.filter((x) => x.id !== check && x.status === "fail").map((x) => x.id);
      const expected = { C01: [], C12: [], C19: [] }[check] ?? [];
      if (check !== "C06" && check !== "C05") assert.deepEqual(others.filter((x) => !expected.includes(x)), [], `${check} also failed ${others.join(", ")}`);
    } finally { cleanup(); }
  });
}

test("every static check the engine lists has a bad fixture here (guard the guard), except the C14 adapter tested on its own", () => {
  assert.deepEqual(STATIC_CHECKS.filter((c) => !BAD[c]), ["C14"]);
});

const git = (cwd, ...args) => {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
};

test("[INV-module-verify-36] C13 lets a git-ignored, untracked node_modules (foundry pins install) pass; an un-ignored or committed one is a finding", async () => {
  const { home, cleanup } = makeHome();
  try {
    const dir = goodModule(home, "test-fxdeps");
    write(dir, { "node_modules/zz-pkg/index.js": "module.exports = 1;\n" });
    const c13 = async () => rules(resultOf(await verifyTargets(home, ["test-fxdeps"], { denylist: DENYLIST, only: ["C13"] }), "test-fxdeps", "C13"));
    assert.deepEqual(await c13(), ["copyset.dependency-dir"], "outside a git checkout nothing can be told: it stays a finding");
    git(home, "init", "-q");
    assert.deepEqual(await c13(), ["copyset.dependency-dir"], "not ignored: a commit would ship it");
    write(home, { ".gitignore": "modules/*/node_modules/\n" });
    assert.deepEqual(await c13(), [], "ignored and untracked: an install that add never copies");
    git(home, "add", "-f", "modules/test-fxdeps/node_modules/zz-pkg/index.js");
    assert.deepEqual(await c13(), ["copyset.dependency-dir"], "committed despite the ignore rule: a finding");
  } finally { cleanup(); }
});

test("[INV-module-verify-43] C13 hands git a path, never a pathspec: a directory named with pathspec magic cannot drop a committed node_modules", async () => {
  const { home, cleanup } = makeHome();
  try {
    const dir = goodModule(home, "test-fxdeps");
    write(dir, { ":(top)x/node_modules/zz-pkg/index.js": "module.exports = 1;\n" });
    const c13 = async () => rules(resultOf(await verifyTargets(home, ["test-fxdeps"], { denylist: DENYLIST, only: ["C13"] }), "test-fxdeps", "C13"));
    git(home, "init", "-q");
    // The top-level x/node_modules is ignored and holds nothing tracked; the module's own directory is neither.
    write(home, { ".gitignore": "/x/node_modules\n", "x/node_modules/zz-pkg/index.js": "module.exports = 2;\n" });
    git(home, "add", "-f", "--", "modules/test-fxdeps/:(top)x/node_modules/zz-pkg/index.js");
    assert.deepEqual(await c13(), ["copyset.dependency-dir"], "committed and not ignored: a finding, whatever the directory is called");
    write(home, { ".gitignore": "node_modules/\n" });
    assert.deepEqual(await c13(), ["copyset.dependency-dir"], "ignored but committed: still a finding");
    assert.equal(ignoredInstall(dir, ":(top)x/node_modules"), false);
  } finally { cleanup(); }
});

test("[INV-module-verify-38] C17 reports a generated-block marker without its partner or a misspelled one; quoted markers are prose", async () => {
  const { home, cleanup } = makeHome();
  try {
    const dir = goodModule(home, "test-fxdocs");
    const agent = readFileSync(join(dir, "AGENT.md"), "utf8");
    const c17 = async () => resultOf(await verifyTargets(home, ["test-fxdocs"], { denylist: DENYLIST, only: ["C17"] }), "test-fxdocs", "C17");
    write(dir, { "AGENT.md": agent.replace("<!-- /foundry:generated:env -->", "") });
    assert.deepEqual(rules(await c17()).sort(), ["C17.block-unclosed", "C17.env-block-missing"]);
    write(dir, { "AGENT.md": agent.replace("<!-- foundry:generated:env -->", "<!-- foundry:generate:env -->") });
    assert.deepEqual(rules(await c17()).sort(), ["C17.block-unopened", "C17.env-block-missing", "C17.marker-malformed"]);
    assert.equal((await c17()).status, "fail");
    write(dir, { "AGENT.md": `${agent}\nMarkers look like \`<!-- foundry:generated:env -->\`.\n` });
    assert.equal((await c17()).status, "pass");
  } finally { cleanup(); }
});

test("C23 honours an owner licence exception only for the ecosystem, package and licence it names", async () => {
  const { home, cleanup } = makeHome();
  try {
    write(home, {
      "pins.json": { npm: { postgres: "4.3.0", "zz-free": "1.0.0" }, pip: { postgres: "1.0.0" }, pub: {} },
      "docs/build/reports/foundry-schemas.pins-resolution.json": { evidence: { npm: { postgres: { licence: "Unlicense", licence_ok: false }, "zz-free": { licence: "Unlicense", licence_ok: false } }, pip: { postgres: { licence: "Unlicense", licence_ok: false } }, pub: {} } },
    });
    goodModule(home, "test-fxpg", { over: { npm: { postgres: "pin" } } });
    goodModule(home, "test-fxfree", { over: { npm: { "zz-free": "pin" } } });
    goodModule(home, "test-fxpip", { over: { pip: { postgres: "pin" } } });
    const r = await verifyTargets(home, ["test-fxpg", "test-fxfree", "test-fxpip"], { denylist: DENYLIST, only: ["C23"] });
    assert.equal(resultOf(r, "test-fxpg", "C23").status, "pass", JSON.stringify(resultOf(r, "test-fxpg", "C23").findings));
    assert.deepEqual(rules(resultOf(r, "test-fxfree", "C23")), ["C23.licence"]);
    assert.deepEqual(rules(resultOf(r, "test-fxpip", "C23")), ["C23.licence"], "the npm postgres exception does not cover a pip package named postgres");
  } finally { cleanup(); }
});
