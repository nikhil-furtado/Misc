// A JSON value kept in browser storage that can never break a page: missing storage (server render), a throwing
// getItem (blocked storage), corrupt JSON, a value that fails the guard and a full quota all fall back to defaults.
// Without a guard the stored value must have the defaults' JSON kind (null and 5 never pass for an object default).

/** The part of the Web Storage API this helper uses (localStorage and sessionStorage fit). */
interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Same JSON kind as the defaults: equal typeof, array for array, null only for null, and for an object every key of
 * the defaults present with its kind, at every depth. Array elements are not checked: pass a guard when they matter. */
function sameKind(value: unknown, like: unknown): boolean {
  if (Array.isArray(like)) return Array.isArray(value);
  if (like === null || typeof like !== "object") return value === null ? like === null : typeof value === typeof like;
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  return Object.entries(like).every(([k, l]) => Object.prototype.hasOwnProperty.call(v, k) && sameKind(v[k], l));
}

/** read() never throws and returns a fresh copy of the defaults; write() answers false instead of throwing. */
export function jsonStore<T>(
  storage: StorageLike | null | undefined,
  key: string,
  defaults: T,
  guard?: (value: unknown) => value is T,
): { read(): T; write(value: T): boolean; clear(): void } {
  const fallback = JSON.stringify(defaults);
  if (fallback === undefined) throw new TypeError("jsonStore defaults must be JSON data");
  const fresh = (): T => JSON.parse(fallback) as T;
  const shape: unknown = fresh();
  const accept = guard ?? ((value: unknown): value is T => sameKind(value, shape));
  return {
    read() {
      try {
        const raw = storage?.getItem(key);
        if (typeof raw !== "string") return fresh();
        const parsed: unknown = JSON.parse(raw);
        return accept(parsed) ? parsed : fresh();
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
