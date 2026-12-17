// Ports and adapters: one driver selector for every external service, a status every settings screen can show,
// Result values instead of thrown provider errors, and one AppContext that carries the ports and the clock.
// This module reads no environment variable: the app passes the chosen driver name and its settings in.

/** What a port call returns. `retryable` lets a queue decide; an exception would decide for it. */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string; retryable: boolean };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function err<T = never>(error: string, retryable: boolean): Result<T> {
  return { ok: false, error, retryable };
}

/** What an Integrations panel shows for one port. Names of missing settings only, never a value. */
export interface PortStatus {
  port: string;
  driver: string;
  configured: boolean;
  missing: string[];
  detail: string;
}

export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };

/** Settings a driver may read: the app's parsed env, or any record. Missing, empty and blank values are absent. */
export type DriverSettings = Readonly<Record<string, string | undefined>>;

export interface DriverSpec<P> {
  /** Setting names that must be present for this driver to work. */
  needs?: readonly string[];
  /** Builds the adapter; called once, only when every need is present. */
  create(settings: DriverSettings): P;
  /** Sentence for the settings screen when configured (no secret values). */
  describe?: string;
}

export interface DriverHandle<P> {
  readonly port: string;
  readonly driver: string;
  /** Never throws. */
  status(): PortStatus;
  /** The adapter, or a non-retryable error naming what is missing. Never throws. */
  get(): Result<P>;
}

export interface DriverRegistry<P> {
  readonly port: string;
  readonly names: readonly string[];
  /** Pick a driver by name (undefined or blank -> the default). An unknown name is reported, never replaced. */
  select(choice: string | undefined, settings?: DriverSettings): DriverHandle<P>;
}

const HANDLE = Symbol.for("foundry.driver-handle");
const present = (v: string | undefined): boolean => typeof v === "string" && v.trim() !== "";

/**
 * defineDriver("email", { default: "local", drivers: { local: { create: () => localMail }, smtp: { needs: [...], create } } })
 * The `<X>_DRIVER` value and the settings come from the app's env spec; this function never reads the environment.
 */
export function defineDriver<P>(
  port: string,
  spec: { default: string; drivers: Readonly<Record<string, DriverSpec<P>>> },
): DriverRegistry<P> {
  const names = Object.keys(spec.drivers);
  if (!names.includes(spec.default)) throw new RangeError(`${port}: default driver ${spec.default} is not one of ${names.join(", ")}`);
  return {
    port,
    names,
    select(choice, settings = {}) {
      const driver = present(choice) ? (choice ?? "").trim() : spec.default;
      const chosen = Object.hasOwn(spec.drivers, driver) ? spec.drivers[driver] : undefined;
      const missing = (chosen?.needs ?? []).filter((n) => !present(settings[n]));
      let built: Result<P> | undefined;
      const build = (): Result<P> => {
        if (built) return built;
        if (!chosen) built = err(`${port}: unknown driver "${driver}"; choose one of ${names.join(", ")}`, false);
        else if (missing.length > 0) built = err(`${port}: driver ${driver} is not configured; missing ${missing.join(", ")}`, false);
        else {
          try {
            built = ok(chosen.create(settings));
          } catch (e) {
            const name = e instanceof Error ? e.name : typeof e;
            built = err(`${port}: driver ${driver} failed to start (${name})`, false);
          }
        }
        return built;
      };
      const handle: DriverHandle<P> & { [HANDLE]: true } = {
        [HANDLE]: true,
        port,
        driver,
        status() {
          const r = build();
          const detail = r.ok ? (chosen?.describe ?? `${port} uses the ${driver} driver`) : r.error;
          return { port, driver, configured: r.ok, missing: [...missing], detail };
        },
        get: build,
      };
      return handle;
    },
  };
}

function isHandle(v: unknown): v is DriverHandle<unknown> {
  return typeof v === "object" && v !== null && (v as Record<symbol, unknown>)[HANDLE] === true;
}

export interface AppContext<S extends object> {
  readonly clock: Clock;
  /** The app's services and driver handles, as passed in (with test overrides applied). */
  readonly services: Readonly<S>;
  /** The status of every driver handle among the services, for the Integrations panel. Never throws. */
  integrations(): PortStatus[];
}

/** One container per app (built at boot) or per test (with overrides: TestClock, StubAdapter, RecordingSink). */
export function createAppContext<S extends object>(
  services: S,
  options: { clock?: Clock; overrides?: Partial<S> } = {},
): AppContext<S> {
  const merged = Object.freeze({ ...services, ...options.overrides }) as Readonly<S>;
  return {
    clock: options.clock ?? systemClock,
    services: merged,
    integrations: () => Object.values(merged).filter(isHandle).map((h) => h.status()),
  };
}
