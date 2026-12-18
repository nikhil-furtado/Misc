import { describe, expect, it } from "vitest";
import { callRoute, CookieJar, ManualClock } from "../src/index";

async function sessionRoute(req: Request): Promise<Response> {
  const url = new URL(req.url);
  if (url.pathname === "/login" && req.method === "POST") {
    const body = (await req.json()) as { name?: string };
    const res = Response.json({ ok: true, name: body.name ?? null });
    res.headers.append("set-cookie", "sid=abc123; Path=/; HttpOnly; Max-Age=60");
    res.headers.append("set-cookie", "admin=1; Path=/admin");
    return res;
  }
  if (url.pathname === "/logout") return new Response(null, { status: 303, headers: { location: "/", "set-cookie": "sid=; Path=/; Max-Age=0" } });
  return Response.json({ cookie: req.headers.get("cookie"), method: req.method, q: url.searchParams.get("q") });
}

describe("callRoute and CookieJar", () => {
  it("[INV-test-vitest-pglite-9] Set-Cookie lands in the jar and goes back on the next call; Max-Age=0 and expiry remove it", async () => {
    const clock = new ManualClock(0);
    const jar = new CookieJar({ now: clock.now });
    const login = await callRoute(sessionRoute, { method: "POST", url: "/login", body: { name: "ada" }, cookies: jar });
    expect(await login.json()).toEqual({ ok: true, name: "ada" });
    expect(jar.entries()).toEqual({ admin: "1", sid: "abc123" });
    const me = (await (await callRoute(sessionRoute, { url: "/me", cookies: jar })).json()) as { cookie: string };
    expect(me.cookie).toBe("sid=abc123");
    const admin = (await (await callRoute(sessionRoute, { url: "/admin/x", cookies: jar })).json()) as { cookie: string };
    expect(admin.cookie).toBe("admin=1; sid=abc123");
    const out = await callRoute(sessionRoute, { url: "/logout", cookies: jar });
    expect(out.status).toBe(303);
    expect(out.headers.get("location")).toBe("/");
    expect(jar.get("sid")).toBeUndefined();
    jar.set("short", "v", { maxAgeSeconds: 10 });
    clock.tick(9_000);
    expect(jar.get("short")).toBe("v");
    clock.tick(1_000);
    expect(jar.get("short")).toBeUndefined();
    expect(jar.header("/")).toBe("");
  });

  it("[INV-test-vitest-pglite-9] a cookie without Path gets the request's default path, and cookies are kept per name and path", async () => {
    const jar = new CookieJar({ now: () => 0 });
    const login = (): Response => new Response(null, { status: 204, headers: { "set-cookie": "sid=s1; HttpOnly" } });
    await callRoute(login, { method: "POST", url: "/api/auth/login", cookies: jar });
    expect([jar.header("/dashboard"), jar.header("/api/auth/me"), jar.header("/api/authx")]).toEqual(["", "sid=s1", ""]);
    const res = new Response(null);
    for (const line of ["pref=a; Path=/", "pref=b; Path=/admin", "top=1"]) res.headers.append("set-cookie", line);
    jar.absorb(res, "/x");
    expect([jar.header("/admin/users"), jar.header("/"), jar.get("pref"), jar.get("pref", "/")]).toEqual(["pref=b; pref=a; top=1", "pref=a; top=1", "b", "a"]);
    const drop = new Response(null, { headers: { "set-cookie": "pref=; Path=/admin; Max-Age=0" } });
    jar.absorb(drop, "/admin/x");
    expect(jar.header("/admin/users")).toBe("pref=a; top=1");
    expect(jar.entries()).toEqual({ pref: "a", sid: "s1", top: "1" });
  });

  it("reads an Expires attribute against the jar's clock", () => {
    const clock = new ManualClock("2026-01-01T00:00:00Z");
    const jar = new CookieJar({ now: clock.now });
    const res = new Response(null);
    res.headers.append("set-cookie", "a=1; Expires=Thu, 01 Jan 2026 00:01:00 GMT");
    res.headers.append("set-cookie", "gone=1; Expires=Wed, 31 Dec 2025 00:00:00 GMT");
    res.headers.append("set-cookie", "=novalue");
    jar.absorb(res);
    expect(jar.entries()).toEqual({ a: "1" });
    clock.tick(60_000);
    expect(jar.entries()).toEqual({});
    expect(() => jar.set("bad name", "x")).toThrow(/cookie name/);
  });

  it("sends JSON for objects, raw bodies as is, a cookie record once, and passes the route context and a wrapper", async () => {
    const echo = async (req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> =>
      Response.json({ type: req.headers.get("content-type"), body: await req.text(), id: (await ctx.params).id, cookie: req.headers.get("cookie"), tagged: req.headers.get("x-wrapped") });
    const res = await callRoute(echo, {
      method: "put",
      url: "https://example.test/items/9?q=1",
      body: { a: 1 },
      cookies: { theme: "dark", lang: "en" },
      context: { params: Promise.resolve({ id: "9" }) },
      wrap: (r) => {
        const h = new Headers(r.headers);
        h.set("x-wrapped", "yes");
        return new Request(r, { headers: h });
      },
    });
    expect(await res.json()).toEqual({ type: "application/json", body: '{"a":1}', id: "9", cookie: "theme=dark; lang=en", tagged: "yes" });
    const raw = await callRoute(echo, { method: "POST", body: "plain", headers: { "content-type": "text/plain" }, context: { params: Promise.resolve({ id: "1" }) } });
    expect(((await raw.json()) as { body: string }).body).toBe("plain");
    const q = (await (await callRoute(sessionRoute, { url: "/search?q=term" })).json()) as { q: string; method: string; cookie: unknown };
    expect(q).toEqual({ q: "term", method: "GET", cookie: null });
  });

  it("refuses a body on GET and a handler that returns no Response", async () => {
    await expect(callRoute(sessionRoute, { body: { a: 1 } })).rejects.toThrow(/GET request cannot carry a body/);
    await expect(callRoute((() => ({ status: 200 })) as unknown as () => Response)).rejects.toThrow(/did not return a Response/);
  });
});
