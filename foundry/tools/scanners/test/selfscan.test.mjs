// The scanners scan themselves: the unit's own tree, as an app would receive it, passes every scanner, and a
// planted violation fails. The generated denylist (git-ignored, identifying) is used when it exists.
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { DEFAULT_DENYLIST } from "../brand.mjs";
import { scanCopySet } from "../copy-set.mjs";
import { buildDenylist } from "../build-denylist.mjs";
import { UNIT, drop, tree } from "./helpers.mjs";

const GENERATED = new Set(["denylist.json", "denylist.extra.txt"]);

/** A scratch copy of the unit without its git-ignored generated files, shaped like a copy set. */
function copyOfUnit() {
  const root = tree({}, "guard-self-");
  cpSync(UNIT, root, { recursive: true, filter: (src) => !GENERATED.has(src.split("/").pop()) });
  return root;
}
// The real names: the generated file when present, otherwise built in memory from the survey index. Never none.
const opts = () => ({ kind: "tool", layer: "tooling", denylist: existsSync(DEFAULT_DENYLIST) ? DEFAULT_DENYLIST : buildDenylist() });
const show = (r) => r.findings.map((f) => `${f.file}:${f.line} ${f.rule}`).join("\n");

test("[INV-guard-scanners-19] the scanner unit passes its own copy-set scan, and a planted violation fails it", () => {
  const root = copyOfUnit();
  try {
    const clean = scanCopySet(root, opts());
    assert.equal(clean.ok, true, `self-scan findings:\n${show(clean)}`);
    assert.ok(clean.summary.files > 25, "the whole unit was scanned");
    assert.ok(!clean.findings.some((f) => f.rule === "brand.denylist-missing"), "the self-scan ran with names");
    const host = ["https://app-prod.", "client-site", ".com/x"].join("");
    writeFileSync(join(root, "planted.mjs"), `export const u = "${host}";\n`);
    writeFileSync(join(root, "planted2.mjs"), "export const id = () => Math.random();\n");
    writeFileSync(join(root, "denylist.json"), JSON.stringify({ version: 1, terms: [] }));
    const planted = scanCopySet(root, opts());
    assert.equal(planted.ok, false);
    const hits = planted.findings.map((f) => `${f.rule} ${f.file}`);
    for (const want of ["brand.hostname planted.mjs", "failopen.math-random planted2.mjs", "brand.denylist-committed denylist.json"]) assert.ok(hits.includes(want), `${want} is reported`);
  } finally { drop(root); }
});

test("the generated files are git-ignored and never tracked; no committed file is one of them", () => {
  const ignore = readFileSync(join(UNIT, ".gitignore"), "utf8").split(/\r?\n/);
  for (const name of GENERATED) assert.ok(ignore.includes(name), `${name} is ignored`);
  const r = spawnSync("git", ["-C", UNIT, "ls-files", "--", "."], { encoding: "utf8" });
  if (r.status !== 0 || !r.stdout.trim()) return; // not a git checkout (a scratch copy): nothing tracked to inspect
  const tracked = r.stdout.split("\n").map((l) => l.split("/").pop());
  for (const name of GENERATED) assert.ok(!tracked.includes(name), `${name} is not tracked`);
});

test("size budget: every source file is under 400 lines and the sources total at most 1500 lines", () => {
  const files = [...readdirSync(UNIT).filter((n) => n.endsWith(".mjs")).map((n) => join(UNIT, n)), join(UNIT, "bin", "guard.mjs")];
  const lines = files.map((f) => [f, readFileSync(f, "utf8").split("\n").length - 1]);
  for (const [f, n] of lines) assert.ok(n < 400, `${f} has ${n} lines`);
  assert.ok(lines.reduce((a, [, n]) => a + n, 0) <= 1500, "total source lines stay inside the unit's budget");
});

test("zero dependencies: only node built-ins and files of this unit are imported", () => {
  const sources = [...readdirSync(UNIT).filter((n) => n.endsWith(".mjs")), "bin/guard.mjs"];
  for (const rel of sources) {
    const text = readFileSync(join(UNIT, rel), "utf8");
    for (const m of text.matchAll(/(?:from|import\()\s*["']([^"']+)["']/g)) {
      assert.ok(m[1].startsWith("node:") || m[1].startsWith("./") || m[1].startsWith("../"), `${rel} imports ${m[1]}`);
    }
  }
});
