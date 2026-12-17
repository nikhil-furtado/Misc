import test from "node:test";
import assert from "node:assert/strict";
import { addMembers, mergePackage, removeMembers } from "../src/package-merge.mjs";
import { BEGIN, END, spliceBlock } from "../src/claude-block.mjs";
import { describe } from "../../cli/src/index.mjs";

const code = (fn) => { try { fn(); return null; } catch (err) { return describe(err).code; } };

test("[INV-foundry-cli-apply-1] spliceBlock replaces only the text between the markers", () => {
  const above = "# My app\n\nUser notes above, with a stray <!-- comment --> and trailing spaces   \n\n";
  const below = "\n\nUser notes below.\nLast line without newline";
  const text = `${above}${BEGIN}\nold body\nmore old body\n${END}${below}`;
  const next = spliceBlock(text, "new body");
  assert.equal(next, `${above}${BEGIN}\nnew body\n${END}${below}`);
  assert.equal(spliceBlock(next, "new body"), next, "idempotent");
  const crlf = `top\r\n${BEGIN}\r\nold\r\n${END}\r\nbottom\r\n`;
  assert.equal(spliceBlock(crlf, "a\nb"), `top\r\n${BEGIN}\r\na\r\nb\r\n${END}\r\nbottom\r\n`);
});

test("spliceBlock appends a block to a file without markers and refuses broken markers", () => {
  assert.equal(spliceBlock("# Notes\n", "body"), `# Notes\n\n${BEGIN}\nbody\n${END}\n`);
  assert.equal(spliceBlock("# Notes", "body"), `# Notes\n\n${BEGIN}\nbody\n${END}\n`);
  assert.equal(spliceBlock("", "body"), `${BEGIN}\nbody\n${END}\n`);
  for (const bad of [`${END}\n${BEGIN}\n`, `${BEGIN}\n`, `${BEGIN}\n${END}\n${BEGIN}\n${END}\n`]) assert.equal(code(() => spliceBlock(bad, "x")), "FND-E024");
});

test("addMembers keeps indentation style, line endings, inline arrays and key order", () => {
  const four = '{\n    "name": "a",\n    "files": ["x",  "y"],\n    "scripts": {\n        "dev": "next dev"\n    },\n    "z": 1\n}\n';
  assert.equal(addMembers(four, "scripts", [["lint", "eslint ."]]), '{\n    "name": "a",\n    "files": ["x",  "y"],\n    "scripts": {\n        "dev": "next dev",\n        "lint": "eslint ."\n    },\n    "z": 1\n}\n');
  assert.equal(addMembers(four, "dependencies", [["zod", "1.0.0"]]), '{\n    "name": "a",\n    "files": ["x",  "y"],\n    "scripts": {\n        "dev": "next dev"\n    },\n    "z": 1,\n    "dependencies": {\n        "zod": "1.0.0"\n    }\n}\n');
  const tabs = '{\r\n\t"scripts": {}\r\n}';
  assert.equal(addMembers(tabs, "scripts", [["a", "b"]]), '{\r\n\t"scripts": {\r\n\t\t"a": "b"\r\n\t}\r\n}');
  const tricky = '{\n  "description": "has } and \\" and { inside",\n  "scripts": {\n    "x": "echo \\"}\\""\n  }\n}\n';
  const out = addMembers(tricky, "scripts", [["y", "z"]]);
  assert.deepEqual(JSON.parse(out), { description: 'has } and " and { inside', scripts: { x: 'echo "}"', y: "z" } });
});

test("removeMembers deletes one member and leaves every other byte", () => {
  const text = '{\n  "scripts": {\n    "a": "1",\n    "b": "2",\n    "c": "3"\n  },\n  "x": true\n}\n';
  assert.equal(removeMembers(text, "scripts", ["b"]), '{\n  "scripts": {\n    "a": "1",\n    "c": "3"\n  },\n  "x": true\n}\n');
  assert.equal(removeMembers(text, "scripts", ["a"]), '{\n  "scripts": {\n    "b": "2",\n    "c": "3"\n  },\n  "x": true\n}\n');
  assert.equal(removeMembers(text, "scripts", ["c"]), '{\n  "scripts": {\n    "a": "1",\n    "b": "2"\n  },\n  "x": true\n}\n');
  assert.equal(removeMembers('{"scripts": {"a": "1"}}', "scripts", ["a"]), '{"scripts": {}}');
  assert.equal(removeMembers(text, "scripts", ["missing"]), text);
});

test("[INV-foundry-cli-apply-6] mergePackage never overwrites a script or a different package version", () => {
  const text = '{\n  "scripts": { "db": "mine" },\n  "dependencies": { "zod": "1.0.0" }\n}\n';
  assert.equal(code(() => mergePackage(text, { scripts: { db: { command: "theirs", owner: "module m" } } })), "FND-E025");
  assert.equal(code(() => mergePackage(text, { dependencies: { zod: "2.0.0" } })), "FND-E072");
  const same = mergePackage(text, { dependencies: { zod: "1.0.0" } });
  assert.equal(same.text, text);
  assert.equal(code(() => mergePackage('{"scripts": []}', { scripts: { a: { command: "b", owner: "m" } } })), "FND-E090");
  assert.equal(code(() => mergePackage("[1]", {})), "FND-E090");
});
