import test from "node:test";
import assert from "node:assert/strict";
import { SCHEMA_KINDS, loadSchema, validateDocument } from "../src/index.mjs";
import { TEST_DIR, assertValid, readJson } from "./helpers.mjs";
import { join } from "node:path";
import { documents } from "./maximal.mjs";
import { diffLedger, inventory, ledger, negations, reached, rejectedFor, replaceAt } from "./walk.mjs";

// Constraints that no fixture can break directly, with the reason and where they are pinned instead.
const EXEMPT = {
  theme: { "#/$defs/role::enum": "a key schema reached only through propertyNames; compared with color.required below" },
  lock: {
    "#/$defs/relPath::pattern": "a key schema reached only through propertyNames; pinned by INV-foundry-schemas-9 and INV-foundry-schemas-32",
    "#/$defs/relPath::type": "a key schema reached only through propertyNames",
  },
};

test("[INV-foundry-schemas-33] every constraint of every contract schema rejects its violation wherever a fixture reaches it", () => {
  let attacked = 0;
  const golden = readJson(join(TEST_DIR, "fixtures", "constraint-ledger.json"));
  assert.deepEqual(Object.keys(golden), SCHEMA_KINDS, "the ledger covers every schema");
  for (const kind of SCHEMA_KINDS) {
    const schema = loadSchema(kind);
    // The ledger records every constraint with its value. A constraint that is deleted, loosened or tightened (or one
    // added without a test) changes it; the break checks below then prove that each recorded constraint bites.
    const changes = diffLedger(ledger(schema), golden[kind]);
    assert.deepEqual(changes, { added: [], removed: [], changed: [] }, `${kind}: the schema no longer matches test/fixtures/constraint-ledger.json`);
    const done = new Set();
    assert.ok(documents[kind].length >= 1, kind);
    for (const doc of documents[kind]) {
      assertValid(kind, doc);
      for (const entry of reached(schema, doc)) {
        for (const neg of negations(entry, schema)) {
          const mutated = replaceAt(doc, entry.keys, neg.replaceWith);
          const { valid, hit, errors } = rejectedFor(entry, neg, mutated, schema, (d) => validateDocument(kind, d));
          assert.ok(hit && valid === false, `${kind} ${entry.ptr}::${neg.keyword} at ${entry.path || "/"}: ${valid ? "the break is still valid" : JSON.stringify(errors.slice(0, 3))}`);
          done.add(`${entry.ptr}::${neg.keyword}`);
          attacked++;
        }
      }
    }
    const exempt = EXEMPT[kind] ?? {};
    const all = inventory(schema);
    assert.deepEqual(all.filter((i) => !done.has(i) && !Object.hasOwn(exempt, i)), [], `${kind}: constraints that no fixture document reaches (extend test/maximal.mjs)`);
    for (const key of Object.keys(exempt)) assert.ok(all.includes(key) && !done.has(key), `${kind}: exemption ${key} is stale`);
  }
  assert.ok(attacked > 4000, `only ${attacked} constraint breaks were attempted`);
  // The theme role enum is the list of roles every colour must define.
  const theme = loadSchema("theme");
  assert.deepEqual([...theme.$defs.role.enum].sort(), [...theme.properties.color.required].sort());
  assert.equal(new Set(theme.$defs.role.enum).size, theme.$defs.role.enum.length);
});
