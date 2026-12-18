import test from "node:test";
import assert from "node:assert/strict";
import { detectProfile, firstLost, lintProtocol } from "../bin/protocol-lint.mjs";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fakeCloudKey, fakeHostToken, git, node, read, stamped, tempDir, write } from "./helpers.mjs";

const rules = (findings) => findings.map((f) => f.rule);
const edit = (dir, rel, from, to) => {
  const text = read(dir, rel);
  assert.ok(text.includes(from), `fixture text not found in ${rel}: ${from.slice(0, 40)}`);
  write(dir, rel, text.replace(from, to));
};

test("both profiles pass the lint as stamped, and the profile is detected from the constitution", (t) => {
  const lite = stamped(t);
  const full = stamped(t, { profile: "full" });
  assert.equal(detectProfile(lite), "lite");
  assert.equal(detectProfile(full), "full");
  assert.deepEqual(lintProtocol(lite), []);
  assert.deepEqual(lintProtocol(full), []);
  assert.deepEqual(rules(lintProtocol(lite, { profile: "full" })).filter((r) => r === "protocol.missing").length, 4);
});

test("[INV-agent-docs-kit-8] a truncation marker in a log fails", (t) => {
  for (const marker of ["[rest of log]", "[... truncated ...]", "(rest omitted)", "[...]"]) {
    const dir = stamped(t);
    edit(dir, "docs/PROGRESS.md", "## Log\n", `## Log\n\n- 2026-01-02 built the importer\n${marker}\n`);
    assert.deepEqual(rules(lintProtocol(dir)), ["protocol.truncated"], marker);
  }
});

test("[INV-agent-docs-kit-9] the progress log without a resume block fails", (t) => {
  const dir = stamped(t);
  edit(dir, "docs/PROGRESS.md", "<!-- resume:begin -->\n", "");
  edit(dir, "docs/PROGRESS.md", "<!-- resume:end -->\n", "");
  assert.deepEqual(rules(lintProtocol(dir)), ["protocol.no-resume"]);
  const noHeading = stamped(t);
  edit(noHeading, "docs/PROGRESS.md", "## Resume here", "## Notes");
  assert.deepEqual(rules(lintProtocol(noHeading)), ["protocol.heading-missing"]);
});

test("[INV-agent-docs-kit-10] the full profile without the save-first work log section, or without the Protocol 0 gate, fails", (t) => {
  const noSave = stamped(t, { profile: "full" });
  edit(noSave, "WORK_LOG.md", "## Save first", "## Notes");
  assert.deepEqual(rules(lintProtocol(noSave)), ["protocol.heading-missing"]);
  assert.match(lintProtocol(noSave)[0].message, /Save first/);
  const noGate = stamped(t, { profile: "full" });
  edit(noGate, "task_plan.md", "## Protocol 0: discovery gate", "## Getting started");
  assert.deepEqual(rules(lintProtocol(noGate)), ["protocol.no-gate"]);
});

test("[INV-agent-docs-kit-11] with --base, a log that lost a line fails and a log that only grew passes", (t) => {
  const dir = stamped(t, { profile: "full" });
  git(dir, "init", "--quiet");
  git(dir, "add", "-A");
  git(dir, "commit", "--quiet", "-m", "init");
  edit(dir, "docs/PROGRESS.md", "## Log\n", "## Log\n\n- 2026-01-02 first entry\n");
  edit(dir, "docs/PROGRESS.md", "- State: project memory initialised; nothing built yet.", "- State: importer half built.");
  write(dir, "findings.md", `${read(dir, "findings.md")}\n- 2026-01-02 the provider caps requests at 10 per second\n`);
  let r = node("protocol-lint.mjs", ["--dir", dir, "--base", "HEAD"], { cwd: dir });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  git(dir, "add", "-A");
  git(dir, "commit", "--quiet", "-m", "append");
  edit(dir, "docs/PROGRESS.md", "- 2026-01-02 first entry\n", "");
  r = node("protocol-lint.mjs", ["--dir", dir, "--base", "HEAD"], { cwd: dir });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /protocol\.shrunk/);
  edit(dir, "docs/PROGRESS.md", "## Log\n", "## Log\n\n- 2026-01-02 first entry, reworded\n");
  assert.deepEqual(rules(lintProtocol(dir, { base: "HEAD" })), ["protocol.shrunk"], "a rewritten line is a lost line");
  assert.equal(node("protocol-lint.mjs", ["--dir", dir, "--base", "--output=x"], { cwd: dir }).status, 2, "an option-looking ref is refused");
});

test("firstLost reports the first base line missing in order", () => {
  assert.equal(firstLost(["a", "b", "c"], ["a", "x", "b", "c", "d"]), -1);
  assert.equal(firstLost(["a", "b", "c"], ["a", "c"]), 1);
  assert.equal(firstLost(["a", "b"], ["b", "a"]), 1);
});

test("[INV-agent-docs-kit-12] a constitution over budget or copying the schema fails", (t) => {
  const big = stamped(t, { profile: "full" });
  edit(big, "CONSTITUTION.md", "## Maintenance log\n", `## Maintenance log\n${"- 2026-01-02 note\n".repeat(150)}`);
  assert.deepEqual(rules(lintProtocol(big)), ["protocol.constitution-oversize"]);
  const dump = stamped(t, { profile: "full" });
  edit(dump, "CONSTITUTION.md", "## Maintenance log", "```ts\nexport const users = table({ id: text(), name: text() });\n```\n\n## Maintenance log");
  assert.deepEqual(rules(lintProtocol(dump)), ["protocol.schema-dump"]);
  const noPointer = stamped(t, { profile: "full" });
  edit(noPointer, "CONSTITUTION.md", "The schema is owned by code: `src/db/schema.ts` (replace with the real path).", "Users have an id and a name.");
  assert.deepEqual(rules(lintProtocol(noPointer)), ["protocol.schema-pointer"]);
});

test("a plan item without a status box, or a date that is not ISO, fails", (t) => {
  const dir = stamped(t, { profile: "full" });
  edit(dir, "task_plan.md", "- [ ] Requirements written", "- Requirements written");
  assert.deepEqual(rules(lintProtocol(dir)), ["protocol.plan-status"]);
  const lite = stamped(t);
  edit(lite, "docs/PROGRESS.md", "- [ ] The verify command passes", "- The verify command passes");
  assert.deepEqual(rules(lintProtocol(lite)), ["protocol.plan-status"]);
  for (const date of ["18/12/2026", "Dec 18, 2026", "18 December 2026"]) {
    const d = stamped(t);
    edit(d, "docs/PROGRESS.md", "## Log\n", `## Log\n\n- ${date} shipped\n`);
    assert.deepEqual(rules(lintProtocol(d)), ["protocol.date"], date);
  }
  const ok = stamped(t);
  edit(ok, "docs/PROGRESS.md", "## Log\n", "## Log\n\n- 2026-12-18 shipped version 1.2.30\n");
  assert.deepEqual(lintProtocol(ok), []);
});

test("[INV-agent-docs-kit-39] a credential shape in any protocol file, or a blanket grant in the constitution, fails and the value is never printed", (t) => {
  const dir = stamped(t, { profile: "full" });
  const key = fakeCloudKey();
  const token = fakeHostToken();
  write(dir, "docs/PROGRESS.md", `${read(dir, "docs/PROGRESS.md")}\n- 2026-01-02 deploy key ${key}\n`);
  write(dir, "findings.md", `${read(dir, "findings.md")}\n- 2026-01-02 token ${token}\n`);
  edit(dir, "CONSTITUTION.md", "## Behavioural rules\n", "## Behavioural rules\n\n- Execute commands without asking for confirmation.\n");
  assert.deepEqual(rules(lintProtocol(dir)).sort(), ["protocol.blanket-autonomy", "protocol.credential.cloud-access-key", "protocol.credential.code-host-token"]);
  const cli = node("protocol-lint.mjs", ["--dir", dir, "--json"]);
  assert.equal(cli.status, 1);
  assert.ok(!cli.stdout.includes(key) && !cli.stdout.includes(token), "the matched value is never printed");
  const hook = spawnSync(process.execPath, [join(dir, "tools", "agent-docs", "stop-hook.mjs")], { cwd: tempDir(t), input: "{}", encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: dir, FOUNDRY_HOME: "" } });
  assert.equal(hook.status, 2);
  assert.match(hook.stderr, /protocol\.credential\.cloud-access-key/);
  assert.ok(!hook.stderr.includes(key));
});

test("an option-looking --base never reaches git: nothing is written and the run is a usage error", (t) => {
  const dir = stamped(t);
  git(dir, "init", "--quiet");
  git(dir, "add", "-A");
  git(dir, "commit", "--quiet", "-m", "init");
  const out = tempDir(t);
  mkdirSync(join(out, "x:.", "docs"), { recursive: true });
  for (const base of [`--output=${join(out, "x")}`, `--output=${join(out, "y")}`]) {
    const r = node("protocol-lint.mjs", ["--dir", dir, `--base=${base}`], { cwd: dir });
    assert.equal(r.status, 2, r.stdout + r.stderr);
  }
  assert.equal(existsSync(join(out, "x:.", "docs", "PROGRESS.md")), false, "git show --output never ran");
  assert.deepEqual(readdirSync(out), ["x:."]);
});

test("the truncation scan stays linear on a long line full of brackets", (t) => {
  const dir = stamped(t);
  write(dir, "docs/PROGRESS.md", `${read(dir, "docs/PROGRESS.md")}\n- 2026-01-02 ${"[rest of ".repeat(25000)}\n`);
  const started = process.hrtime.bigint();
  lintProtocol(dir);
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  assert.ok(ms < 1500, `${Math.round(ms)} ms for a 225 KB line`);
});
