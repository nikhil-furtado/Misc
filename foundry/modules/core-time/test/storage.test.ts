import { describe, expect, it } from "vitest";
import { jsonStore } from "../src/index";

class MemoryStorage {
  readonly data = new Map<string, string>();
  quota = Number.POSITIVE_INFINITY;
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (value.length > this.quota) throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

const defaults = { density: "comfortable", pinned: [] as string[] };
type Prefs = typeof defaults;
const isPrefs = (v: unknown): v is Prefs =>
  typeof v === "object" && v !== null && typeof (v as Prefs).density === "string" && Array.isArray((v as Prefs).pinned);

describe("jsonStore", () => {
  it("[INV-core-time-11] corrupt JSON, a wrong shape, a throwing or missing storage and a full quota all give the defaults", () => {
    const storage = new MemoryStorage();
    const prefs = jsonStore(storage, "prefs", defaults, isPrefs);
    expect(prefs.read()).toEqual(defaults);
    storage.data.set("prefs", "{not json");
    expect(prefs.read()).toEqual(defaults);
    storage.data.set("prefs", JSON.stringify({ density: 3 }));
    expect(prefs.read()).toEqual(defaults);
    storage.data.set("prefs", "null");
    expect(prefs.read()).toEqual(defaults);
    storage.quota = 5;
    expect(prefs.write({ density: "compact", pinned: ["a"] })).toBe(false);
    expect(prefs.read()).toEqual(defaults);
    const blocked = {
      getItem: (): string | null => { throw new DOMException("denied", "SecurityError"); },
      setItem: (): void => { throw new DOMException("denied", "SecurityError"); },
      removeItem: (): void => { throw new DOMException("denied", "SecurityError"); },
    };
    const b = jsonStore(blocked, "prefs", defaults, isPrefs);
    expect(b.read()).toEqual(defaults);
    expect(b.write(defaults)).toBe(false);
    expect(() => b.clear()).not.toThrow();
    for (const none of [null, undefined]) {
      const s = jsonStore(none, "prefs", defaults);
      expect(s.read()).toEqual(defaults);
      expect(s.write(defaults)).toBe(false);
      expect(() => s.clear()).not.toThrow();
    }
  });

  it("stores and reads back a value, clears it, and hands out fresh copies of the defaults", () => {
    const storage = new MemoryStorage();
    const prefs = jsonStore(storage, "prefs", defaults, isPrefs);
    expect(prefs.write({ density: "compact", pinned: ["x"] })).toBe(true);
    expect(prefs.read()).toEqual({ density: "compact", pinned: ["x"] });
    prefs.clear();
    const first = prefs.read();
    first.pinned.push("mutated");
    expect(prefs.read()).toEqual(defaults);
    expect(defaults.pinned).toEqual([]);
    const cyclic: Record<string, unknown> = {};
    cyclic["self"] = cyclic;
    expect(jsonStore(storage, "c", { a: 1 }).write(cyclic as unknown as { a: number })).toBe(false);
    expect(() => jsonStore(storage, "u", undefined)).toThrow(TypeError);
    expect(jsonStore(storage, "n", 0).read()).toBe(0);
  });
});
