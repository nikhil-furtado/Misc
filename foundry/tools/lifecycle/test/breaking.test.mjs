// A [breaking] release (or a new api major) needs --major; its MIGRATION: text is printed and its codemod
// (codemods/<from>-to-<to>.mjs) runs over the app's files and the module's copies before the merge.
import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { HAS_GIT, foundry, newApp, read, readJ, release, snapshot, write } from "./helpers.mjs";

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
