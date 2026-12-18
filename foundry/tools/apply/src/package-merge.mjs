// package.json key-level merge. Only dependencies, devDependencies and scripts are touched, and only by inserting or
// deleting single members in the file's text: every other byte (key order, indentation, inline arrays, line endings,
// unrelated keys) stays as the app wrote it. An existing member is never overwritten; a different value is a conflict.
import { fail } from "../../cli/src/index.mjs";

export const MERGED_KEYS = ["dependencies", "devDependencies", "scripts"];

export function parsePackage(text) {
  try {
    const doc = JSON.parse(text);
    if (doc === null || typeof doc !== "object" || Array.isArray(doc)) throw new Error("not an object");
    return doc;
  } catch {
    return fail("FND-E090", { detail: "package.json is not a JSON object" });
  }
}

// --- a small scanner over valid JSON text (the text is parsed first, so it only needs to find spans) ---
const WS = new Set([" ", "\t", "\r", "\n"]);
const skipWs = (t, i) => { while (i < t.length && WS.has(t[i])) i += 1; return i; };

function endOfString(t, i) {
  for (i += 1; i < t.length; i += 1) {
    if (t[i] === "\\") i += 1;
    else if (t[i] === '"') return i + 1;
  }
  return i;
}

function endOfValue(t, i) {
  if (t[i] === '"') return endOfString(t, i);
  if (t[i] === "{" || t[i] === "[") {
    let depth = 0;
    for (; i < t.length; i += 1) {
      const c = t[i];
      if (c === '"') i = endOfString(t, i) - 1;
      else if (c === "{" || c === "[") depth += 1;
      else if ((c === "}" || c === "]") && --depth === 0) return i + 1;
    }
    return i;
  }
  while (i < t.length && !WS.has(t[i]) && !",}]".includes(t[i])) i += 1;
  return i;
}

/** Members of the object whose "{" is at open: { open, close, members: [{ key, keyStart, valueStart, valueEnd }] }. */
function objectAt(t, open) {
  const members = [];
  let i = skipWs(t, open + 1);
  while (t[i] !== "}") {
    const keyStart = i;
    const keyEnd = endOfString(t, i);
    const key = JSON.parse(t.slice(keyStart, keyEnd));
    const valueStart = skipWs(t, skipWs(t, keyEnd) + 1);
    const valueEnd = endOfValue(t, valueStart);
    members.push({ key, keyStart, keyEnd, valueStart, valueEnd });
    i = skipWs(t, valueEnd);
    if (t[i] === ",") i = skipWs(t, i + 1);
  }
  return { open, close: i, members };
}

const lineIndent = (t, pos) => {
  const start = t.lastIndexOf("\n", pos - 1) + 1;
  let end = start;
  while (t[end] === " " || t[end] === "\t") end += 1;
  return t.slice(start, end);
};

/** The file's style: line ending, one indent unit, the key/value separator and whether it ends with a newline. */
export function detectStyle(t) {
  const eol = t.includes("\r\n") ? "\r\n" : "\n";
  const root = objectAt(t, skipWs(t, 0));
  const first = root.members[0];
  const multiline = first !== undefined && t.slice(root.open, first.keyStart).includes("\n");
  const unit = multiline ? lineIndent(t, first.keyStart) || "  " : "  ";
  const sep = first ? t.slice(first.keyEnd, first.valueStart) : ": ";
  return { eol, unit, sep: sep.includes("\n") ? ": " : sep };
}

function insertMembers(t, obj, entries, style, parentIndent) {
  const render = ([name, value]) => `${JSON.stringify(name)}${style.sep}${typeof value === "object" ? value.raw : JSON.stringify(value)}`;
  if (obj.members.length === 0) {
    const inner = parentIndent + style.unit;
    const body = entries.map((e) => inner + render(e)).join(`,${style.eol}`);
    return t.slice(0, obj.open) + `{${style.eol}${body}${style.eol}${parentIndent}}` + t.slice(obj.close + 1);
  }
  const first = obj.members[0];
  const last = obj.members[obj.members.length - 1];
  const multiline = t.slice(obj.open, first.keyStart).includes("\n");
  const indent = lineIndent(t, first.keyStart);
  const text = entries.map((e) => (multiline ? `,${style.eol}${indent}${render(e)}` : `, ${render(e)}`)).join("");
  return t.slice(0, last.valueEnd) + text + t.slice(last.valueEnd);
}

/** Render a new object value for a key the file lacks, indented one level below the root members. */
function objectText(entries, style, memberIndent) {
  const inner = memberIndent + style.unit;
  const body = entries.map(([n, v]) => `${inner}${JSON.stringify(n)}${style.sep}${JSON.stringify(v)}`).join(`,${style.eol}`);
  return `{${style.eol}${body}${style.eol}${memberIndent}}`;
}

/** Insert new members under a top-level key (created at the end of the root when absent). entries: [[name, value]]. */
export function addMembers(text, key, entries) {
  if (entries.length === 0) return text;
  const style = detectStyle(text);
  const root = objectAt(text, skipWs(text, 0));
  const member = root.members.filter((m) => m.key === key).pop();
  if (!member) {
    const memberIndent = root.members.length > 0 ? lineIndent(text, root.members[0].keyStart) : style.unit;
    return insertMembers(text, root, [[key, { raw: objectText(entries, style, memberIndent) }]], style, "");
  }
  if (text[member.valueStart] !== "{") fail("FND-E090", { detail: `package.json key ${key} is not an object` });
  return insertMembers(text, objectAt(text, member.valueStart), entries, style, lineIndent(text, member.keyStart));
}

/** Delete members by name under a top-level key; the rest of the text is untouched. */
export function removeMembers(text, key, names) {
  let t = text;
  for (const name of names) {
    const root = objectAt(t, skipWs(t, 0));
    const member = root.members.filter((m) => m.key === key).pop();
    if (!member || t[member.valueStart] !== "{") return t;
    const obj = objectAt(t, member.valueStart);
    const k = obj.members.findIndex((m) => m.key === name);
    if (k === -1) continue;
    const ms = obj.members;
    if (ms.length === 1) t = t.slice(0, obj.open) + "{}" + t.slice(obj.close + 1);
    else if (k > 0) t = t.slice(0, ms[k - 1].valueEnd) + t.slice(ms[k].valueEnd);
    else t = t.slice(0, ms[0].keyStart) + t.slice(ms[1].keyStart);
  }
  return t;
}

/**
 * Plan a merge: wanted = { dependencies: {name: version}, devDependencies, scripts: {name: { command, owner }} }.
 * Returns { text, added: { key: [names] } }. A script name already present is FND-E025 naming both owners; a package
 * present at another version is FND-E072. Nothing is written here.
 */
export function mergePackage(text, wanted, { scriptOwner = () => "the app" } = {}) {
  const doc = parsePackage(text);
  let out = text;
  const added = {};
  for (const key of MERGED_KEYS) {
    const have = doc[key] && typeof doc[key] === "object" && !Array.isArray(doc[key]) ? doc[key] : {};
    if (doc[key] !== undefined && have !== doc[key]) fail("FND-E090", { detail: `package.json key ${key} is not an object` });
    const entries = [];
    for (const name of Object.keys(wanted[key] ?? {}).sort()) {
      const want = wanted[key][name];
      if (key === "scripts") {
        if (Object.hasOwn(have, name)) fail("FND-E025", { script: name, existing: `owned by ${scriptOwner(name)}; ${want.owner} also declares it` });
        entries.push([name, want.command]);
      } else if (Object.hasOwn(have, name)) {
        if (have[name] !== want) fail("FND-E072", { package: name, versions: `${have[name]} in package.json, ${want} pinned` });
      } else entries.push([name, want]);
    }
    if (entries.length > 0) {
      out = addMembers(out, key, entries);
      added[key] = entries.map(([n]) => n);
    }
  }
  return { text: out, added };
}
