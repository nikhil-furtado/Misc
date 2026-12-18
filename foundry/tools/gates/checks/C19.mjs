// C19 Size budget: source lines within size_budget.src_lines (counted the way `foundry index` counts src_lines for a
// module: files under src, routes, bin, foundry_kit, lib, css and js, tests excluded; for a tooling unit every non-test
// code file), no source file over arch-rules sizeLimits.fileLines, and no entry with more than sizeLimits.exports exports.
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { walk } from "../../cli/src/index.mjs";
import { checkMain, finding } from "../lib/findings.mjs";
import { CODE_EXT, exportsOf, isTestFile } from "../lib/source.mjs";
import { entryFile } from "./C03.mjs";

export const meta = { id: "C19", title: "Size budget", fast: true, minScanned: 1 };
const SRC_DIRS = ["src", "routes", "bin", "foundry_kit", "lib", "css", "js"];
const INDEX_TEST = /(^|\/)test(\/|$)|\.test\./;
const lines = (abs) => readFileSync(abs, "utf8").split("\n").length - 1;

/** The src line count of a subject: the index's rule for modules, all non-test code for units. */
export function sourceLines(subject) {
  const files = subject.type === "unit"
    ? walk(subject.dir).filter((f) => CODE_EXT.test(f) && !isTestFile(f))
    : walk(subject.dir).filter((f) => SRC_DIRS.includes(f.split("/")[0]) && !INDEX_TEST.test(f));
  return { files, total: files.reduce((n, f) => n + lines(join(subject.dir, f)), 0) };
}

export function check(subject, ctx) {
  const out = [];
  const { fileLines, exports: maxExports } = ctx.rules.sizeLimits;
  const { files, total } = sourceLines(subject);
  const budget = subject.manifest.size_budget?.src_lines;
  if (typeof budget !== "number") out.push(finding("C19.no-budget", "module.json", 1, "size_budget.src_lines is missing"));
  else if (total > budget) out.push(finding("C19.over-budget", ".", 0, `${total} source lines, budget ${budget}`));
  const code = walk(subject.dir).filter((f) => CODE_EXT.test(f) || /\.(?:css|sql|sh)$/.test(f));
  for (const f of code) {
    const n = lines(join(subject.dir, f));
    if (n > fileLines) out.push(finding("C19.file-too-long", f, fileLines + 1, `${n} lines; split the file (limit ${fileLines})`));
  }
  const entry = entryFile(subject);
  if (entry && /\.(?:m?[jt]sx?)$/.test(entry)) {
    const n = exportsOf(entry).length;
    if (n > maxExports) out.push(finding("C19.too-many-exports", entry.slice(subject.dir.length + 1), 1, `${n} exports; the public surface is at most ${maxExports}`));
  }
  return { findings: out, scanned: files.length + code.length, notes: [`${total} source lines of ${budget ?? "?"}`] };
}

await checkMain(meta, import.meta.url);
