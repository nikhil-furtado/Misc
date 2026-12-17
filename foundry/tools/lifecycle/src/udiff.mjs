// Unified diffs without git: Myers' line diff and the `git apply` patch format (a/ b/ prefixes, /dev/null for added
// and deleted files, "\ No newline at end of file"). Used by diff, backport, proposals and the no-git fallback.

/** Lines that keep their newline, so "x" and "x\n" differ exactly as git sees them. */
export function splitLines(text) {
  if (text === "") return [];
  const lines = text.split("\n").map((l) => `${l}\n`);
  if (text.endsWith("\n")) lines.pop();
  else lines[lines.length - 1] = lines[lines.length - 1].slice(0, -1);
  return lines;
}

const TRACE_LIMIT = 40_000_000;

/** Edit script [{ op: " " | "-" | "+", line }] from a to b (Myers). Past the trace budget: delete all, insert all. */
export function diffLines(a, b) {
  const n = a.length;
  const m = b.length;
  const max = n + m;
  const off = max + 1;
  const v = new Int32Array(2 * max + 3);
  const trace = [];
  let found = false;
  for (let d = 0; d <= max && !found; d += 1) {
    if ((d + 1) * v.length > TRACE_LIMIT) return [...a.map((line) => ({ op: "-", line })), ...b.map((line) => ({ op: "+", line }))];
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x += 1; y += 1; }
      v[off + k] = x;
      if (x >= n && y >= m) { found = true; break; }
    }
  }
  const ops = [];
  let x = n;
  let y = m;
  for (let d = trace.length - 1; d >= 0; d -= 1) {
    const vd = trace[d];
    const k = x - y;
    const prevK = k === -d || (k !== d && vd[off + k - 1] < vd[off + k + 1]) ? k + 1 : k - 1;
    const prevX = d === 0 ? 0 : vd[off + prevK];
    const prevY = d === 0 ? 0 : prevX - prevK;
    while (x > prevX && y > prevY) { ops.push({ op: " ", line: a[x - 1] }); x -= 1; y -= 1; }
    if (d > 0) {
      if (x === prevX) ops.push({ op: "+", line: b[prevY] });
      else ops.push({ op: "-", line: a[prevX] });
    }
    x = prevX;
    y = prevY;
  }
  return ops.reverse();
}

/** Hunks of an edit script with `context` lines around each change: [{ oldStart, oldCount, newStart, newCount, ops }]. */
export function hunksOf(ops, context = 3) {
  const changed = [];
  ops.forEach((o, i) => { if (o.op !== " ") changed.push(i); });
  const hunks = [];
  let i = 0;
  while (i < changed.length) {
    let start = Math.max(0, changed[i] - context);
    let end = Math.min(ops.length, changed[i] + context + 1);
    while (i + 1 < changed.length && changed[i + 1] - context <= end) { i += 1; end = Math.min(ops.length, changed[i] + context + 1); }
    let oldLine = 0;
    let newLine = 0;
    for (let j = 0; j < start; j += 1) { if (ops[j].op !== "+") oldLine += 1; if (ops[j].op !== "-") newLine += 1; }
    const slice = ops.slice(start, end);
    const oldCount = slice.filter((o) => o.op !== "+").length;
    const newCount = slice.filter((o) => o.op !== "-").length;
    hunks.push({ oldStart: oldCount === 0 ? oldLine : oldLine + 1, oldCount, newStart: newCount === 0 ? newLine : newLine + 1, newCount, ops: slice });
    start = end;
    i += 1;
  }
  return hunks;
}

const body = (ops) => ops.flatMap((o) => (o.line.endsWith("\n") ? [`${o.op}${o.line.slice(0, -1)}`] : [`${o.op}${o.line}`, "\\ No newline at end of file"]));

/**
 * A git-style patch for one file, or "" when the texts are equal. oldText null means the file is added, newText null
 * that it is deleted. Paths are written as given (callers rewrite them, e.g. to modules/<id>/...).
 */
export function unifiedDiff(oldText, newText, { oldPath, newPath = oldPath, context = 3 }) {
  if (oldText === newText) return "";
  const ops = diffLines(splitLines(oldText ?? ""), splitLines(newText ?? ""));
  const lines = [`diff --git a/${oldPath} b/${newPath}`];
  if (oldText === null) lines.push("new file mode 100644");
  if (newText === null) lines.push("deleted file mode 100644");
  lines.push(oldText === null ? "--- /dev/null" : `--- a/${oldPath}`, newText === null ? "+++ /dev/null" : `+++ b/${newPath}`);
  for (const h of hunksOf(ops, context)) lines.push(`@@ -${h.oldStart},${h.oldCount} +${h.newStart},${h.newCount} @@`, ...body(h.ops));
  return `${lines.join("\n")}\n`;
}
