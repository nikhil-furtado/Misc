// Secret resolution: ordered sources (environment, a vault-style source, a decrypted stored value), a policy, no default.
// Production refuses a missing, placeholder, committed or short secret by name; outside it a required secret may be
// ephemeral (random per process, warned once) only where declared. Every value found is learned by the log redactor.
import { createLogger, knownSecretLabels, rememberSecret, type Logger } from "../../core-observability/src/index";
import { APP_ENVS, type AppEnv, type EnvSource } from "./fields";
import { EnvError, present, unusable, weakSecret, type EnvProblem } from "./checks";

/** Where a secret may come from. A vault driver implements this over a prefetched, allow-listed field map. */
export interface SecretSource {
  readonly name: string;
  read(variable: string): string | undefined;
}

/** A source over a record of strings: `envSource(process.env)` in the app's env file, a fake vault in tests. */
export function recordSource(name: string, values: Readonly<Record<string, unknown>>): SecretSource {
  return { name, read: (v) => (Object.hasOwn(values, v) && typeof values[v] === "string" ? values[v] : undefined) };
}
export const envSource = (env: EnvSource): SecretSource => recordSource("env", env);

const STORE = Symbol.for("foundry.core-config-env.ephemeral");
type Store = Map<string, string>;
const store = (): Store => ((globalThis as typeof globalThis & { [STORE]?: Store })[STORE] ??= new Map());
let defaultLogger: Logger | undefined;

/** Names that hold a random per-process value (sessions signed with them end on restart): report them in health. */
export const ephemeralNames = (): string[] => [...store().keys()].sort();

/** One random value per name per process (every bundle agrees), from the platform CSPRNG, warned about once. */
export function ephemeralSecret(variable: string, logger?: Logger): string {
  const made = store().get(variable);
  if (made !== undefined) return made;
  const value = Array.from(globalThis.crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
  store().set(variable, value);
  rememberSecret(value, { label: variable });
  (logger ?? (defaultLogger ??= createLogger({ service: "config" }))).warn("ephemeral secret", {
    variable,
    effect: "a random value was made for this process; anything signed with it stops working on restart. Set the variable to keep it.",
  });
  return value;
}

/** Why the redaction registry refused a value; a full registry (core-observability holds 256) has its own reason. */
export const unlearnable = (): string => `cannot be added to the log redaction registry${knownSecretLabels().length >= 256 ? ": it is full (256 secrets held)" : " (too short, too long or not well-formed text)"}`;

export interface ResolveOptions {
  /** require: absent is a problem (an error in production); optional: absent is undefined. */
  readonly policy: "require" | "optional";
  /** In precedence order; the first source holding a usable value decides. */
  readonly sources: readonly SecretSource[];
  readonly appEnv: AppEnv;
  readonly minLength?: number;
  readonly ephemeralOk?: boolean;
  readonly denylist?: readonly string[];
  readonly logger?: Logger;
}

export interface SecretResolution {
  readonly value: string | undefined;
  /** The source's name, "ephemeral", or null when nothing was used. */
  readonly from: string | null;
  readonly problems: readonly EnvProblem[];
}

export function resolveSecret(variable: string, opts: ResolveOptions): SecretResolution {
  const appEnv: AppEnv = APP_ENVS.includes(opts.appEnv) ? opts.appEnv : "production"; // unreadable is production
  const strict = appEnv === "production" || appEnv === "staging";
  const minLength = opts.minLength ?? 32;
  const problems: EnvProblem[] = [];
  const say = (severity: EnvProblem["severity"], text: string) => problems.push({ key: variable, severity, message: `${variable} ${text}` });
  const none: SecretResolution = { value: undefined, from: null, problems };
  const refuse = (text: string): SecretResolution => (say("error", text), none);
  for (const src of opts.sources) {
    let raw: string | undefined;
    try {
      raw = present(src.read(variable));
    } catch {
      return refuse(`could not be read from source ${src.name}; refusing rather than falling through to a lower source`);
    }
    if (raw === undefined) continue;
    const bad = unusable(raw);
    if (bad !== null) {
      say("warning", `in source ${src.name} ${bad}`);
      continue;
    }
    const weak = weakSecret(raw, minLength, opts.denylist);
    if (weak !== null && strict) return refuse(`${weak} (source ${src.name}); refused in ${appEnv}`);
    if (!rememberSecret(raw, { label: variable })) {
      if (strict) return refuse(`in source ${src.name} ${unlearnable()}; refused in ${appEnv}`);
      say("warning", `in source ${src.name} ${unlearnable()}; treated as unset`);
      continue;
    }
    if (weak !== null) say("warning", `${weak} (source ${src.name}); allowed outside production only`);
    return { value: raw, from: src.name, problems };
  }
  if (opts.policy === "optional") return none;
  if (!strict && opts.ephemeralOk === true) {
    say("warning", "is unset; a random per-process value is used (ephemeral)");
    return { value: ephemeralSecret(variable, opts.logger), from: "ephemeral", problems };
  }
  return refuse(`is required${strict ? ` in ${appEnv}` : ""} and is unset`);
}

/** resolveSecret, then refuse: throws EnvError naming the variable (never the value) when an error was found. */
export function requireSecret(variable: string, opts: Omit<ResolveOptions, "policy">): string {
  const r = resolveSecret(variable, { ...opts, policy: "require" });
  const errors = r.problems.filter((p) => p.severity === "error");
  if (errors.length > 0 || r.value === undefined) throw new EnvError(errors.length > 0 ? errors.map((p) => p.message) : [`${variable} is unset`]);
  return r.value;
}
