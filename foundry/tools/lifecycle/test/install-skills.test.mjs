// install-skills never runs implicitly: no flag refuses, --print writes nothing, --user writes the skill and one
// pointer line (once). The skill text is tools/entry/skill/SKILL.md of the checkout; a missing file is a clear error.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { LC_DIR, foundry, read, scratch, snapshot, write } from "./helpers.mjs";
import { POINTER } from "../src/install-skills.mjs";

const SKILL = read(join(LC_DIR, "test/fixtures/skill"), "SKILL.md");
function withSkill() {
  const s = scratch();
  write(s.home, "tools/entry/skill/SKILL.md", SKILL);
  s.user = join(s.root, "user");
  mkdirSync(s.user);
  return s;
}
/**
 * Run with the process's working directory and HOME inside the scratch area too: the CLI runs in this process, so a
 * relative path (a mutated HOME check, say) would otherwise resolve against the repository's working directory.
 */
async function inScratch(s, fn) {
  const cwd = process.cwd();
  const home = process.env.HOME;
  process.chdir(s.root);
  process.env.HOME = s.user ?? s.root;
  try {
    return await fn();
  } finally {
    process.chdir(cwd);
    if (home === undefined) delete process.env.HOME;
    else process.env.HOME = home;
  }
}
const run = (s, args, env = { HOME: s.user }) => inScratch(s, () => foundry(s, ["install-skills", ...args], { cwd: s.root, env }));

test("[INV-foundry-cli-lifecycle-21] install-skills --print shows exactly what --user would write and writes nothing; no flag refuses", async () => {
  const s = withSkill();
  const before = snapshot(s.root);
  const none = await run(s, []);
  assert.equal(none.code, 2, none.out);
  assert.match(none.stderr, /FND-E001[^\n]*never runs implicitly/);
  const p = await run(s, ["--print"]);
  assert.equal(p.code, 0, p.out);
  assert.match(p.stdout, new RegExp(`would write ${join(s.user, ".claude/skills/foundry/SKILL.md").replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}`));
  assert.ok(p.stdout.includes(SKILL.trimEnd()), "the full skill text is printed");
  assert.ok(p.stdout.includes(POINTER));
  assert.match(p.stdout, /nothing was written/);
  const json = await run(s, ["--print", "--json"]);
  assert.equal(JSON.parse(json.stdout).writes[0].text, SKILL);
  assert.deepEqual(snapshot(s.root), before, "nothing anywhere changed");
});

test("[INV-foundry-cli-lifecycle-22] install-skills --user writes the skill and one pointer line only, once", async () => {
  const s = withSkill();
  write(s.user, ".claude/CLAUDE.md", "# My notes\nkeep me");
  const r = await run(s, ["--user"]);
  assert.equal(r.code, 0, r.out);
  assert.equal(read(s.user, ".claude/skills/foundry/SKILL.md"), SKILL);
  assert.equal(read(s.user, ".claude/CLAUDE.md"), `# My notes\nkeep me\n${POINTER}\n`);
  assert.deepEqual(snapshot(join(s.user, ".claude")).filter((l) => !l.endsWith("/")).map((l) => l.split(" ")[0]), ["CLAUDE.md", "skills/foundry/SKILL.md"]);
  const again = await run(s, ["--user"]);
  assert.equal(again.code, 0);
  assert.equal(read(s.user, ".claude/CLAUDE.md").split(POINTER).length - 1, 1, "the pointer line is never duplicated");
});

test("install-skills refuses to write through a symbolic link and reports a missing SKILL.md clearly", async () => {
  const s = withSkill();
  mkdirSync(join(s.user, ".claude"));
  const elsewhere = join(s.root, "elsewhere");
  mkdirSync(elsewhere);
  symlinkSync(elsewhere, join(s.user, ".claude", "skills"));
  const r = await run(s, ["--user"]);
  assert.equal(r.code, 4, r.out);
  assert.match(r.stderr, /symbolic link/);
  assert.deepEqual(snapshot(elsewhere), []);
  const bare = scratch();
  const missing = await inScratch(bare, () => foundry(bare, ["install-skills", "--print"], { cwd: bare.root }));
  assert.equal(missing.code, 4, missing.out);
  assert.match(missing.stderr, /FND-E090[^\n]*tools\/entry\/skill\/SKILL\.md is not in this Foundry checkout/);
  const both = await run(s, ["--print", "--user"]);
  assert.equal(both.code, 2);
  const relative = await run(s, ["--user"], { HOME: "user" });
  assert.equal(relative.code, 4, relative.out);
  assert.match(relative.stderr, /HOME is not an absolute path/);
  assert.equal(snapshot(s.root, { skip: ["kit"] }).some((l) => l.includes("SKILL.md")), false, "nothing was written relative to the working directory");
});
