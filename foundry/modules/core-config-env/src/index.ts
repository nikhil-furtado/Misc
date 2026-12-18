// Pure public surface: no framework, no Node builtin, no read of the process environment. The app's env file passes
// its environment record in; this module types it, judges it and refuses production boot by variable name.
export { str, int, bool, url, enumOf, secret, postgresUrl, base64Key, schemaField, APP_ENVS } from "./fields";
export type { AppEnv, FieldSpec, EnvSpec, EnvSource, EnvValues } from "./fields";
export { defineEnv, composeEnv, bootProblems, assertBoot } from "./compose";
export type { EnvOptions, EnvReading, BootHook } from "./compose";
export { appEnvOf, isProduction, assertNotProduction, DEFAULT_PLATFORM_SIGNALS } from "./appenv";
export type { PlatformSignal } from "./appenv";
export { resolveSecret, requireSecret, recordSource, envSource, ephemeralNames } from "./secrets";
export type { SecretSource } from "./secrets";
export { isPlaceholder, COMMITTED_DEV_VALUES } from "./checks";
export { EnvError } from "./checks";
export type { EnvProblem } from "./checks";
export { envSpec } from "./env";
