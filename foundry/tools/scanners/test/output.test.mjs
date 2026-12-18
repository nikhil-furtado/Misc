// Output discipline: findings are rule, file, line (plus the rule's static message and severity) and nothing from
// the scanned file ever reaches stdout, stderr, the JSON report or the API result.
import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { BUILTINS } from "../selftest.mjs";
import { formatText, runScanners } from "../lib.mjs";
import { secretsScanner } from "../secrets.mjs";
import { piiScanner } from "../pii.mjs";
import { brandScanner, loadDenylist } from "../brand.mjs";
import { failopenScanner } from "../failopen.mjs";
import { hygieneScanner, scanCopySet } from "../copy-set.mjs";
import { main } from "../guard.mjs";
import { cli, cliProcess, drop, seg, tree, withTree, fakeValue } from "./helpers.mjs";

const SCANNERS = [secretsScanner, piiScanner, brandScanner, failopenScanner, hygieneScanner];
const ALL_DEFS = BUILTINS.flatMap((b) => b.defs);
const CATALOGUE = ALL_DEFS.map((d) => `${d.message} Fix: ${d.hint}`);
const CATALOGUE_TEXT = CATALOGUE.join("\n");

/** Plant every flag fixture of every built-in rule in its own file; returns the tree files and the denylist terms. */
function plantEverything() {
  const files = {};
  const terms = [];
  const planted = [];
  let n = 0;
  for (const def of ALL_DEFS) {
    const st = def.selfTest;
    if (!st || st.external) continue;
    for (const t of st.denylist ?? []) terms.push({ ...t, term: seg(t.term) });
    for (const f of st.flag) {
      const text = seg(f);
      if (!text) continue;
      files[`d${n++}/${st.file ?? "src/fixture.ts"}`] = `${text}\n`;
      planted.push(text);
    }
  }
  return { files, terms: [...new Map(terms.map((t) => [t.term, t])).values()], planted };
}

/** Distinctive pieces of the planted text: whitespace and quote delimited runs of 8 or more characters that the static messages do not contain. */
function distinctive(planted) {
  const out = new Set();
  for (const text of planted) {
    if (text.length >= 8 && !CATALOGUE_TEXT.includes(text)) out.add(text);
    for (const piece of text.split(/[\s"'`,;()[\]{}<>]+/)) if (piece.length >= 8 && !CATALOGUE_TEXT.includes(piece)) out.add(piece);
  }
  return [...out];
}

test("[INV-guard-scanners-1] a finding carries rule, file, line and a static message, never the matched text", async () => {
  const { files, terms, planted } = plantEverything();
  assert.ok(planted.length > 40, "every rule's flag fixture is planted");
  const root = tree(files);
  const denyFile = tree({ "deny.json": JSON.stringify({ version: 1, terms }) }, "guard-deny-");
  try {
    const api = runScanners(SCANNERS, { root, denylist: { version: 1, terms } });
    assert.ok(api.findings.length >= ALL_DEFS.filter((d) => d.selfTest && !d.selfTest.external).length / 2, "the planted tree produces findings");
    for (const f of api.findings) {
      assert.deepEqual(Object.keys(f).sort(), ["file", "line", "message", "rule", "severity"]);
      assert.ok(CATALOGUE.includes(f.message) || /^The scan|^A (?:text file|symbolic|file or)/.test(f.message), `message of ${f.rule} comes from the catalogue`);
    }
    const apiText = `${JSON.stringify(api)}\n${formatText(api.findings)}`;
    const viaCli = await cli([root, "--denylist", join(denyFile, "deny.json"), "--json"]);
    const viaCliText = await cli([root, "--denylist", join(denyFile, "deny.json")]);
    const viaProcess = cliProcess([root, "--denylist", join(denyFile, "deny.json"), "--json"]);
    const viaCopySet = scanCopySet(root, { denylist: { version: 1, terms } });
    assert.equal(viaCli.code, 1);
    assert.equal(viaProcess.code, 1);
    const everything = [apiText, viaCli.stdout, viaCli.stderr, viaCliText.stdout, viaCliText.stderr, viaProcess.stdout, viaProcess.stderr, JSON.stringify(viaCopySet)];
    for (const piece of distinctive(planted)) for (const out of everything) assert.ok(!out.includes(piece), "a planted value reached the output");
    const report = JSON.parse(viaProcess.stdout);
    assert.deepEqual(Object.keys(report).sort(), ["findings", "ok", "summary"]);
    for (const f of report.findings) assert.deepEqual(Object.keys(f).sort(), ["file", "line", "message", "rule", "severity"]);
  } finally {
    drop(root);
    drop(denyFile);
  }
});

test("[INV-guard-scanners-2] neither a denylist term nor a rule's pattern appears in any output", async () => {
  const term = ["zq", "unique", "marker", "name"].join("-");
  const deny = { version: 1, terms: [{ term, kind: "client", mode: "substring" }] };
  await withTree({ "src/a.ts": `// see ${term} here\n` }, async (root) => {
    const api = runScanners([brandScanner], { root, denylist: deny });
    assert.deepEqual(api.findings.map((f) => f.rule), ["brand.client-name"]);
    assert.equal(api.findings[0].line, 1);
    assert.ok(!JSON.stringify(api).includes(term));
    const out = await withTree({ "deny.json": JSON.stringify(deny) }, (d) => cli([root, "--denylist", join(d, "deny.json"), "--json"]));
    assert.ok(!out.stdout.includes(term) && !out.stderr.includes(term));
  });
  const sources = [...ALL_DEFS.filter((d) => d.regex).map((d) => d.regex)].filter((r) => r.length >= 12);
  const { files } = plantEverything();
  const root = tree(files);
  try {
    const out = JSON.stringify(runScanners(SCANNERS, { root, denylist: false }));
    for (const re of sources) assert.ok(!out.includes(re), "a rule's pattern text reached the output");
  } finally { drop(root); }
});

test("[INV-guard-scanners-3] errors about malformed input are static and never echo the file", async () => {
  const marker = ["Zq", "Marker", "Value", "Not", "Echoed"].join("");
  const needle = marker.slice(0, 6); // a JSON.parse message quotes only a few characters around the error
  await withTree({ "deny.json": `{"version": 1, "terms": ${marker}`, "bad.json": `{"allow": "${marker}"}`, "src/a.ts": "const a = 1;\n" }, async (root) => {
    for (const args of [["--denylist", join(root, "deny.json")], ["--config", join(root, "bad.json")]]) {
      const r = await cli([join(root, "src"), ...args]);
      assert.equal(r.code, 2, "a malformed config is a usage error");
      assert.ok(r.stderr.length > 0);
      assert.ok(!r.stderr.includes(needle) && !r.stdout.includes(needle), "the error echoes the file content");
    }
    assert.throws(() => loadDenylist(join(root, "deny.json")), (e) => !String(e.message).includes(needle));
    const quoted = tree({ "d.json": `{"version": 1, "terms": [{"term": "${marker}", "kind": "nope", "mode": "substring"}]}` }, "guard-q-");
    try { assert.throws(() => loadDenylist(join(quoted, "d.json")), (e) => !String(e.message).includes(needle)); } finally { drop(quoted); }
  });
  // An unexpected failure (not a ScannerError) is reported with static text only, never its own message.
  let stderr = "";
  const code = await main(["--help"], { write: () => { throw new Error(marker); } }, { write: (t) => { stderr += t; } });
  assert.equal(code, 2);
  assert.match(stderr, /unexpected failure/);
  assert.ok(!stderr.includes(needle), "an unexpected error's message is never printed");
});

test("[INV-guard-scanners-25] a 1 MB single-line file and a file of many hits scan in bounded time", async () => {
  let s = 7;
  const next = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const A = Array.from({ length: 62 }, (_, i) => String.fromCharCode(i < 26 ? 65 + i : i < 52 ? 71 + i : i - 4)).join("");
  const blob = Array.from({ length: 1_000_000 }, () => A[Math.floor(next() * 62)]).join("");
  const deny = { version: 1, terms: [{ term: ["zq", "sample", "repo"].join("-"), kind: "repo", mode: "substring" }] };
  const timed = (text, budget, label, name = "src/a.ts") => withTree({ [name]: text }, (root) => {
    const t0 = performance.now();
    const r = scanCopySet(root, { denylist: deny });
    const ms = performance.now() - t0;
    assert.ok(ms < budget, `${label}: ${Math.round(ms)} ms, budget ${budget} ms`);
    return r;
  });
  await timed(`export const b = ${blob};\n`, 2000, "a 1 MB identifier");
  await timed(`export const b = "${blob}";\n`, 2000, "a 1 MB string");
  await timed(`x${".a".repeat(500_000)}\n`, 2000, "a 1 MB dotted chain");
  await timed("catch(".repeat(160_000), 2000, "an unclosed catch repeated");
  await timed("otp".repeat(330_000), 2000, "a repeated code word");
  // Context and credential-name words repeated over one line: a context is two bounded searches, a name is bounded.
  const mb = (unit) => unit.repeat(Math.ceil(1_000_000 / unit.length));
  await timed(mb("token "), 2000, "a 1 MB line of 'token '");
  await timed(mb("Bearer "), 2000, "a 1 MB line of 'Bearer '");
  await timed(mb("token"), 2000, "a 1 MB run of 'token'");
  await timed(mb("render authorization railway "), 2000, "provider and credential words alternating");
  await timed(mb("=/["), 2000, "a 1 MB line of unclosed regex classes");
  await timed(`const isProduction = process.env.APP_ENV === "production";\n${mb('x = isProduction || process.env.NODE_ENV === "production"; ')}\n`, 2000, "NODE_ENV checks next to isProduction on one line");
  await timed(`const isProduction = process.env.APP_ENV === "production";\n${'x = isProduction && process.env.NODE_ENV === "test";\n'.repeat(18_000)}`, 2000, "18,000 NODE_ENV checks next to isProduction");
  // SQL rows are counted per statement in one forward pass, with no ';' anywhere.
  await timed(mb("insert into t (email) values (1)\n"), 2000, "1 MB of personal INSERTs with no semicolon", "db/a.sql");
  await timed(mb("insert into t (id) values (1), (2)\n"), 2000, "1 MB of other INSERTs with no semicolon", "db/a.sql");
  // The comment lexer: forks that merge, forks that diverge, deep templates, f-string fields and unclosed comments.
  for (const unit of ["(a)/x/.y; ", "(a) /`/.x; ", "`${", ")/", "/*", "x /* a\n", "'\"", "y = (c) / d / e; z = `q` + (f) /g/.h;\n"]) await timed(mb(unit), 2000, `a 1 MB run of ${JSON.stringify(unit)}`);
  for (const unit of ['f"{', 'f"{a:{b}}" ', "'''a", "x = f'{o[\"#\"]}' # c\n"]) await timed(mb(unit), 2000, `a 1 MB run of ${JSON.stringify(unit)} in Python`, "src/a.py");
  const many = await timed("export const x = Math.random();\n".repeat(60_000), 8000, "60,000 hits in 1.9 MB");
  assert.equal(many.findings.length, 60_000);
  assert.equal(many.findings.at(-1).line, 60_000, "line numbers stay exact");
});

test("a secret that straddles a 20,000-character chunk boundary of a long line is found", async () => {
  const key = ["AKIA", "Q3EGZ7XKW2", "PLM4N5"].join("");
  for (const at of [19_990, 19_744 + 10, 39_480]) {
    const line = `${"x ".repeat(at / 2)}${key}${" y".repeat(15_000)}\n`;
    const r = await withTree({ "src/a.txt": line }, (root) => runScanners([secretsScanner], { root }));
    assert.deepEqual(r.findings.map((f) => f.rule), ["secret.aws-access-key"], `key at offset ${at}`);
  }
  // A 469-character token: longer than a small overlap, so it is only found if chunks overlap by more than it.
  const jwt = ["eyJ", "A".repeat(197), ".", "eyJ", "B".repeat(197), ".", "C".repeat(67)].join("");
  assert.equal(jwt.length, 469);
  for (const at of [100, 19_700, 19_900, 35_800]) {
    const line = `${"x ".repeat(at / 2)}${jwt}${" y".repeat(15_000)}\n`;
    const r = await withTree({ "src/a.txt": line }, (root) => runScanners([secretsScanner], { root }));
    assert.deepEqual(r.findings.map((f) => f.rule), ["secret.jwt"], `token at offset ${at}`);
  }
});

test("a finding line number is exact and the secret value is not in the report of a planted generic assignment", async () => {
  const value = fakeValue(7);
  const text = `const ok = 1;\n\nconst config = { apiKey: '${value}' };\n`;
  await withTree({ "src/config.ts": text }, async (root) => {
    const r = await cli([root, "--json"]);
    const report = JSON.parse(r.stdout);
    assert.deepEqual(report.findings.map((f) => [f.rule, f.file, f.line]), [["secret.generic-assignment", "src/config.ts", 3]]);
    assert.ok(!r.stdout.includes(value) && !r.stderr.includes(value));
  });
});
