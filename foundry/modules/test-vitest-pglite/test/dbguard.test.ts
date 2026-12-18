import { describe, expect, it } from "vitest";
import { assertTestDatabase, isLocalHost, looksLikeTestName, parsePgUrl, truncationOrder } from "../src/index";

const DEV = { APP_ENV: "test" };
// Credential-shaped values are assembled at run time; none is written in the file.
const pw = ["pw", String(Date.now() % 97), "x".repeat(10)].join("-");
const url = (host: string, db: string, extra = ""): string => `postgres://app:${pw}@${host}/${db}${extra}`;

describe("database guards", () => {
  it("[INV-test-vitest-pglite-1] refuses to reset a database not named like a test one, a remote server, or anything in production, and never echoes the URL", () => {
    expect(() => assertTestDatabase({ url: url("localhost:5432", "app_test") }, { env: DEV })).not.toThrow();
    expect(() => assertTestDatabase({ url: url("127.0.0.1", "test-db") }, { env: DEV })).not.toThrow();
    const refusals: [string, RegExp][] = [
      [url("localhost", "app"), /does not say test/],
      [url("localhost", "latest"), /does not say test/],
      [url("localhost", "contest_results"), /does not say test/],
      [url("localhost", "appdev", "?application_name=test"), /does not say test/],
      [url("db.internal.example", "app_test"), /not this machine/],
      [url("test.example", "app_test"), /not this machine/],
      [url("api.localhost", "app_test"), /not this machine/], // *.localhost goes to DNS like any other name
      [url("192.0.2.31:5432", "app_test", "?host="), /not this machine/], // an empty host= is absent, as in the driver
      [url("localhost", "app_test", "?host=/tmp/sock&host=192.0.2.32"), /host twice/],
      [url("localhost", "app_test", "?dbname=app_test&dbname=app"), /dbname twice/],
      [url("localhost", "app_test", "?user=a&user=b"), /user twice/],
      [`postgres://localhost#@192.0.2.33:5432/app_test`, /'#'/],
      [`postgres:///app_test`, /names no host/],
      [url("localhost", "app_test", "?port=0"), /not a port number/],
    ];
    for (const [u, why] of refusals) {
      let message = "";
      try {
        assertTestDatabase({ url: u }, { env: DEV });
      } catch (e) {
        message = (e as Error).message;
      }
      expect(message).toMatch(why);
      expect(message).not.toContain(pw);
      expect(message).not.toContain("postgres://");
    }
    expect(() => assertTestDatabase({ url: url("db.internal.example", "app_test") }, { env: DEV, allowRemote: "shared CI database" })).not.toThrow();
    for (const env of [{ APP_ENV: "production" }, { APP_ENV: "staging" }, { NODE_ENV: "production" }]) {
      expect(() => assertTestDatabase({ url: url("localhost", "app_test") }, { env })).toThrow(/refused/);
    }
  });

  it("[INV-test-vitest-pglite-1] a PGlite folder's own name must say test, after . and .. are applied; memory is always a test database", () => {
    for (const ok of [undefined, "memory://", ".data/test-pglite", "/srv/app/app_test/", "./x/../test-db", "../../app-tests"]) {
      expect(() => assertTestDatabase(ok === undefined ? {} : { dataDir: ok }, { env: DEV })).not.toThrow();
    }
    for (const no of [".data/pglite", "/srv/latest/db", "/srv/app/test/../pgdata", "/srv/test/pgdata", "tests/data", "test/..", "..", ""]) {
      expect(() => assertTestDatabase({ dataDir: no }, { env: DEV })).toThrow(/does not say test/);
    }
  });

  it("looksLikeTestName wants test as a whole word", () => {
    for (const ok of ["test", "tests", "app_test", "test_app", "app-test-1", "App_TEST", "a.test.b"]) expect(looksLikeTestName(ok)).toBe(true);
    for (const no of ["", "latest", "contest", "attestation", "testing", "app", "protest_db"]) expect(looksLikeTestName(no)).toBe(false);
  });

  it("parsePgUrl reads hosts, socket directories, ports, user and database the way the drivers do", () => {
    expect(parsePgUrl("postgresql://postgres@/postgres?host=/tmp/foundry-pg/x&port=5433")).toEqual({ hosts: ["/tmp/foundry-pg/x"], ports: [5433], database: "postgres", user: "postgres" });
    expect(parsePgUrl(url("localhost:5432", "app_test"))).toEqual({ hosts: ["localhost"], ports: [5432], database: "app_test", user: "app" });
    expect(parsePgUrl("postgres://[::1]:5433,127.0.0.1:6432/db?user=u")).toEqual({ hosts: ["::1", "127.0.0.1"], ports: [5433, 6432], database: "db", user: "u" });
    expect(parsePgUrl("postgres://a,b/db?port=7000,7001").ports).toEqual([7000, 7001]);
    expect(parsePgUrl("postgres://h:1/d%20b?dbname=other").database).toBe("other");
    expect(parsePgUrl("postgres://h/x?host=").hosts).toEqual(["h"]);
    expect(parsePgUrl("postgres://h")).toEqual({ hosts: ["h"], ports: [5432], database: "", user: "" });
    expect(() => parsePgUrl("mysql://h/db")).toThrow(/not a postgres/);
    expect(() => parsePgUrl(" postgres://h/db")).toThrow(/not a postgres/);
    expect(() => parsePgUrl("postgres://a,b/db?port=1,2,3")).toThrow(/ports do not match/);
    expect(() => parsePgUrl("postgres://h/db?%zz")).not.toThrow();
  });

  it("isLocalHost accepts loopback and sockets only", () => {
    for (const ok of ["localhost", "LOCALHOST", "127.0.0.1", "127.1.2.3", "::1", "[::1]", "0:0:0:0:0:0:0:1", "::ffff:127.0.0.1", "/run/postgresql"]) expect(isLocalHost(ok)).toBe(true);
    for (const no of ["", "api.localhost", "0.0.0.0", "10.0.0.1", "192.0.2.1", "localhost.example", "127.0.0.256", "example.invalid", "::ffff:10.0.0.1"]) expect(isLocalHost(no)).toBe(false);
  });

  it("[INV-test-vitest-pglite-8] truncationOrder puts referencing tables first, is input-order independent, and puts cycles last", () => {
    const fks = [
      { child: "member", parent: "org" },
      { child: "note", parent: "member" },
      { child: "note", parent: "org" },
      { child: "org", parent: "org" },
      { child: "audit", parent: "outside" },
    ];
    const tables = ["org", "note", "member", "audit", "plan"];
    expect(truncationOrder(tables, fks)).toEqual(["audit", "note", "plan", "member", "org"]);
    expect(truncationOrder([...tables].reverse(), [...fks].reverse())).toEqual(["audit", "note", "plan", "member", "org"]);
    const cyc = truncationOrder(["a", "b", "c", "leaf"], [{ child: "a", parent: "b" }, { child: "b", parent: "a" }, { child: "leaf", parent: "a" }, { child: "a", parent: "c" }]);
    expect(cyc).toEqual(["leaf", "a", "b", "c"]);
    expect(truncationOrder([], fks)).toEqual([]);
  });
});
