// The test cascade: which declaration wins for an element, in a given environment, over flattened stylesheets.
// Models selectors (type, *, class with CSS escapes, id, attribute tests, :root, state pseudo-classes, :not/:is/:where,
// descendant and child combinators, ::before/::after), specificity, cascade layers in both directions (normal: later
// layer wins, unlayered strongest; !important: earlier layer wins, unlayered weakest), @media/@supports, custom
// property inheritance, @property initial values, var() with fallbacks, and the shorthands this module and Tailwind
// write (outline, animation, transition, font). Sibling combinators and structural pseudo-classes throw.
import { DESKTOP, condsHold, flatten, splitList } from "./css-model.mjs";

/** @typedef {{ tag?: string, classes?: string[], attrs?: Record<string, string>, states?: string[] }} El */

// Pseudo-classes that never match in the modelled page: shadow hosts and other engines' vendor states.
const NEVER = (name) => name === "host" || /^-(moz|ms|webkit)-/.test(name);
const STATES = new Set(["hover", "focus", "focus-visible", "focus-within", "active", "target", "visited", "checked"]);

/** Tokenise one complex selector into [{ compound, comb }] (comb is the combinator before the compound). */
function parseComplex(sel) {
  const out = [];
  let i = 0;
  let comb = null;
  const s = sel.trim();
  while (i < s.length) {
    const ws = /^\s*([>+~])\s*|^\s+/.exec(s.slice(i));
    if (ws && out.length) { comb = ws[1] ?? " "; i += ws[0].length; continue; }
    const parts = [];
    while (i < s.length && !/\s|>|\+|~/.test(s[i])) {
      const rest = s.slice(i);
      let m;
      if ((m = /^\*/.exec(rest))) parts.push({ k: "any" });
      else if ((m = /^[a-zA-Z][\w-]*/.exec(rest))) parts.push({ k: "type", v: m[0].toLowerCase() });
      else if ((m = /^\.((?:\\.|[\w-])+)/.exec(rest))) parts.push({ k: "class", v: m[1].replace(/\\(.)/g, "$1") });
      else if ((m = /^#([\w-]+)/.exec(rest))) parts.push({ k: "id", v: m[1] });
      else if ((m = /^\[\s*([\w-]+)\s*(?:([~^$*|]?=)\s*(?:"([^"]*)"|'([^']*)'|([\w-]+)))?\s*\]/.exec(rest))) parts.push({ k: "attr", name: m[1], op: m[2] ?? null, v: m[3] ?? m[4] ?? m[5] ?? null });
      else if ((m = /^::([\w-]+)/.exec(rest))) parts.push({ k: "element", v: m[1] });
      else if ((m = /^:([\w-]+)\(/.exec(rest))) {
        let depth = 1;
        let j = m[0].length;
        while (depth > 0 && j < rest.length) { if (rest[j] === "(") depth += 1; else if (rest[j] === ")") depth -= 1; j += 1; }
        const arg = rest.slice(m[0].length, j - 1);
        if (!["not", "is", "where"].includes(m[1])) throw new Error(`the test cascade does not model :${m[1]}()`);
        parts.push({ k: m[1], list: splitList(arg).map(parseComplex) });
        m = [rest.slice(0, j)];
      } else if ((m = /^:([\w-]+)/.exec(rest))) {
        if (NEVER(m[1])) parts.push({ k: "never" });
        else if (m[1] !== "root" && m[1] !== "disabled" && !STATES.has(m[1])) throw new Error(`the test cascade does not model :${m[1]}`);
        else parts.push({ k: "pseudo", v: m[1] });
      } else throw new Error(`the test cascade cannot read the selector ${sel}`);
      i += m[0].length;
    }
    out.push({ comb, parts });
    comb = null;
  }
  return out;
}

const specOfList = (list) => list.map(specOf).reduce((a, b) => (cmp(a, b) >= 0 ? a : b), [0, 0, 0]);
function specOf(complex) {
  const s = [0, 0, 0];
  for (const { parts } of complex) for (const p of parts) {
    if (p.k === "id") s[0] += 1;
    else if (p.k === "class" || p.k === "attr" || p.k === "pseudo") s[1] += 1;
    else if (p.k === "type" || p.k === "element") s[2] += 1;
    else if (p.k === "not" || p.k === "is") { const x = specOfList(p.list); s[0] += x[0]; s[1] += x[1]; s[2] += x[2]; }
  }
  return s;
}
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

function attrOk(el, p) {
  const attrs = el.attrs ?? {};
  if (!(p.name in attrs)) return false;
  if (p.op === null) return true;
  const have = attrs[p.name];
  return { "=": have === p.v, "~=": have.split(/\s+/).includes(p.v), "^=": have.startsWith(p.v), "$=": have.endsWith(p.v), "*=": have.includes(p.v), "|=": have === p.v || have.startsWith(`${p.v}-`) }[p.op];
}

/** Does compound `parts` match path[idx] (pseudo: the pseudo-element asked for, or null)? */
function compoundOk(parts, path, idx, pseudo) {
  const el = path[idx];
  let element = null;
  for (const p of parts) {
    if (p.k === "any") continue;
    if (p.k === "never") return false;
    if (p.k === "type" && p.v !== (el.tag ?? "div")) return false;
    if (p.k === "class" && !(el.classes ?? []).includes(p.v)) return false;
    if (p.k === "id" && (el.attrs ?? {}).id !== p.v) return false;
    if (p.k === "attr" && !attrOk(el, p)) return false;
    if (p.k === "pseudo") {
      if (p.v === "root" && idx !== 0) return false;
      if (p.v === "disabled" && !("disabled" in (el.attrs ?? {}))) return false;
      if (STATES.has(p.v) && !(el.states ?? []).includes(p.v)) return false;
    }
    if (p.k === "element") element = p.v;
    if (p.k === "not" && p.list.some((c) => matchAt(c, path, idx, null))) return false;
    if ((p.k === "is" || p.k === "where") && !p.list.some((c) => matchAt(c, path, idx, null))) return false;
  }
  return element === pseudo;
}

function matchAt(complex, path, idx, pseudo) {
  const last = complex.length - 1;
  if (!compoundOk(complex[last].parts, path, idx, pseudo)) return false;
  const walkUp = (ci, ei) => {
    if (ci < 0) return true;
    const comb = complex[ci + 1].comb;
    if (comb === ">") return ei >= 0 && compoundOk(complex[ci].parts, path, ei, null) && walkUp(ci - 1, ei - 1);
    if (comb === " ") { for (let e = ei; e >= 0; e -= 1) if (compoundOk(complex[ci].parts, path, e, null) && walkUp(ci - 1, e - 1)) return true; return false; }
    throw new Error(`the test cascade does not model the combinator ${comb}`);
  };
  return walkUp(last - 1, idx - 1);
}

const SHORTHANDS = {
  outline: ["outline-style", "outline-width", "outline-color"],
  animation: ["animation-name", "animation-duration", "animation-timing-function", "animation-delay", "animation-iteration-count", "animation-direction", "animation-fill-mode", "animation-play-state"],
  transition: ["transition-property", "transition-duration", "transition-timing-function", "transition-delay"],
  font: ["font-size", "font-family", "font-weight", "line-height"],
};
const INHERITED = new Set(["color", "font-size", "font-family", "font-weight", "line-height", "visibility", "cursor"]);
const TIME = /^-?[\d.]+m?s$/;
const EASING = /^(linear|ease|ease-in|ease-out|ease-in-out|step-start|step-end|cubic-bezier\(.*\)|steps\(.*\))$/;
const OUTLINE_STYLE = new Set(["none", "solid", "dashed", "dotted", "double", "groove", "ridge", "inset", "outset", "auto", "hidden"]);

function expand(prop, value) {
  const items = splitList(value);
  if (items.length > 1 && prop !== "font") {
    const each = items.map((item) => expand(prop, item));
    return Object.fromEntries(SHORTHANDS[prop].map((p) => [p, each.map((e) => e[p] ?? "").join(", ")]));
  }
  const words = value.match(/(?:[\w-]+\([^)]*(?:\([^)]*\)[^)]*)*\)|[^\s]+)/g) ?? [];
  if (["inherit", "initial", "unset", "revert"].includes(value)) return Object.fromEntries(SHORTHANDS[prop].map((p) => [p, value]));
  if (prop === "font") throw new Error(`the test cascade does not expand font: ${value}`);
  const out = {};
  if (prop === "outline") for (const w of words) {
    if (OUTLINE_STYLE.has(w)) out["outline-style"] = w;
    else if (/^(-?[\d.]+(px|rem|em)|thin|medium|thick|0|(max|min|calc|clamp)\(.*)$/.test(w)) out["outline-width"] = w;
    else out["outline-color"] = w;
  }
  if (prop === "animation") {
    const times = [];
    for (const w of words) {
      if (TIME.test(w)) times.push(w);
      else if (EASING.test(w)) out["animation-timing-function"] = w;
      else if (w === "infinite" || /^[\d.]+$/.test(w)) out["animation-iteration-count"] = w;
      else if (["normal", "reverse", "alternate", "alternate-reverse"].includes(w)) out["animation-direction"] = w;
      else if (["forwards", "backwards", "both"].includes(w)) out["animation-fill-mode"] = w;
      else if (["running", "paused"].includes(w)) out["animation-play-state"] = w;
      else out["animation-name"] = w;
    }
    [out["animation-duration"], out["animation-delay"]] = times;
    out["animation-name"] ??= "none";
    out["animation-iteration-count"] ??= "1";
  }
  if (prop === "transition") {
    if (value === "none") return { "transition-property": "none", "transition-duration": "0s" };
    out["transition-property"] = words.find((w) => !TIME.test(w) && !EASING.test(w)) ?? "all";
    [out["transition-duration"], out["transition-delay"]] = words.filter((w) => TIME.test(w));
  }
  return out;
}

/** Substitute var() against a custom-property lookup; null when a reference cannot be resolved (invalid at computed time). */
export function substitute(value, lookup, depth = 0) {
  if (depth > 20) return null;
  let out = "";
  let i = 0;
  while (i < value.length) {
    const at = value.indexOf("var(", i);
    if (at < 0) { out += value.slice(i); break; }
    out += value.slice(i, at);
    let d = 1;
    let j = at + 4;
    while (d > 0 && j < value.length) { if (value[j] === "(") d += 1; else if (value[j] === ")") d -= 1; j += 1; }
    const [name, ...fb] = value.slice(at + 4, j - 1).split(",");
    const got = lookup(name.trim());
    const fallback = fb.length ? fb.join(",").trim() : null;
    const piece = got ?? (fallback === null ? null : substitute(fallback, lookup, depth + 1));
    if (piece === null) return null;
    out += piece;
    i = j;
  }
  return out;
}

export class Cascade {
  /** @param {{ name: string, text: string }[] | string} sources */
  constructor(sources) {
    const model = flatten(typeof sources === "string" ? [{ name: "sheet.css", text: sources }] : sources);
    Object.assign(this, model);
    this.parsed = new Map();
  }

  complex(sel) {
    if (!this.parsed.has(sel)) this.parsed.set(sel, parseComplex(sel));
    return this.parsed.get(sel);
  }

  /** Every declaration that applies to path's last element, ordered weakest first. */
  matching(path, env = DESKTOP, pseudo = null) {
    const found = [];
    for (const r of this.rules) {
      if (!condsHold(r.conds, env)) continue;
      let best = null;
      for (const sel of r.selectors) {
        const c = this.complex(sel);
        if (matchAt(c, path, path.length - 1, pseudo)) { const sp = specOf(c); if (best === null || cmp(sp, best) > 0) best = sp; }
      }
      if (best !== null) for (const d of r.decls) found.push({ ...d, spec: best, order: r.order, rank: this.layerRank(r.layer), layer: r.layer, file: r.file });
    }
    const key = (d) => [d.important ? 1 : 0, d.important ? -d.rank : d.rank, ...d.spec, d.order];
    return found.sort((a, b) => { const x = key(a); const y = key(b); for (let k = 0; k < x.length; k += 1) if (x[k] !== y[k]) return x[k] - y[k]; return 0; });
  }

  /** The element's custom properties (inherited, then its own winners), var() resolved. */
  customs(path, env = DESKTOP) {
    const parent = path.length > 1 ? this.customs(path.slice(0, -1), env) : new Map();
    const own = new Map();
    for (const d of this.matching(path, env)) if (d.prop.startsWith("--")) own.set(d.prop, d.value);
    const out = new Map();
    for (const [k, v] of parent) if (this.properties.get(k)?.inherits !== false) out.set(k, v);
    const resolving = new Set();
    const lookup = (name) => {
      if (own.has(name)) {
        if (resolving.has(name)) return null;
        resolving.add(name);
        const v = substitute(own.get(name), lookup);
        resolving.delete(name);
        return v;
      }
      return out.get(name) ?? this.properties.get(name)?.initial ?? null;
    };
    const resolved = new Map(out);
    for (const k of own.keys()) { const v = lookup(k); if (v === null) resolved.delete(k); else resolved.set(k, v); }
    for (const [k, p] of this.properties) if (!resolved.has(k) && p.initial !== null) resolved.set(k, p.initial);
    return resolved;
  }

  /** The computed value (as text, var() resolved) of `prop` on path's last element; null when nothing sets it. */
  computed(path, prop, env = DESKTOP, pseudo = null) {
    if (prop.startsWith("--")) return this.customs(path, env).get(prop) ?? null;
    const shorthand = Object.keys(SHORTHANDS).find((s) => SHORTHANDS[s].includes(prop));
    const winners = this.matching(path, env, pseudo).filter((d) => d.prop === prop || d.prop === shorthand);
    const win = winners.at(-1);
    const inherit = () => (path.length > 1 ? this.computed(path.slice(0, -1), prop, env) : null);
    if (!win) return INHERITED.has(prop) ? inherit() : null;
    const vars = this.customs(path, env);
    const value = substitute(win.value, (n) => vars.get(n) ?? null);
    if (value === null) return INHERITED.has(prop) ? inherit() : null;
    const v = win.prop === prop ? value : expand(win.prop, value)[prop] ?? null;
    if (v === "inherit") return inherit();
    return v;
  }

  /** The winning declaration itself (for layer and importance assertions). */
  winner(path, prop, env = DESKTOP) {
    const shorthand = Object.keys(SHORTHANDS).find((s) => SHORTHANDS[s].includes(prop));
    return this.matching(path, env).filter((d) => d.prop === prop || d.prop === shorthand).at(-1) ?? null;
  }
}

export const env = (over = {}) => ({ ...DESKTOP, ...over });
export const PHONE = env({ width: 390, height: 844, pointer: "coarse", hover: "none" });
export const REDUCED = env({ "prefers-reduced-motion": "reduce" });

/** A length in px: px, rem and em numbers (em against `em`), and max(), min(), calc() with + and - over them. */
export function lengthPx(text, em = 16) {
  const t = text.trim();
  const fn = /^(max|min|calc)\((.*)\)$/s.exec(t);
  if (fn) {
    if (fn[1] === "calc") {
      const terms = fn[2].split(/\s+([+-])\s+/);
      let acc = lengthPx(terms[0], em);
      for (let i = 1; i < terms.length; i += 2) acc += (terms[i] === "+" ? 1 : -1) * lengthPx(terms[i + 1], em);
      return acc;
    }
    const xs = splitList(fn[2]).map((x) => lengthPx(x, em));
    return fn[1] === "max" ? Math.max(...xs) : Math.min(...xs);
  }
  const m = /^(-?[\d.]+)(px|rem|em)?$/.exec(t);
  if (!m || (m[2] === undefined && Number(m[1]) !== 0)) throw new Error(`the test cascade cannot measure ${text}`);
  return Number(m[1]) * (m[2] === "em" ? em : m[2] === "rem" ? 16 : 1);
}
