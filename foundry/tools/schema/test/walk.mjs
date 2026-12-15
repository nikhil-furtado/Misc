// Fixture-driven schema walker. It follows a schema over a valid document the way a validator would (references,
// applicators, the branch of a conditional that applies) and reports every schema node together with the place in the
// document it applies to. From that, `negations` builds, for every constraint keyword of every reached node, a copy of
// the document that breaks exactly that constraint. A test then requires the validator to reject the copy with that
// keyword at that place, so a constraint that is deleted or loosened in a schema is noticed wherever a fixture reaches it.
import { compile } from "../src/index.mjs";

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const esc = (name) => String(name).replace(/~/g, "~0").replace(/\//g, "~1");
const typeOf = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);
const matchesType = (name, v) => (name === "integer" ? typeOf(v) === "number" && Number.isInteger(v) : name === typeOf(v));
const deepEqual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The constraint keywords this harness can break and check. Everything else is structure (properties, items, $ref ...). */
export const CONSTRAINTS = [
  "required", "additionalProperties", "propertyNames", "enum", "const", "type", "pattern", "minimum", "maximum", "exclusiveMinimum",
  "exclusiveMaximum", "minLength", "maxLength", "minItems", "maxItems", "uniqueItems", "minProperties", "maxProperties", "contains",
  "anyOf", "oneOf",
];
// A value no schema of this contract accepts for a string, and a string that fails every pattern.
const SENTINEL = "\u0001-not-allowed";

function resolve(root, ref) {
  let node = root;
  for (const raw of ref.slice(2).split("/")) node = node[raw.replace(/~1/g, "/").replace(/~0/g, "~")];
  return node;
}

/** Every schema node the document reaches: [{ ptr, node, keys, path, data }]. `ptr` is the node's place in the schema document. */
export function reached(schema, doc) {
  const out = [];
  const matcher = new Map();
  const matches = (ptr, sub, data) => {
    if (!matcher.has(ptr)) matcher.set(ptr, compile({ $defs: schema.$defs, ...sub }));
    return matcher.get(ptr)(data).valid;
  };
  // `scope` is the closest enclosing alternative of an anyOf or oneOf (or the whole document): breaking a constraint
  // inside one alternative may leave the document valid through another, so such a break is judged on its own alternative.
  function visit(node, ptr, data, keys, scope) {
    if (node === true || node === false || !isObject(node)) return;
    const path = keys.map((k) => `/${esc(k)}`).join("");
    out.push({ ptr, node, keys, path, data, scope });
    if (node.$ref !== undefined) visit(resolve(schema, node.$ref), node.$ref, data, keys, scope);
    node.allOf?.forEach((b, i) => visit(b, `${ptr}/allOf/${i}`, data, keys, scope));
    for (const k of ["anyOf", "oneOf"]) {
      node[k]?.forEach((b, i) => { if (matches(`${ptr}/${k}/${i}`, b, data)) visit(b, `${ptr}/${k}/${i}`, data, keys, { node: b, keys, path }); });
    }
    if (node.if !== undefined) {
      const holds = matches(`${ptr}/if`, node.if, data);
      const branch = holds ? node.then : node.else;
      if (branch !== undefined) visit(branch, `${ptr}/${holds ? "then" : "else"}`, data, keys, scope);
    }
    if (isObject(data)) {
      const props = node.properties ?? {};
      const patterns = Object.keys(node.patternProperties ?? {});
      for (const [name, value] of Object.entries(data)) {
        if (Object.hasOwn(props, name)) visit(props[name], `${ptr}/properties/${esc(name)}`, value, [...keys, name], scope);
        for (const p of patterns) if (new RegExp(p, "u").test(name)) visit(node.patternProperties[p], `${ptr}/patternProperties/${esc(p)}`, value, [...keys, name], scope);
        if (!Object.hasOwn(props, name) && !patterns.some((p) => new RegExp(p, "u").test(name)) && isObject(node.additionalProperties)) {
          visit(node.additionalProperties, `${ptr}/additionalProperties`, value, [...keys, name], scope);
        }
      }
    }
    if (Array.isArray(data) && isObject(node.items)) data.forEach((item, i) => visit(node.items, `${ptr}/items`, item, [...keys, i], scope));
  }
  visit(schema, "#", doc, [], null);
  return out;
}

// Keywords that select or describe rather than constrain; the ledger records them so that changing one is visible.
const SELECTORS = ["if", "not"];

/**
 * Every constraint of a schema with its value, by place: { "<pointer>::<keyword>": value }. This is the table that
 * test/fixtures/constraint-ledger.json pins, so a constraint that is deleted, loosened or tightened changes the ledger.
 * Every $ref is recorded with its target and a property that is the schema "false" is recorded too, so a reference
 * that is dropped or redirected shows as a change; other structure (properties, items) shows as constraints that are no
 * longer present or no longer reached. The schema of "propertyNames" is recorded whole instead of being walked.
 */
export function ledger(schema) {
  const out = {};
  function walk(node, ptr) {
    if (!isObject(node)) return;
    for (const k of [...CONSTRAINTS, ...SELECTORS]) {
      if (!Object.hasOwn(node, k)) continue;
      if (k === "additionalProperties" && node[k] !== false) continue;
      if (k === "uniqueItems" && node[k] !== true) continue;
      out[`${ptr}::${k}`] = k === "anyOf" || k === "oneOf" ? node[k].length : node[k];
    }
    if (node.$ref !== undefined) out[`${ptr}::$ref`] = node.$ref;
    for (const [n, c] of Object.entries(node.properties ?? {})) if (c === false) out[`${ptr}/properties/${esc(n)}::schema`] = false;
    for (const k of ["$defs", "properties", "patternProperties"]) for (const [n, c] of Object.entries(node[k] ?? {})) walk(c, `${ptr}/${k}/${esc(n)}`);
    for (const k of ["items", "additionalProperties", "then", "else"]) if (isObject(node[k])) walk(node[k], `${ptr}/${k}`);
    for (const k of ["allOf", "anyOf", "oneOf"]) node[k]?.forEach((c, i) => walk(c, `${ptr}/${k}/${i}`));
    // "if", "not", "contains" and "propertyNames" hold selectors and key schemas: recorded whole above, not walked.
  }
  walk(schema, "#");
  return out;
}

/** The places of a schema that carry a constraint a fixture document must be able to break (selectors excluded). */
export function inventory(schema) {
  return Object.keys(ledger(schema)).filter((key) => CONSTRAINTS.includes(key.split("::")[1])).sort();
}

/** What changed between two ledgers: { added, removed, changed } (lists of keys). */
export function diffLedger(now, golden) {
  return {
    added: Object.keys(now).filter((k) => !Object.hasOwn(golden, k)),
    removed: Object.keys(golden).filter((k) => !Object.hasOwn(now, k)),
    changed: Object.keys(now).filter((k) => Object.hasOwn(golden, k) && JSON.stringify(now[k]) !== JSON.stringify(golden[k])),
  };
}

const wrongType = (types) => [SENTINEL, 7, 7.5, true, null, {}, []].find((v) => !types.some((t) => matchesType(t, v)));

/** Break each constraint of one reached node: [{ keyword, expect: { keyword, path, message? }, value | drop | add }]. */
export function negations(entry, schema) {
  const { node, data, path } = entry;
  const out = [];
  const set = (keyword, value, message) => out.push({ keyword, expect: { keyword, path, message }, replaceWith: value });
  if (isObject(data)) {
    for (const name of node.required ?? []) if (Object.hasOwn(data, name)) { const copy = { ...data }; delete copy[name]; set("required", copy, `"${name}"`); }
    if (node.additionalProperties === false) set("additionalProperties", { ...data, zz_unknown: 1 }, "zz_unknown");
    if (node.propertyNames !== undefined) set("propertyNames", { ...data, "\u0001bad key": 1 }, undefined);
    if (node.minProperties !== undefined && node.minProperties > 0) set("minProperties", Object.fromEntries(Object.entries(data).slice(0, node.minProperties - 1)));
    if (node.maxProperties !== undefined) set("maxProperties", { ...data, ...Object.fromEntries(Array.from({ length: node.maxProperties + 1 }, (_, i) => [`zz_extra_${i}`, 1])) });
  }
  if (typeof data === "string") {
    if (node.pattern !== undefined) set("pattern", "\u0001");
    if (node.minLength > 0) set("minLength", "a".repeat(node.minLength - 1));
    if (node.maxLength !== undefined) set("maxLength", "a".repeat(node.maxLength + 1));
  }
  if (typeof data === "number") {
    if (node.minimum !== undefined) set("minimum", node.minimum - 1);
    if (node.maximum !== undefined) set("maximum", node.maximum + 1);
    if (node.exclusiveMinimum !== undefined) set("exclusiveMinimum", node.exclusiveMinimum);
    if (node.exclusiveMaximum !== undefined) set("exclusiveMaximum", node.exclusiveMaximum);
  }
  if (Array.isArray(data)) {
    if (node.minItems > 0 && data.length >= node.minItems) set("minItems", data.slice(0, node.minItems - 1));
    if (node.maxItems !== undefined) set("maxItems", Array.from({ length: node.maxItems + 1 }, (_, i) => data[i % Math.max(data.length, 1)] ?? "x"));
    if (node.uniqueItems === true && data.length > 0) set("uniqueItems", [...data, structuredClone(data[0])]);
    if (node.contains !== undefined) {
      const hit = compile({ $defs: schema.$defs, ...node.contains });
      set("contains", data.filter((item) => !hit(item).valid));
    }
  }
  if (node.enum !== undefined && node.enum.some((x) => deepEqual(x, data))) set("enum", SENTINEL);
  if (node.const !== undefined && deepEqual(node.const, data)) set("const", SENTINEL);
  if (node.type !== undefined) { const bad = wrongType([].concat(node.type)); if (bad !== undefined) set("type", bad); }
  for (const k of ["anyOf", "oneOf"]) {
    if (node[k] === undefined) continue;
    // A value that none of the alternatives accepts: a number, an empty object, or the object stripped of every property an alternative requires.
    const named = new Set(node[k].flatMap((b) => b.required ?? []));
    const stripped = isObject(data) ? Object.fromEntries(Object.entries(data).filter(([name]) => !named.has(name))) : 7;
    const own = compile({ $defs: schema.$defs, [k]: node[k] });
    const bad = [7, stripped, {}, "x"].find((candidate) => !own(candidate).valid);
    if (bad !== undefined) set(k, bad);
  }
  return out;
}

/**
 * Does the document with this break get rejected for the intended reason? A break inside an alternative of an anyOf or
 * oneOf is judged on that alternative alone (the whole document may be valid through the other one); every other break
 * is judged on the whole document through `validateWhole`.
 */
export function rejectedFor(entry, neg, mutated, schema, validateWhole) {
  let result;
  let offset = "";
  if (entry.scope === null) result = validateWhole(mutated);
  else {
    let target = mutated;
    for (const k of entry.scope.keys) target = target[k];
    result = compile({ $defs: schema.$defs, ...entry.scope.node })(target);
    offset = entry.scope.path;
  }
  const { valid, errors } = result;
  const hit = errors.find((e) => e.keyword === neg.expect.keyword && offset + e.path === neg.expect.path && (neg.expect.message === undefined || e.message.includes(neg.expect.message)));
  return { valid, hit, errors };
}

/** A deep copy of `doc` with the value at `keys` replaced. */
export function replaceAt(doc, keys, value) {
  if (keys.length === 0) return structuredClone(value);
  const copy = structuredClone(doc);
  let at = copy;
  for (const k of keys.slice(0, -1)) at = at[k];
  at[keys[keys.length - 1]] = structuredClone(value);
  return copy;
}
