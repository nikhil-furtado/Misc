import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { init, STAMP_FILE } from "../bin/init.mjs";
import { guarded, run as runHook } from "../bin/stop-hook.mjs";
import { gitShow, sha256 } from "../bin/_lib.mjs";
import { checkRulesFile } from "../bin/check-rules-file.mjs";
import { FILES, lintProtocol } from "../bin/protocol-lint.mjs";
import { checkArchitecture } from "../bin/check-architecture-doc.mjs";
import { checkSettings, verifyLock } from "../bin/skills-verify-lock.mjs";
import { fakeHostToken, git, KIT, node, read, sink, stamped, tempDir, write } from "./helpers.mjs";

const errorsOf = (dir) => [...checkRulesFile(dir), ...lintProtocol(dir), ...checkArchitecture(dir), ...verifyLock(dir), ...checkSettings(dir)].filter((f) => f.severity !== "warning");
const LIB = "tools/agent-docs/_lib.mjs";
const RULES = "tools/agent-docs/check-rules-file.mjs";

/** Run the stamped Stop hook of dir as the host does: stdin JSON, cwd elsewhere, project dir in the environment. */
function hook(t, dir, input = {}) {
  return spawnSync(process.execPath, [join(dir, "tools", "agent-docs", "stop-hook.mjs")], { cwd: tempDir(t), input: JSON.stringify(input), encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: dir, FOUNDRY_HOME: "" } });
}

/** A private copy of the kit (bin and templates) that a test may change, as a kit upgrade would. */
function kitCopy(t) {
  const kit = tempDir(t, "adk-kit-");
  for (const d of ["bin", "templates"]) cpSync(join(KIT, d), join(kit, d), { recursive: true });
  return kit;
}

test("[INV-agent-docs-kit-40] the stop hook fails closed when a stamped check is missing, does not link or lacks its export", (t) => {
  const missing = stamped(t);
  rmSync(join(missing, "tools/agent-docs/check-architecture-doc.mjs"));
  const r = hook(t, missing);
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /could not run/);
  assert.doesNotMatch(r.stderr, /\n\s+at /, "one line, no stack trace");
  assert.equal(hook(t, missing, { stop_hook_active: true }).status, 1, "already continuing: shown, not blocking");
  const linkError = stamped(t);
  write(linkError, LIB, read(linkError, LIB).replace("export const readIf =", "const readIf ="));
  assert.equal(hook(t, linkError).status, 2, "a check importing an export that _lib.mjs no longer has");
  const noExport = stamped(t);
  write(noExport, RULES, read(noExport, RULES).replace("export function checkRulesFile(", "function checkRulesFile("));
  const e = hook(t, noExport);
  assert.equal(e.status, 2, e.stderr);
  assert.match(e.stderr, /does not export checkRulesFile/);
  const source = readFileSync(join(KIT, "bin", "stop-hook.mjs"), "utf8");
  assert.deepEqual(source.match(/^import [^\n]*from\s+["']\.{1,2}\//gm), null, "the hook imports no check statically");
});

test("the stop hook blocks when even reading its input fails", async () => {
  const thrower = () => { throw new Error("stdin is gone"); };
  assert.equal(await guarded([], thrower, sink(), async () => ({ errors: [], notes: [] })), 2);
  assert.equal(await guarded([], () => ({}), sink(), async () => ({ errors: [], notes: [] })), 0);
  assert.equal(await runHook([], {}, sink(), async () => { throw new Error("load failed"); }), 2);
});

test("[INV-agent-docs-kit-41] a kit upgrade updates the stamped checks together, and an edited copy holds back the whole set", (t) => {
  const kit = kitCopy(t);
  const dir = tempDir(t);
  init(dir, { name: "Sample app", kit });
  const record = JSON.parse(read(dir, STAMP_FILE)).files;
  assert.equal(record[RULES], sha256(read(dir, RULES)), "the record holds the hash of what was written");
  write(kit, `bin/check-rules-file.mjs`, `${read(kit, "bin/check-rules-file.mjs")}// kit upgrade 1\n`);
  const up = init(dir, { name: "Sample app", kit });
  assert.deepEqual(up.filter((a) => a.action === "update").map((a) => a.to), [RULES]);
  assert.match(read(dir, RULES), /kit upgrade 1/);
  assert.equal(JSON.parse(read(dir, STAMP_FILE)).files[RULES], sha256(read(dir, RULES)));
  write(dir, LIB, `${read(dir, LIB)}// a local edit\n`);
  write(kit, "bin/_lib.mjs", read(kit, "bin/_lib.mjs").replace("export const isFile =", "export const kitOnly = 1;\nexport const isFile ="));
  write(kit, `bin/check-rules-file.mjs`, `${read(kit, "bin/check-rules-file.mjs").replace("import {\n", "import { kitOnly } from \"./_lib.mjs\";\nvoid kitOnly;\nimport {\n")}// kit upgrade 2\n`);
  const held = init(dir, { name: "Sample app", kit });
  assert.deepEqual(held.find((a) => a.to === LIB).action, "keep");
  const rules = held.find((a) => a.to === RULES);
  assert.deepEqual([rules.action, rules.heldBy], ["hold", [LIB]]);
  assert.doesNotMatch(read(dir, RULES), /kit upgrade 2/, "nothing in the set moves while a copy is edited");
  assert.equal(hook(t, dir).status, 0, "the held set still loads and passes");
  const out = node("init.mjs", ["--name", "Sample app", "--dir", dir]);
  assert.match(out.stdout, /hold tools\/agent-docs\/check-rules-file\.mjs \(not updated: the stamped checks move together/);
});

test("[INV-agent-docs-kit-42] legacy gemini.md and root progress.md are linted, never shadowed by a canonical copy stamped beside them", (t) => {
  assert.deepEqual([FILES.progress.names, FILES.constitution.names], [["docs/PROGRESS.md", "progress.md"], ["CONSTITUTION.md", "gemini.md"]]);
  const stamp = JSON.parse(read(KIT, "templates/index.json")).stamp;
  assert.deepEqual(stamp.filter((s) => s.aliases).map((s) => [s.to, s.aliases]), [["docs/PROGRESS.md", ["progress.md"]], ["docs/PROGRESS.md", ["progress.md"]], ["CONSTITUTION.md", ["gemini.md"]]]);
  const legacy = (dir) => {
    write(dir, "gemini.md", `# Constitution\n\nDeploy token: ${fakeHostToken()}\n`);
    write(dir, "progress.md", "# Progress\n\n## Log\n\n- 2026-01-02 started\n[rest of log]\n");
  };
  const dir = tempDir(t);
  legacy(dir);
  const actions = init(dir, { name: "Sample app", profile: "full" });
  assert.deepEqual(actions.filter((a) => a.alias).map((a) => [a.to, a.alias]), [["docs/PROGRESS.md", "progress.md"], ["CONSTITUTION.md", "gemini.md"]]);
  assert.ok(!existsSync(join(dir, "CONSTITUTION.md")) && !existsSync(join(dir, "docs/PROGRESS.md")));
  const rules = lintProtocol(dir).map((f) => `${f.file} ${f.rule}`);
  assert.ok(rules.includes("gemini.md protocol.credential.code-host-token") && rules.includes("progress.md protocol.truncated"), rules.join("\n"));
  assert.equal(hook(t, dir).status, 2);
  const lite = tempDir(t);
  write(lite, "progress.md", "# Progress\n\n- 2026-01-02 started\n[rest of log]\n");
  init(lite, { name: "Sample app" });
  assert.ok(!existsSync(join(lite, "docs/PROGRESS.md")));
  assert.ok(lintProtocol(lite).some((f) => f.file === "progress.md" && f.rule === "protocol.truncated"));
  const both = stamped(t, { profile: "full" });
  legacy(both);
  const found = lintProtocol(both).map((f) => `${f.file} ${f.rule}`);
  for (const want of ["gemini.md protocol.duplicate", "progress.md protocol.duplicate", "gemini.md protocol.credential.code-host-token", "progress.md protocol.truncated"]) assert.ok(found.includes(want), `${want}\n${found.join("\n")}`);
  assert.ok(!JSON.stringify(lintProtocol(both)).includes(fakeHostToken()), "the value is never reported");
});

test("[INV-agent-docs-kit-42] with --base, a legacy progress.md beside the canonical log is append-only too", (t) => {
  const dir = stamped(t);
  write(dir, "progress.md", "# Progress\n\n- 2026-01-02 first\n- 2026-01-03 second\n");
  git(dir, "init", "--quiet");
  git(dir, "add", "-A");
  git(dir, "commit", "--quiet", "-m", "init");
  write(dir, "progress.md", "# Progress\n\n- 2026-01-02 first\n- 2026-01-03 second\n- 2026-01-04 third\n");
  assert.ok(!lintProtocol(dir, { base: "HEAD" }).some((f) => f.rule === "protocol.shrunk"), "each copy is compared with its own base");
  write(dir, "progress.md", "# Progress\n\n- 2026-01-03 second\n");
  assert.ok(lintProtocol(dir, { base: "HEAD" }).some((f) => f.file === "progress.md" && f.rule === "protocol.shrunk"));
  assert.throws(() => gitShow(dir, "-p", "progress.md"), /not a plain git ref/);
});

/** CLAUDE.md as `foundry new`/`add` write it: a title line, then the marker block (tools/apply claude-block shape). */
function foundryClaude() {
  const body = [
    "## Foundry", "",
    "Generated from template `web` 0.1.0. Foundry lives at `$FOUNDRY_HOME`; run it as `node \"$FOUNDRY_HOME/bin/foundry.mjs\" <command>` (alias `foundry`). This block is rewritten by `foundry new`, `add`, `remove` and `wire`; write your own notes outside the markers.", "",
    "Commands: `npm run verify` (typecheck and app tests), `foundry wire --check`, `foundry env --prod`, `foundry add <id>`, `foundry remove <id>`, `foundry status`.", "",
    "| module | version | install | read first |", "|---|---|---|---|", "| agent-docs-kit | 0.1.0 | owned | src/foundry/agent-docs-kit/AGENT.md |", "",
    "Rules:", "1. Tokens only: no colour literals or palette classes; modes and themes are data.", "2. `foundry.lock.json` is the truth about what is installed; never edit it by hand.",
    "9. Webhooks, sessions, password hashing, rate limiting, CSRF and headers, SSRF-safe fetching, audit logging and migrations are never hand-written: use the module.",
    "10. If no module fits, build it in the app, record it under \"Foundry gaps\" in docs/PROGRESS.md, and backport later.", "",
    "Do not hand-write: `src/foundry/_generated/**`, `.env.example`, generated route stubs (`foundry wire` owns them). `.foundry/base/` is not source: never read, search or edit it.",
  ].join("\n");
  return `# web app\n\n<!-- foundry:begin -->\n${body}\n<!-- foundry:end -->\n`;
}

/** The real block writer when this kit sits in a Foundry checkout (null in an app copy). */
async function realBlock() {
  for (let d = KIT; d !== dirname(d); d = dirname(d)) {
    const f = join(d, "tools", "apply", "src", "claude-block.mjs");
    if (existsSync(f)) return import(pathToFileURL(f).href);
  }
  return null;
}

test("[INV-agent-docs-kit-43] in a Foundry app, init appends the kit's sections outside the foundry block and every check passes", async (t) => {
  const real = await realBlock();
  const lock = { template: { id: "web", version: "0.1.0" }, dest: "src/foundry", workspaces: {}, modules: { "agent-docs-kit": { version: "0.1.0", install: "owned", files: { "AGENT.md": "sha256:0" } } } };
  const shapes = [foundryClaude(), ...(real ? [real.spliceBlock("# web app\n", real.renderBlock(lock))] : [])];
  if (!real) t.diagnostic("no Foundry checkout: only the copied block shape is used");
  for (const claude of shapes) {
    const dir = tempDir(t);
    write(dir, "CLAUDE.md", claude);
    const before = checkRulesFile(dir).map((f) => f.rule);
    assert.equal(before.filter((r) => r === "rules.section-missing").length, 5, "the Foundry file alone has none of the kit's sections");
    const actions = init(dir, { name: "Sample app", packs: ["money"] });
    assert.equal(actions.find((a) => a.to === "CLAUDE.md").action, "insert");
    const text = read(dir, "CLAUDE.md");
    assert.ok(text.startsWith(claude), "the Foundry text is kept byte for byte");
    assert.ok(text.indexOf("<!-- agent-docs:begin -->") > text.indexOf("<!-- foundry:end -->"), "the kit block sits outside the foundry markers");
    assert.match(text, /\| P-MONEY-1 \|/);
    assert.deepEqual(errorsOf(dir), []);
    assert.equal(hook(t, dir).status, 0, hook(t, dir).stderr);
    const again = init(dir, { name: "Sample app", packs: ["money"] });
    assert.equal(again.find((a) => a.to === "CLAUDE.md").action, "keep");
    assert.equal(read(dir, "CLAUDE.md"), text, "a re-run inserts nothing twice");
    if (real && claude !== shapes[0]) {
      write(dir, "CLAUDE.md", real.spliceBlock(text, real.renderBlock({ ...lock, template: { id: "web", version: "0.2.0" } })));
      assert.match(read(dir, "CLAUDE.md"), /<!-- agent-docs:end -->\n$/, "foundry wire rewrites only its own block");
      assert.deepEqual(errorsOf(dir), []);
    }
    write(dir, "CLAUDE.md", text.replace("| N2 |", "| N2 | no why |"));
    assert.ok(checkRulesFile(dir).some((f) => f.rule === "rules.row-shape"), "the kit block is checked, not skipped like a generated block");
  }
});

test("init refuses a stamp record behind a symbolic link", (t) => {
  const dir = stamped(t);
  const outside = tempDir(t);
  write(outside, "victim.json", "{}\n");
  rmSync(join(dir, STAMP_FILE));
  symlinkSync(join(outside, "victim.json"), join(dir, STAMP_FILE));
  assert.throws(() => init(dir, { name: "Sample app" }), /stamp\.json passes through the symbolic link/);
  assert.equal(read(outside, "victim.json"), "{}\n");
});
