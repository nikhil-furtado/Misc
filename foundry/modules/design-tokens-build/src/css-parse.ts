// A small, linear CSS reader for token stylesheets: style rules with their selectors, declarations (`!important`
// noted), cascade layer (`@layer a { }`, nested `a.b`, anonymous, `@layer a, b;` statements) and the conditional
// at-rules around them (@media, @supports, @container, @starting-style). Nested rules are flattened: a nested selector
// is `&` then `.`, `:`, `[`, `#`, whitespace or a combinator (`&` is the parent, a list as `:is(...)`), or starts with
// `.`, `#`, `[` or `:` (a descendant); bare declarations in a nested group rule belong to the parent's selectors under
// that condition. Any other `&`, a declaration after a nested block in the same block, `@scope`, a `@layer` inside a
// conditional rule and an at-rule statement other than @layer, @import, @charset (first), @plugin, @config are unreadable.
// It reads only a plain, well-formed subset with certainty and FAILS CLOSED on the rest: anything it does not fully
// model (an escape or control character outside a string, an unclosed string, comment or block, a closer that matches
// no opener, a `{` inside ( ), [ ] or a custom property's { } value, url( holding anything but a plain address, an HTML
// comment marker, a `;` or text outside a declaration list that is not an at-rule statement, a stray `}`, an at-rule
// name not followed by whitespace, `(`, a quote or its end, an at-rule statement inside a style rule, a `@layer` whose
// names are not plain `a` / `a.b` identifiers) stops the file there and lands in `unreadable` with its line, rather
// than being measured past. Only [ \t\n\r\f] is whitespace; a declaration name that is not an identifier is dropped.
// `@property`, `@import`, `@plugin` and `@config` are kept for the gate; other at-rule blocks (@keyframes, @font-face,
// @theme) are skipped, and every custom property declared inside one is kept in `skipped` for the gate to report.
// Bounded: input size, nesting depth, selectors per rule and flattened selector characters per file (RangeError past one).
import { cssNorm as norm, cssTrim, isReadableSelector } from "./selector";

/** One declaration. */
export type CssDecl = { readonly prop: string; readonly value: string; readonly important: boolean; readonly line: number };
/** One style rule, flattened. */
export interface CssRule {
  readonly selectors: readonly string[];
  readonly decls: readonly CssDecl[];
  /** Dotted layer name, or null when unlayered. */
  readonly layer: string | null;
  /** The conditional at-rule preludes around the rule ("media (min-width: 40rem)"). Empty when unconditional. */
  readonly conditions: readonly string[];
  /** Source order across every parsed file. */
  readonly order: number;
  readonly file: string;
  readonly line: number;
}

export interface ParsedCss {
  readonly rules: readonly CssRule[];
  /** Dotted layer names in first-mention order (a parent before its sublayers), across every file. */
  readonly layers: readonly string[];
  /** Every `@import`, `@plugin` and `@config` (Tailwind), which the gate cannot follow. */
  readonly imports: readonly { readonly file: string; readonly line: number; readonly text: string }[];
  /** `@property --name { ... }` registrations. */
  readonly properties: readonly { readonly name: string; readonly decls: readonly CssDecl[]; readonly file: string; readonly line: number }[];
  /** Custom properties declared inside a skipped at-rule (`at`: its name, `theme`, `keyframes` ...). */
  readonly skipped: readonly (CssDecl & { readonly at: string; readonly file: string })[];
  /** Where a file stopped being read with certainty (the gate fails on each). */
  readonly unreadable: readonly { readonly file: string; readonly line: number; readonly reason: string }[];
}

/** One stylesheet to read, in cascade order. */
export type CssSource = { readonly name: string; readonly text: string };
/** Inputs above this size are refused (a token file is a few kilobytes). */
export const MAX_CSS_BYTES = 4_000_000;
/** Deepest nesting of blocks read. */
export const MAX_CSS_DEPTH = 64;
/** Most selectors one flattened rule may hold (nested selector lists multiply). */
export const MAX_RULE_SELECTORS = 1_000;
/** Most characters the flattened selectors of one rule may hold. */
const MAX_RULE_SELECTOR_CHARS = 200_000;
type StyleFrame = { kind: "style"; selectors: string[]; decls: CssDecl[]; line: number; order: number; implicit: boolean; nested: boolean; prop?: string };
type Frame = StyleFrame | { kind: "layer" } | { kind: "cond" } | { kind: "skip"; at: string };
const CONDITIONAL = new Set(["media", "supports", "container", "starting-style"]);
/** Split on commas that are not inside parentheses, brackets or strings. */
export function splitTopLevel(s: string, sep = ","): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote = "";
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i] ?? "";
    if (ch === "\\") {
      cur += ch + (s[i + 1] ?? "");
      i++;
      continue;
    }
    if (quote !== "") {
      if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    if (ch === sep && depth === 0 && quote === "") {
      out.push(cssTrim(cur));
      cur = "";
    } else cur += ch;
  }
  if (cssTrim(cur) !== "") out.push(cssTrim(cur));
  return out;
}

const AT_RULE = /^@(-?[A-Za-z_][\w-]*)([\s\S]?)/;
const IDENT = /^(?:[\w-]|[\u0080-\uffff])+$/;
/** A plain layer name `a` or `a.b` (no CSS-wide keyword), the only form the gate reads. */
const layerName = (s: string): boolean => /^-?[A-Za-z_][\w-]*(?:\.-?[A-Za-z_][\w-]*)*$/.test(s) && !/(?:^|\.)(?:initial|inherit|unset|revert|revert-layer|default)(?:\.|$)/i.test(s);
/** An at-rule's lower-case name and prelude, or null when the name is not plainly followed by a space, "(", a quote or its end. */
function atRule(s: string): { name: string; rest: string } | null {
  const m = AT_RULE.exec(s);
  return m && /^[ ("']?$/.test(m[2] ?? "") ? { name: (m[1] ?? "").toLowerCase(), rest: cssTrim(s.slice(m[0].length - (m[2] ?? "").length)) } : null;
}
/** A declaration's name ("" when it is not an identifier) and the index of the first ":" (-1, name "" when none). */
function declName(buf: string): { prop: string; at: number } {
  const at = buf.indexOf(":");
  const raw = cssTrim(buf.slice(0, at));
  return at < 0 ? { prop: "", at: -1 } : { prop: IDENT.test(raw) ? raw : "", at };
}
const STOP = new Error("unreadable");
/** Nested selectors flattened onto the parent, or null when one is outside the nesting forms read with certainty. */
function nestSelectors(parent: StyleFrame | undefined, child: string[]): string[] | null {
  if (!parent) return child.some((c) => c.includes("&")) ? null : child;
  const p = parent.selectors.length === 1 ? (parent.selectors[0] ?? "") : `:is(${parent.selectors.join(", ")})`;
  const ok = child.every((c) => (c.startsWith("&") ? /^&[.:[#>+~ \t\n\r\f]/.test(c) : /^[.#[:]/.test(c)) && c.indexOf("&", 1) < 0);
  return ok ? child.map((c) => (c.startsWith("&") ? p + c.slice(1) : `${p} ${c}`)) : null;
}

/** `value !important` split, without a backtracking expression. */
function importance(raw: string): { value: string; important: boolean } {
  const v = cssTrim(raw);
  if (v.length < 10 || v.slice(-9).toLowerCase() !== "important") return { value: v, important: false };
  const head = cssTrim(v.slice(0, -9));
  return head.endsWith("!") ? { value: cssTrim(head.slice(0, -1)), important: true } : { value: v, important: false };
}

/** Read stylesheets in order. Throws RangeError past MAX_CSS_BYTES, MAX_CSS_DEPTH or MAX_RULE_SELECTORS. */
export function parseCss(sources: readonly CssSource[]): ParsedCss {
  const rules: CssRule[] = [];
  const layers: string[] = [];
  const imports: { file: string; line: number; text: string }[] = [];
  const properties: { name: string; decls: CssDecl[]; file: string; line: number }[] = [];
  const skipped: (CssDecl & { at: string; file: string })[] = [];
  const unreadable: { file: string; line: number; reason: string }[] = [];
  const known = new Set<string>();
  const addLayer = (n: string): void => {
    const parts = n.split(".");
    for (let k = 1; k <= parts.length; k++) {
      const name = parts.slice(0, k).join(".");
      if (!known.has(name)) {
        known.add(name);
        layers.push(name);
      }
    }
  };
  let anon = 0;
  let order = 0;
  for (const src of sources) {
    const text = src.text;
    if (text.length > MAX_CSS_BYTES) throw new RangeError(`${src.name} is larger than ${MAX_CSS_BYTES} characters`);
    let selectorChars = Math.min(4 * text.length + 65_536, MAX_CSS_BYTES); // flattened selector text this file may produce
    const stack: Frame[] = [];
    const styles: StyleFrame[] = []; // the open style frames, innermost last
    const layerPath: string[] = [];
    const conds: string[] = [];
    let skip = 0;
    let skipAt = "";
    let buf = "";
    let blank = true;
    let bufLine = 1;
    let line = 1;
    let i = 0;
    const blocks: string[] = []; // the closers of the (), [] and value {} blocks open in the current statement
    /** Stop reading this file: record where and why (the gate fails on it). */
    const bad = (reason: string, at = line): never => {
      const from = text.lastIndexOf("\n", i - 1) + 1;
      unreadable.push({ file: src.name, line: at, reason: `${reason}, near ${JSON.stringify(cssTrim(text.slice(from, from + 200).split("\n")[0] ?? "").slice(0, 60))}` });
      throw STOP;
    };
    const append = (s: string, ws = false): void => {
      if (blank && !ws) {
        blank = false;
        bufLine = line;
      }
      buf += s;
    };
    const reset = (): void => {
      buf = "";
      blank = true;
    };
    /** text[i, end) consumed: its newlines counted, i left on its last character. */
    const take = (end: number): string => {
      for (let k = i + 1; k < end; k++) if (text[k] === "\n") line++;
      const s = text.slice(i, end);
      i = end - 1;
      return s;
    };
    const flushDecl = (): void => {
      const top = stack[stack.length - 1];
      const { prop, at } = declName(buf);
      const decl = (): CssDecl => ({ prop, ...importance(buf.slice(at + 1)), line: bufLine });
      if (!blank && skip > 0 && prop.startsWith("--")) skipped.push({ at: skipAt, ...decl(), file: src.name });
      if (!blank && skip === 0) {
        const s = norm(buf);
        if (top?.kind === "style") {
          if (s.startsWith("@")) bad("an at-rule statement inside a style rule", bufLine);
          if (top.nested) bad("a declaration after a nested rule in the same block (CSS Nesting moves it after that rule)", bufLine);
          if (prop !== "") top.decls.push(decl());
        } else {
          const a = s.startsWith("@") ? atRule(s) : bad("text outside a declaration list that is neither a rule nor an at-rule statement", bufLine);
          if (a === null) bad("an at-rule name not followed by a space, '(', a quote or ';'", bufLine);
          else if (a.name === "layer") {
            const names = a.rest.split(",").map(cssTrim);
            if (!names.every(layerName)) bad("a @layer statement whose names are not plain a or a.b identifiers", bufLine);
            if (conds.length > 0) bad("a @layer statement inside a conditional rule", bufLine);
            for (const n of names) addLayer([...layerPath, n].join("."));
          } else if (/^(?:import|plugin|config)$/.test(a.name)) imports.push({ file: src.name, line: bufLine, text: s.slice(0, 120) });
          else if (a.name !== "charset" || i !== (/^@charset "[^"\\\n]*";/.exec(text)?.[0].length ?? 0) - 1) bad("an at-rule statement other than @layer, @import, @plugin, @config or a first @charset \"...\";", bufLine);
        }
      }
      reset();
    };
    const push = (f: Frame): void => {
      if (stack.length >= MAX_CSS_DEPTH) throw new RangeError(`${src.name}: blocks nested deeper than ${MAX_CSS_DEPTH}`);
      stack.push(f);
      if (f.kind === "style") styles.push(f);
      if (f.kind === "skip" && skip++ === 0) skipAt = f.at;
    };
    const pop = (): void => {
      const f = stack.pop();
      if (!f) return;
      if (f.kind === "style") {
        styles.pop();
        if (f.prop !== undefined) properties.push({ name: f.prop, decls: f.decls, file: src.name, line: f.line });
        else if (skip === 0 && !(f.implicit && f.decls.length === 0)) {
          rules.push({ selectors: f.selectors, decls: f.decls, layer: layerPath.length > 0 ? layerPath.join(".") : null, conditions: [...conds], order: f.order, file: src.name, line: f.line });
        }
        if (f.implicit) pop(); // an implicit style frame closes with its group rule
      } else if (f.kind === "layer") layerPath.pop();
      else if (f.kind === "cond") conds.pop();
      else if (f.kind === "skip") skip--;
    };
    const open = (): void => {
      const prelude = norm(buf);
      const parent = styles[styles.length - 1];
      const startLine = blank ? line : bufLine;
      const top = stack[stack.length - 1];
      if (top?.kind === "style") top.nested = true;
      reset();
      if (skip > 0) return push({ kind: "skip", at: skipAt });
      if (prelude === "") bad("a { } block with no selector or at-rule before it", startLine);
      if (prelude.startsWith("@")) {
        const { name, rest } = atRule(prelude) ?? bad("an at-rule name not followed by a space, '(', a quote or '{'", startLine);
        if (name === "layer") {
          if (rest !== "" && !layerName(rest)) bad("a @layer block whose name is not one plain a or a.b identifier", startLine);
          if (conds.length > 0) bad("a @layer block inside a conditional rule", startLine);
          layerPath.push(rest === "" ? `<anonymous-${++anon}>` : rest);
          addLayer(layerPath.join("."));
          push({ kind: "layer" });
        } else if (CONDITIONAL.has(name)) {
          conds.push(`${name} ${rest}`.trim());
          push({ kind: "cond" });
        } else if (name === "scope") bad("@scope, which the gate does not model", startLine);
        else if (name === "property" && /^--[\w-]+$/.test(rest)) return push({ kind: "style", selectors: [], decls: [], line: startLine, order: order++, implicit: false, nested: false, prop: rest.slice(2) });
        else {
          if (name === "plugin" || name === "config") imports.push({ file: src.name, line: startLine, text: prelude.slice(0, 120) });
          return push({ kind: "skip", at: name });
        }
        if (parent) push({ kind: "style", selectors: parent.selectors, decls: [], line, order: order++, implicit: true, nested: false });
        return;
      }
      const own = splitTopLevel(prelude);
      if (own.length > MAX_RULE_SELECTORS) throw new RangeError(`${src.name}:${startLine}: a rule has more than ${MAX_RULE_SELECTORS} selectors`);
      const selectors = nestSelectors(parent, own.map(norm)) ?? bad("a nested selector other than '&' then '.', ':', '[', '#', a space or a combinator, or one starting with '.', '#', '[' or ':'", startLine);
      if (own.includes("") || prelude.endsWith(",") || !selectors.every(isReadableSelector)) bad("a selector list the gate cannot read with certainty (one invalid selector drops the whole rule)", startLine);
      const chars = selectors.reduce((n, s) => n + s.length, 0);
      if (chars > MAX_RULE_SELECTOR_CHARS || (selectorChars -= chars) < 0) throw new RangeError(`${src.name}:${startLine}: nested selectors flatten to more than ${MAX_RULE_SELECTOR_CHARS} characters in a rule or 4 times the file's size`);
      push({ kind: "style", selectors, decls: [], line: startLine, order: order++, implicit: false, nested: false });
    };
    try {
      for (; i < text.length; i++) {
        const ch = text[i] ?? "";
        if (ch === "\n") line++;
        if (ch === "/" && text[i + 1] === "*") {
          const end = text.indexOf("*/", i + 2);
          take(end < 0 ? bad("a comment that is not closed") : end + 2);
          append(" ", true);
          continue;
        }
        if (ch === '"' || ch === "'") {
          let j = i + 1;
          while (j < text.length && text[j] !== ch && !/[\n\r\f]/.test(text[j] ?? "")) j += text[j] === "\\" ? 2 : 1;
          append(take(text[j] === ch ? j + 1 : bad("a string that is not closed on its line")));
          continue;
        }
        if (ch === "\\" || (ch < " " && !"\t\n\r\f".includes(ch)) || ch === "\u007f") bad(ch === "\\" ? "a CSS escape outside a string" : "a control character outside a string");
        if (text.startsWith("<!--", i) || text.startsWith("-->", i)) bad("an HTML comment marker (<!-- or -->)");
        if (ch === "(" && /url$/i.test(buf.slice(-3))) {
          // url(: a browser reads an unquoted address as one token, so accept only one that reads the same either way
          const k = i + 1 + (/^[ \t\n\r\f]*/.exec(text.slice(i + 1, i + 65))?.[0].length ?? 0);
          const end = text.indexOf(")", k);
          if (!/["']/.test(text[k] ?? "") && (end < 0 || /["'(]|\/\*|[^ \t\n\r\f][ \t\n\r\f]+[^ \t\n\r\f]/.test(text.slice(k, end)))) bad("url( followed by anything but a plain address (quote it)");
        }
        const top = stack[stack.length - 1]?.kind; // a {} value block opens only in a declaration list
        if (ch === "(" || ch === "[") {
          blocks.push(ch === "(" ? ")" : "]");
          append(ch);
        } else if (ch === "{" && blocks.length > 0) bad("a { inside ( ), [ ] or a custom property's { } value");
        else if (ch === "{" && (top === "style" || top === "skip") && declName(buf).prop.startsWith("--")) {
          if (cssTrim(buf.slice(declName(buf).at + 1)) !== "") bad("a custom property's { } value after other text");
          blocks.push("}");
          append(ch);
        } else if (blocks.length > 0 || ch === ")" || ch === "]") {
          if (/[)\]}]/.test(ch) && blocks.pop() !== ch) bad(`a '${ch}' that closes no open block`);
          append(ch);
        } else if (ch === ";" || ch === "}") {
          if (ch === "}" ? stack.length === 0 : blank && top !== "style" && top !== "skip") bad(ch === "}" ? "a '}' that closes no block" : "a ';' that ends no declaration or at-rule statement");
          flushDecl();
          if (ch === "}") pop();
        } else if (ch === "{") open();
        else append(ch, /[ \t\n\r\f]/.test(ch));
      }
      if (blocks.length > 0) bad("a ( ), [ ] or { } value block that is not closed");
      flushDecl();
      if (stack.length > 0) bad("a { } block that is not closed");
    } catch (e) {
      if (e !== STOP) throw e;
    }
    while (stack.length > 0) pop(); // what was read before a stop is kept (the gate fails on the stop)
  }
  rules.sort((a, b) => a.order - b.order);
  return { rules, layers, imports, properties, skipped, unreadable };
}
