// C03 AGENT.md lint (FRAMEWORK-SPEC 4.8): the six fixed headings in order and no others at that level, at most 90
// lines, every export of the entry file named under Wire or Gotchas, every `foundry <command>` shown is a real
// command, Install names `foundry add <id>` and the env names the module adds, no unfilled stamp marker, and the
// generated blocks are balanced (their content is C17's).
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { isFile } from "../../cli/src/index.mjs";
import { commandNames } from "../../cli/src/commands.mjs";
import { checkMain, finding, lineOf } from "../lib/findings.mjs";
import { exportsOf } from "../lib/source.mjs";

export const meta = {
  id: "C03", title: "AGENT.md lint", fast: true, minScanned: 1,
  applies: (s) => (s.type === "unit" && !isFile(join(s.dir, "AGENT.md")) ? "tooling unit documented by README.md" : true),
};

/** The `##` sections of a markdown text: [{ title, line, body }]. */
export function sections(text) {
  const out = [];
  text.split("\n").forEach((line, i) => {
    const h = /^##[ \t]+(.+?)[ \t]*$/.exec(line);
    if (h) out.push({ title: h[1], line: i + 1, body: "" });
    else if (out.length > 0) out[out.length - 1].body += `${line}\n`;
  });
  return out;
}

/** The text inside code fences and inline code spans: where commands are shown. */
const codeText = (text) => [...text.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map((m) => m[1]).join("\n") + "\n" + [...text.replace(/```[\s\S]*?```/g, "").matchAll(/`([^`\n]+)`/g)].map((m) => m[1]).join("\n");

/** The entry file whose exports AGENT.md must name. */
export function entryFile(subject) {
  if (subject.type === "unit") return ["src/index.mjs", "index.mjs"].map((f) => join(subject.dir, f)).find(isFile) ?? null;
  const main = subject.manifest?.exports?.["."];
  return typeof main === "string" && /\.(?:ts|tsx|mjs|js|py)$/.test(main) && isFile(join(subject.dir, main)) ? join(subject.dir, main) : null;
}

export function check(subject, ctx) {
  const file = "AGENT.md";
  const path = join(subject.dir, file);
  if (!isFile(path)) return { findings: [finding("C03.missing", file, 0, "AGENT.md is missing")], scanned: 1 };
  const text = readFileSync(path, "utf8");
  const findings = [];
  const lineCount = text.replace(/\n$/, "").split("\n").length;
  if (lineCount > ctx.rules.agentMaxLines) findings.push(finding("C03.too-long", file, ctx.rules.agentMaxLines + 1, `AGENT.md has ${lineCount} lines; the limit is ${ctx.rules.agentMaxLines}`));
  const secs = sections(text);
  const want = ctx.rules.requiredHeadings;
  const titles = secs.map((s) => s.title);
  for (const s of secs) if (!want.includes(s.title)) findings.push(finding("C03.heading-unexpected", file, s.line, `heading "${s.title.slice(0, 40)}" is not one of the fixed headings (${want.join(", ")})`));
  const present = titles.filter((t) => want.includes(t));
  for (const h of want) if (!titles.includes(h)) findings.push(finding("C03.heading-missing", file, 0, `heading "## ${h}" is missing`));
  if (new Set(present).size !== present.length) findings.push(finding("C03.heading-duplicate", file, 0, "a fixed heading appears twice"));
  else if (present.join("|") !== want.filter((h) => present.includes(h)).join("|")) findings.push(finding("C03.heading-order", file, 0, `headings must come in this order: ${want.join(", ")}`));
  for (const [i, line] of text.split("\n").entries()) if (/\bFILL:/.test(line)) findings.push(finding("C03.unfilled", file, i + 1, "an unfilled stamp marker (FILL:) is still in AGENT.md"));
  const named = secs.filter((s) => ["Wire", "Gotchas"].includes(s.title)).map((s) => s.body).join("\n");
  const entry = entryFile(subject);
  const exported = entry ? exportsOf(entry).filter((n) => n !== "default") : [];
  for (const name of exported) if (!new RegExp(`(?<![\\w$])${name.replace(/\$/g, "\\$")}(?![\\w$])`).test(named)) findings.push(finding("C03.export-unnamed", file, 0, `export ${name} of the entry file is not named under Wire or Gotchas`));
  const known = new Set(commandNames());
  const code = codeText(text);
  for (const m of code.matchAll(/(?:^|[\s`$("'])(?:foundry|bin\/foundry\.mjs["']?)[ \t]+([a-z][a-z0-9-]*)/gm)) {
    if (!known.has(m[1])) findings.push(finding("C03.command-unknown", file, lineOf(text, m[0].trim()), `"foundry ${m[1]}" is not a command in foundry help`));
  }
  if (subject.type === "module" && subject.manifest) {
    const install = secs.find((s) => s.title === "Install")?.body ?? "";
    if (!install.includes(`foundry add ${subject.id}`)) findings.push(finding("C03.install-line", file, secs.find((s) => s.title === "Install")?.line ?? 0, `Install must show \`foundry add ${subject.id}\``));
    for (const e of subject.manifest.env ?? []) if (!install.includes(e.name)) findings.push(finding("C03.install-env", file, 0, `Install does not name the env variable ${e.name} the module adds`));
  }
  const begins = (text.match(/<!--\s*foundry:generated:[a-z-]+\s*-->/g) ?? []).length;
  const ends = (text.match(/<!--\s*\/foundry:generated:[a-z-]+\s*-->/g) ?? []).length;
  if (begins !== ends) findings.push(finding("C03.generated-unbalanced", file, 0, "a generated block opens without closing (or the reverse)"));
  return { findings, scanned: lineCount + exported.length };
}

await checkMain(meta, import.meta.url);
