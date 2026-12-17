// The app's CLAUDE.md Foundry block. Only the text between the two markers is ever replaced; every byte above and below
// them is the app's and stays as written. A file without markers gets the block appended; broken markers are refused.
import { fail } from "../../cli/src/index.mjs";
import { roots } from "./lock.mjs";

export const BEGIN = "<!-- foundry:begin -->";
export const END = "<!-- foundry:end -->";
export const CLAUDE_FILE = "CLAUDE.md";

const count = (text, needle) => text.split(needle).length - 1;

/** Replace the block body (or append a block). Text outside the markers is returned unchanged, byte for byte. */
export function spliceBlock(text, body) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const block = body.split("\n").join(eol);
  const begins = count(text, BEGIN);
  const ends = count(text, END);
  if (begins === 0 && ends === 0) {
    const lead = text.length === 0 ? "" : text.endsWith("\n") ? eol : `${eol}${eol}`;
    return `${text}${lead}${BEGIN}${eol}${block}${eol}${END}${eol}`;
  }
  const start = text.indexOf(BEGIN);
  const end = text.indexOf(END);
  if (begins !== 1 || ends !== 1 || end < start) fail("FND-E024", { path: `${CLAUDE_FILE} (broken markers: keep one foundry:begin line before one foundry:end line and reword any other mention)` });
  return `${text.slice(0, start + BEGIN.length)}${eol}${block}${eol}${text.slice(end)}`;
}

/** The block body: commands, installed modules with their AGENT.md, the stamped rules and the upgrade procedure. */
export function renderBlock(lock) {
  const rows = roots(lock).flatMap((root) => Object.keys(root.modules).sort().map((id) => {
    const m = root.modules[id];
    const agent = Object.hasOwn(m.files, "AGENT.md") ? `${root.dest}/${id}/AGENT.md` : "(no AGENT.md)";
    return `| ${id} | ${m.version} | ${m.install} | ${agent} |`;
  }));
  return [
    "## Foundry",
    "",
    `Generated from template \`${lock.template.id}\` ${lock.template.version}. Foundry lives at \`$FOUNDRY_HOME\`; run it as \`node "$FOUNDRY_HOME/bin/foundry.mjs" <command>\` (alias \`foundry\`). This block is rewritten by \`foundry new\`, \`add\`, \`remove\` and \`wire\`; write your own notes outside the markers.`,
    "",
    "Commands: `npm run verify` (typecheck and app tests), `foundry wire --check`, `foundry env --prod`, `foundry add <id>`, `foundry remove <id>`, `foundry status`.",
    "",
    "| module | version | install | read first |",
    "|---|---|---|---|",
    ...(rows.length > 0 ? rows : ["| (none) | | | |"]),
    "",
    "Rules:",
    "1. Tokens only: no colour literals or palette classes; modes and themes are data.",
    "2. `foundry.lock.json` is the truth about what is installed; never edit it by hand.",
    "3. Managed modules are never edited; customise through ports and config.",
    "4. Config is read only through the module's `env.ts`; no `process.env` elsewhere; no default for a secret.",
    "5. SQL migrations are hand-written, append-only and numbered; never edit a released one.",
    "6. Every route is default-deny; add it to the route table and the permission registry.",
    "7. Errors go through `core-errors`; server actions return result unions and never throw user-facing errors.",
    "8. Money is integer minor units with the `core-money` helpers; time goes through `core-time`.",
    "9. Webhooks, sessions, password hashing, rate limiting, CSRF and headers, SSRF-safe fetching, audit logging and migrations are never hand-written: use the module.",
    "10. If no module fits, build it in the app, record it under \"Foundry gaps\" in docs/PROGRESS.md, and backport later.",
    "",
    `Do not hand-write: \`${lock.dest}/_generated/**\`, \`.env.example\`, generated route stubs (\`foundry wire\` owns them). \`.foundry/base/\` is not source: never read, search or edit it.`,
    "",
    "Fixing a module: fix it in Foundry (regression test, patch bump, CHANGELOG `[fix]` or `[security]`), then `foundry upgrade <id>` here; a fix made here first goes home with `foundry backport <id>`.",
  ].join("\n");
}
