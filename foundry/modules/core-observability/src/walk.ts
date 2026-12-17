// The structural walk: any value in, a JSON-safe value out, every string through the text redactor and every value
// under a credential name replaced whole (and everything beneath it). Errors are flattened with their cause chain
// (`cause` is not enumerable, so a plain walk would drop the most common carrier of a leaked credential), Maps and
// Sets are walked, a cycle becomes "[circular]" (a shared, non-circular reference is walked again, not mislabelled),
// and depth, width, string length and total work are bounded so a log call can never hang on a hostile value.
import { placeholder, PLACEHOLDER_EXACT } from "./learned";
import { redactStringInto, type TextOptions } from "./text";

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface WalkOptions extends TextOptions {
  readonly isSensitiveKey: (key: string) => boolean;
  /** "full": name, message, stack, cause, own properties. "summary": name, code, status, reason, reference, cause chain. */
  readonly errors: "full" | "summary";
  /** Keep stack frames (never the stack's message line in summary mode). */
  readonly stacks: boolean;
  readonly maxDepth: number;
  readonly maxEntries: number;
  readonly maxStringLength: number;
  readonly maxNodes: number;
  /** Total characters of strings and keys one walk writes; past it, strings become "[budget]". */
  readonly maxChars: number;
}

interface State { readonly o: WalkOptions; readonly count: { n: number }; readonly path: object[]; nodes: number; chars: number }

/**
 * Characters read past the cut before redacting: longer than any remembered secret (SECRET_MAX_LENGTH) and the
 * bounded shapes, so a secret that starts before the cut is still recognised whole, while a 30 MB string costs no
 * more than a short one.
 */
export const CUT_MARGIN = 8192;

/** Redact first, cut second: a cut before redaction could leave half a secret that no shape recognises. */
export function redactString(s: string, st: State): string {
  const head = s.length > st.o.maxStringLength + CUT_MARGIN ? s.slice(0, st.o.maxStringLength + CUT_MARGIN) : s;
  const out = redactStringInto(head, st.o, st.count);
  if (out.length <= st.o.maxStringLength && head.length === s.length) return out;
  let cut = out.slice(0, st.o.maxStringLength);
  const open = cut.lastIndexOf("[redacted:");
  if (open >= 0 && cut.indexOf("]", open) < 0) cut = cut.slice(0, open);
  if (/[\uD800-\uDBFF]$/.test(cut)) cut = cut.slice(0, -1);
  return `${cut}...[truncated:${head.length === s.length ? out.length : s.length}chars]`;
}

/** A string inside a walk: within the record's total character budget. */
function budgetedString(s: string, st: State): string {
  if (st.chars >= st.o.maxChars) return "[budget]";
  const out = redactString(s, st);
  st.chars += out.length;
  return out;
}

/** The primitive inside a String, Number, Boolean or BigInt object (read from its internal slot), or NOT_BOXED. */
const NOT_BOXED = Symbol("not-boxed");
function unbox(value: object): unknown {
  if (value instanceof String) return String.prototype.valueOf.call(value);
  if (value instanceof Number) return Number.prototype.valueOf.call(value);
  if (value instanceof Boolean) return Boolean.prototype.valueOf.call(value);
  if (value instanceof BigInt) return BigInt.prototype.valueOf.call(value);
  // A wrapper whose prototype was changed is still a wrapper: its tag comes from the internal slot.
  switch (Object.prototype.toString.call(value)) {
    case "[object String]": return String.prototype.valueOf.call(value);
    case "[object Number]": return Number.prototype.valueOf.call(value);
    case "[object Boolean]": return Boolean.prototype.valueOf.call(value);
    case "[object BigInt]": return BigInt.prototype.valueOf.call(value);
    default: return NOT_BOXED;
  }
}

/** An Error from this realm or another (a vm context, a worker): the internal tag, not the prototype chain, decides. */
export function isErrorLike(value: unknown): value is Error {
  if (value instanceof Error) return true;
  try {
    return typeof value === "object" && value !== null && Object.prototype.toString.call(value) === "[object Error]";
  } catch {
    return false; // a revoked proxy
  }
}

/** Set a key as an own property: `out["__proto__"] = v` would set the prototype and lose the entry. */
function setOwn(out: Record<string, unknown>, key: string, value: unknown): void {
  Object.defineProperty(out, key, { value, enumerable: true, writable: true, configurable: true });
}

const SUMMARY_KEYS = ["code", "status", "statusCode", "reason", "reference", "ref"] as const;

/** Stack frames only: the first lines of a stack repeat the error's message. */
const framesOnly = (stack: string): string => stack.split("\n").filter((l) => /^\s+at\s/.test(l)).join("\n");

function flattenError(e: Error, st: State): Record<string, unknown> {
  const out: Record<string, unknown> = { name: safeName(e) };
  if (st.o.errors === "full") {
    out["message"] = e.message;
    for (const [k, v] of Object.entries(e)) if (!Object.prototype.hasOwnProperty.call(out, k)) setOwn(out, k, v);
  } else {
    for (const k of SUMMARY_KEYS) {
      const v: unknown = (e as unknown as Record<string, unknown>)[k];
      if ((typeof v === "string" && v.length <= 80) || typeof v === "number") out[k] = v;
    }
  }
  if (st.o.stacks && typeof e.stack === "string") out["stack"] = st.o.errors === "full" ? e.stack : framesOnly(e.stack);
  if (e.cause !== undefined) out["cause"] = isErrorLike(e.cause) || st.o.errors === "full" ? e.cause : typeof e.cause;
  const errors: unknown = (e as { errors?: unknown }).errors;
  if ((e instanceof AggregateError || safeName(e) === "AggregateError") && Array.isArray(errors)) out["errors"] = errors;
  return out;
}

function safeName(e: Error): string {
  const n: unknown = e.name;
  return typeof n === "string" && n.length > 0 ? n.slice(0, 80) : "Error";
}

const UNREADABLE = Symbol("unreadable");
/** One property, read so that a throwing getter costs only its own entry. */
function readProp(o: object, k: string): unknown {
  try { return (o as Record<string, unknown>)[k]; } catch { return UNREADABLE; }
}

function walk(value: unknown, st: State, forced: boolean, depth: number): JsonValue {
  if (++st.nodes > st.o.maxNodes) return "[budget]";
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    if (PLACEHOLDER_EXACT.test(value)) return value;
    if (forced) { st.count.n += 1; return placeholder(value.length); }
    return budgetedString(value, st);
  }
  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
    const text = typeof value === "number" && !Number.isFinite(value) ? String(value) : value;
    if (forced) { st.count.n += 1; return placeholder(String(value).length); }
    return typeof text === "bigint" ? budgetedString(text.toString(), st) : text;
  }
  if (value === UNREADABLE) return "[unreadable]";
  if (typeof value === "function" || typeof value === "symbol") return `[${typeof value}]`;
  if (typeof value !== "object") return null;
  if (st.path.includes(value)) return "[circular]";
  if (depth >= st.o.maxDepth) return "[depth-limit]";
  st.path.push(value);
  try {
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? "[invalid date]" : value.toISOString();
    if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return `[binary:${value.byteLength}bytes]`;
    const primitive = unbox(value);
    if (primitive !== NOT_BOXED) return walk(primitive, st, forced, depth + 1); // new String(secret) is a string
    if (isErrorLike(value)) return walk(flattenError(value, st), st, forced, depth + 1);
    const toJSON: unknown = (value as { toJSON?: unknown }).toJSON;
    if (typeof toJSON === "function") return walk(toJSON.call(value), st, forced, depth + 1); // URL, Decimal, ...
    if (Array.isArray(value)) {
      const out = value.slice(0, st.o.maxEntries).map((v: unknown) => walk(v, st, forced, depth + 1));
      if (value.length > st.o.maxEntries) out.push(`[${value.length - st.o.maxEntries} more]`);
      return out;
    }
    if (value instanceof Set) {
      const out: JsonValue[] = [];
      for (const v of value as Set<unknown>) { // lazily: never more than maxEntries members are touched
        if (out.length >= st.o.maxEntries) { out.push(`[${value.size - st.o.maxEntries} more]`); break; }
        out.push(walk(v, st, forced, depth + 1));
      }
      return out;
    }
    const out: { [key: string]: JsonValue } = {};
    const put = (k: unknown, v: unknown): void => {
      const rawKey = typeof k === "string" ? k : typeof k === "number" || typeof k === "boolean" ? String(k) : `[${typeof k}]`;
      const key = budgetedString(rawKey, st);
      setOwn(out, key, walk(v, st, forced || st.o.isSensitiveKey(rawKey), depth + 1));
    };
    if (value instanceof Map) {
      let i = 0;
      for (const [k, v] of value as Map<unknown, unknown>) {
        if (i++ >= st.o.maxEntries) { out["[more]"] = `${value.size - st.o.maxEntries} more`; break; }
        put(k, v);
      }
      return out;
    }
    const keys = Object.keys(value);
    // Each value is read only when its key is reached, so a getter past maxEntries is never run.
    for (let i = 0; i < keys.length; i++) {
      if (i >= st.o.maxEntries) { out["[more]"] = `${keys.length - st.o.maxEntries} more`; break; }
      const k = keys[i] as string;
      put(k, readProp(value, k));
    }
    return out;
  } catch {
    return "[unreadable]"; // a getter that throws, a revoked proxy
  } finally {
    st.path.pop();
  }
}

/** Walk any value into a redacted, JSON-safe copy. */
export function walkRedact(value: unknown, o: WalkOptions): { value: JsonValue; redactions: number } {
  const st: State = { o, count: { n: 0 }, path: [], nodes: 0, chars: 0 };
  const out = walk(value, st, false, 0);
  return { value: out, redactions: st.count.n };
}

/** The text pass alone, with the same cut rule. */
export function redactTextCounted(s: string, o: WalkOptions): { value: string; redactions: number } {
  const st: State = { o, count: { n: 0 }, path: [], nodes: 0, chars: 0 };
  return { value: redactString(s, st), redactions: st.count.n };
}
