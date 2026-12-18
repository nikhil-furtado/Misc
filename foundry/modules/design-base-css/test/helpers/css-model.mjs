// A stylesheet flattened for the test cascade: rules with selectors (nesting resolved), declarations, the layer rank
// for normal and for !important declarations, and the @media / @supports conditions around them. Also the @keyframes
// bodies and the @property initial values. postcss parses; everything else is plain code. What it does not model
// (@scope, @container, @starting-style, an unknown media feature) throws, so a test can never pass by not reading.
import postcss from "postcss";

/** @typedef {{ prop: string, value: string, important: boolean }} Decl */
/** @typedef {{ selectors: string[], decls: Decl[], layer: string | null, conds: string[], order: number, file: string }} Rule */

const splitTop = (text, sep) => {
  const out = [];
  let depth = 0;
  let quote = "";
  let cur = "";
  for (const ch of text) {
    if (quote) { cur += ch; if (ch === quote) quote = ""; continue; }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(" || ch === "[") depth += 1;
    else if (ch === ")" || ch === "]") depth -= 1;
    if (ch === sep && depth === 0) { out.push(cur.trim()); cur = ""; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
};
export const splitList = (text) => splitTop(text, ",");

/** Split at top-level `and` / `or` keywords: [operand, op, operand, ...]. */
function splitOps(text) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === "(") depth += 1;
    else if (c === ")") depth -= 1;
    else if (depth === 0) {
      const m = /^\s+(and|or)\s+/i.exec(text.slice(i));
      if (m) {
        parts.push(text.slice(start, i).trim(), m[1].toLowerCase());
        i += m[0].length - 1;
        start = i + 1;
      }
    }
  }
  parts.push(text.slice(start).trim());
  return parts;
}

/** Resolve nested selectors: `&` is the parent (as :is() when the parent is a list); no `&` means a descendant. */
function nest(parents, own) {
  if (parents === null) return own;
  const p = parents.length === 1 ? parents[0] : `:is(${parents.join(", ")})`;
  return own.map((s) => (s.includes("&") ? s.replaceAll("&", p) : `${p} ${s}`));
}

/** Parse and flatten one or more stylesheets in cascade order. */
export function flatten(sources) {
  const rules = [];
  const keyframes = new Map();
  const properties = new Map();
  const tree = { name: "", children: new Map(), own: false };
  const layerNode = (path) => {
    let node = tree;
    for (const part of path) {
      if (!node.children.has(part)) node.children.set(part, { name: part, children: new Map() });
      node = node.children.get(part);
    }
    return node;
  };
  let order = 0;
  let anon = 0;
  const walk = (container, ctx, file) => {
    container.each((node) => {
      if (node.type === "decl" || node.type === "comment") return;
      if (node.type === "atrule") {
        const name = node.name.toLowerCase();
        if (name === "layer") {
          const names = splitList(node.params);
          if (!node.nodes) { for (const n of names) layerNode([...ctx.layer, ...n.split(".")]); return; }
          const path = [...ctx.layer, ...(names[0] ?? `anon${(anon += 1)}`).split(".")];
          layerNode(path);
          walk(node, { ...ctx, layer: path }, file);
        } else if (name === "media" || name === "supports") {
          if (ctx.parents !== null && node.nodes?.some((n) => n.type === "decl")) {
            pushRule(ctx.parents, node.nodes.filter((n) => n.type === "decl"), { ...ctx, conds: [...ctx.conds, `${name} ${node.params}`] }, file);
          }
          walk(node, { ...ctx, conds: [...ctx.conds, `${name} ${node.params}`] }, file);
        } else if (/keyframes$/.test(name)) {
          keyframes.set(node.params.trim(), (node.nodes ?? []).filter((n) => n.type === "rule").map((r) => ({ at: r.selector, decls: declsOf(r) })));
        } else if (name === "property") {
          const d = Object.fromEntries(declsOf(node).map((x) => [x.prop, x.value]));
          properties.set(node.params.trim(), { inherits: d.inherits !== "false", initial: d["initial-value"] ?? null });
        } else if (["scope", "container", "starting-style"].includes(name)) throw new Error(`the test cascade does not model @${name}`);
        return;
      }
      if (node.type !== "rule") return;
      const selectors = nest(ctx.parents, splitList(node.selector));
      pushRule(selectors, (node.nodes ?? []).filter((n) => n.type === "decl"), ctx, file);
      walk(node, { ...ctx, parents: selectors }, file);
    });
  };
  const declsOf = (node) => (node.nodes ?? []).filter((n) => n.type === "decl").map((d) => ({ prop: d.prop.startsWith("--") ? d.prop : d.prop.toLowerCase(), value: d.value.trim(), important: d.important === true }));
  const pushRule = (selectors, decls, ctx, file) => {
    if (decls.length === 0) return;
    rules.push({ selectors, decls: declsOf({ nodes: decls }), layer: ctx.layer.length ? ctx.layer.join(".") : null, conds: ctx.conds, order: (order += 1), file });
  };
  for (const src of sources) walk(postcss.parse(src.text, { from: src.name }), { layer: [], conds: [], parents: null }, src.name);
  // Post-order: a sublayer ranks below its parent's own rules; unlayered rules come last.
  const rankOf = new Map();
  const visit = (node, path) => {
    for (const [name, child] of node.children) visit(child, [...path, name]);
    rankOf.set(path.length ? path.join(".") : null, rankOf.size);
  };
  visit(tree, []);
  return { rules, keyframes, properties, layerRank: (layer) => rankOf.get(layer) ?? -1, layerNames: [...rankOf.keys()] };
}

const PX = (v) => {
  const m = /^(-?[\d.]+)(px|rem|em)$/.exec(v.trim());
  if (!m) throw new Error(`the test cascade cannot read the length ${v}`);
  return Number(m[1]) * (m[2] === "px" ? 1 : 16);
};

/** The default environment: a desktop screen with a mouse and no preferences. */
export const DESKTOP = Object.freeze({ type: "screen", width: 1280, height: 800, pointer: "fine", hover: "hover", "prefers-reduced-motion": "no-preference", "forced-colors": "none", "prefers-color-scheme": "light" });

function feature(text, env) {
  const t = text.trim();
  const range = /^([a-z-]+)\s*(>=|<=|>|<)\s*(.+)$/.exec(t);
  if (range) {
    const have = range[1] === "width" ? env.width : range[1] === "height" ? env.height : NaN;
    if (Number.isNaN(have)) throw new Error(`the test cascade does not model the range feature ${range[1]}`);
    const want = PX(range[3]);
    return { ">=": have >= want, "<=": have <= want, ">": have > want, "<": have < want }[range[2]];
  }
  const [name, value] = t.split(":").map((x) => x.trim());
  const minmax = /^(min|max)-(width|height)$/.exec(name);
  if (minmax) {
    const have = minmax[2] === "width" ? env.width : env.height;
    return minmax[1] === "min" ? have >= PX(value) : have <= PX(value);
  }
  if (name === "orientation") return (env.width > env.height ? "landscape" : "portrait") === value;
  const known = ["pointer", "any-pointer", "hover", "any-hover", "prefers-reduced-motion", "forced-colors", "prefers-color-scheme", "prefers-contrast", "prefers-reduced-transparency"];
  if (!known.includes(name)) throw new Error(`the test cascade does not model the media feature ${name}`);
  const have = env[name.replace(/^any-/, "")] ?? (name === "prefers-contrast" ? "no-preference" : name === "prefers-reduced-transparency" ? "no-preference" : undefined);
  if (value === undefined) return !["none", "no-preference"].includes(have);
  return have === value;
}

/** Evaluate a media query list against an environment. */
export function mediaMatches(query, env = DESKTOP) {
  return splitList(query).some((q) => {
    let text = q.trim().toLowerCase();
    let negate = false;
    if (text.startsWith("not ")) { negate = true; text = text.slice(4).trim(); }
    if (text.startsWith("only ")) text = text.slice(5).trim();
    const parts = splitOps(text);
    if (parts.includes("or")) throw new Error(`the test cascade cannot read the media query ${q}`);
    let ok = true;
    for (const p of parts.filter((x, i) => i % 2 === 0)) {
      if (/^\(/.test(p)) ok = ok && feature(p.replace(/^\(|\)$/g, ""), env);
      else if (["all", "screen", "print"].includes(p)) ok = ok && (p === "all" || p === env.type);
      else throw new Error(`the test cascade cannot read the media query ${q}`);
    }
    return negate ? !ok : ok;
  });
}

/** Features a Chromium build lacks, for @supports. Everything else is supported. */
const UNSUPPORTED = ["-webkit-hyphens", "-moz-orient", "margin-trim"];
export function supportsMatches(cond) {
  const t = cond.trim();
  if (/^not\s/i.test(t)) return !supportsMatches(t.slice(4));
  const parts = splitOps(t);
  if (parts.length > 1) {
    let acc = supportsMatches(parts[0]);
    for (let i = 1; i < parts.length; i += 2) acc = parts[i] === "and" ? acc && supportsMatches(parts[i + 1]) : acc || supportsMatches(parts[i + 1]);
    return acc;
  }
  const inner = t.replace(/^\(|\)$/g, "").trim();
  if (inner.startsWith("(") || /^not\s/i.test(inner)) return supportsMatches(inner);
  return !UNSUPPORTED.some((p) => inner.startsWith(p));
}

/** True when every condition of a rule holds in the environment. */
export const condsHold = (conds, env) => conds.every((c) => (c.startsWith("media ") ? mediaMatches(c.slice(6), env) : supportsMatches(c.slice(9))));
