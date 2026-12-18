// Edge cases of the security-relevant helpers: every branch a malformed input, an unusual licence or a CLI flag takes.
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { args, gitShow, main, markerBlocks, projectDir, UsageError } from "../bin/_lib.mjs";
import { buildImage, classifyLicence, entryProblems, filesOf, mergeSettings, readLock, serialiseLock, withIgnoreLines } from "../bin/_skills.mjs";
import { lintProtocol, run as runProtocol } from "../bin/protocol-lint.mjs";
import { checkSettings, classifyAllow, run as runVerify, verifyLock } from "../bin/skills-verify-lock.mjs";
import { CHECKS, fastChecks, hookInput, loadChecks, run as runHook } from "../bin/stop-hook.mjs";
import { git, KIT, MIT_TEXT, node, read, sink, stamped, tempDir, write } from "./helpers.mjs";

const rules = (findings) => findings.map((f) => f.rule);

test("licence texts: BSD with and without the endorsement clause, ISC, unknown", () => {
  const bsd = "Redistribution and use in source and binary forms, with or without modification, are permitted.";
  assert.equal(classifyLicence(bsd), "BSD-2-Clause");
  assert.equal(classifyLicence(`${bsd} Neither the name of the copyright holder may be used.`), "BSD-3-Clause");
  assert.equal(classifyLicence("Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee."), "ISC");
  assert.equal(classifyLicence("All rights reserved."), "UNKNOWN");
});

test("lock entries: every malformed field is named, and a lock that is missing, not JSON or the wrong shape is an error", (t) => {
  assert.deepEqual(entryProblems(null), ["an entry is an object"]);
  assert.ok(entryProblems({}).some((x) => x.startsWith("name is")));
  const bad = entryProblems({ name: "Bad Name", sourceType: "zip", source: "-x", skillPath: "a", computedHash: 1, license: 2, licenseVerified: "yes" });
  for (const p of ["name is", "sourceType is git or local", "source is a non-empty string", "computedHash is a string", "license is a string", "licenseVerified is a boolean"]) assert.ok(bad.some((x) => x.startsWith(p)), p);
  assert.ok(entryProblems({ name: "a", sourceType: "git", source: "ftp://host/x", ref: "a".repeat(40), skillPath: "s" }).some((x) => /https, ssh or file URL/.test(x)));
  const dir = tempDir(t);
  assert.deepEqual(readLock(dir), { error: "missing" });
  assert.deepEqual(rules(verifyLock(dir)), ["skills.lock-missing"]);
  write(dir, ".claude/skills.lock.json", "{ nope");
  assert.deepEqual(rules(verifyLock(dir)), ["skills.lock-invalid"]);
  write(dir, ".claude/skills.lock.json", JSON.stringify({ version: 2, skills: [] }));
  assert.match(readLock(dir).error, /version: 1/);
  const text = serialiseLock({ version: 1, skills: [{ name: "b", source: "x" }, { name: "a", source: "y" }, { name: "a", source: "z" }] });
  assert.deepEqual(JSON.parse(text).skills.map((e) => [e.name, e.licenseVerified]), [["a", false], ["a", false], ["b", false]]);
});

test("a skill tree skips its .git folder", (t) => {
  const root = tempDir(t);
  write(root, "SKILL.txt", "x\n");
  write(root, ".git/HEAD", "ref\n");
  assert.deepEqual(filesOf(root), ["SKILL.txt"]);
});

test("settings merge and ignore lines: non-objects, malformed hook groups and a file without a final newline", () => {
  const list = [1];
  assert.equal(mergeSettings(list, { a: 1 }), list, "a non-object is returned as it is");
  assert.deepEqual(mergeSettings({ hooks: { Stop: [{ hooks: "nope" }, { hooks: [{ command: "a" }] }] } }, { hooks: { Stop: [{ hooks: [{ command: "a" }, { command: "b" }] }, {}] } }).hooks.Stop.at(-1), { hooks: [{ command: "b" }] });
  assert.equal(withIgnoreLines("node_modules/", ["x/"]), "node_modules/\nx/\n");
  assert.equal(withIgnoreLines(null, ["x/"]), "x/\n");
  assert.equal(withIgnoreLines("/x/\n", ["x/"]), "/x/\n");
  assert.equal(withIgnoreLines(null, []), "");
});

test("settings check: unusual rule shapes, missing or broken files, hook groups of any shape", (t) => {
  assert.equal(classifyAllow("Bash(git status"), "blanket", "an unparsable rule is treated as blanket");
  assert.equal(classifyAllow("   "), null);
  assert.equal(classifyAllow("Bash(*:*)"), "blanket");
  assert.equal(classifyAllow("Bash(:*)"), "blanket");
  assert.equal(classifyAllow('Bash("":*)'), "blanket", "quotes around nothing are still everything");
  const dir = tempDir(t);
  assert.deepEqual(checkSettings(dir), []);
  write(dir, ".claude/settings.json", "{ nope");
  assert.deepEqual(rules(checkSettings(dir)), ["settings.invalid"]);
  write(dir, ".claude/settings.json", JSON.stringify({ hooks: { Stop: "x", Pre: [null, { hooks: [null, { command: "node tools/x.mjs" }] }] } }));
  assert.deepEqual(rules(checkSettings(dir)), ["settings.hook-relative"]);
  write(dir, ".claude/settings.json", "null");
  assert.deepEqual(checkSettings(dir), []);
  const empty = tempDir(t);
  write(empty, ".claude/skills.lock.json", JSON.stringify({ version: 1, skills: [] }));
  assert.deepEqual(rules(verifyLock(empty)), ["skills.gitignore", "skills.gitignore"]);
});

test("CLI entry points: --help, a bad --profile, --json", async (t) => {
  const dir = stamped(t);
  const out = sink();
  assert.equal(await runProtocol(["--help"], out), 0);
  assert.match(out.text, /protocol-lint\.mjs \[--dir/);
  await assert.rejects(runProtocol(["--profile", "huge"], sink()), UsageError);
  assert.equal(await runProtocol(["--dir", dir, "--profile", "lite"], sink()), 0);
  assert.equal(await runVerify(["--help"], sink()), 0);
  const json = sink();
  assert.equal(await runVerify(["--dir", dir, "--json"], json), 0);
  assert.equal(JSON.parse(json.text).ok, true);
  assert.throws(() => args(["--nope"], {}), UsageError);
  const saved = process.env.CLAUDE_PROJECT_DIR;
  delete process.env.CLAUDE_PROJECT_DIR;
  try { assert.equal(projectDir(undefined), process.cwd()); } finally { if (saved !== undefined) process.env.CLAUDE_PROJECT_DIR = saved; }
});

test("markers: a block that opens twice or closes unopened, in either marker style", () => {
  const { problems } = markerBlocks("<!-- BEGIN:x -->\n<!-- BEGIN:x -->\n<!-- END:x -->\n<!-- y:end -->\n");
  assert.deepEqual(problems.map((p) => p.message), ["marker x opens twice", "marker y closes without an opening marker"]);
});

test("the stop hook prints notes, lists findings and stops blocking once the host is already continuing", async () => {
  const err = sink();
  const checks = async () => ({ errors: ["CLAUDE.md:1 rules.x broken"], notes: ["FOUNDRY_HOME is not set"] });
  assert.equal(await runHook([], {}, err, checks), 2);
  assert.match(err.text, /note: FOUNDRY_HOME is not set\n[^]*- CLAUDE\.md:1 rules\.x broken/);
  assert.equal(await runHook([], { stop_hook_active: true }, sink(), checks), 1);
  const thrown = sink();
  assert.equal(await runHook([], undefined, thrown, async () => { throw "plain text"; }), 2);
  assert.match(thrown.text, /could not run \(plain text\)/);
});

test("protocol lint: a constitution with no final newline is counted exactly, and a file new since the base is not compared", (t) => {
  const dir = stamped(t, { profile: "full" });
  const text = read(dir, "CONSTITUTION.md").replace(/\n$/, "");
  write(dir, "CONSTITUTION.md", text);
  assert.deepEqual(lintProtocol(dir, { maxConstitution: text.split("\n").length }), []);
  assert.deepEqual(rules(lintProtocol(dir, { maxConstitution: text.split("\n").length - 1 })), ["protocol.constitution-oversize"]);
  mkdirSync(join(dir, "src"));
  git(dir, "init", "--quiet");
  git(dir, "commit", "--quiet", "--allow-empty", "-m", "empty");
  assert.deepEqual(lintProtocol(dir, { base: "HEAD" }), []);
});

test("local skill sources: not a directory, a missing skillPath, a licence of the skill's own or none at all", (t) => {
  const dir = tempDir(t);
  write(dir, "vendor/file.txt", "x\n");
  write(dir, "vendor/pack/own/SKILL.txt", "own\n");
  write(dir, "vendor/pack/own/LICENSE", MIT_TEXT);
  write(dir, "vendor/bare/plain/SKILL.txt", "plain\n");
  const entry = (source, skillPath) => ({ name: "s", sourceType: "local", source, skillPath });
  assert.throws(() => buildImage(dir, entry("vendor/file.txt", "x")), /is not a directory inside the project/);
  assert.throws(() => buildImage(dir, entry("vendor/pack", "nope")), /is not a directory inside the source/);
  const own = buildImage(dir, entry("vendor/pack", "own/SKILL.md"));
  t.after(own.cleanup);
  assert.equal(own.licence, "MIT");
  assert.deepEqual(filesOf(own.image), ["LICENSE", "SKILL.txt"]);
  const bare = buildImage(dir, entry("vendor/bare", "plain"));
  t.after(bare.cleanup);
  assert.equal(bare.licence, "UNKNOWN");
});

test("a failing git command and a ref that is no commit are reported in one line", async (t) => {
  const dir = tempDir(t);
  git(dir, "init", "--quiet");
  git(dir, "commit", "--quiet", "--allow-empty", "-m", "empty");
  assert.throws(() => gitShow(dir, "nope", "x.md"), /is not a commit/);
  assert.equal(gitShow(dir, "HEAD", "x.md"), null);
  assert.throws(() => buildImage(dir, { name: "s", sourceType: "git", source: `file://${join(dir, "missing")}`, ref: "a".repeat(40), skillPath: "s" }), /git clone failed: \S/);
  const saved = process.exitCode;
  const original = process.stderr.write;
  let text = "";
  process.stderr.write = (chunk) => { text += chunk; return true; };
  try { await main(() => { throw "a plain string"; }, []); } finally { process.stderr.write = original; }
  process.exitCode = saved;
  assert.equal(text, "error: a plain string\n");
});

test("each script runs as a command: help and exit codes from the kit's own files", (t) => {
  const dir = stamped(t);
  for (const s of ["protocol-lint.mjs", "skills-verify-lock.mjs", "check-rules-file.mjs", "check-architecture-doc.mjs", "skills-install.mjs", "init.mjs"]) {
    const r = node(s, ["--help"], { cwd: dir });
    assert.equal(r.status, 0, `${s}: ${r.stderr}`);
    assert.match(r.stdout, new RegExp(s.replace(".", "\\.")));
  }
  assert.equal(node("protocol-lint.mjs", ["--dir", dir]).status, 0);
  assert.equal(node("skills-verify-lock.mjs", ["--dir", dir]).status, 0);
  const hook = spawnSync(process.execPath, [join(KIT, "bin", "stop-hook.mjs")], { cwd: tempDir(t), input: "{}", encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: dir, FOUNDRY_HOME: "" } });
  assert.equal(hook.status, 0, hook.stderr);
});

test("the stop hook loads every check it names, refuses a missing export and runs foundry verify when FOUNDRY_HOME has it", async (t) => {
  assert.equal((await loadChecks()).length, CHECKS.length);
  const copy = tempDir(t);
  cpSync(join(KIT, "bin"), copy, { recursive: true });
  write(copy, "check-rules-file.mjs", "export const nothing = 1;\n");
  await assert.rejects(loadChecks(pathToFileURL(`${copy}/`)), /check-rules-file\.mjs does not export checkRulesFile/);
  const gone = tempDir(t);
  cpSync(join(KIT, "bin"), gone, { recursive: true });
  rmSync(join(gone, "protocol-lint.mjs"));
  await assert.rejects(loadChecks(pathToFileURL(`${gone}/`)), /Cannot find module/);
  const dir = stamped(t);
  assert.match((await fastChecks(dir, {})).notes[0], /FOUNDRY_HOME is not set/);
  assert.match((await fastChecks(dir, { FOUNDRY_HOME: tempDir(t) })).notes[0], /FOUNDRY_HOME is not set/);
  const home = tempDir(t);
  write(home, "bin/foundry.mjs", "process.stdout.write('drift found');\nprocess.exitCode = 1;\n");
  const failed = await fastChecks(dir, { FOUNDRY_HOME: home });
  assert.deepEqual([failed.notes, failed.errors.length], [[], 1]);
  assert.match(failed.errors[0], /foundry verify --app --fast failed \(exit 1\): drift found/);
  const slow = tempDir(t);
  write(slow, "bin/foundry.mjs", "setTimeout(() => {}, 5000);\n");
  assert.match((await fastChecks(dir, { FOUNDRY_HOME: slow }, loadChecks, 300)).errors[0], /exit timeout/);
  const notFile = tempDir(t);
  mkdirSync(join(notFile, "bin", "foundry.mjs"), { recursive: true });
  assert.match((await fastChecks(dir, { FOUNDRY_HOME: notFile })).notes[0], /FOUNDRY_HOME is not set/);
  assert.deepEqual([hookInput(() => "{\"stop_hook_active\":true}", false), hookInput(() => "", false), hookInput(() => "not json", false), hookInput(() => "{}", true)], [{ stop_hook_active: true }, {}, {}, {}]);
  const warned = await fastChecks(dir, {}, async () => [() => [{ rule: "w", file: "f", line: 1, message: "m", severity: "warning" }, { rule: "e", file: "f", line: 2, message: "m" }]]);
  assert.deepEqual(warned.errors, ["f:2 e m"]);
});
