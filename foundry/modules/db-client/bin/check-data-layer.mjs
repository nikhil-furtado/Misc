#!/usr/bin/env node
// check-data-layer: greps a repository for the data-layer rules a machine can check. Zero dependencies.
//
//   node bin/check-data-layer.mjs [root] [--config <file>] [--json]
//
// Rules: DL1 a schema push in package.json scripts; DL2 a timestamp without time zone (Drizzle, SQL, Prisma); DL3 a
// money-named column in floating point; DL4 a client that picks PGlite when DATABASE_URL is unset with no production
// guard; DL5 SQL text built by string interpolation (sql.raw, .unsafe, $queryRawUnsafe, .query or .execute with a
// template). A line or the line above it carrying `data-layer-allow` is skipped. Config (data-layer.config.json at
// the root, or --config): { "include": ["src", "drizzle"], "exclude": ["legacy"] } as directory prefixes.
// Exit: 0 clean, 1 findings, 2 usage error or nothing to check.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const SKIP_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", "coverage", ".data", ".verify", "out", ".turbo", ".cache"]);
const CODE = /\.(?:[cm]?[jt]sx?)$/;
const TEST = /(?:^|\/)(?:tests?|__tests__|e2e|fixtures)\/|\.(?:test|spec)\.[cm]?[jt]sx?$/;
const MAX_BYTES = 2_000_000;
const MAX_FILES = 50_000;
export const MONEY = /(?:^|_)(?:amount|price|total|subtotal|fee|fees|cost|balance|tax|discount|refund|payout|salary|money)(?:_|$)|_(?:paise|cents|minor)$/i;
const snake = (name) => name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
const isMoney = (name) => MONEY.test(snake(name));

export const RULES = {
  DL1: "db-push",
  DL2: "timestamp-without-time-zone",
  DL3: "float-money",
  DL4: "pglite-fallback",
  DL5: "sql-interpolation",
};

const PGLITE_IMPORT = /(?:from\s+|import\(\s*|require\(\s*)["'](?:@electric-sql\/pglite|drizzle-orm\/pglite)["']/;
const IN_FILE_GUARD = /assertProductionSafe|assertEmbeddedAllowed|assertNotProduction|isProduction\s*\(|throw\b[^;\n]*DATABASE_URL/;
/** A boot guard elsewhere in the repository: code that refuses to start in production when DATABASE_URL is missing. */
export const isBootGuard = (file, text) =>
  CODE.test(file) && !TEST.test(file) && !PGLITE_IMPORT.test(text) && /DATABASE_URL/.test(text) && /production/.test(text) && /\bthrow\b|process\.exit\(/.test(text);

const lineAt = (text, index) => text.slice(0, index).split("\n").length;
function allowed(lines, line) {
  return /data-layer-allow/.test(lines[line - 1] ?? "") || /data-layer-allow/.test(lines[line - 2] ?? "");
}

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
    if (name === "db:push" || /\bdrizzle-kit\s+push\b|\bprisma\s+db\s+push\b/.test(cmd)) {
      const at = text.indexOf(JSON.stringify(name));
      out.push({ id: "DL1", rule: RULES.DL1, file, line: at < 0 ? 1 : lineAt(text, at), message: `script "${name}" pushes the schema; apply generated migrations with db:migrate instead` });
    }
  }
  return out;
}

function codeFindings(file, text, lines) {
  const out = [];
  const add = (id, index, message) => {
    const line = lineAt(text, index);
    if (!allowed(lines, line)) out.push({ id, rule: RULES[id], file, line, message });
  };
  if (/from\s+["']drizzle-orm\/pg-core["']/.test(text)) {
    for (const m of text.matchAll(/(?<![.\w])timestamp\s*\(((?:\s*["'`][\w]*["'`]\s*,?)?\s*(?:\{[^}]*\})?\s*)\)/g)) {
      if (!/withTimezone\s*:\s*true/.test(m[1])) add("DL2", m.index, `timestamp(${m[1].trim().slice(0, 40)}) has no time zone; use { withTimezone: true } (ts())`);
    }
    for (const m of text.matchAll(/(?:(\w+)\s*:\s*)?(?<![.\w])(real|doublePrecision)\s*\(\s*(?:["'`](\w+)["'`])?/g)) {
      const name = m[3] ?? m[1];
      if (name && isMoney(name)) add("DL3", m.index, `${name} holds money in ${m[2]}(); use integer minor units (money())`);
    }
  }
  if (PGLITE_IMPORT.test(text) && /DATABASE_URL/.test(text) && !IN_FILE_GUARD.test(text)) {
    add("DL4", text.search(PGLITE_IMPORT), "PGlite is chosen when DATABASE_URL is unset, with no production guard: production would run on a database that vanishes on restart");
  }
  const interp = /(?:\bsql\.raw|\.unsafe|\$queryRawUnsafe|\$executeRawUnsafe|\.query|\.execute)\s*\(\s*`([^`]*)`/g;
  for (const m of text.matchAll(interp)) {
    if (m[1].includes("${") && /\b(?:select|insert|update|delete|with|alter|create|drop)\b/i.test(m[1])) add("DL5", m.index, "SQL text built by interpolation; use a tagged sql`` template or bound parameters");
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

/** Scans a repository. Returns { findings, scanned } or throws Error for a bad root or config. */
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
    if (isBootGuard(rel, text)) guards.push(rel);
    findings.push(...checkText(rel, text));
  }
  // A PGlite fallback is acceptable only behind a boot guard; one in another file (an instrumentation hook) counts.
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
