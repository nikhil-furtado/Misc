// Public surface of tools/schema: load the contract files and validate documents against them.
// Everything here is read-only data plus pure functions; nothing touches the network or the app tree.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compile, formatErrors, printable, SchemaError } from "./validate.mjs";
import { pinsProblems, templateProblems } from "./semantic.mjs";
import { loadExternalsMap as loadExternalsEntries } from "./externals.mjs";

export { compile, validate, formatErrors, printable, SchemaError } from "./validate.mjs";
export { templateProblems, pinsProblems } from "./semantic.mjs";
export { classifyExternal, externalPackages } from "./externals.mjs";

export const SCHEMA_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
export const FOUNDRY_ROOT = join(SCHEMA_DIR, "..", "..");
export const SCHEMA_KINDS = ["module", "theme", "template", "recipe", "lock", "registry", "pins"];

const cache = new Map();
function readJson(path) {
  let value = cache.get(path);
  if (value === undefined) { value = JSON.parse(readFileSync(path, "utf8")); cache.set(path, value); }
  return value;
}

export const loadSchema = (kind) => {
  if (!SCHEMA_KINDS.includes(kind)) throw new SchemaError(`unknown schema kind "${kind}"`);
  return readJson(join(SCHEMA_DIR, `${kind}.schema.json`));
};
export const loadCapabilities = () => readJson(join(SCHEMA_DIR, "capabilities.json")).capabilities;
export const loadAliases = () => readJson(join(SCHEMA_DIR, "aliases.json")).aliases;
export const loadSynonyms = () => readJson(join(SCHEMA_DIR, "synonyms.json")).synonyms;
export const loadErrors = () => readJson(join(SCHEMA_DIR, "errors.json")).errors;
export const loadExternalsMap = () => loadExternalsEntries(SCHEMA_DIR);
export const loadPins = () => readJson(join(FOUNDRY_ROOT, "pins.json"));

const validators = new Map();
/**
 * Validate a parsed document. `kind` is one of SCHEMA_KINDS. Returns { valid, errors } where each error is
 * { path, keyword, message }; templates and pins also run their cross-field rules.
 */
export function validateDocument(kind, data) {
  let fn = validators.get(kind);
  if (!fn) { fn = compile(loadSchema(kind)); validators.set(kind, fn); }
  const result = fn(data);
  if (!result.valid) return result;
  const extra = kind === "template" ? templateProblems(data) : kind === "pins" ? pinsProblems(data) : [];
  return extra.length === 0 ? result : { valid: false, errors: extra.map((p) => ({ ...p, keyword: "semantic" })) };
}

/** Resolve an id through aliases.json: { ids, kind, disposition } or null when it is not an alias. */
export function resolveAlias(id) {
  const table = loadAliases();
  const entry = Object.hasOwn(table, id) ? table[id] : undefined;
  return entry === undefined ? null : { ids: [...entry.to], kind: entry.kind, disposition: entry.disposition };
}

// A parameter value is untrusted text (a file name, a module id typed by a user, a manifest field). Whitespace runs
// become one space, every remaining control, format (bidi override, zero-width) or separator character becomes a
// visible \uXXXX escape, and the result is cut to 200 characters, so a value cannot add a line, move the cursor,
// erase the cause line or reorder what the reader sees.
const oneLine = (v) => printable(String(v).replace(/\s+/g, " ").trim()).slice(0, 200);

/**
 * Fill an errors.json entry. Throws on an unknown code or a missing parameter so a call site cannot print a
 * half-filled message. Parameter values are collapsed to one printable line, which keeps the output at one cause
 * line and one Fix line whatever the caller passes (INV-foundry-schemas-11).
 */
export function formatFndError(code, params = {}) {
  const table = loadErrors();
  const entry = Object.hasOwn(table, code) ? table[code] : undefined;
  if (entry === undefined) throw new SchemaError(`unknown error code ${code}`);
  for (const name of entry.params) if (!Object.hasOwn(params, name)) throw new SchemaError(`${code} needs parameter "${name}"`);
  const fill = (text) => text.replace(/\{([a-z_]+)\}/g, (_, name) => oneLine(params[name]));
  const cause = fill(entry.cause);
  const fix = fill(entry.fix);
  return { code, exit: entry.exit, cause, fix, lines: [`${code} ${cause}`, `Fix: ${fix}`] };
}

/** Convenience for CLIs: validate and return the human lines (empty when valid). */
export function describeProblems(kind, data) {
  const { valid, errors } = validateDocument(kind, data);
  return valid ? [] : formatErrors(errors);
}
