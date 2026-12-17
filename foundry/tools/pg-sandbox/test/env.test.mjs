// Pure behaviour: the child environment, error lines, ids, the URL shape and how a leg is recorded. No cluster needed.
import assert from "node:assert/strict";
import test from "node:test";
import { EXIT, SandboxError, checkId, childEnv, describeError, legStatus, unavailable, urlFor } from "../lib.mjs";

const SANDBOX = { dir: "/tmp/foundry-pg/unit-abc123", port: 41234, url: urlFor("/tmp/foundry-pg/unit-abc123", 41234) };

test("[INV-pg-sandbox-1] the child environment drops every outer libpq variable and replaces FOUNDRY_PG_URL", () => {
  const remote = ["db", "example", "invalid"].join(".");
  const outer = {
    PATH: "/usr/bin",
    HOME: "/root",
    PGHOSTADDR: "192.0.2.10",
    PGSERVICE: "production",
    PGSERVICEFILE: "/etc/pg_service.conf",
    PGPASSWORD: ["not", "a", "real", "one"].join("-"),
    PGHOST: remote,
    PGOPTIONS: "-c search_path=live",
    PGSSLMODE: "require",
    FOUNDRY_PG_URL: `postgresql://app@${remote}/main`,
    FOUNDRY_PG_DIR: "/somewhere/else",
  };
  const env = childEnv(outer, SANDBOX);
  const pgKeys = Object.keys(env).filter((key) => key.startsWith("PG")).sort();
  assert.deepEqual(pgKeys, ["PGDATABASE", "PGHOST", "PGPORT", "PGUSER"]);
  assert.equal(env.PGHOST, SANDBOX.dir);
  assert.equal(env.PGPORT, "41234");
  assert.equal(env.PGUSER, "postgres");
  assert.equal(env.PGDATABASE, "postgres");
  assert.equal(env.FOUNDRY_PG_URL, SANDBOX.url);
  assert.equal(env.FOUNDRY_PG_DIR, SANDBOX.dir);
  assert.equal(env.PATH, "/usr/bin");
  assert.ok(!JSON.stringify(env).includes(remote), "no outer host survives anywhere in the environment");
  assert.equal(outer.PGSERVICE, "production", "the outer object is not modified");
});

test("the child environment requires the Postgres leg unless the caller chose a value", () => {
  assert.equal(childEnv({}, SANDBOX).FOUNDRY_REQUIRE_PG, "1");
  assert.equal(childEnv({ FOUNDRY_REQUIRE_PG: "0" }, SANDBOX).FOUNDRY_REQUIRE_PG, "0");
});

test("the URL carries socket directory, port, user and database, so it works with no PG* variable set", () => {
  assert.ok(SANDBOX.url.startsWith("postgresql://postgres@/postgres?"), "libpq's empty-host form: the socket directory is a parameter");
  const url = new URL(SANDBOX.url.replace("@/", "@placeholder/")); // WHATWG URL refuses an empty host; drivers do not
  assert.equal(url.protocol, "postgresql:");
  assert.equal(url.username, "postgres");
  assert.equal(url.password, "");
  assert.equal(url.pathname, "/postgres");
  assert.equal(url.searchParams.get("host"), SANDBOX.dir);
  assert.equal(url.searchParams.get("port"), "41234");
});

test("an error prints its code and cause on one line and a Fix: line, and nothing else", () => {
  const text = describeError(unavailable("the binaries are missing", "install them"));
  assert.equal(text, "FND-E060 Postgres sandbox unavailable: the binaries are missing.\nFix: install them\n");
  assert.match(describeError(new TypeError("boom")), /^FND-E060 .*\nFix: .+\n$/);
  assert.ok(!describeError(new TypeError("secret-ish detail")).includes("secret-ish"), "an unexpected error's message is not echoed");
});

test("[INV-pg-sandbox-3] a leg whose sandbox could not start is recorded verified-partial, never a pass", () => {
  assert.equal(legStatus(EXIT.environment), "verified-partial");
  assert.equal(legStatus(0), "pass");
  assert.equal(legStatus(1), "fail");
  assert.equal(legStatus(null), "fail");
  assert.equal(legStatus(137), "fail");
});

test("run ids are short path-safe names; anything else is a usage error", () => {
  assert.equal(checkId(undefined), "run");
  assert.equal(checkId("db-client"), "db-client");
  for (const bad of ["", "../x", "a/b", "UPPER", "-x", "a".repeat(41), "a b"]) {
    assert.throws(() => checkId(bad), (error) => error instanceof SandboxError && error.exit === EXIT.usage);
  }
});
