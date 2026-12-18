// The database contract on the engine DB_MODE selects: PGlite by default; under
//   node tools/pg-sandbox/with-pg.mjs -- sh -c 'DB_MODE=postgres npx vitest run <this file>'
// the very same file runs against a real Postgres 16.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb, installNetworkGuard, networkGuardInstalled, readTestEnv, takeBlockedAttempts, testDbMode, uninstallNetworkGuard } from "../src/server";
import { count, MIGRATIONS, runDbContract } from "./db-contract";

const te = readTestEnv();
runDbContract(testDbMode(), te.pgUrl);

// Credential-shaped values are assembled at run time; none is written in the file.
const pw = ["pw", String(Date.now() % 89), "y".repeat(9)].join("_");
const TEST = { APP_ENV: "test" };

describe("test database refusals", () => {
  it("[INV-test-vitest-pglite-1] never opens in production, never falls back to PGlite when postgres is asked for, and refuses a PGlite folder not named for tests", async () => {
    await expect(createTestDb({ env: { APP_ENV: "production" } })).rejects.toThrow(/refused/);
    await expect(createTestDb({ env: { APP_ENV: "test", DB_MODE: "postgres" } })).rejects.toThrow(/needs FOUNDRY_PG_URL/);
    await expect(createTestDb({ env: { APP_ENV: "test", DB_MODE: "mysql" } })).rejects.toThrow(/DB_MODE/);
    for (const dataDir of ["/srv/app/pgdata", "/srv/app/test/../pgdata", "/srv/test/pgdata", "test/.."]) {
      await expect(createTestDb({ dataDir, env: TEST })).rejects.toThrow(/does not say test/);
    }
  });

  it("[INV-test-vitest-pglite-14] DATABASE_URL is never read: not in the pglite mode, and the postgres mode still needs FOUNDRY_PG_URL", async () => {
    const devUrl = ["postgres://app:", pw, "@192.0.2.50:5432/app_dev"].join("");
    const db = await createTestDb({ env: { ...TEST, DATABASE_URL: devUrl } });
    try {
      expect([db.mode, await db.tables()]).toEqual(["pglite", []]);
    } finally {
      await db.close();
    }
    await expect(createTestDb({ env: { ...TEST, DB_MODE: "postgres", DATABASE_URL: devUrl } })).rejects.toThrow(/needs FOUNDRY_PG_URL/);
    expect(readTestEnv({ DATABASE_URL: devUrl }).pgUrl).toBeUndefined();
  });

  describe("postgres mode, before any connection", () => {
    let hadGuard = false;
    beforeEach(() => {
      hadGuard = networkGuardInstalled();
      installNetworkGuard(); // a refusal that failed open becomes a fast guard error, never a packet
    });
    afterEach(() => {
      takeBlockedAttempts();
      if (!hadGuard) uninstallNetworkGuard();
      vi.unstubAllEnvs();
    });

    it("[INV-test-vitest-pglite-15] refuses a remote server and every URL spelling the driver could read another way", async () => {
      vi.stubEnv("PGHOST", "192.0.2.24"); // the driver's fall-back for a URL without a host
      const cases: [string, RegExp][] = [
        [`postgres://app:${pw}@192.0.2.21:5432/app_test`, /not this machine/],
        [`postgres://app:${pw}@192.0.2.22:5432/app_test?host=`, /not this machine/],
        [`postgres://app:${pw}@/app_test?host=/tmp/sock&host=192.0.2.22`, /host twice/],
        [`postgres://localhost#@192.0.2.23:5432/app_test`, /'#'/],
        [`postgres:///app_test`, /names no host/],
        [`postgres://app:${pw}@:5432/app_test`, /names no host/],
        [`postgres://app:${pw}@localhost/x?dbname=a_test&dbname=b`, /dbname twice/],
        [`postgres://app@localhost/x?port=5432&port=5433`, /port twice/],
      ];
      for (const [url, why] of cases) {
        const err = await createTestDb({ mode: "postgres", url, env: TEST }).then(
          () => new Error("opened"),
          (e: unknown) => e as Error,
        );
        expect(err.message).toMatch(why);
        expect(err.message).not.toContain(pw);
      }
      expect(takeBlockedAttempts()).toEqual([]);
      const allowed = createTestDb({ mode: "postgres", url: "postgres://app@192.0.2.25:5432/app_test", env: { ...TEST, FOUNDRY_PG_ALLOW_REMOTE: "shared CI server" } });
      await expect(allowed).rejects.toThrow(/network guard/); // a reason passes the harness; the guard still holds
    });
  });

  it("[INV-test-vitest-pglite-7] reset empties the public tables only, whatever the search_path, and refuses after close", async () => {
    const db = await createTestDb({ migrations: MIGRATIONS, env: TEST, setupSql: ["CREATE SCHEMA side; CREATE TABLE side.org (id int); INSERT INTO side.org VALUES (1)"] });
    try {
      await db.query("INSERT INTO org (name) VALUES ($1)", ["one"]);
      await db.exec("SET search_path TO side");
      await db.reset();
      expect(await count(db, "org")).toBe(1); // side.org, through the search_path
      await db.exec("SET search_path TO public");
      expect(await count(db, "org")).toBe(0);
    } finally {
      await db.close();
    }
    await expect(db.reset()).rejects.toThrow(/closed/);
  });

  it("a failing migration closes the database and rethrows", async () => {
    await expect(createTestDb({ env: TEST, setupSql: ["CREATE TABLE broken ("] })).rejects.toThrow();
    await expect(createTestDb({ env: TEST, migrations: [MIGRATIONS + "/0001_init.sql"] })).rejects.toThrow(/not a folder/);
  });
});
