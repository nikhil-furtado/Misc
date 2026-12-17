#!/usr/bin/env node
// The guard CLI: run the scanners over a tree or over module copy sets. Output is rule, file, line and a static
// message, never file content. Exit codes: 0 clean, 1 findings, 2 usage error, 4 environment problem.
import { existsSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ScannerError, formatText, runScanners, summarize } from "./lib.mjs";
import { secretsScanner } from "./secrets.mjs";
import { piiScanner } from "./pii.mjs";
import { brandScanner } from "./brand.mjs";
import { failopenScanner } from "./failopen.mjs";
import { PACK_NAMES, contentScanner, loadConfig, selfTestRules } from "./content-guard.mjs";
import { scanCopySet } from "./copy-set.mjs";
import { buildDenylist, resolveDenylist } from "./build-denylist.mjs";
import { selfTestAll } from "./selftest.mjs";

const USAGE = `usage: guard.mjs [run] [paths...] [options]
  --copy-set              treat each path as a module or template directory and scan exactly what add copies
  --scanners a,b          secrets,pii,brand,failopen,content (default: all but content)
  --config FILE           guard config: allow entries, content rules, packs
  --pack NAME             enable a rule pack (${PACK_NAMES.join(", ")}); repeatable
  --denylist FILE         brand denylist (default: the generated file, else one built in memory from the survey index)
  --build-denylist        always build the denylist in memory from the survey index (nothing is written)
  --require-denylist      fail when no denylist is available (a copy-set scan always requires one; otherwise a warning)
  --no-denylist           scan without names, deliberately (an app that has no survey index)
  --layer L --kind K --module-id ID --dev-bypass-home ID
  --allow-empty           do not fail a scan that covers no files
  --strict                warnings fail the run
  --self-test             prove every built-in rule and every configured rule flags its fixture
  --json                  machine-readable output`;

const SCANNERS = { secrets: secretsScanner, pii: piiScanner, brand: brandScanner, failopen: failopenScanner };
const BOOL_FLAGS = new Set(["--copy-set", "--build-denylist", "--require-denylist", "--no-denylist", "--allow-empty", "--strict", "--self-test", "--json", "--help"]);
const VALUE_FLAGS = new Set(["--scanners", "--config", "--pack", "--denylist", "--layer", "--kind", "--module-id", "--dev-bypass-home"]);

function parseArgs(argv) {
  const o = { paths: [], packs: [], flags: new Set() };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (VALUE_FLAGS.has(a)) {
      if (argv[i + 1] === undefined) throw new ScannerError(`${a} needs a value`);
      const v = argv[++i];
      if (a === "--pack") o.packs.push(v); else o[a.slice(2).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = v;
    } else if (a.startsWith("--")) {
      if (!BOOL_FLAGS.has(a)) throw new ScannerError("unknown option, see --help");
      o.flags.add(a);
    }
    else if (a !== "run") o.paths.push(a);
  }
  return o;
}

/** An FND error block from the schema's catalogue; plain static text when the catalogue is not installed (a copied guard). */
export async function fnd(code, detail, fix, load = () => import("../schema/src/index.mjs")) {
  try {
    const { formatFndError } = await load();
    return formatFndError(code, { detail }).lines.join("\n");
  } catch {
    return `${code} ${detail}.\nFix: ${fix}`;
  }
}

export async function main(argv, out = process.stdout, err = process.stderr) {
  let o;
  try {
    o = parseArgs(argv);
    if (o.flags.has("--help")) { out.write(`${USAGE}\n`); return 0; }
    const config = o.config ? loadConfig(resolve(o.config)) : {};
    const packs = [...new Set([...(config.packs ?? []), ...o.packs])]; // a pack named in the config and by --pack loads once
    if (o.flags.has("--self-test")) {
      const problems = [...selfTestAll(), ...selfTestRules({ rules: config.rules ?? [] })];
      out.write(problems.length ? `${problems.map((p) => `${p.rule}  ${p.problem}`).join("\n")}\nself-test: ${problems.length} problem(s)\n` : "self-test: every rule flags its fixtures and ignores its clean ones\n");
      return problems.length ? 1 : 0;
    }
    if (o.paths.length === 0) throw new ScannerError("give at least one path to scan");
    const unproven = selfTestRules({ rules: config.rules ?? [], packs });
    if (unproven.length) { out.write(`${unproven.map((p) => `${p.rule}  ${p.problem}`).join("\n")}\nguard: ${unproven.length} configured rule(s) do not prove they find what they guard\n`); return 1; }
    for (const p of o.paths) if (!existsSync(p)) throw Object.assign(new ScannerError("a path to scan does not exist"), { env: true });
    if (o.flags.has("--no-denylist") && (o.denylist || o.flags.has("--build-denylist") || o.flags.has("--require-denylist"))) throw new ScannerError("--no-denylist cannot be combined with another denylist option");
    const denylist = o.denylist ? resolve(o.denylist) : o.flags.has("--build-denylist") ? buildDenylist() : o.flags.has("--no-denylist") ? false : resolveDenylist(undefined);
    const shared = { allow: config.allow ?? [], denylist, requireDenylist: o.flags.has("--require-denylist"), allowEmpty: o.flags.has("--allow-empty"), layer: o.layer, kind: o.kind, moduleId: o.moduleId, devBypassHome: o.devBypassHome };
    const names = (o.scanners ?? "secrets,pii,brand,failopen").split(",");
    if (names.some((n) => !SCANNERS[n] && n !== "content")) throw new ScannerError("unknown scanner name");
    const content = { rules: config.rules ?? [], packs };
    const findings = [];
    const stats = { files: 0, text: 0, binary: 0, skipped: 0, skippedDirs: 0, scanners: names };
    for (const p of o.paths) {
      const root = resolve(p);
      const prefix = o.paths.length > 1 ? `${relative(process.cwd(), root).split("\\").join("/")}/` : "";
      let res;
      if (o.flags.has("--copy-set")) {
        if (!statSync(root).isDirectory()) throw new ScannerError("a copy set is a directory");
        res = scanCopySet(root, { ...shared, ...(content.rules.length || content.packs.length ? { rules: content.rules, packs: content.packs } : {}) });
      } else {
        const scanners = names.filter((n) => n !== "content").map((n) => SCANNERS[n]);
        if (names.includes("content") || content.rules.length || content.packs.length) scanners.push(contentScanner(content));
        const single = statSync(root).isFile() ? { files: [{ rel: basename(root), abs: root, size: statSync(root).size }], skipped: [] } : {};
        res = runScanners(scanners, { ...shared, root: single.files ? dirname(root) : root, ...single });
      }
      findings.push(...res.findings.map((f) => ({ ...f, file: prefix + f.file })));
      for (const k of ["files", "text", "binary", "skipped", "skippedDirs"]) stats[k] += (res.summary ?? res.stats)[k];
    }
    const summary = summarize(findings, stats);
    const failed = summary.errors > 0 || (o.flags.has("--strict") && summary.warnings > 0);
    if (o.flags.has("--json")) out.write(`${JSON.stringify({ ok: !failed, summary, findings }, null, 2)}\n`);
    else out.write(`${findings.length ? `${formatText(findings)}\n` : ""}guard: ${summary.files} files scanned, ${summary.errors} errors, ${summary.warnings} warnings, ${summary.skippedDirs} directories skipped\n`);
    return failed ? 1 : 0;
  } catch (e) {
    const known = e instanceof ScannerError;
    err.write(`${await fnd(known && e.env ? "FND-E090" : "FND-E001", known ? e.message : "unexpected failure", known && e.env ? "Check the path and the survey inputs, then rerun." : "Run with --help and correct the arguments.")}\n`);
    return known && e.env ? 4 : 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) process.exitCode = await main(process.argv.slice(2));
