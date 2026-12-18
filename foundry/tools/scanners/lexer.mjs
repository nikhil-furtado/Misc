// Comment and string classes for the fail-open scanner, which reads code with comments blanked: a lexer that reads
// code as a comment hides every finding behind it, so this one errs toward not blanking. Template literals keep a
// stack (`${` enters code, its matching `}` returns), and so do Python f- and t-strings (`{...}`, format specs, nested
// same-type quotes). Where a `/` may open a regex or divide (after `)`, `]`, `}`, `!`, `++`, `--`) and a regex reading
// is plausible, both readings run side by side; a character is a comment or a string only when every live reading
// says so, and past MAX_READINGS readings or MAX_DEPTH frames nothing more is blanked. A `/*` that never closes is
// no comment, and one spanning lines must start its line. A line comment ends at any line terminator (a lone CR, and in
// JS U+2028/U+2029 too). Linear: readings move forward once, look-aheads are memoised.
export const COMMENT = 1;
export const STR = 2;
export const MAX_READINGS = 8;
export const MAX_DEPTH = 64; // nesting deeper than this is not real code: stop blanking rather than compare deep stacks
const [CODE, TPL, FSTR, FEXPR] = [0, 1, 2, 3]; // frame kinds (CODE doubles as the plain-code class)
const [OP, VAL, AMB] = [0, 1, 2]; // a `/` here opens a regex, divides, or may do either
const REGEX_KEYWORD = /(?:^|[^\w$])(?:return|typeof|case|void|in|of|yield|await|delete|throw|new|else|do|default|extends)\s*$/;
const isWord = (c) => (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 36 || c >= 128;
/** End (index after the closing slash) of a JS regex literal from each slash, or -1: one right-to-left pass. */
function regexEnds(text) {
  const n = text.length;
  const out = new Int32Array(n + 2).fill(-1);
  const inside = new Int32Array(n + 2).fill(-1);
  for (let k = n - 1; k >= 0; k--) {
    const c = text.charCodeAt(k);
    if (c === 10) continue; // newline: both stay -1
    if (c === 92) { out[k] = out[k + 2]; inside[k] = inside[k + 2]; } // a backslash skips the next character
    else if (c === 91) { out[k] = inside[k + 1]; inside[k] = inside[k + 1]; } // [ opens a class
    else if (c === 93) { out[k] = out[k + 1]; inside[k] = out[k + 1]; } // ] closes it
    else if (c === 47) { out[k] = k; inside[k] = inside[k + 1]; }
    else { out[k] = out[k + 1]; inside[k] = inside[k + 1]; }
  }
  return out;
}
function context(text, kind) { // look-ahead shared by every reading, memoised for increasing positions
  const n = text.length;
  let ends = null;
  const nextOf = (re) => { let from = -1; let to = -1; return (i) => { if (i < from || i > to) { from = i; re.lastIndex = i; to = re.exec(text)?.index ?? n; } return to; }; };
  const nl = nextOf(kind === "py" ? /\n/g : /[\n\u2028\u2029]/g); // ECMAScript ends a line comment at U+2028/U+2029 too
  const close = nextOf(/\*\//g);
  const cx = { text, n, lineHasCode: false, forks: [], nextNl: nl };
  cx.regexEnd = (i) => { ends ??= regexEnds(text); return ends[i + 1] < 0 ? -1 : ends[i + 1] + 1; };
  cx.blockEnd = (i) => { const e = close(i + 2); return e === n || (nl(i) < e && cx.lineHasCode) ? -1 : e + 2; };
  return cx;
}
/** [end, closed] of a quoted string whose body starts at `from`; a backslash skips the next character. */
function quoteEnd(text, from, q, n) {
  let j = from;
  while (j < n && !text.startsWith(q, j) && !(text[j] === "\n" && q.length === 1)) j += text[j] === "\\" ? 2 : 1;
  return j < n && text[j] !== "\n" ? [j + q.length, true] : [Math.min(j, n), false];
}
const span = (st, i, len, cls) => { st.until = i + len; st.cls = cls; return cls; };
const at = (st, prev, last) => { st.prev = prev; st.last = last; return CODE; };
/** A regex after `)` or `]` is used: after its flags comes a member access or an expression end (bounded look). */
function regexFollows(text, e) {
  const stop = Math.min(text.length, e + 16);
  let k = e;
  while (k < stop && /[a-z]/.test(text[k])) k++;
  while (k < stop && (text[k] === " " || text[k] === "\t")) k++;
  return k === stop || ".;),]}:?&|\n\r".includes(text[k]);
}
function slash(st, i, cx) {
  const { text } = cx;
  const next = text.charCodeAt(i + 1);
  if (next === 47 && text[i - 1] !== ":") return span(st, i, cx.nextNl(i) - i, COMMENT); // `://` is a URL in markup text
  if (next === 42) { const end = cx.blockEnd(i); if (end > 0) return span(st, i, end - i, COMMENT); }
  let mode = st.prev;
  if (mode === VAL && st.last >= 0 && isWord(text.charCodeAt(st.last)) && REGEX_KEYWORD.test(text.slice(Math.max(0, st.last - 11), st.last + 1))) mode = OP;
  const e = mode === VAL ? -1 : cx.regexEnd(i);
  if (e < 0 || (mode === AMB && !regexFollows(text, e))) return at(st, OP, i);
  if (mode === AMB) cx.forks.push({ ...st, fr: st.fr.map((f) => ({ ...f })), prev: OP, last: i, until: 0 }); // the dividing reading
  at(st, VAL, e - 1);
  return span(st, i, e - i, CODE);
}
function stepJs(st, i, cx) {
  const { text } = cx;
  const fr = st.fr;
  const top = fr[fr.length - 1];
  const c = text.charCodeAt(i);
  if (top.t === TPL) {
    if (c === 92) return span(st, i, 2, CODE);
    if (c === 96) { fr.pop(); return at(st, VAL, i); }
    if (c === 36 && text.charCodeAt(i + 1) === 123) { fr.push({ t: CODE, d: 0, tpl: true }); at(st, OP, i); return span(st, i, 2, CODE); }
    return CODE;
  }
  if (c === 47) return slash(st, i, cx);
  if (c === 39 || c === 34) { const [end, closed] = quoteEnd(text, i + 1, text[i], cx.n); at(st, VAL, end - 1); return span(st, i, end - i, closed ? STR : CODE); }
  if (c === 96) { fr.push({ t: TPL }); return CODE; }
  if (c <= 32) return CODE;
  // Brace depth matters only inside a template expression, where the matching `}` returns to the template.
  if (c === 123) { if (top.tpl) top.d++; return at(st, OP, i); }
  if (c === 125 && top.tpl && top.d === 0) { fr.pop(); return CODE; }
  if (c === 125 && top.tpl) top.d--;
  if (isWord(c) || c === 46) return at(st, VAL, i);
  return at(st, c === 41 || c === 93 || c === 125 || c === 33 || ((c === 43 || c === 45) && text.charCodeAt(i - 1) === c) ? AMB : OP, i);
}
function pyString(st, i, cx) {
  const { text } = cx;
  let j = i;
  while (j > 0 && i - j < 2 && /[rbuftRBUFT]/.test(text[j - 1])) j--;
  const prefix = j > 0 && /\w/.test(text[j - 1]) ? "" : text.slice(j, i);
  const q = text.startsWith(text[i].repeat(3), i) ? text[i].repeat(3) : text[i];
  if (/[ftFT]/.test(prefix)) { st.fr.push({ t: FSTR, q, raw: /[rR]/.test(prefix) }); return span(st, i, q.length, CODE); }
  const [end, closed] = quoteEnd(text, i + q.length, q, cx.n);
  return span(st, i, end - i, closed ? STR : CODE);
}
function stepPy(st, i, cx) {
  const { text } = cx;
  const fr = st.fr;
  const top = fr[fr.length - 1];
  const c = text[i];
  if (top.t === FSTR) {
    if (c === "\\") return span(st, i, top.raw && text[i + 1] !== top.q[0] && text[i + 1] !== "\\" ? 1 : 2, CODE); // raw: `\{` opens a field
    if (text.startsWith(top.q, i)) { fr.pop(); return span(st, i, top.q.length, CODE); }
    if (c === "\n" && top.q.length === 1) fr.pop();
    else if (c === "{" && text[i + 1] === "{") return span(st, i, 2, CODE);
    else if (c === "{") fr.push({ t: FEXPR, d: 0, spec: false });
    return CODE;
  }
  if (top.t === FEXPR && top.spec) { // a format spec is text: quotes and `#` in it are literal, `{` nests a field
    if (c === "{") fr.push({ t: FEXPR, d: 0, spec: false });
    else if (c === "}") fr.pop();
    return CODE;
  }
  if (top.t === FEXPR) { // a replacement field is code, but `#` in it is never read as a comment
    if (top.d === 0 && (c === "}" || c === ":")) { if (c === "}") fr.pop(); else top.spec = true; return CODE; }
    if ("([{".includes(c)) top.d++;
    else if (")]}".includes(c) && top.d > 0) top.d--;
  } else if (c === "#") return span(st, i, cx.nextNl(i) - i, COMMENT);
  return c === '"' || c === "'" ? pyString(st, i, cx) : CODE;
}
function sameReading(a, b, p) {
  const inA = a.until > p;
  if (a.prev !== b.prev || a.last !== b.last || a.fr.length !== b.fr.length || inA !== b.until > p || (inA && (a.until !== b.until || a.cls !== b.cls))) return false;
  return a.fr.every((x, k) => { const y = b.fr[k]; return x.t === y.t && x.d === y.d && x.q === y.q && x.spec === y.spec && x.tpl === y.tpl; });
}
// Classify every character of source text (kind "js" or "py"): { text, mask } where text has comment characters
// replaced by spaces (newlines kept and a lone CR made one, so line numbers stay exact) and mask[i] is COMMENT, STR or 0 where all agree.
export function lexCode(raw, kind, { maxReadings = MAX_READINGS } = {}) {
  const text = raw.replace(/\r(?!\n)/g, "\n"); // a lone CR ends a line (JS and Python): same length, so indices stay valid
  const mask = new Uint8Array(text.length);
  const cx = context(text, kind);
  const step = kind === "py" ? stepPy : stepJs;
  let readings = [{ fr: [{ t: CODE, d: 0, tpl: false }], prev: OP, last: -1, until: 0, cls: CODE }];
  for (let i = 0; i < text.length; i++) {
    let agreed = -1;
    for (const st of readings) { const cls = i < st.until ? st.cls : step(st, i, cx); agreed = agreed === -1 || agreed === cls ? cls : CODE; }
    if (cx.forks.length) { readings.push(...cx.forks.splice(0)); agreed = CODE; }
    if (readings.length > 1) readings = readings.filter((s, k) => { for (let m = 0; m < k; m++) if (sameReading(s, readings[m], i + 1)) return false; return true; });
    mask[i] = agreed;
    if (readings.length > maxReadings || readings.some((r) => r.fr.length > MAX_DEPTH)) break; // fail closed: nothing after here is blanked
    const c = text.charCodeAt(i);
    if (c === 10) cx.lineHasCode = false;
    else if (c > 32) cx.lineHasCode = true;
  }
  const parts = [];
  for (let i = 0, j = 1; i < text.length; i = j, j = i + 1) {
    while (j < text.length && (mask[j] === COMMENT) === (mask[i] === COMMENT)) j++;
    parts.push(mask[i] === COMMENT ? text.slice(i, j).replace(/[^\n]/g, " ") : text.slice(i, j));
  }
  return { text: parts.join(""), mask };
}
/** Replace comment characters with spaces, keeping every newline, so line numbers stay exact. kind: "js" or "py". */
export const blankComments = (text, kind) => lexCode(text, kind).text;
