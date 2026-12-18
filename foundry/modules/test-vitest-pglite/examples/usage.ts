// The one usage snippet, type-checked and run as the offline smoke: a migrated PGlite test database, a world built
// through a service, a route called in-process with a cookie jar, and a clock the test owns. No network, no server.
import { callRoute, CookieJar, defineWorld, makeRand, ManualClock } from "../src/index";
import { createTestDb } from "../src/server";

export async function runUsage(): Promise<{ members: number; afterReset: number; cookie: string | undefined; firstDraw: number }> {
  const clock = new ManualClock("2026-03-01T09:00:00+05:30");
  const db = await createTestDb({ env: { APP_ENV: "test" }, setupSql: ["CREATE TABLE member (id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL)"] });
  try {
    const service = { addMember: async (name: string) => (await db.query<{ id: number }>("INSERT INTO member (name) VALUES ($1) RETURNING id", [name]))[0] };
    const world = defineWorld<typeof service>().with("member", (ctx) => ctx.deps.addMember(`member-${ctx.rand.int(1, 99)}`));
    await world.make({ deps: service, now: clock.now(), seed: "usage" });
    const [{ n } = { n: 0 }] = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM member");
    await db.reset();
    const [{ m } = { m: -1 }] = await db.query<{ m: number }>("SELECT count(*)::int AS m FROM member");
    const jar = new CookieJar({ now: clock.now });
    const login = (): Response => new Response(null, { status: 204, headers: { "set-cookie": "sid=s1; Path=/; Max-Age=60" } });
    await callRoute(login, { method: "POST", url: "/login", cookies: jar });
    return { members: n, afterReset: m, cookie: jar.get("sid"), firstDraw: makeRand("usage", "example").int(1, 6) };
  } finally {
    await db.close();
  }
}
