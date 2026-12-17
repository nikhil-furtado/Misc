// C04 Invariant linkage (FRAMEWORK-SPEC 10.2): every defect lesson names a test file that exists and holds a test
// with exactly that title, which cites the lesson's [INV-...] id; every security lesson has a probe whose find text
// occurs exactly once in an existing file (the static half of C25); every design lesson is mapped to a place that
// exists; and no test cites an invariant id the module does not declare.
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { isFile, readJsonIf, walk } from "../../cli/src/index.mjs";
import { checkMain, finding } from "../lib/findings.mjs";
import { sections } from "./C03.mjs";

export const meta = { id: "C04", title: "Invariant linkage", fast: true, minScanned: 1 };

const TEST_FILE = /(?:^|\/)test\/.+\.(?:test\.(?:ts|tsx|mjs|js)|py)$|(?:^|\/)test\/.+\.ts$/;
const slug = (title) => title.toLowerCase().replace(/[^a-z0-9 -]/g, "").trim().replace(/\s+/g, "-");
const occurrences = (text, needle) => (needle ? text.split(needle).length - 1 : 0);

function mappedPlace(subject, ctx, to) {
  const [file, anchor] = String(to).split("#");
  if (file === "AGENT.md" || file === "README.md") {
    const path = join(subject.dir, file);
    if (!isFile(path)) return `${file} does not exist`;
    if (anchor && !sections(readFileSync(path, "utf8")).some((s) => slug(s.title) === anchor)) return `${file} has no heading #${anchor}`;
    return null;
  }
  if (/^backlog:/i.test(to)) {
    const backlog = readJsonIf(join(ctx.home, "docs", "synthesis", "BACKLOG.json"));
    const id = to.slice(8);
    const ids = new Set(Object.values(backlog ?? {}).filter(Array.isArray).flat().map((e) => e?.id));
    return ids.has(id) ? null : `backlog entry ${id} is not in the backlog (BACKLOG.json)`;
  }
  if (/^recipes\//.test(to)) return isFile(join(ctx.home, file)) ? null : `recipe ${file} does not exist yet`;
  return `"${String(to).slice(0, 60)}" is not an AGENT.md#anchor, README.md#anchor, backlog:<id> or recipes/<file>`;
}

/** A test title is in the file verbatim, or (Python) built as a marker call: inv(<n>, "<rest of the title>"). */
export function titlePresent(text, id, title, file) {
  if (text.includes(title)) return true;
  if (!file.endsWith(".py")) return false;
  const n = /-(\d+)$/.exec(id)?.[1];
  const rest = title.replace(`[${id}]`, "").trim().slice(0, 60);
  const esc = rest.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return Boolean(n) && rest.length > 0 && new RegExp(`\\(\\s*${n}\\s*,\\s*[rbuf]?["']${esc}`).test(text);
}

export function check(subject, ctx) {
  const where = subject.type === "unit" ? "lessons.json" : "module.json";
  const findings = [];
  const ids = new Set();
  for (const l of subject.lessons) {
    if (!l || typeof l !== "object") continue;
    if (ids.has(l.id)) findings.push(finding("C04.duplicate-id", where, 0, `invariant ${l.id} is declared twice`));
    ids.add(l.id);
    if (!["defect", "design"].includes(l.class) || !l.severity) findings.push(finding("C04.unclassified", where, 0, `lesson ${l.id} needs a class (defect or design) and a severity`));
    if (l.class === "design") {
      const problem = mappedPlace(subject, ctx, l.mapped_to ?? "");
      if (problem) findings.push(finding("C04.design-unmapped", where, 0, `${l.id}: ${problem}`, /does not exist yet$/.test(problem) ? "warning" : "error"));
      continue;
    }
    if (l.class !== "defect") continue;
    const [file, title] = String(l.test ?? "").split("::");
    if (!file || !title) { findings.push(finding("C04.test-missing", where, 0, `defect ${l.id} names no test (file::title)`)); continue; }
    if (!title.includes(`[${l.id}]`)) findings.push(finding("C04.title-uncited", where, 0, `the test title of ${l.id} does not cite [${l.id}]`));
    const path = join(subject.dir, file);
    if (!isFile(path)) findings.push(finding("C04.test-file-missing", file, 0, `${l.id} names a test file that does not exist`));
    else if (!titlePresent(readFileSync(path, "utf8"), l.id, title, file)) findings.push(finding("C04.test-title-missing", file, 0, `no test titled exactly as ${l.id} names it`));
    if (l.severity === "security") {
      const p = l.probe;
      if (!p) { findings.push(finding("C04.probe-missing", where, 0, `security invariant ${l.id} has no mutation probe`)); continue; }
      const target = join(subject.dir, String(p.file));
      const n = isFile(target) ? occurrences(readFileSync(target, "utf8"), p.find) : -1;
      if (n === -1) findings.push(finding("C04.probe-file-missing", String(p.file), 0, `the probe of ${l.id} names a file that does not exist`));
      else if (n !== 1) findings.push(finding("C04.probe-find", String(p.file), 0, `the probe find text of ${l.id} occurs ${n} times; it must occur exactly once`));
      if (p.find === p.replace) findings.push(finding("C04.probe-noop", where, 0, `the probe of ${l.id} replaces its find text with itself`));
    }
  }
  const tests = walk(subject.dir).filter((f) => TEST_FILE.test(f));
  const prefix = `INV-${subject.id}-`;
  for (const f of tests) {
    readFileSync(join(subject.dir, f), "utf8").split("\n").forEach((line, i) => {
      for (const m of line.matchAll(/\[(INV-[a-z0-9-]+-[0-9]+)\]/g)) {
        if (!m[1].startsWith(prefix)) findings.push(finding("C04.cites-foreign", f, i + 1, `a test cites ${m[1]}, an invariant of another module`, "warning"));
        else if (!ids.has(m[1])) findings.push(finding("C04.cites-unknown", f, i + 1, `a test cites ${m[1]}, which ${where} does not declare`, ctx.rules.testCiteUnknownSeverity));
      }
    });
  }
  return { findings, scanned: subject.lessons.length + tests.length };
}

await checkMain(meta, import.meta.url);
