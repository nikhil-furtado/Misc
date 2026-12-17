// A JSON value kept in browser storage that can never break a page: missing storage (server render), a throwing
// getItem (blocked storage), corrupt JSON, a value that fails the guard and a full quota all fall back to defaults.

/** The part of the Web Storage API this helper uses (localStorage and sessionStorage fit). */
interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** read() never throws and returns a fresh copy of the defaults; write() answers false instead of throwing. */
export function jsonStore<T>(
  storage: StorageLike | null | undefined,
  key: string,
  defaults: T,
  guard: (value: unknown) => value is T = (value: unknown): value is T => value !== undefined,
): { read(): T; write(value: T): boolean; clear(): void } {
  const fallback = JSON.stringify(defaults);
  if (fallback === undefined) throw new TypeError("jsonStore defaults must be JSON data");
  const fresh = (): T => JSON.parse(fallback) as T;
  return {
    read() {
      try {
        const raw = storage?.getItem(key);
        if (typeof raw !== "string") return fresh();
        const parsed: unknown = JSON.parse(raw);
        return guard(parsed) ? parsed : fresh();
      } catch {
        return fresh();
      }
    },
    write(value) {
      try {
        const text = JSON.stringify(value);
        if (!storage || text === undefined) return false;
        storage.setItem(key, text);
        return true;
      } catch {
        return false;
      }
    },
    clear() {
      try {
        storage?.removeItem(key);
      } catch {
        // storage blocked: nothing to clear
      }
    },
  };
}
