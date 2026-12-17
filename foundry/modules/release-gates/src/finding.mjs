// The one shape of an integrity finding. Only these five fields leave a check, and none of them is ever built
// from matched text: a finding says where and what kind, never the value.

/** `{check, path, line, kind, hint}`; `line` is 1-based, 0 when the finding is about the whole file. */
export function finding(check, path, line, kind, hint) {
  return { check, path: String(path), line: Number.isInteger(line) && line > 0 ? line : 0, kind, hint };
}

export const byLocation = (a, b) => (a.path === b.path ? a.line - b.line || (a.kind < b.kind ? -1 : 1) : a.path < b.path ? -1 : 1);
