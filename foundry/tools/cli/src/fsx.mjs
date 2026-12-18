// File and process helpers shared by every command (one copy, never a second loader). Zero dependencies.
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";
import { fail, usage } from "./errors.mjs";

export const MODULE_ID = /^[a-z][a-z0-9-]*$/;

/** Module, unit and template ids become directory names: only this alphabet reaches a path join. */
export function assertId(id, what = "module id") {
  if (typeof id !== "string" || !MODULE_ID.test(id)) usage(`${what} "${String(id).slice(0, 60)}" must match [a-z][a-z0-9-]*`);
  return id;
}

/** Parse a JSON file. A failure names the file and the reason class, never a snippet of the content. */
export function readJson(path, home) {
  const label = home ? relative(home, path) : path;
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch (err) {
    fail("FND-E090", { detail: `cannot read ${label} (${err.code ?? "error"})` });
  }
  try {
    return JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch {
    return fail("FND-E090", { detail: `${label} is not valid JSON` });
  }
}

export const readJsonIf = (path, home) => (isFile(path) ? readJson(path, home) : null);
export const isFile = (path) => { try { return statSync(path).isFile(); } catch { return false; } };
export const isDir = (path) => { try { return statSync(path).isDirectory(); } catch { return false; } };
export const sha256 = (data) => createHash("sha256").update(data).digest("hex");
export const fileHash = (path) => sha256(readFileSync(path));

/** Write JSON atomically: serialise first, write a temp file in the same directory, fsync, rename over the target. */
export function writeJsonAtomic(path, data, indent = 2) {
  writeFileAtomic(path, `${JSON.stringify(data, null, indent)}\n`);
}

export function writeFileAtomic(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = join(dirname(path), `.${basename(path)}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`);
  let fd;
  try {
    fd = openSync(tmp, "w", 0o644);
    writeSync(fd, text);
    fsyncSync(fd);
    closeSync(fd);
    fd = undefined;
    renameSync(tmp, path);
  } catch (err) {
    if (fd !== undefined) closeSync(fd);
    rmSync(tmp, { force: true });
    throw err;
  }
}

/** Parse KEY=VALUE lines (optional export, quotes, comments). Existing variables are never overwritten. */
export function loadEnv(path, target = process.env) {
  const applied = [];
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return applied;
  }
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m || line.trimStart().startsWith("#")) continue;
    let value = m[2];
    const quote = value[0];
    if ((quote === '"' || quote === "'") && value.endsWith(quote) && value.length >= 2) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, "");
    if (!Object.hasOwn(target, m[1])) {
      target[m[1]] = value;
      applied.push(m[1]);
    }
  }
  return applied;
}

/** Run a program with an argv array. Never a shell: arguments cannot become commands (shell is forced off). */
export function run(cmd, args = [], opts = {}) {
  try {
    const stdout = execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024, ...opts, shell: false });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    return { status: typeof err.status === "number" ? err.status : 1, stdout: err.stdout ?? "", stderr: err.stderr ?? String(err.message), error: err.code };
  }
}

const SKIP_DIRS = new Set(["node_modules", ".verify", ".git"]);

/** Every file under dir (relative, forward slashes, sorted), skipping node_modules, .verify and .git. */
export function walk(dir, base = dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, base, out);
    else if (entry.isFile()) out.push(relative(base, full).split(sep).join("/"));
  }
  return out;
}

/** The copy set of a module: every file except PROVENANCE.md, a builder's PINS-REQUEST.json and the manifest's files.exclude entries. */
export function copySet(moduleDir, manifest = {}, { noTests = false } = {}) {
  const exclude = new Set(["PROVENANCE.md", "PINS-REQUEST.json", ...(manifest.files?.exclude ?? [])]);
  return walk(moduleDir).filter((file) => !exclude.has(file) && !exclude.has(basename(file)) && !(noTests && file.startsWith("test/")));
}

/** npm invocation that needs no shell on any platform: the npm CLI script through node when it sits beside node. */
export function npmCommand() {
  const cli = join(dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
  return process.platform === "win32" && isFile(cli) ? [process.execPath, [cli]] : ["npm", []];
}
