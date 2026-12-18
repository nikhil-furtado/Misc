// The denylist generator: built at build time from the survey index, never committed, never containing a secret.
// The survey here is synthetic, written to a temp directory at test time.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FOUNDRY_ROOT, ScannerError, runScanners } from "../lib.mjs";
import { brandScanner } from "../brand.mjs";
import { secretsScanner } from "../secrets.mjs";
import { buildDenylist, mergeDenylists, resolveDenylist, writeDenylist } from "../build-denylist.mjs";
import { scanCopySet } from "../copy-set.mjs";
import { UNIT, drop, fakeValue, scratchUnit, tree, withTree } from "./helpers.mjs";

delete process.env.FOUNDRY_DENYLIST_EXTRA;
const GEN = join(UNIT, "build-denylist.mjs");
const survey = ["docs", "portfolio"];
const reportName = ["secrets", "report.md"].join("-");
const host = (...p) => p.join("");

/** A synthetic survey: three repos (one long, one 3 letters, one 2 letters), a hostname, a product and a city. */
function synthetic(extra = {}) {
  const [long, mid, short] = ["zq-alpha-service", "zqx", "zq"];
  const files = {
    [join(...survey, long, "README.md")]: "x\n",
    [join(...survey, mid, "README.md")]: `deployed at ${host("tenant9.", "vercel", ".app")}\n`,
    [join(...survey, "_index", reportName)]: `## ${long} (stack)\n\nthe host ${host("app-prod.", "client-site", ".com")} and ${host("docs.", "example", ".com")} appear\n`,
    [join(...survey, "_index", "repos.md")]: `| name | stack | what |\n| --- | --- | --- |\n| ${short} | js | Zq Widgets 2021 (Pune) is a thing (product name Quuxly) |\n`,
    ...extra,
  };
  return { root: tree(files, "guard-survey-"), long, mid, short };
}
function secretFindings(data) {
  const root = tree({ "d.json": JSON.stringify(data) });
  try { return runScanners([secretsScanner], { root }).findings; } finally { drop(root); }
}
const termsOf = (data, kind) => data.terms.filter((t) => t.kind === kind).map((t) => t.term).sort();

test("repo names come from the survey directories, report and table; hostnames from the report; products and cities from the one-liners", () => {
  const { root, long, mid, short } = synthetic();
  try {
    const data = buildDenylist({ root, extraFiles: [] });
    assert.deepEqual(termsOf(data, "repo"), [long, mid, short].sort());
    assert.ok(termsOf(data, "hostname").includes(host("app-prod.", "client-site", ".com")));
    assert.ok(termsOf(data, "hostname").includes(host("tenant9.", "vercel", ".app")), "a project-specific hosting hostname is listed");
    assert.ok(!termsOf(data, "hostname").includes(host("docs.", "example", ".com")), "a reserved example host is not");
    assert.ok(termsOf(data, "product").includes("Quuxly"));
    assert.deepEqual(termsOf(data, "city"), ["Pune"]);
    assert.equal(data.version, 1);
    assert.deepEqual(Object.keys(data).sort(), ["counts", "droppedSecretShaped", "generator", "terms", "version"], "no timestamp or path is recorded");
    assert.deepEqual(JSON.stringify(buildDenylist({ root, extraFiles: [] })), JSON.stringify(data), "the output is deterministic");
  } finally { drop(root); }
});

test("[INV-guard-scanners-13] short names match as whole tokens only, so they cannot flag ordinary words", () => {
  const { root, long, mid, short } = synthetic();
  try {
    const data = buildDenylist({ root, extraFiles: [] });
    const mode = (term) => data.terms.find((t) => t.term === term).mode;
    assert.equal(mode(long), "substring");
    assert.equal(mode(mid), "token");
    assert.equal(mode(short), "token-cs");
    const text = [`// the ${mid}ylophone and a${mid}b`, `// the word ${short.toUpperCase()} and ${short}ck and a${short}`, `// ${mid} here`, `// ${short} here`].join("\n");
    const sources = tree({ "src/a.ts": `${text}\n` });
    try {
      const found = runScanners([brandScanner], { root: sources, denylist: data }).findings.map((f) => f.line);
      assert.deepEqual(found, [3, 4], "only the standalone, correctly cased uses are findings");
    } finally { drop(sources); }
  } finally { drop(root); }
});

test("the extra file adds clients, cities and people; a bare term is a client", () => {
  const { root } = synthetic();
  const extra = tree({ "extra.txt": "# comment\nzq-bare-client\ncity:Zqville\nperson: Zq Person\nhostname:zq-host.invalid\n\n" }, "guard-extra-");
  try {
    const data = buildDenylist({ root, extraFiles: [join(extra, "extra.txt")] });
    assert.ok(termsOf(data, "client").includes("zq-bare-client"));
    assert.ok(termsOf(data, "city").includes("Zqville"));
    assert.ok(termsOf(data, "person").includes("Zq Person"));
    assert.ok(termsOf(data, "hostname").includes("zq-host.invalid"));
  } finally { drop(root); drop(extra); }
});

test("a person named through FOUNDRY_DENYLIST_EXTRA is found in a planted source file, and only the rule is printed", () => {
  const { root } = synthetic();
  const person = ["Zqena", "Varlowe"].join(" ");
  const extra = tree({ "people.txt": `person:${person}\n` }, "guard-extra-");
  const app = tree({ "src/a.ts": `// author: ${person.toLowerCase()}\nexport const a = 1;\n`, "src/b.ts": "export const b = 2;\n" });
  process.env.FOUNDRY_DENYLIST_EXTRA = join(extra, "people.txt");
  try {
    const data = buildDenylist({ root, extraFiles: [] });
    assert.deepEqual(termsOf(data, "person"), [person]);
    const r = runScanners([brandScanner], { root: app, denylist: data });
    assert.deepEqual(r.findings.map((f) => [f.rule, f.file, f.line]), [["brand.person-name", "src/a.ts", 1]]);
    assert.ok(!JSON.stringify(r).includes(person) && !JSON.stringify(r).toLowerCase().includes(person.toLowerCase()));
  } finally { delete process.env.FOUNDRY_DENYLIST_EXTRA; drop(root); drop(extra); drop(app); }
});

test("[INV-guard-scanners-21] a secret-shaped term is dropped and counted, never written", () => {
  const key = ["AKIA", "QWERTY12", "ASDFGH34"].join("");
  const { root } = synthetic();
  const extra = tree({ "extra.txt": `client:${key}\nclient:${fakeValue(1)}${fakeValue(2)}\nclient:zq-fine-name\n` }, "guard-extra-");
  try {
    const data = buildDenylist({ root, extraFiles: [join(extra, "extra.txt")] });
    assert.ok(data.droppedSecretShaped >= 1);
    assert.ok(!JSON.stringify(data).includes(key));
    assert.ok(termsOf(data, "client").includes("zq-fine-name"));
    assert.deepEqual(secretFindings(data), [], "the generated file passes the secret scanner");
  } finally { drop(root); drop(extra); }
});

test("[INV-guard-scanners-20] the writer refuses a path git would commit and the CLI prints counts, never terms", { skip: spawnSync("git", ["--version"]).status !== 0 && "git is not available" }, () => {
  const { root, long } = synthetic();
  const dir = tree({ ".gitignore": "denylist.json\n", "a.txt": "x\n" }, "guard-out-");
  try {
    spawnSync("git", ["-C", dir, "init", "-q"]);
    const data = buildDenylist({ root, extraFiles: [] });
    assert.throws(() => writeDenylist(data, join(dir, "denylist.txt")), (e) => e instanceof ScannerError && /does not ignore/.test(e.message), "an untracked, unignored path is refused");
    assert.equal(existsSync(join(dir, "denylist.txt")), false);
    writeDenylist(data, join(dir, "denylist.json"));
    assert.deepEqual(JSON.parse(readFileSync(join(dir, "denylist.json"), "utf8")).terms.length, data.terms.length);
    assert.equal((statSync(join(dir, "denylist.json")).mode & 0o077), 0, "the file is private to its owner");
    const run = (args) => spawnSync(process.execPath, [GEN, "--root", root, ...args], { encoding: "utf8" });
    const bad = run(["--out", join(dir, "leaky.json")]);
    assert.equal(bad.status, 2);
    assert.ok(!bad.stdout.includes(long) && !bad.stderr.includes(long));
    const good = run(["--out", join(dir, "denylist.json")]);
    assert.equal(good.status, 0);
    assert.match(good.stdout, /denylist written: \{.*"repo":\d+/);
    assert.ok(!good.stdout.includes(long) && !good.stderr.includes(long), "terms are never printed");
    assert.equal(run(["--out", join(dir, "denylist.json"), "--check"]).status, 0, "--check passes for a fresh, ignored file");
    writeFileSync(join(dir, "denylist.json"), "{}\n");
    assert.equal(run(["--out", join(dir, "denylist.json"), "--check"]).status, 1, "--check fails for a stale file");
  } finally { drop(root); drop(dir); }
});

test("resolveDenylist: a given value wins, then the survey build (merged with the generated file), then the file alone, else undefined; short and stop-word terms are dropped", () => {
  const { root, long } = synthetic();
  const extra = tree({ "x.txt": "client:z\nclient:zq-kept-client\n", "gen.json": "{}" }, "guard-extra-");
  try {
    assert.equal(resolveDenylist(false), false);
    assert.equal(resolveDenylist(null), null);
    const noSurvey = join(extra, "no-survey");
    assert.equal(resolveDenylist(undefined, { generated: join(extra, "gen.json"), root: noSurvey }), join(extra, "gen.json"), "without a survey the file is used as it is");
    assert.throws(() => resolveDenylist(undefined, { generated: join(extra, "gen.json"), root }), (e) => e instanceof ScannerError && /denylist must be an object/.test(e.message), "a malformed file next to a survey is a static error");
    const built = resolveDenylist(undefined, { generated: join(extra, "none.json"), root });
    assert.ok(termsOf(built, "repo").includes(long));
    assert.equal(resolveDenylist(undefined, { generated: join(extra, "none.json"), root }), built, "built once per root");
    assert.equal(resolveDenylist(undefined, { generated: join(extra, "none.json"), root: noSurvey }), undefined);
    const data = buildDenylist({ root, extraFiles: [join(extra, "x.txt")] });
    assert.deepEqual(termsOf(data, "client"), ["zq-kept-client"], "a one-letter term is never listed");
  } finally { drop(root); drop(extra); }
});

test("the generator CLI: --help, --extra, --check against a missing file, and an unexpected write failure print no terms", () => {
  const { root, long } = synthetic();
  const dir = tree({ "extra.txt": "person:Zq Extra Person\n", "out/keep.txt": "x\n" }, "guard-cli-");
  try {
    const run = (args) => spawnSync(process.execPath, [GEN, ...args], { encoding: "utf8" });
    assert.match(run(["--help"]).stdout, /usage: build-denylist/);
    const check = run(["--root", root, "--extra", join(dir, "extra.txt"), "--out", join(dir, "missing.json"), "--check"]);
    assert.equal(check.status, 1);
    assert.match(check.stdout, /stale, missing or not ignored/);
    assert.ok([0, 1].includes(run(["--root", root, "--check"]).status), "the default output path is read, never written, by --check");
    const failed = run(["--root", root, "--out", join(dir, "out")]);
    assert.equal(failed.status, 2);
    assert.equal(failed.stderr, "unexpected failure\n");
    for (const r of [check, failed]) assert.ok(!r.stdout.includes(long) && !r.stderr.includes(long) && !r.stdout.includes("Zq Extra"));
  } finally { drop(root); drop(dir); }
});

test("a missing survey is a static environment error", () => {
  const empty = tree({ "a.txt": "x\n" });
  try {
    assert.throws(() => buildDenylist({ root: empty }), (e) => e instanceof ScannerError && /not found/.test(e.message));
    const r = spawnSync(process.execPath, [GEN, "--root", empty, "--out", join(empty, "x.json")], { encoding: "utf8" });
    assert.equal(r.status, 4);
    assert.ok(!r.stderr.includes(empty), "the message names no path");
  } finally { drop(empty); }
});

test("the real survey builds a denylist with every repository, and no term is secret-shaped (skipped when the survey is absent)", { skip: !existsSync(join(FOUNDRY_ROOT, ...survey, "_index", reportName)) && "the survey index is not present" }, () => {
  const data = buildDenylist({ extraFiles: [] });
  assert.ok(termsOf(data, "repo").length >= 25, "at least the 25 surveyed repositories");
  assert.ok(termsOf(data, "hostname").length >= 1);
  assert.deepEqual(secretFindings(data), []);
});

const surveyName = () => {
  const dir = join(FOUNDRY_ROOT, ...survey);
  return existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith("_")).map((e) => e.name).sort((a, b) => b.length - a.length)[0] : undefined;
};

test("[INV-guard-scanners-27] a denylist that names nothing counts as missing: an empty list, or a generated one with no repository names, never passes a name", async () => {
  const empty = { version: 1, terms: [] };
  const noRepos = { version: 1, generator: "build-denylist", terms: [{ term: "Quuxly", kind: "product", mode: "token" }] };
  await withTree({ "src/index.ts": "export const a = 1;\n" }, (root) => {
    for (const deny of [empty, noRepos]) {
      const r = scanCopySet(root, { denylist: deny });
      assert.deepEqual([r.ok, r.findings.map((f) => [f.rule, f.severity])], [false, [["brand.denylist-missing", "error"]]]);
      assert.deepEqual(runScanners([brandScanner], { root, denylist: deny }).findings.map((f) => [f.rule, f.severity]), [["brand.denylist-missing", "warning"]]);
      assert.equal(runScanners([brandScanner], { root, denylist: deny, requireDenylist: true }).findings[0].severity, "error");
    }
    const handMade = { version: 1, terms: [{ term: "Quuxly", kind: "product", mode: "token" }] };
    assert.equal(scanCopySet(root, { denylist: handMade }).ok, true, "a hand-made list with terms is a list");
  });
  // An empty generated file in a checkout with no survey: the documented commands fail instead of passing names.
  const bare = scratchUnit();
  const target = tree({ "src/index.ts": "export const a = 1;\n" });
  try {
    writeFileSync(join(bare.unit, "denylist.json"), JSON.stringify(empty));
    const copy = bare.run([target, "--copy-set"]);
    assert.equal(copy.code, 1);
    assert.match(copy.stdout, /brand\.denylist-missing/);
    assert.equal(bare.run([target, "--require-denylist"]).code, 1);
  } finally { drop(bare.root); drop(target); }
});

test("[INV-guard-scanners-28] a stale or empty generated denylist never drops a name the survey holds: the survey build is merged in", async () => {
  const { root, long } = synthetic();
  const dir = tree({ "empty.json": JSON.stringify({ version: 1, terms: [] }), "stale.json": JSON.stringify({ version: 1, terms: [{ term: "zq-extra-name", kind: "client", mode: "substring" }] }) }, "guard-gen-");
  try {
    for (const file of ["empty.json", "stale.json"]) {
      const deny = resolveDenylist(undefined, { generated: join(dir, file), root });
      assert.ok(termsOf(deny, "repo").includes(long), `${file}: the survey's names are kept`);
      if (file === "stale.json") assert.ok(termsOf(deny, "client").includes("zq-extra-name"), "the file's own names are kept too");
      const found = await withTree({ "src/a.ts": `// ${long}\n` }, (t) => scanCopySet(t, { denylist: deny }).findings);
      assert.deepEqual(found.map((f) => f.rule), ["brand.repo-name"]);
    }
    const twice = mergeDenylists({ terms: [{ term: "Ab", kind: "repo", mode: "token" }] }, { terms: [{ term: "ab", kind: "repo", mode: "token" }] });
    assert.equal(twice.terms.length, 1, "a term listed by both is kept once");
  } finally { drop(root); drop(dir); }
  // The documented command in a checkout with the survey and an empty generated file still finds a surveyed name.
  const name = surveyName();
  if (!name) return; // needs the survey index
  const linked = scratchUnit({ survey: true });
  const target = tree({ "PROVENANCE.md": `Sources: ${name}.\n`, "src/index.ts": `// from ${name}\nexport const a = 1;\n` });
  try {
    writeFileSync(join(linked.unit, "denylist.json"), JSON.stringify({ version: 1, terms: [] }));
    for (const args of [[target, "--copy-set"], [target, "--copy-set", "--require-denylist"]]) {
      const run = linked.run(args);
      assert.equal(run.code, 1, args.join(" "));
      assert.match(run.stdout, /src\/index\.ts:1 {2}brand\.repo-name/);
      assert.ok(!run.stdout.includes(name) && !run.stderr.includes(name), "the name is never printed");
    }
  } finally { drop(linked.root); drop(target); }
});
