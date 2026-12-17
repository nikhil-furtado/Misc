// The one shape of an integrity finding. Only these five fields leave a check, and none of them is ever built
// from matched text: a finding says where and what kind, never the value.

/** `{check, path, line, kind, hint}`; `line` is 1-based, 0 when the finding is about the whole file. */
export function finding(check, path, line, kind, hint) {
  return { check, path: String(path), line: Number.isInteger(line) && line > 0 ? line : 0, kind, hint };
}

export const byLocation = (a, b) => (a.path === b.path ? a.line - b.line || (a.kind < b.kind ? -1 : 1) : a.path < b.path ? -1 : 1);

/** `s` safe to print on a terminal: control characters (C0, DEL, C1, line and paragraph separators) become \uXXXX. */
export function printable(s) {
  let out = "";
  for (const ch of String(s)) {
    const c = ch.codePointAt(0);
    out += c < 0x20 || (c >= 0x7f && c <= 0x9f) || c === 0x2028 || c === 0x2029 ? `\\u${c.toString(16).padStart(4, "0")}` : ch;
  }
  return out;
}
