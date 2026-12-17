// Brand, domain and identifier scanner (C13). Shape rules (hostnames, public IPs, chat ids, survey references)
// are committed; names come from a denylist that is generated at build time and git-ignored because it is itself
// identifying. A finding never carries the matched text, the term or the rule's pattern.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { HERE, ScannerError, compileRules, escapeRe, gitState, loadPatterns, makeFinding, runScanners, scanLines } from "./lib.mjs";
import { resolveDenylist } from "./build-denylist.mjs"; // a cycle used only at call time
const P = loadPatterns("brand");
const H = loadPatterns("hosts");
export const RULE_DEFS = P.rules;
export const DEFAULT_DENYLIST = join(HERE, "denylist.json");
const CATALOGUE = Object.fromEntries(P.rules.map((r) => [r.id, r]));
const KIND_RULE = { repo: "brand.repo-name", product: "brand.product-name", client: "brand.client-name", city: "brand.city-name", hostname: "brand.listed-hostname", person: "brand.person-name", identifier: "brand.identifier" };
export const MODES = new Set(["substring", "token", "token-cs", "ref"]);
export const KINDS = Object.keys(KIND_RULE);
const GENERATED = new Set(["denylist.json", "denylist.extra.txt"]);
const LOCK_SOURCE = /resolved|tarball|registry|index-url|\bsource\s*=/i;
const TLDS = `(?:${H.tlds.join("|")})`;
const RESERVED_TLD = new Set(H.reservedTlds);
const HOSTING = H.hostingShapes.map((s) => new RegExp(s, "i"));
const SHAPE_DEFS = P.rules.filter((r) => r.regex).map((r) => ({ ...r, regex: r.regex.replaceAll("{TLDS}", TLDS) }));
const PATH_HOST = new RegExp(`^(?:[A-Za-z0-9-]+\\.)+${TLDS}$`, "i");
function hostAllowed(host) {
  const h = host.toLowerCase().replace(/\.$/, "");
  if (HOSTING.some((re) => re.test(h))) return false;
  if (RESERVED_TLD.has(h.slice(h.lastIndexOf(".") + 1))) return true;
  return H.allowDomains.some((d) => h === d || h.endsWith(`.${d}`));
}
export const isAllowedHost = hostAllowed;
const WEAK_TLD = new Set(H.weakTlds);
/** ui.shell.app: three or more plain lower-case words ending in a word-like TLD read as an identifier unless a URL says otherwise; a two-label name stays a hostname. */
const dottedIdentifier = (h) => WEAK_TLD.has(h.slice(h.lastIndexOf(".") + 1).toLowerCase()) && /^(?:[a-z]+\.){2,}[a-z]+$/.test(h);
const ipv4 = (o) => ((o[0] << 24) | (o[1] << 16) | (o[2] << 8) | o[3]) >>> 0;
/** Private, loopback, link-local, multicast, carrier-grade NAT and documentation ranges: never a real server. */
const RESERVED_V4 = ["0.0.0.0/8", "10.0.0.0/8", "127.0.0.0/8", "224.0.0.0/3", "169.254.0.0/16", "172.16.0.0/12", "192.168.0.0/16", "192.0.0.0/24",
  "192.0.2.0/24", "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "100.64.0.0/10"].map((cidr) => {
  const [ip, bits] = cidr.split("/");
  const mask = (~0 << (32 - Number(bits))) >>> 0;
  return [(ipv4(ip.split(".").map(Number)) & mask) >>> 0, mask];
});
const placeholderId = (d) => /^(\d)\1+$/.test(d) || "01234567890123456789".includes(d);
export const VALIDATORS = {
  urlHost: (m) => !/^\d+(?:\.\d+){3}$/.test(m[1]) && !hostAllowed(m[1]),
  bareHost: (m) => !hostAllowed(m[1]) && !dottedIdentifier(m[1]),
  ipPublic(m) {
    const o = [m[1], m[2], m[3], m[4]].map(Number);
    if (o.some((n) => n > 255)) return false;
    const v = ipv4(o);
    return !RESERVED_V4.some(([net, mask]) => ((v & mask) >>> 0) === net);
  },
  realChatId: (m) => !placeholderId((m[1] ?? m[0]).replace(/^-100/, "").replace(/\D/g, "")),
};

export function termSource(mode, terms) {
  const alts = terms.map(escapeRe).join("|");
  const bound = (re) => ({ src: `(?<![A-Za-z0-9])(?:${alts})(?![A-Za-z0-9])`, flags: re });
  if (mode === "substring") return { src: `(?:${alts})`, flags: "i" };
  if (mode === "token") return bound("i");
  if (mode === "token-cs") return bound("");
  return { src: `(?:(?<=[/\\\\@])(?:${alts})(?![A-Za-z0-9])|(?<![A-Za-z0-9])(?:${alts})(?=[/\\\\]))`, flags: "" };
}

/** Validate and return a denylist given as a path or an object. Errors are static text. */
export function loadDenylist(source) {
  let data = source;
  if (typeof source === "string") {
    try { data = JSON.parse(readFileSync(source, "utf8")); } catch { throw new ScannerError("the denylist file is missing or is not valid JSON"); }
  }
  if (!data || data.version !== 1 || !Array.isArray(data.terms)) throw new ScannerError("the denylist must be an object {version: 1, terms: [...]}");
  for (const t of data.terms) {
    const ok = t && typeof t.term === "string" && t.term.length >= 2 && KIND_RULE[t.kind] && MODES.has(t.mode) && (t.skip === undefined || (Array.isArray(t.skip) && t.skip.every((s) => typeof s === "string")));
    if (!ok) throw new ScannerError("a denylist term needs a term, a kind, a mode and an optional skip list");
  }
  return data;
}

/** A denylist with no terms, or a generated one with no repository names, names nothing: it counts as missing. */
const namesSomething = (deny) => deny.terms.length > 0 && (deny.generator !== "build-denylist" || deny.terms.some((t) => t.kind === "repo"));
// A copy-set path ships as a path (add copies src/<name>/index.ts verbatim), so the denylist names and the hostname
// shape run over every path segment too. Reported at line 0, the path's own line; the finding never carries the segment.
function pathFindings(rel, state, opts) {
  const names = scanLines(rel, { rel, base: rel, isTest: false, isLock: false }, state.names, VALIDATORS, opts).map((f) => ({ ...f, line: 0 }));
  const segments = rel.split("/");
  const last = segments.at(-1);
  const candidates = [...segments, last.includes(".") ? last.slice(0, last.lastIndexOf(".")) : last];
  const host = candidates.some((c) => PATH_HOST.test(c) && VALIDATORS.bareHost([c, c]));
  return host ? [...names, makeFinding(CATALOGUE["brand.hostname"], rel, 0)] : names;
}

function denylistDefs(deny) {
  const defs = [];
  const groups = new Map();
  const add = (kind, mode, terms, skip) => {
    const { src, flags } = termSource(mode, terms);
    defs.push({ ...CATALOGUE[KIND_RULE[kind]], regex: src, flags, skipLine: skip });
  };
  for (const t of deny.terms) {
    if (t.skip?.length) add(t.kind, t.mode, [t.term], t.skip);
    else groups.set(`${t.kind}|${t.mode}`, [...(groups.get(`${t.kind}|${t.mode}`) ?? []), t.term]);
  }
  for (const [key, terms] of groups) add(...key.split("|"), terms, []);
  return defs;
}

function denylistCommitted(opts, rel) {
  if (opts.copySet) return true;
  const state = gitState(opts.root, rel);
  if (state !== "nogit") return state !== "ignored";
  try {
    const base = rel.slice(rel.lastIndexOf("/") + 1);
    return !readFileSync(join(opts.root, ".gitignore"), "utf8").split(/\r?\n/).some((l) => [rel, base].includes(l.trim().replace(/^\//, "")));
  } catch { return true; }
}

export const brandScanner = {
  id: "brand",
  prepare(opts) {
    // denylist: a path or object to load; false = deliberately none (an app with no survey); null = none available;
    // undefined = resolved like the CLI (the survey build merged with the generated file, or the file alone). With none
    // and no opt-out, a scan cannot find names: say so.
    let deny = null;
    if (opts.denylist) deny = loadDenylist(opts.denylist);
    else if (opts.denylist === undefined) { const found = resolveDenylist(undefined); deny = found && loadDenylist(found); } // a corrupt file throws
    if (deny && !namesSomething(deny)) deny = null;
    const missing = !deny && opts.denylist !== false;
    return {
      shape: compileRules(SHAPE_DEFS),
      names: compileRules(deny ? denylistDefs(deny) : []),
      pending: missing ? [{ ...makeFinding(CATALOGUE["brand.denylist-missing"], ".", 0), severity: opts.requireDenylist ? "error" : "warning" }] : [],
      listed: deny ? deny.terms.length : 0,
    };
  },
  scan(file, state, opts) {
    const out = state.pending.splice(0);
    if (GENERATED.has(file.info.base)) {
      if (denylistCommitted(opts, file.info.rel)) out.push(makeFinding(CATALOGUE["brand.denylist-committed"], file.info.rel, 1));
      return out;
    }
    if (opts.copySet) out.push(...pathFindings(file.info.rel, state, opts));
    if (file.text === null) return out;
    // A lock file names third parties on every line (funding and author links); only registry sources are of interest, names are checked everywhere.
    const shapeText = file.info.isLock ? file.text.split("\n").map((l) => (LOCK_SOURCE.test(l) ? l : "")).join("\n") : file.text;
    out.push(...scanLines(shapeText, file.info, state.shape, VALIDATORS, opts), ...scanLines(file.text, file.info, state.names, VALIDATORS, opts));
    return out;
  },
};
export const scanBrand = (root, opts = {}) => runScanners([brandScanner], { root, ...opts });
