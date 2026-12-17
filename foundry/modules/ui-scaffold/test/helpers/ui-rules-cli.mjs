// Test helper: run the UI rule pack over a directory and exit 1 on any error-severity violation. The pack itself is
// pure; this is the file-reading shell the smoke test drives. Usage: node ui-rules-cli.mjs <dir> [options.json]
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { formatViolations, hasErrors, runRules, uiRules } from "../../rule-packs/ui.rules.mjs";

const SCAN = /\.(?:tsx?|jsx?|mjs|cjs|css)$/;
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (e.name === "node_modules" || e.name === ".next" || e.name.startsWith(".")) return [];
  const p = join(dir, e.name);
  return e.isDirectory() ? walk(p) : SCAN.test(e.name) ? [p] : [];
});

const [root, optionsFile] = process.argv.slice(2);
if (!root) {
  process.stderr.write("usage: ui-rules-cli.mjs <dir> [options.json]\n");
  process.exit(2);
}
const options = optionsFile ? JSON.parse(readFileSync(optionsFile, "utf8")) : {};
const files = walk(root).map((f) => ({ path: relative(root, f).split(sep).join("/"), text: readFileSync(f, "utf8") }));
const violations = runRules(uiRules(options), files);
process.stdout.write(`${files.length} files scanned, ${violations.length} violations\n`);
if (violations.length > 0) process.stdout.write(`${formatViolations(violations)}\n`);
process.exit(hasErrors(violations) ? 1 : 0);
