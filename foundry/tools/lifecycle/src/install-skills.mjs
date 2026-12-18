// `foundry install-skills --print|--user`: the opt-in Claude skill. Nothing runs implicitly: with no flag the command
// refuses; --print shows exactly what --user would write and writes nothing; --user writes the skill file and appends
// one pointer line to ~/.claude/CLAUDE.md (once). The skill text is tools/entry/skill/SKILL.md of this checkout.
import { existsSync, lstatSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { EXIT, fail, usage, writeFileAtomic } from "../../cli/src/index.mjs";

export const spec = {
  name: "install-skills",
  usage: "install-skills --print | --user",
  summary: "Show (--print) or write (--user) the opt-in Claude skill and one pointer line in ~/.claude; never implicit",
  positionals: { min: 0, max: 0 },
  flags: {
    print: { type: "boolean", doc: "print every path and the exact text that --user would write; write nothing" },
    user: { type: "boolean", doc: "write ~/.claude/skills/foundry/SKILL.md and one pointer line in ~/.claude/CLAUDE.md" },
  },
};

export const SKILL_SOURCE = "tools/entry/skill/SKILL.md";
export const POINTER = "- Foundry: when building or changing an app made with Foundry, read ~/.claude/skills/foundry/SKILL.md first.";

/** What --user writes: { skillPath, skill, claudePath, pointerNeeded }. */
export function skillPlan(home, env) {
  const source = join(home, SKILL_SOURCE);
  if (!existsSync(source)) fail("FND-E090", { detail: `${SKILL_SOURCE} is not in this Foundry checkout (the foundry-entry unit ships it); nothing was written` });
  const skill = readFileSync(source, "utf8");
  const user = typeof env.HOME === "string" && env.HOME !== "" ? env.HOME : homedir();
  if (!isAbsolute(user)) fail("FND-E090", { detail: "HOME is not an absolute path, so ~/.claude cannot be located; set HOME to your home directory. Nothing was written" });
  const base = join(user, ".claude");
  const claudePath = join(base, "CLAUDE.md");
  const claude = existsSync(claudePath) ? readFileSync(claudePath, "utf8") : "";
  return { base, skillPath: join(base, "skills", "foundry", "SKILL.md"), skill, claudePath, claude, pointerNeeded: !claude.split(/\r?\n/).includes(POINTER) };
}

/** Refuse to write through a link (the file or any directory up to ~/.claude) or over something that is not a file. */
function assertPlain(path, base) {
  for (let p = path; ; p = dirname(p)) {
    let st = null;
    try { st = lstatSync(p); } catch { st = null; }
    if (st?.isSymbolicLink()) fail("FND-E090", { detail: `${p} is a symbolic link; install-skills writes only plain files and directories` });
    if (st && p === path && !st.isFile()) fail("FND-E090", { detail: `${p} exists and is not a file` });
    if (p === base || p === dirname(p)) return;
  }
}

export async function run(ctx) {
  if (ctx.flags.print && ctx.flags.user) usage("choose one of --print and --user");
  if (!ctx.flags.print && !ctx.flags.user) usage("install-skills never runs implicitly: --print shows what it would write, --user writes it");
  const plan = skillPlan(ctx.home, ctx.env);
  const lines = [`would write ${plan.skillPath} (${Buffer.byteLength(plan.skill)} bytes)`, `would ${plan.pointerNeeded ? "append one line to" : "leave unchanged"} ${plan.claudePath}`];
  if (ctx.flags.print) {
    ctx.out.respond({ ok: true, writes: [{ path: plan.skillPath, text: plan.skill }, ...(plan.pointerNeeded ? [{ path: plan.claudePath, append: POINTER }] : [])] },
      [...lines, "", `--- ${plan.skillPath}`, ...plan.skill.replace(/\n$/, "").split("\n"), "", ...(plan.pointerNeeded ? [`--- ${plan.claudePath} (appended line)`, POINTER] : []), "", "nothing was written (--user writes it)"]);
    return EXIT.ok;
  }
  assertPlain(plan.skillPath, plan.base);
  assertPlain(plan.claudePath, plan.base);
  writeFileAtomic(plan.skillPath, plan.skill);
  if (plan.pointerNeeded) writeFileAtomic(plan.claudePath, `${plan.claude}${plan.claude === "" || plan.claude.endsWith("\n") ? "" : "\n"}${POINTER}\n`);
  ctx.out.respond({ ok: true, wrote: [plan.skillPath, ...(plan.pointerNeeded ? [plan.claudePath] : [])] },
    [`wrote ${plan.skillPath}`, plan.pointerNeeded ? `appended one pointer line to ${plan.claudePath}` : `${plan.claudePath} already has the pointer line`]);
  return EXIT.ok;
}
