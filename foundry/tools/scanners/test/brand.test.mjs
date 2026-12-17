// The brand scanner: shape rules (hostnames, public addresses, chat ids, survey references) and the generated
// denylist of names, whose modes keep short names from matching inside ordinary words.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { brandScanner, isAllowedHost, loadDenylist, scanBrand, termSource } from "../brand.mjs";
import { runScanners } from "../lib.mjs";
import { scanCopySet } from "../copy-set.mjs";
import { cli, drop, rules, tree, withTree } from "./helpers.mjs";

const scan = (files, denylist = false, opts = {}) => withTree(files, (root) => scanBrand(root, { denylist, ...opts }).findings);
const list = (...terms) => ({ version: 1, terms });
const host = (...parts) => parts.join("");

test("hostnames: a real-looking host is a finding, reserved, local and well-known hosts are not", async () => {
  const bad = host("app-prod.", "client-site", ".com");
  const found = await scan({
    "src/a.ts": `const u = 'https://${bad}/x';\n`,
    "src/b.ts": "const a = 'https://api.example.com/x';\nconst b = 'http://localhost:3000';\nconst c = 'https://github.com/org/repo';\nconst d = 'http://svc.internal/x';\n",
    "README.md": `Visit ${host("my-team", ".", "io")} for details.\n`,
    "src/c.ts": `const z = "${host("tenant1.", "vercel", ".app")}";\n`,
  });
  assert.deepEqual(found.map((f) => [f.rule, f.file, f.line]).sort(), [["brand.hostname", "README.md", 1], ["brand.hostname", "src/a.ts", 1], ["brand.hostname", "src/c.ts", 1]]);
  assert.ok(isAllowedHost("api.example.com") && isAllowedHost("x.test") && !isAllowedHost(bad));
  const ids = await scan({ "caps.json": '{ "provides": ["ui.shell.app", "admin.console"] }\n', "cfg.json": `{ "domain": "${host("acme", "corp", ".dev")}", "site": "${host("my-shop", ".app")}" }\n` });
  assert.deepEqual(ids.map((f) => [f.file, f.line]), [["cfg.json", 1]], "a dotted identifier is not a hostname, a two-label name or one with a hyphen still is");
  for (const known of ["socket.io", "medium.com", "gmail.com", "wa.me"]) assert.ok(isAllowedHost(known), known);
});

test("a lock file is checked for registry sources and listed names, not for the funding and author links it carries", async () => {
  const funding = host("https://open", "collective", ".com/x");
  const registry = host("https://pkgs.", "client-site", ".com/npm/a-1.0.0.tgz");
  const name = ["zq", "locked", "name"].join("-");
  const lock = [`{"funding": {"url": "${funding}"}}`, `{"resolved": "${registry}"}`, `{"name": "${name}"}`].join("\n");
  const found = await scan({ "package-lock.json": lock, "src/a.ts": `const u = "${funding}";\n` }, list({ term: name, kind: "repo", mode: "substring" }));
  assert.deepEqual(found.map((f) => [f.rule, f.file, f.line]), [["brand.hostname", "package-lock.json", 2], ["brand.repo-name", "package-lock.json", 3], ["brand.hostname", "src/a.ts", 1]]);
});

test("a public IP address and a chat id are findings, private ranges and placeholders are not", async () => {
  const pub = ["52", "14", "201", "7"].join(".");
  const chat = ["-100", "1234567", "890"].join("");
  const real = ["-100", "5512340", "987"].join("");
  const found = await scan({
    "src/a.ts": `const ip = "${pub}";\nconst c = { chat_id: "${real}" };\nconst d = "${real}";\n`,
    "src/b.ts": `const a = "10.0.0.5";\nconst b = "192.168.1.20";\nconst c = "127.0.0.1";\nconst d = "203.0.113.9";\nconst e = { chat_id: "-1001111111111" };\nconst f = "${chat}";\n`,
  });
  assert.deepEqual(found.map((f) => [f.rule, f.file, f.line]), [["brand.ip-address", "src/a.ts", 1], ["brand.chat-id", "src/a.ts", 2], ["brand.chat-id", "src/a.ts", 3]]);
});

test("a reference to the survey or its reports is a finding anywhere but provenance", async () => {
  const path = ["docs", "portfolio", "x"].join("/");
  const found = await scan({ "src/a.ts": `// see ${path}\n`, "docs/note.md": `see the ${["secrets", "report"].join("-")}\n`, "PROVENANCE.md": `// see ${path}\n` });
  assert.deepEqual(found.map((f) => [f.rule, f.file]), [["brand.provenance-ref", "PROVENANCE.md"], ["brand.provenance-ref", "docs/note.md"], ["brand.provenance-ref", "src/a.ts"]]);
});

test("denylist modes: substring, whole-token, case-sensitive token and reference-only", async () => {
  const mk = (term, mode, kind = "repo") => ({ term, kind, mode });
  const deny = list(mk("zq-long-name", "substring"), mk("zqx", "token"), mk("QZ", "token-cs"), mk("gizmo", "ref"));
  const lines = [
    "// zq-long-name-v2 here",
    "// a zqx b and ZQX-app",
    "// the zqxylophone and azqxb",
    "// QZ team",
    "// qz is a word, so is Qzx",
    "// import gizmo/client",
    "// a gizmo is a thing",
    "// @gizmo handle",
  ];
  const found = await scan({ "src/a.ts": lines.join("\n") }, deny);
  assert.deepEqual(found.map((f) => f.line), [1, 2, 4, 6, 8]);
  assert.ok(found.every((f) => f.rule === "brand.repo-name"));
});

test("a skip template exempts field-like uses of a name, other uses still fail", async () => {
  const name = ["zq", "field"].join("");
  const deny = list({ term: name, kind: "repo", mode: "token", skip: [`["']?${name}["']?\\s*:`, `\\.${name}\\b`] });
  const found = await scan({ "src/a.ts": [`const a = { ${name}: 1 };`, `const b = x.${name};`, `// built from ${name}`].join("\n") }, deny);
  assert.deepEqual(found.map((f) => f.line), [3]);
});

test("each term kind has its own rule id", async () => {
  const deny = list(...["repo", "product", "client", "city", "hostname", "person", "identifier"].map((kind) => ({ term: `zq-${kind}-term`, kind, mode: "substring" })));
  const text = ["repo", "product", "client", "city", "hostname", "person", "identifier"].map((kind) => `// zq-${kind}-term`).join("\n");
  assert.deepEqual(rules(await scan({ "src/a.ts": text }, deny)), ["brand.repo-name", "brand.product-name", "brand.client-name", "brand.city-name", "brand.listed-hostname", "brand.person-name", "brand.identifier"]);
});

test("a malformed denylist is a static usage error; the term regex source escapes metacharacters", () => {
  for (const bad of [null, {}, { version: 2, terms: [] }, list({ term: "x", kind: "repo", mode: "substring" }), list({ term: "zz-ok", kind: "nope", mode: "substring" }), list({ term: "zz-ok", kind: "repo", mode: "regex" }), list({ term: "zz-ok", kind: "repo", mode: "token", skip: [1] })]) {
    assert.throws(() => loadDenylist(bad), /denylist/);
  }
  const { src, flags } = termSource("substring", ["a.b", "c(d"]);
  assert.ok(new RegExp(src, flags).test("xa.by") && !new RegExp(src, flags).test("axb"));
});

test("brand.denylist-missing: an absent denylist is an error when required and a warning otherwise; false opts out", async () => {
  const missing = async (opts) => (await scan({ "src/a.ts": "export const a = 1;\n" }, null, opts)).map((f) => [f.rule, f.severity]);
  assert.deepEqual(await missing({ requireDenylist: true }), [["brand.denylist-missing", "error"]]);
  assert.deepEqual(await missing({}), [["brand.denylist-missing", "warning"]]);
  assert.deepEqual(await scan({ "src/a.ts": "export const a = 1;\n" }, false, { requireDenylist: true }), [], "an explicit opt-out is silent");
  const r = await withTree({ "src/a.ts": "export const a = 1;\n" }, (root) => cli([root, "--scanners", "brand", "--require-denylist", "--denylist", join(root, "nope.json")]));
  assert.equal(r.code, 2, "a named denylist that cannot be read is a usage error, never a silent pass");
});

const git = (cwd, ...args) => spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8" });
const hasGit = spawnSync("git", ["--version"]).status === 0;

test("[INV-guard-scanners-14] a denylist that git would commit is a finding, one that is ignored is not", { skip: !hasGit && "git is not available" }, async () => {
  const body = JSON.stringify(list({ term: "zq-never-seen", kind: "repo", mode: "substring" }));
  const run = (root) => runScanners([brandScanner], { root, denylist: false }).findings.filter((f) => f.rule === "brand.denylist-committed");
  const untracked = tree({ "a.mjs": "export {};\n", "denylist.json": body, "denylist.extra.txt": "client:zq-x\n" });
  const ignored = tree({ "a.mjs": "export {};\n", "denylist.json": body, ".gitignore": "denylist.json\ndenylist.extra.txt\n", "denylist.extra.txt": "x\n" });
  const tracked = tree({ "a.mjs": "export {};\n", "denylist.json": body, ".gitignore": "denylist.json\n" });
  const plain = tree({ "a.mjs": "export {};\n", "denylist.json": body });
  const plainIgnored = tree({ "a.mjs": "export {};\n", "denylist.json": body, ".gitignore": "denylist.json\n" });
  try {
    for (const r of [untracked, ignored, tracked]) git(r, "init", "-q");
    git(tracked, "add", "-f", "denylist.json");
    assert.deepEqual(run(untracked).map((f) => f.file), ["denylist.extra.txt", "denylist.json"], "untracked and not ignored would be committed");
    assert.deepEqual(run(ignored), [], "ignored files are fine");
    assert.deepEqual(run(tracked).map((f) => f.file), ["denylist.json"], "tracked even though ignored");
    assert.deepEqual(run(plain).map((f) => f.file), ["denylist.json"], "without git and without an ignore entry it would be committed");
    assert.deepEqual(run(plainIgnored), [], "without git the .gitignore is parsed");
    const copy = scanBrandCopy(ignored);
    assert.deepEqual(copy.map((f) => f.rule), ["brand.denylist-committed", "brand.denylist-committed"], "in a copy set a denylist is never allowed");
  } finally { [untracked, ignored, tracked, plain, plainIgnored].forEach(drop); }
});

function scanBrandCopy(root) {
  return runScanners([brandScanner], { root, denylist: false, copySet: true }).findings;
}

test("a denylist file is never scanned for the terms it lists", async () => {
  const term = ["zq", "listed", "name"].join("-");
  const root = tree({ "src/a.ts": "export const a = 1;\n", ".gitignore": "denylist.json\n" });
  try {
    writeFileSync(join(root, "denylist.json"), JSON.stringify(list({ term, kind: "repo", mode: "substring" })));
    assert.deepEqual(runScanners([brandScanner], { root, denylist: join(root, "denylist.json") }).findings, []);
  } finally { drop(root); }
});

test("[INV-guard-scanners-29] a listed name or a real hostname used as a file or directory name in a copy set is a finding that never echoes it", async () => {
  const repo = ["zq", "sample", "repo"].join("-");
  const deny = list({ term: repo, kind: "repo", mode: "substring" }, { term: "Quuxly", kind: "product", mode: "token" });
  const site = host("client-site", ".com");
  const files = {
    "src/index.ts": "export const a = 1;\n",
    [`src/${repo}/index.ts`]: "export const b = 1;\n",
    [`src/${repo}-adapter.ts`]: "export const c = 1;\n",
    "docs/quuxly-notes.md": "notes\n",
    [`config/${site}.json`]: "{}\n",
    [`hosts/${site}/a.txt`]: "x\n",
    [`bin/${repo}`]: "x\n",
  };
  await withTree(files, async (root) => {
    const r = scanCopySet(root, { denylist: deny });
    assert.equal(r.ok, false);
    assert.deepEqual(r.findings.map((f) => [f.rule, f.file, f.line]), [
      ["brand.repo-name", `bin/${repo}`, 0],
      ["brand.hostname", `config/${site}.json`, 0],
      ["brand.product-name", "docs/quuxly-notes.md", 0],
      ["brand.hostname", `hosts/${site}/a.txt`, 0],
      ["brand.repo-name", `src/${repo}-adapter.ts`, 0],
      ["brand.repo-name", `src/${repo}/index.ts`, 0],
    ]);
    for (const f of r.findings) assert.ok(!f.message.includes(repo) && !f.message.toLowerCase().includes("quuxly") && !f.message.includes(site), "the message is static");
    const holder = tree({ "list.json": JSON.stringify(deny) });
    try {
      const run = await cli([root, "--copy-set", "--denylist", join(holder, "list.json")]);
      assert.equal(run.code, 1, "the documented copy-set command fails on a name in a path");
      assert.equal(run.stdout.split("\n").filter((l) => l.includes(":0  brand.")).length, 6);
    } finally { drop(holder); }
  });
  const clean = { "src/index.ts": "export const a = 1;\n", "src/example.com.ts": "x\n", "README.md": "x\n", "next.config.mjs": "x\n", "src/api.example.com/a.ts": "x\n" };
  assert.deepEqual((await withTree(clean, (root) => scanCopySet(root, { denylist: deny }))).findings, [], "reserved hosts and ordinary file names are clean");
  assert.deepEqual((await withTree({ [`src/${repo}/index.ts`]: "x\n" }, (root) => runScanners([brandScanner], { root, denylist: deny }))).findings, [], "a tree scan checks content only: paths are a copy-set rule");
});
