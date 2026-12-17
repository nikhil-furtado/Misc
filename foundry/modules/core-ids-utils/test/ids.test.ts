import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createIdSource, definePrefixes, deterministicId, deterministicUuid, newId, newPublicCode, parseId, type Id } from "../src/index";

/** A seeded byte filler (xorshift32), so runs are repeatable without Math.random. */
function seeded(seed: number): (bytes: Uint8Array) => void {
  let s = seed >>> 0 || 1;
  return (bytes) => {
    for (let i = 0; i < bytes.length; i++) {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      bytes[i] = (s >>> 0) & 0xff;
    }
  };
}

describe("prefixed ULIDs", () => {
  it("10k ids are unique and their string order is their creation order", () => {
    let t = Date.UTC(2026, 0, 1);
    const step = seeded(7);
    const b = new Uint8Array(1);
    const source = createIdSource({ now: () => t, random: seeded(11) });
    const ids: string[] = [];
    for (let i = 0; i < 10_000; i++) {
      step(b);
      t += (b[0] ?? 0) % 3; // often the same millisecond, sometimes one or two later
      ids.push(source.newId("usr"));
    }
    expect(new Set(ids).size).toBe(10_000);
    expect([...ids].sort()).toEqual(ids);
  });

  it("[INV-core-ids-utils-3] newId stays strictly increasing inside one millisecond and when the clock steps back", () => {
    let t = 1_700_000_000_000;
    const source = createIdSource({ now: () => t, random: seeded(3) });
    const a = source.newId("ord");
    const b = source.newId("ord");
    t -= 5_000; // clock stepped back five seconds (NTP correction)
    const c = source.newId("ord");
    t += 10_000;
    const d = source.newId("ord");
    expect(a < b && b < c && c < d).toBe(true);
    expect(parseId(c)?.ts.getTime()).toBe(1_700_000_000_000);
  });

  it("encodes the injected clock and round-trips the prefix through parseId", () => {
    const at = Date.UTC(2026, 6, 13, 3, 30, 0, 123);
    const id = createIdSource({ now: () => at }).newId("inv");
    expect(id).toMatch(/^inv_[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(parseId(id)).toEqual({ prefix: "inv", ts: new Date(at) });
    expect(parseId(id, "inv")?.prefix).toBe("inv");
    expect(parseId(id, "usr")).toBeNull();
    for (const bad of [undefined, 42, "inv", "inv_", "INV_01ARZ3NDEKTSV4RRFFQ69G5FAV", "inv_81ARZ3NDEKTSV4RRFFQ69G5FAV", "inv_01ARZ3NDEKTSV4RRFFQ69G5FAI"]) {
      expect(parseId(bad)).toBeNull();
    }
    const live = newId("usr");
    expect(Math.abs((parseId(live)?.ts.getTime() ?? 0) - Date.now())).toBeLessThan(60_000);
  });

  it("refuses bad prefixes and a clock a ULID cannot hold", () => {
    for (const p of ["", "u", "USR", "1ab", "user_x", "toolongprefix"]) expect(() => newId(p)).toThrow(RangeError);
    expect(() => createIdSource({ now: () => -1 }).newId("usr")).toThrow(RangeError);
    expect(() => createIdSource({ now: () => Number.NaN }).newId("usr")).toThrow(RangeError);
  });

  it("definePrefixes freezes the registry and refuses a duplicate or malformed prefix", () => {
    const P = definePrefixes({ user: "usr", invoice: "inv" });
    expect(Object.isFrozen(P)).toBe(true);
    expect(newId(P.user).startsWith("usr_")).toBe(true);
    expect(() => definePrefixes({ a: "usr", b: "usr" })).toThrow(/twice/);
    expect(() => definePrefixes({ a: "Bad" })).toThrow(RangeError);
  });

  it("types: Id<'usr'> is not assignable to Id<'inv'>", () => {
    const user: Id<"usr"> = newId("usr");
    // @ts-expect-error a user id is not an invoice id
    const invoice: Id<"inv"> = user;
    // @ts-expect-error a bare string is not an id
    const fromString: Id<"usr"> = String(user);
    expect([invoice, fromString].every((x) => typeof x === "string")).toBe(true);
  });
});

describe("public codes", () => {
  it("[INV-core-ids-utils-2] a public code carries no time: codes minted at one instant differ, and the clock never changes one", () => {
    const frozen = createIdSource({ now: () => 1_700_000_000_000 });
    const codes = Array.from({ length: 2000 }, () => frozen.newPublicCode());
    expect(new Set(codes).size).toBe(2000);
    expect(new Set(codes.map((c) => c.slice(0, 4))).size).toBeGreaterThan(500); // no shared time prefix
    let t = 0;
    const a = createIdSource({ now: () => (t += 86_400_000), random: seeded(5) });
    const b = createIdSource({ now: () => 1, random: seeded(5) });
    expect(a.newPublicCode(10)).toBe(b.newPublicCode(10));
  });

  it("uses the unambiguous alphabet and checks the length", () => {
    expect(newPublicCode()).toMatch(/^[0-9A-HJKMNP-TV-Z]{12}$/);
    expect(newPublicCode(20)).toHaveLength(20);
    expect(() => newPublicCode(5)).toThrow(RangeError);
    expect(() => newPublicCode(65)).toThrow(RangeError);
  });
});

describe("deterministic ids", () => {
  it("are byte-identical across runs (pinned values)", () => {
    expect(deterministicId("enr", "student", 412, 1)).toBe(deterministicId("enr", "student", 412, 1));
    expect(deterministicId("enr", "student", 412, 1)).toBe("enr_7QD4AFCS25K2Z52MSCENJ7CW24");
    expect(deterministicUuid("jobs.send", "order-17")).toBe("0a16fc61-d178-85ca-86ea-54d60049eb1d");
  });

  it("[INV-core-ids-utils-1] deterministic ids are SHA-256 of framed parts: shifted separators, types and 100k near-identical seeds never collide", () => {
    expect(deterministicId("key", "a b", "c")).not.toBe(deterministicId("key", "a", "b c"));
    expect(deterministicId("key", "a|s1:b")).not.toBe(deterministicId("key", "a", "b"));
    expect(deterministicId("key", 1)).not.toBe(deterministicId("key", "1"));
    expect(deterministicId("aaa", "x")).not.toBe(deterministicId("bbb", "x"));
    const seen = new Set<string>();
    for (let i = 0; i < 100_000; i++) seen.add(deterministicId("enr", `enrolment:${i >> 3}:${i & 7}`));
    expect(seen.size).toBe(100_000);
    const digest = createHash("sha256").update("key\u0000s1:x", "utf8").digest();
    expect(deterministicId("key", "x").slice(4, 5)).toBe("0123456789ABCDEFGHJKMNPQRSTVWXYZ".charAt((digest[0] ?? 0) % 8));
    expect(() => deterministicId("key")).toThrow(RangeError);
    // Text that UTF-8 cannot carry, and numbers that are not numbers, would collide or mean nothing: refused.
    for (const bad of ["\uD800", "a\uDC00", "\uDBFF\uDBFF"]) {
      expect(() => deterministicId("key", bad)).toThrow(RangeError);
      expect(() => deterministicUuid("ns", bad)).toThrow(RangeError);
    }
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) expect(() => deterministicId("key", bad)).toThrow(RangeError);
    expect(deterministicId("key", "\uFFFD")).toMatch(/^key_/);
    expect(deterministicId("key", "\uD83D\uDE00")).not.toBe(deterministicId("key", "\uFFFD\uFFFD"));
  });

  it("deterministicUuid is a well-formed version 8 uuid that differs per namespace", () => {
    const u = deterministicUuid("jobs.send", "order-17");
    expect(u).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(deterministicUuid("jobs.refund", "order-17")).not.toBe(u);
    expect(deterministicUuid("a b", "c")).not.toBe(deterministicUuid("a", "b c"));
    expect(() => deterministicUuid("", "x")).toThrow(RangeError);
  });
});
