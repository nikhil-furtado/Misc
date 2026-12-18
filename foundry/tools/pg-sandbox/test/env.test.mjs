// Pure behaviour: the child environment, error lines, ids, the URL shape and how a leg is recorded. No cluster needed.
import assert from "node:assert/strict";
import test from "node:test";
import { EXIT, SandboxError, checkId, childEnv, commandExit, describeError, legStatus, namesADatabase, reachesADatabase, unavailable, urlFor } from "../lib.mjs";

/** The variables with-pg itself sets to the sandbox URL. */
const URL_KEYS = ["FOUNDRY_PG_URL", "DATABASE_URL"];
const SANDBOX = { dir: "/tmp/foundry-pg/unit-abc123", port: 41234, url: urlFor("/tmp/foundry-pg/unit-abc123", 41234) };

test("[INV-pg-sandbox-1] the child environment drops every outer variable that names a database and points the rest at the sandbox", () => {
  const remote = ["db", "example", "invalid"].join(".");
  const elsewhere = `postgresql://app@${remote}/main`;
  const outer = {
    PATH: "/usr/bin",
    HOME: "/root",
    APP_URL: "http://localhost:3000",
    DATABASE_POOL_SIZE: "5",
    CACHE_URL: "redis://localhost:6379/0",
    NOTE: "host=docs only",
    WIKI_LINK: "see https://docs.invalid/postgres://not-a-prefix",
    DATABASE_URL: elsewhere,
    database_url: elsewhere,
    DATABASE_PUBLIC_URL: elsewhere,
    DATABASE_PRIVATE_URL: elsewhere,
    DATABASE_URI: elsewhere,
    SQLALCHEMY_DATABASE_URI: elsewhere,
    MY_CONN: `postgresql://app@${["db", "invalid"].join(".")}:5432/main`,
    DB_CONNECTION_STRING: `  POSTGRES://app@${remote}/main  `,
    NEON_URL: `postgres://app@${remote}/main?sslmode=require`,
    LEGACY_DSN: `host=${remote} port=5432 dbname=main user=app`,
    OTHER_DSN: `hostaddr=192.0.2.10 dbname=main`,
    ORDERS_DATABASE_URL: elsewhere,
    DATABASE_URL_UNPOOLED: elsewhere,
    POSTGRES_URL: elsewhere,
    POSTGRES_URL_NON_POOLING: elsewhere,
    POSTGRES_PRISMA_URL: elsewhere,
    POSTGRES_HOST: remote,
    DIRECT_URL: elsewhere,
    APP_DIRECT_URL: elsewhere,
    DB_URL: elsewhere,
    db_url: elsewhere,
    APP_DB_URL: elsewhere,
    POSTGRESQL_URL: elsewhere,
    postgresql_host: remote,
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
  assert.equal(env.DATABASE_URL, SANDBOX.url, "DATABASE_URL, the variable apps read, names the sandbox");
  const databaseKeys = Object.keys(env).filter((key) => /database_url|^postgres_|^postgresql_|direct_url|db_url/i.test(key)).sort();
  assert.deepEqual(databaseKeys, ["DATABASE_URL"]);
  assert.equal(env.PATH, "/usr/bin");
  assert.equal(env.APP_URL, "http://localhost:3000", "unrelated variables are kept");
  assert.equal(env.DATABASE_POOL_SIZE, "5");
  for (const key of ["DATABASE_PUBLIC_URL", "DATABASE_PRIVATE_URL", "DATABASE_URI", "SQLALCHEMY_DATABASE_URI", "MY_CONN", "DB_CONNECTION_STRING", "NEON_URL", "LEGACY_DSN", "OTHER_DSN"]) {
    assert.equal(env[key], undefined, `${key} is dropped`);
  }
  assert.equal(env.CACHE_URL, "redis://localhost:6379/0", "a value that is not a Postgres URL or conninfo is kept");
  assert.equal(env.NOTE, "host=docs only", "host= alone is not a conninfo");
  assert.equal(env.WIKI_LINK, outer.WIKI_LINK, "postgres:// only counts at the start of the value");
  const reaching = Object.entries(env).filter(([key, value]) => !URL_KEYS.includes(key) && reachesADatabase(value));
  assert.deepEqual(reaching, [], "no value but the sandbox's own reaches a database");
  assert.ok(!JSON.stringify(env).includes("db.invalid"), "no outer database host survives");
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

test("namesADatabase matches the database variables and nothing near them", () => {
  for (const key of ["PGHOST", "DATABASE_URL", "Database_Url", "X_DATABASE_URL", "DATABASE_URL_UNPOOLED", "POSTGRES_URL", "POSTGRES_PASSWORD", "DIRECT_URL", "DB_DIRECT_URL", "DB_URL", "db_url", "APP_DB_URL", "POSTGRESQL_URL", "postgresql_password", "DATABASE_PUBLIC_URL", "DATABASE_PRIVATE_URL", "database_replica_url", "DATABASE_URI", "SQLALCHEMY_DATABASE_URI"]) {
    assert.equal(namesADatabase(key), true, key);
  }
  for (const key of ["PATH", "APP_URL", "DATABASE_POOL_SIZE", "MY_DATABASE", "POSTGRESQL", "INDIRECT_URLS", "pghost", "DB_URLS", "MONGODB_URL", "HUB_URL"]) {
    assert.equal(namesADatabase(key), false, key);
  }
});

test("reachesADatabase judges the value: a Postgres URL or a libpq conninfo, in any case and with spaces around it", () => {
  const host = ["db", "invalid"].join(".");
  for (const value of [`postgresql://app@${host}/main`, `postgres://${host}`, `  PostgreSQL://app@${host}/main\n`, `host=${host} dbname=main`,
    `hostaddr=192.0.2.1 port=5432`, `user=app host = ${host} port = 5432`, `HOST=${host} DBNAME=main`]) {
    assert.equal(reachesADatabase(value), true, value);
  }
  for (const value of [undefined, "", "5", "redis://localhost:6379", "mysql://app@localhost/main", `host=${host}`, "dbname=main port=5432",
    "ghost=x dbname=y", `http://${host}/postgres://x`, "postgres:/missing-slash"]) {
    assert.equal(reachesADatabase(value), false, String(value));
  }
});

test("a finished command's exit code is passed through, except the 4 that with-pg reserves", () => {
  assert.deepEqual(commandExit({ code: 0, signalNumber: 0, cleaned: true }), { exit: 0, note: null });
  assert.deepEqual(commandExit({ code: 3, signalNumber: 0, cleaned: true }), { exit: 3, note: null });
  assert.deepEqual(commandExit({ code: null, signalNumber: 9, cleaned: true }), { exit: 137, note: null });
  for (const cleaned of [true, false]) {
    const four = commandExit({ code: EXIT.environment, signalNumber: 0, cleaned });
    assert.equal(four.exit, EXIT.failed);
    assert.equal(legStatus(four.exit), "fail");
    assert.match(four.note ?? "", /reserves for FND-E060/);
  }
  const unclean = commandExit({ code: 0, signalNumber: 0, cleaned: false });
  assert.equal(legStatus(unclean.exit), "fail", "a cluster that could not be removed is not verified-partial either");
  assert.equal(commandExit({ code: 2, signalNumber: 0, cleaned: false }).exit, 2);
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
