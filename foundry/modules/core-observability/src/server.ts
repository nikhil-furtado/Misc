// Node glue: the stdout sink, a logger that stamps every line with the current request context (core-errors), the
// process handlers (fatal errors logged by name only; SIGTERM drains in-flight requests, then exits, with a forced
// exit after the drain budget), and an Express/Connect request-line middleware. Structural types, no framework import.
import { currentRequestContext } from "../../core-errors/src/server";
import { createLogger, jsonLine, type Logger, type LoggerOptions, type LogRecord, type LogSink } from "./logger";
import { logRequest } from "./http";

/** One JSON line per record on the process's stdout. */
export const stdoutSink: LogSink = (record: LogRecord): void => {
  process.stdout.write(`${jsonLine(record)}\n`);
};

/** A logger whose lines carry requestId, actorId and tenantId of the request the code runs in. */
export function createServerLogger(opts: LoggerOptions): Logger {
  return createLogger({
    sink: stdoutSink,
    context: () => {
      const c = currentRequestContext();
      return c ? { requestId: c.requestId, actorId: c.actorId, tenantId: c.tenantId } : undefined;
    },
    ...opts,
  });
}

const IDLE_SWEEP_MS = 50;

type Listener = (...args: unknown[]) => void;
/** The parts of `process` the handlers use (tests pass a fake). */
export type ProcessLike = { on(ev: string, fn: Listener): unknown; removeListener(ev: string, fn: Listener): unknown; exit(code?: number): unknown };
/** What `http.Server` (and Express's `app.listen()` result) offers. */
export type ClosableServer = { close(cb?: (err?: Error) => void): unknown; closeIdleConnections?: () => void };

export interface ProcessHandlerOptions {
  readonly logger: Logger;
  /** Exit 1 after logging an uncaught exception or unhandled rejection (default true; false only for a supervisor that restarts on its own signal). */
  readonly exitOnFatal?: boolean;
  /** Stops accepting connections on a shutdown signal and waits for in-flight requests. */
  readonly server?: ClosableServer;
  /** The drain budget: after this the process exits 1 even if requests are still running (default 10 s). */
  readonly drainMs?: number;
  readonly signals?: readonly string[];
  /** Run after the server has drained (close pools, flush queues); each failure is logged and the exit code is 1. */
  readonly onShutdown?: readonly (() => unknown)[];
  readonly proc?: ProcessLike;
}

/** Install the handlers; returns a function that removes them again. */
export function installProcessHandlers(opts: ProcessHandlerOptions): () => void {
  const proc: ProcessLike = opts.proc ?? process;
  const { logger } = opts;
  const exitOnFatal = opts.exitOnFatal ?? true;
  const drainMs = opts.drainMs !== undefined && Number.isFinite(opts.drainMs) && opts.drainMs >= 0 ? opts.drainMs : 10_000;
  let draining = false;

  const fatal = (kind: string) => (reason: unknown): void => {
    logger.error(kind, reason); // the default redactor writes the error's name and code, never an upstream message
    if (exitOnFatal) proc.exit(1);
  };
  const onException = fatal("uncaught exception");
  const onRejection = fatal("unhandled rejection");

  // Synchronous on purpose: the listening socket is closed before "shutdown started" is written, so a client that
  // sees that line and connects is refused rather than accepted and then reset.
  const stopAccepting = (): Promise<Error | undefined> | null => {
    const server = opts.server;
    if (!server) return null;
    const closed = new Promise<Error | undefined>((resolve) => void server.close((err) => resolve(err)));
    // A keep-alive socket goes idle the moment its in-flight response ends; without a sweep it would hold the drain
    // open until the keep-alive timeout.
    const idle = (): void => { try { server.closeIdleConnections?.(); } catch { /* the drain goes on; close decides */ } };
    idle();
    const sweep = setInterval(idle, IDLE_SWEEP_MS);
    (sweep as { unref?: () => void }).unref?.();
    return closed.finally(() => clearInterval(sweep));
  };

  const finish = async (signal: string, closing: Promise<Error | undefined> | null): Promise<void> => {
    let code = 0;
    if (closing) {
      const err = await closing;
      if (err) { code = 1; logger.error("server close failed", err); }
    }
    for (const hook of opts.onShutdown ?? []) {
      try { await hook(); } catch (err) { code = 1; logger.error("shutdown hook failed", err); }
    }
    logger.info("shutdown complete", { signal, code });
    proc.exit(code);
  };

  const onSignal = (signal: string) => (): void => {
    if (draining) {
      logger.warn("second shutdown signal, exiting now", { signal });
      proc.exit(1);
      return;
    }
    draining = true;
    const closing = stopAccepting();
    logger.info("shutdown started", { signal, drainMs });
    // Not unref'd: a hook awaiting something that holds no handle would otherwise let the loop empty and the process
    // exit 0 mid-shutdown. The timer is cleared as soon as the drain ends.
    const force = setTimeout(() => {
      logger.error("drain budget exceeded, exiting", { signal, drainMs });
      proc.exit(1);
    }, drainMs);
    void finish(signal, closing).finally(() => clearTimeout(force));
  };

  const signalHandlers = (opts.signals ?? ["SIGTERM", "SIGINT"]).map((sig) => [sig, onSignal(sig)] as const);
  proc.on("uncaughtException", onException);
  proc.on("unhandledRejection", onRejection);
  for (const [sig, fn] of signalHandlers) proc.on(sig, fn);
  return () => {
    proc.removeListener("uncaughtException", onException);
    proc.removeListener("unhandledRejection", onRejection);
    for (const [sig, fn] of signalHandlers) proc.removeListener(sig, fn);
  };
}

type ReqLike = {
  readonly method?: string | undefined; readonly url?: string | undefined; readonly originalUrl?: string | undefined;
  readonly baseUrl?: string | undefined; readonly route?: { readonly path?: unknown } | undefined;
};
type ResLike = { readonly statusCode: number; once(ev: "finish", fn: () => void): unknown };

/** Express/Connect: one request line when the response finishes; the route template when the router matched one. */
export function requestLogMiddleware(opts: { logger: Logger; now?: () => number }) {
  const now = opts.now ?? (() => performance.now());
  return (req: ReqLike, res: ResLike, next: (err?: unknown) => void): void => {
    const started = now();
    res.once("finish", () => {
      const template = typeof req.route?.path === "string" ? `${req.baseUrl ?? ""}${req.route.path}` : null;
      logRequest(opts.logger, { method: req.method ?? "", route: template, path: req.originalUrl ?? req.url ?? null, status: res.statusCode, durationMs: now() - started });
    });
    next();
  };
}
