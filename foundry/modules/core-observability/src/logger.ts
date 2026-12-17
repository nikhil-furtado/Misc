// The structured logger. Two rules carry the weight: nothing reaches a sink that has not passed through the redactor
// (redaction happens here, at the emit boundary, because call-site discipline always fails), and a sink receives one
// flat record whose reserved keys no caller field can overwrite. Logging never throws into the code that logs.
import { createRedactor, type Redactor } from "./redactor";
import { isErrorLike, type JsonValue } from "./walk";

export const LOG_LEVELS = ["debug", "info", "warn", "error"] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];
const RANK: Readonly<Record<LogLevel, number>> = { debug: 10, info: 20, warn: 30, error: 40 };

export type LogFields = Readonly<Record<string, unknown>>;

/** One line. Caller fields live under `fields`, so they can never forge `level`, `ts`, `service` or `requestId`. */
export interface LogRecord {
  readonly ts: string;
  readonly level: LogLevel;
  readonly service: string;
  readonly msg: string;
  readonly scope?: string;
  readonly requestId?: string;
  readonly actorId?: string;
  readonly tenantId?: string;
  readonly err?: JsonValue;
  readonly fields?: { readonly [key: string]: JsonValue };
  /** Present only when something was replaced. */
  readonly redactions?: number;
  /** Present only when the redactor failed and the payload was dropped rather than written raw. */
  readonly redactionFailed?: true;
}

export type LogSink = (record: LogRecord) => void;
/** The request a line belongs to; the server entry wires core-errors' request context here. */
export type LogContext = { readonly requestId?: string | null; readonly actorId?: string | null; readonly tenantId?: string | null };

export interface Logger {
  debug(msg: string, fields?: LogFields): void;
  info(msg: string, fields?: LogFields): void;
  warn(msg: string, fields?: LogFields): void;
  /** `error(msg, err, fields)` or `error(msg, fields)`; an Error (or any thrown non-record) is the `err`. */
  error(msg: string, errOrFields?: unknown, fields?: LogFields): void;
  /** Same sink, level and redactor; scope joined with a dot; bound fields merged under each call's fields. */
  child(bindings: { readonly scope?: string } & LogFields): Logger;
  isLevelEnabled(level: LogLevel): boolean;
}

export interface LoggerOptions {
  readonly service: string;
  readonly level?: LogLevel;
  /** Default: a JSON line on stdout where a process stdout exists; on the edge, pass a sink. */
  readonly sink?: LogSink;
  /** Default: errors as a summary (name, code, reference, cause chain; never an upstream message). */
  readonly redact?: Redactor;
  readonly context?: () => LogContext | undefined;
  /** Clock for `ts` (tests). */
  readonly now?: () => number;
}

let override: LogSink | null = null;

/** Route every logger's records to `sink` (tests); null restores each logger's own sink. */
export function setLogSink(sink: LogSink | null): void {
  override = sink;
}

/** Capture every record until `restore()`; `lines()` gives exactly what a JSON-line sink would write. */
export function captureLogs(): { readonly records: LogRecord[]; lines(): string[]; restore(): void } {
  const previous = override;
  const records: LogRecord[] = [];
  override = (r) => void records.push(r);
  return { records, lines: () => records.map(jsonLine), restore: () => void (override = previous) };
}

/**
 * One record as one line of JSON. JSON.stringify escapes C0 controls but leaves DEL, the C1 controls (U+009B is an
 * 8-bit CSI to some terminals) and U+2028/U+2029 (line breaks to some splitters) raw; they are escaped here too, which
 * is still valid JSON, so a logged value can neither steer a terminal nor split a line.
 */
export function jsonLine(record: LogRecord): string {
  return JSON.stringify(record).replace(/[\u007f-\u009f\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

type Writer = { write(chunk: string): unknown };
/** A JSON line on the process's stdout when there is one (Node); nothing where there is none (pass a sink there). */
function defaultSink(record: LogRecord): void {
  const out = (globalThis as { process?: { stdout?: Writer } }).process?.stdout;
  if (out && typeof out.write === "function") out.write(`${jsonLine(record)}\n`);
}

/** The level LOG_LEVEL asks for, from an env record the caller passes in; unknown or unset gives `fallback`. */
export function logLevelFromEnv(env: Readonly<Record<string, string | undefined>>, fallback: LogLevel = "info"): LogLevel {
  const v = env["LOG_LEVEL"]?.trim().toLowerCase();
  return (LOG_LEVELS as readonly string[]).includes(v ?? "") ? (v as LogLevel) : fallback;
}

const isLogLevel = (v: unknown): v is LogLevel => (LOG_LEVELS as readonly unknown[]).includes(v);

/** A plain record (not an Error, array or class instance). Total: a value that cannot be inspected is not a record. */
function isRecordLike(v: unknown): boolean {
  try {
    if (typeof v !== "object" || v === null || v instanceof Error || Array.isArray(v)) return false;
    const proto: unknown = Object.getPrototypeOf(v);
    return proto === Object.prototype || proto === null;
  } catch {
    return false; // a revoked proxy, a trap that throws: logged as the error, never thrown
  }
}

interface Shared {
  readonly service: string;
  readonly level: LogLevel;
  readonly sink: LogSink;
  readonly redactor: Redactor;
  readonly context: (() => LogContext | undefined) | undefined;
  readonly now: () => number;
}

const summaryRedactor = createRedactor({ errors: "summary" });

export function createLogger(opts: LoggerOptions): Logger {
  const shared: Shared = {
    service: String(opts.service).slice(0, 80),
    level: isLogLevel(opts.level) ? opts.level : "info", // "silent" or "trace" from a cast would otherwise log everything
    sink: opts.sink ?? defaultSink,
    redactor: opts.redact ?? summaryRedactor,
    context: opts.context,
    now: opts.now ?? Date.now,
  };
  return make(shared, undefined, undefined);
}

/** What a call passed, classified inside emit's try: `plain` for debug/info/warn, `error` with the raw arguments. */
type Call = { readonly kind: "plain"; readonly fields: unknown } | { readonly kind: "error"; readonly argc: number; readonly a: unknown; readonly b: unknown };

function make(s: Shared, scope: string | undefined, bound: Readonly<Record<string, unknown>> | undefined): Logger {
  const at = (level: LogLevel) => (msg: string, fields?: LogFields): void => emit(s, level, scope, bound, msg, { kind: "plain", fields });
  return {
    debug: at("debug"),
    info: at("info"),
    warn: at("warn"),
    error(msg: string, errOrFields?: unknown, fields?: LogFields): void {
      emit(s, "error", scope, bound, msg, { kind: "error", argc: arguments.length, a: errOrFields, b: fields });
    },
    child(bindings) {
      try {
        const { scope: sub, rest } = readBindings(bindings);
        const childScope = sub !== undefined ? (scope ? `${scope}.${sub}` : sub) : scope;
        return make(s, childScope, rest === undefined ? bound : { ...bound, ...rest });
      } catch {
        return make(s, scope, bound); // bindings that cannot be read: the parent's scope and bound fields
      }
    },
    isLevelEnabled: (level) => isLogLevel(level) && RANK[level] >= RANK[s.level],
  };
}

const UNREADABLE = "[unreadable]";

/** A child's bindings, read once and totally: a throwing getter gives "[unreadable]" for its own entry. */
function readBindings(bindings: unknown): { scope: string | undefined; rest: Record<string, unknown> | undefined } {
  if (typeof bindings !== "object" || bindings === null) return { scope: undefined, rest: undefined };
  const keys = Object.keys(bindings);
  let scope: string | undefined;
  const rest: Record<string, unknown> = {};
  for (const k of keys) {
    let v: unknown;
    let ok = true;
    try { v = (bindings as Record<string, unknown>)[k]; } catch { v = UNREADABLE; ok = false; }
    if (k !== "scope") Object.defineProperty(rest, k, { value: v, enumerable: true, writable: true, configurable: true });
    else if (ok && typeof v === "string" && v.length > 0) scope = v.slice(0, 200);
  }
  return { scope, rest: keys.length > 0 ? rest : undefined };
}

/**
 * The record's `fields`: the bound fields with the call's fields over them. The call's values are read only by the
 * walk (through forwarding getters), so a throwing getter costs only its own entry; fields whose keys cannot be listed
 * are written as "[unreadable]". Returns undefined when there is nothing to write.
 */
function fieldsOf(bound: Readonly<Record<string, unknown>> | undefined, fields: unknown): unknown {
  if (fields === undefined || fields === null) return bound && Object.keys(bound).length > 0 ? bound : undefined;
  if (typeof fields !== "object") return bound ? { ...bound, value: fields } : fields; // a JS caller passed a primitive
  let keys: string[];
  try { keys = Object.keys(fields); } catch { return UNREADABLE; }
  const record = isRecordLike(fields);
  if (!bound || Object.keys(bound).length === 0) return record && keys.length === 0 ? undefined : fields;
  // An Error, array or class instance beside bound fields keeps its own key: merging its own keys would drop an Error.
  if (!record) return { ...bound, [isErrorLike(fields) ? "err" : "value"]: fields };
  const merged: Record<string, unknown> = { ...bound };
  for (const k of keys) {
    Object.defineProperty(merged, k, { enumerable: true, configurable: true, get: () => (fields as Record<string, unknown>)[k] });
  }
  return merged;
}

/** Identifiers from the request context are written as they are only when they have an identifier's shape. */
const SAFE_ID = /^[A-Za-z0-9._:@-]{1,128}$/;

const isPlainJson = (v: JsonValue): v is { [key: string]: JsonValue } => typeof v === "object" && v !== null && !Array.isArray(v);

function messageOf(msg: unknown): string {
  try { return typeof msg === "string" ? msg : String(msg); } catch { return UNREADABLE; }
}

function emit(s: Shared, level: LogLevel, scope: string | undefined, bound: Readonly<Record<string, unknown>> | undefined, msg: unknown, call: Call): void {
  try {
    if (RANK[level] < RANK[s.level]) return;
    let ctx: LogContext | undefined;
    try { ctx = s.context?.(); } catch { ctx = undefined; }
    const base: Record<string, string> = { ts: new Date(s.now()).toISOString(), level, service: s.service };
    const payload: Record<string, unknown> = { msg: messageOf(msg) };
    if (scope) payload["scope"] = scope;
    for (const k of ["requestId", "actorId", "tenantId"] as const) {
      const v = ctx?.[k];
      if (typeof v === "string" && v.length > 0) (SAFE_ID.test(v) ? base : payload)[k] = v; // anything else is redacted
    }
    // `error(msg, err, fields)`, `error(msg, fields)`, `error(msg, thrownValue)`: classified here, inside the try.
    let fields: unknown = call.kind === "plain" ? call.fields : undefined;
    if (call.kind === "error") {
      const isErr = call.argc >= 3 || (call.a !== undefined && !isRecordLike(call.a));
      if (isErr) payload["err"] = call.a === undefined ? null : call.a;
      fields = isErr ? call.b : call.a;
    }
    let f: unknown;
    try { f = fieldsOf(bound, fields); } catch { f = UNREADABLE; }
    if (f !== undefined) payload["fields"] = f;
    let record: LogRecord;
    try {
      const { value, redactions } = s.redactor.counted(payload);
      // Anything but an object (a walk that answered "[unreadable]") is a failure: never spread a string into a line.
      if (!isPlainJson(value)) throw new Error("unexpected redaction result");
      const cleanMsg = value["msg"];
      record = { ...base, ...value, msg: typeof cleanMsg === "string" ? cleanMsg : "", ...(redactions > 0 ? { redactions } : {}) } as LogRecord;
    } catch {
      // A redactor that throws must never become the route by which a raw value reaches a sink.
      record = { ...base, msg: "[unloggable]", redactions: 1, redactionFailed: true } as LogRecord;
    }
    (override ?? s.sink)(record);
  } catch {
    // A sink or clock that throws must not fail the request that logged.
  }
}
