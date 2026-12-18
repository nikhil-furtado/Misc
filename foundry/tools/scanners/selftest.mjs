// A scanner must prove it finds what it guards: every rule of every built-in pattern file carries a fixture it
// flags and a clean fixture it ignores, and this module runs them. Fixtures are written as arrays of segments that
// are joined here, so no secret-shaped, personal or identifying string is ever committed whole.
import { fileInfo } from "./lib.mjs";
import { RULE_DEFS as SECRET_DEFS, secretsScanner } from "./secrets.mjs";
import { RULE_DEFS as PII_DEFS, piiScanner } from "./pii.mjs";
import { RULE_DEFS as BRAND_DEFS, brandScanner } from "./brand.mjs";
import { RULE_DEFS as FAILOPEN_DEFS, failopenScanner } from "./failopen.mjs";
import { RULE_DEFS as HYGIENE_DEFS, hygieneScanner } from "./copy-set.mjs";
import { PACK_NAMES, selfTestRules } from "./content-guard.mjs";

export const BUILTINS = [
  { name: "secrets", defs: SECRET_DEFS, scanner: secretsScanner },
  { name: "pii", defs: PII_DEFS, scanner: piiScanner },
  { name: "brand", defs: BRAND_DEFS, scanner: brandScanner },
  { name: "failopen", defs: FAILOPEN_DEFS, scanner: failopenScanner },
  { name: "copyset", defs: HYGIENE_DEFS, scanner: hygieneScanner },
];

export const join = (segments) => (Array.isArray(segments) ? segments.join("") : String(segments));

/** Findings of one rule on one fixture text. */
export function runFixture(builtin, def, text, file) {
  const terms = (def.selfTest.denylist ?? []).map((t) => ({ ...t, term: join(t.term) }));
  const opts = { root: ".", denylist: terms.length ? { version: 1, terms } : def.selfTest.requireDenylist ? null : false, copySet: true, requireDenylist: Boolean(def.selfTest.requireDenylist) };
  const state = builtin.scanner.prepare ? builtin.scanner.prepare(opts) : null;
  const found = builtin.scanner.scan({ info: fileInfo(file), text, head: def.selfTest.head ?? "", binary: false, size: text.length }, state, opts);
  return found.filter((f) => f.rule === def.id);
}

/** Returns the problems found; an empty list means every rule flags its fixtures and ignores its clean ones. */
export function selfTestAll(builtins = BUILTINS) {
  const problems = [];
  for (const b of builtins) {
    for (const def of b.defs) {
      const st = def.selfTest;
      if (!st || !Array.isArray(st.flag) || st.flag.length === 0 || !Array.isArray(st.clean)) { problems.push({ rule: def.id, problem: "needs flag and clean fixtures" }); continue; }
      if (st.external) continue;
      // `also` holds more fixture groups of the same rule in other file kinds (one definition per rule id).
      for (const g of [st, ...(st.also ?? [])]) {
        const file = g.file ?? "src/fixture.ts";
        for (const f of g.flag) if (runFixture(b, def, join(f), file).length === 0) problems.push({ rule: def.id, problem: "a flag fixture was not flagged" });
        for (const c of g.clean) if (runFixture(b, def, join(c), g.cleanFile ?? file).length > 0) problems.push({ rule: def.id, problem: "a clean fixture was flagged" });
      }
    }
  }
  problems.push(...selfTestRules({ packs: PACK_NAMES }));
  return problems;
}
