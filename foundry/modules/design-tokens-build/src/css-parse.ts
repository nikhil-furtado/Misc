// A small, linear CSS reader for token stylesheets: style rules with their selectors, declarations (`!important`
// noted), cascade layer (`@layer a { }`, nested `a.b`, anonymous, `@layer a, b;` statements) and the conditional
// at-rules around them (@media, @supports, @container, @starting-style). Nested rules are flattened (`&` is the parent,
// a list as `:is(...)`, else a descendant); bare declarations in a nested group rule belong to the parent's selectors
// under that condition; `@scope (X)` puts `:scope` = `:is(X)` and its bare declarations on `:where(X)`. As browsers do:
// comments, strings, parentheses and escapes never split a rule, top-level CDO/CDC are dropped, open blocks close at
// the end of input, and `;` or braces inside a () or [] block (or a custom property's {} block) never end a
// declaration, and escapes in a declaration name or at-keyword are decoded (`-\-x` is `--x`, `@\import` is `@import`).
// `@property`, `@import`, `@plugin` and `@config` are kept for the gate; other at-rule blocks (@keyframes, @font-face,
// @theme) are skipped, and every custom property declared inside one is kept in `skipped` for the gate to report.
// Bounded: input size, nesting depth, selectors per rule and flattened selector characters per file (RangeError past one).
import { decodeEscapes } from "./selector";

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
type StyleFrame = { kind: "style"; selectors: string[]; decls: CssDecl[]; line: number; order: number; implicit: boolean; scopeRoot: string | null; prop?: string };
type Frame = StyleFrame | { kind: "layer" } | { kind: "cond" } | { kind: "scope" } | { kind: "skip"; at: string };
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
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim() !== "") out.push(cur.trim());
  return out;
}

const norm = (s: string): string => s.replace(/\s+/g, " ").trim();
const AT_KEYWORD = /^@((?:[\w-]|[\u0080-\uffff]|\\(?:[0-9a-fA-F]{1,6}\s?|[^\n0-9a-fA-F]))+)/;
/** A statement or prelude with its at-keyword's escapes decoded. */
const atDecoded = (s: string, m = AT_KEYWORD.exec(s)): string => (m ? `@${decodeEscapes(m[1] ?? "")}${s.slice(m[0].length)}` : s);
/** A declaration's name (escapes decoded) and the index of the first unescaped ":" (-1, name "" when none). */
function declName(buf: string): { prop: string; at: number } {
  const at = /^(?:[^:\\]|\\[\s\S])*/.exec(buf)?.[0].length ?? 0;
  return at < buf.length ? { prop: decodeEscapes(buf.slice(0, at).trim()), at } : { prop: "", at: -1 };
}
function nestSelectors(parent: StyleFrame | undefined, child: string[]): string[] {
  if (!parent) return child;
  if (parent.scopeRoot !== null) {
    const root = parent.scopeRoot;
    return child.map((c) => (/:scope\b/i.test(c) ? c.replace(/:scope\b/gi, `:is(${root})`) : c.includes("&") ? c.split("&").join(`:where(${root})`) : `:where(${root}) ${c}`));
  }
  const p = parent.selectors.length === 1 ? (parent.selectors[0] ?? "") : `:is(${parent.selectors.join(", ")})`;
  return child.map((c) => (c.includes("&") ? c.split("&").join(p) : `${p} ${c}`));
}

/** `value !important` split, without a backtracking expression. */
function importance(raw: string): { value: string; important: boolean } {
  const v = raw.trimEnd();
  if (v.length < 10 || v.slice(-9).toLowerCase() !== "important") return { value: v, important: false };
  const head = v.slice(0, -9).trimEnd();
  return head.endsWith("!") ? { value: head.slice(0, -1).trim(), important: true } : { value: v, important: false };
}

/** Read stylesheets in order. Throws RangeError past MAX_CSS_BYTES, MAX_CSS_DEPTH or MAX_RULE_SELECTORS. */
export function parseCss(sources: readonly CssSource[]): ParsedCss {
  const rules: CssRule[] = [];
  const layers: string[] = [];
  const imports: { file: string; line: number; text: string }[] = [];
  const properties: { name: string; decls: CssDecl[]; file: string; line: number }[] = [];
  const skipped: (CssDecl & { at: string; file: string })[] = [];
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
    const blocks: string[] = []; // the closers of the (), [] and value {} blocks open in the current statement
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
    const flushDecl = (): void => {
      const top = stack[stack.length - 1];
      const { prop, at } = declName(buf);
      const decl = (): CssDecl => ({ prop, ...importance(buf.slice(at + 1).trim()), line: bufLine });
      if (!blank && skip > 0 && prop.startsWith("--")) skipped.push({ at: skipAt, ...decl(), file: src.name });
      if (!blank && skip === 0) {
        const s = atDecoded(buf.trim());
        if (top?.kind === "style") {
          if (prop !== "") top.decls.push(decl());
        } else if (s.slice(0, 6).toLowerCase() === "@layer" && /\s/.test(s[6] ?? "")) {
          for (const n of splitTopLevel(s.slice(6))) addLayer([...layerPath, norm(n)].join("."));
        } else if (/^@(?:import|plugin|config)(?![\w-])/i.test(s)) imports.push({ file: src.name, line: bufLine, text: norm(s).slice(0, 120) });
      }
      reset();
    };
    const push = (f: Frame): void => {
      if (stack.length >= MAX_CSS_DEPTH) throw new RangeError(`${src.name}: blocks nested deeper than ${MAX_CSS_DEPTH}`);
      stack.push(f);
      if (f.kind === "style") styles.push(f);
      if (f.kind === "skip" && skip++ === 0) skipAt = f.at;
    };
    const implicitStyle = (selectors: string[], scopeRoot: string | null): void => push({ kind: "style", selectors, decls: [], line, order: order++, implicit: true, scopeRoot });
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
      const prelude = atDecoded(norm(buf));
      const parent = styles[styles.length - 1];
      const startLine = blank ? line : bufLine;
      reset();
      if (skip > 0) return push({ kind: "skip", at: skipAt });
      if (prelude.startsWith("@")) {
        const m = /^@([\w-]+)/.exec(prelude);
        const name = (m?.[1] ?? "").toLowerCase();
        const rest = prelude.slice((m?.[0] ?? "").length).trim();
        if (name === "layer") {
          layerPath.push(rest === "" ? `<anonymous-${++anon}>` : rest);
          addLayer(layerPath.join("."));
          push({ kind: "layer" });
        } else if (CONDITIONAL.has(name)) {
          conds.push(`${name} ${rest}`.trim());
          push({ kind: "cond" });
        } else if (name === "scope") {
          const start = /^\(([^()]*(?:\([^()]*\)[^()]*)*)\)/.exec(rest)?.[1]?.trim() ?? "";
          const root = start === "" ? ":scope-unknown" : nestSelectors(parent, splitTopLevel(start)).join(", ");
          push({ kind: "scope" });
          implicitStyle([`:where(${root})`], root);
          return;
        } else if (name === "property" && /^--[\w-]+$/.test(decodeEscapes(rest))) return push({ kind: "style", selectors: [], decls: [], line: startLine, order: order++, implicit: false, scopeRoot: null, prop: decodeEscapes(rest).slice(2) });
        else {
          if (name === "plugin" || name === "config") imports.push({ file: src.name, line: startLine, text: prelude.slice(0, 120) });
          return push({ kind: "skip", at: name });
        }
        if (parent) implicitStyle(parent.selectors, parent.scopeRoot);
        return;
      }
      const own = splitTopLevel(prelude);
      if (own.length > MAX_RULE_SELECTORS) throw new RangeError(`${src.name}:${startLine}: a rule has more than ${MAX_RULE_SELECTORS} selectors`);
      const selectors = nestSelectors(parent, own.map(norm));
      const chars = selectors.reduce((n, s) => n + s.length, 0);
      if (chars > MAX_RULE_SELECTOR_CHARS || (selectorChars -= chars) < 0) throw new RangeError(`${src.name}:${startLine}: nested selectors flatten to more than ${MAX_RULE_SELECTOR_CHARS} characters in a rule or 4 times the file's size`);
      push({ kind: "style", selectors, decls: [], line: startLine, order: order++, implicit: false, scopeRoot: null });
    };
    for (let i = 0; i < text.length; i++) {
      const ch = text[i] ?? "";
      if (ch === "\n") line++;
      if (ch === "/" && text[i + 1] === "*") {
        const end = text.indexOf("*/", i + 2);
        const stop = end < 0 ? text.length : end + 2;
        for (let k = i + 1; k < stop; k++) if (text[k] === "\n") line++;
        i = stop - 1;
        append(" ", true);
        continue;
      }
      if (ch === "\\") {
        const next = text[i + 1] ?? "";
        if (next === "\n") line++;
        append(ch + next);
        i++;
        continue;
      }
      if (ch === '"' || ch === "'") {
        let j = i + 1;
        while (j < text.length && text[j] !== ch && text[j] !== "\n") j += text[j] === "\\" ? 2 : 1;
        for (let k = i + 1; k < j && k < text.length; k++) if (text[k] === "\n") line++;
        append(text.slice(i, Math.min(j + 1, text.length)));
        if (text[j] === "\n") line++;
        i = j;
        continue;
      }
      if (stack.length === 0 && blank && ch === "<" && text.startsWith("<!--", i)) {
        i += 3;
        continue;
      }
      if (stack.length === 0 && blank && ch === "-" && text.startsWith("-->", i)) {
        i += 2;
        continue;
      }
      if (ch === "(" || ch === "[" || (ch === "{" && blocks.length === 0 && declName(buf).prop.startsWith("--"))) {
        blocks.push(ch === "(" ? ")" : ch === "[" ? "]" : "}");
        append(ch);
      } else if (blocks.length > 0 || ch === ")" || ch === "]") {
        if (ch === blocks[blocks.length - 1]) blocks.pop();
        append(ch);
      } else if (ch === ";") flushDecl();
      else if (ch === "{") open();
      else if (ch === "}") {
        flushDecl();
        pop();
      } else append(ch, /\s/.test(ch));
    }
    flushDecl();
    while (stack.length > 0) pop(); // CSS Syntax closes every block still open at the end of the input
  }
  rules.sort((a, b) => a.order - b.order);
  return { rules, layers, imports, properties, skipped };
}
