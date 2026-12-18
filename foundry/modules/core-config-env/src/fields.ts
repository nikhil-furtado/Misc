// Field specs: what one environment variable is, as data. A module's src/env.ts exports `envSpec`, a record of these,
// and the app composes every installed spec once (composeEnv). A secret never has a default anywhere.

/** The deployment, read from APP_ENV (never NODE_ENV). Staging counts as production for every refusal. */
export type AppEnv = "development" | "test" | "staging" | "production";
export const APP_ENVS: readonly AppEnv[] = ["development", "test", "staging", "production"];

/** true: required everywhere; "production": required in production and staging; false: optional. */
export type Requirement = boolean | "production";
export type FieldKind = "string" | "secret" | "int" | "bool" | "enum" | "url" | "postgresUrl" | "base64Key" | "custom";
/** The structural shape of a zod schema (or anything else with safeParse): no runtime dependency on zod. */
export type ParserLike<T> = { safeParse(input: unknown): { success: true; data: T } | { success: false } };

export interface FieldSpec {
  readonly kind?: FieldKind;
  readonly required: Requirement;
  readonly secret: boolean;
  readonly doc: string;
  readonly devDefault?: string | null; // outside production only, never for a secret
  readonly minLength?: number; // secrets: default 32
  readonly ephemeralOk?: boolean; // outside production only: an unset required secret becomes a random per-process value
  readonly values?: readonly string[];
  readonly min?: number;
  readonly max?: number;
  readonly bytes?: number;
  readonly https?: boolean | "production"; // url: https always, or in production and staging
  readonly parser?: ParserLike<unknown>;
}

export type EnvSpec = Readonly<Record<string, FieldSpec>>;
export type EnvSource = Readonly<Record<string, string | undefined>>;

type BaseValue<F> = F extends { kind: "bool" } ? boolean : F extends { kind: "int" } ? number
  : F extends { kind: "enum"; values: readonly (infer V)[] } ? V : F extends { parser: ParserLike<infer T> } ? T : string;
/** Every value may be undefined: a required one is missing exactly when the boot check refuses. */
export type ValueOf<F> = BaseValue<F> | undefined;
export type EnvValues<S> = { readonly [K in keyof S]: ValueOf<S[K]> };

type Common = { readonly required?: Requirement; readonly doc: string };
type Plain = Common & { readonly devDefault?: string | null };

/** A free-text value. */
export const str = <const O extends Plain>(o: O) => ({ required: false, ...o, kind: "string", secret: false }) as const;
/** An integer, optionally bounded by `min` and `max`. */
export const int = <const O extends Plain & { readonly min?: number; readonly max?: number }>(o: O) =>
  ({ required: false, ...o, kind: "int", secret: false }) as const;
/** true/1/yes/on and false/0/no/off, any case; anything else is a problem. */
export const bool = <const O extends Plain>(o: O) => ({ required: false, ...o, kind: "bool", secret: false }) as const;
/** An http(s) URL without credentials, query or fragment; trailing slashes are removed. */
export const url = <const O extends Plain & { readonly https?: boolean | "production" }>(o: O) =>
  ({ required: false, ...o, kind: "url", secret: false }) as const;
/** One of `values`, exactly. */
export const enumOf = <const V extends readonly [string, ...string[]], const O extends Plain>(values: V, o: O) =>
  ({ required: false, ...o, values, kind: "enum", secret: false }) as const;
/** A secret: no default anywhere, measured by length, never echoed. minLength defaults to 32. */
export const secret = <const O extends Common & { readonly minLength?: number; readonly ephemeralOk?: boolean }>(o: O) =>
  ({ required: false, minLength: 32, ...o, kind: "secret", secret: true, devDefault: null }) as const;
/** A postgres:// or postgresql:// URL. A secret, because it carries the password; minLength defaults to 16. */
export const postgresUrl = <const O extends Common & { readonly minLength?: number }>(o: O) =>
  ({ required: false, minLength: 16, ...o, kind: "postgresUrl", secret: true, devDefault: null }) as const;
/** A base64 or base64url key that decodes to exactly `bytes` bytes. A secret. */
export const base64Key = <const O extends Common & { readonly bytes: number }>(o: O) =>
  ({ required: false, ...o, kind: "base64Key", secret: true, devDefault: null }) as const;
/** A value checked by a zod schema or any `{ safeParse }`; a problem never repeats the parser's message. */
export const schemaField = <T, const O extends Plain & { readonly secret?: boolean }>(parser: ParserLike<T>, o: O) =>
  ({ required: false, secret: false, ...o, kind: "custom", parser }) as const;
