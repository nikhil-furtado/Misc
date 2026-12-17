// @ts-check
// The UI conventions rule pack: the executable half of docs/UI-CONTRACT.md. Pure: it reads no files and has no
// dependencies. A caller hands it the files (posix path relative to the app root, text) and gets violations back:
//
//   const violations = runRules(uiRules({ barrel: "@/components/ui" }), files);
//   expect(violations).toEqual([]);
//
// It is a line-oriented scanner, not a parser: comments are blanked first (strings kept), vocabulary and id rules
// read only string literals and JSX text, and every rule has a reason-required escape hatch in a comment on the line
// or the line above: `// ui-allow: <rule-id> <reason of 8+ characters>`. A hatch that suppresses nothing is itself a
// violation. Every pattern is linear in the line length: a route handler or a test may hand it any text.

const CODE = /\.(?:tsx?|jsx?|mjs|cjs)$/;
const STYLE = /\.css$/;
const JSXISH = /\.(?:tsx|jsx)$/;

/** Rule ids with their contract number and one-line rule. The document's rule lines name these ids. */
export const RULES = Object.freeze([
  { id: "barrel-imports", code: "U1", rule: "Code outside the primitives directory imports primitives only from the UI barrel." },
  { id: "no-raw-colour", code: "U2", rule: "Colours come from tokens: no hex, rgb(), hsl() or oklch() literal, no named colour and no palette class outside token files." },
  { id: "no-emoji", code: "U3", rule: "No emoji in source or copy." },
  { id: "no-spinner", code: "U4", rule: "Known layouts load with skeletons; a spinner only where the duration is unknown (listed paths)." },
  { id: "status-needs-label", code: "U5", rule: "A status component is never colour alone: it carries a label, an icon or children." },
  { id: "no-requirement-ids", code: "U6", rule: "Requirement and invariant ids never reach text a person reads." },
  { id: "banned-vocabulary", code: "U7", rule: "Retired or internal vocabulary never reaches text a person reads." },
  { id: "single-primitive", code: "U8", rule: "One Button and one Card: they are defined only in the primitives directory." },
]);
const RULE_IDS = new Set(RULES.map((r) => r.id));

const DEFAULT_IDS = [/\b(?:FR|NFR|REQ)-\d+\b/, /§\s?\d+(?:\.\d+)*/, /\(Q\d+\)/, /\bINV-[a-z0-9-]+-\d+\b/];
/** Paths the text rules (requirement ids, vocabulary) skip by default: tests cite ids in their titles on purpose. */
const TEXT_IGNORE = ["**/*.test.*", "**/*.spec.*", "**/test/**", "**/tests/**", "**/__tests__/**", "**/specimens.*", "**/*.specimens.*", "**/specimens/**"];
const HEX = /(?<![\w&/#])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
const FUNC = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*[\d.]/;
const PALETTE = /\b(?:bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|divide|placeholder|caret|accent|shadow)-(?:(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b|(?:white|black)(?![\w-]))/;
// A fragment link (href="#add") or a selector string (querySelector("#fade")) is not a colour.
const NOT_COLOUR_BEFORE = /(?:\bhref\s*[=:]\s*\{?\s*["'`]|\b(?:querySelector(?:All)?|closest|matches)\(\s*["'`][^"'`]*)$/;
// A declaration (`color: red`, `backgroundColor: "red"`) whose property names a colour-bearing property.
const PROPERTY = /(?<![\w$-])([A-Za-z-]+)\s*:\s*/g;
const COLOUR_PROP = /colou?r|background|border|outline|fill|stroke|shadow/i;
const NAMED = new Set(
  ("aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse " +
    "chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta " +
    "darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet " +
    "deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green " +
    "greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan " +
    "lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey " +
    "lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen " +
    "mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive " +
    "olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple " +
    "rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey " +
    "snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen").split(" "),
);
// Emoji: anything shown as emoji by default, anything followed by the emoji selector, and the pictographs of the
// dingbat and symbol blocks that render as emoji on most platforms even without it (a heavy check mark, a heart).
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F|(?=\p{Extended_Pictographic})[\u2600-\u27BF\u{1F000}-\u{1FFFF}]/u;
const HATCH = /ui-allow:\s*([a-z0-9-]+)(?:[ \t]+([^*\n]*))?/;
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*|\brequire\s*\(\s*)(["'`])([^"'`\n]+)\1/g;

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
 * Blank comments (keeping line breaks and strings) and collect string literals and comments with their line numbers.
 * Template literals are read as one string; `${...}` inside them is not parsed. A quote left open at the end of a line
 * (an apostrophe in JSX text) ends there and the newline still counts.
 * @param {string} text @param {boolean} css
 */
export function lex(text, css = false) {
  let out = "";
  /** @type {{line: number, text: string}[]} */
  const strings = [];
  /** @type {{line: number, text: string}[]} */
  const comments = [];
  let i = 0;
  let line = 1;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    const d = text[i + 1];
    if (c === "/" && d === "*") {
      const end = text.indexOf("*/", i + 2);
      const stop = end < 0 ? n : end + 2;
      const body = text.slice(i, stop);
      body.split("\n").forEach((part, k) => comments.push({ line: line + k, text: part }));
      out += body.replace(/[^\n]/g, " ");
      line += body.split("\n").length - 1;
      i = stop;
    } else if (!css && c === "/" && d === "/") {
      const end = text.indexOf("\n", i);
      const stop = end < 0 ? n : end;
      comments.push({ line, text: text.slice(i, stop) });
      out += " ".repeat(stop - i);
      i = stop;
    } else if (c === '"' || c === "'" || (!css && c === "`")) {
      const start = line;
      let k = i + 1;
      let s = "";
      let closed = false;
      while (k < n) {
        const ch = text[k];
        if (ch === c) { closed = true; break; }
        if (ch === "\\") {
          if (text[k + 1] === "\n") line += 1;
          s += text.slice(k, k + 2);
          k += 2;
          continue;
        }
        if (ch === "\n") { if (c !== "`") break; line += 1; }
        s += ch;
        k += 1;
      }
      strings.push({ line: start, text: s });
      const stop = closed ? k + 1 : Math.min(k, n); // an unclosed quote leaves its newline to the main loop
      out += text.slice(i, stop);
      i = stop;
    } else {
      if (c === "\n") line += 1;
      out += c;
      i += 1;
    }
  }
  return { code: out, strings, comments };
}

const CODE_SHAPED = /^\s*(?:import|export|from|type|interface|readonly|const|let|var|return|if|else|case)\b|^\s*(?:readonly\s+)?[\w$]+\??\s*:\s*[\w$.[\]<>|]+(?: +[\w$.[\]<>|]+)*,?$|[;,]$/;
const JSX_LINE = /^\s*[A-Za-z\u2018\u201c][^<>{}=;()[\]|]*$/;

/** Text a person reads: string literals (not module specifiers) and, in JSX files, text between tags. */
function readable(path, code, strings) {
  const lines = code.split("\n");
  const specLines = new Set();
  lines.forEach((l, k) => {
    if (/^\s*(?:import\b|export\b[^"'`]*\bfrom\b)|\bimport\s*\(|\brequire\s*\(/.test(l)) specLines.add(k + 1);
  });
  const out = strings.filter((s) => !specLines.has(s.line));
  if (JSXISH.test(path)) {
    lines.forEach((l, k) => {
      for (const m of l.matchAll(/>([^<>{}]*)</g)) if (/[A-Za-z]/.test(m[1] ?? "")) out.push({ line: k + 1, text: m[1] ?? "" });
      const t = l.trimEnd();
      if (JSX_LINE.test(t) && !CODE_SHAPED.test(t)) out.push({ line: k + 1, text: t });
    });
  }
  return out;
}

const word = (t) => new RegExp(`(?<![\\w-])${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`);

/** Posix path normalisation without node:path: "." and ".." segments resolved, empty segments dropped. */
function normalize(path) {
  const out = [];
  for (const seg of path.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === ".." && out.length > 0 && out[out.length - 1] !== "..") out.pop();
    else out.push(seg);
  }
  return out.join("/");
}

/**
 * The part of a specifier that reaches inside the primitives directory past its index, or null. Alias, relative,
 * root-relative and src-rooted specifiers are all resolved, so `../components/ui/button` is caught like the alias.
 */
function deepPrimitive(spec, file, barrel, dir) {
  let resolved;
  if (spec === barrel) return null;
  if (!barrel.startsWith(".") && spec.startsWith(`${barrel}/`)) resolved = `${dir}${spec.slice(barrel.length)}`;
  else if (spec === "." || spec === ".." || spec.startsWith("./") || spec.startsWith("../")) resolved = `${file.slice(0, Math.max(file.lastIndexOf("/"), 0))}/${spec}`;
  else resolved = spec;
  resolved = normalize(resolved);
  if (!resolved.startsWith(`${dir}/`)) return null;
  const rest = resolved.slice(dir.length + 1);
  return /^index(?:\.[cm]?[jt]sx?)?$/.test(rest) ? null : rest;
}

// The opening tag of a JSX element whose "<" is at `at`: its text and whether it closes itself. Braces and quotes are
// skipped, so `onClick={() => go()}` or `title="a > b"` do not end it early. A "<" outside braces (another tag) or a
// tag longer than TAG_MAX characters is not read (null), which keeps the scan linear on any input.
const TAG_MAX = 4000;
function openingTag(code, at) {
  let depth = 0;
  let quote = "";
  const stop = Math.min(code.length, at + TAG_MAX);
  for (let i = at + 1; i < stop; i += 1) {
    const ch = code[i];
    if (quote) {
      if (ch === "\\") i += 1;
      else if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'" || ch === "`") quote = ch;
    else if (ch === "{") depth += 1;
    else if (ch === "}") depth = Math.max(0, depth - 1);
    else if (ch === ">" && depth === 0) return { attrs: code.slice(at, i), selfClosing: code[i - 1] === "/", end: i + 1 };
    else if (ch === "<" && depth === 0) return null;
  }
  return null;
}

/** Line number of an index, for indexes asked in increasing order (one pass over the text). */
function lineCounter(text) {
  let at = 0;
  let line = 1;
  return (index) => {
    for (; at < index; at += 1) if (text[at] === "\n") line += 1;
    return line;
  };
}

function statusHits(code, name) {
  const out = [];
  const lineOf = lineCounter(code);
  const closes = [...code.matchAll(new RegExp(`</${name}\\s*>`, "g"))].map((c) => c.index);
  let next = 0;
  for (const m of code.matchAll(new RegExp(`<${name}(?![\\w$.:-])`, "g"))) {
    const tag = openingTag(code, m.index);
    if (!tag) continue;
    if (/(?<![\w-])(?:label|icon|aria-label|aria-labelledby|children)\s*=/.test(tag.attrs) || /\{\s*\.\.\./.test(tag.attrs)) continue;
    if (!tag.selfClosing) {
      while (next < closes.length && (closes[next] ?? 0) < tag.end) next += 1;
      const close = closes[next];
      if (close === undefined || code.slice(tag.end, close).trim() !== "") continue;
    }
    out.push({ line: lineOf(m.index), message: `<${name}> with neither label, icon nor children conveys status by colour alone` });
  }
  return out;
}

// In a stylesheet a hex is a selector (#fade) when a "{" comes before the next ";" or "}", and a value otherwise.
// The last answer is kept, so a long selector list of ids scans to its "{" once, not once per id.
function selectorTest(css) {
  const delim = /[{};]/g;
  let found = { at: -1, ch: "" };
  return (from) => {
    if (from > found.at) {
      delim.lastIndex = from;
      const m = delim.exec(css);
      found = { at: m ? m.index : css.length, ch: m ? m[0] : "" };
    }
    return found.ch === "{";
  };
}

/** A raw colour on one line, or null. `inSelector` answers for an offset of a stylesheet; null for code. */
function rawColour(l, inSelector, offset) {
  const css = inSelector !== null;
  for (const m of l.matchAll(HEX)) {
    if (css ? inSelector(offset + m.index + m[0].length) : NOT_COLOUR_BEFORE.test(l.slice(Math.max(0, m.index - 200), m.index))) continue;
    return m[0];
  }
  const f = FUNC.exec(l) ?? PALETTE.exec(l);
  if (f) return f[0];
  for (const m of l.matchAll(PROPERTY)) {
    if (!COLOUR_PROP.test(m[1] ?? "")) continue;
    const rest = l.slice((m.index ?? 0) + m[0].length);
    const value = css ? /^[^;{}]{0,300}/.exec(rest)?.[0] : /^(["'`])([^"'`]{0,300})\1/.exec(rest)?.[2]; // values are short
    for (const w of (value ?? "").matchAll(/(?<![\w$.#-])[A-Za-z]+(?![\w(-])/g)) {
      if (NAMED.has(css ? w[0].toLowerCase() : w[0])) return w[0];
    }
  }
  return null;
}

/**
 * The rule pack. Every option has a default that fits an app laid out as `src/components/ui` with an `@/` alias.
 * @param {import("./ui.rules.d.mts").UiRuleOptions} [options]
 * @returns {import("./ui.rules.d.mts").RulePack}
 */
export function uiRules(options = {}) {
  const barrel = options.barrel ?? "@/components/ui";
  const primitivesDir = options.primitivesDir ?? "src/components/ui/";
  const dir = normalize(primitivesDir);
  const inPrimitives = matcher([primitivesDir]);
  const tokenFile = matcher(options.tokensGlob ?? ["**/tokens.css", "**/*.tokens.css", "**/themes/**", "**/design-tokens-*/**"]);
  const textIgnored = matcher(options.textIgnore ?? TEXT_IGNORE);
  const spinnerOk = matcher(options.allowSpinnerIn ?? [primitivesDir]);
  const spinners = options.spinners ?? [/<(?:Spinner|Loader2?|LoadingSpinner)\b/, /\banimate-spin\b/];
  const statusComponents = options.statusComponents ?? ["Badge", "StatusBadge", "StatusPill", "StatusDot"];
  const singles = options.singlePrimitives ?? ["Button", "Card"];
  const ids = options.requirementIds ?? DEFAULT_IDS;
  const banned = (options.bannedText ?? []).map((b) => (typeof b === "string" ? { text: b, say: "" } : b));
  const severity = options.severity ?? {};
  const textRule = (p) => CODE.test(p) && !textIgnored(p);
  /** @type {import("./ui.rules.d.mts").Rule[]} */
  const rules = [
    { id: "barrel-imports", applies: (p) => CODE.test(p) && !inPrimitives(p), check: ({ path, code }) => code.split("\n").flatMap((l, k) =>
      [...l.matchAll(SPECIFIER)].flatMap((m) => {
        const spec = m[2] ?? "";
        return deepPrimitive(spec, path, barrel, dir) === null ? [] : [{ line: k + 1, message: `deep import "${spec}" reaches into ${primitivesDir}; import from "${barrel}"` }];
      })) },
    { id: "no-raw-colour", applies: (p) => (CODE.test(p) || STYLE.test(p)) && !tokenFile(p), check: ({ path, code }) => {
      const inSelector = STYLE.test(path) ? selectorTest(code) : null;
      const out = [];
      let offset = 0;
      code.split("\n").forEach((l, k) => {
        const hit = rawColour(l, inSelector, offset);
        if (hit) out.push({ line: k + 1, message: `raw colour "${hit}"; use a token class or var(--role)` });
        offset += l.length + 1;
      });
      return out;
    } },
    { id: "no-emoji", applies: (p) => CODE.test(p) || STYLE.test(p), check: ({ text }) => perLine(text, (l) => (EMOJI.test(l) ? "an emoji; say it in words or use an icon component" : null)) },
    { id: "no-spinner", applies: (p) => CODE.test(p) && !spinnerOk(p), check: ({ code }) => perLine(code, (l) => {
      const re = spinners.find((s) => s.test(l));
      return re ? "a spinner in a known layout; render a skeleton of the layout instead" : null;
    }) },
    { id: "status-needs-label", applies: (p) => JSXISH.test(p), check: ({ code }) => statusComponents.flatMap((name) => statusHits(code, name)) },
    { id: "no-requirement-ids", applies: textRule, check: ({ path, code, strings }) => readable(path, code, strings).flatMap((s) => {
      const re = ids.find((r) => r.test(s.text));
      return re ? [{ line: s.line, message: `a requirement id (${re.source}) in text a person reads; say the rule in words` }] : [];
    }) },
    { id: "banned-vocabulary", applies: (p) => textRule(p) && banned.length > 0, check: ({ path, code, strings }) => readable(path, code, strings).flatMap((s) => {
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

/** Hatches of a file: `ui-allow: <rule> <reason>` inside a comment (never inside a string), by line. */
function hatchesOf(comments) {
  return comments.flatMap(({ line, text }) => {
    const m = HATCH.exec(text);
    return m ? [{ line, rule: m[1] ?? "", reason: (m[2] ?? "").trim(), used: false }] : [];
  });
}

/**
 * Run a pack over files. Pure. Violations come back sorted by file and line; severity "off" rules do not run, and a
 * hatch for an off rule is not reported as unused.
 * @param {import("./ui.rules.d.mts").RulePack} pack
 * @param {readonly {path: string, text: string}[]} files
 * @returns {import("./ui.rules.d.mts").Violation[]}
 */
export function runRules(pack, files) {
  const ignored = matcher(pack.ignore);
  const off = new Set(pack.rules.filter((r) => r.severity === "off").map((r) => r.id));
  const out = [];
  for (const { path, text } of files) {
    if (ignored(path)) continue;
    const { code, strings, comments } = lex(text, STYLE.test(path));
    const hatches = hatchesOf(comments);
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
      else if (!h.used && !off.has(h.rule)) at("hatch-unused", `ui-allow: ${h.rule} suppresses nothing; remove it`);
    }
  }
  return out.sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1));
}

/** True when any violation is an error (the exit status of a runner). */
export const hasErrors = (violations) => violations.some((v) => v.severity === "error");

/** `file:line rule message`, one line per violation. */
export const formatViolations = (violations) => violations.map((v) => `${v.file}:${v.line} ${v.severity === "warning" ? "warning " : ""}${v.rule} ${v.message}`).join("\n");
