#!/usr/bin/env node
// Generates denylist.json: repository names, product, client and city names, and hostnames, taken from the survey
// index at build time. The output names the things that must not leak, so it is itself identifying: it is git-ignored,
// the writer refuses a path git does not ignore, no timestamp or value is recorded, and the summary prints counts only.
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { FOUNDRY_ROOT, HERE, ScannerError, escapeRe, fileInfo, gitState, loadPatterns, sha256 } from "./lib.mjs";
import { KINDS, isAllowedHost, loadDenylist } from "./brand.mjs";
import { secretsScanner } from "./secrets.mjs";

const A = loadPatterns("ambiguous");
const H = loadPatterns("hosts");
export const DEFAULT_OUT = join(HERE, "denylist.json");
export const DEFAULT_EXTRA = join(HERE, "denylist.extra.txt");
const SURVEY = ["docs", "portfolio"]; // built from segments so these sources never spell the survey path
const NAME_RE = /^[a-z0-9][a-z0-9-]{1,39}$/;
const HOST_RE = new RegExp(`\\b((?:[a-z0-9-]+\\.)+(?:${H.tlds.join("|")}))\\b`, "gi");
// One anchored pass per file: a host starts after a character that cannot be part of a host name.
const HOSTING_RE = new RegExp(`(?<![a-z0-9.-])[a-z0-9-]+(?:\\.[a-z0-9-]+)*(?:${H.hostingShapes.map((s) => s.replace(/\$$/, "")).join("|")})`, "gi");
const PRODUCT_RES = [
  /\(product name ([A-Z][A-Za-z0-9]+(?: [A-Z][A-Za-z0-9]+)?)\)/g,
  /^([A-Z][A-Za-z0-9]*(?: [A-Z][A-Za-z0-9]*){0,3})(?: \([^)]*\))?:/g,
  /^([a-z][a-z0-9]*(?:-[a-z0-9]+){1,4}) v\d/g,
  /\bis ([A-Z][A-Za-z0-9]+) \(/g,
  /\((?:npm )?package ([a-z][a-z0-9-]+)/g,
  /\b([A-Z][a-z]+(?: [A-Z][a-z]+)+) 20\d\d\b/g,
];
const CITY_RE = /\b20\d\d \(([A-Z][a-z]+)\)/g;
const STOP = new Set(A.genericTerms);

const read = (p) => { try { return readFileSync(p, "utf8"); } catch { return ""; } };
const all = (re, text) => [...text.matchAll(re)].map((m) => m[1]);
function mdFiles(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) out.push(...mdFiles(join(dir, e.name)));
    else if (e.isFile() && e.name.endsWith(".md")) out.push(join(dir, e.name));
  }
  return out;
}

function modeFor(term, kind) {
  if (kind === "hostname" || kind === "person") return "substring";
  if (A.proseWords.includes(sha256(term.toLowerCase()))) return "ref";
  if (/[^A-Za-z0-9]/.test(term)) return "substring";
  if (term.length <= A.caseSensitiveMaxLength) return "token-cs";
  return term.length <= A.tokenMaxLength ? "token" : "substring";
}

function parseExtra(text) {
  const out = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = /^([a-z]+)\s*:\s*(.+)$/.exec(line);
    out.push(m && KINDS.includes(m[1]) ? { kind: m[1], term: m[2].trim() } : { kind: "client", term: line });
  }
  return out;
}

/** Build the denylist object from the survey index under `root`. Throws a static error when the inputs are absent. */
export function buildDenylist(opts = {}) {
  const root = resolve(opts.root ?? FOUNDRY_ROOT);
  const survey = join(root, ...SURVEY);
  const reportPath = join(survey, "_index", ["secrets", "report.md"].join("-"));
  const report = read(reportPath);
  const repos = read(join(survey, "_index", "repos.md"));
  if (!report || !existsSync(survey)) throw new ScannerError("the survey index and its secrets report were not found");
  const cands = [];
  const add = (kind, term) => cands.push({ kind, term: term.trim() });
  for (const e of readdirSync(survey, { withFileTypes: true })) if (e.isDirectory() && !e.name.startsWith("_")) add("repo", e.name);
  for (const n of all(/^## ([a-z0-9][\w-]{1,40})(?: \([^)]*\))?\s*$/gm, report)) add("repo", n);
  const rows = repos.split("\n");
  const body = rows.slice(rows.findIndex((r) => /^\|[\s|:-]+$/.test(r)) + 1);
  for (const n of all(/^\| ([a-z0-9][\w-]+) \|/gm, body.join("\n"))) add("repo", n);
  for (const row of body) {
    const one = row.split("|")[3]?.trim() ?? "";
    for (const re of PRODUCT_RES) for (const n of all(re, one)) add("product", n);
    for (const n of all(CITY_RE, one)) add("city", n);
  }
  for (const h of all(HOST_RE, report)) if (!isAllowedHost(h)) add("hostname", h.toLowerCase());
  for (const file of mdFiles(survey)) for (const m of read(file).matchAll(HOSTING_RE)) add("hostname", m[0].toLowerCase());
  for (const f of [...(opts.extraFiles ?? [DEFAULT_EXTRA]), ...(process.env.FOUNDRY_DENYLIST_EXTRA ? [process.env.FOUNDRY_DENYLIST_EXTRA] : [])]) for (const c of parseExtra(read(f))) cands.push(c);
  return finish(cands);
}

function finish(cands) {
  const seen = new Map();
  let dropped = 0;
  const secretShaped = (term) => [term, `"${term}"`].some((text) => secretsScanner.scan({ info: fileInfo("term.txt"), text, head: "", binary: false, size: text.length }).length > 0);
  for (const { kind, term } of cands) {
    const min = kind === "repo" ? 2 : 3;
    const ok = term.length >= min && term.length <= 80 && !/\s{2,}|[\r\n]/.test(term) && (kind !== "repo" || NAME_RE.test(term)) && !STOP.has(term.toLowerCase());
    if (!ok) continue;
    if (secretShaped(term)) { dropped++; continue; }
    const key = term.toLowerCase();
    if (!seen.has(key) || KINDS.indexOf(kind) < KINDS.indexOf(seen.get(key).kind)) seen.set(key, { term, kind });
  }
  const terms = [...seen.values()].map(({ term, kind }) => {
    const entry = { term, kind, mode: modeFor(term, kind) };
    if (A.fieldLike.includes(sha256(term.toLowerCase()))) entry.skip = A.skipTemplates.map((t) => t.replaceAll("{name}", escapeRe(term)));
    return entry;
  }).sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || (a.term.toLowerCase() < b.term.toLowerCase() ? -1 : 1));
  const counts = Object.fromEntries(KINDS.map((k) => [k, terms.filter((t) => t.kind === k).length]));
  return { version: 1, generator: "build-denylist", counts, droppedSecretShaped: dropped, terms };
}

const built = new Map();
/** Every term of either list, once (by kind, mode and lower-case term): a stale file can add names, never remove them. */
export function mergeDenylists(a, b) {
  const seen = new Map();
  for (const t of [...a.terms, ...b.terms]) { const key = `${t.kind}|${t.mode}|${t.term.toLowerCase()}`; if (!seen.has(key)) seen.set(key, t); }
  return { version: 1, generator: "build-denylist", terms: [...seen.values()] };
}

/**
 * The denylist a scan uses: an explicit path, object, false (opted out) or null (none) as given. Otherwise, when the
 * survey index is reachable, the list built from it in memory (once per process and root), merged with the generated
 * file when that exists, so an empty or stale file can never drop a name the survey holds (spec 13.4: rebuilt at verify
 * time); without the survey, the generated file; otherwise undefined, which the brand scanner reports as
 * brand.denylist-missing (as it does a list with no terms).
 */
export function resolveDenylist(given, { root = FOUNDRY_ROOT, generated = DEFAULT_OUT } = {}) {
  if (given !== undefined) return given;
  if (!built.has(root)) { try { built.set(root, buildDenylist({ root })); } catch { built.set(root, undefined); } }
  const fresh = built.get(root);
  if (!existsSync(generated)) return fresh;
  return fresh ? mergeDenylists(fresh, loadDenylist(generated)) : generated;
}

/** Write the denylist, refusing any path that git would commit. */
export function writeDenylist(data, out = DEFAULT_OUT, { force = false } = {}) {
  const state = gitState(dirname(out), basename(out));
  if (!force && (state === "tracked" || state === "untracked")) throw new ScannerError("refusing to write the denylist to a path that git does not ignore");
  writeFileSync(out, `${JSON.stringify(data, null, 1)}\n`, { mode: 0o600 });
}

function main(argv) {
  const opt = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  try {
    if (argv.includes("--help")) { process.stdout.write("usage: build-denylist.mjs [--root DIR] [--out FILE] [--extra FILE] [--force] [--check]\n"); return 0; }
    const data = buildDenylist({ root: opt("--root"), extraFiles: opt("--extra") ? [DEFAULT_EXTRA, opt("--extra")] : undefined });
    const out = resolve(opt("--out") ?? DEFAULT_OUT);
    if (argv.includes("--check")) {
      const fresh = JSON.stringify(data);
      let current = "";
      try { current = JSON.stringify(JSON.parse(readFileSync(out, "utf8"))); } catch { current = ""; }
      const state = gitState(dirname(out), basename(out));
      const ok = current === fresh && state !== "tracked" && state !== "untracked";
      process.stdout.write(ok ? "denylist is current and ignored\n" : "denylist is stale, missing or not ignored\n");
      return ok ? 0 : 1;
    }
    writeDenylist(data, out, { force: argv.includes("--force") });
    process.stdout.write(`denylist written: ${JSON.stringify(data.counts)} dropped=${data.droppedSecretShaped}\n`);
    return 0;
  } catch (e) {
    process.stderr.write(`${e instanceof ScannerError ? e.message : "unexpected failure"}\n`);
    return e instanceof ScannerError && e.message.includes("not found") ? 4 : 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) process.exitCode = main(process.argv.slice(2));
