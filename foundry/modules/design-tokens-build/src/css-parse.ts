// A small, linear CSS reader for token stylesheets: style rules with their selector lists, declarations
// (`!important` noted), the cascade layer they sit in (`@layer a { }`, nested `a.b`, anonymous layers, `@layer a, b;`
// order statements) and the conditional at-rules around them (@media, @supports, @container). Nested style rules
// are flattened (`&` replaced, otherwise a descendant). Comments, strings and parentheses are respected, so a brace
// or semicolon inside them never splits a rule. Other at-rule blocks (@keyframes, @font-face, @theme, @property) are
// skipped: they do not set custom properties on elements. Zero dependencies; the tests compare it with postcss.

/** One declaration. */
export interface CssDecl {
  readonly prop: string;
  readonly value: string;
  readonly important: boolean;
  readonly line: number;
}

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
  /** Layer names in cascade order (first mention wins), across every file. */
  readonly layers: readonly string[];
}

/** One stylesheet to read, in cascade order. */
export interface CssSource {
  readonly name: string;
  readonly text: string;
}

/** Inputs above this size are refused (a token file is a few kilobytes). */
export const MAX_CSS_BYTES = 4_000_000;

type Frame =
  | { kind: "style"; selectors: string[]; decls: CssDecl[]; line: number; order: number }
  | { kind: "layer"; name: string }
  | { kind: "cond"; prelude: string }
  | { kind: "skip" };

const CONDITIONAL = new Set(["media", "supports", "container", "scope", "starting-style"]);

/** Split on commas that are not inside parentheses or brackets. */
export function splitTopLevel(s: string, sep = ","): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    if (ch === sep && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim() !== "") out.push(cur.trim());
  return out;
}

const norm = (s: string): string => s.replace(/\s+/g, " ").trim();

function nestSelectors(parent: readonly string[], child: string[]): string[] {
  if (parent.length === 0) return child;
  return parent.flatMap((p) => child.map((c) => (c.includes("&") ? c.split("&").join(p) : `${p} ${c}`)));
}

/** Read stylesheets in order. Throws RangeError past MAX_CSS_BYTES. */
export function parseCss(sources: readonly CssSource[]): ParsedCss {
  const rules: CssRule[] = [];
  const layers: string[] = [];
  const addLayer = (n: string): void => {
    if (!layers.includes(n)) layers.push(n);
  };
  let anon = 0;
  let order = 0;
  for (const src of sources) {
    const text = src.text;
    if (text.length > MAX_CSS_BYTES) throw new RangeError(`${src.name} is larger than ${MAX_CSS_BYTES} characters`);
    const stack: Frame[] = [];
    let buf = "";
    let bufLine = 1;
    let line = 1;
    let paren = 0;
    const layerPath = (): string[] => stack.flatMap((f) => (f.kind === "layer" ? [f.name] : []));
    const inSkip = (): boolean => stack.some((f) => f.kind === "skip");
    const styleTop = (): Extract<Frame, { kind: "style" }> | undefined => {
      const top = stack[stack.length - 1];
      return top?.kind === "style" ? top : undefined;
    };
    const flushDecl = (): void => {
      const s = buf.trim();
      const top = styleTop();
      if (top && s !== "" && !inSkip()) {
        const i = s.indexOf(":");
        if (i > 0) {
          let value = s.slice(i + 1).trim();
          const important = /!\s*important\s*$/i.test(value);
          if (important) value = value.replace(/!\s*important\s*$/i, "").trim();
          top.decls.push({ prop: s.slice(0, i).trim(), value, important, line: bufLine });
        }
      } else if (!top && s.startsWith("@layer") && !inSkip()) {
        const prefix = layerPath();
        for (const n of splitTopLevel(s.slice(6))) addLayer([...prefix, n.trim()].join("."));
      }
      buf = "";
    };
    const startBuf = (): void => {
      if (buf.trim() === "") bufLine = line;
    };
    for (let i = 0; i < text.length; i++) {
      const ch = text[i] ?? "";
      if (ch === "\n") line++;
      if (ch === "/" && text[i + 1] === "*") {
        const end = text.indexOf("*/", i + 2);
        const stop = end < 0 ? text.length : end + 2;
        for (let k = i; k < stop; k++) if (text[k] === "\n") line++;
        i = stop - 1;
        buf += " ";
        continue;
      }
      if (ch === '"' || ch === "'") {
        startBuf();
        let j = i + 1;
        while (j < text.length && text[j] !== ch) {
          if (text[j] === "\\") j++;
          if (text[j] === "\n") line++;
          j++;
        }
        buf += text.slice(i, j + 1);
        i = j;
        continue;
      }
      if (ch === "(") paren++;
      if (ch === ")") paren = Math.max(0, paren - 1);
      if (paren > 0) {
        startBuf();
        buf += ch;
        continue;
      }
      if (ch === ";") {
        flushDecl();
        continue;
      }
      if (ch === "{") {
        const prelude = norm(buf);
        const top = styleTop(); // inside a rule, the text after the last ";" is a nested rule's prelude
        buf = "";
        if (prelude.startsWith("@")) {
          const m = /^@([\w-]+)\s*(.*)$/.exec(prelude);
          const name = (m?.[1] ?? "").toLowerCase();
          const rest = (m?.[2] ?? "").trim();
          if (name === "layer") {
            const n = rest === "" ? `<anonymous-${++anon}>` : rest;
            const full = [...layerPath(), n].join(".");
            addLayer(full);
            stack.push({ kind: "layer", name: n });
          } else if (CONDITIONAL.has(name)) stack.push({ kind: "cond", prelude: `${name} ${rest}`.trim() });
          else stack.push({ kind: "skip" });
        } else {
          const parentSel = top ? top.selectors : [];
          stack.push({ kind: "style", selectors: nestSelectors(parentSel, splitTopLevel(prelude).map(norm)), decls: [], line: bufLine, order: order++ });
        }
        continue;
      }
      if (ch === "}") {
        flushDecl();
        const f = stack.pop();
        if (f?.kind === "style" && !inSkip()) {
          const path = layerPath();
          rules.push({
            selectors: f.selectors,
            decls: f.decls,
            layer: path.length > 0 ? path.join(".") : null,
            conditions: stack.flatMap((x) => (x.kind === "cond" ? [x.prelude] : [])),
            order: f.order,
            file: src.name,
            line: f.line,
          });
        }
        continue;
      }
      startBuf();
      buf += ch;
    }
  }
  rules.sort((a, b) => a.order - b.order);
  return { rules, layers };
}
