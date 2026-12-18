// The handle: driver choice, the globalThis cache, extensions and TLS options.
import { sql } from "drizzle-orm";
import type { Sql } from "postgres";
import { afterEach, describe, expect, it, vi } from "vitest";
import { checkExtensions, SSL_MODES, SUPPORTED_EXTENSIONS } from "../src/index";
import { closeDb, createDb, getDb, queryRows, sslOption } from "../src/server";

afterEach(async () => {
  await closeDb("reload");
  await closeDb("fail");
  await closeDb();
});

describe("client", () => {
  it("[INV-db-client-9] getDb keeps one handle per key on globalThis, across a module reload; a failed open is not cached", async () => {
    const opts = { env: { APP_ENV: "test" }, pgliteDir: "memory://", key: "reload" } as const;
    const first = getDb(opts);
    expect(getDb(opts)).toBe(first);
    const a = await first;
    vi.resetModules();
    const reloaded = await import("../src/client");
    const b = await reloaded.getDb(opts);
    expect(b).toBe(a);
    await reloaded.closeDb("reload");
    const c = await getDb(opts);
    expect(c).not.toBe(a);
    await expect(queryRows(c, sql`SELECT 1 AS one`)).resolves.toEqual([{ one: 1 }]);
    const bad = { env: { APP_ENV: "production" }, key: "fail" } as const;
    await expect(getDb(bad)).rejects.toThrow(/DATABASE_URL/);
    const good = await getDb({ env: { APP_ENV: "test" }, pgliteDir: "memory://", key: "fail" });
    expect(good.driver).toBe("pglite");
    const def = await getDb({ env: { APP_ENV: "test", PGLITE_DATA_DIR: "memory://" } });
    expect(def).not.toBe(good);
  });

  it("[INV-db-client-8] an extension PGlite cannot provide is refused before any connection opens", async () => {
    expect(SUPPORTED_EXTENSIONS).toContain("pg_trgm");
    expect(SUPPORTED_EXTENSIONS).not.toContain("vector");
    expect(() => checkExtensions(["pg_trgm", "vector"])).toThrow(/unsupported extension "vector".*Supported: btree_gin/);
    expect(checkExtensions(["pg_trgm", "pg_trgm", "citext"])).toEqual(["pg_trgm", "citext"]);
    const refusedPglite = createDb({ env: { APP_ENV: "test" }, pgliteDir: "memory://", extensions: ["postgis"] });
    await expect(refusedPglite).rejects.toThrow(RangeError);
    // An unreachable URL proves the refusal happens before connecting: a connection attempt would fail differently.
    const unreachable = ["postgres://u:p@", "127.0.0.1:1/none"].join("");
    await expect(createDb({ env: { APP_ENV: "test" }, url: unreachable, extensions: ["vector"] })).rejects.toThrow(/unsupported extension "vector"/);
  });

  it("the postgres driver needs a URL; auto picks postgres when one is set", async () => {
    await expect(createDb({ env: { APP_ENV: "test" }, driver: "postgres" })).rejects.toThrow(/DATABASE_URL is required for the postgres driver/);
    const lazy = await createDb({ env: { APP_ENV: "test", DATABASE_URL: ["postgres://u:p@", "127.0.0.1:1/none"].join("") } });
    try {
      expect(lazy.driver).toBe("postgres");
      // Prepared statements stay off unless asked for, so a transaction-mode pooler works.
      expect((lazy.raw as Sql).options.prepare).toBe(false);
      await expect(lazy.db.execute(sql`SELECT 1`)).rejects.toThrow();
    } finally {
      await lazy.close();
    }
    const direct = await createDb({ env: { APP_ENV: "test" }, url: ["postgresql://u:p@", "127.0.0.1:1/none"].join(""), prepare: true });
    expect((direct.raw as Sql).options.prepare).toBe(true);
    await direct.close();
  });

  it("[INV-db-client-28] a URL that is not postgres:// or postgresql:// is refused before connecting, naming DATABASE_URL and never the value", async () => {
    const marker = ["pw", "-", "marker", "-", "9q"].join("");
    for (const url of [`mysql://u:${marker}@127.0.0.1:1/db`, `http://u:${marker}@127.0.0.1:1/db`, `u:${marker}@127.0.0.1:1/db`]) {
      for (const opts of [{ env: { APP_ENV: "test", DATABASE_URL: url } }, { env: { APP_ENV: "test" }, url }]) {
        const err = await createDb(opts).then(
          () => null,
          (e: unknown) => e,
        );
        expect(err).toBeInstanceOf(Error);
        const text = `${String(err)} ${(err as Error).stack ?? ""} ${JSON.stringify(err)}`;
        expect(text).toMatch(/DATABASE_URL must be a postgres:\/\/ or postgresql:\/\/ URL/);
        expect(text).not.toContain(marker);
      }
    }
  });

  it("DATABASE_SSL maps to postgres-js TLS options; only require skips certificate checks, and unset defers to the URL", () => {
    expect(sslOption(undefined)).toBeUndefined();
    expect(sslOption("disable")).toBe(false);
    expect(sslOption("require")).toBe("require");
    expect(sslOption("verify-full")).toBe("verify-full");
    // Every DATABASE_SSL mode the env spec accepts maps to a defined postgres-js option.
    expect(SSL_MODES.map((m) => sslOption(m))).toEqual([false, "require", "verify-full"]);
  });
});
