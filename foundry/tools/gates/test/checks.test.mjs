// Check the checks: the good fixture passes every static check, and each deliberately bad fixture fails the check it
// was made for (FRAMEWORK-SPEC 10.1). Every bad fixture is the good one with one defect.
import { test } from "node:test";
import assert from "node:assert/strict";
import { rmSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { STATIC_CHECKS, verifyTargets } from "../verify.mjs";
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
