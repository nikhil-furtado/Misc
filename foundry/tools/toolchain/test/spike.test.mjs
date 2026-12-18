// The R9 spike: a copied module whose siblings are imported without extensions typechecks, tests and builds under
// tsc, Vitest and next build. These are the acceptance commands of the unit, run for real.
import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import test, { after } from "node:test";
import { BIN, FOUNDRY_ROOT, TOOLCHAIN, heavy, readJson, run } from "./helpers.mjs";

const SPIKE = join(TOOLCHAIN, "spike");
const SPIKE_TSCONFIG = join(SPIKE, "tsconfig.json");
const pins = readJson(join(FOUNDRY_ROOT, "pins.json"));

// tsc leaves its incremental state beside the tsconfig; it is build output and must not stay in the tree.
after(() => rmSync(join(SPIKE, "tsconfig.tsbuildinfo"), { force: true }));

test("the pinned tsc, not a host-wide one, runs under the governor", () => {
  const result = heavy("tsc", ["-v"]);
  assert.equal(result.status, 0, result.out);
  assert.equal(result.stdout.trim(), `Version ${pins.npm.typescript}`);
});

test("npx tsc -p tools/toolchain/spike --noEmit passes: extension-less sibling imports, nested index imports and tsx", () => {
  const result = heavy(join(BIN, "tsc"), ["-p", SPIKE, "--noEmit"]);
  assert.equal(result.status, 0, result.out);
});

test("the root tsc project (modules, tests, the lint fixtures that must compile) passes", () => {
  const result = heavy(join(BIN, "tsc"), ["-p", join(TOOLCHAIN, "tsconfig.root.json"), "--noEmit"]);
  assert.equal(result.status, 0, result.out);
});

for (const tz of ["Asia/Kolkata", "UTC"]) {
  test(`npx vitest run --root tools/toolchain/spike passes in shuffled order under TZ=${tz}`, () => {
    const env = { ...process.env, TZ: tz, FOUNDRY_TEST_SHUFFLE: "7" };
    for (const key of Object.keys(env)) if (key.startsWith("NODE_TEST") || key.startsWith("FOUNDRY_HEAVY_")) delete env[key];
    const result = heavy(join(BIN, "vitest"), ["run", "--root", SPIKE], { env });
    assert.equal(result.status, 0, result.out);
    assert.match(result.out, /Test Files\s+3 passed \(3\)/);
    assert.match(result.out, /Tests\s+5 passed \(5\)/);
  });
}

test("[INV-toolchain-root-19] next build compiles the spike and leaves its tsconfig.json byte for byte as committed", () => {
  const before = readFileSync(SPIKE_TSCONFIG);
  const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1" };
  for (const key of Object.keys(env)) if (key.startsWith("NODE_TEST") || key.startsWith("FOUNDRY_HEAVY_")) delete env[key];
  const built = heavy(join(BIN, "next"), ["build", SPIKE], { env });
  try {
    assert.equal(built.status, 0, built.out);
    assert.match(built.out, /Compiled successfully/);
    assert.ok(Buffer.compare(before, readFileSync(SPIKE_TSCONFIG)) === 0, "next build rewrote the spike tsconfig.json: it must carry Next's own settings already");
    const page = readFileSync(join(SPIKE, ".next", "server", "app", "index.html"), "utf8");
    assert.ok(page.includes("alpha and 1 more"), "the copied module's describe() ran at build time");
    assert.ok(page.includes("25%"), "the copied module's tsx component rendered");
  } finally {
    rmSync(join(SPIKE, ".next"), { recursive: true, force: true });
  }
  assert.equal(existsSync(join(SPIKE, ".next")), false);
});

test("python3 -m pytest tools/toolchain/spike_py -q passes and ruff check tools/toolchain/spike_py is clean", () => {
  const pytest = run("python3", ["-m", "pytest", "tools/toolchain/spike_py", "-q"]);
  assert.equal(pytest.status, 0, pytest.out);
  assert.match(pytest.stdout, /\d+ passed/);
  const ruff = run("ruff", ["check", "tools/toolchain/spike_py"]);
  assert.equal(ruff.status, 0, ruff.out);
});
