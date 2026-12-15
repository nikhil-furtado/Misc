// Dependency-free JSON Schema validator for the draft 2020-12 subset the Foundry schemas use.
//
// Design rules (each one is a tested invariant, see test/validator.test.mjs):
// - Fail closed on the schema side: a keyword this file does not implement is a SchemaError,
//   never silently ignored. A typo such as "additionalProperites" would otherwise disable a rule.
// - Error messages never contain an instance value. Only paths, property names and schema-side
//   expectations are reported, so validating a manifest that carries a secret cannot leak it. A property
//   name is printed with control, format and line-separator characters escaped, so one error is always one line.
// - Deterministic: errors come out in schema keyword order, then property order.

export class SchemaError extends Error {
  constructor(message) {
    super(message);
    this.name = "SchemaError";
  }
}

const ANNOTATIONS = new Set([
  "$schema", "$id", "$comment", "$defs", "title", "description", "default", "examples", "deprecated", "readOnly", "writeOnly",
]);
const KEYWORDS = new Set([
  "type", "enum", "const", "pattern", "minLength", "maxLength", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum",
  "required", "properties", "additionalProperties", "patternProperties", "propertyNames", "minProperties", "maxProperties",
  "items", "minItems", "maxItems", "uniqueItems", "contains", "allOf", "anyOf", "oneOf", "not", "if", "then", "else",
  "dependentRequired", "$ref",
]);
const TYPES = new Set(["string", "number", "integer", "boolean", "null", "array", "object"]);
const MAX_REF_DEPTH = 32;
const MAX_ENUM_LISTED = 12;

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

function typeOf(v) {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  return typeof v;
}

function matchesType(name, v) {
  const t = typeOf(v);
  if (name === "integer") return t === "number" && Number.isInteger(v);
  return name === t;
}

export function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => Object.hasOwn(b, k) && deepEqual(a[k], b[k]));
}

// Text that reaches a terminal or a log must not be able to move the cursor, erase a line, add a line or reorder
// what the reader sees. Control characters (ESC, BEL, NUL, DEL, the C1 range including NEL), format characters (the
// bidirectional overrides and isolates, zero-width characters) and the Unicode line and paragraph separators are shown
// as \uXXXX text instead. The same function serves validation errors (INV-30) and FND errors (INV-11).
export const printable = (s) => String(s).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, (c) => {
  const code = c.codePointAt(0);
  return `\\u${code > 0xffff ? `{${code.toString(16)}}` : code.toString(16).padStart(4, "0")}`;
});
const escapePointer = (s) => printable(String(s).replace(/~/g, "~0").replace(/\//g, "~1"));

function resolveRef(root, ref, where) {
  if (typeof ref !== "string" || !ref.startsWith("#")) throw new SchemaError(`unsupported $ref at ${where}: only same-document references are allowed`);
  if (ref === "#") return root;
  if (!ref.startsWith("#/")) throw new SchemaError(`unsupported $ref at ${where}`);
  let node = root;
  for (const raw of ref.slice(2).split("/")) {
    const key = raw.replace(/~1/g, "/").replace(/~0/g, "~");
    if (!isObject(node) || !Object.hasOwn(node, key)) throw new SchemaError(`unresolvable $ref at ${where}`);
    node = node[key];
  }
  return node;
}

/** Walk the whole schema once: unknown keyword, bad pattern, dangling $ref and malformed keyword values all throw. */
function checkSchema(root, node = root, where = "#") {
  if (typeof node === "boolean") return;
  if (!isObject(node)) throw new SchemaError(`schema at ${where} must be an object or boolean`);
  const sub = (child, key) => checkSchema(root, child, `${where}/${key}`);
  for (const [key, value] of Object.entries(node)) {
    if (ANNOTATIONS.has(key)) {
      if (key === "$defs") for (const [name, def] of Object.entries(value)) sub(def, `$defs/${name}`);
      continue;
    }
    if (!KEYWORDS.has(key)) throw new SchemaError(`unsupported keyword "${key}" at ${where}`);
    switch (key) {
      case "type":
        for (const t of [].concat(value)) if (!TYPES.has(t)) throw new SchemaError(`unknown type at ${where}`);
        break;
      case "pattern":
        try { new RegExp(value, "u"); } catch { throw new SchemaError(`invalid pattern at ${where}`); }
        break;
      case "required":
        if (!Array.isArray(value) || !value.every((x) => typeof x === "string")) throw new SchemaError(`required at ${where} must be a string array`);
        break;
      case "enum":
        if (!Array.isArray(value) || value.length === 0) throw new SchemaError(`enum at ${where} must be a non-empty array`);
        break;
      case "properties":
      case "patternProperties":
        if (!isObject(value)) throw new SchemaError(`${key} at ${where} must be an object`);
        for (const [name, child] of Object.entries(value)) {
          if (key === "patternProperties") { try { new RegExp(name, "u"); } catch { throw new SchemaError(`invalid pattern property at ${where}`); } }
          sub(child, `${key}/${name}`);
        }
        break;
      case "items": case "additionalProperties": case "propertyNames": case "contains": case "not": case "if": case "then": case "else":
        sub(value, key);
        break;
      case "allOf": case "anyOf": case "oneOf":
        if (!Array.isArray(value) || value.length === 0) throw new SchemaError(`${key} at ${where} must be a non-empty array`);
        value.forEach((child, i) => sub(child, `${key}/${i}`));
        break;
      case "$ref":
        resolveRef(root, value, where);
        break;
      default:
    }
  }
}

const regexCache = new Map();
function regex(source) {
  let re = regexCache.get(source);
  if (!re) { re = new RegExp(source, "u"); regexCache.set(source, re); }
  return re;
}

function makeRun(root) {
  function run(schema, data, path, errors, depth) {
    if (schema === true) return true;
    if (schema === false) { errors.push({ path, keyword: "false", message: "is not allowed" }); return false; }
    let ok = true;
    const fail = (keyword, message, at = path) => { errors.push({ path: at, keyword, message }); ok = false; };
    const trial = (sub, value = data) => { const errs = []; const good = run(sub, value, path, errs, depth); return { good, errs }; };
    const t = typeOf(data);

    for (const [key, value] of Object.entries(schema)) {
      switch (key) {
        case "$ref": {
          if (depth > MAX_REF_DEPTH) throw new SchemaError("$ref chain is too deep (cycle?)");
          if (!run(resolveRef(root, value, "#"), data, path, errors, depth + 1)) ok = false;
          break;
        }
        case "type":
          if (![].concat(value).some((n) => matchesType(n, data))) fail("type", `must be ${[].concat(value).join(" or ")}`);
          break;
        case "enum":
          if (!value.some((x) => deepEqual(x, data))) {
            fail("enum", value.length <= MAX_ENUM_LISTED ? `must be one of ${JSON.stringify(value)}` : `must be one of the ${value.length} allowed values`);
          }
          break;
        case "const":
          if (!deepEqual(value, data)) fail("const", `must equal ${JSON.stringify(value)}`);
          break;
        case "pattern":
          if (t === "string" && !regex(value).test(data)) fail("pattern", `must match pattern ${value}`);
          break;
        case "minLength": if (t === "string" && [...data].length < value) fail("minLength", `must have at least ${value} characters`); break;
        case "maxLength": if (t === "string" && [...data].length > value) fail("maxLength", `must have at most ${value} characters`); break;
        case "minimum": if (t === "number" && data < value) fail("minimum", `must be at least ${value}`); break;
        case "maximum": if (t === "number" && data > value) fail("maximum", `must be at most ${value}`); break;
        case "exclusiveMinimum": if (t === "number" && data <= value) fail("exclusiveMinimum", `must be greater than ${value}`); break;
        case "exclusiveMaximum": if (t === "number" && data >= value) fail("exclusiveMaximum", `must be less than ${value}`); break;
        case "required":
          if (t === "object") for (const name of value) if (!Object.hasOwn(data, name)) fail("required", `missing required property "${name}"`);
          break;
        case "minProperties": if (t === "object" && Object.keys(data).length < value) fail("minProperties", `must have at least ${value} properties`); break;
        case "maxProperties": if (t === "object" && Object.keys(data).length > value) fail("maxProperties", `must have at most ${value} properties`); break;
        case "dependentRequired":
          if (t === "object") for (const [k, needs] of Object.entries(value)) {
            if (Object.hasOwn(data, k)) for (const n of needs) if (!Object.hasOwn(data, n)) fail("dependentRequired", `property "${k}" requires "${n}"`);
          }
          break;
        case "properties":
          if (t === "object") for (const [name, sub] of Object.entries(value)) {
            if (Object.hasOwn(data, name) && !run(sub, data[name], `${path}/${escapePointer(name)}`, errors, depth)) ok = false;
          }
          break;
        case "patternProperties":
          if (t === "object") for (const [pat, sub] of Object.entries(value)) {
            for (const name of Object.keys(data)) {
              if (regex(pat).test(name) && !run(sub, data[name], `${path}/${escapePointer(name)}`, errors, depth)) ok = false;
            }
          }
          break;
        case "additionalProperties":
          if (t === "object") {
            const named = schema.properties ?? {};
            const patterns = Object.keys(schema.patternProperties ?? {});
            for (const name of Object.keys(data)) {
              if (Object.hasOwn(named, name) || patterns.some((p) => regex(p).test(name))) continue;
              if (value === false) fail("additionalProperties", `unknown property "${printable(name)}"`);
              else if (!run(value, data[name], `${path}/${escapePointer(name)}`, errors, depth)) ok = false;
            }
          }
          break;
        case "propertyNames":
          if (t === "object") for (const name of Object.keys(data)) {
            const { good } = trial(value, name);
            if (!good) fail("propertyNames", `property name "${printable(name)}" is not allowed`);
          }
          break;
        case "items":
          if (t === "array") data.forEach((item, i) => { if (!run(value, item, `${path}/${i}`, errors, depth)) ok = false; });
          break;
        case "minItems": if (t === "array" && data.length < value) fail("minItems", `must have at least ${value} items`); break;
        case "maxItems": if (t === "array" && data.length > value) fail("maxItems", `must have at most ${value} items`); break;
        case "uniqueItems":
          if (value === true && t === "array" && data.some((x, i) => data.findIndex((y) => deepEqual(x, y)) !== i)) fail("uniqueItems", "items must be unique");
          break;
        case "contains":
          if (t === "array" && !data.some((item) => run(value, item, path, [], depth))) fail("contains", "must contain at least one matching item");
          break;
        case "allOf":
          for (const sub of value) if (!run(sub, data, path, errors, depth)) ok = false;
          break;
        case "anyOf": {
          const results = value.map((sub) => trial(sub));
          if (!results.some((r) => r.good)) {
            const best = results.reduce((a, b) => (b.errs.length < a.errs.length ? b : a));
            errors.push(...best.errs);
            fail("anyOf", "must match at least one of the allowed shapes");
          }
          break;
        }
        case "oneOf": {
          const results = value.map((sub) => trial(sub));
          const matched = results.filter((r) => r.good).length;
          if (matched === 0) {
            const best = results.reduce((a, b) => (b.errs.length < a.errs.length ? b : a));
            errors.push(...best.errs);
            fail("oneOf", "must match exactly one of the allowed shapes");
          } else if (matched > 1) fail("oneOf", `matches ${matched} of the allowed shapes, expected exactly one`);
          break;
        }
        case "not":
          if (trial(value).good) fail("not", "must not match the schema in \"not\"");
          break;
        case "if": {
          const branch = trial(value).good ? schema.then : schema.else;
          if (branch !== undefined && !run(branch, data, path, errors, depth)) ok = false;
          break;
        }
        default: // then, else (handled with "if") and annotations
      }
    }
    return ok;
  }
  return run;
}

/** Compile once (walks the schema, throws SchemaError on anything unsupported), validate many times. */
export function compile(schema) {
  checkSchema(schema);
  const run = makeRun(schema);
  return (data) => {
    const errors = [];
    const valid = run(schema, data, "", errors, 0);
    return { valid, errors };
  };
}

const compiled = new WeakMap();
/** Validate `data` against `schema`; compiled validators are cached per schema object. */
export function validate(schema, data) {
  if (typeof schema === "boolean" || !isObject(schema)) return compile(schema)(data);
  let fn = compiled.get(schema);
  if (!fn) { fn = compile(schema); compiled.set(schema, fn); }
  return fn(data);
}

/** One line per error: `<path or "/"> <message>`. Never contains an instance value. */
export function formatErrors(errors) {
  return errors.map((e) => `${e.path === "" ? "/" : e.path} ${e.message}`);
}
