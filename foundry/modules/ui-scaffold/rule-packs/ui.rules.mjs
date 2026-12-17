// @ts-check
// The UI conventions rule pack: the executable half of docs/UI-CONTRACT.md. Pure: it reads no files and has no
// dependencies. A caller hands it the files (posix path relative to the app root, text) and gets violations back:
//
//   const violations = runRules(uiRules({ barrel: "@/components/ui" }), files);
//   expect(violations).toEqual([]);
//
// It is a line-oriented scanner, not a parser: comments are blanked first (strings kept), vocabulary and id rules
// read only string literals and JSX text, and every rule has a reason-required escape hatch on the line or the line
// above: `// ui-allow: <rule-id> <reason of 8+ characters>`. A hatch that suppresses nothing is itself a violation.

const CODE = /\.(?:tsx?|jsx?|mjs|cjs)$/;
const STYLE = /\.css$/;
const JSXISH = /\.(?:tsx|jsx)$/;

/** Rule ids with their contract number and one-line rule. The document's rule lines name these ids. */
export const RULES = Object.freeze([
  { id: "barrel-imports", code: "U1", rule: "Code outside the primitives directory imports primitives only from the UI barrel." },
  { id: "no-raw-colour", code: "U2", rule: "Colours come from tokens: no hex, rgb(), hsl() or oklch() literal and no palette class outside token files." },
  { id: "no-emoji", code: "U3", rule: "No emoji in source or copy." },
  { id: "no-spinner", code: "U4", rule: "Known layouts load with skeletons; a spinner only where the duration is unknown (listed paths)." },
  { id: "status-needs-label", code: "U5", rule: "A status component is never colour alone: it carries a label, an icon or children." },
  { id: "no-requirement-ids", code: "U6", rule: "Requirement and invariant ids never reach text a person reads." },
  { id: "banned-vocabulary", code: "U7", rule: "Retired or internal vocabulary never reaches text a person reads." },
  { id: "single-primitive", code: "U8", rule: "One Button and one Card: they are defined only in the primitives directory." },
]);
const RULE_IDS = new Set(RULES.map((r) => r.id));

const DEFAULT_IDS = [/\b(?:FR|NFR|REQ)-\d+\b/, /§\s?\d+(?:\.\d+)*/, /\(Q\d+\)/, /\bINV-[a-z0-9-]+-\d+\b/];
const HEX = /(?<![\w&/#])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/;
const FUNC = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*[\d.]/;
const PALETTE = /\b(?:bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|divide|placeholder|caret|accent|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/;
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u;
const HATCH = /ui-allow:\s*([a-z0-9-]+)(?:[ \t]+([^*\n]*))?/;

// A glob over posix paths: a double star and a slash is zero or more directories, a double star alone is anything,
// a single star stays within one segment; a trailing slash makes the pattern a prefix.
function globRe(glob) {
  if (glob.endsWith("/")) glob += "**";
  const esc = (part) => part.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^/]*");
  const body = glob.split("**/").map((seg) => seg.split("**").map(esc).join(".*")).join("(?:.*/)?");
  return new RegExp(`^${body}$`);
}
const matcher = (globs) => {
  const res = globs.map(globRe);
  return (path) => res.some((re) => re.test(path));
};

/**
 * Blank comments (keeping line breaks and strings) and collect string literals with their line numbers.
 * Template literals are read as one string; `${...}` inside them is not parsed.
 * @param {string} text @param {boolean} css
 */
export function lex(text, css = false) {
  let out = "";
  /** @type {{line: number, text: string}[]} */
  const strings = [];
  let i = 0;
  let line = 1;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    const d = text[i + 1];
    if (c === "/" && d === "*") {
      const end = text.indexOf("*/", i + 2);
      const stop = end < 0 ? n : end + 2;
      for (let k = i; k < stop; k += 1) out += text[k] === "\n" ? "\n" : " ";
      line += (text.slice(i, stop).match(/\n/g) ?? []).length;
      i = stop;
    } else if (!css && c === "/" && d === "/") {
      while (i < n && text[i] !== "\n") { out += " "; i += 1; }
    } else if (c === '"' || c === "'" || (!css && c === "`")) {
      const start = line;
      let k = i + 1;
      let s = "";
      while (k < n && text[k] !== c) {
        if (text[k] === "\\") { s += text.slice(k, k + 2); k += 2; continue; }
        if (text[k] === "\n") { if (c !== "`") break; line += 1; }
        s += text[k];
        k += 1;
      }
      strings.push({ line: start, text: s });
      out += text.slice(i, Math.min(k + 1, n));
      i = Math.min(k + 1, n);
    } else {
      if (c === "\n") line += 1;
      out += c;
      i += 1;
    }
  }
  return { code: out, strings };
}

const CODE_SHAPED = /^\s*(?:import|export|from|type|interface|readonly|const|let|var|return|if|else|case)\b|^\s*(?:readonly\s+)?[\w$]+\??\s*:\s*[\w$.[\]<>| ]+,?\s*$|[;,]\s*$/;
const JSX_LINE = /^\s*[A-Za-z\u2018\u201c][^<>{}=;()[\]|]*$/;

/** Text a person reads: string literals (not module specifiers) and, in JSX files, text between tags. */
function readable(path, code, strings) {
  const lines = code.split("\n");
  const spec = (ln) => /^\s*(?:import\b|export\b[^"'`]*\bfrom\b)|\bimport\s*\(|\brequire\s*\(/.test(lines[ln - 1] ?? "");
  const out = strings.filter((s) => !spec(s.line));
  if (JSXISH.test(path)) {
    lines.forEach((l, k) => {
      for (const m of l.matchAll(/>([^<>{}]*[A-Za-z][^<>{}]*)</g)) out.push({ line: k + 1, text: m[1] ?? "" });
      if (JSX_LINE.test(l) && !CODE_SHAPED.test(l)) out.push({ line: k + 1, text: l });
    });
  }
  return out;
}

const word = (t) => new RegExp(`(?<![\\w-])${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`);

/**
 * The rule pack. Every option has a default that fits an app laid out as `src/components/ui` with an `@/` alias.
 * @param {import("./ui.rules.d.mts").UiRuleOptions} [options]
 * @returns {import("./ui.rules.d.mts").RulePack}
 */
export function uiRules(options = {}) {
  const barrel = options.barrel ?? "@/components/ui";
  const primitivesDir = options.primitivesDir ?? "src/components/ui/";
  const inPrimitives = matcher([primitivesDir]);
  const tokenFile = matcher(options.tokensGlob ?? ["**/tokens.css", "**/*.tokens.css", "**/themes/**", "**/design-tokens-*/**"]);
  const spinnerOk = matcher(options.allowSpinnerIn ?? [primitivesDir]);
  const spinners = options.spinners ?? [/<(?:Spinner|Loader2?|LoadingSpinner)\b/, /\banimate-spin\b/];
  const statusComponents = options.statusComponents ?? ["Badge", "StatusBadge", "StatusPill", "StatusDot"];
  const singles = options.singlePrimitives ?? ["Button", "Card"];
  const ids = options.requirementIds ?? DEFAULT_IDS;
  const banned = (options.bannedText ?? []).map((b) => (typeof b === "string" ? { text: b, say: "" } : b));
  const severity = options.severity ?? {};
  /** @type {import("./ui.rules.d.mts").Rule[]} */
  const rules = [
    { id: "barrel-imports", applies: (p) => CODE.test(p) && !inPrimitives(p), check: ({ code }) => perLine(code, (l) => {
      const m = /(?:from\s*|import\s*\(\s*|^\s*import\s*)["'`]([^"'`]+)["'`]/.exec(l);
      return m && m[1] !== undefined && m[1].startsWith(`${barrel}/`) ? `deep import "${m[1]}"; import from "${barrel}"` : null;
    }) },
    { id: "no-raw-colour", applies: (p) => (CODE.test(p) || STYLE.test(p)) && !tokenFile(p), check: ({ code }) => perLine(code, (l) => {
      const m = HEX.exec(l) ?? FUNC.exec(l) ?? PALETTE.exec(l);
      return m ? `raw colour "${m[0]}"; use a token class or var(--role)` : null;
    }) },
    { id: "no-emoji", applies: (p) => CODE.test(p) || STYLE.test(p), check: ({ text }) => perLine(text, (l) => (EMOJI.test(l) ? "an emoji; say it in words or use an icon component" : null)) },
    { id: "no-spinner", applies: (p) => CODE.test(p) && !spinnerOk(p), check: ({ code }) => perLine(code, (l) => {
      const re = spinners.find((s) => s.test(l));
      return re ? "a spinner in a known layout; render a skeleton of the layout instead" : null;
    }) },
    { id: "status-needs-label", applies: (p) => JSXISH.test(p), check: ({ code }) => {
      const out = [];
      for (const name of statusComponents) {
        for (const m of code.matchAll(new RegExp(`<${name}\\b([^<>]*?)\\/>`, "g"))) {
          if (/\b(?:label|icon|aria-label|aria-labelledby|children)\s*=/.test(m[1] ?? "")) continue;
          out.push({ line: code.slice(0, m.index).split("\n").length, message: `<${name}/> with neither label, icon nor children conveys status by colour alone` });
        }
      }
      return out;
    } },
    { id: "no-requirement-ids", applies: (p) => CODE.test(p), check: ({ path, code, strings }) => readable(path, code, strings).flatMap((s) => {
      const re = ids.find((r) => r.test(s.text));
      return re ? [{ line: s.line, message: `a requirement id (${re.source}) in text a person reads; say the rule in words` }] : [];
    }) },
    { id: "banned-vocabulary", applies: (p) => CODE.test(p) && banned.length > 0, check: ({ path, code, strings }) => readable(path, code, strings).flatMap((s) => {
      const hit = banned.find((b) => word(b.text).test(s.text));
      return hit ? [{ line: s.line, message: `"${hit.text}" is retired${hit.say ? `; say "${hit.say}"` : ""}` }] : [];
    }) },
    { id: "single-primitive", applies: (p) => CODE.test(p) && !inPrimitives(p), check: ({ code }) => perLine(code, (l) => {
      const m = new RegExp(`\\b(?:function|const|let|class)\\s+(${singles.join("|")})\\b`).exec(l);
      return m ? `a second ${m[1]}; use the one in ${primitivesDir}` : null;
    }) },
  ];
  return { id: "ui", ignore: options.ignore ?? ["**/node_modules/**", "**/.next/**"], rules: rules.map((r) => ({ ...r, severity: severity[r.id] ?? "error" })) };
}

/** @param {string} text @param {(line: string) => string | null} fn */
function perLine(text, fn) {
  const out = [];
  text.split("\n").forEach((l, k) => {
    const message = fn(l);
    if (message) out.push({ line: k + 1, message });
  });
  return out;
}

/** Hatches of a file: `ui-allow: <rule> <reason>` in a comment, by line. */
function hatchesOf(text) {
  const out = [];
  text.split("\n").forEach((l, k) => {
    const c = l.indexOf("//") >= 0 ? l.slice(l.indexOf("//")) : l.indexOf("/*") >= 0 ? l.slice(l.indexOf("/*")) : "";
    const m = HATCH.exec(c);
    if (m) out.push({ line: k + 1, rule: m[1] ?? "", reason: (m[2] ?? "").trim(), used: false });
  });
  return out;
}

/**
 * Run a pack over files. Pure. Violations come back sorted by file and line; severity "off" rules do not run.
 * @param {import("./ui.rules.d.mts").RulePack} pack
 * @param {readonly {path: string, text: string}[]} files
 * @returns {import("./ui.rules.d.mts").Violation[]}
 */
export function runRules(pack, files) {
  const ignored = matcher(pack.ignore);
  const out = [];
  for (const { path, text } of files) {
    if (ignored(path)) continue;
    const { code, strings } = lex(text, STYLE.test(path));
    const hatches = hatchesOf(text);
    for (const rule of pack.rules) {
      if (rule.severity === "off" || !rule.applies(path)) continue;
      for (const hit of rule.check({ path, text, code, strings })) {
        const hatch = hatches.find((h) => h.rule === rule.id && (h.line === hit.line || h.line === hit.line - 1));
        if (hatch && hatch.reason.length >= 8) { hatch.used = true; continue; }
        out.push({ rule: rule.id, file: path, line: hit.line, message: hit.message, severity: rule.severity });
      }
    }
    for (const h of hatches) {
      const at = (rule, message) => out.push({ rule, file: path, line: h.line, message, severity: "error" });
      if (!RULE_IDS.has(h.rule)) at("hatch-unknown", `ui-allow names ${h.rule}, which is not a rule of this pack`);
      else if (h.reason.length < 8) at("hatch-reason", `ui-allow: ${h.rule} needs a reason of 8 or more characters`);
      else if (!h.used) at("hatch-unused", `ui-allow: ${h.rule} suppresses nothing; remove it`);
    }
  }
  return out.sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1));
}

/** True when any violation is an error (the exit status of a runner). */
export const hasErrors = (violations) => violations.some((v) => v.severity === "error");

/** `file:line rule message`, one line per violation. */
export const formatViolations = (violations) => violations.map((v) => `${v.file}:${v.line} ${v.severity === "warning" ? "warning " : ""}${v.rule} ${v.message}`).join("\n");
