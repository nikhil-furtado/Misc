// The grammar of every pattern in the contract schemas, written down a second time, independently of the schemas.
// A grammar is keyed by the exact pattern source. A schema whose pattern text differs from every key here fails
// test/identifiers.test.mjs, so a changed, loosened or unanchored pattern cannot go unnoticed and a new pattern needs a
// grammar (and therefore a positive and negative case) before it ships. `oracle` is an implementation that does not use
// regular expressions; `pinnedBy` names the test that pins the behaviour of the patterns that are too large to enumerate.
const lower = (c) => c >= "a" && c <= "z";
const upper = (c) => c >= "A" && c <= "Z";
const digit = (c) => c >= "0" && c <= "9";
const hex = (c) => digit(c) || (c >= "a" && c <= "f");
const all = (s, ok) => [...s].every(ok);
const digits = (s) => s.length > 0 && all(s, digit);
const slug = (s) => s.length > 0 && lower(s[0]) && all(s.slice(1), (c) => lower(c) || digit(c) || c === "-");
const slugLoose = (s) => s.length > 0 && (lower(s[0]) || digit(s[0])) && all(s.slice(1), (c) => lower(c) || digit(c) || c === "-");
const identUnderscore = (s) => s.length > 0 && lower(s[0]) && all(s.slice(1), (c) => lower(c) || digit(c) || c === "_");
const numberPart = (s) => s === "0" || (s.length > 0 && s[0] >= "1" && s[0] <= "9" && all(s.slice(1), digit));
const afterDash = (pre, first) => pre.length > 0 && first(pre[0]) && all(pre.slice(1), (c) => lower(c) || upper(c) || digit(c) || c === "." || c === "-");

/** The core is everything before the first dash; what follows it is the pre-release part, which may itself hold dashes. */
function semver(s) {
  const i = s.indexOf("-");
  const core = (i < 0 ? s : s.slice(0, i)).split(".");
  const pre = i < 0 ? null : s.slice(i + 1);
  return core.length === 3 && core.every(digits) && (pre === null || (pre.length > 0 && all(pre, (c) => lower(c) || upper(c) || digit(c) || c === "." || c === "-")));
}

function pip(s) {
  let r = s;
  const bang = r.indexOf("!");
  if (bang >= 0) { if (!digits(r.slice(0, bang))) return false; r = r.slice(bang + 1); }
  const post = r.indexOf(".post");
  if (post >= 0) { if (!digits(r.slice(post + 5))) return false; r = r.slice(0, post); }
  const letter = [...r].findIndex(lower);
  if (letter >= 0) {
    const pre = r.slice(letter);
    const n = pre.startsWith("rc") ? pre.slice(2) : pre[0] === "a" || pre[0] === "b" ? pre.slice(1) : "";
    if (!digits(n)) return false;
    r = r.slice(0, letter);
  }
  return r.split(".").every(digits);
}

function npmName(s) {
  const part = (n) => n.length > 0 && (lower(n[0]) || digit(n[0])) && all(n.slice(1), (c) => lower(c) || digit(c) || ".-_~".includes(c));
  if (!s.startsWith("@")) return part(s);
  const slash = s.indexOf("/");
  return slash > 0 && part(s.slice(1, slash)) && part(s.slice(slash + 1));
}

export const NAME_ALPHABET = ["a", "z", "A", "Z", "0", "1", "9", "-", "_", ".", "/", " ", "\n", "@", ":", "é", "‮"];

/** Every pattern of the contract: { name, oracle | pinnedBy, seeds (valid strings), extra (more alphabet), open }. */
export const GRAMMARS = {
  "^[a-z][a-z0-9-]*$": { name: "slug", oracle: slug, seeds: ["a", "a1-b", "z9"] },
  "^[a-z0-9][a-z0-9-]*$": { name: "slug-or-digit-first", oracle: slugLoose, seeds: ["a", "1", "9a-b"] },
  "^[a-z0-9]+(-[a-z0-9]+)*$": { name: "kebab", oracle: (s) => s.split("-").every((p) => p.length > 0 && all(p, (c) => lower(c) || digit(c))), seeds: ["a", "a-b", "1-2-c"] },
  "^[a-z][a-z0-9-]*@[1-9][0-9]*$": {
    name: "idref", seeds: ["a@1", "a-b@12", "z9@90"],
    oracle: (s) => { const p = s.split("@"); return p.length === 2 && slug(p[0]) && p[1].length > 0 && p[1][0] >= "1" && p[1][0] <= "9" && all(p[1].slice(1), digit); },
  },
  "^[a-z][a-z0-9-]*(\\.[a-z][a-z0-9-]*)+$": { name: "capability", oracle: (s) => { const p = s.split("."); return p.length >= 2 && p.every(slug); }, seeds: ["a.b", "a-b.c1.d"] },
  "^[A-Z][A-Z0-9_]*$": { name: "env-name", oracle: (s) => s.length > 0 && upper(s[0]) && all(s.slice(1), (c) => upper(c) || digit(c) || c === "_"), seeds: ["A", "A_B1", "Z9_"] },
  "^[a-z][a-z0-9]*_$": { name: "db-prefix", oracle: (s) => s.length >= 2 && s.endsWith("_") && lower(s[0]) && all(s.slice(1, -1), (c) => lower(c) || digit(c)), seeds: ["a_", "auth_", "a1b2_"] },
  "^[a-z][a-z0-9]*$": { name: "area", oracle: (s) => s.length > 0 && lower(s[0]) && all(s.slice(1), (c) => lower(c) || digit(c)), seeds: ["a", "core", "a1"] },
  "^\\d+\\.\\d+\\.\\d+(-[0-9A-Za-z.-]+)?$": { name: "semver", oracle: semver, seeds: ["0.1.0", "10.20.30", "1.2.3-rc.1", "1.2.3-a-b"], extra: ["x", "!"] },
  "^sha256:[0-9a-f]{64}$": { name: "sha256", oracle: (s) => s.startsWith("sha256:") && s.length === 71 && all(s.slice(7), hex), seeds: [`sha256:${"0123456789abcdef".repeat(4)}`], extra: ["f", "g", "F"] },
  "^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)(-[0-9A-Za-z][0-9A-Za-z.-]*)?$": {
    name: "npm-version", seeds: ["0.0.0", "10.20.30", "1.2.3-rc.1", "1.2.3-0"], extra: ["x", "!"],
    oracle: (s) => {
      const i = s.indexOf("-");
      const core = (i < 0 ? s : s.slice(0, i)).split(".");
      return core.length === 3 && core.every(numberPart) && (i < 0 || afterDash(s.slice(i + 1), (c) => lower(c) || upper(c) || digit(c)));
    },
  },
  "^(?:[0-9]+!)?[0-9]+(?:\\.[0-9]+)*(?:(?:a|b|rc)[0-9]+)?(?:\\.post[0-9]+)?$": { name: "pip-version", oracle: pip, seeds: ["1", "1.2.3", "1!2.0", "1.0rc1", "1.0.post2", "1!2.0b3.post4"], extra: ["!", "a", "b", "r", "c", "p", "o", "s", "t"] },
  "^(?:@[a-z0-9][a-z0-9._~-]*/)?[a-z0-9][a-z0-9._~-]*$": { name: "npm-package", oracle: npmName, seeds: ["a", "@a/b", "a.b_c~d-e", "@a1/b2"], extra: ["~"] },
  "^[a-z][a-z0-9_]*$": { name: "identifier-underscore", oracle: identUnderscore, seeds: ["a", "a_b1", "z9_"] },
  "^INV-[a-z0-9-]+-[0-9]+$": {
    name: "lesson-id", seeds: ["INV-a-1", "INV-a-b-12", "INV-1-0"], extra: ["I", "N", "V"],
    oracle: (s) => { if (!s.startsWith("INV-")) return false; const r = s.slice(4); const i = r.lastIndexOf("-"); return i > 0 && all(r.slice(0, i), (c) => lower(c) || digit(c) || c === "-") && digits(r.slice(i + 1)); },
  },
  "^[a-z][a-z0-9:-]*$": { name: "script-name", oracle: (s) => s.length > 0 && lower(s[0]) && all(s.slice(1), (c) => lower(c) || digit(c) || c === ":" || c === "-"), seeds: ["a", "db:migrate", "a-b:c"] },
  "^foundry add [a-z][a-z0-9 -]*$": { name: "add-command", oracle: (s) => s.startsWith("foundry add ") && slugSpace(s.slice(12)), seeds: ["foundry add a", "foundry add a b-c d1"], extra: ["f"] },
  "^modules/[a-z][a-z0-9-]*$": { name: "module-path", oracle: (s) => s.startsWith("modules/") && slug(s.slice(8)), seeds: ["modules/a", "modules/core-errors"], extra: ["m"] },
  "^templates/[a-z][a-z0-9-]*$": { name: "template-path", oracle: (s) => s.startsWith("templates/") && slug(s.slice(10)), seeds: ["templates/a", "templates/saas-app"], extra: ["t"] },
  "^recipes/[a-z][a-z0-9-]*(/[a-z][a-z0-9-]*)?$": { name: "recipe-path", oracle: (s) => { if (!s.startsWith("recipes/")) return false; const p = s.slice(8).split("/"); return p.length <= 2 && p.every(slug); }, seeds: ["recipes/a", "recipes/a/b-c"], extra: ["r"] },
  "^[a-z][a-z0-9-]*=[a-z0-9][a-z0-9-]*$": { name: "option-ref", oracle: (s) => { const p = s.split("="); return p.length === 2 && slug(p[0]) && slugLoose(p[1]); }, seeds: ["a=b", "profile=ops", "a-1=2-c"], extra: ["="] },
  "^(?:-?[0-9]+|display-l|display-xl)$": { name: "type-scale-key", oracle: (s) => s === "display-l" || s === "display-xl" || digits(s.startsWith("-") ? s.slice(1) : s), seeds: ["0", "-1", "12", "display-l", "display-xl"], extra: ["d", "l", "x"] },
  "^@fontsource(-variable)?/[a-z0-9][a-z0-9-]*$": {
    name: "fontsource", seeds: ["@fontsource/a", "@fontsource-variable/inter", "@fontsource/a-1"], extra: ["f"],
    oracle: (s) => { const m = ["@fontsource-variable/", "@fontsource/"].find((p) => s.startsWith(p)); return m !== undefined && slugLoose(s.slice(m.length)); },
  },
  "^x-": { name: "extension-key", oracle: (s) => s.startsWith("x-"), seeds: ["x-a", "x-"], extra: ["x"], open: "end" },
  // Too large to enumerate: each is pinned by an exhaustive character-set test of its own.
  "^(?!/)(?![A-Za-z]:)(?![\\s\\S]*//)(?![\\s\\S]*/$)(?![\\s\\S]*(?:^|/)[. ]+(?:/|$))[^\\\\\\u0000-\\u001f\\u007f-\\u009f\\u2028\\u2029]+$": { name: "rel-path", pinnedBy: "INV-foundry-schemas-9, INV-foundry-schemas-24" },
  "^(?:\\.|(?!/)(?![\\s\\S]*//)(?![\\s\\S]*/$)(?![\\s\\S]*(?:^|/)[. ]+(?:/|$))[A-Za-z0-9_./-]+)$": { name: "dest-path", pinnedBy: "INV-foundry-schemas-29" },
  "^(?:/|(?![\\s\\S]*//)(?![\\s\\S]*/$)(?![\\s\\S]*/\\.+(?:/|$))/[A-Za-z0-9_./:*@()\\[\\]-]+)$": { name: "route-path", pinnedBy: "INV-foundry-schemas-25" },
  "^(?!/)(?![\\s\\S]*\\.\\.)(?![\\s\\S]*//)(?!\\./)(?![\\s\\S]*/\\./)[A-Za-z0-9_./-]+\\.(ts|tsx|mjs|js|css|json|py|dart)$": { name: "export-path", pinnedBy: "INV-foundry-schemas-10" },
  "^node (?![\\s\\S]*\\.\\.)(?![\\s\\S]*//)(?![\\s\\S]*/\\./)bin/[A-Za-z0-9_./-]+\\.mjs( [A-Za-z0-9_./=:@, -]*)?$": { name: "script-command", pinnedBy: "INV-foundry-schemas-23" },
  "^(?!/)(?![^:]*//)(?![^:]*/::)(?![^:]*(?:^|/)[. ]+(?:/|::))[^:\\\\\\u0000-\\u001f\\u007f-\\u009f\\u2028\\u2029]+::\\[INV-[a-z0-9-]+-[0-9]+\\] .+$": { name: "lesson-test", pinnedBy: "INV-foundry-schemas-24" },
  "^(?:#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|(?:rgb|rgba|hsl|hsla|oklch)\\([-+0-9.%a-z ,/]{3,80}\\))$": { name: "colour-value", pinnedBy: "INV-foundry-schemas-8" },
  "^[A-Za-z0-9 .,%()/+*_#-]{1,120}$": { name: "css-value", pinnedBy: "INV-foundry-schemas-26" },
  "[uU][rR][lL]\\s*\\(|/\\*|\\*/": { name: "css-forbidden-token", pinnedBy: "INV-foundry-schemas-26", open: "both" },
  "^[A-Za-z0-9][A-Za-z0-9 ._-]{0,60}$": { name: "font-family", pinnedBy: "INV-foundry-schemas-27" },
};

function slugSpace(s) {
  return s.length > 0 && lower(s[0]) && all(s.slice(1), (c) => lower(c) || digit(c) || c === " " || c === "-");
}

/** Where a regular expression source is open on purpose: a prefix test, or a search for a forbidden token. */
export function anchoring(source) {
  const start = source.startsWith("^");
  const end = source.endsWith("$") && !source.endsWith("\\$");
  let depth = 0;
  let inClass = false;
  let alternation = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === "\\") { i++; continue; }
    if (inClass) { if (c === "]") inClass = false; continue; }
    if (c === "[") inClass = true;
    else if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (c === "|" && depth === 0) alternation = true;
  }
  return { start, end, alternation };
}
