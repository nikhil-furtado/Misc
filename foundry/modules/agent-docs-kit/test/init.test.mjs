import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync, symlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { init, loadIndex, packRows, render, STAMP_FILE } from "../bin/init.mjs";
import { run as runHook } from "../bin/stop-hook.mjs";
import { absolutePathLines, blanketLines, credentialLines, main, sha256 } from "../bin/_lib.mjs";
import { checkRulesFile } from "../bin/check-rules-file.mjs";
import { lintProtocol } from "../bin/protocol-lint.mjs";
import { checkArchitecture } from "../bin/check-architecture-doc.mjs";
import { checkSettings, verifyLock } from "../bin/skills-verify-lock.mjs";
import { filesOf } from "../bin/_skills.mjs";
import { KIT, localPath, node, read, sink, stamped, tempDir, write } from "./helpers.mjs";

const lints = (dir) => [...checkRulesFile(dir), ...lintProtocol(dir), ...checkArchitecture(dir), ...verifyLock(dir), ...checkSettings(dir)].filter((f) => f.severity !== "warning");
const allFiles = (dir) => Object.fromEntries(filesOf(dir).map((f) => [f, readFileSync(join(dir, f), "utf8")]));

test("smoke: stamp with the money and tenancy packs, then every lint exits 0", (t) => {
  const dir = tempDir(t);
  const r = node("init.mjs", ["--name", "Sample app", "--packs", "money,tenancy", "--dir", dir]);
  assert.equal(r.status, 0, r.stderr);
  for (const s of ["check-rules-file.mjs", "protocol-lint.mjs", "check-architecture-doc.mjs", "skills-verify-lock.mjs"]) {
    const v = spawnSync(process.execPath, [join(dir, "tools", "agent-docs", s)], { cwd: dir, encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: dir } });
    assert.equal(v.status, 0, `${s}: ${v.stdout}${v.stderr}`);
  }
  assert.match(read(dir, "CLAUDE.md"), /\| P-MONEY-1 \|/);
  assert.match(read(dir, "docs/ARCHITECTURE.md"), /INV-TENANCY-1/);
});

test("smoke: the full profile with every pack and a trailer lints clean", (t) => {
  const packs = Object.keys(loadIndex().packs);
  const dir = stamped(t, { profile: "full", packs, trailer: "Reviewed-in: T-12" });
  assert.deepEqual(lints(dir), []);
  assert.match(read(dir, "CLAUDE.md"), /Commit messages end with: Reviewed-in: T-12/);
});

test("[INV-agent-docs-kit-25] init is idempotent, never overwrites an existing file, and --dry-run writes nothing", (t) => {
  const dry = tempDir(t);
  const planned = init(dry, { name: "Sample app", dryRun: true });
  assert.ok(planned.every((a) => a.action === "create"));
  assert.deepEqual(readdirSync(dry), []);
  const dir = tempDir(t);
  write(dir, "CLAUDE.md", "# My own rules\n");
  write(dir, ".gitignore", "node_modules/\n");
  init(dir, { name: "Sample app" });
  assert.ok(read(dir, "CLAUDE.md").startsWith("# My own rules\n\n<!-- agent-docs:begin -->\n## Read first\n"), "an existing rules file is kept; the kit's sections are appended in a block");
  assert.deepEqual(checkRulesFile(dir), []);
  assert.match(read(dir, ".gitignore"), /^node_modules\/\n/);
  const first = allFiles(dir);
  const again = init(dir, { name: "Sample app" });
  assert.ok(again.every((a) => ["unchanged", "keep"].includes(a.action)), JSON.stringify(again));
  assert.deepEqual(allFiles(dir), first);
});

test("init refuses a machine-local path in a parameter, a settings file that is not JSON, and a target behind a symbolic link", (t) => {
  assert.throws(() => init(tempDir(t), { name: `App in ${localPath("work")}` }), /machine-local path/);
  assert.throws(() => init(tempDir(t), { name: "Sample app", verifyCommand: `node ${localPath("x.mjs")}` }), /machine-local path/);
  const bad = tempDir(t);
  write(bad, ".claude/settings.json", "{ nope\n");
  const r = node("init.mjs", ["--name", "Sample app", "--dir", bad]);
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /not valid JSON/);
  assert.doesNotMatch(r.stderr, /\n\s+at /, "one line, no stack trace");
  assert.deepEqual(readdirSync(bad), [".claude"], "nothing else was written");
  const outside = tempDir(t);
  const linked = tempDir(t);
  symlinkSync(outside, join(linked, ".claude"));
  assert.throws(() => init(linked, { name: "Sample app" }), /symbolic link/);
  assert.deepEqual(readdirSync(outside), [], "nothing is written through the link");
});

test("a re-run updates a stamped check that still matches its recorded hash and keeps one that was edited", (t) => {
  const dir = stamped(t);
  const rel = "tools/agent-docs/_lib.mjs";
  const kit = read(dir, rel);
  const old = `// an older kit version\n${kit}`;
  write(dir, rel, old);
  const record = JSON.parse(read(dir, STAMP_FILE));
  record.files[rel] = sha256(old);
  write(dir, STAMP_FILE, `${JSON.stringify(record, null, 2)}\n`);
  const actions = init(dir, { name: "Sample app" });
  assert.deepEqual(actions.filter((a) => a.action === "update").map((a) => a.to), [rel]);
  assert.equal(read(dir, rel), kit, "the pristine copy now matches the kit");
  write(dir, rel, `${kit}// a local edit\n`);
  const kept = init(dir, { name: "Sample app" }).find((a) => a.to === rel);
  assert.deepEqual([kept.action, kept.edited], ["keep", true]);
  assert.match(read(dir, rel), /a local edit/, "an edited copy is never overwritten");
});

test("--force-pointer rewrites the generated AGENTS.md and nothing else", (t) => {
  const dir = stamped(t);
  write(dir, "AGENTS.md", "stale\n");
  write(dir, "CLAUDE.md", `${read(dir, "CLAUDE.md")}\nlocal note\n`);
  const actions = init(dir, { name: "Sample app", forcePointer: true });
  assert.deepEqual(actions.filter((a) => a.action === "rewrite").map((a) => a.to), ["AGENTS.md"]);
  assert.match(read(dir, "CLAUDE.md"), /local note/);
  assert.deepEqual(checkRulesFile(dir), []);
});

test("[INV-agent-docs-kit-26] snapshot: the stamped CLAUDE.md has no absolute path, secret shape, blanket grant or unasked trailer", (t) => {
  const dir = stamped(t, { packs: ["money", "tenancy"] });
  const text = read(dir, "CLAUDE.md");
  assert.equal(text, readFileSync(join(KIT, "test", "snapshots", "CLAUDE.md"), "utf8"));
  assert.deepEqual(absolutePathLines(text), []);
  assert.deepEqual(credentialLines(text), []);
  assert.deepEqual(blanketLines(text), []);
  assert.doesNotMatch(text, /Co-Authored-By|Commit messages end with|https?:\/\//i);
  assert.throws(() => init(tempDir(t), { name: "Sample app", trailer: "line\nCo-Authored-By: x" }), /one line/);
});

/** The Foundry checkout this kit sits in, if any: FOUNDRY_HOME or an ancestor holding tools/gates. */
function foundryHome() {
  const env = process.env.FOUNDRY_HOME;
  if (env && existsSync(join(env, "tools", "gates", "arch-rules.json"))) return env;
  for (let d = KIT; d !== dirname(d); d = dirname(d)) if (existsSync(join(d, "tools", "gates", "arch-rules.json"))) return d;
  return null;
}

test("[INV-agent-docs-kit-27] every pack names its enforcement: manual, or a rule id the gates know", (t) => {
  const index = loadIndex();
  const home = foundryHome();
  const known = new Set(["manual"]);
  if (home) {
    for (const k of Object.keys(JSON.parse(readFileSync(join(home, "tools", "gates", "arch-rules.json"), "utf8")))) known.add(k);
    for (const f of readdirSync(join(home, "tools", "gates", "checks"))) if (/^C\d\d\.mjs$/.test(f)) known.add(f.slice(0, 3));
  } else t.diagnostic("no Foundry checkout found: only the shape of each line is checked");
  for (const [pack, rel] of Object.entries(index.packs)) {
    const text = readFileSync(join(KIT, rel), "utf8");
    const m = text.match(/^Enforced by:\s*(\S+)\s*$/m);
    assert.ok(m, `${pack}: no Enforced by line`);
    if (home) assert.ok(known.has(m[1]) || known.has(m[1].split(".")[0]), `${pack}: ${m[1]} is not manual or a known rule id`);
    else assert.match(m[1], /^(manual|C\d\d(\.[\w-]+)*|[a-zA-Z]+)$/);
    assert.ok(packRows(text, "Rule").length > 0 && packRows(text, "Invariant").length > 0, `${pack}: rows`);
  }
});

test("[INV-agent-docs-kit-28] the stop hook runs only the fast subset, blocks on findings and cannot loop", (t) => {
  const dir = stamped(t);
  const fake = tempDir(t);
  write(fake, "bin/foundry.mjs", `import { writeFileSync } from "node:fs";\nwriteFileSync(${JSON.stringify(join(fake, "argv.json"))}, JSON.stringify(process.argv.slice(2)));\n`);
  const hook = join(dir, "tools", "agent-docs", "stop-hook.mjs");
  const runHook = (input, extra = {}) => spawnSync(process.execPath, [hook], { cwd: tempDir(t), input: JSON.stringify(input), encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: dir, FOUNDRY_HOME: "", ...extra } });
  const clean = runHook({});
  assert.equal(clean.status, 0, clean.stderr);
  assert.match(clean.stderr, /FOUNDRY_HOME is not set/);
  assert.equal(runHook({}, { FOUNDRY_HOME: fake }).status, 0);
  assert.deepEqual(JSON.parse(readFileSync(join(fake, "argv.json"), "utf8")), ["verify", "--app", "--fast"]);
  write(dir, "AGENTS.md", "drifted\n");
  const blocked = runHook({ stop_hook_active: false });
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, /rules\.pointer-drift/);
  assert.equal(runHook({ stop_hook_active: true }).status, 1, "already continuing because of the hook: shown, not blocking");
});

test("an unexpected error in a script prints one line and exits 1, never a stack trace", async () => {
  const saved = process.exitCode;
  const original = process.stderr.write;
  let text = "";
  process.stderr.write = (chunk) => { text += chunk; return true; };
  try {
    await main(() => { throw new Error("boom\n    at somewhere"); }, []);
  } finally {
    process.stderr.write = original;
  }
  const code = process.exitCode;
  process.exitCode = saved;
  assert.equal(code, 1);
  assert.equal(text, "error: boom\n");
});

test("[INV-agent-docs-kit-37] the stop hook fails closed: a check that throws blocks the stop instead of ending the turn", async (t) => {
  const boom = () => { throw new Error("check crashed"); };
  const err = sink();
  assert.equal(await runHook([], {}, err, boom), 2);
  assert.match(err.text, /could not run \(check crashed\)/);
  assert.equal(await runHook([], { stop_hook_active: true }, sink(), boom), 1);
  const dir = stamped(t);
  write(dir, ".claude/skills", "a file where the skills directory belongs\n");
  const r = spawnSync(process.execPath, [join(dir, "tools", "agent-docs", "stop-hook.mjs")], { cwd: tempDir(t), input: "{}", encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: dir, FOUNDRY_HOME: "" } });
  assert.equal(r.status, 2, r.stderr);
  assert.doesNotMatch(r.stderr, /\n\s+at /, "a finding, not a stack trace");
});

test("[INV-agent-docs-kit-29] a template placeholder with no value fails the stamp instead of shipping braces", (t) => {
  assert.throws(() => render("Hello {{nope}}\n", { project_name: "x" }), /\{\{nope\}\} has no value/);
  assert.equal(render("a\nTrailer: {{t}}\nb", { t: "" }), "a\nb");
  const kit = tempDir(t);
  write(kit, "templates/index.json", JSON.stringify({ schema: 1, packs: {}, stamp: [{ from: "templates/x.md", to: "x.md" }] }));
  write(kit, "templates/x.md", "# {{project_name}} {{missing}}\n");
  const dir = tempDir(t);
  assert.throws(() => init(dir, { name: "Sample app", kit }), /\{\{missing\}\}/);
  assert.deepEqual(readdirSync(dir), [], "nothing is written when the plan fails");
  const r = node("init.mjs", ["--name", "Sample app", "--packs", "nope", "--dir", dir]);
  assert.equal(r.status, 2);
});

/** Known third-party skill hashes (bare sha256 hex), a fixture of values seen in pinned and vendored skill packs. */
const THIRD_PARTY = JSON.parse(readFileSync(join(KIT, "test", "fixtures", "third-party-skill-hashes.json"), "utf8")).sha256;

/** Files under root whose bare sha256 is in the given list. */
const matchingHashes = (root, hashes, skip = () => false) => {
  const known = new Set(hashes);
  return filesOf(root).filter((f) => !skip(f) && known.has(sha256(readFileSync(join(root, f)))));
};
const notShipped = (f) => f.startsWith("node_modules/") || f.startsWith(".verify/") || f === "test/fixtures/third-party-skill-hashes.json";

test("[INV-agent-docs-kit-30] the kit ships no third-party skill and nothing matching a known third-party skill hash", () => {
  assert.ok(THIRD_PARTY.length >= 10 && THIRD_PARTY.every((h) => /^[0-9a-f]{64}$/.test(h)), "the fixture lists bare sha256 values");
  const files = filesOf(KIT).filter((f) => !notShipped(f));
  for (const f of files) {
    assert.notEqual(f.split("/").pop(), "SKILL.md", `${f} is a skill file`);
    if (f.endsWith(".md")) assert.doesNotMatch(readFileSync(join(KIT, f), "utf8"), /^---\r?\n(?:[^\n]*\n)*?(?:name|description):/, `${f} carries skill front matter`);
  }
  assert.deepEqual(matchingHashes(KIT, THIRD_PARTY, notShipped), []);
});

test("probe: the hash scan finds a planted file whose sha256 is on the third-party list", (t) => {
  const root = tempDir(t);
  write(root, "docs/notes.md", "ours\n");
  write(root, "vendor/skill-copy.md", "a copied third-party skill body\n");
  const planted = sha256(readFileSync(join(root, "vendor/skill-copy.md")));
  assert.deepEqual(matchingHashes(root, THIRD_PARTY), []);
  assert.deepEqual(matchingHashes(root, [...THIRD_PARTY, planted]), ["vendor/skill-copy.md"]);
});

test("every script parses (node --check)", () => {
  const scripts = filesOf(KIT).filter((f) => f.endsWith(".mjs") && !f.startsWith("node_modules/"));
  assert.ok(scripts.length >= 13);
  for (const f of scripts) {
    const r = spawnSync(process.execPath, ["--check", join(KIT, f)], { encoding: "utf8" });
    assert.equal(r.status, 0, `${f}: ${r.stderr}`);
  }
  for (const s of loadIndex().stamp.filter((x) => x.mode === "copy")) assert.ok(statSync(join(KIT, s.from)).isFile(), s.from);
});
