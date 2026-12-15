import test from "node:test";
import assert from "node:assert/strict";
import { loadCapabilities, loadSynonyms } from "../src/index.mjs";

const synonyms = loadSynonyms();
const caps = loadCapabilities();

test("synonym keys are sorted lowercase terms and every entry has the documented shape", () => {
  const keys = Object.keys(synonyms);
  assert.ok(keys.length >= 100, `entries: ${keys.length}`);
  assert.deepEqual(keys, [...keys].sort());
  for (const [term, entry] of Object.entries(synonyms)) {
    assert.match(term, /^[a-z0-9][a-z0-9 .+/-]*$/, term);
    assert.deepEqual(Object.keys(entry).sort(), ["capabilities", "expand"], term);
    assert.ok(entry.expand.length >= 1, `${term} expands to something`);
  }
});

test("expansions are lowercase, unique, non-empty and never repeat the term itself", () => {
  for (const [term, { expand }] of Object.entries(synonyms)) {
    assert.equal(new Set(expand).size, expand.length, `${term} has a duplicate expansion`);
    for (const word of expand) {
      assert.equal(word, word.trim().toLowerCase(), `${term}: "${word}" is not trimmed lowercase`);
      assert.ok(word.length > 0 && word !== term, `${term}: expansion "${word}"`);
    }
  }
});

test("every capability a synonym boosts is in the closed vocabulary", () => {
  for (const [term, { capabilities }] of Object.entries(synonyms)) {
    assert.equal(new Set(capabilities).size, capabilities.length, `${term} lists a capability twice`);
    for (const cap of capabilities) assert.ok(Object.hasOwn(caps, cap), `${term} boosts unknown capability ${cap}`);
  }
});

test("a term that boosts no capability still earns its place by expanding to at least two words", () => {
  for (const [term, { expand, capabilities }] of Object.entries(synonyms)) {
    if (capabilities.length === 0) assert.ok(expand.length >= 2, `${term}: no capability and fewer than two expansions`);
  }
});
