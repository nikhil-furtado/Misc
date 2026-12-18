// One environment for the whole app: every installed module's envSpec composed once, read against the source the app
// passes (this foundation module never reads process.env itself), plus the aggregate boot check that also asks every
// installed module's bootProblems hook. No source means no reading: the result fails closed.
import type { Logger } from "../../core-observability/src/index";
import { APP_ENVS, type EnvSource, type EnvSpec, type EnvValues, type AppEnv } from "./fields";
import { readAppEnv, type AppEnvOptions } from "./appenv";
import { readSpec } from "./read";
import { EnvError, nameOrMarker, present, unusable, type EnvProblem } from "./checks";

export interface EnvOptions extends AppEnvOptions {
  /** Values this app's history committed as secrets; refused in production (added to the built-in list). */
  readonly denylist?: readonly string[];
  /** Optional integrations by the variables each needs: `{ payments: ["PAY_KEY_ID", "PAY_KEY_SECRET"] }`. */
  readonly integrations?: Readonly<Record<string, readonly string[]>>;
  /** Receives the one-time ephemeral-secret warning (default: a core-observability logger). */
  readonly logger?: Logger;
}

/** `missing` holds variable names only. */
export type IntegrationStatus = { readonly integration: string; readonly configured: boolean; readonly missing: readonly string[] };

export interface EnvReading<S> {
  readonly env: EnvValues<S>;
  readonly appEnv: AppEnv;
  readonly problems: readonly EnvProblem[];
  /** The errors, one line each, that refuse boot. Empty means the environment is usable. */
  readonly envProblems: readonly string[];
  has(integration: string): boolean;
  status(): IntegrationStatus[];
  /** Throws EnvError listing envProblems when there are any. */
  assert(): void;
}

type Merge<T> = (T extends unknown ? (k: T) => void : never) extends (k: infer I) => void ? I : never;
type Composed<S extends readonly EnvSpec[]> = [S[number]] extends [never] ? Record<never, never> : Merge<S[number]>;
const NO_SOURCE = "no environment source was given: pass the app's environment record, composeEnv(envSpecs, process.env), in the app's env file";

export function readEnv<const S extends EnvSpec>(spec: S, source: EnvSource | undefined, opts: EnvOptions = {}, extra: readonly EnvProblem[] = []): EnvReading<S> {
  const given = source !== undefined && source !== null && typeof source === "object";
  const src: EnvSource = given ? source : {};
  // No source: read strictly (production, no default, no ephemeral value), so nothing reads as a development deployment.
  const ae = given ? readAppEnv(src, opts) : { appEnv: "production" as const, strict: true, problem: null };
  const read = readSpec(spec, src, { appEnv: ae.appEnv, strict: ae.strict, ...(opts.denylist ? { denylist: opts.denylist } : {}), ...(opts.logger ? { logger: opts.logger } : {}) });
  if (Object.hasOwn(spec, "APP_ENV")) read.values["APP_ENV"] = ae.appEnv;
  const own = given ? read.problems.filter((p) => p.key !== ae.problem?.key) : [];
  const problems: EnvProblem[] = [...extra, ...(given ? [] : [{ key: "APP_ENV", severity: "error" as const, message: NO_SOURCE }]), ...(ae.problem ? [ae.problem] : []), ...own];
  const envProblems = problems.filter((p) => p.severity === "error").map((p) => p.message);
  const failed = new Set(problems.filter((p) => p.severity === "error").map((p) => p.key));
  const usable = (n: string, v = present(src[n])) => !failed.has(n) && (Object.hasOwn(read.values, n) ? read.values[n] !== undefined : v !== undefined && unusable(v) === null);
  const status = (): IntegrationStatus[] =>
    Object.entries(opts.integrations ?? {}).map(([integration, names]) => {
      const missing = names.filter((n) => !usable(n));
      return { integration, configured: missing.length === 0, missing };
    });
  return {
    env: Object.freeze(read.values) as EnvValues<S>,
    appEnv: ae.appEnv,
    problems,
    envProblems,
    has: (integration) => status().some((s) => s.integration === integration && s.configured),
    status,
    assert: () => { if (envProblems.length > 0) throw new EnvError(envProblems); },
  };
}

/** A module's spec with its own reader: `defineEnv(spec).read(process.env)` inside the app. */
export function defineEnv<const S extends EnvSpec>(spec: S, opts: EnvOptions = {}) {
  return { spec, names: Object.keys(spec), read: (source: EnvSource | undefined) => readEnv(spec, source, opts) };
}

/** Every installed spec, merged (a name declared twice with different specs is an error) and read once. */
export function composeEnv<const S extends readonly EnvSpec[]>(specs: S, source?: EnvSource, opts: EnvOptions = {}): EnvReading<Composed<S>> {
  const merged: Record<string, EnvSpec[string]> = {};
  const clashes: EnvProblem[] = [];
  for (const spec of specs) {
    for (const [name, f] of Object.entries(spec)) {
      const prev = merged[name];
      if (prev !== undefined && prev !== f && JSON.stringify(prev) !== JSON.stringify(f)) clashes.push({ key: name, severity: "error", message: `${name} is declared by two modules with different specs` });
      merged[name] ??= f;
    }
  }
  return readEnv(merged, source, opts, clashes) as EnvReading<Composed<S>>;
}

/** A dev-only flag check: names (never values) of variables refused here. `env.APP_ENV` is the deployment as decided. */
export type BootHook = (env: EnvSource, deployment: { readonly appEnv: AppEnv; readonly strict: boolean }) => readonly string[];
const NO_BOOT_SOURCE = "no environment source was given to the boot check: pass the app's environment record, assertBoot(reading, process.env, hooks)";
const lax = (e: unknown): boolean => e === "development" || e === "test";

/**
 * The aggregate boot check: the reading's errors plus every module's hook, asked about the stricter of the reading's and
 * the source's deployment. No source, or a hook that throws or returns a non-name, refuses without printing what it got.
 */
export function bootProblems(reading: { readonly envProblems: readonly string[]; readonly appEnv: AppEnv }, source: EnvSource | undefined, hooks: readonly BootHook[] = []): string[] {
  const given = source !== undefined && source !== null && typeof source === "object";
  const src: EnvSource = given ? source : {};
  const own = readAppEnv(src).appEnv;
  const appEnv: AppEnv = !lax(reading.appEnv) ? (APP_ENVS.includes(reading.appEnv) ? reading.appEnv : "production") : lax(own) ? reading.appEnv : own;
  const out = [...reading.envProblems, ...(given ? [] : [NO_BOOT_SOURCE])];
  const env: EnvSource = { ...src, APP_ENV: appEnv };
  for (const hook of hooks) {
    const r: unknown = (() => { try { return hook({ ...env }, { appEnv, strict: !lax(appEnv) }); } catch { return null; } })();
    if (!Array.isArray(r)) out.push("a module's boot check failed or returned no list; refusing");
    else for (const n of r as unknown[]) out.push(`${nameOrMarker(n, env)} is refused by an installed module's boot check`);
  }
  return out;
}

/** Throws EnvError (names and conditions only) when bootProblems finds anything. Call it first thing at boot. */
export function assertBoot(reading: Parameters<typeof bootProblems>[0], source: EnvSource | undefined, hooks: readonly BootHook[] = []): void {
  const lines = bootProblems(reading, source, hooks);
  if (lines.length > 0) throw new EnvError(lines);
}
