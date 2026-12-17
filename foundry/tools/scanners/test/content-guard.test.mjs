// The content guard: forbidden strings, patterns and import boundaries as configuration, the built-in rule
// packs, and the allow list. Every rule must prove it finds what it guards; an allow entry needs a reason and
// may never cover the whole tree.
import test from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { PACK_NAMES, loadConfig, loadRules, scanContent, selfTestRules } from "../content-guard.mjs";
import { applyAllow, coversWholeTree, globTest, validateAllow } from "../lib.mjs";
import { scanCopySet } from "../copy-set.mjs";
import { cli, drop, rules, scratchUnit, tree, withTree } from "./helpers.mjs";

const fx = (flag, clean, file = "src/x.ts") => ({ file, flag, clean });
const scan = (files, config, opts = {}) => withTree(files, (root) => scanContent(root, config, opts).findings);
const brand = ["zq", "acme"].join("-");
const denyRule = (over = {}) => ({ id: "copy.listed-brand", type: "denylist", strings: [brand, "Zq Globex"], mode: "word", message: "A listed brand name is present.", hint: "Remove the name.", fixtures: fx([`// ${brand} here`], ["// nothing here"]), ...over });

test("a denylist rule catches a listed name in copy and in code, every listed string is found", async () => {
  const strings = [brand, "Zq Globex", "zq-initech"];
  const files = Object.fromEntries(strings.map((s, i) => [`copy/c${i}.md`, `Try ${s} today\n`]));
  const found = await scan(files, { rules: [denyRule({ strings, fixtures: fx([`// ${brand}`], ["// plain"]) })] });
  assert.deepEqual(found.map((f) => [f.rule, f.file, f.line]), strings.map((_, i) => ["copy.listed-brand", `copy/c${i}.md`, 1]));
  assert.deepEqual(rules(await scan({ "src/a.ts": `const ${brand.replace("-", "_")} = 1; // ${brand.toUpperCase()}\n` }, { rules: [denyRule()] })), ["copy.listed-brand"], "matching ignores case");
});

test("word and phrase modes do not fire on ordinary words that contain the string", async () => {
  const word = denyRule({ id: "copy.word", strings: ["bet"], mode: "word", fixtures: fx(["place a bet now"], ["a better idea"]) });
  const phrase = denyRule({ id: "copy.phrase", strings: ["place a bet"], mode: "phrase", fixtures: fx(["Place  a-bet today"], ["a place for a better bed"]) });
  const clean = ["a better idea", "the alphabet and bets-r-us", "Bethany visited", "place a better bed"].join("\n");
  assert.deepEqual(await scan({ "src/a.ts": clean }, { rules: [word, phrase] }), []);
  const hits = await scan({ "src/a.ts": "a better idea\nplace a bet now\nwe bet on it\nplace   a bet" }, { rules: [word, phrase] });
  assert.deepEqual(hits.map((f) => [f.rule, f.line]), [["copy.phrase", 2], ["copy.word", 2], ["copy.word", 3], ["copy.phrase", 4], ["copy.word", 4]]);
});

test("a pattern rule catches a forbidden identifier in code; files and except globs scope it", async () => {
  const rule = { id: "api.no-raw-sql", type: "pattern", regex: "\\brawQuery\\(", message: "Raw SQL is not allowed.", hint: "Use the query builder.", files: ["src/**/*.ts"], except: ["src/db/**"], fixtures: fx(["rawQuery(sql)"], ["query(sql)"]) };
  const found = await scan({ "src/a.ts": "rawQuery(x)\n", "src/db/b.ts": "rawQuery(x)\n", "lib/c.ts": "rawQuery(x)\n", "src/d.md": "rawQuery(x)\n" }, { rules: [rule] });
  assert.deepEqual(found.map((f) => f.file), ["src/a.ts"]);
});

test("a boundary rule rejects a forbidden import in the guarded directories, relative or by name", async () => {
  const rule = { id: "arch.no-ui-in-core", type: "boundary", from: ["src/core/**"], notImportFrom: ["src/ui", "react"], files: ["src/core/**"], message: "Core may not import UI.", hint: "Invert the dependency.", fixtures: fx(["import x from 'react';"], ["import x from './y';"], "src/core/a.ts") };
  const files = {
    "src/core/a.ts": "import { b } from './b';\nimport { v } from '../ui/view';\nimport r from 'react';\nconst l = await import('react');\n",
    "src/ui/view.ts": "import r from 'react';\n",
  };
  const found = await scan(files, { rules: [rule] });
  assert.deepEqual(found.map((f) => [f.file, f.line]), [["src/core/a.ts", 2], ["src/core/a.ts", 3], ["src/core/a.ts", 4]]);
});

test("[INV-guard-scanners-15] a rule proves it finds what it guards: both fixtures are required and run", () => {
  const good = denyRule();
  assert.deepEqual(selfTestRules({ rules: [good] }), []);
  assert.deepEqual(selfTestRules({ rules: [{ ...good, fixtures: undefined }] }), [{ rule: good.id, problem: "needs flag and clean fixtures" }]);
  assert.deepEqual(selfTestRules({ rules: [{ ...good, fixtures: { ...good.fixtures, flag: [] } }] }), [{ rule: good.id, problem: "needs flag and clean fixtures" }]);
  assert.deepEqual(selfTestRules({ rules: [{ ...good, fixtures: fx(["// unrelated text"], ["// plain"]) }] }), [{ rule: good.id, problem: "a flag fixture was not flagged" }], "a rule that cannot find its own fixture fails");
  assert.deepEqual(selfTestRules({ rules: [{ ...good, fixtures: fx([`// ${brand}`], [`// ${brand} again`]) }] }), [{ rule: good.id, problem: "a clean fixture was flagged" }], "a rule that flags its clean fixture fails");
  assert.deepEqual(selfTestRules({ packs: PACK_NAMES }), [], "every built-in pack rule passes its own fixtures");
  assert.ok(PACK_NAMES.includes("money-no-float") && PACK_NAMES.includes("raw-colour"));
});

test("the guard CLI refuses to scan with a configured rule that has no fixtures", async () => {
  const bad = { rules: [{ ...denyRule(), fixtures: undefined }] };
  await withTree({ "src/a.ts": "export const a = 1;\n", "guard.json": JSON.stringify(bad) }, async (root) => {
    const r = await cli([join(root, "src"), "--config", join(root, "guard.json")]);
    assert.equal(r.code, 1);
    assert.match(r.stdout, /copy\.listed-brand {2}needs flag and clean fixtures/);
    const st = await cli(["--self-test", "--config", join(root, "guard.json")]);
    assert.equal(st.code, 1, "--self-test covers configured rules too");
  });
});

test("configured rule ids must be area.name, unique and outside the built-in areas; bad shapes are static errors", () => {
  const ok = denyRule();
  for (const id of ["nodot", "Copy.Bad", "secret.mine", "pii.mine", "brand.mine", "failopen.mine", "scan.mine", "copyset.mine", "hygiene.mine"]) assert.throws(() => loadRules({ rules: [{ ...ok, id }] }), /content rule #0/, id);
  assert.throws(() => loadRules({ rules: [ok, ok] }), /unique/);
  assert.throws(() => loadRules({ packs: ["nope"] }), /unknown rule pack/);
  for (const bad of [{ type: "other" }, { strings: ["x"] }, { strings: [] }, { mode: "regex" }, { files: "src" }, { message: "" }]) assert.throws(() => loadRules({ rules: [{ ...ok, ...bad }] }), /content rule #0/);
  assert.throws(() => loadRules({ rules: [{ id: "a.b", type: "pattern", message: "m", hint: "h" }] }), /content rule #0/);
});

const allowOk = { rule: "copy.listed-brand", path: "src/wall/list.ts", reason: "the file whose purpose is the wall" };

test("[INV-guard-scanners-11] an allow entry needs a reason and may never cover the whole tree", async () => {
  assert.doesNotThrow(() => validateAllow([allowOk, { ...allowOk, rule: "copy.*", path: "src/wall/**" }]));
  for (const bad of [{ ...allowOk, reason: "" }, { ...allowOk, reason: "short" }, { ...allowOk, reason: undefined }, { ...allowOk, path: "" }, { ...allowOk, rule: "no spaces" }, { ...allowOk, rule: "bare" }]) {
    assert.throws(() => validateAllow([bad]), /allow entry needs/);
  }
  for (const path of ["**", "**/*", "*", "src/**", "src/*.ts", "**/*.ts", "**/src/**", "{src,lib}/**"]) assert.throws(() => validateAllow([{ ...allowOk, path }]), /whole tree/, path);
  assert.doesNotThrow(() => validateAllow([{ ...allowOk, path: "src/wall/*.ts" }]));
  assert.ok(coversWholeTree("**") && !coversWholeTree("src/wall/list.ts"));
  const files = { "src/wall/list.ts": `export const names = ["${brand}"];\n`, "src/wall/other.ts": `// ${brand}\n`, "src/a.ts": `// ${brand}\n` };
  const found = await scan(files, { rules: [denyRule()] }, { allow: [allowOk] });
  assert.deepEqual(found.map((f) => f.file), ["src/a.ts", "src/wall/other.ts"], "an allow entry covers exactly the named file, not its directory");
  await withTree({ "src/a.ts": `// ${brand}\n`, "guard.json": JSON.stringify({ allow: [{ ...allowOk, path: "**" }], rules: [denyRule()] }) }, async (root) => {
    const r = await cli([join(root, "src"), "--config", join(root, "guard.json")]);
    assert.equal(r.code, 2, "a catch-all allow entry is a usage error, not a pass");
  });
  assert.deepEqual(applyAllow([{ rule: "copy.x", file: "a/b.ts", line: 1 }, { rule: "copy.y", file: "a/b.ts", line: 1 }], [{ rule: "copy.*", path: "a/b.ts", reason: "a long enough reason" }]), []);
  assert.ok(globTest("src/**/*.ts", "src/a/b.ts") && !globTest("src/*.ts", "src/a/b.ts"));
  // An allow path is anchored at the scan root: a bare file name names that one file, never every file of that name.
  const same = [{ rule: "copy.x", file: "index.ts", line: 1 }, { rule: "copy.x", file: "src/index.ts", line: 1 }, { rule: "copy.x", file: "lib/deep/index.ts", line: 1 }];
  assert.deepEqual(applyAllow(same, [{ rule: "copy.x", path: "index.ts", reason: "a long enough reason" }]).map((f) => f.file), ["src/index.ts", "lib/deep/index.ts"]);
});

test("[INV-guard-scanners-30] a finding about the scan itself can never be allowed away: meta rules are refused and never filtered", async () => {
  const reason = "a long enough reason";
  for (const rule of ["scan.empty", "scan.*", "scan.file-too-large", "copyset.*", "copyset.manifest-invalid", "brand.denylist-missing", "brand.denylist-committed"]) {
    assert.throws(() => validateAllow([{ rule, path: "src/wall/list.ts", reason }]), /about the scan itself/, rule);
  }
  assert.throws(() => validateAllow([{ rule: "copy.listed-brand", path: ".", reason }]), /about the scan itself/, "the scan root is not a file to allow");
  const meta = [{ rule: "scan.empty", file: ".", line: 0 }, { rule: "brand.denylist-missing", file: ".", line: 0 }, { rule: "brand.denylist-committed", file: "conf/gen/denylist.json", line: 1 }, { rule: "copyset.dependency-dir", file: "conf/gen/node_modules", line: 1 }];
  const wide = [{ rule: "scan.empty", path: ".", reason }, { rule: "brand.*", path: "conf/gen/denylist.json", reason }, { rule: "brand.*", path: ".", reason }, { rule: "copyset.*", path: "conf/gen/node_modules", reason }];
  assert.deepEqual(applyAllow(meta, wide), meta, "even an entry that skipped validation filters no meta finding");
  // A wildcard that validates still cannot silence the committed-denylist finding in a copy set.
  await withTree({ "src/a.ts": "export const a = 1;\n", "conf/gen/denylist.json": "{}\n" }, (root) => {
    const r = scanCopySet(root, { denylist: false, allow: [{ rule: "brand.*", path: "conf/gen/denylist.json", reason }] });
    assert.deepEqual(r.findings.map((f) => [f.rule, f.file]), [["brand.denylist-committed", "conf/gen/denylist.json"]]);
  });
  // The documented command with such a config, in a checkout with no survey: a usage error, never a pass.
  const bare = scratchUnit();
  const target = tree({ "src/index.ts": "export const a = 1;\n", "guard.json": JSON.stringify({ allow: [{ rule: "brand.denylist-missing", path: ".", reason }] }) });
  try {
    assert.equal(bare.run([join(target, "src"), "--copy-set", "--config", join(target, "guard.json")]).code, 2);
    assert.equal(bare.run([join(target, "src"), "--copy-set"]).code, 1);
  } finally { drop(bare.root); drop(target); }
});

test("money-no-float flags float arithmetic on money values, and integer minor units are clean", async () => {
  const bad = ["const a = parseFloat(price);", "const t = amount * 0.18;", "const s = total.toFixed(2);", "const c = Math.round(x * 100);"].join("\n");
  const found = await scan({ "src/pay.ts": `${bad}\n`, "src/ok.ts": "const n = parseInt(count, 10);\nconst r = ratio.toFixed(2);\nconst c = toMinor(x);\n" }, { packs: ["money-no-float"] });
  assert.deepEqual(found.map((f) => [f.rule, f.file, f.line]), [["money.parsefloat", "src/pay.ts", 1], ["money.float-arithmetic", "src/pay.ts", 2], ["money.tofixed", "src/pay.ts", 3], ["money.major-to-minor", "src/pay.ts", 4]]);
});

test("raw-colour flags literals outside the theme and token files only", async () => {
  const hex = ["#", "1a2b3c"].join("");
  const files = {
    "src/a.tsx": `const c = "${hex}";\nconst d = "rgb(10, 20, 30)";\nconst e = <div className="bg-blue-500 dark:bg-raised" />;\nconst f = <a href="#top">#12</a>;\n`,
    "src/themes/dark.css": `a { color: ${hex}; }\n`,
    "src/tokens/colours.css": `a { color: ${hex}; }\n`,
    "src/a.test.tsx": `const c = "${hex}";\n`,
    "src/ok.tsx": "const a = <div className=\"bg-surface text-muted\" />;\n",
  };
  const found = await scan(files, { packs: ["raw-colour"] });
  assert.deepEqual(found.map((f) => [f.rule, f.file, f.line]), [["colour.hex-literal", "src/a.tsx", 1], ["colour.functional", "src/a.tsx", 2], ["colour.dark-variant", "src/a.tsx", 3], ["colour.palette-class", "src/a.tsx", 3]]);
});

test("loadConfig reads allow, rules and packs from JSON with static errors", async () => {
  const root = tree({ "ok.json": JSON.stringify({ allow: [allowOk], rules: [denyRule()], packs: ["raw-colour"] }), "bad.json": "{" });
  try {
    const config = loadConfig(join(root, "ok.json"));
    assert.equal(config.rules.length, 1);
    assert.throws(() => loadConfig(join(root, "bad.json")), /not valid JSON/);
    assert.throws(() => loadConfig(join(root, "missing.json")), /not valid JSON/);
    writeFileSync(join(root, "arr.json"), "[]");
    assert.throws(() => loadConfig(join(root, "arr.json")), /must be an object/);
    writeFileSync(join(root, "src.ts"), "export const a = 1;\n");
    const twice = await cli([join(root, "src.ts"), "--config", join(root, "ok.json"), "--pack", "raw-colour", "--no-denylist"]);
    assert.equal(twice.code, 0, "a pack named in the config and by --pack loads once");
  } finally { drop(root); }
});
