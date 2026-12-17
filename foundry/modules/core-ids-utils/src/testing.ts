// Test doubles that ship with the ports: a clock tests can move, a stub adapter with an outage switch, and a sink
// that records what was sent. Pure; usable from any test runner.
import { err, ok, type Clock, type Result } from "./ports";

/** A clock that only moves when told to. */
export class TestClock implements Clock {
  private current: number;
  constructor(start: Date | string | number = "2026-01-01T00:00:00.000Z") {
    this.current = new Date(start).getTime();
    if (Number.isNaN(this.current)) throw new RangeError("TestClock needs a valid start time");
  }
  now(): Date {
    return new Date(this.current);
  }
  /** Milliseconds since the epoch, for APIs that take `() => number`. */
  readonly ms = (): number => this.current;
  advance(ms: number): void {
    this.current += ms;
  }
  set(to: Date | string | number): void {
    this.current = new Date(to).getTime();
  }
}

/**
 * A stand-in for any request/response adapter (an ERP, a gateway, a provider). Answers with `respond`, remembers
 * every call, replays the first answer for a repeated idempotency key, and fails the way a real outage does:
 * `down = true` answers `{ ok: false, retryable: true }` instead of throwing.
 */
export class StubAdapter<I, O> {
  down = false;
  readonly calls: { input: I; key: string | undefined }[] = [];
  private readonly seen = new Map<string, Result<O>>();
  private queued: Result<O>[] = [];
  constructor(private readonly respond: (input: I, callNumber: number) => O) {}

  /** The next call returns this failure (once), e.g. a non-retryable rejection. */
  failNext(error: string, retryable: boolean): void {
    this.queued.push(err(error, retryable));
  }

  call(input: I, idempotencyKey?: string): Promise<Result<O>> {
    return Promise.resolve(this.answer(input, idempotencyKey));
  }

  private answer(input: I, idempotencyKey: string | undefined): Result<O> {
    this.calls.push({ input, key: idempotencyKey });
    if (this.down) return err("stub adapter is down", true);
    const queued = this.queued.shift();
    if (queued) return queued;
    const earlier = idempotencyKey === undefined ? undefined : this.seen.get(idempotencyKey);
    if (earlier) return earlier;
    let result: Result<O>;
    try {
      result = ok(this.respond(input, this.calls.length));
    } catch (e) {
      result = err(e instanceof Error ? e.message : "stub responder failed", false);
    }
    if (idempotencyKey !== undefined) this.seen.set(idempotencyKey, result);
    return result;
  }
}

/** A notification or message sink that records instead of delivering. Has the same outage switch. */
export class RecordingSink<T> {
  down = false;
  readonly sent: T[] = [];
  send(item: T): Promise<Result<void>> {
    if (this.down) return Promise.resolve(err("recording sink is down", true));
    this.sent.push(item);
    return Promise.resolve(ok(undefined));
  }
  clear(): void {
    this.sent.length = 0;
  }
}
