// The structured logger. Two rules carry the weight: nothing reaches a sink that has not passed through the redactor
// (redaction happens here, at the emit boundary, because call-site discipline always fails), and a sink receives one
// flat record whose reserved keys no caller field can overwrite. Logging never throws into the code that logs.
import { createRedactor, type Redactor } from "./redactor";
import type { JsonValue } from "./walk";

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
  return { records, lines: () => records.map((r) => JSON.stringify(r)), restore: () => void (override = previous) };
}

type Writer = { write(chunk: string): unknown };
/** A JSON line on the process's stdout when there is one (Node); nothing where there is none (pass a sink there). */
function defaultSink(record: LogRecord): void {
  const out = (globalThis as { process?: { stdout?: Writer } }).process?.stdout;
  if (out && typeof out.write === "function") out.write(`${JSON.stringify(record)}\n`);
}

/** The level LOG_LEVEL asks for, from an env record the caller passes in; unknown or unset gives `fallback`. */
export function logLevelFromEnv(env: Readonly<Record<string, string | undefined>>, fallback: LogLevel = "info"): LogLevel {
  const v = env["LOG_LEVEL"]?.trim().toLowerCase();
  return (LOG_LEVELS as readonly string[]).includes(v ?? "") ? (v as LogLevel) : fallback;
}

const isRecordLike = (v: unknown): v is LogFields => {
  if (typeof v !== "object" || v === null || v instanceof Error || Array.isArray(v)) return false;
  const proto: unknown = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
};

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
    level: opts.level ?? "info",
    sink: opts.sink ?? defaultSink,
    redactor: opts.redact ?? summaryRedactor,
    context: opts.context,
    now: opts.now ?? Date.now,
  };
  return make(shared, undefined, undefined);
}

function make(s: Shared, scope: string | undefined, bound: LogFields | undefined): Logger {
  const at = (level: LogLevel) => (msg: string, fields?: LogFields): void => emit(s, level, scope, msg, undefined, false, merge(bound, fields));
  return {
    debug: at("debug"),
    info: at("info"),
    warn: at("warn"),
    error(msg: string, errOrFields?: unknown, fields?: LogFields): void {
      const isErr = arguments.length >= 3 || (errOrFields !== undefined && !isRecordLike(errOrFields));
      emit(s, "error", scope, msg, isErr ? errOrFields : undefined, isErr, merge(bound, isErr ? fields : (errOrFields as LogFields | undefined)));
    },
    child(bindings) {
      const { scope: sub, ...rest } = bindings;
      const childScope = typeof sub === "string" && sub.length > 0 ? (scope ? `${scope}.${sub}` : sub) : scope;
      return make(s, childScope, merge(bound, rest));
    },
    isLevelEnabled: (level) => RANK[level] >= RANK[s.level],
  };
}

function merge(bound: LogFields | undefined, fields: LogFields | undefined): LogFields | undefined {
  if (!bound || Object.keys(bound).length === 0) return fields;
  return fields ? { ...bound, ...fields } : bound;
}

/** Identifiers from the request context are written as they are only when they have an identifier's shape. */
const SAFE_ID = /^[A-Za-z0-9._:@-]{1,128}$/;

function emit(s: Shared, level: LogLevel, scope: string | undefined, msg: unknown, err: unknown, hasErr: boolean, fields: LogFields | undefined): void {
  try {
    if (RANK[level] < RANK[s.level]) return;
    let ctx: LogContext | undefined;
    try { ctx = s.context?.(); } catch { ctx = undefined; }
    const base = { ts: new Date(s.now()).toISOString(), level, service: s.service } as { ts: string; level: LogLevel; service: string } & Record<string, string>;
    const payload: Record<string, unknown> = { msg: typeof msg === "string" ? msg : String(msg) };
    if (scope) payload["scope"] = scope;
    for (const k of ["requestId", "actorId", "tenantId"] as const) {
      const v = ctx?.[k];
      if (typeof v === "string" && v.length > 0) (SAFE_ID.test(v) ? base : payload)[k] = v; // anything else is redacted
    }
    if (hasErr) payload["err"] = err === undefined ? null : err;
    if (fields && Object.keys(fields).length > 0) payload["fields"] = fields;
    let record: LogRecord;
    try {
      const { value, redactions } = s.redactor.counted(payload);
      const clean = value as Record<string, JsonValue>;
      record = { ...base, ...clean, ...base, msg: String(clean["msg"] ?? ""), ...(redactions > 0 ? { redactions } : {}) } as LogRecord;
    } catch {
      // A redactor that throws must never become the route by which a raw value reaches a sink.
      record = { ...base, msg: "[unloggable]", redactions: 1, redactionFailed: true };
    }
    (override ?? s.sink)(record);
  } catch {
    // A sink or clock that throws must not fail the request that logged.
  }
}
