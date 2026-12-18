import test from "node:test";
import assert from "node:assert/strict";
import { SCHEMA_KINDS, compile, loadSchema, validateDocument } from "../src/index.mjs";
import { GRAMMARS, NAME_ALPHABET, anchoring } from "./grammars.mjs";
import { documents } from "./maximal.mjs";
import { fixture, mutate, readJson, TEST_DIR } from "./helpers.mjs";
import { join } from "node:path";

const esc = (n) => n.replace(/~/g, "~0").replace(/\//g, "~1");

/** Every pattern and every patternProperties key of a schema, by place: { "<kind>#<pointer>": source }. */
function patternLocations(kind) {
  const found = {};
  (function walk(node, ptr) {
    if (node === null || typeof node !== "object" || Array.isArray(node)) return;
    if (typeof node.pattern === "string") found[`${kind}${ptr}`] = node.pattern;
    for (const src of Object.keys(node.patternProperties ?? {})) found[`${kind}${ptr}::patternProperties/${esc(src)}`] = src;
    for (const k of ["$defs", "properties", "patternProperties"]) for (const [n, c] of Object.entries(node[k] ?? {})) walk(c, `${ptr}/${k}/${esc(n)}`);
    for (const k of ["items", "additionalProperties", "propertyNames", "contains", "not", "if", "then", "else"]) walk(node[k], `${ptr}/${k}`);
    for (const k of ["allOf", "anyOf", "oneOf"]) (node[k] ?? []).forEach((c, i) => walk(c, `${ptr}/${k}/${i}`));
  })(loadSchema(kind), "#");
  return found;
}

/** Strings one edit away from a seed (insert, replace or delete one character, anywhere), the seed included. */
function neighbours(seed, alphabet) {
  const chars = [...seed];
  const out = new Set([seed]);
  for (let i = 0; i <= chars.length; i++) {
    const head = chars.slice(0, i).join("");
    for (const c of alphabet) {
      out.add(head + c + chars.slice(i).join(""));
      if (i < chars.length) out.add(head + c + chars.slice(i + 1).join(""));
    }
    if (i < chars.length) out.add(head + chars.slice(i + 1).join(""));
  }
  return out;
}

/** Every string over the alphabet up to `depth` characters, and the neighbourhood of every valid seed. */
function candidates(grammar, { exhaustive }) {
  const alphabet = [...NAME_ALPHABET, ...(grammar.extra ?? [])];
  const out = new Set(grammar.seeds.flatMap((seed) => [...neighbours(seed, alphabet)]));
  if (exhaustive) {
    let level = [""];
    for (let n = 1; n <= 3; n++) { level = level.flatMap((s) => alphabet.map((c) => s + c)); level.forEach((s) => out.add(s)); }
    out.add("");
  }
  return [...out];
}

// Cases the finding named, spelled out: leading and trailing junk, a newline, upper case, a digit first, "..", "/".
const EXPLICIT_INVALID = {
  slug: ["", " a", "a ", "a\n", "\na", "a\nb", "a\u0000", "A", "Ab", "1a", "-a", "a/../../x", "../x", "a/b", "..", ".", "a\\b", "a:b", "a b", "a.b", "a_b", "aé"],
  "env-name": ["", "a", "a_B", "1A", "_A", "A-B", "A B", " A", "A ", "A\n", "\nA", "A\nB", "A.B", "A/../B", "A=1", "AÉ"],
  "db-prefix": ["", "_", "auth", "Auth_", "a__", "a_b_", "a_b", "1a_", "a-_", "a_\n", "\na_", "a_ ", " a_", "a/../x_", "a.b_", "a b_"],
  idref: ["", "a", "a@", "a@0", "a@01", "@1", "A@1", "a@1\n", "\na@1", "a@1 ", " a@1", "a@-1", "a@1.0", "a@@1", "a@1@1", "a/../x@1", "a b@1", "a@1/../x"],
  semver: ["", "1", "1.0", "1.0.0.0", "v1.0.0", "1.0.0\n", "\n1.0.0", " 1.0.0", "1.0.0 ", "1.0.0-", "1.0.0+build", "^1.0.0", "1.0.x", "a.b.c", "1..0", "1.0.0-a b", "1.0.0-a\n"],
  sha256: ["", "sha256:", "sha256:abc", `sha256:${"g".repeat(64)}`, `sha256:${"A".repeat(64)}`, `sha256:${"a".repeat(63)}`, `sha256:${"a".repeat(65)}`, "a".repeat(64), ` sha256:${"a".repeat(64)}`, `sha256:${"a".repeat(64)}\n`, `sha256:${"a".repeat(64)} `, `md5:${"a".repeat(64)}`, `SHA256:${"a".repeat(64)}`],
};

// One row per identifier field the finding names (and its siblings): where it lives, which grammar it follows.
const ROWS = [
  ["module", "id", "slug", (d, v) => { d.id = v; }, "/id"],
  ["module", "version", "semver", (d, v) => { d.version = v; }, "/version"],
  ["module", "requires[]", "idref", (d, v) => { d.requires = [v]; }, "/requires/0"],
  ["module", "optional[]", "idref", (d, v) => { d.optional = [v]; }, "/optional/0"],
  ["module", "env[].name", "env-name", (d, v) => { d.env[0].name = v; }, "/env/0/name"],
  ["module", "uses_env[]", "env-name", (d, v) => { d.uses_env = [v]; }, "/uses_env/0"],
  ["module", "db.prefix", "db-prefix", (d, v) => { d.db.prefix = v; }, "/db/prefix"],
  ["module", "lessons[].id", "lesson-id", (d, v) => { d.lessons[0].id = v; }, "/lessons/0/id"],
  ["theme", "id", "slug", (d, v) => { d.id = v; }, "/id"],
  ["template", "id", "slug", (d, v) => { d.id = v; }, "/id"],
  ["template", "version", "semver", (d, v) => { d.version = v; }, "/version"],
  ["template", "extends", "slug", (d, v) => { d.extends = v; }, "/extends"],
  ["template", "placeholders[]", "identifier-underscore", (d, v) => { d.placeholders = [v]; }, "/placeholders/0"],
  ["template", "compose.when[].option", "option-ref", (d, v) => { d.compose.when[0].option = v; }, "/compose/when/0/option"],
  ["recipe", "id", "slug", (d, v) => { d.id = v; }, "/id"],
  ["recipe", "compose.add_command", "add-command", (d, v) => { d.compose.add_command = v; }, "/compose/add_command"],
  ["lock", "foundry.kit", "semver", (d, v) => { d.foundry.kit = v; }, "/foundry/kit"],
  ["lock", "template.id", "slug", (d, v) => { d.template.id = v; }, "/template/id"],
  ["lock", "template.version", "semver", (d, v) => { d.template.version = v; }, "/template/version"],
  ["lock", "modules.<id>.version", "semver", (d, v) => { d.modules["auth-sessions"].version = v; }, "/modules/auth-sessions/version"],
  ["lock", "modules.<id>.added_by", "slug", (d, v) => { d.modules["auth-sessions"].added_by = v; }, "/modules/auth-sessions/added_by"],
  ["lock", "modules.<id>.files.<path>", "sha256", (d, v) => { d.modules["auth-sessions"].files["src/index.ts"] = v; }, "/modules/auth-sessions/files/src~1index.ts"],
  ["lock", "detached[]", "slug", (d, v) => { d.detached = [v]; }, "/detached/0"],
  ["lock", "pins_hash", "sha256", (d, v) => { d.pins_hash = v; }, "/pins_hash"],
  ["lock", "themes.<id>.pack", "slug", (d, v) => { d.themes["calm-blue"].pack = v; }, "/themes/calm-blue/pack"],
  ["lock", "themes.<id>.sha256", "sha256", (d, v) => { d.themes["calm-blue"].sha256 = v; }, "/themes/calm-blue/sha256"],
  ["lock", "template_files.<path>.sha256", "sha256", (d, v) => { d.template_files["src/app/layout.tsx"].sha256 = v; }, "/template_files/src~1app~1layout.tsx/sha256"],
  ["lock", "generated.<path>", "sha256", (d, v) => { d.generated["src/foundry/_generated/env.ts"] = v; }, "/generated/src~1foundry~1_generated~1env.ts"],
  ["registry", "kit", "semver", (d, v) => { d.kit = v; }, "/kit"],
  ["registry", "modules.<id>.id", "slug", (d, v) => { d.modules["core-errors"].id = v; }, "/modules/core-errors/id"],
  ["registry", "modules.<id>.version", "semver", (d, v) => { d.modules["core-errors"].version = v; }, "/modules/core-errors/version"],
  ["registry", "modules.<id>.area", "area", (d, v) => { d.modules["core-errors"].area = v; }, "/modules/core-errors/area"],
  ["registry", "modules.<id>.content_hash", "sha256", (d, v) => { d.modules["core-errors"].content_hash = v; }, "/modules/core-errors/content_hash"],
  ["registry", "modules.<id>.db_prefix", "db-prefix", (d, v) => { d.modules["auth-sessions"].db_prefix = v; }, "/modules/auth-sessions/db_prefix"],
  ["registry", "modules.<id>.requires[]", "idref", (d, v) => { d.modules["auth-sessions"].requires = [v]; }, "/modules/auth-sessions/requires/0"],
  ["registry", "modules.<id>.env[]", "env-name", (d, v) => { d.modules["auth-sessions"].env = [v]; }, "/modules/auth-sessions/env/0"],
];

test("[INV-foundry-schemas-32] every identifier pattern is a known, anchored grammar and agrees with an independent oracle", () => {
  // 1. The inventory: every pattern of every schema, by place, is the grammar the golden list says it is.
  const actual = {};
  for (const kind of SCHEMA_KINDS) {
    for (const [place, source] of Object.entries(patternLocations(kind))) {
      assert.ok(Object.hasOwn(GRAMMARS, source), `${place} has a pattern with no grammar in test/grammars.mjs: ${JSON.stringify(source)}`);
      actual[place] = GRAMMARS[source].name;
    }
  }
  const golden = readJson(join(TEST_DIR, "fixtures", "pattern-locations.json"));
  assert.deepEqual(Object.keys(actual).sort().filter((k) => !Object.hasOwn(golden, k)), [], "patterns at places the golden list does not know");
  assert.deepEqual(Object.keys(golden).sort().filter((k) => !Object.hasOwn(actual, k)), [], "places that lost their pattern");
  assert.deepEqual(Object.entries(actual).filter(([k, name]) => golden[k] !== name), [], "places that changed grammar");
  assert.ok(Object.keys(actual).length >= 110, `only ${Object.keys(actual).length} pattern places`);
  const used = new Set(Object.values(actual));
  assert.deepEqual(Object.values(GRAMMARS).map((g) => g.name).filter((n) => !used.has(n)), [], "grammars no schema uses");

  // 2. Every pattern is anchored at both ends and is not an alternation that escapes the anchors, unless it is open on purpose.
  assert.deepEqual(anchoring("^a|b$"), { start: true, end: true, alternation: true });
  assert.deepEqual(anchoring("^(a|b)$"), { start: true, end: true, alternation: false });
  assert.deepEqual(anchoring("^[|]\\|$"), { start: true, end: true, alternation: false });
  assert.deepEqual(anchoring("^a\\$"), { start: true, end: false, alternation: false });
  assert.deepEqual(anchoring("a$"), { start: false, end: true, alternation: false });
  for (const [source, grammar] of Object.entries(GRAMMARS)) {
    const a = anchoring(source);
    if (grammar.open === "both") continue;
    assert.ok(a.start, `${grammar.name} is not anchored at the start`);
    assert.ok(a.end || grammar.open === "end", `${grammar.name} is not anchored at the end`);
    assert.ok(!a.alternation, `${grammar.name} has a top-level alternation that escapes its anchors`);
  }

  // 3. Each grammar with an oracle agrees with it on every candidate (exhaustive short strings and every one-edit neighbour
  //    of each valid seed), so a dropped anchor, a widened class or a lost character is a visible disagreement.
  let compared = 0;
  for (const [source, grammar] of Object.entries(GRAMMARS)) {
    if (grammar.oracle === undefined) { assert.ok(typeof grammar.pinnedBy === "string", `${grammar.name} needs an oracle or a pinning test`); continue; }
    const check = compile({ type: "string", pattern: source });
    for (const seed of grammar.seeds) assert.ok(grammar.oracle(seed) && check(seed).valid, `${grammar.name}: seed ${JSON.stringify(seed)}`);
    let accepted = 0;
    for (const s of candidates(grammar, { exhaustive: true })) {
      const expected = grammar.oracle(s);
      assert.equal(check(s).valid, expected, `${grammar.name}: ${JSON.stringify(s)} should be ${expected ? "accepted" : "rejected"}`);
      if (expected) accepted++;
      compared++;
    }
    assert.ok(accepted >= grammar.seeds.length, `${grammar.name}: too few accepted candidates (${accepted})`);
  }
  assert.ok(compared > 100000, `only ${compared} comparisons`);

  // 4. In place: the named identifier fields of real documents follow their grammar, at every one-edit neighbour of a seed.
  const byName = Object.fromEntries(Object.values(GRAMMARS).map((g) => [g.name, g]));
  const seen = new Set();
  for (const [kind, label, name, put, path] of ROWS) {
    const grammar = byName[name];
    const base = documents[kind].at(-1);
    const verdict = (value) => validateDocument(kind, mutate(base, (d) => put(d, value))).errors.some((e) => e.keyword === "pattern" && e.path === path);
    for (const value of EXPLICIT_INVALID[name] ?? []) {
      assert.equal(grammar.oracle(value), false, `${name}: ${JSON.stringify(value)} is listed as invalid`);
      assert.equal(verdict(value), true, `${kind} ${label}: ${JSON.stringify(value)} must be rejected`);
    }
    for (const value of candidates(grammar, { exhaustive: false })) {
      assert.equal(verdict(value), !grammar.oracle(value), `${kind} ${label}: ${JSON.stringify(value)} should be ${grammar.oracle(value) ? "accepted" : "rejected"}`);
    }
    for (const seed of grammar.seeds) assert.equal(verdict(seed), false, `${kind} ${label}: seed ${JSON.stringify(seed)}`);
    seen.add(`${kind} ${label}`);
  }
  assert.equal(seen.size, ROWS.length, "every row is distinct");
  // A manifest, theme, template or recipe id that would escape its directory or become a selector is refused outright.
  for (const kind of ["module", "theme", "template", "recipe"]) {
    for (const id of ["a/../../x", "../x", "a/b", "..", "a\\b", "a b", "a;b", "a{b}", "a\"b", "a>b", "a.b", "a\nb", "A"]) {
      assert.equal(validateDocument(kind, mutate(fixture(kind, kind === "module" ? "auth-sessions.json" : kind === "theme" ? "fixture-plain.theme.json" : kind === "template" ? "saas-dashboard.json" : "add-inbound-webhook.json"), (d) => { d.id = id; })).valid, false, `${kind} id ${JSON.stringify(id)}`);
    }
  }
});
