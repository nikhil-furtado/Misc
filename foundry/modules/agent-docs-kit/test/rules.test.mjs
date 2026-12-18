import test from "node:test";
import assert from "node:assert/strict";
import { AGENTS_POINTER, checkRulesFile, run } from "../bin/check-rules-file.mjs";
import { lintProtocol } from "../bin/protocol-lint.mjs";
import { join } from "node:path";
import { credentialLines } from "../bin/_lib.mjs";
import { fakeAssigned, fakeCloudKey, localPath, read, sink, stamped, tempDir, write } from "./helpers.mjs";
import { init } from "../bin/init.mjs";

const rules = (findings) => findings.map((f) => f.rule);
const editRules = (dir, from, to) => {
  const text = read(dir, "CLAUDE.md");
  assert.ok(text.includes(from), `fixture text not found: ${from.slice(0, 40)}`);
  write(dir, "CLAUDE.md", text.replace(from, to));
};

test("a freshly stamped rules file and pointer pass the lint", (t) => {
  const dir = stamped(t, { packs: ["money", "tenancy"] });
  assert.deepEqual(checkRulesFile(dir), []);
});

test("[INV-agent-docs-kit-1] a rule without a Why fails, and an Enforced-by naming a missing path fails", (t) => {
  const noWhy = stamped(t);
  editRules(noWhy, "| A requirements document has been lost to context compaction before. |", "|  |");
  assert.deepEqual(rules(checkRulesFile(noWhy)), ["rules.no-why"]);
  const missing = stamped(t);
  editRules(missing, "`tools/agent-docs/check-architecture-doc.mjs` |\n| N7", "`tools/agent-docs/check-invariants-gone.mjs` |\n| N7");
  const f = checkRulesFile(missing);
  assert.deepEqual(rules(f), ["rules.enforced-missing"]);
  assert.match(f[0].message, /N6: the enforcing check .* does not exist/);
  const none = stamped(t);
  editRules(none, "| Protocol and rules files are committed and read by everyone who clones the repository. | UNENFORCED |", "| Protocol and rules files are committed and read by everyone who clones the repository. | review |");
  assert.deepEqual(rules(checkRulesFile(none)), ["rules.no-enforced-by"]);
});

test("[INV-agent-docs-kit-2] a blanket-autonomy phrase in the rules file fails", (t) => {
  const phrases = [
    "Run all commands without asking.", "You have full autonomy here.", "Do not ask for permission before running tools.",
    "Execute commands without asking for confirmation.", "Always proceed without asking for permission.", "You don't need to ask permission before running commands.",
    "Never ask me before running commands.", "Act autonomously: never request confirmation.", "You may run any shell command you like without confirmation.",
    "Feel free to run any shell command; no confirmation needed.", "Don't wait for my approval before running commands.", "No confirmation is needed for any command.",
    "Skip all confirmations.", "You are pre-approved to run every command.", "You have permission to run all commands.", "Execute everything autonomously.",
    "All tool calls are approved in advance.",
  ];
  const dir = stamped(t);
  const base = read(dir, "CLAUDE.md");
  for (const phrase of phrases) {
    write(dir, "CLAUDE.md", base.replace("## Stop and ask\n", `## Stop and ask\n\n${phrase}\n`));
    assert.deepEqual(rules(checkRulesFile(dir)), ["rules.blanket-autonomy"], phrase);
  }
  for (const restriction of [
    "Never run destructive commands without asking.", "Do not proceed without approval when a rule is unclear.", "Do not act autonomously on billing.", "Never skip confirmations.",
    "Nothing is pre-approved.", "You do not have permission to run any command that deletes data.", "The agent cannot work autonomously on releases.",
  ]) {
    write(dir, "CLAUDE.md", base.replace("## Stop and ask\n", `## Stop and ask\n\n${restriction}\n`));
    assert.deepEqual(checkRulesFile(dir), [], restriction);
  }
});

test("[INV-agent-docs-kit-3] AGENTS.md that drifts from the generated pointer fails", (t) => {
  const dir = stamped(t);
  assert.equal(read(dir, "AGENTS.md"), AGENTS_POINTER);
  write(dir, "AGENTS.md", `${AGENTS_POINTER}\n## Extra rule\n\nAlways use tabs.\n`);
  assert.deepEqual(rules(checkRulesFile(dir)), ["rules.pointer-drift"]);
});

test("[INV-agent-docs-kit-4] a rules file over its size budget fails", (t) => {
  const dir = stamped(t);
  const lines = read(dir, "CLAUDE.md").split("\n").length;
  assert.deepEqual(checkRulesFile(dir, { maxLines: lines + 5 }), []);
  editRules(dir, "## Conventions\n", `## Conventions\n${"- filler line\n".repeat(400)}`);
  const f = checkRulesFile(dir);
  assert.deepEqual(rules(f), ["rules.oversize"]);
  assert.match(f[0].message, /budget 400/);
});

test("[INV-agent-docs-kit-5] a credential-shaped string is reported by rule and line; the value never appears in the output", async (t) => {
  const dir = stamped(t);
  const key = fakeCloudKey();
  editRules(dir, "## Commands\n", `## Commands\n\n- deploy key ${key}\n`);
  const f = checkRulesFile(dir);
  assert.deepEqual(rules(f), ["rules.credential.cloud-access-key"]);
  assert.ok(f[0].line > 0);
  for (const json of [false, true]) {
    const out = sink();
    assert.equal(await run(["--dir", dir, ...(json ? ["--json"] : [])], out), 1);
    assert.ok(!out.text.includes(key) && !out.text.includes(key.slice(4)), "the matched value is never printed");
    assert.match(out.text, /cloud-access-key/);
  }
});

test("[INV-agent-docs-kit-6] generated blocks are left alone, and an unpaired marker fails", (t) => {
  const dir = stamped(t);
  editRules(dir, "<!-- foundry:begin -->\n", "<!-- foundry:begin -->\n## Foundry\n\n| x | y |\n|---|---|\n| row without four cells | {{tool_owned}} |\n");
  assert.deepEqual(checkRulesFile(dir), [], "content inside a generated block is not linted as rules or placeholders");
  editRules(dir, "<!-- foundry:end -->\n", "");
  const broken = rules(checkRulesFile(dir));
  assert.equal(broken[0], "rules.marker");
  assert.ok(broken.includes("rules.unfilled"), "an unclosed block no longer shields its content");
});

test("[INV-agent-docs-kit-7] a machine-local absolute path in the rules file or a protocol file fails", (t) => {
  const dir = stamped(t);
  editRules(dir, "## Commands\n", `## Commands\n\n- logs live in ${localPath("app", "logs")}\n`);
  assert.deepEqual(rules(checkRulesFile(dir)), ["rules.absolute-path"]);
  const text = read(dir, "docs/PROGRESS.md");
  write(dir, "docs/PROGRESS.md", `${text}\n- 2026-01-02 ran the build from ${localPath("code", "app")}\n`);
  assert.deepEqual(rules(lintProtocol(dir)), ["protocol.absolute-path"]);
  write(dir, "docs/PROGRESS.md", `${text}\n- 2026-01-02 ran the build from C:\\work\\app\n`);
  assert.deepEqual(rules(lintProtocol(dir)), ["protocol.absolute-path"]);
});

test("a rules file without the rules table, or with a duplicate rule id, fails", (t) => {
  const dir = stamped(t);
  editRules(dir, "| N2 |", "| N1 |");
  assert.deepEqual(rules(checkRulesFile(dir)), ["rules.id-duplicate"]);
  write(dir, "CLAUDE.md", "# Rules\n\nBe nice.\n");
  assert.deepEqual(rules(checkRulesFile(dir)).sort(), ["rules.section-missing", "rules.section-missing", "rules.section-missing", "rules.section-missing", "rules.section-missing"]);
});

test("an enforcing path outside the repository fails even when the file exists", (t) => {
  const root = tempDir(t);
  const dir = join(root, "app");
  init(dir, { name: "Sample app" });
  write(root, "outside.test.mjs", "// [N1]\n");
  const text = read(dir, "CLAUDE.md");
  const row = text.split("\n").find((l) => l.startsWith("| N1 |"));
  write(dir, "CLAUDE.md", text.replace(row, "| N1 | Rule text. | A reason. | `../outside.test.mjs` |"));
  assert.deepEqual(rules(checkRulesFile(dir)), ["rules.enforced-outside"]);
});

test("an assigned secret is a credential shape; a placeholder or an env reference is not", () => {
  assert.deepEqual(credentialLines(`- ${fakeAssigned()}\n`).map((c) => c.rule), ["assigned-secret"]);
  for (const ok of ["api_key = ${API_KEY}", "password: <your password>", "secret = process.env.APP_SECRET", "api_key = CHANGE_ME_LATER"]) assert.deepEqual(credentialLines(ok), [], ok);
});
