// Two with-pg runs at the same time: different ports and directories, and nothing one does is visible to the other.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { cleanEnv, needsPg, processesUsing, withPgAsync } from "./helpers.mjs";

const gate = needsPg();

// Each run creates a table named after its own tag, waits until both runs are up, then lists the tables it can see.
/** @param {string} tag */
const script = (tag) => [
  `psql -XAtq -v ON_ERROR_STOP=1 -c "create table seen_${tag} (n int); insert into seen_${tag} values (1)"`,
  "printf 'dir=%s port=%s\\n' \"$FOUNDRY_PG_DIR\" \"$PGPORT\"",
  "sleep 2",
  "psql -XAtc \"select string_agg(tablename, ',' order by tablename) from pg_tables where tablename like 'seen_%'\"",
].join(" && ");

test("[INV-pg-sandbox-7] two concurrent with-pg runs use different ports and directories and do not interfere", gate, async () => {
  const one = withPgAsync(["--id", "concurrent", "--", "sh", "-c", script("one")], cleanEnv());
  const two = withPgAsync(["--id", "concurrent", "--", "sh", "-c", script("two")], cleanEnv());
  const [a, b] = await Promise.all([one.done, two.done]);
  assert.equal(a.status, 0, a.stderr);
  assert.equal(b.status, 0, b.stderr);
  const field = (/** @type {string} */ out, /** @type {string} */ key) => new RegExp(`${key}=(\\S+)`).exec(out)?.[1] ?? "";
  assert.notEqual(field(a.stdout, "port"), field(b.stdout, "port"), "different ports");
  assert.notEqual(field(a.stdout, "dir"), field(b.stdout, "dir"), "different data directories");
  assert.match(a.stdout, /^seen_one$/m, "run one sees only its own table");
  assert.match(b.stdout, /^seen_two$/m, "run two sees only its own table");
  for (const out of [a.stdout, b.stdout]) {
    const dir = field(out, "dir");
    assert.equal(existsSync(dir), false);
    assert.deepEqual(processesUsing(dir), []);
  }
});
