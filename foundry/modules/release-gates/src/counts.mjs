// Test counts read from a runner's own output, so status files carry generated numbers instead of typed ones.

const ESC = String.fromCharCode(27);
const BEL = String.fromCharCode(7);
// Every run is bounded by the next ESC, so a hostile log without terminators is still read in linear time.
const ANSI = new RegExp(`${ESC}\\[[0-9;?]{0,32}[ -/]{0,8}[@-~]|${ESC}\\][^${BEL}${ESC}]{0,4096}(?:${BEL}|${ESC}\\\\)`, "g");

/** Remove ANSI escape sequences (colours, cursor moves) from CLI output. */
export function stripAnsi(text) {
  return String(text ?? "").replace(ANSI, "");
}

/** The LAST match of `re` in `text`: a runner prints its summary at the end, after any test's own output. */
function lastMatch(re, text) {
  const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
  let last = null;
  for (const m of text.matchAll(g)) last = m;
  return last;
}
const num = (re, text) => {
  const m = lastMatch(re, text);
  return m ? Number(m[1]) : null;
};
const counts = (passed, failed, skipped, framework, total) => ({
  passed, failed, skipped, total: total ?? passed + failed + skipped, framework,
});
/** "1 failed, 2 skipped, 140 passed" -> {failed: 1, skipped: 2, passed: 140}; plurals folded. */
function tokens(list) {
  const out = {};
  for (const m of list.matchAll(/(\d+)\s+([a-z]+)/g)) out[m[2].replace(/s$/, "")] = Number(m[1]);
  return out;
}

/**
 * Parse the LAST summary of a test run (node:test, TAP, vitest, jest, pytest, mocha, "All N tests passed", "N/M tests passed").
 * Returns `{passed, failed, skipped, total, framework}` or null when the output carries no recognisable summary.
 */
export function parseTestCounts(raw) {
  const text = stripAnsi(raw);
  if (!text.trim()) return null;
  const nodePassed = num(/^(?:#|ℹ)\s*pass\s+(\d+)/m, text);
  const nodeFailed = num(/^(?:#|ℹ)\s*fail\s+(\d+)/m, text);
  if (nodePassed !== null || nodeFailed !== null) {
    const total = num(/^(?:#|ℹ)\s*tests\s+(\d+)/m, text);
    const skipped = (num(/^(?:#|ℹ)\s*skipped\s+(\d+)/m, text) ?? 0) + (num(/^(?:#|ℹ)\s*todo\s+(\d+)/m, text) ?? 0);
    return counts(nodePassed ?? 0, nodeFailed ?? 0, skipped, total !== null || /^ℹ/m.test(text) ? "node:test" : "tap", total ?? undefined);
  }
  const vitest = lastMatch(/^[ \t]*Tests[ \t]{2,}([^\n]+?)\((\d+)\)[ \t]*$/m, text);
  if (vitest) {
    const t = tokens(vitest[1]);
    return counts(t.passed ?? 0, t.failed ?? 0, (t.skipped ?? 0) + (t.todo ?? 0), "vitest", Number(vitest[2]));
  }
  const jest = lastMatch(/^[ \t]*Tests:[ \t]+(.+)$/m, text);
  if (jest) {
    const t = tokens(jest[1]);
    if (t.passed !== undefined || t.failed !== undefined) return counts(t.passed ?? 0, t.failed ?? 0, (t.skipped ?? 0) + (t.todo ?? 0), "jest", t.total);
  }
  const py = lastMatch(/^[= \t]*((?:\d+ (?:passed|failed|skipped|errors?|xfailed|xpassed|deselected|warnings?)(?:, )?)+) in [\d.]+s\b/m, text);
  if (py) {
    const t = tokens(py[1]);
    return counts((t.passed ?? 0) + (t.xpassed ?? 0), (t.failed ?? 0) + (t.error ?? 0), (t.skipped ?? 0) + (t.xfailed ?? 0), "pytest");
  }
  const passing = num(/^[ \t]*(\d+) passing\b/m, text);
  if (passing !== null) return counts(passing, num(/^[ \t]*(\d+) failing\b/m, text) ?? 0, num(/^[ \t]*(\d+) pending\b/m, text) ?? 0, "mocha");
  const tapOk = (text.match(/^ok \d+\b(?!.*# SKIP)/gm) ?? []).length;
  const tapNotOk = (text.match(/^not ok \d+\b(?!.*# (?:TO)DO)/gm) ?? []).length;
  if (tapOk + tapNotOk > 0) return counts(tapOk, tapNotOk, (text.match(/^ok \d+\b.*# SKIP/gm) ?? []).length, "tap");
  const all = num(/\ball (\d+) tests? passed\b/i, text);
  if (all !== null) return counts(all, 0, 0, "generic");
  const frac = lastMatch(/\b(\d{1,9})[ \t]*\/[ \t]*(\d{1,9}) tests? passed\b/i, text);
  if (frac && Number(frac[1]) <= Number(frac[2])) return counts(Number(frac[1]), Number(frac[2]) - Number(frac[1]), 0, "generic");
  return null;
}
