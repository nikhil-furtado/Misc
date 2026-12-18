#!/usr/bin/env node
// init: stamp the agent docs into a project (run from the kit, never stamped itself).
//   node bin/init.mjs --name <project> [--dir .] [--profile lite|full] [--packs money,tenancy] [--trailer <text>]
//                     [--verify-command <cmd>] [--dry-run] [--force-pointer] [--json]
// Idempotent and never overwrites: an existing file is kept and reported; .claude/settings.json is merged (existing keys
// win, hooks are not duplicated) and .gitignore gains only missing lines. --dry-run writes nothing. --force-pointer
// rewrites AGENTS.md alone, because it is generated. Parameters fill {{placeholders}}; a line whose placeholder is
// empty is dropped (so no commit trailer is stamped unless one is given); an unknown placeholder is an error.
// The checks copied to tools/agent-docs/ are recorded with their hash in tools/agent-docs/stamp.json: a re-run (after a
// kit upgrade) replaces a copy that still matches its recorded hash and keeps, and reports, one that was edited.
// Nothing is written through a symbolic link, and an existing settings file that is not JSON is a usage error.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { absolutePathLines, args, linesOf, main, projectDir, readIf, sha256, symlinkOnPath, UsageError } from "./_lib.mjs";
import { mergeSettings, withIgnoreLines } from "./_skills.mjs";

export const KIT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
export const PROFILES = ["lite", "full"];
export const STAMP_FILE = "tools/agent-docs/stamp.json";

/** The recorded hashes of stamped copies ({} when there is no record or it is unreadable). */
function stampRecord(dir) {
  try {
    const r = JSON.parse(readIf(join(dir, STAMP_FILE)) ?? "{}");
    return r && typeof r.files === "object" && r.files !== null ? r.files : {};
  } catch {
    return {};
  }
}

function parseSettings(rel, text) {
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new UsageError(`${rel} exists but is not valid JSON; fix or remove it, then run init again (nothing was written)`);
  }
}

/** The stamp list of the kit. */
export const loadIndex = (kit = KIT_DIR) => JSON.parse(readFileSync(join(kit, "templates", "index.json"), "utf8"));

/** Table rows of a pack file under one heading ("Rule" or "Invariant"). */
export function packRows(text, heading) {
  let on = false;
  const rows = [];
  for (const { t } of linesOf(text)) {
    if (/^##\s/.test(t)) on = t.replace(/^##\s+/, "").trim().toLowerCase() === heading.toLowerCase();
    else if (on && t.trim().startsWith("|")) rows.push(t.trim());
  }
  return rows;
}

/** Fill {{key}} placeholders; drop a line whose placeholder value is empty; refuse unknown placeholders. */
export function render(text, values) {
  const out = [];
  for (const line of text.split("\n")) {
    const keys = [...line.matchAll(/\{\{\s*([\w.-]+)\s*\}\}/g)].map((m) => m[1]);
    const unknown = keys.find((k) => !Object.hasOwn(values, k));
    if (unknown) throw new UsageError(`template placeholder {{${unknown}}} has no value`);
    if (keys.some((k) => values[k] === "")) continue;
    out.push(line.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, k) => values[k]));
  }
  return out.join("\n");
}

function checkParam(name, value, max) {
  if (/[\r\n]/.test(value) || value.includes("{{") || value.length > max) throw new UsageError(`--${name} is one line of at most ${max} characters without {{`);
  if (absolutePathLines(value).length > 0) throw new UsageError(`--${name} must not contain a machine-local path`);
}

/** Plan every action: [{to, action: create|keep|merge|unchanged|rewrite, text?}]. */
export function plan(dir, { name, profile = "lite", packs = [], trailer = "", verifyCommand = "npm run verify", forcePointer = false, kit = KIT_DIR }) {
  if (!PROFILES.includes(profile)) throw new UsageError("--profile is lite or full");
  checkParam("name", name, 60);
  checkParam("trailer", trailer, 200);
  checkParam("verify-command", verifyCommand, 120);
  const index = loadIndex(kit);
  const ruleRows = [];
  const invRows = [];
  for (const p of packs) {
    if (!Object.hasOwn(index.packs, p)) throw new UsageError(`unknown pack ${p.slice(0, 30)}; packs: ${Object.keys(index.packs).join(", ")}`);
    const text = readFileSync(join(kit, index.packs[p]), "utf8");
    ruleRows.push(...packRows(text, "Rule"));
    invRows.push(...packRows(text, "Invariant"));
  }
  const values = { project_name: name, verify_command: verifyCommand, commit_trailer: trailer, pack_rules: ruleRows.join("\n"), pack_invariants: invRows.join("\n") };
  const actions = [];
  const recorded = stampRecord(dir);
  const stamps = {};
  for (const s of index.stamp) {
    if (s.profiles && !s.profiles.includes(profile)) continue;
    const to = normalize(s.to);
    if (isAbsolute(to) || to.startsWith("..")) throw new Error(`stamp target ${s.to} escapes the project`);
    const link = symlinkOnPath(dir, to);
    if (link) throw new UsageError(`${to} passes through the symbolic link ${link}; init writes only real paths inside the project (nothing was written)`);
    const current = readIf(join(dir, to));
    if (s.mode === "lines") {
      const next = withIgnoreLines(current, s.lines);
      actions.push({ to, action: next === (current ?? "") ? "unchanged" : current === null ? "create" : "merge", text: next });
      continue;
    }
    const source = readFileSync(join(kit, s.from), "utf8");
    const text = s.mode === "copy" ? source : render(source, values);
    if (s.mode === "merge-json" && current !== null) {
      const merged = `${JSON.stringify(mergeSettings(parseSettings(to, current), JSON.parse(text)), null, 2)}\n`;
      actions.push({ to, action: merged === current ? "unchanged" : "merge", text: merged });
    } else if (s.mode === "copy") {
      const pristine = current !== null && recorded[to] === sha256(current);
      const action = current === null ? "create" : current === text ? "unchanged" : pristine ? "update" : "keep";
      actions.push({ to, action, text, edited: action === "keep" });
      if (action !== "keep") stamps[to] = sha256(text);
      else if (typeof recorded[to] === "string") stamps[to] = recorded[to];
    } else if (current === null) actions.push({ to, action: "create", text });
    else if (forcePointer && s.pointer === true && current !== text) actions.push({ to, action: "rewrite", text });
    else actions.push({ to, action: current === text ? "unchanged" : "keep" });
  }
  if (Object.keys(stamps).length > 0) {
    const text = `${JSON.stringify({ schema: 1, files: stamps }, null, 2)}\n`;
    const current = readIf(join(dir, STAMP_FILE));
    actions.push({ to: STAMP_FILE, action: current === null ? "create" : current === text ? "unchanged" : "rewrite", text });
  }
  return actions;
}

/** Apply a plan; returns the actions. */
export function init(dir, opts) {
  const actions = plan(dir, opts);
  if (!opts.dryRun) for (const a of actions) if (["create", "merge", "rewrite", "update"].includes(a.action)) {
    mkdirSync(dirname(join(dir, a.to)), { recursive: true });
    writeFileSync(join(dir, a.to), a.text);
  }
  return actions;
}

export async function run(argv, out = process.stdout) {
  const a = args(argv, {
    dir: { type: "string" }, name: { type: "string" }, profile: { type: "string" }, packs: { type: "string" }, trailer: { type: "string" },
    "verify-command": { type: "string" }, "dry-run": { type: "boolean" }, "force-pointer": { type: "boolean" },
  });
  if (a.help) { out.write("node init.mjs --name <project> [--dir .] [--profile lite|full] [--packs a,b] [--trailer <text>] [--verify-command <cmd>] [--dry-run] [--force-pointer] [--json]\n"); return 0; }
  if (!a.name) throw new UsageError("--name <project> is required");
  const actions = init(projectDir(a.dir), {
    name: a.name, profile: a.profile ?? "lite", packs: (a.packs ?? "").split(",").map((p) => p.trim()).filter(Boolean), trailer: a.trailer ?? "",
    verifyCommand: a["verify-command"] ?? "npm run verify", forcePointer: Boolean(a["force-pointer"]), dryRun: Boolean(a["dry-run"]),
  });
  if (a.json) out.write(`${JSON.stringify({ tool: "init", dryRun: Boolean(a["dry-run"]), actions: actions.map(({ to, action }) => ({ to, action })) }, null, 2)}\n`);
  else for (const x of actions) out.write(`${a["dry-run"] ? "would " : ""}${x.action} ${x.to}${x.action === "keep" ? (x.edited ? " (edited since it was stamped; not updated, compare it with the kit)" : " (exists; never overwritten)") : ""}\n`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main((argv) => run(argv));
