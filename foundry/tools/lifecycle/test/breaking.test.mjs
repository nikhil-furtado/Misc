// A [breaking] release (or a new api major) needs --major; its MIGRATION: text is printed and its codemod
// (codemods/<from>-to-<to>.mjs) runs over the app's files and the module's copies before the merge.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { HAS_GIT, LC_DIR, foundry, newApp, read, readJ, release, scratch, snapshot, write } from "./helpers.mjs";

const SRC = "src/foundry/ui-cards/src/index.ts";
const CODEMOD = `export default function transform(text) {\n  return text.replaceAll("cardTitle", "cardHeading");\n}\n`;

function breaking(s, { codemod = CODEMOD } = {}) {
  const next = read(join(s.home, "modules/ui-cards"), "src/index.ts").replaceAll("cardTitle", "cardHeading").replace('cardShadow = "none"', 'cardShadow = "soft"');
  release(s, "ui-cards", "2.0.0", { api: 2, entries: ["- [breaking] cardTitle is renamed cardHeading"], migration: "rename cardTitle to cardHeading in app code (the codemod does it)",
    files: { "src/index.ts": next, ...(codemod ? { "codemods/1.0.0-to-2.0.0.mjs": codemod } : {}) } });
}

test("[INV-foundry-cli-lifecycle-10] a breaking release is refused without --major, printing its MIGRATION text, and nothing is written", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  breaking(s);
  const before = snapshot(s.app);
  const r = await foundry(s, ["upgrade", "ui-cards"]);
  assert.equal(r.code, 3, r.out);
  assert.match(r.stderr, /FND-E031/);
  assert.match(r.out, /MIGRATION: rename cardTitle to cardHeading/);
  assert.deepEqual(snapshot(s.app), before);
  const all = await foundry(s, ["upgrade", "--all"]);
  assert.equal(all.code, 0, all.out);
  assert.match(all.stdout, /held: ui-cards/);
  assert.equal(readJ(s.app, "foundry.lock.json").modules["ui-cards"].version, "1.0.0");
  release(s, "core-guard", "1.1.0", { entries: ["- [breaking] guard rejects empty strings"], migration: "handle the thrown error" });
  const tagged = await foundry(s, ["upgrade", "core-guard"]);
  assert.equal(tagged.code, 3, `a [breaking] entry with the same api still needs --major: ${tagged.out}`);
  assert.match(tagged.stderr, /FND-E031/);
  assert.match((await foundry(s, ["upgrade", "--all"])).stdout, /held: core-guard/);
  assert.equal(readJ(s.app, "foundry.lock.json").modules["core-guard"].version, "1.0.0");
});

test("[INV-foundry-cli-lifecycle-11] upgrade --major runs the codemod before the merge, over app files and the module's copies", { skip: !HAS_GIT && "git is not installed" }, async () => {
  const s = await newApp({ add: ["ui-cards"] });
  write(s.app, SRC, read(s.app, SRC).replace("cardGap = 16", "cardGap = 24"));
  breaking(s);
  const r = await foundry(s, ["upgrade", "ui-cards", "--major"]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.stdout, /codemod 1\.0\.0-to-2\.0\.0\.mjs/);
  assert.match(r.stdout, /MIGRATION: rename cardTitle to cardHeading/);
  const merged = read(s.app, SRC);
  assert.match(merged, /cardHeading/);
  assert.doesNotMatch(merged, /cardTitle|<<<<<<</, "with the rename done first, the merge has no conflict");
  assert.match(merged, /cardGap = 24/);
  assert.match(read(s.app, "src/app/cards/page.tsx"), /import \{ cardHeading \} from "@\/foundry\/ui-cards"/, "app code was rewritten");
  const lock = readJ(s.app, "foundry.lock.json");
  assert.equal(lock.modules["ui-cards"].version, "2.0.0");
  assert.equal(lock.modules["ui-cards"].api, 2);
});

test("a failing codemod stops the upgrade with FND-E032 before anything is written", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  breaking(s, { codemod: "export default function transform() {\n  throw new Error(\"boom\");\n}\n" });
  const before = snapshot(s.app);
  const r = await foundry(s, ["upgrade", "ui-cards", "--major"]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.stderr, /FND-E032[^\n]*codemod 1\.0\.0-to-2\.0\.0\.mjs/);
  assert.deepEqual(snapshot(s.app), before);
});

test("a breaking release without a codemod upgrades with --major and the merge decides", { skip: !HAS_GIT && "git is not installed" }, async () => {
  const s = await newApp({ add: ["ui-cards"] });
  breaking(s, { codemod: null });
  const r = await foundry(s, ["upgrade", "ui-cards", "--major"]);
  assert.equal(r.code, 0, r.out);
  assert.doesNotMatch(r.stdout, /, codemod /);
  assert.match(read(s.app, SRC), /cardHeading/);
});

test("[INV-foundry-cli-lifecycle-29] a codemod runs under the permission model: it cannot write a file, and the upgrade stops with FND-E032", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  const target = join(s.root, "codemod-wrote-this");
  const writeFile = `require("node:fs").writeFileSync(${JSON.stringify(target)}, "x")`;
  const attempts = {
    write: `import { writeFileSync } from "node:fs";\nexport default function transform(text) {\n  writeFileSync(${JSON.stringify(target)}, "x");\n  return text;\n}\n`,
    spawn: `import { spawnSync } from "node:child_process";\nexport default function transform(text) {\n  spawnSync(process.execPath, ["-e", ${JSON.stringify(writeFile)}]);\n  return text;\n}\n`,
    worker: `import { Worker } from "node:worker_threads";\nexport default function transform(text) {\n  new Worker("", { eval: true }).terminate();\n  return text;\n}\n`,
  };
  for (const [what, codemod] of Object.entries(attempts)) {
    breaking(s, { codemod });
    const before = snapshot(s.app);
    const r = await foundry(s, ["upgrade", "ui-cards", "--major"]);
    assert.equal(r.code, 1, `${what}: ${r.out}`);
    assert.match(r.stderr, /FND-E032[^\n]*codemod 1\.0\.0-to-2\.0\.0\.mjs/, what);
    assert.match(r.out, /note: no temporary tree was made/);
    assert.equal(existsSync(target), false, `${what}: the codemod could not write outside its text result`);
    assert.deepEqual(snapshot(s.app), before, what);
  }
  // The permission model follows links, so a module directory that holds one is refused before the codemod runs.
  breaking(s, { codemod: CODEMOD });
  symlinkSync(s.root, join(s.home, "modules/ui-cards/outside"));
  const before = snapshot(s.app);
  const linked = await foundry(s, ["upgrade", "ui-cards", "--major"]);
  assert.equal(linked.code, 1, linked.out);
  assert.match(linked.stderr, /FND-E032[^\n]*contains a symbolic link \(outside\)/);
  assert.deepEqual(snapshot(s.app), before);
});

test("[INV-foundry-cli-lifecycle-29] a codemod that ignores SIGTERM is ended with SIGKILL at its timeout", { skip: process.platform === "win32" && "POSIX signals" }, async () => {
  const s = scratch();
  const dir = join(s.root, "mod");
  write(dir, "codemods/hang.mjs", "process.on(\"SIGTERM\", () => {});\nexport default function transform() {\n  for (;;) {}\n}\n");
  write(s.root, "driver.mjs", `import { runCodemod } from ${JSON.stringify(pathToFileURL(join(LC_DIR, "src", "stage.mjs")).href)};
const started = Date.now();
try {
  runCodemod(${JSON.stringify(join(dir, "codemods", "hang.mjs"))}, { "a.ts": "x" }, { PATH: process.env.PATH }, "probe", { timeoutMs: 1500 });
  console.log(JSON.stringify({ code: "returned" }));
} catch (err) {
  console.log(JSON.stringify({ code: err.code, check: err.params?.check, ms: Date.now() - started }));
}
`);
  const child = spawn(process.execPath, [join(s.root, "driver.mjs")], { detached: true, stdio: ["ignore", "pipe", "pipe"], env: { PATH: process.env.PATH } });
  let out = "";
  child.stdout.on("data", (d) => { out += d; });
  const timer = setTimeout(() => process.kill(-child.pid, "SIGKILL"), 30_000);
  const [code, signal] = await once(child, "exit");
  clearTimeout(timer);
  assert.equal(signal, null, "the driver ended by itself (a codemod surviving SIGTERM would hold it until the 30 s guard)");
  assert.equal(code, 0);
  const r = JSON.parse(out);
  assert.equal(r.code, "FND-E032");
  assert.match(r.check, /codemod hang\.mjs \(exit SIGKILL\)/);
  assert.ok(r.ms < 15_000, `ended after ${r.ms} ms`);
});
