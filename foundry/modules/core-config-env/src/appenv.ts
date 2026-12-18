// Which deployment this is. APP_ENV decides, raised (never lowered) by platform signals; NODE_ENV decides nothing on
// its own, because hosts force it to "production" during builds. Absent means local, except that an unreadable
// APP_ENV is production (a typo must never unlock a development convenience).
import { APP_ENVS, type AppEnv, type EnvSource } from "./fields";
import { EnvError, present, type EnvProblem } from "./checks";

/** A platform variable that marks a production deployment: set at all, or equal to `equals`. */
export interface PlatformSignal {
  readonly name: string;
  readonly equals?: string;
}
export const DEFAULT_PLATFORM_SIGNALS: readonly PlatformSignal[] = [{ name: "RAILWAY_ENVIRONMENT_NAME", equals: "production" }];

export interface AppEnvOptions {
  readonly platformSignals?: readonly PlatformSignal[];
}

export interface AppEnvReading {
  readonly appEnv: AppEnv;
  /** Production or staging: every refusal applies. */
  readonly strict: boolean;
  readonly problem: EnvProblem | null;
}

function signalled(source: EnvSource, signals: readonly PlatformSignal[]): boolean {
  return signals.some((s) => {
    const v = present(source[s.name]);
    return v !== undefined && (s.equals === undefined || v === s.equals);
  });
}

export function readAppEnv(source: EnvSource, opts: AppEnvOptions = {}): AppEnvReading {
  const raw = present(source["APP_ENV"]);
  const platform = signalled(source, opts.platformSignals ?? DEFAULT_PLATFORM_SIGNALS);
  const known = APP_ENVS.find((e) => e === raw);
  let appEnv: AppEnv = known ?? (raw === undefined ? "development" : "production");
  let problem: EnvProblem | null = null;
  if (raw !== undefined && known === undefined) {
    problem = { key: "APP_ENV", severity: "error", message: `APP_ENV is not one of ${APP_ENVS.join(", ")}; treated as production` };
  } else if (platform && appEnv !== "production") {
    if (raw !== undefined) problem = { key: "APP_ENV", severity: "warning", message: `APP_ENV says ${appEnv} but the platform marks this deployment as production; treated as production` };
    appEnv = "production";
  } else if (raw === undefined && present(source["NODE_ENV"]) === "production") {
    problem = { key: "APP_ENV", severity: "warning", message: "APP_ENV is unset while NODE_ENV is production; set APP_ENV explicitly (NODE_ENV alone decides nothing)" };
  }
  return { appEnv, strict: appEnv === "production" || appEnv === "staging", problem };
}

/** The deployment named by APP_ENV and platform signals. */
export const appEnvOf = (source: EnvSource, opts?: AppEnvOptions): AppEnv => readAppEnv(source, opts).appEnv;

/** Production or staging (APP_ENV or a platform signal). NODE_ENV is never consulted. */
export const isProduction = (source: EnvSource, opts?: AppEnvOptions): boolean => readAppEnv(source, opts).strict;

/**
 * Throws EnvError unless this is plainly a development or test process: production, staging, an unreadable APP_ENV
 * and an unset APP_ENV beside NODE_ENV=production all refuse. Gate every development convenience with it.
 */
export function assertNotProduction(source: EnvSource, what = "a development convenience", opts?: AppEnvOptions): void {
  const r = readAppEnv(source, opts);
  const ambiguous = present(source["APP_ENV"]) === undefined && present(source["NODE_ENV"]) === "production";
  if (r.strict || ambiguous) throw new EnvError([`${what} is refused: APP_ENV is ${ambiguous ? "unset while NODE_ENV is production" : r.appEnv}`]);
}
