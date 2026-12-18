// Test helpers: scratch directories, throwaway git repositories, captured CLI io and a small JSON Schema checker
// (enough of draft 2020-12 for the two report schemas, so the tests need no package).
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const MODULE_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
export const NODE = process.execPath;

/** A scratch directory removed when the test ends. */
export function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), "rg-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** Write files `{relPath: content}` under dir. */
export function writeTree(dir, files) {
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), body);
  }
}

export function git(dir, ...args) {
  return execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "-c", "init.defaultBranch=main", ...args], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

/** A git repository with `tracked` committed and `untracked` written afterwards. */
export function gitRepo(t, tracked, untracked = {}) {
  const dir = scratch(t);
  git(dir, "init", "-q");
  writeTree(dir, tracked);
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "fixture");
  writeTree(dir, untracked);
  return dir;
}

/** Captured io for gateMain/integrityMain. */
export function captureIo(cwd, now) {
  const out = [];
  const err = [];
  return { io: { cwd, out: (l) => out.push(l), err: (l) => err.push(l), ...(now ? { now } : {}) }, out, err, all: () => [...out, ...err].join("\n") };
}

export const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
export const schema = (name) => readJson(join(MODULE_DIR, "schema", name));

/** Validate `value` against a schema subset (type, const, enum, required, properties, additionalProperties, items, pattern, minimum, maximum, minLength, propertyNames). Returns error strings. */
export function validate(value, s, at = "$") {
  const errors = [];
  const typeOf = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v);
  if (s.type) {
    const types = [s.type].flat();
    const t = typeOf(value);
    if (!types.includes(t) && !(t === "integer" && types.includes("number"))) return [`${at}: type ${t}, want ${types.join("|")}`];
  }
  if ("const" in s && value !== s.const) errors.push(`${at}: not ${JSON.stringify(s.const)}`);
  if (s.enum && !s.enum.includes(value)) errors.push(`${at}: ${JSON.stringify(value)} not in enum`);
  if (typeof value === "string") {
    if (s.pattern && !new RegExp(s.pattern).test(value)) errors.push(`${at}: does not match ${s.pattern}`);
    if (s.minLength !== undefined && value.length < s.minLength) errors.push(`${at}: too short`);
  }
  if (typeof value === "number") {
    if (s.minimum !== undefined && value < s.minimum) errors.push(`${at}: below minimum`);
    if (s.maximum !== undefined && value > s.maximum) errors.push(`${at}: above maximum`);
  }
  if (Array.isArray(value) && s.items) value.forEach((v, i) => errors.push(...validate(v, s.items, `${at}[${i}]`)));
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const k of s.required ?? []) if (!(k in value)) errors.push(`${at}: missing ${k}`);
    for (const [k, v] of Object.entries(value)) {
      if (s.propertyNames) errors.push(...validate(k, s.propertyNames, `${at}.<key ${k}>`));
      if (s.properties && k in s.properties) errors.push(...validate(v, s.properties[k], `${at}.${k}`));
      else if (s.additionalProperties === false) errors.push(`${at}: unexpected key ${k}`);
      else if (s.additionalProperties && typeof s.additionalProperties === "object") errors.push(...validate(v, s.additionalProperties, `${at}.${k}`));
    }
  }
  return errors;
}
