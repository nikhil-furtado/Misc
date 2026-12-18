#!/usr/bin/env node
// check-data-layer: greps a repository for the data-layer rules a machine can check. Zero dependencies.
//
//   node bin/check-data-layer.mjs [root] [--config <file>] [--json]
//
// Rules: DL1 a schema push in package.json scripts; DL2 a timestamp without time zone (Drizzle, SQL, Prisma); DL3
// money in floating point or in Postgres' money type; DL4 a file that opens PGlite with no production guard; DL5 SQL
// text built at run time (sql.raw, .unsafe, $queryRawUnsafe or $executeRawUnsafe with anything but a plain string
// literal; .query or .execute with an interpolated or concatenated SQL string). Comments are ignored. A line or the
// line above it carrying `data-layer-allow` is skipped. Config (data-layer.config.json at the root, or --config):
// { "include": ["src", "drizzle"], "exclude": ["legacy"] } as directory prefixes.
//
// DL4 guards. A PGlite file is cleared by a guard in the same file, or by a boot guard in app code elsewhere. A guard
// is a call to assertProductionSafe (or assertEmbeddedAllowed, in the same file), dbBootProblems used as a value or a
// call, assertNotProduction called in a file that refers to DATABASE_URL, or a throw / process.exit in the same
// top-level block as a test that DATABASE_URL is missing and a "production" test. Files under src/foundry or .foundry
// (installed modules) or scripts/, test files, this checker and a file that imports PGlite never count as a boot guard.
// Exit: 0 clean, 1 findings, 2 usage error or nothing to check.
import { readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SKIP_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", "coverage", ".data", ".verify", "out", ".turbo", ".cache"]);
const CODE = /\.(?:[cm]?[jt]sx?)$/;
const TEST = /(?:^|\/)(?:tests?|__tests__|e2e|fixtures)\/|\.(?:test|spec)\.[cm]?[jt]sx?$/;
const INSTALLED = /(?:^|\/)(?:src\/foundry|\.foundry)\//;
const NOT_BOOT = /(?:^|\/)(?:scripts|seeds?)\//; // one-off scripts are not how the app boots
const MAX_BYTES = 2_000_000;
const MAX_FILES = 50_000;
const SELF = realpathSync(fileURLToPath(import.meta.url));
export const MONEY = /(?:^|_)(?:amount|price|total|subtotal|fee|fees|cost|balance|tax|discount|refund|payout|salary|money)(?:_|$)|_(?:paise|cents|minor)$/i;
const snake = (name) => name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
const isMoney = (name) => MONEY.test(snake(name));
const esc = (s) => s.replace(/[$.*+?()[\]{}|\\^]/g, "\\$&");

export const RULES = { DL1: "db-push", DL2: "timestamp-without-time-zone", DL3: "float-money", DL4: "pglite-fallback", DL5: "sql-interpolation" };

/**
 * One pass over JS/TS text. `code` has comments blanked; `masked` also blanks string, template and regex contents
 * (delimiters kept, `${...}` expressions kept as code, their own `${` and `}` blanked). Offsets and lines are kept.
 */
export function scan(text) {
  const n = text.length;
  const code = text.split("");
  const masked = text.split("");
  const blank = (k, both) => text[k] !== "\n" && ((masked[k] = " "), both && (code[k] = " "));
  const holes = []; // brace depth at each open `${`
  let depth = 0;
  let prev = "";
  let i = 0;
  const template = (j) => {
    while (j < n) {
      if (text[j] === "\\") {
        blank(j++);
        blank(j++);
      } else if (text[j] === "`") return j + 1;
      else if (text[j] === "$" && text[j + 1] === "{") {
        blank(j);
        blank(j + 1);
        holes.push(depth);
        prev = "{";
        return j + 2;
      } else blank(j++);
    }
    return n;
  };
  while (i < n) {
    const c = text[i];
    const d = text[i + 1];
    if (c === "/" && d === "/") {
      while (i < n && text[i] !== "\n") blank(i++, true);
    } else if (c === "/" && d === "*") {
      const end = text.indexOf("*/", i + 2);
      const stop = end < 0 ? n : end + 2;
      while (i < stop) blank(i++, true);
    } else if (c === '"' || c === "'") {
      i++;
      while (i < n && text[i] !== c && text[i] !== "\n") {
        if (text[i] === "\\") blank(i++);
        blank(i++);
      }
      i++;
      prev = c;
    } else if (c === "`") {
      prev = "`";
      i = template(i + 1);
    } else if (c === "}" && holes.length > 0 && holes[holes.length - 1] === depth) {
      holes.pop();
      blank(i);
      prev = "`";
      i = template(i + 1);
    } else if (c === "/" && /^$|[(,=:[!&|?{};+\-*%<>~^]/.test(prev)) {
      // A regular expression literal: its body may hold quotes or slashes that are not strings or comments.
      let cls = false;
      for (i++; i < n && text[i] !== "\n"; i++) {
        if (text[i] === "\\") blank(i++);
        else if (text[i] === "[") cls = true;
        else if (text[i] === "]") cls = false;
        else if (text[i] === "/" && !cls) break;
        blank(i);
      }
      i++;
      prev = "/";
    } else {
      if (c === "{") depth++;
      else if (c === "}") depth--;
      if (!/\s/.test(c)) prev = c;
      i++;
    }
  }
  return { code: code.join(""), masked: masked.join("") };
}

/** [start, end] offsets of every top-level { ... } block (a function, class or object at depth 0). */
function topBlocks(masked) {
  const out = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < masked.length; i++) {
    if (masked[i] === "{") {
      if (depth === 0) start = i;
      depth++;
    } else if (masked[i] === "}" && depth > 0 && --depth === 0) out.push([start, i]);
  }
  return out;
}

const lineAt = (text, index) => text.slice(0, index).split("\n").length;
const blankOut = (text, re) => text.replace(re, (m) => m.replace(/[^\n]/g, " "));
const PGLITE_IMPORT = /(?:\bfrom\s*|\bimport\(\s*|\brequire\(\s*)["'](?:@electric-sql\/pglite|drizzle-orm\/pglite)["']/;
const PGLITE_OPEN = /\bnew\s+PGlite\w*\s*\(|\bPGlite\w*\.create\s*\(/;
const TYPE_ONLY = /\b(?:import|export)\s+type\b[^;]*?\bfrom\s*["'][^"']*["']/g;
const IMPORTS = /\b(?:import|export)\s+(?:type\s+)?(?:\{[^}]*\}|\*(?:\s+as\s+[\w$]+)?|[\w$]+(?:\s*,\s*\{[^}]*\})?)\s*from\s*["'][^"']*["']/g;
const call = (name) => new RegExp(`(?<!function\\s*)(?<![\\w$])${name}\\s*\\(`);
const PROD_TEST = /["'`](?:production|staging)["'`]|\bisProd\w*\b|\bisProduction\w*\b/;
const STOP = /\bthrow\b|\bprocess\.exit\s*\(/;

/** A throw or exit in the same top-level block (or within 5 lines at top level) as a DATABASE_URL-missing test and a production test. */
function structuralGuard(code, masked) {
  const names = ["[\\w$.?\\[\\]\"']*\\bDATABASE_URL"];
  for (const m of code.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;\n]*\bDATABASE_URL\b/g)) names.push(esc(m[1]));
  const subject = `(?:${names.join("|")})\\b`;
  const missing = new RegExp(`!\\s*\\(?\\s*${subject}|${subject}["'\\]]*\\s*(?:\\?\\.\\w+\\(\\)\\s*)?(?:===?\\s*(?:undefined|null|""|''))`, "g");
  const blocks = topBlocks(masked);
  const lines = code.split("\n");
  for (const m of code.matchAll(missing)) {
    const block = blocks.find(([s, e]) => s < m.index && m.index < e);
    let region;
    if (block) region = code.slice(block[0], block[1] + 1);
    else {
      const at = lineAt(code, m.index) - 1;
      region = lines.slice(Math.max(0, at - 5), at + 6).join("\n");
    }
    if (PROD_TEST.test(region) && STOP.test(region)) return true;
  }
  return false;
}

/** What a guard is judged on: comments, type-only imports and import/export lists removed; `calls` also has no strings. */
const guardText = (text) => {
  const { code, masked } = scan(text);
  const strip = (t) => blankOut(blankOut(t, TYPE_ONLY), IMPORTS);
  return { code: strip(code), calls: strip(masked), masked };
};

/** A guard inside the PGlite file itself. */
function inFileGuard(text) {
  const { code, calls, masked } = guardText(text);
  return ["assertProductionSafe", "assertEmbeddedAllowed", "assertNotProduction", "dbBootProblems"].some((n) => call(n).test(calls)) || structuralGuard(code, masked);
}

/** A boot guard in app code elsewhere in the repository: refuses to start in production when DATABASE_URL is missing. */
export function isBootGuard(file, text) {
  if (!CODE.test(file) || TEST.test(file) || INSTALLED.test(file) || NOT_BOOT.test(file)) return false;
  const { code, calls, masked } = guardText(text);
  if (PGLITE_IMPORT.test(blankOut(scan(text).code, TYPE_ONLY))) return false;
  if (call("assertProductionSafe").test(calls)) return true;
  if (/(?<!function\s*)(?<![\w$.])dbBootProblems\b(?!\s*=[^=>])/.test(calls)) return true;
  if (call("assertNotProduction").test(calls) && /\bDATABASE_URL\b/.test(code)) return true;
  return structuralGuard(code, masked);
}

const allowed = (lines, line) => /data-layer-allow/.test(lines[line - 1] ?? "") || /data-layer-allow/.test(lines[line - 2] ?? "");

const DRIZZLE_PUSH = /\bdrizzle-kit(?:@\S+)?(?:\s+[^\s&|;]+)*?\s+push\b/;
const PRISMA_PUSH = /\bprisma(?:@\S+)?(?:\s+[^\s&|;]+)*?\s+db\s+push\b/;

/** Findings for package.json text: a script that pushes the schema instead of applying migrations. */
export function checkPackageJson(file, text) {
  let pkg;
  try {
    pkg = JSON.parse(text);
  } catch {
    return [];
  }
  const scripts = pkg && typeof pkg.scripts === "object" && pkg.scripts !== null ? pkg.scripts : {};
  const out = [];
  for (const [name, cmd] of Object.entries(scripts)) {
    if (typeof cmd !== "string") continue;
    if (name === "db:push" || DRIZZLE_PUSH.test(cmd) || PRISMA_PUSH.test(cmd)) {
      const at = text.indexOf(JSON.stringify(name));
      out.push({ id: "DL1", rule: RULES.DL1, file, line: at < 0 ? 1 : lineAt(text, at), message: `script "${name}" pushes the schema; apply generated migrations with db:migrate instead` });
    }
  }
  return out;
}

/** The local names a pg-core function is reachable by: its own name, `as` aliases, and `ns.fn` for `import * as ns`. */
function callee(code, fns) {
  const local = new Set(fns);
  const ns = [];
  for (const m of code.matchAll(/\bimport\s*\{([^}]*)\}\s*from\s*["']drizzle-orm\/pg-core["']/g)) {
    for (const spec of m[1].split(",")) {
      const a = /^\s*(?:type\s+)?([\w$]+)\s+as\s+([\w$]+)\s*$/.exec(spec);
      if (a && fns.includes(a[1])) local.add(a[2]);
    }
  }
  for (const m of code.matchAll(/\bimport\s*\*\s*as\s+([\w$]+)\s+from\s*["']drizzle-orm\/pg-core["']/g)) ns.push(esc(m[1]));
  // Always two groups (local name, namespaced name); (?!) never matches when there is no namespace import.
  return `(?:(?<![\\w$.])(${[...local].map(esc).join("|")})|(?<![\\w$.])(?:${ns.length > 0 ? ns.join("|") : "(?!)"})\\.(${fns.join("|")}))`;
}

/** The first argument of the call whose `(` ends at `open`: [source text, masked text], its end found on `masked`. */
function firstArg(code, masked, open) {
  let depth = 0;
  let end = masked.length;
  for (let i = open; i < masked.length; i++) {
    const c = masked[i];
    if (c === "(" || c === "[" || c === "{") depth++;
    else if ((c === ")" || c === "]" || c === "}") && depth-- === 0) end = i;
    else if (c === "," && depth === 0) end = i;
    if (end === i) break;
  }
  return [code.slice(open, end).trim(), masked.slice(open, end).trim()];
}

const LITERAL = /^(?:"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\$]|\\.|\$(?!\{))*`)$/s;
const SQL_WORD = /\b(?:select|insert|update|delete|merge|upsert|with|alter|create|drop|truncate|grant|revoke|copy|call|do|vacuum|analyze|comment|lock|refresh|reindex|cluster|values|returning|from|where|join|set|order\s+by|group\s+by|limit)\b/i;

function codeFindings(file, text, lines) {
  const out = [];
  const add = (id, index, message) => {
    const line = lineAt(text, index);
    if (!allowed(lines, line)) out.push({ id, rule: RULES[id], file, line, message });
  };
  const { code, masked } = scan(text);
  if (/\bfrom\s*["']drizzle-orm\/pg-core["']/.test(code)) {
    const ts = new RegExp(`${callee(code, ["timestamp"])}\\s*\\(((?:\\s*["'\`][\\w]*["'\`]\\s*,?)?\\s*(?:\\{[^}]*\\})?\\s*)\\)`, "g");
    for (const m of code.matchAll(ts)) {
      const args = m[3];
      if (!/withTimezone\s*:\s*true/.test(args)) add("DL2", m.index, `timestamp(${args.trim().slice(0, 40)}) has no time zone; use { withTimezone: true } (ts())`);
    }
    const fl = new RegExp(`(?:([\\w$]+)\\s*:\\s*)?${callee(code, ["real", "doublePrecision"])}\\s*\\(\\s*(?:["'\`](\\w+)["'\`])?`, "g");
    for (const m of code.matchAll(fl)) {
      const name = m[4] ?? m[1];
      if (name && isMoney(name)) add("DL3", m.index, `${name} holds money in ${m[2] ?? m[3]}(); use integer minor units (money())`);
    }
  }
  const pgliteCode = blankOut(code, TYPE_ONLY);
  const imp = PGLITE_IMPORT.exec(pgliteCode);
  if (imp && (/\bDATABASE_URL\b/.test(pgliteCode) || PGLITE_OPEN.test(pgliteCode)) && !inFileGuard(text)) {
    add("DL4", imp.index, "PGlite is opened with no production guard: production would run on a database that vanishes on restart");
  }
  for (const m of code.matchAll(/(?:\bsql\.raw|\.unsafe|\$queryRawUnsafe|\$executeRawUnsafe)\s*\(/g)) {
    const [arg] = firstArg(code, masked, m.index + m[0].length);
    // A method signature in a type (`unsafe(query: string)`) declares a parameter; it builds nothing.
    if (arg !== "" && !LITERAL.test(arg) && !/^[\w$]+\??\s*:/.test(arg)) add("DL5", m.index, "SQL text built at run time; use a tagged sql`` template, bound parameters or sql.identifier");
  }
  for (const m of code.matchAll(/\.(?:query|execute)\s*\(/g)) {
    const [arg, shape] = firstArg(code, masked, m.index + m[0].length);
    const built = (arg.startsWith("`") && arg.includes("${")) || /["'`]\s*\+|\+\s*["'`]/.test(shape);
    if (built && SQL_WORD.test(arg)) add("DL5", m.index, "SQL text built by interpolation; use a tagged sql`` template or bound parameters");
  }
  return out;
}

function sqlFindings(file, text, lines) {
  const out = [];
  const add = (id, index, message) => {
    const line = lineAt(text, index);
    if (!allowed(lines, line) && !/^\s*--/.test(lines[line - 1] ?? "")) out.push({ id, rule: RULES[id], file, line, message });
  };
  for (const m of text.matchAll(/("?)(\w+)\1\s+timestamp\b(?!\s*(?:\(\d+\)\s*)?with\s+time\s+zone)/gi)) {
    // An unquoted keyword before "timestamp" is an expression (x AT timestamp, CURRENT timestamp), not a column.
    if (m[1] === '"' || !/^(?:at|current|localtimestamp|as|cast)$/i.test(m[2])) add("DL2", m.index, `${m[2]} is timestamp without time zone; use timestamptz`);
  }
  for (const m of text.matchAll(/"?(\w+)"?\s+(real|double\s+precision|float[48]?)\b/gi)) {
    if (isMoney(m[1])) add("DL3", m.index, `${m[1]} holds money in ${m[2]}; use integer minor units (bigint)`);
  }
  for (const m of text.matchAll(/("?)(\w+)\1\s+money\b/gi)) {
    if (m[1] === '"' || !/^(?:as|cast|type|domain|of)$/i.test(m[2])) add("DL3", m.index, `${m[2]} uses the money type (rounded to the locale's currency); use integer minor units (bigint)`);
  }
  return out;
}

function prismaFindings(file, text, lines) {
  const out = [];
  lines.forEach((l, i) => {
    if (allowed(lines, i + 1)) return;
    const dt = /^\s*(\w+)\s+DateTime\??(?:\s|$)/.exec(l);
    if (dt && !/@db\.Timestamptz/.test(l)) out.push({ id: "DL2", rule: RULES.DL2, file, line: i + 1, message: `${dt[1]} is a DateTime without @db.Timestamptz (Prisma's default is timestamp without time zone)` });
    const fl = /^\s*(\w+)\s+Float\??(?:\s|$)/.exec(l);
    if (fl && isMoney(fl[1])) out.push({ id: "DL3", rule: RULES.DL3, file, line: i + 1, message: `${fl[1]} holds money in Float; use Int or BigInt minor units` });
    const mo = /^\s*(\w+)\s+\w+\??\s.*@db\.Money\b/.exec(l);
    if (mo) out.push({ id: "DL3", rule: RULES.DL3, file, line: i + 1, message: `${mo[1]} uses the money type (@db.Money); use Int or BigInt minor units` });
  });
  return out;
}

/** Findings for one file, by its kind. `file` is the path shown in findings. */
export function checkText(file, text) {
  const lines = text.split("\n");
  if (/(?:^|\/)package\.json$/.test(file)) return checkPackageJson(file, text);
  if (/\.sql$/i.test(file)) return sqlFindings(file, text, lines);
  if (/\.prisma$/i.test(file)) return prismaFindings(file, text, lines);
  if (CODE.test(file) && !TEST.test(file)) return codeFindings(file, text, lines);
  return [];
}

function walk(root, rel, cfg, acc) {
  for (const entry of readdirSync(join(root, rel), { withFileTypes: true })) {
    if (acc.length >= MAX_FILES) return;
    const r = rel ? `${rel}/${entry.name}` : entry.name;
    if (cfg.exclude.some((e) => r === e || r.startsWith(`${e}/`))) continue;
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name) && !entry.isSymbolicLink()) walk(root, r, cfg, acc);
    } else if (entry.isFile()) {
      const inScope = cfg.include.length === 0 || entry.name === "package.json" || cfg.include.some((p) => r === p || r.startsWith(`${p}/`));
      if (inScope && (entry.name === "package.json" || /\.(?:sql|prisma)$/i.test(entry.name) || CODE.test(entry.name))) acc.push(r);
    }
  }
}

const strings = (v) => (Array.isArray(v) && v.every((x) => typeof x === "string") ? v.map((x) => x.replace(/\/+$/, "")) : null);

/** Scans a repository. Returns { findings, scanned, guards } or throws Error for a bad root or config. */
export function checkRepo(root, configPath) {
  const abs = resolve(root);
  if (!statSync(abs, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`not a directory: ${root}`);
  const cfgFile = configPath ? resolve(configPath) : join(abs, "data-layer.config.json");
  let cfg = { include: [], exclude: [] };
  if (statSync(cfgFile, { throwIfNoEntry: false })?.isFile()) {
    const raw = JSON.parse(readFileSync(cfgFile, "utf8"));
    const include = strings(raw.include ?? []);
    const exclude = strings(raw.exclude ?? []);
    if (!include || !exclude) throw new Error("config: include and exclude must be arrays of directory prefixes");
    cfg = { include, exclude };
  } else if (configPath) throw new Error(`config not found: ${configPath}`);
  const files = [];
  walk(abs, "", cfg, files);
  const findings = [];
  const guards = [];
  for (const f of files) {
    const p = join(abs, f);
    if (statSync(p).size > MAX_BYTES) continue;
    const rel = f.split(sep).join("/");
    const text = readFileSync(p, "utf8");
    if (realpathSync(p) !== SELF && isBootGuard(rel, text)) guards.push(rel);
    findings.push(...checkText(rel, text));
  }
  // A PGlite file is acceptable behind a boot guard in app code elsewhere (an instrumentation hook, a boot module).
  const kept = guards.length > 0 ? findings.filter((f) => f.id !== "DL4") : findings;
  return { root: relative(process.cwd(), abs) || ".", scanned: files.length, guards, findings: kept };
}

function main(argv) {
  const json = argv.includes("--json");
  const ci = argv.indexOf("--config");
  const config = ci >= 0 ? argv[ci + 1] : undefined;
  if (ci >= 0 && !config) return usage("--config needs a file");
  const rest = argv.filter((a, i) => a !== "--json" && (ci < 0 || (i !== ci && i !== ci + 1)));
  if (rest.some((a) => a.startsWith("-")) || rest.length > 1) return usage(`unknown arguments: ${rest.join(" ").slice(0, 80)}`);
  let result;
  try {
    result = checkRepo(rest[0] ?? ".", config);
  } catch (e) {
    return usage(e instanceof Error ? e.message : String(e));
  }
  if (result.scanned === 0) return usage("nothing to check: no package.json, schema, SQL or Prisma file was found");
  if (json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  else {
    for (const f of result.findings) process.stdout.write(`${f.id} ${f.rule} ${f.file}:${f.line} ${f.message}\n`);
    process.stdout.write(`check-data-layer: ${result.findings.length} finding(s) in ${result.scanned} file(s)\n`);
  }
  return result.findings.length > 0 ? 1 : 0;
}

function usage(message) {
  process.stderr.write(`check-data-layer: ${message}\nusage: node bin/check-data-layer.mjs [root] [--config <file>] [--json]\n`);
  return 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exitCode = main(process.argv.slice(2));
