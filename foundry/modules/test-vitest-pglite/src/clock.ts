// A clock the test owns. Code under test takes `now: () => number` (or this clock) instead of calling Date.now, and
// timers scheduled on it fire when the test advances time, so no test ever sleeps. Nothing here reads the wall
// clock or schedules a real timer.
import { toMs, type Instant } from "./dates";

interface Timer {
  readonly id: number;
  readonly at: number;
  readonly seq: number;
  readonly fn: () => void;
}

export class ManualClock {
  #t: number;
  #seq = 0;
  #timers: Timer[] = [];

  /** The start instant is required: a clock that defaulted to the wall clock would make tests depend on the day. */
  constructor(start: Instant) {
    this.#t = toMs(start);
  }

  /** Epoch milliseconds. Bound, so `clock.now` can be handed over as a `() => number`. */
  readonly now = (): number => this.#t;

  /** The current instant as a new Date. */
  date(): Date {
    return new Date(this.#t);
  }

  /** Run `fn` once the clock has advanced `ms` (0 fires on the next tick or advance). Returns a timer id. */
  setTimeout(fn: () => void, ms: number): number {
    if (!Number.isFinite(ms) || ms < 0) throw new RangeError("ManualClock.setTimeout: ms must be finite and >= 0");
    const id = ++this.#seq;
    this.#timers.push({ id, at: this.#t + ms, seq: id, fn });
    return id;
  }

  clearTimeout(id: number): void {
    this.#timers = this.#timers.filter((t) => t.id !== id);
  }

  /** Timers not fired yet. */
  pending(): number {
    return this.#timers.length;
  }

  /**
   * Advance by `ms`, firing every timer due on the way in time order (ties in scheduling order), each with the
   * clock set to its due time. A timer scheduled by a callback fires in the same call when it falls inside the window.
   */
  tick(ms: number): void {
    if (!Number.isFinite(ms) || ms < 0) throw new RangeError("ManualClock.tick: ms must be finite and >= 0");
    const end = this.#t + ms;
    for (;;) {
      let due: Timer | undefined;
      for (const t of this.#timers) if (t.at <= end && (due === undefined || t.at < due.at || (t.at === due.at && t.seq < due.seq))) due = t;
      if (due === undefined) break;
      const fire = due;
      this.#timers = this.#timers.filter((t) => t !== fire);
      this.#t = Math.max(this.#t, fire.at);
      fire.fn();
    }
    this.#t = end;
  }

  /** Move to an instant at or after now (firing due timers); moving backwards throws. */
  set(at: Instant): void {
    const target = toMs(at);
    if (target < this.#t) throw new RangeError("ManualClock.set: time does not run backwards");
    this.tick(target - this.#t);
  }
}
