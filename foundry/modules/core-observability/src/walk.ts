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
}

interface State { readonly o: WalkOptions; readonly count: { n: number }; readonly path: object[]; nodes: number }

/** Redact first, cut second: a cut before redaction could leave half a secret that no shape recognises. */
export function redactString(s: string, st: State): string {
  const out = redactStringInto(s, st.o, st.count);
  if (out.length <= st.o.maxStringLength) return out;
  let cut = out.slice(0, st.o.maxStringLength);
  const open = cut.lastIndexOf("[redacted:");
  if (open >= 0 && cut.indexOf("]", open) < 0) cut = cut.slice(0, open);
  if (/[\uD800-\uDBFF]$/.test(cut)) cut = cut.slice(0, -1);
  return `${cut}...[truncated:${out.length}chars]`;
}

const SUMMARY_KEYS = ["code", "status", "statusCode", "reason", "reference", "ref"] as const;

/** Stack frames only: the first lines of a stack repeat the error's message. */
const framesOnly = (stack: string): string => stack.split("\n").filter((l) => /^\s+at\s/.test(l)).join("\n");

function flattenError(e: Error, st: State): Record<string, unknown> {
  const out: Record<string, unknown> = { name: safeName(e) };
  if (st.o.errors === "full") {
    out["message"] = e.message;
    for (const [k, v] of Object.entries(e)) if (!(k in out)) out[k] = v;
  } else {
    for (const k of SUMMARY_KEYS) {
      const v: unknown = (e as unknown as Record<string, unknown>)[k];
      if ((typeof v === "string" && v.length <= 80) || typeof v === "number") out[k] = v;
    }
  }
  if (st.o.stacks && typeof e.stack === "string") out["stack"] = st.o.errors === "full" ? e.stack : framesOnly(e.stack);
  if (e.cause !== undefined) out["cause"] = e.cause instanceof Error || st.o.errors === "full" ? e.cause : typeof e.cause;
  if (e instanceof AggregateError && Array.isArray(e.errors)) out["errors"] = e.errors;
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
    return redactString(value, st);
  }
  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
    const text = typeof value === "number" && !Number.isFinite(value) ? String(value) : value;
    if (forced) { st.count.n += 1; return placeholder(String(value).length); }
    return typeof text === "bigint" ? redactString(text.toString(), st) : text;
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
    if (value instanceof Error) return walk(flattenError(value, st), st, forced, depth + 1);
    const toJSON: unknown = (value as { toJSON?: unknown }).toJSON;
    if (typeof toJSON === "function") return walk(toJSON.call(value), st, forced, depth + 1); // URL, Decimal, ...
    if (Array.isArray(value) || value instanceof Set) {
      const items = Array.isArray(value) ? value : [...value];
      const out = items.slice(0, st.o.maxEntries).map((v: unknown) => walk(v, st, forced, depth + 1));
      if (items.length > st.o.maxEntries) out.push(`[${items.length - st.o.maxEntries} more]`);
      return out;
    }
    const entries: [unknown, unknown][] = value instanceof Map ? [...value.entries()] : Object.keys(value).map((k) => [k, readProp(value, k)]);
    const out: { [key: string]: JsonValue } = {};
    let i = 0;
    for (const [k, v] of entries) {
      if (i++ >= st.o.maxEntries) { out["[more]"] = `${entries.length - st.o.maxEntries} more`; break; }
      const rawKey = typeof k === "string" ? k : typeof k === "number" || typeof k === "boolean" ? String(k) : `[${typeof k}]`;
      const key = redactString(rawKey, st);
      out[key] = walk(v, st, forced || st.o.isSensitiveKey(rawKey), depth + 1);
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
  const st: State = { o, count: { n: 0 }, path: [], nodes: 0 };
  const out = walk(value, st, false, 0);
  return { value: out, redactions: st.count.n };
}

/** The text pass alone, with the same cut rule. */
export function redactTextCounted(s: string, o: WalkOptions): { value: string; redactions: number } {
  const st: State = { o, count: { n: 0 }, path: [], nodes: 0 };
  return { value: redactString(s, st), redactions: st.count.n };
}
