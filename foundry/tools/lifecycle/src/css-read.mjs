// A CSS reader for the contrast gate after CSS Syntax 3: comments, strings, escapes and url() are tokens; names unescape;
// blocks nest as a browser nests them (a closer not matching the innermost block is a token; open blocks close at EOF).
const HEX = /^[0-9a-fA-F]$/;
const isName = (c) => c !== undefined && (/[\w-]/.test(c) || c.codePointAt(0) >= 0x80);
const isNameStart = (c) => c !== undefined && (/[A-Za-z_]/.test(c) || c.codePointAt(0) >= 0x80);
const isWs = (c) => c === " " || c === "\t" || c === "\n";
const CLOSE = { "{": "}", "(": ")", "[": "]" };
export const lowerAscii = (v) => v.replace(/[A-Z]/g, (c) => c.toLowerCase()); // CSS folds ASCII only (U+212A stays)
/** Tokens: { t: ws | str | bad | url | hash | at | word | num | delim | { } ( ) [ ] ; : , , v, cm }; cm: after a comment. */
export function tokenize(css) {
  const s = Array.from(String(css ?? "").replace(/\r\n?|\f/g, "\n").replace(/\0/g, "\uFFFD"));
  const out = [], cms = []; let i = 0;
  const validEsc = (k) => s[k] === "\\" && s[k + 1] !== "\n";
  const esc = () => {
    if (i >= s.length || !HEX.test(s[i])) return i >= s.length ? "\uFFFD" : s[i++];
    let h = "";
    while (h.length < 6 && HEX.test(s[i] ?? "")) h += s[i++];
    if (isWs(s[i])) i++;
    const cp = parseInt(h, 16);
    return cp === 0 || (cp >= 0xd800 && cp <= 0xdfff) || cp > 0x10ffff ? "\uFFFD" : String.fromCodePoint(cp);
  };
  const name = () => { let v = ""; for (;;) { if (isName(s[i])) v += s[i++]; else if (validEsc(i)) { i++; v += esc(); } else return v; } };
  const identAt = (k) => (s[k] === "-" ? isNameStart(s[k + 1]) || s[k + 1] === "-" || validEsc(k + 1) : isNameStart(s[k]) || validEsc(k));
  const url = () => {
    let v = "";
    for (;;) {
      const d = s[i];
      if (d === undefined || d === ")") { i++; return { t: "url", v }; }
      if (isWs(d)) { while (isWs(s[i])) i++; if (s[i] === ")" || s[i] === undefined) { i++; return { t: "url", v }; } break; }
      if (d === '"' || d === "'" || d === "(" || /[\x00-\x08\x0b\x0e-\x1f\x7f]/.test(d) || (d === "\\" && !validEsc(i))) break;
      if (d === "\\") { i++; v += esc(); } else { v += d; i++; }
    }
    for (;;) { const d = s[i]; if (d === undefined || d === ")") { i++; return { t: "bad", v }; } if (validEsc(i)) { i++; esc(); } else i++; }
  };
  while (i < s.length) {
    const c = s[i], cdx = c === "<" ? "<!--" : c === "-" ? "-->" : null; // CDO and CDC: ignored at the top level only
    if (cdx && s.slice(i, i + cdx.length).join("") === cdx) { i += cdx.length; out.push({ t: cdx === "<!--" ? "cdo" : "cdc", v: cdx }); continue; }
    if (c === "/" && s[i + 1] === "*") { i += 2; while (i < s.length && !(s[i] === "*" && s[i + 1] === "/")) i++; i += 2; cms.push(out.length); continue; }
    if (isWs(c)) { while (isWs(s[i])) i++; out.push({ t: "ws" }); continue; }
    if (c === '"' || c === "'") {
      let v = "";
      for (i++; i < s.length && s[i] !== c && s[i] !== "\n";) if (s[i] !== "\\") v += s[i++]; else if (s[++i] === "\n") i++; else if (i < s.length) v += esc();
      out.push({ t: s[i] === "\n" ? "bad" : "str", v });
      if (s[i] !== "\n") i++;
      continue;
    }
    const num = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(/[\d.+-]/.test(c) ? s.slice(i, i + 64).join("") : "");
    if (num && /\d/.test(num[0]) && !(c === "-" && identAt(i))) { i += num[0].length; out.push({ t: "num", v: num[0] + (identAt(i) ? name() : s[i] === "%" ? s[i++] : "") }); continue; }
    if (c === "#" && (isName(s[i + 1]) || validEsc(i + 1))) { i++; out.push({ t: "hash", v: name() }); continue; }
    if (c === "@" && identAt(i + 1)) { i++; out.push({ t: "at", v: lowerAscii(name()) }); continue; }
    if (identAt(i)) {
      const v = name();
      let k = i + 1;
      while (s[i] === "(" && isWs(s[k])) k++;
      if (s[i] === "(" && lowerAscii(v) === "url" && s[k] !== '"' && s[k] !== "'") { i = k; out.push(url()); } else out.push({ t: "word", v });
      continue;
    }
    i++;
    out.push("{}()[];:,".includes(c) ? { t: c } : { t: "delim", v: c });
  }
  for (const k of cms) if (out[k]) out[k].cm = true; // a comment still separates two tokens (`#1a1/**/c20` is not #1a1c20)
  return out;
}
export const MAX_DEPTH = 64;
/** Nest tokens into blocks: { t: "block", open, kids }, or null when blocks nest deeper than MAX_DEPTH. */
export function blocks(tokens) {
  const root = { kids: [] }, stack = [root];
  for (const tk of tokens) {
    const top = stack[stack.length - 1];
    if (CLOSE[tk.t] && stack.length > MAX_DEPTH) return null;
    if (CLOSE[tk.t]) { const b = { t: "block", open: tk.t, kids: [], cm: tk.cm }; top.kids.push(b); stack.push(b); }
    else if (stack.length > 1 && tk.t === CLOSE[top.open]) stack.pop();
    else top.kids.push(tk);
  }
  return root.kids;
}
/** Component values back to text, escapes resolved. */
export const text = (list) => list.map((c, k) => (k > 0 && c.cm ? " " : "") + (c.t === "block" ? `${c.open}${text(c.kids)}${CLOSE[c.open]}` : c.t === "str" ? JSON.stringify(c.v)
  : c.t === "hash" ? `#${c.v}` : c.t === "url" ? `url(${c.v})` : c.t === "at" ? `@${c.v}` : c.t === "ws" ? " " : (c.v ?? c.t))).join("");
const isBrace = (x) => x.t === "block" && x.open === "{";
// A browser drops a value with a bad string, bad url() or unmatched ), ] or } (any closer left as a kid) at any depth.
const BAD = new Set(["bad", ")", "]", "}"]), hasBad = (list) => list.some((x) => BAD.has(x.t) || (x.t === "block" && hasBad(x.kids)));
// Where a declaration starting at kids[i] ends (its ';' or the end), or -1: it must be an ident then ':', and a non-custom
// one whose value holds a {} block is a nested rule unless that block is its whole value (CSS Syntax 3). So nothing is
// scanned past a nested rule's own block: reading nested rules stays linear.
function declEnd(kids, i) {
  let j = i + 1, seen = false;
  while (kids[j]?.t === "ws") j++;
  if (kids[i].t !== "word" || kids[j]?.t !== ":") return -1;
  for (j++; j < kids.length && kids[j].t !== ";"; j++) {
    if (isBrace(kids[j]) && !kids[i].v.startsWith("--")) { do j++; while (kids[j]?.t === "ws"); return seen || (j < kids.length && kids[j].t !== ";") ? -1 : j; }
    seen ||= kids[j].t !== "ws";
  }
  return j;
}
function declaration(part) {
  const at = part.filter((x) => x.t !== "ws");
  let value = part.slice(part.indexOf(at[1]) + 1);
  let end = value.length;
  while (value[end - 1]?.t === "ws") end--;
  let important = false;
  if (value[end - 1]?.t === "word" && lowerAscii(value[end - 1].v) === "important") {
    let k = end - 2;
    while (value[k]?.t === "ws") k--;
    if (value[k]?.t === "delim" && value[k].v === "!") { important = true; end = k; }
  }
  value = value.slice(0, end); // nor a top-level '!' other than the !important suffix
  return { decl: at[0].v, value: text(value).trim(), important, bad: hasBad(value) || value.some((x) => x.t === "delim" && x.v === "!") };
}
// Contents: { decl, value, important } | { at, prelude, body } | { prelude, body }; a failed declaration is a nested rule.
export function contents(kids, nested) {
  const out = [];
  let i = 0;
  const upto = (stop) => { const start = i; while (i < kids.length && !stop(kids[i])) i++; return kids.slice(start, i); };
  while (i < kids.length) {
    const k = kids[i];
    if (k.t === "ws" || (nested ? k.t === ";" : k.t === "cdo" || k.t === "cdc")) { i++; continue; }
    if (k.t === "at") {
      i++;
      const prelude = upto((x) => x.t === ";" || isBrace(x));
      out.push({ at: k.v, prelude, body: kids[i++]?.t === "block" ? kids[i - 1].kids : null });
      continue;
    }
    const end = nested ? declEnd(kids, i) : -1;
    if (end >= 0) { const decl = declaration(kids.slice(i, end)); if (!decl.bad) out.push(decl); i = end + 1; continue; }
    const prelude = upto((x) => (nested && x.t === ";") || isBrace(x));
    if (kids[i++]?.t === "block") out.push({ prelude, body: kids[i - 1].kids });
  }
  return out;
}
/** The stylesheet's top-level items, or null when it nests deeper than MAX_DEPTH (never read by recursion). */
export const sheet = (css) => { const b = blocks(tokenize(css)); return b && contents(b, false); };
