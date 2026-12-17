// The PII scanner: personal data in files (e-mail, phone, local paths, national ids, cards) and committed data
// stores (database files, dumps, CSV with personal columns). Values are assembled at test time.
import test from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { csvShape, scanPii } from "../pii.mjs";
import { has, tree, drop, withTree } from "./helpers.mjs";

const scan = (files) => withTree(files, (root) => scanPii(root).findings);
const csv = (header, n) => `${header}\n${Array.from({ length: n }, (_, i) => `row${i},value${i},x${i}`).join("\n")}\n`;

test("[INV-guard-scanners-12] a committed database file or dump, and a CSV of personal columns with more than three rows, fail", async () => {
  const files = {
    "data/app.sqlite": "x", "data/app.sqlite3": "x", "data/old.db": "x", "data/backup.dump": "x", "data/legacy.mdb": "x",
    "db/schema.sql": "-- PostgreSQL database dump\nCREATE TABLE t (id int);\n",
    "seed/members.csv": csv("email,name,plan", 4),
    "seed/phones.csv": csv("id,Mobile Number,plan", 10),
    "seed/people.tsv": csv("first_name\tcity\tplan", 5).replaceAll(",", "\t"),
  };
  const found = await scan(files);
  for (const f of ["data/app.sqlite", "data/app.sqlite3", "data/old.db", "data/backup.dump", "data/legacy.mdb", "db/schema.sql"]) assert.ok(has(found, "pii.data-file", f), `${f} is a data file`);
  for (const f of ["seed/members.csv", "seed/phones.csv", "seed/people.tsv"]) assert.ok(has(found, "pii.csv-columns", f), `${f} has personal columns`);
  const ok = await scan({
    "seed/few.csv": csv("email,name,plan", 3),
    "seed/header-only.csv": "email,name,plan\n",
    "seed/prices.csv": csv("sku,price,stock", 50),
    "seed/names.csv": csv("id,filename,plan", 9),
    "db/schema.sql": "-- migration 0001\nCREATE TABLE t (id int);\n",
    "data/seed.json": "[]\n",
  });
  assert.deepEqual(ok, []);
});

test("a SQLite file is recognised by its magic bytes even under another name", async () => {
  const root = tree({ "src/a.ts": "export const a = 1;\n" });
  try {
    writeFileSync(join(root, "assets-store.bin"), Buffer.concat([Buffer.from("SQLite format 3\0", "latin1"), Buffer.alloc(100)]));
    assert.deepEqual(scanPii(root).findings.map((f) => [f.rule, f.file]), [["pii.data-file", "assets-store.bin"]]);
  } finally { drop(root); }
});

test("csvShape counts data records, honours quotes, and tolerates a missing final newline", () => {
  assert.deepEqual(csvShape("a,b\n1,2\n3,4"), { cols: ["a", "b"], records: 2 });
  assert.deepEqual(csvShape('name,note\n"x, y","multi\nline"\n\n  \n'), { cols: ["name", "note"], records: 1 });
  assert.deepEqual(csvShape("a;b;c\n1;2;3\n"), { cols: ["a", "b", "c"], records: 1 });
  assert.deepEqual(csvShape(""), { cols: [""], records: 0 });
  assert.deepEqual(csvShape("Members export\n# generated\n\nemail,name\na,b\nc,d\n"), { cols: ["email", "name"], records: 2 }, "a title or comment row does not hide the header");
  assert.deepEqual(csvShape("one\ntwo\nthree\nfour\nfive\nsix,seven\n"), { cols: ["one"], records: 5 }, "the header is looked for in the first five lines only");
});

test("a CSV whose header follows a title row, and a SQL file inserting more than three rows into personal columns, fail", async () => {
  const rows = (n) => Array.from({ length: n }, (_, i) => `(${i}, 'u${i}', 'basic')`).join(", ");
  const found = await scan({
    "seed/export.csv": `Members export\n${csv("email,name,plan", 4)}`,
    "db/people.sql": `INSERT INTO members (id, email, plan) VALUES ${rows(4)};\n`,
    "db/each.sql": Array.from({ length: 4 }, (_, i) => `INSERT INTO "people" ("Full Name") VALUES ('p${i}');`).join("\n"),
    "db/few.sql": `INSERT INTO members (id, email, plan) VALUES ${rows(3)};\n`,
    "db/roles.sql": `INSERT INTO roles (id, label, plan) VALUES ${rows(9)};\n`,
  });
  assert.deepEqual(found.map((f) => [f.rule, f.file]), [["pii.csv-columns", "db/each.sql"], ["pii.csv-columns", "db/people.sql"], ["pii.csv-columns", "seed/export.csv"]]);
});

test("an e-mail, phone, card, IBAN and Indian id are reported; reserved domains and placeholders are not", async () => {
  const email = ["priya.sharma", "@", "gmail", ".com"].join("");
  const phone = ["+91 ", "91234", " 56780"].join("");
  const card = ["4539", "1488", "0343", "6467"].join(" ");
  const iban = ["GB82", "WEST", "1234", "5698", "7654", "32"].join("");
  const pan = ["ABCP", "E1234", "F"].join("");
  const found = await scan({
    "src/a.ts": [`const e = "${email}";`, `const p = "${phone}";`, `const c = "${card}";`, `const i = "${iban}";`, `const n = "${pan}";`].join("\n"),
    "src/clean.ts": ["const e = 'user@example.com';", "const f = 'noreply@localhost';", "const x = 'build 1234567890123';"].join("\n"),
  });
  const rulesAt = (f) => found.filter((x) => x.file === f).map((x) => [x.rule, x.line]);
  assert.deepEqual(rulesAt("src/a.ts"), [["pii.email", 1], ["pii.phone", 2], ["pii.card-number", 3], ["pii.iban", 4], ["pii.pan", 5]]);
  assert.deepEqual(rulesAt("src/clean.ts"), []);
  const stripeTest = ["4242", "4242", "4242", "4242"].join(" ");
  assert.deepEqual(await scan({ "tests/pay.test.ts": `const c = "${stripeTest}";\n` }), [], "a documented test card is allowed in test files");
  assert.deepEqual((await scan({ "src/pay.ts": `const c = "${stripeTest}";\n` })).map((f) => f.rule), ["pii.card-number"], "and a finding anywhere else");
});

test("a path into a personal home directory is reported, generic users and placeholders are not", async () => {
  const personal = `/${"home"}/${["jane", "doe"].join("")}/project`;
  const found = await scan({ "src/a.ts": `const p = "${personal}";\nconst q = "/home/user/project";\nconst r = "/Users/<you>/x";\n` });
  assert.deepEqual(found.map((f) => [f.rule, f.line]), [["pii.local-path", 1]]);
});

test("US social security and employer numbers and a bank account number are found next to their words only", async () => {
  const ssn = ["512", "48", "2391"].join("-");
  const ein = ["54", "2391047"].join("-");
  const acct = ["50100", "2391047"].join("");
  const text = [`const ssn = "${ssn}";`, `const ref = "${ssn}";`, `const ein = "${ein}";`, `const order = "${ein}";`, `const bankAccount = "${acct}";`, `const orderId = "${acct}";`, `const ssn2 = "${["000", "48", "2391"].join("-")}"; // ssn`].join("\n");
  const found = await withTree({ "src/p.ts": `${text}\n` }, (root) => scanPii(root).findings);
  assert.deepEqual(found.map((f) => [f.rule, f.line]), [["pii.us-ssn", 1], ["pii.us-ein", 3], ["pii.bank-account", 5]]);
});

test("[INV-guard-scanners-32] SQL rows count per statement in one forward pass: a statement ends at its ';' or the next INSERT, and a 1 MB file without ';' scans fast", async () => {
  const tuples = (n) => Array.from({ length: n }, (_, i) => `(${i})`).join(", ");
  const rows = (files) => scan(files).then((found) => found.filter((f) => f.rule === "pii.csv-columns").map((f) => f.file));
  // No semicolons: the rows of the lookup table that follows are not rows of the personal one.
  const files = {
    "db/a.sql": `insert into people (email) values (1)\ninsert into lookup (id) values ${tuples(6)}\n`,
    "db/b.sql": `insert into lookup (id) values ${tuples(6)}\ninsert into people (email) values (1)\n`,
    "db/c.sql": `insert into people (email) values ${tuples(2)}\ninsert into lookup (id) values (1);\ninsert into people (phone) values ${tuples(2)}\n`,
    "db/d.sql": `insert into people (email) values ${tuples(3)}; select 1 from x where a in ((1), (2));\n`,
  };
  assert.deepEqual(await rows(files), ["db/c.sql"], "2 + 2 personal rows are over three; another table's rows never count");
  // Linear: a megabyte of one-row statements with no ';', and one statement with a megabyte of rows.
  for (const text of ["insert into t (email) values (1)\n".repeat(31_000), `insert into t (email) values ${tuples(150_000)}\n`, "insert into t (id) values (1)\n".repeat(34_000)]) {
    const t0 = performance.now();
    await rows({ "db/big.sql": text });
    assert.ok(performance.now() - t0 < 2000, `${Math.round(performance.now() - t0)} ms`);
  }
});
