// A bounded in-memory ring of the problems a process hit (warn and error lines), repeats counted rather than listed
// again, and a diagnostics report that is safe to paste: built from already-redacted records, then redacted once
// more with personal details removed.
import type { LogRecord, LogSink } from "./logger";
import { createRedactor } from "./redactor";

export interface Problem {
  readonly level: "warn" | "error";
  readonly scope: string | null;
  readonly msg: string;
  /** Error name and code from the record's `err`, when there was one. */
  readonly err: string | null;
  readonly firstAt: string;
  lastAt: string;
  count: number;
}

export interface ProblemRing {
  /** A sink to tee with your output sink: keeps warn and error records only. */
  readonly sink: LogSink;
  /** Problems seen (first or again) at or after `sinceIso`, newest first. */
  list(sinceIso?: string): readonly Problem[];
  /** Plain text for a support request: one problem per line, redacted, personal details removed. */
  report(): string;
  clear(): void;
}

const errText = (err: unknown): string | null => {
  if (typeof err !== "object" || err === null) return null;
  const e = err as Record<string, unknown>;
  const name = typeof e["name"] === "string" ? e["name"] : "Error";
  return typeof e["code"] === "string" || typeof e["code"] === "number" ? `${name} ${String(e["code"])}` : name;
};

export function createProblemRing(opts: { max?: number } = {}): ProblemRing {
  const max = opts.max !== undefined && Number.isInteger(opts.max) && opts.max > 0 ? opts.max : 200;
  const ring: Problem[] = [];
  const paste = createRedactor({ personal: true });
  return {
    sink(r: LogRecord): void {
      if (r.level !== "warn" && r.level !== "error") return;
      const msg = r.msg.slice(0, 600);
      const err = errText(r.err);
      const i = ring.findIndex((p) => p.level === r.level && p.scope === (r.scope ?? null) && p.msg === msg && p.err === err);
      if (i >= 0) {
        const same = ring.splice(i, 1)[0] as Problem;
        same.count += 1;
        same.lastAt = r.ts;
        ring.unshift(same);
        return;
      }
      ring.unshift({ level: r.level, scope: r.scope ?? null, msg, err, firstAt: r.ts, lastAt: r.ts, count: 1 });
      if (ring.length > max) ring.length = max;
    },
    list: (sinceIso) => ring.filter((p) => sinceIso === undefined || p.lastAt >= sinceIso),
    report: () =>
      ring
        .map((p) => paste.text(`${p.lastAt} ${p.level} x${p.count}${p.scope ? ` [${p.scope}]` : ""} ${p.msg}${p.err ? ` (${p.err})` : ""}`))
        .join("\n"),
    clear: () => void (ring.length = 0),
  };
}

/** One sink that writes to several; a sink that throws does not stop the others. */
export function teeSink(...sinks: readonly LogSink[]): LogSink {
  return (r) => {
    for (const s of sinks) {
      try { s(r); } catch { /* the next sink still gets the line */ }
    }
  };
}
